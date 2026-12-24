import React, { useState } from "react";
import { LuEye, LuRotateCcw } from "react-icons/lu";
import { adminVerificationList, adminVerificationDetail, adminVerificationDecision } from "../../services/verificationService";
import { Badge, Modal, StatCard, useAdminList, fmtDate } from "./AdminUI";
import DocPreviewModal from "../DocPreviewModal";
import { getDocPreviewUrl } from "../../utils/docUrl";
import { toast } from "react-toastify";

const Ico = {
    file: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path><polyline points="14 2 14 8 20 8"></polyline></svg>,
    clock: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>,
    check: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>,
    x: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>,
    expired: <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line><line x1="9" y1="16" x2="15" y2="16"></line></svg>,
};

const AdminVerification = () => {
    const { items, meta, stats, loading, params, setParam, setPage, reload } = useAdminList(adminVerificationList, {});
    const [detail, setDetail] = useState(null);
    const [decideModal, setDecideModal] = useState(null);
    const [reverifyModal, setReverifyModal] = useState(null);
    const [previewDoc, setPreviewDoc] = useState(null);
    const [remarks, setRemarks] = useState("");
    const [showMore, setShowMore] = useState(false);

    const openDetail = async (id) => {
        try {
            const { data } = await adminVerificationDetail(id);
            setDetail(data);
        } catch { toast.error("Failed to load verification."); }
    };

    const handleDecision = async (decision, target = decideModal) => {
        if (!target) return;
        if (remarks.trim().length < 5) {
            toast.info("Please add remarks for this decision (at least 5 characters)."); return;
        }
        try {
            await adminVerificationDecision(target._id, decision, remarks);
            toast.success(target === reverifyModal ? "Re-verification requested — driver notified." : `Verification ${decision}.`);
            setDecideModal(null); setReverifyModal(null); setDetail(null); setRemarks("");
            reload();
        } catch (e) { toast.error(e.response?.data?.message || "Action failed."); }
    };

    const clearFilters = () => setParam({ q: "", status: "All" });

    const exportCsv = () => {
        if (!items.length) { toast.info("Nothing to export"); return; }
        const head = ["Driver", "Email", "Vehicles", "Status", "Submitted"];
        const lines = items.map((r) => [
            r.user_id?.name || "", r.user_id?.email || "",
            (r.vehicles || []).map((v) => v.vehicle_id?.make ? `${v.vehicle_id.make} ${v.vehicle_id.model}` : "").filter(Boolean).join("; "),
            r.status, fmtDate(r.submittedAt),
        ].map((v) => `"${String(v ?? "").replace(/"/g, '""')}"`).join(","));
        const blob = new Blob([[head.join(","), ...lines].join("\n")], { type: "text/csv" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url; a.download = `verifications-page-${meta?.page || 1}.csv`; a.click();
        URL.revokeObjectURL(url);
    };

    const today = new Date();
    const from = new Date(); from.setDate(today.getDate() - 29);
    const opt = { day: "numeric", month: "short" };
    const rangeLabel = `${from.toLocaleDateString(undefined, opt)} – ${today.toLocaleDateString(undefined, { ...opt, year: "numeric" })}`;

    const st = stats || {};

    return (
        <div>
            {/* Stat cards */}
            <div className="adm-stats">
                <StatCard icon={Ico.file} value={loading ? "—" : (st.total ?? 0)} label="Total Submissions" sub="vs last 30 days" />
                <StatCard icon={Ico.clock} value={loading ? "—" : (st.pending ?? 0)} label="Pending Review" sub="vs last 30 days" />
                <StatCard icon={Ico.check} value={loading ? "—" : (st.approved ?? 0)} label="Approved" sub="vs last 30 days" />
                <StatCard icon={Ico.x} value={loading ? "—" : (st.rejected ?? 0)} label="Rejected" sub="vs last 30 days" />
                <StatCard icon={Ico.expired} value={loading ? "—" : (st.expired ?? 0)} label="Expired" sub="vs last 30 days" />
            </div>

            {/* Toolbar */}
            <div className="adm-toolbar">
                <div className="adm-search">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <circle cx="11" cy="11" r="8"></circle>
                        <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
                    </svg>
                    <input
                        placeholder="Search by driver name, license number, or submission ID…"
                        value={params.q || ""}
                        onChange={(e) => setParam({ q: e.target.value })}
                    />
                </div>
                <select className="adm-select" value={params.status || "All"} onChange={(e) => setParam({ status: e.target.value })}>
                    <option value="All">All Status</option>
                    <option value="pending">Pending</option>
                    <option value="approved">Approved</option>
                    <option value="rejected">Rejected</option>
                    <option value="not_submitted">Not Submitted</option>
                </select>
                <span className="adm-date-pill">
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                        <line x1="16" y1="2" x2="16" y2="6"></line>
                        <line x1="8" y1="2" x2="8" y2="6"></line>
                        <line x1="3" y1="10" x2="21" y2="10"></line>
                    </svg>
                    {rangeLabel}
                </span>
                <button className={`adm-btn ${showMore ? "primary" : ""}`} onClick={() => setShowMore((v) => !v)}>⛃ More Filters</button>
                <div className="adm-toolbar-spacer" />
                <button className="adm-btn" onClick={exportCsv}>⤓ Export</button>
            </div>

            {showMore && (
                <div className="adm-morefilters">
                    <span className="adm-muted">Refine results</span>
                    <button className="adm-btn" onClick={clearFilters}>Clear all filters</button>
                </div>
            )}

            {/* Table / empty state */}
            <div className="adm-table-card">
                {loading ? (
                    <div style={{ padding: "1rem" }}><div className="adm-skel" /><div className="adm-skel" /><div className="adm-skel" /></div>
                ) : items.length === 0 ? (
                    <div className="adm-rides-empty">
                        <div className="adm-rides-empty-illu">
                            <svg width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                                <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"></path>
                                <path d="M12 11l1.5 1.5L17 9"></path>
                            </svg>
                        </div>
                        <div className="adm-rides-empty-title">No verifications found</div>
                        <div className="adm-rides-empty-text">There are no verification submissions matching your current filters.<br />Try adjusting your search or filter settings.</div>
                        <div className="adm-btn-row" style={{ justifyContent: "center" }}>
                            <button className="adm-btn primary" onClick={clearFilters}>⛃ Clear Filters</button>
                            <button className="adm-btn" onClick={clearFilters}>↻ Reset Filters</button>
                        </div>
                        <div className="adm-foot-pager" style={{ marginTop: "1.4rem" }}>
                            <button className="adm-btn" disabled>← Prev</button>
                            <span className="adm-foot-info">Page {meta?.page || 1} of {meta?.pages || 1} · {meta?.total || 0} total</span>
                            <button className="adm-btn" disabled>Next →</button>
                        </div>
                    </div>
                ) : (
                    <>
                        <div className="adm-table-wrap">
                            <table className="adm-table">
                                <thead>
                                    <tr>
                                        <th>Driver</th><th>Email</th><th>Vehicles</th><th>Status</th><th>Submitted</th><th>Actions</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {items.map((r) => (
                                        <tr key={r._id}>
                                            <td>{r.user_id?.name || "—"}</td>
                                            <td><span className="adm-mono">{r.user_id?.email || "—"}</span></td>
                                            <td>{(r.vehicles || []).map((v) => v.vehicle_id?.make ? `${v.vehicle_id.make} ${v.vehicle_id.model}` : "—").join(", ") || "—"}</td>
                                            <td><Badge value={r.status} /></td>
                                            <td>{fmtDate(r.submittedAt)}</td>
                                            <td>
                                                <div className="adm-btn-row">
                                                    <button className="adm-btn" onClick={() => openDetail(r._id)}>Review</button>
                                                    {(r.status === "pending" || r.status === "rejected") && (
                                                        <button className="adm-btn success" onClick={() => setDecideModal(r)}>Decide</button>
                                                    )}
                                                    {r.status === "approved" && (
                                                        <button
                                                            className="adm-btn danger"
                                                            style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                                                            onClick={() => { setRemarks(""); setReverifyModal(r); }}
                                                        >
                                                            <LuRotateCcw size={13} /> Re-verify
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                        <div className="adm-table-foot">
                            <div className="adm-foot-pager">
                                <button className="adm-btn" disabled={!meta || meta.page <= 1} onClick={() => setPage((meta?.page || 1) - 1)}>← Prev</button>
                                <span className="adm-foot-info">Page {meta?.page || 1} of {meta?.pages || 1} · {meta?.total || 0} total</span>
                                <button className="adm-btn" disabled={!meta || meta.page >= meta.pages} onClick={() => setPage((meta?.page || 1) + 1)}>Next →</button>
                            </div>
                        </div>
                    </>
                )}
            </div>

            {/* Detail Modal */}
            {detail && (
                <Modal title={`Verification: ${detail.user_id?.name || "Driver"}`} onClose={() => setDetail(null)}>
                    <div className="adm-kv"><span className="k">Email</span><span>{detail.user_id?.email}</span></div>
                    <div className="adm-kv"><span className="k">Role</span><span>{detail.user_id?.role}</span></div>
                    <div className="adm-kv"><span className="k">Status</span><span><Badge value={detail.status} /></span></div>
                    <div className="adm-kv"><span className="k">Submitted</span><span>{fmtDate(detail.submittedAt)}</span></div>
                    {detail.adminRemarks && <div className="adm-kv"><span className="k">Remarks</span><span>{detail.adminRemarks}</span></div>}

                    <div style={{ marginTop: "1rem" }}>
                        <div className="adm-panel-title">Driving License</div>
                        {detail.drivingLicense?.url ? (
                            <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", marginTop: "0.45rem", padding: "0.55rem", borderRadius: "0.65rem", border: "1px solid rgba(255,255,255,0.08)", background: "rgba(255,255,255,0.02)" }}>
                                <img
                                    src={getDocPreviewUrl(detail.drivingLicense.url, detail.drivingLicense.fileName, 1)}
                                    alt="Driving License"
                                    onClick={() => setPreviewDoc({ url: detail.drivingLicense.url, title: `${detail.user_id?.name || "Driver"} · Driving License`, fileName: detail.drivingLicense.fileName || "" })}
                                    style={{ width: 68, height: 48, objectFit: "cover", borderRadius: "0.4rem", cursor: "pointer", border: "1px solid rgba(255,255,255,0.1)" }}
                                />
                                <div style={{ flex: 1, minWidth: 0, fontSize: "0.78rem", color: "#d4d4d8", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                    {detail.drivingLicense.fileName || "Driving License"}
                                </div>
                                <button
                                    type="button"
                                    className="adm-btn"
                                    style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                                    onClick={() => setPreviewDoc({ url: detail.drivingLicense.url, title: `${detail.user_id?.name || "Driver"} · Driving License`, fileName: detail.drivingLicense.fileName || "" })}
                                >
                                    <LuEye size={13} /> View
                                </button>
                            </div>
                        ) : <span style={{ color: "#6b7280", fontSize: "0.8rem" }}>Not uploaded</span>}
                    </div>

                    {(detail.vehicles || []).map((v, i) => {
                        const vName = `${v.vehicle_id?.make || ""} ${v.vehicle_id?.model || ""}`.trim() || `Vehicle ${i + 1}`;
                        const rows = [
                            ["RC", v.rc?.url, v.rc?.fileName || "RC Document"],
                            ["Front Photo", v.photos?.front?.url, "Front Photo"],
                            ["Side Photo", v.photos?.side?.url, "Side Photo"],
                            ["Rear Photo", v.photos?.rear?.url, "Rear Photo"],
                        ];
                        return (
                            <div key={i} style={{ marginTop: "1rem" }}>
                                <div className="adm-panel-title">{vName} ({v.vehicle_id?.licensePlate || "No plate"})</div>
                                {rows.map(([lbl, docUrl, fname]) => (
                                    <div className="adm-kv" key={lbl}>
                                        <span className="k">{lbl}</span>
                                        <span>
                                            {docUrl ? (
                                                <button
                                                    type="button"
                                                    className="adm-btn"
                                                    style={{ padding: "0.22rem 0.6rem", fontSize: "0.74rem", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                                                    onClick={() => setPreviewDoc({ url: docUrl, title: `${vName} · ${lbl}`, fileName: fname })}
                                                >
                                                    <LuEye size={12} /> View
                                                </button>
                                            ) : "—"}
                                        </span>
                                    </div>
                                ))}
                            </div>
                        );
                    })}

                    <div className="adm-modal-actions">
                        <button className="adm-btn" onClick={() => setDetail(null)}>Close</button>
                        {(detail.status === "pending" || detail.status === "rejected") && (
                            <button className="adm-btn success" onClick={() => setDecideModal(detail)}>Decide</button>
                        )}
                        {detail.status === "approved" && (
                            <button
                                className="adm-btn danger"
                                style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
                                onClick={() => { setRemarks(""); setReverifyModal(detail); }}
                            >
                                <LuRotateCcw size={13} /> Request Re-verification
                            </button>
                        )}
                    </div>
                </Modal>
            )}

            {/* Decision Modal */}
            {decideModal && (
                <Modal
                    title={`Decide: ${decideModal.user_id?.name || "Driver"}`}
                    onClose={() => { setDecideModal(null); setRemarks(""); }}
                    actions={
                        <>
                            <button className="adm-btn" onClick={() => { setDecideModal(null); setRemarks(""); }}>Cancel</button>
                            {decideModal.status !== "rejected" && (
                                <button className="adm-btn danger" onClick={() => handleDecision("rejected")}>Reject</button>
                            )}
                            <button className="adm-btn success" onClick={() => handleDecision("approved")}>Approve</button>
                        </>
                    }
                >
                    <p style={{ fontSize: "0.82rem", color: "#9ca3af", marginBottom: "0.7rem" }}>Review the documents first (click "Review"), then approve or reject.</p>
                    <textarea className="adm-textarea" placeholder="Remarks (required · visible to driver)…" value={remarks} onChange={(e) => setRemarks(e.target.value)} />
                </Modal>
            )}

            {/* Re-verify Modal (for already-approved drivers) */}
            {reverifyModal && (
                <Modal
                    title={`Re-verify: ${reverifyModal.user_id?.name || "Driver"}`}
                    onClose={() => { setReverifyModal(null); setRemarks(""); }}
                    actions={
                        <>
                            <button className="adm-btn" onClick={() => { setReverifyModal(null); setRemarks(""); }}>Cancel</button>
                            <button className="adm-btn danger" onClick={() => handleDecision("reverify", reverifyModal)}>Clear Docs &amp; Request Re-verify</button>
                        </>
                    }
                >
                    <p style={{ fontSize: "0.82rem", color: "#9ca3af", marginBottom: "0.7rem" }}>
                        This will revoke the driver's verified badge, clear their old uploaded documents, and notify them with your reason so they can upload fresh documents.
                    </p>
                    <textarea
                        className="adm-textarea"
                        placeholder="Reason for re-verification (e.g. Expired DL, blurry document)…"
                        value={remarks}
                        onChange={(e) => setRemarks(e.target.value)}
                    />
                </Modal>
            )}

            {previewDoc && (
                <DocPreviewModal
                    url={previewDoc.url}
                    title={previewDoc.title}
                    fileName={previewDoc.fileName}
                    onClose={() => setPreviewDoc(null)}
                />
            )}
        </div>
    );
};

export default AdminVerification;
