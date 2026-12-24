import React, { useEffect, useRef, useState } from "react";

/**
 * CountUp — smooth ease-out KPI number roll-up.
 * Accepts either a raw number (`value={42}`, `prefix="₹"`, `decimals={1}`)
 * or a formatted string (`value="₹540"` / `"12.4 kg"`). Passes non-numeric
 * values (e.g. "—") straight through without flicker.
 */
const parseDisplay = (val, explicitPrefix, explicitSuffix, explicitDecimals) => {
    if (typeof val === "number" && Number.isFinite(val)) {
        return {
            num: val,
            prefix: explicitPrefix ?? "",
            suffix: explicitSuffix ?? "",
            decimals: explicitDecimals ?? (Number.isInteger(val) ? 0 : 1),
        };
    }
    if (typeof val === "string") {
        const m = val.match(/^([^\d-]*)([-]?\d[\d,]*(?:\.\d+)?)(.*)$/);
        if (m) {
            const cleaned = m[2].replace(/,/g, "");
            const num = Number(cleaned);
            if (Number.isFinite(num)) {
                const dec = explicitDecimals ?? (cleaned.includes(".") ? cleaned.split(".")[1].length : 0);
                return {
                    num,
                    prefix: explicitPrefix ?? m[1],
                    suffix: explicitSuffix ?? m[3],
                    decimals: dec,
                };
            }
        }
    }
    return null;
};

const CountUp = ({ value, prefix, suffix, decimals, duration = 620 }) => {
    const parsed = parseDisplay(value, prefix, suffix, decimals);
    const [display, setDisplay] = useState(parsed ? parsed.num : null);
    const prevRef = useRef(0);

    useEffect(() => {
        if (!parsed) return undefined;
        const target = parsed.num;
        const reduce = typeof window !== "undefined"
            && window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
        if (reduce || target === prevRef.current) {
            setDisplay(target);
            prevRef.current = target;
            return undefined;
        }
        const from = prevRef.current;
        const start = performance.now();
        let raf = 0;

        const step = (now) => {
            const t = Math.min(1, (now - start) / duration);
            const eased = 1 - Math.pow(1 - t, 3);
            setDisplay(from + (target - from) * eased);
            if (t < 1) {
                raf = requestAnimationFrame(step);
            } else {
                prevRef.current = target;
                setDisplay(target);
            }
        };
        raf = requestAnimationFrame(step);
        return () => cancelAnimationFrame(raf);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [parsed?.num, duration]);

    if (!parsed) return <>{value}</>;

    const numVal = display == null ? parsed.num : display;
    const formatted = parsed.decimals > 0
        ? numVal.toLocaleString("en-IN", { minimumFractionDigits: parsed.decimals, maximumFractionDigits: parsed.decimals })
        : Math.round(numVal).toLocaleString("en-IN");

    return <>{parsed.prefix}{formatted}{parsed.suffix}</>;
};

export default CountUp;
