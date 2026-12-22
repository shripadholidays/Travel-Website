import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import type { Booking } from '@/types';
import type { PaymentCheckout } from '@/lib/checkout';

interface CreateBookingPayload {
    tour: string;
    travelDate: string;
    numberOfTravelers: number;
    contactInfo: {
        firstName: string;
        lastName: string;
        email: string;
        phone: string;
    };
    /** What the traveller pays in (falls back to the site's base currency) */
    currency?: string;
    // Add-ons and coupons are priced by the server
    addons?: { name: string }[];
    /** Pay in full now, or an advance now (one of the offered percentages) and the rest in cash on the trip */
    paymentPlan?: 'full' | 'advance';
    advancePercent?: number;
    couponCode?: string;
    /** Trip length and hotel class; the server prices them */
    choice?: { duration?: number; hotelClass?: string };
    specialRequests?: string;
}

export function useUserBookings() {
    return useQuery({
        queryKey: ['bookings', 'mine'],
        queryFn: () => api.get<{ bookings: Booking[] }>('/bookings'),
    });
}

export function useBooking(id: string) {
    return useQuery({
        queryKey: ['bookings', id],
        queryFn: () => api.get<{ booking: Booking }>(`/bookings/${id}`),
        enabled: !!id,
    });
}

export function useCreateBooking() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (data: CreateBookingPayload) =>
            api.post<{ booking: Booking; checkout?: PaymentCheckout | null; awaitingTeam?: boolean }>('/bookings', data),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['bookings'] }),
    });
}

export function useCancelBooking() {
    const queryClient = useQueryClient();
    return useMutation({
        // Cancels an unfinished checkout, or asks the team to cancel (requested: true)
        mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
            api.patch<{ booking: Booking; requested?: boolean }>(`/bookings/${id}/cancel`, { reason }),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['bookings'] }),
    });
}
