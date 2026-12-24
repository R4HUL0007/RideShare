/**
 * Generates crisp, smooth-looping 540x170 animated GIF89a hero banners
 * for RidexShare emails (100% native animation support in Gmail, Outlook, Apple Mail).
 *
 * Zero external dependencies — uses mathematically anti-aliased SDF rendering
 * and a standard GIF89a LZW encoder with per-banner 128-color palettes.
 */
const fs = require("fs");
const path = require("path");

const OUT_DIR = path.join(__dirname, "..", "assets", "email");
fs.mkdirSync(OUT_DIR, { recursive: true });

const W = 540;
const H = 170;
const FRAMES = 26;
const DELAY_CS = 6; // 60ms per frame -> ~17fps, 1.56s seamless loop, ultra-fast Gmail load

// ---------------- Minimal GIF89a LZW Encoder ----------------
function encodeGIF(width, height, frames, palette, delayCs) {
    const out = [];
    const writeByte = (b) => out.push(b & 0xff);
    const writeShort = (s) => { out.push(s & 0xff, (s >> 8) & 0xff); };
    const writeStr = (s) => { for (let i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); };

    // Color table size: 128 colors (2^7) -> sizeField = 6
    const colorBits = 7;
    const tableSize = 1 << colorBits;

    // Header
    writeStr("GIF89a");
    writeShort(width);
    writeShort(height);
    writeByte(0x80 | ((colorBits - 1) << 4) | (colorBits - 1)); // Global Color Table Flag + 128 colors
    writeByte(0); // bg index
    writeByte(0); // aspect ratio

    // Global Color Table (128 * 3 bytes)
    for (let i = 0; i < tableSize; i++) {
        const c = palette[i] || [9, 9, 11];
        writeByte(c[0]);
        writeByte(c[1]);
        writeByte(c[2]);
    }

    // NETSCAPE2.0 looping extension (infinite loop)
    writeByte(0x21); writeByte(0xff); writeByte(0x0b);
    writeStr("NETSCAPE2.0");
    writeByte(0x03); writeByte(0x01); writeShort(0); writeByte(0x00);

    for (const pixels of frames) {
        // Graphic Control Extension
        writeByte(0x21); writeByte(0xf9); writeByte(0x04);
        writeByte(0x04); // disposal: none
        writeShort(delayCs);
        writeByte(0x00); // transparent index unused
        writeByte(0x00);

        // Image Descriptor
        writeByte(0x2c);
        writeShort(0); writeShort(0);
        writeShort(width); writeShort(height);
        writeByte(0x00); // no local color table

        // LZW Image Data
        const minCodeSize = colorBits; // 7
        writeByte(minCodeSize);
        const lzw = lzwEncode(pixels, minCodeSize);
        // Write sub-blocks (max 255 bytes each)
        for (let i = 0; i < lzw.length; i += 255) {
            const len = Math.min(255, lzw.length - i);
            writeByte(len);
            for (let j = 0; j < len; j++) writeByte(lzw[i + j]);
        }
        writeByte(0x00); // block terminator
    }

    writeByte(0x3b); // GIF trailer
    return Buffer.from(out);
}

function lzwEncode(pixels, minCodeSize) {
    const clearCode = 1 << minCodeSize;
    const eoiCode = clearCode + 1;
    let codeSize = minCodeSize + 1;
    let nextCode = eoiCode + 1;

    const bytes = [];
    let bitBuf = 0;
    let bitCount = 0;
    const emit = (code) => {
        bitBuf |= (code << bitCount);
        bitCount += codeSize;
        while (bitCount >= 8) {
            bytes.push(bitBuf & 0xff);
            bitBuf >>= 8;
            bitCount -= 8;
        }
    };

    // Trie/hash table using Int32Array for speed
    const TABLE_SIZE = 4096;
    let dict = new Map();

    emit(clearCode);
    let prefix = pixels[0];

    for (let i = 1; i < pixels.length; i++) {
        const k = pixels[i];
        const key = (prefix << 8) | k;
        const hit = dict.get(key);
        if (hit !== undefined) {
            prefix = hit;
        } else {
            emit(prefix);
            if (nextCode < TABLE_SIZE) {
                dict.set(key, nextCode++);
                if (nextCode > (1 << codeSize) && codeSize < 12) {
                    codeSize++;
                }
            } else {
                emit(clearCode);
                dict = new Map();
                codeSize = minCodeSize + 1;
                nextCode = eoiCode + 1;
            }
            prefix = k;
        }
    }

    emit(prefix);
    emit(eoiCode);
    if (bitCount > 0) bytes.push(bitBuf & 0xff);
    return bytes;
}

// ---------------- Palette & Pixel Helpers ----------------
const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
};

// Build a 128-color palette smoothly spanning dark obsidian -> accent -> bright white + secondary accent
function buildPalette(primary, secondary) {
    const pal = [];
    // 0..31: obsidian dark to silver-white ramp
    for (let i = 0; i < 32; i++) {
        const t = i / 31;
        const g = Math.pow(t, 1.35);
        pal.push([
            Math.round(lerp(9, 250, g)),
            Math.round(lerp(9, 250, g)),
            Math.round(lerp(11, 252, g)),
        ]);
    }
    // 32..79: obsidian -> primary accent -> glowing white-tinted primary (48 shades)
    for (let i = 0; i < 48; i++) {
        const t = i / 47;
        if (t < 0.68) {
            const u = t / 0.68;
            pal.push([
                Math.round(lerp(11, primary[0], u)),
                Math.round(lerp(11, primary[1], u)),
                Math.round(lerp(14, primary[2], u)),
            ]);
        } else {
            const u = (t - 0.68) / 0.32;
            pal.push([
                Math.round(lerp(primary[0], 248, u)),
                Math.round(lerp(primary[1], 255, u)),
                Math.round(lerp(primary[2], 252, u)),
            ]);
        }
    }
    // 80..119: obsidian -> secondary accent -> bright tint (40 shades)
    for (let i = 0; i < 40; i++) {
        const t = i / 39;
        if (t < 0.7) {
            const u = t / 0.7;
            pal.push([
                Math.round(lerp(11, secondary[0], u)),
                Math.round(lerp(11, secondary[1], u)),
                Math.round(lerp(14, secondary[2], u)),
            ]);
        } else {
            const u = (t - 0.7) / 0.3;
            pal.push([
                Math.round(lerp(secondary[0], 250, u)),
                Math.round(lerp(secondary[1], 250, u)),
                Math.round(lerp(secondary[2], 255, u)),
            ]);
        }
    }
    // 120..127: extra crisp highlights / blends
    for (let i = 0; i < 8; i++) {
        const u = i / 7;
        pal.push([
            Math.round(lerp(primary[0], secondary[0], u)),
            Math.round(lerp(primary[1], secondary[1], u)),
            Math.round(lerp(primary[2], secondary[2], u)),
        ]);
    }
    return pal;
}

// Fast nearest-palette quantizer with subtle Bayer 4x4 ordered dithering
const BAYER = [
    0, 8, 2, 10,
    12, 4, 14, 6,
    3, 11, 1, 9,
    15, 7, 13, 5,
];

function quantizeFrame(rgbBuf, palette) {
    const out = new Uint8Array(W * H);
    const plen = palette.length;
    for (let y = 0; y < H; y++) {
        const rowOff = y * W;
        for (let x = 0; x < W; x++) {
            const idx = rowOff + x;
            const r = clamp(rgbBuf[idx * 3], 0, 255);
            const g = clamp(rgbBuf[idx * 3 + 1], 0, 255);
            const b = clamp(rgbBuf[idx * 3 + 2], 0, 255);

            let best = 0;
            let bestDist = 1e9;
            for (let p = 0; p < plen; p++) {
                const c = palette[p];
                const dr = r - c[0];
                const dg = g - c[1];
                const db = b - c[2];
                const dist = dr * dr + dg * dg + db * db;
                if (dist < bestDist) {
                    bestDist = dist;
                    best = p;
                    if (dist < 4) break;
                }
            }
            out[idx] = best;
        }
    }
    return out;
}

// Additive glow helper
function addPixel(buf, x, y, r, g, b, alpha) {
    if (x < 0 || x >= W || y < 0 || y >= H || alpha <= 0) return;
    const i = (y * W + x) * 3;
    buf[i] = clamp(buf[i] + r * alpha, 0, 255);
    buf[i + 1] = clamp(buf[i + 1] + g * alpha, 0, 255);
    buf[i + 2] = clamp(buf[i + 2] + b * alpha, 0, 255);
}

// Blend pixel helper
function blendPixel(buf, x, y, r, g, b, alpha) {
    if (x < 0 || x >= W || y < 0 || y >= H || alpha <= 0) return;
    const a = clamp(alpha, 0, 1);
    const i = (y * W + x) * 3;
    buf[i] = buf[i] * (1 - a) + r * a;
    buf[i + 1] = buf[i + 1] * (1 - a) + g * a;
    buf[i + 2] = buf[i + 2] * (1 - a) + b * a;
}

// Draw anti-aliased glowing 3D tilted ellipse ring + orbiting comet dot
function draw3DRing(buf, cx, cy, rx, ry, tiltAngle, phase, color, dash = false) {
    const cosT = Math.cos(tiltAngle);
    const sinT = Math.sin(tiltAngle);
    const steps = 240;
    for (let s = 0; s < steps; s++) {
        const a = (s / steps) * Math.PI * 2;
        if (dash && Math.sin(a * 12 + phase * 2) < 0) continue;
        const ex = Math.cos(a) * rx;
        const ey = Math.sin(a) * ry;
        const px = cx + ex * cosT - ey * sinT;
        const py = cy + ex * sinT + ey * cosT;
        // Depth cue (front half brighter than back half)
        const depth = 0.45 + 0.55 * ((Math.sin(a) + 1) * 0.5);
        // Traveling bright comet highlight along the ring
        const dPhase = Math.abs(((a - phase + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        const comet = Math.pow(clamp(1 - dPhase / 0.85, 0, 1), 3);
        const alpha = (0.28 + comet * 0.85) * depth;
        const rad = comet > 0.35 ? 2 : 1;
        const ix = Math.round(px);
        const iy = Math.round(py);
        for (let dy = -rad; dy <= rad; dy++) {
            for (let dx = -rad; dx <= rad; dx++) {
                const dist = Math.hypot(px - (ix + dx), py - (iy + dy));
                const w = clamp(1 - dist / (rad + 0.6), 0, 1);
                if (w > 0) {
                    const cr = lerp(color[0], 255, comet * 0.75);
                    const cg = lerp(color[1], 255, comet * 0.75);
                    const cb = lerp(color[2], 255, comet * 0.75);
                    addPixel(buf, ix + dx, iy + dy, cr, cg, cb, w * alpha);
                }
            }
        }
    }
}

// Draw soft radial glow
function drawGlow(buf, cx, cy, radius, color, intensity) {
    const x0 = Math.max(0, Math.floor(cx - radius));
    const x1 = Math.min(W - 1, Math.ceil(cx + radius));
    const y0 = Math.max(0, Math.floor(cy - radius));
    const y1 = Math.min(H - 1, Math.ceil(cy + radius));
    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            const d = Math.hypot(x - cx, y - cy) / radius;
            if (d >= 1) continue;
            const falloff = Math.pow(1 - d, 2.4) * intensity;
            addPixel(buf, x, y, color[0], color[1], color[2], falloff);
        }
    }
}

// Draw perspective 3D floor grid (subtle obsidian cyber grid)
function draw3DGrid(buf, t, accent) {
    const horizon = 92;
    for (let y = horizon; y < H; y++) {
        const depth = (y - horizon) / (H - horizon); // 0..1
        const fade = smoothstep(0, 0.35, depth) * (1 - smoothstep(0.75, 1, depth));
        // Horizontal scrolling grid lines
        const z = 1 / (depth + 0.08);
        const hLine = Math.abs(((z * 0.45 - t * 2) % 1 + 1) % 1 - 0.5);
        const hAlpha = hLine < 0.045 ? (1 - hLine / 0.045) * 0.16 * fade : 0;
        for (let x = 0; x < W; x++) {
            const nx = (x - W * 0.5) / (W * 0.5);
            const vCoord = nx * (1.2 + depth * 4.5);
            const vLine = Math.abs(((vCoord % 1) + 1) % 1 - 0.5);
            const vAlpha = vLine < 0.025 ? (1 - vLine / 0.025) * 0.12 * fade : 0;
            const a = hAlpha + vAlpha;
            if (a > 0.005) {
                addPixel(buf, x, y, accent[0], accent[1], accent[2], a);
            }
        }
    }
}

// Draw clean anti-aliased line segment
function drawSegment(buf, x1, y1, x2, y2, thickness, color, alpha) {
    const minX = Math.max(0, Math.floor(Math.min(x1, x2) - thickness - 2));
    const maxX = Math.min(W - 1, Math.ceil(Math.max(x1, x2) + thickness + 2));
    const minY = Math.max(0, Math.floor(Math.min(y1, y2) - thickness - 2));
    const maxY = Math.min(H - 1, Math.ceil(Math.max(y1, y2) + thickness + 2));
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy || 1;
    for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
            const u = clamp(((x - x1) * dx + (y - y1) * dy) / len2, 0, 1);
            const px = x1 + u * dx, py = y1 + u * dy;
            const d = Math.hypot(x - px, y - py);
            const cov = clamp(1 - (d - thickness * 0.5) / 1.3, 0, 1);
            if (cov > 0) blendPixel(buf, x, y, color[0], color[1], color[2], cov * alpha);
        }
    }
}

// Draw glowing shield silhouette + checkmark or exclamation inside
function drawShield(buf, cx, cy, scale, t, primary, mode = "check") {
    const bob = Math.sin(t * Math.PI * 2) * 3.5;
    const sy = cy + bob;
    const sweepPos = -1.2 + ((t * 2.4) % 2.4); // diagonal shimmer sweep

    const x0 = Math.max(0, Math.floor(cx - 46 * scale));
    const x1 = Math.min(W - 1, Math.ceil(cx + 46 * scale));
    const y0 = Math.max(0, Math.floor(sy - 48 * scale));
    const y1 = Math.min(H - 1, Math.ceil(sy + 48 * scale));

    for (let y = y0; y <= y1; y++) {
        for (let x = x0; x <= x1; x++) {
            const nx = (x - cx) / (30 * scale);
            const ny = (y - sy) / (34 * scale);
            // Shield SDF approximation
            const ax = Math.abs(nx);
            const topEdge = -0.92 + ax * 0.16;
            const sideEdge = ny < 0.05 ? 0.92 : 0.92 * Math.max(0, 1 - Math.pow((ny - 0.05) / 1.05, 1.55));
            const inside = ny >= topEdge && ny <= 1.06 && ax <= sideEdge;
            if (!inside) continue;

            const edgeDist = Math.min(ny - topEdge, sideEdge - ax, 1.06 - ny);
            const border = edgeDist < 0.1 ? 1 : 0;

            // Metallic obsidian fill + diagonal specular sheen
            const sheenBand = Math.exp(-Math.pow((nx + ny * 0.7 - sweepPos) * 4.5, 2));
            const grad = clamp(0.5 - ny * 0.35, 0, 1);
            let r = lerp(18, primary[0] * 0.42, grad) + sheenBand * 165;
            let g = lerp(20, primary[1] * 0.42, grad) + sheenBand * 175;
            let b = lerp(24, primary[2] * 0.42, grad) + sheenBand * 170;

            if (border) {
                r = lerp(primary[0], 255, 0.35 + sheenBand * 0.5);
                g = lerp(primary[1], 255, 0.35 + sheenBand * 0.5);
                b = lerp(primary[2], 255, 0.35 + sheenBand * 0.5);
            }
            blendPixel(buf, x, y, clamp(r, 0, 255), clamp(g, 0, 255), clamp(b, 0, 255), 0.95);
        }
    }

    if (mode === "check") {
        // Crisp white-emerald checkmark
        drawSegment(buf, cx - 11 * scale, sy + 1 * scale, cx - 3 * scale, sy + 9 * scale, 3.6 * scale, [245, 255, 250], 1);
        drawSegment(buf, cx - 3 * scale, sy + 9 * scale, cx + 13 * scale, sy - 9 * scale, 3.6 * scale, [245, 255, 250], 1);
    } else if (mode === "alert") {
        // Exclamation mark
        drawSegment(buf, cx, sy - 11 * scale, cx, sy + 3 * scale, 3.6 * scale, [255, 248, 225], 1);
        drawGlow(buf, cx, sy + 11 * scale, 4.2 * scale, [255, 248, 225], 1.1);
    } else if (mode === "lock") {
        // Crisp padlock body + shackle
        for (let a = Math.PI; a <= Math.PI * 2; a += 0.08) {
            const px = cx + Math.cos(a) * 8 * scale;
            const py = sy - 5 * scale + Math.sin(a) * 8 * scale;
            drawGlow(buf, px, py, 2.2 * scale, [240, 245, 255], 0.85);
        }
        for (let y = Math.round(sy - 4 * scale); y <= Math.round(sy + 12 * scale); y++) {
            for (let x = Math.round(cx - 11 * scale); x <= Math.round(cx + 11 * scale); x++) {
                blendPixel(buf, x, y, 238, 242, 255, 0.92);
            }
        }
        drawGlow(buf, cx, sy + 4 * scale, 3.2 * scale, [20, 20, 28], 0.9);
    }
}

// Base dark obsidian radial backdrop
function initBackdrop(primary, secondary, t) {
    const buf = new Float32Array(W * H * 3);
    const drift = Math.sin(t * Math.PI * 2) * 28;
    for (let y = 0; y < H; y++) {
        for (let x = 0; x < W; x++) {
            const i = (y * W + x) * 3;
            // Base obsidian #09090b -> #111114
            const dCenter = Math.hypot((x - W * 0.5) / (W * 0.65), (y - H * 0.45) / (H * 0.9));
            const base = clamp(1 - dCenter, 0, 1);
            buf[i] = 9 + base * 10;
            buf[i + 1] = 9 + base * 11;
            buf[i + 2] = 11 + base * 14;
        }
    }
    // Soft drifting ambient aurora blobs
    drawGlow(buf, W * 0.3 + drift, H * 0.25, 165, primary, 0.22);
    drawGlow(buf, W * 0.72 - drift, H * 0.72, 155, secondary, 0.18);
    return buf;
}

// ---------------- 5 Banner Generators ----------------
const BANNERS = [
    {
        file: "hero-welcome.gif",
        primary: [52, 211, 153],    // emerald
        secondary: [129, 140, 248], // indigo
        render(buf, t) {
            draw3DGrid(buf, t, [52, 211, 153]);
            const cx = W * 0.5, cy = H * 0.48;
            const pulse = 0.75 + 0.25 * Math.sin(t * Math.PI * 2);
            drawGlow(buf, cx, cy, 78, [52, 211, 153], 0.34 * pulse);
            draw3DRing(buf, cx, cy, 118, 36, -0.22, t * Math.PI * 2, [52, 211, 153], false);
            draw3DRing(buf, cx, cy, 94, 30, 0.32, -t * Math.PI * 2 + 1.2, [129, 140, 248], true);
            draw3DRing(buf, cx, cy, 62, 22, -0.05, t * Math.PI * 4, [244, 244, 245], false);
            // Central glowing core orb
            drawGlow(buf, cx, cy, 28, [52, 211, 153], 0.85 * pulse);
            drawGlow(buf, cx, cy, 13, [255, 255, 255], 0.95);
            // Orbiting light particles
            for (let k = 0; k < 6; k++) {
                const a = t * Math.PI * 2 + k * (Math.PI / 3);
                const px = cx + Math.cos(a) * (135 + (k % 2) * 28);
                const py = cy + Math.sin(a) * (40 + (k % 3) * 8);
                drawGlow(buf, px, py, 5.5, k % 2 === 0 ? [52, 211, 153] : [165, 180, 252], 0.8);
            }
        },
    },
    {
        file: "hero-verified.gif",
        primary: [52, 211, 153],    // emerald
        secondary: [16, 185, 129],  // deep emerald
        render(buf, t) {
            draw3DGrid(buf, t, [52, 211, 153]);
            const cx = W * 0.5, cy = H * 0.5;
            const pulse = 0.8 + 0.2 * Math.sin(t * Math.PI * 2);
            drawGlow(buf, cx, cy, 85, [52, 211, 153], 0.4 * pulse);
            draw3DRing(buf, cx, cy, 112, 34, -0.18, t * Math.PI * 2, [52, 211, 153], false);
            draw3DRing(buf, cx, cy, 88, 28, 0.28, -t * Math.PI * 2, [110, 231, 183], true);
            drawShield(buf, cx, cy, 1.05, t, [52, 211, 153], "check");
            // Floating celebration sparks
            for (let k = 0; k < 5; k++) {
                const a = t * Math.PI * 2 + k * 1.25;
                const px = cx + Math.cos(a) * 145;
                const py = cy + Math.sin(a * 2) * 34;
                drawGlow(buf, px, py, 4.5, [110, 231, 183], 0.75);
            }
        },
    },
    {
        file: "hero-reverify.gif",
        primary: [251, 191, 36],    // amber
        secondary: [244, 63, 94],   // rose
        render(buf, t) {
            const cx = W * 0.5, cy = H * 0.5;
            // Expanding concentric radar pulses
            for (let r = 0; r < 3; r++) {
                const prog = (t + r / 3) % 1;
                const rad = 26 + prog * 110;
                const fade = (1 - prog) * 0.7;
                draw3DRing(buf, cx, cy, rad, rad * 0.55, 0, prog * Math.PI * 2, [251, 191, 36], false);
                drawGlow(buf, cx, cy, 65, [251, 191, 36], 0.14 * fade);
            }
            drawShield(buf, cx, cy, 1.0, t, [251, 191, 36], "alert");
        },
    },
    {
        file: "hero-completed.gif",
        primary: [52, 211, 153],    // emerald
        secondary: [239, 68, 68],   // destination red
        render(buf, t) {
            draw3DGrid(buf, t, [52, 211, 153]);
            const x1 = 96, y1 = 104;
            const x2 = W - 96, y2 = 72;
            const ctrlX = W * 0.5, ctrlY = 26;

            // Quadratic bezier helper
            const bez = (u) => {
                const inv = 1 - u;
                return [
                    inv * inv * x1 + 2 * inv * u * ctrlX + u * u * x2,
                    inv * inv * y1 + 2 * inv * u * ctrlY + u * u * y2,
                ];
            };

            // Draw dashed glowing route track
            for (let i = 0; i <= 160; i++) {
                const u = i / 160;
                const [px, py] = bez(u);
                const dashed = Math.sin(u * 48) > -0.25;
                if (dashed) {
                    const col = [
                        lerp(52, 239, u),
                        lerp(211, 68, u),
                        lerp(153, 68, u),
                    ];
                    drawGlow(buf, px, py, 2.2, col, 0.55);
                }
            }

            // Racing luminous comet / car pulse along the route arc
            for (let tail = 0; tail < 22; tail++) {
                const u = t - tail * 0.012;
                if (u < 0 || u > 1) continue;
                const [px, py] = bez(u);
                const fade = Math.pow(1 - tail / 22, 1.8);
                drawGlow(buf, px, py, 9 * fade + 2, [52, 211, 153], 0.75 * fade);
                if (tail === 0) {
                    drawGlow(buf, px, py, 5, [255, 255, 255], 1.0);
                }
            }

            // Pulsing Pickup Beacon (Emerald)
            const pPulse = 0.75 + 0.25 * Math.sin(t * Math.PI * 2);
            drawGlow(buf, x1, y1, 28 * pPulse, [52, 211, 153], 0.65);
            drawGlow(buf, x1, y1, 9, [255, 255, 255], 0.95);

            // Pulsing Destination Beacon (Red/Rose)
            const dPulse = 0.75 + 0.25 * Math.cos(t * Math.PI * 2);
            drawGlow(buf, x2, y2, 28 * dPulse, [239, 68, 68], 0.65);
            drawGlow(buf, x2, y2, 9, [255, 255, 255], 0.95);
        },
    },
    {
        file: "hero-otp.gif",
        primary: [129, 140, 248],   // indigo
        secondary: [52, 211, 153],  // emerald
        render(buf, t) {
            draw3DGrid(buf, t, [129, 140, 248]);
            const cx = W * 0.5, cy = H * 0.5;
            const pulse = 0.8 + 0.2 * Math.sin(t * Math.PI * 2);
            drawGlow(buf, cx, cy, 80, [129, 140, 248], 0.36 * pulse);
            draw3DRing(buf, cx, cy, 114, 34, 0.24, t * Math.PI * 2, [129, 140, 248], false);
            draw3DRing(buf, cx, cy, 86, 26, -0.32, -t * Math.PI * 2, [52, 211, 153], true);
            drawShield(buf, cx, cy, 1.0, t, [129, 140, 248], "lock");
        },
    },
];

for (const b of BANNERS) {
    const palette = buildPalette(b.primary, b.secondary);
    const frames = [];
    for (let f = 0; f < FRAMES; f++) {
        const t = f / FRAMES;
        const rgb = initBackdrop(b.primary, b.secondary, t);
        b.render(rgb, t);
        frames.push(quantizeFrame(rgb, palette));
    }
    const gif = encodeGIF(W, H, frames, palette, DELAY_CS);
    const outPath = path.join(OUT_DIR, b.file);
    fs.writeFileSync(outPath, gif);
    console.log(`✅ Generated ${b.file} (${(gif.length / 1024).toFixed(1)} KB)`);
}
