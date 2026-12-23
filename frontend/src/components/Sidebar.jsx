import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import {
  LuHouse,
  LuSearch,
  LuCirclePlus,
  LuZap,
  LuNavigation,
  LuCalendar,
  LuTicket,
  LuMessageSquare,
  LuClock,
  LuCreditCard,
  LuIndianRupee,
  LuCar,
  LuShieldCheck,
  LuShieldAlert,
  LuHeadphones,
  LuUser,
  LuLayoutDashboard,
  LuLogOut,
  LuChevronDown,
  LuMenu,
  LuX,
} from 'react-icons/lu';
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

  useEffect(() => {
    if (['safety', 'support', 'feedback'].includes(activeTab)) {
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

  return (
    <>
      <button
        className="sidebar-toggle"
        onClick={toggleSidebar}
        aria-label="Toggle navigation menu"
      >
        <LuMenu size={20} />
      </button>

      <div
        className={`sidebar-overlay ${sidebarOpen ? 'show' : ''}`}
        onClick={toggleSidebar}
      />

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
            <LuX size={18} />
          </button>
        </div>

        <div className="sidebar-nav">
          {/* ---- Primary Core Flows ---- */}
          <div className="nav-section">
            <button type="button" className="nav-section-title" onClick={() => toggleSection('rides')}>
              RIDES
              <LuChevronDown size={13} className={`nav-section-caret ${!collapsed.rides ? 'open' : ''}`} />
            </button>
            {!collapsed.rides && (
              <ul>
                <li className={`nav-item ${activeTab === 'home' ? 'active' : ''}`} onClick={() => go('home')}>
                  <span className="nav-icon"><LuHouse size={17} /></span>
                  Home
                </li>
                <li className={`nav-item ${activeTab === 'findRides' ? 'active' : ''}`} onClick={() => go('findRides')}>
                  <span className="nav-icon"><LuSearch size={17} /></span>
                  Find a Ride
                </li>
                <li className={`nav-item ${activeTab === 'createRide' ? 'active' : ''}`} onClick={() => go('createRide')}>
                  <span className="nav-icon"><LuCirclePlus size={17} /></span>
                  Offer a Ride
                </li>
                <li className={`nav-item ${activeTab === 'requestRide' ? 'active' : ''}`} onClick={() => go('requestRide')}>
                  <span className="nav-icon"><LuZap size={17} /></span>
                  Personal Ride
                </li>
                {driverVerified && (
                  <li className={`nav-item ${activeTab === 'driveRequests' ? 'active' : ''}`} onClick={() => go('driveRequests')}>
                    <span className="nav-icon"><LuNavigation size={17} /></span>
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
              <LuChevronDown size={13} className={`nav-section-caret ${!collapsed.trips ? 'open' : ''}`} />
            </button>
            {!collapsed.trips && (
              <ul>
                <li className={`nav-item ${activeTab === 'myRides' ? 'active' : ''}`} onClick={() => go('myRides')}>
                  <span className="nav-icon"><LuCalendar size={17} /></span>
                  My Rides
                </li>
                <li className={`nav-item ${activeTab === 'myBookings' ? 'active' : ''}`} onClick={() => go('myBookings')}>
                  <span className="nav-icon"><LuTicket size={17} /></span>
                  My Bookings
                </li>
                <li className={`nav-item ${activeTab === 'chats' ? 'active' : ''}`} onClick={() => go('chats')}>
                  <span className="nav-icon"><LuMessageSquare size={17} /></span>
                  Chats
                  {unread > 0 && <span className="nav-badge">{unread > 5 ? '5+' : unread}</span>}
                </li>
                <li className={`nav-item ${activeTab === 'rideHistory' ? 'active' : ''}`} onClick={() => go('rideHistory')}>
                  <span className="nav-icon"><LuClock size={17} /></span>
                  Ride History
                </li>
              </ul>
            )}
          </div>

          {/* ---- Wallet & Vehicle ---- */}
          <div className="nav-section">
            <button type="button" className="nav-section-title" onClick={() => toggleSection('wallet')}>
              WALLET &amp; VEHICLE
              <LuChevronDown size={13} className={`nav-section-caret ${!collapsed.wallet ? 'open' : ''}`} />
            </button>
            {!collapsed.wallet && (
              <ul>
                <li className={`nav-item ${activeTab === 'payments' ? 'active' : ''}`} onClick={() => go('payments')}>
                  <span className="nav-icon"><LuCreditCard size={17} /></span>
                  Payments
                </li>
                <li className={`nav-item ${activeTab === 'earnings' ? 'active' : ''}`} onClick={() => go('earnings')}>
                  <span className="nav-icon"><LuIndianRupee size={17} /></span>
                  Earnings
                </li>
                <li className={`nav-item ${activeTab === 'myVehicle' ? 'active' : ''}`} onClick={() => go('myVehicle')}>
                  <span className="nav-icon"><LuCar size={17} /></span>
                  My Vehicle
                </li>
                <li className={`nav-item ${activeTab === 'verification' ? 'active' : ''}`} onClick={() => go('verification')}>
                  <span className="nav-icon"><LuShieldCheck size={17} /></span>
                  Verification
                  <span className={`nav-dot ${driverVerified ? "ok" : "warn"}`} aria-hidden="true" />
                </li>
              </ul>
            )}
          </div>

          {/* ---- Safety & Secondary ---- */}
          <div className="nav-section">
            <button type="button" className="nav-section-title" onClick={() => toggleSection('more')}>
              SAFETY &amp; MORE
              <LuChevronDown size={13} className={`nav-section-caret ${!collapsed.more ? 'open' : ''}`} />
            </button>
            {!collapsed.more && (
              <ul>
                <li className={`nav-item ${activeTab === 'safety' ? 'active' : ''}`} onClick={() => go('safety')}>
                  <span className="nav-icon"><LuShieldAlert size={17} /></span>
                  Safety Center
                </li>
                <li className={`nav-item ${activeTab === 'support' || activeTab === 'feedback' ? 'active' : ''}`} onClick={() => go('support')}>
                  <span className="nav-icon"><LuHeadphones size={17} /></span>
                  Support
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
            <span className="nav-icon"><LuUser size={16} /></span>
            My Profile
          </button>
          {isAdmin && (
            <button type="button" className="nav-item" onClick={() => navigate('/admin')}>
              <span className="nav-icon"><LuLayoutDashboard size={16} /></span>
              Admin Panel
            </button>
          )}
          <button type="button" className="nav-item nav-item-logout" onClick={handleLogout}>
            <span className="nav-icon"><LuLogOut size={16} /></span>
            Logout
          </button>
        </div>
      </div>

      {/* Native Mobile Bottom Navigation Bar (shown on <= 768px screens) */}
      <nav className="rs-mobile-tabbar" aria-label="Mobile navigation">
        <button
          type="button"
          className={`rs-mtab ${activeTab === 'home' ? 'active' : ''}`}
          onClick={() => go('home')}
        >
          <LuHouse size={20} />
          <span>Home</span>
        </button>
        <button
          type="button"
          className={`rs-mtab ${activeTab === 'findRides' ? 'active' : ''}`}
          onClick={() => go('findRides')}
        >
          <LuSearch size={20} />
          <span>Find</span>
        </button>
        <button
          type="button"
          className={`rs-mtab ${activeTab === 'createRide' ? 'active' : ''}`}
          onClick={() => go('createRide')}
        >
          <LuCirclePlus size={20} />
          <span>Offer</span>
        </button>
        <button
          type="button"
          className={`rs-mtab ${activeTab === 'requestRide' ? 'active' : ''}`}
          onClick={() => go('requestRide')}
        >
          <LuZap size={20} />
          <span>Personal</span>
        </button>
        <button
          type="button"
          className={`rs-mtab ${sidebarOpen ? 'active' : ''}`}
          onClick={toggleSidebar}
        >
          <span className="rs-mtab-icon-wrap">
            <LuMenu size={20} />
            {unread > 0 && <span className="rs-mtab-dot" />}
          </span>
          <span>Menu</span>
        </button>
      </nav>
    </>
  );
};

export default Sidebar;
