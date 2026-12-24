import React, { useRef, useState } from "react";
import {
    LuUpload,
    LuFileText,
    LuCircleCheck,
    LuX,
    LuRefreshCw,
    LuEye,
} from "react-icons/lu";
import DocPreviewModal from "./DocPreviewModal";
import { getDocPreviewUrl, isCloudinaryImagePdf } from "../utils/docUrl";
import "../styles/glassFolder.css";

/**
 * GlassFolderUpload — single 3D smoked-glass interactive folder for file uploads,
 * inspired by 21st.dev glass-folder-cards, with pointer-reactive 3D tilt,
 * fanning inner sheets on hover/drag, drop-in + orbital scan animation during
 * upload, and a peeking document preview once uploaded.
 */
const GlassFolderUpload = ({
    label = "Drop document here",
    sublabel = "JPG, PNG, PDF · Max 5 MB",
    accept = "image/*,.pdf",
    fileUrl = "",
    fileName = "",
    uploading = false,
    disabled = false,
    compact = false,
    onFile,
    onRemove,
}) => {
    const inputRef = useRef(null);
    const [dragOver, setDragOver] = useState(false);
    const [tilt, setTilt] = useState({ rx: 0, ry: 0 });
    const [justDropped, setJustDropped] = useState(false);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [thumbBroken, setThumbBroken] = useState(false);

    const hasFile = Boolean(fileUrl);
    const canShowThumb = Boolean(
        hasFile &&
        !thumbBroken &&
        (/\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(fileUrl) || isCloudinaryImagePdf(fileUrl, fileName))
    );
    const thumbSrc = canShowThumb ? getDocPreviewUrl(fileUrl, fileName, 1) : "";

    const triggerPick = () => {
        if (disabled || uploading) return;
        inputRef.current?.click();
    };

    const handleSelected = (file) => {
        if (!file || disabled || uploading) return;
        setJustDropped(true);
        setTimeout(() => setJustDropped(false), 700);
        onFile?.(file);
    };

    const onInputChange = (e) => {
        const f = e.target.files?.[0];
        e.target.value = "";
        handleSelected(f);
    };

    const onMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width - 0.5;
        const py = (e.clientY - rect.top) / rect.height - 0.5;
        setTilt({ rx: -(py * 10), ry: px * 12 });
    };

    const onLeave = () => setTilt({ rx: 0, ry: 0 });

    const stateClass = [
        "gf-stage",
        compact ? "gf-compact" : "",
        dragOver ? "is-drag" : "",
        uploading ? "is-uploading" : "",
        hasFile ? "is-filled" : "",
        justDropped ? "is-dropping" : "",
    ]
        .filter(Boolean)
        .join(" ");

    return (
        <div
            className={stateClass}
            onMouseMove={onMove}
            onMouseLeave={onLeave}
            onDragOver={(e) => {
                e.preventDefault();
                if (!disabled && !uploading) setDragOver(true);
            }}
            onDragLeave={() => setDragOver(false)}
            onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                handleSelected(e.dataTransfer.files?.[0]);
            }}
        >
            <input
                ref={inputRef}
                type="file"
                accept={accept}
                onChange={onInputChange}
                className="gf-hidden-input"
                tabIndex={-1}
            />

            <div
                className="gf-folder"
                role="button"
                tabIndex={0}
                aria-label={hasFile ? `${label} uploaded. Click to replace.` : label}
                onClick={triggerPick}
                onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        triggerPick();
                    }
                }}
                style={{
                    transform: `perspective(900px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                }}
            >
                {/* Ambient aura behind folder */}
                <span className="gf-aura" aria-hidden="true" />

                {/* Folder back plate + tab */}
                <div className="gf-back" aria-hidden="true">
                    <span className="gf-tab" />
                </div>

                {/* Fanning inner glass sheets */}
                <div className="gf-sheets" aria-hidden="true">
                    <div className="gf-sheet gf-sheet-1" />
                    <div className="gf-sheet gf-sheet-2" />
                    <div className="gf-sheet gf-sheet-3">
                        {canShowThumb ? (
                            <img src={thumbSrc} alt="" className="gf-sheet-thumb" onError={() => setThumbBroken(true)} />
                        ) : hasFile ? (
                            <div className="gf-sheet-doc">
                                <LuFileText size={22} />
                                <span>{fileName || "Document"}</span>
                            </div>
                        ) : (
                            <div className="gf-sheet-lines">
                                <span />
                                <span />
                                <span />
                            </div>
                        )}
                    </div>
                </div>

                {/* Dropping document animation while uploading */}
                {uploading && (
                    <div className="gf-drop-flyer" aria-hidden="true">
                        <LuFileText size={20} />
                    </div>
                )}

                {/* Frosted smoked-glass front flap */}
                <div className="gf-front">
                    {uploading && <span className="gf-scan-beam" aria-hidden="true" />}

                    <div className="gf-front-top">
                        <span className={`gf-badge ${uploading ? "uploading" : hasFile ? "done" : ""}`}>
                            {uploading ? (
                                <span className="gf-spinner" />
                            ) : hasFile ? (
                                <LuCircleCheck size={14} />
                            ) : (
                                <LuUpload size={14} />
                            )}
                        </span>
                        <span className="gf-status-pill">
                            {uploading ? "Uploading…" : hasFile ? "Uploaded" : dragOver ? "Drop file" : "Click or drop"}
                        </span>
                    </div>

                    <div className="gf-front-meta">
                        <strong className="gf-label">
                            {hasFile ? (fileName || label) : label}
                        </strong>
                        <span className="gf-sub">
                            {uploading ? "Encrypting & saving to cloud" : sublabel}
                        </span>
                    </div>

                    {uploading && (
                        <div className="gf-progress-track" aria-hidden="true">
                            <span className="gf-progress-bar" />
                        </div>
                    )}
                </div>
            </div>

            {/* Clean action bar below the folder when a file is attached */}
            {hasFile && !uploading && (
                <div className="gf-actions">
                    <button type="button" className="gf-act-btn" onClick={triggerPick}>
                        <LuRefreshCw size={13} /> Replace
                    </button>
                    <button type="button" className="gf-act-btn" onClick={() => setPreviewOpen(true)}>
                        <LuEye size={13} /> View
                    </button>
                    {onRemove && (
                        <button type="button" className="gf-act-btn danger" onClick={onRemove}>
                            <LuX size={13} /> Remove
                        </button>
                    )}
                </div>
            )}

            {previewOpen && hasFile && (
                <DocPreviewModal
                    url={fileUrl}
                    title={label}
                    fileName={fileName}
                    onClose={() => setPreviewOpen(false)}
                />
            )}
        </div>
    );
};

export default GlassFolderUpload;
