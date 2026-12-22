import type { Booking } from "@/types";

/** Same rounding as the server (services/advance-payment.js), so the amounts match what is charged. */
const round2 = (n: number) => Math.round(n * 100) / 100;

/** The percentages on offer, smallest first ([] when the admin switched advance payment off). */
export function advanceOptions(settings?: { enabled: boolean; percents: number[] }): number[] {
    if (!settings?.enabled) return [];
    return [...new Set((settings.percents ?? []).map(Number).filter((p) => Number.isInteger(p) && p > 0 && p < 100))].sort((a, b) => a - b);
}

/** What is paid now and what is left for cash on the trip. percent null = pay in full. */
export function splitTotal(total: number, percent: number | null) {
    if (!percent || !(total > 0)) return { now: round2(total), later: 0 };
    const now = round2((total * percent) / 100);
    return { now, later: round2(total - now) };
}

/** A booking's cash balance: whether there is one, and whether the team has collected it. */
export function cashBalance(b: Pick<Booking, "paymentPlan" | "balanceAmount" | "balancePaidAt" | "status">) {
    const has = b.paymentPlan === "advance" && (b.balanceAmount ?? 0) > 0 && b.status !== "cancelled";
    return { has, paid: has && !!b.balancePaidAt, due: has && !b.balancePaidAt };
}
