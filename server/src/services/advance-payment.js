/**
 * Paying for a tour in two parts: an advance online when booking (a percentage the team sets in
 * Admin > Payments), and the rest in cash during the trip, collected by the team.
 */
const { BookingError } = require('./booking-errors');

const round2 = (n) => Math.round(Number(n) * 100) / 100;

/** The percentages travellers may choose from, or [] when advance payment is switched off. */
function advanceOptions(settings) {
    const a = settings?.advancePayment;
    if (!a?.enabled) return [];
    return [...new Set((a.percents || []).map(Number).filter((p) => Number.isInteger(p) && p > 0 && p < 100))].sort((x, y) => x - y);
}

/** Problems with the admin's choices, or null. */
function checkAdvanceSettings(a) {
    if (!a || typeof a !== 'object') return null;
    const list = a.percents ?? [];
    if (!Array.isArray(list) || list.some((p) => !Number.isInteger(Number(p)) || Number(p) < 5 || Number(p) > 90)) {
        return 'Advance percentages are whole numbers from 5 to 90.';
    }
    if (new Set(list.map(Number)).size !== list.length) return 'Each advance percentage only once, please.';
    if (list.length > 5) return 'Offer at most 5 advance choices.';
    if (a.enabled && list.length === 0) return 'Add at least one percentage, or switch advance payment off.';
    return null;
}

/**
 * What the traveller pays now and later for a total. plan "full" (default) pays everything now;
 * plan "advance" pays `percent` now, which must be one of the choices on offer.
 */
function splitPayment(total, { plan = 'full', percent } = {}, settings) {
    if (plan !== 'advance' || !(total > 0)) {
        return { paymentPlan: 'full', advancePercent: null, advanceAmount: round2(total), balanceAmount: 0 };
    }
    const pct = Number(percent);
    if (!advanceOptions(settings).includes(pct)) {
        throw new BookingError(400, 'That advance payment option is not available. Please choose another.');
    }
    const advanceAmount = round2((total * pct) / 100);
    return { paymentPlan: 'advance', advancePercent: pct, advanceAmount, balanceAmount: round2(total - advanceAmount) };
}

module.exports = { advanceOptions, checkAdvanceSettings, splitPayment };
