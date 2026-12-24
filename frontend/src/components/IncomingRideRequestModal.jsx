import { useEffect, useState, useCallback, useRef } from "react";
import { toast } from "react-toastify";
import { getSocket, joinChat } from "../utils/socket";
import { acceptPersonalRide, declinePersonalRide, incomingPersonalRides } from "../services/personalRideService";
import "../styles/incomingRequest.css";

// Normalize a server request doc into the compact popup shape.
const toCard = (r) => ({
    id: String(r._id),
    pickup: r.pickup?.address,
    destination: r.destination?.address,
    distanceKm: r.distanceKm,
    fare: r.estimatedFare,
    vehicleType: r.vehicleType,
});

// How long an incoming-request card stays on screen before it auto-dismisses
// (the request also expires server-side). Uber shows a similar short window.
const AUTO_DISMISS_MS = 30000;

/**
 * Uber-style incoming ride-request popup. Mounted globally (Dashboard) so a
 * driver sees new on-demand requests no matter which page they're on. Listens
 * for the "ride_request_broadcast" socket event (emitted only to eligible,
 * verified, online drivers) and lets them Accept or Ignore right there.
 */
export default function IncomingRideRequestModal({ user, onNavigate, activeTab }) {
    const [queue, setQueue] = useState([]); // [{ id, pickup, destination, distanceKm, fare, vehicleType }]
    const [busy, setBusy] = useState(false);
    const [secsLeft, setSecsLeft] = useState(Math.round(AUTO_DISMISS_MS / 1000));
    const userId = user?.id || user?._id;
    const timerRef = useRef(null);

    // Always-on listener for broadcast requests.
    useEffect(() => {
        if (!userId) return undefined;
        joinChat(userId);
        const socket = getSocket();
        const onBroadcast = (p) => {
            if (!p?.id) return;
            setQueue((q) => (q.some((r) => r.id === p.id) ? q : [...q, p]));
        };
        // Uber-style: once a request is accepted by another driver (or cancelled/
        // expired), drop it from this driver's popup so they can't act on a dead
        // request.
        const onClosed = (p) => {
            if (!p?.id) return;
            setQueue((q) => q.filter((r) => r.id !== p.id));
        };
        socket.on("ride_request_broadcast", onBroadcast);
        socket.on("ride_request_closed", onClosed);

        // Surface still-open requests that were broadcast while this driver was
        // offline / had the app closed — they see them the moment they return.
        incomingPersonalRides()
            .then(({ data }) => {
                const items = Array.isArray(data) ? data : [];
                if (!items.length) return;
                setQueue((q) => {
                    const seen = new Set(q.map((r) => r.id));
                    return [...q, ...items.map(toCard).filter((r) => r.id && !seen.has(r.id))];
                });
            })
            .catch(() => { /* non-driver or none open */ });

        return () => {
            socket.off("ride_request_broadcast", onBroadcast);
            socket.off("ride_request_closed", onClosed);
        };
    }, [userId]);

    const current = queue[0] || null;

    // Auto-dismiss the visible request after the window elapses + live countdown ring.
    useEffect(() => {
        if (!current) return undefined;
        const totalSec = Math.round(AUTO_DISMISS_MS / 1000);
        setSecsLeft(totalSec);
        const tick = setInterval(() => {
            setSecsLeft((s) => (s > 1 ? s - 1 : 0));
        }, 1000);
        timerRef.current = setTimeout(() => setQueue((q) => q.slice(1)), AUTO_DISMISS_MS);
        return () => {
            clearInterval(tick);
            clearTimeout(timerRef.current);
        };
    }, [current?.id]);

    const dismiss = useCallback(() => setQueue((q) => q.slice(1)), []);

    const accept = async () => {
        if (!current || busy) return;
        setBusy(true);
        try {
            await acceptPersonalRide(current.id);
            toast.success("Ride accepted — head to the pickup!");
            setQueue([]); // driver now has an active ride; clear the rest
            onNavigate?.("driveRequests");
        } catch (e) {
            toast.error(e.response?.data?.message || "Couldn't accept — it may already be taken.");
            dismiss();
        } finally { setBusy(false); }
    };

    const ignore = async () => {
        if (!current) return;
        const id = current.id;
        dismiss();
        try { await declinePersonalRide(id); } catch { /* ignore */ }
    };

    // Don't cover the Drive & Earn page — the incoming list already lives there.
    if (!current || activeTab === "driveRequests") return null;

    const youEarn = Math.round((current.fare || 0) * 0.9);
    const ringCircumference = 2 * Math.PI * 14;
    const ringOffset = ringCircumference * (1 - secsLeft / Math.round(AUTO_DISMISS_MS / 1000));

    return (
        <div className="irq-overlay" role="dialog" aria-label="New ride request">
            <div className="irq-card" key={current.id}>
                <div className="irq-head">
                    <span className="irq-pulse" />
                    <span className="irq-title">New ride request</span>
                    {queue.length > 1 && <span className="irq-more">+{queue.length - 1} more</span>}
                    <div className="irq-ring-wrap" aria-label={`${secsLeft} seconds remaining`}>
                        <svg className="irq-ring-svg" viewBox="0 0 34 34" aria-hidden="true">
                            <circle className="irq-ring-bg" cx="17" cy="17" r="14" />
                            <circle
                                className="irq-ring-fg"
                                cx="17"
                                cy="17"
                                r="14"
                                strokeDasharray={ringCircumference}
                                strokeDashoffset={ringOffset}
                            />
                        </svg>
                        <span className="irq-ring-num">{secsLeft}</span>
                    </div>
                </div>

                <div className="irq-fare-row">
                    <div className="irq-fare-main">₹{current.fare}<span>rider pays</span></div>
                    <div className="irq-fare-earn">₹{youEarn}<span>you earn</span></div>
                </div>

                <div className="irq-route">
                    <div className="irq-line"><span className="irq-dot pickup" /><span className="irq-addr">{current.pickup || "Pickup"}</span></div>
                    <div className="irq-conn" />
                    <div className="irq-line"><span className="irq-dot drop" /><span className="irq-addr">{current.destination || "Destination"}</span></div>
                </div>

                <div className="irq-meta">
                    <span className="irq-meta-chip">
                        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 17H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-1" /><polygon points="12 15 17 21 7 21 12 15" /></svg>
                        {current.vehicleType}
                    </span>
                    {current.distanceKm != null && (
                        <span className="irq-meta-chip">
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
                            {current.distanceKm} km
                        </span>
                    )}
                </div>

                <div className="irq-actions">
                    <button className="irq-btn ignore" onClick={ignore} disabled={busy}>Ignore</button>
                    <button className="irq-btn accept" onClick={accept} disabled={busy}>{busy ? "Accepting…" : "Accept"}</button>
                </div>
            </div>
        </div>
    );
}
