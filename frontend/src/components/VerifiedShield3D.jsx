import React from "react";
import { LuShieldCheck, LuCheck, LuSparkles } from "react-icons/lu";
import "../styles/verifiedShield3D.css";

/**
 * VerifiedShield3D — 3D rotating holographic Driver Verified Shield Medal.
 *   variant="hero"  — full obsidian verified showcase card (DriverVerification approved screen)
 *   variant="badge" — compact 3D spinning medal chip (ProfilePage hero)
 */
const VerifiedShield3D = ({ variant = "hero", verifiedAt = null }) => {
    if (variant === "badge") {
        return (
            <span className="vs3d-chip" title="Verified RidexShare Driver">
                <span className="vs3d-mini-stage" aria-hidden="true">
                    <span className="vs3d-mini-medal">
                        <LuShieldCheck size={13} />
                    </span>
                </span>
                <span>Verified Driver</span>
            </span>
        );
    }

    const fmtDate = verifiedAt
        ? new Date(verifiedAt).toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
        : null;

    return (
        <section className="vs3d-hero">
            <div className="vs3d-stage" aria-hidden="true">
                <span className="vs3d-aura" />
                <span className="vs3d-orbit-ring" />
                <span className="vs3d-spark s1"><LuSparkles size={11} /></span>
                <span className="vs3d-spark s2"><LuSparkles size={9} /></span>

                <div className="vs3d-coin">
                    <div className="vs3d-face vs3d-front">
                        <span className="vs3d-sheen" />
                        <LuShieldCheck size={36} strokeWidth={1.8} />
                    </div>
                    <div className="vs3d-face vs3d-back">
                        <LuCheck size={34} strokeWidth={2.4} />
                    </div>
                </div>
            </div>

            <div className="vs3d-body">
                <div className="vs3d-kicker">
                    <span className="vs3d-dot" />
                    <span>VERIFIED CAMPUS DRIVER{fmtDate ? ` · SINCE ${fmtDate.toUpperCase()}` : ""}</span>
                </div>
                <h2 className="vs3d-title">You&apos;re verified to drive</h2>
                <p className="vs3d-sub">
                    Passengers see your verified badge across rides, and you can publish shared routes or accept personal ride requests.
                </p>
                <div className="vs3d-perks">
                    <span><LuCheck size={12} /> Offer Rides</span>
                    <span><LuCheck size={12} /> Drive &amp; Earn</span>
                    <span><LuCheck size={12} /> Verified Profile Badge</span>
                </div>
            </div>
        </section>
    );
};

export default VerifiedShield3D;
