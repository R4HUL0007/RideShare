import React, { useEffect, useState } from "react";
import { toast } from "react-toastify";
import {
    LuCar,
    LuFileText,
    LuMenu,
    LuShieldCheck,
    LuUpload,
    LuSearch,
    LuCheck,
    LuCircleCheck,
    LuClock,
    LuCircleAlert,
    LuArrowRight,
    LuEye,
    LuCamera,
} from "react-icons/lu";
import { getMyVerification, submitVerification } from "../services/verificationService";
import axiosInstance from "../utils/axiosConfig";
import { API_BASE_URL, CLOUDINARY_CLOUD_NAME, CLOUDINARY_UPLOAD_PRESET } from "../utils/constants";
import GlassFolderUpload from "./GlassFolderUpload";
import DocPreviewModal from "./DocPreviewModal";
import { getDocPreviewUrl } from "../utils/docUrl";
import "../styles/verification.css";

// Status → banner content. Drives the headline strip + pill.
const BANNER = {
    not_submitted: { title: "Verification Not Submitted", sub: "Submit your documents for review to get verified.", pill: "Pending Submission", pillCls: "vs-pending" },
    pending: { title: "Verification Under Review", sub: "Your documents are being reviewed by our team.", pill: "Pending Review", pillCls: "vs-pending" },
    approved: { title: "You're Verified", sub: "Passengers now see a verified badge on your profile.", pill: "Verified", pillCls: "vs-approved" },
    rejected: { title: "Re-verification Required", sub: "Your previous verification needs updated documents. Please upload fresh files below.", pill: "Action Needed", pillCls: "vs-rejected" },
};

const PROCESS = [
    ["Submit Documents", "Upload your driving license"],
    ["Under Review", "Our team will verify your documents"],
    ["Get Verified", "You'll be notified once verified"],
    ["Start Offering Rides", "Start offering and earning"],
];

const DriverVerification = ({ onOpenSidebar, onNavigate }) => {
    const [verification, setVerification] = useState(null);
    const [vehicles, setVehicles] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [dlUploading, setDlUploading] = useState(false);
    const [uploadingKey, setUploadingKey] = useState("");
    const [previewDoc, setPreviewDoc] = useState(null);

    // Form state
    const [dl, setDl] = useState({ url: "", fileName: "" });
    const [vehicleDocs, setVehicleDocs] = useState([]); // [{vehicle_id, rc:{url,fileName}, photos:{front,side,rear}}]

    useEffect(() => { load(); }, []);

    const load = async () => {
        setLoading(true);
        try {
            const [vRes, vehiclesRes] = await Promise.all([
                getMyVerification(),
                axiosInstance.get(`${API_BASE_URL}/vehicles`),
            ]);
            const v = vRes.data;
            setVerification(v);
            const vList = Array.isArray(vehiclesRes.data) ? vehiclesRes.data : [];
            setVehicles(vList);

            // Pre-fill form from existing submission (or reset clean if cleared for re-verify).
            if (v?.drivingLicense?.url) {
                setDl({ url: v.drivingLicense.url, fileName: v.drivingLicense.fileName || "" });
            } else {
                setDl({ url: "", fileName: "" });
            }
            if (v?.vehicles?.length) {
                setVehicleDocs(v.vehicles.map((ve) => ({
                    vehicle_id: ve.vehicle_id?._id || ve.vehicle_id,
                    rc: { url: ve.rc?.url || "", fileName: ve.rc?.fileName || "" },
                    photos: { front: ve.photos?.front?.url || "", side: ve.photos?.side?.url || "", rear: ve.photos?.rear?.url || "" },
                })));
            } else if (vList.length > 0) {
                setVehicleDocs(vList.map((ve) => ({ vehicle_id: ve._id, rc: { url: "", fileName: "" }, photos: { front: "", side: "", rear: "" } })));
            }
        } catch {
            // Non-fatal.
        } finally {
            setLoading(false);
        }
    };

    // Upload to Cloudinary (same pattern as profile picture upload).
    const uploadFile = async (file) => {
        if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_UPLOAD_PRESET) {
            toast.error("Upload configuration missing.");
            return null;
        }
        const formData = new FormData();
        formData.append("file", file);
        formData.append("upload_preset", CLOUDINARY_UPLOAD_PRESET);
        const res = await fetch(`https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`, { method: "POST", body: formData });
        if (!res.ok) throw new Error("Upload failed");
        const data = await res.json();
        return { url: data.secure_url, fileName: file.name };
    };

    const processDlFile = async (file) => {
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) { toast.error("Max file size is 5 MB"); return; }
        setDlUploading(true);
        try {
            const result = await uploadFile(file);
            if (result) {
                setDl(result);
                toast.success("Driving license uploaded");
            }
        } catch { toast.error("Upload failed, please try again."); }
        finally { setDlUploading(false); }
    };

    const uploadVehicleFile = async (vIdx, field, file) => {
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) { toast.error("Max file size is 5 MB"); return; }
        const key = `${vIdx}:${field}`;
        setUploadingKey(key);
        try {
            const result = await uploadFile(file);
            if (!result) return;
            setVehicleDocs((prev) => {
                const next = [...prev];
                if (field === "rc") {
                    next[vIdx] = { ...next[vIdx], rc: result };
                } else {
                    next[vIdx] = { ...next[vIdx], photos: { ...next[vIdx].photos, [field]: result.url } };
                }
                return next;
            });
            if (field === "rc") toast.success("Vehicle RC uploaded");
        } catch { toast.error("Upload failed."); }
        finally { setUploadingKey(""); }
    };

    const handleVehicleDoc = (vIdx, field, e) => uploadVehicleFile(vIdx, field, e.target.files?.[0]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!dl.url) { toast.error("Please upload your Driving License."); return; }
        const filledVehicles = vehicleDocs.filter((v) => v.rc?.url);
        setSubmitting(true);
        try {
            await submitVerification({ drivingLicense: dl, vehicles: filledVehicles });
            toast.success("Verification submitted for review!");
            load();
        } catch (err) {
            toast.error(err.response?.data?.message || "Submission failed.");
        } finally {
            setSubmitting(false);
        }
    };

    const status = verification?.status || "not_submitted";
    const banner = BANNER[status] || BANNER.not_submitted;
    const canEdit = status === "not_submitted" || status === "rejected";
    const activeStep = status === "approved" ? 3 : status === "pending" ? 1 : 0;
    const noVehicles = vehicles.length === 0;

    if (loading) return <div className="vf-root"><div className="vf-loading"><div className="vf-spin" /></div></div>;

    /* ---- Verification 4-step process tracker ---- */
    const infoSections = (
        <section className="vf-info-card">
            <h3 className="vf-info-title">Verification Process</h3>
            <div className="vf-process">
                {PROCESS.map(([title, desc], i) => (
                    <div key={i} className={`vf-step${i <= activeStep ? " done" : ""}`}>
                        <span className="vf-step-icon">
                            {i === 0 ? <LuUpload size={18} />
                                : i === 1 ? <LuSearch size={18} />
                                    : i === 2 ? <LuShieldCheck size={18} />
                                        : <LuCheck size={18} />}
                        </span>
                        <span className="vf-step-no">Step {i + 1}</span>
                        <span className="vf-step-title">{title}</span>
                        <span className="vf-step-desc">{desc}</span>
                    </div>
                ))}
            </div>
        </section>
    );

    return (
        <div className="vf-root">
            {/* Top bar */}
            <div className="vf-topbar">
                {onOpenSidebar && (
                    <button type="button" className="vf-hamburger" onClick={onOpenSidebar} aria-label="Open menu">
                        <LuMenu size={20} />
                    </button>
                )}
                <span className="vf-title-icon" aria-hidden="true">
                    <LuShieldCheck size={20} />
                </span>
                <div className="vf-heading">
                    <h1 className="vf-title">Driver Verification</h1>
                    <p className="vf-subtitle">Upload DL &amp; RC to unlock offering rides</p>
                </div>
            </div>

            <div className="vf-content">
                {/* Status banner */}
                <div className="vf-banner">
                    <span className="vf-banner-icon">
                        <LuFileText size={20} />
                    </span>
                    <div className="vf-banner-text">
                        <strong>{banner.title}</strong>
                        <p>{banner.sub}</p>
                    </div>
                    <span className={`vf-pill ${banner.pillCls}`}>{banner.pill}</span>
                </div>

                {/* Clear reason callout when rejected / requested to re-verify */}
                {status === "rejected" && verification?.adminRemarks && (
                    <div
                        role="alert"
                        style={{
                            display: "flex",
                            alignItems: "flex-start",
                            gap: "0.75rem",
                            padding: "0.95rem 1.1rem",
                            borderRadius: "0.9rem",
                            background: "rgba(244, 63, 94, 0.1)",
                            border: "1px solid rgba(244, 63, 94, 0.3)",
                            color: "#fecdd3",
                        }}
                    >
                        <LuCircleAlert size={18} style={{ color: "#fb7185", flexShrink: 0, marginTop: "2px" }} />
                        <div style={{ minWidth: 0 }}>
                            <div style={{ fontSize: "0.84rem", fontWeight: 700, color: "#fda4af" }}>
                                Reason from Admin
                            </div>
                            <p style={{ margin: "0.2rem 0 0", fontSize: "0.82rem", color: "#ffe4e6", lineHeight: 1.45 }}>
                                {verification.adminRemarks}
                            </p>
                        </div>
                    </div>
                )}

                {canEdit ? (
                    <form className="vf-form" onSubmit={handleSubmit}>
                        {/* Balanced 2-column document upload grid (DL + Vehicle RC side-by-side) */}
                        <div className={`vf-docs-grid${noVehicles ? " single" : ""}`}>
                            {/* Driving License Card */}
                            <div className="vf-doc-card">
                                <div className="vf-doc-head">
                                    <span className="vf-doc-icon"><LuFileText size={18} /></span>
                                    <div className="vf-doc-meta">
                                        <h3 className="vf-doc-title">Driving License</h3>
                                        <p className="vf-doc-sub">Valid, readable DL · JPG, PNG, or PDF</p>
                                    </div>
                                    <span className="vf-doc-tag req">Required</span>
                                </div>
                                <div className="vf-doc-body">
                                    <GlassFolderUpload
                                        label="Driving License"
                                        sublabel="JPG, PNG, PDF · Max 5 MB"
                                        accept="image/*,.pdf"
                                        fileUrl={dl.url}
                                        fileName={dl.fileName}
                                        uploading={dlUploading}
                                        onFile={processDlFile}
                                        onRemove={() => setDl({ url: "", fileName: "" })}
                                    />
                                </div>
                            </div>

                            {/* Vehicle RC + Photos Cards (or optional Add Vehicle card) */}
                            {noVehicles ? (
                                <div className="vf-doc-card vf-doc-empty">
                                    <div className="vf-doc-head">
                                        <span className="vf-doc-icon"><LuCar size={18} /></span>
                                        <div className="vf-doc-meta">
                                            <h3 className="vf-doc-title">Vehicle Registration (RC)</h3>
                                            <p className="vf-doc-sub">Optional now · needed before offering rides</p>
                                        </div>
                                        <span className="vf-doc-tag opt">Optional</span>
                                    </div>
                                    <div className="vf-doc-empty-body">
                                        <span className="vf-doc-empty-ic"><LuCar size={24} /></span>
                                        <strong>No vehicle added yet</strong>
                                        <p>You can verify your Driving License right now and add your vehicle anytime.</p>
                                        <button type="button" className="vf-notice-btn" onClick={() => onNavigate?.("myVehicle")}>
                                            Add Vehicle <LuArrowRight size={14} />
                                        </button>
                                    </div>
                                </div>
                            ) : (
                                vehicleDocs.map((vd, i) => {
                                    const vehicleInfo = vehicles.find((v) => String(v._id) === String(vd.vehicle_id));
                                    const vTitle = vehicleInfo ? `${vehicleInfo.make} ${vehicleInfo.model}` : `Vehicle ${i + 1}`;
                                    return (
                                        <div key={vd.vehicle_id} className="vf-doc-card">
                                            <div className="vf-doc-head">
                                                <span className="vf-doc-icon"><LuCar size={18} /></span>
                                                <div className="vf-doc-meta">
                                                    <h3 className="vf-doc-title">{vTitle}</h3>
                                                    <p className="vf-doc-sub">Registration Certificate (RC) &amp; photos</p>
                                                </div>
                                                <span className="vf-doc-tag opt">Optional</span>
                                            </div>
                                            <div className="vf-doc-body">
                                                <GlassFolderUpload
                                                    label="Vehicle RC"
                                                    sublabel="JPG, PNG, PDF · Max 5 MB"
                                                    accept="image/*,.pdf"
                                                    fileUrl={vd.rc?.url || ""}
                                                    fileName={vd.rc?.fileName || ""}
                                                    uploading={uploadingKey === `${i}:rc`}
                                                    onFile={(file) => uploadVehicleFile(i, "rc", file)}
                                                    onRemove={() => {
                                                        const next = [...vehicleDocs];
                                                        next[i] = { ...next[i], rc: { url: "", fileName: "" } };
                                                        setVehicleDocs(next);
                                                    }}
                                                />
                                            </div>

                                            <div className="vf-photos-wrap">
                                                <div className="vf-photos-head">Vehicle Photos <span>(optional)</span></div>
                                                <div className="vf-photos-grid">
                                                    {["front", "side", "rear"].map((angle) => {
                                                        const isUp = uploadingKey === `${i}:${angle}`;
                                                        return (
                                                            <div key={angle} className="vf-photo-slot">
                                                                <span className="vf-photo-label">{angle.charAt(0).toUpperCase() + angle.slice(1)}</span>
                                                                {vd.photos?.[angle] ? (
                                                                    <div className="vf-preview">
                                                                        <img src={vd.photos[angle]} alt={angle} className="vf-preview-img small" />
                                                                        <button type="button" className="vf-remove-btn" onClick={() => {
                                                                            const next = [...vehicleDocs]; next[i] = { ...next[i], photos: { ...next[i].photos, [angle]: "" } }; setVehicleDocs(next);
                                                                        }}>Remove</button>
                                                                    </div>
                                                                ) : (
                                                                    <label className="vf-photo-trigger">
                                                                        <LuCamera size={15} />
                                                                        <span>{isUp ? "Uploading…" : "Upload"}</span>
                                                                        <input type="file" accept="image/*" onChange={(e) => handleVehicleDoc(i, angle, e)} className="vf-file-input" />
                                                                    </label>
                                                                )}
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })
                            )}
                        </div>

                        {infoSections}

                        {/* Submit bar */}
                        <button type="submit" className="vf-submit-bar" disabled={submitting || !dl.url}>
                            <span className="vf-submit-text">
                                <strong>{submitting ? "Submitting…" : status === "rejected" ? "Resubmit for Review" : "Submit for Review"}</strong>
                                <span>Once submitted, our team will review your documents</span>
                            </span>
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="5" y1="12" x2="19" y2="12" /><polyline points="12 5 19 12 12 19" /></svg>
                        </button>
                    </form>
                ) : (
                    <div className="vf-form">
                        {status === "approved" && (
                            <div className="vf-approved-msg">
                                <span><LuCircleCheck size={22} color="#34d399" /></span>
                                <div>
                                    <strong>You're verified!</strong>
                                    <p>You can publish rides and passengers see a verified badge on your profile.</p>
                                </div>
                            </div>
                        )}
                        {status === "pending" && (
                            <div className="vf-pending-msg">
                                <span><LuClock size={22} color="#fbbf24" /></span>
                                <div>
                                    <strong>Under Review</strong>
                                    <p>Your documents are being reviewed. You'll receive a notification once approved.</p>
                                </div>
                            </div>
                        )}

                        {/* Submitted / Approved Documents Viewer */}
                        <section className="vf-section">
                            <h3 className="vf-section-title">
                                <LuFileText size={16} />
                                {status === "approved" ? "Approved Documents" : "Submitted Documents"}
                            </h3>
                            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))", gap: "0.75rem" }}>
                                {verification?.drivingLicense?.url && (
                                    <div style={{ border: "1px solid rgba(255,255,255,0.09)", borderRadius: "0.8rem", background: "rgba(255,255,255,0.02)", padding: "0.75rem", display: "flex", flexDirection: "column", gap: "0.55rem" }}>
                                        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.4rem" }}>
                                            <strong style={{ fontSize: "0.82rem", color: "#fafafa" }}>Driving License</strong>
                                            <button
                                                type="button"
                                                className="vf-choose-btn"
                                                style={{ padding: "0.28rem 0.62rem", fontSize: "0.72rem" }}
                                                onClick={() => setPreviewDoc({
                                                    url: verification.drivingLicense.url,
                                                    title: "Driving License",
                                                    fileName: verification.drivingLicense.fileName || "",
                                                })}
                                            >
                                                <LuEye size={13} /> View
                                            </button>
                                        </div>
                                        <img
                                            src={getDocPreviewUrl(verification.drivingLicense.url, verification.drivingLicense.fileName, 1)}
                                            alt="Driving License"
                                            onClick={() => setPreviewDoc({
                                                url: verification.drivingLicense.url,
                                                title: "Driving License",
                                                fileName: verification.drivingLicense.fileName || "",
                                            })}
                                            style={{ width: "100%", height: "120px", objectFit: "cover", borderRadius: "0.5rem", cursor: "pointer", border: "1px solid rgba(255,255,255,0.08)" }}
                                        />
                                    </div>
                                )}

                                {(verification?.vehicles || []).map((v, idx) => {
                                    const vLabel = v.vehicle_id?.make
                                        ? `${v.vehicle_id.make} ${v.vehicle_id.model}`
                                        : `Vehicle ${idx + 1}`;
                                    const items = [
                                        v.rc?.url ? { title: `${vLabel} · RC`, url: v.rc.url, fileName: v.rc.fileName || "" } : null,
                                        v.photos?.front?.url ? { title: `${vLabel} · Front`, url: v.photos.front.url, fileName: "" } : null,
                                        v.photos?.side?.url ? { title: `${vLabel} · Side`, url: v.photos.side.url, fileName: "" } : null,
                                        v.photos?.rear?.url ? { title: `${vLabel} · Rear`, url: v.photos.rear.url, fileName: "" } : null,
                                    ].filter(Boolean);
                                    return items.map((doc) => (
                                        <div key={`${idx}-${doc.title}`} style={{ border: "1px solid rgba(255,255,255,0.09)", borderRadius: "0.8rem", background: "rgba(255,255,255,0.02)", padding: "0.75rem", display: "flex", flexDirection: "column", gap: "0.55rem" }}>
                                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "0.4rem" }}>
                                                <strong style={{ fontSize: "0.82rem", color: "#fafafa", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{doc.title}</strong>
                                                <button
                                                    type="button"
                                                    className="vf-choose-btn"
                                                    style={{ padding: "0.28rem 0.62rem", fontSize: "0.72rem", flexShrink: 0 }}
                                                    onClick={() => setPreviewDoc(doc)}
                                                >
                                                    <LuEye size={13} /> View
                                                </button>
                                            </div>
                                            <img
                                                src={getDocPreviewUrl(doc.url, doc.fileName, 1)}
                                                alt={doc.title}
                                                onClick={() => setPreviewDoc(doc)}
                                                style={{ width: "100%", height: "120px", objectFit: "cover", borderRadius: "0.5rem", cursor: "pointer", border: "1px solid rgba(255,255,255,0.08)" }}
                                            />
                                        </div>
                                    ));
                                })}
                            </div>
                        </section>

                        {infoSections}
                    </div>
                )}
            </div>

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

export default DriverVerification;
