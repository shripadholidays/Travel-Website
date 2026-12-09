import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { api } from '@/services/api';

interface UndoDetail { token: string; expiresAt: string; message?: string }

/**
 * After a delete the server can take back, shows "Deleted · Undo" until the undo window
 * (2 minutes) runs out. Undo puts everything back and reloads the lists.
 */
export function UndoToasts() {
    const queryClient = useQueryClient();

    useEffect(() => {
        const onUndo = (e: Event) => {
            const { token, expiresAt, message } = (e as CustomEvent<UndoDetail>).detail;
            const left = new Date(expiresAt).getTime() - Date.now();
            if (!(left > 1000)) return;
            // Let the page show its own "deleted" message first, then replace it with this one
            setTimeout(() => {
                toast.dismiss();
                toast(message || 'Deleted', {
                    id: `undo-${token}`,
                    description: 'Deleted by mistake? You can undo this for 2 minutes.',
                    duration: left - 500,
                    action: {
                        label: 'Undo',
                        onClick: async () => {
                            const id = toast.loading('Restoring…');
                            try {
                                await api.post(`/undo/${token}`);
                                await queryClient.invalidateQueries();
                                toast.success('Restored', { id });
                            } catch (err) {
                                toast.error((err as Error).message || 'Could not undo', { id });
                            }
                        },
                    },
                });
            }, 0);
        };
        window.addEventListener('pyt:undo', onUndo);
        return () => window.removeEventListener('pyt:undo', onUndo);
    }, [queryClient]);

    return null;
}
