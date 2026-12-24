import React from "react";
import brandLogo from "../assets/images/RidexShare.svg";

/**
 * PageLoader — sleek obsidian branded loading state used for lazy-loaded
 * routes and initial auth hydration (replaces blank black screens).
 */
const PageLoader = ({ label = "Loading RidexShare…" }) => (
    <div className="rs-loader-wrap" role="status" aria-live="polite" aria-busy="true">
        <div className="rs-top-progress" aria-hidden="true" />
        <div className="rs-loader-orb">
            <span className="rs-loader-aura" aria-hidden="true" />
            <span className="rs-loader-ring" aria-hidden="true" />
            <span className="rs-loader-ring inner" aria-hidden="true" />
            <span className="rs-loader-ring gyro" aria-hidden="true" />
            <img src={brandLogo} alt="" className="rs-loader-logo" />
        </div>
        <span className="rs-loader-text">{label}</span>
    </div>
);

export default PageLoader;
