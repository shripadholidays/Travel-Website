import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { AdminSignIn } from '@/components/admin/AdminSignIn';
import { Spinner } from '@/components/ui/spinner';
import { adminHome, canOpenAdminPath, isStaff } from '@/lib/admin-access';

export const ProtectedAdminRoute = () => {
    const { isAuthenticated, isLoading, user } = useAuth();
    const location = useLocation();

    if (isLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center">
                <Spinner />
            </div>
        );
    }

    // The admin address has its own password-only sign-in, shown in place (no redirect)
    if (!isAuthenticated) return <AdminSignIn />;
    if (!isStaff(user)) return <AdminSignIn signedInAs={user?.email} />;

    // Each role only opens the pages it works on
    if (!canOpenAdminPath(user, location.pathname)) {
        return <Navigate to={adminHome(user)} replace />;
    }

    return <Outlet />;
};
