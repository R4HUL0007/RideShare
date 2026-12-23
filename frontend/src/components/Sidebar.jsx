import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { logoutUser } from '../services/authService';
import axiosInstance from '../utils/axiosConfig';
import { API_BASE_URL } from '../utils/constants';
import { getSocket } from '../utils/socket';
import { clearAuthTokens, clearAppCaches } from '../utils/authToken';
import brandLogo from '../assets/images/RidexShare.svg';

const Sidebar = ({ user, activeTab, setActiveTab, sidebarOpen, setSidebarOpen }) => {
  const navigate = useNavigate();
  const [unread, setUnread] = useState(0);
  const [isAdmin, setIsAdmin] = useState(false);
  const [driverVerified, setDriverVerified] = useState(null);
  // Secondary section ("More") starts collapsed so primary ride flows stay
  // scannable and the sidebar fits cleanly without visual clutter.
  const [collapsed, setCollapsed] = useState({ more: true });

  const toggleSection = (key) =>
    setCollapsed((c) => ({ ...c, [key]: !c[key] }));

  useEffect(() => {
    let active = true;
    const checkAdmin = async () => {
      try {
        const res = await axiosInstance.get(`${API_BASE_URL}/auth/me`);
        if (active) {
          setIsAdmin(res.data?.isAdmin || false);
          setDriverVerified(Boolean(res.data?.isDriverVerified));
        }
      } catch { /* ignore */ }
    };
    if (user) checkAdmin();
    return () => { active = false; };
  }, [user]);

  useEffect(() => {
    let active = true;
    const fetchUnread = async () => {
      try {
        const res = await axiosInstance.get(`${API_BASE_URL}/chat/unread-count`);
        if (active) setUnread(res.data?.count || 0);
      } catch { /* ignore */ }
    };
    fetchUnread();

    const socket = getSocket();
    const userId = user?.id || user?._id;
    const onMsg = (msg) => {
      const receiver = msg?.receiver?._id || msg?.receiver;
      if (userId && String(receiver) === String(userId) && activeTab !== 'chats') {
        setUnread((n) => n + 1);
      }
    };
    socket.on('chat:message', onMsg);
    return () => { active = false; socket.off('chat:message', onMsg); };
  }, [user, activeTab]);

  useEffect(() => {
    if (activeTab === 'chats') setUnread(0);
  }, [activeTab]);

  // Auto-expand "more" if the user lands directly on one of its routes.
  useEffect(() => {
    if (['safety', 'support', 'feedback', 'sustainability'].includes(activeTab)) {
      setCollapsed((c) => (c.more ? { ...c, more: false } : c));
    }
  }, [activeTab]);

  const handleLogout = async () => {
    try { await logoutUser(); } catch (error) { console.error("Logout error:", error); }
    clearAuthTokens();
    await clearAppCaches();
    navigate("/");
    toast.info("You've been logged out");
  };

  const go = (tab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  const toggleSidebar = () => setSidebarOpen(!sidebarOpen);

  const Caret = ({ open }) => (
    <svg
      className={`nav-section-caret ${open ? 'open' : ''}`}
      xmlns="http://www.w3.org/2000/svg" width="13" height="13" viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    >
      <polyline points="6 9 12 15 18 9"></polyline>
    </svg>
  );

  return (
    <>
      <button
        className="sidebar-toggle"
        onClick={toggleSidebar}
        aria-label="Toggle navigation menu"
      >
        <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
          <line x1="3" y1="12" x2="21" y2="12"></line>
          <line x1="3" y1="6" x2="21" y2="6"></line>
          <line x1="3" y1="18" x2="21" y2="18"></line>
        </svg>
      </button>

      <div
        className={`sidebar-overlay ${sidebarOpen ? 'show' : ''}`}
        onClick={toggleSidebar}
      ></div>

      <div className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="sidebar-header">
          <button
            type="button"
            className="sidebar-logo sidebar-logo-btn"
            onClick={() => go('home')}
            aria-label="Go to Home"
          >
            <span className="sidebar-logo-tile">
              <img src={brandLogo} alt="RidexShare" className="brand-logo-img" />
            </span>
            <span className="sidebar-logo-text">
              <span className="sidebar-logo-title">RidexShare</span>
              <span className="sidebar-logo-sub">Share · Ride · Connect</span>
            </span>
          </button>
          <button
            className="sidebar-close"
            onClick={toggleSidebar}
            aria-label="Close navigation menu"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>

        <div className="sidebar-nav">
          {/* ---- Primary Core Flows ---- */}
          <div className="nav-section">
            <button type="button" className="nav-section-title" onClick={() => toggleSection('rides')}>
              RIDES
              <Caret open={!collapsed.rides} />
            </button>
            {!collapsed.rides && (
              <ul>
                <li className={`nav-item ${activeTab === 'home' ? 'active' : ''}`} onClick={() => go('home')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"></path>
                      <polyline points="9 22 9 12 15 12 15 22"></polyline>
                    </svg>
                  </span>
                  Home
                </li>
                <li className={`nav-item ${activeTab === 'findRides' ? 'active' : ''}`} onClick={() => go('findRides')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="11" cy="11" r="8"></circle>
                      <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                  </span>
                  Find a Ride
                </li>
                <li className={`nav-item ${activeTab === 'createRide' ? 'active' : ''}`} onClick={() => go('createRide')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="9"></circle>
                      <line x1="12" y1="8" x2="12" y2="16"></line>
                      <line x1="8" y1="12" x2="16" y2="12"></line>
                    </svg>
                  </span>
                  Offer a Ride
                </li>
                <li className={`nav-item ${activeTab === 'requestRide' ? 'active' : ''}`} onClick={() => go('requestRide')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon>
                    </svg>
                  </span>
                  Request Personal Ride
                </li>
                {driverVerified && (
                  <li className={`nav-item ${activeTab === 'driveRequests' ? 'active' : ''}`} onClick={() => go('driveRequests')}>
                    <span className="nav-icon">
                      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                        <polygon points="3 11 22 2 13 21 11 13 3 11"></polygon>
                      </svg>
                    </span>
                    Drive &amp; Earn
                  </li>
                )}
              </ul>
            )}
          </div>

          {/* ---- Trips & Activity ---- */}
          <div className="nav-section">
            <button type="button" className="nav-section-title" onClick={() => toggleSection('trips')}>
              TRIPS
              <Caret open={!collapsed.trips} />
            </button>
            {!collapsed.trips && (
              <ul>
                <li className={`nav-item ${activeTab === 'myRides' ? 'active' : ''}`} onClick={() => go('myRides')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                      <line x1="16" y1="2" x2="16" y2="6"></line>
                      <line x1="8" y1="2" x2="8" y2="6"></line>
                      <line x1="3" y1="10" x2="21" y2="10"></line>
                    </svg>
                  </span>
                  My Rides
                </li>
                <li className={`nav-item ${activeTab === 'myBookings' ? 'active' : ''}`} onClick={() => go('myBookings')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                      <polyline points="14 2 14 8 20 8"></polyline>
                    </svg>
                  </span>
                  My Bookings
                </li>
                <li className={`nav-item ${activeTab === 'chats' ? 'active' : ''}`} onClick={() => go('chats')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                    </svg>
                  </span>
                  Chats
                  {unread > 0 && <span className="nav-badge">{unread > 5 ? '5+' : unread}</span>}
                </li>
                <li className={`nav-item ${activeTab === 'rideHistory' ? 'active' : ''}`} onClick={() => go('rideHistory')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <circle cx="12" cy="12" r="9"></circle>
                      <polyline points="12 7 12 12 15.5 14"></polyline>
                    </svg>
                  </span>
                  Ride History
                </li>
              </ul>
            )}
          </div>

          {/* ---- Wallet & Driver ---- */}
          <div className="nav-section">
            <button type="button" className="nav-section-title" onClick={() => toggleSection('wallet')}>
              WALLET &amp; VEHICLE
              <Caret open={!collapsed.wallet} />
            </button>
            {!collapsed.wallet && (
              <ul>
                <li className={`nav-item ${activeTab === 'payments' ? 'active' : ''}`} onClick={() => go('payments')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="5" width="20" height="14" rx="2"></rect>
                      <line x1="2" y1="10" x2="22" y2="10"></line>
                    </svg>
                  </span>
                  Payments
                </li>
                <li className={`nav-item ${activeTab === 'earnings' ? 'active' : ''}`} onClick={() => go('earnings')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="12" y1="2" x2="12" y2="22"></line>
                      <path d="M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6"></path>
                    </svg>
                  </span>
                  Earnings
                </li>
                <li className={`nav-item ${activeTab === 'myVehicle' ? 'active' : ''}`} onClick={() => go('myVehicle')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M5 17H4a2 2 0 0 1-2-2v-3.2a2 2 0 0 1 .4-1.2l1.8-2.4A2 2 0 0 1 5.8 7H15l3.4 4.2 1.8.6A2 2 0 0 1 22 13.7V15a2 2 0 0 1-2 2h-1"></path>
                      <circle cx="7" cy="17" r="2"></circle>
                      <circle cx="17" cy="17" r="2"></circle>
                    </svg>
                  </span>
                  My Vehicle
                </li>
                <li className={`nav-item ${activeTab === 'verification' ? 'active' : ''}`} onClick={() => go('verification')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                      <path d="M9 12l2 2 4-4"></path>
                    </svg>
                  </span>
                  Verification
                  <span className={`nav-dot ${driverVerified ? "ok" : "warn"}`} aria-hidden="true"></span>
                </li>
              </ul>
            )}
          </div>

          {/* ---- Safety & Secondary (collapsed by default) ---- */}
          <div className="nav-section">
            <button type="button" className="nav-section-title" onClick={() => toggleSection('more')}>
              SAFETY &amp; MORE
              <Caret open={!collapsed.more} />
            </button>
            {!collapsed.more && (
              <ul>
                <li className={`nav-item ${activeTab === 'safety' ? 'active' : ''}`} onClick={() => go('safety')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                    </svg>
                  </span>
                  Safety Center
                </li>
                <li className={`nav-item ${activeTab === 'support' ? 'active' : ''}`} onClick={() => go('support')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M3 18v-6a9 9 0 0 1 18 0v6"></path>
                      <path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"></path>
                    </svg>
                  </span>
                  Support
                </li>
                <li className={`nav-item ${activeTab === 'sustainability' ? 'active' : ''}`} onClick={() => go('sustainability')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10z"></path>
                      <path d="M2 21c0-3 1.85-5.36 5.08-6"></path>
                    </svg>
                  </span>
                  Sustainability
                </li>
                <li className={`nav-item ${activeTab === 'feedback' ? 'active' : ''}`} onClick={() => go('feedback')}>
                  <span className="nav-icon">
                    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>
                    </svg>
                  </span>
                  Feedback
                </li>
              </ul>
            )}
          </div>
        </div>

        {/* ---- Compact pinned account footer ---- */}
        <div className="sidebar-footer">
          <button
            type="button"
            className={`nav-item ${activeTab === 'profile' ? 'active' : ''}`}
            onClick={() => go('profile')}
          >
            <span className="nav-icon">
              <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"></path>
                <circle cx="12" cy="7" r="4"></circle>
              </svg>
            </span>
            My Profile
          </button>
          {isAdmin && (
            <button type="button" className="nav-item" onClick={() => navigate('/admin')}>
              <span className="nav-icon">
                <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"></path>
                </svg>
              </span>
              Admin Panel
            </button>
          )}
          <button type="button" className="nav-item nav-item-logout" onClick={handleLogout}>
            <span className="nav-icon">
              <svg xmlns="http://www.w3.org/2000/svg" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                <polyline points="16 17 21 12 16 7"></polyline>
                <line x1="21" y1="12" x2="9" y2="12"></line>
              </svg>
            </span>
            Logout
          </button>
        </div>
      </div>
    </>
  );
};

export default Sidebar;
