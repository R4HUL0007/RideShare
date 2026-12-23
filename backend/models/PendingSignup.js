const mongoose = require("mongoose");

// =======================================================
// PendingSignup — server-side short-lived signup state.
// Keeps otpHash and passwordHash strictly on the server (never inside a
// client-readable JWT) and enables a real per-signup wrong-OTP attempt cap.
// Documents auto-expire via MongoDB's TTL index on `expiresAt`.
// =======================================================
const PendingSignupSchema = new mongoose.Schema(
    {
        kind: { type: String, enum: ["local_pending_signup", "google_pending_signup"], required: true },
        name: { type: String, required: true },
        username: { type: String, required: true },
        email: { type: String, required: true, index: true },
        phoneNumber: { type: String, required: true },
        role: { type: String, enum: ["Student", "Faculty"], required: true },
        gender: { type: String, enum: ["Male", "Female"], required: true },
        passwordHash: { type: String, default: "" },
        googleId: { type: String, default: "" },
        otpHash: { type: String, required: true },
        attempts: { type: Number, default: 0 },
        expiresAt: { type: Date, required: true },
    },
    { timestamps: true }
);

// MongoDB TTL index: automatically purges expired pending signups.
PendingSignupSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

module.exports = mongoose.model("PendingSignup", PendingSignupSchema);
