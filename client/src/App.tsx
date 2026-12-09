import { lazy, Suspense } from 'react';
import { useAuth } from '@/context/AuthContext';
import { adminHome } from '@/lib/admin-access';
import { createBrowserRouter, RouterProvider, Outlet, Navigate } from 'react-router-dom';
import { MainLayout } from '@/layouts/MainLayout';
import { Home } from '@/pages/Home';
import { ProtectedRoute } from '@/components/ProtectedRoute';
import { NotFound } from '@/pages/NotFound';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ProtectedAdminRoute } from '@/components/ProtectedAdminRoute';
import { Spinner } from '@/components/ui/spinner';
import { AuthProvider } from '@/context/AuthContext';
import { CurrencyProvider } from '@/context/CurrencyContext';
import { Toaster } from 'sonner';
import { UndoToasts } from '@/components/admin/UndoToasts';
import { useTheme } from '@/lib/theme';
import { FeatureRoute } from '@/components/FeatureGate';

// Lazily loaded: every page but the homepage, so the first visit downloads only what it shows
const SearchPage = lazy(() => import('@/pages/SearchPage').then((m) => ({ default: m.SearchPage })));
const CollectionsPage = lazy(() => import('@/pages/Collections').then((m) => ({ default: m.CollectionsPage })));
const CollectionDetails = lazy(() => import('@/pages/CollectionDetails').then((m) => ({ default: m.CollectionDetails })));
const DestinationsPage = lazy(() => import('@/pages/Destinations').then((m) => ({ default: m.DestinationsPage })));
const BlogPage = lazy(() => import('@/pages/Blog').then((m) => ({ default: m.BlogPage })));
const LoginPage = lazy(() => import('@/pages/Login').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('@/pages/Register').then((m) => ({ default: m.RegisterPage })));
const DestinationDetails = lazy(() => import('@/pages/DestinationDetails').then((m) => ({ default: m.DestinationDetails })));
const BlogDetails = lazy(() => import('@/pages/BlogDetails').then((m) => ({ default: m.BlogDetails })));
const AboutPage = lazy(() => import('@/pages/About').then((m) => ({ default: m.AboutPage })));
const ContactPage = lazy(() => import('@/pages/Contact').then((m) => ({ default: m.ContactPage })));
const PhotoCreditsPage = lazy(() => import('@/pages/PhotoCredits').then((m) => ({ default: m.PhotoCreditsPage })));
const PrivacyPage = lazy(() => import('@/pages/Privacy').then((m) => ({ default: m.PrivacyPage })));
const TermsPage = lazy(() => import('@/pages/Terms').then((m) => ({ default: m.TermsPage })));
const FAQPage = lazy(() => import('@/pages/FAQ').then((m) => ({ default: m.FAQPage })));
const TripBuilderPage = lazy(() => import('@/pages/TripBuilder').then((m) => ({ default: m.TripBuilderPage })));
const AdminCustomTrips = lazy(() => import('@/pages/admin/AdminCustomTrips').then((m) => ({ default: m.AdminCustomTrips })));
const TourDetails = lazy(() => import('@/pages/TourDetails').then((m) => ({ default: m.TourDetails })));
const Dashboard = lazy(() => import('@/pages/Dashboard').then((m) => ({ default: m.Dashboard })));
const BookingPage = lazy(() => import('@/pages/BookingPage').then((m) => ({ default: m.BookingPage })));
const WriteArticle = lazy(() => import('@/pages/WriteArticle').then((m) => ({ default: m.WriteArticle })));
const BookingReceipt = lazy(() => import('@/pages/BookingReceipt').then((m) => ({ default: m.BookingReceipt })));
const ForgotPasswordPage = lazy(() => import('@/pages/ForgotPassword').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('@/pages/ResetPassword').then((m) => ({ default: m.ResetPasswordPage })));
const VerifyEmailPage = lazy(() => import('@/pages/VerifyEmail').then((m) => ({ default: m.VerifyEmailPage })));
const FlightsPage = lazy(() => import('@/pages/Flights').then((m) => ({ default: m.FlightsPage })));
const HotelsPage = lazy(() => import('@/pages/Hotels').then((m) => ({ default: m.HotelsPage })));
const HotelDetailsPage = lazy(() => import('@/pages/HotelDetails').then((m) => ({ default: m.HotelDetailsPage })));
const TravelCheckoutRoute = lazy(() => import('@/pages/TravelCheckout').then((m) => ({ default: m.TravelCheckoutRoute })));
const AdminLayout = lazy(() => import('@/layouts/AdminLayout').then((m) => ({ default: m.AdminLayout })));

// Admin pages
const AdminDashboard = lazy(() => import('@/pages/admin/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const AdminSettings = lazy(() => import('@/pages/admin/AdminSettings').then((m) => ({ default: m.AdminSettings })));
const AdminTours = lazy(() => import('@/pages/admin/AdminTours').then((m) => ({ default: m.AdminTours })));
const AdminTourForm = lazy(() => import('@/pages/admin/AdminTourForm').then((m) => ({ default: m.AdminTourForm })));
const AdminBookings = lazy(() => import('@/pages/admin/AdminBookings').then((m) => ({ default: m.AdminBookings })));
const AdminUsers = lazy(() => import('@/pages/admin/AdminUsers').then((m) => ({ default: m.AdminUsers })));
const AdminDestinations = lazy(() => import('@/pages/admin/AdminDestinations').then((m) => ({ default: m.AdminDestinations })));
const AdminBlog = lazy(() => import('@/pages/admin/AdminBlog').then((m) => ({ default: m.AdminBlog })));
const AdminContent = lazy(() => import('@/pages/admin/AdminContent').then((m) => ({ default: m.AdminContent })));
const AdminHomepage = lazy(() => import('@/pages/admin/AdminHomepage').then((m) => ({ default: m.AdminHomepage })));
const AdminAbout = lazy(() => import('@/pages/admin/AdminAbout').then((m) => ({ default: m.AdminAbout })));
const AdminFAQ = lazy(() => import('@/pages/admin/AdminFAQ').then((m) => ({ default: m.AdminFAQ })));
const AdminCollections = lazy(() => import('@/pages/admin/AdminCollections').then((m) => ({ default: m.AdminCollections })));
const AdminInquiries = lazy(() => import('@/pages/admin/AdminInquiries').then((m) => ({ default: m.AdminInquiries })));
const AdminSubscribers = lazy(() => import('@/pages/admin/AdminSubscribers').then((m) => ({ default: m.AdminSubscribers })));
const AdminReviews = lazy(() => import('@/pages/admin/AdminReviews').then((m) => ({ default: m.AdminReviews })));
const AdminPayments = lazy(() => import('@/pages/admin/AdminPayments').then((m) => ({ default: m.AdminPayments })));
const AdminCoupons = lazy(() => import('@/pages/admin/AdminCoupons').then((m) => ({ default: m.AdminCoupons })));
const AdminActivity = lazy(() => import('@/pages/admin/AdminActivity').then((m) => ({ default: m.AdminActivity })));
const AdminTravelOrders = lazy(() => import('@/pages/admin/AdminTravelOrders').then((m) => ({ default: m.AdminTravelOrders })));

const PageFallback = () => (
    <div className="min-h-screen flex items-center justify-center">
        <Spinner label="Loading…" />
    </div>
);

const RootLayout = () => {
    return (
        <AuthProvider>
            <CurrencyProvider>
                <ErrorBoundary>
                    <Suspense fallback={<PageFallback />}>
                        <Outlet />
                    </Suspense>
                </ErrorBoundary>
                <ThemedToaster />
                <UndoToasts />
            </CurrencyProvider>
        </AuthProvider>
    );
};

const AdminHomeRedirect = () => {
    const { user } = useAuth();
    return <Navigate to={adminHome(user)} replace />;
};

const router = createBrowserRouter([
    {
        element: <RootLayout />,
        children: [
            {
                path: "/",
                element: <MainLayout />,
                children: [
                    { index: true, element: <Home /> },
                    { path: "tour/:id", element: <TourDetails /> },
                    { path: "tours", element: <SearchPage /> },
                    // Flights & hotels: render the normal 404 when switched off (lazy chunks never load)
                    { path: "flights", element: <FeatureRoute feature="flights"><FlightsPage /></FeatureRoute> },
                    { path: "hotels", element: <FeatureRoute feature="hotels"><HotelsPage /></FeatureRoute> },
                    { path: "hotels/:id", element: <FeatureRoute feature="hotels"><HotelDetailsPage /></FeatureRoute> },
                    { path: "destinations", element: <DestinationsPage /> },
                    { path: "destinations/:slug", element: <DestinationDetails /> },
                    { path: "collections", element: <CollectionsPage /> },
                    { path: "collections/:slug", element: <CollectionDetails /> },
                    { path: "blog", element: <BlogPage /> },
                    { path: "about", element: <AboutPage /> },
                    { path: "contact", element: <ContactPage /> },
                    { path: "build-trip", element: <TripBuilderPage /> },
                    { path: "privacy", element: <PrivacyPage /> },
                    { path: "photo-credits", element: <PhotoCreditsPage /> },
                    { path: "terms", element: <TermsPage /> },
                    { path: "faq", element: <FAQPage /> },
                    { path: "blog/:slug", element: <BlogDetails /> },
                    { path: "login", element: <LoginPage /> },
                    { path: "register", element: <RegisterPage /> },
                    { path: "forgot-password", element: <ForgotPasswordPage /> },
                    { path: "reset-password/:token", element: <ResetPasswordPage /> },
                    { path: "verify-email/:token", element: <VerifyEmailPage /> },
                    {
                        element: <ProtectedRoute />,
                        children: [
                            { path: "dashboard", element: <Dashboard /> },
                            { path: "book", element: <BookingPage /> },
                            { path: "bookings/:id", element: <BookingReceipt /> },
                            { path: "write-article", element: <WriteArticle /> },
                            { path: "checkout/travel/:kind/:offerId", element: <TravelCheckoutRoute /> },
                        ]
                    },
                ],
            },

            // Admin area. Its address is kept private on purpose; the server only
            // lets the owner account in (server/src/config/permissions.js).
            {
                path: "/office-bsbk03k",
                element: <ProtectedAdminRoute />,
                children: [
                    {
                        element: <AdminLayout />,
                        children: [
                            // Dashboard
                            { path: "dashboard", element: <AdminDashboard /> },

                            // Content management
                            { path: "homepage", element: <AdminHomepage /> },
                            { path: "about", element: <AdminAbout /> },
                            { path: "faq", element: <AdminFAQ /> },

                            // Catalog
                            { path: "tours", element: <AdminTours /> },
                            { path: "tours/new", element: <AdminTourForm /> },
                            { path: "tours/:id/edit", element: <AdminTourForm /> },
                            { path: "destinations", element: <AdminDestinations /> },
                            { path: "collections", element: <AdminCollections /> },

                            // Operations
                            { path: "bookings", element: <AdminBookings /> },
                            { path: "custom-trips", element: <AdminCustomTrips /> },
                            { path: "payments", element: <AdminPayments /> },
                            { path: "travel-orders", element: <AdminTravelOrders /> },
                            { path: "reviews", element: <AdminReviews /> },

                            // Community
                            { path: "users", element: <AdminUsers /> },
                            { path: "inquiries", element: <AdminInquiries /> },
                            { path: "subscribers", element: <AdminSubscribers /> },
                            { path: "blog", element: <AdminBlog /> },
                            { path: "write-article", element: <WriteArticle /> },

                            // Legacy redirect: /admin/content → homepage
                            { path: "content", element: <AdminContent /> },

                            // Coupons
                            { path: "coupons", element: <AdminCoupons /> },

                            // System
                            { path: "settings", element: <AdminSettings /> },
                            { path: "activity", element: <AdminActivity /> },
                            // /admin on its own: the right first page for the role
                            { index: true, element: <AdminHomeRedirect /> },
                        ]
                    },
                ]
            },

            {
                path: "*",
                element: <MainLayout />,
                children: [{ path: "*", element: <NotFound /> }]
            }
        ]
    }
]);

function App() {
    return <RouterProvider router={router} />;
}

export default App;

// Toasts follow the light/dark setting
function ThemedToaster() {
    const { resolvedTheme } = useTheme();
    return <Toaster richColors position="top-right" theme={resolvedTheme} />;
}
