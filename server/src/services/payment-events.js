'use strict';
/**
 * What happens once Razorpay has captured a payment — the same whether the traveller's browser
 * reports it or Razorpay's webhook does (whichever arrives first; the second changes nothing).
 */
const Payment = require('../models/Payment');
const Booking = require('../models/Booking');
const TravelOrder = require('../models/TravelOrder');
const { confirmBooking } = require('./booking-service');
const { finalizeOrder } = require('./travel-order-service');
const logger = require('../utils/logger');
const { formatMoney } = require('./currency');
const { sendAdminAlert } = require('./email-service');

/**
 * Marks the payment completed and confirms the tour booking or books the flight/hotel. Idempotent.
 * `remote` comes from the gateway: { id, summary } (summary: the gateway's record, never card details).
 */
async function paymentCaptured(payment, remote) {
    // Gateways repeat their messages: one that arrives after a refund must not mark the payment as paid again
    await Payment.setWhere({ status: 'completed', gatewayPaymentId: remote.id, gatewayResponse: remote.summary }, "id = ? AND status IN ('pending', 'failed')", [payment._id]);
    Object.assign(payment, await Payment.findById(payment._id));
    if (payment.status !== 'completed') return {};
    if (payment.booking) {
        const booking = await Booking.findById(payment.booking);
        if (booking) await confirmBooking(booking);
        // Paid from a checkout left open after the booking was cancelled: someone has to give the money back
        if (booking?.status === 'cancelled') {
            logger.error('Payment received for a cancelled booking', { bookingId: booking._id, paymentId: payment._id });
            sendAdminAlert('Payment received for a cancelled booking', [
                ['Booking', String(booking._id).slice(-8).toUpperCase()],
                ['Paid', formatMoney(payment.amount, payment.currency)],
                ['Next step', 'Contact the traveller, then refund it from the payment gateway or book them again.'],
            ], { replyTo: booking.contactInfo?.email }).catch(() => {});
        }
        return { booking };
    }
    if (payment.order) {
        const order = await TravelOrder.findById(payment.order);
        if (order) await finalizeOrder(order);
        return { order };
    }
    return {};
}

/** A payment attempt failed (the traveller can try again from the same checkout). */
async function paymentFailed(payment, remote, reason) {
    if (payment.status !== 'pending') return;
    payment.status = 'failed';
    payment.gatewayResponse = remote.summary;
    await Payment.save(payment);
    logger.warn('Payment failed', { paymentId: payment._id, reason });
}

module.exports = { paymentCaptured, paymentFailed };
