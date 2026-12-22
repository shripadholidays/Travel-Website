import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ui/alert-dialog";
import { Textarea } from "@/components/ui/textarea";
import { useCancelBooking } from "@/hooks/use-bookings";
import { CANCELLATION_POLICY, cancellationState } from "@/lib/bookings";
import type { Booking } from "@/types";

/**
 * Cancelling a booking, from the dashboard or the booking page. An unfinished checkout is simply
 * cancelled; any other trip becomes a request, because the charges depend on the package and the
 * team tells the traveller the refund before anything is cancelled.
 */
export function CancelBookingDialog({ booking, onClose }: { booking: Booking | null; onClose: () => void }) {
    const cancelBooking = useCancelBooking();
    const [reason, setReason] = useState("");
    useEffect(() => setReason(""), [booking?._id]);
    const direct = booking ? cancellationState(booking).direct : false;

    const submit = () => {
        if (!booking) return;
        cancelBooking.mutate({ id: booking._id, reason: reason.trim() || undefined }, {
            onSuccess: (data) => {
                toast.success(data.requested
                    ? "Request sent. We'll tell you the charges for your package and your refund before anything is cancelled."
                    : "Booking cancelled.");
                onClose();
            },
            onError: (err: Error) => toast.error(err.message || "Couldn't send that. Please try again or message us."),
        });
    };

    return (
        <ConfirmDialog
            open={!!booking}
            onOpenChange={(o) => !o && onClose()}
            title={direct ? "Cancel this booking?" : "Ask to cancel this trip?"}
            description={direct
                ? "You haven't paid for this booking yet, so it is simply cancelled."
                : `${CANCELLATION_POLICY} Nothing changes until our team confirms it with you.`}
            confirmLabel={direct ? "Cancel booking" : "Send request"}
            cancelLabel="Keep my trip"
            destructive={direct}
            loading={cancelBooking.isPending}
            onConfirm={submit}
        >
            {!direct && (
                <div className="space-y-1.5">
                    <label htmlFor="cancel-reason" className="text-sm font-medium">Anything we should know? <span className="text-muted-foreground font-normal">(optional)</span></label>
                    <Textarea
                        id="cancel-reason"
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        maxLength={1000}
                        rows={3}
                        placeholder="For example, a change of dates might cost less than cancelling."
                    />
                </div>
            )}
        </ConfirmDialog>
    );
}
