const { all } = require('../db');
const { populate } = require('../db/sql');
const Booking = require('../models/Booking');
const TravelDestination = require('../models/TravelDestination');
const User = require('../models/User');
const Coupon = require('../models/Coupon');
const Payment = require('../models/Payment');
const { refundPayment } = require('./travel-order-service');
const logger = require('../utils/logger');
const { getCurrencyConfig, convert, rateBetween, formatMoney } = require('./currency');
const { sendBookingConfirmation, sendAdminAlert } = require('./email-service');
const { resolveChoice } = require('./package-options');

// Add-ons are priced here, never by the client (in US dollars, converted to the checkout currency).
const ADDON_CATALOG = {
    'Airport Transfer': 50,
    'Travel Insurance': 30,
    'Photo Package': 100,
};

const { BookingError } = require('./booking-errors');

const round2 = (n) => Math.round(n * 100) / 100;

/** Parses YYYY-MM-DD (or an ISO string) and rejects past or invalid dates. */
function parseTravelDate(value) {
    const date = new Date(value);
    if (!value || Number.isNaN(date.getTime())) throw new BookingError(400, 'Please choose a travel date.');
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    if (date < today) throw new BookingError(400, 'The travel date is in the past.');
    return date;
}

/**
 * Checks a coupon against an order in any currency. Flat discounts and minimum orders are set
 * in the coupon's own currency and converted; percentages apply as they are.
 */
function couponDiscount(coupon, subtotal, currency, rates) {
    const orderInCouponCurrency = convert(subtotal, currency, coupon.currency || 'USD', rates);
    const { valid, reason } = Coupon.isValid(coupon, orderInCouponCurrency);
    if (!valid) return { valid, reason };
    const discount = coupon.discountType === 'percent'
        ? round2(subtotal * (coupon.discountValue / 100))
        : Math.min(subtotal, convert(coupon.discountValue, coupon.currency || 'USD', currency, rates));
    return { valid: true, discount: round2(discount) };
}

/**
 * Works out what the traveller pays, in the currency they chose: the tour's price (or that of the
 * trip length and hotel class picked) converted from the tour's own currency × travellers, catalogue add-ons, and an optional coupon (re-validated here;
 * the checkout preview is only a preview). Unsupported or switched-off currencies fall back to
 * the site's base currency.
 */
async function priceBooking({ tour, numberOfTravelers, addons = [], couponCode, currency, choice }) {
    const travellers = Number(numberOfTravelers);
    if (!Number.isInteger(travellers) || travellers < 1) throw new BookingError(400, 'At least one traveler is required.');

    const { base, enabled, rates } = await getCurrencyConfig();
    const pay = enabled.includes(String(currency || '').toUpperCase()) ? String(currency).toUpperCase() : base;
    const tourCurrency = rates[tour.currency] ? tour.currency : 'USD';
    let picked;
    try {
        picked = resolveChoice(tour, choice);
    } catch (err) {
        throw new BookingError(400, err.message);
    }
    const unitPrice = convert(picked.unitPrice, tourCurrency, pay, rates);

    const names = [...new Set((addons || []).map((a) => (typeof a === 'string' ? a : a?.name)).filter(Boolean))];
    const unknown = names.filter((n) => !Object.hasOwn(ADDON_CATALOG, n));
    if (unknown.length) throw new BookingError(400, `Unknown add-on: ${unknown.join(', ')}`);
    const pricedAddons = names.map((name) => ({ name, price: convert(ADDON_CATALOG[name], 'USD', pay, rates) }));

    const subtotal = round2(unitPrice * travellers + pricedAddons.reduce((s, a) => s + a.price, 0));

    let coupon = null;
    if (couponCode) {
        const found = await Coupon.findByCode(couponCode);
        if (!found) throw new BookingError(400, 'That coupon code was not found.');
        const result = couponDiscount(found, subtotal, pay, rates);
        if (!result.valid) throw new BookingError(400, result.reason);
        coupon = { code: found.code, discount: result.discount };
    }

    const totalAmount = round2(Math.max(0, subtotal - (coupon?.discount ?? 0)));
    return {
        currency: pay,
        unitPrice,
        tourCurrency,
        exchangeRate: rateBetween(tourCurrency, pay, rates),
        addons: pricedAddons,
        subtotalAmount: subtotal,
        coupon,
        totalAmount,
        // Revenue is reported in the base currency, at the rate of the day
        baseCurrency: base,
        baseAmount: convert(totalAmount, pay, base, rates),
        packageChoice: picked.packageChoice,
    };
}

/** "6 Nights / 7 Days · Deluxe (Honeymoon Inn Manali)", or '' when the tour had no choices. */
function describeChoice(choice) {
    if (!choice) return '';
    const hotel = choice.hotelLabel ? `${choice.hotelLabel}${choice.hotel ? ` (${choice.hotel})` : ''}` : '';
    return [choice.duration, hotel].filter(Boolean).join(' · ');
}

/** Marks a pending booking confirmed, uses up its coupon and emails the traveller. Idempotent. */
async function confirmBooking(booking) {
    if (booking.status !== 'pending') return booking;
    // The gateway and the browser can report the same payment at the same moment: only one gets to confirm it
    const won = await Booking.setWhere({ status: 'confirmed' }, "id = ? AND status = 'pending'", [booking._id]);
    if (!won) {
        booking.status = (await Booking.findById(booking._id))?.status ?? booking.status;
        return booking;
    }
    booking.status = 'confirmed';

    if (booking.coupon?.code) await Coupon.changeUses(booking.coupon.code, 1);

    try {
        await populateBooking(booking, 'title imageURL location price duration');
        const email = booking.contactInfo?.email || booking.user?.email;
        if (email) await sendBookingConfirmation(booking, email);
        await sendAdminAlert(`New booking: ${booking.tour?.title || 'tour'}`, [
            ['Traveller', `${booking.contactInfo?.firstName || ''} ${booking.contactInfo?.lastName || ''}`.trim()],
            ['Email', email],
            ['Travel date', new Date(booking.travelDate).toDateString()],
            ['Travellers', booking.numberOfTravelers],
            ['Package', describeChoice(booking.packageChoice)],
            ['Total', formatMoney(booking.totalAmount, booking.currency)],
            ...(booking.paymentPlan === 'advance' && booking.balanceAmount > 0
                ? [['Paid online', `${formatMoney(booking.advanceAmount, booking.currency)} (${booking.advancePercent}% advance)`],
                    ['Collect in cash on the trip', formatMoney(booking.balanceAmount, booking.currency)]]
                : []),
            ['Coupon', booking.coupon?.code],
        ], { replyTo: email });
    } catch (err) {
        logger.error('Failed to send booking confirmation email', { error: err.message, bookingId: booking._id });
    }
    return booking;
}

/** What was actually paid for a booking (0 when nothing was charged). */
async function paidAmount(booking) {
    if (!booking.paymentId) return 0;
    const payment = await Payment.findById(booking.paymentId?._id ?? booking.paymentId);
    return payment?.status === 'completed' ? Number(payment.amount) || 0 : 0;
}

/**
 * Whether a traveller may cancel on their own: only a checkout they never finished (pending and
 * unpaid). Anything else is a request, because charges depend on the package and the team decides.
 */
async function travellerCanCancelDirectly(booking) {
    return booking.status === 'pending' && (await paidAmount(booking)) === 0;
}

/**
 * The traveller asks to cancel. Nothing is cancelled or refunded: the team is alerted, works out
 * the charges for the package, and cancels it from the admin area with the refund they decide.
 */
async function requestCancellation(booking, { reason = '' } = {}) {
    if (booking.status === 'cancelled') throw new BookingError(400, 'Booking is already cancelled');
    if (booking.status === 'completed') throw new BookingError(400, 'This trip has already taken place');
    if (booking.cancellationRequestedAt) throw new BookingError(400, "You've already asked to cancel this booking. Our team will be in touch.");

    booking.cancellationRequestedAt = new Date();
    booking.cancellationReason = String(reason).trim().slice(0, 1000) || null;
    await Booking.save(booking);

    try {
        await populateBooking(booking, 'title');
        const paid = await paidAmount(booking);
        await sendAdminAlert(`Cancellation request: ${booking.tour?.title || 'tour'}`, [
            ['Traveller', booking.user?.displayName || booking.user?.email],
            ['Travel date', new Date(booking.travelDate).toDateString()],
            ['Paid', paid ? formatMoney(paid, booking.currency) : 'Nothing was charged'],
            ['Reason', booking.cancellationReason || 'Not given'],
            ['Next step', 'Work out the charges for this package, tell the traveller the refund, then cancel it in Admin > Bookings with that refund.'],
        ], { replyTo: booking.contactInfo?.email || booking.user?.email });
    } catch (err) {
        logger.error('Cancellation request alert failed', { bookingId: booking._id, error: err.message });
    }
    return booking;
}

/**
 * Cancels a booking, refunds `refundAmount` of the card payment (default: all of it; the team
 * sets it from the package's charges) and gives a used coupon back.
 */
async function cancelBooking(booking, { byAdmin = false, refundAmount } = {}) {
    if (booking.status === 'cancelled') throw new BookingError(400, 'Booking is already cancelled');
    if (booking.status === 'completed') throw new BookingError(400, 'This trip has already taken place');
    if (!byAdmin && !(await travellerCanCancelDirectly(booking))) {
        throw new BookingError(400, 'Cancellation charges depend on the package, so please ask us to cancel this booking.');
    }

    const wasConfirmed = booking.status === 'confirmed';
    const paid = await paidAmount(booking);
    // Nothing paid online means nothing to refund here, whatever was typed
    const refund = !paid || refundAmount === undefined || refundAmount === null || refundAmount === '' ? paid : Number(refundAmount);
    if (!Number.isFinite(refund) || refund < 0) throw new BookingError(400, 'The refund must be a number of 0 or more.');
    if (refund > paid) throw new BookingError(400, `The refund can't be more than was paid (${formatMoney(paid, booking.currency)}).`);

    // The refund goes first: a booking is only cancelled once the money is on its way back
    await refundPayment(booking, refund);

    booking.status = 'cancelled';
    booking.cancelledAt = new Date();
    booking.refundedAmount = paid ? refund : 0;
    await Booking.save(booking);

    if (wasConfirmed && booking.coupon?.code) await Coupon.changeUses(booking.coupon.code, -1);

    try {
        await populateBooking(booking, 'title');
        await sendAdminAlert(`Booking cancelled: ${booking.tour?.title || 'tour'}`, [
            ['Traveller', booking.user?.displayName || booking.user?.email],
            ['Travel date', new Date(booking.travelDate).toDateString()],
            ['Refunded', paid ? `${formatMoney(refund, booking.currency)} of ${formatMoney(paid, booking.currency)}` : 'Nothing was charged'],
            ['Cancelled by', byAdmin ? 'Admin' : 'Traveller'],
        ], { replyTo: booking.contactInfo?.email || booking.user?.email });
    } catch (err) {
        logger.error('Cancellation alert failed', { bookingId: booking._id, error: err.message });
    }
    return booking;
}

/**
 * Confirmed trips whose last day has passed become "completed" (it unlocks
 * reviews-as-verified and article writing). Cheap to call before reads.
 */
async function completePastBookings({ user } = {}) {
    const args = [new Date().toISOString()];
    let sql = `SELECT b.id, b.travel_date, b.package_choice, t.duration_days FROM bookings b LEFT JOIN tours t ON t.id = b.tour_id
               WHERE b.status = 'confirmed' AND b.travel_date < ?`;
    if (user) { sql += ' AND b.user_id = ?'; args.push(String(user._id ?? user)); }
    const started = await all(sql, args);
    // The length the traveller booked, when the tour came in several
    const days = (b) => { try { return JSON.parse(b.package_choice || 'null')?.days || b.duration_days || 1; } catch { return b.duration_days || 1; } };
    const finished = started.filter((b) => new Date(b.travel_date).getTime() + days(b) * 864e5 < Date.now()).map((b) => b.id);
    for (let i = 0; i < finished.length; i += 400) {
        const part = finished.slice(i, i + 400);
        await Booking.setWhere({ status: 'completed' }, `status = 'confirmed' AND id IN (${part.map(() => '?').join(',')})`, part);
    }
    return finished.length;
}

/** Loads a booking's tour (with the given fields) and its traveller's name and email. */
async function populateBooking(bookings, tourFields = 'title imageURL location price duration') {
    await populate(bookings, 'tour', TravelDestination, tourFields);
    await populate(bookings, 'user', User, 'displayName email');
    return bookings;
}

module.exports = { describeChoice, couponDiscount, completePastBookings, populateBooking, ADDON_CATALOG, BookingError, parseTravelDate, priceBooking, confirmBooking, cancelBooking, requestCancellation, travellerCanCancelDirectly, paidAmount };
