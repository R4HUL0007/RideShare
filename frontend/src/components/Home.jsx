import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
    LuLogIn,
    LuUserPlus,
    LuUsers,
    LuLeaf,
    LuIndianRupee,
    LuShieldCheck,
    LuMapPin,
    LuCreditCard,
    LuNavigation,
    LuZap,
    LuSparkles,
    LuArrowRight,
} from 'react-icons/lu';
import LoginForm from './LoginForm';
import RegisterForm from './RegisterForm';
import TiltCard from './TiltCard';
import Footer from './public/Footer';
import carImg from '../assets/images/Car.png';
import brandLogo from '../assets/images/RidexShare.svg';
import '../styles/Home.css';
import '../styles/public.css';

/* Smooth ease-out count-up hook for hero metrics */
function useCountUp(target, duration = 1400, decimals = 0) {
    const [val, setVal] = useState(0);
    useEffect(() => {
        if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
            setVal(target);
            return undefined;
        }
        let raf = null;
        const start = performance.now();
        const step = (now) => {
            const p = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - p, 3);
            setVal(Number((target * eased).toFixed(decimals)));
            if (p < 1) raf = requestAnimationFrame(step);
        };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
    }, [target, duration, decimals]);
    return val;
}

const TICKER_ITEMS = [
    'Campus Hub → Railway Station · ₹45/seat',
    '98% Smart Route Overlap Matching',
    '6-Digit Boarding OTP Verification',
    'Hostel Gate → Airport · 3 Seats Open',
    'Women-Only Verified Carpool Filter',
    'Live GPS Tracking & One-Tap SOS',
    'On-Demand Bike · Auto · Car Pickup',
    'Escrow-Protected Pay After Completion',
];

const Home = () => {
    const [searchParams] = useSearchParams();
    const initialTab = searchParams.get('auth') === 'register' ? 'register' : 'login';
    const [activeTab, setActiveTab] = useState(initialTab);

    const heroRef = useRef(null);
    const stageRef = useRef(null);

    const ridersCount = useCountUp(5000, 1500, 0);
    const co2Count = useCountUp(18.6, 1500, 1);
    const savedPct = useCountUp(70, 1400, 0);
    const verifiedPct = useCountUp(100, 1300, 0);

    // Interactive 3D parallax + ambient cursor spotlight on hero
    const handleHeroMove = (e) => {
        const el = heroRef.current;
        if (!el) return;
        const rect = el.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        el.style.setProperty('--spot-x', `${x}px`);
        el.style.setProperty('--spot-y', `${y}px`);

        if (stageRef.current) {
            const nx = (x / rect.width - 0.5) * 2;  // -1 .. 1
            const ny = (y / rect.height - 0.5) * 2; // -1 .. 1
            stageRef.current.style.setProperty('--rx', `${(-ny * 6.5).toFixed(2)}deg`);
            stageRef.current.style.setProperty('--ry', `${(nx * 8.5).toFixed(2)}deg`);
        }
    };

    const handleHeroLeave = () => {
        if (stageRef.current) {
            stageRef.current.style.setProperty('--rx', '0deg');
            stageRef.current.style.setProperty('--ry', '0deg');
        }
    };

    // Scroll-triggered staggered reveal for below-the-fold sections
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

    return (
        <div className="landing">
            <header className="landing-nav">
                <Link to="/" className="pub-brand">
                    <img src={brandLogo} alt="RidexShare" />
                    <span>RidexShare</span>
                </Link>
                <nav className="landing-nav-links">
                    <a href="#how">How it works</a>
                    <Link to="/about" className="landing-nav-about">About</Link>
                    <Link to="/privacy">Privacy</Link>
                    <Link to="/terms">Terms</Link>
                </nav>
            </header>

            <div
                className="home-container lp-interactive-canvas"
                ref={heroRef}
                onMouseMove={handleHeroMove}
                onMouseLeave={handleHeroLeave}
            >
                {/* Ambient spatial grid + drifting aurora orbs */}
                <div className="lp-bg-grid" aria-hidden="true" />
                <div className="lp-orb one" aria-hidden="true" />
                <div className="lp-orb two" aria-hidden="true" />

                {/* Auth Glass Card with traveling specular border beam */}
                <div className="form-container lp-auth-beam">
                    <div className="logo-section">
                        <div className="logo-icon">
                            <img src={brandLogo} alt="RidexShare" className="brand-logo-img" />
                        </div>
                        <h1 className="brand-name">RidexShare</h1>
                        <p className="brand-motto">Share · Ride · Connect</p>
                        <p className="tagline">Verified university carpooling &amp; on-demand rides</p>
                    </div>
                    <div className="tab-buttons">
                        <button
                            className={activeTab === 'login' ? 'active' : ''}
                            onClick={() => setActiveTab('login')}
                        >
                            <LuLogIn size={16} /> Login
                        </button>
                        <button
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

                {/* Right-hand 3D Interactive Spatial Showcase */}
                <div className="info-section">
                    <div className="rs-hero">
                        <div className="lp-3d-viewport" aria-hidden="true">
                            <div className="lp-3d-rig" ref={stageRef}>
                                {/* Perspective scrolling road grid */}
                                <div className="rs-3d-grid lp-grid-boost" />

                                {/* High-speed highway light streaks */}
                                <div className="lp-speed-lines">
                                    <span className="lp-streak s1" />
                                    <span className="lp-streak s2" />
                                    <span className="lp-streak s3" />
                                </div>

                                {/* Pulsing radar ring beneath the vehicle */}
                                <div className="lp-radar-ring r1" />
                                <div className="lp-radar-ring r2" />

                                {/* Animated SVG route arc + glowing waypoint nodes */}
                                <svg className="rs-3d-route-arc lp-route-svg" viewBox="0 0 300 130" fill="none">
                                    <path className="rs-arc-track" d="M 22 28 C 95 112, 205 112, 278 42" />
                                    <path className="rs-arc-pulse" d="M 22 28 C 95 112, 205 112, 278 42" />
                                    <circle cx="22" cy="28" r="4" fill="#34d399" />
                                    <circle cx="278" cy="42" r="4" fill="#a5b4fc" />
                                </svg>

                                <div className="rs-3d-glow lp-car-spotlight" />
                                <img src={carImg} alt="" className="rs-3d-car lp-hero-car" loading="eager" decoding="async" />

                                {/* 3D Floating Depth Telemetry Cards */}
                                <div className="lp-float-card top-left">
                                    <span className="rs-3d-chip-dot" />
                                    <div>
                                        <strong>Campus Hub → Station</strong>
                                        <span>3 seats open · ₹45</span>
                                    </div>
                                </div>

                                <div className="lp-float-card top-right">
                                    <LuSparkles size={13} className="lp-accent-violet" />
                                    <span>98% Route Match</span>
                                </div>

                                <div className="lp-float-card bottom-right">
                                    <LuNavigation size={13} className="lp-accent-green" />
                                    <span>Live GPS · OTP Boarding</span>
                                </div>
                            </div>
                        </div>

                        <div className="rs-hero-copy">
                            <div className="lp-hero-badge">
                                <span className="rs-3d-chip-dot" /> Campus Mobility Network
                            </div>
                            <h2 className="rs-hero-headline lp-shimmer-headline">
                                Share rides.<br />Split fares.<br />Move <em>together.</em>
                            </h2>
                            <p className="rs-hero-sub">
                                Verified campus carpools along your route, open-seat fuel sharing when you drive,
                                and instant on-demand rides whenever no shared trip matches.
                            </p>

                            <div className="rs-stats">
                                <div className="rs-stat lp-stat-hover">
                                    <span className="rs-stat-icon"><LuUsers size={16} /></span>
                                    <div>
                                        <div className="rs-stat-v">{ridersCount.toLocaleString('en-IN')}+</div>
                                        <div className="rs-stat-l">Campus Riders</div>
                                    </div>
                                </div>
                                <div className="rs-stat lp-stat-hover">
                                    <span className="rs-stat-icon"><LuLeaf size={16} /></span>
                                    <div>
                                        <div className="rs-stat-v">{co2Count.toFixed(1)} kg</div>
                                        <div className="rs-stat-l">CO₂ Avoided</div>
                                    </div>
                                </div>
                                <div className="rs-stat lp-stat-hover">
                                    <span className="rs-stat-icon"><LuIndianRupee size={16} /></span>
                                    <div>
                                        <div className="rs-stat-v">{savedPct}%</div>
                                        <div className="rs-stat-l">Avg. Fare Saved</div>
                                    </div>
                                </div>
                                <div className="rs-stat lp-stat-hover">
                                    <span className="rs-stat-icon"><LuShieldCheck size={16} /></span>
                                    <div>
                                        <div className="rs-stat-v">{verifiedPct}%</div>
                                        <div className="rs-stat-l">Verified Email</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Infinite Smooth Live Campus Mobility Ticker */}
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

                    <div className="pub-cards">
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
                        <Link to="/about" className="landing-cta-link lp-cta-glow">
                            Learn more about RidexShare <LuArrowRight size={15} style={{ display: 'inline', verticalAlign: '-2px', marginLeft: 4 }} />
                        </Link>
                    </div>
                </div>
            </section>

            <Footer />
        </div>
    );
};

export default Home;
