const nodemailer = require("nodemailer");
const path = require("path");
require("dotenv").config();

// --- Gmail transporter (fallback / legacy default) -------------------------
const gmailTransporter = nodemailer.createTransport({
    service: "gmail",
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
    },
});

// --- Resend transporter (preferred, sends from the verified domain) --------
const RESEND_API_KEY = process.env.RESEND_API_KEY;
const resendTransporter = RESEND_API_KEY
    ? nodemailer.createTransport({
          host: "smtp.resend.com",
          port: 465,
          secure: true,
          auth: { user: "resend", pass: RESEND_API_KEY },
      })
    : null;

console.log(`📧 Email provider: ${resendTransporter ? "Resend (verified domain)" : "Gmail"}`);

const DOMAIN_FROM = process.env.EMAIL_FROM || "RidexShare <hello@ridexshare.online>";
const GMAIL_FROM = `RidexShare <${process.env.EMAIL_USER}>`;
const APP_URL = (process.env.FRONTEND_URL || "https://ridexshare.online").replace(/\/+$/, "");

// Single delivery helper. Tries Resend first (if configured) and transparently
// falls back to Gmail on failure, so a Resend outage never blocks OTPs/alerts.
const deliver = async (options) => {
    if (resendTransporter) {
        try {
            await resendTransporter.sendMail({ ...options, from: DOMAIN_FROM });
            return true;
        } catch (err) {
            console.error("⚠️ Resend send failed, falling back to Gmail:", err.message);
        }
    }
    await gmailTransporter.sendMail({ ...options, from: GMAIL_FROM });
    return true;
};

// Brand logo embedded inline (CID) so it renders in every client without
// depending on an external URL.
const LOGO_PATH = path.join(__dirname, "..", "assets", "logo-email.png");
const LOGO_CID = "ridexshare-logo";
const HERO_CID = "ridexshare-hero";
const EMAIL_ASSETS_DIR = path.join(__dirname, "..", "assets", "email");

const logoAttachment = {
    filename: "ridexshare.png",
    path: LOGO_PATH,
    cid: LOGO_CID,
    contentType: "image/png",
};

const heroAttachment = (filename) => ({
    filename,
    path: path.join(EMAIL_ASSETS_DIR, filename),
    cid: HERO_CID,
    contentType: "image/gif",
});

const safe = (s) =>
    String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");

const TONES = {
    emerald: { accent: "#34d399", bg: "rgba(16,185,129,0.14)", border: "#1f513f", text: "#6ee7b7", beam: "linear-gradient(90deg, #059669, #34d399, #fafafa, #34d399, #059669)" },
    indigo:  { accent: "#818cf8", bg: "rgba(99,102,241,0.14)", border: "#312e81", text: "#a5b4fc", beam: "linear-gradient(90deg, #4f46e5, #818cf8, #fafafa, #818cf8, #4f46e5)" },
    amber:   { accent: "#fbbf24", bg: "rgba(245,158,11,0.14)", border: "#5c4214", text: "#fcd34d", beam: "linear-gradient(90deg, #d97706, #fbbf24, #fafafa, #fbbf24, #d97706)" },
    rose:    { accent: "#fb7185", bg: "rgba(244,63,94,0.16)",  border: "#6b1c2c", text: "#fda4af", beam: "linear-gradient(90deg, #e11d48, #fb7185, #fafafa, #fb7185, #e11d48)" },
};

/**
 * Unified dark-obsidian RidexShare email shell.
 * - Matches the app's Hallmark obsidian UI (#09090b canvas, #111113 card, tabular numerals).
 * - Progressive CSS animations (shimmer top beam, pulsing live dot, subtle card entrance)
 *   animate smoothly in Apple Mail / iOS Mail / Yahoo / modern clients while degrading
 *   cleanly to a crisp static layout in Gmail & Outlook.
 */
const obsidianEmailShell = ({
    badge = "RidexShare",
    tone = "emerald",
    heading,
    subheading = "",
    bodyHtml = "",
    ctaLabel = "",
    ctaUrl = "",
    heroGif = false,
    heroAlt = "RidexShare animation",
    footerNote = "This is an essential RidexShare account notification.",
}) => {
    const t = TONES[tone] || TONES.emerald;
    return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width,initial-scale=1" />
<meta name="color-scheme" content="dark" />
<meta name="supported-color-schemes" content="dark" />
<style>
  @keyframes rsShimmer {
    0%   { background-position: 0% 50%; }
    100% { background-position: 200% 50%; }
  }
  @keyframes rsPulse {
    0%, 100% { opacity: 1; transform: scale(1); }
    50%      { opacity: 0.45; transform: scale(0.85); }
  }
  @keyframes rsFadeUp {
    from { opacity: 0; transform: translateY(8px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  .rs-beam {
    background-size: 200% 100% !important;
    animation: rsShimmer 4s linear infinite !important;
  }
  .rs-dot-live {
    animation: rsPulse 2s ease-in-out infinite !important;
  }
  .rs-card-in {
    animation: rsFadeUp 0.45s ease-out both !important;
  }
  @media (prefers-reduced-motion: reduce) {
    .rs-beam, .rs-dot-live, .rs-card-in { animation: none !important; }
  }
</style>
</head>
<body style="margin:0; padding:0; background-color:#09090b; color:#fafafa; font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,'Helvetica Neue',Arial,sans-serif; -webkit-font-smoothing:antialiased;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#09090b; padding:28px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="540" cellpadding="0" cellspacing="0" class="rs-card-in" style="max-width:540px; width:100%; background-color:#111113; border:1px solid #242429; border-radius:20px; overflow:hidden;">
          <!-- Luminous animated top hairline -->
          <tr>
            <td class="rs-beam" height="3" style="height:3px; line-height:3px; font-size:0; background:${t.beam};">&nbsp;</td>
          </tr>

          <!-- Brand Header -->
          <tr>
            <td style="padding:20px 28px 16px 28px; border-bottom:1px solid #1f1f24;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td align="left" valign="middle">
                    <table role="presentation" cellpadding="0" cellspacing="0">
                      <tr>
                        <td style="padding-right:10px;">
                          <img src="cid:${LOGO_CID}" width="34" height="34" alt="RidexShare" style="display:block; border-radius:9px; border:1px solid #27272a;" />
                        </td>
                        <td>
                          <div style="color:#fafafa; font-size:16px; font-weight:800; letter-spacing:-0.3px; line-height:1.1;">RidexShare</div>
                          <div style="color:#71717a; font-size:10px; font-weight:600; letter-spacing:1.2px; text-transform:uppercase; margin-top:2px;">Campus Mobility</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block; padding:5px 11px; border-radius:999px; background-color:#18181b; border:1px solid ${t.border}; color:${t.text}; font-size:11px; font-weight:700; letter-spacing:0.4px; text-transform:uppercase;">
                      <span class="rs-dot-live" style="display:inline-block; width:6px; height:6px; border-radius:50%; background-color:${t.accent}; vertical-align:middle; margin-right:6px;"></span>${safe(badge)}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          ${heroGif ? `
          <!-- Full-bleed Animated 3D Hero Banner (native Gmail GIF animation) -->
          <tr>
            <td style="padding:0; background-color:#09090b; border-bottom:1px solid #1f1f24;" align="center">
              <img src="cid:${HERO_CID}" width="540" height="216" alt="${safe(heroAlt)}" style="display:block; width:100%; max-width:540px; height:auto; border:0;" />
            </td>
          </tr>` : ""}

          <!-- Title & Intro -->
          <tr>
            <td style="padding:28px 28px 10px 28px;">
              <h1 style="margin:0; font-size:23px; font-weight:800; letter-spacing:-0.4px; color:#fafafa; line-height:1.25;">${heading}</h1>
              ${subheading ? `<p style="margin:10px 0 0 0; font-size:14px; line-height:1.6; color:#a1a1aa;">${subheading}</p>` : ""}
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:14px 28px 20px 28px;">
              ${bodyHtml}
            </td>
          </tr>

          ${ctaLabel && ctaUrl ? `
          <!-- Primary CTA -->
          <tr>
            <td style="padding:4px 28px 26px 28px;" align="left">
              <a href="${safe(ctaUrl)}" style="display:inline-block; padding:12px 22px; border-radius:11px; background-color:#fafafa; color:#09090b; font-size:14px; font-weight:800; text-decoration:none; letter-spacing:-0.1px;">${safe(ctaLabel)} &rarr;</a>
            </td>
          </tr>` : ""}

          <!-- Footer -->
          <tr>
            <td style="padding:18px 28px; background-color:#0d0d0f; border-top:1px solid #1f1f24;">
              <p style="margin:0 0 4px 0; font-size:12px; color:#71717a; line-height:1.5;">${safe(footerNote)}</p>
              <p style="margin:0; font-size:11px; color:#52525b;">&copy; ${new Date().getFullYear()} RidexShare &middot; Verified University Carpooling &middot; <a href="${APP_URL}" style="color:#71717a; text-decoration:none;">ridexshare.online</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
};

// ============================================================================
// 1. OTP Email (Email Verification & Password Reset)
// ============================================================================
const sendOTPEmail = async (email, otp, purpose = "verification") => {
    try {
        const isVerify = purpose === "verification";
        const subject = isVerify
            ? "Your RidexShare verification code"
            : "Your RidexShare password reset code";

        const textContent = isVerify
            ? `Your RidexShare verification code is ${otp}\n\nThis code expires in 10 minutes.\nIf you didn't request this, you can safely ignore this email.\n\n— RidexShare`
            : `Your RidexShare password reset code is ${otp}\n\nThis code expires in 10 minutes.\nIf you didn't request this, you can safely ignore this email.\n\n— RidexShare`;

        const bodyHtml = `
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#18181b; border:1px solid #27272a; border-radius:14px;">
            <tr>
              <td align="center" style="padding:24px 16px;">
                <div style="font-size:11px; font-weight:700; letter-spacing:1.6px; text-transform:uppercase; color:#a1a1aa; margin-bottom:10px;">One-Time Security Code</div>
                <div style="font-size:36px; font-weight:800; letter-spacing:10px; color:#fafafa; font-family:'Courier New',Courier,monospace; padding-left:10px;">${safe(otp)}</div>
                <div style="margin-top:12px; font-size:12px; color:#71717a;">Expires in <strong style="color:#d4d4d8;">10 minutes</strong></div>
              </td>
            </tr>
          </table>
          <p style="margin:16px 0 0 0; font-size:13px; color:#71717a; line-height:1.5;">If you didn't request this code, you can safely ignore this email — your account stays secure.</p>
        `;

        const htmlContent = obsidianEmailShell({
            badge: isVerify ? "Email OTP" : "Password Reset",
            tone: isVerify ? "emerald" : "indigo",
            heroGif: true,
            heroAlt: "RidexShare Security Vault",
            heading: isVerify ? "Verify your university email" : "Reset your password",
            subheading: isVerify
                ? "Enter this 6-digit code in RidexShare to activate your verified campus account."
                : "Use the 6-digit security code below to choose a new password for your RidexShare account.",
            bodyHtml,
            footerNote: "Security & account verification emails cannot be disabled.",
        });

        await deliver({
            to: email,
            replyTo: process.env.EMAIL_USER,
            subject,
            text: textContent,
            html: htmlContent,
            attachments: [logoAttachment, heroAttachment("hero-otp.gif")],
            headers: {
                "X-Entity-Ref-ID": "ridexshare-otp",
            },
        });
        console.log(`✅ OTP email sent to ${email}`);
        return true;
    } catch (error) {
        console.error("❌ Error sending OTP email:", error);
        throw new Error("Failed to send email");
    }
};

// ============================================================================
// 2. Welcome Email (Sent right after email OTP verification)
// ============================================================================
const sendWelcomeEmail = async ({ to, name, role }) => {
    if (!to) return false;
    const firstName = safe((name || "Rider").split(" ")[0]);
    const roleLabel = role ? safe(role) : "Campus Member";

    const bodyHtml = `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#18181b; border:1px solid #27272a; border-radius:14px;">
        <tr>
          <td style="padding:18px 20px; border-bottom:1px solid #242429;">
            <div style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px; color:#34d399;">01 &middot; Find a Shared Ride</div>
            <div style="font-size:14px; font-weight:700; color:#fafafa; margin-top:4px;">Split fares along your daily campus route</div>
            <div style="font-size:12px; color:#a1a1aa; margin-top:2px;">Book verified seats with live GPS tracking and boarding OTPs.</div>
          </td>
        </tr>
        <tr>
          <td style="padding:18px 20px; border-bottom:1px solid #242429;">
            <div style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px; color:#a5b4fc;">02 &middot; Offer a Ride</div>
            <div style="font-size:14px; font-weight:700; color:#fafafa; margin-top:4px;">Verify your DL &amp; RC to publish empty seats</div>
            <div style="font-size:12px; color:#a1a1aa; margin-top:2px;">Offset fuel costs and earn escrow-protected payouts directly to your wallet.</div>
          </td>
        </tr>
        <tr>
          <td style="padding:18px 20px;">
            <div style="font-size:11px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px; color:#fcd34d;">03 &middot; Personal Ride On-Demand</div>
            <div style="font-size:14px; font-weight:700; color:#fafafa; margin-top:4px;">No carpool match? Broadcast an instant pickup</div>
            <div style="font-size:12px; color:#a1a1aa; margin-top:2px;">Request a nearby verified Bike, Auto, or Car driver whenever you need it.</div>
          </td>
        </tr>
      </table>
    `;

    const htmlContent = obsidianEmailShell({
        badge: "Welcome",
        tone: "emerald",
        heroGif: true,
        heroAlt: "Welcome to RidexShare",
        heading: `Welcome aboard, ${firstName}`,
        subheading: `Your verified ${roleLabel} account is now active on RidexShare. You're all set to travel smarter, safer, and greener across campus.`,
        bodyHtml,
        ctaLabel: "Open RidexShare",
        ctaUrl: `${APP_URL}/dashboard`,
        footerNote: "Essential account, verification, and ride completion emails are always enabled for your safety.",
    });

    try {
        await deliver({
            to,
            subject: `Welcome to RidexShare, ${(name || "Rider").split(" ")[0]}!`,
            text: `Welcome to RidexShare, ${name || "Rider"}!\n\nYour verified campus account is active. Open ${APP_URL}/dashboard to find a shared ride, offer seats, or request a personal ride.\n\n— RidexShare`,
            html: htmlContent,
            attachments: [logoAttachment, heroAttachment("hero-welcome.gif")],
        });
        console.log(`✅ Welcome email sent to ${to}`);
        return true;
    } catch (error) {
        console.error("❌ Error sending welcome email:", error.message);
        return false;
    }
};

// ============================================================================
// 3. Driver Verification Decision Email (Approved / Re-verify / Rejected)
// ============================================================================
const sendVerificationEmail = async ({ to, name, decision, remarks = "" }) => {
    if (!to) return false;
    const firstName = safe((name || "Driver").split(" ")[0]);
    const isApproved = decision === "approved";
    const isReverify = decision === "reverify";

    const badge = isApproved ? "Verified Driver" : isReverify ? "Re-verify Needed" : "Verification Update";
    const tone = isApproved ? "emerald" : isReverify ? "amber" : "rose";
    const heading = isApproved
        ? `You're a verified driver, ${firstName}`
        : isReverify
            ? "Fresh verification documents required"
            : "Driver verification needs attention";
    const subheading = isApproved
        ? "Your Driving License and vehicle documents have been approved by the RidexShare safety team."
        : isReverify
            ? "Our verification team cleared your previous submission and needs fresh, readable documents to keep your driver badge active."
            : "We couldn't approve your driver verification submission yet. Please review the note below and re-upload your documents.";

    const bodyHtml = isApproved
        ? `
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#12211b; border:1px solid #1f513f; border-radius:14px;">
            <tr>
              <td style="padding:18px 20px;">
                <div style="font-size:12px; font-weight:800; color:#6ee7b7; text-transform:uppercase; letter-spacing:0.7px;">Unlocked Driver Privileges</div>
                <p style="margin:8px 0 0 0; font-size:13px; color:#d4d4d8; line-height:1.65;">
                  &bull; Publish shared carpool rides across campus routes<br/>
                  &bull; Accept on-demand Personal Ride requests nearby<br/>
                  &bull; Display the Verified Driver badge on your profile
                </p>
              </td>
            </tr>
          </table>
        `
        : `
          <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#1c1416; border:1px solid ${isReverify ? "#5c4214" : "#6b1c2c"}; border-radius:14px;">
            <tr>
              <td style="padding:18px 20px;">
                <div style="font-size:11px; font-weight:800; color:${isReverify ? "#fcd34d" : "#fda4af"}; text-transform:uppercase; letter-spacing:0.8px;">Reason from Admin</div>
                <p style="margin:8px 0 0 0; font-size:14px; color:#fafafa; line-height:1.55;">${safe(remarks || "Please upload clear, valid Driving License and vehicle RC documents.")}</p>
              </td>
            </tr>
          </table>
        `;

    const htmlContent = obsidianEmailShell({
        badge,
        tone,
        heroGif: true,
        heroAlt: isApproved ? "Driver Verified Shield" : "Verification Action Required",
        heading,
        subheading,
        bodyHtml,
        ctaLabel: isApproved ? "Offer a Ride" : "Upload Fresh Documents",
        ctaUrl: isApproved ? `${APP_URL}/create-ride` : `${APP_URL}/verification`,
        footerNote: "Driver verification status emails are mandatory and cannot be turned off.",
    });

    const subject = isApproved
        ? "Driver Verification Approved — RidexShare"
        : isReverify
            ? "Action Required: Re-verify your driver documents — RidexShare"
            : "Update on your driver verification — RidexShare";

    try {
        await deliver({
            to,
            subject,
            text: `${heading}\n\n${subheading}${remarks ? `\n\nReason: ${remarks}` : ""}\n\nOpen: ${isApproved ? `${APP_URL}/create-ride` : `${APP_URL}/verification`}\n\n— RidexShare`,
            html: htmlContent,
            attachments: [logoAttachment, heroAttachment(isApproved ? "hero-verified.gif" : "hero-reverify.gif")],
        });
        console.log(`✅ Verification (${decision}) email sent to ${to}`);
        return true;
    } catch (error) {
        console.error("❌ Error sending verification email:", error.message);
        return false;
    }
};

// ============================================================================
// 4. Ride Completion & Trip Receipt Email (Driver & Passenger)
// ============================================================================
const sendRideCompletedEmail = async ({
    to,
    name,
    role = "passenger", // "driver" | "passenger"
    source,
    destination,
    fare = 0,
    distanceKm = null,
    durationMin = null,
    rideType = "Carpool", // "Carpool" | "Personal Ride"
    paymentPending = false,
}) => {
    if (!to) return false;
    const firstName = safe((name || "Rider").split(" ")[0]);
    const isDriver = role === "driver";
    const fareLabel = isDriver ? (paymentPending ? "Pending Earnings" : "Trip Earnings") : (paymentPending ? "Amount Due" : "Fare Settled");
    const fareVal = Number(fare) > 0 ? `₹${Math.round(Number(fare))}` : "Free";
    const distVal = Number.isFinite(Number(distanceKm)) && Number(distanceKm) > 0 ? `${Number(distanceKm).toFixed(1)} km` : "—";
    const durVal = Number.isFinite(Number(durationMin)) && Number(durationMin) > 0 ? `${Math.round(Number(durationMin))} min` : "—";

    const bodyHtml = `
      <!-- Route Card -->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#18181b; border:1px solid #27272a; border-radius:14px; margin-bottom:14px;">
        <tr>
          <td style="padding:18px 20px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td width="18" valign="top" style="padding-top:4px;">
                  <div style="width:10px; height:10px; border-radius:50%; background-color:#10b981;"></div>
                  <div style="width:2px; height:22px; background-color:#3f3f46; margin:4px 0 4px 4px;"></div>
                  <div style="width:10px; height:10px; border-radius:50%; background-color:#ef4444;"></div>
                </td>
                <td valign="top" style="padding-left:10px;">
                  <div style="font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px; color:#71717a;">Pickup</div>
                  <div style="font-size:14px; font-weight:700; color:#fafafa; margin-top:2px; margin-bottom:12px;">${safe(source || "Pickup point")}</div>
                  <div style="font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.8px; color:#71717a;">Destination</div>
                  <div style="font-size:14px; font-weight:700; color:#fafafa; margin-top:2px;">${safe(destination || "Destination")}</div>
                </td>
              </tr>
            </table>
          </td>
        </tr>
      </table>

      <!-- Metrics Strip -->
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr>
          <td width="33%" style="padding-right:6px;">
            <div style="background-color:#18181b; border:1px solid #27272a; border-radius:12px; padding:12px 14px;">
              <div style="font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.6px; color:#71717a;">${fareLabel}</div>
              <div style="font-size:17px; font-weight:800; color:${paymentPending && !isDriver ? "#fcd34d" : "#6ee7b7"}; margin-top:4px;">${fareVal}</div>
            </div>
          </td>
          <td width="33%" style="padding:0 3px;">
            <div style="background-color:#18181b; border:1px solid #27272a; border-radius:12px; padding:12px 14px;">
              <div style="font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.6px; color:#71717a;">Distance</div>
              <div style="font-size:17px; font-weight:800; color:#fafafa; margin-top:4px;">${distVal}</div>
            </div>
          </td>
          <td width="33%" style="padding-left:6px;">
            <div style="background-color:#18181b; border:1px solid #27272a; border-radius:12px; padding:12px 14px;">
              <div style="font-size:10px; font-weight:700; text-transform:uppercase; letter-spacing:0.6px; color:#71717a;">Duration</div>
              <div style="font-size:17px; font-weight:800; color:#fafafa; margin-top:4px;">${durVal}</div>
            </div>
          </td>
        </tr>
      </table>

      ${paymentPending && !isDriver ? `
      <p style="margin:14px 0 0 0; font-size:13px; color:#fcd34d; line-height:1.5;">Please settle your trip fare (${fareVal}) in the app to complete your receipt and rate your driver.</p>
      ` : ""}
    `;

    const htmlContent = obsidianEmailShell({
        badge: `${rideType} Completed`,
        tone: "emerald",
        heroGif: true,
        heroAlt: "RidexShare Route Completed",
        heading: isDriver ? `Trip completed, ${firstName}` : `Hope you had a great ride, ${firstName}`,
        subheading: isDriver
            ? "Your ride has been marked completed. Here's your trip summary and earnings overview."
            : "Your RidexShare trip is complete. Here's your ride summary and receipt.",
        bodyHtml,
        ctaLabel: isDriver ? "View Earnings & Rides" : (paymentPending ? "Pay & View Receipt" : "View Trip History"),
        ctaUrl: isDriver ? `${APP_URL}/my-rides` : `${APP_URL}/my-bookings`,
        footerNote: "Ride completion receipts and trip alerts are always sent for your safety and records.",
    });

    try {
        await deliver({
            to,
            subject: `Ride Completed: ${source || "Pickup"} → ${destination || "Destination"} — RidexShare`,
            text: `Hi ${name || "Rider"},\n\nYour ${rideType} from ${source || "Pickup"} to ${destination || "Destination"} is completed.\n${fareLabel}: ${fareVal} | Distance: ${distVal} | Duration: ${durVal}\n\nOpen RidexShare: ${APP_URL}/my-bookings\n\n— RidexShare`,
            html: htmlContent,
            attachments: [logoAttachment, heroAttachment("hero-completed.gif")],
        });
        console.log(`✅ Ride completion email sent to ${to} (${role})`);
        return true;
    } catch (error) {
        console.error("❌ Error sending ride completion email:", error.message);
        return false;
    }
};

// ============================================================================
// 5. Support Ticket (to platform support inbox)
// ============================================================================
const sendSupportTicketEmail = async ({ ticketId, name, email, topic, description }) => {
    const to = process.env.SUPPORT_EMAIL || "rmdm283@gmail.com";
    const bodyHtml = `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#18181b; border:1px solid #27272a; border-radius:14px; margin-bottom:14px;">
        <tr><td style="padding:12px 18px; border-bottom:1px solid #242429; font-size:13px;"><span style="color:#71717a;">Ticket ID:</span> <strong style="color:#fafafa;">${safe(ticketId)}</strong></td></tr>
        <tr><td style="padding:12px 18px; border-bottom:1px solid #242429; font-size:13px;"><span style="color:#71717a;">From:</span> <strong style="color:#fafafa;">${safe(name)}</strong> &lt;${safe(email)}&gt;</td></tr>
        <tr><td style="padding:12px 18px; font-size:13px;"><span style="color:#71717a;">Topic:</span> <strong style="color:#a5b4fc;">${safe(topic)}</strong></td></tr>
      </table>
      <div style="background-color:#18181b; border:1px solid #27272a; border-radius:14px; padding:16px 18px; font-size:14px; line-height:1.6; color:#e4e4e7; white-space:pre-wrap;">${safe(description)}</div>
    `;

    const htmlContent = obsidianEmailShell({
        badge: "Support Ticket",
        tone: "indigo",
        heading: "New support request",
        subheading: "A RidexShare user submitted a ticket from the app. Reply directly to respond.",
        bodyHtml,
        footerNote: `Reply to this email to respond directly to ${email || "the user"}.`,
    });

    try {
        await deliver({
            to,
            replyTo: email || undefined,
            subject: `[Support] ${topic || "New ticket"}`,
            html: htmlContent,
            attachments: [logoAttachment],
        });
        console.log(`✅ Support ticket email sent to ${to} (ticket ${ticketId})`);
        return true;
    } catch (error) {
        console.error("❌ Error sending support ticket email:", error.message);
        return false;
    }
};

// ============================================================================
// 6. Support Agent Reply (to user)
// ============================================================================
const sendTicketReplyEmail = async ({ to, name, topic, agentName, text }) => {
    if (!to) return false;
    const supportInbox = process.env.SUPPORT_EMAIL || "rmdm283@gmail.com";
    const bodyHtml = `
      <div style="background-color:#18181b; border:1px solid #27272a; border-radius:14px; padding:18px 20px; font-size:14px; line-height:1.65; color:#fafafa; white-space:pre-wrap;">${safe(text)}</div>
    `;
    const htmlContent = obsidianEmailShell({
        badge: "Support Reply",
        tone: "indigo",
        heading: `${safe(agentName || "Support")} replied to your ticket`,
        subheading: `Hi ${safe(name || "there")}, there's a new reply on your request${topic ? ` about "${safe(topic)}"` : ""}.`,
        bodyHtml,
        ctaLabel: "View Conversation",
        ctaUrl: `${APP_URL}/support`,
        footerNote: "Support updates are always delivered so you never miss a reply.",
    });
    try {
        await deliver({
            to,
            replyTo: supportInbox,
            subject: `Re: ${topic || "Your support request"}`,
            html: htmlContent,
            attachments: [logoAttachment],
        });
        console.log(`✅ Support reply email sent to ${to}`);
        return true;
    } catch (error) {
        console.error("❌ Error sending support reply email:", error.message);
        return false;
    }
};

// ============================================================================
// 7. Emergency SOS Alert Email
// ============================================================================
const sendSosEmail = async ({ to, contactName, userName, userPhone, location, rideSnapshot, trackingLink }) => {
    if (!to) return false;
    const hasLoc = location && location.lat != null && location.lng != null;
    const mapsLink = hasLoc ? `https://www.google.com/maps?q=${location.lat},${location.lng}` : "";
    const rs = rideSnapshot || {};

    const bodyHtml = `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#1f1215; border:1px solid #6b1c2c; border-radius:14px; margin-bottom:14px;">
        <tr>
          <td style="padding:18px 20px; font-size:14px; color:#fafafa; line-height:1.6;">
            <strong style="color:#fda4af;">${safe(userName)}</strong> triggered an emergency SOS on RidexShare and listed you as an emergency contact. Please reach out immediately.
            ${userPhone ? `<div style="margin-top:10px;">Phone: <strong style="color:#fafafa;">${safe(userPhone)}</strong></div>` : ""}
            ${hasLoc ? `<div style="margin-top:6px;">Location: <a href="${mapsLink}" style="color:#6ee7b7; font-weight:700;">Open in Google Maps &rarr;</a>${location.address ? ` <span style="color:#a1a1aa;">(${safe(location.address)})</span>` : ""}</div>` : ""}
          </td>
        </tr>
      </table>
      ${(rs.driverName || rs.destination) ? `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#18181b; border:1px solid #27272a; border-radius:14px;">
        ${rs.destination ? `<tr><td style="padding:10px 18px; border-bottom:1px solid #242429; font-size:13px;"><span style="color:#71717a;">Trip:</span> <strong style="color:#fafafa;">${safe(rs.source)} &rarr; ${safe(rs.destination)}</strong></td></tr>` : ""}
        ${rs.driverName ? `<tr><td style="padding:10px 18px; border-bottom:1px solid #242429; font-size:13px;"><span style="color:#71717a;">Driver:</span> <strong style="color:#fafafa;">${safe(rs.driverName)}</strong> ${rs.driverPhone ? `(${safe(rs.driverPhone)})` : ""}</td></tr>` : ""}
        ${rs.vehicle ? `<tr><td style="padding:10px 18px; font-size:13px;"><span style="color:#71717a;">Vehicle:</span> <strong style="color:#fafafa;">${safe(rs.vehicle)} ${safe(rs.licensePlate)}</strong></td></tr>` : ""}
      </table>` : ""}
    `;

    const htmlContent = obsidianEmailShell({
        badge: "SOS Emergency",
        tone: "rose",
        heading: `Emergency Alert: ${safe(userName)} needs help`,
        subheading: `Hi ${safe(contactName || "there")}, if they are in immediate danger, call local emergency services (112) right away.`,
        bodyHtml,
        ctaLabel: trackingLink ? "Track Live Location" : "",
        ctaUrl: trackingLink || "",
        footerNote: "RidexShare Safety Emergency Dispatch — sent automatically upon SOS activation.",
    });

    try {
        await deliver({
            to,
            subject: `SOS Alert: ${userName} needs help`,
            html: htmlContent,
            attachments: [logoAttachment],
        });
        console.log(`✅ SOS email sent to ${to}`);
        return true;
    } catch (error) {
        console.error("❌ Error sending SOS email:", error.message);
        return false;
    }
};

// ============================================================================
// 8. Feedback Email
// ============================================================================
const sendFeedbackEmail = async ({ message, fromName, fromEmail, meta }) => {
    const to = process.env.SUPPORT_EMAIL || process.env.EMAIL_USER;
    if (!to) return false;
    const bodyHtml = `
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#18181b; border:1px solid #27272a; border-radius:14px; margin-bottom:14px;">
        <tr><td style="padding:12px 18px; border-bottom:1px solid #242429; font-size:13px;"><span style="color:#71717a;">From:</span> <strong style="color:#fafafa;">${safe(fromName || "Anonymous")}</strong>${fromEmail ? ` &lt;${safe(fromEmail)}&gt;` : ""}</td></tr>
        ${meta ? `<tr><td style="padding:12px 18px; font-size:13px;"><span style="color:#71717a;">Context:</span> <span style="color:#d4d4d8;">${safe(meta)}</span></td></tr>` : ""}
      </table>
      <div style="background-color:#18181b; border:1px solid #27272a; border-radius:14px; padding:16px 18px; font-size:14px; line-height:1.6; color:#e4e4e7; white-space:pre-wrap;">${safe(message)}</div>
    `;
    const htmlContent = obsidianEmailShell({
        badge: "Feedback",
        tone: "indigo",
        heading: "New user feedback",
        subheading: "Submitted directly from RidexShare.",
        bodyHtml,
    });
    await deliver({
        to,
        replyTo: fromEmail || undefined,
        subject: "RidexShare feedback",
        text: `Feedback from ${fromName || "Anonymous"}${fromEmail ? ` <${fromEmail}>` : ""}:\n\n${message}`,
        html: htmlContent,
        attachments: [logoAttachment],
    });
    return true;
};

module.exports = {
    sendOTPEmail,
    sendWelcomeEmail,
    sendVerificationEmail,
    sendRideCompletedEmail,
    sendSupportTicketEmail,
    sendTicketReplyEmail,
    sendSosEmail,
    sendFeedbackEmail,
};
