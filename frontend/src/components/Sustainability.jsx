import React, { useEffect, useState } from "react";
import {
    LuLeaf,
    LuTrees,
    LuFuel,
    LuCar,
    LuNavigation,
    LuTrendingUp,
    LuCalendar,
    LuUser,
    LuMenu,
    LuArrowRight,
} from "react-icons/lu";
import { getMyImpact } from "../services/sustainabilityService";
import TiltCard from "./TiltCard";
import CountUp from "./CountUp";
import "../styles/sustainability.css";

const kg = (n) => `${(n ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 1 })} kg`;
const litres = (n) => `${(n ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 1 })} L`;
const km = (n) => `${(n ?? 0).toLocaleString("en-IN", { maximumFractionDigits: 1 })} km`;
const inr = (n) => `₹${(n ?? 0).toLocaleString("en-IN")}`;

const fmtDelta = (cur, prev) => {
    const c = cur || 0, p = prev || 0;
    if (p === 0 && c === 0) return "0% vs last month";
    if (p === 0) return "+ new this month";
    const pct = Math.round(((c - p) / p) * 100);
    return `${pct >= 0 ? "↑" : "↓"} ${Math.abs(pct)}% vs last month`;
};

const ImpactCard = ({ icon, value, label, sub, accent }) => (
    <TiltCard maxTilt={5} className="su-card su-rise">
        <span className={`su-card-icon accent-${accent || "green"}`}>{icon}</span>
        <div className="su-card-body">
            <div className="su-card-value">{value}</div>
            <div className="su-card-label">{label}</div>
            {sub && <div className="su-card-sub">{sub}</div>}
        </div>
    </TiltCard>
);

const TrendBar = ({ label, value, max, unit }) => {
    const pct = max > 0 ? Math.min(100, Math.round((value / max) * 100)) : 0;
    return (
        <div className="su-trend">
            <div className="su-trend-top"><span>{label}</span><span className="su-trend-val">{value.toLocaleString("en-IN", { maximumFractionDigits: 1 })} {unit}</span></div>
            <div className="su-trend-track"><span className="su-trend-fill" style={{ width: `${pct}%` }} /></div>
        </div>
    );
};

const Sustainability = ({ onOpenSidebar }) => {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        let active = true;
        getMyImpact()
            .then(({ data }) => { if (active) setData(data); })
            .catch(() => {})
            .finally(() => active && setLoading(false));
        return () => { active = false; };
    }, []);

    const t = data?.total || {};
    const driver = data?.driver || {};
    const passenger = data?.passenger || {};
    const tl = data?.timeline || {};
    const tm = tl.thisMonth || {};
    const lm = tl.lastMonth || {};
    const treeWhole = Math.max(0, Math.round(t.treeEquivalent || 0));
    const maxTrend = Math.max(tl.thisMonth?.co2SavedKg || 0, tl.lastMonth?.co2SavedKg || 0, tl.yearToDate?.co2SavedKg || 0, 1);

    const scrollToBreakdown = () => document.getElementById("su-breakdown")?.scrollIntoView({ behavior: "smooth" });

    return (
        <div className="su-root">
            <div className="su-topbar">
                {onOpenSidebar && (
                    <button className="su-hamburger" onClick={onOpenSidebar} aria-label="Open menu">
                        <LuMenu size={20} />
                    </button>
                )}
                <span className="su-title-icon" aria-hidden="true"><LuLeaf size={20} /></span>
                <div className="su-heading">
                    <h1 className="su-title">Sustainability</h1>
                    <p className="su-subtitle">Emissions avoided and fuel saved from shared campus rides</p>
                </div>
            </div>

            {/* Hero insight */}
            <div className="su-hero su-rise">
                <div className="su-eco-stage" aria-hidden="true">
                    <span className="su-eco-aura" />
                    <span className="su-eco-orbit su-eco-orbit-1" />
                    <span className="su-eco-orbit su-eco-orbit-2" />
                    <div className="su-hero-badge">
                        <LuTrees size={30} className="su-eco-tree" />
                    </div>
                </div>
                <div className="su-hero-text">
                    <div className="su-hero-big">
                        {loading ? "—" : <CountUp value={t.co2SavedKg ?? 0} decimals={1} suffix=" kg" />}
                    </div>
                    <div className="su-hero-label">CO₂ emissions avoided</div>
                    {data?.insight && <p className="su-hero-insight">{data.insight}</p>}
                    <button className="su-hero-btn" onClick={scrollToBreakdown}>
                        Breakdown <LuArrowRight size={14} />
                    </button>
                </div>
            </div>

            {/* Headline cards */}
            <div className="su-cards">
                <ImpactCard accent="green" icon={<LuLeaf size={18} />} value={loading ? "—" : <CountUp value={t.co2SavedKg ?? 0} decimals={1} suffix=" kg" />} label="CO₂ Saved" sub={loading ? "" : fmtDelta(tm.co2SavedKg, lm.co2SavedKg)} />
                <ImpactCard accent="amber" icon={<LuFuel size={18} />} value={loading ? "—" : <CountUp value={t.fuelSavedL ?? 0} decimals={1} suffix=" L" />} label="Fuel Saved" sub={loading ? "" : fmtDelta(tm.fuelSavedL, lm.fuelSavedL)} />
                <ImpactCard accent="blue" icon={<LuCar size={18} />} value={loading ? "—" : <CountUp value={t.sharedTrips ?? 0} />} label="Shared Trips" sub={loading ? "" : fmtDelta(tm.sharedTrips, lm.sharedTrips)} />
                <ImpactCard accent="blue" icon={<LuNavigation size={18} />} value={loading ? "—" : <CountUp value={t.sharedDistanceKm ?? 0} decimals={1} suffix=" km" />} label="Distance Shared" sub={loading ? "" : fmtDelta(tm.sharedDistanceKm, lm.sharedDistanceKm)} />
                <ImpactCard accent="green" icon={<LuTrees size={18} />} value={loading ? "—" : <CountUp value={treeWhole} />} label="Trees Equivalent" sub={`≈ ${t.treeEquivalent ?? 0} trees/yr`} />
            </div>

            {/* Monthly trend */}
            <div className="su-panel su-rise">
                <div className="su-panel-head">
                    <div className="su-panel-title" style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                        <LuTrendingUp size={16} /> CO₂ saved over time
                    </div>
                    <span className="su-period-chip" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                        <LuCalendar size={13} /> This Year
                    </span>
                </div>
                {loading ? (
                    <div className="su-skel" />
                ) : (
                    <div className="su-trends">
                        <TrendBar label="This month" value={tl.thisMonth?.co2SavedKg || 0} max={maxTrend} unit="kg" />
                        <TrendBar label="Last month" value={tl.lastMonth?.co2SavedKg || 0} max={maxTrend} unit="kg" />
                        <TrendBar label="Year to date" value={tl.yearToDate?.co2SavedKg || 0} max={maxTrend} unit="kg" />
                    </div>
                )}
            </div>

            {/* Role breakdowns */}
            <div className="su-grid2" id="su-breakdown">
                <div className="su-panel su-breakdown-card su-rise">
                    <div className="su-panel-title" style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                        <LuCar size={16} /> As a Driver
                    </div>
                    <div className="su-kv" style={{ marginTop: "0.65rem" }}><span>Passengers transported</span><span>{loading ? "—" : (driver.passengersTransported ?? 0)}</span></div>
                    <div className="su-kv"><span>CO₂ saved</span><span>{loading ? "—" : kg(driver.co2SavedKg)}</span></div>
                    <div className="su-kv"><span>Fuel saved</span><span>{loading ? "—" : litres(driver.fuelSavedL)}</span></div>
                    <div className="su-kv"><span>Shared distance</span><span>{loading ? "—" : km(driver.sharedDistanceKm)}</span></div>
                </div>
                <div className="su-panel su-breakdown-card su-rise">
                    <div className="su-panel-title" style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                        <LuUser size={16} /> As a Passenger
                    </div>
                    <div className="su-kv" style={{ marginTop: "0.65rem" }}><span>Trips shared</span><span>{loading ? "—" : (passenger.tripsShared ?? 0)}</span></div>
                    <div className="su-kv"><span>CO₂ saved</span><span>{loading ? "—" : kg(passenger.co2SavedKg)}</span></div>
                    <div className="su-kv"><span>Money saved</span><span>{loading ? "—" : inr(passenger.moneySavedInr)}</span></div>
                    <div className="su-kv"><span>Shared distance</span><span>{loading ? "—" : km(passenger.sharedDistanceKm)}</span></div>
                </div>
            </div>

            <p className="su-foot">Estimates based on average passenger vehicle emissions.</p>
        </div>
    );
};

export default Sustainability;
