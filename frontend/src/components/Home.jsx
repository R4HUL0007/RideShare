import { useState } from 'react';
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
} from 'react-icons/lu';
import LoginForm from './LoginForm';
import RegisterForm from './RegisterForm';
import TiltCard from './TiltCard';
import Footer from './public/Footer';
import carImg from '../assets/images/Car.png';
import brandLogo from '../assets/images/RidexShare.svg';
import '../styles/Home.css';
import '../styles/public.css';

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

                <div className="info-section">
                    <div className="rs-hero">
                        <div className="rs-3d-stage" aria-hidden="true" style={{ minHeight: '220px' }}>
                            <span className="rs-3d-chip top"><span className="rs-3d-chip-dot" /> Campus Hub</span>
                            <div className="rs-3d-grid" />
                            <svg className="rs-3d-route-arc" viewBox="0 0 260 110" fill="none">
                                <path className="rs-arc-track" d="M 18 22 Q 130 96 242 84" />
                                <path className="rs-arc-pulse" d="M 18 22 Q 130 96 242 84" />
                            </svg>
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
                                    <span className="rs-stat-icon"><LuUsers size={16} /></span>
                                    <div><div className="rs-stat-v">5,000+</div><div className="rs-stat-l">Campus Riders</div></div>
                                </div>
                                <div className="rs-stat">
                                    <span className="rs-stat-icon"><LuLeaf size={16} /></span>
                                    <div><div className="rs-stat-v">18.6 kg</div><div className="rs-stat-l">CO₂ Avoided</div></div>
                                </div>
                                <div className="rs-stat">
                                    <span className="rs-stat-icon"><LuIndianRupee size={16} /></span>
                                    <div><div className="rs-stat-v">70%</div><div className="rs-stat-l">Avg. Fare Saved</div></div>
                                </div>
                                <div className="rs-stat">
                                    <span className="rs-stat-icon"><LuShieldCheck size={16} /></span>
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
                            <div className="pub-card-icon"><LuShieldCheck size={19} /></div>
                            <h3>Verified community</h3>
                            <p>University-email sign-up, driver document review, boarding OTP codes, and women-only ride filters.</p>
                        </TiltCard>
                        <TiltCard className="pub-card">
                            <div className="pub-card-icon"><LuMapPin size={19} /></div>
                            <h3>Live tracking &amp; SOS</h3>
                            <p>Real-time GPS tracking, route-deviation alerts, shareable trip links, and one-tap emergency SOS.</p>
                        </TiltCard>
                        <TiltCard className="pub-card">
                            <div className="pub-card-icon"><LuCreditCard size={19} /></div>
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
