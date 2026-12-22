import type { Booking } from "@/types";

/** The short reference shown to travellers and support. */
export const bookingReference = (id: string) => id.slice(-8).toUpperCase();

/** The cancellation policy, in the words the Terms use. */
export const CANCELLATION_POLICY =
    "Cancellation charges depend on the package and how close the travel date is. We always tell you the exact refund before anything is cancelled.";

/**
 * What the traveller can do about cancelling (matches the server):
 * - direct: an unfinished checkout (pending) is simply cancelled
 * - canAsk: any other upcoming trip is a request; the team works out the charges and the refund
 * - requested: they have already asked and are waiting for the team
 */
export function cancellationState(booking: Pick<Booking, "status" | "travelDate" | "cancellationRequestedAt">) {
    const upcoming = (booking.status === "pending" || booking.status === "confirmed")
        && new Date(booking.travelDate).getTime() > Date.now() - 864e5;
    const requested = upcoming && !!booking.cancellationRequestedAt;
    return { direct: upcoming && booking.status === "pending", canAsk: upcoming && !requested, requested };
}
