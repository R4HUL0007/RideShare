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
} from "react-icons/lu";
import { getMyVerification, submitVerification } from "../services/verificationService";
import axiosInstance from "../utils/axiosConfig";
import { API_BASE_URL, CLOUDINARY_CLOUD_NAME, CLOUDINARY_UPLOAD_PRESET } from "../utils/constants";
import "../styles/verification.css";

// Status → banner content. Drives the headline strip + pill.
const BANNER = {
    not_submitted: { title: "Verification Not Submitted", sub: "Submit your documents for review to get verified.", pill: "Pending Submission", pillCls: "vs-pending" },
    pending: { title: "Verification Under Review", sub: "Your documents are being reviewed by our team.", pill: "Pending Review", pillCls: "vs-pending" },
    approved: { title: "You're Verified", sub: "Passengers now see a verified badge on your profile.", pill: "Verified", pillCls: "vs-approved" },
    rejected: { title: "Verification Rejected", sub: "Please review the remarks below and resubmit.", pill: "Rejected", pillCls: "vs-rejected" },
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
    const [dlDrag, setDlDrag] = useState(false);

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

            // Pre-fill form from existing submission.
            if (v?.drivingLicense?.url) setDl({ url: v.drivingLicense.url, fileName: v.drivingLicense.fileName || "" });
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
        try {
            const result = await uploadFile(file);
            if (result) setDl(result);
        } catch { toast.error("Upload failed, please try again."); }
    };

    const handleDlUpload = (e) => processDlFile(e.target.files?.[0]);

    const handleVehicleDoc = async (vIdx, field, e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        if (file.size > 5 * 1024 * 1024) { toast.error("Max file size is 5 MB"); return; }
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
        } catch { toast.error("Upload failed."); }
    };

    const handleSubmit = async (e) => {
        e.preventDefault();
        if (!dl.url) { toast.error("Please upload your Driving License."); return; }
        const filledVehicles = vehicleDocs.filter((v) => v.rc?.url);
        if (filledVehicles.length === 0) { toast.error("Please upload at least one vehicle RC."); return; }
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
                        <p>{status === "rejected" && verification?.adminRemarks ? verification.adminRemarks : banner.sub}</p>
                    </div>
                    <span className={`vf-pill ${banner.pillCls}`}>{banner.pill}</span>
                </div>

                {canEdit ? (
                    <form className="vf-form" onSubmit={handleSubmit}>
                        {/* Driving License */}
                        <div className="vf-dl-card">
                            <div className="vf-dl-info">
                                <div className="vf-dl-head">
                                    <span className="vf-dl-icon"><LuFileText size={20} /></span>
                                    <div>
                                        <h3 className="vf-dl-title">Driving License</h3>
                                        <p className="vf-dl-desc">Valid, readable DL · JPG, PNG, or PDF up to 5 MB</p>
                                    </div>
                                </div>
                            </div>

                            <div className="vf-dl-upload">
                                {dl.url ? (
                                    <div className="vf-preview">
                                        {/\.(jpg|jpeg|png|webp)$/i.test(dl.url) ? (
                                            <img src={dl.url} alt="DL" className="vf-preview-img" />
                                        ) : (
                                            <a href={dl.url} target="_blank" rel="noopener noreferrer" className="vf-file-link"><LuFileText size={14} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />{dl.fileName || "View document"}</a>
                                        )}
                                        <button type="button" className="vf-remove-btn" onClick={() => setDl({ url: "", fileName: "" })}>Remove</button>
                                    </div>
                                ) : (
                                    <>
                                        <label
                                            className={`vf-dropzone${dlDrag ? " drag" : ""}`}
                                            onDragOver={(e) => { e.preventDefault(); setDlDrag(true); }}
                                            onDragLeave={() => setDlDrag(false)}
                                            onDrop={(e) => { e.preventDefault(); setDlDrag(false); processDlFile(e.dataTransfer.files?.[0]); }}
                                        >
                                            <span className="vf-dropzone-icon"><LuUpload size={28} /></span>
                                            <span className="vf-dropzone-title">Click to upload or drag &amp; drop</span>
                                            <span className="vf-dropzone-sub">JPG, PNG, PDF · Max 5 MB</span>
                                            <input type="file" accept="image/*,.pdf" onChange={handleDlUpload} className="vf-file-input" />
                                        </label>
                                        <label className="vf-choose-btn">
                                            <LuFileText size={14} />
                                            Choose File
                                            <input type="file" accept="image/*,.pdf" onChange={handleDlUpload} className="vf-file-input" />
                                        </label>
                                    </>
                                )}
                            </div>
                        </div>

                        {/* Vehicle documents OR add-vehicle notice */}
                        {noVehicles ? (
                            <div className="vf-notice">
                                <span className="vf-notice-icon"><LuCircleAlert size={18} /></span>
                                <span className="vf-notice-text">Add a vehicle first before submitting verification.</span>
                                <button type="button" className="vf-notice-btn" onClick={() => onNavigate?.("myVehicle")}>
                                    Go to My Vehicle <LuArrowRight size={14} />
                                </button>
                            </div>
                        ) : (
                            vehicleDocs.map((vd, i) => {
                                const vehicleInfo = vehicles.find((v) => String(v._id) === String(vd.vehicle_id));
                                return (
                                    <div key={vd.vehicle_id} className="vf-section">
                                        <h3 className="vf-section-title"><LuCar size={16} /> {vehicleInfo ? `${vehicleInfo.make} ${vehicleInfo.model}` : `Vehicle ${i + 1}`}</h3>

                                        <p className="vf-label">Registration Certificate (RC)</p>
                                        <div className="vf-upload-box">
                                            {vd.rc?.url ? (
                                                <div className="vf-preview">
                                                    {/\.(jpg|jpeg|png|webp)$/i.test(vd.rc.url) ? (
                                                        <img src={vd.rc.url} alt="RC" className="vf-preview-img" />
                                                    ) : (
                                                        <a href={vd.rc.url} target="_blank" rel="noopener noreferrer" className="vf-file-link"><LuFileText size={14} style={{ display: "inline", verticalAlign: "-2px", marginRight: 4 }} />{vd.rc.fileName || "View document"}</a>
                                                    )}
                                                    <button type="button" className="vf-remove-btn" onClick={() => {
                                                        const next = [...vehicleDocs]; next[i] = { ...next[i], rc: { url: "", fileName: "" } }; setVehicleDocs(next);
                                                    }}>Remove</button>
                                                </div>
                                            ) : (
                                                <label className="vf-upload-label">
                                                    <span>Upload RC (JPG, PNG, PDF — max 5MB)</span>
                                                    <input type="file" accept="image/*,.pdf" onChange={(e) => handleVehicleDoc(i, "rc", e)} className="vf-file-input" />
                                                </label>
                                            )}
                                        </div>

                                        <p className="vf-label" style={{ marginTop: "0.8rem" }}>Vehicle Photos</p>
                                        <div className="vf-photos-grid">
                                            {["front", "side", "rear"].map((angle) => (
                                                <div key={angle} className="vf-photo-slot">
                                                    <span className="vf-photo-label">{angle.charAt(0).toUpperCase() + angle.slice(1)}{angle === "rear" ? " (optional)" : ""}</span>
                                                    {vd.photos?.[angle] ? (
                                                        <div className="vf-preview">
                                                            <img src={vd.photos[angle]} alt={angle} className="vf-preview-img small" />
                                                            <button type="button" className="vf-remove-btn" onClick={() => {
                                                                const next = [...vehicleDocs]; next[i] = { ...next[i], photos: { ...next[i].photos, [angle]: "" } }; setVehicleDocs(next);
                                                            }}>✕</button>
                                                        </div>
                                                    ) : (
                                                        <label className="vf-upload-label small">
                                                            <span>Upload</span>
                                                            <input type="file" accept="image/*" onChange={(e) => handleVehicleDoc(i, angle, e)} className="vf-file-input" />
                                                        </label>
                                                    )}
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                );
                            })
                        )}

                        {infoSections}

                        {/* Submit bar */}
                        <button type="submit" className="vf-submit-bar" disabled={submitting || noVehicles}>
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
                        {infoSections}
                    </div>
                )}
            </div>
        </div>
    );
};

export default DriverVerification;
