import React, { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import {
    LuIndianRupee,
    LuWallet,
    LuClock,
    LuCircleCheck,
    LuTrendingUp,
    LuTriangleAlert,
    LuMenu,
    LuPlus,
} from "react-icons/lu";
import {
    getEarnings,
    updatePayoutDetails,
    requestWithdrawal,
    getMyWithdrawals,
} from "../services/paymentService";
import { StatusBadge, EscrowBadge } from "./payments/PaymentDialogs";
import ThemedSelect from "./ThemedSelect";
import "../styles/payments.css";

const ReceiptModal = lazy(() => import("./payments/ReceiptModal"));

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—");

/* ---------------- stat card (with sparkline) ---------------- */
const StatCard = ({ icon, value, label, sub, accent }) => (
    <div className={`payh-stat accent-${accent}`}>
        <div className="payh-stat-head">
            <span className="payh-stat-icon">{icon}</span>
            <span className="payh-stat-label">{label}</span>
            <svg className="payh-stat-spark" viewBox="0 0 64 24" fill="none" preserveAspectRatio="none" aria-hidden="true">
                <path d="M1 18 L10 12 L18 16 L27 7 L36 13 L45 5 L54 10 L63 3" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
        </div>
        <div className="payh-stat-value">{value}</div>
        {sub ? <div className="payh-stat-sub">{sub}</div> : null}
    </div>
);

const SORT_OPTIONS = [
    { value: "latest", label: "Latest first" },
    { value: "amount", label: "Highest amount" },
];
const SCOPE_OPTIONS = [{ value: "month", label: "This Month" }, { value: "all", label: "All time" }];

const Earnings = ({ onOpenSidebar, onNavigate }) => {
    const [summary, setSummary] = useState(null);
    const [payments, setPayments] = useState([]);
    const [payoutDetails, setPayoutDetails] = useState({ upiId: "" });
    const [withdrawals, setWithdrawals] = useState([]);
    const [loading, setLoading] = useState(true);
    const [sortBy, setSortBy] = useState("latest");
    const [overviewScope, setOverviewScope] = useState("month");
    const [receiptId, setReceiptId] = useState(null);
    const [upiInput, setUpiInput] = useState("");
    const [savingUpi, setSavingUpi] = useState(false);
    const [withdrawing, setWithdrawing] = useState(false);

    const load = () => {
        setLoading(true);
        Promise.allSettled([getEarnings(), getMyWithdrawals()])
            .then(([eRes, wRes]) => {
                if (eRes.status === "fulfilled") {
                    const d = eRes.value.data;
                    setSummary(d.summary || null);
                    setPayments(Array.isArray(d.payments) ? d.payments : []);
                    setPayoutDetails(d.payoutDetails || { upiId: "" });
                    setUpiInput(d.payoutDetails?.upiId || "");
                } else {
                    setSummary(null); setPayments([]);
                }
                setWithdrawals(wRes.status === "fulfilled" && Array.isArray(wRes.value.data) ? wRes.value.data : []);
            })
            .finally(() => setLoading(false));
    };

    useEffect(() => { load(); }, []);

    const sorted = useMemo(() => {
        const list = [...payments];
        if (sortBy === "amount") list.sort((a, b) => (b.driverEarnings || 0) - (a.driverEarnings || 0));
        else list.sort((a, b) => new Date(b.paidAt || b.createdAt) - new Date(a.paidAt || a.createdAt));
        return list;
    }, [payments, sortBy]);

    const route = (p) => {
        const r = p.ride_id || p.routeSnapshot || {};
        return `${r.source || "—"} → ${r.destination || "—"}`;
    };

    const s = summary || {};

    // Earnings Overview (rail). Available + escrow are live balances (snapshot);
    // released + total can be scoped to this month from the payments list.
    const overview = useMemo(() => {
        const sm = summary || {};
        if (overviewScope === "all") {
            return { available: sm.available || 0, escrowPending: sm.escrowPending || 0, released: sm.released || 0, total: sm.total || 0 };
        }
        const now = new Date();
        const monthPays = payments.filter((p) => {
            const d = new Date(p.paidAt || p.createdAt);
            return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        });
        const total = monthPays.reduce((x, p) => x + (p.driverEarnings || 0), 0);
        const released = monthPays.filter((p) => p.escrowStatus === "released").reduce((x, p) => x + (p.driverEarnings || 0), 0);
        return { available: sm.available || 0, escrowPending: sm.escrowPending || 0, released, total };
    }, [summary, payments, overviewScope]);

    const recent = useMemo(
        () => [...payments].sort((a, b) => new Date(b.paidAt || b.createdAt) - new Date(a.paidAt || a.createdAt)).slice(0, 3),
        [payments]
    );

    const saveUpi = async () => {
        setSavingUpi(true);
        try {
            const { data } = await updatePayoutDetails({ upiId: upiInput.trim() });
            setPayoutDetails(data.payoutDetails || {});
            toast.success("Payout details saved.");
        } catch (err) {
            toast.error(err.response?.data?.message || "Couldn't save payout details.");
        } finally {
            setSavingUpi(false);
        }
    };

    const withdraw = async () => {
        setWithdrawing(true);
        try {
            await requestWithdrawal();
            toast.success("Withdrawal requested. Pending approval.");
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || "Couldn't request withdrawal.");
        } finally {
            setWithdrawing(false);
        }
    };

    const canWithdraw = (s.available || 0) > 0 && Boolean(payoutDetails.upiId);

    return (
        <div className="pay-root">
            <div className="pay-topbar">
                {onOpenSidebar && (
                    <button className="pay-hamburger" onClick={onOpenSidebar} aria-label="Open menu">
                        <LuMenu size={20} />
                    </button>
                )}
                <span className="payh-title-icon" aria-hidden="true">
                    <LuIndianRupee size={20} />
                </span>
                <div className="pay-heading">
                    <h1 className="pay-page-title">Earnings</h1>
                    <p className="pay-subtitle">Escrow balances &amp; UPI payouts</p>
                </div>
            </div>

            {/* Balance buckets */}
            <div className="payh-stats">
                <StatCard accent="violet" label="Available" value={loading ? "—" : `₹${s.available ?? 0}`}
                    icon={<LuWallet size={18} />} />
                <StatCard accent="amber" label="Escrow Pending" value={loading ? "—" : `₹${s.escrowPending ?? 0}`}
                    icon={<LuClock size={18} />} />
                <StatCard accent="green" label="Released" value={loading ? "—" : `₹${s.released ?? 0}`}
                    icon={<LuCircleCheck size={18} />} />
                <StatCard accent="blue" label="Total Earned" value={loading ? "—" : `₹${s.total ?? 0}`}
                    icon={<LuTrendingUp size={18} />} />
                {(s.disputed || 0) > 0 && (
                    <StatCard accent="amber" label="In Dispute" value={`₹${s.disputed}`}
                        icon={<LuTriangleAlert size={18} />} />
                )}
            </div>

            {/* Two-column layout */}
            <div className="payh-layout">
                <div className="payh-main">
                    {/* Payout details + withdrawal */}
                    <div className="pay-summary-block" style={{ margin: 0 }}>
                        <div className="pay-summary-title">Payout Details</div>
                        <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap", alignItems: "flex-end" }}>
                            <div className="pay-filter grow" style={{ minWidth: "14rem" }}>
                                <label className="pay-filter-label" htmlFor="pay-upi">UPI ID</label>
                                <input
                                    id="pay-upi" className="pay-input" style={{ width: "100%" }}
                                    placeholder="name@bank" value={upiInput}
                                    onChange={(e) => setUpiInput(e.target.value)}
                                />
                            </div>
                            <button className="pay-btn ghost" onClick={saveUpi} disabled={savingUpi}>
                                {savingUpi ? <span className="pay-spin light" /> : "Save"}
                            </button>
                            <button className="pay-btn" onClick={withdraw} disabled={!canWithdraw || withdrawing} title={!payoutDetails.upiId ? "Add a UPI ID first" : (s.available || 0) <= 0 ? "No funds available yet" : ""}>
                                {withdrawing ? <span className="pay-spin" /> : `Withdraw ₹${s.available ?? 0}`}
                            </button>
                        </div>
                        <div className="pay-secure-note" style={{ justifyContent: "flex-start" }}>
                            Bank transfer support is coming soon — UPI works for now.
                        </div>
                    </div>

                    {/* Pending withdrawals */}
                    {withdrawals.length > 0 && (
                        <div className="pay-summary-block" style={{ margin: 0 }}>
                            <div className="pay-summary-title">Withdrawals</div>
                            {withdrawals.map((w) => (
                                <div className="pay-sum-row" key={w._id}>
                                    <span className="lbl">{fmtDate(w.createdAt)} · {w.upiId}</span>
                                    <span className="val">₹{w.amount} <StatusBadge status={w.status} /></span>
                                </div>
                            ))}
                        </div>
                    )}

                    {/* Sort */}
                    <div className="pay-filters" style={{ margin: 0 }}>
                        <div className="pay-filter">
                            <label className="pay-filter-label" htmlFor="earn-sort">Sort</label>
                            <ThemedSelect id="earn-sort" theme="dark" value={sortBy} onChange={setSortBy} options={SORT_OPTIONS} ariaLabel="Sort earnings" />
                        </div>
                    </div>

                    {loading ? (
                        <div><div className="pay-skeleton" /><div className="pay-skeleton" /><div className="pay-skeleton" /></div>
                    ) : sorted.length === 0 ? (
                        <div className="payh-empty-card">
                            <span className="payh-empty-art" aria-hidden="true"><LuIndianRupee size={26} /></span>
                            <span className="pay-empty-title">No earnings yet</span>
                            <span className="pay-empty-sub">Completed passenger payments appear here.</span>
                            <button className="pay-btn payh-book" onClick={() => onNavigate?.("createRide")}>
                                <LuPlus size={15} /> Offer a Ride
                            </button>
                        </div>
                    ) : (
                        <>
                            <div className="pay-table-wrap">
                                <table className="pay-table">
                                    <thead>
                                        <tr>
                                            <th>Route</th>
                                            <th>Passenger</th>
                                            <th>Seats</th>
                                            <th>Earned</th>
                                            <th>Date</th>
                                            <th>Escrow</th>
                                            <th></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {sorted.map((p) => (
                                            <tr key={p._id}>
                                                <td className="pay-route-cell">{route(p)}</td>
                                                <td>{p.user_id?.name || "—"}</td>
                                                <td>{p.seats}</td>
                                                <td className="pay-amount">₹{p.driverEarnings ?? 0}</td>
                                                <td>{fmtDate(p.paidAt || p.createdAt)}</td>
                                                <td><EscrowBadge status={p.escrowStatus} /></td>
                                                <td><button className="pay-btn ghost sm" onClick={() => setReceiptId(p._id)}>Receipt</button></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            <div className="pay-cards">
                                {sorted.map((p) => (
                                    <div className="pay-card" key={p._id}>
                                        <div className="pay-card-row"><span className="k">Route</span><span className="v">{route(p)}</span></div>
                                        <div className="pay-card-row"><span className="k">Passenger</span><span className="v">{p.user_id?.name || "—"}</span></div>
                                        <div className="pay-card-row"><span className="k">Seats</span><span className="v">{p.seats}</span></div>
                                        <div className="pay-card-row"><span className="k">Earned</span><span className="v">₹{p.driverEarnings ?? 0}</span></div>
                                        <div className="pay-card-row"><span className="k">Escrow</span><span className="v"><EscrowBadge status={p.escrowStatus} /></span></div>
                                        <div className="pay-card-row"><span className="k">Date</span><span className="v">{fmtDate(p.paidAt || p.createdAt)}</span></div>
                                        <div style={{ marginTop: "0.5rem" }}>
                                            <button className="pay-btn ghost sm" onClick={() => setReceiptId(p._id)}>View Receipt</button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </>
                    )}
                </div>
            </div>

            {receiptId && (
                <Suspense fallback={null}>
                    <ReceiptModal paymentId={receiptId} onClose={() => setReceiptId(null)} />
                </Suspense>
            )}
        </div>
    );
};

export default Earnings;
