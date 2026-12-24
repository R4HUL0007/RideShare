import React, { useEffect, useState, useRef } from "react";
import { createPortal } from "react-dom";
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
    LuNavigation,
    LuShieldCheck,
    LuClock,
    LuLeaf,
} from "react-icons/lu";
import axiosInstance from "../utils/axiosConfig";
import { getUserVehicles } from "../services/vehicleService";
import { getMyImpact } from "../services/sustainabilityService";
import { logoutUser } from "../services/authService";
import { clearAuthTokens, clearAppCaches } from "../utils/authToken";
import { getRecent, addRecent } from "../services/recentSearchService";
import MapsProvider, { useMaps } from "./maps/MapsProvider";
import Recommendations from "./Recommendations";
import TiltCard from "./TiltCard";
import CountUp from "./CountUp";
import { API_BASE_URL } from "../utils/constants";
import carImg from "../assets/images/Car.png";
import "../styles/dashboardHome.css";

const QUICK_SPOTS = ["Railway Station", "Airport", "City Center"];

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

const DashboardHomeInner = ({ user, onNavigate, onOpenSidebar }) => {
    const { isLoaded } = useMaps();
    const [created, setCreated] = useState([]);
    const [booked, setBooked] = useState([]);
    const [vehicles, setVehicles] = useState([]);
    const [impact, setImpact] = useState(null);
    const [driverVerified, setDriverVerified] = useState(false);
    const [loading, setLoading] = useState(true);
    const [menuOpen, setMenuOpen] = useState(false);
    const [quickDest, setQuickDest] = useState("");
    const [cmdFocused, setCmdFocused] = useState(false);
    const [suggestions, setSuggestions] = useState([]);
    const [loadingPlaces, setLoadingPlaces] = useState(false);
    const [recentPlaces, setRecentPlaces] = useState([]);
    const [recentLoaded, setRecentLoaded] = useState(false);
    const [dropPos, setDropPos] = useState({ top: 0, left: 0, width: 0 });
    const menuRef = useRef(null);
    const cmdBarRef = useRef(null);
    const sessionTokenRef = useRef(null);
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
                axiosInstance.get(`${API_BASE_URL}/auth/me`),
            ]);
            if (!active) return;
            setCreated(pick(results[0]));
            setBooked(pick(results[1]));
            setVehicles(pick(results[2]));
            if (results[3].status === "fulfilled") setImpact(results[3].value?.data || null);
            if (results[4].status === "fulfilled") setDriverVerified(Boolean(results[4].value?.data?.isDriverVerified));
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
                await navigator.share({ title: "RidexShare", text: "Share campus rides on RidexShare.", url });
                return;
            }
            await navigator.clipboard.writeText(url);
            toast.success("Invite link copied");
        } catch { /* dismissed */ }
    };

    useEffect(() => {
        if (isLoaded && window.google?.maps?.places) {
            sessionTokenRef.current = new window.google.maps.places.AutocompleteSessionToken();
        }
    }, [isLoaded]);

    useEffect(() => {
        if (!cmdFocused) return undefined;
        const reposition = () => {
            if (!cmdBarRef.current) return;
            const rect = cmdBarRef.current.getBoundingClientRect();
            setDropPos({ top: rect.bottom + 8, left: rect.left, width: rect.width });
        };
        reposition();
        window.addEventListener("scroll", reposition, true);
        window.addEventListener("resize", reposition);
        return () => {
            window.removeEventListener("scroll", reposition, true);
            window.removeEventListener("resize", reposition);
        };
    }, [cmdFocused, quickDest]);

    useEffect(() => {
        const q = quickDest.trim();
        if (q.length < 2 || !isLoaded || !window.google?.maps?.places) {
            setSuggestions([]);
            setLoadingPlaces(false);
            return undefined;
        }
        setLoadingPlaces(true);
        const timer = setTimeout(() => {
            try {
                const service = new window.google.maps.places.AutocompleteService();
                service.getPlacePredictions(
                    {
                        input: q,
                        componentRestrictions: { country: "in" },
                        sessionToken: sessionTokenRef.current,
                    },
                    (preds) => {
                        setSuggestions(Array.isArray(preds) ? preds : []);
                        setLoadingPlaces(false);
                    }
                );
            } catch {
                setSuggestions([]);
                setLoadingPlaces(false);
            }
        }, 250);
        return () => clearTimeout(timer);
    }, [quickDest, isLoaded]);

    const handleCmdFocus = () => {
        setCmdFocused(true);
        if (!recentLoaded) {
            setRecentLoaded(true);
            getRecent()
                .then((items) => setRecentPlaces(Array.isArray(items) ? items : []))
                .catch(() => setRecentPlaces([]));
        }
    };

    const launchDestination = (destValue, coords = null) => {
        const dest = (destValue ?? quickDest).trim();
        setCmdFocused(false);
        setSuggestions([]);
        if (dest) {
            try {
                sessionStorage.setItem("rs_quick_dest", dest);
                if (coords && Number.isFinite(coords.lat) && Number.isFinite(coords.lng)) {
                    sessionStorage.setItem("rs_quick_dest_coords", JSON.stringify({ lat: coords.lat, lng: coords.lng }));
                } else {
                    sessionStorage.removeItem("rs_quick_dest_coords");
                }
            } catch { /* ignore */ }
        }
        onNavigate("findRides");
    };

    const handleSelectPrediction = (pred) => {
        if (!pred) return;
        const displayText =
            pred.structured_formatting?.main_text ||
            pred.main_text ||
            pred.description ||
            "";
        setQuickDest(displayText);
        setSuggestions([]);
        setCmdFocused(false);

        const issueNewToken = () => {
            if (window.google?.maps?.places) {
                sessionTokenRef.current = new window.google.maps.places.AutocompleteSessionToken();
            }
        };

        if (!window.google?.maps?.Geocoder || !pred.place_id) {
            launchDestination(displayText, null);
            return;
        }

        const geocoder = new window.google.maps.Geocoder();
        geocoder.geocode({ placeId: pred.place_id }, (results) => {
            const loc = results?.[0]?.geometry?.location;
            issueNewToken();
            if (loc) {
                const coords = { lat: loc.lat(), lng: loc.lng() };
                addRecent({
                    label: displayText,
                    placeId: pred.place_id || "",
                    lat: coords.lat,
                    lng: coords.lng,
                }).catch(() => { /* swallow */ });
                launchDestination(displayText, coords);
            } else {
                launchDestination(displayText, null);
            }
        });
    };

    const handleSelectRecent = (entry) => {
        if (!entry) return;
        const label = entry.label || "";
        const c = entry.coords;
        const coords = c && Number.isFinite(c.lat) && Number.isFinite(c.lng) ? { lat: c.lat, lng: c.lng } : null;
        setQuickDest(label);
        launchDestination(label, coords);
    };

    const handleQuickGo = (e) => {
        e.preventDefault();
        launchDestination(quickDest);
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
        ...created.map((r) => ({ type: "created", date: r.createdAt, text: `Offered ride to ${r.destination}` })),
        ...booked.map((r) => ({ type: "booked", date: bookingTime(r), text: `Booked ride to ${r.destination}` })),
        ...vehicles.map((v) => ({ type: "vehicle", date: v.createdAt, text: `Registered ${v.make} ${v.model}` })),
    ]
        .filter((a) => a.date)
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 3);

    const firstName = (user?.name || "there").split(" ")[0];
    const initials = (user?.name || "U")
        .split(" ").filter(Boolean).map((p) => p[0]).join("").slice(0, 2).toUpperCase();

    return (
        <div className="dh-root">
            {/* ---------- Standardized Top Bar ---------- */}
            <header className="dh-navbar">
                <button className="dh-hamburger" onClick={onOpenSidebar} aria-label="Open menu">
                    <LuMenu size={19} />
                </button>

                <div className="dh-navbar-heading">
                    <h1 className="dh-page-title">Overview</h1>
                    <p className="dh-page-sub">Welcome back, {firstName}</p>
                </div>

                <div className="dh-navbar-actions">
                    <button
                        type="button"
                        className={`dh-status-chip ${driverVerified ? "ok" : "pending"}`}
                        onClick={() => onNavigate("verification")}
                    >
                        <LuShieldCheck size={14} />
                        <span>{driverVerified ? "Driver Verified" : "Verify Driver ID"}</span>
                    </button>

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
                                    <LuUser size={15} /> Profile
                                </button>
                                <button className="dh-menu-item" role="menuitem" onClick={() => { setMenuOpen(false); onNavigate("myVehicle"); }}>
                                    <LuCar size={15} /> My Vehicles
                                </button>
                                <button className="dh-menu-item" role="menuitem" onClick={handleInvite}>
                                    <LuShare2 size={15} /> Share Invite Link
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

            <div className="dh-shell">
                {/* ---------- Full-Width Interactive 3D Hero Stage ---------- */}
                <section className="dh-hero rs-hero-aurora dh-rise">
                    <div className="rs-aurora-blob one" aria-hidden="true" />
                    <div className="rs-aurora-blob two" aria-hidden="true" />

                    <div className="dh-hero-left">
                        <span className="dh-eyebrow">
                            <span className="rs-3d-chip-dot" /> Campus Mobility
                        </span>
                        <h2 className="dh-hero-title">Where are you heading, {firstName}?</h2>

                        <form ref={cmdBarRef} className="dh-cmd-bar" onSubmit={handleQuickGo}>
                            <LuNavigation size={16} className="dh-cmd-icon" />
                            <input
                                type="text"
                                className="dh-cmd-input"
                                placeholder="Search destination or landmark…"
                                value={quickDest}
                                onChange={(e) => setQuickDest(e.target.value)}
                                onFocus={handleCmdFocus}
                                onBlur={() => setTimeout(() => setCmdFocused(false), 160)}
                                aria-label="Destination"
                                autoComplete="off"
                            />
                            <button type="submit" className="dh-cmd-go">
                                Search <LuArrowRight size={14} />
                            </button>
                        </form>

                        <div className="dh-quick-row">
                            <span className="dh-quick-label">Popular:</span>
                            {QUICK_SPOTS.map((spot) => (
                                <button
                                    key={spot}
                                    type="button"
                                    className="dh-quick-pill"
                                    onClick={() => launchDestination(spot)}
                                >
                                    {spot}
                                </button>
                            ))}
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

                {/* ---------- 3 Core Ride Actions (3D Tilt) ---------- */}
                <section className="dh-core-grid">
                    <TiltCard
                        as="button"
                        type="button"
                        className="dh-core-card primary rs-beam dh-rise"
                        onClick={() => onNavigate("findRides")}
                    >
                        <div className="dh-core-top">
                            <span className="dh-core-tag">01 · Carpool</span>
                            <span className="dh-core-icon"><LuSearch size={18} /></span>
                        </div>
                        <h3 className="dh-core-title">Find a Ride</h3>
                        <p className="dh-core-desc">Browse verified campus routes and split travel costs.</p>
                        <span className="dh-core-foot">
                            Find rides <LuArrowRight size={14} />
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
                            <span className="dh-core-tag">02 · Drive</span>
                            <span className="dh-core-icon"><LuPlus size={18} /></span>
                        </div>
                        <h3 className="dh-core-title">Offer a Ride</h3>
                        <p className="dh-core-desc">Publish your departure time and open seats in seconds.</p>
                        <span className="dh-core-foot">
                            Post route <LuArrowRight size={14} />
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
                            <span className="dh-core-tag">03 · On-Demand</span>
                            <span className="dh-core-icon"><LuZap size={18} /></span>
                        </div>
                        <h3 className="dh-core-title">Personal Ride</h3>
                        <p className="dh-core-desc">Request a direct Bike, Auto, or Car pickup nearby.</p>
                        <span className="dh-core-foot">
                            Request pickup <LuArrowRight size={14} />
                        </span>
                    </TiltCard>
                </section>

                <Recommendations onNavigate={onNavigate} />

                {/* ---------- Balanced 2-Column Operational Workspace ---------- */}
                <section className="dh-workspace dh-rise" style={{ animationDelay: "140ms" }}>
                    {/* Left Panel: Schedule, Counts & Recent Activity */}
                    <div className="dh-panel">
                        <div className="dh-panel-head">
                            <h3 className="dh-panel-title">Schedule &amp; Trips</h3>
                            <div className="dh-panel-pills">
                                <button type="button" className="dh-mini-pill" onClick={() => onNavigate("myRides")}>
                                    <LuCalendar size={13} /> My Rides <strong>{loading ? "—" : created.length}</strong>
                                </button>
                                <button type="button" className="dh-mini-pill" onClick={() => onNavigate("myBookings")}>
                                    <LuTicket size={13} /> Bookings <strong>{loading ? "—" : booked.length}</strong>
                                </button>
                                <button type="button" className="dh-mini-pill" onClick={() => onNavigate("rideHistory")}>
                                    <LuClock size={13} /> History
                                </button>
                            </div>
                        </div>

                        {nextRide ? (
                            <div className="dh-next-box">
                                <div className="dh-next-main">
                                    <div className="dh-next-route">
                                        <LuMapPin size={15} />
                                        <span className="dh-next-text">
                                            {nextRide.source ? `${nextRide.source} → ${nextRide.destination}` : nextRide.destination}
                                        </span>
                                        <span className={`dh-status ${String(nextRide.status).toLowerCase()}`}>{nextRide.status}</span>
                                    </div>
                                    <div className="dh-next-meta">
                                        <span><LuCalendar size={13} /> {formatDateTime(nextRide.timing)}</span>
                                        <span><LuCar size={13} /> {nextRide.seatsAvailable} seat{nextRide.seatsAvailable !== 1 ? "s" : ""} open</span>
                                    </div>
                                </div>
                                <button
                                    className="dh-next-cta"
                                    onClick={() => onNavigate(created.some((r) => r._id === nextRide._id) ? "myRides" : "myBookings")}
                                >
                                    Manage <LuChevronRight size={14} />
                                </button>
                            </div>
                        ) : (
                            <div className="dh-schedule-empty">
                                <div>
                                    <div className="dh-empty-title">No upcoming trips scheduled</div>
                                    <p className="dh-empty-sub">Your booked carpools and offered rides appear here before departure.</p>
                                </div>
                                <button type="button" className="dh-btn ghost" onClick={() => onNavigate("findRides")}>
                                    Browse Rides <LuChevronRight size={14} />
                                </button>
                            </div>
                        )}

                        <div className="dh-metrics-bar">
                            <div className="dh-metric">
                                <span className="dh-metric-val">{loading ? "—" : <CountUp value={created.length} />}</span>
                                <span className="dh-metric-lbl">Rides Offered</span>
                            </div>
                            <div className="dh-metric">
                                <span className="dh-metric-val">{loading ? "—" : <CountUp value={booked.length} />}</span>
                                <span className="dh-metric-lbl">Seats Booked</span>
                            </div>
                            <div className="dh-metric">
                                <span className="dh-metric-val">{loading ? "—" : <CountUp value={upcoming.length} />}</span>
                                <span className="dh-metric-lbl">Upcoming</span>
                            </div>
                            <div className="dh-metric">
                                <span className="dh-metric-val">{loading ? "—" : <CountUp value={moneySaved} prefix="₹" />}</span>
                                <span className="dh-metric-lbl">Est. Saved</span>
                            </div>
                        </div>

                        {activity.length > 0 && (
                            <ul className="dh-activity-inline">
                                {activity.map((a, i) => (
                                    <li key={i}>
                                        <span className="dh-timeline-dot" />
                                        <span className="dh-timeline-text">{a.text}</span>
                                        <span className="dh-timeline-time">{timeAgo(a.date)}</span>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>

                    {/* Right Panel: Fleet, Driver Readiness & Monthly Impact */}
                    <div className="dh-panel">
                        <div className="dh-panel-head">
                            <h3 className="dh-panel-title">Account &amp; Impact</h3>
                            <button type="button" className="dh-link" onClick={() => onNavigate("sustainability")}>
                                Full impact <LuChevronRight size={13} />
                            </button>
                        </div>

                        <div className="dh-readiness-list">
                            <div className="dh-ready-row">
                                <span className="dh-ready-icon"><LuCar size={16} /></span>
                                <div className="dh-ready-body">
                                    <span className="dh-ready-title">
                                        {vehicles.length > 0 ? `${vehicles[0].make} ${vehicles[0].model}` : "Vehicle Setup"}
                                    </span>
                                    <span className="dh-ready-sub">
                                        {vehicles.length > 0
                                            ? `${vehicles[0].vehicleType}${vehicles[0].licensePlate ? ` · ${vehicles[0].licensePlate}` : ""}`
                                            : "Register a vehicle to offer rides"}
                                    </span>
                                </div>
                                <button type="button" className="dh-btn ghost sm" onClick={() => onNavigate("myVehicle")}>
                                    {vehicles.length > 0 ? "Manage" : "Add"}
                                </button>
                            </div>

                            <div className="dh-ready-row">
                                <span className="dh-ready-icon"><LuShieldCheck size={16} /></span>
                                <div className="dh-ready-body">
                                    <span className="dh-ready-title">Driver Verification</span>
                                    <span className="dh-ready-sub">
                                        {driverVerified ? "License & RC verified" : "Upload DL & RC to unlock driver mode"}
                                    </span>
                                </div>
                                <button type="button" className="dh-btn ghost sm" onClick={() => onNavigate("verification")}>
                                    {driverVerified ? "Verified" : "Verify"}
                                </button>
                            </div>
                        </div>

                        <div className="dh-impact-grid">
                            <div className="dh-impact-tile">
                                <span className="dh-impact-k"><LuLeaf size={13} /> CO₂ Saved</span>
                                <strong className="dh-impact-v">{loading ? "—" : <CountUp value={co2Month} suffix=" kg" decimals={1} />}</strong>
                                <span className="dh-impact-p">This month</span>
                            </div>
                            <div className="dh-impact-tile">
                                <span className="dh-impact-k">Fare Saved</span>
                                <strong className="dh-impact-v">{loading ? "—" : <CountUp value={moneyMonth} prefix="₹" />}</strong>
                                <span className="dh-impact-p">This month</span>
                            </div>
                            <div className="dh-impact-tile">
                                <span className="dh-impact-k">Shared Trips</span>
                                <strong className="dh-impact-v">{loading ? "—" : <CountUp value={tripsMonth} />}</strong>
                                <span className="dh-impact-p">This month</span>
                            </div>
                        </div>
                    </div>
                </section>
            </div>

            {cmdFocused && (loadingPlaces || suggestions.length > 0 || (!quickDest.trim() && recentPlaces.length > 0) || (quickDest.trim().length >= 2 && !loadingPlaces && suggestions.length === 0)) && createPortal(
                <div
                    className="dh-ac-menu"
                    role="listbox"
                    style={{ top: dropPos.top, left: dropPos.left, width: Math.max(dropPos.width, 260) }}
                >
                    {quickDest.trim().length >= 2 ? (
                        loadingPlaces ? (
                            <div className="dh-ac-empty">
                                <span className="dh-ac-spin" />
                                <span>Finding places…</span>
                            </div>
                        ) : suggestions.length > 0 ? (
                            <>
                                <div className="dh-ac-head">Suggested Destinations</div>
                                {suggestions.slice(0, 6).map((pred) => {
                                    const main = pred.structured_formatting?.main_text || pred.main_text || pred.description;
                                    const sub = pred.structured_formatting?.secondary_text || "";
                                    return (
                                        <button
                                            key={pred.place_id || pred.description}
                                            type="button"
                                            className="dh-ac-item"
                                            onMouseDown={(e) => e.preventDefault()}
                                            onClick={() => handleSelectPrediction(pred)}
                                        >
                                            <span className="dh-ac-icon"><LuMapPin size={14} /></span>
                                            <span className="dh-ac-body">
                                                <span className="dh-ac-main">{main}</span>
                                                {sub && <span className="dh-ac-sub">{sub}</span>}
                                            </span>
                                        </button>
                                    );
                                })}
                            </>
                        ) : (
                            <div className="dh-ac-empty">
                                <LuSearch size={14} />
                                <span>No matching places — press Search to try anyway</span>
                            </div>
                        )
                    ) : recentPlaces.length > 0 ? (
                        <>
                            <div className="dh-ac-head">Recent Searches</div>
                            {recentPlaces.slice(0, 5).map((entry, idx) => (
                                <button
                                    key={entry._id || entry.label || idx}
                                    type="button"
                                    className="dh-ac-item"
                                    onMouseDown={(e) => e.preventDefault()}
                                    onClick={() => handleSelectRecent(entry)}
                                >
                                    <span className="dh-ac-icon"><LuClock size={14} /></span>
                                    <span className="dh-ac-body">
                                        <span className="dh-ac-main">{entry.label}</span>
                                    </span>
                                </button>
                            ))}
                        </>
                    ) : null}
                </div>,
                document.body
            )}
        </div>
    );
};

const DashboardHome = (props) => (
    <MapsProvider>
        <DashboardHomeInner {...props} />
    </MapsProvider>
);

export default DashboardHome;
