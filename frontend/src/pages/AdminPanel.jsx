import React, { useEffect, useState, Suspense, lazy, useCallback } from "react";
import { useNavigate, useParams } from "react-router-dom";
import {
    LuLayoutDashboard,
    LuActivity,
    LuBot,
    LuUsers,
    LuCar,
    LuZap,
    LuTicket,
    LuShieldCheck,
    LuCircleCheck,
    LuCreditCard,
    LuWallet,
    LuIndianRupee,
    LuFileText,
    LuTriangleAlert,
    LuShieldAlert,
    LuHeadphones,
    LuMessageSquare,
    LuStar,
    LuBell,
    LuHouse,
    LuMenu,
    LuArrowLeft,
    LuChevronDown,
} from "react-icons/lu";
import axiosInstance from "../utils/axiosConfig";
import { API_BASE_URL } from "../utils/constants";
import { toast } from "react-toastify";
import PageLoader from "../components/PageLoader";
import brandLogo from "../assets/images/RidexShare.svg";
import "../styles/admin.css";

// Lazy-loaded admin sections
const AdminDashboard = lazy(() => import("../components/admin/AdminDashboard"));
const AdminUsers = lazy(() => import("../components/admin/AdminUsers"));
const AdminRides = lazy(() => import("../components/admin/AdminRides"));
const AdminUnpaidRides = lazy(() => import("../components/admin/AdminUnpaidRides"));
const AdminBookings = lazy(() => import("../components/admin/AdminBookings"));
const AdminPayments = lazy(() => import("../components/admin/AdminPayments"));
const AdminEscrow = lazy(() => import("../components/admin/AdminEscrow"));
const AdminDisputes = lazy(() => import("../components/admin/AdminDisputes"));
const AdminWithdrawals = lazy(() => import("../components/admin/AdminWithdrawals"));
const AdminReviews = lazy(() => import("../components/admin/AdminReviews"));
const AdminLive = lazy(() => import("../components/admin/AdminLive"));
const AdminAuditLogs = lazy(() => import("../components/admin/AdminAuditLogs"));
const AdminNotifications = lazy(() => import("../components/admin/AdminNotifications"));
const AdminAIInsights = lazy(() => import("../components/admin/AdminAIInsights"));
const AdminVerification = lazy(() => import("../components/admin/AdminVerification"));
const AdminSafety = lazy(() => import("../components/admin/AdminSafety"));
const AdminVerificationLogs = lazy(() => import("../components/admin/AdminVerificationLogs"));
const AdminSupport = lazy(() => import("../components/admin/AdminSupport"));
const AdminTickets = lazy(() => import("../components/admin/AdminTickets"));
const AdminPersonalRides = lazy(() => import("../components/admin/AdminPersonalRides"));
const AdminDriverLedger = lazy(() => import("../components/admin/AdminDriverLedger"));
const AdminSettlements = lazy(() => import("../components/admin/AdminSettlements"));

const SECTION_GROUPS = [
    {
        title: "OVERVIEW",
        items: [
            { key: "dashboard", label: "Dashboard", icon: <LuLayoutDashboard size={16} /> },
            { key: "live", label: "Live Monitor", icon: <LuActivity size={16} /> },
            { key: "ai", label: "AI Insights", icon: <LuBot size={16} /> },
        ],
    },
    {
        title: "OPERATIONS",
        items: [
            { key: "users", label: "Users", icon: <LuUsers size={16} /> },
            { key: "rides", label: "Rides", icon: <LuCar size={16} /> },
            { key: "personalrides", label: "Personal Rides", icon: <LuZap size={16} /> },
            { key: "bookings", label: "Bookings", icon: <LuTicket size={16} /> },
            { key: "verification", label: "Verification", icon: <LuShieldCheck size={16} /> },
            { key: "ridecheckin", label: "Check-Ins", icon: <LuCircleCheck size={16} /> },
        ],
    },
    {
        title: "FINANCE",
        items: [
            { key: "payments", label: "Payments", icon: <LuCreditCard size={16} /> },
            { key: "unpaid", label: "Unpaid Rides", icon: <LuTriangleAlert size={16} /> },
            { key: "escrow", label: "Escrow", icon: <LuWallet size={16} /> },
            { key: "ledger", label: "Driver Ledger", icon: <LuFileText size={16} /> },
            { key: "settlements", label: "Settlements", icon: <LuIndianRupee size={16} /> },
            { key: "withdrawals", label: "Withdrawals", icon: <LuIndianRupee size={16} /> },
            { key: "disputes", label: "Disputes", icon: <LuTriangleAlert size={16} /> },
        ],
    },
    {
        title: "TRUST & SYSTEM",
        items: [
            { key: "safety", label: "Safety", icon: <LuShieldAlert size={16} /> },
            { key: "support", label: "Live Support", icon: <LuHeadphones size={16} /> },
            { key: "tickets", label: "Tickets", icon: <LuMessageSquare size={16} /> },
            { key: "reviews", label: "Reviews", icon: <LuStar size={16} /> },
            { key: "notifications", label: "Notifications", icon: <LuBell size={16} /> },
            { key: "audit", label: "Audit Logs", icon: <LuFileText size={16} /> },
        ],
    },
];

const SECTIONS = SECTION_GROUPS.flatMap((g) => g.items);

const SUBTITLES = {
    users: "Registered student and faculty accounts",
    rides: "All shared carpool routes",
    unpaid: "Completed trips awaiting passenger payment",
    personalrides: "On-demand personal ride requests",
    ledger: "Driver earnings ledger",
    settlements: "Weekly payout batches",
    bookings: "Passenger seat reservations",
    payments: "Transactions and receipts",
    escrow: "Escrow holdings and releases",
    disputes: "Payment disputes requiring review",
    withdrawals: "Driver UPI payout requests",
    reviews: "Member ratings and reviews",
    verification: "Driver license & RC verification queue",
    ridecheckin: "OTP boarding check-in logs",
    safety: "Safety reports and SOS alerts",
    support: "Real-time member support sessions",
    tickets: "Submitted support tickets",
    live: "Real-time platform telemetry",
    audit: "Administrative audit trail",
    notifications: "Actionable platform alerts",
    ai: "Route demand & assistant analytics",
};

const AdminPanel = () => {
    const navigate = useNavigate();
    const { section } = useParams();
    const activeSection = SECTIONS.find((s) => s.key === section)?.key || "dashboard";
    const [admin, setAdmin] = useState(null);
    const [loading, setLoading] = useState(true);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [notifCount, setNotifCount] = useState(0);
    const [badges, setBadges] = useState({});
    const [collapsed, setCollapsed] = useState({ FINANCE: true, "TRUST & SYSTEM": true });

    const toggleGroup = (title) =>
        setCollapsed((c) => ({ ...c, [title]: !c[title] }));

    useEffect(() => {
        const owner = SECTION_GROUPS.find((g) => g.items.some((i) => i.key === activeSection));
        if (owner) {
            setCollapsed((c) => (c[owner.title] ? { ...c, [owner.title]: false } : c));
        }
    }, [activeSection]);

    useEffect(() => {
        let active = true;
        const checkAdmin = async () => {
            try {
                const dashRes = await axiosInstance.get(`${API_BASE_URL}/admin/dashboard`).catch(() => null);
                if (dashRes && dashRes.status === 200) {
                    const { data } = await axiosInstance.get(`${API_BASE_URL}/auth/me`);
                    if (!active) return;
                    setAdmin({ name: data.name, email: data.email, id: data._id, role: data.adminRole });
                    return;
                }
                const { data } = await axiosInstance.get(`${API_BASE_URL}/auth/me`);
                if (!active) return;
                if (!data.isAdmin) {
                    toast.error("Admin access required.");
                    navigate("/dashboard");
                    return;
                }
                setAdmin({ name: data.name, email: data.email, id: data._id, role: data.adminRole });
            } catch {
                if (!active) return;
                toast.error("Session expired. Please log in.");
                navigate("/");
            } finally {
                if (active) setLoading(false);
            }
        };
        checkAdmin();
        return () => { active = false; };
    }, [navigate]);

    useEffect(() => {
        if (!admin) return;
        const fetchNotifCount = async () => {
            try {
                const { data } = await axiosInstance.get(`${API_BASE_URL}/admin/notifications`);
                setNotifCount(data?.count || 0);
            } catch { /* ignore */ }
        };
        const fetchBadges = async () => {
            try {
                const { data } = await axiosInstance.get(`${API_BASE_URL}/admin/badges`);
                setBadges(data || {});
            } catch { /* ignore */ }
        };
        fetchNotifCount();
        fetchBadges();
        const interval = setInterval(() => { fetchNotifCount(); fetchBadges(); }, 60000);
        return () => clearInterval(interval);
    }, [admin]);

    const goTo = useCallback((key) => {
        setSidebarOpen(false);
        if (key === "dashboard") navigate("/admin");
        else navigate(`/admin/${key}`);
    }, [navigate]);

    if (loading) return <PageLoader label="Loading Admin Console…" />;
    if (!admin) return null;

    const pageTitle = SECTIONS.find((s) => s.key === activeSection)?.label || "Dashboard";
    const adminInitials = (admin.name || "")
        .split(" ")
        .filter(Boolean)
        .slice(0, 2)
        .map((w) => w[0])
        .join("")
        .toUpperCase() || "A";

    return (
        <div className="adm-root">
            <div className={`adm-overlay-bg ${sidebarOpen ? "show" : ""}`} onClick={() => setSidebarOpen(false)} />

            <aside className={`adm-sidebar ${sidebarOpen ? "open" : ""}`}>
                <div className="adm-brand">
                    <span className="adm-brand-tile" aria-hidden="true">
                        <img src={brandLogo} alt="RidexShare" className="brand-logo-img" />
                    </span>
                    <span className="adm-brand-text">
                        RidexShare
                        <span>Admin Console</span>
                    </span>
                </div>
                <nav className="adm-nav">
                    {SECTION_GROUPS.map((group) => {
                        const isOpen = !collapsed[group.title];
                        return (
                            <div key={group.title} style={{ marginBottom: "0.45rem" }}>
                                <button
                                    type="button"
                                    onClick={() => toggleGroup(group.title)}
                                    style={{
                                        width: "100%",
                                        display: "flex",
                                        alignItems: "center",
                                        justifyContent: "space-between",
                                        background: "transparent",
                                        border: 0,
                                        fontSize: "0.64rem",
                                        fontWeight: 700,
                                        letterSpacing: "0.08em",
                                        color: "#71717a",
                                        padding: "0.38rem 0.7rem 0.28rem",
                                        cursor: "pointer",
                                    }}
                                >
                                    <span>{group.title}</span>
                                    <LuChevronDown
                                        size={13}
                                        style={{
                                            transform: isOpen ? "rotate(180deg)" : "rotate(0deg)",
                                            transition: "transform 0.18s ease",
                                            opacity: 0.75,
                                        }}
                                    />
                                </button>
                                {isOpen && group.items.map((s) => (
                                    <button
                                        key={s.key}
                                        className={`adm-nav-item ${activeSection === s.key ? "active" : ""}`}
                                        onClick={() => goTo(s.key)}
                                    >
                                        <span style={{ display: "inline-flex", opacity: activeSection === s.key ? 1 : 0.75 }}>{s.icon}</span>
                                        {s.label}
                                        {s.key === "notifications" && notifCount > 0 && (
                                            <span className="adm-badge-count">{notifCount}</span>
                                        )}
                                        {s.key !== "notifications" && badges[s.key] > 0 && (
                                            <span className="adm-badge-count">{badges[s.key] > 99 ? "99+" : badges[s.key]}</span>
                                        )}
                                    </button>
                                ))}
                            </div>
                        );
                    })}
                </nav>
                <div className="adm-nav-foot">
                    <button className="adm-nav-item" onClick={() => navigate("/dashboard")}>
                        <LuHouse size={16} />
                        Back to App
                    </button>
                </div>
            </aside>

            <div className="adm-main">
                <header className="adm-topbar">
                    <button className="adm-mobile-toggle" onClick={() => setSidebarOpen(true)} aria-label="Toggle sidebar">
                        <LuMenu size={18} />
                    </button>
                    <div className="adm-title-block">
                        <div className="adm-page-title">{pageTitle}</div>
                        <div className="adm-title-sub">
                            {activeSection === "dashboard"
                                ? `Platform overview · ${(admin.name || "Admin").split(" ")[0]}`
                                : (SUBTITLES[activeSection] || "")}
                        </div>
                    </div>
                    <div className="adm-spacer" />
                    <div className="adm-user-pill">
                        <span className="adm-user-avatar" aria-hidden="true">{adminInitials}</span>
                        <span className="adm-user-meta">
                            <strong>{admin.name}</strong>
                            <span>{admin.role || "Admin"}</span>
                        </span>
                    </div>
                    <button className="adm-back-btn" onClick={() => navigate("/dashboard")} style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                        <LuArrowLeft size={14} /> App
                    </button>
                </header>
                <div className="adm-content">
                    <Suspense fallback={<div><div className="adm-skel" /><div className="adm-skel" /><div className="adm-skel" /></div>}>
                        {activeSection === "dashboard" && <AdminDashboard />}
                        {activeSection === "users" && <AdminUsers />}
                        {activeSection === "rides" && <AdminRides />}
                        {activeSection === "unpaid" && <AdminUnpaidRides />}
                        {activeSection === "personalrides" && <AdminPersonalRides />}
                        {activeSection === "ledger" && <AdminDriverLedger />}
                        {activeSection === "settlements" && <AdminSettlements />}
                        {activeSection === "bookings" && <AdminBookings />}
                        {activeSection === "payments" && <AdminPayments />}
                        {activeSection === "escrow" && <AdminEscrow />}
                        {activeSection === "disputes" && <AdminDisputes />}
                        {activeSection === "withdrawals" && <AdminWithdrawals />}
                        {activeSection === "reviews" && <AdminReviews />}
                        {activeSection === "verification" && <AdminVerification />}
                        {activeSection === "ridecheckin" && <AdminVerificationLogs />}
                        {activeSection === "safety" && <AdminSafety />}
                        {activeSection === "support" && <AdminSupport />}
                        {activeSection === "tickets" && <AdminTickets />}
                        {activeSection === "live" && <AdminLive />}
                        {activeSection === "audit" && <AdminAuditLogs />}
                        {activeSection === "notifications" && <AdminNotifications />}
                        {activeSection === "ai" && <AdminAIInsights />}
                    </Suspense>
                </div>
            </div>
        </div>
    );
};

export default AdminPanel;
