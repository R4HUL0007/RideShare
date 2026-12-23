import React, { lazy, Suspense, useEffect, useMemo, useState } from "react";
import { toast } from "react-toastify";
import {
    LuCreditCard,
    LuCircleCheck,
    LuClock,
    LuIndianRupee,
    LuReceipt,
    LuSearch,
    LuRotateCcw,
    LuMenu,
} from "react-icons/lu";
import { getMyPayments, confirmCompletion } from "../services/paymentService";
import { StatusBadge, EscrowBadge } from "./payments/PaymentDialogs";
import ThemedSelect from "./ThemedSelect";
import TiltCard from "./TiltCard";
import "../styles/payments.css";

const ReceiptModal = lazy(() => import("./payments/ReceiptModal"));
const DisputeModal = lazy(() => import("./payments/DisputeModal"));

const fmtDate = (iso) => (iso ? new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" }) : "—");

const STATUS_OPTIONS = [
    { value: "All", label: "All statuses" },
    { value: "Successful", label: "Successful" },
    { value: "Pending", label: "Pending" },
    { value: "Failed", label: "Failed" },
    { value: "Cancelled", label: "Cancelled" },
    { value: "Refunded", label: "Refunded" },
];

const SCOPE_OPTIONS = [{ value: "month", label: "This Month" }, { value: "all", label: "All time" }];

/* ---------------- stat card (3D TiltCard, clean Lucide icon) ---------------- */
function PStat({ icon, label, value, sub, accent }) {
    return (
        <TiltCard className={`payh-stat accent-${accent}`} maxTilt={4}>
            <div className="payh-stat-head">
                <span className="payh-stat-icon">{icon}</span>
                <span className="payh-stat-label">{label}</span>
            </div>
            <div className="payh-stat-value">{value}</div>
            {sub ? <div className="payh-stat-sub">{sub}</div> : null}
        </TiltCard>
    );
}

const PaymentHistory = ({ onOpenSidebar, onNavigate }) => {
    const [payments, setPayments] = useState([]);
    const [loading, setLoading] = useState(true);
    const [status, setStatus] = useState("All");
    const [fromDate, setFromDate] = useState("");
    const [toDate, setToDate] = useState("");
    const [summaryScope, setSummaryScope] = useState("month");
    const [receiptId, setReceiptId] = useState(null);
    const [disputePayment, setDisputePayment] = useState(null);
    const [confirmingId, setConfirmingId] = useState(null);

    const load = () => {
        setLoading(true);
        getMyPayments()
            .then(({ data }) => setPayments(Array.isArray(data) ? data : []))
            .catch(() => setPayments([]))
            .finally(() => setLoading(false));
    };

    useEffect(() => { load(); }, []);

    const filtered = useMemo(() => {
        return payments.filter((p) => {
            if (status !== "All" && p.status !== status) return false;
            const t = p.createdAt ? new Date(p.createdAt).getTime() : 0;
            if (fromDate && t < new Date(fromDate).setHours(0, 0, 0, 0)) return false;
            if (toDate && t > new Date(toDate).setHours(23, 59, 59, 999)) return false;
            return true;
        });
    }, [payments, status, fromDate, toDate]);

    // All-time headline stats for the top cards.
    const stats = useMemo(() => {
        const successful = payments.filter((p) => p.status === "Successful");
        return {
            total: payments.length,
            completed: successful.length,
            pending: payments.filter((p) => p.status === "Pending").length,
            amount: successful.reduce((s, p) => s + (Number(p.amount) || 0), 0),
        };
    }, [payments]);

    // Scoped summary (This Month / All time) for the right rail.
    const summary = useMemo(() => {
        const now = new Date();
        const inScope = (p) => {
            if (summaryScope === "all") return true;
            const d = p.createdAt ? new Date(p.createdAt) : null;
            return d && d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
        };
        const list = payments.filter(inScope);
        const successful = list.filter((p) => p.status === "Successful");
        return {
            total: list.length,
            successful: successful.length,
            pending: list.filter((p) => p.status === "Pending").length,
            amount: successful.reduce((s, p) => s + (Number(p.amount) || 0), 0),
        };
    }, [payments, summaryScope]);

    // Most recent transactions for the activity card.
    const recent = useMemo(
        () => [...payments].sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)).slice(0, 3),
        [payments]
    );

    const route = (p) => {
        const r = p.ride_id || p.routeSnapshot || {};
        return `${r.source || "—"} → ${r.destination || "—"}`;
    };

    const hasFilters = status !== "All" || fromDate || toDate;
    const clearFilters = () => { setStatus("All"); setFromDate(""); setToDate(""); };

    // Escrow awaiting passenger action (confirm / dispute).
    const isActionable = (p) =>
        p.status === "Successful" && ["held", "awaiting_completion"].includes(p.escrowStatus);

    const handleConfirm = async (p) => {
        setConfirmingId(p._id);
        try {
            await confirmCompletion(p._id);
            toast.success("Payment released to your driver. Thanks for confirming!");
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || "Couldn't release payment.");
        } finally {
            setConfirmingId(null);
        }
    };

    const Actions = ({ p }) => (
        <>
            {isActionable(p) && (
                <>
                    <button className="pay-btn sm" onClick={() => handleConfirm(p)} disabled={confirmingId === p._id}>
                        {confirmingId === p._id ? <span className="pay-spin" /> : "Confirm"}
                    </button>
                    <button className="pay-btn ghost sm" onClick={() => setDisputePayment(p)}>Report</button>
                </>
            )}
            {p.status === "Successful" && (
                <button className="pay-btn ghost sm" onClick={() => setReceiptId(p._id)}>Receipt</button>
            )}
        </>
    );

    return (
        <div className="pay-root">
            <div className="pay-topbar">
                {onOpenSidebar && (
                    <button className="pay-hamburger" onClick={onOpenSidebar} aria-label="Open menu">
                        <LuMenu size={20} />
                    </button>
                )}
                <span className="payh-title-icon" aria-hidden="true">
                    <LuCreditCard size={20} />
                </span>
                <div className="pay-heading">
                    <h1 className="pay-page-title">Payments</h1>
                    <p className="pay-subtitle">Transactions &amp; receipts</p>
                </div>
            </div>

            {/* Stats */}
            <div className="payh-stats">
                <PStat accent="violet" label="Total Payments" sub="All time payments" value={loading ? "—" : stats.total}
                    icon={<LuCreditCard size={18} />} />
                <PStat accent="green" label="Completed" sub="Successful payments" value={loading ? "—" : stats.completed}
                    icon={<LuCircleCheck size={18} />} />
                <PStat accent="amber" label="Pending" sub="Awaiting completion" value={loading ? "—" : stats.pending}
                    icon={<LuClock size={18} />} />
                <PStat accent="blue" label="Total Amount" sub="Total amount paid" value={loading ? "—" : `₹${stats.amount}`}
                    icon={<LuIndianRupee size={18} />} />
            </div>

            {/* Filters */}
            <div className="pay-filters payh-filterbar">
                <div className="pay-filter">
                    <label className="pay-filter-label">Date Range</label>
                    <div className="payh-daterange">
                        <input type="date" className="pay-input" value={fromDate} max={toDate || undefined} onChange={(e) => setFromDate(e.target.value)} aria-label="From date" />
                        <span className="payh-daterange-sep">–</span>
                        <input type="date" className="pay-input" value={toDate} min={fromDate || undefined} onChange={(e) => setToDate(e.target.value)} aria-label="To date" />
                    </div>
                </div>
                <div className="pay-filter">
                    <label className="pay-filter-label" htmlFor="pay-status">Status</label>
                    <ThemedSelect id="pay-status" theme="dark" value={status} onChange={setStatus} options={STATUS_OPTIONS} ariaLabel="Status filter" />
                </div>
                <button className="pay-btn ghost payh-clear" onClick={clearFilters} disabled={!hasFilters}>
                    <LuRotateCcw size={14} />
                    Clear Filters
                </button>
            </div>

            {/* Two-column layout */}
            <div className="payh-layout">
                <div className="payh-main">
                    {loading ? (
                        <div><div className="pay-skeleton" /><div className="pay-skeleton" /><div className="pay-skeleton" /></div>
                    ) : filtered.length === 0 ? (
                        <div className="payh-empty-card">
                            <span className="payh-empty-art" aria-hidden="true"><LuReceipt size={28} /></span>
                            <span className="pay-empty-title">No payments yet</span>
                            <span className="pay-empty-sub">Payments for your booked rides will appear here.</span>
                            <button className="pay-btn payh-book" onClick={() => onNavigate?.("findRides")}>
                                <LuSearch size={15} />
                                Find a Ride
                            </button>
                        </div>
                    ) : (
                        <>
                            {/* Desktop table */}
                            <div className="pay-table-wrap">
                                <table className="pay-table">
                                    <thead>
                                        <tr>
                                            <th>Transaction</th>
                                            <th>Route</th>
                                            <th>Driver</th>
                                            <th>Amount</th>
                                            <th>Date</th>
                                            <th>Payment</th>
                                            <th>Escrow</th>
                                            <th></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filtered.map((p) => (
                                            <tr key={p._id}>
                                                <td className="pay-txid">{p.payment_id || p.order_id}</td>
                                                <td className="pay-route-cell">{route(p)}</td>
                                                <td>{p.driver_id?.name || "—"}</td>
                                                <td className="pay-amount">₹{p.amount}</td>
                                                <td>{fmtDate(p.createdAt)}</td>
                                                <td><StatusBadge status={p.status} /></td>
                                                <td>{p.status === "Successful" ? <EscrowBadge status={p.escrowStatus} /> : "—"}</td>
                                                <td><div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}><Actions p={p} /></div></td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>

                            {/* Mobile cards */}
                            <div className="pay-cards">
                                {filtered.map((p) => (
                                    <div className="pay-card" key={p._id}>
                                        <div className="pay-card-row"><span className="k">Route</span><span className="v">{route(p)}</span></div>
                                        <div className="pay-card-row"><span className="k">Driver</span><span className="v">{p.driver_id?.name || "—"}</span></div>
                                        <div className="pay-card-row"><span className="k">Amount</span><span className="v">₹{p.amount}</span></div>
                                        <div className="pay-card-row"><span className="k">Date</span><span className="v">{fmtDate(p.createdAt)}</span></div>
                                        <div className="pay-card-row"><span className="k">Payment</span><span className="v"><StatusBadge status={p.status} /></span></div>
                                        {p.status === "Successful" && (
                                            <div className="pay-card-row"><span className="k">Escrow</span><span className="v"><EscrowBadge status={p.escrowStatus} /></span></div>
                                        )}
                                        <div className="pay-card-row"><span className="k">Txn</span><span className="v pay-txid">{p.payment_id || p.order_id}</span></div>
                                        <div style={{ marginTop: "0.5rem", display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                                            <Actions p={p} />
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
            {disputePayment && (
                <Suspense fallback={null}>
                    <DisputeModal
                        payment={disputePayment}
                        onClose={() => setDisputePayment(null)}
                        onDone={() => { setDisputePayment(null); load(); }}
                    />
                </Suspense>
            )}
        </div>
    );
};

export default PaymentHistory;
