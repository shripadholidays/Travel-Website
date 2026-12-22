const Payment = require('../models/Payment');
const payments = require('./payments');
const TravelOrder = require('../models/TravelOrder');
const logger = require('../utils/logger');
const { getFlightProvider } = require('../providers/flights');
const { getHotelProvider } = require('../providers/hotels');
const { withTimeout } = require('../providers/errors');

function getProvider(kind) {
    return kind === 'flight' ? getFlightProvider() : getHotelProvider();
}

// Refunds the order's (or booking's) captured payment, if any, and marks it refunded.
/** Refunds the order's payment: `amount`, or all of it. Nothing happens for 0 or an unpaid order. */
async function refundPayment(order, amount) {
    if (!order.paymentId) return;
    const payment = await Payment.findById(order.paymentId?._id ?? order.paymentId);
    if (!payment || payment.status !== 'completed') return;
    const refundAmount = amount ?? payment.amount;
    if (!(refundAmount > 0)) return;
    // Claimed before the money moves, so two people pressing Cancel at once can't refund it twice
    if (!await Payment.setWhere({ status: 'refunded' }, "id = ? AND status = 'completed'", [payment._id])) return;
    try {
        await payments.refund(payment, refundAmount);
    } catch (err) {
        await Payment.setWhere({ status: 'completed' }, "id = ? AND status = 'refunded'", [payment._id]);
        throw err;
    }
}

// Books with the supplier once payment is secured. Idempotent: only pending orders move, and two
// reports of the same payment share one supplier booking (the API runs as a single process).
const booking = new Map();
async function finalizeOrder(order) {
    if (!booking.has(order._id)) {
        booking.set(order._id, bookOrder(order._id).finally(() => booking.delete(order._id)));
    }
    return Object.assign(order, await booking.get(order._id));
}

async function bookOrder(id) {
    const order = await TravelOrder.findById(id);
    if (order.status !== 'pending') return order;
    try {
        const result = await withTimeout(getProvider(order.kind).book({
            offerId: order.offerId,
            travellers: order.travellers,
            contact: order.contact,
        }));
        order.providerRef = result.providerRef;
        order.status = 'confirmed';
    } catch (err) {
        logger.error('Supplier booking failed', { orderId: order._id, error: err.message });
        order.status = 'failed';
        order.failureReason = err.message;
        try {
            await refundPayment(order);
        } catch (refundErr) {
            logger.error('Automatic refund failed', { orderId: order._id, error: refundErr.message });
        }
    }
    await TravelOrder.save(order);
    return order;
}

module.exports = { getProvider, finalizeOrder, refundPayment };
