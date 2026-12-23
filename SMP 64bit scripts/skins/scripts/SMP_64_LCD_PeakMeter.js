'use strict';

		      // -============ AUTHOR L.E.D. ===========- \\
		     // -======= SMP 64bit Peakmeter V3.6 ======- \\
		    // -===== Peakmeter + Spectrum Analyzer ======- \\
 
    // ===================*** Foobar2000 64bit ***================== \\
   // ======= For Spider Monkey Panel 64bit, author: marc2003 ======= \\
  // ====== ==================================================  ====== \\

/* 
 * Custom License for foobar2000 Themes
 * Copyright (c) 2026 [L.E.D.]
 * Allowed: Non-commercial use and modification.
 * Prohibited: Paid products/themes, subscriptions, or cloud-bundled services.
 * See License.txt.
 */

window.DefineScript('SMP 64bit LCD Peak Meter VFX', { 
    author: 'L.E.D.', 
    version: '3.6', 
    features: { grab_focus: true } 
});

if ('DrawMode' in window) window.DrawMode = 0; // 0 = GDI+, 1 = Direct2D
window.DlgCode  = 0x0004; // DLGC_WANTALLKEYS

const HAS_AUDIO_CHUNK = typeof fb.GetAudioChunk === 'function';

// ============================================================================================
// 1. CONSTANTS, MENU BUILDER & SYSTEM SCALING
// ============================================================================================
class MeterConstants {
    static SCRIPT_NAME = 'LCD Peak Meter VFX';
    static VERSION     = '3.6';

    static LIFECYCLE = { BOOT: 0, INIT: 1, LIVE: 2, SHUTDOWN: 3 };

    static VK_CONTROL = 0x11;
    static VK_LEFT    = 0x25;
    static VK_UP      = 0x26;
    static VK_RIGHT   = 0x27;
    static VK_DOWN    = 0x28;

    static MIN_DB = -60;
    static DEFAULT_SEGMENTS = 60;
    static SEGMENT_COUNTS = [15, 30, 45, 60, 75, 90];
    static EXTRA_SEGMENT_MAX = 3;
    static LAYOUT_OPTIONS = ['Vertical', 'Horizontal'];
    static METER_MODE_OPTIONS = ['Peak', 'RMS', 'Peak + RMS'];
    static SPEED_OPTIONS = ['Slow', 'Medium', 'Fast'];
    static QUALITY_PRESET_OPTIONS = ['Low', 'Balanced', 'High'];
    static METER_RANGE_OPTIONS = [-60, -48, -36];
    static PEAK_HOLD_MIN_MS = 100;
    static PEAK_HOLD_MAX_MS = 10000;

    static DISPLAY_MODE_OPTIONS = ['Peak Meter', 'Spectrum Analyzer'];
    static SPECTRUM_BAR_COUNTS = [10, 20, 30, 40, 50, 60, 70, 80, 100, 120];
    static DEFAULT_SPECTRUM_BARS = 30;
    static SPECTRUM_FFT_SIZE = 2048;
    static SPECTRUM_FFT_SIZE_FULL   = 2048;
    static SPECTRUM_FFT_SIZE_MEDIUM = 1024;
    static SPECTRUM_FFT_SIZE_LOW    = 512;
    static SPECTRUM_MIN_DB = -70;
    static SPECTRUM_MIN_FREQ = 30;
    static SPECTRUM_MAX_FREQ_CAP = 18000;
    static SPECTRUM_BAR_GAP_RATIO = 0.25;
    static SPECTRUM_PEAK_HOLD_MS = 900;
    static SPECTRUM_PEAK_FALL_PER_SECOND = 1.1;

    static MASTER_TIMER_MS = 33;
    static SPECTRUM_FPS_FULL_MS   = 33;
    static SPECTRUM_FPS_MEDIUM_MS = 50;
    static SPECTRUM_FPS_LOW_MS    = 67;

    static SPECTRUM_DIRTY_QUANTISE  = 4096;
    static SPECTRUM_DIRTY_THRESHOLD = 12;
    static PEAK_HOLD_MS = 1400;
    static PEAK_FALL_DB_PER_SECOND = 18;

    static DB_SCALE_TICKS = [
        { label: '0', db: 0 },
        { label: '-3', db: -3 },
        { label: '-6', db: -6 },
        { label: '-10', db: -10 },
        { label: '-20', db: -20 },
        { label: '-30', db: -30 },
        { label: '-40', db: -40 },
        { label: '-50', db: -50 },
        { label: '-60', db: -60 }
    ];

    static OPACITY_STEP = 5;
    static OPACITY_SLIDER_TARGETS = [
        'Glow', 'Phosphor', 'Scanlines', 'Reflection', 'OnSegments', 'OffSegments'
    ];

    static OPACITY_TOGGLE_KEYS = {
        Glow: 'showGlow',
        Phosphor: 'showPhosphor',
        Scanlines: 'showScanlines',
        Reflection: 'showReflection'
    };

    static OPACITY_VALUE_KEYS = {
        Glow: 'glowOpacity',
        Phosphor: 'phosphorOpacity',
        Scanlines: 'scanlineOpacity',
        Reflection: 'reflectionOpacity',
        OnSegments: 'onSegmentOpacity',
        OffSegments: 'offSegmentOpacity'
    };

    static WARNING_ZONE_THRESHOLD = 0.89;
    static SUBPEAK_ZONE_FRACTION  = 0.15;
    static SUBPEAK_ZONE_THRESHOLD = 0.89 - 0.15;

    // User-selectable gradient modes (0 to 5)
    static GRADIENT_STYLE_SOLID          = 0;
    static GRADIENT_STYLE_STRIP          = 1;
    static GRADIENT_STYLE_CROSS          = 2;
    static GRADIENT_STYLE_CROSS_VARIANT  = 3;
    static GRADIENT_STYLE_CROSS_BLEND    = 4;
    static GRADIENT_STYLE_FULL           = 5;
    static GRADIENT_STYLE_MIN            = 0;
    static GRADIENT_STYLE_MAX            = 5;

    // Internal sub-pass shader primitives
    static GRADIENT_STYLE_ACTIVE_SWEEP   = 6;
    static GRADIENT_STYLE_SUBPEAK_SWEEP  = 7;
    static GRADIENT_STYLE_WARNING_SWEEP  = 8;
    static GRADIENT_STYLE_ACTIVE_BEVEL   = 9;
    static GRADIENT_STYLE_SUBPEAK_BEVEL  = 10;
    static GRADIENT_STYLE_WARNING_BEVEL  = 11;

    static GLOW_ITERATIONS = 2;
    static GLOW_ALPHA_MULT = 0.65;
    static REFLECTION_HEIGHT_RATIO = 0.45;

    static TEXT_LEFT_MIDDLE   = 0x00000004 | 0x00000020 | 0x00000100;
    static TEXT_CENTER_MIDDLE = 0x00000001 | 0x00000004 | 0x00000020 | 0x00000100;
    static TEXT_RIGHT_MIDDLE  = 0x00000002 | 0x00000004 | 0x00000020 | 0x00000100;
    static TEXT_CENTER_TOP    = 0x00000001 | 0x00000020 | 0x00000100;

    static BEZEL_EXTS = ['.png', '.jpg', '.jpeg', '.bmp', '.gif', '.webp'];
}

class MenuBuilder {
    #menu;
    #state;

    constructor(state = null, startId = 1) {
        this.#menu = window.CreatePopupMenu();
        this.#state = state || {
            nextId: startId,
            callbacks: new Map(),
            menus: []
        };
        this.#state.menus.push(this.#menu);
    }

    get raw() {
        return this.#menu;
    }

    addItem(label, callback, opts = {}) {
        const id = this.#state.nextId++;
        let flags = opts.disabled ? 0x0001 : 0;

        // Normal checked items use a checkbox tick (MF_CHECKED: 0x0008)
        if (opts.checked) flags |= 0x0008;

        this.#menu.AppendMenuItem(
            flags,
            id,
            GdiUtils.escapeMenuLabel(label)
        );

        // Only radio items use the mutual-exclusion bullet
        if (opts.radio && !opts.checked) {
            this.#menu.CheckMenuRadioItem(id, id, id);
        }

        if (typeof callback === 'function') {
            this.#state.callbacks.set(id, callback);
        }
        return this;
    }

    addSeparator() {
        this.#menu.AppendMenuSeparator();
        return this;
    }

    addSubMenu(title, buildFn, disabled = false) {
        const sub = new MenuBuilder(this.#state);
        buildFn(sub);
        sub.#menu.AppendTo(
            this.#menu,
            disabled ? 0x0001 : 0,
            GdiUtils.escapeMenuLabel(title)
        );
        return this;
    }

    track(x, y) {
        let selected = 0;
        try {
            selected = this.#menu.TrackPopupMenu(x, y);
        } finally {
            for (const m of this.#state.menus) {
                try { if (m && typeof m.Dispose === 'function') m.Dispose(); } catch {}
            }
            this.#state.menus.length = 0;
        }
        if (selected > 0) {
            const cb = this.#state.callbacks.get(selected);
            if (cb) cb();
        }
        return selected;
    }
}

let panelState = MeterConstants.LIFECYCLE.BOOT;

const SYSTEM_DPI = (typeof window.DPI === 'number' && window.DPI > 0) ? window.DPI : 96;
const DPI_SCALE  = SYSTEM_DPI / 96;

function scaleDpi(px) {
    return Math.round(px * DPI_SCALE);
}

function getEffectiveSpectrumSegments(span, requestedSegs) {
    const gap = Math.max(1, scaleDpi(1));
    const maxFit = Math.max(1, Math.floor((span + gap) / (1 + gap)));
    return Math.max(1, Math.min(Math.max(1, requestedSegs), maxFit));
}

function getProfilePath() {
    let p = fb.ProfilePath || '';
    if (p && !p.endsWith('\\') && !p.endsWith('/')) p += '\\';
    return p;
}

const PROFILE_BASE = getProfilePath();

window.MinWidth  = scaleDpi(80);
window.MinHeight = scaleDpi(40);

// Logical (96-DPI) setting bounds + scaled layout constants
const MARKER_AREA_LOGICAL_MIN      = 1;
const MARKER_AREA_LOGICAL_MAX      = 60;
const DEFAULT_MARKER_LOGICAL       = 14;
const PANEL_PAD_LOGICAL_MIN        = 0;
const PANEL_PAD_LOGICAL_MAX        = 30;
const DEFAULT_PANEL_PAD_LOGICAL    = 4;
const SIDE_PAD_LOGICAL_MAX         = 100;
const DEFAULT_SIDE_PAD_LOGICAL     = 4;

const SPECTRUM_MIN_BAR_WIDTH       = Math.max(1, scaleDpi(2));
const SPECTRUM_MIN_BAR_HEIGHT      = Math.max(1, scaleDpi(2));
const SPECTRUM_THROTTLE_FULL_PX    = scaleDpi(150);
const SPECTRUM_THROTTLE_MEDIUM_PX  = scaleDpi(80);
const MIN_VERTICAL_SEGMENT_HEIGHT  = Math.max(3, scaleDpi(5));
const MIN_HORIZONTAL_SEGMENT_WIDTH = Math.max(3, scaleDpi(5));
const MIN_SEGMENT_GAP              = Math.max(1, scaleDpi(1));
const LABEL_GAP                    = Math.max(1, scaleDpi(1));
const FLAT_PEAK_THICKNESS          = Math.max(2, scaleDpi(3));
const GLOW_STEP_PADDING            = Math.max(2, scaleDpi(5));
const SCANLINE_SPACING             = Math.max(2, scaleDpi(3));
const SLIDER_BAR_MAX_WIDTH         = scaleDpi(220);
const SLIDER_BAR_HEIGHT            = scaleDpi(6);

// ============================================================================================
// 2. MATH & FAST COLOR CONVERSIONS
// ============================================================================================
class GdiUtils {
    static get dpiScale() {
        return DPI_SCALE;
    }

    static scale(size) {
        return Math.round(size * DPI_SCALE);
    }

    static clamp(value, min, max) {
        if (min > max) max = min;
        const n = Number(value);
        return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : min;
    }

    static lerp(start, end, amount) {
        return start + (end - start) * amount;
    }

    static dbToMeter(db, maxDb, minDb) {
        const top = maxDb ?? 0;
        const floor = minDb ?? MeterConstants.MIN_DB;
        const range = top - floor;
        if (range <= 0) return 0;
        return this.clamp((db - floor) / range, 0, 1);
    }

    static colour(r, g, b) {
        const cr = r < 0 ? 0 : r > 255 ? 255 : r | 0;
        const cg = g < 0 ? 0 : g > 255 ? 255 : g | 0;
        const cb = b < 0 ? 0 : b > 255 ? 255 : b | 0;
        return (0xFF000000 | (cr << 16) | (cg << 8) | cb) >>> 0;
    }

    static RGB(r, g, b) {
        return this.colour(r, g, b);
    }

    static RGBA(r, g, b, a) {
        const ca = a < 0 ? 0 : a > 255 ? 255 : a | 0;
        const cr = r < 0 ? 0 : r > 255 ? 255 : r | 0;
        const cg = g < 0 ? 0 : g > 255 ? 255 : g | 0;
        const cb = b < 0 ? 0 : b > 255 ? 255 : b | 0;
        return ((ca << 24) | (cr << 16) | (cg << 8) | cb) >>> 0;
    }

    static withAlpha(rgb, alpha) {
        const clampedA = this.clamp(Math.round(alpha), 0, 255);
        return ((clampedA << 24) | (rgb & 0x00FFFFFF)) >>> 0;
    }

    static setAlpha(col, a) {
        return this.withAlpha(col, a);
    }

    static blendWithWhite(col, ratio) {
        const t = this.clamp(ratio, 0, 1);
        const r = Math.floor(((col >>> 16) & 255) + (255 - ((col >>> 16) & 255)) * t);
        const g = Math.floor(((col >>> 8) & 255) + (255 - ((col >>> 8) & 255)) * t);
        const b = Math.floor((col & 255) + (255 - (col & 255)) * t);
        return this.RGB(r, g, b);
    }

    static interpolateColour(first, second, amount) {
        return this.colour(
            this.lerp((first  >>> 16) & 255, (second >>> 16) & 255, amount),
            this.lerp((first  >>>  8) & 255, (second >>>  8) & 255, amount),
            this.lerp( first          & 255,  second          & 255, amount)
        );
    }

    static basename(path) {
        const s = String(path || '');
        const idx = Math.max(s.lastIndexOf('\\'), s.lastIndexOf('/'));
        return idx === -1 ? s : s.substring(idx + 1);
    }

    static sanitizePath(str) {
        if (!str || typeof str !== 'string') return '';
        const clean = str.replace(/^["']+|["']+$/g, '').trim();
        if (/^[a-zA-Z]:[\\\/]?$/.test(clean)) {
            return clean.substring(0, 2) + '\\';
        }
        if (/^\\\\[^\\]+\\[^\\]+[\\\/]?$/.test(clean)) {
            return clean.replace(/[\\\/]+$/, '') + '\\';
        }
        return clean.replace(/[\/\\]+$/, '');
    }

    static stripKnownExt(name, exts) {
        const str = String(name ?? '');
        const lower = str.toLowerCase();
        for (let i = 0; i < exts.length; i++) {
            if (lower.endsWith(exts[i])) {
                return str.substring(0, str.length - exts[i].length);
            }
        }
        return str;
    }

    static resolveProfilePath(pathStr) {
        const clean = this.sanitizePath(pathStr);
        if (!clean) return '';
        if (/^profile(?:[\\\/]|$)/i.test(clean)) {
            const sub = clean.replace(/^profile[\\\/]?/i, '').replace(/\//g, '\\');
            return this.sanitizePath(`${PROFILE_BASE}${sub}`);
        }
        return clean;
    }

    static escapeMenuLabel(str) {
        return String(str ?? '').replace(/(?<!&)&(?!&)/g, '&&');
    }

    static prompt(promptText, titleText, defaultVal) {
        try {
            const res = utils.InputBox(window.ID, promptText, titleText, String(defaultVal ?? ''), true);
            return (res === null || res === undefined) ? null : res;
        } catch {
            return null;
        }
    }

    static measureTextWidth(gr, text, font, fallbackW = 0) {
        if (!gr || !font) return fallbackW;
        const s = String(text ?? '');
        if (!s) return 0;
        if (typeof gr.CalcTextWidth === 'function') {
            try {
                const w = gr.CalcTextWidth(s, font);
                if (Number.isFinite(w) && w >= 0) return Math.ceil(w);
            } catch {}
        }
        try {
            const info = gr.MeasureString(s, font, 0, 0, 10000, 10000);
            if (info && Number.isFinite(info.Width) && info.Width >= 0) return Math.ceil(info.Width);
        } catch {}
        return fallbackW;
    }

    static to2DPoints(pts) {
        if (!Array.isArray(pts) || pts.length === 0) return [];
        if (Array.isArray(pts[0])) return pts;
        const res = [];
        for (let i = 0; i < pts.length - 1; i += 2) {
            res.push([pts[i], pts[i + 1]]);
        }
        return res;
    }

    static toFlatPoints(pts) {
        if (!Array.isArray(pts) || pts.length === 0) return [];
        if (!Array.isArray(pts[0])) return pts;
        const res = [];
        for (let i = 0; i < pts.length; i++) {
            res.push(pts[i][0], pts[i][1]);
        }
        return res;
    }

    static fillPolygon(g, color, fillMode, pts) {
        if (!g || !pts?.length) return;
        const flat = Array.isArray(pts[0]) ? this.toFlatPoints(pts) : pts;
        try {
            g.FillPolygon(color, fillMode, flat);
        } catch {
            try {
                const twoD = Array.isArray(pts[0]) ? pts : this.to2DPoints(pts);
                g.FillPolygon(color, fillMode, twoD);
            } catch {}
        }
    }

    static drawPolygon(g, color, lineWidth, pts) {
        if (!g || !pts?.length) return;
        const flat = Array.isArray(pts[0]) ? this.toFlatPoints(pts) : pts;
        try {
            g.DrawPolygon(color, lineWidth, flat);
        } catch {
            try {
                const twoD = Array.isArray(pts[0]) ? pts : this.to2DPoints(pts);
                g.DrawPolygon(color, lineWidth, twoD);
            } catch {}
        }
    }
}

// Segment Color Mapping Cache
const _segmentTableCache = new Map();

function getCachedSegmentColourTable(theme, segmentCount, extraSegments, minDb) {
    const extras = extraSegments || 0;
    const floor = minDb ?? MeterConstants.MIN_DB;
    const key = `${theme.name}|${theme.active}|${theme.subPeak}|${theme.warning}|${theme.text}|${segmentCount}|${extras}|${floor}`;
    
    let table = _segmentTableCache.get(key);
    if (table) return table;

    const ratio0dB = extras > 0 ? GdiUtils.clamp(-floor / (extras - floor), 0, 1) : 1.0;
    const base = Math.max(1, Math.round(segmentCount * ratio0dB));
    table = new Array(segmentCount);

    for (let i = 0; i < segmentCount; i++) {
        if (i >= base) {
            table[i] = theme.warning;
        } else {
            const progress = (i + 1) / base;
            table[i] = progress > MeterConstants.WARNING_ZONE_THRESHOLD
                ? theme.warning
                : progress > MeterConstants.SUBPEAK_ZONE_THRESHOLD
                    ? GdiUtils.interpolateColour(theme.subPeak, theme.text, progress * 0.28)
                    : GdiUtils.interpolateColour(theme.active, theme.text, progress * 0.28);
        }
    }

    if (_segmentTableCache.size > 48) {
        _segmentTableCache.delete(_segmentTableCache.keys().next().value);
    }
    _segmentTableCache.set(key, table);
    return table;
}

// ============================================================================================
// 3. GRADIENT RASTERIZER & 2D FOREGROUND TEXTURE CACHES (WITH RAW BITMAP ACCELERATION)
// ============================================================================================
function buildGradientColourStrip(theme, span, onAlpha, style) {
    const actR = (theme.active  >>> 16) & 255, actG = (theme.active  >>> 8) & 255, actB = theme.active  & 255;
    const txtR = (theme.text    >>> 16) & 255, txtG = (theme.text    >>> 8) & 255, txtB = theme.text    & 255;
    const wrnR = (theme.warning >>> 16) & 255, wrnG = (theme.warning >>> 8) & 255, wrnB = theme.warning & 255;
    const subR = (theme.subPeak >>> 16) & 255, subG = (theme.subPeak >>> 8) & 255, subB = theme.subPeak  & 255;
    const dimR = Math.round(actR * 0.40), dimG = Math.round(actG * 0.40), dimB = Math.round(actB * 0.40);
    const n = Math.max(1, span);
    const quant = style === MeterConstants.GRADIENT_STYLE_STRIP ? GdiUtils.clamp(Math.round(span * 0.2), 6, 20) : 0;
    const strip = new Array(n + 1);

    if (style === MeterConstants.GRADIENT_STYLE_ACTIVE_BEVEL || 
        style === MeterConstants.GRADIENT_STYLE_SUBPEAK_BEVEL || 
        style === MeterConstants.GRADIENT_STYLE_WARNING_BEVEL) {
        let br = actR, bg = actG, bb = actB;
        if (style === MeterConstants.GRADIENT_STYLE_SUBPEAK_BEVEL) { br = subR; bg = subG; bb = subB; }
        else if (style === MeterConstants.GRADIENT_STYLE_WARNING_BEVEL) { br = wrnR; bg = wrnG; bb = wrnB; }
        for (let i = 0; i <= n; i++) {
            const t = i / Math.max(1, n - 1);
            const f = 1.12 - 0.55 * t;
            strip[i] = GdiUtils.withAlpha(GdiUtils.colour(Math.round(br * f), Math.round(bg * f), Math.round(bb * f)), onAlpha);
        }
        return strip;
    }

    if (style === MeterConstants.GRADIENT_STYLE_ACTIVE_SWEEP || 
        style === MeterConstants.GRADIENT_STYLE_SUBPEAK_SWEEP || 
        style === MeterConstants.GRADIENT_STYLE_WARNING_SWEEP) {
        let br = actR, bg = actG, bb = actB;
        if (style === MeterConstants.GRADIENT_STYLE_SUBPEAK_SWEEP) { br = subR; bg = subG; bb = subB; }
        else if (style === MeterConstants.GRADIENT_STYLE_WARNING_SWEEP) { br = wrnR; bg = wrnG; bb = wrnB; }
        const dr = Math.round(br * 0.40), dg = Math.round(bg * 0.40), db = Math.round(bb * 0.40);
        for (let i = 0; i <= n; i++) {
            const t = i / Math.max(1, n - 1);
            let r, g, b;
            if (t < 0.5) {
                const u = t / 0.5;
                r = Math.round(GdiUtils.lerp(dr, br, u));
                g = Math.round(GdiUtils.lerp(dg, bg, u));
                b = Math.round(GdiUtils.lerp(db, bb, u));
            } else {
                const u = (t - 0.5) / 0.5;
                r = Math.round(GdiUtils.lerp(br, txtR, u * 0.4));
                g = Math.round(GdiUtils.lerp(bg, txtG, u * 0.4));
                b = Math.round(GdiUtils.lerp(bb, txtB, u * 0.4));
            }
            strip[i] = GdiUtils.withAlpha(GdiUtils.colour(r, g, b), onAlpha);
        }
        return strip;
    }

    for (let i = 0; i <= n; i++) {
        let pos = i / Math.max(1, n - 1);
        if (quant > 0) pos = Math.round(pos * quant) / quant;

        let r, g, b;
        if (pos >= MeterConstants.WARNING_ZONE_THRESHOLD) {
            const t = (pos - MeterConstants.WARNING_ZONE_THRESHOLD) / (1 - MeterConstants.WARNING_ZONE_THRESHOLD);
            const tt = t * t * (3 - 2 * t);
            r = Math.round(GdiUtils.lerp(subR, wrnR, tt));
            g = Math.round(GdiUtils.lerp(subG, wrnG, tt));
            b = Math.round(GdiUtils.lerp(subB, wrnB, tt));
        } else if (pos >= MeterConstants.SUBPEAK_ZONE_THRESHOLD) {
            const t = (pos - MeterConstants.SUBPEAK_ZONE_THRESHOLD) / (MeterConstants.WARNING_ZONE_THRESHOLD - MeterConstants.SUBPEAK_ZONE_THRESHOLD);
            const tt = t * t * (3 - 2 * t);
            r = Math.round(GdiUtils.lerp(actR, subR, tt));
            g = Math.round(GdiUtils.lerp(actG, subG, tt));
            b = Math.round(GdiUtils.lerp(actB, subB, tt));
        } else {
            const norm = pos / MeterConstants.SUBPEAK_ZONE_THRESHOLD;
            if (norm < 0.5) {
                const t = norm / 0.5;
                r = Math.round(GdiUtils.lerp(dimR, actR, t));
                g = Math.round(GdiUtils.lerp(dimG, actG, t));
                b = Math.round(GdiUtils.lerp(dimB, actB, t));
            } else {
                const t = (norm - 0.5) / 0.5;
                r = Math.round(GdiUtils.lerp(actR, txtR, t * 0.4));
                g = Math.round(GdiUtils.lerp(actG, txtG, t * 0.4));
                b = Math.round(GdiUtils.lerp(actB, txtB, t * 0.4));
            }
        }
        strip[i] = GdiUtils.withAlpha(GdiUtils.colour(r, g, b), onAlpha);
    }
    return strip;
}

class GradientStripCache {
    #map = new Map();
    #bmpMap = new Map();
    #failedBmpKeys = new Set();

    get(theme, span, onAlpha, style) {
        const sig = `${theme.active}|${theme.text}|${theme.warning}|${theme.subPeak}|${span}|${onAlpha}|${style}`;
        let strip = this.#map.get(sig);
        if (strip) {
            this.#map.delete(sig);
            this.#map.set(sig, strip);
            return strip;
        }

        strip = buildGradientColourStrip(theme, span, onAlpha, style);
        if (this.#map.size >= 32) {
            const oldest = this.#map.keys().next().value;
            this.#map.delete(oldest);
        }
        this.#map.set(sig, strip);
        return strip;
    }

    getBitmap(theme, span, onAlpha, style, isVertical) {
        if (span <= 0) return null;
        const sig = `${theme.active}|${theme.text}|${theme.warning}|${theme.subPeak}|${span}|${onAlpha}|${style}|${isVertical ? 'V' : 'H'}`;
        if (this.#bmpMap.has(sig)) {
            const cachedBmp = this.#bmpMap.get(sig);
            this.#bmpMap.delete(sig);
            this.#bmpMap.set(sig, cachedBmp);
            return cachedBmp;
        }
        if (this.#failedBmpKeys.has(sig)) return null;

        const strip = this.get(theme, span, onAlpha, style);
        const w = isVertical ? 1 : span;
        const h = isVertical ? span : 1;

        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create gradient strip bitmap');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain gradient strip graphics');

            if (isVertical) {
                for (let y = 0; y < span; y++) {
                    g.FillSolidRect(0, span - 1 - y, 1, 1, strip[y]);
                }
            } else {
                for (let x = 0; x < span; x++) {
                    g.FillSolidRect(x, 0, 1, 1, strip[x]);
                }
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try { bmp.ReleaseGraphics(g); } catch { failed = true; }
            }
            g = null;
        }

        if (!failed && bmp) {
            if (this.#bmpMap.size >= 32) {
                const oldestKey = this.#bmpMap.keys().next().value;
                const evictedBmp = this.#bmpMap.get(oldestKey);
                try { evictedBmp?.Dispose(); } catch {}
                this.#bmpMap.delete(oldestKey);
            }
            this.#bmpMap.set(sig, bmp);
            const result = bmp;
            bmp = null;
            return result;
        }

        if (bmp) {
            try { bmp.Dispose(); } catch {}
        }
        this.#failedBmpKeys.add(sig);
        return null;
    }

    dispose() {
        for (const bmp of this.#bmpMap.values()) {
            try { bmp?.Dispose(); } catch {}
        }
        this.#bmpMap.clear();
        this.#failedBmpKeys.clear();
        this.#map.clear();
    }
}

// 2D Pre-Rendered Foreground Texture for Peak Channels (1-Blit Slicing + RawBitmap)
class MeterForegroundCache {
    #key = '';
    #failedKey = '';
    #bmp = null;
    #rawBmp = null;

    get(chW, chH, vertical, theme, flatMode, flatGradient, onOpacity, gradCache, geometry, minDb) {
        if (chW <= 0 || chH <= 0) return { bmp: null, rawBmp: null };
        const floor = minDb ?? geometry.minDb ?? MeterConstants.MIN_DB;
        const key = `${chW}|${chH}|${vertical ? 'V' : 'H'}|${theme.name}|${theme.active}|${theme.subPeak}|${theme.warning}|${theme.text}|${flatMode ? 1 : 0}|${flatGradient}|${onOpacity}|${geometry.segmentCount}|${geometry.extraSegments || 0}|${floor}`;
        if (key === this.#key && this.#bmp) {
            return { bmp: this.#bmp, rawBmp: this.#rawBmp };
        }
        if (key === this.#failedKey) {
            return { bmp: null, rawBmp: null };
        }

        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(chW, chH);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create meter foreground bitmap');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain meter foreground graphics');

            const onAlpha = onOpacity ?? 255;

            if (flatMode) {
                if (flatGradient === MeterConstants.GRADIENT_STYLE_SOLID) {
                    const warnDist = vertical ? Math.round(chH * (1 - MeterConstants.WARNING_ZONE_THRESHOLD)) : Math.round(chW * (1 - MeterConstants.WARNING_ZONE_THRESHOLD));
                    const subDist  = vertical ? Math.round(chH * MeterConstants.SUBPEAK_ZONE_FRACTION) : Math.round(chW * MeterConstants.SUBPEAK_ZONE_FRACTION);
                    const activeCol = GdiUtils.withAlpha(theme.active, onAlpha);
                    const subCol    = GdiUtils.withAlpha(theme.subPeak, onAlpha);
                    const warnCol   = GdiUtils.withAlpha(theme.warning, onAlpha);

                    if (vertical) {
                        const clampedSub = Math.min(subDist, Math.max(0, chH - warnDist));
                        g.FillSolidRect(0, 0, chW, warnDist, warnCol);
                        g.FillSolidRect(0, warnDist, chW, clampedSub, subCol);
                        g.FillSolidRect(0, warnDist + clampedSub, chW, Math.max(0, chH - (warnDist + clampedSub)), activeCol);
                    } else {
                        const warnX = Math.max(0, chW - warnDist);
                        const subX  = Math.max(0, warnX - subDist);
                        g.FillSolidRect(0, 0, subX, chH, activeCol);
                        g.FillSolidRect(subX, 0, Math.max(0, warnX - subX), chH, subCol);
                        g.FillSolidRect(warnX, 0, Math.max(0, chW - warnX), chH, warnCol);
                    }
                } else if (flatGradient === MeterConstants.GRADIENT_STYLE_CROSS_BLEND || 
                           flatGradient === MeterConstants.GRADIENT_STYLE_CROSS_VARIANT || 
                           flatGradient === MeterConstants.GRADIENT_STYLE_CROSS) {
                    if (vertical) {
                        const sweepAct = gradCache.get(theme, chW, onAlpha, flatGradient === MeterConstants.GRADIENT_STYLE_CROSS ? MeterConstants.GRADIENT_STYLE_ACTIVE_BEVEL : MeterConstants.GRADIENT_STYLE_ACTIVE_SWEEP);
                        const sweepSub = gradCache.get(theme, chW, onAlpha, flatGradient === MeterConstants.GRADIENT_STYLE_CROSS ? MeterConstants.GRADIENT_STYLE_SUBPEAK_BEVEL : MeterConstants.GRADIENT_STYLE_SUBPEAK_SWEEP);
                        const sweepWrn = gradCache.get(theme, chW, onAlpha, flatGradient === MeterConstants.GRADIENT_STYLE_CROSS ? MeterConstants.GRADIENT_STYLE_WARNING_BEVEL : MeterConstants.GRADIENT_STYLE_WARNING_SWEEP);
                        const warnY = Math.round(chH * (1 - MeterConstants.WARNING_ZONE_THRESHOLD));
                        const subY  = Math.round(chH * (1 - MeterConstants.SUBPEAK_ZONE_THRESHOLD));

                        for (let col = 0; col < chW; col++) {
                            g.FillSolidRect(col, 0, 1, warnY, sweepWrn[col]);
                            g.FillSolidRect(col, warnY, 1, subY - warnY, sweepSub[col]);
                            g.FillSolidRect(col, subY, 1, chH - subY, sweepAct[col]);
                        }
                    } else {
                        const sweepAct = gradCache.get(theme, chH, onAlpha, flatGradient === MeterConstants.GRADIENT_STYLE_CROSS ? MeterConstants.GRADIENT_STYLE_ACTIVE_BEVEL : MeterConstants.GRADIENT_STYLE_ACTIVE_SWEEP);
                        const sweepSub = gradCache.get(theme, chH, onAlpha, flatGradient === MeterConstants.GRADIENT_STYLE_CROSS ? MeterConstants.GRADIENT_STYLE_SUBPEAK_BEVEL : MeterConstants.GRADIENT_STYLE_SUBPEAK_SWEEP);
                        const sweepWrn = gradCache.get(theme, chH, onAlpha, flatGradient === MeterConstants.GRADIENT_STYLE_CROSS ? MeterConstants.GRADIENT_STYLE_WARNING_BEVEL : MeterConstants.GRADIENT_STYLE_WARNING_SWEEP);
                        const warnX = Math.round(chW * MeterConstants.WARNING_ZONE_THRESHOLD);
                        const subX  = Math.round(chW * MeterConstants.SUBPEAK_ZONE_THRESHOLD);

                        for (let row = 0; row < chH; row++) {
                            g.FillSolidRect(0, row, subX, 1, sweepAct[row]);
                            g.FillSolidRect(subX, row, warnX - subX, 1, sweepSub[row]);
                            g.FillSolidRect(warnX, row, chW - warnX, 1, sweepWrn[row]);
                        }
                    }
                } else {
                    const stripBmp = gradCache.getBitmap(theme, vertical ? chH : chW, onAlpha, flatGradient, vertical);
                    if (stripBmp) {
                        g.DrawImage(stripBmp, 0, 0, chW, chH, 0, 0, stripBmp.Width, stripBmp.Height);
                    }
                }
            } else {
                const colors = getCachedSegmentColourTable(theme, geometry.segmentCount, geometry.extraSegments || 0, floor);
                const ch = geometry.channels[0];
                for (let i = 0; i < geometry.segmentCount; i++) {
                    const seg = ch.segments[i];
                    const rx = seg.x - ch.x;
                    const ry = seg.y - ch.y;
                    g.FillSolidRect(rx, ry, seg.w, seg.h, GdiUtils.withAlpha(colors[i], onAlpha));
                }
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try { bmp.ReleaseGraphics(g); } catch { failed = true; }
            }
            g = null;
        }

        if (!failed && bmp) {
            this.dispose();
            this.#bmp = bmp;
            this.#key = key;
            this.#failedKey = '';
            bmp = null;
            if (typeof this.#bmp.CreateRawBitmap === 'function') {
                try { this.#rawBmp = this.#bmp.CreateRawBitmap(); } catch { this.#rawBmp = null; }
            }
            return { bmp: this.#bmp, rawBmp: this.#rawBmp };
        }

        if (bmp) {
            try { bmp.Dispose(); } catch {}
        }
        this.#failedKey = key;
        return { bmp: null, rawBmp: null };
    }

    dispose() {
        if (this.#rawBmp) {
            try { this.#rawBmp.Dispose(); } catch {}
            this.#rawBmp = null;
        }
        if (this.#bmp) {
            try { this.#bmp.Dispose(); } catch {}
            this.#bmp = null;
        }
        this.#key = '';
        this.#failedKey = '';
    }
}

// 2D Pre-Rendered Spectrum Bar Texture (1-Blit Slicing + RawBitmap for Spectrum)
class SpectrumForegroundCache {
    #key = '';
    #failedKey = '';
    #bmp = null;
    #rawBmp = null;
    #segOffsets = null;
    #effSegs = 0;

    get(barW, barH, vertical, theme, flatMode, flatGradient, onOpacity, gradCache, segmentCount) {
        if (barW <= 0 || barH <= 0) return { bmp: null, rawBmp: null, segOffsets: null, effSegs: 0 };
        const effSegs = flatMode ? segmentCount : getEffectiveSpectrumSegments(vertical ? barH : barW, segmentCount);
        const key = `${barW}|${barH}|${vertical ? 'V' : 'H'}|${theme.name}|${theme.active}|${theme.subPeak}|${theme.warning}|${theme.text}|${flatMode ? 1 : 0}|${flatGradient}|${onOpacity}|${effSegs}`;
        if (key === this.#key && this.#bmp) {
            return { bmp: this.#bmp, rawBmp: this.#rawBmp, segOffsets: this.#segOffsets, effSegs: this.#effSegs };
        }
        if (key === this.#failedKey) {
            return { bmp: null, rawBmp: null, segOffsets: null, effSegs: 0 };
        }

        let bmp = null, g = null, failed = false;
        let nextOffsets = null;
        try {
            bmp = gdi.CreateImage(barW, barH);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create spectrum foreground bitmap');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain spectrum foreground graphics');

            const onAlpha = onOpacity ?? 255;

            if (flatMode) {
                if (flatGradient === MeterConstants.GRADIENT_STYLE_SOLID) {
                    const warnDist = vertical ? Math.round(barH * (1 - MeterConstants.WARNING_ZONE_THRESHOLD)) : Math.round(barW * (1 - MeterConstants.WARNING_ZONE_THRESHOLD));
                    const subDist  = vertical ? Math.round(barH * MeterConstants.SUBPEAK_ZONE_FRACTION) : Math.round(barW * MeterConstants.SUBPEAK_ZONE_FRACTION);
                    const activeCol = GdiUtils.withAlpha(theme.active, onAlpha);
                    const subCol    = GdiUtils.withAlpha(theme.subPeak, onAlpha);
                    const warnCol   = GdiUtils.withAlpha(theme.warning, onAlpha);

                    if (vertical) {
                        const clampedSub = Math.min(subDist, Math.max(0, barH - warnDist));
                        g.FillSolidRect(0, 0, barW, warnDist, warnCol);
                        g.FillSolidRect(0, warnDist, barW, clampedSub, subCol);
                        g.FillSolidRect(0, warnDist + clampedSub, barW, Math.max(0, barH - (warnDist + clampedSub)), activeCol);
                    } else {
                        const warnX = Math.max(0, barW - warnDist);
                        const subX  = Math.max(0, warnX - subDist);
                        g.FillSolidRect(0, 0, subX, barH, activeCol);
                        g.FillSolidRect(subX, 0, Math.max(0, warnX - subX), barH, subCol);
                        g.FillSolidRect(warnX, 0, Math.max(0, barW - warnX), barH, warnCol);
                    }
                } else if (flatGradient === MeterConstants.GRADIENT_STYLE_CROSS_BLEND || 
                           flatGradient === MeterConstants.GRADIENT_STYLE_CROSS_VARIANT || 
                           flatGradient === MeterConstants.GRADIENT_STYLE_CROSS) {
                    if (vertical) {
                        const sweepAct = gradCache.get(theme, barW, onAlpha, flatGradient === MeterConstants.GRADIENT_STYLE_CROSS ? MeterConstants.GRADIENT_STYLE_ACTIVE_BEVEL : MeterConstants.GRADIENT_STYLE_ACTIVE_SWEEP);
                        const sweepSub = gradCache.get(theme, barW, onAlpha, flatGradient === MeterConstants.GRADIENT_STYLE_CROSS ? MeterConstants.GRADIENT_STYLE_SUBPEAK_BEVEL : MeterConstants.GRADIENT_STYLE_SUBPEAK_SWEEP);
                        const sweepWrn = gradCache.get(theme, barW, onAlpha, flatGradient === MeterConstants.GRADIENT_STYLE_CROSS ? MeterConstants.GRADIENT_STYLE_WARNING_BEVEL : MeterConstants.GRADIENT_STYLE_WARNING_SWEEP);
                        const warnY = Math.round(barH * (1 - MeterConstants.WARNING_ZONE_THRESHOLD));
                        const subY  = Math.round(barH * (1 - MeterConstants.SUBPEAK_ZONE_THRESHOLD));

                        for (let col = 0; col < barW; col++) {
                            g.FillSolidRect(col, 0, 1, warnY, sweepWrn[col]);
                            g.FillSolidRect(col, warnY, 1, subY - warnY, sweepSub[col]);
                            g.FillSolidRect(col, subY, 1, barH - subY, sweepAct[col]);
                        }
                    } else {
                        const sweepAct = gradCache.get(theme, barH, onAlpha, flatGradient === MeterConstants.GRADIENT_STYLE_CROSS ? MeterConstants.GRADIENT_STYLE_ACTIVE_BEVEL : MeterConstants.GRADIENT_STYLE_ACTIVE_SWEEP);
                        const sweepSub = gradCache.get(theme, barH, onAlpha, flatGradient === MeterConstants.GRADIENT_STYLE_CROSS ? MeterConstants.GRADIENT_STYLE_SUBPEAK_BEVEL : MeterConstants.GRADIENT_STYLE_SUBPEAK_SWEEP);
                        const sweepWrn = gradCache.get(theme, barH, onAlpha, flatGradient === MeterConstants.GRADIENT_STYLE_CROSS ? MeterConstants.GRADIENT_STYLE_WARNING_BEVEL : MeterConstants.GRADIENT_STYLE_WARNING_SWEEP);
                        const warnX = Math.round(barW * MeterConstants.WARNING_ZONE_THRESHOLD);
                        const subX  = Math.round(barW * MeterConstants.SUBPEAK_ZONE_THRESHOLD);

                        for (let row = 0; row < barH; row++) {
                            g.FillSolidRect(0, row, subX, 1, sweepAct[row]);
                            g.FillSolidRect(subX, row, warnX - subX, 1, sweepSub[row]);
                            g.FillSolidRect(warnX, row, barW - warnX, 1, sweepWrn[row]);
                        }
                    }
                } else {
                    const stripBmp = gradCache.getBitmap(theme, vertical ? barH : barW, onAlpha, flatGradient, vertical);
                    if (stripBmp) {
                        g.DrawImage(stripBmp, 0, 0, barW, barH, 0, 0, stripBmp.Width, stripBmp.Height);
                    }
                }
            } else {
                const segs = effSegs;
                const colors = getCachedSegmentColourTable(theme, segs, 0, MeterConstants.SPECTRUM_MIN_DB);
                nextOffsets = new Int32Array(segs);

                if (vertical) {
                    const gap = Math.max(1, scaleDpi(1));
                    const segH = Math.max(1, Math.floor((barH - gap * (segs - 1)) / segs));
                    for (let i = 0; i < segs; i++) {
                        const y = barH - (i + 1) * segH - i * gap;
                        const h = Math.max(1, segH);
                        g.FillSolidRect(0, y, barW, h, GdiUtils.withAlpha(colors[i], onAlpha));
                        nextOffsets[i] = Math.min(barH, barH - y);
                    }
                } else {
                    const gap = Math.max(1, scaleDpi(1));
                    const segW = Math.max(1, Math.floor((barW - gap * (segs - 1)) / segs));
                    for (let i = 0; i < segs; i++) {
                        const x = i * (segW + gap);
                        const w = Math.max(1, segW);
                        g.FillSolidRect(x, 0, w, barH, GdiUtils.withAlpha(colors[i], onAlpha));
                        nextOffsets[i] = Math.min(barW, x + w);
                    }
                }
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try { bmp.ReleaseGraphics(g); } catch { failed = true; }
            }
            g = null;
        }

        if (!failed && bmp) {
            this.dispose();
            this.#bmp = bmp;
            this.#segOffsets = nextOffsets;
            this.#effSegs = effSegs;
            this.#key = key;
            this.#failedKey = '';
            bmp = null;
            if (typeof this.#bmp.CreateRawBitmap === 'function') {
                try { this.#rawBmp = this.#bmp.CreateRawBitmap(); } catch { this.#rawBmp = null; }
            }
            return { bmp: this.#bmp, rawBmp: this.#rawBmp, segOffsets: this.#segOffsets, effSegs: this.#effSegs };
        }

        if (bmp) {
            try { bmp.Dispose(); } catch {}
        }
        this.#failedKey = key;
        return { bmp: null, rawBmp: null, segOffsets: null, effSegs: 0 };
    }

    dispose() {
        if (this.#rawBmp) {
            try { this.#rawBmp.Dispose(); } catch {}
            this.#rawBmp = null;
        }
        if (this.#bmp) {
            try { this.#bmp.Dispose(); } catch {}
            this.#bmp = null;
        }
        this.#segOffsets = null;
        this.#effSegs = 0;
        this.#key = '';
        this.#failedKey = '';
    }
}

// ============================================================================================
// 4. DSP & PRECOMPUTED HIGH-SPEED FFT ENGINE
// ============================================================================================
function createHannWindow(size) {
    const w = new Float32Array(size);
    if (size <= 1) {
        if (size === 1) w[0] = 1;
        return w;
    }
    const scale = (2 * Math.PI) / (size - 1);
    for (let i = 0; i < size; i++) {
        w[i] = 0.5 - 0.5 * Math.cos(scale * i);
    }
    return w;
}

const _fftBundleCache = new Map();

function getFftBundle(size) {
    let bundle = _fftBundleCache.get(size);
    if (bundle) return bundle;

    const half = size >> 1;
    const bitRev = new Int32Array(size);
    for (let i = 1, j = 0; i < size; i++) {
        let bit = half;
        for (; j & bit; bit >>= 1) j ^= bit;
        j ^= bit;
        bitRev[i] = j;
    }

    const cos = new Float32Array(half);
    const sin = new Float32Array(half);
    const twScale = (-2 * Math.PI) / size;
    for (let k = 0; k < half; k++) {
        const ang = twScale * k;
        cos[k] = Math.cos(ang);
        sin[k] = Math.sin(ang);
    }

    bundle = {
        size,
        half,
        bitRev,
        cos,
        sin,
        window: createHannWindow(size),
        re: new Float32Array(size),
        im: new Float32Array(size),
        mag: new Float32Array(half)
    };
    _fftBundleCache.set(size, bundle);
    return bundle;
}

function fftInPlace(re, im, bundle) {
    const n = bundle.size;
    const bitRev = bundle.bitRev;
    for (let i = 0; i < n; i++) {
        const j = bitRev[i];
        if (i < j) {
            const tr = re[i]; re[i] = re[j]; re[j] = tr;
            const ti = im[i]; im[i] = im[j]; im[j] = ti;
        }
    }

    const cosTab = bundle.cos;
    const sinTab = bundle.sin;
    for (let len = 2; len <= n; len <<= 1) {
        const half = len >> 1;
        const step = n / len;
        for (let i = 0; i < n; i += len) {
            for (let k = 0, idx = 0; k < half; k++, idx += step) {
                const wr = cosTab[idx];
                const wi = sinTab[idx];
                const lo = i + k;
                const hi = lo + half;
                const uRe = re[lo], uIm = im[lo];
                const vRe = re[hi] * wr - im[hi] * wi;
                const vIm = re[hi] * wi + im[hi] * wr;
                re[lo] = uRe + vRe; im[lo] = uIm + vIm;
                re[hi] = uRe - vRe; im[hi] = uIm - vIm;
            }
        }
    }
}

const ATTACK_RATES  = Object.freeze({ Slow: 0.36, Medium: 0.72, Fast: 1.0 });
const RELEASE_RATES = Object.freeze({ Slow: 0.08, Medium: 0.18, Fast: 0.34 });

function ballisticRate(speed, isAttack) {
    return isAttack 
        ? ATTACK_RATES[speed] ?? ATTACK_RATES.Medium 
        : RELEASE_RATES[speed] ?? RELEASE_RATES.Medium;
}

// ============================================================================================
// 5. FONT RESOURCE MANAGER (DEFENSIVE DISPOSAL)
// ============================================================================================
class FontCache {
    #cache = new Map();
    #max;

    constructor(max = 48) {
        this.#max = max;
    }
    
    get(name, size, style = 0) {
        const roundedSize = Math.max(6, Math.round(size));
        const fontName = (typeof name === 'string' && name.trim().length > 0) ? name.trim() : 'Segoe UI';
        const key = `${fontName}|${roundedSize}|${style}`;
        
        let font = this.#cache.get(key);
        if (font) {
            this.#cache.delete(key);
            this.#cache.set(key, font);
            return font;
        }

        try { font = gdi.Font(fontName, roundedSize, style); }
        catch { 
            try { font = gdi.Font('Segoe UI', roundedSize, style); } 
            catch { font = null; } 
        }

        if (font) {
            this.#cache.set(key, font);
            if (this.#cache.size > this.#max) {
                const oldestKey = this.#cache.keys().next().value;
                const evicted = this.#cache.get(oldestKey);
                if (evicted && typeof evicted.Dispose === 'function') {
                    try { evicted.Dispose(); } catch {}
                }
                this.#cache.delete(oldestKey);
            }
        }
        return font;
    }
    
    dispose() {
        for (const font of this.#cache.values()) {
            if (font && typeof font.Dispose === 'function') {
                try { font.Dispose(); } catch {}
            }
        }
        this.#cache.clear();
    }
}

const fonts = new FontCache();

// ============================================================================================
// 6. AUDIO PIPELINE (JIT-OPTIMIZED TYPED BUFFERS)
// ============================================================================================
class AudioEngine {
    leftRmsDb   = MeterConstants.MIN_DB; 
    rightRmsDb  = MeterConstants.MIN_DB; 
    leftPeakDb  = MeterConstants.MIN_DB; 
    rightPeakDb = MeterConstants.MIN_DB;
    lastUpdate  = Date.now();
    
    #scratch = { leftRms: MeterConstants.MIN_DB, rightRms: MeterConstants.MIN_DB, leftPeak: MeterConstants.MIN_DB, rightPeak: MeterConstants.MIN_DB };
    #result  = { leftRms: MeterConstants.MIN_DB, rightRms: MeterConstants.MIN_DB, leftPeak: MeterConstants.MIN_DB, rightPeak: MeterConstants.MIN_DB };
    isSilent = true;

    update(attack, release, maxDb, minDb, now = Date.now()) {
        const elapsed = Math.max((now - this.lastUpdate) / 1000, 0.001);
        this.lastUpdate = now;
        const floor = minDb ?? MeterConstants.MIN_DB;

        const isPlaying = HAS_AUDIO_CHUNK && fb.IsPlaying && !fb.IsPaused;
        if (!isPlaying && this.isSilent) {
            this.leftRmsDb = floor;
            this.rightRmsDb = floor;
            this.leftPeakDb = floor;
            this.rightPeakDb = floor;
            const res = this.#result;
            res.leftRms = floor; res.rightRms = floor; res.leftPeak = floor; res.rightPeak = floor;
            return res;
        }

        const levels = this.readStereoLevels(maxDb, floor);

        this.leftRmsDb   = this.smooth(this.leftRmsDb, levels.leftRms, elapsed, attack, release, maxDb, floor);
        this.rightRmsDb  = this.smooth(this.rightRmsDb, levels.rightRms, elapsed, attack, release, maxDb, floor);
        this.leftPeakDb  = this.smooth(this.leftPeakDb, levels.leftPeak, elapsed, attack, release, maxDb, floor);
        this.rightPeakDb = this.smooth(this.rightPeakDb, levels.rightPeak, elapsed, attack, release, maxDb, floor);

        this.isSilent = (this.leftPeakDb <= floor + 0.1 && this.rightPeakDb <= floor + 0.1 && !isPlaying);

        const result = this.#result;
        result.leftRms   = this.leftRmsDb; 
        result.rightRms  = this.rightRmsDb; 
        result.leftPeak  = this.leftPeakDb; 
        result.rightPeak = this.rightPeakDb;
        return result;
    }

    readStereoLevels(maxDb, floorDb) {
        const floor = floorDb ?? MeterConstants.MIN_DB;
        let chunk = null;

        if (HAS_AUDIO_CHUNK && fb.IsPlaying && !fb.IsPaused) {
            try { chunk = fb.GetAudioChunk(MeterConstants.MASTER_TIMER_MS / 1000); } catch { chunk = null; }
        }

        if (!chunk) return this.silentLevels(floor);

        const data = chunk.Data ?? chunk.data ?? null;
        if (!data) return this.silentLevels(floor);

        const length = data.Length ?? data.length ?? 0;
        if (!length) return this.silentLevels(floor);

        const rawChannels = Number(chunk.ChannelCount ?? 2);
        const channels = Number.isFinite(rawChannels) ? Math.max(1, rawChannels | 0) : 2;
        const frames = (length / channels) | 0;
        if (frames <= 0) return this.silentLevels(floor);

        let leftEnergy = 0, rightEnergy = 0, leftPeak = 0, rightPeak = 0;

        if (channels === 1) {
            for (let i = 0; i < frames; i++) {
                const s = data[i];
                const v = (s === s) ? s : 0;
                leftEnergy += v * v;
                const a = v < 0 ? -v : v;
                if (a > leftPeak) leftPeak = a;
            }
            const scratch = this.#scratch;
            const rmsDb = this.amplitudeToDb(Math.sqrt(leftEnergy / frames), maxDb, floor);
            const pkDb  = this.amplitudeToDb(leftPeak, maxDb, floor);
            scratch.leftRms   = rmsDb;
            scratch.rightRms  = rmsDb;
            scratch.leftPeak  = pkDb;
            scratch.rightPeak = pkDb;
            return scratch;
        }

        if (channels === 2) {
            const totalSamples = frames * 2;
            for (let index = 0; index < totalSamples; index += 2) {
                const lRaw = data[index];
                const rRaw = data[index + 1];
                const left  = (lRaw === lRaw) ? lRaw : 0;
                const right = (rRaw === rRaw) ? rRaw : 0;
                leftEnergy  += left * left;
                rightEnergy += right * right;
                const absLeft  = left  < 0 ? -left  : left;
                const absRight = right < 0 ? -right : right;
                if (absLeft  > leftPeak)  leftPeak  = absLeft;
                if (absRight > rightPeak) rightPeak = absRight;
            }

            const scratch = this.#scratch;
            scratch.leftRms   = this.amplitudeToDb(Math.sqrt(leftEnergy / frames), maxDb, floor);
            scratch.rightRms  = this.amplitudeToDb(Math.sqrt(rightEnergy / frames), maxDb, floor);
            scratch.leftPeak  = this.amplitudeToDb(leftPeak, maxDb, floor);
            scratch.rightPeak = this.amplitudeToDb(rightPeak, maxDb, floor);
            return scratch;
        }

        // Multichannel (> 2): parity-fold even channels to Left and odd channels to Right
        let leftCount = 0;
        let rightCount = 0;
        for (let c = 0; c < channels; c++) {
            if ((c & 1) === 0) leftCount++;
            else rightCount++;
        }

        for (let frame = 0; frame < frames; frame++) {
            const base = frame * channels;
            for (let c = 0; c < channels; c++) {
                const sample = data[base + c];
                const value = (sample === sample) ? sample : 0;
                if ((c & 1) === 0) {
                    leftEnergy += value * value;
                    const a = value < 0 ? -value : value;
                    if (a > leftPeak) leftPeak = a;
                } else {
                    rightEnergy += value * value;
                    const a = value < 0 ? -value : value;
                    if (a > rightPeak) rightPeak = a;
                }
            }
        }

        const scratch = this.#scratch;
        scratch.leftRms   = this.amplitudeToDb(Math.sqrt(leftEnergy  / (frames * Math.max(1, leftCount))), maxDb, floor);
        scratch.rightRms  = this.amplitudeToDb(Math.sqrt(rightEnergy / (frames * Math.max(1, rightCount))), maxDb, floor);
        scratch.leftPeak  = this.amplitudeToDb(leftPeak, maxDb, floor);
        scratch.rightPeak = this.amplitudeToDb(rightPeak, maxDb, floor);
        return scratch;
    }

    silentLevels(floorDb) {
        const floor = floorDb ?? MeterConstants.MIN_DB;
        const scratch = this.#scratch;
        scratch.leftRms   = floor; 
        scratch.rightRms  = floor; 
        scratch.leftPeak  = floor; 
        scratch.rightPeak = floor;
        return scratch;
    }

    amplitudeToDb(amplitude, maxDb, floorDb) {
        const top = maxDb ?? 0;
        const floor = floorDb ?? MeterConstants.MIN_DB;
        return GdiUtils.clamp(20 * Math.log10(amplitude > 0.000001 ? amplitude : 0.000001), floor, top);
    }

    smooth(current, target, elapsed, attack, release, maxDb, floorDb) {
        const amount = target > current ? attack : release;
        const ceiling = maxDb ?? 0;
        const floor = floorDb ?? MeterConstants.MIN_DB;
        const factor = amount * elapsed * 30;
        return GdiUtils.clamp(current + (target - current) * (factor < 1 ? factor : 1), floor, ceiling);
    }
}

class MeterChannel {
    value = 0;
    peak = 0;
    #peakDb = MeterConstants.MIN_DB;
    peakTime = 0;
    lastPeakUpdate = 0;
    clipTime = 0;

    update(levelDb, signalPeakDb, peakHoldEnabled, now, maxDb, minDb, peakHoldMs) {
        this.value = GdiUtils.dbToMeter(levelDb, maxDb, minDb);
        if (signalPeakDb >= -0.05) this.clipTime = now;
        const elapsed = this.lastPeakUpdate ? Math.max((now - this.lastPeakUpdate) / 1000, 0) : 0;
        this.lastPeakUpdate = now;

        if (!peakHoldEnabled) {
            this.#peakDb = signalPeakDb;
            this.peak = GdiUtils.dbToMeter(signalPeakDb, maxDb, minDb);
            this.peakTime = 0;
            return;
        }

        if (signalPeakDb >= this.#peakDb) {
            this.#peakDb = signalPeakDb;
            this.peakTime = now;
        } else if (this.peakTime > 0 && now - this.peakTime > peakHoldMs) {
            this.#peakDb = Math.max(signalPeakDb, this.#peakDb - MeterConstants.PEAK_FALL_DB_PER_SECOND * elapsed);
        }
        this.peak = GdiUtils.dbToMeter(this.#peakDb, maxDb, minDb);
    }

    isClipping(now) { 
        return now - this.clipTime < 350; 
    }

    reset() {
        this.value = 0; 
        this.peak = 0; 
        this.#peakDb = MeterConstants.MIN_DB; 
        this.peakTime = 0; 
        this.lastPeakUpdate = 0; 
        this.clipTime = 0;
    }
}

// ============================================================================================
// 7. SPECTRUM ANALYZER ENGINE (CACHED FFT BUNDLES + PRECOMPUTED BIN RANGES)
// ============================================================================================
class SpectrumAnalyzer {
    barCount = MeterConstants.DEFAULT_SPECTRUM_BARS;
    levels;
    peaks;
    peakTimes;
    #fftN = MeterConstants.SPECTRUM_FFT_SIZE;
    #bundle;
    #partialWin = null;
    #partialWinSize = -1;
    #bandIsInterp = null;
    #bandLo = null;
    #bandHi = null;
    #bandFrac = null;
    #bandEdgesKey = ''; 
    #lastSampleRate = 0;
    #invMinDb = -1 / MeterConstants.SPECTRUM_MIN_DB;
    #quantLevel;
    #quantPeak;
    #prevQuantLevel;
    #prevQuantPeak;
    isDirty = true;

    constructor() {
        const maxBars = MeterConstants.SPECTRUM_BAR_COUNTS[MeterConstants.SPECTRUM_BAR_COUNTS.length - 1];
        this.levels = new Float32Array(maxBars); 
        this.peaks = new Float32Array(maxBars);
        this.peakTimes = new Float64Array(maxBars);
        this.#bundle = getFftBundle(this.#fftN);
        this.#quantLevel = new Int16Array(maxBars); 
        this.#quantPeak = new Int16Array(maxBars); 
        this.#prevQuantLevel = new Int16Array(maxBars); 
        this.#prevQuantPeak = new Int16Array(maxBars);
    }

    get fftN() { return this.#fftN; }

    hasEnergy() {
        for (let b = 0; b < this.barCount; b++) {
            if (this.levels[b] > 0 || this.peaks[b] > 0) return true;
        }
        return false;
    }

    setFftSize(n) {
        const target = n > 0 ? n : MeterConstants.SPECTRUM_FFT_SIZE;
        if (target === this.#fftN) return;
        this.#fftN = target;
        this.#bundle = getFftBundle(target);
        this.#bandEdgesKey = '';
        this.isDirty = true;
    }

    setBarCount(n) {
        if (this.barCount === n) return;
        this.barCount = n;
        this.levels.fill(0);
        this.peaks.fill(0);
        this.peakTimes.fill(0);
        this.#bandEdgesKey = '';
        this.#prevQuantLevel.fill(0); 
        this.#prevQuantPeak.fill(0);
        this.isDirty = true;
    }

    #getPartialWindow(size) {
        if (this.#partialWinSize === size && this.#partialWin) return this.#partialWin;
        this.#partialWin = createHannWindow(size);
        this.#partialWinSize = size;
        return this.#partialWin;
    }

    #ensureBandEdges(sampleRate) {
        const validSampleRate = Number.isFinite(sampleRate) && sampleRate > 0 ? sampleRate : 44100;
        const key = `${this.barCount}|${validSampleRate}|${this.#fftN}`;
        if (key === this.#bandEdgesKey && this.#bandLo) return;
        this.#bandEdgesKey = key;

        const nyquist = validSampleRate / 2;
        const minFreq = Math.min(MeterConstants.SPECTRUM_MIN_FREQ, Math.max(1, nyquist * 0.5));
        const maxFreq = Math.max(minFreq + 1, Math.min(MeterConstants.SPECTRUM_MAX_FREQ_CAP, nyquist * 0.999));

        const count = this.barCount;
        const edges = new Float64Array(count + 1);
        const logMin = Math.log(minFreq);
        const logSpan = Math.log(maxFreq) - logMin;
        for (let i = 0; i <= count; i++) {
            edges[i] = Math.exp(logMin + logSpan * (i / count));
        }
        for (let i = 1; i <= count; i++) {
            if (edges[i] < edges[i - 1] + 0.001) edges[i] = edges[i - 1] + 0.001;
            if (edges[i] > nyquist) edges[i] = nyquist;
        }

        const binHz = validSampleRate / this.#fftN;
        const maxValidBin = Math.max(1, (this.#fftN >> 1) - 1);
        const isInterp = new Uint8Array(count);
        const bandLo   = new Int32Array(count);
        const bandHi   = new Int32Array(count);
        const bandFrac = new Float32Array(count);

        for (let b = 0; b < count; b++) {
            const pLo = edges[b] / binHz;
            const pHi = edges[b + 1] / binHz;
            if (pHi - pLo < 1) {
                const centerPos = GdiUtils.clamp((pLo + pHi) * 0.5, 1, maxValidBin);
                const i0 = Math.floor(centerPos);
                const i1 = Math.min(i0 + 1, maxValidBin);
                isInterp[b] = 1;
                bandLo[b]   = i0;
                bandHi[b]   = i1;
                bandFrac[b] = centerPos - i0;
            } else {
                const loBin = GdiUtils.clamp(Math.floor(pLo), 1, maxValidBin);
                const hiBin = GdiUtils.clamp(Math.ceil(pHi), loBin, maxValidBin);
                isInterp[b] = 0;
                bandLo[b]   = loBin;
                bandHi[b]   = hiBin;
                bandFrac[b] = 0;
            }
        }

        this.#bandIsInterp = isInterp;
        this.#bandLo       = bandLo;
        this.#bandHi       = bandHi;
        this.#bandFrac     = bandFrac;
    }

    #readSampleRate(chunk) {
        const raw = Number(chunk.SampleRate ?? chunk.sampleRate ?? 0);
        if (!Number.isFinite(raw) || raw < 8000 || raw > 768000) return 0;
        return raw;
    }

    #hasQuantizedChange() {
        for (let b = 0; b < this.barCount; b++) {
            if (((this.#quantLevel[b] === 0) !== (this.#prevQuantLevel[b] === 0)) ||
                ((this.#quantPeak[b]  === 0) !== (this.#prevQuantPeak[b]  === 0)) ||
                Math.abs(this.#quantLevel[b] - this.#prevQuantLevel[b]) > MeterConstants.SPECTRUM_DIRTY_THRESHOLD ||
                Math.abs(this.#quantPeak[b]  - this.#prevQuantPeak[b])  > MeterConstants.SPECTRUM_DIRTY_THRESHOLD) {
                return true;
            }
        }
        return false;
    }

    update(attack, release, elapsedSeconds, now = Date.now()) {
        let chunk = null;
        if (HAS_AUDIO_CHUNK && fb.IsPlaying && !fb.IsPaused) {
            const sampleRateRef = this.#lastSampleRate || 44100;
            const requestSec = Math.max(0.01, (this.#fftN * 1.05) / sampleRateRef);
            if (requestSec === requestSec) { 
                try { chunk = fb.GetAudioChunk(requestSec); } catch { chunk = null; } 
            }
        }

        const data = chunk ? (chunk.Data ?? chunk.data ?? null) : null;
        const length = data ? Number(data.Length ?? data.length ?? 0) : 0;

        if (!chunk || !length) {
            for (let b = 0; b < this.barCount; b++) {
                if (this.levels[b] > 0 || this.peaks[b] > 0) {
                    this.levels[b] = Math.max(0, this.levels[b] - release * elapsedSeconds * 2);
                    if (this.levels[b] < 0.0005) this.levels[b] = 0;
                    if (this.peakTimes[b] === 0 || now - this.peakTimes[b] > MeterConstants.SPECTRUM_PEAK_HOLD_MS) {
                        this.peaks[b] = Math.max(this.levels[b], this.peaks[b] - MeterConstants.SPECTRUM_PEAK_FALL_PER_SECOND * elapsedSeconds);
                        if (this.peaks[b] < 0.0005) this.peaks[b] = 0;
                    }
                }
                this.#quantLevel[b] = Math.round(this.levels[b] * MeterConstants.SPECTRUM_DIRTY_QUANTISE);
                this.#quantPeak[b]  = Math.round(this.peaks[b] * MeterConstants.SPECTRUM_DIRTY_QUANTISE);
            }
            const dirty = this.#hasQuantizedChange();
            this.isDirty = dirty;
            if (dirty) {
                this.#prevQuantLevel.set(this.#quantLevel.subarray(0, this.barCount));
                this.#prevQuantPeak.set(this.#quantPeak.subarray(0, this.barCount));
            }
            return;
        }

        const channels = Math.max(chunk.ChannelCount ? (chunk.ChannelCount | 0) : 2, 1);
        const sampleRate = this.#readSampleRate(chunk) || this.#lastSampleRate || 44100;
        this.#lastSampleRate = sampleRate;

        const bundle = this.#bundle;
        const re = bundle.re, im = bundle.im, n = bundle.size;
        const frames = (length / channels) | 0;
        const usable = frames < n ? frames : n;
        const frameOffset = frames > usable ? (frames - usable) : 0;
        const winArr = (usable === n) ? bundle.window : this.#getPartialWindow(usable);

        if (channels === 1) {
            for (let i = 0; i < usable; i++) {
                const v = data[frameOffset + i];
                re[i] = ((v === v) ? v : 0) * winArr[i];
                im[i] = 0;
            }
        } else if (channels === 2) {
            let base = frameOffset * 2;
            for (let i = 0; i < usable; i++, base += 2) {
                const l = data[base];
                const r = data[base + 1];
                re[i] = (((l === l) ? l : 0) + ((r === r) ? r : 0)) * 0.5 * winArr[i];
                im[i] = 0;
            }
        } else {
            const invCh = 1 / channels;
            for (let i = 0; i < usable; i++) {
                let sum = 0;
                const base = (frameOffset + i) * channels;
                for (let c = 0; c < channels; c++) {
                    const v = data[base + c];
                    sum += (v === v) ? v : 0;
                }
                re[i] = sum * invCh * winArr[i];
                im[i] = 0;
            }
        }
        for (let i = usable; i < n; i++) { re[i] = 0; im[i] = 0; }
        fftInPlace(re, im, bundle);

        const mag = bundle.mag;
        const halfN = bundle.half;
        const invN = 4 / (usable > 0 ? usable : 1);
        for (let i = 0; i < halfN; i++) {
            const r = re[i] * invN, ii = im[i] * invN;
            mag[i] = r * r + ii * ii;
        }

        this.#ensureBandEdges(sampleRate);
        const isInterp = this.#bandIsInterp;
        const bandLo   = this.#bandLo;
        const bandHi   = this.#bandHi;
        const bandFrac = this.#bandFrac;
        const minDb    = MeterConstants.SPECTRUM_MIN_DB;
        const invMinDb = this.#invMinDb;
        const dtScale  = elapsedSeconds * 30;
        const peakFall = MeterConstants.SPECTRUM_PEAK_FALL_PER_SECOND * elapsedSeconds;

        for (let b = 0; b < this.barCount; b++) {
            let peakSq;
            if (isInterp[b]) {
                const m0 = mag[bandLo[b]];
                peakSq = m0 + (mag[bandHi[b]] - m0) * bandFrac[b];
                if (peakSq < 0) peakSq = 0;
            } else {
                const loBin = bandLo[b];
                const hiBin = bandHi[b];
                peakSq = 0;
                for (let k = loBin; k <= hiBin; k++) {
                    if (mag[k] > peakSq) peakSq = mag[k];
                }
            }
            const db = peakSq > 0 ? 10 * Math.log10(peakSq) : minDb;
            const rawTarget = (db - minDb) * invMinDb;
            const target = rawTarget < 0 ? 0 : rawTarget > 1 ? 1 : rawTarget;
            const current = this.levels[b];
            const rate = target > current ? attack : release;
            const stepF = rate * dtScale;
            let nextLvl = current + (target - current) * (stepF < 1 ? stepF : 1);
            if (nextLvl < 0) nextLvl = 0;
            else if (nextLvl > 1) nextLvl = 1;
            this.levels[b] = nextLvl;

            if (nextLvl >= this.peaks[b]) {
                this.peaks[b] = nextLvl; 
                this.peakTimes[b] = now;
            } else if (this.peakTimes[b] > 0 && now - this.peakTimes[b] > MeterConstants.SPECTRUM_PEAK_HOLD_MS) {
                const decayed = this.peaks[b] - peakFall;
                this.peaks[b] = decayed > nextLvl ? decayed : nextLvl;
            }
            this.#quantLevel[b] = Math.round(nextLvl * MeterConstants.SPECTRUM_DIRTY_QUANTISE);
            this.#quantPeak[b]  = Math.round(this.peaks[b] * MeterConstants.SPECTRUM_DIRTY_QUANTISE);
        }

        const dirty = this.#hasQuantizedChange();
        this.isDirty = dirty;
        if (dirty) {
            this.#prevQuantLevel.set(this.#quantLevel.subarray(0, this.barCount));
            this.#prevQuantPeak.set(this.#quantPeak.subarray(0, this.barCount));
        }
    }
}

// ============================================================================================
// 8. GEOMETRY CACHES
// ============================================================================================
class GeometryCache {
    #width = -1; #height = -1; #layout = null; #segments = -1; 
    #themeName = null; #markerBorderSize = -1; #extraSegs = -1; 
    #padL = -1; #padR = -1; #padT = -1; #padB = -1; 
    #showMarkers = null; #minDb = null;
    geometry = null;

    get(width, height, layout, segments, theme, markerBorderSize, extraSegs, showMarkers, panelPad, padL, padT, padR, padB, minDb, bezelInsets = null) {
        const border  = scaleDpi(GdiUtils.clamp(markerBorderSize ?? DEFAULT_MARKER_LOGICAL, MARKER_AREA_LOGICAL_MIN, MARKER_AREA_LOGICAL_MAX));
        const extras  = GdiUtils.clamp(extraSegs ?? 0, 0, MeterConstants.EXTRA_SEGMENT_MAX);
        const pad     = scaleDpi(GdiUtils.clamp(panelPad ?? DEFAULT_PANEL_PAD_LOGICAL, PANEL_PAD_LOGICAL_MIN, PANEL_PAD_LOGICAL_MAX));
        const markers = showMarkers !== false;
        const pL = scaleDpi(padL || 0) + pad + (bezelInsets ? bezelInsets.left   : 0);
        const pR = scaleDpi(padR || 0) + pad + (bezelInsets ? bezelInsets.right  : 0);
        const pT = scaleDpi(padT || 0) + pad + (bezelInsets ? bezelInsets.top    : 0);
        const pB = scaleDpi(padB || 0) + pad + (bezelInsets ? bezelInsets.bottom : 0);

        if (width === this.#width && height === this.#height && layout === this.#layout && 
            segments === this.#segments && theme.name === this.#themeName && 
            border === this.#markerBorderSize && extras === this.#extraSegs && 
            pL === this.#padL && pR === this.#padR && pT === this.#padT && pB === this.#padB && 
            markers === this.#showMarkers && minDb === this.#minDb) {
            return this.geometry;
        }

        this.#width = width; this.#height = height; this.#layout = layout; 
        this.#segments = segments; this.#themeName = theme.name; 
        this.#markerBorderSize = border; this.#extraSegs = extras; 
        this.#padL = pL; this.#padR = pR; this.#padT = pT; this.#padB = pB; 
        this.#showMarkers = markers; this.#minDb = minDb;

        const header = 0;
        let renderedSegments = 0, channels = [], footer = 0, scaleWidth = 0, labelWidth = 0;

        if (layout === 'Vertical') {
            footer = markers ? border : 0;
            const availableHeight = Math.max(1, height - pT - pB - header - footer);
            scaleWidth = markers ? border : 0;
            const meterX = pL + scaleWidth;
            const meterAreaWidth = Math.max(1, width - meterX - pR);
            const gap = Math.max(scaleDpi(3), Math.round(Math.min(width, height) * 0.025));
            const channelWidth = Math.max(2, Math.floor((meterAreaWidth - gap) / 2));
            renderedSegments = Math.max(1, Math.min(segments, Math.floor((availableHeight + MIN_SEGMENT_GAP) / (MIN_VERTICAL_SEGMENT_HEIGHT + MIN_SEGMENT_GAP))));
            const preferredSegmentGap = Math.max(1, Math.round(channelWidth * 0.09));
            const segmentGap = Math.min(preferredSegmentGap, Math.max(MIN_SEGMENT_GAP, Math.floor((availableHeight - renderedSegments * MIN_VERTICAL_SEGMENT_HEIGHT) / Math.max(renderedSegments - 1, 1))));
            const segmentHeight = Math.max(MIN_VERTICAL_SEGMENT_HEIGHT, Math.floor((availableHeight - segmentGap * (renderedSegments - 1)) / renderedSegments));
            const meterHeight = Math.min(segmentHeight * renderedSegments + segmentGap * (renderedSegments - 1), availableHeight);
            const meterY = pT + header + availableHeight - meterHeight;
            const colors = getCachedSegmentColourTable(theme, renderedSegments, extras, minDb);

            for (let c = 0; c < 2; c++) {
                const x = c === 0 ? meterX : meterX + channelWidth + gap;
                const bakedSegments = [];
                const meterBottom = pT + header + availableHeight;
                for (let i = 0; i < renderedSegments; i++) {
                    const y = meterY + meterHeight - (i + 1) * segmentHeight - i * segmentGap;
                    const clampedY = Math.min(Math.round(y), meterBottom - Math.max(1, Math.floor(segmentHeight)));
                    bakedSegments.push({ x: x, y: clampedY, w: channelWidth, h: Math.max(1, Math.floor(segmentHeight)), color: colors[i] });
                }
                channels.push({ x, y: meterY, w: channelWidth, h: meterHeight, segments: bakedSegments });
            }
        } else {
            footer = markers ? border : 0;
            const availableHeight = Math.max(1, height - pT - pB - header - footer);
            labelWidth = markers ? border : 0;
            const meterX = pL + labelWidth;
            const meterAreaWidth = Math.max(1, width - meterX - pR);
            const gap = Math.max(scaleDpi(5), Math.round(Math.min(width, height) * 0.04));
            const channelHeight = Math.max(2, Math.floor((availableHeight - gap) / 2));
            renderedSegments = Math.max(1, Math.min(segments, Math.floor((meterAreaWidth + MIN_SEGMENT_GAP) / (MIN_HORIZONTAL_SEGMENT_WIDTH + MIN_SEGMENT_GAP))));
            const preferredSegmentGap = Math.max(1, Math.round(channelHeight * 0.11));
            const segmentGap = Math.min(preferredSegmentGap, Math.max(MIN_SEGMENT_GAP, Math.floor((meterAreaWidth - renderedSegments * MIN_HORIZONTAL_SEGMENT_WIDTH) / Math.max(renderedSegments - 1, 1))));
            const segmentWidth = Math.max(MIN_HORIZONTAL_SEGMENT_WIDTH, Math.floor((meterAreaWidth - segmentGap * (renderedSegments - 1)) / renderedSegments));
            const meterWidth = segmentWidth * renderedSegments + segmentGap * (renderedSegments - 1);
            const colors = getCachedSegmentColourTable(theme, renderedSegments, extras, minDb);

            for (let c = 0; c < 2; c++) {
                const y = c === 0 ? pT + header : pT + header + channelHeight + gap;
                const bakedSegments = [];
                for (let i = 0; i < renderedSegments; i++) {
                    const x = meterX + i * (segmentWidth + segmentGap);
                    bakedSegments.push({ x: Math.round(x), y: y, w: Math.max(1, Math.floor(segmentWidth)), h: channelHeight, color: colors[i] });
                }
                channels.push({ x: meterX, y, w: meterWidth, h: channelHeight, segments: bakedSegments });
            }
        }

        this.geometry = { 
            pL, pR, pT, pB, header, footer, labelWidth, scaleWidth, 
            vertical: layout === 'Vertical', 
            segmentCount: renderedSegments, 
            extraSegments: extras, 
            channels, 
            inactiveColor: theme.inactive, 
            showMarkers: markers,
            minDb: minDb ?? MeterConstants.MIN_DB
        };
        return this.geometry;
    }

    invalidate() { this.#width = -1; this.#height = -1; }
}

class SpectrumGeometryCache {
    #width = -1; #height = -1; #layout = null; #barCount = -1; 
    #padL = -1; #padR = -1; #padT = -1; #padB = -1;
    geometry = null;

    get(width, height, layout, barCount, panelPad, padL, padT, padR, padB, bezelInsets = null) {
        const pad = scaleDpi(GdiUtils.clamp(panelPad ?? DEFAULT_PANEL_PAD_LOGICAL, PANEL_PAD_LOGICAL_MIN, PANEL_PAD_LOGICAL_MAX));
        const pL = scaleDpi(padL || 0) + pad + (bezelInsets ? bezelInsets.left   : 0);
        const pR = scaleDpi(padR || 0) + pad + (bezelInsets ? bezelInsets.right  : 0);
        const pT = scaleDpi(padT || 0) + pad + (bezelInsets ? bezelInsets.top    : 0);
        const pB = scaleDpi(padB || 0) + pad + (bezelInsets ? bezelInsets.bottom : 0);

        if (width === this.#width && height === this.#height && layout === this.#layout && 
            barCount === this.#barCount && pL === this.#padL && pR === this.#padR && 
            pT === this.#padT && pB === this.#padB) return this.geometry;

        this.#width = width; this.#height = height; this.#layout = layout; 
        this.#barCount = barCount; this.#padL = pL; this.#padR = pR; this.#padT = pT; this.#padB = pB;
        const vertical = layout === 'Vertical';
        const bars = [];

        if (vertical) {
            const availableHeight = Math.max(1, height - pT - pB);
            const availableWidth  = Math.max(1, width  - pL - pR);
            let g = Math.max(1, Math.round((availableWidth / barCount) * MeterConstants.SPECTRUM_BAR_GAP_RATIO));
            let count = barCount, barWidth;
            let fitCount = Math.max(1, Math.floor((availableWidth - (barCount - 1) * g) / Math.max(1, SPECTRUM_MIN_BAR_WIDTH)));
            if (fitCount < barCount) {
                g = 0;
                fitCount = Math.max(1, Math.floor(availableWidth / Math.max(1, SPECTRUM_MIN_BAR_WIDTH)));
                count = Math.min(fitCount, barCount);
                barWidth = Math.max(1, Math.floor(availableWidth / count));
            } else {
                barWidth = Math.max(SPECTRUM_MIN_BAR_WIDTH, Math.floor((availableWidth - g * (count - 1)) / count));
            }
            const totalWidth = barWidth * count + g * (count - 1);
            const startX = pL + Math.max(0, Math.floor((availableWidth - totalWidth) / 2));
            const baseY = pT + availableHeight;
            for (let i = 0; i < count; i++) {
                bars.push({ x: startX + i * (barWidth + g), y: pT, w: barWidth, h: availableHeight, baseY });
            }
        } else {
            const availableWidth  = Math.max(1, width  - pL - pR);
            const availableHeight = Math.max(1, height - pT - pB);
            let g = Math.max(1, Math.round((availableHeight / barCount) * MeterConstants.SPECTRUM_BAR_GAP_RATIO));
            let count = barCount, barHeight;
            let fitCount = Math.max(1, Math.floor((availableHeight - (barCount - 1) * g) / Math.max(1, SPECTRUM_MIN_BAR_HEIGHT)));
            if (fitCount < barCount) {
                g = 0;
                fitCount = Math.max(1, Math.floor(availableHeight / Math.max(1, SPECTRUM_MIN_BAR_HEIGHT)));
                count = Math.min(fitCount, barCount);
                barHeight = Math.max(1, Math.floor(availableHeight / count));
            } else {
                barHeight = Math.max(SPECTRUM_MIN_BAR_HEIGHT, Math.floor((availableHeight - g * (count - 1)) / count));
            }
            const totalHeight = barHeight * count + g * (count - 1);
            const startY = pT + Math.max(0, Math.floor((availableHeight - totalHeight) / 2));
            const baseX = pL;
            for (let i = 0; i < count; i++) {
                bars.push({ x: baseX, y: startY + i * (barHeight + g), w: availableWidth, h: barHeight });
            }
        }

        this.geometry = { vertical, pL, pT, pR, pB, bars };
        return this.geometry;
    }

    invalidate() { this.#width = -1; this.#height = -1; }
}

// ============================================================================================
// 9. ULTRA-FAST 1-BLIT RENDERERS (RAWBITMAP + HOISTED MATH)
// ============================================================================================
class SegmentRenderer {
    _gradStrips = new GradientStripCache();
    _fgCache    = new MeterForegroundCache();

    drawFast(gr, channel, level, peak, vertical, theme, geometry, onOpacity, flatMode, flatGradient, minDb) {
        const effectiveMinDb = minDb ?? geometry.minDb ?? MeterConstants.MIN_DB;
        const { bmp: fgBmp, rawBmp } = this._fgCache.get(
            channel.w, channel.h, vertical, theme, flatMode, flatGradient, onOpacity, this._gradStrips, geometry, effectiveMinDb
        );

        if (!fgBmp) return;

        const onAlpha = onOpacity ?? 255;
        const useOpaqueBlit = flatMode && onAlpha === 255 && !window.IsTransparent && rawBmp && typeof gr.GdiDrawBitmap === 'function';
        const useAlphaBlit  = rawBmp && typeof gr.GdiAlphaBlend === 'function';
        const clampedLevel = GdiUtils.clamp(level, 0, 1);

        if (vertical) {
            const span = channel.h;
            let litHeight = 0;
            if (flatMode) {
                litHeight = Math.round(clampedLevel * span);
            } else {
                const litCount = Math.min(Math.round(clampedLevel * geometry.segmentCount), geometry.segmentCount);
                if (litCount > 0) {
                    const topSeg = channel.segments[litCount - 1];
                    litHeight = (channel.y + span) - topSeg.y;
                }
            }

            if (litHeight > 0) {
                const srcY = span - litHeight;
                const dstY = channel.y + srcY;
                if (useOpaqueBlit) {
                    gr.GdiDrawBitmap(rawBmp, channel.x, dstY, channel.w, litHeight, 0, srcY, channel.w, litHeight);
                } else if (useAlphaBlit) {
                    gr.GdiAlphaBlend(rawBmp, channel.x, dstY, channel.w, litHeight, 0, srcY, channel.w, litHeight, 255);
                } else {
                    gr.DrawImage(fgBmp, channel.x, dstY, channel.w, litHeight, 0, srcY, channel.w, litHeight);
                }
            }

            if (peak > 0.01) {
                const peakColour = peak > MeterConstants.WARNING_ZONE_THRESHOLD ? theme.warning : (theme.peak ?? theme.active);
                if (flatMode) {
                    const peakY = channel.y + (span - 1) - Math.round(GdiUtils.clamp(peak, 0, 1) * (span - 1));
                    const th = Math.min(FLAT_PEAK_THICKNESS, channel.h);
                    const tickY = GdiUtils.clamp(Math.round(peakY - th / 2), channel.y, channel.y + span - th);
                    gr.FillSolidRect(channel.x, tickY, channel.w, th, GdiUtils.withAlpha(peakColour, onAlpha));
                } else {
                    const peakIdx = GdiUtils.clamp(Math.ceil(peak * geometry.segmentCount) - 1, 0, geometry.segmentCount - 1);
                    const seg = channel.segments[peakIdx];
                    if (seg) {
                        gr.FillSolidRect(seg.x, seg.y, seg.w, seg.h, GdiUtils.withAlpha(peakColour, onAlpha));
                    }
                }
            }
        } else {
            const span = channel.w;
            let litWidth = 0;
            if (flatMode) {
                litWidth = Math.round(clampedLevel * span);
            } else {
                const litCount = Math.min(Math.round(clampedLevel * geometry.segmentCount), geometry.segmentCount);
                if (litCount > 0) {
                    const rightSeg = channel.segments[litCount - 1];
                    litWidth = (rightSeg.x + rightSeg.w) - channel.x;
                }
            }

            if (litWidth > 0) {
                if (useOpaqueBlit) {
                    gr.GdiDrawBitmap(rawBmp, channel.x, channel.y, litWidth, channel.h, 0, 0, litWidth, channel.h);
                } else if (useAlphaBlit) {
                    gr.GdiAlphaBlend(rawBmp, channel.x, channel.y, litWidth, channel.h, 0, 0, litWidth, channel.h, 255);
                } else {
                    gr.DrawImage(fgBmp, channel.x, channel.y, litWidth, channel.h, 0, 0, litWidth, channel.h);
                }
            }

            if (peak > 0.01) {
                const peakColour = peak > MeterConstants.WARNING_ZONE_THRESHOLD ? theme.warning : (theme.peak ?? theme.active);
                if (flatMode) {
                    const peakX = channel.x + Math.round(GdiUtils.clamp(peak, 0, 1) * (span - 1));
                    const th = Math.min(FLAT_PEAK_THICKNESS, channel.w);
                    const tickX = GdiUtils.clamp(Math.round(peakX - th / 2), channel.x, channel.x + span - th);
                    gr.FillSolidRect(tickX, channel.y, th, channel.h, GdiUtils.withAlpha(peakColour, onAlpha));
                } else {
                    const peakIdx = GdiUtils.clamp(Math.ceil(peak * geometry.segmentCount) - 1, 0, geometry.segmentCount - 1);
                    const seg = channel.segments[peakIdx];
                    if (seg) {
                        gr.FillSolidRect(seg.x, seg.y, seg.w, seg.h, GdiUtils.withAlpha(peakColour, onAlpha));
                    }
                }
            }
        }
    }

    dispose() {
        this._gradStrips?.dispose();
        this._fgCache?.dispose();
    }
}

class SpectrumRenderer {
    _fgCache = new SpectrumForegroundCache();

    draw(gr, geometry, levels, peaks, barCount, theme, onOpacity, peakHoldEnabled, flatMode, flatGradient, gradCache, segmentCount) {
        const n = Math.min(barCount, geometry.bars.length);
        if (n <= 0) return;

        const firstBar = geometry.bars[0];
        const vertical = geometry.vertical;
        const onAlpha = onOpacity ?? 255;

        const { bmp: barBmp, rawBmp, segOffsets, effSegs } = this._fgCache.get(
            firstBar.w, firstBar.h, vertical, theme, flatMode, flatGradient, onOpacity, gradCache, segmentCount
        );

        if (!barBmp) return;
        const segs = effSegs || segmentCount;
        const downSampled = n < barCount;
        const useOpaqueBlit = flatMode && onAlpha === 255 && !window.IsTransparent && rawBmp && typeof gr.GdiDrawBitmap === 'function';
        const useAlphaBlit  = rawBmp && typeof gr.GdiAlphaBlend === 'function';

        // Hoisted loop invariants
        const segGap        = Math.max(1, scaleDpi(1));
        const activePeakCol = GdiUtils.withAlpha(theme.peak ?? theme.active, onAlpha);
        const warnPeakCol   = GdiUtils.withAlpha(theme.warning, onAlpha);
        const vSegH         = Math.max(1, Math.floor((firstBar.h - segGap * (segs - 1)) / segs));
        const hSegW         = Math.max(1, Math.floor((firstBar.w - segGap * (segs - 1)) / segs));
        const vFlatTh       = Math.min(FLAT_PEAK_THICKNESS, firstBar.h);
        const hFlatTh       = Math.min(FLAT_PEAK_THICKNESS, firstBar.w);
        const segMode       = !flatMode && Boolean(segOffsets);

        for (let i = 0; i < n; i++) {
            const bar = geometry.bars[i];
            if (!bar) continue;

            let rawLevel = 0;
            let rawPeak  = 0;
            if (!downSampled) {
                rawLevel = levels[i] || 0;
                rawPeak  = peaks[i]  || 0;
            } else {
                const bLo = Math.floor((i * barCount) / n);
                const bHi = Math.min(barCount - 1, Math.max(bLo, Math.ceil(((i + 1) * barCount) / n) - 1));
                for (let b = bLo; b <= bHi; b++) {
                    if ((levels[b] || 0) > rawLevel) rawLevel = levels[b];
                    if ((peaks[b]  || 0) > rawPeak)  rawPeak  = peaks[b];
                }
            }

            const level = rawLevel < 0 ? 0 : rawLevel > 1 ? 1 : rawLevel;
            const peak  = rawPeak  < 0 ? 0 : rawPeak  > 1 ? 1 : rawPeak;

            if (vertical) {
                let litH = 0;
                if (!segMode) {
                    litH = Math.round(level * bar.h);
                } else {
                    const litCount = Math.min(Math.round(level * segs), segs);
                    if (litCount > 0) litH = Math.min(bar.h, segOffsets[litCount - 1]);
                }

                if (litH > 0) {
                    const srcY = bar.h - litH;
                    const dstY = bar.baseY - litH;
                    if (useOpaqueBlit) {
                        gr.GdiDrawBitmap(rawBmp, bar.x, dstY, bar.w, litH, 0, srcY, bar.w, litH);
                    } else if (useAlphaBlit) {
                        gr.GdiAlphaBlend(rawBmp, bar.x, dstY, bar.w, litH, 0, srcY, bar.w, litH, 255);
                    } else {
                        gr.DrawImage(barBmp, bar.x, dstY, bar.w, litH, 0, srcY, bar.w, litH);
                    }
                }

                if (peakHoldEnabled && peak > 0.01) {
                    const peakColor = peak > MeterConstants.WARNING_ZONE_THRESHOLD ? warnPeakCol : activePeakCol;
                    if (!segMode) {
                        const peakY = bar.baseY - 1 - Math.round(peak * (bar.h - 1));
                        const tickY = GdiUtils.clamp(Math.round(peakY - vFlatTh / 2), bar.y, bar.baseY - vFlatTh);
                        gr.FillSolidRect(bar.x, tickY, bar.w, vFlatTh, peakColor);
                    } else {
                        const peakIdx = GdiUtils.clamp(Math.ceil(peak * segs) - 1, 0, segs - 1);
                        const y = Math.max(bar.y, bar.y + bar.h - (peakIdx + 1) * vSegH - peakIdx * segGap);
                        gr.FillSolidRect(bar.x, y, bar.w, vSegH, peakColor);
                    }
                }
            } else {
                let litW = 0;
                if (!segMode) {
                    litW = Math.round(level * bar.w);
                } else {
                    const litCount = Math.min(Math.round(level * segs), segs);
                    if (litCount > 0) litW = Math.min(bar.w, segOffsets[litCount - 1]);
                }

                if (litW > 0) {
                    if (useOpaqueBlit) {
                        gr.GdiDrawBitmap(rawBmp, bar.x, bar.y, litW, bar.h, 0, 0, litW, bar.h);
                    } else if (useAlphaBlit) {
                        gr.GdiAlphaBlend(rawBmp, bar.x, bar.y, litW, bar.h, 0, 0, litW, bar.h, 255);
                    } else {
                        gr.DrawImage(barBmp, bar.x, bar.y, litW, bar.h, 0, 0, litW, bar.h);
                    }
                }

                if (peakHoldEnabled && peak > 0.01) {
                    const peakColor = peak > MeterConstants.WARNING_ZONE_THRESHOLD ? warnPeakCol : activePeakCol;
                    if (!segMode) {
                        const peakX = bar.x + Math.round(peak * (bar.w - 1));
                        const tickX = GdiUtils.clamp(Math.round(peakX - hFlatTh / 2), bar.x, bar.x + bar.w - hFlatTh);
                        gr.FillSolidRect(tickX, bar.y, hFlatTh, bar.h, peakColor);
                    } else {
                        const peakIdx = GdiUtils.clamp(Math.ceil(peak * segs) - 1, 0, segs - 1);
                        const x = Math.min(bar.x + bar.w - hSegW, bar.x + peakIdx * (hSegW + segGap));
                        gr.FillSolidRect(x, bar.y, hSegW, bar.h, peakColor);
                    }
                }
            }
        }
    }

    dispose() {
        this._fgCache?.dispose();
    }
}

class GlowRenderer {
    #segmentRect(channel, index) { return channel.segments[index]; }

    #bloom(gr, rect, vertical, glowColour, opacity, dynamicMult) {
        if (!rect || rect.w <= 0 || rect.h <= 0) return;
        const finalOpacity = opacity * dynamicMult;
        for (let i = 1; i <= MeterConstants.GLOW_ITERATIONS; i++) {
            const progress = i / MeterConstants.GLOW_ITERATIONS;
            const alpha = Math.floor(finalOpacity * (1 - progress) * MeterConstants.GLOW_ALPHA_MULT);
            if (alpha <= 0) continue;
            const pad = i * GLOW_STEP_PADDING;
            const bx = rect.x - pad, by = rect.y - pad;
            const bw = rect.w + pad * 2, bh = rect.h + pad * 2;
            if (bw <= 0 || bh <= 0) continue;
            const cx = Math.max(0, bx), cy = Math.max(0, by);
            const cw = bw - (cx - bx), ch = bh - (cy - by);
            if (cw <= 0 || ch <= 0) continue;
            gr.FillSolidRect(cx, cy, cw, ch, GdiUtils.withAlpha(glowColour, alpha));
        }
    }

    draw(gr, channel, level, peak, geometry, vertical, theme, opacity, dynamicMult) {
        if (opacity <= 0 || (level <= 0.001 && peak <= 0.001)) return;
        const segmentCount = geometry.segmentCount;
        const litSegments  = Math.min(Math.round(level * segmentCount), segmentCount);
        if (litSegments > 0) {
            const tipIndex = GdiUtils.clamp(litSegments - 1, 0, segmentCount - 1);
            const progress = (tipIndex + 1) / segmentCount;
            const tipColour = progress > MeterConstants.WARNING_ZONE_THRESHOLD ? theme.warning : progress > MeterConstants.SUBPEAK_ZONE_THRESHOLD ? theme.subPeak : theme.active;
            this.#bloom(gr, this.#segmentRect(channel, tipIndex), vertical, tipColour, opacity, dynamicMult);
        }
        if (peak > 0.01) {
            const peakIndex = GdiUtils.clamp(Math.ceil(peak * segmentCount) - 1, 0, segmentCount - 1);
            const progress = (peakIndex + 1) / segmentCount;
            const peakColour = progress > MeterConstants.WARNING_ZONE_THRESHOLD ? theme.warning : (theme.peak ?? theme.active);
            this.#bloom(gr, this.#segmentRect(channel, peakIndex), vertical, peakColour, opacity * 0.8, dynamicMult);
        }
    }

    drawFlat(gr, channel, level, peak, vertical, theme, opacity, dynamicMult) {
        if (opacity <= 0 || (level <= 0.001 && peak <= 0.001)) return;
        const clampedLevel = GdiUtils.clamp(level, 0, 1);
        if (clampedLevel > 0.001) {
            const tipColour = clampedLevel > MeterConstants.WARNING_ZONE_THRESHOLD ? theme.warning : clampedLevel > MeterConstants.SUBPEAK_ZONE_THRESHOLD ? theme.subPeak : theme.active;
            let tipRect;
            if (vertical) {
                const litHeight = Math.round(clampedLevel * channel.h);
                tipRect = { x: channel.x, y: channel.y + channel.h - litHeight, w: channel.w, h: Math.max(1, Math.min(FLAT_PEAK_THICKNESS, channel.h)) };
            } else {
                const litWidth = Math.round(clampedLevel * channel.w);
                tipRect = { x: Math.max(channel.x, channel.x + litWidth - Math.min(FLAT_PEAK_THICKNESS, channel.w)), y: channel.y, w: Math.max(1, Math.min(FLAT_PEAK_THICKNESS, channel.w)), h: channel.h };
            }
            this.#bloom(gr, tipRect, vertical, tipColour, opacity, dynamicMult);
        }
        if (peak > 0.01) {
            const peakColour = peak > MeterConstants.WARNING_ZONE_THRESHOLD ? theme.warning : (theme.peak ?? theme.active);
            let peakRect;
            if (vertical) {
                const peakY = channel.y + (channel.h - 1) - Math.round(GdiUtils.clamp(peak, 0, 1) * (channel.h - 1));
                const th = Math.min(FLAT_PEAK_THICKNESS, channel.h);
                peakRect = { x: channel.x, y: Math.round(peakY - th / 2), w: channel.w, h: th };
            } else {
                const peakX = channel.x + Math.round(GdiUtils.clamp(peak, 0, 1) * (channel.w - 1));
                const tw = Math.min(FLAT_PEAK_THICKNESS, channel.w);
                peakRect = { x: Math.round(peakX - tw / 2), y: channel.y, w: tw, h: channel.h };
            }
            this.#bloom(gr, peakRect, vertical, peakColour, opacity, dynamicMult);
        }
    }
}

class PhosphorRenderer {
    draw(gr, x, y, width, height, theme, opacity) {
        if (opacity <= 0) return;
        const adjustedOpacity = Math.floor(opacity * 0.3);
        if (adjustedOpacity <= 0) return;
        const tinted = GdiUtils.interpolateColour(theme.active, GdiUtils.colour(255, 255, 255), 0.25);
        gr.FillSolidRect(x, y, width, height, GdiUtils.withAlpha(tinted, adjustedOpacity));
    }
}

class ScanlineRenderer {
    draw(gr, area, opacity, vertical) {
        if (opacity <= 0) return;
        const scanlineCol = GdiUtils.withAlpha(GdiUtils.colour(0, 0, 0), opacity);
        const lineT = Math.max(1, scaleDpi(1));
        if (vertical) {
            for (let row = area.y; row < area.y + area.h; row += SCANLINE_SPACING) {
                gr.FillSolidRect(area.x, row, area.w, lineT, scanlineCol);
            }
        } else {
            for (let col = area.x; col < area.x + area.w; col += SCANLINE_SPACING) {
                gr.FillSolidRect(col, area.y, lineT, area.h, scanlineCol);
            }
        }
    }
}

class ReflectionRenderer {
    draw(gr, x, y, width, height, opacity) {
        if (opacity <= 0 || width <= 0 || height <= 0) return;
        const reflH = Math.floor(height * MeterConstants.REFLECTION_HEIGHT_RATIO);
        if (reflH <= 0) return;

        let reflStrip = null;
        let rg = null;
        let stripFailed = false;
        try {
            reflStrip = gdi.CreateImage(8, reflH);
            if (!reflStrip || reflStrip.Width <= 0 || reflStrip.Height <= 0) throw new Error('Unable to create reflection strip');

            rg = reflStrip.GetGraphics();
            if (!rg) throw new Error('Unable to obtain reflection graphics');

            for (let row = 0; row < reflH; row++) {
                const t = 1 - row / reflH;
                const a = Math.floor(opacity * (t * t * (3 - 2 * t)) * 0.30);
                if (a > 0) rg.FillSolidRect(0, row, 8, 1, GdiUtils.RGBA(255, 255, 255, a));
            }
        } catch {
            stripFailed = true;
        } finally {
            if (rg && reflStrip) {
                try { reflStrip.ReleaseGraphics(rg); } catch { stripFailed = true; }
            }
            rg = null;
        }

        try {
            if (!stripFailed && reflStrip) {
                gr.SetInterpolationMode(3);
                try {
                    gr.DrawImage(reflStrip, x, y, width, reflH, 2, 0, 4, reflH);
                } finally {
                    try { gr.SetInterpolationMode(0); } catch {}
                }
            }
        } catch {} finally {
            if (reflStrip && typeof reflStrip.Dispose === 'function') {
                try { reflStrip.Dispose(); } catch {}
            }
        }
    }
}

class ScaleRenderer {
    draw(gr, geometry, width, height, theme, layout, minDb) {
        const font = fonts.get('Segoe UI Semibold', Math.max(scaleDpi(8), Math.round(Math.min(width, height) * 0.032)), 0);
        if (!font) return;
        const extras = geometry.extraSegments || 0;
        const maxDb = extras;
        const allTicks = MeterConstants.DB_SCALE_TICKS.filter(tick => tick.db >= minDb);

        if (!allTicks.some(tick => tick.db === minDb)) allTicks.push({ label: String(minDb), db: minDb });
        if (extras > 0) allTicks.push({ label: `+${extras}`, db: extras });

        if (layout === 'Vertical') {
            const meter = geometry.channels[0];
            const scaleX = geometry.pL;
            const labelHeight = Math.max(scaleDpi(9), Math.round(Math.min(width, height) * 0.045));
            const scaleBoxW = Math.max(1, meter.x - LABEL_GAP - scaleX);
            for (let i = 0; i < allTicks.length; i++) {
                const level = GdiUtils.dbToMeter(allTicks[i].db, maxDb, minDb);
                const tickY = meter.y + (1 - level) * meter.h - labelHeight / 2;
                const col = allTicks[i].db > 0 ? theme.warning : theme.text;
                gr.GdiDrawText(allTicks[i].label, font, col, scaleX, Math.round(tickY), scaleBoxW, labelHeight, MeterConstants.TEXT_RIGHT_MIDDLE);
            }
        } else {
            const meter = geometry.channels[0];
            const meterBottom = geometry.channels[1].y + geometry.channels[1].h;
            const footerBottom = height - geometry.pB;
            const availFooter = Math.max(1, footerBottom - meterBottom - LABEL_GAP);
            const y = meterBottom + LABEL_GAP;
            const labelHeight = Math.min(Math.max(scaleDpi(9), Math.round(Math.min(width, height) * 0.045)), availFooter, Math.max(1, footerBottom - y));
            const tickWidth = Math.max(scaleDpi(28), Math.round(meter.w / allTicks.length));
            for (let i = 0; i < allTicks.length; i++) {
                const level = GdiUtils.dbToMeter(allTicks[i].db, maxDb, minDb);
                const tickX = meter.x + level * meter.w - tickWidth / 2;
                const clampedX = GdiUtils.clamp(tickX, meter.x - tickWidth / 2, meter.x + meter.w - tickWidth / 2);
                const col = allTicks[i].db > 0 ? theme.warning : theme.text;
                gr.GdiDrawText(allTicks[i].label, font, col, Math.round(clampedX), y, tickWidth, labelHeight, MeterConstants.TEXT_CENTER_TOP);
            }
        }
    }
}

class LabelRenderer {
    draw(gr, geometry, theme, width, height) {
        if (geometry.vertical) {
            const footerH = geometry.footer;
            const footerY = height - geometry.pB - footerH;
            const fontSize = Math.max(scaleDpi(6), Math.floor(footerH * 0.65));
            const font = fonts.get('Segoe UI Semibold', fontSize, 1);
            if (!font) return;
            const c0 = geometry.channels[0], c1 = geometry.channels[1];
            gr.GdiDrawText('L', font, theme.text, c0.x, footerY, c0.w, footerH, MeterConstants.TEXT_CENTER_MIDDLE);
            gr.GdiDrawText('R', font, theme.text, c1.x, footerY, c1.w, footerH, MeterConstants.TEXT_CENTER_MIDDLE);
        } else {
            const stripW = geometry.labelWidth;
            const stripX = geometry.pL;
            const fontSize = Math.max(scaleDpi(6), Math.floor(Math.min(stripW, geometry.channels[0].h) * 0.65));
            const font = fonts.get('Segoe UI Semibold', fontSize, 1);
            if (!font) return;
            const c0 = geometry.channels[0], c1 = geometry.channels[1];
            gr.GdiDrawText('L', font, theme.text, stripX, c0.y, stripW, c0.h, MeterConstants.TEXT_CENTER_MIDDLE);
            gr.GdiDrawText('R', font, theme.text, stripX, c1.y, stripW, c1.h, MeterConstants.TEXT_CENTER_MIDDLE);
        }
    }
}

// ============================================================================================
// 10. CRT OVERLAY, PROCEDURAL BEZEL, LAYER COMPOSITOR & BACKGROUND CACHES
// ============================================================================================
class CrtOverlayEngine {
    static PHOSPHORS = [
        { name: 'Color CRT', bg: null,                     text: null },
        { name: 'Green P1',  bg: GdiUtils.RGB(5, 13, 7),   text: GdiUtils.RGB(72, 245, 115) },
        { name: 'Amber P3',  bg: GdiUtils.RGB(14, 9, 3),   text: GdiUtils.RGB(255, 176, 24) },
        { name: 'White P4',  bg: GdiUtils.RGB(10, 12, 15), text: GdiUtils.RGB(218, 228, 240) }
    ];

    static SCANLINE_LABELS = ['Subtle', 'Medium', 'Heavy'];
    static MASK_LABELS     = ['Aperture Grille', 'Shadow Mask', 'Slot Mask', 'Scanlines Only'];
    static BEZEL_LABELS    = ['Off', 'Slim Corners', 'Dark Frame', 'Darker Frame', 'Light Frame'];
    static VIGNETTE_LABELS = ['Off', 'Whisper', 'Corner Soft', 'Subtle Edge', 'Classic Tube', 'Deep Arcade'];

    #crtLayerBmp = null;
    #crtRawBmp   = null;
    #key         = '';
    #failedKey   = '';

    static getPhosphor(config) {
        if (!config?.crtMode) return null;
        const idx = GdiUtils.clamp(config.crtPhosphor | 0, 0, CrtOverlayEngine.PHOSPHORS.length - 1);
        return idx > 0 ? CrtOverlayEngine.PHOSPHORS[idx] : null;
    }

    static getBezelInset(config) {
        if (!config?.crtMode) return 0;
        if ((config.crtBezel | 0) < 2) return 0;
        return GdiUtils.scale(GdiUtils.clamp(config.crtBezelSize ?? 10, 4, 40));
    }

    static getCrtBounds(config, procInsets = null) {
        const pL = procInsets ? procInsets.left   : 0;
        const pR = procInsets ? procInsets.right  : 0;
        const pT = procInsets ? procInsets.top    : 0;
        const pB = procInsets ? procInsets.bottom : 0;
        return {
            x: pL,
            y: pT,
            w: Math.max(10, window.Width - pL - pR),
            h: Math.max(10, window.Height - pT - pB)
        };
    }

    static #buildBowedPoly(px, py, pw, ph, rad, bow) {
        const pts = [];
        const r = Math.max(2, Math.min(rad, Math.floor(pw / 4), Math.floor(ph / 4)));
        const stepsCorner = 6;
        const stepsEdge = 6;
        for (let i = 0; i <= stepsCorner; i++) {
            const a = Math.PI + (Math.PI / 2) * (i / stepsCorner);
            pts.push(px + r + Math.cos(a) * r, py + r + Math.sin(a) * r);
        }
        for (let i = 1; i < stepsEdge; i++) {
            const t = i / stepsEdge;
            pts.push(px + r + (pw - 2 * r) * t, py - Math.sin(t * Math.PI) * bow);
        }
        for (let i = 0; i <= stepsCorner; i++) {
            const a = 1.5 * Math.PI + (Math.PI / 2) * (i / stepsCorner);
            pts.push(px + pw - r + Math.cos(a) * r, py + r + Math.sin(a) * r);
        }
        for (let i = 1; i < stepsEdge; i++) {
            const t = i / stepsEdge;
            pts.push(px + pw + Math.sin(t * Math.PI) * bow, py + r + (ph - 2 * r) * t);
        }
        for (let i = 0; i <= stepsCorner; i++) {
            const a = (Math.PI / 2) * (i / stepsCorner);
            pts.push(px + pw - r + Math.cos(a) * r, py + ph - r + Math.sin(a) * r);
        }
        for (let i = 1; i < stepsEdge; i++) {
            const t = i / stepsEdge;
            pts.push(px + pw - r - (pw - 2 * r) * t, py + ph + Math.sin(t * Math.PI) * bow);
        }
        for (let i = 0; i <= stepsCorner; i++) {
            const a = 0.5 * Math.PI + (Math.PI / 2) * (i / stepsCorner);
            pts.push(px + r + Math.cos(a) * r, py + ph - r + Math.sin(a) * r);
        }
        for (let i = 1; i < stepsEdge; i++) {
            const t = i / stepsEdge;
            pts.push(px - Math.sin(t * Math.PI) * bow, py + ph - r - (ph - 2 * r) * t);
        }
        return pts;
    }

    invalidate() {
        this.#failedKey = '';
        this.#disposeLayer();
    }

    #disposeLayer() {
        if (this.#crtRawBmp && typeof this.#crtRawBmp.Dispose === 'function') { try { this.#crtRawBmp.Dispose(); } catch {} }
        if (this.#crtLayerBmp && typeof this.#crtLayerBmp.Dispose === 'function') { try { this.#crtLayerBmp.Dispose(); } catch {} }
        this.#crtRawBmp = null;
        this.#crtLayerBmp = null;
        this.#key = '';
    }

    rebuildLayer(w, h, config) {
        if (!config?.crtMode || w <= 0 || h <= 0) {
            this.#failedKey = '';
            this.#disposeLayer();
            return;
        }

        const dpi       = GdiUtils.dpiScale;
        const phosphor  = GdiUtils.clamp(config.crtPhosphor | 0, 0, CrtOverlayEngine.PHOSPHORS.length - 1);
        const scanOn    = (config.crtScanlines !== false);
        const scanLvl   = GdiUtils.clamp(config.crtScanlineLevel | 0, 0, 2);
        const maskType  = GdiUtils.clamp(config.crtMaskType | 0, 0, 3);
        const bezelType = GdiUtils.clamp(config.crtBezel | 0, 0, 4);
        const bezelSize = GdiUtils.clamp(config.crtBezelSize ?? 10, 4, 40);
        const curvPct   = GdiUtils.clamp(config.crtCurvature ?? 30, 0, 100);
        const vigLvl    = GdiUtils.clamp(config.crtVignette | 0, 0, 5);
        const glareOn   = Boolean(config.crtGlare);
        const glowOn    = Boolean(config.crtGlow);
        const glowPct   = glowOn ? GdiUtils.clamp(config.crtGlowLevel ?? 35, 0, 100) : 0;
        const glowNorm  = glowPct / 100;

        const key = `${w}|${h}|${dpi}|${phosphor}|${scanOn ? 1 : 0}|${scanLvl}|${maskType}|${bezelType}|${bezelSize}|${curvPct}|${vigLvl}|${glareOn ? 1 : 0}|${glowPct}`;
        if ((this.#crtRawBmp || this.#crtLayerBmp) && this.#key === key) return;
        if (this.#failedKey === key) return;

        this.#disposeLayer();

        const curvNorm   = curvPct / 100;
        const inset      = bezelType >= 2 ? GdiUtils.scale(bezelSize) : 0;
        const screenX    = inset;
        const screenY    = inset;
        const screenW    = w - inset * 2;
        const screenH    = h - inset * 2;
        const maxSafeBow = Math.max(0, inset - Math.max(2, GdiUtils.scale(2)));
        const rawBow     = Math.round(GdiUtils.scale(12) * curvNorm);
        const bow        = bezelType >= 2 ? Math.min(rawBow, maxSafeBow) : 0;
        const scanBow    = bezelType >= 2 ? bow : Math.round(GdiUtils.scale(10) * curvNorm);

        let bmp = null, tile = null, scanStrip = null, bloom = null, vig = null, vigMask = null, frameBmp = null, maskBmp = null;
        let g = null;
        let failed = false;
        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create CRT layer');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain CRT graphics');

            try {
                // 1. Pre-render integer-aligned RGB phosphor mask (+ flat cosine-wave scanlines)
                const colW      = Math.max(1, Math.round(dpi));
                const triadW    = colW * 3;
                const scanPitch = Math.max(3, Math.round([3, 4, 5][scanLvl] * dpi));
                const tileW     = triadW * 16;
                const tileH     = scanPitch * 24;

                const scanAlpha = [48, 88, 136][scanLvl];
                const maskAlpha = maskType === 3 ? 0 : ([14, 22, 30][scanLvl]);
                const isMono    = phosphor > 0;
                const monoCol   = isMono ? CrtOverlayEngine.PHOSPHORS[phosphor].text : 0;
                const baseBeam  = [3, 5, 8][scanLvl];
                const beamAlpha = baseBeam + Math.round([14, 22, 30][scanLvl] * glowNorm);

                const drawCosineScanRow = (tg, rowY, rowW, dy) => {
                    const phase = (dy + 0.5) / scanPitch;
                    const beam  = 0.5 - 0.5 * Math.cos(phase * 2 * Math.PI);
                    const darkFactor = 1 - Math.pow(beam, 1.25);
                    const glowFactor = Math.pow(beam, 2.0);
                    const dA = Math.round(scanAlpha * darkFactor);
                    const bA = Math.round(beamAlpha * glowFactor);
                    if (dA > 0) tg.FillSolidRect(0, rowY, rowW, 1, GdiUtils.RGBA(0, 0, 0, dA));
                    if (bA > 0) {
                        const bCol = isMono ? GdiUtils.setAlpha(monoCol, bA) : GdiUtils.RGBA(235, 248, 255, bA);
                        tg.FillSolidRect(0, rowY, rowW, 1, bCol);
                    }
                };

                if (maskAlpha > 0 || (scanOn && scanBow <= 0)) {
                    tile = gdi.CreateImage(tileW, tileH);
                    if (!tile || tile.Width <= 0 || tile.Height <= 0) throw new Error('Unable to create CRT tile');
                    const tg = tile.GetGraphics();
                    if (!tg) throw new Error('Unable to obtain CRT tile graphics');
                    try {
                        if (maskAlpha > 0) {
                            const mCols = isMono
                                ? [GdiUtils.setAlpha(monoCol, Math.round(maskAlpha * 0.85)), GdiUtils.RGBA(0, 0, 0, Math.round(maskAlpha * 0.5)), GdiUtils.setAlpha(monoCol, Math.round(maskAlpha * 0.45))]
                                : [GdiUtils.RGBA(255, 50, 50, maskAlpha), GdiUtils.RGBA(50, 255, 50, maskAlpha), GdiUtils.RGBA(50, 110, 255, maskAlpha)];

                            if (maskType === 0) {
                                for (let tx = 0; tx < tileW; tx += triadW) {
                                    tg.FillSolidRect(tx,            0, colW, tileH, mCols[0]);
                                    tg.FillSolidRect(tx + colW,     0, colW, tileH, mCols[1]);
                                    tg.FillSolidRect(tx + colW * 2, 0, colW, tileH, mCols[2]);
                                }
                            } else if (maskType === 1) {
                                let row = 0;
                                for (let ty = 0; ty < tileH; ty += scanPitch) {
                                    const shift = row % 3;
                                    for (let tx = 0; tx < tileW; tx += triadW) {
                                        tg.FillSolidRect(tx,            ty, colW, scanPitch, mCols[shift % 3]);
                                        tg.FillSolidRect(tx + colW,     ty, colW, scanPitch, mCols[(shift + 1) % 3]);
                                        tg.FillSolidRect(tx + colW * 2, ty, colW, scanPitch, mCols[(shift + 2) % 3]);
                                    }
                                    row++;
                                }
                            } else if (maskType === 2) {
                                const slotH = Math.max(1, scanPitch * 2 - colW);
                                const stepY = scanPitch * 2;
                                let colGrp = 0;
                                for (let tx = 0; tx < tileW; tx += triadW) {
                                    const yOff = (colGrp % 2) * scanPitch;
                                    for (let ty = -yOff; ty < tileH; ty += stepY) {
                                        if (ty + slotH <= 0) continue;
                                        const sy = Math.max(0, ty);
                                        const sh = Math.min(tileH - sy, ty + slotH - sy);
                                        tg.FillSolidRect(tx,            sy, colW, sh, mCols[0]);
                                        tg.FillSolidRect(tx + colW,     sy, colW, sh, mCols[1]);
                                        tg.FillSolidRect(tx + colW * 2, sy, colW, sh, mCols[2]);
                                    }
                                    colGrp++;
                                }
                            }
                        }

                        if (scanOn && scanBow <= 0) {
                            for (let ty = 0; ty < tileH; ty += scanPitch) {
                                for (let dy = 0; dy < scanPitch && ty + dy < tileH; dy++) {
                                    drawCosineScanRow(tg, ty + dy, tileW, dy);
                                }
                            }
                        }
                    } finally {
                        tile.ReleaseGraphics(tg);
                    }

                    g.SetInterpolationMode(3);
                    for (let ty = 0; ty < h; ty += tileH) {
                        const dh = Math.min(tileH, h - ty);
                        for (let tx = 0; tx < w; tx += tileW) {
                            const dw = Math.min(tileW, w - tx);
                            g.DrawImage(tile, tx, ty, dw, dh, 0, 0, dw, dh);
                        }
                    }
                }

                // 1b. Bicubic Column-Sliced Curved Scanlines
                if (scanOn && scanBow > 0 && screenW > 4 && screenH > 4) {
                    const stripW = 8;
                    scanStrip = gdi.CreateImage(stripW, screenH);
                    if (!scanStrip || scanStrip.Width <= 0 || scanStrip.Height <= 0) throw new Error('Unable to create CRT scan strip');
                    const sg = scanStrip.GetGraphics();
                    if (!sg) throw new Error('Unable to obtain CRT scan strip graphics');
                    try {
                        for (let y = 0; y < screenH; y++) {
                            drawCosineScanRow(sg, y, stripW, y % scanPitch);
                        }
                    } finally {
                        scanStrip.ReleaseGraphics(sg);
                    }

                    const cx = screenX + screenW * 0.5;
                    const halfW = screenW * 0.5;
                    const sliceW = Math.max(2, GdiUtils.scale(3));

                    g.SetInterpolationMode(7);
                    for (let x = screenX; x < screenX + screenW; x += sliceW) {
                        const cw = Math.min(sliceW, screenX + screenW - x);
                        const nx = halfW > 0 ? ((x + cw * 0.5) - cx) / halfW : 0;
                        const arch = scanBow * (1 - nx * nx);
                        g.DrawImage(scanStrip, x, screenY - arch, cw, screenH + arch * 2, 2, 0, 4, screenH);
                    }
                }

                // 1c. Screen-Wide Phosphor Halation / Tube Bloom
                if (glowNorm > 0 && screenW > 16 && screenH > 16) {
                    const bw = 128, bh = 96;
                    const bloomCol = isMono ? monoCol : GdiUtils.RGB(190, 225, 255);
                    const aOuter = Math.round((isMono ? 28 : 16) * glowNorm);
                    const aInner = Math.round((isMono ? 22 : 12) * glowNorm);
                    if (aOuter > 0 || aInner > 0) {
                        bloom = gdi.CreateImage(bw, bh);
                        if (!bloom || bloom.Width <= 0 || bloom.Height <= 0) throw new Error('Unable to create CRT bloom');
                        const bg = bloom.GetGraphics();
                        if (!bg) throw new Error('Unable to obtain CRT bloom graphics');
                        try {
                            bg.SetSmoothingMode(2);
                            if (aOuter > 0) bg.FillEllipse(12, 10, bw - 24, bh - 20, GdiUtils.setAlpha(bloomCol, aOuter));
                            if (aInner > 0) bg.FillEllipse(28, 22, bw - 56, bh - 44, GdiUtils.setAlpha(bloomCol, aInner));
                            bg.SetSmoothingMode(0);
                        } finally {
                            bloom.ReleaseGraphics(bg);
                        }
                        bloom.StackBlur(18);
                        g.SetInterpolationMode(7);
                        g.DrawImage(bloom, screenX, screenY, screenW, screenH, 0, 0, bw, bh);
                    }
                }

                // 2. Screen-Cutout-Scoped Anti-Aliased CRT Vignette
                if (vigLvl > 0 && screenW > 16 && screenH > 16) {
                    const vw = 240, vh = 180;
                    const vigPresets = [
                        null,
                        [1, 1, 28, 14, 68],   // 1: Whisper
                        [0, 0, 44, 16, 82],   // 2: Corner Soft
                        [1, 1, 34, 16, 88],   // 3: Subtle Edge
                        [2, 2, 38, 18, 110],  // 4: Classic Tube
                        [3, 3, 44, 20, 138]   // 5: Deep Arcade
                    ];
                    const [padX, padY, vRad, blurR, vigAlpha] = vigPresets[vigLvl];

                    vig = gdi.CreateImage(vw, vh);
                    if (!vig || vig.Width <= 0 || vig.Height <= 0) throw new Error('Unable to create CRT vignette');
                    const vg = vig.GetGraphics();
                    if (!vg) throw new Error('Unable to obtain CRT vignette graphics');
                    try {
                        vg.FillSolidRect(0, 0, vw, vh, 0xFF000000);
                    } finally {
                        vig.ReleaseGraphics(vg);
                    }

                    vigMask = gdi.CreateImage(vw, vh);
                    if (!vigMask || vigMask.Width <= 0 || vigMask.Height <= 0) throw new Error('Unable to create CRT vignette mask');
                    const vmg = vigMask.GetGraphics();
                    if (!vmg) throw new Error('Unable to obtain CRT vignette mask graphics');
                    try {
                        vmg.FillSolidRect(0, 0, vw, vh, 0xFF000000);
                        vmg.SetSmoothingMode(2);
                        vmg.FillRoundRect(padX, padY, Math.max(4, vw - padX * 2), Math.max(4, vh - padY * 2), vRad, vRad, 0xFFFFFFFF);
                        vmg.SetSmoothingMode(0);
                    } finally {
                        vigMask.ReleaseGraphics(vmg);
                    }

                    vig.ApplyMask(vigMask);
                    vig.StackBlur(blurR);
                    g.SetInterpolationMode(7);
                    g.DrawImage(vig, screenX, screenY, screenW, screenH, 0, 0, vw, vh, 0, vigAlpha);
                }

                // 3. Top-Edge Specular Glass Sheen
                if (glareOn && screenW > 20 && screenH > 20) {
                    if (curvNorm > 0) {
                        const gx = screenX + GdiUtils.scale(4);
                        const gw = Math.max(10, screenW - GdiUtils.scale(8));
                        const gh = Math.max(8, Math.min(GdiUtils.scale(34), Math.floor(screenH * 0.10)));
                        const sheenSteps = 12;
                        const topBow = bezelType >= 2 ? bow : 0;
                        const drawArcSheen = (heightFrac, alphaVal) => {
                            const pts = [];
                            const hCur = gh * heightFrac;
                            for (let s = 0; s <= sheenSteps; s++) {
                                const t = s / sheenSteps;
                                const px = gx + gw * t;
                                const arch = Math.sin(t * Math.PI);
                                pts.push(px, screenY + GdiUtils.scale(1) - topBow * arch);
                            }
                            for (let s = sheenSteps; s >= 0; s--) {
                                const t = s / sheenSteps;
                                const px = gx + gw * t;
                                const arch = Math.sin(t * Math.PI);
                                const drop = hCur * (0.25 + 0.75 * arch);
                                pts.push(px, screenY + GdiUtils.scale(1) - topBow * arch + drop);
                            }
                            GdiUtils.fillPolygon(g, GdiUtils.RGBA(255, 255, 255, alphaVal), 0, pts);
                        };
                        g.SetSmoothingMode(2);
                        drawArcSheen(1.0, Math.round(7 + 4 * curvNorm));
                        drawArcSheen(0.55, Math.round(6 + 4 * curvNorm));
                        g.SetSmoothingMode(0);
                    } else {
                        const gx = inset + GdiUtils.scale(6);
                        const gy = inset + GdiUtils.scale(2);
                        const gw = Math.max(10, w - (inset + GdiUtils.scale(6)) * 2);
                        const gh = Math.max(6, Math.min(GdiUtils.scale(28), Math.floor(screenH * 0.08)));
                        g.FillGradRect(gx, gy, gw, gh, 90, GdiUtils.RGBA(255, 255, 255, 16), 0x00FFFFFF);
                    }
                }

                // 4. Anti-Aliased ApplyMask CRT Bezel + Recessed Inner Tube Shadow
                if (bezelType > 0 && screenW > 16 && screenH > 16) {
                    const rad = Math.min(
                        GdiUtils.scale(8 + Math.round(14 * curvNorm)),
                        Math.floor(screenW / 5),
                        Math.floor(screenH / 5)
                    );

                    if (bezelType >= 2 && curvNorm > 0) {
                        const shadowPts = CrtOverlayEngine.#buildBowedPoly(inset, inset, screenW, screenH, rad, bow);
                        g.SetSmoothingMode(2);
                        GdiUtils.drawPolygon(g, GdiUtils.RGBA(0, 0, 0, Math.round(55 + 65 * curvNorm)), Math.max(3, GdiUtils.scale(5)), shadowPts);
                        g.SetSmoothingMode(0);
                    }

                    frameBmp = gdi.CreateImage(w, h);
                    maskBmp  = gdi.CreateImage(w, h);
                    if (!frameBmp || frameBmp.Width <= 0 || frameBmp.Height <= 0 ||
                        !maskBmp  || maskBmp.Width  <= 0 || maskBmp.Height  <= 0) {
                        throw new Error('Unable to create CRT bezel buffers');
                    }

                    const fg = frameBmp.GetGraphics();
                    if (!fg) throw new Error('Unable to obtain CRT bezel graphics');
                    try {
                        if (bezelType === 2) {
                            fg.FillGradRect(0, 0, w, h, 90, GdiUtils.RGB(44, 47, 56), GdiUtils.RGB(30, 32, 39));
                            fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 28));
                        } else if (bezelType === 3) {
                            fg.FillGradRect(0, 0, w, h, 90, GdiUtils.RGB(32, 32, 32), GdiUtils.RGB(32, 32, 32));
                            fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 16));
                        } else if (bezelType === 4) {
                            fg.FillGradRect(0, 0, w, h, 90, GdiUtils.RGB(152, 148, 138), GdiUtils.RGB(122, 118, 110));
                            fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 55));
                        } else {
                            fg.FillSolidRect(0, 0, w, h, GdiUtils.RGB(30, 32, 39));
                        }
                    } finally {
                        frameBmp.ReleaseGraphics(fg);
                    }

                    const mg = maskBmp.GetGraphics();
                    if (!mg) throw new Error('Unable to obtain CRT bezel mask graphics');
                    try {
                        mg.FillSolidRect(0, 0, w, h, 0xFF000000);
                        mg.SetSmoothingMode(2);
                        if (bezelType >= 2) {
                            const pts = CrtOverlayEngine.#buildBowedPoly(inset, inset, screenW, screenH, rad, bow);
                            GdiUtils.fillPolygon(mg, 0xFFFFFFFF, 0, pts);
                        } else {
                            const sRad = Math.min(GdiUtils.scale(10 + Math.round(10 * curvNorm)), Math.floor(w / 4), Math.floor(h / 4));
                            mg.FillRoundRect(0, 0, w, h, sRad, sRad, 0xFFFFFFFF);
                        }
                        mg.SetSmoothingMode(0);
                    } finally {
                        maskBmp.ReleaseGraphics(mg);
                    }

                    frameBmp.ApplyMask(maskBmp);
                    g.SetInterpolationMode(3);
                    g.DrawImage(frameBmp, 0, 0, w, h, 0, 0, w, h);

                    g.SetSmoothingMode(2);
                    if (bezelType >= 2) {
                        const pts = CrtOverlayEngine.#buildBowedPoly(inset, inset, screenW, screenH, rad, bow);
                        if (bezelType === 4) {
                            GdiUtils.drawPolygon(g, GdiUtils.RGBA(24, 22, 18, 220), Math.max(2, GdiUtils.scale(2)), pts);
                            GdiUtils.drawPolygon(g, GdiUtils.RGBA(90, 86, 78, 160), 1, pts);
                        } else {
                            GdiUtils.drawPolygon(g, GdiUtils.RGBA(0, 0, 0, 220), Math.max(2, GdiUtils.scale(2)), pts);
                            GdiUtils.drawPolygon(g, GdiUtils.RGBA(255, 255, 255, bezelType === 3 ? 20 : 34), 1, pts);
                        }
                    } else {
                        const sRad = Math.min(GdiUtils.scale(10 + Math.round(10 * curvNorm)), Math.floor(w / 4), Math.floor(h / 4));
                        g.DrawRoundRect(1, 1, w - 3, h - 3, sRad, sRad, 2, GdiUtils.RGBA(0, 0, 0, 200));
                        g.DrawRoundRect(2, 2, w - 5, h - 5, Math.max(2, sRad - 1), Math.max(2, sRad - 1), 1, GdiUtils.RGBA(255, 255, 255, 24));
                    }
                    g.SetSmoothingMode(0);
                }
            } finally {
                if (g && bmp) {
                    try { g.SetInterpolationMode(0); } catch {}
                    try { g.SetSmoothingMode(0); } catch {}
                    try {
                        bmp.ReleaseGraphics(g);
                    } catch {
                        failed = true;
                    }
                }
                g = null;
            }

            if (failed) {
                this.#disposeLayer();
                this.#failedKey = key;
                return;
            }

            this.#crtLayerBmp = bmp;
            bmp = null;
            if (typeof this.#crtLayerBmp.CreateRawBitmap === 'function') {
                try { this.#crtRawBmp = this.#crtLayerBmp.CreateRawBitmap(); } catch {}
            }
            this.#key = key;
            this.#failedKey = '';
        } catch {
            this.#disposeLayer();
            this.#failedKey = key;
        } finally {
            if (bmp       && typeof bmp.Dispose       === 'function') { try { bmp.Dispose();       } catch {} }
            if (tile      && typeof tile.Dispose      === 'function') { try { tile.Dispose();      } catch {} }
            if (scanStrip && typeof scanStrip.Dispose === 'function') { try { scanStrip.Dispose(); } catch {} }
            if (bloom     && typeof bloom.Dispose     === 'function') { try { bloom.Dispose();     } catch {} }
            if (vig       && typeof vig.Dispose       === 'function') { try { vig.Dispose();       } catch {} }
            if (vigMask   && typeof vigMask.Dispose   === 'function') { try { vigMask.Dispose();   } catch {} }
            if (frameBmp  && typeof frameBmp.Dispose  === 'function') { try { frameBmp.Dispose();  } catch {} }
            if (maskBmp   && typeof maskBmp.Dispose   === 'function') { try { maskBmp.Dispose();   } catch {} }
        }
    }

    draw(gr, x, y, w, h, config) {
        if (!config?.crtMode || w <= 0 || h <= 0) return;
        this.rebuildLayer(w, h, config);

        if (this.#crtRawBmp && typeof gr.GdiAlphaBlend === 'function') {
            try {
                gr.GdiAlphaBlend(this.#crtRawBmp, x, y, w, h, 0, 0, w, h, 255);
            } catch {}
            return;
        }

        if (!this.#crtLayerBmp) return;
        try {
            gr.SetInterpolationMode(3);
            gr.DrawImage(this.#crtLayerBmp, x, y, w, h, 0, 0, w, h);
        } catch {} finally {
            try { gr.SetInterpolationMode(0); } catch {}
        }
    }

    dispose() {
        this.#failedKey = '';
        this.#disposeLayer();
    }
}

class ProceduralBezelEngine {
    static PRESET_NAMES = [
        'None (Off)',
        '70s Silver Receiver',
        '80s Hi-Fi Pinstripe',
        'Walnut Side-Cheeks',
        '19" Studio Rackmount',
        'CNC Aluminum',
        'Smoked Glass Slab',
        'Cyber Chamfer (45\u00B0)',
        'Carbon Fibre',
        'OLED Hairline',
        'Broadcast Monitor (PVM)',
        'Art Deco Escutcheon',
        'Retro Handheld Lens',
        'Rugged Flight Case',
        '3D Mitered Retro PC',
        'Gallery Bevel Mat',
        'Bauhaus Dual-Collar',
        'Frosted Neon Light-Pipe',
        'Piano Gloss & Chrome',
        'Riveted Boilerplate'
    ];

    static FRAME_COLORS = [
        { name: 'Material Native (Default)', color: null },
        { name: 'Brushed Silver',            color: GdiUtils.RGB(195, 200, 208) },
        { name: 'Champagne Gold',            color: GdiUtils.RGB(205, 182, 132) },
        { name: 'Gunmetal Grey',             color: GdiUtils.RGB(72, 76, 84) },
        { name: 'Obsidian Black',            color: GdiUtils.RGB(26, 28, 32) },
        { name: 'Retro Beige / Putty',       color: GdiUtils.RGB(196, 188, 170) },
        { name: 'Warm Bronze',               color: GdiUtils.RGB(132, 98, 72) },
        { name: 'Deep Navy',                 color: GdiUtils.RGB(28, 42, 68) },
        { name: 'Burgundy Crimson',          color: GdiUtils.RGB(96, 28, 36) },
        { name: 'Forest Olive',              color: GdiUtils.RGB(44, 66, 52) }
    ];

    static ACCENT_COLORS = [
        { name: 'Classic Gold',   color: GdiUtils.RGB(212, 175, 55) },
        { name: 'Brushed Silver', color: GdiUtils.RGB(210, 215, 222) },
        { name: 'Cyber Cyan',     color: GdiUtils.RGB(0, 235, 255) },
        { name: 'Pioneer Amber',  color: GdiUtils.RGB(255, 178, 45) },
        { name: 'Matrix Green',   color: GdiUtils.RGB(72, 245, 115) },
        { name: 'Studio Red',     color: GdiUtils.RGB(255, 72, 60) },
        { name: 'Vapor Magenta',  color: GdiUtils.RGB(255, 80, 220) },
        { name: 'Pure White',     color: GdiUtils.RGB(245, 248, 255) }
    ];

    #layerBmp  = null;
    #rawBmp    = null;
    #texTiles  = new Map();
    #texFailed = new Set();
    #key       = '';
    #failedKey = '';

    static getInsets(config) {
        const mode = GdiUtils.clamp(config?.procBezelMode | 0, 0, ProceduralBezelEngine.PRESET_NAMES.length - 1);
        if (mode === 0) return { left: 0, right: 0, top: 0, bottom: 0 };

        const sz = GdiUtils.scale(GdiUtils.clamp(config.procBezelSize ?? 14, 4, 40));
        if (mode === 3) {
            const rail = Math.max(GdiUtils.scale(4), Math.round(sz * 0.45));
            return { left: sz, right: sz, top: rail, bottom: rail };
        }
        if (mode === 9) {
            const slim = Math.min(sz, Math.max(3, GdiUtils.scale(4)));
            return { left: slim, right: slim, top: slim, bottom: slim };
        }
        return { left: sz, right: sz, top: sz, bottom: sz };
    }

    static #scaleColor(col, mult, alpha = 255) {
        const r = GdiUtils.clamp(Math.round(((col >>> 16) & 255) * mult), 0, 255);
        const g = GdiUtils.clamp(Math.round(((col >>> 8) & 255) * mult), 0, 255);
        const b = GdiUtils.clamp(Math.round((col & 255) * mult), 0, 255);
        return GdiUtils.RGBA(r, g, b, alpha);
    }

    static #resolveFrameBase(config) {
        const cMode = GdiUtils.clamp(config?.procBezelColorMode | 0, 0, ProceduralBezelEngine.FRAME_COLORS.length);
        if (cMode === 0) return null;
        if (cMode === ProceduralBezelEngine.FRAME_COLORS.length) {
            return (config.procBezelFrameColor >>> 0) || GdiUtils.RGB(64, 68, 76);
        }
        return ProceduralBezelEngine.FRAME_COLORS[cMode]?.color ?? null;
    }

    #getTextureTile(kind, param = 0) {
        const key = `${kind}|${param}`;
        if (this.#texTiles.has(key)) return this.#texTiles.get(key);
        if (this.#texFailed.has(key)) return null;

        let img = null;
        let g = null;
        let failed = false;

        try {
            if (kind === 'carbon') {
                const c = Math.max(3, param | 0);
                const cell = c * 2;
                const n = Math.max(cell, Math.floor(64 / cell) * cell);
                img = gdi.CreateImage(n, n);
                if (!img || img.Width <= 0 || img.Height <= 0) throw new Error('Unable to create carbon tile');
                g = img.GetGraphics();
                if (!g) throw new Error('Unable to obtain carbon graphics');
                g.FillSolidRect(0, 0, n, n, GdiUtils.RGBA(0, 0, 0, 0));
                for (let y = 0; y < n; y++) {
                    const cy = y % cell;
                    for (let x = 0; x < n; x++) {
                        const cx = x % cell;
                        const warp = ((cx < c) === (cy < c));
                        const u = (warp ? cx : cy) % c;
                        const v = Math.sin(((u + 0.5) / c) * Math.PI);
                        const hi = Math.round(v * 38), lo = Math.round((1 - v) * 65);
                        if (lo > 0) g.FillSolidRect(x, y, 1, 1, GdiUtils.RGBA(0, 0, 0, lo));
                        if (hi > 0) g.FillSolidRect(x, y, 1, 1, GdiUtils.RGBA(255, 255, 255, hi));
                    }
                }
            } else if (kind === 'brushed' || kind === 'brushedWarm') {
                const n = 64;
                img = gdi.CreateImage(n, n);
                if (!img || img.Width <= 0 || img.Height <= 0) throw new Error('Unable to create brushed tile');
                g = img.GetGraphics();
                if (!g) throw new Error('Unable to obtain brushed graphics');
                g.FillSolidRect(0, 0, n, n, GdiUtils.RGBA(0, 0, 0, 0));
                let seed = kind === 'brushedWarm' ? 1895 : 1974;
                const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
                const hiC = kind === 'brushedWarm' ? GdiUtils.RGB(255, 235, 210) : GdiUtils.RGB(255, 255, 255);
                const loC = kind === 'brushedWarm' ? GdiUtils.RGB(20, 12, 8)    : GdiUtils.RGB(20, 22, 26);
                for (let y = 0; y < n; y += 2) {
                    const a = Math.floor(rnd() * 14) + 2;
                    g.FillSolidRect(0, y, n, 1, GdiUtils.setAlpha(rnd() > 0.5 ? hiC : loC, a));
                }
            } else if (kind === 'stipple' || kind === 'mat') {
                const stepP = Math.max(2, param | 0);
                const n = Math.max(48, Math.floor(64 / stepP) * stepP);
                img = gdi.CreateImage(n, n);
                if (!img || img.Width <= 0 || img.Height <= 0) throw new Error('Unable to create stipple tile');
                g = img.GetGraphics();
                if (!g) throw new Error('Unable to obtain stipple graphics');
                g.FillSolidRect(0, 0, n, n, GdiUtils.RGBA(0, 0, 0, 0));
                let seed = kind === 'stipple' ? 2026 : 1889;
                const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
                for (let py = 0; py < n; py += stepP) {
                    for (let px = 0; px < n; px += stepP) {
                        const v = rnd();
                        if (kind === 'stipple') {
                            if (v > 0.72) g.FillSolidRect(px, py, 1, 1, GdiUtils.RGBA(255, 255, 255, 16));
                            else if (v < 0.28) g.FillSolidRect(px, py, 1, 1, GdiUtils.RGBA(0, 0, 0, 32));
                        } else if (v > 0.65) {
                            g.FillSolidRect(px, py, 1, 1, GdiUtils.RGBA(255, 255, 255, 8));
                        }
                    }
                }
            } else if (kind === 'frost') {
                const n = 64;
                img = gdi.CreateImage(n, n);
                if (!img || img.Width <= 0 || img.Height <= 0) throw new Error('Unable to create frost tile');
                g = img.GetGraphics();
                if (!g) throw new Error('Unable to obtain frost graphics');
                g.FillSolidRect(0, 0, n, n, GdiUtils.RGBA(0, 0, 0, 0));
                const col = GdiUtils.RGBA(255, 255, 255, 9);
                for (let fy = 0; fy < n; fy += 2) {
                    g.FillSolidRect(0, fy, n, 1, col);
                }
            }

            if (!img || !g) {
                failed = true;
            }
        } catch {
            failed = true;
        } finally {
            if (g && img) {
                try {
                    img.ReleaseGraphics(g);
                } catch {
                    failed = true;
                }
            }
            g = null;
        }

        if (!failed && img) {
            this.#texTiles.set(key, img);
            const result = img;
            img = null;
            return result;
        }

        if (img) {
            try { img.Dispose(); } catch {}
        }
        this.#texFailed.add(key);
        return null;
    }

    static #stampTile(fg, tile, w, h, sx = 0, sy = 0, sw = 0, sh = 0) {
        if (!tile) return;
        const tw = tile.Width;
        const th = tile.Height;
        if (tw <= 0 || th <= 0) return;
        const hasCutout = sw > 0 && sh > 0;
        try {
            fg.SetInterpolationMode(3);
            for (let ty = 0; ty < h; ty += th) {
                const dh = Math.min(th, h - ty);
                for (let tx = 0; tx < w; tx += tw) {
                    const dw = Math.min(tw, w - tx);
                    if (hasCutout && tx >= sx && tx + dw <= sx + sw && ty >= sy && ty + dh <= sy + sh) continue;
                    fg.DrawImage(tile, tx, ty, dw, dh, 0, 0, dw, dh);
                }
            }
        } finally {
            try { fg.SetInterpolationMode(0); } catch {}
        }
    }

    static #buildChamferPoly(x, y, w, h, cut) {
        const c = Math.max(2, Math.min(cut, Math.floor(w / 4), Math.floor(h / 4)));
        return [
            x + c,     y,
            x + w - c, y,
            x + w,     y + c,
            x + w,     y + h - c,
            x + w - c, y + h,
            x + c,     y + h,
            x,         y + h - c,
            x,         y + c
        ];
    }

    static #buildDecoPoly(x, y, w, h, s2, s1 = null) {
        const step2 = Math.max(4, Math.min(s2, Math.floor(w / 5), Math.floor(h / 5)));
        const step1 = s1 !== null ? Math.max(2, Math.min(s1, step2 - 1)) : Math.max(2, Math.floor(step2 * 0.5));
        return [
            x + step2,     y,
            x + w - step2, y,
            x + w - step2, y + step1,
            x + w - step1, y + step1,
            x + w - step1, y + step2,
            x + w,         y + step2,
            x + w,         y + h - step2,
            x + w - step1, y + h - step2,
            x + w - step1, y + h - step1,
            x + w - step2, y + h - step1,
            x + w - step2, y + h,
            x + step2,     y + h,
            x + step2,     y + h - step1,
            x + step1,     y + h - step1,
            x + step1,     y + h - step2,
            x,             y + h - step2,
            x,             y + step2,
            x + step1,     y + step2,
            x + step1,     y + step1,
            x + step2,     y + step1
        ];
    }

    static #buildHandheldPoly(x, y, w, h, r, brR) {
        const rad   = Math.max(2, Math.min(r, Math.floor(w / 4), Math.floor(h / 4)));
        const brRad = Math.max(rad, Math.min(brR, Math.floor(w / 3), Math.floor(h / 3)));
        const pts = [];
        const steps = 6;
        const brSteps = 10;

        for (let i = 0; i <= steps; i++) {
            const a = Math.PI + (Math.PI / 2) * (i / steps);
            pts.push(x + rad + Math.cos(a) * rad, y + rad + Math.sin(a) * rad);
        }
        for (let i = 0; i <= steps; i++) {
            const a = 1.5 * Math.PI + (Math.PI / 2) * (i / steps);
            pts.push(x + w - rad + Math.cos(a) * rad, y + rad + Math.sin(a) * rad);
        }
        for (let i = 0; i <= brSteps; i++) {
            const a = (Math.PI / 2) * (i / brSteps);
            pts.push(x + w - brRad + Math.cos(a) * brRad, y + h - brRad + Math.sin(a) * brRad);
        }
        for (let i = 0; i <= steps; i++) {
            const a = 0.5 * Math.PI + (Math.PI / 2) * (i / steps);
            pts.push(x + rad + Math.cos(a) * rad, y + h - rad + Math.sin(a) * rad);
        }
        return pts;
    }

    static #drawCornerScrew(g, cx, cy, r, isAllen = false, uniform = false) {
        if (r < 2) return;
        g.SetSmoothingMode(2);
        if (!uniform) {
            g.FillEllipse(cx - r - 1, cy - r - 1, (r + 1) * 2, (r + 1) * 2, GdiUtils.RGBA(0, 0, 0, 140));
        }
        g.FillEllipse(cx - r, cy - r, r * 2, r * 2, isAllen ? GdiUtils.RGB(58, 62, 70) : GdiUtils.RGB(178, 184, 192));
        if (!uniform) {
            g.DrawEllipse(cx - r, cy - r, r * 2, r * 2, 1, GdiUtils.RGBA(255, 255, 255, isAllen ? 55 : 130));
        } else {
            g.DrawEllipse(cx - r, cy - r, r * 2, r * 2, 1, GdiUtils.RGBA(0, 0, 0, 140));
        }
        if (isAllen) {
            const hr = Math.max(1.5, r * 0.48);
            g.FillEllipse(cx - hr, cy - hr, hr * 2, hr * 2, GdiUtils.RGB(18, 20, 24));
        } else {
            const d = r * 0.58;
            g.DrawLine(cx - d, cy - d * 0.4, cx + d, cy + d * 0.4, Math.max(1, r * 0.35), GdiUtils.RGBA(25, 28, 32, 200));
        }
        g.SetSmoothingMode(0);
    }

    static #drawBrassStud(g, cx, cy, r, accentCol, uniform = false) {
        if (r < 1.5) return;
        g.SetSmoothingMode(2);
        if (!uniform) {
            g.FillEllipse(cx - r - 1, cy - r - 1, (r + 1) * 2, (r + 1) * 2, GdiUtils.RGBA(0, 0, 0, 155));
        }
        g.FillEllipse(cx - r, cy - r, r * 2, r * 2, GdiUtils.setAlpha(accentCol, 225));
        if (!uniform) {
            g.DrawEllipse(cx - r, cy - r, r * 2, r * 2, 1, GdiUtils.RGBA(255, 255, 255, 130));
            const hr = Math.max(1, r * 0.4);
            g.FillEllipse(cx - r * 0.45, cy - r * 0.45, hr, hr, GdiUtils.RGBA(255, 255, 255, 160));
        } else {
            g.DrawEllipse(cx - r, cy - r, r * 2, r * 2, 1, GdiUtils.RGBA(0, 0, 0, 150));
        }
        g.SetSmoothingMode(0);
    }

    invalidate() {
        if (this.#rawBmp)   { try { this.#rawBmp.Dispose(); }   catch {} this.#rawBmp = null; }
        if (this.#layerBmp) { try { this.#layerBmp.Dispose(); } catch {} this.#layerBmp = null; }
        this.#key = '';
        this.#failedKey = '';
    }

    rebuild(w, h, config, resolvedAccent = null) {
        const mode = GdiUtils.clamp(config?.procBezelMode | 0, 0, ProceduralBezelEngine.PRESET_NAMES.length - 1);
        if (mode === 0 || w <= 16 || h <= 16) {
            this.invalidate();
            return;
        }

        const dpi        = GdiUtils.dpiScale;
        const sizeCfg    = GdiUtils.clamp(config.procBezelSize ?? 14, 4, 40);
        const frameCol   = ProceduralBezelEngine.#resolveFrameBase(config);
        const accentCol  = ((resolvedAccent ?? config.procBezelColor) >>> 0) || GdiUtils.RGB(212, 175, 55);
        const uniform    = Boolean(config.procBezelUniform);
        const key        = `${w}|${h}|${dpi}|${mode}|${sizeCfg}|${frameCol ?? 'native'}|${accentCol}|${uniform ? 1 : 0}`;

        if ((this.#rawBmp || this.#layerBmp) && this.#key === key) return;
        if (this.#failedKey === key) return;

        this.invalidate();

        const insets = ProceduralBezelEngine.getInsets(config);
        const inL = Math.min(insets.left,   Math.floor(w / 3));
        const inR = Math.min(insets.right,  Math.floor(w / 3));
        const inT = Math.min(insets.top,    Math.floor(h / 3));
        const inB = Math.min(insets.bottom, Math.floor(h / 3));
        const sx = inL, sy = inT;
        const sw = Math.max(8, w - inL - inR);
        const sh = Math.max(8, h - inT - inB);

        const colMid = frameCol || 0;
        const colHi  = frameCol ? (uniform ? colMid : GdiUtils.blendWithWhite(frameCol, 0.18)) : 0;
        const colLo  = frameCol ? (uniform ? colMid : ProceduralBezelEngine.#scaleColor(frameCol, 0.72)) : 0;

        const decoStep2 = Math.max(4, Math.min(GdiUtils.scale(14), Math.floor(sw / 5), Math.floor(sh / 5)));
        const decoStep1 = Math.max(2, Math.floor(decoStep2 * 0.5));
        const hhRad     = Math.min(GdiUtils.scale(5), Math.floor(sw / 6), Math.floor(sh / 6));
        const hhBrRad   = Math.max(hhRad, Math.min(GdiUtils.scale(22), Math.floor(sw / 4), Math.floor(sh / 4)));
        const collarW   = Math.max(2, Math.min(GdiUtils.scale(5), Math.floor(Math.min(inL, inT) * 0.42)));

        const frameAlpha = (mode === 6) ? 155 : ((mode === 9) ? 235 : ((mode === 17) ? 165 : 255));

        let bmp = null, frameBmp = null, maskBmp = null, g = null;
        let failed = false;

        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create bezel layer');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain bezel graphics');

            frameBmp = gdi.CreateImage(w, h);
            if (!frameBmp || frameBmp.Width <= 0 || frameBmp.Height <= 0) throw new Error('Unable to create bezel frame buffer');

            maskBmp = gdi.CreateImage(w, h);
            if (!maskBmp || maskBmp.Width <= 0 || maskBmp.Height <= 0) throw new Error('Unable to create bezel mask buffer');

            let fg = null;
            let mg = null;
            let rad = Math.min(GdiUtils.scale(6), Math.floor(sw / 4), Math.floor(sh / 4));
            try {
                fg = frameBmp.GetGraphics();
                mg = maskBmp.GetGraphics();
                if (!fg || !mg) {
                    throw new Error('Unable to obtain bezel sub-graphics');
                }
                mg.FillSolidRect(0, 0, w, h, 0xFF000000);
                mg.SetSmoothingMode(2);

                if (mode === 1) {
                    if (uniform) {
                        fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(188, 192, 198));
                    } else {
                        const topC = frameCol ? colHi : GdiUtils.RGB(216, 220, 226);
                        const botC = frameCol ? colLo : GdiUtils.RGB(158, 164, 172);
                        fg.FillGradRect(0, 0, w, h, 90, topC, botC);
                        ProceduralBezelEngine.#stampTile(fg, this.#getTextureTile('brushed'), w, h, sx, sy, sw, sh);
                        fg.FillSolidRect(0, 0, w, 1, GdiUtils.RGBA(255, 255, 255, 140));
                        fg.FillSolidRect(0, h - 1, w, 1, GdiUtils.RGBA(0, 0, 0, 120));
                    }
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 2) {
                    if (uniform) {
                        fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(26, 28, 32));
                    } else {
                        const topC = frameCol ? colHi : GdiUtils.RGB(36, 38, 44);
                        const botC = frameCol ? colLo : GdiUtils.RGB(18, 20, 24);
                        fg.FillGradRect(0, 0, w, h, 90, topC, botC);
                        fg.FillSolidRect(0, 0, w, 1, GdiUtils.RGBA(255, 255, 255, 35));
                        fg.FillSolidRect(0, h - 1, w, 1, GdiUtils.RGBA(0, 0, 0, 160));
                    }
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 3) {
                    if (uniform) {
                        const railCol  = frameCol ? ProceduralBezelEngine.#scaleColor(frameCol, 0.35) : GdiUtils.RGB(28, 28, 32);
                        const woodBase = frameCol ? colMid : GdiUtils.RGB(78, 45, 26);
                        fg.FillSolidRect(0, 0, w, h, railCol);
                        fg.FillSolidRect(0, 0, inL, h, woodBase);
                        fg.FillSolidRect(w - inR, 0, inR, h, woodBase);
                    } else {
                        const railTop = frameCol ? ProceduralBezelEngine.#scaleColor(frameCol, 0.45) : GdiUtils.RGB(38, 38, 42);
                        const railBot = frameCol ? ProceduralBezelEngine.#scaleColor(frameCol, 0.25) : GdiUtils.RGB(20, 20, 24);
                        fg.FillGradRect(0, 0, w, h, 90, railTop, railBot);
                        const woodBase = frameCol ? colMid : GdiUtils.RGB(78, 45, 26);
                        const woodHi   = frameCol ? colHi  : GdiUtils.RGB(116, 72, 42);
                        const woodLo   = frameCol ? ProceduralBezelEngine.#scaleColor(frameCol, 0.45) : GdiUtils.RGB(32, 16, 8);
                        const drawWood = (wx, ww) => {
                            fg.FillSolidRect(wx, 0, ww, h, woodBase);
                            let seed = 1978 + wx;
                            const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
                            for (let x = 0; x < ww; x++) {
                                const grain = Math.sin((x / Math.max(4, ww)) * Math.PI * 3 + rnd() * 0.4);
                                if (grain > 0.25) fg.FillSolidRect(wx + x, 0, 1, h, GdiUtils.setAlpha(woodHi, Math.round(grain * 65)));
                                else if (grain < -0.2) fg.FillSolidRect(wx + x, 0, 1, h, GdiUtils.setAlpha(woodLo, Math.round(-grain * 85)));
                            }
                            fg.FillGradRect(wx, 0, ww, h, 0, GdiUtils.RGBA(255, 220, 180, 18), GdiUtils.RGBA(0, 0, 0, 75));
                        };
                        drawWood(0, inL);
                        drawWood(w - inR, inR);
                    }
                    rad = Math.min(GdiUtils.scale(3), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 4) {
                    if (uniform) {
                        fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(28, 30, 34));
                    } else {
                        const topC = frameCol ? colHi : GdiUtils.RGB(34, 36, 40);
                        const botC = frameCol ? colLo : GdiUtils.RGB(24, 26, 30);
                        fg.FillGradRect(0, 0, w, h, 90, topC, botC);
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 24));
                    }
                    rad = Math.min(GdiUtils.scale(4), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 5) {
                    if (uniform) {
                        fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(102, 108, 118));
                    } else {
                        const topC = frameCol ? colHi : GdiUtils.RGB(142, 148, 158);
                        const botC = frameCol ? colLo : GdiUtils.RGB(62, 66, 74);
                        fg.FillGradRect(0, 0, w, h, 135, topC, botC);
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 70));
                    }
                    rad = Math.min(GdiUtils.scale(10), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 6) {
                    const glassCol = frameCol ? ((0xFF000000 | colMid) >>> 0) : GdiUtils.RGB(12, 14, 18);
                    fg.FillSolidRect(0, 0, w, h, glassCol);
                    if (!uniform) {
                        fg.FillGradRect(0, 0, w, Math.max(8, Math.floor(h * 0.45)), 120, GdiUtils.RGBA(255, 255, 255, 65), GdiUtils.RGBA(255, 255, 255, 0));
                    }
                    rad = Math.min(GdiUtils.scale(10), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 7) {
                    const cyberBg = frameCol ? (uniform ? colMid : ProceduralBezelEngine.#scaleColor(frameCol, 0.72)) : GdiUtils.RGB(14, 16, 22);
                    fg.FillSolidRect(0, 0, w, h, cyberBg);
                    const cut = Math.min(GdiUtils.scale(14), Math.floor(sw / 5), Math.floor(sh / 5));
                    const pts = ProceduralBezelEngine.#buildChamferPoly(sx, sy, sw, sh, cut);
                    GdiUtils.fillPolygon(mg, 0xFFFFFFFF, 0, pts);
                } else if (mode === 8) {
                    const carbonBg = frameCol ? (uniform ? colMid : ProceduralBezelEngine.#scaleColor(frameCol, 0.75)) : GdiUtils.RGB(22, 24, 28);
                    fg.FillSolidRect(0, 0, w, h, carbonBg);
                    if (!uniform) {
                        const cell = GdiUtils.clamp(Math.round(GdiUtils.scale(4)), 3, 7);
                        ProceduralBezelEngine.#stampTile(fg, this.#getTextureTile('carbon', cell), w, h, sx, sy, sw, sh);
                    }
                    rad = Math.min(GdiUtils.scale(8), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 9) {
                    const oledCol = frameCol ? ((0xFF000000 | colMid) >>> 0) : GdiUtils.RGB(8, 8, 10);
                    fg.FillSolidRect(0, 0, w, h, oledCol);
                    rad = Math.min(GdiUtils.scale(8), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 10) {
                    if (uniform) {
                        fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(42, 45, 52));
                    } else {
                        const topC = frameCol ? colHi : GdiUtils.RGB(52, 55, 62);
                        const botC = frameCol ? colLo : GdiUtils.RGB(34, 36, 42);
                        fg.FillGradRect(0, 0, w, h, 90, topC, botC);
                        fg.FillSolidRect(0, 0, w, 1, GdiUtils.RGBA(255, 255, 255, 42));
                        fg.FillSolidRect(0, h - 1, w, 1, GdiUtils.RGBA(0, 0, 0, 150));
                    }
                    rad = Math.min(GdiUtils.scale(4), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 11) {
                    if (uniform) {
                        fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(40, 30, 24));
                    } else {
                        const topC = frameCol ? colHi : GdiUtils.RGB(56, 42, 34);
                        const botC = frameCol ? colLo : GdiUtils.RGB(24, 18, 15);
                        fg.FillGradRect(0, 0, w, h, 90, topC, botC);
                        fg.FillGradRect(0, 0, w, h, 0, GdiUtils.RGBA(255, 225, 180, 14), GdiUtils.RGBA(0, 0, 0, 34));
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(0, 0, 0, 190));
                    }
                    const pts = ProceduralBezelEngine.#buildDecoPoly(sx, sy, sw, sh, decoStep2, decoStep1);
                    GdiUtils.fillPolygon(mg, 0xFFFFFFFF, 0, pts);
                } else if (mode === 12) {
                    if (uniform) {
                        fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(70, 74, 82));
                    } else {
                        const topC = frameCol ? colHi : GdiUtils.RGB(84, 88, 98);
                        const botC = frameCol ? colLo : GdiUtils.RGB(58, 62, 70);
                        fg.FillGradRect(0, 0, w, h, 90, topC, botC);
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 60));
                    }
                    if (inT >= GdiUtils.scale(6) && sw > GdiUtils.scale(24)) {
                        const lineH = Math.max(1, Math.round(GdiUtils.scale(1.2)));
                        const y1 = Math.max(2, Math.floor(inT * 0.28));
                        const y2 = Math.min(inT - 2, Math.floor(inT * 0.56));
                        fg.FillSolidRect(sx, y1, sw, lineH, GdiUtils.setAlpha(accentCol, 200));
                        if (y2 > y1 + lineH) {
                            fg.FillSolidRect(sx, y2, sw, lineH, GdiUtils.setAlpha(accentCol, 125));
                        }
                    }
                    const pts = ProceduralBezelEngine.#buildHandheldPoly(sx, sy, sw, sh, hhRad, hhBrRad);
                    GdiUtils.fillPolygon(mg, 0xFFFFFFFF, 0, pts);
                } else if (mode === 13) {
                    if (uniform) {
                        fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(28, 30, 35));
                    } else {
                        const topC = frameCol ? colHi : GdiUtils.RGB(38, 40, 46);
                        const botC = frameCol ? colLo : GdiUtils.RGB(20, 22, 26);
                        fg.FillGradRect(0, 0, w, h, 90, topC, botC);
                        const stepP = Math.max(2, GdiUtils.scale(3));
                        ProceduralBezelEngine.#stampTile(fg, this.#getTextureTile('stipple', stepP), w, h, sx, sy, sw, sh);
                    }
                    const brLen   = Math.min(Math.max(GdiUtils.scale(20), Math.round(Math.max(inL, inT) * 2.1)), Math.floor(w * 0.24), Math.floor(h * 0.24));
                    const brThick = Math.max(GdiUtils.scale(5), Math.floor(Math.min(inL, inT) * 0.72));
                    const metalHi = uniform ? (frameCol ? GdiUtils.blendWithWhite(colMid, 0.16) : GdiUtils.RGB(112, 118, 126)) : (frameCol ? GdiUtils.blendWithWhite(colMid, 0.28) : GdiUtils.RGB(145, 152, 162));
                    const metalLo = uniform ? metalHi : (frameCol ? colLo : GdiUtils.RGB(78, 82, 90));
                    const drawLBracket = (bx, by, dx, dy) => {
                        const hx = dx > 0 ? bx : bx - brLen;
                        const hy = dy > 0 ? by : by - brThick;
                        const vx = dx > 0 ? bx : bx - brThick;
                        const vy = dy > 0 ? by : by - brLen;
                        if (uniform) {
                            fg.FillSolidRect(hx, hy, brLen, brThick, metalHi);
                            fg.FillSolidRect(vx, vy, brThick, brLen, metalHi);
                        } else {
                            fg.FillGradRect(hx, hy, brLen, brThick, 90, metalHi, metalLo);
                            fg.FillGradRect(vx, vy, brThick, brLen, 0, metalHi, metalLo);
                        }
                        fg.DrawRect(hx, hy, brLen - 1, brThick - 1, 1, GdiUtils.RGBA(0, 0, 0, 150));
                        fg.DrawRect(vx, vy, brThick - 1, brLen - 1, 1, GdiUtils.RGBA(0, 0, 0, 150));
                    };
                    drawLBracket(0, 0, 1, 1);
                    drawLBracket(w, 0, -1, 1);
                    drawLBracket(0, h, 1, -1);
                    drawLBracket(w, h, -1, -1);
                    rad = Math.min(GdiUtils.scale(4), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 14) {
                    const baseCol = frameCol ? colMid : GdiUtils.RGB(212, 204, 184);
                    if (uniform) {
                        fg.FillSolidRect(0, 0, w, h, baseCol);
                    } else {
                        const topP    = GdiUtils.blendWithWhite(baseCol, 0.16);
                        const leftP   = GdiUtils.blendWithWhite(baseCol, 0.06);
                        const rightP  = ProceduralBezelEngine.#scaleColor(baseCol, 0.84);
                        const botP    = ProceduralBezelEngine.#scaleColor(baseCol, 0.68);
                        GdiUtils.fillPolygon(fg, topP,   0, [0, 0,  w, 0,  sx + sw, sy,  sx, sy]);
                        GdiUtils.fillPolygon(fg, leftP,  0, [0, 0,  sx, sy,  sx, sy + sh,  0, h]);
                        GdiUtils.fillPolygon(fg, rightP, 0, [w, 0,  w, h,  sx + sw, sy + sh,  sx + sw, sy]);
                        GdiUtils.fillPolygon(fg, botP,   0, [0, h,  sx, sy + sh,  sx + sw, sy + sh,  w, h]);
                        fg.SetSmoothingMode(2);
                        fg.DrawLine(0, 0, sx, sy, 1, GdiUtils.RGBA(255, 255, 255, 70));
                        fg.DrawLine(w, 0, sx + sw, sy, 1, GdiUtils.RGBA(0, 0, 0, 45));
                        fg.DrawLine(0, h, sx, sy + sh, 1, GdiUtils.RGBA(0, 0, 0, 55));
                        fg.DrawLine(w, h, sx + sw, sy + sh, 1, GdiUtils.RGBA(0, 0, 0, 75));
                        fg.SetSmoothingMode(0);
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 85));
                    }
                    rad = Math.min(GdiUtils.scale(3), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 15) {
                    if (uniform) {
                        fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(35, 36, 39));
                    } else {
                        const topC = frameCol ? colHi : GdiUtils.RGB(42, 43, 46);
                        const botC = frameCol ? colLo : GdiUtils.RGB(28, 29, 32);
                        fg.FillGradRect(0, 0, w, h, 90, topC, botC);
                        const stepP = Math.max(2, GdiUtils.scale(2));
                        ProceduralBezelEngine.#stampTile(fg, this.#getTextureTile('mat', stepP), w, h, sx, sy, sw, sh);
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 24));
                    }
                    mg.SetSmoothingMode(0);
                    mg.FillSolidRect(sx, sy, sw, sh, 0xFFFFFFFF);
                } else if (mode === 16) {
                    if (uniform) {
                        fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(30, 32, 36));
                    } else {
                        const topC = frameCol ? colHi : GdiUtils.RGB(36, 38, 42);
                        const botC = frameCol ? colLo : GdiUtils.RGB(24, 26, 30);
                        fg.FillGradRect(0, 0, w, h, 90, topC, botC);
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 28));
                    }
                    rad = Math.min(GdiUtils.scale(8), Math.floor(sw / 4), Math.floor(sh / 4));
                    fg.SetSmoothingMode(2);
                    fg.FillRoundRect(sx - collarW, sy - collarW, sw + collarW * 2, sh + collarW * 2, rad + collarW, rad + collarW, GdiUtils.setAlpha(accentCol, 240));
                    fg.SetSmoothingMode(0);
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 17) {
                    const frostCol = frameCol ? ((0xFF000000 | colMid) >>> 0) : GdiUtils.RGB(18, 22, 28);
                    fg.FillSolidRect(0, 0, w, h, frostCol);
                    if (!uniform) {
                        ProceduralBezelEngine.#stampTile(fg, this.#getTextureTile('frost'), w, h, sx, sy, sw, sh);
                        fg.FillGradRect(0, 0, w, Math.max(8, Math.floor(h * 0.4)), 120, GdiUtils.RGBA(255, 255, 255, 55), GdiUtils.RGBA(255, 255, 255, 0));
                    }
                    rad = Math.min(GdiUtils.scale(8), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 18) {
                    if (uniform) {
                        fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(10, 11, 13));
                    } else {
                        const topC = frameCol ? ProceduralBezelEngine.#scaleColor(frameCol, 0.55) : GdiUtils.RGB(14, 15, 18);
                        const botC = frameCol ? ProceduralBezelEngine.#scaleColor(frameCol, 0.30) : GdiUtils.RGB(6, 7, 9);
                        fg.FillGradRect(0, 0, w, h, 90, topC, botC);
                        fg.FillGradRect(0, 0, w, Math.max(10, Math.floor(h * 0.5)), 125, GdiUtils.RGBA(255, 255, 255, 34), GdiUtils.RGBA(255, 255, 255, 0));
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(225, 232, 240, 175));
                        fg.DrawRect(1, 1, w - 3, h - 3, 1, GdiUtils.RGBA(0, 0, 0, 180));
                    }
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 19) {
                    if (uniform) {
                        fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(84, 56, 37));
                    } else {
                        const topC = frameCol ? colHi : GdiUtils.RGB(108, 72, 48);
                        const botC = frameCol ? colLo : GdiUtils.RGB(62, 40, 26);
                        fg.FillGradRect(0, 0, w, h, 90, topC, botC);
                        ProceduralBezelEngine.#stampTile(fg, this.#getTextureTile('brushedWarm'), w, h, sx, sy, sw, sh);
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(20, 12, 8, 200));
                    }
                    rad = Math.min(GdiUtils.scale(5), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                }

                mg.SetSmoothingMode(0);
            } finally {
                if (fg && frameBmp) {
                    try { frameBmp.ReleaseGraphics(fg); } catch { failed = true; }
                    fg = null;
                }
                if (mg && maskBmp) {
                    try { maskBmp.ReleaseGraphics(mg); } catch { failed = true; }
                    mg = null;
                }
            }

            if (failed) throw new Error('Failed to release bezel sub-graphics');

            frameBmp.ApplyMask(maskBmp);
            g.SetInterpolationMode(3);
            g.DrawImage(frameBmp, 0, 0, w, h, 0, 0, w, h, 0, frameAlpha);

            g.SetSmoothingMode(2);
            const radBase = (mode === 5 || mode === 6) ? 10
                : ((mode === 8 || mode === 9 || mode === 16 || mode === 17) ? 8
                : ((mode === 19) ? 5
                : ((mode === 4 || mode === 10 || mode === 13) ? 4
                : ((mode === 3 || mode === 14) ? 3 : 6))));
            rad = Math.min(GdiUtils.scale(radBase), Math.floor(sw / 4), Math.floor(sh / 4));

            if (mode === 1) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 2, GdiUtils.RGBA(20, 22, 26, 225));
                if (!uniform) {
                    g.DrawRoundRect(sx - 1, sy - 1, sw + 2, sh + 2, rad + 1, rad + 1, 1, GdiUtils.RGBA(255, 255, 255, 110));
                }
                if (inL >= GdiUtils.scale(10) && inT >= GdiUtils.scale(10)) {
                    const sr = Math.max(2, Math.min(GdiUtils.scale(4), Math.floor(Math.min(inL, inT) * 0.28)));
                    const ox = Math.floor(inL / 2), oy = Math.floor(inT / 2);
                    ProceduralBezelEngine.#drawCornerScrew(g, ox, oy, sr, false, uniform);
                    ProceduralBezelEngine.#drawCornerScrew(g, w - ox, oy, sr, false, uniform);
                    ProceduralBezelEngine.#drawCornerScrew(g, ox, h - oy, sr, false, uniform);
                    ProceduralBezelEngine.#drawCornerScrew(g, w - ox, h - oy, sr, false, uniform);
                }
            } else if (mode === 2) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 2, GdiUtils.RGBA(0, 0, 0, 220));
                const pinOff = Math.max(2, Math.min(GdiUtils.scale(3), Math.floor(Math.min(inL, inT) * 0.3)));
                g.DrawRoundRect(sx - pinOff, sy - pinOff, sw + pinOff * 2, sh + pinOff * 2, rad + pinOff, rad + pinOff, Math.max(1, GdiUtils.scale(1.2)), GdiUtils.setAlpha(accentCol, 220));
            } else if (mode === 3) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 2, GdiUtils.RGBA(12, 8, 5, 210));
                g.DrawLine(inL, 0, inL, h, 1, GdiUtils.RGBA(0, 0, 0, 170));
                g.DrawLine(w - inR, 0, w - inR, h, 1, GdiUtils.RGBA(0, 0, 0, 170));
            } else if (mode === 4) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 2, GdiUtils.RGBA(0, 0, 0, 230));
                if (!uniform) {
                    g.DrawRoundRect(sx - 1, sy - 1, sw + 2, sh + 2, rad + 1, rad + 1, 1, GdiUtils.RGBA(255, 255, 255, 32));
                }
                if (inL >= GdiUtils.scale(10) && inT >= GdiUtils.scale(10)) {
                    const sr = Math.max(2, Math.min(GdiUtils.scale(4), Math.floor(Math.min(inL, inT) * 0.30)));
                    const ox = Math.floor(inL / 2), oy = Math.floor(inT / 2);
                    ProceduralBezelEngine.#drawCornerScrew(g, ox, oy, sr, true, uniform);
                    ProceduralBezelEngine.#drawCornerScrew(g, w - ox, oy, sr, true, uniform);
                    ProceduralBezelEngine.#drawCornerScrew(g, ox, h - oy, sr, true, uniform);
                    ProceduralBezelEngine.#drawCornerScrew(g, w - ox, h - oy, sr, true, uniform);
                }
            } else if (mode === 5) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 2, GdiUtils.RGBA(18, 20, 24, 210));
                if (!uniform) {
                    g.DrawRoundRect(sx - 1, sy - 1, sw + 2, sh + 2, rad + 1, rad + 1, 1, GdiUtils.RGBA(255, 255, 255, 105));
                }
            } else if (mode === 6) {
                if (!uniform) {
                    g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 1, GdiUtils.RGBA(255, 255, 255, 80));
                    g.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 55));
                } else {
                    g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 1, GdiUtils.RGBA(0, 0, 0, 140));
                }
            } else if (mode === 7) {
                const cut = Math.min(GdiUtils.scale(14), Math.floor(sw / 5), Math.floor(sh / 5));
                const pts = ProceduralBezelEngine.#buildChamferPoly(sx, sy, sw, sh, cut);
                if (!uniform) {
                    GdiUtils.drawPolygon(g, GdiUtils.setAlpha(accentCol, 70), Math.max(3, GdiUtils.scale(4)), pts);
                }
                GdiUtils.drawPolygon(g, GdiUtils.setAlpha(accentCol, 225), Math.max(1, GdiUtils.scale(1.5)), pts);
            } else if (mode === 8) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 2, GdiUtils.RGBA(0, 0, 0, 210));
                g.DrawRoundRect(sx - 1, sy - 1, sw + 2, sh + 2, rad + 1, rad + 1, Math.max(1, GdiUtils.scale(1.2)), GdiUtils.setAlpha(accentCol, 185));
            } else if (mode === 9) {
                if (!uniform) {
                    g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 1, GdiUtils.RGBA(255, 255, 255, 28));
                } else {
                    g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 1, GdiUtils.RGBA(0, 0, 0, 140));
                }
            } else if (mode === 10) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, Math.max(2, GdiUtils.scale(2)), GdiUtils.RGBA(10, 11, 14, 235));
                const stepOff = Math.max(2, Math.min(GdiUtils.scale(4), Math.floor(Math.min(inL, inT) * 0.35)));
                g.DrawRoundRect(sx - stepOff, sy - stepOff, sw + stepOff * 2, sh + stepOff * 2, rad + stepOff, rad + stepOff, 1, GdiUtils.RGBA(0, 0, 0, 130));
                if (!uniform) {
                    g.DrawRoundRect(sx - stepOff - 1, sy - stepOff - 1, sw + stepOff * 2 + 2, sh + stepOff * 2 + 2, rad + stepOff + 1, rad + stepOff + 1, 1, GdiUtils.RGBA(255, 255, 255, 22));
                }
            } else if (mode === 11) {
                const pts = ProceduralBezelEngine.#buildDecoPoly(sx, sy, sw, sh, decoStep2, decoStep1);
                GdiUtils.drawPolygon(g, GdiUtils.RGBA(10, 6, 4, 230), Math.max(2, GdiUtils.scale(2)), pts);
                const inlayOff = Math.max(2, Math.min(GdiUtils.scale(4), Math.floor(Math.min(inL, inT) * 0.32)));
                const inlayPts = ProceduralBezelEngine.#buildDecoPoly(sx - inlayOff, sy - inlayOff, sw + inlayOff * 2, sh + inlayOff * 2, decoStep2, decoStep1);
                GdiUtils.drawPolygon(g, GdiUtils.setAlpha(accentCol, 210), Math.max(1, GdiUtils.scale(1.2)), inlayPts);
                g.DrawRect(1, 1, w - 3, h - 3, 1, GdiUtils.setAlpha(accentCol, 105));
                if (inL >= GdiUtils.scale(10) && inT >= GdiUtils.scale(10)) {
                    const sr = Math.max(2, Math.min(GdiUtils.scale(3.5), Math.floor(Math.min(inL, inT) * 0.26)));
                    const ox = Math.floor(inL / 2), oy = Math.floor(inT / 2);
                    ProceduralBezelEngine.#drawBrassStud(g, ox, oy, sr, accentCol, uniform);
                    ProceduralBezelEngine.#drawBrassStud(g, w - ox, oy, sr, accentCol, uniform);
                    ProceduralBezelEngine.#drawBrassStud(g, ox, h - oy, sr, accentCol, uniform);
                    ProceduralBezelEngine.#drawBrassStud(g, w - ox, h - oy, sr, accentCol, uniform);
                }
            } else if (mode === 12) {
                const pts = ProceduralBezelEngine.#buildHandheldPoly(sx, sy, sw, sh, hhRad, hhBrRad);
                GdiUtils.drawPolygon(g, GdiUtils.RGBA(18, 20, 24, 225), Math.max(2, GdiUtils.scale(2)), pts);
                if (!uniform) {
                    GdiUtils.drawPolygon(g, GdiUtils.RGBA(255, 255, 255, 45), 1, pts);
                }
            } else if (mode === 13) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, Math.max(2, GdiUtils.scale(2)), GdiUtils.RGBA(0, 0, 0, 235));
                g.DrawRoundRect(sx - 1, sy - 1, sw + 2, sh + 2, rad + 1, rad + 1, Math.max(1, GdiUtils.scale(1.2)), GdiUtils.setAlpha(accentCol, 200));
                if (inL >= GdiUtils.scale(8) && inT >= GdiUtils.scale(8)) {
                    const sr = Math.max(2, Math.min(GdiUtils.scale(3.5), Math.floor(Math.min(inL, inT) * 0.28)));
                    const ox = Math.floor(inL / 2), oy = Math.floor(inT / 2);
                    ProceduralBezelEngine.#drawCornerScrew(g, ox, oy, sr, true, uniform);
                    ProceduralBezelEngine.#drawCornerScrew(g, w - ox, oy, sr, true, uniform);
                    ProceduralBezelEngine.#drawCornerScrew(g, ox, h - oy, sr, true, uniform);
                    ProceduralBezelEngine.#drawCornerScrew(g, w - ox, h - oy, sr, true, uniform);
                }
            } else if (mode === 14) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, Math.max(2, GdiUtils.scale(2)), GdiUtils.RGBA(20, 18, 15, 215));
                if (!uniform) {
                    g.DrawLine(sx + rad, sy + sh, sx + sw - rad, sy + sh, 1, GdiUtils.RGBA(255, 255, 255, 95));
                    g.DrawLine(sx + sw, sy + rad, sx + sw, sy + sh - rad, 1, GdiUtils.RGBA(255, 255, 255, 50));
                }
            } else if (mode === 15) {
                const bevelW = Math.max(2, Math.min(GdiUtils.scale(4), Math.floor(Math.min(inL, inT) * 0.35)));
                g.SetSmoothingMode(0);
                if (uniform) {
                    const uniBevel = GdiUtils.RGBA(225, 222, 214, 238);
                    GdiUtils.fillPolygon(g, uniBevel, 0, [sx - bevelW, sy - bevelW, sx + sw + bevelW, sy - bevelW, sx + sw, sy, sx, sy]);
                    GdiUtils.fillPolygon(g, uniBevel, 0, [sx - bevelW, sy - bevelW, sx, sy, sx, sy + sh, sx - bevelW, sy + sh + bevelW]);
                    GdiUtils.fillPolygon(g, uniBevel, 0, [sx, sy + sh, sx + sw, sy + sh, sx + sw + bevelW, sy + sh + bevelW, sx - bevelW, sy + sh + bevelW]);
                    GdiUtils.fillPolygon(g, uniBevel, 0, [sx + sw, sy, sx + sw + bevelW, sy - bevelW, sx + sw + bevelW, sy + sh + bevelW, sx + sw, sy + sh]);
                } else {
                    GdiUtils.fillPolygon(g, GdiUtils.RGBA(205, 201, 190, 225), 0, [sx - bevelW, sy - bevelW, sx + sw + bevelW, sy - bevelW, sx + sw, sy, sx, sy]);
                    GdiUtils.fillPolygon(g, GdiUtils.RGBA(222, 218, 208, 235), 0, [sx - bevelW, sy - bevelW, sx, sy, sx, sy + sh, sx - bevelW, sy + sh + bevelW]);
                    GdiUtils.fillPolygon(g, GdiUtils.RGBA(246, 243, 236, 248), 0, [sx, sy + sh, sx + sw, sy + sh, sx + sw + bevelW, sy + sh + bevelW, sx - bevelW, sy + sh + bevelW]);
                    GdiUtils.fillPolygon(g, GdiUtils.RGBA(234, 231, 222, 238), 0, [sx + sw, sy, sx + sw + bevelW, sy - bevelW, sx + sw + bevelW, sy + sh + bevelW, sx + sw, sy + sh]);
                }
                g.DrawRect(sx - bevelW, sy - bevelW, sw + bevelW * 2, sh + bevelW * 2, 1, GdiUtils.RGBA(0, 0, 0, 150));
                g.DrawRect(sx, sy, sw, sh, 1, GdiUtils.RGBA(0, 0, 0, 200));
                if (!uniform && sw > 8 && sh > 8) {
                    g.FillSolidRect(sx + 1, sy + 1, sw - 2, 1, GdiUtils.RGBA(0, 0, 0, 75));
                    g.FillSolidRect(sx + 1, sy + 2, 1, sh - 3, GdiUtils.RGBA(0, 0, 0, 75));
                    g.FillSolidRect(sx + 2, sy + 2, sw - 4, 1, GdiUtils.RGBA(0, 0, 0, 32));
                    g.FillSolidRect(sx + 2, sy + 3, 1, sh - 5, GdiUtils.RGBA(0, 0, 0, 32));
                }
            } else if (mode === 16) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, Math.max(1.5, GdiUtils.scale(1.5)), GdiUtils.RGBA(0, 0, 0, 215));
                g.DrawRoundRect(sx - collarW, sy - collarW, sw + collarW * 2, sh + collarW * 2, rad + collarW, rad + collarW, 1, GdiUtils.RGBA(0, 0, 0, 155));
            } else if (mode === 17) {
                const maxGlow = Math.max(1, Math.min(inL, inR, inT, inB));
                const w1 = Math.min(maxGlow, Math.max(3, GdiUtils.scale(5)));
                const w2 = Math.min(maxGlow, Math.max(2, GdiUtils.scale(3)));
                const w3 = Math.min(maxGlow, Math.max(1, GdiUtils.scale(1.5)));
                const drawOutwardGlow = (gw, alphaVal) => {
                    const half = gw * 0.5;
                    g.DrawRoundRect(sx - half, sy - half, sw + gw, sh + gw, rad + half, rad + half, gw, GdiUtils.setAlpha(accentCol, alphaVal));
                };
                drawOutwardGlow(w1, 24);
                drawOutwardGlow(w2, 45);
                drawOutwardGlow(w3, 80);
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, Math.max(1.5, GdiUtils.scale(1.5)), GdiUtils.setAlpha(accentCol, 235));
                if (!uniform) {
                    g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 1, GdiUtils.RGBA(255, 255, 255, 130));
                }
                g.SetSmoothingMode(0);
                g.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.setAlpha(accentCol, 120));
                g.SetSmoothingMode(2);
            } else if (mode === 18) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, Math.max(2, GdiUtils.scale(2)), GdiUtils.RGBA(0, 0, 0, 235));
                const off = Math.max(2, GdiUtils.scale(2));
                g.DrawRoundRect(sx - off, sy - off, sw + off * 2, sh + off * 2, rad + off, rad + off, Math.max(1.5, GdiUtils.scale(1.8)), GdiUtils.RGB(190, 196, 206));
                if (!uniform) {
                    g.DrawRoundRect(sx - off - 1, sy - off - 1, sw + off * 2 + 2, sh + off * 2 + 2, rad + off + 1, rad + off + 1, 1, GdiUtils.RGBA(255, 255, 255, 110));
                }
            } else if (mode === 19) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, Math.max(2, GdiUtils.scale(2)), GdiUtils.RGBA(12, 8, 5, 230));
                const trimOff = Math.max(2, Math.min(GdiUtils.scale(3), Math.floor(Math.min(inL, inT) * 0.25)));
                g.DrawRoundRect(sx - trimOff, sy - trimOff, sw + trimOff * 2, sh + trimOff * 2, rad + trimOff, rad + trimOff, 1, GdiUtils.setAlpha(accentCol, 150));
                if (inL >= GdiUtils.scale(8) && inT >= GdiUtils.scale(8)) {
                    const sr = Math.max(1.5, Math.min(GdiUtils.scale(3), Math.floor(Math.min(inL, inT) * 0.24)));
                    const ox = Math.floor(inL / 2), oy = Math.floor(inT / 2);
                    const rivetCol = frameCol ? (uniform ? colMid : GdiUtils.blendWithWhite(colMid, 0.25)) : GdiUtils.RGB(196, 148, 96);
                    ProceduralBezelEngine.#drawBrassStud(g, ox, oy, sr, rivetCol, uniform);
                    ProceduralBezelEngine.#drawBrassStud(g, w - ox, oy, sr, rivetCol, uniform);
                    ProceduralBezelEngine.#drawBrassStud(g, ox, h - oy, sr, rivetCol, uniform);
                    ProceduralBezelEngine.#drawBrassStud(g, w - ox, h - oy, sr, rivetCol, uniform);
                    const spacing = Math.max(GdiUtils.scale(28), Math.round(sr * 12));
                    const spanX = w - ox * 2;
                    const spanY = h - oy * 2;
                    if (spanX > spacing * 1.5) {
                        const hCount = Math.floor(spanX / spacing);
                        for (let k = 1; k < hCount; k++) {
                            const rx = ox + Math.round((spanX * k) / hCount);
                            ProceduralBezelEngine.#drawBrassStud(g, rx, oy, sr, rivetCol, uniform);
                            ProceduralBezelEngine.#drawBrassStud(g, rx, h - oy, sr, rivetCol, uniform);
                        }
                    }
                    if (spanY > spacing * 1.5) {
                        const vCount = Math.floor(spanY / spacing);
                        for (let k = 1; k < vCount; k++) {
                            const ry = oy + Math.round((spanY * k) / vCount);
                            ProceduralBezelEngine.#drawBrassStud(g, ox, ry, sr, rivetCol, uniform);
                            ProceduralBezelEngine.#drawBrassStud(g, w - ox, ry, sr, rivetCol, uniform);
                        }
                    }
                }
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try { g.SetSmoothingMode(0); } catch {}
                try { g.SetInterpolationMode(0); } catch {}
                try { bmp.ReleaseGraphics(g); } catch { failed = true; }
            }
            g = null;

            if (frameBmp) {
                try { frameBmp.Dispose(); } catch {}
                frameBmp = null;
            }
            if (maskBmp) {
                try { maskBmp.Dispose(); } catch {}
                maskBmp = null;
            }
        }

        if (!failed && bmp) {
            this.#layerBmp = bmp;
            bmp = null;
            if (typeof this.#layerBmp.CreateRawBitmap === 'function') {
                try { this.#rawBmp = this.#layerBmp.CreateRawBitmap(); } catch { this.#rawBmp = null; }
            }
            this.#key = key;
            this.#failedKey = '';
        } else {
            this.invalidate();
            this.#failedKey = key;
        }

        if (bmp) {
            try { bmp.Dispose(); } catch {}
        }
    }

    draw(gr, x, y, w, h, config, resolvedAccent = null) {
        if (!config?.procBezelMode || w <= 16 || h <= 16) return;
        this.rebuild(w, h, config, resolvedAccent);

        if (this.#rawBmp && typeof gr.GdiAlphaBlend === 'function') {
            try {
                gr.GdiAlphaBlend(this.#rawBmp, x, y, w, h, 0, 0, w, h, 255);
            } catch {}
            return;
        }

        if (!this.#layerBmp) return;
        try {
            gr.SetInterpolationMode(3);
            gr.DrawImage(this.#layerBmp, x, y, w, h, 0, 0, w, h);
        } catch {} finally {
            try { gr.SetInterpolationMode(0); } catch {}
        }
    }

    dispose() {
        this.invalidate();
        for (const tile of this.#texTiles.values()) {
            if (tile && typeof tile.Dispose === 'function') { try { tile.Dispose(); } catch {} }
        }
        this.#texTiles.clear();
        this.#texFailed.clear();
    }
}

class EffectLayerCache {
    overlayKey = '';
    #overlayFailedKey = '';
    overlayBitmap = null;
    #overlayRawBmp = null;
    #ovValid = false;
    #ovW = -1; #ovH = -1; #ovTheme = '';
    #ovX = -1; #ovY = -1; #ovAW = -1; #ovAH = -1;
    #ovVert = false; #ovPh = -1; #ovSc = -1; #ovRf = -1;
    bezelKey = '';
    #bezelFailedKey = '';
    bezelBitmap = null;
    #bezelRawBmp = null;
    #bzValid = false;
    #bzW = -1; #bzH = -1; #bzVer = -1;

    #disposeOverlay() {
        this.#ovValid = false;
        if (this.#overlayRawBmp) {
            try { this.#overlayRawBmp.Dispose(); } catch {}
            this.#overlayRawBmp = null;
        }
        if (this.overlayBitmap) {
            try { this.overlayBitmap.Dispose(); } catch {}
            this.overlayBitmap = null;
        }
    }

    #disposeBezel() {
        this.#bzValid = false;
        if (this.#bezelRawBmp) {
            try { this.#bezelRawBmp.Dispose(); } catch {}
            this.#bezelRawBmp = null;
        }
        if (this.bezelBitmap) {
            try { this.bezelBitmap.Dispose(); } catch {}
            this.bezelBitmap = null;
        }
    }

    getOverlayLayer(width, height, theme, themeName, phosphorRenderer, scanlineRenderer, reflectionRenderer, activeArea, vertical, showPhosphor, phosphorOpacity, showScanlines, scanlineOpacity, showReflection, reflectionOpacity) {
        const needsAny = (showPhosphor && phosphorOpacity > 0) ||
                         (showScanlines && scanlineOpacity > 0) ||
                         (showReflection && reflectionOpacity > 0);

        if (width <= 0 || height <= 0 || !needsAny || !activeArea || activeArea.w <= 0 || activeArea.h <= 0) {
            if (this.overlayBitmap || this.overlayKey) {
                this.#disposeOverlay();
                this.overlayKey = '';
            }
            this.#overlayFailedKey = '';
            return null;
        }

        const ovPh = showPhosphor ? phosphorOpacity : -1;
        const ovSc = showScanlines ? scanlineOpacity : -1;
        const ovRf = showReflection ? reflectionOpacity : -1;
        if (this.#ovValid && this.overlayBitmap &&
            this.#ovW === width && this.#ovH === height && this.#ovTheme === themeName &&
            this.#ovX === activeArea.x && this.#ovY === activeArea.y &&
            this.#ovAW === activeArea.w && this.#ovAH === activeArea.h &&
            this.#ovVert === vertical && this.#ovPh === ovPh &&
            this.#ovSc === ovSc && this.#ovRf === ovRf) {
            return this.overlayBitmap;
        }

        const key = `${width}|${height}|${themeName}|${activeArea.x}|${activeArea.y}|${activeArea.w}|${activeArea.h}|${vertical}|${ovPh}|${ovSc}|${ovRf}`;

        if (key === this.overlayKey && this.overlayBitmap) return this.overlayBitmap;
        if (key === this.#overlayFailedKey) return null;

        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(width, height);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create overlay layer');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain overlay graphics');

            if (showPhosphor && phosphorOpacity > 0) {
                phosphorRenderer.draw(g, activeArea.x, activeArea.y, activeArea.w, activeArea.h, theme, phosphorOpacity);
            }
            if (showScanlines && scanlineOpacity > 0) {
                scanlineRenderer.draw(g, activeArea, scanlineOpacity, vertical);
            }
            if (showReflection && reflectionOpacity > 0) {
                reflectionRenderer.draw(g, 0, 0, width, height, reflectionOpacity);
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try { bmp.ReleaseGraphics(g); } catch { failed = true; }
            }
            g = null;
        }

        if (!failed && bmp) {
            this.#disposeOverlay();
            this.overlayBitmap = bmp;
            this.overlayKey = key;
            this.#overlayFailedKey = '';
            this.#ovW = width; this.#ovH = height; this.#ovTheme = themeName;
            this.#ovX = activeArea.x; this.#ovY = activeArea.y;
            this.#ovAW = activeArea.w; this.#ovAH = activeArea.h;
            this.#ovVert = vertical;
            this.#ovPh = showPhosphor ? phosphorOpacity : -1;
            this.#ovSc = showScanlines ? scanlineOpacity : -1;
            this.#ovRf = showReflection ? reflectionOpacity : -1;
            this.#ovValid = true;
            bmp = null;
            if (typeof this.overlayBitmap.CreateRawBitmap === 'function') {
                try { this.#overlayRawBmp = this.overlayBitmap.CreateRawBitmap(); } catch { this.#overlayRawBmp = null; }
            }
            return this.overlayBitmap;
        }

        if (bmp) { try { bmp.Dispose(); } catch {} }
        this.#overlayFailedKey = key;
        return null;
    }

    drawOverlay(gr, width, height) {
        if (!this.overlayBitmap || width <= 0 || height <= 0) return;
        try {
            if (this.#overlayRawBmp && typeof gr.GdiAlphaBlend === 'function') {
                gr.GdiAlphaBlend(this.#overlayRawBmp, 0, 0, width, height, 0, 0, width, height, 255);
            } else {
                gr.DrawImage(this.overlayBitmap, 0, 0, width, height, 0, 0, width, height);
            }
        } catch {}
    }

    getBezelLayer(width, height, bezelActive, bezelBitmap, bezelVersion) {
        if (width <= 0 || height <= 0 || !bezelActive || !bezelBitmap || bezelBitmap.Width <= 0 || bezelBitmap.Height <= 0) {
            if (this.bezelBitmap || this.bezelKey) {
                this.#disposeBezel();
                this.bezelKey = '';
            }
            this.#bezelFailedKey = '';
            return null;
        }

        if (this.#bzValid && this.bezelBitmap &&
            this.#bzW === width && this.#bzH === height && this.#bzVer === bezelVersion) {
            return this.bezelBitmap;
        }

        const key = `${width}|${height}|${bezelVersion}`;
        if (key === this.bezelKey && this.bezelBitmap) return this.bezelBitmap;
        if (key === this.#bezelFailedKey) return null;

        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(width, height);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create bezel layer');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain bezel graphics');

            g.SetInterpolationMode(7);
            try {
                g.DrawImage(bezelBitmap, 0, 0, width, height, 0, 0, bezelBitmap.Width, bezelBitmap.Height);
            } finally {
                try { g.SetInterpolationMode(0); } catch {}
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try { bmp.ReleaseGraphics(g); } catch { failed = true; }
            }
            g = null;
        }

        if (!failed && bmp) {
            this.#disposeBezel();
            this.bezelBitmap = bmp;
            this.bezelKey = key;
            this.#bezelFailedKey = '';
            this.#bzW = width; this.#bzH = height; this.#bzVer = bezelVersion;
            this.#bzValid = true;
            bmp = null;
            if (typeof this.bezelBitmap.CreateRawBitmap === 'function') {
                try { this.#bezelRawBmp = this.bezelBitmap.CreateRawBitmap(); } catch { this.#bezelRawBmp = null; }
            }
            return this.bezelBitmap;
        }

        if (bmp) { try { bmp.Dispose(); } catch {} }
        this.#bezelFailedKey = key;
        return null;
    }

    drawBezel(gr, width, height) {
        if (!this.bezelBitmap || width <= 0 || height <= 0) return;
        try {
            if (this.#bezelRawBmp && typeof gr.GdiAlphaBlend === 'function') {
                gr.GdiAlphaBlend(this.#bezelRawBmp, 0, 0, width, height, 0, 0, width, height, 255);
            } else {
                gr.DrawImage(this.bezelBitmap, 0, 0, width, height, 0, 0, width, height);
            }
        } catch {}
    }

    dispose() {
        this.#disposeOverlay(); 
        this.overlayKey = ''; 
        this.#overlayFailedKey = '';
        this.#disposeBezel(); 
        this.bezelKey = ''; 
        this.#bezelFailedKey = '';
    }
}

class MeterBackgroundCache {
    #key = '';
    #failedKey = '';
    #bitmap = null;
    #rawBmp = null;
    #sValid = false;
    #sW = -1; #sH = -1; #sLayout = ''; #sSegs = -1; #sExtra = -1;
    #sTheme = ''; #sBg = -1; #sInact = -1; #sOff = -1;
    #sFlat = false; #sGrad = -1; #sMk = false; #sDb = -1;
    #sPL = -1; #sPR = -1; #sPT = -1; #sPB = -1;
    #sFt = -1; #sSW = -1; #sLW = -1;
    lastHit = false;

    get(width, height, geometry, theme, layout, flatMode, flatGradient, offOpacity, showMarkers, scaleRenderer, labelRenderer, minDb) {
        const extra = geometry.extraSegments || 0;
        if (this.#sValid && this.#bitmap &&
            this.#sW === width && this.#sH === height && this.#sLayout === layout &&
            this.#sSegs === geometry.segmentCount && this.#sExtra === extra &&
            this.#sTheme === theme.name && this.#sBg === theme.background && this.#sInact === theme.inactive &&
            this.#sOff === offOpacity && this.#sFlat === Boolean(flatMode) && this.#sGrad === flatGradient &&
            this.#sMk === Boolean(showMarkers) && this.#sDb === minDb &&
            this.#sPL === geometry.pL && this.#sPR === geometry.pR && this.#sPT === geometry.pT && this.#sPB === geometry.pB &&
            this.#sFt === geometry.footer && this.#sSW === geometry.scaleWidth && this.#sLW === geometry.labelWidth) {
            this.lastHit = true;
            return this.#bitmap;
        }

        const key = `${width}|${height}|${layout}|${geometry.segmentCount}|${extra}|${theme.name}|${offOpacity}|${flatMode ? 1 : 0}|${flatGradient}|${showMarkers ? 1 : 0}|${minDb}|${geometry.pL}|${geometry.pR}|${geometry.pT}|${geometry.pB}|${geometry.footer}|${geometry.scaleWidth}|${geometry.labelWidth}`;

        if (key === this.#key && this.#bitmap) {
            this.lastHit = true;
            return this.#bitmap;
        }

        this.lastHit = false;
        if (width <= 0 || height <= 0) {
            this.invalidate();
            return null;
        }
        if (key === this.#failedKey) return null;

        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(width, height);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create meter background bitmap');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain meter background graphics');

            g.FillSolidRect(0, 0, width, height, theme.background);
            const offFill = GdiUtils.withAlpha(theme.inactive, offOpacity ?? 255);
            const ch0 = geometry.channels[0], ch1 = geometry.channels[1];

            if (flatMode) {
                g.FillSolidRect(ch0.x, ch0.y, ch0.w, ch0.h, offFill);
                g.FillSolidRect(ch1.x, ch1.y, ch1.w, ch1.h, offFill);
            } else {
                for (let i = 0; i < geometry.segmentCount; i++) {
                    const s0 = ch0.segments[i], s1 = ch1.segments[i];
                    g.FillSolidRect(s0.x, s0.y, s0.w, s0.h, offFill);
                    g.FillSolidRect(s1.x, s1.y, s1.w, s1.h, offFill);
                }
            }

            if (showMarkers) {
                scaleRenderer.draw(g, geometry, width, height, theme, layout, minDb);
                labelRenderer.draw(g, geometry, theme, width, height);
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try { bmp.ReleaseGraphics(g); } catch { failed = true; }
            }
            g = null;
        }

        if (!failed && bmp) {
            this.#dispose();
            this.#sW = width; this.#sH = height; this.#sLayout = layout;
            this.#sSegs = geometry.segmentCount; this.#sExtra = geometry.extraSegments || 0;
            this.#sTheme = theme.name; this.#sBg = theme.background; this.#sInact = theme.inactive;
            this.#sOff = offOpacity; this.#sFlat = Boolean(flatMode); this.#sGrad = flatGradient;
            this.#sMk = Boolean(showMarkers); this.#sDb = minDb;
            this.#sPL = geometry.pL; this.#sPR = geometry.pR; this.#sPT = geometry.pT; this.#sPB = geometry.pB;
            this.#sFt = geometry.footer; this.#sSW = geometry.scaleWidth; this.#sLW = geometry.labelWidth;
            this.#sValid = true;
            this.#bitmap = bmp;
            this.#key = key;
            this.#failedKey = '';
            bmp = null;
            if (typeof this.#bitmap.CreateRawBitmap === 'function') {
                try { this.#rawBmp = this.#bitmap.CreateRawBitmap(); } catch { this.#rawBmp = null; }
            }
            return this.#bitmap;
        }

        if (bmp) { try { bmp.Dispose(); } catch {} }
        this.#failedKey = key;
        return null;
    }

    draw(gr, width, height) {
        if (!this.#bitmap || width <= 0 || height <= 0) return false;
        try {
            if (!window.IsTransparent && this.#rawBmp && typeof gr.GdiDrawBitmap === 'function') {
                gr.GdiDrawBitmap(this.#rawBmp, 0, 0, width, height, 0, 0, width, height);
            } else if (this.#rawBmp && typeof gr.GdiAlphaBlend === 'function') {
                gr.GdiAlphaBlend(this.#rawBmp, 0, 0, width, height, 0, 0, width, height, 255);
            } else {
                gr.DrawImage(this.#bitmap, 0, 0, width, height, 0, 0, width, height);
            }
            return true;
        } catch {
            return false;
        }
    }

    invalidate() { this.#dispose(); this.#key = ''; this.#failedKey = ''; this.#sValid = false; this.lastHit = false; }

    #dispose() {
        this.#sValid = false;
        if (this.#rawBmp) {
            try { this.#rawBmp.Dispose(); } catch {}
            this.#rawBmp = null;
        }
        if (this.#bitmap) {
            try { this.#bitmap.Dispose(); } catch {}
            this.#bitmap = null;
        }
    }

    dispose() { this.#dispose(); this.#key = ''; this.#failedKey = ''; this.lastHit = false; }
}

// Pre-Rendered Spectrum Background Plate
class SpectrumBackgroundCache {
    #key = '';
    #failedKey = '';
    #bitmap = null;
    #rawBmp = null;
    #sValid = false;
    #sW = -1; #sH = -1; #sVert = false; #sBars = -1;
    #sTheme = ''; #sBg = -1; #sInact = -1; #sOff = -1;
    #sFlat = false; #sSegs = -1;
    #sPL = -1; #sPR = -1; #sPT = -1; #sPB = -1;

    get(width, height, geometry, theme, offOpacity, flatMode, segmentCount) {
        const firstBar = geometry.bars[0];
        const span = firstBar ? (geometry.vertical ? firstBar.h : firstBar.w) : (geometry.vertical ? height : width);
        const effSegs = flatMode ? segmentCount : getEffectiveSpectrumSegments(span, segmentCount);
        if (this.#sValid && this.#bitmap &&
            this.#sW === width && this.#sH === height &&
            this.#sVert === Boolean(geometry.vertical) && this.#sBars === geometry.bars.length &&
            this.#sTheme === theme.name && this.#sBg === theme.background && this.#sInact === theme.inactive &&
            this.#sOff === offOpacity && this.#sFlat === Boolean(flatMode) && this.#sSegs === effSegs &&
            this.#sPL === geometry.pL && this.#sPR === geometry.pR && this.#sPT === geometry.pT && this.#sPB === geometry.pB) {
            return this.#bitmap;
        }
        const key = `${width}|${height}|${geometry.vertical ? 'V' : 'H'}|${geometry.bars.length}|${theme.name}|${offOpacity}|${flatMode ? 1 : 0}|${effSegs}|${geometry.pL}|${geometry.pR}|${geometry.pT}|${geometry.pB}`;
        if (key === this.#key && this.#bitmap) return this.#bitmap;

        if (width <= 0 || height <= 0) {
            this.dispose();
            return null;
        }
        if (key === this.#failedKey) return null;

        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(width, height);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create spectrum background bitmap');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain spectrum background graphics');

            g.FillSolidRect(0, 0, width, height, theme.background);

            const offFill = GdiUtils.withAlpha(theme.inactive, offOpacity ?? 255);
            const vertical = geometry.vertical;
            const segs = effSegs;

            for (let i = 0; i < geometry.bars.length; i++) {
                const b = geometry.bars[i];
                if (flatMode) {
                    g.FillSolidRect(b.x, b.y, b.w, b.h, offFill);
                } else {
                    if (vertical) {
                        const gap = Math.max(1, scaleDpi(1));
                        const segH = Math.max(1, Math.floor((b.h - gap * (segs - 1)) / segs));
                        for (let s = 0; s < segs; s++) {
                            const y = b.y + b.h - (s + 1) * segH - s * gap;
                            g.FillSolidRect(b.x, y, b.w, Math.max(1, segH), offFill);
                        }
                    } else {
                        const gap = Math.max(1, scaleDpi(1));
                        const segW = Math.max(1, Math.floor((b.w - gap * (segs - 1)) / segs));
                        for (let s = 0; s < segs; s++) {
                            const x = b.x + s * (segW + gap);
                            g.FillSolidRect(x, b.y, Math.max(1, segW), b.h, offFill);
                        }
                    }
                }
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try { bmp.ReleaseGraphics(g); } catch { failed = true; }
            }
            g = null;
        }

        if (!failed && bmp) {
            this.dispose();
            this.#sW = width; this.#sH = height;
            this.#sVert = Boolean(geometry.vertical); this.#sBars = geometry.bars.length;
            this.#sTheme = theme.name; this.#sBg = theme.background; this.#sInact = theme.inactive;
            this.#sOff = offOpacity; this.#sFlat = Boolean(flatMode); this.#sSegs = effSegs;
            this.#sPL = geometry.pL; this.#sPR = geometry.pR; this.#sPT = geometry.pT; this.#sPB = geometry.pB;
            this.#sValid = true;
            this.#bitmap = bmp;
            this.#key = key;
            this.#failedKey = '';
            bmp = null;
            if (typeof this.#bitmap.CreateRawBitmap === 'function') {
                try { this.#rawBmp = this.#bitmap.CreateRawBitmap(); } catch { this.#rawBmp = null; }
            }
            return this.#bitmap;
        }

        if (bmp) { try { bmp.Dispose(); } catch {} }
        this.#failedKey = key;
        return null;
    }

    draw(gr, width, height) {
        if (!this.#bitmap || width <= 0 || height <= 0) return false;
        try {
            if (!window.IsTransparent && this.#rawBmp && typeof gr.GdiDrawBitmap === 'function') {
                gr.GdiDrawBitmap(this.#rawBmp, 0, 0, width, height, 0, 0, width, height);
            } else if (this.#rawBmp && typeof gr.GdiAlphaBlend === 'function') {
                gr.GdiAlphaBlend(this.#rawBmp, 0, 0, width, height, 0, 0, width, height, 255);
            } else {
                gr.DrawImage(this.#bitmap, 0, 0, width, height, 0, 0, width, height);
            }
            return true;
        } catch {
            return false;
        }
    }

    invalidate() { this.dispose(); }

    dispose() {
        this.#sValid = false;
        if (this.#rawBmp) {
            try { this.#rawBmp.Dispose(); } catch {}
            this.#rawBmp = null;
        }
        if (this.#bitmap) {
            try { this.#bitmap.Dispose(); } catch {}
            this.#bitmap = null;
        }
        this.#key = '';
        this.#failedKey = '';
    }
}

class PerformanceMonitor {
    enabled = false;
    tickMs = 0; audioMs = 0; fftMs = 0; paintMs = 0;
    repaintCount = 0; tickCount = 0;
    #windowStart = Date.now();
    #tickWindow = 0; #audioWindow = 0; #fftWindow = 0; #paintWindow = 0;
    #repaintWindow = 0; #fps = 0;
    bgCacheHit = true;
    spectrumTierMs = MeterConstants.SPECTRUM_FPS_FULL_MS;
    spectrumFftSize = MeterConstants.SPECTRUM_FFT_SIZE;
    activeTimerMs = MeterConstants.MASTER_TIMER_MS;
    spectrumSkipped = 0;
    #spectrumSkippedWindow = 0;

    setEnabled(value) { this.enabled = Boolean(value); }
    beginTick() { return this.enabled ? Date.now() : 0; }

    endTick(start, audioMs, fftMs) {
        if (!this.enabled) return;
        const now = Date.now();
        this.tickCount++;
        this.#tickWindow += Math.max(0, now - start);
        this.#audioWindow += Math.max(0, audioMs || 0);
        this.#fftWindow += Math.max(0, fftMs || 0);
        this.#roll(now);
    }

    beginPaint() { return this.enabled ? Date.now() : 0; }

    endPaint(start) {
        if (!this.enabled) return;
        const now = Date.now();
        this.paintMs = Math.max(0, now - start);
        this.#paintWindow += this.paintMs;
        this.#roll(now);
    }

    noteRepaint() { if (this.enabled) this.#repaintWindow++; }
    noteSpectrumClean() { if (this.enabled) this.#spectrumSkippedWindow++; }

    #roll(now) {
        const elapsed = now - this.#windowStart;
        if (elapsed < 1000) return;
        const seconds = elapsed / 1000;
        this.tickMs = this.#tickWindow / Math.max(this.tickCount, 1);
        this.audioMs = this.#audioWindow / Math.max(this.tickCount, 1);
        this.fftMs = this.#fftWindow / Math.max(this.tickCount, 1);
        this.paintMs = this.#paintWindow / Math.max(this.#repaintWindow, 1);
        this.#fps = this.#repaintWindow / seconds;
        this.repaintCount = this.#repaintWindow;
        this.#windowStart = now;
        this.#tickWindow = 0; this.#audioWindow = 0; this.#fftWindow = 0;
        this.#paintWindow = 0; this.#repaintWindow = 0; this.tickCount = 0;
        this.spectrumSkipped = this.#spectrumSkippedWindow;
        this.#spectrumSkippedWindow = 0;
    }

    draw(gr, width, height, isSpectrum) {
        if (!this.enabled || width < scaleDpi(220) || height < scaleDpi(70)) return;
        const font = fonts.get('Consolas', scaleDpi(10), 0);
        if (!font) return;
        const lineH = scaleDpi(13), pad = scaleDpi(7);
        const boxW = Math.min(scaleDpi(280), width - scaleDpi(12));
        const boxH = 8 * lineH + pad * 2;
        const x = width - boxW - scaleDpi(6), y = scaleDpi(6);
        gr.FillSolidRect(x, y, boxW, boxH, GdiUtils.withAlpha(GdiUtils.colour(0, 0, 0), 190));
        const specTierLabel = this.spectrumTierMs === MeterConstants.SPECTRUM_FPS_FULL_MS ? 'Full  ' : this.spectrumTierMs === MeterConstants.SPECTRUM_FPS_MEDIUM_MS ? 'Medium' : 'Low   ';
        const bgHitLabel = isSpectrum ? 'Cached Plate' : (this.bgCacheHit ? 'HIT' : 'MISS');
        const text = [
            'LCD PERFORMANCE',
            `Tick:   ${this.tickMs.toFixed(2)} ms`,
            `Audio:  ${this.audioMs.toFixed(2)} ms  (~${Math.round(1000 / Math.max(1, this.activeTimerMs))} Hz)`,
            `FFT:    ${this.fftMs.toFixed(2)} ms  gate=${this.spectrumTierMs}ms [${specTierLabel}]  N=${this.spectrumFftSize}`,
            `Dirty skip: ${this.spectrumSkipped} clean/s`,
            `Paint:  ${this.paintMs.toFixed(2)} ms   FPS: ${this.#fps.toFixed(1)}`,
            `BG cache: ${bgHitLabel}`,
            `Master Timer: ${this.activeTimerMs} ms`
        ];
        for (let i = 0; i < text.length; i++) {
            gr.GdiDrawText(text[i], font, GdiUtils.colour(220, 220, 220), x + pad, y + pad + i * lineH, boxW - pad * 2, lineH, MeterConstants.TEXT_LEFT_MIDDLE);
        }
    }
}

// ============================================================================================
// 11. SETTINGS SCHEMA & PROPERTY MANAGER
// ============================================================================================
class SettingsSchema {
    static FIELDS = [
        { key: 'theme',             prop: MeterConstants.SCRIPT_NAME + '.Theme',             type: 'str',  def: 'Pioneer Amber' },
        { key: 'syncTheme',         prop: MeterConstants.SCRIPT_NAME + '.SyncTheme',         type: 'bool', def: true },
        { key: 'layout',            prop: MeterConstants.SCRIPT_NAME + '.Layout',            type: 'enum', def: 'Horizontal', values: MeterConstants.LAYOUT_OPTIONS },
        { key: 'segments',          prop: MeterConstants.SCRIPT_NAME + '.Segments',          type: 'enum', def: MeterConstants.DEFAULT_SEGMENTS, values: MeterConstants.SEGMENT_COUNTS, num: true },
        { key: 'peakHold',          prop: MeterConstants.SCRIPT_NAME + '.PeakHold',          type: 'bool', def: true },
        { key: 'meterMode',         prop: MeterConstants.SCRIPT_NAME + '.MeterMode',         type: 'enum', def: 'RMS', values: MeterConstants.METER_MODE_OPTIONS },
        { key: 'attack',            prop: MeterConstants.SCRIPT_NAME + '.Attack',            type: 'enum', def: 'Medium', values: MeterConstants.SPEED_OPTIONS },
        { key: 'release',           prop: MeterConstants.SCRIPT_NAME + '.Release',           type: 'enum', def: 'Medium', values: MeterConstants.SPEED_OPTIONS },
        { key: 'showGlow',          prop: MeterConstants.SCRIPT_NAME + '.ShowGlow',          type: 'bool', def: true },
        { key: 'glowOpacity',       prop: MeterConstants.SCRIPT_NAME + '.GlowOpacity',       type: 'int',  def: 30,  min: 0, max: 255 },
        { key: 'showPhosphor',      prop: MeterConstants.SCRIPT_NAME + '.ShowPhosphor',      type: 'bool', def: true },
        { key: 'phosphorOpacity',   prop: MeterConstants.SCRIPT_NAME + '.PhosphorOpacity',   type: 'int',  def: 15,  min: 0, max: 255 },
        { key: 'showScanlines',     prop: MeterConstants.SCRIPT_NAME + '.ShowScanlines',     type: 'bool', def: false },
        { key: 'scanlineOpacity',   prop: MeterConstants.SCRIPT_NAME + '.ScanlineOpacity',   type: 'int',  def: 28,  min: 0, max: 255 },
        { key: 'showReflection',    prop: MeterConstants.SCRIPT_NAME + '.ShowReflection',    type: 'bool', def: true },
        { key: 'reflectionOpacity', prop: MeterConstants.SCRIPT_NAME + '.ReflectionOpacity', type: 'int',  def: 25,  min: 0, max: 255 },
        { key: 'onSegmentOpacity',  prop: MeterConstants.SCRIPT_NAME + '.OnSegmentOpacity',  type: 'int',  def: 220, min: 0, max: 255 },
        { key: 'offSegmentOpacity', prop: MeterConstants.SCRIPT_NAME + '.OffSegmentOpacity', type: 'int',  def: 15,  min: 0, max: 255 },
        { key: 'flatMode',          prop: MeterConstants.SCRIPT_NAME + '.FlatMode',          type: 'bool', def: false },
        { key: 'flatGradient',      prop: MeterConstants.SCRIPT_NAME + '.FlatGradient',      type: 'int',  def: MeterConstants.GRADIENT_STYLE_STRIP, min: MeterConstants.GRADIENT_STYLE_MIN, max: MeterConstants.GRADIENT_STYLE_MAX,
          coerce: (raw, def) => {
              const n = Number(raw);
              if (Number.isInteger(n) && n >= MeterConstants.GRADIENT_STYLE_MIN && n <= MeterConstants.GRADIENT_STYLE_MAX) return n;
              return (raw === 'true' || raw === '1' || raw === true) ? MeterConstants.GRADIENT_STYLE_STRIP : def;
          }
        },
        { key: 'crtMode',             prop: MeterConstants.SCRIPT_NAME + '.CrtMode',             type: 'bool',  def: false },
        { key: 'crtPhosphor',         prop: MeterConstants.SCRIPT_NAME + '.CrtPhosphor',         type: 'int',   def: 0,   min: 0, max: 3 },
        { key: 'crtScanlines',        prop: MeterConstants.SCRIPT_NAME + '.CrtScanlines',        type: 'bool',  def: true },
        { key: 'crtScanlineLevel',    prop: MeterConstants.SCRIPT_NAME + '.CrtScanlineLevel',    type: 'int',   def: 0,   min: 0, max: 2 },
        { key: 'crtMaskType',         prop: MeterConstants.SCRIPT_NAME + '.CrtMaskType',         type: 'int',   def: 0,   min: 0, max: 3 },
        { key: 'crtBezel',            prop: MeterConstants.SCRIPT_NAME + '.CrtBezel',            type: 'int',   def: 2,   min: 0, max: 4 },
        { key: 'crtBezelSize',        prop: MeterConstants.SCRIPT_NAME + '.CrtBezelSize',        type: 'int',   def: 10,  min: 4, max: 40 },
        { key: 'crtCurvature',        prop: MeterConstants.SCRIPT_NAME + '.CrtCurvature',        type: 'int',   def: 30,  min: 0, max: 100 },
        { key: 'crtVignette',         prop: MeterConstants.SCRIPT_NAME + '.CrtVignette',         type: 'int',   def: 1,   min: 0, max: 5 },
        { key: 'crtGlare',            prop: MeterConstants.SCRIPT_NAME + '.CrtGlare',            type: 'bool',  def: false },
        { key: 'crtGlow',             prop: MeterConstants.SCRIPT_NAME + '.CrtGlow',             type: 'bool',  def: true },
        { key: 'crtGlowLevel',        prop: MeterConstants.SCRIPT_NAME + '.CrtGlowLevel',        type: 'int',   def: 35,  min: 0, max: 100 },

        { key: 'procBezelMode',       prop: MeterConstants.SCRIPT_NAME + '.ProcBezelMode',       type: 'int',   def: 0,   min: 0, max: 19 },
        { key: 'procBezelSize',       prop: MeterConstants.SCRIPT_NAME + '.ProcBezelSize',       type: 'int',   def: 14,  min: 4, max: 40 },
        { key: 'procBezelColor',      prop: MeterConstants.SCRIPT_NAME + '.ProcBezelColor',      type: 'color', def: GdiUtils.colour(212, 175, 55), resetAll: true },
        { key: 'procBezelColorMode',  prop: MeterConstants.SCRIPT_NAME + '.ProcBezelColorMode',  type: 'int',   def: 0,   min: 0, max: 10 },
        { key: 'procBezelFrameColor', prop: MeterConstants.SCRIPT_NAME + '.ProcBezelFrameColor', type: 'color', def: GdiUtils.colour(64, 68, 76),   resetAll: true },
        { key: 'procBezelAccentSync', prop: MeterConstants.SCRIPT_NAME + '.ProcBezelAccentSync', type: 'bool',  def: false },
        { key: 'procBezelUniform',    prop: MeterConstants.SCRIPT_NAME + '.ProcBezelUniform',    type: 'bool',  def: false },

        { key: 'displayMode',       prop: MeterConstants.SCRIPT_NAME + '.DisplayMode',       type: 'enum', def: 'Peak Meter', values: MeterConstants.DISPLAY_MODE_OPTIONS },
        { key: 'spectrumBars',      prop: MeterConstants.SCRIPT_NAME + '.SpectrumBars',      type: 'enum', def: MeterConstants.DEFAULT_SPECTRUM_BARS, values: MeterConstants.SPECTRUM_BAR_COUNTS, num: true },
        { key: 'profiler',          prop: MeterConstants.SCRIPT_NAME + '.Profiler',          type: 'bool', def: false },
        { key: 'customThemeFile',   prop: MeterConstants.SCRIPT_NAME + '.CustomThemeFile',   type: 'path', def: 'profile\\lcd_custom_themes.json', resetAll: true, fallbackToDef: true },
        { key: 'showMarkers',       prop: MeterConstants.SCRIPT_NAME + '.ShowMarkers',       type: 'bool', def: true },
        { key: 'markerBorderSize',  prop: MeterConstants.SCRIPT_NAME + '.MarkerBorderSize',  type: 'int',  def: DEFAULT_MARKER_LOGICAL, min: MARKER_AREA_LOGICAL_MIN, max: MARKER_AREA_LOGICAL_MAX },
        { key: 'extraSegments',     prop: MeterConstants.SCRIPT_NAME + '.ExtraSegments',     type: 'int',  def: 0, min: 0, max: MeterConstants.EXTRA_SEGMENT_MAX },
        { key: 'panelPad',          prop: MeterConstants.SCRIPT_NAME + '.PanelPad',          type: 'int',  def: DEFAULT_PANEL_PAD_LOGICAL, min: PANEL_PAD_LOGICAL_MIN, max: PANEL_PAD_LOGICAL_MAX },
        { key: 'padLeft',           prop: MeterConstants.SCRIPT_NAME + '.PadLeft',           type: 'int',  def: DEFAULT_SIDE_PAD_LOGICAL, min: 0, max: SIDE_PAD_LOGICAL_MAX },
        { key: 'padRight',          prop: MeterConstants.SCRIPT_NAME + '.PadRight',          type: 'int',  def: DEFAULT_SIDE_PAD_LOGICAL, min: 0, max: SIDE_PAD_LOGICAL_MAX },
        { key: 'padTop',            prop: MeterConstants.SCRIPT_NAME + '.PadTop',            type: 'int',  def: DEFAULT_SIDE_PAD_LOGICAL, min: 0, max: SIDE_PAD_LOGICAL_MAX },
        { key: 'padBottom',         prop: MeterConstants.SCRIPT_NAME + '.PadBottom',         type: 'int',  def: DEFAULT_SIDE_PAD_LOGICAL, min: 0, max: SIDE_PAD_LOGICAL_MAX },
        { key: 'bezelFolder',       prop: MeterConstants.SCRIPT_NAME + '.BezelFolder',       type: 'path', def: 'profile\\skins\\overlay', resetAll: true, fallbackToDef: true },
        { key: 'bezelEnabled',      prop: MeterConstants.SCRIPT_NAME + '.BezelEnabled',      type: 'bool', def: false },
        { key: 'bezelFile',         prop: MeterConstants.SCRIPT_NAME + '.BezelFile',         type: 'str',  def: '' },
        { key: 'qualityPreset',     prop: MeterConstants.SCRIPT_NAME + '.QualityPreset',     type: 'enum', def: 'Balanced', values: MeterConstants.QUALITY_PRESET_OPTIONS },
        { key: 'meterRange',        prop: MeterConstants.SCRIPT_NAME + '.MeterRange',        type: 'enum', def: -60, values: MeterConstants.METER_RANGE_OPTIONS, num: true },
        { key: 'peakHoldMs',        prop: MeterConstants.SCRIPT_NAME + '.PeakHoldMs',        type: 'int',  def: MeterConstants.PEAK_HOLD_MS, min: MeterConstants.PEAK_HOLD_MIN_MS, max: MeterConstants.PEAK_HOLD_MAX_MS }
    ];

    static keys() {
        const o = {
            styleRevision:       MeterConstants.SCRIPT_NAME + '.StyleRevision',
            calibrationRevision: MeterConstants.SCRIPT_NAME + '.CalibrationRevision'
        };
        for (const f of this.FIELDS) o[f.key] = f.prop;
        return o;
    }

    static defaults() {
        const o = {};
        for (const f of this.FIELDS) o[f.key] = f.def;
        return o;
    }

    static coerce(f, raw) {
        if (raw === null || raw === undefined) return f.def;
        if (typeof f.coerce === 'function') return f.coerce(raw, f.def);
        switch (f.type) {
            case 'bool':
                if (typeof raw === 'boolean') return raw;
                if (typeof raw === 'string') {
                    const value = raw.trim().toLowerCase();
                    if (['false', '0', 'no', 'off', ''].includes(value)) return false;
                    if (['true', '1', 'yes', 'on'].includes(value)) return true;
                    return f.def;
                }
                if (typeof raw === 'number') {
                    return raw !== 0 && Number.isFinite(raw);
                }
                return Boolean(raw);
            case 'int': {
                if (typeof raw === 'boolean') return f.def;
                if (typeof raw === 'string' && raw.trim() === '') return f.def;
                const n = Number(raw);
                return Number.isFinite(n) ? GdiUtils.clamp(Math.round(n), f.min, f.max) : f.def;
            }
            case 'enum': {
                if (f.num && (typeof raw === 'boolean' || (typeof raw === 'string' && raw.trim() === ''))) return f.def;
                const v = f.num ? Number(raw) : String(raw);
                return f.values.includes(v) ? v : f.def;
            }
            case 'color': {
                if (typeof raw === 'boolean') return f.def;
                if (typeof raw === 'string' && raw.trim() === '') return f.def;
                const n = Number(raw);
                if (!Number.isFinite(n)) return f.def;
                const u = n >>> 0;
                if (u === 0) return f.def;
                return ((u >>> 24) === 0 ? (0xFF000000 | u) : u) >>> 0;
            }
            case 'path': {
                const s = GdiUtils.sanitizePath(String(raw ?? f.def));
                return f.fallbackToDef ? (s || f.def) : s;
            }
            default:
                return String(raw ?? f.def);
        }
    }
}

class PropertyManager {
    #pendingSaves = Object.create(null);
    #saveTimer = null;
    extraSegmentsPreFlat = 0;
    lastFinalizedTheme = '';

    keys     = SettingsSchema.keys();
    defaults = SettingsSchema.defaults();
    values   = {};

    constructor() {
        for (const f of SettingsSchema.FIELDS) {
            this.values[f.key] = SettingsSchema.coerce(f, window.GetProperty(f.prop, f.def));
        }

        if (Number(window.GetProperty(this.keys.calibrationRevision, 0)) < 1) {
            this.values.extraSegments = 0;
            window.SetProperty(this.keys.extraSegments, 0);
            window.SetProperty(this.keys.calibrationRevision, 1);
        }

        this.extraSegmentsPreFlat = this.values.flatMode ? 0 : this.values.extraSegments;
        this.lastFinalizedTheme   = this.values.theme !== '~Preview' ? this.values.theme : this.defaults.theme;

        if (Number(window.GetProperty(this.keys.styleRevision, 0)) < 2) {
            this.values.meterMode = 'RMS';
            window.SetProperty(this.keys.meterMode, this.values.meterMode);
            window.SetProperty(this.keys.styleRevision, 2);
        }
    }

    set(name, value, sync = false) {
        this.values[name] = value;
        const propKey = this.keys[name];
        if (!propKey) return;
        if (sync) {
            delete this.#pendingSaves[propKey];
            window.SetProperty(propKey, value);
        } else {
            this.#pendingSaves[propKey] = value;
            this.#persistSoon();
        }
    }

    #persistSoon() {
        if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN) return;
        if (this.#saveTimer) window.ClearTimeout(this.#saveTimer);
        this.#saveTimer = window.SetTimeout(() => {
            this.#saveTimer = null;
            if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN) return;
            this.persistSync();
        }, 250);
    }

    persistSync() {
        if (this.#saveTimer) {
            window.ClearTimeout(this.#saveTimer);
            this.#saveTimer = null;
        }
        for (const [k, v] of Object.entries(this.#pendingSaves)) {
            window.SetProperty(k, v);
        }
        this.#pendingSaves = Object.create(null);
    }

    setTheme(name, themeManager = null) {
        if (name !== '~Preview') {
            this.lastFinalizedTheme = name;
            if (themeManager) {
                themeManager.draftBaseTheme = name;
                themeManager.seedDraftFromTheme(themeManager.get(name));
            }
        }
        this.set('theme', name, true);
    }

    applyQualityPreset(name) {
        const preset = MeterConstants.QUALITY_PRESET_OPTIONS.includes(name) ? name : this.defaults.qualityPreset;
        const settings = {
            Low:      { showGlow: false, showPhosphor: false, showScanlines: false, showReflection: false, spectrumBars: 20 },
            Balanced: { showGlow: true,  showPhosphor: true,  showScanlines: false, showReflection: true,  spectrumBars: MeterConstants.DEFAULT_SPECTRUM_BARS },
            High:     { showGlow: true,  showPhosphor: true,  showScanlines: true,  showReflection: true,  spectrumBars: 60 }
        }[preset];
        for (const [key, val] of Object.entries(settings)) this.set(key, val);
        this.set('qualityPreset', preset);
    }

    resetVisuals() {
        for (const f of SettingsSchema.FIELDS) {
            if (f.resetAll) continue;
            if (f.key === 'theme') this.setTheme(f.def);
            else this.set(f.key, f.def, true);
        }
    }

    resetAll() {
        for (const f of SettingsSchema.FIELDS) {
            if (f.key === 'theme') this.setTheme(f.def);
            else this.set(f.key, f.def, true);
        }
    }
}

// ============================================================================================
// 12. THEME MANAGER (SYNCHRONIZED FULL 20 HARDWARE THEMES)
// ============================================================================================
class ThemeManager {
    static BUILTIN_DEFS = [
        { name: 'Classic Green',   bg: [5,12,5],      in: [14,60,20],    ac: [30,180,30],   tx: [180,240,180], wr: [255,60,60],   pk: [180,200,40],  sp: [180,200,40] },
        { name: 'Retro Amber',     bg: [15,8,0],      in: [75,40,5],     ac: [190,110,0],   tx: [245,200,140], wr: [255,70,50],   pk: [230,140,20],  sp: [230,140,20] },
        { name: 'Cyber Blue',      bg: [0,5,15],      in: [10,45,80],    ac: [0,130,200],   tx: [160,215,255], wr: [255,70,80],   pk: [0,190,220],   sp: [0,190,220] },
        { name: 'Cool Blue',       bg: [8,12,12],     in: [35,65,75],    ac: [100,180,215], tx: [190,230,245], wr: [255,80,80],   pk: [120,210,210], sp: [120,210,210] },
        { name: 'Deep Red',        bg: [10,0,0],      in: [65,10,10],    ac: [170,15,15],   tx: [250,180,180], wr: [255,120,40],  pk: [220,50,20],   sp: [220,50,20] },
        { name: 'Steel Grey',      bg: [20,20,20],    in: [65,65,65],    ac: [160,160,160], tx: [230,230,230], wr: [255,80,80],   pk: [200,170,120], sp: [200,170,120] },
        { name: 'Night Purple',    bg: [8,0,12],      in: [50,25,75],    ac: [120,60,180],  tx: [220,190,245], wr: [255,70,100],  pk: [170,80,210],  sp: [170,80,210] },
        { name: 'Dim White',       bg: [180,180,180], in: [145,145,145], ac: [30,30,30],    tx: [15,15,15],    wr: [180,30,30],   pk: [80,80,80],    sp: [80,80,80] },
        { name: 'Pioneer Amber',   bg: [20,12,5],     in: [117,53,8],    ac: [255,178,45],  tx: [255,233,141], sp: [255,134,46] },
        { name: 'Technics Green',  bg: [5,17,9],      in: [14,98,42],    ac: [80,248,128],  tx: [190,255,194], sp: [205,250,65] },
        { name: 'Sony ES Blue',    bg: [4,11,20],     in: [10,65,118],   ac: [68,180,255],  tx: [190,235,255], sp: [55,235,245] },
        { name: 'Yamaha Ice',      bg: [8,17,19],     in: [22,99,104],   ac: [96,242,234],  tx: [205,255,255], sp: [185,255,250] },
        { name: 'Kenwood Red',     bg: [22,5,5],      in: [116,19,16],   ac: [255,79,57],   tx: [255,194,177], sp: [255,168,56] },
        { name: 'Sansui Lime',     bg: [13,18,4],     in: [81,104,12],   ac: [196,244,52],  tx: [241,255,173], sp: [255,185,45] },
        { name: 'Marantz Blue',    bg: [5,9,17],      in: [30,51,133],   ac: [88,126,255],  tx: [207,220,255], sp: [110,195,255] },
        { name: 'Akai Orange',     bg: [24,10,3],     in: [130,48,5],    ac: [255,130,28],  tx: [255,216,144], sp: [255,190,50] },
        { name: 'Sharp Aqua',      bg: [2,19,20],     in: [4,106,112],   ac: [20,239,229],  tx: [177,255,249], sp: [130,255,245] },
        { name: 'Aiwa VFD',        bg: [2,16,15],     in: [4,74,65],     ac: [52,222,183],  tx: [181,255,226], sp: [165,248,105] },
        { name: 'Nakamichi Gold',  bg: [21,15,5],     in: [110,78,16],   ac: [247,193,67],  tx: [255,235,168], sp: [255,140,48] },
        { name: 'JVC Violet',      bg: [16,6,22],     in: [79,25,119],   ac: [210,102,255], tx: [246,206,255], sp: [255,115,215] }
    ];

    themes   = [];
    themeMap = new Map();
    customThemes = [];

    draftTheme = {
        name:       'New Custom Theme',
        background: GdiUtils.colour(20,  12,   5),
        inactive:   GdiUtils.colour(117, 53,   8),
        active:     GdiUtils.colour(255, 178,  45),
        text:       GdiUtils.colour(255, 233, 141),
        warning:    GdiUtils.colour(255,  83,  48),
        peak:       GdiUtils.colour(255, 134,  46),
        subPeak:    GdiUtils.colour(255, 134,  46)
    };
    draftBaseTheme = null;

    constructor() {
        for (const d of ThemeManager.BUILTIN_DEFS) {
            const t = this.makeTheme(d.name, d.bg, d.in, d.ac, d.tx, d.wr || null, d.pk || null, d.sp || null);
            this.themes.push(t);
            this.themeMap.set(t.name, t);
        }
    }

    updateDraft(key, packed) {
        this.draftTheme[key] = (0xFF000000 | (Number(packed) >>> 0)) >>> 0;
    }

    seedDraftFromTheme(theme) {
        if (!theme) return;
        this.draftTheme.background = (theme.background >>> 0);
        this.draftTheme.inactive   = (theme.inactive   >>> 0);
        this.draftTheme.active     = (theme.active     >>> 0);
        this.draftTheme.text       = (theme.text       >>> 0);
        this.draftTheme.warning    = (theme.warning    >>> 0);
        this.draftTheme.peak       = (theme.peak       >>> 0);
        this.draftTheme.subPeak    = (theme.subPeak    >>> 0);
    }

    makeTheme(name, background, inactive, active, text, warning, peak, subPeak) {
        const pack = (v) => {
            if (Array.isArray(v) && v.length >= 3) {
                return GdiUtils.colour(
                    GdiUtils.clamp(Number(v[0]) || 0, 0, 255),
                    GdiUtils.clamp(Number(v[1]) || 0, 0, 255),
                    GdiUtils.clamp(Number(v[2]) || 0, 0, 255)
                );
            }
            const n = Number(v);
            return Number.isFinite(n) ? ((0xFF000000 | n) >>> 0) : GdiUtils.colour(20, 12, 5);
        };
        const w = warning ?? [255, 83, 48];
        const sp = subPeak ?? active;
        const p = peak ?? sp;
        return {
            name:       String(name).trim(),
            background: pack(background),
            inactive:   pack(inactive),
            active:     pack(active),
            text:       pack(text),
            warning:    pack(w),
            peak:       pack(p),
            subPeak:    pack(sp),
            custom:     false
        };
    }

    get(name) { 
        return this.themeMap.get(name) ?? this.themes[0]; 
    }
    
    names() { 
        return this.themes.map(t => t.name); 
    }

    removeCustom(name) {
        const t = this.themeMap.get(name);
        if (!t) return { ok: false, error: `Theme "${name}" not found.` };
        if (!t.custom) return { ok: false, error: `Theme "${name}" is not a custom theme.` };
        
        const iList = this.themes.indexOf(t);
        if (iList !== -1) this.themes.splice(iList, 1);
        const iCustom = this.customThemes.indexOf(t);
        if (iCustom !== -1) this.customThemes.splice(iCustom, 1);
        this.themeMap.delete(name);
        return { ok: true, name };
    }

    clearCustomThemes() {
        for (const t of this.customThemes) {
            const iList = this.themes.indexOf(t);
            if (iList !== -1) this.themes.splice(iList, 1);
            this.themeMap.delete(t.name);
        }
        this.customThemes.length = 0;
    }

    setPreview(t) { 
        this.themeMap.set('~Preview', t); 
    }

    clearPreview() {
        const p = this.themeMap.get('~Preview');
        if (p) {
            const idx = this.themes.indexOf(p);
            if (idx !== -1) this.themes.splice(idx, 1);
            this.themeMap.delete('~Preview');
        }
        return p;
    }

    isBuiltin(name) {
        return ThemeManager.BUILTIN_DEFS.some(d => d.name === name);
    }

    loadFromFile(filePath) {
        if (!filePath?.trim()) return { ok: false, error: 'No file path given.' };
        const cleanPath = GdiUtils.resolveProfilePath(filePath);
        try {
            if (!utils.IsFile(cleanPath)) return { ok: false, error: `File not found:\n${cleanPath}` };
            const raw = (typeof utils.ReadUTF8 === 'function')
                ? utils.ReadUTF8(cleanPath)
                : utils.ReadTextFile(cleanPath);
            if (!raw?.trim()) return { ok: false, error: `JSON file is empty:\n${cleanPath}` };
            return this.#parseAndRegister(raw, cleanPath);
        } catch (e) {
            return { ok: false, error: `File read error:\n${e.message || e}` };
        }
    }

    #parseAndRegister(jsonText, sourceLabel) {
        let parsed;
        try {
            parsed = JSON.parse(jsonText);
        } catch (e) {
            return { ok: false, error: `JSON parse error: ${e.message || e}` };
        }
        if (!Array.isArray(parsed)) {
            if (typeof parsed === 'object' && parsed !== null && parsed.name) {
                parsed = [parsed];
            } else {
                return { ok: false, error: 'JSON must be an array of theme objects.' };
            }
        }

        let added = 0, updated = 0;
        const errors = [];

        for (let i = 0; i < parsed.length; i++) {
            const d = parsed[i];
            const valid = this.#validateThemeDef(d, i);
            if (valid !== true) { errors.push(valid); continue; }

            const name = String(d.name).trim();
            if (name === '~Preview' || this.isBuiltin(name)) continue;

            const t = this.makeTheme(
                name,
                d.background, d.inactive, d.active, d.text,
                d.warning || null,
                d.peak || null,
                d.subPeak || null
            );
            t.custom = true;

            if (d.settings && typeof d.settings === 'object') {
                t.settings = {};
                for (const f of SettingsSchema.FIELDS) {
                    if (f.key === 'theme' || f.key === 'customThemeFile') continue;
                    if (d.settings[f.key] !== undefined) {
                        t.settings[f.key] = SettingsSchema.coerce(f, d.settings[f.key]);
                    }
                }
            }

            if (this.themeMap.has(name)) {
                const oldTheme = this.themeMap.get(name);
                const idx = this.themes.indexOf(oldTheme);
                if (idx !== -1) this.themes[idx] = t;
                const ci = this.customThemes.indexOf(oldTheme);
                if (ci !== -1) {
                    this.customThemes[ci] = t;
                } else if (!this.customThemes.includes(t)) {
                    this.customThemes.push(t);
                }
                this.themeMap.set(name, t);
                updated++;
            } else {
                this.themes.push(t);
                this.themeMap.set(name, t);
                this.customThemes.push(t);
                added++;
            }
        }

        const summary = `Loaded from: ${sourceLabel}\nAdded: ${added}  Updated: ${updated}${errors.length ? `\nWarnings:\n${errors.join('\n')}` : ''}`;
        return { ok: (added + updated) > 0, count: added + updated, error: errors.length ? summary : null, summary };
    }

    #validateThemeDef(d, idx) {
        if (typeof d !== 'object' || d === null) return `Entry ${idx}: not an object.`;
        if (!d.name || typeof d.name !== 'string' || !d.name.trim()) return `Entry ${idx}: missing name.`;
        
        const checkChannel = (name, arr) => {
            if (!Array.isArray(arr) || arr.length < 3) return `"${name}" must be an [r,g,b] array.`;
            for (let ci = 0; ci < 3; ci++) {
                const v = arr[ci];
                if (typeof v !== 'number' || !Number.isFinite(v) || v < 0 || v > 255) return `"${name}" invalid color channel.`;
            }
            return null;
        };

        for (const key of ['background', 'inactive', 'active', 'text']) {
            const err = checkChannel(key, d[key]);
            if (err) return `Entry ${idx}: ${err}`;
        }
        return true;
    }

    #themeToJson(theme) {
        const rgb = (col) => [(col >>> 16) & 255, (col >>> 8) & 255, col & 255];
        const out = {
            name:       theme.name,
            background: rgb(theme.background),
            inactive:   rgb(theme.inactive),
            active:     rgb(theme.active),
            text:       rgb(theme.text),
            warning:    rgb(theme.warning),
            peak:       rgb(theme.peak),
            subPeak:    rgb(theme.subPeak)
        };

        if (theme.settings && typeof theme.settings === 'object') {
            out.settings = {};
            for (const f of SettingsSchema.FIELDS) {
                if (f.key === 'theme' || f.key === 'customThemeFile') continue;
                if (theme.settings[f.key] !== undefined) {
                    out.settings[f.key] = theme.settings[f.key];
                }
            }
        }
        return out;
    }

    saveToFile(filePath, themeName) {
        if (!filePath?.trim()) return { ok: false, error: 'No file path given.' };
        if (typeof utils.WriteTextFile !== 'function') {
            return { ok: false, error: 'File writing is unavailable in this environment.' };
        }
        const cleanPath = GdiUtils.resolveProfilePath(filePath);
        let list;
        if (themeName === '*') {
            list = this.themes;
        } else if (!themeName) {
            list = this.customThemes;
        } else {
            const t = this.themeMap.get(themeName);
            if (!t) return { ok: false, error: `Theme "${themeName}" not found.` };
            list = [t];
        }

        try {
            const lastSlash = Math.max(cleanPath.lastIndexOf('\\'), cleanPath.lastIndexOf('/'));
            if (lastSlash > 0) {
                const folder = cleanPath.substring(0, lastSlash);
                if (typeof utils.CreateFolder === 'function') {
                    try { utils.CreateFolder(folder); } catch {}
                }
            }
            const arr  = list.map(t => this.#themeToJson(t));
            const json = JSON.stringify(arr, null, 2);
            const ok = utils.WriteTextFile(cleanPath, json, false);
            if (!ok || !utils.IsFile(cleanPath)) return { ok: false, error: `Write failed to: ${cleanPath}` };
            return { ok: true, count: arr.length, path: cleanPath };
        } catch (e) {
            return { ok: false, error: String(e.message || e) };
        }
    }

    exportTemplate(filePath) { 
        return this.saveToFile(filePath, '*'); 
    }
}

// ============================================================================================
// 13. MENU MANAGER (DECLARATIVE MENU BUILDER)
// ============================================================================================
class MenuManager {
    main;

    constructor(main) {
        this.main = main;
    }

    #ensureDraftSeeded() {
        const applied = this.main.properties.values.theme;
        const baseName = applied === '~Preview' ? this.main.properties.lastFinalizedTheme : applied;
        if (this.main.themes.draftBaseTheme !== baseName) {
            this.main.themes.draftBaseTheme = baseName;
            this.main.themes.seedDraftFromTheme(this.main.themes.get(baseName));
        }
    }

    #doColorPicker(label, key) {
        this.#ensureDraftSeeded();
        const d = this.main.themes.draftTheme;
        const startColor = d[key] >>> 0;
        let newColor;
        try {
            newColor = utils.ColourPicker(window.ID, startColor);
        } catch (e) {
            fb.ShowPopupMessage(`Color picker unavailable:\n${e.message || e}`, MeterConstants.SCRIPT_NAME);
            return;
        }
        if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN) return;
        if (newColor === null || newColor === undefined || newColor === -1) return;
        const packed = (newColor | 0xFF000000) >>> 0;
        if (packed === startColor) return;

        this.main.themes.updateDraft(key, packed);

        const t = this.main.themes.makeTheme(
            '~Preview',
            this.main.themes.draftTheme.background,
            this.main.themes.draftTheme.inactive,
            this.main.themes.draftTheme.active,
            this.main.themes.draftTheme.text,
            this.main.themes.draftTheme.warning,
            this.main.themes.draftTheme.peak,
            this.main.themes.draftTheme.subPeak
        );
        this.main.themes.setPreview(t);
        this.main.properties.setTheme('~Preview');
        if (this.main.properties.values.procBezelAccentSync) this.main.procBezel.invalidate();
        this.main.invalidateCaches({ geometry: true, spectrum: true, background: true, effect: true, foreground: true });
        this.main.invalidate();
    }

    #doFinalizeTheme() {
        this.#ensureDraftSeeded();
        const draft = this.main.themes.draftTheme;
        let name;
        try {
            name = utils.InputBox(window.ID, 'Enter a name for your custom theme:', 'Save Theme', draft.name, true);
        } catch {
            name = null;
        }
        if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN) return;
        if (!name?.trim()) return;
        name = name.trim();

        if (name === '~Preview' || this.main.themes.isBuiltin(name)) {
            fb.ShowPopupMessage(`"${name}" is a reserved name. Choose a different name.`, MeterConstants.SCRIPT_NAME);
            return;
        }

        const d = this.main.themes.draftTheme;
        const t = this.main.themes.makeTheme(name, d.background, d.inactive, d.active, d.text, d.warning, d.peak, d.subPeak);
        t.custom = true;
        // Snapshot current panel settings (CRT, bezels, layout, opacities, ballistics)
        t.settings = { ...this.main.properties.values };

        if (this.main.themes.themeMap.has(name)) {
            const oldRef = this.main.themes.themeMap.get(name);
            const idx = this.main.themes.themes.indexOf(oldRef);
            if (idx !== -1) this.main.themes.themes[idx] = t;
            const ci = this.main.themes.customThemes.indexOf(oldRef);
            if (ci !== -1) {
                this.main.themes.customThemes[ci] = t;
            } else if (!this.main.themes.customThemes.includes(t)) {
                this.main.themes.customThemes.push(t);
            }
        } else {
            this.main.themes.themes.push(t);
            this.main.themes.customThemes.push(t);
        }
        this.main.themes.themeMap.set(name, t);
        this.main.themes.clearPreview();

        this.main.themes.draftTheme.name = name;
        this.main.properties.setTheme(name, this.main.themes);
        if (this.main.properties.values.procBezelAccentSync) this.main.procBezel.invalidate();
        this.main.invalidateCaches({ geometry: true, spectrum: true, background: true, effect: true, foreground: true });
        this.main.invalidate();

        let savePath = this.main.properties.values.customThemeFile;
        if (!savePath?.trim()) {
            savePath = this.#promptForSavePath('Save Theme File', 'lcd_custom_themes.json');
            if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN) return;
            if (savePath) this.main.properties.set('customThemeFile', savePath, true);
        }

        if (savePath?.trim()) {
            const saveResult = this.main.themes.saveToFile(savePath, null);
            if (saveResult.ok) {
                fb.ShowPopupMessage(`Theme "${name}" and all settings saved to:\n${savePath}`, MeterConstants.SCRIPT_NAME);
            } else {
                fb.ShowPopupMessage(`Theme "${name}" saved to session, but file write failed:\n${saveResult.error || 'Unknown error'}`, MeterConstants.SCRIPT_NAME);
            }
        }
    }

    #doRemoveCustomTheme(name) {
        const result = this.main.themes.removeCustom(name);
        if (!result.ok) {
            fb.ShowPopupMessage(result.error || 'Could not remove theme.', MeterConstants.SCRIPT_NAME);
            return;
        }
        if (this.main.themes.draftBaseTheme === name) this.main.themes.draftBaseTheme = null;

        const current = this.main.properties.values.theme;
        const wasInUse = current === name || (current === '~Preview' && this.main.properties.lastFinalizedTheme === name);
        if (wasInUse) {
            const fallback = (this.main.properties.lastFinalizedTheme !== name)
                ? this.main.properties.lastFinalizedTheme
                : (this.main.themes.themes[0]?.name ?? 'Pioneer Amber');
            this.main.properties.lastFinalizedTheme = fallback;
            this.main.themes.clearPreview();
            this.main.applyThemeAndSettings(fallback);
        }

        const savePath = this.main.properties.values.customThemeFile;
        if (savePath?.trim()) {
            this.main.themes.saveToFile(savePath, null);
        }

        if (this.main.properties.values.procBezelAccentSync) this.main.procBezel.invalidate();
        this.main.invalidateCaches({ geometry: true, spectrum: true, background: true, effect: true, foreground: true });
        this.main.invalidate();
        fb.ShowPopupMessage(`Custom theme "${name}" removed.`, MeterConstants.SCRIPT_NAME);
    }

    #promptForFilePath(title) {
        try {
            const path = utils.InputBox(window.ID, 'Enter the full path to your JSON theme file:', title, this.main.properties.values.customThemeFile || '', true);
            if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN) return null;
            return path?.trim() ? GdiUtils.sanitizePath(path) : null;
        } catch {}
        return null;
    }

    #promptForSavePath(title, defaultName) {
        try {
            const def = this.main.properties.values.customThemeFile || `profile\\${defaultName || 'lcd_custom_themes.json'}`;
            const path = utils.InputBox(window.ID, 'Enter the full path to save the JSON theme file:', title, def, true);
            if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN) return null;
            return path?.trim() ? GdiUtils.sanitizePath(path) : null;
        } catch {}
        return null;
    }

    #shortPath(p) {
        if (!p) return '';
        const parts = p.replace(/\\/g, '/').split('/');
        return parts.length > 2 ? `\u2026/${parts[parts.length - 1]}` : p;
    }

    #doSetDefaultSavePath() {
        const path = GdiUtils.prompt('Enter default path for custom themes JSON:\n(e.g. profile\\lcd_custom_themes.json)', 'Set Save Path', this.main.properties.values.customThemeFile || 'profile\\lcd_custom_themes.json');
        if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN || !path) return;
        this.main.properties.set('customThemeFile', GdiUtils.sanitizePath(path), true);
        fb.ShowPopupMessage(`Default save path set to:\n${path}`, MeterConstants.SCRIPT_NAME);
    }

    #doLoadThemeFile() {
        const path = this.#promptForFilePath('Load Theme JSON');
        if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN || !path) return;
        const result = this.main.themes.loadFromFile(path);
        if (result.ok) {
            this.main.properties.set('customThemeFile', path, true);
            if (this.main.themes.themeMap.has(this.main.properties.values.theme)) {
                this.main.applyThemeAndSettings(this.main.properties.values.theme);
            } else {
                this.main.invalidateCaches({ geometry: true, spectrum: true, background: true, effect: true, foreground: true });
                this.main.invalidate();
            }
            fb.ShowPopupMessage(result.summary || (`Loaded ${result.count} theme(s) from:\n${path}`), MeterConstants.SCRIPT_NAME);
        } else {
            fb.ShowPopupMessage(`Failed to load themes:\n\n${result.error || 'Unknown error'}`, MeterConstants.SCRIPT_NAME);
        }
    }

    #doReloadThemeFile() {
        const path = this.main.properties.values.customThemeFile;
        if (!path?.trim()) {
            fb.ShowPopupMessage('No file path stored. Use "Load themes from JSON file…" first.', MeterConstants.SCRIPT_NAME);
            return;
        }
        const result = this.main.themes.loadFromFile(path);
        if (result.ok) {
            if (this.main.themes.themeMap.has(this.main.properties.values.theme)) {
                this.main.applyThemeAndSettings(this.main.properties.values.theme);
            } else {
                this.main.invalidateCaches({ geometry: true, spectrum: true, background: true, effect: true, foreground: true });
                this.main.invalidate();
            }
            fb.ShowPopupMessage(result.summary || (`Reloaded ${result.count} theme(s).`), MeterConstants.SCRIPT_NAME);
        } else {
            fb.ShowPopupMessage(`Failed to reload:\n\n${result.error || 'Unknown error'}`, MeterConstants.SCRIPT_NAME);
        }
    }

    #doSaveThemes(which) {
        const label = (which === '*') ? 'Export All Themes' : 'Save Custom Themes';
        const def   = (which === '*') ? 'lcd_all_themes.json' : 'lcd_custom_themes.json';
        const path  = this.#promptForSavePath(label, def);
        if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN || !path) return;
        const result = this.main.themes.saveToFile(path, which);
        if (result.ok) {
            if (which !== '*') this.main.properties.set('customThemeFile', path, true);
            fb.ShowPopupMessage(`Saved ${result.count} theme(s) to:\n${path}`, MeterConstants.SCRIPT_NAME);
        } else {
            fb.ShowPopupMessage(`Save failed:\n\n${result.error || 'Unknown error'}`, MeterConstants.SCRIPT_NAME);
        }
    }

    #doExportTemplate() {
        const path = this.#promptForSavePath('Export Built-in Theme Template', 'lcd_theme_template.json');
        if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN || !path) return;
        const result = this.main.themes.exportTemplate(path);
        if (result.ok) {
            fb.ShowPopupMessage(`Template exported (${result.count} themes) to:\n${path}`, MeterConstants.SCRIPT_NAME);
        } else {
            fb.ShowPopupMessage(`Export failed:\n\n${result.error || 'Unknown error'}`, MeterConstants.SCRIPT_NAME);
        }
    }

    show(x, y, mask) {
        if (panelState !== MeterConstants.LIFECYCLE.LIVE) return false;
        if (mask & 4) return false;

        if (this.main.opacitySliderTarget) {
            this.main.opacitySliderTarget = null;
            this.main.invalidate();
        }
        this.#ensureDraftSeeded();

        const names      = this.main.themes.names();
        const props      = this.main.properties.values;
        const isSpectrum = props.displayMode === 'Spectrum Analyzer';
        const hasFile    = Boolean(props.customThemeFile && props.customThemeFile.trim() !== '');
        const hasCustom  = this.main.themes.customThemes.length > 0;
        const crtScanActive = Boolean(props.crtMode && props.crtScanlines !== false);
        const pct        = (v) => `${Math.round((v / 255) * 100)}%`;

        const labels = {
            Glow:        'LCD Glow',
            Phosphor:    'Phosphor Mask',
            Scanlines:   'Scanlines',
            Reflection:  'LCD Reflection',
            OnSegments:  'On Segments',
            OffSegments: 'Off Segments'
        };

        const menu = new MenuBuilder();

        // 1. Colours (Themes) (Top-Level Quick Access)
        menu.addSubMenu('Colours (Themes)', (themeMenu) => {
            themeMenu.addItem('Sync Theme', () => {
                const nextSync = !props.syncTheme;
                this.main.properties.set('syncTheme', nextSync);
                if (nextSync) {
                    try { window.NotifyOthers('LcdThemeSync', props.theme); } catch {}
                }
            }, { checked: props.syncTheme });
            themeMenu.addSeparator();

            names.forEach((name, i) => {
                if (i === 8 || i === 20) themeMenu.addSeparator();
                const isCustom = this.main.themes.themeMap.get(name)?.custom;
                themeMenu.addItem(`${name}${isCustom ? '  [custom]' : ''}`, () => {
                    this.main.themes.clearPreview();
                    this.main.applyThemeAndSettings(name);
                    if (this.main.properties.values.syncTheme) {
                        try { window.NotifyOthers('LcdThemeSync', name); } catch {}
                    }
                }, { radio: props.theme === name });
            });

            themeMenu.addSeparator();
            themeMenu.addSubMenu('Custom Theme JSON', (themeCustomMenu) => {
                const themeShort = this.#shortPath(props.customThemeFile);
                themeCustomMenu.addItem('Load themes from JSON file\u2026', () => this.#doLoadThemeFile());
                themeCustomMenu.addItem(`Reload from last file${hasFile ? `  (${themeShort})` : ''}`, () => this.#doReloadThemeFile(), { disabled: !hasFile });
                themeCustomMenu.addSeparator();
                themeCustomMenu.addItem('Save custom themes to JSON\u2026', () => this.#doSaveThemes(null), { disabled: !hasCustom });
                themeCustomMenu.addItem('Export all themes to JSON\u2026', () => this.#doSaveThemes('*'));
                themeCustomMenu.addItem('Export template (all built-ins)\u2026', () => this.#doExportTemplate());
                themeCustomMenu.addSeparator();
                themeCustomMenu.addItem(`Set Default Save Path\u2026${hasFile ? `  (${themeShort})` : ''}`, () => this.#doSetDefaultSavePath());
            });

            themeMenu.addSubMenu('Theme Creator', (creatorMenu) => {
                const draftName = this.main.themes.draftTheme.name;
                const steps = [
                    ['1. Set Background Color\u2026',         'Background',         'background'],
                    ['2. Set Inactive Segment Color\u2026',   'Inactive Segment',   'inactive'],
                    ['3. Set Active Segment Color\u2026',     'Active Segment',     'active'],
                    ['4. Set Text / Scale Color\u2026',       'Text / Scale',       'text'],
                    ['5. Set Warning / Overload Color\u2026', 'Warning / Overload', 'warning'],
                    ['6. Set Peak Marker Color\u2026',        'Peak Marker',        'peak'],
                    ['7. Set Sub-Peak Zone Color\u2026',      'Sub-Peak Zone',      'subPeak']
                ];
                for (const [menuLabel, pickerLabel, key] of steps) {
                    creatorMenu.addItem(menuLabel, () => this.#doColorPicker(pickerLabel, key));
                }
                creatorMenu.addSeparator();
                creatorMenu.addItem(`Save as Custom Theme\u2026  (draft: "${draftName}")`, () => this.#doFinalizeTheme());
                creatorMenu.addSeparator();

                creatorMenu.addSubMenu('Remove Custom Theme\u2026', (removeThemeMenu) => {
                    const customs = this.main.themes.customThemes;
                    if (customs.length) {
                        for (const ct of customs) {
                            removeThemeMenu.addItem(ct.name, () => this.#doRemoveCustomTheme(ct.name), { radio: ct.name === props.theme });
                        }
                    } else {
                        removeThemeMenu.addItem('No custom themes', null, { disabled: true });
                    }
                });
            });
        });

        // 2. View
        menu.addSubMenu('View', (viewMenu) => {
            viewMenu.addSubMenu('Display Mode', (displayModeMenu) => {
                for (const mode of MeterConstants.DISPLAY_MODE_OPTIONS) {
                    displayModeMenu.addItem(mode, () => {
                        this.main.properties.set('displayMode', mode);
                        this.main.properties.set('layout', mode === 'Peak Meter' ? 'Horizontal' : 'Vertical');
                        this.main.resetStateTrackers();
                        this.main.invalidateCaches({ geometry: true, spectrum: true, background: true, effect: true, foreground: true });
                        this.main.syncTimerForCurrentMode();
                        this.main.ensureTimer();
                    }, { radio: props.displayMode === mode });
                }
            });

            viewMenu.addSubMenu('Layout', (layoutMenu) => {
                for (const lay of MeterConstants.LAYOUT_OPTIONS) {
                    layoutMenu.addItem(lay, () => {
                        this.main.properties.set('layout', lay);
                        this.main.invalidateCaches({ geometry: true, spectrum: true, background: true, effect: true, foreground: true });
                    }, { radio: props.layout === lay });
                }
            });

            viewMenu.addSubMenu('Quality Preset', (qualityMenu) => {
                for (const q of MeterConstants.QUALITY_PRESET_OPTIONS) {
                    qualityMenu.addItem(q, () => {
                        this.main.properties.applyQualityPreset(q);
                        this.main.spectrumAnalyzer.setBarCount(this.main.properties.values.spectrumBars);
                        this.main.left.reset();
                        this.main.right.reset();
                        this.main.syncTimerForCurrentMode();
                        this.main.invalidateCaches({ geometry: true, spectrum: true, background: true, foreground: true, effect: true });
                    }, { radio: props.qualityPreset === q });
                }
            });

            viewMenu.addSeparator();

            viewMenu.addSubMenu('Spectrum Bars', (spectrumBarsMenu) => {
                for (const cnt of MeterConstants.SPECTRUM_BAR_COUNTS) {
                    spectrumBarsMenu.addItem(`${cnt} bars`, () => {
                        this.main.properties.set('spectrumBars', cnt);
                        this.main.spectrumAnalyzer.setBarCount(cnt);
                    }, { radio: props.spectrumBars === cnt, disabled: !isSpectrum });
                }
            }, !isSpectrum);

            viewMenu.addSubMenu('Segment Count', (segmentMenu) => {
                for (const seg of MeterConstants.SEGMENT_COUNTS) {
                    segmentMenu.addItem(String(seg), () => {
                        this.main.properties.set('segments', seg);
                        this.main.invalidateCaches({ geometry: true, background: true, foreground: true, spectrum: true });
                    }, { radio: props.segments === seg });
                }
            }, props.flatMode);

            viewMenu.addSubMenu('Over-Range Segments', (extraSegMenu) => {
                const extraLabels = ['None', '+1 dB', '+1 dB  \u2013  +2 dB', '+1 dB  \u2013  +2 dB  \u2013  +3 dB'];
                const curExtra = GdiUtils.clamp(props.extraSegments || 0, 0, 3);
                extraLabels.forEach((lbl, i) => {
                    extraSegMenu.addItem(lbl, () => {
                        this.main.properties.set('extraSegments', i);
                        this.main.invalidateCaches({ geometry: true, background: true, foreground: true });
                        this.main.left.reset();
                        this.main.right.reset();
                    }, { radio: curExtra === i, disabled: isSpectrum });
                });
            }, props.flatMode || isSpectrum);

            viewMenu.addSubMenu('Flat Mode', (flatModeMenu) => {
                flatModeMenu.addItem('Enable Flat Mode', () => {
                    const turningOn = !props.flatMode;
                    this.main.properties.set('flatMode', turningOn);
                    if (turningOn) {
                        this.main.properties.extraSegmentsPreFlat = props.extraSegments;
                        if (props.extraSegments !== 0) {
                            this.main.properties.set('extraSegments', 0);
                            this.main.left.reset();
                            this.main.right.reset();
                        }
                    } else {
                        const restore = this.main.properties.extraSegmentsPreFlat || 0;
                        if (restore !== 0) {
                            this.main.properties.set('extraSegments', restore);
                            this.main.left.reset();
                            this.main.right.reset();
                        }
                        this.main.properties.extraSegmentsPreFlat = 0;
                    }
                    this.main.invalidateCaches({ geometry: true, background: true, foreground: true, spectrum: true });
                }, { checked: props.flatMode });
                flatModeMenu.addSeparator();

                const gradStyles = [
                    'Solid Fill  (no gradient)',
                    'Gradient Fill  (LED strip)',
                    'Gradient Fill  (cross full)',
                    'Gradient Fill  (cross full variant)',
                    'Gradient Fill  (cross blend)',
                    'Gradient Fill  (full gradient)'
                ];
                const curGrad = GdiUtils.clamp(props.flatGradient, 0, MeterConstants.GRADIENT_STYLE_MAX);
                gradStyles.forEach((lbl, i) => {
                    flatModeMenu.addItem(lbl, () => {
                        this.main.properties.set('flatGradient', i);
                        this.main.invalidateCaches({ background: true, foreground: true, spectrum: true });
                    }, { radio: props.flatMode && curGrad === i, disabled: !props.flatMode });
                });
            });

            viewMenu.addSeparator();

            viewMenu.addSubMenu('Meter Mode', (modeMenu) => {
                for (const mm of MeterConstants.METER_MODE_OPTIONS) {
                    modeMenu.addItem(mm, () => this.main.properties.set('meterMode', mm), { radio: props.meterMode === mm });
                }
            }, isSpectrum);

            viewMenu.addSubMenu('Meter Range (0 dB ceiling)', (rangeMenu) => {
                for (const mr of MeterConstants.METER_RANGE_OPTIONS) {
                    rangeMenu.addItem(`${mr} dB to 0 dB`, () => {
                        this.main.properties.set('meterRange', mr);
                        this.main.properties.set('extraSegments', 0);
                        this.main.properties.extraSegmentsPreFlat = 0;
                        this.main.invalidateCaches({ geometry: true, background: true, foreground: true });
                        this.main.left.reset();
                        this.main.right.reset();
                    }, { radio: props.meterRange === mr });
                }
            }, isSpectrum);

            viewMenu.addSubMenu('Attack', (attackMenu) => {
                for (const spd of MeterConstants.SPEED_OPTIONS) {
                    attackMenu.addItem(spd, () => this.main.properties.set('attack', spd), { radio: props.attack === spd });
                }
            });

            viewMenu.addSubMenu('Release', (releaseMenu) => {
                for (const spd of MeterConstants.SPEED_OPTIONS) {
                    releaseMenu.addItem(spd, () => this.main.properties.set('release', spd), { radio: props.release === spd });
                }
            });

            viewMenu.addItem('Peak Hold', () => {
                this.main.properties.set('peakHold', !props.peakHold);
            }, { checked: props.peakHold });

            viewMenu.addItem(`Peak Hold Time\u2026  (${(props.peakHoldMs / 1000).toFixed(1)} s)`, () => {
                const value = GdiUtils.prompt(`Enter peak-hold time in milliseconds (${MeterConstants.PEAK_HOLD_MIN_MS}\u2013${MeterConstants.PEAK_HOLD_MAX_MS}):`, 'Peak Hold Time', String(props.peakHoldMs));
                if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN) return;
                if (value !== null && value.trim() !== '') {
                    const n = Number(value.trim());
                    if (Number.isFinite(n)) {
                        const ms = GdiUtils.clamp(Math.round(n), MeterConstants.PEAK_HOLD_MIN_MS, MeterConstants.PEAK_HOLD_MAX_MS);
                        this.main.properties.set('peakHoldMs', ms);
                    }
                }
            }, { disabled: isSpectrum });

            viewMenu.addSeparator();

            viewMenu.addItem('Show dB scale & L/R labels', () => {
                this.main.properties.set('showMarkers', !props.showMarkers);
                this.main.invalidateCaches({ geometry: true, background: true, effect: true });
            }, { checked: props.showMarkers, disabled: isSpectrum });
        });

        menu.addSeparator();

        // 3. Appearance
        menu.addSubMenu('Appearance', (appearanceMenu) => {
            appearanceMenu.addSubMenu('CRT Mode', (crtM) => {
                const curvPresets = [0, 25, 50, 75, 100];
                const bezPresets  = [6, 10, 16, 24];

                crtM.addItem('Enable CRT Mode\tCtrl+Shift+C', () => this.main.toggleCrtMode(), { checked: props.crtMode });
                crtM.addItem('Phosphor Bloom / Tube Glow', () => {
                    this.main.properties.set('crtGlow', !props.crtGlow);
                    this.main.applyCrtChange({ repaint: false });
                }, { checked: props.crtGlow, disabled: !props.crtMode });
                crtM.addItem(`Adjust Phosphor Bloom... (${props.crtGlowLevel}%)`, () => {
                    if (!props.crtMode || !props.crtGlow) {
                        const wasOff = !props.crtMode;
                        this.main.properties.set('crtMode', true);
                        this.main.properties.set('crtGlow', true);
                        this.main.applyCrtChange({
                            layoutChanged:  wasOff && (props.crtBezel | 0) >= 2,
                            paletteChanged: wasOff && (props.crtPhosphor | 0) > 0,
                            overlayChanged: wasOff,
                            repaint:        false
                        });
                    }
                    this.main.opacitySliderTarget = 'CrtGlowLevel';
                });
                crtM.addItem('Top Glass Sheen', () => {
                    this.main.properties.set('crtGlare', !props.crtGlare);
                    this.main.applyCrtChange({ repaint: false });
                }, { checked: props.crtGlare, disabled: !props.crtMode });
                crtM.addSeparator();

                crtM.addSubMenu('Phosphor Profile', (phM) => {
                    CrtOverlayEngine.PHOSPHORS.forEach((p, i) => {
                        phM.addItem(p.name, () => {
                            const wasOff = !props.crtMode;
                            const palChanged = (props.crtPhosphor !== i) || (wasOff && i > 0);
                            this.main.properties.set('crtPhosphor', i);
                            this.main.properties.set('crtMode', true);
                            this.main.applyCrtChange({
                                layoutChanged:  wasOff && (props.crtBezel | 0) >= 2,
                                paletteChanged: palChanged,
                                overlayChanged: wasOff,
                                repaint:        false
                            });
                        }, { radio: props.crtMode && props.crtPhosphor === i });
                    });
                });
                crtM.addSubMenu('Mask Type', (mkM) => {
                    CrtOverlayEngine.MASK_LABELS.forEach((lbl, i) => {
                        mkM.addItem(lbl, () => {
                            const wasOff = !props.crtMode;
                            this.main.properties.set('crtMaskType', i);
                            this.main.properties.set('crtMode', true);
                            this.main.applyCrtChange({
                                layoutChanged:  wasOff && (props.crtBezel | 0) >= 2,
                                paletteChanged: wasOff && (props.crtPhosphor | 0) > 0,
                                overlayChanged: wasOff,
                                repaint:        false
                            });
                        }, { radio: props.crtMode && props.crtMaskType === i });
                    });
                });
                crtM.addSubMenu('Scanlines', (slM) => {
                    slM.addItem('Off', () => {
                        const wasOff = !props.crtMode;
                        this.main.properties.set('crtScanlines', false);
                        this.main.properties.set('crtMode', true);
                        this.main.applyCrtChange({
                            layoutChanged:  wasOff && (props.crtBezel | 0) >= 2,
                            paletteChanged: wasOff && (props.crtPhosphor | 0) > 0,
                            overlayChanged: true,
                            repaint:        false
                        });
                    }, { radio: props.crtMode && !props.crtScanlines });
                    slM.addSeparator();
                    CrtOverlayEngine.SCANLINE_LABELS.forEach((lbl, i) => {
                        slM.addItem(lbl, () => {
                            const wasOff = !props.crtMode;
                            this.main.properties.set('crtScanlines', true);
                            this.main.properties.set('crtScanlineLevel', i);
                            this.main.properties.set('crtMode', true);
                            this.main.applyCrtChange({
                                layoutChanged:  wasOff && (props.crtBezel | 0) >= 2,
                                paletteChanged: wasOff && (props.crtPhosphor | 0) > 0,
                                overlayChanged: true,
                                repaint:        false
                            });
                        }, { radio: props.crtMode && props.crtScanlines && props.crtScanlineLevel === i });
                    });
                });
                crtM.addSubMenu('CRT Bezel', (bzM) => {
                    CrtOverlayEngine.BEZEL_LABELS.forEach((lbl, i) => {
                        bzM.addItem(lbl, () => {
                            const wasOff = !props.crtMode;
                            const oldInset = CrtOverlayEngine.getBezelInset(props);
                            this.main.properties.set('crtBezel', i);
                            this.main.properties.set('crtMode', true);
                            const newInset = CrtOverlayEngine.getBezelInset(this.main.properties.values);
                            this.main.applyCrtChange({
                                layoutChanged:  oldInset !== newInset,
                                paletteChanged: wasOff && (props.crtPhosphor | 0) > 0,
                                overlayChanged: wasOff,
                                repaint:        false
                            });
                        }, { radio: props.crtMode && props.crtBezel === i });
                    });
                    bzM.addSeparator();
                    bzM.addItem(`Adjust Bezel Size... (${props.crtBezelSize}px)`, () => {
                        if (!props.crtMode) {
                            this.main.properties.set('crtMode', true);
                            this.main.applyCrtChange({
                                layoutChanged:  (props.crtBezel | 0) >= 2,
                                paletteChanged: (props.crtPhosphor | 0) > 0,
                                overlayChanged: true,
                                repaint:        false
                            });
                        }
                        this.main.opacitySliderTarget = 'CrtBezelSize';
                    }, { radio: props.crtMode && props.crtBezel >= 2 && !bezPresets.includes(props.crtBezelSize), disabled: props.crtBezel < 2 });
                    bzM.addSeparator();
                    bezPresets.forEach((px) => {
                        bzM.addItem(`${px}px`, () => {
                            const wasOff = !props.crtMode;
                            this.main.properties.set('crtBezelSize', px);
                            this.main.properties.set('crtMode', true);
                            this.main.applyCrtChange({
                                layoutChanged:  true,
                                paletteChanged: wasOff && (props.crtPhosphor | 0) > 0,
                                overlayChanged: wasOff,
                                repaint:        false
                            });
                        }, { radio: props.crtMode && props.crtBezel >= 2 && props.crtBezelSize === px, disabled: props.crtBezel < 2 });
                    });
                });
                crtM.addSubMenu('Screen Curvature', (cvM) => {
                    cvM.addItem(`Adjust Curvature... (${props.crtCurvature}%)`, () => {
                        if (!props.crtMode) {
                            this.main.properties.set('crtMode', true);
                            this.main.applyCrtChange({
                                layoutChanged:  (props.crtBezel | 0) >= 2,
                                paletteChanged: (props.crtPhosphor | 0) > 0,
                                overlayChanged: true,
                                repaint:        false
                            });
                        }
                        this.main.opacitySliderTarget = 'CrtCurvature';
                    }, { radio: props.crtMode && !curvPresets.includes(props.crtCurvature) });
                    cvM.addSeparator();
                    [
                        ['0% (Flat)',       0],
                        ['25% (Subtle)',   25],
                        ['50% (Classic)',  50],
                        ['75% (Deep)',     75],
                        ['100% (Arcade)', 100]
                    ].forEach(([lbl, pctVal]) => {
                        cvM.addItem(lbl, () => {
                            const wasOff = !props.crtMode;
                            this.main.properties.set('crtCurvature', pctVal);
                            this.main.properties.set('crtMode', true);
                            this.main.applyCrtChange({
                                layoutChanged:  wasOff && (props.crtBezel | 0) >= 2,
                                paletteChanged: wasOff && (props.crtPhosphor | 0) > 0,
                                overlayChanged: wasOff,
                                repaint:        false
                            });
                        }, { radio: props.crtMode && props.crtCurvature === pctVal });
                    });
                });
                crtM.addSubMenu('Vignette', (vgM) => {
                    CrtOverlayEngine.VIGNETTE_LABELS.forEach((lbl, i) => {
                        vgM.addItem(lbl, () => {
                            const wasOff = !props.crtMode;
                            this.main.properties.set('crtVignette', i);
                            this.main.properties.set('crtMode', true);
                            this.main.applyCrtChange({
                                layoutChanged:  wasOff && (props.crtBezel | 0) >= 2,
                                paletteChanged: wasOff && (props.crtPhosphor | 0) > 0,
                                overlayChanged: wasOff,
                                repaint:        false
                            });
                        }, { radio: props.crtMode && props.crtVignette === i });
                    });
                });
            });

            appearanceMenu.addSubMenu('Overlays & FX', (overlaySettingsMenu) => {
                MeterConstants.OPACITY_SLIDER_TARGETS.slice(0, 4).forEach((target, i) => {
                    const toggleKey = MeterConstants.OPACITY_TOGGLE_KEYS[target];
                    const opacity = props[MeterConstants.OPACITY_VALUE_KEYS[target]];
                    const isSuppressed = (target === 'Scanlines' && crtScanActive) || (target === 'Phosphor' && props.crtMode);
                    if (i > 0) overlaySettingsMenu.addSeparator();
                    if (toggleKey) {
                        overlaySettingsMenu.addItem(labels[target], () => {
                            this.main.properties.set(toggleKey, !props[toggleKey]);
                            if (target === 'Phosphor' || target === 'Scanlines' || target === 'Reflection') {
                                this.main.invalidateCaches({ effect: true });
                            }
                        }, { checked: props[toggleKey] && !isSuppressed, disabled: isSuppressed });
                    }
                    overlaySettingsMenu.addItem(`Adjust ${labels[target]} Opacity...  (${pct(opacity)})`, () => {
                        this.main.opacitySliderTarget = target;
                    }, { disabled: isSuppressed });
                });

                overlaySettingsMenu.addSeparator();
                for (let idx = 4; idx < MeterConstants.OPACITY_SLIDER_TARGETS.length; idx++) {
                    const target = MeterConstants.OPACITY_SLIDER_TARGETS[idx];
                    const opacity = props[MeterConstants.OPACITY_VALUE_KEYS[target]];
                    overlaySettingsMenu.addItem(`Adjust ${labels[target]} Opacity...  (${pct(opacity)})`, () => {
                        this.main.opacitySliderTarget = target;
                    });
                }
            });

            appearanceMenu.addSubMenu('Frame / Padding', (frameMenu) => {
                frameMenu.addSubMenu('Procedural Bezel', (procM) => {
                    ProceduralBezelEngine.PRESET_NAMES.forEach((name, i) => {
                        if (i === 1 || i === 5 || i === 10 || i === 14) procM.addSeparator();
                        procM.addItem(name, () => {
                            this.main.properties.set('procBezelMode', i);
                            this.main.procBezel.invalidate();
                            this.main.crtEngine.invalidate();
                            this.main.invalidateCaches({ geometry: true, spectrum: true, background: true, foreground: true, effect: true });
                        }, { radio: props.procBezelMode === i });
                    });

                    procM.addSeparator();
                    procM.addSubMenu('Frame Colour', (fColM) => {
                        ProceduralBezelEngine.FRAME_COLORS.forEach((fc, i) => {
                            if (i === 1) fColM.addSeparator();
                            fColM.addItem(fc.name, () => {
                                this.main.properties.set('procBezelColorMode', i);
                                this.main.procBezel.invalidate();
                            }, { radio: props.procBezelColorMode === i });
                        });
                        fColM.addSeparator();
                        fColM.addItem('Custom Frame Colour...', () => {
                            const prev = props.procBezelFrameColor >>> 0;
                            let c;
                            try { c = utils.ColourPicker(window.ID, prev); } catch { return; }
                            if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN) return;
                            if (c !== null && c !== undefined && c !== -1) {
                                const next = (c | 0xFF000000) >>> 0;
                                this.main.properties.set('procBezelFrameColor', next);
                                this.main.properties.set('procBezelColorMode', ProceduralBezelEngine.FRAME_COLORS.length);
                                this.main.procBezel.invalidate();
                            }
                        }, { radio: props.procBezelColorMode === ProceduralBezelEngine.FRAME_COLORS.length });
                    }, props.procBezelMode === 0);

                    procM.addSubMenu('Accent / Pinstripe Colour', (aColM) => {
                        aColM.addItem('Sync with Active Theme / CRT', () => {
                            this.main.properties.set('procBezelAccentSync', !props.procBezelAccentSync);
                            this.main.procBezel.invalidate();
                        }, { checked: props.procBezelAccentSync });
                        aColM.addSeparator();
                        ProceduralBezelEngine.ACCENT_COLORS.forEach((ac) => {
                            aColM.addItem(ac.name, () => {
                                this.main.properties.set('procBezelColor', ac.color);
                                this.main.properties.set('procBezelAccentSync', false);
                                this.main.procBezel.invalidate();
                            }, { radio: !props.procBezelAccentSync && (props.procBezelColor >>> 0) === (ac.color >>> 0), disabled: props.procBezelAccentSync });
                        });
                        aColM.addSeparator();
                        aColM.addItem('Custom Accent Colour...', () => {
                            const prev = props.procBezelColor >>> 0;
                            let c;
                            try { c = utils.ColourPicker(window.ID, prev); } catch { return; }
                            if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN) return;
                            if (c !== null && c !== undefined && c !== -1) {
                                const next = (c | 0xFF000000) >>> 0;
                                this.main.properties.set('procBezelColor', next);
                                this.main.properties.set('procBezelAccentSync', false);
                                this.main.procBezel.invalidate();
                            }
                        }, {
                            radio: !props.procBezelAccentSync && !ProceduralBezelEngine.ACCENT_COLORS.some(ac => (ac.color >>> 0) === (props.procBezelColor >>> 0)),
                            disabled: props.procBezelAccentSync
                        });
                    }, props.procBezelMode === 0);

                    procM.addSeparator();
                    procM.addItem('Uniform Colour (No Specular)', () => {
                        this.main.properties.set('procBezelUniform', !props.procBezelUniform);
                        this.main.procBezel.invalidate();
                    }, { checked: props.procBezelUniform, disabled: props.procBezelMode === 0 });
                    procM.addItem(`Frame Thickness... (${props.procBezelSize}px)`, () => {
                        this.main.opacitySliderTarget = 'ProcBezelSize';
                    }, { disabled: props.procBezelMode === 0 });
                });

                frameMenu.addSubMenu('Bezel / Overlay', (bezelMenu) => {
                    const bezelFolder = String(props.bezelFolder || '');
                    const bezelNames = this.main.listBezelNames();
                    const hasBezelFolder = Boolean(bezelFolder && bezelFolder.trim() !== '');
                    const curFileClean = GdiUtils.stripKnownExt(props.bezelFile || '', MeterConstants.BEZEL_EXTS).toLowerCase();
                    const bezelActive = Boolean(props.bezelEnabled && curFileClean);
                    const currentIdx = bezelActive
                        ? bezelNames.findIndex(n => GdiUtils.stripKnownExt(n, MeterConstants.BEZEL_EXTS).toLowerCase() === curFileClean)
                        : -1;

                    bezelMenu.addItem('Enable Bezel / Overlay', () => {
                        this.main.properties.set('bezelEnabled', !props.bezelEnabled);
                        if (this.main.properties.values.bezelEnabled && !this.main.properties.values.bezelFile && bezelNames.length > 0) {
                            this.main.properties.set('bezelFile', bezelNames[0]);
                        }
                        this.main.loadBezel(true);
                    }, { checked: bezelActive });
                    bezelMenu.addSeparator();

                    bezelMenu.addItem('None (No Bezel)', () => {
                        this.main.properties.set('bezelEnabled', false);
                        this.main.properties.set('bezelFile', '');
                        this.main.loadBezel();
                    }, { radio: !bezelActive });

                    bezelNames.forEach((name, i) => {
                        bezelMenu.addItem(name, () => {
                            this.main.properties.set('bezelEnabled', true);
                            this.main.properties.set('bezelFile', name);
                            this.main.loadBezel(true);
                        }, { radio: currentIdx === i });
                    });

                    bezelMenu.addSeparator();
                    const bezelShort = this.#shortPath(bezelFolder);
                    bezelMenu.addItem(`Set Bezel Folder\u2026${hasBezelFolder ? `  (${bezelShort})` : ''}`, () => {
                        const path = GdiUtils.prompt('Enter folder path containing bezel images:', 'Set Bezel Folder', this.main.properties.values.bezelFolder || 'profile\\skins\\overlay');
                        if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN) return;
                        if (path !== null) {
                            const cleaned = GdiUtils.sanitizePath(path);
                            const resolved = GdiUtils.resolveProfilePath(cleaned);
                            if (resolved && utils.IsDirectory(resolved)) {
                                this.main.properties.set('bezelFolder', cleaned, true);
                                this.main.invalidateBezelCache();
                                this.main.properties.set('bezelEnabled', false, true);
                                this.main.properties.set('bezelFile', '', true);
                                this.main.loadBezel();
                            } else if (cleaned) {
                                this.main.showNotify('Bezel folder not found');
                            }
                        }
                    });
                    bezelMenu.addItem('Reload Bezel List', () => {
                        this.main.invalidateBezelCache();
                        this.main.getBezelImages(true);
                        this.main.loadBezel(true);
                    });
                });

                frameMenu.addSubMenu('Border', (borderMenu) => {
                    borderMenu.addItem(`Set Marker Border Size\u2026  (${props.markerBorderSize}px)`, () => {
                        this.main.opacitySliderTarget = 'MarkerBorderSize';
                    }, { disabled: isSpectrum });
                });

                frameMenu.addSubMenu('Padding', (padMenu) => {
                    padMenu.addItem(`Set Panel Padding\u2026  (${props.panelPad}px)`, () => {
                        this.main.opacitySliderTarget = 'PanelPad';
                    });
                    padMenu.addSeparator();
                    padMenu.addItem(`Left Padding\u2026  (${props.padLeft}px)`,   () => { this.main.opacitySliderTarget = 'PadLeft'; });
                    padMenu.addItem(`Right Padding\u2026  (${props.padRight}px)`, () => { this.main.opacitySliderTarget = 'PadRight'; });
                    padMenu.addItem(`Top Padding\u2026  (${props.padTop}px)`,     () => { this.main.opacitySliderTarget = 'PadTop'; });
                    padMenu.addItem(`Bottom Padding\u2026  (${props.padBottom}px)`,() => { this.main.opacitySliderTarget = 'PadBottom'; });
                });
            });
        });

        menu.addSeparator();

        // 4. Maintenance
        menu.addSubMenu('Maintenance', (maintMenu) => {
            maintMenu.addItem('Performance Monitor', () => {
                this.main.properties.set('profiler', !props.profiler);
                this.main.performance.setEnabled(this.main.properties.values.profiler);
            }, { checked: props.profiler });

            maintMenu.addItem('About / Status\u2026', () => {
                const mode = props.displayMode === 'Spectrum Analyzer' ? 'Spectrum Analyzer' : `${props.meterMode} Peak Meter`;
                const audio = HAS_AUDIO_CHUNK ? 'Available (SMP x64)' : 'Unavailable \u2014 requires fb.GetAudioChunk.';
                fb.ShowPopupMessage(
                    `${MeterConstants.SCRIPT_NAME} v${MeterConstants.VERSION}\n\n` +
                    `Audio capture: ${audio}\n` +
                    `Display mode: ${mode}\n` +
                    `Quality preset: ${props.qualityPreset}\n` +
                    `Meter range: ${props.meterRange} dB to 0 dB\n` +
                    `Peak hold: ${(props.peakHoldMs / 1000).toFixed(1)} s\n` +
                    `Panel size: ${this.main.width} \u00D7 ${this.main.height} px (DPI: ${SYSTEM_DPI})\n` +
                    `Theme: ${props.theme}`,
                    MeterConstants.SCRIPT_NAME
                );
            });

            maintMenu.addSeparator();
            maintMenu.addItem('Reset Visual Settings to Defaults', () => {
                this.main.properties.resetVisuals();
                this.main.properties.lastFinalizedTheme = this.main.properties.values.theme;
                this.main.properties.extraSegmentsPreFlat = 0;
                this.main.opacitySliderTarget = null;
                this.main.themes.clearPreview();
                this.main.themes.draftBaseTheme = null;
                this.main.crtEngine.invalidate();
                this.main.procBezel.invalidate();
                this.main.loadBezel();
                this.main.performance.setEnabled(this.main.properties.values.profiler);
                this.main.spectrumAnalyzer.setBarCount(this.main.properties.values.spectrumBars);
                this.main.spectrumAnalyzer.setFftSize(MeterConstants.SPECTRUM_FFT_SIZE);
                this.main.syncTimerForCurrentMode();
                this.main.invalidateCaches({ geometry: true, spectrum: true, background: true, effect: true, foreground: true });
                this.main.left.reset();
                this.main.right.reset();
                this.main.resetStateTrackers();
            });

            maintMenu.addItem('Factory Reset (All Settings & Themes)...', () => {
                const confirm = GdiUtils.prompt('Type YES to perform a full factory reset (resets all themes, overlays, and paths):', 'Confirm Factory Reset', '');
                if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN) return;
                if (confirm?.trim().toUpperCase() === 'YES') {
                    this.main.themes.clearCustomThemes();
                    this.main.properties.resetAll();
                    this.main.properties.lastFinalizedTheme = this.main.properties.values.theme;
                    this.main.properties.extraSegmentsPreFlat = 0;
                    this.main.opacitySliderTarget = null;
                    this.main.themes.clearPreview();
                    this.main.themes.draftBaseTheme = null;
                    this.main.crtEngine.invalidate();
                    this.main.procBezel.invalidate();
                    this.main.invalidateBezelCache();
                    this.main.loadBezel();
                    this.main.performance.setEnabled(this.main.properties.values.profiler);
                    this.main.spectrumAnalyzer.setBarCount(this.main.properties.values.spectrumBars);
                    this.main.spectrumAnalyzer.setFftSize(MeterConstants.SPECTRUM_FFT_SIZE);
                    this.main.syncTimerForCurrentMode();
                    this.main.invalidateCaches({ geometry: true, spectrum: true, background: true, effect: true, foreground: true });
                    this.main.left.reset();
                    this.main.right.reset();
                    this.main.resetStateTrackers();
                }
            });
        });

        const selected = menu.track(x, y);
        if (panelState !== MeterConstants.LIFECYCLE.LIVE) return true;
        if (selected > 0) this.main.invalidate();
        return true;
    }
}

// ============================================================================================
// 14. MAIN CONTROLLER & DIRTY-RECT DISPATCH
// ============================================================================================
class LCDPeakMeter {
    properties;
    themes;
    audio;
    left;
    right;
    geometry;
    segments;
    glow;
    phosphor;
    scanlines;
    reflection;
    scale;
    labels;
    effectCache;
    meterBgCache;
    spectrumGeometry;
    spectrumAnalyzer;
    spectrumRenderer;
    spectrumBgCache;
    crtEngine;
    procBezel;
    performance;
    menu;

    width;
    height;
    #lastSizeW = 0;
    #lastSizeH = 0;
    masterTimer = null;
    #activeTimerMs = MeterConstants.MASTER_TIMER_MS;
    opacitySliderTarget = null;
    opacityAccessors = {};

    #lastLeftLit = -1; #lastRightLit = -1;
    #lastLeftPeakSeg = -1; #lastRightPeakSeg = -1;
    #lastLeftHasPeak = false; #lastRightHasPeak = false;
    #lastClipActive = false;

    #bezelImageCache = null;
    #bezelCacheFolder = null;
    bezelBmp = null;
    bezelVersion = 0;

    #effectiveThemeKey = '';
    #effectiveTheme = null;
    #effBase = null;
    #effPhosphor = -1;
    #effBg = -1;
    #effText = -1;
    #lastTickNow = Date.now();
    
    #activeArea = { x: 0, y: 0, w: 0, h: 0 };
    isFocused = false;
    #notifyText = '';
    #notifyTimer = null;
    #resizeRepaintTimer = null;

    #lastSpectrumTick = Date.now();

    constructor() {
        panelState = MeterConstants.LIFECYCLE.INIT;
        this.properties = new PropertyManager();
        this.themes = new ThemeManager();

        const persistedFile = this.properties.values.customThemeFile;
        const customThemeFile = persistedFile?.trim() ? persistedFile : 'profile\\lcd_custom_themes.json';
        this.properties.set('customThemeFile', customThemeFile, true);

        try {
            this.themes.loadFromFile(customThemeFile);
        } catch {}

        if (this.properties.values.theme === '~Preview') {
            const fallback = this.properties.lastFinalizedTheme;
            this.themes.clearPreview();
            this.properties.setTheme(fallback && this.themes.themeMap.has(fallback) ? fallback : 'Pioneer Amber', this.themes);
        }

        if (!this.themes.names().includes(this.properties.values.theme)) {
            this.properties.setTheme('Pioneer Amber', this.themes);
        }

        this.audio = new AudioEngine();
        this.left = new MeterChannel();
        this.right = new MeterChannel();
        this.geometry = new GeometryCache();
        this.segments = new SegmentRenderer();
        this.glow = new GlowRenderer();
        this.phosphor = new PhosphorRenderer();
        this.scanlines = new ScanlineRenderer();
        this.reflection = new ReflectionRenderer();
        this.scale = new ScaleRenderer();
        this.labels = new LabelRenderer();
        this.effectCache = new EffectLayerCache();
        this.meterBgCache = new MeterBackgroundCache();
        this.spectrumGeometry = new SpectrumGeometryCache();
        this.spectrumAnalyzer = new SpectrumAnalyzer();
        this.spectrumRenderer = new SpectrumRenderer();
        this.spectrumBgCache = new SpectrumBackgroundCache();
        this.crtEngine = new CrtOverlayEngine();
        this.procBezel = new ProceduralBezelEngine();
        this.performance = new PerformanceMonitor();
        this.performance.setEnabled(this.properties.values.profiler);
        this.spectrumAnalyzer.setBarCount(this.properties.values.spectrumBars);
        this.menu = new MenuManager(this);
        this.width = window.Width;
        this.height = window.Height;

        MeterConstants.OPACITY_SLIDER_TARGETS.forEach((target) => {
            const key = MeterConstants.OPACITY_VALUE_KEYS[target];
            this.opacityAccessors[target] = {
                label: target,
                min: 0,
                max: 255,
                unit: '',
                step: MeterConstants.OPACITY_STEP,
                get: () => this.properties.values[key],
                set: (v) => this.properties.set(key, GdiUtils.clamp(Math.round(v), 0, 255)),
                onChanged: () => {
                    if (target === 'OffSegments' || target === 'OnSegments') {
                        this.invalidateCaches({ background: true, foreground: true, spectrum: true });
                    } else if (target === 'Phosphor' || target === 'Scanlines' || target === 'Reflection') {
                        this.invalidateCaches({ effect: true });
                    }
                }
            };
        });

        [
            ['MarkerBorderSize', 'Marker Border Size', 'markerBorderSize', MARKER_AREA_LOGICAL_MIN, MARKER_AREA_LOGICAL_MAX, 1,   'px', 'geom'],
            ['PanelPad',         'Panel Padding',      'panelPad',         PANEL_PAD_LOGICAL_MIN,   PANEL_PAD_LOGICAL_MAX,   1,   'px', 'geom'],
            ['PadLeft',          'Left Padding',       'padLeft',          0,                       SIDE_PAD_LOGICAL_MAX,    1,   'px', 'geom'],
            ['PadRight',         'Right Padding',      'padRight',         0,                       SIDE_PAD_LOGICAL_MAX,    1,   'px', 'geom'],
            ['PadTop',           'Top Padding',        'padTop',           0,                       SIDE_PAD_LOGICAL_MAX,    1,   'px', 'geom'],
            ['PadBottom',        'Bottom Padding',     'padBottom',        0,                       SIDE_PAD_LOGICAL_MAX,    1,   'px', 'geom'],
            ['CrtBezelSize',     'CRT Bezel Size',     'crtBezelSize',     4,                       40,                      1,   'px', 'crt'],
            ['CrtCurvature',     'CRT Curvature',      'crtCurvature',     0,                       100,                     5,   '%',  'crtCurv'],
            ['CrtGlowLevel',     'Phosphor Bloom',     'crtGlowLevel',     0,                       100,                     5,   '%',  'crtBloom'],
            ['ProcBezelSize',    'Bezel Thickness',    'procBezelSize',    4,                       40,                      1,   'px', 'proc']
        ].forEach(([target, label, key, min, max, step, unit, kind]) => {
            this.opacityAccessors[target] = {
                label,
                min,
                max,
                unit,
                step,
                get: () => this.properties.values[key],
                set: (v) => this.properties.set(key, GdiUtils.clamp(Math.round(v), min, max)),
                onChanged: () => {
                    if (kind === 'crt' || kind === 'proc') {
                        if (kind === 'crt') this.crtEngine.invalidate();
                        else { this.procBezel.invalidate(); this.crtEngine.invalidate(); }
                        this.invalidateCaches({ geometry: true, spectrum: true, background: true, foreground: true, effect: true });
                    } else if (kind === 'crtCurv' || kind === 'crtBloom') {
                        this.crtEngine.invalidate();
                    } else {
                        this.invalidateCaches({ geometry: true, spectrum: true, background: true, foreground: true, effect: true });
                    }
                }
            };
        });

        this.loadBezel(false);
    }

    applyThemeAndSettings(themeName) {
        const theme = this.themes.get(themeName);
        this.properties.setTheme(themeName, this.themes);

        if (theme?.settings && typeof theme.settings === 'object') {
            for (const f of SettingsSchema.FIELDS) {
                if (f.key === 'theme' || f.key === 'customThemeFile') continue;
                if (theme.settings[f.key] !== undefined) {
                    this.properties.set(f.key, theme.settings[f.key]);
                }
            }
            this.spectrumAnalyzer.setBarCount(this.properties.values.spectrumBars);
            this.loadBezel(false);
            this.performance.setEnabled(this.properties.values.profiler);
            this.properties.extraSegmentsPreFlat = this.properties.values.flatMode ? 0 : this.properties.values.extraSegments;
            this.left.reset();
            this.right.reset();
            this.resetStateTrackers();
            this.syncTimerForCurrentMode();
        }

        this.#effectiveThemeKey = '';
        this.crtEngine.invalidate();
        this.procBezel.invalidate();
        this.invalidateCaches({ geometry: true, spectrum: true, background: true, foreground: true, effect: true });
        this.invalidate();
    }

    applySyncedTheme(themeName) {
        if (!themeName || themeName === '~Preview') return;
        if (!this.properties.values.syncTheme) return;
        if (!this.themes.names().includes(themeName) || this.properties.values.theme === themeName) return;

        this.themes.clearPreview();
        this.properties.setTheme(themeName, this.themes);
        this.#effectiveThemeKey = '';
        if (this.properties.values.procBezelAccentSync) this.procBezel.invalidate();
        this.invalidateCaches({ geometry: true, background: true, effect: true, foreground: true, spectrum: true, repaint: true });
    }

    getEffectiveTheme() {
        const props = this.properties.values;
        const baseTheme = this.themes.get(props.theme);
        const crtPal = CrtOverlayEngine.getPhosphor(props);
        if (!crtPal) return baseTheme;

        if (this.#effectiveTheme && this.#effectiveThemeKey &&
            this.#effBase === baseTheme && this.#effPhosphor === props.crtPhosphor &&
            this.#effBg === crtPal.bg && this.#effText === crtPal.text) {
            return this.#effectiveTheme;
        }

        const key = `${baseTheme.name}|${props.crtPhosphor}|${crtPal.bg}|${crtPal.text}`;
        if (this.#effectiveThemeKey === key && this.#effectiveTheme) return this.#effectiveTheme;

        this.#effectiveThemeKey = key;
        this.#effBase = baseTheme;
        this.#effPhosphor = props.crtPhosphor;
        this.#effBg = crtPal.bg;
        this.#effText = crtPal.text;
        this.#effectiveTheme = {
            name:       `${baseTheme.name}|CRT${props.crtPhosphor}`,
            background: crtPal.bg,
            inactive:   GdiUtils.interpolateColour(crtPal.bg, crtPal.text, 0.22),
            active:     crtPal.text,
            text:       crtPal.text,
            warning:    GdiUtils.interpolateColour(crtPal.text, GdiUtils.colour(255, 255, 255), 0.45),
            peak:       crtPal.text,
            subPeak:    crtPal.text,
            custom:     baseTheme.custom
        };
        return this.#effectiveTheme;
    }

    getBezelInsets() {
        const props = this.properties.values;
        const crtIn = CrtOverlayEngine.getBezelInset(props);
        const proc  = ProceduralBezelEngine.getInsets(props);
        return {
            left:   crtIn + proc.left,
            right:  crtIn + proc.right,
            top:    crtIn + proc.top,
            bottom: crtIn + proc.bottom
        };
    }

    #resolveProcBezelAccent() {
        const props = this.properties.values;
        if (props.procBezelAccentSync) {
            return this.getEffectiveTheme().active;
        }
        return props.procBezelColor;
    }

    #getSpectrumTier() {
        const p = this.properties.values;
        const shortAxis = Math.min(this.width, this.height);
        let gateMs = shortAxis >= SPECTRUM_THROTTLE_FULL_PX ? MeterConstants.SPECTRUM_FPS_FULL_MS
                   : shortAxis >= SPECTRUM_THROTTLE_MEDIUM_PX ? MeterConstants.SPECTRUM_FPS_MEDIUM_MS
                   : MeterConstants.SPECTRUM_FPS_LOW_MS;
        let fftSize = shortAxis >= SPECTRUM_THROTTLE_FULL_PX ? MeterConstants.SPECTRUM_FFT_SIZE_FULL
                    : shortAxis >= SPECTRUM_THROTTLE_MEDIUM_PX ? MeterConstants.SPECTRUM_FFT_SIZE_MEDIUM
                    : MeterConstants.SPECTRUM_FFT_SIZE_LOW;
        if (p.qualityPreset === 'Low') {
            gateMs = 100;
            fftSize = MeterConstants.SPECTRUM_FFT_SIZE_LOW;
        } else if (p.qualityPreset === 'High') {
            gateMs = MeterConstants.SPECTRUM_FPS_FULL_MS;
            fftSize = MeterConstants.SPECTRUM_FFT_SIZE_FULL;
        }
        return { gateMs, fftSize };
    }

    syncTimerForCurrentMode() {
        const isSpec = this.properties.values.displayMode === 'Spectrum Analyzer';
        const targetMs = isSpec ? this.#getSpectrumTier().gateMs : MeterConstants.MASTER_TIMER_MS;
        this.#syncTimerInterval(targetMs);
    }

    #syncTimerInterval(targetMs) {
        if (targetMs === this.#activeTimerMs) return;
        this.#activeTimerMs = targetMs;
        this.performance.activeTimerMs = targetMs;
        if (this.masterTimer) {
            window.ClearInterval(this.masterTimer);
            this.masterTimer = null;
            if (window.IsVisible && window.Width > 0 && window.Height > 0 && panelState === MeterConstants.LIFECYCLE.LIVE) {
                this.masterTimer = window.SetInterval(() => this.engineTick(), this.#activeTimerMs);
            }
        }
    }

    isIdle() {
        if (HAS_AUDIO_CHUNK && fb.IsPlaying && !fb.IsPaused) return false;
        if (this.properties.values.displayMode === 'Spectrum Analyzer') {
            return !this.spectrumAnalyzer.isDirty && !this.spectrumAnalyzer.hasEnergy();
        }
        const now = Date.now();
        return this.audio.isSilent &&
            this.left.value <= 0.001 && this.right.value <= 0.001 &&
            this.left.peak <= 0.001 && this.right.peak <= 0.001 &&
            !this.left.isClipping(now) && !this.right.isClipping(now);
    }

    start() {
        if (this.masterTimer || !window.IsVisible || window.Width <= 0 || window.Height <= 0 || panelState !== MeterConstants.LIFECYCLE.LIVE) return;
        // Reset decay timestamps so held peaks don't collapse on the first tick after zero-idle pause
        const now = Date.now();
        this.audio.lastUpdate = now;
        this.left.lastPeakUpdate = now;
        this.right.lastPeakUpdate = now;
        this.#lastSpectrumTick = now;

        const isSpec = this.properties.values.displayMode === 'Spectrum Analyzer';
        this.#activeTimerMs = isSpec ? this.#getSpectrumTier().gateMs : MeterConstants.MASTER_TIMER_MS;
        this.performance.activeTimerMs = this.#activeTimerMs;
        this.masterTimer = window.SetInterval(() => this.engineTick(), this.#activeTimerMs);
    }

    stop() {
        if (this.masterTimer) {
            window.ClearInterval(this.masterTimer);
            this.masterTimer = null;
        }
    }

    ensureTimer(force = false) {
        if (!this.masterTimer && window.IsVisible && window.Width > 0 && window.Height > 0 && panelState === MeterConstants.LIFECYCLE.LIVE && (force || !this.isIdle())) {
            this.start();
        }
    }

    showNotify(text) {
        this.#notifyText = text;
        if (this.#notifyTimer) window.ClearTimeout(this.#notifyTimer);
        this.#notifyTimer = window.SetTimeout(() => {
            this.#notifyTimer = null;
            if (panelState !== MeterConstants.LIFECYCLE.LIVE) return;
            this.#notifyText = '';
            this.invalidate();
        }, 1500);
        this.invalidate();
    }

    clearNotifyTimer() {
        if (this.#notifyTimer) {
            window.ClearTimeout(this.#notifyTimer);
            this.#notifyTimer = null;
        }
        if (this.#resizeRepaintTimer) {
            window.ClearTimeout(this.#resizeRepaintTimer);
            this.#resizeRepaintTimer = null;
        }
    }

    clearNotifyText() {
        this.#notifyText = '';
    }

    // Zero-Idle Guard: Halts audio sampling, FFT, and animation ticks when hidden, 0x0, or fully decayed
    engineTick() {
        if (panelState !== MeterConstants.LIFECYCLE.LIVE) return;

        if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
            this.stop();
            return;
        }

        if (this.properties.values.displayMode === 'Spectrum Analyzer') {
            this.spectrumTick();
        } else {
            this.audioTick();
        }
    }

    audioTick() {
        if (this.#activeTimerMs !== MeterConstants.MASTER_TIMER_MS) {
            this.#syncTimerInterval(MeterConstants.MASTER_TIMER_MS);
        }

        const p = this.properties.values;
        const isPlaying = HAS_AUDIO_CHUNK && fb.IsPlaying && !fb.IsPaused;
        const now = Date.now();
        this.#lastTickNow = now;
        const isDecayed = this.audio.isSilent &&
            this.left.value <= 0.001 && this.right.value <= 0.001 &&
            this.left.peak <= 0.001 && this.right.peak <= 0.001 &&
            !this.left.isClipping(now) && !this.right.isClipping(now);

        if (!isPlaying && isDecayed) {
            if (this.#lastLeftLit !== 0 || this.#lastRightLit !== 0 || this.#lastLeftHasPeak || this.#lastRightHasPeak || this.#lastClipActive) {
                this.#lastLeftLit = 0; this.#lastRightLit = 0;
                this.#lastLeftPeakSeg = 0; this.#lastRightPeakSeg = 0;
                this.#lastLeftHasPeak = false; this.#lastRightHasPeak = false;
                this.#lastClipActive = false;
                this.invalidateMeterBars();
            }
            this.stop();
            return;
        }

        const tickStart = this.performance.beginTick();
        const attack = ballisticRate(p.attack, true), release = ballisticRate(p.release, false);
        const audioStart = this.performance.enabled ? Date.now() : 0;
        const maxDb  = p.extraSegments || 0;
        const levels = this.audio.update(attack, release, maxDb, p.meterRange, now);
        const audioMs = this.performance.enabled ? Math.max(0, Date.now() - audioStart) : 0;
        const mode = p.meterMode;
        const leftLevel = mode === 'Peak' ? levels.leftPeak : levels.leftRms;
        const rightLevel = mode === 'Peak' ? levels.rightPeak : levels.rightRms;
        const leftIndicator = mode === 'Peak + RMS' ? levels.leftPeak : leftLevel;
        const rightIndicator = mode === 'Peak + RMS' ? levels.rightPeak : rightLevel;
        this.left.update(leftLevel, leftIndicator, p.peakHold, now, maxDb, p.meterRange, p.peakHoldMs);
        this.right.update(rightLevel, rightIndicator, p.peakHold, now, maxDb, p.meterRange, p.peakHoldMs);
        
        const geomSegments = p.flatMode ? 1 : (p.segments + (p.extraSegments || 0));
        const geometry = this.geometry.get(this.width, this.height, p.layout, geomSegments, this.getEffectiveTheme(), p.markerBorderSize, p.extraSegments, p.showMarkers, p.panelPad, p.padLeft, p.padTop, p.padRight, p.padBottom, p.meterRange, this.getBezelInsets());
        const segmentCount = geometry.segmentCount, channel0 = geometry.channels[0], pixelSpan = geometry.vertical ? channel0.h : channel0.w;
        let leftLit, rightLit, leftPeakSeg, rightPeakSeg;

        if (p.flatMode) {
            leftLit = Math.round(this.left.value * pixelSpan);
            rightLit = Math.round(this.right.value * pixelSpan);
            leftPeakSeg = Math.round(this.left.peak * pixelSpan);
            rightPeakSeg = Math.round(this.right.peak * pixelSpan);
        } else {
            leftLit  = Math.min(Math.round(this.left.value  * segmentCount), segmentCount);
            rightLit = Math.min(Math.round(this.right.value * segmentCount), segmentCount);
            leftPeakSeg  = GdiUtils.clamp(Math.ceil(this.left.peak  * segmentCount) - 1, 0, segmentCount - 1);
            rightPeakSeg = GdiUtils.clamp(Math.ceil(this.right.peak * segmentCount) - 1, 0, segmentCount - 1);
        }

        const leftHasPeak = this.left.peak > 0.01;
        const rightHasPeak = this.right.peak > 0.01;
        const clipActive = this.left.isClipping(now) || this.right.isClipping(now);

        const changed = leftLit !== this.#lastLeftLit ||
                        rightLit !== this.#lastRightLit ||
                        leftPeakSeg !== this.#lastLeftPeakSeg ||
                        rightPeakSeg !== this.#lastRightPeakSeg ||
                        leftHasPeak !== this.#lastLeftHasPeak ||
                        rightHasPeak !== this.#lastRightHasPeak ||
                        clipActive !== this.#lastClipActive;

        this.#lastLeftLit = leftLit;
        this.#lastRightLit = rightLit;
        this.#lastLeftPeakSeg = leftPeakSeg;
        this.#lastRightPeakSeg = rightPeakSeg;
        this.#lastLeftHasPeak = leftHasPeak;
        this.#lastRightHasPeak = rightHasPeak;
        this.#lastClipActive = clipActive;

        if (changed) this.invalidateMeterBars();
        this.performance.endTick(tickStart, audioMs, 0);
    }

    spectrumTick() {
        const p = this.properties.values;
        const now = Date.now();
        this.#lastTickNow = now;
        const isPlaying = HAS_AUDIO_CHUNK && fb.IsPlaying && !fb.IsPaused;

        if (!isPlaying && !this.spectrumAnalyzer.isDirty && !this.spectrumAnalyzer.hasEnergy()) {
            this.stop();
            return;
        }

        const { gateMs, fftSize } = this.#getSpectrumTier();
        if (gateMs !== this.#activeTimerMs) {
            this.#syncTimerInterval(gateMs);
        }

        if (fftSize !== this.spectrumAnalyzer.fftN) this.spectrumAnalyzer.setFftSize(fftSize);
        const tickStart = this.performance.beginTick();
        const attack = ballisticRate(p.attack, true), release = ballisticRate(p.release, false);
        const elapsed = Math.min(Math.max((now - this.#lastSpectrumTick) / 1000, 0.001), 0.1);
        this.#lastSpectrumTick = now;
        if (this.spectrumAnalyzer.barCount !== p.spectrumBars) this.spectrumAnalyzer.setBarCount(p.spectrumBars);
        const fftStart = this.performance.enabled ? Date.now() : 0;
        this.spectrumAnalyzer.update(attack, release, elapsed, now);
        const fftMs = this.performance.enabled ? Math.max(0, Date.now() - fftStart) : 0;
        if (this.performance.enabled) { this.performance.spectrumTierMs = gateMs; this.performance.spectrumFftSize = fftSize; }
        if (this.spectrumAnalyzer.isDirty) {
            this.invalidateMeterBars();
        } else {
            this.performance.noteSpectrumClean();
            if (!isPlaying && !this.spectrumAnalyzer.hasEnergy()) {
                this.stop();
            }
        }
        this.performance.endTick(tickStart, 0, fftMs);
    }

    invalidateMeterBars() {
        if (panelState !== MeterConstants.LIFECYCLE.LIVE || !window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
        this.performance.noteRepaint();

        if (this.#notifyText || this.opacitySliderTarget || this.properties.values.profiler || 
            this.#activeArea.w <= 0 || this.#activeArea.h <= 0) {
            window.Repaint();
            return;
        }

        const margin = Math.max(scaleDpi(12), GLOW_STEP_PADDING * MeterConstants.GLOW_ITERATIONS + 2);
        const rx = Math.max(0, this.#activeArea.x - margin);
        const ry = Math.max(0, this.#activeArea.y - margin);
        const rw = Math.min(this.width - rx, this.#activeArea.w + (margin * 2));
        const rh = Math.min(this.height - ry, this.#activeArea.h + (margin * 2));

        if (rw > 0 && rh > 0) {
            window.RepaintRect(rx, ry, rw, rh);
        } else {
            window.Repaint();
        }
    }

    invalidate() { 
        if (panelState !== MeterConstants.LIFECYCLE.LIVE || !window.IsVisible || window.Width <= 0 || window.Height <= 0) return; 
        this.performance.noteRepaint(); 
        window.Repaint(); 
    }

    drawClipIndicator(gr, geometry, theme, now) {
        const channels = [this.left, this.right];
        for (let i = 0; i < 2; i++) {
            if (!channels[i].isClipping(now)) continue;
            const ch = geometry.channels[i];
            if (geometry.vertical) {
                gr.FillSolidRect(ch.x, ch.y, ch.w, Math.max(2, Math.min(4, ch.h)), theme.warning);
            } else {
                gr.FillSolidRect(ch.x + ch.w - Math.max(2, Math.min(4, ch.w)), ch.y, Math.max(2, Math.min(4, ch.w)), ch.h, theme.warning);
            }
        }
    }

    resetStateTrackers() {
        this.#lastLeftLit = -1; this.#lastRightLit = -1;
        this.#lastLeftPeakSeg = -1; this.#lastRightPeakSeg = -1;
        this.#lastLeftHasPeak = false; this.#lastRightHasPeak = false;
        this.#lastClipActive = false;
    }

    invalidateCaches(opts) {
        if (opts.geometry) this.geometry.invalidate();
        if (opts.spectrum) {
            this.spectrumGeometry.invalidate();
            this.spectrumBgCache?.invalidate();
            this.spectrumRenderer._fgCache?.dispose();
        }
        if (opts.background) {
            this.meterBgCache.invalidate();
            this.spectrumBgCache?.invalidate();
        }
        if (opts.foreground) {
            this.segments._fgCache.dispose();
            this.spectrumRenderer._fgCache?.dispose();
        }
        if (opts.effect) this.effectCache.dispose();
        if (opts.repaint) this.invalidate();
    }

    invalidateBezelCache() {
        this.#bezelImageCache = null;
        this.#bezelCacheFolder = null;
    }

    onSize() {
        if (panelState !== MeterConstants.LIFECYCLE.LIVE) return;
        const w = window.Width;
        const h = window.Height;
        this.width = w; 
        this.height = h;
        if (w <= 0 || h <= 0) {
            this.stop();
            if (this.#resizeRepaintTimer) {
                window.ClearTimeout(this.#resizeRepaintTimer);
                this.#resizeRepaintTimer = null;
            }
            return;
        }
        if (w === this.#lastSizeW && h === this.#lastSizeH) {
            this.ensureTimer();
            return;
        }
        this.#lastSizeW = w;
        this.#lastSizeH = h;
        this.syncTimerForCurrentMode();
        this.ensureTimer();
        this.crtEngine.invalidate();
        this.procBezel.invalidate();
        this.invalidateCaches({ geometry: true, spectrum: true, background: true, foreground: true, effect: true });

        if (this.#resizeRepaintTimer) window.ClearTimeout(this.#resizeRepaintTimer);
        this.#resizeRepaintTimer = window.SetTimeout(() => {
            this.#resizeRepaintTimer = null;
            if (panelState === MeterConstants.LIFECYCLE.LIVE && window.IsVisible && window.Width > 0 && window.Height > 0) {
                this.invalidate();
            }
        }, 0);
    }

    onPaint(gr) {
        if (panelState !== MeterConstants.LIFECYCLE.LIVE || !window.IsVisible || !gr) return;
        this.width  = window.Width;
        this.height = window.Height;
        const width = this.width, height = this.height;
        if (width <= 0 || height <= 0) {
            this.stop();
            return;
        }

        const paintStart = this.performance.beginPaint();
        const props = this.properties.values;
        const theme = this.getEffectiveTheme();
        const layout = props.layout;

        if (width < 30 || height < 30) {
            this.stop();
            gr.FillSolidRect(0, 0, width, height, theme.background);
            this.performance.endPaint(paintStart);
            return;
        }

        this.ensureTimer();

        const bezelInsets = this.getBezelInsets();
        const procInsets  = ProceduralBezelEngine.getInsets(props);
        const crtB        = CrtOverlayEngine.getCrtBounds(props, procInsets);

        let geometry;
        const isSpectrum = props.displayMode === 'Spectrum Analyzer';

        if (isSpectrum) {
            geometry = this.spectrumGeometry.get(width, height, layout, props.spectrumBars, props.panelPad, props.padLeft, props.padTop, props.padRight, props.padBottom, bezelInsets);
            this.#activeArea.x = geometry.pL;
            this.#activeArea.y = geometry.pT;
            this.#activeArea.w = Math.max(0, width  - geometry.pL - geometry.pR);
            this.#activeArea.h = Math.max(0, height - geometry.pT - geometry.pB);
            
            const specBgBitmap = this.spectrumBgCache.get(width, height, geometry, theme, props.offSegmentOpacity, props.flatMode, props.segments);
            if (this.performance.enabled) this.performance.bgCacheHit = Boolean(specBgBitmap);
            if (!this.spectrumBgCache.draw(gr, width, height)) {
                gr.FillSolidRect(0, 0, width, height, theme.background);
            }

            this.spectrumRenderer.draw(
                gr, geometry, this.spectrumAnalyzer.levels, this.spectrumAnalyzer.peaks, 
                props.spectrumBars, theme, props.onSegmentOpacity, props.peakHold, 
                props.flatMode, props.flatGradient, this.segments._gradStrips, props.segments
            );
        } else {
            const geomSegments = props.flatMode ? 1 : (props.segments + (props.extraSegments || 0));
            geometry = this.geometry.get(width, height, layout, geomSegments, theme, props.markerBorderSize, props.extraSegments, props.showMarkers, props.panelPad, props.padLeft, props.padTop, props.padRight, props.padBottom, props.meterRange, bezelInsets);
            
            if (geometry.vertical) {
                this.#activeArea.x = geometry.pL + geometry.scaleWidth;
                this.#activeArea.y = geometry.pT;
                this.#activeArea.w = Math.max(0, width - (geometry.pL + geometry.scaleWidth) - geometry.pR);
                this.#activeArea.h = Math.max(0, height - geometry.pT - geometry.pB - geometry.footer);
            } else {
                this.#activeArea.x = geometry.pL + geometry.labelWidth;
                this.#activeArea.y = geometry.pT;
                this.#activeArea.w = Math.max(0, width - (geometry.pL + geometry.labelWidth) - geometry.pR);
                this.#activeArea.h = Math.max(0, height - geometry.pT - geometry.pB - geometry.footer);
            }

            this.meterBgCache.get(width, height, geometry, theme, layout, props.flatMode, props.flatGradient, props.offSegmentOpacity, props.showMarkers, this.scale, this.labels, props.meterRange);
            if (this.performance.enabled) this.performance.bgCacheHit = this.meterBgCache.lastHit;
            if (!this.meterBgCache.draw(gr, width, height)) {
                gr.FillSolidRect(0, 0, width, height, theme.background);
                const offFill = GdiUtils.withAlpha(theme.inactive, props.offSegmentOpacity);
                const ch0 = geometry.channels[0], ch1 = geometry.channels[1];
                if (props.flatMode) {
                    gr.FillSolidRect(ch0.x, ch0.y, ch0.w, ch0.h, offFill);
                    gr.FillSolidRect(ch1.x, ch1.y, ch1.w, ch1.h, offFill);
                } else {
                    for (let i = 0; i < geometry.segmentCount; i++) {
                        gr.FillSolidRect(ch0.segments[i].x, ch0.segments[i].y, ch0.segments[i].w, ch0.segments[i].h, offFill);
                        gr.FillSolidRect(ch1.segments[i].x, ch1.segments[i].y, ch1.segments[i].w, ch1.segments[i].h, offFill);
                    }
                }
                if (props.showMarkers) {
                    this.scale.draw(gr, geometry, width, height, theme, layout, props.meterRange);
                    this.labels.draw(gr, geometry, theme, width, height);
                }
            }
            
            const energy = Math.max(this.left.value, this.right.value);
            const dynamicMult = 0.5 + energy * 1.5;

            this.segments.drawFast(gr, geometry.channels[0], this.left.value, this.left.peak, geometry.vertical, theme, geometry, props.onSegmentOpacity, props.flatMode, props.flatGradient, props.meterRange);
            this.segments.drawFast(gr, geometry.channels[1], this.right.value, this.right.peak, geometry.vertical, theme, geometry, props.onSegmentOpacity, props.flatMode, props.flatGradient, props.meterRange);

            if (props.showGlow && energy > 0.001) {
                if (props.flatMode) {
                    this.glow.drawFlat(gr, geometry.channels[0], this.left.value, this.left.peak, geometry.vertical, theme, props.glowOpacity, dynamicMult);
                    this.glow.drawFlat(gr, geometry.channels[1], this.right.value, this.right.peak, geometry.vertical, theme, props.glowOpacity, dynamicMult);
                } else {
                    this.glow.draw(gr, geometry.channels[0], this.left.value, this.left.peak, geometry, geometry.vertical, theme, props.glowOpacity, dynamicMult);
                    this.glow.draw(gr, geometry.channels[1], this.right.value, this.right.peak, geometry, geometry.vertical, theme, props.glowOpacity, dynamicMult);
                }
            }

            this.drawClipIndicator(gr, geometry, theme, this.#lastTickNow || Date.now());
        }

        const crtScanActive = Boolean(props.crtMode && props.crtScanlines !== false);
        this.effectCache.getOverlayLayer(
            width, height, theme, theme.name, 
            this.phosphor, this.scanlines, this.reflection, 
            this.#activeArea, geometry.vertical, 
            props.showPhosphor && !props.crtMode, props.phosphorOpacity, 
            props.showScanlines && !crtScanActive, props.scanlineOpacity, 
            props.showReflection, props.reflectionOpacity
        );
        this.effectCache.drawOverlay(gr, width, height);

        this.crtEngine.draw(gr, crtB.x, crtB.y, crtB.w, crtB.h, props);

        if (props.procBezelMode > 0) {
            this.procBezel.draw(gr, 0, 0, width, height, props, this.#resolveProcBezelAccent());
        }

        this.effectCache.getBezelLayer(width, height, props.bezelEnabled, this.bezelBmp, this.bezelVersion);
        this.effectCache.drawBezel(gr, width, height);

        this.drawOpacitySlider(gr, width, height);
        this.drawNotification(gr, width, height);
        this.performance.draw(gr, width, height, isSpectrum);
        this.performance.endPaint(paintStart);
    }

    drawOpacitySlider(gr, width, height) {
        if (!this.opacitySliderTarget || width <= 0 || height <= 0) return;
        const acc = this.opacityAccessors[this.opacitySliderTarget];
        if (!acc) return;
        const value = acc.get();
        const padX = scaleDpi(8);
        const pad4 = scaleDpi(4);
        const maxBarW = Math.max(10, width - padX * 2);
        const barW = Math.min(maxBarW, Math.min(SLIDER_BAR_MAX_WIDTH, Math.floor(width * 0.8)));
        const barH = Math.max(3, SLIDER_BAR_HEIGHT);
        const bx = Math.max(0, Math.floor((width - barW) / 2));
        const lH = Math.max(14, scaleDpi(20));
        const by = Math.max(0, Math.min(height - barH - scaleDpi(2), Math.max(lH + scaleDpi(2), height - scaleDpi(20))));
        const ratio = acc.max > acc.min ? GdiUtils.clamp((value - acc.min) / (acc.max - acc.min), 0, 1) : 0;
        const white = GdiUtils.colour(255, 255, 255);

        const pillX = Math.max(0, bx - padX);
        const pillW = Math.min(width - pillX, barW + padX * 2);
        const pillY = Math.max(0, by - lH - pad4);
        const pillH = Math.min(height - pillY, lH + barH + scaleDpi(8));

        gr.FillSolidRect(pillX, pillY, pillW, pillH, GdiUtils.withAlpha(GdiUtils.colour(0, 0, 0), 185));
        gr.FillSolidRect(bx, by, barW, barH, GdiUtils.withAlpha(white, 60));
        gr.FillSolidRect(bx, by, Math.floor(barW * ratio), barH, GdiUtils.withAlpha(white, 180));
        const sliderFont = fonts.get('Segoe UI', scaleDpi(12), 0);
        if (!sliderFont) return;
        const label = `${acc.label}: ${value}${acc.unit}`;
        const ly = Math.max(0, by - lH - scaleDpi(2));
        gr.SetTextRenderingHint(4);
        try {
            gr.DrawString(label, sliderFont, GdiUtils.withAlpha(white, 230), 0, ly, width, lH, 0x11000000);
        } finally {
            try { gr.SetTextRenderingHint(0); } catch {}
        }
    }

    drawNotification(gr, width, height) {
        if (!this.#notifyText || this.opacitySliderTarget || width <= 0 || height <= 0) return;
        const font = fonts.get('Segoe UI Semibold', scaleDpi(11), 0);
        if (!font) return;
        const text = this.#notifyText;
        const white = GdiUtils.colour(255, 255, 255);
        const measuredW = GdiUtils.measureTextWidth(gr, text, font, scaleDpi(130));
        const boxH = Math.min(height, Math.max(20, scaleDpi(24)));
        const maxW = Math.max(10, width - scaleDpi(20));
        const boxW = Math.min(maxW, Math.max(scaleDpi(130), measuredW + scaleDpi(24)));
        const bx = Math.max(0, Math.floor((width - boxW) / 2));
        const by = Math.max(0, height - Math.max(boxH, scaleDpi(28)));
        gr.FillSolidRect(bx, by, boxW, boxH, GdiUtils.withAlpha(GdiUtils.colour(0, 0, 0), 190));
        gr.SetTextRenderingHint(4);
        try {
            gr.DrawString(text, font, GdiUtils.withAlpha(white, 240), bx, by, boxW, boxH, 0x11000000);
        } finally {
            try { gr.SetTextRenderingHint(0); } catch {}
        }
    }

    toggleDisplayMode() {
        if (panelState !== MeterConstants.LIFECYCLE.LIVE) return;
        const p = this.properties.values;
        const newMode = (p.displayMode === 'Spectrum Analyzer') ? 'Peak Meter' : 'Spectrum Analyzer';
        this.properties.set('displayMode', newMode);

        const newLayout = (newMode === 'Peak Meter') ? 'Horizontal' : 'Vertical';
        this.properties.set('layout', newLayout);

        this.resetStateTrackers();
        this.invalidateCaches({ geometry: true, spectrum: true, background: true, effect: true, foreground: true });
        this.syncTimerForCurrentMode();
        this.ensureTimer();
        this.invalidate();
    }

    toggleCrtMode() {
        const next = !this.properties.values.crtMode;
        this.properties.set('crtMode', next);
        this.applyCrtChange({
            layoutChanged:  (this.properties.values.crtBezel | 0) >= 2,
            paletteChanged: (this.properties.values.crtPhosphor | 0) > 0,
            overlayChanged: true,
            repaint:        false
        });
        this.showNotify(`CRT Mode: ${next ? 'ON' : 'OFF'}`);
    }

    applyCrtChange({ layoutChanged = false, paletteChanged = false, overlayChanged = false, repaint = true } = {}) {
        this.crtEngine.invalidate();
        if (paletteChanged) {
            this.#effectiveThemeKey = '';
            if (this.properties.values.procBezelAccentSync) this.procBezel.invalidate();
            this.invalidateCaches({ geometry: true, spectrum: true, background: true, foreground: true, effect: true });
        } else {
            if (layoutChanged) {
                this.invalidateCaches({ geometry: true, spectrum: true, background: true, foreground: true, effect: true });
            } else if (overlayChanged) {
                this.invalidateCaches({ effect: true });
            }
        }
        if (repaint) this.invalidate();
    }

    cycleProcBezel(direction) {
        const names = ProceduralBezelEngine.PRESET_NAMES;
        const count = names.length;
        const currentIdx = GdiUtils.clamp(this.properties.values.procBezelMode | 0, 0, count - 1);
        const nextIdx = (currentIdx + direction + count) % count;

        this.properties.set('procBezelMode', nextIdx);
        this.procBezel.invalidate();
        this.crtEngine.invalidate();
        this.invalidateCaches({ geometry: true, spectrum: true, background: true, foreground: true, effect: true });
        this.showNotify(`Proc Bezel: ${names[nextIdx]}`);
    }

    cycleProcBezelFrameColor(direction) {
        const colors = ProceduralBezelEngine.FRAME_COLORS;
        const count = colors.length;
        const cur = this.properties.values.procBezelColorMode | 0;
        const nextIdx = cur >= count
            ? (direction > 0 ? 0 : count - 1)
            : (cur + direction + count) % count;

        this.properties.set('procBezelColorMode', nextIdx);
        this.procBezel.invalidate();
        const label = colors[nextIdx].name;
        this.showNotify(this.properties.values.procBezelMode === 0 ? `Frame Colour: ${label} (Bezel Off)` : `Frame Colour: ${label}`);
    }

    cycleBezel(direction) {
        const bezelNames = this.listBezelNames();
        if (!bezelNames.length) return;

        const p = this.properties.values;
        let currentIdx = 0;
        if (p.bezelEnabled && p.bezelFile) {
            const curClean = GdiUtils.stripKnownExt(p.bezelFile, MeterConstants.BEZEL_EXTS).toLowerCase();
            const found = bezelNames.findIndex(n => GdiUtils.stripKnownExt(n, MeterConstants.BEZEL_EXTS).toLowerCase() === curClean);
            if (found !== -1) currentIdx = found + 1;
        }

        const count = bezelNames.length + 1;
        let nextIdx = (currentIdx + direction) % count;
        if (nextIdx < 0) nextIdx += count;

        let chosenName = 'None';
        if (nextIdx === 0) {
            this.properties.set('bezelEnabled', false);
            this.properties.set('bezelFile', '');
        } else {
            const choice = bezelNames[nextIdx - 1];
            chosenName = choice;
            this.properties.set('bezelEnabled', true);
            this.properties.set('bezelFile', choice);
        }

        this.loadBezel(true);
        this.showNotify(`Bezel: ${chosenName}`);
    }

    cycleMeterStyle(direction) {
        const p = this.properties.values;

        const STYLES = [
            { name: 'LED Segments',       flatMode: false, grad: MeterConstants.GRADIENT_STYLE_SOLID },
            { name: 'Flat (Solid)',       flatMode: true,  grad: MeterConstants.GRADIENT_STYLE_SOLID },
            { name: 'Flat (LED Strip)',   flatMode: true,  grad: MeterConstants.GRADIENT_STYLE_STRIP },
            { name: 'Flat (Cross Full)',  flatMode: true,  grad: MeterConstants.GRADIENT_STYLE_CROSS },
            { name: 'Flat (Cross Var)',   flatMode: true,  grad: MeterConstants.GRADIENT_STYLE_CROSS_VARIANT },
            { name: 'Flat (Cross Blend)', flatMode: true,  grad: MeterConstants.GRADIENT_STYLE_CROSS_BLEND },
            { name: 'Flat (Full Grad)',   flatMode: true,  grad: MeterConstants.GRADIENT_STYLE_FULL }
        ];

        let currentIdx = p.flatMode ? (1 + GdiUtils.clamp(p.flatGradient, 0, MeterConstants.GRADIENT_STYLE_MAX)) : 0;
        let nextIdx = (currentIdx + direction) % STYLES.length;
        if (nextIdx < 0) nextIdx += STYLES.length;

        const target = STYLES[nextIdx];
        const wasFlat = p.flatMode;
        const nowFlat = target.flatMode;

        if (wasFlat !== nowFlat) {
            this.properties.set('flatMode', nowFlat);
            if (nowFlat) {
                this.properties.extraSegmentsPreFlat = p.extraSegments;
                if (p.extraSegments !== 0) {
                    this.properties.set('extraSegments', 0);
                    this.left.reset();
                    this.right.reset();
                }
            } else {
                const restore = this.properties.extraSegmentsPreFlat || 0;
                if (restore !== 0) {
                    this.properties.set('extraSegments', restore);
                    this.left.reset();
                    this.right.reset();
                }
                this.properties.extraSegmentsPreFlat = 0;
            }
            this.invalidateCaches({ geometry: true, background: true, foreground: true, spectrum: true });
        }

        if (nowFlat) {
            this.properties.set('flatGradient', target.grad);
            this.invalidateCaches({ background: true, foreground: true, spectrum: true });
        }

        this.showNotify(`Style: ${target.name}`);
    }

    onKeyDown(vkey) {
        if (panelState !== MeterConstants.LIFECYCLE.LIVE) return false;
        const ctrl  = utils.IsKeyPressed(MeterConstants.VK_CONTROL);
        const shift = utils.IsKeyPressed(0x10);
        const alt   = utils.IsKeyPressed(0x12);

        if (vkey === 0x1B && this.opacitySliderTarget) {
            this.opacitySliderTarget = null;
            this.invalidate();
            return true;
        }
        if (this.opacitySliderTarget && !ctrl && !alt) {
            if (vkey === MeterConstants.VK_UP || vkey === MeterConstants.VK_RIGHT) return this.onMouseWheel(1);
            if (vkey === MeterConstants.VK_DOWN || vkey === MeterConstants.VK_LEFT) return this.onMouseWheel(-1);
        }
        if (ctrl && shift && !alt) {
            if (vkey === 0x43) { this.toggleCrtMode(); return true; }                                // Ctrl+Shift+C
            if (vkey === MeterConstants.VK_UP)    { this.cycleProcBezel(-1); return true; }          // Ctrl+Shift+Up
            if (vkey === MeterConstants.VK_DOWN)  { this.cycleProcBezel(1);  return true; }          // Ctrl+Shift+Down
            if (vkey === MeterConstants.VK_LEFT)  { this.cycleProcBezelFrameColor(-1); return true; }// Ctrl+Shift+Left
            if (vkey === MeterConstants.VK_RIGHT) { this.cycleProcBezelFrameColor(1);  return true; }// Ctrl+Shift+Right
        }
        if (ctrl && !shift && !alt) {
            if (vkey === MeterConstants.VK_UP) {
                this.cycleBezel(-1);
                return true;
            } else if (vkey === MeterConstants.VK_DOWN) {
                this.cycleBezel(1);
                return true;
            } else if (vkey === MeterConstants.VK_LEFT) {
                this.cycleMeterStyle(-1);
                return true;
            } else if (vkey === MeterConstants.VK_RIGHT) {
                this.cycleMeterStyle(1);
                return true;
            }
        }
        return false;
    }

    onFocus(isFocused) {
        if (panelState !== MeterConstants.LIFECYCLE.LIVE) return;
        this.ensureTimer();
        this.isFocused = isFocused;
        this.invalidate();
    }

    onMouseLbtnDown(x, y, mask) {
        if (panelState !== MeterConstants.LIFECYCLE.LIVE) return;
        this.ensureTimer();
        this.isFocused = true;
        if (this.opacitySliderTarget) {
            this.opacitySliderTarget = null;
            this.invalidate();
        }
    }

    onMouseWheel(step) {
        if (panelState !== MeterConstants.LIFECYCLE.LIVE) return false;
        if (!Number.isFinite(step) || step === 0) return false;
        if (!this.opacitySliderTarget) return false;
        const acc = this.opacityAccessors[this.opacitySliderTarget];
        if (!acc) return false;
        const inc = (acc.step === 1 && utils.IsKeyPressed(0x10)) ? 5 : acc.step;
        const delta = step > 0 ? inc : -inc;
        acc.set(GdiUtils.clamp(acc.get() + delta, acc.min, acc.max));
        acc.onChanged();
        this.invalidate();
        return true;
    }

    onMouseLbtnUp() {
        if (panelState !== MeterConstants.LIFECYCLE.LIVE) return false;
        if (!this.opacitySliderTarget) return false;
        this.opacitySliderTarget = null;
        this.invalidate();
        return true;
    }

    getBezelImages(forceReload = false) {
        const folder = GdiUtils.resolveProfilePath(this.properties.values.bezelFolder);
        if (!folder || !utils.IsDirectory(folder)) {
            this.#bezelImageCache = [];
            this.#bezelCacheFolder = folder;
            return this.#bezelImageCache;
        }
        if (!forceReload && this.#bezelImageCache !== null && this.#bezelCacheFolder === folder) {
            return this.#bezelImageCache;
        }
        const pattern = folder.endsWith('\\') ? `${folder}*.*` : `${folder}\\*.*`;
        try {
            const all = utils.Glob(pattern);
            if (!Array.isArray(all)) {
                this.#bezelImageCache = [];
                this.#bezelCacheFolder = folder;
                return this.#bezelImageCache;
            }
            this.#bezelImageCache = all.filter(f => {
                if (typeof f !== 'string') return false;
                const dot = f.lastIndexOf('.');
                if (dot === -1) return false;
                const ext = f.substring(dot).toLowerCase();
                return MeterConstants.BEZEL_EXTS.includes(ext);
            }).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
            this.#bezelCacheFolder = folder;
            return this.#bezelImageCache;
        } catch {
            this.#bezelImageCache = [];
            this.#bezelCacheFolder = folder;
            return this.#bezelImageCache;
        }
    }

    listBezelNames(forceReload = false) {
        return this.getBezelImages(forceReload).map(p =>
            GdiUtils.stripKnownExt(GdiUtils.basename(p), MeterConstants.BEZEL_EXTS)
        );
    }

    resolveBezelPath(name) {
        if (typeof name !== 'string' || !name) return null;
        const folder = GdiUtils.resolveProfilePath(this.properties.values.bezelFolder);
        if (!folder) return null;
        const cachedList = this.getBezelImages(false);
        const lower = name.toLowerCase();

        for (let i = 0; i < cachedList.length; i++) {
            const fullPath = cachedList[i];
            const fileName = GdiUtils.basename(fullPath);
            const baseName = GdiUtils.stripKnownExt(fileName, MeterConstants.BEZEL_EXTS);
            if (fileName.toLowerCase() === lower || baseName.toLowerCase() === lower) {
                return fullPath;
            }
        }

        const base = folder.endsWith('\\') ? folder : `${folder}\\`;
        for (let i = 0; i < MeterConstants.BEZEL_EXTS.length; i++) {
            if (lower.endsWith(MeterConstants.BEZEL_EXTS[i])) {
                const direct = `${base}${name}`;
                return utils.IsFile(direct) ? direct : null;
            }
        }
        for (let i = 0; i < MeterConstants.BEZEL_EXTS.length; i++) {
            const candidate = `${base}${name}${MeterConstants.BEZEL_EXTS[i]}`;
            if (utils.IsFile(candidate)) return candidate;
        }
        return null;
    }

    loadBezel(showMissingToast = false) {
        if (this.bezelBmp) {
            try { this.bezelBmp.Dispose(); } catch {}
            this.bezelBmp = null;
        }
        const p = this.properties.values;
        this.bezelVersion++;
        this.invalidateCaches({ effect: true });
        if (!p.bezelEnabled || !p.bezelFile) return;

        const target = this.resolveBezelPath(p.bezelFile);
        if (target) {
            try {
                const bmp = gdi.Image(target);
                if (bmp && bmp.Width > 0 && bmp.Height > 0) {
                    this.bezelBmp = bmp;
                } else if (bmp) {
                    try { bmp.Dispose(); } catch {}
                }
            } catch {
                this.bezelBmp = null;
            }
        }

        if (!this.bezelBmp && showMissingToast) {
            this.showNotify(`Bezel not found: ${p.bezelFile}`);
        }
    }
}

// ============================================================================================
// 15. SMP GLOBAL HOOKS & CALLBACK DISPATCH
// ============================================================================================
const meter = new LCDPeakMeter();
panelState = MeterConstants.LIFECYCLE.LIVE;
meter.ensureTimer();

function on_paint(gr) { meter.onPaint(gr); }
function on_size() { meter.onSize(); }
function on_mouse_lbtn_down(x, y, mask) { meter.onMouseLbtnDown(x, y, mask); }
function on_mouse_lbtn_dblclk(x, y, mask) {
    if (panelState !== MeterConstants.LIFECYCLE.LIVE) return;
    meter.toggleDisplayMode();
}
function on_mouse_rbtn_up(x, y, mask) { return meter.menu.show(x, y, mask); }
function on_mouse_wheel(step) { return meter.onMouseWheel(step); }
function on_mouse_lbtn_up() { meter.onMouseLbtnUp(); }
function on_key_down(vkey) { return meter.onKeyDown(vkey); }
function on_focus(is_focused) { meter.onFocus(is_focused); }

function on_playback_stop(reason) {
    if (panelState !== MeterConstants.LIFECYCLE.LIVE) return;
    if (meter && reason !== 2) {
        meter.audio.isSilent = false;
        meter.spectrumAnalyzer.isDirty = true;
        meter.ensureTimer(true);
        meter.invalidate();
    }
}

function on_playback_pause(state) {
    if (panelState !== MeterConstants.LIFECYCLE.LIVE) return;
    if (meter) {
        meter.audio.isSilent = false;
        meter.spectrumAnalyzer.isDirty = true;
        meter.ensureTimer(true);
        meter.invalidate();
    }
}

function on_playback_starting(cmd, is_paused) {
    if (panelState !== MeterConstants.LIFECYCLE.LIVE) return;
    if (meter) {
        meter.audio.isSilent = false;
        meter.spectrumAnalyzer.isDirty = true;
        meter.ensureTimer(true);
    }
}

function on_playback_new_track(metadb) {
    if (panelState !== MeterConstants.LIFECYCLE.LIVE) return;
    if (meter) {
        meter.audio.isSilent = false;
        meter.spectrumAnalyzer.isDirty = true;
        meter.ensureTimer(true);
    }
}

function on_colours_changed() {
    // Panel uses ThemeManager themes exclusively (independent of DUI/CUI system colours).
}

function on_font_changed() {
    if (panelState !== MeterConstants.LIFECYCLE.LIVE) return;
    try { fonts.dispose(); } catch {}
    if (meter) {
        meter.meterBgCache.invalidate();
        meter.invalidate();
    }
}

function on_notify_data(name, info) {
    if (panelState !== MeterConstants.LIFECYCLE.LIVE) return;
    if (name === 'LcdThemeSync' && info !== null && info !== undefined) {
        meter.applySyncedTheme(String(info));
    }
}

function on_script_unload() {
    if (panelState === MeterConstants.LIFECYCLE.SHUTDOWN) return;
    panelState = MeterConstants.LIFECYCLE.SHUTDOWN;
    if (typeof meter !== 'undefined' && meter) {
        if (meter.properties) meter.properties.persistSync();
        try { meter.stop(); } catch {}
        try { meter.clearNotifyTimer(); } catch {}
        meter.clearNotifyText();
        meter.opacitySliderTarget = null;
        meter.invalidateBezelCache();
        try { meter.segments?.dispose(); } catch {}
        try { meter.spectrumRenderer?.dispose(); } catch {}
        try { meter.effectCache?.dispose(); } catch {}
        try { meter.meterBgCache?.dispose(); } catch {}
        try { meter.spectrumBgCache?.dispose(); } catch {}
        try { meter.crtEngine?.dispose(); } catch {}
        try { meter.procBezel?.dispose(); } catch {}
        try { meter.bezelBmp?.Dispose(); } catch {}
        meter.bezelBmp = null;
    }
    _segmentTableCache.clear();
    _fftBundleCache.clear();
    try { fonts.dispose(); } catch {}
}