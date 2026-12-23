import React, { useEffect, useState, Suspense, lazy } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import axiosInstance from "../utils/axiosConfig";
import { toast } from "react-toastify";
import Sidebar from "../components/Sidebar";
import PageLoader from "../components/PageLoader";
import NotificationBell from "../components/NotificationBell";
// Eager (not lazy): the driver's incoming-request popup must listen on the
// socket on every page, so it's always mounted.
import IncomingRideRequestModal from "../components/IncomingRideRequestModal";
import { API_BASE_URL } from "../utils/constants";
import { fetchPendingReviews } from "../services/reviewService";
import { AssistantProvider } from "../assistant/AssistantContext";
import { clearAuthTokens } from "../utils/authToken";
import { TAB_ROUTES } from "../router";
import "../styles/dashboard.css";

// Lazy-loaded so each dark full-bleed view (and its CSS) only loads when shown.
const DashboardHome = lazy(() => import("../components/DashboardHome"));
const ProfilePage = lazy(() => import("../components/ProfilePage"));
const VehicleManager = lazy(() => import("../components/VehicleManager"));
const CreateRideForm = lazy(() => import("../components/CreateRideForm"));
const FindRides = lazy(() => import("../components/FindRides"));
const PersonalRide = lazy(() => import("../components/PersonalRide"));
const DriverRides = lazy(() => import("../components/DriverRides"));
const MyBookings = lazy(() => import("../components/MyBookings"));
const MyRides = lazy(() => import("../components/MyRides"));
const Chats = lazy(() => import("../components/Chats"));
const RideTracking = lazy(() => import("../components/RideTracking"));
const RideHistory = lazy(() => import("../components/RideHistory"));
const ReviewModal = lazy(() => import("../components/ReviewModal"));
const PaymentHistory = lazy(() => import("../components/PaymentHistory"));
const Earnings = lazy(() => import("../components/Earnings"));
const DriverVerification = lazy(() => import("../components/DriverVerification"));
const SafetyCenter = lazy(() => import("../components/SafetyCenter"));
const Support = lazy(() => import("../components/Support"));const Sustainability = lazy(() => import("../components/Sustainability"));
const AssistantWidget = lazy(() => import("../components/assistant/AssistantWidget"));

// localStorage-backed set of reviews the user chose to "Skip For Now", so the
// auto-prompt doesn't reappear every time navigating between pages remounts the
// dashboard and re-fetches the still-pending reviews from the server.
const SKIPPED_REVIEWS_KEY = "rs-skipped-reviews";
const reviewKey = (r) => `${r?.rideId || ""}:${r?.reviewee?._id || ""}`;
const getSkippedReviews = () => {
    try { return new Set(JSON.parse(localStorage.getItem(SKIPPED_REVIEWS_KEY) || "[]")); }
    catch { return new Set(); }
};
const addSkippedReviews = (keys) => {
    try {
        const s = getSkippedReviews();
        keys.forEach((k) => s.add(k));
        localStorage.setItem(SKIPPED_REVIEWS_KEY, JSON.stringify([...s]));
    } catch { /* ignore */ }
};

const Dashboard = () => {
    const [user, setUser] = useState(null);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    // Live ride tracking overlay (full-screen) — holds the rideId being tracked.
    const [trackingRideId, setTrackingRideId] = useState(null);

    // ---- Swipe-to-open/close the mobile sidebar ----
    // Right-swipe starting from the left edge opens the drawer; left-swipe (while
    // open) closes it. Touch-only, so desktop is unaffected. Mirrors native app
    // navigation-drawer behavior.
    useEffect(() => {
        const EDGE_PX = 28;      // how close to the left edge an "open" swipe must start
        const THRESHOLD = 55;    // min horizontal travel to count as a swipe
        let startX = null, startY = null, tracking = false;

        const onStart = (e) => {
            if (window.innerWidth > 768) return; // mobile only
            const t = e.touches[0];
            startX = t.clientX; startY = t.clientY;
            // Track an OPEN gesture only when starting near the left edge while
            // closed; track a CLOSE gesture anywhere while the drawer is open.
            tracking = sidebarOpen || startX <= EDGE_PX;
        };
        const onEnd = (e) => {
            if (!tracking || startX == null) { tracking = false; startX = null; return; }
            const t = e.changedTouches[0];
            const dx = t.clientX - startX;
            const dy = t.clientY - startY;
            // Mostly-horizontal swipe past the threshold.
            if (Math.abs(dx) > THRESHOLD && Math.abs(dx) > Math.abs(dy)) {
                if (dx > 0 && !sidebarOpen) setSidebarOpen(true);
                else if (dx < 0 && sidebarOpen) setSidebarOpen(false);
            }
            startX = startY = null; tracking = false;
        };

        document.addEventListener("touchstart", onStart, { passive: true });
        document.addEventListener("touchend", onEnd, { passive: true });
        return () => {
            document.removeEventListener("touchstart", onStart);
            document.removeEventListener("touchend", onEnd);
        };
    }, [sidebarOpen]);

    // Queue of reviews the user still owes after completed rides. The first item
    // is surfaced as an auto-opening review modal (user can Skip).
    const [reviewQueue, setReviewQueue] = useState([]);
    const activeReview = reviewQueue[0] || null;

    // URL-based tab routing: derive active tab from current path
    const location = useLocation();
    const getTabFromPath = () => {
        const path = location.pathname.replace(/^\//, ""); // remove leading slash
        if (!path || path === "dashboard") return "home";
        const match = TAB_ROUTES.find((r) => r.path === path);
        return match ? match.tab : "home";
    };
    const activeTab = getTabFromPath();

    const navigate = useNavigate();

    // Navigate to a tab by updating the URL
    const setActiveTab = (newTab) => {
        if (newTab === 'home') {
            navigate('/dashboard');
        } else {
            const route = TAB_ROUTES.find((r) => r.tab === newTab);
            navigate(route ? `/${route.path}` : '/dashboard');
        }
    };

    useEffect(() => {
        const checkAuth = async () => {
        try {
                // Try to get user info from API (cookie-based auth)
                const response = await axiosInstance.get(
                    `${API_BASE_URL}/auth/me`
                );
                
                setUser({
                    name: response.data.name,
                    email: response.data.email,
                    id: response.data._id
                });
            fetchRides();
            loadPendingReviews();
        } catch (error) {
                console.error("❌ Auth check failed:", error);
                // Refresh already attempted by the axios interceptor; reaching
                // here means the session is truly gone. Clear and bounce to login.
                clearAuthTokens();
                toast.error("Session expired. Please log in again.");
            navigate("/");
        }
        };

        checkAuth();
    }, [navigate]);

    // Verify the session is still valid (used on mount and after creating a
    // ride). Navigates to login on 401. The My Rides page fetches its own data.
    const fetchRides = async () => {
        try {
            await axiosInstance.get(`${API_BASE_URL}/rides/user-rides`);
        } catch (error) {
            if (error.response?.status === 401) {
                toast.error("Session expired. Please log in again.");
                navigate("/");
            }
        }
    };

    // Load reviews the user still owes (completed rides). Auto-opens the first
    // one as a modal; the rest are surfaced after each submit/skip.
    const loadPendingReviews = async () => {
        try {
            const { data } = await fetchPendingReviews();
            if (Array.isArray(data) && data.length > 0) {
                const skipped = getSkippedReviews();
                const pending = data.filter((r) => !skipped.has(reviewKey(r)));
                if (pending.length > 0) setReviewQueue(pending);
            }
        } catch {
            // Non-critical — silently ignore (e.g. offline or no completed rides).
        }
    };

    // Advance past the current review. On submit we pop it; on skip we clear the
    // queue AND remember the skip in localStorage so it doesn't pop up again on
    // the next page (the user can still review later from Ride History).
    const dismissActiveReview = (skip = false) => {
        setReviewQueue((prev) => {
            if (skip) {
                addSkippedReviews(prev.map(reviewKey));
                return [];
            }
            return prev.slice(1);
        });
    };

    // Wait for the session/user to load before rendering any tab. On a hard
    // reload of a deep route (e.g. /find-rides), `user` is null until checkAuth
    // resolves — rendering tab content against a null user crashes some views
    // (caught by the ErrorBoundary, hence the "Something went wrong" screen that
    // a reload couldn't fix). If auth fails, checkAuth redirects to "/".
    if (!user) {
        return <PageLoader label="Signing you in…" />;
    }

    // Render the dashboard once the user is available.
    return (
        <div className="dashboard-layout">
            <Sidebar 
                user={user}
                activeTab={activeTab}
                setActiveTab={setActiveTab}
                sidebarOpen={sidebarOpen}
                setSidebarOpen={setSidebarOpen}
            />

            {/* Global notification bell — fixed top-right, present on every page. */}
            {user && (
                <div className="rs-global-bell">
                    <NotificationBell
                        user={user}
                        onNavigate={setActiveTab}
                        onTrack={setTrackingRideId}
                    />
                </div>
            )}

            {/* Global incoming ride-request popup (drivers) — appears on any page. */}
            {user && (
                <IncomingRideRequestModal
                    user={user}
                    onNavigate={setActiveTab}
                    activeTab={activeTab}
                />
            )}

            {/* Global AI assistant — floating bottom-right, present on every page. */}
            {user && (
                <AssistantProvider
                    onNavigate={setActiveTab}
                    onTrack={setTrackingRideId}
                    currentPage={activeTab}
                    user={user}
                >
                    <Suspense fallback={null}>
                        <AssistantWidget />
                    </Suspense>
                </AssistantProvider>
            )}

            {activeTab === 'home' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <DashboardHome
                            user={user}
                            onNavigate={setActiveTab}
                            onOpenSidebar={() => setSidebarOpen(true)}
                        />
                    </Suspense>
                </div>
            ) : activeTab === 'profile' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <ProfilePage
                            onOpenSidebar={() => setSidebarOpen(true)}
                            onUserUpdated={(u) => setUser({ name: u.name, email: u.email, id: u._id })}
                            onNavigate={setActiveTab}
                        />
                    </Suspense>
                </div>
            ) : activeTab === 'myVehicle' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <VehicleManager onOpenSidebar={() => setSidebarOpen(true)} />
                    </Suspense>
                </div>
            ) : activeTab === 'createRide' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <CreateRideForm
                            onSuccess={fetchRides}
                            onOpenSidebar={() => setSidebarOpen(true)}
                            onNavigate={setActiveTab}
                        />
                    </Suspense>
                </div>
            ) : activeTab === 'findRides' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <FindRides onOpenSidebar={() => setSidebarOpen(true)} onNavigate={setActiveTab} user={user} />
                    </Suspense>
                </div>
            ) : activeTab === 'requestRide' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <PersonalRide onOpenSidebar={() => setSidebarOpen(true)} onNavigate={setActiveTab} />
                    </Suspense>
                </div>
            ) : activeTab === 'driveRequests' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <DriverRides onOpenSidebar={() => setSidebarOpen(true)} onNavigate={setActiveTab} />
                    </Suspense>
                </div>
            ) : activeTab === 'myBookings' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <MyBookings user={user} onOpenSidebar={() => setSidebarOpen(true)} onNavigate={setActiveTab} />
                    </Suspense>
                </div>
            ) : activeTab === 'myRides' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <MyRides onOpenSidebar={() => setSidebarOpen(true)} onNavigate={setActiveTab} onTrack={setTrackingRideId} />
                    </Suspense>
                </div>
            ) : activeTab === 'chats' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <Chats user={user} onOpenSidebar={() => setSidebarOpen(true)} onNavigate={setActiveTab} />
                    </Suspense>
                </div>
            ) : activeTab === 'rideHistory' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <RideHistory user={user} onOpenSidebar={() => setSidebarOpen(true)} onNavigate={setActiveTab} />
                    </Suspense>
                </div>
            ) : activeTab === 'payments' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <PaymentHistory onOpenSidebar={() => setSidebarOpen(true)} onNavigate={setActiveTab} />
                    </Suspense>
                </div>
            ) : activeTab === 'earnings' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <Earnings onOpenSidebar={() => setSidebarOpen(true)} onNavigate={setActiveTab} />
                    </Suspense>
                </div>
            ) : activeTab === 'verification' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <DriverVerification onOpenSidebar={() => setSidebarOpen(true)} onNavigate={setActiveTab} />
                    </Suspense>
                </div>
            ) : activeTab === 'safety' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <SafetyCenter onOpenSidebar={() => setSidebarOpen(true)} onNavigate={setActiveTab} />
                    </Suspense>
                </div>
            ) : activeTab === 'support' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <Support user={user} onOpenSidebar={() => setSidebarOpen(true)} onNavigate={setActiveTab} />
                    </Suspense>
                </div>
            ) : activeTab === 'sustainability' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <Sustainability onOpenSidebar={() => setSidebarOpen(true)} />
                    </Suspense>
                </div>
            ) : activeTab === 'feedback' ? (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <Support initialTab="feedback" user={user} onOpenSidebar={() => setSidebarOpen(true)} onNavigate={setActiveTab} />
                    </Suspense>
                </div>
            ) : (
                <div className="main-content">
                    <Suspense fallback={<PageLoader />}>
                        <DashboardHome
                            user={user}
                            onNavigate={setActiveTab}
                            onOpenSidebar={() => setSidebarOpen(true)}
                        />
                    </Suspense>
                </div>
            )}

            {/* Full-screen live tracking overlay (driver or passenger). */}
            {trackingRideId && (
                <div className="rt-overlay-root">
                    <Suspense fallback={<PageLoader />}>
                        <RideTracking
                            rideId={trackingRideId}
                            user={user}
                            onClose={() => setTrackingRideId(null)}
                        />
                    </Suspense>
                </div>
            )}

            {/* Auto-opening review prompt for completed rides the user hasn't rated. */}
            {activeReview && (
                <Suspense fallback={null}>
                    <ReviewModal
                        pending={activeReview}
                        onClose={() => dismissActiveReview(true)}
                        onSubmitted={() => dismissActiveReview(false)}
                    />
                </Suspense>
            )}
        </div>
    );
};

export default Dashboard;

