import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
    LuX,
    LuExternalLink,
    LuChevronLeft,
    LuChevronRight,
    LuFileText,
    LuCircleAlert,
} from "react-icons/lu";
import {
    getDocPreviewUrl,
    getSafeOpenUrl,
    isCloudinaryImagePdf,
    isCloudinaryRawPdf,
} from "../utils/docUrl";

/**
 * Full-screen dark lightbox modal for viewing uploaded verification documents
 * (images & multi-page Cloudinary PDFs) without hitting broken 401 PDF links.
 */
const DocPreviewModal = ({ url, title = "Document", fileName = "", onClose }) => {
    const [page, setPage] = useState(1);
    const [imgError, setImgError] = useState(false);
    const [hasNextPage, setHasNextPage] = useState(true);

    const isMultiPagePdf = isCloudinaryImagePdf(url, fileName);
    const isRawPdf = isCloudinaryRawPdf(url, fileName);
    const previewSrc = getDocPreviewUrl(url, fileName, page);
    const openSrc = getSafeOpenUrl(url, fileName);

    useEffect(() => {
        setPage(1);
        setImgError(false);
        setHasNextPage(true);
    }, [url]);

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === "Escape") onClose?.();
        };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [onClose]);

    if (!url) return null;

    const goPage = (next) => {
        if (next < 1) return;
        setImgError(false);
        setPage(next);
    };

    return createPortal(
        <div
            onMouseDown={(e) => { if (e.target === e.currentTarget) onClose?.(); }}
            style={{
                position: "fixed",
                inset: 0,
                zIndex: 10040,
                background: "rgba(5, 5, 8, 0.86)",
                backdropFilter: "blur(14px)",
                WebkitBackdropFilter: "blur(14px)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                padding: "1rem",
            }}
            role="dialog"
            aria-modal="true"
            aria-label={title}
        >
            <div
                style={{
                    width: "min(920px, 100%)",
                    maxHeight: "90vh",
                    display: "flex",
                    flexDirection: "column",
                    borderRadius: "16px",
                    background: "#111114",
                    border: "1px solid rgba(255,255,255,0.12)",
                    boxShadow: "0 28px 64px rgba(0,0,0,0.85)",
                    overflow: "hidden",
                }}
            >
                {/* Header */}
                <div
                    style={{
                        display: "flex",
                        alignItems: "center",
                        gap: "0.65rem",
                        padding: "0.85rem 1rem",
                        borderBottom: "1px solid rgba(255,255,255,0.08)",
                    }}
                >
                    <LuFileText size={17} style={{ color: "#a1a1aa", flexShrink: 0 }} />
                    <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: "0.9rem", fontWeight: 700, color: "#fafafa", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {title}
                        </div>
                        {fileName && (
                            <div style={{ fontSize: "0.72rem", color: "#9ca3af", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                                {fileName}
                            </div>
                        )}
                    </div>

                    {isMultiPagePdf && (
                        <div style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem", background: "rgba(255,255,255,0.05)", border: "1px solid rgba(255,255,255,0.1)", borderRadius: "999px", padding: "0.18rem 0.35rem" }}>
                            <button
                                type="button"
                                onClick={() => goPage(page - 1)}
                                disabled={page <= 1}
                                style={{ background: "transparent", border: 0, color: page <= 1 ? "#52525b" : "#e4e4e7", cursor: page <= 1 ? "not-allowed" : "pointer", display: "inline-flex", padding: "0.15rem" }}
                                aria-label="Previous page"
                            >
                                <LuChevronLeft size={15} />
                            </button>
                            <span style={{ fontSize: "0.72rem", fontWeight: 600, color: "#e4e4e7", padding: "0 0.25rem" }}>
                                Page {page}
                            </span>
                            <button
                                type="button"
                                onClick={() => goPage(page + 1)}
                                disabled={!hasNextPage}
                                style={{ background: "transparent", border: 0, color: !hasNextPage ? "#52525b" : "#e4e4e7", cursor: !hasNextPage ? "not-allowed" : "pointer", display: "inline-flex", padding: "0.15rem" }}
                                aria-label="Next page"
                            >
                                <LuChevronRight size={15} />
                            </button>
                        </div>
                    )}

                    <a
                        href={openSrc}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "0.35rem",
                            padding: "0.36rem 0.72rem",
                            borderRadius: "8px",
                            border: "1px solid rgba(255,255,255,0.12)",
                            background: "rgba(255,255,255,0.05)",
                            color: "#e4e4e7",
                            fontSize: "0.75rem",
                            fontWeight: 600,
                            textDecoration: "none",
                        }}
                    >
                        <LuExternalLink size={13} /> Open
                    </a>

                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close preview"
                        style={{
                            width: 32,
                            height: 32,
                            borderRadius: "8px",
                            border: "1px solid rgba(255,255,255,0.1)",
                            background: "rgba(255,255,255,0.05)",
                            color: "#e4e4e7",
                            display: "inline-flex",
                            alignItems: "center",
                            justifyContent: "center",
                            cursor: "pointer",
                        }}
                    >
                        <LuX size={16} />
                    </button>
                </div>

                {/* Body */}
                <div
                    style={{
                        flex: 1,
                        overflow: "auto",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        padding: "1rem",
                        background: "#0a0a0c",
                        minHeight: "340px",
                    }}
                >
                    {isRawPdf ? (
                        <iframe
                            src={openSrc}
                            title={title}
                            style={{ width: "100%", height: "72vh", border: 0, borderRadius: "8px", background: "#fff" }}
                        />
                    ) : imgError ? (
                        <div style={{ textAlign: "center", color: "#a1a1aa", padding: "2rem 1rem", maxWidth: "380px" }}>
                            <LuCircleAlert size={32} style={{ color: "#fbbf24", marginBottom: "0.6rem" }} />
                            <div style={{ fontSize: "0.9rem", fontWeight: 700, color: "#fafafa", marginBottom: "0.3rem" }}>
                                {page > 1 ? "No more pages in this document" : "Could not preview this file"}
                            </div>
                            <p style={{ fontSize: "0.78rem", margin: "0 0 1rem" }}>
                                {page > 1
                                    ? "You've reached the end of the PDF."
                                    : "Try opening the document directly or re-uploading as JPG/PNG."}
                            </p>
                            {page > 1 ? (
                                <button
                                    type="button"
                                    onClick={() => { setHasNextPage(false); goPage(page - 1); }}
                                    style={{ padding: "0.45rem 0.9rem", borderRadius: "8px", border: "1px solid rgba(255,255,255,0.15)", background: "rgba(255,255,255,0.08)", color: "#fafafa", fontSize: "0.8rem", fontWeight: 600, cursor: "pointer" }}
                                >
                                    Back to Page {page - 1}
                                </button>
                            ) : (
                                <a
                                    href={openSrc}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem", padding: "0.45rem 0.9rem", borderRadius: "8px", background: "#fafafa", color: "#09090b", fontSize: "0.8rem", fontWeight: 700, textDecoration: "none" }}
                                >
                                    <LuExternalLink size={14} /> Open in new tab
                                </a>
                            )}
                        </div>
                    ) : (
                        <img
                            src={previewSrc}
                            alt={title}
                            onError={() => {
                                if (isMultiPagePdf && page > 1) setHasNextPage(false);
                                setImgError(true);
                            }}
                            style={{
                                maxWidth: "100%",
                                maxHeight: "74vh",
                                objectFit: "contain",
                                borderRadius: "10px",
                                boxShadow: "0 12px 36px rgba(0,0,0,0.6)",
                            }}
                        />
                    )}
                </div>
            </div>
        </div>,
        document.body
    );
};

export default DocPreviewModal;
