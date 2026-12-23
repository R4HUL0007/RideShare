import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import axiosInstance from "../utils/axiosConfig";
import { getUserVehicles } from "../services/vehicleService";
import { getMyImpact } from "../services/sustainabilityService";
import { logoutUser } from "../services/authService";
import { clearAuthTokens, clearAppCaches } from "../utils/authToken";
import Recommendations from "./Recommendations";
import TiltCard from "./TiltCard";
import { API_BASE_URL } from "../utils/constants";
import carImg from "../assets/images/Car.png";
import "../styles/dashboardHome.css";

/* ---------------- Minimal 1.75px stroke icons ---------------- */
const I = {
    car: (
        <>
            <path d="M5 17H4a2 2 0 0 1-2-2v-3.2a2 2 0 0 1 .4-1.2l1.8-2.4A2 2 0 0 1 5.8 7H15l3.4 4.2 1.8.6A2 2 0 0 1 22 13.7V15a2 2 0 0 1-2 2h-1" />
            <circle cx="7" cy="17" r="2" />
            <circle cx="17" cy="17" r="2" />
            <line x1="9" y1="17" x2="15" y2="17" />
        </>
    ),
    search: (
        <>
            <circle cx="11" cy="11" r="7.5" />
            <line x1="20.5" y1="20.5" x2="16.4" y2="16.4" />
        </>
    ),
    plus: (
        <>
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
        </>
    ),
    bolt: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />,
    calendar: (
        <>
            <rect x="3" y="4" width="18" height="18" rx="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
        </>
    ),
    ticket: (
        <>
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
        </>
    ),
    pin: (
        <>
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
            <circle cx="12" cy="10" r="3" />
        </>
    ),
    arrow: (
        <>
            <line x1="5" y1="12" x2="19" y2="12" />
            <polyline points="12 5 19 12 12 19" />
        </>
    ),
    chevron: <polyline points="9 18 15 12 9 6" />,
    logout: (
        <>
            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
            <polyline points="16 17 21 12 16 7" />
            <line x1="21" y1="12" x2="9" y2="12" />
        </>
    ),
    share: (
        <>
            <circle cx="18" cy="5" r="3" />
            <circle cx="6" cy="12" r="3" />
            <circle cx="18" cy="19" r="3" />
            <line x1="8.59" y1="13.51" x2="15.42" y2="17.49" />
            <line x1="15.41" y1="6.51" x2="8.59" y2="10.49" />
        </>
    ),
};

const Svg = ({ children, size = 18 }) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
    >
        {children}
    </svg>
);

const formatDateTime = (d) => {
    if (!d) return "";
    try {
        return new Date(d).toLocaleString(undefined, {
            weekday: "short",
            month: "short",
            day: "numeric",
            hour: "2-digit",
            minute: "2-digit",
        });
    } catch {
        return "";
    }
};

const timeAgo = (d) => {
    if (!d) return "";
    const diff = (Date.now() - new Date(d).getTime()) / 1000;
    if (diff < 60) return "just now";
    if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
    if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
    return `${Math.floor(diff / 86400)}d ago`;
};

/**
 * DashboardHome — focused, calm home screen built around RidexShare's three
 * core flows: Find a Shared Ride, Offer a Ride, and Request a Personal Ride.
 */
const DashboardHome = ({ user, onNavigate, onOpenSidebar }) => {
    const [created, setCreated] = useState([]);
    const [booked, setBooked] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [impact, setImpact] = useState(null);
    const [loading, setLoading] = useState(true);
    const [menuOpen, setMenuOpen] = useState(false);
    const menuRef = useRef(null);
    const navigate = useNavigate();

    useEffect(() => {
        let active = true;
        const pick = (r) => (r.status === "fulfilled" && Array.isArray(r.value?.data) ? r.value.data : []);

        (async () => {
            setLoading(true);
            const results = await Promise.allSettled([
                axiosInstance.get(`${API_BASE_URL}/rides/user-rides`),
                axiosInstance.get(`${API_BASE_URL}/rides/my-bookings`),
                getUserVehicles(),
                getMyImpact(),
            ]);
            if (!active) return;
            setCreated(pick(results[0]));
            setBooked(pick(results[1]));
            setVehicles(pick(results[2]));
            if (results[3].status === "fulfilled") setImpact(results[3].value?.data || null);
            setLoading(false);
        })();

        return () => { active = false; };
    }, []);

    useEffect(() => {
        if (!menuOpen) return undefined;
        const onDown = (e) => {
            if (menuRef.current && !menuRef.current.contains(e.target)) setMenuOpen(false);
        };
        document.addEventListener("mousedown", onDown);
        return () => document.removeEventListener("mousedown", onDown);
    }, [menuOpen]);

    const handleLogout = async () => {
        try { await logoutUser(); } catch { /* ignore */ }
        localStorage.removeItem("dashboardActiveTab");
        clearAuthTokens();
        await clearAppCaches();
        navigate("/");
        toast.info("You've been logged out");
    };

    const handleInvite = async () => {
        setMenuOpen(false);
        const url = window.location.origin;
        try {
            if (navigator.share) {
                await navigator.share({
                    title: "RidexShare",
                    text: "Share campus rides and split travel costs on RidexShare.",
                    url,
                });
                return;
            }
            await navigator.clipboard.writeText(url);
            toast.success("Invite link copied to clipboard");
        } catch { /* dismissed */ }
    };

    /* ---------------- derived data ---------------- */
    const now = Date.now();
    const isUpcoming = (r) => {
        const t = r?.timing ? new Date(r.timing).getTime() : 0;
        return t > now && r.status !== "Completed" && r.status !== "Cancelled";
    };
    const upcoming = [...created, ...booked]
        .filter(isUpcoming)
        .sort((a, b) => new Date(a.timing) - new Date(b.timing));
    const nextRide = upcoming[0] || null;

    const userId = user?.id || user?._id;
    const bookingTime = (r) => {
        if (Array.isArray(r.passengers)) {
            const mine = r.passengers.find((p) => {
                const pid = p?.user_id?._id || p?.user_id || p;
                return pid && pid.toString() === userId;
            });
            if (mine?.bookedAt) return mine.bookedAt;
        }
        return r.createdAt;
    };

    const moneySaved = booked.reduce((sum, r) => sum + (Number(r.pricePerPerson) || 0), 0);
    const month = impact?.timeline?.thisMonth || null;
    const co2Month = month ? Number(month.co2SavedKg || 0) : 0;
    const moneyMonth = month ? Number(month.moneySavedInr || 0) : 0;
    const tripsMonth = month ? Number(month.sharedTrips || 0) : 0;

    const activity = [
        ...created.map((r) => ({ type: "created", date: r.createdAt, text: `Offered a ride to ${r.destination}` })),
        ...booked.map((r) => ({ type: "booked", date: bookingTime(r), text: `Booked a ride to ${r.destination}` })),
        ...vehicles.map((v) => ({ type: "vehicle", date: v.createdAt, text: `Added ${v.make} ${v.model}` })),
    ]
        .filter((a) => a.date)
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 4);

    const firstName = (user?.name || "there").split(" ")[0];
    const initials = (user?.name || "U")
        .split(" ").filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase();

    return (
        <div className="dh-root">
            {/* ---------- Top bar ---------- */}
            <header className="dh-navbar">
                <button className="dh-hamburger" onClick={onOpenSidebar} aria-label="Open menu">
                    <Svg size={20}><line x1="3" y1="12" x2="21" y2="12" /><line x1="3" y1="6" x2="21" y2="6" /><line x1="3" y1="18" x2="21" y2="18" /></Svg>
                </button>

                <div className="dh-navbar-welcome">
                    <span className="dh-navbar-hi">Welcome back</span>
                    <span className="dh-navbar-name">{firstName}</span>
                </div>

                <div className="dh-navbar-actions">
                    <div className="dh-profile" ref={menuRef}>
                        <button
                            className="dh-avatar"
                            onClick={() => setMenuOpen((v) => !v)}
                            aria-haspopup="menu"
                            aria-expanded={menuOpen}
                            aria-label="Account menu"
                        >
                            {initials}
                        </button>
                        {menuOpen && (
                            <div className="dh-menu" role="menu">
                                <div className="dh-menu-head">
                                    <div className="dh-menu-name">{user?.name}</div>
                                    {user?.email && <div className="dh-menu-email">{user.email}</div>}
                                </div>
                                <button className="dh-menu-item" role="menuitem" onClick={() => { setMenuOpen(false); onNavigate("profile"); }}>
                                    <Svg size={15}><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></Svg>
                                    My Profile
                                </button>
                                <button className="dh-menu-item" role="menuitem" onClick={() => { setMenuOpen(false); onNavigate("myVehicle"); }}>
                                    <Svg size={15}>{I.car}</Svg>
                                    My Vehicle
                                </button>
                                <button className="dh-menu-item" role="menuitem" onClick={handleInvite}>
                                    <Svg size={15}>{I.share}</Svg>
                                    Invite Friends
                                </button>
                                <button className="dh-menu-item" role="menuitem" onClick={() => { setMenuOpen(false); onNavigate("feedback"); }}>
                                    <Svg size={15}><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /></Svg>
                                    Send Feedback
                                </button>
                                <button className="dh-menu-item danger" role="menuitem" onClick={handleLogout}>
                                    <Svg size={15}>{I.logout}</Svg>
                                    Logout
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* ---------- Two-column workspace: main + calm rail ---------- */}
            <div className="dh-layout">
                <div className="dh-main">
                    {/* ---------- Hero ---------- */}
                    <section className="dh-hero dh-rise">
                        <div className="dh-hero-left">
                            <span className="dh-eyebrow">Campus Mobility</span>
                            <h1 className="dh-hero-title">Where are you headed?</h1>
                            <p className="dh-hero-sub">
                                Join a shared ride along your route, offer empty seats when you drive,
                                or request a personal ride when no carpool matches.
                            </p>
                            <div className="dh-hero-cta">
                                <button className="dh-hero-btn primary" onClick={() => onNavigate("findRides")}>
                                    <Svg size={16}>{I.search}</Svg>
                                    Find a Ride
                                </button>
                                <button className="dh-hero-btn" onClick={() => onNavigate("createRide")}>
                                    <Svg size={16}>{I.plus}</Svg>
                                    Offer a Ride
                                </button>
                                <button className="dh-hero-btn subtle" onClick={() => onNavigate("requestRide")}>
                                    Request Personal Ride
                                </button>
                            </div>
                        </div>
                        <div className="dh-hero-scene rs-3d-stage" aria-hidden="true">
                            <span className="rs-3d-chip top"><span className="rs-3d-chip-dot" /> Campus Hub</span>
                            <div className="rs-3d-grid" />
                            <div className="rs-3d-glow" />
                            <img className="rs-3d-car" src={carImg} alt="" />
                            <span className="rs-3d-chip bottom">Live Route Match</span>
                        </div>
                    </section>

                    {/* ---------- Core Flows (3-card primary stage with 3D tilt) ---------- */}
                    <section className="dh-section">
                        <div className="dh-section-head">
                            <h2 className="dh-section-title">How would you like to travel?</h2>
                        </div>
                        <div className="dh-core-grid">
                            <TiltCard
                                as="button"
                                type="button"
                                className="dh-core-card primary dh-rise"
                                onClick={() => onNavigate("findRides")}
                            >
                                <div className="dh-core-top">
                                    <span className="dh-core-tag">01 · Shared Carpool</span>
                                    <span className="dh-core-icon"><Svg size={18}>{I.search}</Svg></span>
                                </div>
                                <h3 className="dh-core-title">Find a Shared Ride</h3>
                                <p className="dh-core-desc">
                                    Search rides heading your way, see route match scores, and split the cost with campus riders.
                                </p>
                                <span className="dh-core-foot">
                                    Search rides <Svg size={14}>{I.arrow}</Svg>
                                </span>
                            </TiltCard>

                            <TiltCard
                                as="button"
                                type="button"
                                className="dh-core-card dh-rise"
                                style={{ animationDelay: "50ms" }}
                                onClick={() => onNavigate("createRide")}
                            >
                                <div className="dh-core-top">
                                    <span className="dh-core-tag">02 · Drive &amp; Share</span>
                                    <span className="dh-core-icon"><Svg size={18}>{I.car}</Svg></span>
                                </div>
                                <h3 className="dh-core-title">Offer a Ride</h3>
                                <p className="dh-core-desc">
                                    Post your route, departure time, and open seats to share fuel costs with verified riders.
                                </p>
                                <span className="dh-core-foot">
                                    Create a ride <Svg size={14}>{I.arrow}</Svg>
                                </span>
                            </TiltCard>

                            <TiltCard
                                as="button"
                                type="button"
                                className="dh-core-card dh-rise"
                                style={{ animationDelay: "100ms" }}
                                onClick={() => onNavigate("requestRide")}
                            >
                                <div className="dh-core-top">
                                    <span className="dh-core-tag">03 · No Match? On-Demand</span>
                                    <span className="dh-core-icon"><Svg size={18}>{I.bolt}</Svg></span>
                                </div>
                                <h3 className="dh-core-title">Request a Personal Ride</h3>
                                <p className="dh-core-desc">
                                    Can't find a matching carpool? Broadcast a direct Bike, Auto, or Car request to nearby drivers.
                                </p>
                                <span className="dh-core-foot">
                                    Request now <Svg size={14}>{I.arrow}</Svg>
                                </span>
                            </TiltCard>
                        </div>
                    </section>

                    {/* ---------- Personalized recommendations (renders only if present) ---------- */}
                    <Recommendations onNavigate={onNavigate} />

                    {/* ---------- Next Trip ---------- */}
                    <section className="dh-section">
                        <div className="dh-section-head">
                            <h2 className="dh-section-title">Next Trip</h2>
                            {upcoming.length > 1 && (
                                <button className="dh-link" onClick={() => onNavigate("myBookings")}>
                                    {upcoming.length} upcoming
                                </button>
                            )}
                        </div>
                        {loading ? (
                            <div className="dh-card dh-skeleton sm" />
                        ) : nextRide ? (
                            <div className="dh-card dh-next">
                                <div className="dh-next-main">
                                    <div className="dh-next-route">
                                        <Svg size={16}>{I.pin}</Svg>
                                        <span className="dh-next-text" title={nextRide.source ? `${nextRide.source} → ${nextRide.destination}` : nextRide.destination}>
                                            {nextRide.source ? `${nextRide.source} → ${nextRide.destination}` : nextRide.destination}
                                        </span>
                                        <span className={`dh-status ${String(nextRide.status).toLowerCase()}`}>{nextRide.status}</span>
                                    </div>
                                    <div className="dh-next-meta">
                                        <span><Svg size={14}>{I.calendar}</Svg> {formatDateTime(nextRide.timing)}</span>
                                        <span><Svg size={14}>{I.car}</Svg> {nextRide.seatsAvailable} seat{nextRide.seatsAvailable !== 1 ? "s" : ""} left</span>
                                    </div>
                                </div>
                                <button
                                    className="dh-next-cta"
                                    onClick={() => onNavigate(created.some((r) => r._id === nextRide._id) ? "myRides" : "myBookings")}
                                >
                                    Open trip <Svg size={14}>{I.chevron}</Svg>
                                </button>
                            </div>
                        ) : (
                            <div className="dh-card dh-empty-row">
                                <div className="dh-empty-row-text">
                                    <span className="dh-empty-title">No upcoming trips</span>
                                    <span className="dh-empty-sub">Booked or offered rides will show up here before departure.</span>
                                </div>
                                <button className="dh-btn ghost" onClick={() => onNavigate("findRides")}>
                                    Browse rides
                                </button>
                            </div>
                        )}
                    </section>

                    {/* ---------- Quiet Summary Metrics Strip ---------- */}
                    <section className="dh-section">
                        <div className="dh-metrics-bar">
                            <div className="dh-metric">
                                <span className="dh-metric-val">{loading ? "—" : created.length}</span>
                                <span className="dh-metric-lbl">Rides offered</span>
                            </div>
                            <div className="dh-metric">
                                <span className="dh-metric-val">{loading ? "—" : booked.length}</span>
                                <span className="dh-metric-lbl">Rides booked</span>
                            </div>
                            <div className="dh-metric">
                                <span className="dh-metric-val">{loading ? "—" : upcoming.length}</span>
                                <span className="dh-metric-lbl">Upcoming</span>
                            </div>
                            <div className="dh-metric">
                                <span className="dh-metric-val">{loading ? "—" : `₹${moneySaved}`}</span>
                                <span className="dh-metric-lbl">Est. saved</span>
                            </div>
                        </div>
                    </section>
                </div>

                {/* ---------- Right rail (calm, high-signal) ---------- */}
                <aside className="dh-rail">
                    {/* Trips quick-access */}
                    <section className="dh-card dh-rail-links">
                        <h2 className="dh-rail-title">Your Trips</h2>
                        <button type="button" className="dh-rail-link" onClick={() => onNavigate("myRides")}>
                            <span className="dh-rail-link-l">
                                <Svg size={16}>{I.calendar}</Svg>
                                <span>My Rides</span>
                            </span>
                            <span className="dh-rail-count">{loading ? "—" : created.length}</span>
                        </button>
                        <button type="button" className="dh-rail-link" onClick={() => onNavigate("myBookings")}>
                            <span className="dh-rail-link-l">
                                <Svg size={16}>{I.ticket}</Svg>
                                <span>My Bookings</span>
                            </span>
                            <span className="dh-rail-count">{loading ? "—" : booked.length}</span>
                        </button>
                    </section>

                    {/* Vehicles */}
                    <section className="dh-card">
                        <div className="dh-section-head">
                            <h2 className="dh-rail-title">Vehicles</h2>
                            <button className="dh-link" onClick={() => onNavigate("myVehicle")}>
                                {vehicles.length ? "Manage" : "+ Add"}
                            </button>
                        </div>
                        {loading ? (
                            <div className="dh-skeleton-rows"><span /><span /></div>
                        ) : vehicles.length === 0 ? (
                            <p className="dh-empty-sub">No vehicle added yet. Add one when you're ready to drive.</p>
                        ) : (
                            <div className="dh-vehicle-list">
                                {vehicles.slice(0, 2).map((v) => (
                                    <div key={v._id} className="dh-vehicle-row">
                                        <div className="dh-vehicle-body">
                                            <div className="dh-vehicle-name">
                                                {v.make} {v.model}
                                                {v.isVerified && <span className="dh-verified">Verified</span>}
                                            </div>
                                            <div className="dh-vehicle-meta">
                                                {v.vehicleType}{v.licensePlate ? ` · ${v.licensePlate}` : ""}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}
                    </section>

                    {/* Monthly Impact (monochrome, understated) */}
                    <section className="dh-card dh-impact">
                        <div className="dh-section-head">
                            <h2 className="dh-rail-title">This Month</h2>
                            <button className="dh-link" onClick={() => onNavigate("sustainability")}>Full impact</button>
                        </div>
                        <dl className="dh-impact-dl">
                            <div className="dh-impact-item">
                                <dt>CO₂ avoided</dt>
                                <dd>{loading ? "—" : `${co2Month.toFixed(1)} kg`}</dd>
                            </div>
                            <div className="dh-impact-item">
                                <dt>Money saved</dt>
                                <dd>{loading ? "—" : `₹${moneyMonth}`}</dd>
                            </div>
                            <div className="dh-impact-item">
                                <dt>Shared trips</dt>
                                <dd>{loading ? "—" : tripsMonth}</dd>
                            </div>
                        </dl>
                    </section>

                    {/* Recent Activity */}
                    <section className="dh-card">
                        <div className="dh-section-head">
                            <h2 className="dh-rail-title">Recent Activity</h2>
                            <button className="dh-link" onClick={() => onNavigate("rideHistory")}>History</button>
                        </div>
                        {loading ? (
                            <div className="dh-skeleton-rows"><span /><span /></div>
                        ) : activity.length === 0 ? (
                            <p className="dh-empty-sub">Your recent rides and bookings will appear here.</p>
                        ) : (
                            <ul className="dh-timeline">
                                {activity.map((a, i) => (
                                    <li key={i} className="dh-timeline-item">
                                        <span className="dh-timeline-dot" />
                                        <div className="dh-timeline-body">
                                            <span className="dh-timeline-text">{a.text}</span>
                                            <span className="dh-timeline-time">{timeAgo(a.date)}</span>
                                        </div>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </section>
                </aside>
            </div>
        </div>
    );
};

export default DashboardHome;
