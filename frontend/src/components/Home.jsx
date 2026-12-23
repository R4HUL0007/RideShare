import { useState, useEffect, useRef, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
    LuLogIn,
    LuUserPlus,
    LuShieldCheck,
    LuMapPin,
    LuCreditCard,
    LuZap,
    LuArrowUpRight,
    LuArrowRight,
    LuCar,
    LuFlag,
    LuX,
    LuChevronRight,
    LuCircleCheck,
} from 'react-icons/lu';
import LoginForm from './LoginForm';
import RegisterForm from './RegisterForm';
import TiltCard from './TiltCard';
import Footer from './public/Footer';
import brandLogo from '../assets/images/RidexShare.svg';
import '../styles/Home.css';
import '../styles/public.css';

/* ============================================================================
   Interactive Obsidian Campus / City Map Data (1600 × 1000 coordinate space)
   ============================================================================ */
const PICKUP = { x: 1090, y: 520, name: 'Campus Main Gate' };

const LANDMARKS = [
    { name: 'Railway Station', x: 640, y: 310, km: 6.4 },
    { name: 'Hostel Hub', x: 880, y: 270, km: 2.1 },
    { name: 'Market Square', x: 830, y: 560, km: 3.4 },
    { name: 'Tech Park', x: 710, y: 770, km: 5.2 },
    { name: 'Airport Road', x: 1250, y: 830, km: 8.8 },
    { name: 'Harbor Circle', x: 1320, y: 230, km: 5.9 },
    { name: 'Riverside Plaza', x: 1370, y: 630, km: 4.5 },
];

const RIDE_MODES = [
    { id: 'carpool', name: 'Carpool', eta: '4 min', rate: 7, base: 18, tag: 'Shared seat' },
    { id: 'personal', name: 'Personal', eta: '2 min', rate: 16, base: 40, tag: 'Direct car' },
    { id: 'bike', name: 'Bike', eta: '1 min', rate: 5, base: 12, tag: 'Fast solo' },
];

const TICKER_ITEMS = [
    'Campus Main Gate → Railway Station · ₹45/seat',
    '98% Smart Route Overlap Matching',
    '6-Digit Boarding OTP Verification',
    'Hostel Hub → Airport Road · 3 Seats Open',
    'Women-Only Verified Carpool Filter',
    'Live GPS Tracking & One-Tap SOS',
    'On-Demand Bike · Auto · Car Pickup',
    'Escrow-Protected Pay After Completion',
];

// Vertical & horizontal avenue positions in the 1600×1000 map grid
const V_STREETS = [140, 290, 440, 590, 740, 890, 1040, 1190, 1340, 1490];
const H_STREETS = [110, 240, 370, 500, 630, 760, 890];

// Green campus quads & parks tucked into city grid cells
const PARK_BLOCKS = [
    { x: 598, y: 248, w: 134, h: 114 },
    { x: 1048, y: 378, w: 134, h: 114 },
    { x: 748, y: 638, w: 134, h: 114 },
    { x: 298, y: 508, w: 134, h: 114 },
    { x: 1198, y: 118, w: 134, h: 114 },
];

function resolveDropoff(x, y) {
    let best = LANDMARKS[0];
    let bestDist = Infinity;
    for (const lm of LANDMARKS) {
        const d = Math.hypot(lm.x - x, lm.y - y);
        if (d < bestDist) {
            bestDist = d;
            best = lm;
        }
    }
    const rawKm = Math.max(1.4, Number((Math.hypot(x - PICKUP.x, y - PICKUP.y) / 95).toFixed(1)));
    const label = bestDist < 190 ? best.name : `Near ${best.name}`;
    return { x, y, name: label, km: rawKm };
}

function calcFare(mode, km) {
    return Math.round(mode.base + mode.rate * (km || 3.8));
}

/* Top-down sleek vector car SVG sprite */
const MapCar = ({ className, color = '#e4e4e7' }) => (
    <g className={`gr-map-car ${className}`}>
        {/* Headlight cone */}
        <polygon points="14,-5 32,-11 32,1 14,-5" fill="rgba(52, 211, 153, 0.22)" />
        {/* Car shadow */}
        <rect x="-13" y="-6" width="28" height="14" rx="5" fill="rgba(0,0,0,0.65)" transform="translate(1, 2)" />
        {/* Chassis */}
        <rect x="-13" y="-7" width="26" height="14" rx="5" fill={color} stroke="#09090b" strokeWidth="1.2" />
        {/* Windshield & roof glass */}
        <rect x="-6" y="-5" width="13" height="10" rx="2.5" fill="#18181b" />
        {/* Taillights */}
        <rect x="-13" y="-5.5" width="2" height="3" rx="1" fill="#f87171" />
        <rect x="-13" y="2.5" width="2" height="3" rx="1" fill="#f87171" />
    </g>
);

/* Shared SVG Architectural Campus City Map rendered in BOTH background & phone window */
const CampusCityMap = ({ viewBox = '0 0 1600 1000', dropoff, onPickPoint, isPhone = false }) => {
    const svgRef = useRef(null);

    const handleClick = (e) => {
        if (!onPickPoint || !svgRef.current) return;
        const svg = svgRef.current;
        const pt = svg.createSVGPoint();
        pt.x = e.clientX;
        pt.y = e.clientY;
        const ctm = svg.getScreenCTM();
        if (!ctm) return;
        const loc = pt.matrixTransform(ctm.inverse());
        const clampedX = Math.max(160, Math.min(1480, Math.round(loc.x)));
        const clampedY = Math.max(120, Math.min(880, Math.round(loc.y)));
        onPickPoint(resolveDropoff(clampedX, clampedY));
    };

    // Street-aligned L-bend waypoint between PICKUP and dropoff
    const midX = dropoff ? dropoff.x : null;
    const midY = dropoff ? PICKUP.y : null;
    const routePath = dropoff
        ? `M ${PICKUP.x} ${PICKUP.y} Q ${midX} ${midY} ${dropoff.x} ${dropoff.y}`
        : null;

    return (
        <svg
            ref={svgRef}
            className={`gr-city-svg ${isPhone ? 'in-phone' : 'in-bg'}`}
            viewBox={viewBox}
            preserveAspectRatio="xMidYMid slice"
            onClick={handleClick}
        >
            {/* Base dark architectural canvas */}
            <rect x="-200" y="-200" width="2000" height="1400" fill="#0b0b0e" />

            {/* Subtle diagonal river / canal */}
            <path
                d="M 480 1080 C 780 780, 1080 490, 1580 40"
                stroke="rgba(56, 189, 248, 0.075)"
                strokeWidth="58"
                fill="none"
            />
            <path
                d="M 480 1080 C 780 780, 1080 490, 1580 40"
                stroke="rgba(56, 189, 248, 0.14)"
                strokeWidth="1.5"
                strokeDasharray="8 10"
                fill="none"
            />

            {/* Green campus parks / quads */}
            {PARK_BLOCKS.map((p, i) => (
                <rect
                    key={i}
                    x={p.x}
                    y={p.y}
                    width={p.w}
                    height={p.h}
                    rx="8"
                    fill="rgba(16, 185, 129, 0.055)"
                    stroke="rgba(52, 211, 153, 0.1)"
                    strokeWidth="1"
                />
            ))}

            {/* Sub-block architectural lot lines */}
            {V_STREETS.map((vx) =>
                H_STREETS.map((hy) => (
                    <rect
                        key={`${vx}-${hy}`}
                        x={vx + 10}
                        y={hy + 10}
                        width="130"
                        height="110"
                        rx="6"
                        fill="none"
                        stroke="rgba(255, 255, 255, 0.025)"
                        strokeWidth="1"
                    />
                ))
            )}

            {/* Vertical streets */}
            {V_STREETS.map((x, idx) => (
                <g key={`v-${x}`}>
                    <line
                        x1={x}
                        y1="-100"
                        x2={x}
                        y2="1100"
                        stroke="#16161d"
                        strokeWidth={idx % 3 === 0 ? 20 : 12}
                    />
                    <line
                        x1={x}
                        y1="-100"
                        x2={x}
                        y2="1100"
                        stroke="rgba(255,255,255,0.045)"
                        strokeWidth="1"
                    />
                </g>
            ))}

            {/* Horizontal streets */}
            {H_STREETS.map((y, idx) => (
                <g key={`h-${y}`}>
                    <line
                        x1="-100"
                        y1={y}
                        x2="1700"
                        y2={y}
                        stroke="#16161d"
                        strokeWidth={idx % 2 === 1 ? 20 : 12}
                    />
                    <line
                        x1="-100"
                        y1={y}
                        x2="1700"
                        y2={y}
                        stroke="rgba(255,255,255,0.045)"
                        strokeWidth="1"
                    />
                </g>
            ))}

            {/* Street name micro-labels */}
            <g className="gr-street-labels" fill="rgba(255,255,255,0.2)" fontSize="9.5" fontWeight="600" letterSpacing="2.2">
                <text x="635" y="366">STATION RD</text>
                <text x="915" y="496">CAMPUS AVE</text>
                <text x="765" y="626">MAIN GATE BLVD</text>
                <text x="1210" y="366">HOSTEL RING</text>
                <text x="736" y="450" transform="rotate(-90 736 450)">UNIVERSITY PKWY</text>
                <text x="1036" y="450" transform="rotate(-90 1036 450)">EXPRESS LN</text>
            </g>

            {/* District / Campus neighborhood watermarks */}
            <g className="gr-district-labels" fill="rgba(255,255,255,0.075)" fontWeight="800" letterSpacing="-0.5">
                <text x="770" y="255" fontSize="34">Hostel Hub</text>
                <text x="530" y="325" fontSize="30">Railway Station</text>
                <text x="1235" y="220" fontSize="34">Harbor</text>
                <text x="805" y="555" fontSize="36" fill="rgba(52, 211, 153, 0.16)">Campus Hub</text>
                <text x="650" y="795" fontSize="34">Tech Park</text>
                <text x="1160" y="865" fontSize="34">Airport Road</text>
                <text x="1310" y="645" fontSize="30">Riverside</text>
            </g>

            {/* Subtle clickable landmark dots across the city */}
            {LANDMARKS.map((lm) => (
                <g key={lm.name} className="gr-landmark-node">
                    <circle cx={lm.x} cy={lm.y} r="5" fill="rgba(255,255,255,0.16)" />
                    <circle cx={lm.x} cy={lm.y} r="12" fill="transparent" />
                </g>
            ))}

            {/* Live animated cars cruising along the street grid */}
            <MapCar className="car-h1" color="#f4f4f5" />
            <MapCar className="car-h2" color="#34d399" />
            <MapCar className="car-h3" color="#a1a1aa" />
            <MapCar className="car-v1" color="#e4e4e7" />
            <MapCar className="car-v2" color="#a5b4fc" />
            <MapCar className="car-v3" color="#f4f4f5" />

            {/* Active Route Line when a Drop-off is set */}
            {routePath && (
                <g className="gr-active-route">
                    <path
                        d={routePath}
                        fill="none"
                        stroke="rgba(52, 211, 153, 0.22)"
                        strokeWidth="10"
                        strokeLinecap="round"
                    />
                    <path
                        className="gr-route-dash"
                        d={routePath}
                        fill="none"
                        stroke="#34d399"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                        strokeDasharray="10 9"
                    />
                </g>
            )}

            {/* Pickup Beacon (Campus Main Gate) */}
            <g transform={`translate(${PICKUP.x}, ${PICKUP.y})`}>
                <circle className="gr-pickup-pulse" cx="0" cy="0" r="22" fill="rgba(52, 211, 153, 0.2)" />
                <line x1="0" y1="0" x2="0" y2="18" stroke="#fafafa" strokeWidth="2.2" />
                <circle cx="0" cy="0" r="9" fill="#34d399" stroke="#09090b" strokeWidth="3" />
                <circle cx="0" cy="0" r="3" fill="#09090b" />
                {/* Floating ETA badge above pickup pin */}
                <g transform="translate(0, -28)">
                    <rect x="-26" y="-13" width="52" height="22" rx="11" fill="#fafafa" />
                    <text x="0" y="2" textAnchor="middle" fill="#09090b" fontSize="10.5" fontWeight="800">
                        4 min
                    </text>
                </g>
            </g>

            {/* Drop-off Pin when user taps anywhere on map */}
            {dropoff && (
                <g transform={`translate(${dropoff.x}, ${dropoff.y})`} className="gr-dropoff-pin">
                    <circle className="gr-pickup-pulse" cx="0" cy="0" r="24" fill="rgba(165, 180, 252, 0.22)" />
                    <line x1="0" y1="0" x2="0" y2="-22" stroke="#fafafa" strokeWidth="2.5" strokeLinecap="round" />
                    <path d="M 0 -22 L 16 -16 L 0 -10 Z" fill="#a5b4fc" />
                    <circle cx="0" cy="0" r="6.5" fill="#fafafa" stroke="#09090b" strokeWidth="2.5" />
                </g>
            )}
        </svg>
    );
};

const Home = () => {
    const [searchParams, setSearchParams] = useSearchParams();
    const authParam = searchParams.get('auth');
    const [authOpen, setAuthOpen] = useState(Boolean(authParam));
    const [activeTab, setActiveTab] = useState(authParam === 'register' ? 'register' : 'login');

    // Interactive map + phone window state
    const [dropoff, setDropoff] = useState(null);
    const [selectedMode, setSelectedMode] = useState('carpool');
    const [holdProgress, setHoldProgress] = useState(0);
    const [bookedDemo, setBookedDemo] = useState(false);
    const holdRafRef = useRef(null);
    const holdStartRef = useRef(null);

    const openAuth = useCallback((tab = 'login') => {
        setActiveTab(tab);
        setAuthOpen(true);
    }, []);

    const closeAuth = useCallback(() => {
        setAuthOpen(false);
        if (searchParams.has('auth')) {
            const next = new URLSearchParams(searchParams);
            next.delete('auth');
            setSearchParams(next, { replace: true });
        }
    }, [searchParams, setSearchParams]);

    // Escape closes Auth Modal
    useEffect(() => {
        if (!authOpen) return undefined;
        const onKey = (e) => {
            if (e.key === 'Escape') closeAuth();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [authOpen, closeAuth]);

    // Scroll reveal observer for below-the-fold sections
    useEffect(() => {
        const nodes = document.querySelectorAll('.lp-reveal');
        if (!nodes.length) return undefined;
        if (!('IntersectionObserver' in window)) {
            nodes.forEach((n) => n.classList.add('is-visible'));
            return undefined;
        }
        const io = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) {
                        entry.target.classList.add('is-visible');
                        io.unobserve(entry.target);
                    }
                });
            },
            { threshold: 0.14, rootMargin: '0px 0px -40px 0px' }
        );
        nodes.forEach((n) => io.observe(n));
        return () => io.disconnect();
    }, []);

    // Press-and-hold booking mechanic inside the iPhone mockup
    const startHold = (e) => {
        e.preventDefault();
        if (bookedDemo) return;
        // If user hasn't tapped a drop-off yet, auto-pick Railway Station so holding always works smoothly
        if (!dropoff) {
            setDropoff(LANDMARKS[0]);
        }
        holdStartRef.current = performance.now();
        const DURATION = 850;
        const tick = (now) => {
            const elapsed = now - holdStartRef.current;
            const pct = Math.min(100, (elapsed / DURATION) * 100);
            setHoldProgress(pct);
            if (pct < 100) {
                holdRafRef.current = requestAnimationFrame(tick);
            } else {
                setBookedDemo(true);
                setHoldProgress(0);
            }
        };
        holdRafRef.current = requestAnimationFrame(tick);
    };

    const cancelHold = () => {
        if (holdRafRef.current) cancelAnimationFrame(holdRafRef.current);
        setHoldProgress(0);
    };

    useEffect(() => () => {
        if (holdRafRef.current) cancelAnimationFrame(holdRafRef.current);
    }, []);

    const cycleDestination = () => {
        setBookedDemo(false);
        if (!dropoff) {
            setDropoff(LANDMARKS[0]);
            return;
        }
        const idx = LANDMARKS.findIndex((l) => dropoff.name.includes(l.name));
        setDropoff(LANDMARKS[(idx + 1) % LANDMARKS.length]);
    };

    const activeModeObj = RIDE_MODES.find((m) => m.id === selectedMode) || RIDE_MODES[0];
    const activeFare = calcFare(activeModeObj, dropoff?.km);

    // Dynamic phone window viewBox: pans smoothly toward the midpoint between Pickup and Dropoff!
    const phoneCx = dropoff ? Math.round((PICKUP.x + dropoff.x) / 2) : PICKUP.x - 40;
    const phoneCy = dropoff ? Math.round((PICKUP.y + dropoff.y) / 2) : PICKUP.y - 10;
    const phoneSpanW = dropoff ? Math.max(420, Math.abs(PICKUP.x - dropoff.x) * 1.65) : 380;
    const phoneSpanH = Math.round(phoneSpanW * 0.92);
    const phoneViewBox = `${Math.round(phoneCx - phoneSpanW / 2)} ${Math.round(phoneCy - phoneSpanH / 2)} ${Math.round(phoneSpanW)} ${phoneSpanH}`;

    return (
        <div className="landing gr-landing">
            {/* ==================== FULL-BLEED INTERACTIVE MAP HERO ==================== */}
            <section className="gr-hero-stage">
                {/* Full-bleed angled animated campus city map (clickable anywhere!) */}
                <div className="gr-map-backdrop">
                    <CampusCityMap
                        viewBox="0 0 1600 1000"
                        dropoff={dropoff}
                        onPickPoint={(pt) => {
                            setBookedDemo(false);
                            setDropoff(pt);
                        }}
                    />
                    <div className="gr-map-vignette" aria-hidden="true" />
                </div>

                {/* Floating Obsidian Glass Pill Navbar */}
                <header className="gr-pill-nav-wrap">
                    <div className="gr-pill-nav">
                        <Link to="/" className="gr-brand">
                            <span className="gr-brand-badge">
                                <img src={brandLogo} alt="RidexShare" />
                            </span>
                            <span>RidexShare</span>
                        </Link>

                        <nav className="gr-nav-center">
                            <a href="#how"><span className="gr-nav-dot" />Carpool</a>
                            <a href="#how">Drive</a>
                            <a href="#how">Personal</a>
                            <a href="#safety">Safety</a>
                            <Link to="/about">About</Link>
                        </nav>

                        <div className="gr-nav-right">
                            <button type="button" className="gr-login-btn" onClick={() => openAuth('login')}>
                                Log in
                            </button>
                            <button type="button" className="gr-split-cta sm" onClick={() => openAuth('register')}>
                                <span>Get Started</span>
                                <span className="gr-split-icon"><LuArrowUpRight size={15} /></span>
                            </button>
                        </div>
                    </div>
                </header>

                {/* Hero Foreground Grid: Left Editorial Copy + Right Interactive Phone Window */}
                <div className="gr-hero-grid">
                    {/* Left Column */}
                    <div className="gr-hero-copy">
                        <div className="gr-live-pill">
                            <span className="gr-live-badge">
                                <span className="gr-live-dot" /> LIVE
                            </span>
                            <span className="gr-live-text">
                                <strong>148</strong> rides active around <strong>Parul Campus</strong>
                            </span>
                        </div>

                        <h1 className="gr-display-title">
                            Campus rides,
                            <br />
                            <span>in your hand.</span>
                        </h1>

                        <p className="gr-hero-lead">
                            See verified student carpools and nearby drivers live. Tap anywhere on the map to set where you are going, then hold to book.
                        </p>

                        <div className="gr-hero-actions">
                            <button type="button" className="gr-split-cta" onClick={() => openAuth('register')}>
                                <span>Start Riding</span>
                                <span className="gr-split-icon"><LuArrowUpRight size={17} /></span>
                            </button>
                            <button type="button" className="gr-secondary-cta" onClick={() => openAuth('login')}>
                                <LuCar size={17} />
                                <span>Offer a Ride</span>
                            </button>
                        </div>

                        <div className="gr-social-proof">
                            <div className="gr-avatar-stack" aria-hidden="true">
                                <span style={{ background: '#27272a' }}>RM</span>
                                <span style={{ background: '#1e293b' }}>AS</span>
                                <span style={{ background: '#14532d' }}>PK</span>
                                <span style={{ background: '#312e81' }}>NV</span>
                            </div>
                            <div className="gr-rating-block">
                                <div className="gr-stars">
                                    ★★★★★ <strong>4.9</strong>
                                </div>
                                <span>from 5,000+ campus riders</span>
                            </div>
                            <div className="gr-proof-divider" />
                            <div className="gr-pickup-stat">
                                <strong>4 min</strong>
                                <span>avg route match</span>
                            </div>
                        </div>
                    </div>

                    {/* Right Column: Interactive iPhone Window Onto the Map */}
                    <div className="gr-phone-col">
                        <div className="gr-phone-bezel">
                            <div className="gr-phone-screen">
                                {/* iOS Status Bar + Dynamic Island */}
                                <div className="gr-phone-statusbar">
                                    <span className="gr-phone-time">9:41</span>
                                    <span className="gr-dynamic-island" />
                                    <span className="gr-phone-bars" aria-hidden="true">
                                        <i /><i /><i /><b />
                                    </span>
                                </div>

                                {/* Phone App Header */}
                                <div className="gr-phone-appbar">
                                    <div className="gr-phone-brand">
                                        <img src={brandLogo} alt="" />
                                        <span>RidexShare</span>
                                    </div>
                                    <span className="gr-phone-you">You</span>
                                </div>

                                {/* Pickup / Drop-off Floating Route Search Card */}
                                <div className="gr-phone-routecard">
                                    <div className="gr-phone-routerow">
                                        <LuMapPin size={13} className="gr-pin-emerald" />
                                        <div className="gr-phone-routetext">
                                            <small>Pickup</small>
                                            <strong>{PICKUP.name}</strong>
                                        </div>
                                    </div>
                                    <div className="gr-phone-divider" />
                                    <div className="gr-phone-routerow">
                                        <LuFlag size={13} className={dropoff ? 'gr-pin-violet' : 'gr-pin-muted'} />
                                        {dropoff ? (
                                            <div className="gr-phone-routetext">
                                                <small>Drop-off · {dropoff.km} km</small>
                                                <strong>{dropoff.name}</strong>
                                            </div>
                                        ) : (
                                            <button type="button" className="gr-phone-tap-hint" onClick={cycleDestination}>
                                                Tap the map to add a drop-off
                                            </button>
                                        )}
                                        {dropoff ? (
                                            <button
                                                type="button"
                                                className="gr-phone-clear"
                                                onClick={() => { setDropoff(null); setBookedDemo(false); }}
                                                aria-label="Clear drop-off"
                                            >
                                                <LuX size={13} />
                                            </button>
                                        ) : null}
                                    </div>
                                </div>

                                {/* Live Map Window inside Phone (synced with background map!) */}
                                <div className="gr-phone-mapwindow">
                                    <CampusCityMap
                                        viewBox={phoneViewBox}
                                        dropoff={dropoff}
                                        isPhone
                                        onPickPoint={(pt) => {
                                            setBookedDemo(false);
                                            setDropoff(pt);
                                        }}
                                    />
                                </div>

                                {/* Phone Bottom Sheet: Choose a Ride + Hold to Book */}
                                <div className="gr-phone-sheet">
                                    {bookedDemo ? (
                                        <div className="gr-phone-matched">
                                            <div className="gr-matched-top">
                                                <span className="gr-matched-check"><LuCircleCheck size={18} /></span>
                                                <div>
                                                    <strong>{activeModeObj.name} Matched · ₹{activeFare}</strong>
                                                    <span>Boarding OTP: 4829 · Verified Driver</span>
                                                </div>
                                            </div>
                                            <button
                                                type="button"
                                                className="gr-hold-btn matched"
                                                onClick={() => openAuth('register')}
                                            >
                                                <span>Continue to Sign In</span>
                                                <LuArrowRight size={15} />
                                            </button>
                                            <button
                                                type="button"
                                                className="gr-reset-demo"
                                                onClick={() => setBookedDemo(false)}
                                            >
                                                Try another route
                                            </button>
                                        </div>
                                    ) : (
                                        <>
                                            <div className="gr-sheet-head">
                                                <strong>Choose a ride</strong>
                                                <span>3 nearby</span>
                                            </div>

                                            <div className="gr-tier-grid">
                                                {RIDE_MODES.map((m) => {
                                                    const fare = calcFare(m, dropoff?.km);
                                                    const isSel = selectedMode === m.id;
                                                    return (
                                                        <button
                                                            key={m.id}
                                                            type="button"
                                                            className={`gr-tier-card ${isSel ? 'selected' : ''}`}
                                                            onClick={() => setSelectedMode(m.id)}
                                                        >
                                                            <span className="gr-tier-price">₹{fare}</span>
                                                            <strong className="gr-tier-name">{m.name}</strong>
                                                            <span className="gr-tier-eta">{m.eta}</span>
                                                        </button>
                                                    );
                                                })}
                                            </div>

                                            <button
                                                type="button"
                                                className="gr-pay-row"
                                                onClick={() => openAuth('login')}
                                            >
                                                <span className="gr-upi-pill">UPI</span>
                                                <span>Escrow · Pay after ride</span>
                                                <LuChevronRight size={13} />
                                            </button>

                                            <button
                                                type="button"
                                                className="gr-hold-btn"
                                                onMouseDown={startHold}
                                                onMouseUp={cancelHold}
                                                onMouseLeave={cancelHold}
                                                onTouchStart={startHold}
                                                onTouchEnd={cancelHold}
                                            >
                                                <span
                                                    className="gr-hold-fill"
                                                    style={{ width: `${holdProgress}%` }}
                                                    aria-hidden="true"
                                                />
                                                <span className="gr-hold-label">
                                                    {holdProgress > 4
                                                        ? `Holding… ${Math.round(holdProgress)}%`
                                                        : `Hold to book ${activeModeObj.name} · ₹${activeFare}`}
                                                </span>
                                            </button>
                                        </>
                                    )}
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ==================== INFINITE CAMPUS MOBILITY TICKER ==================== */}
            <div className="lp-marquee" aria-hidden="true">
                <div className="lp-marquee-track">
                    {[...TICKER_ITEMS, ...TICKER_ITEMS].map((item, idx) => (
                        <span className="lp-marquee-item" key={idx}>
                            <span className="lp-marquee-dot" />
                            {item}
                        </span>
                    ))}
                </div>
            </div>

            {/* ==================== HOW IT WORKS & TRUST SECTIONS ==================== */}
            <section className="landing-info" id="how">
                <div className="landing-info-inner">
                    <div className="lp-reveal">
                        <p className="landing-eyebrow">Three Ways to Move</p>
                        <h2>Built around how campus actually travels</h2>
                        <p className="landing-info-sub">
                            Start with a shared carpool along your route — or request a personal ride on demand when your schedule doesn't line up.
                        </p>
                    </div>

                    <div className="landing-steps lp-steps-connected">
                        <div className="lp-steps-beam" aria-hidden="true" />
                        <TiltCard className="landing-step lp-reveal" style={{ '--delay': '0ms' }}>
                            <div className="landing-step-num">01</div>
                            <h3>Find a Shared Ride</h3>
                            <p>Search verified university trips with smart route overlap, segment pricing, and instant seat booking.</p>
                        </TiltCard>
                        <TiltCard className="landing-step lp-reveal" style={{ '--delay': '100ms' }}>
                            <div className="landing-step-num">02</div>
                            <h3>Offer a Ride</h3>
                            <p>Publish your departure time, open seats, and per-seat fare in seconds to split fuel costs.</p>
                        </TiltCard>
                        <TiltCard className="landing-step lp-reveal" style={{ '--delay': '200ms' }}>
                            <div className="landing-step-num"><LuZap size={16} /></div>
                            <h3>Request Personal Ride</h3>
                            <p>No carpool match? Broadcast an on-demand Bike, Auto, or Car pickup to nearby verified drivers.</p>
                        </TiltCard>
                    </div>

                    <div className="pub-cards" id="safety">
                        <TiltCard className="pub-card lp-reveal" style={{ '--delay': '60ms' }}>
                            <div className="pub-card-icon"><LuShieldCheck size={19} /></div>
                            <h3>Verified community</h3>
                            <p>University-email sign-up, driver license &amp; RC verification, boarding OTPs, and women-only filters.</p>
                        </TiltCard>
                        <TiltCard className="pub-card lp-reveal" style={{ '--delay': '150ms' }}>
                            <div className="pub-card-icon"><LuMapPin size={19} /></div>
                            <h3>Live tracking &amp; SOS</h3>
                            <p>Real-time GPS map tracking, shareable live trip links, and one-tap emergency SOS alerts.</p>
                        </TiltCard>
                        <TiltCard className="pub-card lp-reveal" style={{ '--delay': '240ms' }}>
                            <div className="pub-card-icon"><LuCreditCard size={19} /></div>
                            <h3>Pay after completion</h3>
                            <p>Settle seamlessly via escrow-protected UPI or cash once your driver completes the trip.</p>
                        </TiltCard>
                    </div>

                    <div className="landing-cta-row lp-reveal" style={{ '--delay': '180ms' }}>
                        <button type="button" className="gr-split-cta" onClick={() => openAuth('register')}>
                            <span>Create your campus account</span>
                            <span className="gr-split-icon"><LuArrowUpRight size={17} /></span>
                        </button>
                    </div>
                </div>
            </section>

            <Footer />

            {/* ==================== OBSIDIAN GLASS AUTH MODAL ==================== */}
            {authOpen && (
                <div
                    className="gr-auth-backdrop"
                    role="dialog"
                    aria-modal="true"
                    aria-label="Sign in or register"
                    onMouseDown={(e) => {
                        if (e.target === e.currentTarget) closeAuth();
                    }}
                >
                    <div className="form-container lp-auth-beam gr-auth-modal">
                        <button
                            type="button"
                            className="gr-auth-close"
                            onClick={closeAuth}
                            aria-label="Close sign in dialog"
                        >
                            <LuX size={18} />
                        </button>

                        <div className="logo-section">
                            <div className="logo-icon" style={{ height: '3.8rem' }}>
                                <img src={brandLogo} alt="RidexShare" className="brand-logo-img" />
                            </div>
                            <h1 className="brand-name">RidexShare</h1>
                            <p className="brand-motto">Share · Ride · Connect</p>
                            <p className="tagline">Verified university carpooling &amp; on-demand rides</p>
                        </div>

                        <div className="tab-buttons">
                            <button
                                type="button"
                                className={activeTab === 'login' ? 'active' : ''}
                                onClick={() => setActiveTab('login')}
                            >
                                <LuLogIn size={16} /> Login
                            </button>
                            <button
                                type="button"
                                className={activeTab === 'register' ? 'active' : ''}
                                onClick={() => setActiveTab('register')}
                            >
                                <LuUserPlus size={16} /> Register
                            </button>
                        </div>

                        {activeTab === 'login' && <LoginForm />}
                        {activeTab === 'register' && (
                            <RegisterForm onSwitchToLogin={() => setActiveTab('login')} />
                        )}
                    </div>
                </div>
            )}
        </div>
    );
};

export default Home;
