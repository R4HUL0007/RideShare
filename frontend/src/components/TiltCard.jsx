import React, { useRef } from "react";

/**
 * TiltCard — tactile, GPU-accelerated 3D perspective tilt + cursor-tracking
 * specular sheen. Zero external deps; automatically no-ops on touch devices
 * and when `prefers-reduced-motion: reduce` is enabled.
 */
const TiltCard = ({
    as: Tag = "div",
    className = "",
    maxTilt = 5,
    style,
    children,
    onMouseMove,
    onMouseLeave,
    ...rest
}) => {
    const ref = useRef(null);

    const handleMove = (e) => {
        onMouseMove?.(e);
        const el = ref.current;
        if (!el) return;
        if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
        if (window.matchMedia?.("(pointer: coarse)").matches) return;

        const rect = el.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width;   // 0..1
        const y = (e.clientY - rect.top) / rect.height;   // 0..1
        const rx = (0.5 - y) * (maxTilt * 2);
        const ry = (x - 0.5) * (maxTilt * 2);

        el.style.setProperty("--mx", `${(x * 100).toFixed(1)}%`);
        el.style.setProperty("--my", `${(y * 100).toFixed(1)}%`);
        el.style.transform = `perspective(900px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-3px)`;
    };

    const handleLeave = (e) => {
        onMouseLeave?.(e);
        const el = ref.current;
        if (!el) return;
        el.style.transform = "";
    };

    return (
        <Tag
            ref={ref}
            className={`rs-tilt ${className}`.trim()}
            style={style}
            onMouseMove={handleMove}
            onMouseLeave={handleLeave}
            {...rest}
        >
            <span className="rs-tilt-glare" aria-hidden="true" />
            {children}
        </Tag>
    );
};

export default TiltCard;
