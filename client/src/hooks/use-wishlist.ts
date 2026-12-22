import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import type { Wishlist } from '@/types';

/** The signed-in traveller's saved tours. Visitors who aren't signed in have none, so nothing is asked. */
export function useWishlist() {
    const { user } = useAuth();
    return useQuery({
        queryKey: ['wishlist', user?._id],
        queryFn: () => api.get<{ wishlist: Wishlist }>('/wishlist'),
        enabled: !!user,
    });
}

export function useAddToWishlist() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (tourId: string) =>
            api.post<{ wishlist: Wishlist }>(`/wishlist/${tourId}`),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wishlist'] }),
    });
}

export function useRemoveFromWishlist() {
    const queryClient = useQueryClient();
    return useMutation({
        mutationFn: (tourId: string) =>
            api.delete<{ wishlist: Wishlist }>(`/wishlist/${tourId}`),
        onSuccess: () => queryClient.invalidateQueries({ queryKey: ['wishlist'] }),
    });
}
