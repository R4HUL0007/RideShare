import React, { useEffect, useRef, useState } from "react";
import { toast } from "react-toastify";
import {
    LuZap, LuMapPin, LuClock, LuMenu, LuBike, LuCar, LuShieldCheck,
    LuSmartphone, LuMessageSquare, LuPhone, LuShieldAlert, LuBanknote,
} from "react-icons/lu";
import MapsProvider from "./maps/MapsProvider";
import LocationSearchBox from "./maps/LocationSearchBox";
import CurrentLocationButton from "./maps/CurrentLocationButton";
import LiveRideMap from "./maps/LiveRideMap";
import PhoneVerifyBanner from "./PhoneVerifyBanner";
import HolographicOtpCard from "./HolographicOtpCard";
import usePhoneGate from "../utils/usePhoneGate";
import {
    estimatePersonalRide, createPersonalRide, myActivePersonalRide,
    cancelPersonalRide, payPersonalRide, personalRideStats,
} from "../services/personalRideService";
import { getSocket } from "../utils/socket";
import "../styles/rideRequest.css";

const hasCoords = (c) => c && typeof c.lat === "number" && typeof c.lng === "number";
const initials = (n = "") => n.split(" ").map((p) => p[0]).filter(Boolean).slice(0, 2).join("").toUpperCase() || "D";

const MotoIcon = <LuBike size={20} />;
const AutoIcon = <LuZap size={20} />;
const CarIcon = <LuCar size={20} />;
const ICONS = { Bike: MotoIcon, Auto: AutoIcon, Car: CarIcon };
const CAP = { Bike: "1 seat", Auto: "3 seats", Car: "4 seats" };

const PersonalRideInner = ({ onOpenSidebar, onNavigate }) => {
    const [form, setForm] = useState({ source: "", sourceCoords: null, destination: "", destinationCoords: null, vehicleType: "Car", notes: "" });
    const [estimate, setEstimate] = useState(null);
    const [stats, setStats] = useState(null);
    const [busy, setBusy] = useState(false);
    const [paying, setPaying] = useState(false);
    const [active, setActive] = useState(null);
    const [driverLoc, setDriverLoc] = useState(null);
    const [searchSecs, setSearchSecs] = useState(0);
    const activeId = active?._id;
    const pollRef = useRef(null);

    // Phone-verification gate — disables the "Request Ride" button when enforced
    // and the user hasn't verified their phone (backend still enforces too).
    const { blocked: phoneBlocked } = usePhoneGate();

    const setF = (k, v) => setForm((f) => ({ ...f, [k]: v }));

    // Fill the pickup from the device's current location (reverse-geocoded).
    const useCurrentLocationForPickup = ({ coords, address }) => {
        setForm((f) => ({ ...f, source: address || f.source, sourceCoords: coords }));
    };

    // Load any in-progress ride on mount.
    useEffect(() => {
        let on = true;
        myActivePersonalRide().then(({ data }) => { if (on && data) setActive(data); }).catch(() => {});
        return () => { on = false; };
    }, []);

    // Prefill pickup/drop handed over from Find Rides ("no rides → Request a
    // ride"), so the user doesn't re-enter what they already typed.
    useEffect(() => {
        try {
            const raw = localStorage.getItem("rs_request_prefill");
            if (!raw) return;
            localStorage.removeItem("rs_request_prefill");
            const p = JSON.parse(raw);
            if (p.ts && Date.now() - p.ts > 5 * 60 * 1000) return;
            const okCoords = (c) => c && Number.isFinite(c.lat) && Number.isFinite(c.lng);
            setForm((f) => ({
                ...f,
                source: p.source || f.source,
                sourceCoords: okCoords(p.sourceCoords) ? p.sourceCoords : f.sourceCoords,
                destination: p.destination || f.destination,
                destinationCoords: okCoords(p.destinationCoords) ? p.destinationCoords : f.destinationCoords,
            }));
        } catch { /* ignore */ }
    }, []);

    // Live availability stats for the header + nearby-drivers panel.
    useEffect(() => {
        let on = true;
        const load = () => personalRideStats().then(({ data }) => { if (on) setStats(data); }).catch(() => {});
        load();
        const t = setInterval(load, 20000);
        return () => { on = false; clearInterval(t); };
    }, []);

    // Poll the active ride for live status transitions.
    useEffect(() => {
        if (!activeId) return;
        const poll = async () => {
            try {
                const { data } = await myActivePersonalRide();
                setActive((prev) => {
                    // myActive excludes PAYMENT_RECEIVED — keep the success screen
                    // showing instead of snapping back to the booking form.
                    if (!data) return prev && prev.status === "PAYMENT_RECEIVED" ? prev : null;
                    return data;
                });
                // Fallback driver position from the polled doc (covers a missed
                // socket frame / reconnect — the socket is the fast path).
                const dl = data?.tracking?.driverLocation;
                if (dl && Number.isFinite(dl.lat) && Number.isFinite(dl.lng)) setDriverLoc({ lat: dl.lat, lng: dl.lng });
            } catch { /* ignore */ }
        };
        pollRef.current = setInterval(poll, 4000);
        poll();
        return () => clearInterval(pollRef.current);
    }, [activeId]);

    // Live driver position over Socket.io (fast path) for the active ride.
    useEffect(() => {
        if (!activeId) return;
        const socket = getSocket();
        const onLoc = (p) => {
            if (String(p?.id) !== String(activeId)) return;
            if (Number.isFinite(p.lat) && Number.isFinite(p.lng)) setDriverLoc({ lat: p.lat, lng: p.lng });
        };
        socket.on("driver_location", onLoc);
        return () => socket.off("driver_location", onLoc);
    }, [activeId]);

    // Live elapsed timer while searching for a nearby driver
    useEffect(() => {
        if (active?.status !== "SEARCHING") { setSearchSecs(0); return undefined; }
        const started = active?.createdAt ? new Date(active.createdAt).getTime() : Date.now();
        const tick = () => setSearchSecs(Math.max(0, Math.floor((Date.now() - started) / 1000)));
        tick();
        const id = setInterval(tick, 1000);
        return () => clearInterval(id);
    }, [active?.status, active?.createdAt]);

    // Fetch fare estimate once both coords are set.
    const bothCoords = hasCoords(form.sourceCoords) && hasCoords(form.destinationCoords);
    useEffect(() => {
        if (!bothCoords) { setEstimate(null); return; }
        let on = true;
        estimatePersonalRide(form.sourceCoords, form.destinationCoords)
            .then(({ data }) => { if (on) setEstimate(data); }).catch(() => {});
        return () => { on = false; };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [form.sourceCoords?.lat, form.sourceCoords?.lng, form.destinationCoords?.lat, form.destinationCoords?.lng]);

    const fareFor = (vt) => estimate?.options?.find((o) => o.vehicleType === vt)?.fare ?? null;
    const selectedFare = fareFor(form.vehicleType);

    const submit = async () => {
        if (!form.destination.trim()) { toast.info("Where do you want to go?"); return; }
        if (!bothCoords) { toast.info("Pick your pickup and drop on the map suggestions."); return; }
        setBusy(true);
        try {
            const { data } = await createPersonalRide({
                pickup: { address: form.source || "My location", ...form.sourceCoords },
                destination: { address: form.destination, ...form.destinationCoords },
                vehicleType: form.vehicleType,
                notes: form.notes,
            });
            setActive(data.request);
            toast.success(data.broadcastTo ? `Finding you a driver… ${data.broadcastTo} nearby alerted.` : "Request sent. Looking for nearby drivers…");
        } catch (e) {
            if (e.response?.status === 409 && e.response.data?.request) { setActive(e.response.data.request); }
            else if (e.response?.data?.code === "PHONE_VERIFICATION_REQUIRED") {
                toast.info("📱 Please verify your phone number to request a ride.", { autoClose: 5000 });
                // Give the toast a moment to be seen before switching to Profile.
                setTimeout(() => onNavigate?.("profile"), 1400);
            }
            else toast.error(e.response?.data?.message || "Couldn't request the ride.");
        } finally { setBusy(false); }
    };

    const cancel = async () => {
        if (!activeId) return;
        try {
            await cancelPersonalRide(activeId, "");
            setActive(null);
            setDriverLoc(null);
            setForm((f) => ({ ...f, notes: "" }));
        } catch (e) {
            toast.error(e.response?.data?.message || "This ride can no longer be cancelled.");
        }
    };

    const pay = async () => {
        if (!activeId) return;
        setPaying(true);
        try {
            const { data } = await payPersonalRide(activeId);
            setActive(data);
            toast.success("Payment successful. Thanks for riding with RidexShare!");
        } catch (e) {
            toast.error(e.response?.data?.message || "Payment failed.");
        } finally { setPaying(false); }
    };

    // Settle the on-demand fare in cash (paid in person to the driver).
    const payCash = async () => {
        if (!activeId) return;
        const amount = active?.finalFare;
        setPaying(true);
        try {
            const { data } = await payPersonalRide(activeId, { method: "cash" });
            setActive(data);
            toast.success(`Please pay ₹${amount} to your driver in cash.`);
        } catch (e) {
            toast.error(e.response?.data?.message || "Couldn't mark cash payment.");
        } finally { setPaying(false); }
    };

    const reset = () => { setActive(null); setDriverLoc(null); setForm({ source: "", sourceCoords: null, destination: "", destinationCoords: null, vehicleType: "Car", notes: "" }); setEstimate(null); };

    // Map source/dest (live ride uses the stored ride; idle uses the form).
    const mapSrc = active ? active.pickup : form.sourceCoords;
    const mapDst = active ? active.destination : form.destinationCoords;
    const showMap = hasCoords(mapSrc) && hasCoords(mapDst);
    const driver = active?.driver_id || {};
    const veh = active?.vehicle_id || {};
    const status = active?.status;

    return (
        <div className="rrq">
            {/* Header */}
            <div className="rrq-head">
                <button className="rrq-menu" onClick={onOpenSidebar} aria-label="Open menu">
                    <LuMenu size={20} />
                </button>
                <span className="rrq-head-icon"><LuZap size={20} /></span>
                <div className="rrq-head-text">
                    <h1>Personal Ride</h1>
                    <p>On-demand campus pickup — UPI or cash on arrival.</p>
                    {stats && (
                        <div className="rrq-head-stats">
                            <span><i className="rrq-live-dot" />{stats.driversOnline} online</span>
                            <span className="rrq-sep">|</span>
                            <span>{stats.acceptanceRate != null ? `${stats.acceptanceRate}% acceptance` : "Live dispatch"}</span>
                        </div>
                    )}
                </div>
            </div>

            {/* Phone verification banner (only when enforced) */}
            <PhoneVerifyBanner action="request a ride" onNavigate={onNavigate} />

            <div className="rrq-grid">
                {/* LEFT — map */}
                <div className="rrq-left">
                    <div className="rrq-map-card">
                        <div className="rrq-map">
                            {showMap ? (
                                <LiveRideMap sourceCoords={mapSrc} destinationCoords={mapDst} source={active ? active.pickup?.address : form.source} destination={active ? active.destination?.address : form.destination} driverCoords={(status === "DRIVER_ASSIGNED" || status === "RIDE_STARTED") ? driverLoc : null} hideOverlay fill />
                            ) : (
                                <div className="rrq-map-ph">
                                    <LuMapPin size={38} strokeWidth={1.5} style={{ opacity: 0.35 }} />
                                    <p>Enter pickup and drop to preview route.</p>
                                </div>
                            )}
                        </div>
                        {estimate && !active && (
                            <div className="rrq-map-summary">
                                <div className="rrq-route">
                                    <div className="rrq-route-line">
                                        <span className="rrq-dot pickup" />
                                        <div><label>Pickup</label><strong title={form.source || "My location"}>{form.source || "My location"}</strong></div>
                                    </div>
                                    <div className="rrq-route-conn" />
                                    <div className="rrq-route-line">
                                        <span className="rrq-dot drop" />
                                        <div><label>Drop</label><strong title={form.destination || "—"}>{form.destination || "—"}</strong></div>
                                    </div>
                                </div>
                                <div className="rrq-summary-meta">
                                    <span><LuMapPin size={13} /> {estimate.distanceKm} km</span>
                                    <span><LuClock size={13} /> {estimate.durationMin} mins</span>
                                    <span><i className="rrq-live-dot" /> {estimate.driversAvailable} nearby</span>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* RIGHT — flow */}
                <div className="rrq-side">
                    {!active ? (
                        <>
                            {!hasCoords(form.sourceCoords) ? (
                                <div className="rrq-loc-input">
                                    <LocationSearchBox label="Pickup Location" placeholder="Where are you?" value={form.source} onChange={(v) => setF("source", v)} onCoordinatesChange={(c) => setF("sourceCoords", c)} isSource />
                                    <div className="rrq-currentloc"><CurrentLocationButton onLocate={useCurrentLocationForPickup} /></div>
                                </div>
                            ) : (
                                <div className="rrq-loc"><span className="rrq-dot pickup" /><div className="rrq-loc-text"><label>Pickup</label><strong>{form.source || "My location"}</strong></div><button className="rrq-loc-x" onClick={() => { setF("source", ""); setF("sourceCoords", null); }}>✕</button></div>
                            )}
                            {!hasCoords(form.destinationCoords) ? (
                                <div className="rrq-loc-input"><LocationSearchBox label="Drop Location" placeholder="Where to?" value={form.destination} onChange={(v) => setF("destination", v)} onCoordinatesChange={(c) => setF("destinationCoords", c)} /></div>
                            ) : (
                                <div className="rrq-loc"><span className="rrq-dot drop" /><div className="rrq-loc-text"><label>Drop</label><strong>{form.destination}</strong></div><button className="rrq-loc-x" onClick={() => { setF("destination", ""); setF("destinationCoords", null); }}>✕</button></div>
                            )}

                            <div className="rrq-choose-title">Choose a ride{estimate ? <span className="rrq-muted"> · {estimate.distanceKm} km</span> : null}</div>
                            <div className="rrq-vehicles">
                                {["Bike", "Auto", "Car"].map((vt) => {
                                    const price = fareFor(vt);
                                    const sel = form.vehicleType === vt;
                                    return (
                                        <button key={vt} type="button" className={`rrq-vehicle ${sel ? "selected" : ""}`} onClick={() => setF("vehicleType", vt)}>
                                            <span className="rrq-vehicle-ic">{ICONS[vt]}</span>
                                            <span className="rrq-vehicle-info"><strong>{vt}</strong><span>{CAP[vt]}</span></span>
                                            <span className="rrq-vehicle-price">{price != null ? `₹${price}` : "—"}</span>
                                            <span className={`rrq-radio ${sel ? "on" : ""}`}>{sel && "✓"}</span>
                                        </button>
                                    );
                                })}
                            </div>

                            <div className="pr-notes">
                                <label className="rrq-muted" style={{ fontSize: "0.74rem" }}>Notes for the driver (optional)</label>
                                <textarea className="pr-notes-input" placeholder="e.g. I'm near the main gate, 2 bags" value={form.notes} maxLength={300} onChange={(e) => setF("notes", e.target.value)} />
                            </div>

                            <button
                                className="rrq-broadcast"
                                onClick={phoneBlocked ? () => onNavigate?.("profile") : submit}
                                disabled={busy}
                                title={phoneBlocked ? "Verify your phone number to request a ride" : undefined}
                            >
                                <span className="rrq-broadcast-main">
                                    {phoneBlocked
                                        ? <><LuSmartphone size={15} style={{ display: "inline", verticalAlign: "-2px", marginRight: 5 }} />Verify phone to request</>
                                        : `${busy ? "Requesting…" : "Request Ride"}${selectedFare != null ? ` · ₹${selectedFare}` : ""}`}
                                </span>
                                <span className="rrq-broadcast-sub">
                                    {phoneBlocked ? "Tap to verify your number in Profile" : "A nearby verified driver will pick you up"}
                                </span>
                            </button>
                        </>
                    ) : status === "SEARCHING" ? (
                        <div className="rrq-broadcasting">
                            <div className="rrq-sonar-stage" aria-hidden="true">
                                <div className="rrq-sonar-grid">
                                    <span className="rrq-sonar-ring r1" />
                                    <span className="rrq-sonar-ring r2" />
                                    <span className="rrq-sonar-ring r3" />
                                    <span className="rrq-sonar-axis x" />
                                    <span className="rrq-sonar-axis y" />
                                    <div className="rrq-sonar-sweep" />
                                    <span className="rrq-sonar-wave w1" />
                                    <span className="rrq-sonar-wave w2" />
                                    <span className="rrq-sonar-wave w3" />
                                    <span className="rrq-sonar-orbit o1"><i className="rrq-sonar-blip" /></span>
                                    <span className="rrq-sonar-orbit o2"><i className="rrq-sonar-blip" /></span>
                                    <span className="rrq-sonar-orbit o3"><i className="rrq-sonar-blip" /></span>
                                    <div className="rrq-sonar-core">{ICONS[active.vehicleType]}</div>
                                </div>
                            </div>

                            <div className="rrq-sonar-pill">
                                <i className="rrq-live-dot" />
                                <span>Scanning {stats?.radiusKm ?? 10} km · {Math.floor(searchSecs / 60)}:{String(searchSecs % 60).padStart(2, "0")}</span>
                            </div>

                            <h3>Matching with nearby drivers…</h3>
                            <p className="rrq-sonar-sub">
                                {active.destination?.address} · <strong>₹{active.estimatedFare}</strong>
                            </p>

                            <button className="rrq-cancel-btn" onClick={cancel}>Cancel request</button>
                        </div>
                    ) : status === "PAYMENT_RECEIVED" ? (
                        <div className="rrq-assigned">
                            <div className="rrq-assigned-badge">✓</div>
                            <h3>Ride complete</h3>
                            <p className="rrq-muted" style={{ textAlign: "center" }}>
                                {active.payment?.method === "cash"
                                    ? `Please pay ₹${active.finalFare} in cash to your driver for your trip to ${active.destination?.address}.`
                                    : `You paid ₹${active.finalFare} via UPI for your trip to ${active.destination?.address}.`}
                            </p>
                            <button className="rrq-broadcast" onClick={reset}><span className="rrq-broadcast-main">Book another ride</span></button>
                        </div>
                    ) : (
                        /* DRIVER_ASSIGNED / RIDE_STARTED / RIDE_COMPLETED */
                        <div className="pr-trip">
                            <div className="pr-status-chip">
                                {status === "DRIVER_ASSIGNED" && (active.otp?.code ? "Driver has arrived" : "Driver on the way")}
                                {status === "RIDE_STARTED" && "On your trip"}
                                {status === "RIDE_COMPLETED" && "Trip completed"}
                            </div>

                            <div className="pr-driver">
                                <span className="rrq-avatar">{initials(driver.name)}</span>
                                <div className="pr-driver-meta">
                                    <strong>{driver.name || "Driver"} {driver.isDriverVerified && <LuShieldCheck size={14} style={{ display: "inline", color: "#34d399", verticalAlign: "-2px" }} />}</strong>
                                    <span>{veh.make ? `${veh.make} ${veh.model} · ${veh.licensePlate || ""}` : active.vehicleType}</span>
                                    {driver.ratings?.driver?.average > 0 && <span className="pr-rating">★ {driver.ratings.driver.average.toFixed(1)}</span>}
                                </div>
                                <div className="pr-driver-fare">₹{active.finalFare || active.estimatedFare}</div>
                            </div>

                            <div className="pr-actions">
                                <button className="pr-action" onClick={() => onNavigate?.("chats")}><LuMessageSquare size={14} /> Chat</button>
                                {driver.phoneNumber && <a className="pr-action" href={`tel:${driver.phoneNumber}`}><LuPhone size={14} /> Call</a>}
                                {status === "RIDE_STARTED" && <button className="pr-action danger" onClick={() => window.dispatchEvent(new CustomEvent("rs-assistant-open"))}><LuShieldAlert size={14} /> SOS</button>}
                            </div>

                            {/* OTP — passenger shares with driver to start */}
                            {status === "DRIVER_ASSIGNED" && active.otp?.code && (
                                <HolographicOtpCard
                                    code={active.otp.code}
                                    title="PICKUP BOARDING PASS"
                                    subtitle="Share with your driver to start the trip"
                                    statusLabel="Driver Arrived"
                                />
                            )}
                            {status === "DRIVER_ASSIGNED" && !active.otp?.code && (
                                <p className="rrq-note">Your driver is on the way. An OTP will appear here when they arrive.</p>
                            )}
                            {status === "RIDE_STARTED" && (
                                <p className="rrq-note">Enjoy your ride. Live location is shared with your safety contacts. Your driver ends the trip when you reach the destination — then you'll pay.</p>
                            )}

                            {/* Pay on completion — online (UPI) or cash in person */}
                            {status === "RIDE_COMPLETED" && (
                                <div className="pr-pay">
                                    <div className="pr-pay-row"><span>Total fare</span><strong>₹{active.finalFare}</strong></div>
                                    <button className="rrq-broadcast" onClick={pay} disabled={paying}>
                                        <span className="rrq-broadcast-main">{paying ? "Processing…" : `Pay ₹${active.finalFare} via UPI`}</span>
                                        <span className="rrq-broadcast-sub">Paid securely to RidexShare</span>
                                    </button>
                                    <button className="pr-action" onClick={payCash} disabled={paying} style={{ width: "100%", justifyContent: "center", marginTop: "0.6rem" }}>
                                        <LuBanknote size={15} /> Pay with cash
                                    </button>
                                </div>
                            )}

                            {status === "DRIVER_ASSIGNED" && (
                                active.cancelInfo?.cancellable ? (
                                    <button className="rrq-cancel-link" onClick={cancel}>Cancel ride</button>
                                ) : (
                                    <p className="rrq-note" style={{ textAlign: "center" }}>
                                        {active.cancelInfo?.reason || "This ride can no longer be cancelled."}
                                    </p>
                                )
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

const PersonalRide = (props) => (
    <MapsProvider><PersonalRideInner {...props} /></MapsProvider>
);

export default PersonalRide;
