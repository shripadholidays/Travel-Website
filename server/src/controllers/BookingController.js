const { isId } = require('../db/ids');
const { Where, containsAny, populate, escapeLike, paging, pageInfo } = require('../db/sql');
const { validationText } = require('../db/errors');
const Booking = require('../models/Booking');
const Payment = require('../models/Payment');
const TravelDestination = require('../models/TravelDestination');
const ResponseHandler = require('../utils/response-handler');
const logger = require('../utils/logger');
const { completePastBookings, populateBooking, BookingError, parseTravelDate, priceBooking, confirmBooking, cancelBooking: cancelBookingWithRefund, requestCancellation, travellerCanCancelDirectly } = require('../services/booking-service');
const payments = require('../services/payments');
const SiteSettings = require('../models/SiteSettings');
const { splitPayment } = require('../services/advance-payment');
const config = require('../config');
const { sendAdminAlert } = require('../services/email-service');
const { isEmail, EMAIL_MESSAGE } = require('../utils/email-address');
const { formatMoney } = require('../services/currency');
const { hasPermission, PERMISSIONS } = require('../config/permissions');

const handlesBookings = (user) => hasPermission(user, PERMISSIONS.BOOKINGS);
const idOfUser = (b) => String(b.user?._id ?? b.user);

// POST /bookings - Create booking + payment intent
exports.createBooking = async (req, res) => {
    try {
        const {
            tour: tourField, tourId: tourIdField, travelDate, numberOfTravelers,
            contactInfo, addons, specialRequests, couponCode, currency: requestedCurrency, choice,
            paymentPlan, advancePercent,
        } = req.body;

        // Accept either `tour` or `tourId` from the client.
        const tourId = tourIdField || tourField;
        if (!tourId) return ResponseHandler.fail(res, 400, 'A tour is required to create a booking.');
        const date = parseTravelDate(travelDate);
        if (contactInfo?.email && !isEmail(contactInfo.email)) return ResponseHandler.fail(res, 400, EMAIL_MESSAGE);

        const tour = await TravelDestination.findById(tourId);
        // Draft and hidden tours cannot be booked
        if (!tour || tour.status !== 'active') return ResponseHandler.fail(res, 404, 'Tour not found');
        // The limits the tour's listing promises
        if (tour.maxGroupSize && Number(numberOfTravelers) > tour.maxGroupSize) {
            return ResponseHandler.fail(res, 400, `This tour takes at most ${tour.maxGroupSize} travellers per booking.`);
        }
        if (tour.validity && date > tour.validity) {
            return ResponseHandler.fail(res, 400, `This tour runs until ${tour.validity.toISOString().slice(0, 10)}. Please pick an earlier date.`);
        }

        // Prices, add-ons and coupons are all worked out here, never trusted from the client.
        const pricing = await priceBooking({ tour, numberOfTravelers, addons, couponCode, currency: requestedCurrency, choice });
        const { currency } = pricing;
        // Pay in full now, or an advance now and the rest in cash on the trip
        const split = splitPayment(pricing.totalAmount, { plan: paymentPlan, percent: advancePercent }, await SiteSettings.load());

        const booking = await Booking.insert({
            user: req.user._id,
            tour: tour._id,
            travelDate: date,
            numberOfTravelers,
            contactInfo: {
                firstName: contactInfo?.firstName,
                lastName: contactInfo?.lastName,
                email: contactInfo?.email,
                phone: contactInfo?.phone,
            },
            addons: pricing.addons,
            packageChoice: pricing.packageChoice,
            subtotalAmount: pricing.subtotalAmount,
            coupon: pricing.coupon || null,
            totalAmount: pricing.totalAmount,
            currency,
            unitPrice: pricing.unitPrice,
            tourCurrency: pricing.tourCurrency,
            exchangeRate: pricing.exchangeRate,
            baseCurrency: pricing.baseCurrency,
            baseAmount: pricing.baseAmount,
            ...split,
            specialRequests,
            status: 'pending'
        });

        let checkout = null;
        const gateway = pricing.totalAmount > 0 ? await payments.active() : null;
        const unpaid = !gateway && pricing.totalAmount > 0;
        if (unpaid && !config.payments.confirmWithoutGateway) {
            // The live site can't take the payment: the booking waits for the team, it is never confirmed for free
            logger.error('No payment gateway is set up: booking left for the team', { bookingId: booking._id });
            sendAdminAlert(`Booking to confirm by hand: ${tour.title}`, [
                ['Why', 'Online payment is not set up, so nothing was charged'],
                ['Traveller', `${booking.contactInfo.firstName} ${booking.contactInfo.lastName}`],
                ['Email', booking.contactInfo.email],
                ['Phone', booking.contactInfo.phone],
                ['Travel date', new Date(booking.travelDate).toDateString()],
                ['Travellers', booking.numberOfTravelers],
                ['Total', formatMoney(booking.totalAmount, booking.currency)],
            ], { replyTo: booking.contactInfo.email }).catch(() => {});
        } else if (!gateway) {
            // Nothing to pay, or a developer's computer without a gateway: confirm straight away.
            await confirmBooking(booking);
        } else {
            try {
                // An order for exactly this amount; the browser pays it in Razorpay Checkout or Stripe's form
                // Only the advance is charged online when the traveller chose to pay the rest in cash
                checkout = await gateway.createCheckout({
                    amount: split.advanceAmount,
                    currency,
                    receipt: `booking_${booking._id}`,
                    notes: { bookingId: booking._id, userId: String(req.user._id), tour: tour.title.slice(0, 200) },
                    description: tour.title,
                });
                checkout.prefill = {
                    name: `${booking.contactInfo.firstName} ${booking.contactInfo.lastName}`.trim(),
                    email: booking.contactInfo.email,
                    contact: booking.contactInfo.phone,
                };

                const payment = await Payment.insert({
                    booking: booking._id,
                    user: req.user._id,
                    amount: split.advanceAmount,
                    currency,
                    method: gateway.name,
                    gatewayOrderId: checkout.orderId,
                    status: 'pending'
                });

                booking.paymentId = payment._id;
                await Booking.save(booking);
            } catch (gatewayErr) {
                // Don't tell the traveller they're booked when payment can't even start.
                logger.error(`${gateway.label} checkout could not start`, { error: gatewayErr?.error?.description || gatewayErr.message, bookingId: booking._id });
                booking.status = 'cancelled';
                await Booking.save(booking);
                return ResponseHandler.fail(res, 502, 'Payments are unavailable right now. Please try again shortly.');
            }
        }

        const populatedBooking = await populateBooking(await Booking.findById(booking._id));

        return ResponseHandler.success(res, {
            booking: populatedBooking,
            checkout,
            // No payment to make now: the team will be in touch
            awaitingTeam: unpaid && populatedBooking.status === 'pending',
        }, 'Booking created successfully');
    } catch (err) {
        if (err instanceof BookingError) return ResponseHandler.fail(res, err.status, err.message);
        if (err.name === 'ValidationError') return ResponseHandler.fail(res, 400, validationText(err));
        logger.error('Error creating booking', { error: err.message });
        return ResponseHandler.error(res, 500, 'Failed to create booking');
    }
};

// GET /bookings - Get user's bookings
exports.getUserBookings = async (req, res) => {
    try {
        const { status } = req.query;
        const { page, limit, offset } = paging(req.query, config.pagination.defaultLimit, 100);
        const where = new Where().add('user_id = ?', req.user._id);
        if (status) where.add('status = ?', String(status));
        await completePastBookings({ user: req.user._id });

        const [bookings, total] = await Promise.all([
            Booking.find({ where: where.sql, args: where.args, order: 'created_at DESC', limit, offset }),
            Booking.count(where.sql, where.args),
        ]);
        await populate(bookings, 'tour', TravelDestination, 'title imageURL location price currency duration');

        return ResponseHandler.success(res, {
            bookings,
            pagination: pageInfo(total, { page, limit })
        }, 'Bookings fetched successfully');
    } catch (err) {
        logger.error('Error fetching user bookings', { error: err.message });
        return ResponseHandler.error(res, 500, 'Failed to fetch bookings');
    }
};

// GET /bookings/:id
exports.getBookingById = async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) return ResponseHandler.fail(res, 404, 'Booking not found');

        if (idOfUser(booking) !== String(req.user._id) && !handlesBookings(req.user)) {
            return ResponseHandler.fail(res, 403, 'Access denied');
        }

        await populateBooking(booking, 'title imageURL location price currency duration itinerary inclusions');
        await populate(booking, 'paymentId', Payment);

        return ResponseHandler.success(res, { booking }, 'Booking fetched successfully');
    } catch (err) {
        logger.error('Error fetching booking', { error: err.message });
        return ResponseHandler.error(res, 500, 'Failed to fetch booking');
    }
};

// PATCH /bookings/:id/cancel  { reason?, refundAmount? }
// Staff cancel with the refund they set. A traveller cancels an unfinished, unpaid checkout at
// once; any other booking becomes a request, because charges depend on the package.
exports.cancelBooking = async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) return ResponseHandler.fail(res, 404, 'Booking not found');

        if (idOfUser(booking) !== String(req.user._id) && !handlesBookings(req.user)) {
            return ResponseHandler.fail(res, 403, 'Access denied');
        }

        const staff = handlesBookings(req.user);
        if (!staff && !(await travellerCanCancelDirectly(booking))) {
            await requestCancellation(booking, { reason: req.body?.reason });
            return ResponseHandler.success(res, { booking, requested: true },
                "We've got your cancellation request. Our team will tell you the charges for your package and the refund before anything is cancelled.");
        }
        await cancelBookingWithRefund(booking, { byAdmin: staff, refundAmount: staff ? req.body?.refundAmount : undefined });
        const message = booking.refundedAmount
            ? `Booking cancelled. ${formatMoney(booking.refundedAmount, booking.currency)} will be refunded to your card.`
            : 'Booking cancelled successfully';
        return ResponseHandler.success(res, { booking }, message);
    } catch (err) {
        if (err instanceof BookingError) return ResponseHandler.fail(res, err.status, err.message);
        logger.error('Error cancelling booking', { error: err.message });
        return ResponseHandler.error(res, 500, 'Failed to cancel booking');
    }
};

// GET /admin/bookings
exports.getAllBookings = async (req, res) => {
    try {
        const { status, search } = req.query;
        const { page, limit, offset } = paging(req.query, config.pagination.adminDefaultLimit);
        const where = new Where();
        // Traveller name, email or the booking reference (the last characters of its id)
        if (search && String(search).trim()) {
            const q = String(search).trim();
            const match = containsAny(['contact_info_email', 'contact_info_first_name', 'contact_info_last_name'], q);
            const parts = [match.sql];
            const args = [...match.args];
            if (isId(q)) { parts.push('id = ?'); args.push(q.toLowerCase()); }
            else if (/^[a-f0-9]{4,23}$/i.test(q)) { parts.push("id LIKE ? ESCAPE '\\'"); args.push(`%${escapeLike(q.toLowerCase())}`); }
            where.add(parts.join(' OR '), ...args);
        }
        await completePastBookings();

        // Counts for the status tabs, with the same search applied
        const statusCounts = await Booking.countBy('status', where.sql, where.args);
        // Travellers waiting for the team to decide their cancellation
        const OPEN_REQUEST = "cancellation_requested_at IS NOT NULL AND status IN ('pending', 'confirmed')";
        const requests = new Where();
        if (where.sql) requests.add(where.sql, ...where.args);
        requests.add(OPEN_REQUEST);
        const requested = await Booking.count(requests.sql, requests.args);
        if (requested) statusCounts.requested = requested;
        // Trips paid with an advance whose cash balance the team still has to collect
        const CASH_DUE = "payment_plan = 'advance' AND balance_amount > 0 AND balance_paid_at IS NULL AND status IN ('confirmed', 'completed')";
        const dues = new Where();
        if (where.sql) dues.add(where.sql, ...where.args);
        dues.add(CASH_DUE);
        const cashDue = await Booking.count(dues.sql, dues.args);
        if (cashDue) statusCounts.cashDue = cashDue;
        if (status === 'requested') where.add(OPEN_REQUEST);
        else if (status === 'cashDue') where.add(CASH_DUE);
        else if (status && status !== 'all') where.add('status = ?', String(status));

        const [bookings, total] = await Promise.all([
            Booking.find({ where: where.sql, args: where.args, order: 'created_at DESC', limit, offset }),
            Booking.count(where.sql, where.args),
        ]);
        await populateBooking(bookings, 'title location price currency');

        return ResponseHandler.success(res, {
            bookings,
            statusCounts,
            statusChanges: STATUS_CHANGES,
            pagination: pageInfo(total, { page, limit })
        }, 'All bookings fetched successfully');
    } catch (err) {
        logger.error('Error fetching all bookings', { error: err.message });
        return ResponseHandler.error(res, 500, 'Failed to fetch bookings');
    }
};

// Which status a booking may move to from each status (the admin menu shows the same choices)
const STATUS_CHANGES = {
    pending: ['confirmed', 'cancelled'],
    confirmed: ['completed', 'cancelled'],
    completed: [],
    cancelled: [],
};

// PATCH /admin/bookings/:id
exports.updateBookingStatus = async (req, res) => {
    try {
        const { status } = req.body;
        const validStatuses = ['pending', 'confirmed', 'cancelled', 'completed'];
        if (!validStatuses.includes(status)) {
            return ResponseHandler.fail(res, 400, 'Invalid status');
        }

        const booking = await Booking.findById(req.params.id);
        if (!booking) return ResponseHandler.fail(res, 404, 'Booking not found');

        // A cancelled (and refunded) or finished trip cannot be reopened from here
        const allowed = STATUS_CHANGES[booking.status] || [];
        if (!allowed.includes(status)) {
            return ResponseHandler.fail(res, 409, `A ${booking.status} booking can't be marked ${status}.`);
        }

        // Cancelling refunds and confirming sends the confirmation, same as the traveller's own flow
        if (status === 'cancelled') {
            // The team sets the refund from the package's cancellation charges (default: all of it)
            await cancelBookingWithRefund(booking, { byAdmin: true, refundAmount: req.body?.refundAmount });
        } else if (status === 'confirmed' && booking.status === 'pending') {
            await confirmBooking(booking);
        } else {
            booking.status = status;
            await Booking.save(booking);
        }
        await populateBooking(booking, 'title location price currency');

        return ResponseHandler.success(res, { booking }, 'Booking status updated successfully');
    } catch (err) {
        if (err instanceof BookingError) return ResponseHandler.fail(res, err.status, err.message);
        logger.error('Error updating booking status', { error: err.message });
        return ResponseHandler.error(res, 500, 'Failed to update booking status');
    }
};

// PATCH /admin/bookings/:id/balance  { received: true | false }
// The traveller paid an advance online; the team collects the rest in cash on the trip and marks it here.
exports.markBalance = async (req, res) => {
    try {
        const booking = await Booking.findById(req.params.id);
        if (!booking) return ResponseHandler.fail(res, 404, 'Booking not found');
        if (booking.paymentPlan !== 'advance' || !(booking.balanceAmount > 0)) {
            return ResponseHandler.fail(res, 400, 'This booking was paid in full; there is no cash balance.');
        }
        if (booking.status === 'cancelled' || booking.status === 'pending') {
            return ResponseHandler.fail(res, 400, booking.status === 'cancelled' ? 'This booking is cancelled.' : 'The advance has not been paid yet.');
        }
        const received = req.body?.received !== false;
        booking.balancePaidAt = received ? new Date() : null;
        await Booking.save(booking);
        await populateBooking(booking, 'title location price currency');
        return ResponseHandler.success(res, { booking }, received
            ? `Cash balance of ${formatMoney(booking.balanceAmount, booking.currency)} marked as received.`
            : 'Cash balance marked as not received.');
    } catch (err) {
        logger.error('Error updating cash balance', { error: err.message });
        return ResponseHandler.error(res, 500, 'Failed to update the cash balance');
    }
};
