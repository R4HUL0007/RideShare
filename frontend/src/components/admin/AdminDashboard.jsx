import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
    LuUsers,
    LuCar,
    LuTicket,
    LuIndianRupee,
    LuWallet,
    LuTriangleAlert,
    LuStar,
    LuActivity,
    LuTrendingUp,
    LuUserPlus,
    LuBell,
    LuLeaf,
    LuFuel,
    LuNavigation,
    LuTrees,
    LuCalendar,
} from "react-icons/lu";
import { adminDashboard, adminAnalytics, adminLive, adminNotifications } from "../../services/adminService";
import { getPlatformImpact } from "../../services/sustainabilityService";
import { StatCard, BarChart, LineChart, Donut, fmtDateTime } from "./AdminUI";

const AdminDashboard = () => {
    const navigate = useNavigate();
    const [cards, setCards] = useState(null);
    const [analytics, setAnalytics] = useState(null);
    const [live, setLive] = useState(null);
    const [impact, setImpact] = useState(null);
    const [activity, setActivity] = useState([]);
    const [loading, setLoading] = useState(true);
    const [perfTab, setPerfTab] = useState("drivers");

    useEffect(() => {
        let active = true;
        Promise.allSettled([adminDashboard(), adminAnalytics(30), adminLive(), getPlatformImpact(), adminNotifications()])
            .then(([d, a, l, s, n]) => {
                if (!active) return;
                if (d.status === "fulfilled") setCards(d.value.data.cards);
                if (a.status === "fulfilled") setAnalytics(a.value.data);
                if (l.status === "fulfilled") setLive(l.value.data);
                if (s.status === "fulfilled") setImpact(s.value.data.total);
                if (n.status === "fulfilled") setActivity(n.value.data?.items || []);
            })
            .finally(() => active && setLoading(false));
        return () => { active = false; };
    }, []);

    const c = cards || {};
    const im = impact || {};
    const inr = (n) => `₹${(n ?? 0).toLocaleString("en-IN")}`;
    const dash = loading ? "—" : undefined;

    const today = new Date();
    const from = new Date(); from.setDate(today.getDate() - 29);
    const opt = { day: "numeric", month: "short" };
    const rangeLabel = `${from.toLocaleDateString(undefined, opt)} – ${today.toLocaleDateString(undefined, { ...opt, year: "numeric" })}`;

    const ratingMap = {};
    (analytics?.ratingDist || []).forEach((r) => { ratingMap[r._id] = r.count; });
    const ratingTotal = Object.values(ratingMap).reduce((a, b) => a + b, 0);

    const openD = loading ? 0 : (c.activeDisputes || 0);
    const disputeSegs = [
        { label: "Open", value: openD, color: "#f4f4f5", pct: 0 },
        { label: "In Progress", value: 0, color: "#9ca3af", pct: 0 },
        { label: "Resolved", value: 0, color: "#4b5563", pct: 0 },
    ];
    const disputeTotal = disputeSegs.reduce((a, b) => a + b.value, 0);
    disputeSegs.forEach((s) => { s.pct = disputeTotal ? Math.round((s.value / disputeTotal) * 100) : 0; });

    return (
        <div>
            <div className="adm-dash-toolbar">
                <span className="adm-dash-hint">Last 30 days telemetry</span>
                <span className="adm-date-pill">
                    <LuCalendar size={14} />
                    {rangeLabel}
                </span>
            </div>

            <div className="adm-stats">
                <StatCard icon={<LuUsers size={18} />} value={dash ?? c.totalUsers} label="Total Users" />
                <StatCard icon={<LuCar size={18} />} value={dash ?? c.totalRides} label="Total Rides" />
                <StatCard icon={<LuTicket size={18} />} value={dash ?? c.totalBookings} label="Bookings" />
                <StatCard icon={<LuIndianRupee size={18} />} value={dash ?? inr(c.totalRevenue)} label="Revenue" />
                <StatCard icon={<LuWallet size={18} />} value={dash ?? inr(c.escrowBalance)} label="Escrow Balance" />
                <StatCard icon={<LuTriangleAlert size={18} />} value={dash ?? c.activeDisputes} label="Active Disputes" />
                <StatCard icon={<LuStar size={18} />} value={dash ?? c.totalReviews} label="Reviews" />
                <StatCard icon={<LuActivity size={18} />} value={dash ?? c.activeLiveRides} label="Live Rides" />
            </div>

            <div className="adm-grid2">
                <div className="adm-panel">
                    <div className="adm-panel-title">
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                            <LuTrendingUp size={15} /> Rides Volume <span className="adm-muted">(30d)</span>
                        </span>
                        <span className="adm-daily-chip">Daily</span>
                    </div>
                    <BarChart data={analytics?.rides} />
                </div>
                <div className="adm-panel">
                    <div className="adm-panel-title">
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                            <LuUserPlus size={15} /> User Signups <span className="adm-muted">(30d)</span>
                        </span>
                        <span className="adm-daily-chip">Daily</span>
                    </div>
                    <LineChart data={analytics?.users} />
                </div>
            </div>

            <div className="adm-grid3">
                <div className="adm-panel">
                    <div className="adm-panel-title">
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                            <LuIndianRupee size={15} /> Revenue <span className="adm-muted">(30d)</span>
                        </span>
                        <span className="adm-daily-chip">Daily</span>
                    </div>
                    <div className="adm-big-figure">{dash ?? inr(c.totalRevenue)}</div>
                    <div className="adm-figure-label">Gross platform volume</div>
                    <BarChart data={analytics?.payments} yKey="revenue" height={120} />
                </div>

                <div className="adm-panel">
                    <div className="adm-panel-title" style={{ justifyContent: "flex-start", gap: "0.45rem" }}>
                        <LuStar size={15} /> Ratings Distribution
                    </div>
                    <div className="adm-ratings">
                        {[5, 4, 3, 2, 1].map((star) => {
                            const count = ratingMap[star] || 0;
                            const pct = ratingTotal ? Math.round((count / ratingTotal) * 100) : 0;
                            return (
                                <div className="adm-rating-card" key={star}>
                                    <div className="adm-rating-star">{star}★</div>
                                    <div className="adm-rating-count">{loading ? "—" : count}</div>
                                    <div className="adm-rating-pct">{pct}%</div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <div className="adm-panel">
                    <div className="adm-panel-title" style={{ justifyContent: "flex-start", gap: "0.45rem" }}>
                        <LuTriangleAlert size={15} /> Disputes
                    </div>
                    <div className="adm-donut-wrap">
                        <div className="adm-donut-center">
                            <Donut segments={disputeSegs} />
                            <div className="adm-donut-label">
                                <strong>{loading ? "—" : disputeTotal}</strong>
                                <span>Disputes</span>
                            </div>
                        </div>
                        <div className="adm-donut-legend">
                            {disputeSegs.map((s) => (
                                <div className="adm-legend-item" key={s.label}>
                                    <span className="adm-legend-dot" style={{ background: s.color }} />
                                    <span className="adm-legend-name">{s.label}</span>
                                    <span className="adm-legend-val">{loading ? "—" : s.value} ({s.pct}%)</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>

            <div className="adm-grid3">
                <div className="adm-panel">
                    <div className="adm-panel-title" style={{ justifyContent: "flex-start", gap: "0.45rem" }}>
                        <LuActivity size={15} /> Live Telemetry
                    </div>
                    <div className="adm-kv"><span className="k">Online Users</span><span>{live?.onlineUsers ?? "—"}</span></div>
                    <div className="adm-kv"><span className="k">Active Rides</span><span>{live?.activeRides ?? "—"}</span></div>
                    <div className="adm-kv"><span className="k">Live Tracking Sessions</span><span>{live?.liveTracking ?? "—"}</span></div>
                    <div className="adm-kv"><span className="k">Monthly Revenue</span><span>{loading ? "—" : inr(c.monthlyRevenue)}</span></div>
                </div>

                <div className="adm-panel">
                    <div className="adm-panel-title">
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                            <LuBell size={15} /> Recent Alerts
                        </span>
                        <button className="adm-link-btn" onClick={() => navigate("/admin/notifications")}>View All</button>
                    </div>
                    {activity.length === 0 ? (
                        <div className="adm-chart-empty" style={{ height: 140 }}>No active alerts</div>
                    ) : (
                        <div className="adm-activity">
                            {activity.slice(0, 5).map((a, i) => (
                                <div className="adm-activity-item" key={a.id || i}>
                                    <span className="adm-activity-icon">
                                        {a.type === "dispute" ? <LuTriangleAlert size={15} /> : <LuIndianRupee size={15} />}
                                    </span>
                                    <div className="adm-activity-text">
                                        <strong>{a.title}</strong>
                                        <span>{a.message}</span>
                                    </div>
                                    <span className="adm-activity-time">{fmtDateTime(a.at)}</span>
                                </div>
                            ))}
                        </div>
                    )}
                </div>

                <div className="adm-panel">
                    <div className="adm-panel-title">
                        <span>Top Performers</span>
                        <span className="adm-seg">
                            <button className={`adm-seg-btn ${perfTab === "drivers" ? "active" : ""}`} onClick={() => setPerfTab("drivers")}>Drivers</button>
                            <button className={`adm-seg-btn ${perfTab === "passengers" ? "active" : ""}`} onClick={() => setPerfTab("passengers")}>Passengers</button>
                        </span>
                    </div>
                    <div className="adm-chart-empty" style={{ height: 140 }}>
                        <span>No leaderboard data yet</span>
                    </div>
                </div>
            </div>

            <div className="adm-panel-title" style={{ marginBottom: "0.7rem", justifyContent: "flex-start", gap: "0.45rem" }}>
                <LuLeaf size={16} /> Platform Sustainability Impact
            </div>
            <div className="adm-stats" style={{ marginBottom: 0 }}>
                <StatCard icon={<LuLeaf size={18} />} value={loading ? "—" : `${(im.co2SavedKg ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 1 })} kg`} label="CO₂ Saved" />
                <StatCard icon={<LuFuel size={18} />} value={loading ? "—" : `${(im.fuelSavedL ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 1 })} L`} label="Fuel Saved" />
                <StatCard icon={<LuCar size={18} />} value={loading ? "—" : (im.sharedTrips ?? 0)} label="Shared Trips" />
                <StatCard icon={<LuNavigation size={18} />} value={loading ? "—" : `${(im.sharedDistanceKm ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 0 })} km`} label="Distance Shared" />
                <StatCard icon={<LuTrees size={18} />} value={loading ? "—" : Math.round(im.treeEquivalent ?? 0)} label="Trees Equivalent" />
            </div>
        </div>
    );
};

export default AdminDashboard;
