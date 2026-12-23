import React, { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { toast } from "react-toastify";
import {
    LuCar,
    LuSearch,
    LuPlus,
    LuZap,
    LuCalendar,
    LuTicket,
    LuMapPin,
    LuArrowRight,
    LuChevronRight,
    LuLogOut,
    LuShare2,
    LuUser,
    LuMessageSquare,
    LuMenu,
} from "react-icons/lu";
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
                    <LuMenu size={19} />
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
                                    <LuUser size={15} /> My Profile
                                </button>
                                <button className="dh-menu-item" role="menuitem" onClick={() => { setMenuOpen(false); onNavigate("myVehicle"); }}>
                                    <LuCar size={15} /> My Vehicle
                                </button>
                                <button className="dh-menu-item" role="menuitem" onClick={handleInvite}>
                                    <LuShare2 size={15} /> Invite Friends
                                </button>
                                <button className="dh-menu-item" role="menuitem" onClick={() => { setMenuOpen(false); onNavigate("feedback"); }}>
                                    <LuMessageSquare size={15} /> Send Feedback
                                </button>
                                <button className="dh-menu-item danger" role="menuitem" onClick={handleLogout}>
                                    <LuLogOut size={15} /> Logout
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </header>

            {/* ---------- Two-column workspace ---------- */}
            <div className="dh-layout">
                <div className="dh-main">
                    {/* ---------- Hero with 3D Aurora + Spatial Car Stage ---------- */}
                    <section className="dh-hero rs-hero-aurora dh-rise">
                        <div className="rs-aurora-blob one" aria-hidden="true" />
                        <div className="rs-aurora-blob two" aria-hidden="true" />

                        <div className="dh-hero-left">
                            <span className="dh-eyebrow">Campus Mobility</span>
                            <h1 className="dh-hero-title">Where are you headed?</h1>
                            <p className="dh-hero-sub">
                                Join a shared ride along your route, offer empty seats when you drive,
                                or request a personal ride when no carpool matches.
                            </p>
                            <div className="dh-hero-cta">
                                <button className="dh-hero-btn primary" onClick={() => onNavigate("findRides")}>
                                    <LuSearch size={15} /> Find a Ride
                                </button>
                                <button className="dh-hero-btn" onClick={() => onNavigate("createRide")}>
                                    <LuPlus size={15} /> Offer a Ride
                                </button>
                                <button className="dh-hero-btn subtle" onClick={() => onNavigate("requestRide")}>
                                    Request Personal Ride
                                </button>
                            </div>
                        </div>

                        <div className="dh-hero-scene rs-3d-stage" aria-hidden="true">
                            <span className="rs-3d-chip top"><span className="rs-3d-chip-dot" /> Campus Hub</span>
                            <div className="rs-3d-grid" />
                            <svg className="rs-3d-route-arc" viewBox="0 0 260 110" fill="none">
                                <path className="rs-arc-track" d="M 18 22 Q 130 96 242 84" />
                                <path className="rs-arc-pulse" d="M 18 22 Q 130 96 242 84" />
                            </svg>
                            <div className="rs-3d-glow" />
                            <img className="rs-3d-car" src={carImg} alt="" />
                            <span className="rs-3d-chip bottom">Live Route Match</span>
                        </div>
                    </section>

                    {/* ---------- Core Flows (3-card interactive 3D stage) ---------- */}
                    <section className="dh-section">
                        <div className="dh-section-head">
                            <h2 className="dh-section-title">How would you like to travel?</h2>
                        </div>
                        <div className="dh-core-grid">
                            <TiltCard
                                as="button"
                                type="button"
                                className="dh-core-card primary rs-beam dh-rise"
                                onClick={() => onNavigate("findRides")}
                            >
                                <div className="dh-core-top">
                                    <span className="dh-core-tag">01 · Shared Carpool</span>
                                    <span className="dh-core-icon"><LuSearch size={17} /></span>
                                </div>
                                <h3 className="dh-core-title">Find a Shared Ride</h3>
                                <p className="dh-core-desc">
                                    Search rides heading your way, see route match scores, and split the cost with campus riders.
                                </p>
                                <span className="dh-core-foot">
                                    Search rides <LuArrowRight size={14} />
                                </span>
                            </TiltCard>

                            <TiltCard
                                as="button"
                                type="button"
                                className="dh-core-card dh-rise"
                                style={{ animationDelay: "70ms" }}
                                onClick={() => onNavigate("createRide")}
                            >
                                <div className="dh-core-top">
                                    <span className="dh-core-tag">02 · Drive &amp; Share</span>
                                    <span className="dh-core-icon"><LuCar size={17} /></span>
                                </div>
                                <h3 className="dh-core-title">Offer a Ride</h3>
                                <p className="dh-core-desc">
                                    Post your route, departure time, and open seats to share fuel costs with verified riders.
                                </p>
                                <span className="dh-core-foot">
                                    Create a ride <LuArrowRight size={14} />
                                </span>
                            </TiltCard>

                            <TiltCard
                                as="button"
                                type="button"
                                className="dh-core-card dh-rise"
                                style={{ animationDelay: "140ms" }}
                                onClick={() => onNavigate("requestRide")}
                            >
                                <div className="dh-core-top">
                                    <span className="dh-core-tag">03 · No Match? On-Demand</span>
                                    <span className="dh-core-icon"><LuZap size={17} /></span>
                                </div>
                                <h3 className="dh-core-title">Request a Personal Ride</h3>
                                <p className="dh-core-desc">
                                    Can't find a matching carpool? Broadcast a direct Bike, Auto, or Car request to nearby drivers.
                                </p>
                                <span className="dh-core-foot">
                                    Request now <LuArrowRight size={14} />
                                </span>
                            </TiltCard>
                        </div>
                    </section>

                    <Recommendations onNavigate={onNavigate} />

                    {/* ---------- Next Trip ---------- */}
                    <section className="dh-section dh-rise" style={{ animationDelay: "180ms" }}>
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
                                        <LuMapPin size={15} />
                                        <span className="dh-next-text" title={nextRide.source ? `${nextRide.source} → ${nextRide.destination}` : nextRide.destination}>
                                            {nextRide.source ? `${nextRide.source} → ${nextRide.destination}` : nextRide.destination}
                                        </span>
                                        <span className={`dh-status ${String(nextRide.status).toLowerCase()}`}>{nextRide.status}</span>
                                    </div>
                                    <div className="dh-next-meta">
                                        <span><LuCalendar size={14} /> {formatDateTime(nextRide.timing)}</span>
                                        <span><LuCar size={14} /> {nextRide.seatsAvailable} seat{nextRide.seatsAvailable !== 1 ? "s" : ""} left</span>
                                    </div>
                                </div>
                                <button
                                    className="dh-next-cta"
                                    onClick={() => onNavigate(created.some((r) => r._id === nextRide._id) ? "myRides" : "myBookings")}
                                >
                                    Open trip <LuChevronRight size={14} />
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
                    <section className="dh-section dh-rise" style={{ animationDelay: "220ms" }}>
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

                {/* ---------- Right rail ---------- */}
                <aside className="dh-rail">
                    <section className="dh-card dh-rail-links dh-rise" style={{ animationDelay: "60ms" }}>
                        <h2 className="dh-rail-title">Your Trips</h2>
                        <button type="button" className="dh-rail-link" onClick={() => onNavigate("myRides")}>
                            <span className="dh-rail-link-l">
                                <LuCalendar size={15} />
                                <span>My Rides</span>
                            </span>
                            <span className="dh-rail-count">{loading ? "—" : created.length}</span>
                        </button>
                        <button type="button" className="dh-rail-link" onClick={() => onNavigate("myBookings")}>
                            <span className="dh-rail-link-l">
                                <LuTicket size={15} />
                                <span>My Bookings</span>
                            </span>
                            <span className="dh-rail-count">{loading ? "—" : booked.length}</span>
                        </button>
                    </section>

                    <section className="dh-card dh-rise" style={{ animationDelay: "110ms" }}>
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

                    <section className="dh-card dh-impact dh-rise" style={{ animationDelay: "160ms" }}>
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

                    <section className="dh-card dh-rise" style={{ animationDelay: "210ms" }}>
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
