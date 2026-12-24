import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
    LuShield,
    LuShieldCheck,
    LuShieldAlert,
    LuPhone,
    LuPhoneCall,
    LuFlag,
    LuClock,
    LuBookOpen,
    LuHeadphones,
    LuMenu,
    LuBell,
    LuMapPin,
    LuArrowRight,
    LuPlus,
    LuStar,
    LuPencil,
    LuTrash2,
    LuLock,
} from "react-icons/lu";
import {
    getSafetyOverview,
    listContacts,
    addContact,
    updateContact,
    deleteContact,
    setPrimaryContact,
    submitReport,
    myIncidents,
} from "../services/safetyService";
import ThemedSelect from "./ThemedSelect";
import TiltCard from "./TiltCard";
import "../styles/safety.css";

const RELATIONSHIPS = ["Parent", "Guardian", "Spouse", "Sibling", "Friend", "Other"];
const REPORT_TYPES = [
    ["driver", "Driver"],
    ["passenger", "Passenger"],
    ["ride", "Ride"],
    ["unsafe_driving", "Unsafe Driving"],
    ["harassment", "Harassment"],
    ["vehicle_mismatch", "Vehicle Mismatch"],
    ["fake_profile", "Fake Profile"],
    ["payment_issue", "Payment Issue"],
];

const SafetyCenter = ({ onOpenSidebar, onNavigate }) => {
    const [tab, setTab] = useState("overview");
    const [overview, setOverview] = useState(null);
    const [contacts, setContacts] = useState([]);
    const [incidents, setIncidents] = useState({ reports: [], sosEvents: [] });
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadAll();
    }, []);

    const loadAll = async () => {
        setLoading(true);
        try {
            const [ov, ct, inc] = await Promise.allSettled([
                getSafetyOverview(),
                listContacts(),
                myIncidents(),
            ]);
            if (ov.status === "fulfilled") setOverview(ov.value.data);
            if (ct.status === "fulfilled") setContacts(ct.value.data);
            if (inc.status === "fulfilled") setIncidents(inc.value.data);
        } finally {
            setLoading(false);
        }
    };

    const TABS = [
        ["overview", "Overview", <LuShield size={14} key="ov" />],
        ["contacts", "Contacts", <LuPhone size={14} key="ct" />],
        ["report", "Report", <LuFlag size={14} key="rp" />],
        ["incidents", "History", <LuClock size={14} key="hi" />],
        ["guidelines", "Guidelines", <LuBookOpen size={14} key="gd" />],
    ];

    return (
        <div className="sf-root">
            <div className="sf-topbar">
                {onOpenSidebar && (
                    <button className="sf-hamburger" onClick={onOpenSidebar} aria-label="Open menu">
                        <LuMenu size={20} />
                    </button>
                )}
                <span className="sf-title-icon" aria-hidden="true">
                    <LuShieldCheck size={20} />
                </span>
                <div className="sf-heading">
                    <h1 className="sf-title">Safety Center</h1>
                    <p className="sf-subtitle">Emergency contacts, SOS &amp; incident reporting</p>
                </div>
                <a href="tel:112" className="sf-helpline-pill" title="Call emergency helpline 112">
                    <LuPhoneCall size={14} />
                    <span>Emergency 112</span>
                </a>
            </div>

            <div className="sf-shell">
                <div className="sf-tabs" role="tablist">
                    {TABS.map(([k, label, ico]) => (
                        <button
                            key={k}
                            type="button"
                            role="tab"
                            aria-selected={tab === k}
                            className={`sf-tab${tab === k ? " active" : ""}`}
                            onClick={() => setTab(k)}
                        >
                            {ico}
                            <span>{label}</span>
                        </button>
                    ))}
                </div>

                <div className="sf-content">
                    {tab === "overview" && (
                        <Overview
                            overview={overview}
                            loading={loading}
                            onGoContacts={() => setTab("contacts")}
                            onGoReport={() => setTab("report")}
                            onVerify={() => onNavigate?.("verification")}
                            onGuidelines={() => setTab("guidelines")}
                            onOpenSupport={() => onNavigate?.("support")}
                        />
                    )}
                    {tab === "contacts" && <Contacts contacts={contacts} onReload={loadAll} />}
                    {tab === "report" && (
                        <ReportForm
                            onSubmitted={loadAll}
                            onDone={() => setTab("incidents")}
                        />
                    )}
                    {tab === "incidents" && <Incidents incidents={incidents} loading={loading} />}
                    {tab === "guidelines" && <Guidelines />}
                </div>
            </div>
        </div>
    );
};

/* ---------------- Overview ---------------- */
const Overview = ({ overview, loading, onGoContacts, onGoReport, onVerify, onGuidelines, onOpenSupport }) => {
    const contactsCount = overview?.emergencyContacts ?? 0;
    const openReports = overview?.openReports ?? 0;
    const verified = overview?.isDriverVerified;

    return (
        <div className="sf-stack">
            {/* Stat cards */}
            <div className="sf-ov-stats">
                <TiltCard className="sf-ov-stat" maxTilt={4} onClick={onGoContacts} role="button" tabIndex={0}>
                    <span className="sf-ov-icon emerald">
                        <LuPhone size={18} />
                    </span>
                    <div className="sf-ov-body">
                        <div className="sf-ov-value">{loading ? "—" : contactsCount}</div>
                        <div className="sf-ov-label">Emergency Contacts</div>
                        <div className="sf-ov-sub">
                            {contactsCount > 0 ? "Ready for instant SOS alerts" : "Add at least one trusted contact"}
                        </div>
                    </div>
                </TiltCard>

                <TiltCard className="sf-ov-stat" maxTilt={4} onClick={onGoReport} role="button" tabIndex={0}>
                    <span className="sf-ov-icon amber">
                        <LuFlag size={18} />
                    </span>
                    <div className="sf-ov-body">
                        <div className="sf-ov-value">{loading ? "—" : openReports}</div>
                        <div className="sf-ov-label">Open Reports</div>
                        <div className="sf-ov-sub">
                            {openReports > 0 ? "Under safety team review" : "All clear · no open issues"}
                        </div>
                    </div>
                </TiltCard>

                <TiltCard className="sf-ov-stat wide" maxTilt={4}>
                    <span className={`sf-ov-icon ${verified ? "emerald" : ""}`}>
                        <LuShieldCheck size={18} />
                    </span>
                    <div className="sf-ov-body">
                        <div className="sf-ov-value">{loading ? "—" : verified ? "Verified" : "Not Verified"}</div>
                        <div className="sf-ov-label">Driver Verification</div>
                        <div className="sf-ov-sub">
                            {verified ? "License verified for campus rides" : "Upload DL to unlock offering rides"}
                        </div>
                    </div>
                    {!loading && !verified && (
                        <button type="button" className="sf-btn ghost sf-ov-action" onClick={onVerify}>
                            Verify
                        </button>
                    )}
                </TiltCard>
            </div>

            {/* Setup callout when no emergency contacts exist */}
            {!loading && contactsCount === 0 && (
                <div className="sf-callout sf-ov-callout">
                    <span className="sf-callout-icon">
                        <LuBell size={18} />
                    </span>
                    <div className="sf-callout-text">
                        <strong>Add an emergency contact</strong>
                        <p>They receive your live GPS and trip details automatically if you tap SOS.</p>
                    </div>
                    <button type="button" className="sf-btn light sf-callout-btn" onClick={onGoContacts}>
                        Add Contact <LuArrowRight size={14} />
                    </button>
                </div>
            )}

            {/* Safety Pillars */}
            <div>
                <div className="sf-features-head">
                    <h3 className="sf-section-title">Built-in Protection</h3>
                </div>
                <div className="sf-features">
                    <TiltCard as="button" type="button" className="sf-feature" maxTilt={5} onClick={onGuidelines}>
                        <div className="sf-feature-top">
                            <span className="sf-feature-icon"><LuMapPin size={18} /></span>
                            <span className="sf-feature-arrow"><LuArrowRight size={14} /></span>
                        </div>
                        <h4 className="sf-feature-title">Live Trip Sharing</h4>
                        <p className="sf-feature-desc">Share a real-time tracking link with trusted contacts during any active ride.</p>
                    </TiltCard>

                    <TiltCard as="button" type="button" className="sf-feature" maxTilt={5} onClick={onGuidelines}>
                        <div className="sf-feature-top">
                            <span className="sf-feature-icon danger"><LuShieldAlert size={18} /></span>
                            <span className="sf-feature-arrow"><LuArrowRight size={14} /></span>
                        </div>
                        <h4 className="sf-feature-title">One-Tap SOS</h4>
                        <p className="sf-feature-desc">Instant emergency alert broadcasts your GPS, driver info, and route to contacts &amp; admins.</p>
                    </TiltCard>

                    <TiltCard as="button" type="button" className="sf-feature" maxTilt={5} onClick={onVerify}>
                        <div className="sf-feature-top">
                            <span className="sf-feature-icon emerald"><LuShieldCheck size={18} /></span>
                            <span className="sf-feature-arrow"><LuArrowRight size={14} /></span>
                        </div>
                        <h4 className="sf-feature-title">Verified Community</h4>
                        <p className="sf-feature-desc">University email sign-up, boarding OTPs, and admin-verified driver licenses.</p>
                    </TiltCard>
                </div>
            </div>

            {/* Support handoff */}
            <div className="sf-help">
                <span className="sf-help-icon">
                    <LuHeadphones size={18} />
                </span>
                <div className="sf-help-text">
                    <strong>Need assistance with a trip?</strong>
                    <p>Open a ticket or send feedback directly in Support.</p>
                </div>
                <button type="button" className="sf-btn ghost sf-help-btn" onClick={onOpenSupport}>
                    Open Support <LuArrowRight size={14} />
                </button>
            </div>
        </div>
    );
};

/* ---------------- Emergency Contacts ---------------- */
const Contacts = ({ contacts, onReload }) => {
    const [editing, setEditing] = useState(null);
    const blank = { name: "", phoneNumber: "", email: "", relationship: "Other", priority: "other" };
    const [form, setForm] = useState(blank);
    const [saving, setSaving] = useState(false);

    const openNew = () => {
        setForm(blank);
        setEditing({});
    };
    const openEdit = (c) => {
        setForm({
            name: c.name,
            phoneNumber: c.phoneNumber,
            email: c.email || "",
            relationship: c.relationship,
            priority: c.priority,
        });
        setEditing(c);
    };

    const save = async (e) => {
        e.preventDefault();
        setSaving(true);
        try {
            if (editing && editing._id) await updateContact(editing._id, form);
            else await addContact(form);
            toast.success("Contact saved");
            setEditing(null);
            onReload();
        } catch (err) {
            toast.error(err.response?.data?.message || "Couldn't save contact");
        } finally {
            setSaving(false);
        }
    };

    const remove = async (id) => {
        try {
            await deleteContact(id);
            toast.success("Contact removed");
            onReload();
        } catch {
            toast.error("Couldn't remove contact");
        }
    };

    const makePrimary = async (id) => {
        try {
            await setPrimaryContact(id);
            toast.success("Primary contact set");
            onReload();
        } catch {
            toast.error("Couldn't set primary");
        }
    };

    return (
        <div>
            <div className="sf-section-head">
                <div>
                    <h3 className="sf-section-title">Emergency Contacts</h3>
                    <p className="sf-muted" style={{ margin: "0.2rem 0 0" }}>Alerted automatically when you trigger SOS.</p>
                </div>
                <button type="button" className="sf-btn" onClick={openNew} style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                    <LuPlus size={15} /> Add Contact
                </button>
            </div>

            {contacts.length === 0 ? (
                <div className="sf-empty-card">
                    <span className="sf-empty-ic"><LuPhone size={24} /></span>
                    <strong>No emergency contacts yet</strong>
                    <p>Add a family member or close friend so they can be reached immediately in an emergency.</p>
                    <button type="button" className="sf-btn" onClick={openNew} style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                        <LuPlus size={15} /> Add your first contact
                    </button>
                </div>
            ) : (
                <div className="sf-contacts">
                    {contacts.map((c) => (
                        <div key={c._id} className={`sf-contact-card${c.priority === "primary" ? " primary" : ""}`}>
                            <div className="sf-contact-main">
                                <div className="sf-contact-name">
                                    {c.name}
                                    {c.priority === "primary" && <span className="sf-primary-tag">Primary</span>}
                                </div>
                                <div className="sf-contact-meta">{c.relationship} · {c.phoneNumber}</div>
                            </div>
                            <div className="sf-contact-actions">
                                {c.priority !== "primary" && (
                                    <button type="button" className="sf-mini" onClick={() => makePrimary(c._id)} title="Set as primary">
                                        <LuStar size={14} />
                                    </button>
                                )}
                                <button type="button" className="sf-mini" onClick={() => openEdit(c)} title="Edit">
                                    <LuPencil size={14} />
                                </button>
                                <button type="button" className="sf-mini danger" onClick={() => remove(c._id)} title="Delete">
                                    <LuTrash2 size={14} />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            )}

            {editing && (
                <div className="sf-overlay" onMouseDown={(e) => e.target === e.currentTarget && setEditing(null)}>
                    <form className="sf-modal" onSubmit={save}>
                        <h3 className="sf-modal-title">{editing._id ? "Edit Contact" : "Add Emergency Contact"}</h3>
                        <label className="sf-label">Name *</label>
                        <input className="sf-input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                        <label className="sf-label">Phone Number *</label>
                        <input className="sf-input" value={form.phoneNumber} onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })} placeholder="10-digit number" required />
                        <label className="sf-label">Email (optional)</label>
                        <input className="sf-input" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                        <div className="sf-row">
                            <div style={{ flex: 1 }}>
                                <label className="sf-label">Relationship</label>
                                <ThemedSelect
                                    theme="dark"
                                    ariaLabel="Relationship"
                                    value={form.relationship}
                                    onChange={(v) => setForm({ ...form, relationship: v })}
                                    options={RELATIONSHIPS.map((r) => ({ value: r, label: r }))}
                                />
                            </div>
                            <div style={{ flex: 1 }}>
                                <label className="sf-label">Priority</label>
                                <ThemedSelect
                                    theme="dark"
                                    ariaLabel="Priority"
                                    value={form.priority}
                                    onChange={(v) => setForm({ ...form, priority: v })}
                                    options={[
                                        { value: "primary", label: "Primary" },
                                        { value: "secondary", label: "Secondary" },
                                        { value: "other", label: "Other" },
                                    ]}
                                />
                            </div>
                        </div>
                        <div className="sf-modal-actions">
                            <button type="button" className="sf-btn ghost" onClick={() => setEditing(null)} disabled={saving}>Cancel</button>
                            <button type="submit" className="sf-btn" disabled={saving}>{saving ? "Saving…" : "Save"}</button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
};

/* ---------------- Report Form ---------------- */
const ReportForm = ({ onSubmitted, onDone }) => {
    const [reportType, setReportType] = useState("");
    const [reason, setReason] = useState("");
    const [description, setDescription] = useState("");
    const [saving, setSaving] = useState(false);

    const submit = async (e) => {
        e.preventDefault();
        if (!reportType) {
            toast.error("Please select what you're reporting.");
            return;
        }
        setSaving(true);
        try {
            await submitReport({ reportType, reason, description });
            toast.success("Report submitted. Our safety team will review it.");
            setReportType("");
            setReason("");
            setDescription("");
            onSubmitted?.();
            onDone?.();
        } catch (err) {
            toast.error(err.response?.data?.message || "Couldn't submit report");
        } finally {
            setSaving(false);
        }
    };

    return (
        <form className="sf-card-panel" onSubmit={submit}>
            <h3 className="sf-section-title">Report a Safety Concern</h3>
            <p className="sf-muted">Confidentially reviewed by the RidexShare safety team.</p>

            <label className="sf-label">Category *</label>
            <div className="sf-report-types">
                {REPORT_TYPES.map(([val, label]) => (
                    <button
                        type="button"
                        key={val}
                        className={`sf-rtype${reportType === val ? " active" : ""}`}
                        onClick={() => setReportType(val)}
                    >
                        {label}
                    </button>
                ))}
            </div>

            <label className="sf-label">Summary</label>
            <input
                className="sf-input"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Brief summary of the issue"
                maxLength={200}
            />

            <label className="sf-label">Details</label>
            <textarea
                className="sf-input sf-textarea"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what happened, including date, route, or vehicle if relevant…"
                maxLength={2000}
            />

            <button type="submit" className="sf-btn full" disabled={saving}>
                {saving ? "Submitting…" : "Submit Report"}
            </button>
        </form>
    );
};

/* ---------------- Incident History ---------------- */
const Incidents = ({ incidents, loading }) => {
    if (loading) {
        return (
            <div className="sf-empty-card">
                <span className="sf-empty-ic"><LuClock size={22} /></span>
                <strong>Loading history…</strong>
            </div>
        );
    }
    const { reports = [], sosEvents = [] } = incidents;
    if (reports.length === 0 && sosEvents.length === 0) {
        return (
            <div className="sf-empty-card">
                <span className="sf-empty-ic"><LuShieldCheck size={24} /></span>
                <strong>All clear</strong>
                <p>No safety reports or SOS alerts on your account.</p>
            </div>
        );
    }
    const fmt = (d) =>
        new Date(d).toLocaleString(undefined, {
            day: "numeric",
            month: "short",
            hour: "2-digit",
            minute: "2-digit",
        });
    const statusCls = (s) =>
        ({ open: "amber", under_review: "amber", active: "red", acknowledged: "amber", resolved: "green", dismissed: "grey", false_alarm: "grey" }[s] || "grey");

    return (
        <div className="sf-timeline">
            {sosEvents.map((s) => (
                <div key={s._id} className="sf-incident">
                    <div className="sf-incident-icon red"><LuShieldAlert size={18} /></div>
                    <div className="sf-incident-body">
                        <div className="sf-incident-top">
                            <span className="sf-incident-title">SOS Alert</span>
                            <span className={`sf-status ${statusCls(s.status)}`}>{s.status.replace(/_/g, " ")}</span>
                        </div>
                        <div className="sf-incident-meta">
                            {s.rideSnapshot?.destination ? `Ride to ${s.rideSnapshot.destination} · ` : ""}
                            {fmt(s.createdAt)}
                        </div>
                        {s.adminNotes && <div className="sf-incident-note">Team: {s.adminNotes}</div>}
                    </div>
                </div>
            ))}
            {reports.map((r) => (
                <div key={r._id} className="sf-incident">
                    <div className="sf-incident-icon"><LuFlag size={18} /></div>
                    <div className="sf-incident-body">
                        <div className="sf-incident-top">
                            <span className="sf-incident-title">{r.reportType.replace(/_/g, " ")}</span>
                            <span className={`sf-status ${statusCls(r.status)}`}>{r.status.replace(/_/g, " ")}</span>
                        </div>
                        <div className="sf-incident-meta">{r.reason || "No summary"} · {fmt(r.createdAt)}</div>
                        {r.resolution && <div className="sf-incident-note">Resolution: {r.resolution}</div>}
                    </div>
                </div>
            ))}
        </div>
    );
};

/* ---------------- Guidelines ---------------- */
const Guidelines = () => {
    const items = [
        [<LuShieldCheck size={16} key="1" />, "Verify before boarding", "Match the driver's verified badge, name, and vehicle plate before getting in."],
        [<LuMapPin size={16} key="2" />, "Share live trips", "Send a live tracking link from the active ride screen so a trusted contact can follow your route."],
        [<LuPhone size={16} key="3" />, "Keep an emergency contact", "Set a primary contact so they're alerted instantly if you ever trigger SOS."],
        [<LuShieldAlert size={16} key="4" />, "Use SOS in emergencies", "SOS broadcasts your live GPS and trip details. For immediate danger, call 112."],
        [<LuFlag size={16} key="5" />, "Report concerns early", "Flag unsafe driving, vehicle mismatches, or harassment — every report is reviewed."],
        [<LuLock size={16} key="6" />, "Protect your privacy", "Share boarding OTPs only with your driver at pickup and keep chat in-app."],
    ];
    return (
        <div className="sf-stack">
            <div className="sf-guidelines-grid">
                {items.map(([ico, title, desc]) => (
                    <div key={title} className="sf-guide-item">
                        <span className="sf-guide-ic">{ico}</span>
                        <div>
                            <h4>{title}</h4>
                            <p>{desc}</p>
                        </div>
                    </div>
                ))}
            </div>
            <div className="sf-emergency-line">
                <LuPhoneCall size={15} />
                <span>In an immediate emergency, call <a href="tel:112">112</a> (India) right away.</span>
            </div>
        </div>
    );
};

export default SafetyCenter;
