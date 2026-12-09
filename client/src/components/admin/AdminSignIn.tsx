import { useState } from 'react';
import { Eye, EyeOff, Loader2, Lock, Mail } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Logo } from '@/components/ui/Logo';
import { PageTitle } from '@/components/PageTitle';

/**
 * Sign-in shown on the admin address itself. Email and password only: the server never
 * gives admin access to a Google session, so there is no Google button and no sign-up link.
 */
export function AdminSignIn({ signedInAs }: { signedInAs?: string }) {
    const { loginWithEmail } = useAuth();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setBusy(true);
        try {
            await loginWithEmail(email.trim(), password);
            // The guard re-checks the account; a non-admin account ends up back here with a note
        } catch (err) {
            setError((err as Error).message || 'Sign-in failed. Please try again.');
        } finally {
            setBusy(false);
        }
    };

    return (
        <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4 py-12">
            <PageTitle title="Sign in" noIndex />
            <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm space-y-6">
                <div className="space-y-3">
                    <Logo />
                    <h1 className="text-2xl font-display font-bold tracking-tight">Admin sign in</h1>
                    <p className="text-sm text-muted-foreground">Use the admin email and password.</p>
                </div>

                {signedInAs && !error && (
                    <p className="text-sm text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                        You are signed in as {signedInAs}, which cannot open the admin panel. Sign in with the admin password below.
                    </p>
                )}
                {error && (
                    <p role="alert" className="bg-red-50 text-red-600 text-sm p-3 rounded-xl border border-red-200">{error}</p>
                )}

                <form onSubmit={submit} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="admin-email">Email</Label>
                        <div className="relative">
                            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <Input id="admin-email" type="email" className="pl-10 h-11 rounded-xl" value={email}
                                onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <Label htmlFor="admin-password">Password</Label>
                        <div className="relative">
                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                            <Input id="admin-password" type={showPassword ? 'text' : 'password'} className="pl-10 pr-10 h-11 rounded-xl"
                                value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" required />
                            <button type="button" onClick={() => setShowPassword((s) => !s)}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                aria-label={showPassword ? 'Hide password' : 'Show password'}>
                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                        </div>
                    </div>
                    <Button type="submit" variant="brand" className="w-full h-11 rounded-xl" disabled={busy}>
                        {busy ? <><Loader2 className="h-4 w-4 animate-spin mr-2" /> Signing in…</> : 'Sign in'}
                    </Button>
                </form>
            </div>
        </div>
    );
}
