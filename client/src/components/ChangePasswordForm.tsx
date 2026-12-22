import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { BalloonSpinner } from "@/components/brand/Brand";
import { toast } from 'sonner';
import { api } from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';

/** Change the password with the current one, or add a first password to a Google-only account. */
export function ChangePasswordForm() {
    const { user, refreshUser } = useAuth();
    const hasPassword = user?.hasPassword ?? user?.authProvider !== 'google';
    const [current, setCurrent] = useState('');
    const [next, setNext] = useState('');
    const [again, setAgain] = useState('');
    const [show, setShow] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        if (next.length < 6) return setError('The new password must be at least 6 characters.');
        if (next !== again) return setError('The two new passwords do not match.');
        setBusy(true);
        try {
            await api.post('/auth/change-password', { currentPassword: hasPassword ? current : undefined, newPassword: next });
            toast.success(hasPassword ? 'Password changed' : 'Password set. You can now sign in with your email too.');
            setCurrent(''); setNext(''); setAgain('');
            await refreshUser();
        } catch (err) {
            setError((err as Error).message || 'Could not change the password.');
        } finally {
            setBusy(false);
        }
    };

    const type = show ? 'text' : 'password';
    return (
        <div className="mt-10 pt-8 border-t border-slate-100 max-w-lg">
            <h3 className="font-bold text-brand-blue mb-1">{hasPassword ? 'Change password' : 'Set a password'}</h3>
            <p className="text-sm text-muted-foreground mb-4">
                {hasPassword
                    ? 'Enter your current password, then the new one.'
                    : 'You sign in with Google. Add a password if you also want to sign in with your email.'}
            </p>
            {error && <p role="alert" className="mb-3 bg-red-50 text-red-600 text-sm p-3 rounded-xl border border-red-200">{error}</p>}
            <form onSubmit={submit} className="space-y-3">
                {hasPassword && (
                    <div className="space-y-1.5">
                        <div className="flex items-center justify-between">
                            <Label htmlFor="pw-current">Current password</Label>
                            <Link to="/forgot-password" className="text-xs text-brand-orange hover:underline font-medium">Forgot it?</Link>
                        </div>
                        <Input id="pw-current" type={type} className="h-11 rounded-xl" value={current}
                            onChange={(e) => setCurrent(e.target.value)} autoComplete="current-password" required />
                    </div>
                )}
                <div className="space-y-1.5">
                    <Label htmlFor="pw-new">New password</Label>
                    <Input id="pw-new" type={type} className="h-11 rounded-xl" value={next}
                        onChange={(e) => setNext(e.target.value)} autoComplete="new-password" minLength={6} required />
                </div>
                <div className="space-y-1.5">
                    <Label htmlFor="pw-again">New password again</Label>
                    <Input id="pw-again" type={type} className="h-11 rounded-xl" value={again}
                        onChange={(e) => setAgain(e.target.value)} autoComplete="new-password" minLength={6} required />
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                    <Button type="submit" variant="brand" className="rounded-full px-6" disabled={busy}>
                        {busy ? <><BalloonSpinner className="mr-2" /> Saving…</> : hasPassword ? 'Change password' : 'Set password'}
                    </Button>
                    <button type="button" onClick={() => setShow((s) => !s)} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
                        {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />} {show ? 'Hide' : 'Show'} passwords
                    </button>
                </div>
            </form>
        </div>
    );
}
