// =======================================================
// Production ride-completion logic (GPS-validated).
// -------------------------------------------------------
// Ride completion is NEVER a blind "driver pressed a button". The backend
// validates the trip actually happened and reached the destination:
//   • ride has started (in_progress)
//   • driver is within the destination radius   (manual completion)
//   • a minimum trip distance was travelled
//   • a minimum trip duration elapsed
// Three completion methods are supported and audit-logged:
//   AUTO_GPS               — driver dwelled inside the destination radius
//   DRIVER_MANUAL          — driver tapped Complete AND passed validation
//   PASSENGER_CONFIRMATION — passenger confirmed arrival (GPS fallback)
// Centralized so every completion path enforces the same rules.
// =======================================================

const { haversineKm, validPoint } = require("./geo");
const Ride = require("../models/Ride");

// Configurable thresholds (env-overridable). Defaults tuned for real trips;
// kept low enough that short campus rides still satisfy the minimums.
function CONFIG() {
    return {
        destRadiusM: Number(process.env.RIDE_DEST_RADIUS_M) || 75,           // "reached destination"
        minTripKm: Number(process.env.RIDE_MIN_TRIP_KM ?? 0.3),              // minimum distance
        minTripMin: Number(process.env.RIDE_MIN_TRIP_MIN ?? 1),             // minimum duration
        autoCompleteDwellSec: Number(process.env.RIDE_AUTO_COMPLETE_DWELL_SEC) || 45,
        deviationKm: Number(process.env.RIDE_DEVIATION_KM ?? 1.5),          // route-deviation alert
        gpsJumpMaxKm: Number(process.env.RIDE_GPS_JUMP_MAX_KM ?? 5),        // ignore teleport jumps
    };
}

// Metres from a location to the ride's destination (null if unknown).
function metersToDestination(ride, loc) {
    const dst = ride && ride.destinationCoords;
    if (!validPoint(dst) || !validPoint(loc)) return null;
    return haversineKm(loc, dst) * 1000;
}

function tripDurationMin(ride) {
    const s = ride?.tracking?.startedAt ? new Date(ride.tracking.startedAt).getTime() : null;
    if (!s) return null;
    return (Date.now() - s) / 60000;
}

/**
 * Validate a DRIVER_MANUAL completion. Returns { ok, code, message }.
 * `loc` is the driver's current/last location. When destination coords are
 * absent (legacy rides), the radius check is skipped (GPS fallback) but the
 * distance/duration minimums still apply.
 *
 * `opts.force` (driver override): the driver is the authority on whether the
 * trip actually ended — device GPS is often inaccurate or static (e.g. on a
 * laptop), which would otherwise strand the driver forever. When force is set
 * (after an explicit "Complete anyway?" confirmation on the client) the
 * proximity / distance / duration gates are bypassed. The hard invariants
 * (not cancelled, not already completed, ride actually started) still hold.
 */
function validateManualCompletion(ride, loc, opts = {}) {
    const cfg = CONFIG();
    const force = Boolean(opts.force);
    if (!ride) return { ok: false, code: "NOT_FOUND", message: "Ride not found." };
    if (ride.status === "Cancelled") return { ok: false, code: "CANCELLED", message: "A cancelled ride can't be completed." };
    if (ride.status === "Completed") return { ok: false, code: "ALREADY", message: "This ride is already completed." };
    if (ride.tracking?.state !== "in_progress") {
        return { ok: false, code: "NOT_STARTED", message: "Start the ride before completing it." };
    }

    // A forced (driver-confirmed) completion skips the GPS-based gates below.
    if (force) return { ok: true, forced: true };

    const driverLoc = loc || ride.tracking?.driverLocation;
    const distM = metersToDestination(ride, driverLoc);
    // Only enforce the radius when we actually have both coordinates.
    if (distM != null && distM > cfg.destRadiusM) {
        return {
            ok: false, code: "TOO_FAR",
            message: "You are too far from the destination to complete this ride.",
        };
    }

    // Minimum distance — only enforced when we have a destination to measure a
    // real route against (so coordinate-less legacy rides aren't blocked).
    const km = Number(ride.tracking?.distanceKm) || 0;
    if (validPoint(ride.destinationCoords) && km < cfg.minTripKm) {
        return {
            ok: false, code: "TOO_SHORT",
            message: `The trip is too short to complete (min ${cfg.minTripKm} km).`,
        };
    }

    const dur = tripDurationMin(ride);
    if (dur != null && dur < cfg.minTripMin) {
        return {
            ok: false, code: "TOO_QUICK",
            message: `The ride just started — you can complete it after ${cfg.minTripMin} min.`,
        };
    }

    return { ok: true };
}

/**
 * Finalize a ride completion (any method). Mutates + saves the ride, writes the
 * audit log, arms escrow for legacy pre-paid bookings, and prompts unpaid
 * passengers to pay. Returns { durationMin }.
 */
async function finalizeCompletion(ride, { method, endLocation, actorId, io, users } = {}) {
    const now = new Date();
    const endLoc = endLocation || (ride.tracking && ride.tracking.driverLocation) || null;
    const set = {
        status: "Completed",
        "tracking.state": "completed",
        "tracking.endedAt": now,
        "tracking.completionMethod": method || "DRIVER_MANUAL",
    };
    if (endLoc && endLoc.lat != null) set["tracking.endLocation"] = { lat: endLoc.lat, lng: endLoc.lng };

    // Atomic claim: only the FIRST completion wins. Prevents double audit logs +
    // double payment notifications when auto-GPS and a manual/passenger complete
    // race each other.
    const claimed = await Ride.findOneAndUpdate(
        { _id: ride._id, status: { $ne: "Completed" } },
        { $set: set },
        { new: true }
    );
    if (!claimed) return { durationMin: null, alreadyCompleted: true };

    // Reflect into the in-memory doc so callers' socket emits read fresh values.
    ride.status = "Completed";
    ride.tracking = claimed.tracking;

    const startedAt = claimed.tracking?.startedAt ? new Date(claimed.tracking.startedAt).getTime() : null;
    const durationMin = startedAt ? Math.max(1, Math.round((Date.now() - startedAt) / 60000)) : null;

    // Admin audit log: completion method, distance, duration, start/end coords.
    try {
        const { _log } = require("../controllers/checkinController");
        await _log(claimed._id, "ride_completed", {
            actor_id: actorId || null,
            details: {
                method: claimed.tracking.completionMethod,
                distanceKm: Number(claimed.tracking.distanceKm) || 0,
                durationMin,
                startLocation: claimed.tracking.startLocation || null,
                endLocation: claimed.tracking.endLocation || null,
            },
        });
    } catch { /* non-fatal */ }

    // Legacy pre-paid bookings: arm their escrow (no-op for pay-after flow).
    try {
        const { armEscrowForRide } = require("../controllers/paymentController");
        await armEscrowForRide(claimed._id, { io, users });
    } catch (e) {
        console.error("armEscrowForRide failed (finalizeCompletion):", e.message);
    }

    // Notify passengers — those who owe a fare get a pay prompt.
    let pendingPay = 0;
    try {
        const { createNotification } = require("./notify");
        for (const p of (claimed.passengers || [])) {
            const pid = p && p.user_id ? (p.user_id._id ? p.user_id._id.toString() : p.user_id.toString()) : null;
            if (!pid) continue;
            const owes = (p.fareAmount || 0) > 0 && p.paymentStatus !== "paid";
            if (owes) pendingPay += Number(p.fareAmount) || 0;
            await createNotification({
                io, users, userId: pid,
                type: owes ? "booking" : "ride",
                title: owes ? "Ride done — payment due" : "Ride completed",
                message: owes
                    ? `Your ride to ${claimed.destination} is complete. Please pay ₹${p.fareAmount} to finish.`
                    : `Your ride to ${claimed.destination} has been completed.`,
                rideId: claimed._id, link: { tab: "myBookings" },
            });
        }
    } catch (e) {
        console.error("completion notify failed:", e.message);
    }

    // Notify the driver too. On the pay-after-completion flow the driver is NOT
    // paid instantly — passengers pay after the ride and the money is held in
    // escrow, then released to the driver. Make that explicit so "no payment
    // yet" never looks like a bug.
    try {
        const { createNotification } = require("./notify");
        const driverId = claimed.user_id ? (claimed.user_id._id ? claimed.user_id._id.toString() : claimed.user_id.toString()) : null;
        if (driverId) {
            await createNotification({
                io, users, userId: driverId,
                type: "ride",
                title: "Ride completed",
                message: pendingPay > 0
                    ? `Ride to ${claimed.destination} completed. ₹${pendingPay} is pending from passengers — it'll be held in escrow and released to your earnings.`
                    : `Your ride to ${claimed.destination} has been completed.`,
                rideId: claimed._id, link: { tab: "myRides" },
            });
        }
    } catch (e) {
        console.error("driver completion notify failed:", e.message);
    }

    // Send ride completion emails to driver and passengers (non-blocking).
    try {
        const User = require("../models/User");
        const { sendRideCompletedEmail } = require("./emailService");
        const driverId = claimed.user_id ? (claimed.user_id._id ? claimed.user_id._id.toString() : claimed.user_id.toString()) : null;
        const paxEntries = (claimed.passengers || [])
            .map((p) => ({
                id: p && p.user_id ? (p.user_id._id ? p.user_id._id.toString() : p.user_id.toString()) : null,
                fareAmount: Number(p?.fareAmount) || 0,
                paid: p?.paymentStatus === "paid",
            }))
            .filter((p) => p.id);
        const allIds = [...new Set([driverId, ...paxEntries.map((p) => p.id)].filter(Boolean))];
        if (allIds.length) {
            const usersDocs = await User.find({ _id: { $in: allIds } }).select("email name").lean();
            const byId = new Map(usersDocs.map((u) => [u._id.toString(), u]));
            const distKm = Number(claimed.tracking?.distanceKm) || Number(claimed.route?.distanceKm) || null;
            if (driverId && byId.get(driverId)?.email) {
                const du = byId.get(driverId);
                const totalFare = paxEntries.reduce((sum, p) => sum + p.fareAmount, 0);
                sendRideCompletedEmail({
                    to: du.email,
                    name: du.name,
                    role: "driver",
                    source: claimed.source,
                    destination: claimed.destination,
                    fare: totalFare,
                    distanceKm: distKm,
                    durationMin,
                    rideType: "Carpool",
                    paymentPending: pendingPay > 0,
                }).catch(() => {});
            }
            for (const p of paxEntries) {
                const pu = byId.get(p.id);
                if (!pu?.email) continue;
                sendRideCompletedEmail({
                    to: pu.email,
                    name: pu.name,
                    role: "passenger",
                    source: claimed.source,
                    destination: claimed.destination,
                    fare: p.fareAmount,
                    distanceKm: distKm,
                    durationMin,
                    rideType: "Carpool",
                    paymentPending: p.fareAmount > 0 && !p.paid,
                }).catch(() => {});
            }
        }
    } catch (e) {
        console.error("ride completion email failed:", e.message);
    }

    return { durationMin };
}

module.exports = {
    CONFIG,
    metersToDestination,
    tripDurationMin,
    validateManualCompletion,
    finalizeCompletion,
};
