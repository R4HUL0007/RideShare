import { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import LoginForm from './LoginForm';
import RegisterForm from './RegisterForm';
import TiltCard from './TiltCard';
import Footer from './public/Footer';
import carImg from '../assets/images/Car.png';
import brandLogo from '../assets/images/RidexShare.svg';
import '../styles/Home.css';
import '../styles/public.css';

const Icon = ({ children, size = 18 }) => (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24"
        fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {children}
    </svg>
);

const Home = () => {
    const [searchParams] = useSearchParams();
    const initialTab = searchParams.get('auth') === 'register' ? 'register' : 'login';
    const [activeTab, setActiveTab] = useState(initialTab);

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

            <div className="home-container">
                <div className="form-container">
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
                            <Icon size={16}>
                                <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
                                <polyline points="10 17 15 12 10 7" />
                                <line x1="15" y1="12" x2="3" y2="12" />
                            </Icon>
                            Login
                        </button>
                        <button
                            className={activeTab === 'register' ? 'active' : ''}
                            onClick={() => setActiveTab('register')}
                        >
                            <Icon size={16}>
                                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                                <circle cx="9" cy="7" r="4" />
                                <line x1="19" y1="8" x2="19" y2="14" />
                                <line x1="22" y1="11" x2="16" y2="11" />
                            </Icon>
                            Register
                        </button>
                    </div>

                    {activeTab === 'login' && <LoginForm />}
                    {activeTab === 'register' && (
                        <RegisterForm onSwitchToLogin={() => setActiveTab('login')} />
                    )}
                </div>

                <div className="info-section">
                    <div className="rs-hero">
                        {/* 3D Spatial Car Stage */}
                        <div className="rs-3d-stage" aria-hidden="true" style={{ minHeight: '220px' }}>
                            <span className="rs-3d-chip top"><span className="rs-3d-chip-dot" /> Campus Hub</span>
                            <div className="rs-3d-grid" />
                            <div className="rs-3d-glow" />
                            <img src={carImg} alt="" className="rs-3d-car" loading="eager" decoding="async" />
                            <span className="rs-3d-chip bottom">Student Housing · 4 min</span>
                        </div>

                        <div className="rs-hero-copy">
                            <h2 className="rs-hero-headline">
                                Share rides.<br />Split fares.<br />Move <em>together.</em>
                            </h2>
                            <p className="rs-hero-sub">
                                Find verified campus carpools along your route, offer open seats when you drive,
                                or request a direct on-demand ride whenever no shared trip matches.
                            </p>

                            <div className="rs-stats">
                                <div className="rs-stat">
                                    <span className="rs-stat-icon">
                                        <Icon size={16}><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" /><circle cx="9" cy="7" r="4" /><path d="M23 21v-2a4 4 0 0 0-3-3.87" /><path d="M16 3.13a4 4 0 0 1 0 7.75" /></Icon>
                                    </span>
                                    <div><div className="rs-stat-v">5,000+</div><div className="rs-stat-l">Campus Riders</div></div>
                                </div>
                                <div className="rs-stat">
                                    <span className="rs-stat-icon">
                                        <Icon size={16}><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z" /><path d="M2 21c0-3 1.85-5.36 5.08-6" /></Icon>
                                    </span>
                                    <div><div className="rs-stat-v">18.6 kg</div><div className="rs-stat-l">CO₂ Avoided</div></div>
                                </div>
                                <div className="rs-stat">
                                    <span className="rs-stat-icon">
                                        <Icon size={16}><line x1="12" y1="2" x2="12" y2="22" /><path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" /></Icon>
                                    </span>
                                    <div><div className="rs-stat-v">70%</div><div className="rs-stat-l">Avg. Fare Saved</div></div>
                                </div>
                                <div className="rs-stat">
                                    <span className="rs-stat-icon">
                                        <Icon size={16}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" /></Icon>
                                    </span>
                                    <div><div className="rs-stat-v">100%</div><div className="rs-stat-l">Verified Email</div></div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <section className="landing-info" id="how">
                <div className="landing-info-inner">
                    <p className="landing-eyebrow">Three Ways to Move</p>
                    <h2>Built around how campus actually travels</h2>
                    <p className="landing-info-sub">
                        Start with a shared carpool along your route — or request a personal ride on demand when your schedule doesn't line up.
                    </p>

                    <div className="landing-steps">
                        <TiltCard className="landing-step">
                            <div className="landing-step-num">01</div>
                            <h3>Find a Shared Ride</h3>
                            <p>Search verified university trips with smart route matching, fair segment pricing, and instant seat booking.</p>
                        </TiltCard>
                        <TiltCard className="landing-step">
                            <div className="landing-step-num">02</div>
                            <h3>Offer a Ride</h3>
                            <p>Driving to or from campus? Publish your route, open seats, and price per seat to split fuel costs effortlessly.</p>
                        </TiltCard>
                        <TiltCard className="landing-step">
                            <div className="landing-step-num">03</div>
                            <h3>Request a Personal Ride</h3>
                            <p>No carpool matching your route? Broadcast an on-demand Bike, Auto, or Car request to nearby verified drivers.</p>
                        </TiltCard>
                    </div>

                    <div className="pub-cards">
                        <TiltCard className="pub-card">
                            <div className="pub-card-icon">
                                <Icon size={20}><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" /><path d="M9 12l2 2 4-4" /></Icon>
                            </div>
                            <h3>Verified community</h3>
                            <p>University-email sign-up, driver document review, boarding OTP codes, and women-only ride filters.</p>
                        </TiltCard>
                        <TiltCard className="pub-card">
                            <div className="pub-card-icon">
                                <Icon size={20}><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></Icon>
                            </div>
                            <h3>Live tracking &amp; SOS</h3>
                            <p>Real-time GPS tracking, route-deviation alerts, shareable trip links, and one-tap emergency SOS.</p>
                        </TiltCard>
                        <TiltCard className="pub-card">
                            <div className="pub-card-icon">
                                <Icon size={20}><rect x="2" y="5" width="20" height="14" rx="2" /><line x1="2" y1="10" x2="22" y2="10" /></Icon>
                            </div>
                            <h3>Pay after completion</h3>
                            <p>Pay online with escrow protection or settle in cash once your driver completes the trip.</p>
                        </TiltCard>
                    </div>

                    <div className="landing-cta-row">
                        <Link to="/about" className="landing-cta-link">Learn more about RidexShare →</Link>
                    </div>
                </div>
            </section>

            <Footer />
        </div>
    );
};

export default Home;
