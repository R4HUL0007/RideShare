import React, { useState } from "react";
import { LuTicket, LuShieldCheck, LuLock, LuCopy, LuCheck } from "react-icons/lu";
import "../styles/holographicOtp.css";

/**
 * HolographicOtpCard — 3D cursor-tilting obsidian metallic boarding pass
 * with pointer-following holographic foil sheen, ticket perforation notches,
 * and 3D flip-in OTP digit tiles.
 */
const HolographicOtpCard = ({
    code = "",
    title = "BOARDING PASS",
    subtitle = "Share only with your driver at pickup",
    statusLabel = "Live OTP",
    verified = false,
}) => {
    const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 50, active: false });
    const [copied, setCopied] = useState(false);

    const digits = String(code || "").split("");
    if (!digits.length) return null;

    const onMove = (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width;
        const py = (e.clientY - rect.top) / rect.height;
        setTilt({
            rx: -((py - 0.5) * 14),
            ry: (px - 0.5) * 16,
            mx: Math.round(px * 100),
            my: Math.round(py * 100),
            active: true,
        });
    };

    const onLeave = () => setTilt({ rx: 0, ry: 0, mx: 50, my: 50, active: false });

    const copyOtp = async () => {
        try {
            await navigator.clipboard.writeText(String(code));
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
        } catch { /* ignore */ }
    };

    return (
        <div className="hotp-stage" onMouseMove={onMove} onMouseLeave={onLeave}>
            <div
                className={`hotp-card${tilt.active ? " is-tilting" : ""}${verified ? " is-verified" : ""}`}
                style={{
                    "--mx": `${tilt.mx}%`,
                    "--my": `${tilt.my}%`,
                    transform: `perspective(950px) rotateX(${tilt.rx}deg) rotateY(${tilt.ry}deg)`,
                }}
            >
                {/* Holographic prism foil & specular spotlight */}
                <span className="hotp-foil" aria-hidden="true" />
                <span className="hotp-glare" aria-hidden="true" />

                {/* Top ticket header */}
                <div className="hotp-head">
                    <span className="hotp-brand">
                        <LuTicket size={14} />
                        <span>{title}</span>
                    </span>
                    <span className={`hotp-badge${verified ? " ok" : ""}`}>
                        {verified ? <LuShieldCheck size={12} /> : <span className="hotp-live-dot" />}
                        <span>{statusLabel}</span>
                    </span>
                </div>

                {/* Perforated ticket divider with side cutouts */}
                <div className="hotp-tear" aria-hidden="true">
                    <span className="hotp-notch left" />
                    <span className="hotp-dash" />
                    <span className="hotp-notch right" />
                </div>

                {/* 3D Flip-in OTP digit cells */}
                <div className="hotp-digits" aria-label={`Boarding OTP ${code}`}>
                    {digits.map((ch, idx) => (
                        <span
                            key={`${code}-${idx}`}
                            className="hotp-digit"
                            style={{ animationDelay: `${idx * 65}ms` }}
                        >
                            {ch}
                        </span>
                    ))}
                </div>

                {/* Footer */}
                <div className="hotp-foot">
                    <span className="hotp-note">
                        <LuLock size={11} />
                        <span>{subtitle}</span>
                    </span>
                    <button type="button" className="hotp-copy" onClick={copyOtp}>
                        {copied ? <LuCheck size={12} /> : <LuCopy size={12} />}
                        <span>{copied ? "Copied" : "Copy"}</span>
                    </button>
                </div>
            </div>
        </div>
    );
};

export default HolographicOtpCard;
