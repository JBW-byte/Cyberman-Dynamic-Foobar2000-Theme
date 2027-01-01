'use strict';

/*
 * ==============================================================================================
 * SMP 64bit Library Omni v2.8 (Production Hardened, Zero-Idle & CRT Retro Architecture)
 * Unified Virtualized Library Tree Surface with Multi-Disc, Subfolder Aggregation & CRT FX
 * Production Release for foobar2000 v2+ x64 (Spider Monkey Panel)
 * ==============================================================================================
 */

/* 
 * Custom License for foobar2000 Themes
 * Copyright (c) 2026 [L.E.D.]
 * Allowed: Non-commercial use and modification.
 * Prohibited: Paid products/themes, subscriptions, or cloud-bundled services.
 * See License.txt.
 */

window.DefineScript('Library_Omni', {
    author: 'L.E.D.',
    version: '2.8',
    features: { grab_focus: true, drag_n_drop: true }
});

if ('DrawMode' in window) window.DrawMode = 0; // JSplitter: 0 = GDI+, 1 = Direct2D
if ('DlgCode'  in window) window.DlgCode  = 0x0004; // DLGC_WANTALLKEYS: Preserves full keyboard navigation control

// ============================================================================================
// 0. DIAGNOSTIC LOGGING SUBSYSTEM
// ============================================================================================
class Debug {
    static #enabled = Boolean(window.GetProperty('Library.DebugLogging', false));

    static get enabled() {
        return this.#enabled;
    }

    static set enabled(v) {
        this.#enabled = Boolean(v);
        try { window.SetProperty('Library.DebugLogging', this.#enabled); } catch {}
    }

    static log(scope, e) {
        if (this.#enabled) {
            const msg = (e instanceof Error) ? (e.stack || e.message) : (e?.message || e);
            console.log(`[LibraryOmni:${scope}]`, msg);
        }
    }
}

// ============================================================================================
// 1. HELPERS, MENU BUILDER, ASYNC LOADER & GDI UTILITIES (DPI SCALING PIPELINE)
// ============================================================================================
class GdiUtils {
    static #dpiScale = (typeof window.DPI === 'number' && window.DPI > 0) ? window.DPI / 96 : 1;

    static refreshDpi() {
        const prev = this.#dpiScale;
        this.#dpiScale = (typeof window.DPI === 'number' && window.DPI > 0) ? window.DPI / 96 : 1;
        return Math.abs(this.#dpiScale - prev) > 0.001;
    }

    static get dpiScale() {
        return this.#dpiScale;
    }

    static scale(size) {
        return Math.round(size * this.#dpiScale);
    }

    static clamp(val, min, max) {
        const n = Number(val);
        return Number.isFinite(n) ? Math.min(Math.max(n, min), max) : min;
    }

    static RGB(r, g, b) {
        const cr = (r < 0 ? 0 : r > 255 ? 255 : r) & 0xFF;
        const cg = (g < 0 ? 0 : g > 255 ? 255 : g) & 0xFF;
        const cb = (b < 0 ? 0 : b > 255 ? 255 : b) & 0xFF;
        return (0xFF000000 | (cr << 16) | (cg << 8) | cb) >>> 0;
    }

    static RGBA(r, g, b, a) {
        const cr = (r < 0 ? 0 : r > 255 ? 255 : r) & 0xFF;
        const cg = (g < 0 ? 0 : g > 255 ? 255 : g) & 0xFF;
        const cb = (b < 0 ? 0 : b > 255 ? 255 : b) & 0xFF;
        const ca = (a < 0 ? 0 : a > 255 ? 255 : a) & 0xFF;
        return ((ca << 24) | (cr << 16) | (cg << 8) | cb) >>> 0;
    }

    static setAlpha(col, a) {
        const clampedA = (a < 0 ? 0 : a > 255 ? 255 : a) & 0xFF;
        return ((clampedA << 24) | (col & 0x00FFFFFF)) >>> 0;
    }

    static blendWithWhite(col, ratio) {
        const t = this.clamp(ratio, 0, 1);
        const r = Math.floor(((col >>> 16) & 255) + (255 - ((col >>> 16) & 255)) * t);
        const g = Math.floor(((col >>> 8) & 255) + (255 - ((col >>> 8) & 255)) * t);
        const b = Math.floor((col & 255) + (255 - (col & 255)) * t);
        return this.RGB(r, g, b);
    }

    static toRGB(col) {
        return [(col >>> 16) & 255, (col >>> 8) & 255, col & 255];
    }

    static sanitizePath(str) {
        if (!str || typeof str !== 'string') return '';
        const clean = str.replace(/^["']+|["']+$/g, '').trim();
        if (/^[a-zA-Z]:[\\\/]?$/.test(clean)) return clean.substring(0, 2) + '\\';
        if (/^\\\\[^\\]+\\[^\\]+[\\\/]?$/.test(clean)) return clean.replace(/[\\\/]+$/, '') + '\\';
        return clean.replace(/[\/\\]+$/, '');
    }

    static escapeMenuLabel(str) {
        return String(str ?? '').replace(/(?<!&)&(?!&)/g, '&&');
    }

    static normalize(str) {
        if (!str) return '';
        return str.toLowerCase()
            .replace(/[\(\[\{][^\)\]\}]*[\)\]\}]/g, ' ')
            .replace(/[\/\\:*?"<>|\-_.,;!+=&^%$#@~`]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    static resolveInstalledFont(name) {
        const clean = String(name ?? '').trim();
        if (!clean) return null;
        if (typeof utils.ListFonts === 'function') {
            try {
                const list = utils.ListFonts();
                if (Array.isArray(list)) {
                    const low = clean.toLowerCase();
                    const match = list.find(f => String(f).toLowerCase() === low);
                    return match || null;
                }
            } catch {}
        }
        return clean;
    }

    static prompt(promptText, titleText, defaultVal) {
        try {
            const res = utils.InputBox(window.ID, promptText, titleText, String(defaultVal ?? ''), true);
            return (res === null || res === undefined) ? null : res;
        } catch (e) {
            Debug.log('GdiUtils.prompt', e);
            return null;
        }
    }

    static getProfilePath() {
        const p = fb.ProfilePath || fb.FoobarPath || '';
        return (p && !p.endsWith('\\') && !p.endsWith('/')) ? `${p}\\` : p;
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
                const pts2D = Array.isArray(pts[0]) ? pts : this.to2DPoints(pts);
                g.FillPolygon(color, fillMode, pts2D);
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
                const pts2D = Array.isArray(pts[0]) ? pts : this.to2DPoints(pts);
                g.DrawPolygon(color, lineWidth, pts2D);
            } catch {}
        }
    }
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

    registerRawMenu(rawMenu) {
        if (rawMenu) this.#state.menus.push(rawMenu);
        return this;
    }

    addItem(label, callback, opts = {}) {
        const id = this.#state.nextId++;
        const flags = (opts.disabled ? 0x0001 : 0) | (opts.checked ? 0x0008 : 0);
        const safeLabel = String(label ?? '').replace(/(?<!&)&(?!&)/g, '&&');
        this.#menu.AppendMenuItem(flags, id, safeLabel);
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
        const safeTitle = String(title ?? '').replace(/(?<!&)&(?!&)/g, '&&');
        sub.#menu.AppendTo(this.#menu, disabled ? 0x0001 : 0, safeTitle);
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

class AsyncImageLoader {
    #pending = new Map();

    load(path) {
        if (!path || !utils.IsFile(path)) return Promise.resolve(null);

        if (typeof gdi.LoadImageAsyncV2 === 'function') {
            try {
                return gdi.LoadImageAsyncV2(window.ID, path).catch(() => null);
            } catch {}
        }

        if (typeof gdi.LoadImageAsync === 'function') {
            return new Promise((resolve) => {
                try {
                    const cookie = gdi.LoadImageAsync(window.ID, path);
                    this.#pending.set(cookie, resolve);
                } catch {
                    resolve(null);
                }
            });
        }

        try {
            return Promise.resolve(gdi.Image(path) || null);
        } catch {
            return Promise.resolve(null);
        }
    }

    onLoadImageDone(cookie, image) {
        const resolve = this.#pending.get(cookie);
        if (resolve) {
            this.#pending.delete(cookie);
            resolve(image || null);
            return true;
        }
        return false;
    }

    clear() {
        for (const resolve of this.#pending.values()) {
            try { resolve(null); } catch {}
        }
        this.#pending.clear();
    }
}

// ============================================================================================
// 2. RESOURCE MANAGERS (FONTS & TEXT MEASUREMENT)
// ============================================================================================
class FontRegistry {
    #cache = new Map();
    #protected = new Set();
    #maxSize;

    constructor(maxSize = 120) {
        this.#maxSize = maxSize;
    }

    get(name, size, style = 0) {
        const fontName = (typeof name === 'string' && name.trim().length > 0) ? name.trim() : 'Segoe UI Semibold';
        const roundedSize = Math.max(6, Math.round(size));
        const key = `${fontName}|${roundedSize}|${style}`;

        if (this.#cache.has(key)) {
            const font = this.#cache.get(key);
            this.#cache.delete(key);
            this.#cache.set(key, font);
            return font;
        }

        let font = null;
        try {
            font = gdi.Font(fontName, roundedSize, style);
        } catch {
            try { font = gdi.Font('Segoe UI', Math.max(8, roundedSize), 0); } catch {}
        }

        if (font) {
            this.#cache.set(key, font);
            if (this.#cache.size > this.#maxSize) {
                for (const k of this.#cache.keys()) {
                    const cand = this.#cache.get(k);
                    if (cand && this.#protected.has(cand)) continue;
                    if (cand && typeof cand.Dispose === 'function') {
                        try { cand.Dispose(); } catch {}
                    }
                    this.#cache.delete(k);
                    break;
                }
            }
        }
        return font;
    }

    protect(font) {
        if (font) this.#protected.add(font);
    }

    unprotect(font) {
        if (font) this.#protected.delete(font);
    }

    clear(forceAll = false) {
        for (const [key, font] of this.#cache.entries()) {
            if (font && (!this.#protected.has(font) || forceAll)) {
                if (typeof font.Dispose === 'function') {
                    try { font.Dispose(); } catch (e) { Debug.log('FontRegistry.clear', e); }
                }
                this.#cache.delete(key);
            }
        }
        if (forceAll) this.#protected.clear();
    }

    dispose() {
        this.clear(true);
    }
}

class TextMeasurementService {
    #cache = new Map();
    #fontIds = new WeakMap();
    #nextFontId = 1;
    #measureImg = null;
    #measureGr = null;
    #maxPerFont;

    constructor(maxPerFont = 2000) {
        this.#maxPerFont = maxPerFont;
    }

    #getFontId(font) {
        if (!font || typeof font !== 'object') return 0;
        let id = this.#fontIds.get(font);
        if (id !== undefined) return id;
        id = this.#nextFontId++;
        this.#fontIds.set(font, id);
        return id;
    }

    get(text, font) {
        if (!text || !font) return 0;
        const fontId = this.#getFontId(font);

        let fontCache = this.#cache.get(fontId);
        if (!fontCache) {
            fontCache = new Map();
            this.#cache.set(fontId, fontCache);
        }

        let width = fontCache.get(text);
        if (width !== undefined) return width;

        if (!this.#measureImg || !this.#measureGr) {
            this.#disposeSurface();
            try {
                this.#measureImg = gdi.CreateImage(1, 1);
                this.#measureGr = this.#measureImg ? this.#measureImg.GetGraphics() : null;
                if (!this.#measureImg || !this.#measureGr) {
                    this.#disposeSurface();
                }
            } catch (e) {
                Debug.log('TextMeasurementService.createSurface', e);
                this.#disposeSurface();
            }
        }

        width = this.#measureGr ? this.#measureGr.CalcTextWidth(text, font) : 0;
        fontCache.set(text, width);

        if (fontCache.size > this.#maxPerFont) {
            let count = 80;
            for (const k of fontCache.keys()) {
                fontCache.delete(k);
                if (--count <= 0) break;
            }
        }
        return width;
    }

    clear() {
        for (const subMap of this.#cache.values()) {
            subMap.clear();
        }
        this.#cache.clear();
        this.#fontIds = new WeakMap();
    }

    #disposeSurface() {
        if (this.#measureImg) {
            try { if (this.#measureGr) this.#measureImg.ReleaseGraphics(this.#measureGr); } catch {}
            try { if (typeof this.#measureImg.Dispose === 'function') this.#measureImg.Dispose(); } catch {}
            this.#measureImg = null;
            this.#measureGr = null;
        }
    }

    dispose() {
        this.clear();
        this.#disposeSurface();
    }
}

// ============================================================================================
// 2B. CRT RETRO OVERLAY ENGINE (PRE-BAKED TILE + COSINE SCANLINES + BLOOM + MONITOR BEZEL)
// ============================================================================================
class CrtOverlayEngine {
    static PHOSPHORS = [
        { name: 'Color CRT', bg: null,                     stripe1: null,                        stripe2: null,                        text: null,                       dim: null,                        num: null,                       accent: null,                        playingText: null },
        { name: 'Green P1',  bg: GdiUtils.RGB(5, 13, 7),   stripe1: GdiUtils.RGBA(0, 22, 6, 45), stripe2: GdiUtils.RGBA(0, 8, 2, 22),  text: GdiUtils.RGB(72, 245, 115), dim: GdiUtils.RGB(36, 145, 65),   num: GdiUtils.RGB(28, 115, 50),  accent: GdiUtils.RGB(140, 255, 165), playingText: GdiUtils.RGB(205, 255, 215) },
        { name: 'Amber P3',  bg: GdiUtils.RGB(14, 9, 3),   stripe1: GdiUtils.RGBA(28, 15, 0, 45),stripe2: GdiUtils.RGBA(10, 5, 0, 22), text: GdiUtils.RGB(255, 176, 24), dim: GdiUtils.RGB(165, 102, 16),  num: GdiUtils.RGB(125, 76, 12),  accent: GdiUtils.RGB(255, 214, 92),  playingText: GdiUtils.RGB(255, 238, 175) },
        { name: 'White P4',  bg: GdiUtils.RGB(10, 12, 15), stripe1: GdiUtils.RGBA(22, 26, 32, 45),stripe2: GdiUtils.RGBA(8, 10, 14, 22),text: GdiUtils.RGB(218, 228, 240),dim: GdiUtils.RGB(125, 138, 155), num: GdiUtils.RGB(90, 102, 118), accent: GdiUtils.RGB(255, 255, 255), playingText: GdiUtils.RGB(255, 255, 255) }
    ];

    static SCANLINE_LABELS = ['Subtle', 'Medium', 'Heavy'];
    static MASK_LABELS     = ['Aperture Grille', 'Shadow Mask', 'Slot Mask', 'Scanlines Only'];
    static BEZEL_LABELS    = ['Off', 'Slim Corners', 'Dark Frame', 'Darker Frame', 'Light Frame'];
    static VIGNETTE_LABELS = ['Off', 'Whisper', 'Corner Soft', 'Subtle Edge', 'Classic Tube', 'Deep Arcade'];

    #crtLayerBmp = null;
    #crtRawBmp = null;
    #key = '';
    #failedKey = '';

    static getPhosphor(settings) {
        if (!settings?.crtMode) return null;
        const idx = GdiUtils.clamp(settings.crtPhosphor | 0, 0, CrtOverlayEngine.PHOSPHORS.length - 1);
        return idx > 0 ? CrtOverlayEngine.PHOSPHORS[idx] : null;
    }

    static getBezelInset(settings) {
        if (!settings?.crtMode) return 0;
        if ((settings.crtBezel | 0) < 2) return 0;
        return GdiUtils.scale(GdiUtils.clamp(settings.crtBezelSize ?? 10, 4, 40));
    }

    static getCrtBounds(settings, procInsets = null) {
        const bL    = GdiUtils.scale(settings.borderLeft ?? settings.borderSize ?? 0);
        const bR    = GdiUtils.scale(settings.borderRight ?? settings.borderSize ?? 0);
        const bT    = GdiUtils.scale(settings.borderTop ?? settings.borderSize ?? 0);
        const bB    = GdiUtils.scale(settings.borderBottom ?? settings.borderSize ?? 0);
        const pL    = procInsets ? procInsets.left   : 0;
        const pR    = procInsets ? procInsets.right  : 0;
        const pT    = procInsets ? procInsets.top    : 0;
        const pB    = procInsets ? procInsets.bottom : 0;
        const left  = bL + pL;
        const top   = bT + pT;
        const right = bR + pR;
        const bot   = bB + pB;
        return {
            x: left,
            y: top,
            w: Math.max(10, window.Width - left - right),
            h: Math.max(10, window.Height - top - bot)
        };
    }

    static drawText(gr, text, font, col, x, y, w, h, flags, settings, isHero = false) {
        if (!text || !font) return;
        const f = flags ?? 0;
        const gNorm = (settings?.crtMode && settings?.crtGlow)
            ? GdiUtils.clamp(settings.crtGlowLevel ?? 35, 0, 100) / 100
            : 0;
        if (gNorm > 0) {
            const ox1 = Math.max(1, GdiUtils.scale(1));
            const ox2 = Math.max(2, GdiUtils.scale(2));
            if ((settings.crtPhosphor | 0) === 0) {
                if (isHero) {
                    const wA = Math.round(28 * gNorm);
                    const cA = Math.round(135 * gNorm);
                    if (wA > 0) {
                        const softW = GdiUtils.RGBA(255, 255, 255, wA);
                        gr.DrawString(text, font, softW, x - ox2, y, w, h, f);
                        gr.DrawString(text, font, softW, x + ox2, y, w, h, f);
                        gr.DrawString(text, font, softW, x, y - ox1, w, h, f);
                        gr.DrawString(text, font, softW, x, y + ox1, w, h, f);
                    }
                    if (cA > 0) {
                        gr.DrawString(text, font, GdiUtils.RGBA(255, 40, 75, cA),  x - ox2, y, w, h, f);
                        gr.DrawString(text, font, GdiUtils.RGBA(35, 225, 255, cA), x + ox2, y, w, h, f);
                    }
                } else {
                    const sA = Math.round(80 * gNorm);
                    if (sA > 0) {
                        gr.DrawString(text, font, GdiUtils.RGBA(255, 45, 75, sA),  x - ox1, y, w, h, f);
                        gr.DrawString(text, font, GdiUtils.RGBA(40, 220, 255, sA), x + ox1, y, w, h, f);
                    }
                }
            } else {
                if (isHero) {
                    const outA = Math.round(40 * gNorm);
                    const inA  = Math.round(90 * gNorm);
                    if (outA > 0) {
                        const outerGlow = GdiUtils.setAlpha(col, outA);
                        gr.DrawString(text, font, outerGlow, x - ox2, y - ox1, w, h, f);
                        gr.DrawString(text, font, outerGlow, x + ox2, y - ox1, w, h, f);
                        gr.DrawString(text, font, outerGlow, x - ox2, y + ox1, w, h, f);
                        gr.DrawString(text, font, outerGlow, x + ox2, y + ox1, w, h, f);
                    }
                    if (inA > 0) {
                        const innerGlow = GdiUtils.setAlpha(col, inA);
                        gr.DrawString(text, font, innerGlow, x - ox1, y, w, h, f);
                        gr.DrawString(text, font, innerGlow, x + ox1, y, w, h, f);
                        gr.DrawString(text, font, innerGlow, x, y - ox1, w, h, f);
                        gr.DrawString(text, font, innerGlow, x, y + ox1, w, h, f);
                    }
                } else {
                    const subA = Math.round(56 * gNorm);
                    if (subA > 0) {
                        const subGlow = GdiUtils.setAlpha(col, subA);
                        gr.DrawString(text, font, subGlow, x - ox1, y, w, h, f);
                        gr.DrawString(text, font, subGlow, x + ox1, y, w, h, f);
                    }
                }
            }
        }
        gr.DrawString(text, font, col, x, y, w, h, f);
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
        this.#disposeLayer(true);
    }

    #disposeLayer(clearFail = true) {
        if (this.#crtRawBmp && typeof this.#crtRawBmp.Dispose === 'function') { try { this.#crtRawBmp.Dispose(); } catch {} }
        if (this.#crtLayerBmp && typeof this.#crtLayerBmp.Dispose === 'function') { try { this.#crtLayerBmp.Dispose(); } catch {} }
        this.#crtRawBmp = null;
        this.#crtLayerBmp = null;
        this.#key = '';
        if (clearFail) this.#failedKey = '';
    }

    rebuildLayer(w, h, settings) {
        if (!settings?.crtMode || w <= 0 || h <= 0) {
            this.#disposeLayer(true);
            return;
        }

        const dpi       = GdiUtils.dpiScale;
        const phosphor  = GdiUtils.clamp(settings.crtPhosphor | 0, 0, CrtOverlayEngine.PHOSPHORS.length - 1);
        const scanOn    = (settings.crtScanlines !== false);
        const scanLvl   = GdiUtils.clamp(settings.crtScanlineLevel | 0, 0, 2);
        const maskType  = GdiUtils.clamp(settings.crtMaskType | 0, 0, 3);
        const bezelType = GdiUtils.clamp(settings.crtBezel | 0, 0, 4);
        const bezelSize = GdiUtils.clamp(settings.crtBezelSize ?? 10, 4, 40);
        const curvPct   = GdiUtils.clamp(settings.crtCurvature ?? 30, 0, 100);
        const vigLvl    = GdiUtils.clamp(settings.crtVignette | 0, 0, 5);
        const glareOn   = Boolean(settings.crtGlare);
        const glowOn    = Boolean(settings.crtGlow);
        const glowPct   = glowOn ? GdiUtils.clamp(settings.crtGlowLevel ?? 35, 0, 100) : 0;
        const glowNorm  = glowPct / 100;

        const key = `${w}|${h}|${dpi}|${phosphor}|${scanOn ? 1 : 0}|${scanLvl}|${maskType}|${bezelType}|${bezelSize}|${curvPct}|${vigLvl}|${glareOn ? 1 : 0}|${glowPct}`;
        if ((this.#crtRawBmp || this.#crtLayerBmp) && this.#key === key) return;
        if (this.#failedKey === key) return;

        this.#disposeLayer(false);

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

        let bmp = null, g = null, tile = null, scanStrip = null, bloom = null, vig = null, vigMask = null, frameBmp = null, maskBmp = null;
        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp) throw new Error('CreateImage(bmp) failed');
            g = bmp.GetGraphics();
            if (!g) throw new Error('GetGraphics(bmp) failed');
            try {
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
                    if (!tile) throw new Error('CreateImage(tile) failed');
                    const tg = tile.GetGraphics();
                    if (!tg) throw new Error('GetGraphics(tile) failed');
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
                        try { tile.ReleaseGraphics(tg); } catch {}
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

                if (scanOn && scanBow > 0 && screenW > 4 && screenH > 4) {
                    const stripW = 8;
                    scanStrip = gdi.CreateImage(stripW, screenH);
                    if (!scanStrip) throw new Error('CreateImage(scanStrip) failed');
                    const sg = scanStrip.GetGraphics();
                    if (!sg) throw new Error('GetGraphics(scanStrip) failed');
                    try {
                        for (let y = 0; y < screenH; y++) {
                            drawCosineScanRow(sg, y, stripW, y % scanPitch);
                        }
                    } finally {
                        try { scanStrip.ReleaseGraphics(sg); } catch {}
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

                if (glowNorm > 0 && screenW > 16 && screenH > 16) {
                    const bw = 128, bh = 96;
                    const bloomCol = isMono ? monoCol : GdiUtils.RGB(190, 225, 255);
                    const aOuter = Math.round((isMono ? 28 : 16) * glowNorm);
                    const aInner = Math.round((isMono ? 22 : 12) * glowNorm);
                    if (aOuter > 0 || aInner > 0) {
                        bloom = gdi.CreateImage(bw, bh);
                        if (!bloom) throw new Error('CreateImage(bloom) failed');
                        const bg = bloom.GetGraphics();
                        if (!bg) throw new Error('GetGraphics(bloom) failed');
                        try {
                            bg.SetSmoothingMode(2);
                            if (aOuter > 0) bg.FillEllipse(12, 10, bw - 24, bh - 20, GdiUtils.setAlpha(bloomCol, aOuter));
                            if (aInner > 0) bg.FillEllipse(28, 22, bw - 56, bh - 44, GdiUtils.setAlpha(bloomCol, aInner));
                        } finally {
                            try { bg.SetSmoothingMode(0); } catch {}
                            try { bloom.ReleaseGraphics(bg); } catch {}
                        }
                        bloom.StackBlur(18);
                        g.SetInterpolationMode(7);
                        g.DrawImage(bloom, screenX, screenY, screenW, screenH, 0, 0, bw, bh);
                    }
                }

                if (vigLvl > 0 && screenW > 16 && screenH > 16) {
                    const vw = 240, vh = 180;
                    const vigPresets = [
                        null,
                        [1, 1, 28, 14, 68],
                        [0, 0, 44, 16, 82],
                        [1, 1, 34, 16, 88],
                        [2, 2, 38, 18, 110],
                        [3, 3, 44, 20, 138]
                    ];
                    const [padX, padY, vRad, blurR, vigAlpha] = vigPresets[vigLvl];

                    vig = gdi.CreateImage(vw, vh);
                    if (!vig) throw new Error('CreateImage(vig) failed');
                    const vg = vig.GetGraphics();
                    if (!vg) throw new Error('GetGraphics(vig) failed');
                    try {
                        vg.FillSolidRect(0, 0, vw, vh, 0xFF000000);
                    } finally {
                        try { vig.ReleaseGraphics(vg); } catch {}
                    }

                    vigMask = gdi.CreateImage(vw, vh);
                    if (!vigMask) throw new Error('CreateImage(vigMask) failed');
                    const vmg = vigMask.GetGraphics();
                    if (!vmg) throw new Error('GetGraphics(vigMask) failed');
                    try {
                        vmg.FillSolidRect(0, 0, vw, vh, 0xFF000000);
                        vmg.SetSmoothingMode(2);
                        vmg.FillRoundRect(padX, padY, Math.max(4, vw - padX * 2), Math.max(4, vh - padY * 2), vRad, vRad, 0xFFFFFFFF);
                    } finally {
                        try { vmg.SetSmoothingMode(0); } catch {}
                        try { vigMask.ReleaseGraphics(vmg); } catch {}
                    }

                    vig.ApplyMask(vigMask);
                    vig.StackBlur(blurR);
                    g.SetInterpolationMode(7);
                    g.DrawImage(vig, screenX, screenY, screenW, screenH, 0, 0, vw, vh, 0, vigAlpha);
                }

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
                    if (!frameBmp || !maskBmp) throw new Error('CreateImage(CRT frame/mask) failed');

                    const fg = frameBmp.GetGraphics();
                    if (!fg) throw new Error('GetGraphics(CRT frame) failed');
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
                        try { frameBmp.ReleaseGraphics(fg); } catch {}
                    }

                    const mg = maskBmp.GetGraphics();
                    if (!mg) throw new Error('GetGraphics(CRT mask) failed');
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
                    } finally {
                        try { mg.SetSmoothingMode(0); } catch {}
                        try { maskBmp.ReleaseGraphics(mg); } catch {}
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
                try { g.SetSmoothingMode(0); } catch {}
                try { g.SetInterpolationMode(0); } catch {}
                try { bmp.ReleaseGraphics(g); } catch {}
                g = null;
            }

            this.#crtLayerBmp = bmp;
            bmp = null;
            if (typeof this.#crtLayerBmp.CreateRawBitmap === 'function') {
                try { this.#crtRawBmp = this.#crtLayerBmp.CreateRawBitmap(); } catch {}
            }
            this.#key = key;
            this.#failedKey = '';
        } catch (e) {
            Debug.log('CrtOverlayEngine.rebuildLayer', e);
            this.#failedKey = key;
            this.#disposeLayer(false);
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

    draw(gr, x, y, w, h, settings) {
        if (!settings?.crtMode || w <= 0 || h <= 0) return;
        this.rebuildLayer(w, h, settings);
        try {
            if (this.#crtRawBmp && typeof gr.GdiAlphaBlend === 'function') {
                gr.GdiAlphaBlend(this.#crtRawBmp, x, y, w, h, 0, 0, w, h, 255);
            } else if (this.#crtLayerBmp) {
                gr.SetInterpolationMode(3);
                try {
                    gr.DrawImage(this.#crtLayerBmp, x, y, w, h, 0, 0, w, h);
                } finally {
                    gr.SetInterpolationMode(0);
                }
            }
        } catch (e) {
            Debug.log('CrtOverlayEngine.draw', e);
        }
    }

    dispose() {
        this.#disposeLayer(true);
    }
}

// ============================================================================================
// 2C. PROCEDURAL BEZEL ENGINE (ARCHITECTURAL HARDWARE FRAMES WITH PRE-BAKED TEXTURE TILES)
// ============================================================================================
class ProceduralBezelEngine {
    static PRESET_NAMES = [
        'None (Off)',
        '70s Silver Receiver',
        '80s Hi-Fi Pinstripe',
        'Walnut Side-Cheeks',
        '19" Studio Rackmount',
        'CNC Aluminum',
        'Smoked Glass Slab',
        'Cyber Chamfer (45°)',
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
    #key       = '';
    #failedKey = '';

    static getInsets(settings) {
        const mode = GdiUtils.clamp(settings?.procBezelMode | 0, 0, ProceduralBezelEngine.PRESET_NAMES.length - 1);
        if (mode === 0) return { left: 0, right: 0, top: 0, bottom: 0 };

        const sz = GdiUtils.scale(GdiUtils.clamp(settings.procBezelSize ?? 14, 4, 40));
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

    static #resolveFrameBase(settings) {
        const cMode = GdiUtils.clamp(settings?.procBezelColorMode | 0, 0, ProceduralBezelEngine.FRAME_COLORS.length);
        if (cMode === 0) return null;
        if (cMode === ProceduralBezelEngine.FRAME_COLORS.length) {
            return (settings.procBezelFrameColor >>> 0) || GdiUtils.RGB(64, 68, 76);
        }
        return ProceduralBezelEngine.FRAME_COLORS[cMode]?.color ?? null;
    }

    #getTextureTile(kind, param = 0) {
        const key = `${kind}|${param}`;
        if (this.#texTiles.has(key)) return this.#texTiles.get(key);

        let img = null, g = null, failed = false;
        try {
            const n = (kind === 'carbon')
                ? Math.max(3, param | 0) * 2
                : ((kind === 'stipple' || kind === 'mat')
                    ? Math.max(48, Math.floor(64 / Math.max(2, param | 0)) * Math.max(2, param | 0))
                    : 64);

            img = gdi.CreateImage(n, n);
            if (!img) return null;
            g = img.GetGraphics();
            if (!g) { failed = true; return null; }

            if (kind === 'carbon') {
                const c = Math.max(3, param | 0);
                g.FillSolidRect(0, 0, n, n, GdiUtils.RGBA(0, 0, 0, 0));
                for (let y = 0; y < n; y++) {
                    for (let x = 0; x < n; x++) {
                        const warp = ((x < c) === (y < c));
                        const u = warp ? (x % c) : (y % c);
                        const v = Math.sin(((u + 0.5) / c) * Math.PI);
                        const hi = Math.round(v * 38), lo = Math.round((1 - v) * 65);
                        if (lo > 0) g.FillSolidRect(x, y, 1, 1, GdiUtils.RGBA(0, 0, 0, lo));
                        if (hi > 0) g.FillSolidRect(x, y, 1, 1, GdiUtils.RGBA(255, 255, 255, hi));
                    }
                }
            } else if (kind === 'brushed' || kind === 'brushedWarm') {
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
                g.FillSolidRect(0, 0, n, n, GdiUtils.RGBA(0, 0, 0, 0));
                const col = GdiUtils.RGBA(255, 255, 255, 9);
                for (let fy = 0; fy < n; fy += 2) {
                    g.FillSolidRect(0, fy, n, 1, col);
                }
            }
        } catch {
            failed = true;
        } finally {
            if (g && img) { try { img.ReleaseGraphics(g); } catch {} g = null; }
            if (failed && img) { try { img.Dispose(); } catch {} img = null; }
        }

        if (img && !failed) {
            this.#texTiles.set(key, img);
            return img;
        }
        return null;
    }

    static #stampTile(fg, tile, w, h, sx = 0, sy = 0, sw = 0, sh = 0) {
        if (!tile || tile.Width <= 0 || tile.Height <= 0) return;
        const tw = tile.Width, th = tile.Height;
        const hasCutout = sw > 0 && sh > 0;
        fg.SetInterpolationMode(3);
        try {
            for (let ty = 0; ty < h; ty += th) {
                const dh = Math.min(th, h - ty);
                for (let tx = 0; tx < w; tx += tw) {
                    const dw = Math.min(tw, w - tx);
                    if (hasCutout && tx >= sx && tx + dw <= sx + sw && ty >= sy && ty + dh <= sy + sh) continue;
                    fg.DrawImage(tile, tx, ty, dw, dh, 0, 0, dw, dh);
                }
            }
        } finally {
            fg.SetInterpolationMode(0);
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

    invalidate(clearFail = true) {
        if (this.#rawBmp)   { try { this.#rawBmp.Dispose(); }   catch {} this.#rawBmp = null; }
        if (this.#layerBmp) { try { this.#layerBmp.Dispose(); } catch {} this.#layerBmp = null; }
        this.#key = '';
        if (clearFail) this.#failedKey = '';
    }

    rebuild(w, h, settings, resolvedAccent = null) {
        const mode = GdiUtils.clamp(settings?.procBezelMode | 0, 0, ProceduralBezelEngine.PRESET_NAMES.length - 1);
        if (mode === 0 || w <= 16 || h <= 16) {
            this.invalidate(true);
            return;
        }

        const dpi        = GdiUtils.dpiScale;
        const sizeCfg    = GdiUtils.clamp(settings.procBezelSize ?? 14, 4, 40);
        const frameCol   = ProceduralBezelEngine.#resolveFrameBase(settings);
        const accentCol  = ((resolvedAccent ?? settings.procBezelColor) >>> 0) || GdiUtils.RGB(212, 175, 55);
        const uniform    = Boolean(settings.procBezelUniform);
        const key        = `${w}|${h}|${dpi}|${mode}|${sizeCfg}|${frameCol ?? 'native'}|${accentCol}|${uniform ? 1 : 0}`;

        if ((this.#rawBmp || this.#layerBmp) && this.#key === key) return;
        if (this.#failedKey === key) return;

        this.invalidate(false);

        const insets = ProceduralBezelEngine.getInsets(settings);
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
        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp) throw new Error('CreateImage(procBezel) failed');
            g = bmp.GetGraphics();
            if (!g) throw new Error('GetGraphics(procBezel) failed');
            try {
                frameBmp = gdi.CreateImage(w, h);
                maskBmp  = gdi.CreateImage(w, h);
                if (!frameBmp || !maskBmp) throw new Error('CreateImage(procBezel frame/mask) failed');

                let rad = Math.min(GdiUtils.scale(6), Math.floor(sw / 4), Math.floor(sh / 4));

                const fg = frameBmp.GetGraphics();
                if (!fg) throw new Error('GetGraphics(procBezel frame) failed');
                try {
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
                    } else if (mode === 4) {
                        if (uniform) {
                            fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(28, 30, 34));
                        } else {
                            const topC = frameCol ? colHi : GdiUtils.RGB(34, 36, 40);
                            const botC = frameCol ? colLo : GdiUtils.RGB(24, 26, 30);
                            fg.FillGradRect(0, 0, w, h, 90, topC, botC);
                            fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 24));
                        }
                    } else if (mode === 5) {
                        if (uniform) {
                            fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(102, 108, 118));
                        } else {
                            const topC = frameCol ? colHi : GdiUtils.RGB(142, 148, 158);
                            const botC = frameCol ? colLo : GdiUtils.RGB(62, 66, 74);
                            fg.FillGradRect(0, 0, w, h, 135, topC, botC);
                            fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 70));
                        }
                    } else if (mode === 6) {
                        const glassCol = frameCol ? ((0xFF000000 | colMid) >>> 0) : GdiUtils.RGB(12, 14, 18);
                        fg.FillSolidRect(0, 0, w, h, glassCol);
                        if (!uniform) {
                            fg.FillGradRect(0, 0, w, Math.max(8, Math.floor(h * 0.45)), 120, GdiUtils.RGBA(255, 255, 255, 65), GdiUtils.RGBA(255, 255, 255, 0));
                        }
                    } else if (mode === 7) {
                        const cyberBg = frameCol ? (uniform ? colMid : ProceduralBezelEngine.#scaleColor(frameCol, 0.72)) : GdiUtils.RGB(14, 16, 22);
                        fg.FillSolidRect(0, 0, w, h, cyberBg);
                    } else if (mode === 8) {
                        const carbonBg = frameCol ? (uniform ? colMid : ProceduralBezelEngine.#scaleColor(frameCol, 0.75)) : GdiUtils.RGB(22, 24, 28);
                        fg.FillSolidRect(0, 0, w, h, carbonBg);
                        if (!uniform) {
                            const cell = GdiUtils.clamp(Math.round(GdiUtils.scale(4)), 3, 7);
                            ProceduralBezelEngine.#stampTile(fg, this.#getTextureTile('carbon', cell), w, h, sx, sy, sw, sh);
                        }
                    } else if (mode === 9) {
                        const oledCol = frameCol ? ((0xFF000000 | colMid) >>> 0) : GdiUtils.RGB(8, 8, 10);
                        fg.FillSolidRect(0, 0, w, h, oledCol);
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
                    } else if (mode === 16) {
                        if (uniform) {
                            fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(30, 32, 36));
                        } else {
                            const topC = frameCol ? colHi : GdiUtils.RGB(36, 38, 42);
                            const botC = frameCol ? colLo : GdiUtils.RGB(24, 26, 30);
                            fg.FillGradRect(0, 0, w, h, 90, topC, botC);
                            fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 28));
                        }
                        const r16 = Math.min(GdiUtils.scale(8), Math.floor(sw / 4), Math.floor(sh / 4));
                        fg.SetSmoothingMode(2);
                        fg.FillRoundRect(sx - collarW, sy - collarW, sw + collarW * 2, sh + collarW * 2, r16 + collarW, r16 + collarW, GdiUtils.setAlpha(accentCol, 240));
                        fg.SetSmoothingMode(0);
                    } else if (mode === 17) {
                        const frostCol = frameCol ? ((0xFF000000 | colMid) >>> 0) : GdiUtils.RGB(18, 22, 28);
                        fg.FillSolidRect(0, 0, w, h, frostCol);
                        if (!uniform) {
                            ProceduralBezelEngine.#stampTile(fg, this.#getTextureTile('frost'), w, h, sx, sy, sw, sh);
                            fg.FillGradRect(0, 0, w, Math.max(8, Math.floor(h * 0.4)), 120, GdiUtils.RGBA(255, 255, 255, 55), GdiUtils.RGBA(255, 255, 255, 0));
                        }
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
                    }
                } finally {
                    try { fg.SetSmoothingMode(0); } catch {}
                    try { frameBmp.ReleaseGraphics(fg); } catch {}
                }

                const radBase = (mode === 5 || mode === 6) ? 10
                    : ((mode === 8 || mode === 9 || mode === 16 || mode === 17) ? 8
                    : ((mode === 19) ? 5
                    : ((mode === 4 || mode === 10 || mode === 13) ? 4
                    : ((mode === 3 || mode === 14) ? 3 : 6))));
                rad = Math.min(GdiUtils.scale(radBase), Math.floor(sw / 4), Math.floor(sh / 4));

                const mg = maskBmp.GetGraphics();
                if (!mg) throw new Error('GetGraphics(procBezel mask) failed');
                try {
                    mg.FillSolidRect(0, 0, w, h, 0xFF000000);
                    mg.SetSmoothingMode(2);
                    if (mode === 7) {
                        const cut = Math.min(GdiUtils.scale(14), Math.floor(sw / 5), Math.floor(sh / 5));
                        const pts = ProceduralBezelEngine.#buildChamferPoly(sx, sy, sw, sh, cut);
                        GdiUtils.fillPolygon(mg, 0xFFFFFFFF, 0, pts);
                    } else if (mode === 11) {
                        const pts = ProceduralBezelEngine.#buildDecoPoly(sx, sy, sw, sh, decoStep2, decoStep1);
                        GdiUtils.fillPolygon(mg, 0xFFFFFFFF, 0, pts);
                    } else if (mode === 12) {
                        const pts = ProceduralBezelEngine.#buildHandheldPoly(sx, sy, sw, sh, hhRad, hhBrRad);
                        GdiUtils.fillPolygon(mg, 0xFFFFFFFF, 0, pts);
                    } else if (mode === 15) {
                        mg.SetSmoothingMode(0);
                        mg.FillSolidRect(sx, sy, sw, sh, 0xFFFFFFFF);
                    } else {
                        mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                    }
                } finally {
                    try { mg.SetSmoothingMode(0); } catch {}
                    try { maskBmp.ReleaseGraphics(mg); } catch {}
                }

                frameBmp.ApplyMask(maskBmp);
                g.SetInterpolationMode(3);
                g.DrawImage(frameBmp, 0, 0, w, h, 0, 0, w, h, 0, frameAlpha);

                g.SetSmoothingMode(2);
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
            } finally {
                try { g.SetSmoothingMode(0); } catch {}
                try { g.SetInterpolationMode(0); } catch {}
                try { bmp.ReleaseGraphics(g); } catch {}
                g = null;
            }

            this.#layerBmp = bmp;
            bmp = null;
            if (typeof this.#layerBmp.CreateRawBitmap === 'function') {
                try { this.#rawBmp = this.#layerBmp.CreateRawBitmap(); } catch {}
            }
            this.#key = key;
            this.#failedKey = '';
        } catch (e) {
            Debug.log('ProceduralBezelEngine.rebuild', e);
            this.#failedKey = key;
            this.invalidate(false);
        } finally {
            if (bmp      && typeof bmp.Dispose      === 'function') { try { bmp.Dispose();      } catch {} }
            if (frameBmp && typeof frameBmp.Dispose === 'function') { try { frameBmp.Dispose(); } catch {} }
            if (maskBmp  && typeof maskBmp.Dispose  === 'function') { try { maskBmp.Dispose();  } catch {} }
        }
    }

    draw(gr, x, y, w, h, settings, resolvedAccent = null) {
        if (!settings?.procBezelMode || w <= 16 || h <= 16) return;
        this.rebuild(w, h, settings, resolvedAccent);
        try {
            if (this.#rawBmp && typeof gr.GdiAlphaBlend === 'function') {
                gr.GdiAlphaBlend(this.#rawBmp, x, y, w, h, 0, 0, w, h, 255);
            } else if (this.#layerBmp) {
                gr.SetInterpolationMode(3);
                try {
                    gr.DrawImage(this.#layerBmp, x, y, w, h, 0, 0, w, h);
                } finally {
                    gr.SetInterpolationMode(0);
                }
            }
        } catch (e) {
            Debug.log('ProceduralBezelEngine.draw', e);
        }
    }

    dispose() {
        this.invalidate(true);
        for (const tile of this.#texTiles.values()) {
            if (tile && typeof tile.Dispose === 'function') { try { tile.Dispose(); } catch {} }
        }
        this.#texTiles.clear();
    }
}

// ============================================================================================
// 3. LAYER COMPOSITOR & VISUAL BACKDROP
// ============================================================================================
class LayerCompositor {
    #bg = null;
    #blurredImg = null;
    #compositeImg = null;
    #compositeRawBmp = null;

    #valid = false;
    #stale = false;
    #failed = false;
    #compositeValid = false;
    #compositeFailedKey = '';

    #lastFolderPath = '';
    #lastBlur = -1;
    #lastArtPath = '';
    #lastArtKey = '';
    #lastColourKey = '';

    #artVersion = 0;
    #blurVersion = 0;
    #compositeArtVersion = -1;
    #compositeBlurVersion = -1;
    #compositeW = 0;
    #compositeH = 0;

    domColours = [];
    brightColours = [];
    darkColours = [];
    dynamicBg = null;
    accent = GdiUtils.RGB(120, 140, 180);
    pendingArtKey = { token: 0, key: '', rawPath: '' };

    get bg()              { return this.#bg; }
    get blurredImg()      { return this.#blurredImg; }
    get compositeImg()    { return this.#compositeImg; }
    get compositeRawBmp() { return this.#compositeRawBmp; }
    get valid()           { return this.#valid; }
    get stale()           { return this.#stale; }
    get failed()          { return this.#failed; }
    get lastArtPath()     { return this.#lastArtPath; }
    get lastArtKey()      { return this.#lastArtKey; }
    get lastFolderPath()  { return this.#lastFolderPath; }

    set lastFolderPath(v) { this.#lastFolderPath = v; }
    set lastArtKey(v)     { this.#lastArtKey = v; }

    #blurScale(blurR) {
        if (blurR <= 8)   return 1;
        if (blurR <= 20)  return 1.5;
        if (blurR <= 40)  return 2;
        if (blurR <= 80)  return 3;
        if (blurR <= 180) return 4;
        return 6;
    }

    invalidate(folder) {
        this.#stale = true;
        this.#failed = false;
        this.#lastBlur = -1;
        this.#artVersion++;
        if (folder !== undefined) this.#lastFolderPath = folder || '';
        this.#compositeValid = false;
        this.#compositeFailedKey = '';
    }

    invalidateComposite() {
        this.#compositeValid = false;
        this.#compositeFailedKey = '';
    }

    extractColours(img, key) {
        if (key && key === this.#lastColourKey && (this.domColours.length || this.darkColours.length)) return;
        this.domColours = [];
        this.brightColours = [];
        this.darkColours = [];
        if (!img || img.Width <= 0 || img.Height <= 0) {
            this.#lastColourKey = key;
            return;
        }

        let thumb = null;
        try {
            if (img.Width > 150 || img.Height > 150) {
                thumb = img.Resize(128, 128);
            }
            const target = thumb || img;
            let scheme = null;
            if (typeof target.GetColourSchemeJSON === 'function') {
                try { scheme = JSON.parse(target.GetColourSchemeJSON(10)); } catch {}
            } else if (typeof target.GetColourScheme === 'function') {
                const raw = target.GetColourScheme(10);
                scheme = typeof raw === 'string' ? JSON.parse(raw) : raw;
            }

            if (Array.isArray(scheme) && scheme.length > 0) {
                this.domColours = scheme.map(e => {
                    if (typeof e === 'number') return e >>> 0;
                    if (e && typeof e.col === 'number') return e.col >>> 0;
                    if (e && typeof e.colour === 'number') return e.colour >>> 0;
                    return 0;
                }).filter(c => (c & 0x00FFFFFF) !== 0);

                if (this.domColours.length > 0) {
                    const sorted = this.domColours.slice().sort((a, b) => {
                        const lumA = 0.299 * ((a >> 16) & 255) + 0.587 * ((a >> 8) & 255) + 0.114 * (a & 255);
                        const lumB = 0.299 * ((b >> 16) & 255) + 0.587 * ((b >> 8) & 255) + 0.114 * (b & 255);
                        return lumB - lumA;
                    });
                    this.brightColours = sorted.slice(0, Math.max(1, Math.ceil(sorted.length / 2)));
                    this.darkColours   = sorted.slice(Math.max(1, Math.ceil(sorted.length / 2)));
                    if (!this.darkColours.length) this.darkColours = sorted.slice();
                }
            }
        } catch (e) {
            Debug.log('LayerCompositor.extractColours', e);
        } finally {
            if (thumb && typeof thumb.Dispose === 'function') { try { thumb.Dispose(); } catch {} }
        }
        this.#lastColourKey = key;
    }

    setArtwork(img, folder, rawPath, artKey) {
        let validImg = img;
        if (validImg && (validImg.Width <= 0 || validImg.Height <= 0)) {
            if (typeof validImg.Dispose === 'function') { try { validImg.Dispose(); } catch {} }
            validImg = null;
        }
        if (this.#bg && typeof this.#bg.Dispose === 'function') { try { this.#bg.Dispose(); } catch {} }
        this.#bg = validImg || null;
        if (rawPath !== undefined) this.#lastArtPath = rawPath;
        if (artKey !== undefined) this.#lastArtKey = artKey;
        this.invalidate(folder);
    }

    clearArtwork(folder, artKey = '') {
        if (this.#bg && typeof this.#bg.Dispose === 'function') { try { this.#bg.Dispose(); } catch {} }
        this.#bg = null;
        this.#lastArtPath = '';
        this.#lastArtKey = artKey;
        this.#valid = false;
        this.#stale = false;
        this.#lastBlur = -1;
        this.domColours = [];
        this.brightColours = [];
        this.darkColours = [];
        this.invalidate(folder || this.#lastFolderPath);
    }

    buildBlur(w, h, blurRadius) {
        if (w <= 0 || h <= 0) return;
        const blurR = GdiUtils.clamp(blurRadius, 0, 240);
        if (this.#valid && this.#blurredImg && this.#lastBlur === blurR) {
            this.#stale = false;
            return;
        }

        const scale = this.#blurScale(blurR);
        const maxDim = 1024;
        let dw = Math.max(32, Math.floor(w / scale));
        let dh = Math.max(32, Math.floor(h / scale));
        const maxSide = Math.max(dw, dh);
        if (maxSide > maxDim) {
            const shrink = maxSide / maxDim;
            dw = Math.max(32, Math.floor(dw / shrink));
            dh = Math.max(32, Math.floor(dh / shrink));
        }

        const effScale = w / dw;
        const maxSafeR = Math.max(0, Math.min(Math.floor(dw / 2) - 1, Math.floor(dh / 2) - 1));
        const rawScaledR = blurR > 0 ? Math.min(Math.floor(blurR / effScale), maxSafeR, 120) : 0;
        const scaledR = (rawScaledR >= 2) ? rawScaledR : (blurR > 0 && maxSafeR >= 2 ? 2 : 0);

        let temp = null;
        try {
            temp = gdi.CreateImage(dw, dh);
            if (!temp) throw new Error('CreateImage(blur) failed');
            const g = temp.GetGraphics();
            if (!g) throw new Error('GetGraphics(blur) failed');
            try {
                if (this.#bg && this.#bg.Width > 0 && this.#bg.Height > 0) {
                    g.DrawImage(this.#bg, 0, 0, dw, dh, 0, 0, this.#bg.Width, this.#bg.Height);
                } else {
                    g.FillSolidRect(0, 0, dw, dh, GdiUtils.RGB(20, 20, 28));
                }
            } finally {
                try { temp.ReleaseGraphics(g); } catch {}
            }
            if (scaledR >= 2) temp.StackBlur(scaledR);
            if (this.#blurredImg && typeof this.#blurredImg.Dispose === 'function') { try { this.#blurredImg.Dispose(); } catch {} }
            this.#blurredImg = temp;
            temp = null;
            this.#valid = true;
            this.#stale = false;
            this.#failed = false;
            this.#lastBlur = blurR;
            this.#blurVersion++;
            this.invalidateComposite();
        } catch (e) {
            Debug.log('LayerCompositor.buildBlur', e);
            this.#failed = true;
        } finally {
            if (temp && typeof temp.Dispose === 'function') { try { temp.Dispose(); } catch {} }
        }
    }

    buildComposite(w, h, s, settings, blurMode) {
        if (this.#compositeValid && this.#compositeImg && this.#compositeW === w && this.#compositeH === h &&
            this.#compositeArtVersion === this.#artVersion && this.#compositeBlurVersion === this.#blurVersion) return;

        const failKey = `${w}|${h}|${this.#artVersion}|${this.#blurVersion}|${settings.style}|${settings.bgAlpha}|${settings.useCustomStyleColors ? 1 : 0}|${settings.crtMode ? 1 : 0}|${settings.crtPhosphor | 0}`;
        if (this.#compositeFailedKey === failKey) return;

        if (this.#compositeRawBmp && typeof this.#compositeRawBmp.Dispose === 'function') { try { this.#compositeRawBmp.Dispose(); } catch {} }
        if (this.#compositeImg && typeof this.#compositeImg.Dispose === 'function') { try { this.#compositeImg.Dispose(); } catch {} }
        this.#compositeRawBmp = null;
        this.#compositeImg = null;
        if (w <= 0 || h <= 0) {
            this.#compositeFailedKey = '';
            return;
        }

        let bmp = null;
        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp) throw new Error('CreateImage(composite) failed');
            const g = bmp.GetGraphics();
            if (!g) throw new Error('GetGraphics(composite) failed');
            try {
                const crtPal = CrtOverlayEngine.getPhosphor(settings);
                if (crtPal) {
                    if (s.bg === 'art' || blurMode) {
                        if (this.#valid && this.#blurredImg && this.#blurredImg.Width > 0 && this.#blurredImg.Height > 0) {
                            g.DrawImage(this.#blurredImg, 0, 0, w, h, 0, 0, this.#blurredImg.Width, this.#blurredImg.Height);
                        } else {
                            g.FillSolidRect(0, 0, w, h, crtPal.bg);
                        }
                        g.FillSolidRect(0, 0, w, h, GdiUtils.setAlpha(crtPal.bg, 220));
                    } else {
                        g.FillSolidRect(0, 0, w, h, crtPal.bg);
                    }
                } else if (settings.useCustomStyleColors) {
                    g.FillSolidRect(0, 0, w, h, settings.customStyleBackgroundColor);
                } else {
                    if (s.bg === 'art' || blurMode) {
                        if (this.#valid && this.#blurredImg && this.#blurredImg.Width > 0 && this.#blurredImg.Height > 0) {
                            g.DrawImage(this.#blurredImg, 0, 0, w, h, 0, 0, this.#blurredImg.Width, this.#blurredImg.Height);
                        } else {
                            g.FillSolidRect(0, 0, w, h, s.panelBg);
                        }
                        if (settings.bgAlpha > 0) {
                            g.FillSolidRect(0, 0, w, h, GdiUtils.RGBA(0, 0, 0, settings.bgAlpha));
                        }
                    } else if (s.bg === 'dynamic') {
                        g.FillSolidRect(0, 0, w, h, this.dynamicBg || s.panelBg);
                    } else {
                        g.FillSolidRect(0, 0, w, h, s.panelBg);
                    }
                    if (s.overlay && !blurMode) {
                        g.FillSolidRect(0, 0, w, h, s.overlay);
                    }
                }
            } finally {
                try { bmp.ReleaseGraphics(g); } catch {}
            }
            this.#compositeImg = bmp;
            bmp = null;
            if (typeof this.#compositeImg.CreateRawBitmap === 'function') {
                try { this.#compositeRawBmp = this.#compositeImg.CreateRawBitmap(); } catch {}
            }
            this.#compositeValid = true;
            this.#compositeFailedKey = '';
            this.#compositeW = w;
            this.#compositeH = h;
            this.#compositeArtVersion = this.#artVersion;
            this.#compositeBlurVersion = this.#blurVersion;
        } catch (e) {
            Debug.log('LayerCompositor.buildComposite', e);
            if (bmp && typeof bmp.Dispose === 'function') { try { bmp.Dispose(); } catch {} }
            if (this.#compositeRawBmp && typeof this.#compositeRawBmp.Dispose === 'function') { try { this.#compositeRawBmp.Dispose(); } catch {} }
            if (this.#compositeImg && typeof this.#compositeImg.Dispose === 'function') { try { this.#compositeImg.Dispose(); } catch {} }
            this.#compositeRawBmp = null;
            this.#compositeImg = null;
            this.#compositeValid = false;
            this.#compositeFailedKey = failKey;
            this.#compositeW = 0;
            this.#compositeH = 0;
            this.#compositeArtVersion = -1;
            this.#compositeBlurVersion = -1;
        }
    }

    dispose() {
        [this.#bg, this.#blurredImg, this.#compositeImg, this.#compositeRawBmp].forEach(img => {
            if (img && typeof img.Dispose === 'function') try { img.Dispose(); } catch {}
        });
        this.#bg = null;
        this.#blurredImg = null;
        this.#compositeImg = null;
        this.#compositeRawBmp = null;
        this.#valid = false;
        this.#stale = false;
        this.#failed = false;
        this.#compositeValid = false;
        this.#compositeFailedKey = '';
    }
}

// ============================================================================================
// 4. BEZEL & OVERLAY ENGINE (ASYNC DECODING & WIN32 GDI ALPHABLEND CACHE)
// ============================================================================================
class BezelOverlayEngine {
    static EXTENSIONS = ['.png', '.jpg', '.jpeg', '.bmp', '.gif', '.webp'];

    #folder = '';
    #enabled = false;
    #fileName = '';
    #bezelBmp = null;
    #bezelLayerBmp = null;
    #bezelRawBmp = null;
    #bmpVersion = 0;
    #layerVersion = -1;
    #layerW = 0;
    #layerH = 0;
    #failedKey = '';
    #cachedList = null;
    #cachedFolder = null;
    #loadToken = 0;

    constructor(defaultFolder, enabled = false, file = '') {
        this.#folder = GdiUtils.sanitizePath(defaultFolder || 'profile\\skins\\overlay');
        this.#enabled = Boolean(enabled);
        this.#fileName = String(file || '');
    }

    get folder()   { return this.#folder; }
    get enabled()  { return this.#enabled; }
    get fileName() { return this.#fileName; }

    set folder(val) {
        const clean = GdiUtils.sanitizePath(val || 'profile\\skins\\overlay');
        if (clean !== this.#folder) {
            this.#folder = clean;
            this.invalidateCache();
        }
    }

    set enabled(val)  { this.#enabled = Boolean(val); }
    set fileName(val) { this.#fileName = String(val || ''); }

    stripExt(name) {
        const s = String(name || '');
        const low = s.toLowerCase();
        for (const ext of BezelOverlayEngine.EXTENSIONS) {
            if (low.endsWith(ext)) return s.slice(0, -ext.length);
        }
        return s;
    }

    resolveFolder(pathStr = this.#folder) {
        const clean = GdiUtils.sanitizePath(pathStr);
        if (!clean) return '';
        if (/^profile(?:[\\\/]|$)/i.test(clean)) {
            const sub = clean.replace(/^profile[\\\/]?/i, '').replace(/\//g, '\\');
            return GdiUtils.sanitizePath(`${GdiUtils.getProfilePath()}${sub}`);
        }
        return clean;
    }

    invalidateCache() {
        this.#cachedList = null;
        this.#cachedFolder = null;
        this.#failedKey = '';
    }

    #disposeLayer(clearFail = true) {
        if (this.#bezelRawBmp && typeof this.#bezelRawBmp.Dispose === 'function') { try { this.#bezelRawBmp.Dispose(); } catch {} }
        if (this.#bezelLayerBmp && typeof this.#bezelLayerBmp.Dispose === 'function') { try { this.#bezelLayerBmp.Dispose(); } catch {} }
        this.#bezelRawBmp = null;
        this.#bezelLayerBmp = null;
        this.#layerW = 0;
        this.#layerH = 0;
        this.#layerVersion = -1;
        if (clearFail) this.#failedKey = '';
    }

    rebuildLayer(w, h) {
        if (!this.#enabled || !this.#bezelBmp || this.#bezelBmp.Width <= 0 || this.#bezelBmp.Height <= 0 || w <= 0 || h <= 0) {
            this.#disposeLayer(true);
            return;
        }
        if ((this.#bezelRawBmp || this.#bezelLayerBmp) &&
            this.#layerW === w && this.#layerH === h && this.#layerVersion === this.#bmpVersion) {
            return;
        }

        const failKey = `${w}|${h}|${this.#bmpVersion}`;
        if (this.#failedKey === failKey) return;

        this.#disposeLayer(false);
        let bmp = null;
        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp) throw new Error('CreateImage(bezelLayer) failed');
            const g = bmp.GetGraphics();
            if (!g) throw new Error('GetGraphics(bezelLayer) failed');
            try {
                g.SetInterpolationMode(2);
                g.DrawImage(this.#bezelBmp, 0, 0, w, h, 0, 0, this.#bezelBmp.Width, this.#bezelBmp.Height);
            } finally {
                try { g.SetInterpolationMode(0); } catch {}
                try { bmp.ReleaseGraphics(g); } catch {}
            }
            this.#bezelLayerBmp = bmp;
            bmp = null;
            if (typeof this.#bezelLayerBmp.CreateRawBitmap === 'function') {
                try { this.#bezelRawBmp = this.#bezelLayerBmp.CreateRawBitmap(); } catch {}
            }
            this.#layerW = w;
            this.#layerH = h;
            this.#layerVersion = this.#bmpVersion;
            this.#failedKey = '';
        } catch (e) {
            Debug.log('BezelOverlayEngine.rebuildLayer', e);
            if (bmp && typeof bmp.Dispose === 'function') { try { bmp.Dispose(); } catch {} }
            this.#failedKey = failKey;
            this.#disposeLayer(false);
        }
    }

    getBezelImages(forceReload = false) {
        const cleanFolder = this.resolveFolder();
        if (!cleanFolder || !utils.IsDirectory(cleanFolder)) {
            this.#cachedList = [];
            this.#cachedFolder = this.#folder;
            return this.#cachedList;
        }
        if (!forceReload && this.#cachedList !== null && this.#cachedFolder === this.#folder) {
            return this.#cachedList;
        }
        this.#cachedFolder = this.#folder;
        try {
            const all = utils.Glob(`${cleanFolder}\\*.*`);
            if (!Array.isArray(all)) {
                this.#cachedList = [];
                return this.#cachedList;
            }
            this.#cachedList = all.filter(f => {
                if (typeof f !== 'string') return false;
                const dot = f.lastIndexOf('.');
                if (dot === -1) return false;
                const ext = f.substring(dot).toLowerCase();
                return BezelOverlayEngine.EXTENSIONS.includes(ext);
            }).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
            return this.#cachedList;
        } catch (e) {
            Debug.log('BezelOverlayEngine.getBezelImages', e);
            this.#cachedList = [];
            return this.#cachedList;
        }
    }

    listBezelNames(forceReload = false) {
        return this.getBezelImages(forceReload).map(p => {
            const name = p.substring(p.lastIndexOf('\\') + 1);
            return this.stripExt(name);
        });
    }

    resolveBezelPath(name) {
        const folder = this.resolveFolder();
        if (!folder || !name) return null;
        const base = folder.endsWith('\\') ? folder : `${folder}\\`;
        const lower = name.toLowerCase();

        for (const ext of BezelOverlayEngine.EXTENSIONS) {
            if (lower.endsWith(ext) && utils.IsFile(`${base}${name}`)) return `${base}${name}`;
        }
        for (const ext of BezelOverlayEngine.EXTENSIONS) {
            const p = `${base}${name}${ext}`;
            if (utils.IsFile(p)) return p;
        }
        return null;
    }

    loadBezel(imgLoader = null, onLoaded = null, isDisposedFn = null) {
        const token = ++this.#loadToken;
        if (!this.#enabled || !this.#fileName) {
            this.#disposeLayer(true);
            if (this.#bezelBmp && typeof this.#bezelBmp.Dispose === 'function') { try { this.#bezelBmp.Dispose(); } catch {} }
            this.#bezelBmp = null;
            this.#bmpVersion++;
            return;
        }

        const target = this.resolveBezelPath(this.#fileName);
        if (!target) {
            this.#disposeLayer(true);
            if (this.#bezelBmp && typeof this.#bezelBmp.Dispose === 'function') { try { this.#bezelBmp.Dispose(); } catch {} }
            this.#bezelBmp = null;
            this.#bmpVersion++;
            this.#enabled = false;
            this.#fileName = '';
            return;
        }

        const applyImg = (img) => {
            if ((isDisposedFn && isDisposedFn()) || token !== this.#loadToken || !this.#enabled) {
                if (img && typeof img.Dispose === 'function') { try { img.Dispose(); } catch {} }
                return;
            }
            let validImg = img;
            if (validImg && (validImg.Width <= 0 || validImg.Height <= 0)) {
                if (typeof validImg.Dispose === 'function') { try { validImg.Dispose(); } catch {} }
                validImg = null;
            }
            if (this.#bezelBmp && typeof this.#bezelBmp.Dispose === 'function') { try { this.#bezelBmp.Dispose(); } catch {} }
            this.#bezelBmp = validImg || null;
            this.#bmpVersion++;
            this.#failedKey = '';
            if (!this.#bezelBmp) {
                this.#enabled = false;
                this.#fileName = '';
            }
            this.rebuildLayer(window.Width, window.Height);
            if (onLoaded) onLoaded();
        };

        if (imgLoader) {
            imgLoader.load(target).then(applyImg);
        } else {
            try {
                applyImg(gdi.Image(target));
            } catch (e) {
                Debug.log('BezelOverlayEngine.loadBezel', e);
                applyImg(null);
            }
        }
    }

    cycle(direction, imgLoader = null, onLoaded = null, isDisposedFn = null) {
        const names = this.listBezelNames(true);
        if (!names.length) return 'None';

        let curIdx = 0;
        if (this.#enabled && this.#fileName) {
            const curClean = this.stripExt(this.#fileName).toLowerCase();
            const found = names.findIndex(n => n.toLowerCase() === curClean);
            if (found !== -1) curIdx = found + 1;
        }

        const count = names.length + 1;
        const nextIdx = (curIdx + direction + count) % count;

        let chosen = 'None';
        if (nextIdx === 0) {
            this.#enabled = false;
            this.#fileName = '';
        } else {
            chosen = names[nextIdx - 1];
            this.#enabled = true;
            this.#fileName = chosen;
        }

        this.loadBezel(imgLoader, onLoaded, isDisposedFn);
        return chosen;
    }

    draw(gr, w, h) {
        if (!this.#enabled || w <= 0 || h <= 0) return;
        if (this.#layerW !== w || this.#layerH !== h || this.#layerVersion !== this.#bmpVersion) {
            this.rebuildLayer(w, h);
        }
        try {
            if (this.#bezelRawBmp && typeof gr.GdiAlphaBlend === 'function') {
                gr.GdiAlphaBlend(this.#bezelRawBmp, 0, 0, w, h, 0, 0, w, h, 255);
            } else if (this.#bezelLayerBmp) {
                gr.SetInterpolationMode(5);
                try {
                    gr.DrawImage(this.#bezelLayerBmp, 0, 0, w, h, 0, 0, w, h);
                } finally {
                    gr.SetInterpolationMode(0);
                }
            }
        } catch (e) {
            Debug.log('BezelOverlayEngine.draw', e);
        }
    }

    dispose() {
        this.#loadToken++;
        this.#disposeLayer(true);
        if (this.#bezelBmp && typeof this.#bezelBmp.Dispose === 'function') { try { this.#bezelBmp.Dispose(); } catch {} }
        this.#bezelBmp = null;
        this.invalidateCache();
    }
}

// ============================================================================================
// 5. ARTWORK DISCOVERY SCANNER (MULTI-TIER CACHE & NON-BLOCKING DEADLINES)
// ============================================================================================
class DiscoveryScanner {
    static EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.gif'];
    static FAST_NAMES = ['cover', 'front', 'folder', 'albumart'];
    static BLACKLIST  = ['back', 'rear', 'tray', 'inlay', 'booklet', 'case', 'matrix', 'spine', 'inside', 'digipak'];
    static ART_SUBDIRS = [
        'artwork', 'scans', 'art', 'covers', 'cover', 'images', 'scan',
        'disc', 'discs', 'extra', 'extras', 'cd1', 'cd2', 'disc1', 'disc2'
    ];
    static MULTI_DISC_PARENT_RE = /[\\/](?:[\s\(\-\[]*)(?:cd|disc|disk|side|vinyl|disque|vol|part|volume)[\s_.\-]*(?:\d+|[ab])[^\\]*$/i;
    static DISC_REGEX = /^(?:cd|disc|disk|side|vinyl|disque|vol|part|volume)[\s_.\-]*\d+$/i;

    #subfolderCache    = new Map();
    #dirScanCache      = new Map();
    #artPathCache      = new Map();
    #inaccessiblePaths = new Map();

    clearCaches() {
        this.#subfolderCache.clear();
        this.#dirScanCache.clear();
        this.#artPathCache.clear();
        this.#inaccessiblePaths.clear();
    }

    static getAlbumRootFolder(dir) {
        if (!dir) return '';
        return dir.replace(DiscoveryScanner.MULTI_DISC_PARENT_RE, '').replace(/[\\/]+$/, '').toLowerCase();
    }

    getAlbumRootFolder(dir) {
        return DiscoveryScanner.getAlbumRootFolder(dir);
    }

    isImageFilePath(filePath) {
        if (!filePath || typeof filePath !== 'string') return false;
        const dot = filePath.lastIndexOf('.');
        if (dot === -1) return false;
        return DiscoveryScanner.EXTENSIONS.includes(filePath.substring(dot).toLowerCase());
    }

    getIdentityKey(handle, dir, tfAlbum, tfDisc) {
        let album = '';
        let disc  = '';
        try {
            album = tfAlbum ? (tfAlbum.EvalWithMetadb(handle) || '') : '';
            disc  = tfDisc  ? (tfDisc.EvalWithMetadb(handle)  || '') : '';
        } catch (e) {
            Debug.log('DiscoveryScanner.getIdentityKey', e);
        }
        if (!disc && dir) {
            const dm = /[\\/](?:[\s\(\-\[]*)(?:cd|disc|disk)[\s_.\-]*(\d+)/i.exec(dir);
            if (dm) disc = dm[1];
        }
        return `${dir || ''}|${album.trim().toLowerCase()}|${disc.trim().toLowerCase()}`;
    }

    getCachedArtPath(artKey) {
        if (!artKey || !this.#artPathCache.has(artKey)) return null;
        const entry = this.#artPathCache.get(artKey);
        if (entry) {
            if (entry.embedded || entry.isNone) return entry;
            if (entry.path && this.isImageFilePath(entry.path) && utils.IsFile(entry.path)) return entry;
        }
        this.#artPathCache.delete(artKey);
        return null;
    }

    setCachedArtPath(artKey, entry) {
        if (!artKey || !entry) return;
        if (typeof entry === 'string') {
            if (!this.isImageFilePath(entry)) return;
            if (this.#artPathCache.size > 800) {
                this.#artPathCache.delete(this.#artPathCache.keys().next().value);
            }
            this.#artPathCache.set(artKey, { path: entry, embedded: false, isNone: false });
            return;
        }
        if (entry.embedded || entry.isNone) {
            if (this.#artPathCache.size > 800) {
                this.#artPathCache.delete(this.#artPathCache.keys().next().value);
            }
            this.#artPathCache.set(artKey, {
                path: null,
                embedded: Boolean(entry.embedded),
                isNone: Boolean(entry.isNone)
            });
        }
    }

    #isPathAccessible(path) {
        if (!path) return false;
        const failTime = this.#inaccessiblePaths.get(path);
        if (failTime && (Date.now() - failTime < 60000)) {
            return false;
        }
        return true;
    }

    #markPathInaccessible(path) {
        if (path) {
            if (this.#inaccessiblePaths.size > 100) {
                this.#inaccessiblePaths.delete(this.#inaccessiblePaths.keys().next().value);
            }
            this.#inaccessiblePaths.set(path, Date.now());
        }
    }

    getSubfolders(dirPath) {
        if (!dirPath || !this.#isPathAccessible(dirPath)) return [];
        if (this.#subfolderCache.has(dirPath)) return this.#subfolderCache.get(dirPath);

        const sep = dirPath.endsWith('\\') ? '' : '\\';
        try {
            if (!utils.IsDirectory(dirPath)) {
                this.#markPathInaccessible(dirPath);
                return [];
            }
            const items = utils.Glob(`${dirPath}${sep}*`, 0);
            if (!Array.isArray(items)) return [];
            const dirs = [];
            for (let i = 0; i < items.length; i++) {
                if (typeof items[i] !== 'string') continue;
                const name = items[i].substring(items[i].lastIndexOf('\\') + 1);
                if (name === '.' || name === '..') continue;
                if (utils.IsDirectory(items[i])) dirs.push(items[i]);
            }
            if (this.#subfolderCache.size > 300) {
                this.#subfolderCache.delete(this.#subfolderCache.keys().next().value);
            }
            this.#subfolderCache.set(dirPath, dirs);
            return dirs;
        } catch (e) {
            Debug.log('DiscoveryScanner.getSubfolders', e);
            this.#markPathInaccessible(dirPath);
            return [];
        }
    }

    getFolderImagesList(dirPath) {
        if (!dirPath || !this.#isPathAccessible(dirPath)) return [];
        if (this.#dirScanCache.has(dirPath)) return this.#dirScanCache.get(dirPath);

        const sep = dirPath.endsWith('\\') ? '' : '\\';
        try {
            if (!utils.IsDirectory(dirPath)) {
                this.#markPathInaccessible(dirPath);
                return [];
            }
            const files = utils.Glob(`${dirPath}${sep}*.*`);
            if (!Array.isArray(files)) return [];
            const result = [];
            for (let i = 0; i < files.length; i++) {
                if (typeof files[i] !== 'string') continue;
                const dot = files[i].lastIndexOf('.');
                if (dot === -1) continue;
                const ext = files[i].substring(dot).toLowerCase();
                if (DiscoveryScanner.EXTENSIONS.includes(ext)) {
                    result.push({
                        path: files[i],
                        name: files[i].substring(files[i].lastIndexOf('\\') + 1, dot).toLowerCase()
                    });
                }
            }
            if (this.#dirScanCache.size > 200) {
                this.#dirScanCache.delete(this.#dirScanCache.keys().next().value);
            }
            this.#dirScanCache.set(dirPath, result);
            return result;
        } catch (e) {
            Debug.log('DiscoveryScanner.getFolderImagesList', e);
            this.#markPathInaccessible(dirPath);
            return [];
        }
    }

    getFastDiscCover(dirPath, rawDisc) {
        if (!rawDisc) return null;
        const images = this.getFolderImagesList(dirPath);
        if (!images.length) return null;
        const d = String(rawDisc).trim().toLowerCase();
        const discNames = [
            `cd${d}`, `cd ${d}`, `cd_${d}`,
            `disc${d}`, `disc ${d}`, `disc_${d}`,
            `cover${d}`, `cover ${d}`, `cover_${d}`,
            `front${d}`, `front ${d}`, `front_${d}`
        ];
        for (const target of discNames) {
            const hit = images.find(img => img.name === target);
            if (hit) return hit.path;
        }
        return null;
    }

    getFastCover(dirPath) {
        const images = this.getFolderImagesList(dirPath);
        if (!images.length) return null;
        for (const target of DiscoveryScanner.FAST_NAMES) {
            const hit = images.find(img => img.name === target);
            if (hit) return hit.path;
        }
        return null;
    }

    inspectScoredImages(dirPath, specificPatterns) {
        const images = this.getFolderImagesList(dirPath);
        if (images.length === 0) return { bestMatch: null, fallbackImage: null };

        let bestMatch = null;
        let highestScore = -1;
        let bestCleanFallback = null;

        const lowerSpecs = specificPatterns?.map(p => p.toLowerCase().trim()).filter(Boolean) ?? [];

        for (const img of images) {
            let score = 0;
            if (DiscoveryScanner.FAST_NAMES.includes(img.name)) {
                score = 100;
            } else if (lowerSpecs.includes(img.name)) {
                score = 80;
            } else if (img.name.startsWith('cover') || img.name.startsWith('front') || img.name.startsWith('folder')) {
                score = 60;
            } else if (lowerSpecs.some(spec => img.name.startsWith(spec))) {
                score = 50;
            } else {
                const isBlacklisted = DiscoveryScanner.BLACKLIST.some(kw => img.name.includes(kw));
                if (!isBlacklisted && !bestCleanFallback) bestCleanFallback = img.path;
                score = isBlacklisted ? 5 : 20;
            }

            if (score > highestScore) {
                highestScore = score;
                bestMatch = img.path;
            }
        }

        return {
            bestMatch: (highestScore >= 50) ? bestMatch : null,
            fallbackImage: bestCleanFallback || images[0].path
        };
    }

    searchDirectory(dirPath, specificCover, allowFallback = true, maxDepth = 2, deadline = Infinity, _depth = 0) {
        if (!dirPath || Date.now() > deadline || !this.#isPathAccessible(dirPath)) return null;

        const inspect = this.inspectScoredImages(dirPath, specificCover);
        if (inspect.bestMatch) return inspect.bestMatch;

        if (_depth < maxDepth && Date.now() <= deadline) {
            const subDirs = this.getSubfolders(dirPath);
            for (const sub of subDirs) {
                if (Date.now() > deadline) break;
                const name = sub.substring(sub.lastIndexOf('\\') + 1).toLowerCase().trim();
                if (DiscoveryScanner.ART_SUBDIRS.includes(name) || DiscoveryScanner.DISC_REGEX.test(name)) {
                    const found = this.searchDirectory(sub, specificCover, allowFallback, maxDepth, deadline, _depth + 1);
                    if (found) return found;
                }
            }
            if (subDirs.length <= 40 && _depth < 1 && Date.now() <= deadline) {
                for (const sub of subDirs) {
                    if (Date.now() > deadline) break;
                    const name = sub.substring(sub.lastIndexOf('\\') + 1).toLowerCase().trim();
                    if (!DiscoveryScanner.ART_SUBDIRS.includes(name) && !DiscoveryScanner.DISC_REGEX.test(name)) {
                        const found = this.searchDirectory(sub, specificCover, false, maxDepth, deadline, _depth + 1);
                        if (found) return found;
                    }
                }
            }
        }
        return allowFallback ? inspect.fallbackImage : null;
    }

    findInCustomFolder(cFolder, artistVariants, albumVariants, folderVariants, specificCover, maxDepth, deadline = Infinity) {
        if (!cFolder || Date.now() > deadline || !this.#isPathAccessible(cFolder)) return null;
        const sep = cFolder.endsWith('\\') ? '' : '\\';
        const candidateSubfolders = new Set();

        for (const art of artistVariants) {
            for (const alb of albumVariants) {
                candidateSubfolders.add(`${cFolder}${sep}${art} - ${alb}`);
                candidateSubfolders.add(`${cFolder}${sep}${art}\\${alb}`);
                candidateSubfolders.add(`${cFolder}${sep}${art}_${alb}`);
                candidateSubfolders.add(`${cFolder}${sep}${art} ${alb}`);
            }
        }
        for (const art of artistVariants) candidateSubfolders.add(`${cFolder}${sep}${art}`);
        for (const alb of albumVariants) candidateSubfolders.add(`${cFolder}${sep}${alb}`);
        for (const f of folderVariants) candidateSubfolders.add(`${cFolder}${sep}${f}`);

        for (const subDir of candidateSubfolders) {
            if (Date.now() > deadline) return null;
            if (utils.IsDirectory(subDir)) {
                const fastMatch = this.getFastCover(subDir);
                if (fastMatch) return fastMatch;

                const found = this.searchDirectory(subDir, specificCover, true, maxDepth, deadline);
                if (found) return found;
            }
        }

        if (Date.now() <= deadline && specificCover?.length) {
            const rootResult = this.searchDirectory(cFolder, specificCover, false, maxDepth, deadline);
            if (rootResult) return rootResult;
        }

        const matchTargets = [];
        for (const art of artistVariants) {
            for (const alb of albumVariants) {
                matchTargets.push(`${art} - ${alb}`, `${art}_${alb}`, `${art} ${alb}`, `${alb} - ${art}`);
            }
        }
        matchTargets.push(...albumVariants, ...artistVariants);

        let foundPath = null;

        const scanLevel = (dir, depth) => {
            if (depth > maxDepth || Date.now() > deadline || !this.#isPathAccessible(dir) || foundPath) return;

            const subs = this.getSubfolders(dir);
            if (!subs?.length) return;
            const limit = Math.min(subs.length, 120);

            for (let i = 0; i < limit; i++) {
                if (Date.now() > deadline) return;
                const sub = subs[i];
                const fName = sub.substring(sub.lastIndexOf('\\') + 1);
                if (this.#matchesList(fName, matchTargets) || this.#matchesList(fName, artistVariants)) {
                    foundPath = this.searchDirectory(sub, specificCover, true, maxDepth, deadline);
                    if (foundPath) return;

                    const aSubs = this.getSubfolders(sub);
                    const aLimit = Math.min(aSubs.length, 60);
                    for (let j = 0; j < aLimit; j++) {
                        if (Date.now() > deadline) return;
                        const aSub = aSubs[j];
                        const aName = aSub.substring(aSub.lastIndexOf('\\') + 1);
                        if (this.#matchesList(aName, matchTargets) || this.#matchesList(aName, albumVariants)) {
                            foundPath = this.searchDirectory(aSub, specificCover, true, maxDepth, deadline);
                            if (foundPath) return;
                        }
                    }
                }
            }

            if (depth < maxDepth && subs.length <= 40 && Date.now() <= deadline) {
                for (const sub of subs) {
                    if (Date.now() > deadline) return;
                    const fName = sub.substring(sub.lastIndexOf('\\') + 1).toLowerCase();
                    if (!DiscoveryScanner.ART_SUBDIRS.includes(fName)) {
                        scanLevel(sub, depth + 1);
                        if (foundPath) return;
                    }
                }
            }
        };

        scanLevel(cFolder, 1);
        return foundPath;
    }

    #matchesList(folderName, variants) {
        if (!folderName || !variants?.length) return false;
        return variants.some(v => this.#isNameMatch(folderName, v));
    }

    #isNameMatch(folderName, targetName) {
        if (!folderName || !targetName) return false;
        const fRaw = folderName.toLowerCase().trim();
        const tRaw = targetName.toLowerCase().trim();
        if (fRaw === tRaw) return true;

        const f = GdiUtils.normalize(folderName);
        const t = GdiUtils.normalize(targetName);
        if (!f || !t) return false;
        if (f === t) return true;

        if (f.startsWith(`${t} `) || f.endsWith(` ${t}`) || f.includes(` ${t} `)) return true;
        if (t.startsWith(`${f} `) || t.endsWith(` ${f}`) || (t.length >= 3 && f.includes(t)) || (f.length >= 3 && t.includes(f))) return true;

        return false;
    }

    cleanVariants(str) {
        if (!str || !str.trim()) return [];
        const base = str.trim();
        const set = new Set([base]);

        try {
            const cleanUnder = utils.ReplaceIllegalChars(base, true)?.trim();
            if (cleanUnder) set.add(cleanUnder);
        } catch (e) {
            Debug.log('DiscoveryScanner.cleanVariants.illegal', e);
        }

        const cleanDash = base.replace(/[\/\\:*?"<>|]/g, '-').trim();
        if (cleanDash) set.add(cleanDash);

        const cleanSpace = base.replace(/[\/\\:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim();
        if (cleanSpace) set.add(cleanSpace);

        const cleanNone = base.replace(/[\/\\:*?"<>|]/g, '').trim();
        if (cleanNone) set.add(cleanNone);

        const noParen = base.replace(/\s*[\(\[\{][^\)\]\}]*[\)\]\}]\s*/g, ' ').trim();
        if (noParen && noParen !== base) {
            set.add(noParen);
            try {
                const noParenClean = utils.ReplaceIllegalChars(noParen, true)?.trim();
                if (noParenClean) set.add(noParenClean);
            } catch {}
        }
        return Array.from(set).filter(Boolean);
    }
}

// ============================================================================================
// 6. TITLEFORMAT COMPILERS & METADB PIPELINE
// ============================================================================================
class TitleFormatPipeline {
    static safeTF(expr) {
        try { return fb.TitleFormat(expr); } catch (e) {
            Debug.log('TitleFormatPipeline.safeTF', e);
            return null;
        }
    }

    static title       = this.safeTF('[%title%]');
    static artist      = this.safeTF('[%artist%]');
    static albumArtist = this.safeTF('[%album artist%]');
    static album       = this.safeTF('[%album%]');
    static date        = this.safeTF('[%date%]');
    static path        = this.safeTF('[%path%]');
    static dirPath     = this.safeTF('$directory_path(%path%)');
    static folder      = this.safeTF('$directory(%path%)');
    static discNum     = this.safeTF('[%discnumber%]');

    static compoundLibrary = this.safeTF(
        '[%title%]\x01[%tracknumber%]\x01[%discnumber%]\x01[%length%]\x01[%album%]\x01[%artist%]\x01[%album artist%]\x01[%date%]\x01%path%\x01$directory_path(%path%)'
    );
}

// ============================================================================================
// 7. DISK TREE CACHE MANAGER (MULTI-FACTOR VALIDATION & ATOMIC COMMIT)
// ============================================================================================
class DiskTreeCacheManager {
    static VERSION    = 6;
    static CACHE_DIR  = `${GdiUtils.getProfilePath()}skins\\cache\\`;
    static CACHE_FILE = `${GdiUtils.getProfilePath()}skins\\cache\\library_cache.json`;
    static CACHE_BAK  = `${GdiUtils.getProfilePath()}skins\\cache\\library_cache.bak`;
    static DIRTY_PROP = 'Library.CacheDirty';

    #dirty = false;

    constructor() {
        this.#ensureCacheDirectory();
    }

    #ensureCacheDirectory() {
        if (typeof utils.CreateFolder === 'function') {
            try {
                const dir = GdiUtils.sanitizePath(DiskTreeCacheManager.CACHE_DIR);
                if (!utils.IsDirectory(dir)) {
                    utils.CreateFolder(dir);
                }
            } catch (e) {
                Debug.log('DiskTreeCacheManager.ensureDir', e);
            }
        }
    }

    invalidate() {
        this.#dirty = true;
        try { window.SetProperty(DiskTreeCacheManager.DIRTY_PROP, true); } catch {}
    }

    static computeSignature(handles) {
        if (!handles || handles.Count === 0) return '0_0_0';
        const cnt = handles.Count;

        let totalBytes = 0;
        let totalDuration = 0;
        try {
            if (typeof handles.CalcTotalSize === 'function') totalBytes = handles.CalcTotalSize();
            if (typeof handles.CalcTotalDuration === 'function') totalDuration = Math.round(handles.CalcTotalDuration());
        } catch (e) {
            Debug.log('DiskTreeCacheManager.computeSignature.aggregates', e);
        }

        let hash = 0x811c9dc5;
        const sampleStep = Math.max(1, Math.floor(cnt / 512));

        for (let i = 0; i < cnt; i += sampleStep) {
            const h = handles[i];
            if (!h) continue;
            const str = `${h.Path}|${h.SubSong ?? 0}|${h.FileSize}|${h.Length}`;
            for (let c = 0; c < str.length; c++) {
                hash ^= str.charCodeAt(c);
                hash = Math.imul(hash, 0x01000193);
            }
        }

        const first = handles[0];
        const last = handles[cnt - 1];
        if (first) {
            const str = `${first.Path}|${first.SubSong ?? 0}|${first.FileSize}|${first.Length}`;
            for (let c = 0; c < str.length; c++) { hash ^= str.charCodeAt(c); hash = Math.imul(hash, 0x01000193); }
        }
        if (last && cnt > 1) {
            const str = `${last.Path}|${last.SubSong ?? 0}|${last.FileSize}|${last.Length}`;
            for (let c = 0; c < str.length; c++) { hash ^= str.charCodeAt(c); hash = Math.imul(hash, 0x01000193); }
        }

        return `${cnt}_${totalBytes}_${totalDuration}_${(hash >>> 0).toString(16)}`;
    }

    load(handles, sortBy, sortOrder) {
        if (this.#dirty || Boolean(window.GetProperty(DiskTreeCacheManager.DIRTY_PROP, false)) || !handles || handles.Count === 0) {
            return null;
        }

        const tryParse = filePath => {
            if (!utils.IsFile(filePath)) return null;
            try {
                const raw = utils.ReadUTF8(filePath);
                if (!raw) return null;
                const data = JSON.parse(raw);
                if (!data || data.version !== DiskTreeCacheManager.VERSION || data.totalTracks !== handles.Count) return null;
                if (data.sortBy !== sortBy || data.sortOrder !== sortOrder) return null;

                const currentSig = DiskTreeCacheManager.computeSignature(handles);
                if (data.signature !== currentSig) {
                    Debug.log('DiskTreeCacheManager.load', 'Signature mismatch. Invalidation triggered.');
                    return null;
                }
                return data;
            } catch (e) {
                Debug.log(`DiskTreeCacheManager.load:${filePath}`, e);
                return null;
            }
        };

        let result = tryParse(DiskTreeCacheManager.CACHE_FILE);
        if (!result && utils.IsFile(DiskTreeCacheManager.CACHE_BAK)) {
            Debug.log('DiskTreeCacheManager.load', 'Primary cache invalid or missing. Attempting backup restore.');
            result = tryParse(DiskTreeCacheManager.CACHE_BAK);
        }
        return result;
    }

    save(albums, totalTracks, signature, sortBy, sortOrder) {
        this.#ensureCacheDirectory();
        const tmpFile  = `${DiskTreeCacheManager.CACHE_FILE}.tmp`;
        const mainFile = DiskTreeCacheManager.CACHE_FILE;
        const bakFile  = DiskTreeCacheManager.CACHE_BAK;
        try {
            const serializableAlbums = albums.map(a => {
                const trackIndexMap = new Map();
                for (let i = 0; i < a.tracks.length; i++) {
                    trackIndexMap.set(a.tracks[i], i);
                }

                return {
                    key: a.key,
                    album: a.album,
                    artist: a.artist,
                    albumArtist: a.albumArtist,
                    year: a.year,
                    _searchStr: a._searchStr,
                    tracks: a.tracks.map(t => ({
                        title: t.title,
                        tracknumber: t.tracknumber,
                        discnumber: t.discnumber,
                        duration: t.duration,
                        album: t.album,
                        artist: t.artist,
                        albumArtist: t.albumArtist,
                        year: t.year,
                        path: t.path,
                        subsong: t.subsong ?? 0,
                        dirPath: t.dirPath,
                        libIndex: t.libIndex
                    })),
                    discs: a.discs ? a.discs.map(d => ({
                        key: d.key,
                        discnum: d.discnum,
                        label: d.label,
                        trackIndices: d.tracks.map(t => trackIndexMap.get(t)).filter(idx => idx !== undefined)
                    })) : null
                };
            });

            const payload = {
                version: DiskTreeCacheManager.VERSION,
                totalTracks,
                signature,
                sortBy,
                sortOrder,
                albums: serializableAlbums
            };

            const json = JSON.stringify(payload);
            utils.WriteTextFile(tmpFile, json, false);
            if (!utils.IsFile(tmpFile)) {
                throw new Error('Temporary cache write verification failed');
            }

            if (typeof utils.RenamePath === 'function' && typeof utils.RemovePath === 'function') {
                if (utils.IsFile(bakFile)) utils.RemovePath(bakFile);
                if (utils.IsFile(mainFile)) utils.RenamePath(mainFile, bakFile);
                if (!utils.RenamePath(tmpFile, mainFile)) {
                    if (utils.IsFile(bakFile)) utils.RenamePath(bakFile, mainFile);
                    throw new Error('Atomic cache RenamePath failed');
                }
                if (utils.IsFile(bakFile)) utils.RemovePath(bakFile);
            } else {
                utils.WriteTextFile(mainFile, json, false);
                if (typeof utils.RemovePath === 'function' && utils.IsFile(tmpFile)) {
                    utils.RemovePath(tmpFile);
                }
            }

            this.#dirty = false;
            try { window.SetProperty(DiskTreeCacheManager.DIRTY_PROP, false); } catch {}
            Debug.log('DiskTreeCacheManager.save', `Successfully committed ${totalTracks} tracks to atomic cache.`);
        } catch (e) {
            try {
                if (utils.IsFile(tmpFile) && typeof utils.RemovePath === 'function') {
                    utils.RemovePath(tmpFile);
                }
            } catch {}
            Debug.log('DiskTreeCacheManager.save.failure', e);
        }
    }
}

// ============================================================================================
// 8. SETTINGS SCHEMA & MANAGER (SM)
// ============================================================================================
class SettingsManager {
    static PROPERTY_KEYS = Object.freeze({
        LAYOUT: 'Library Layout',
        STYLE: 'Library Style',
        ARROW_STYLE: 'Library.ArrowStyle',
        FONT: 'Library Font',
        CUSTOM_FONT: 'Library.CustomFont',
        TRK_PX: 'Library Trk Px',
        SHOW_CNT: 'Library Show Count',
        SHOW_LEN: 'Library.ShowTrackLength',
        SHOW_IND: 'Library.ShowPlayingIndicator',
        SORTBY: 'Library Sort By',
        SORTORDER: 'Library Sort Order',
        CUSTOM_SORT_EXPR: 'Library.LastCustomSortExpr',
        VIEW_MODE: 'Library View Mode',
        BLUR: 'Library Blur Radius',
        BG_ALPHA: 'Library Background Alpha',
        SAVED_FOLDER: 'Library.SavedFolder',
        LAST_FOLDER: 'Library Last Folder Path',
        DOM_BG: 'Library Dom Bg',
        DOM_HL: 'Library Dom Hl',
        DOM_STRIPE: 'Library Dom Stripe',
        PLAY_COL: 'Library Play Colour',
        SAVED_ACCENT: 'LB.SavedAccent',
        BORDER_SIZE: 'Library.BorderSize',
        BORDER_LEFT: 'Library.BorderLeft',
        BORDER_RIGHT: 'Library.BorderRight',
        BORDER_TOP: 'Library.BorderTop',
        BORDER_BOTTOM: 'Library.BorderBottom',
        BORDER_COL: 'Library.BorderColor',
        PAD_LEFT: 'Library.PadLeft',
        PAD_RIGHT: 'Library.PadRight',
        PAD_TOP: 'Library.PadTop',
        PAD_BOTTOM: 'Library.PadBottom'
    });

    #pendingSaves = Object.create(null);
    #saveTimer = null;
    #shuttingDown = false;

    get(key, def) {
        return window.GetProperty(key, def);
    }

    setNow(key, value) {
        try { window.SetProperty(key, value); } catch (e) {
            Debug.log('SettingsManager.setNow', e);
        }
    }

    set(key, value) {
        this.#pendingSaves[key] = value;
        this.#schedulePersist();
    }

    #schedulePersist() {
        if (this.#saveTimer || this.#shuttingDown) return;
        this.#saveTimer = window.SetTimeout(() => {
            this.#saveTimer = null;
            if (this.#shuttingDown) return;
            this.flush();
        }, 150);
    }

    flush() {
        if (this.#saveTimer) {
            window.ClearTimeout(this.#saveTimer);
            this.#saveTimer = null;
        }
        for (const k of Object.keys(this.#pendingSaves)) {
            try { window.SetProperty(k, this.#pendingSaves[k]); } catch (e) {
                Debug.log('SettingsManager.flush', e);
            }
            delete this.#pendingSaves[k];
        }
    }

    shutdown() {
        this.#shuttingDown = true;
        this.flush();
    }
}

class SettingsSchema {
    static FIELDS = [
        { key: 'layout',                     prop: SettingsManager.PROPERTY_KEYS.LAYOUT,           type: 'int',   def: 1,  min: 0, max: 3 },
        { key: 'style',                      prop: SettingsManager.PROPERTY_KEYS.STYLE,            type: 'int',   def: 0,  min: 0, max: 21 },
        { key: 'arrowStyle',                 prop: SettingsManager.PROPERTY_KEYS.ARROW_STYLE,      type: 'int',   def: 0,  min: 0, max: 4 },
        { key: 'fontFamily',                 prop: SettingsManager.PROPERTY_KEYS.FONT,             type: 'str',   def: 'Segoe UI Semibold', nonEmpty: true },
        { key: 'customFont',                 prop: SettingsManager.PROPERTY_KEYS.CUSTOM_FONT,      type: 'str',   def: '', resetAll: true },
        { key: 'fontSizePx',                 prop: SettingsManager.PROPERTY_KEYS.TRK_PX,           type: 'int',   def: 20, min: 8, max: 120 },
        { key: 'showTrackCount',             prop: SettingsManager.PROPERTY_KEYS.SHOW_CNT,         type: 'bool',  def: true },
        { key: 'showTrackLength',            prop: SettingsManager.PROPERTY_KEYS.SHOW_LEN,         type: 'bool',  def: true },
        { key: 'showPlayingIndicator',       prop: SettingsManager.PROPERTY_KEYS.SHOW_IND,         type: 'bool',  def: true, resetAll: true },
        { key: 'sortBy',                     prop: SettingsManager.PROPERTY_KEYS.SORTBY,           type: 'int',   def: 0,  min: 0, max: 3,   resetAll: true },
        { key: 'sortOrder',                  prop: SettingsManager.PROPERTY_KEYS.SORTORDER,        type: 'int',   def: 0,  min: 0, max: 1,   resetAll: true },
        { key: 'lastCustomSortExpr',         prop: SettingsManager.PROPERTY_KEYS.CUSTOM_SORT_EXPR, type: 'str',   def: '', resetAll: true },
        { key: 'viewMode',                   prop: SettingsManager.PROPERTY_KEYS.VIEW_MODE,        type: 'int',   def: 0,  min: 0, max: 1,   resetAll: true },
        { key: 'blurRadius',                 prop: SettingsManager.PROPERTY_KEYS.BLUR,             type: 'int',   def: 220, min: 0, max: 240 },
        { key: 'bgAlpha',                    prop: SettingsManager.PROPERTY_KEYS.BG_ALPHA,         type: 'int',   def: 8,  min: 0, max: 255 },
        { key: 'domBgIdx',                   prop: SettingsManager.PROPERTY_KEYS.DOM_BG,           type: 'int',   def: 1,  min: 0, max: 9 },
        { key: 'domHlIdx',                   prop: SettingsManager.PROPERTY_KEYS.DOM_HL,           type: 'int',   def: 0,  min: 0, max: 9 },
        { key: 'domStripeIdx',               prop: SettingsManager.PROPERTY_KEYS.DOM_STRIPE,       type: 'int',   def: 2,  min: 0, max: 9 },
        { key: 'playColIdx',                 prop: SettingsManager.PROPERTY_KEYS.PLAY_COL,         type: 'int',   def: 0,  min: 0, max: 16 },
        { key: 'playingTextColIdx',          prop: 'Shared.PlayingTextColIdx',                     type: 'int',   def: 0,  min: 0, max: 16, legacyProp: 'user.playingTextColIdx' },

        { key: 'borderSize',                 prop: SettingsManager.PROPERTY_KEYS.BORDER_SIZE,      type: 'int',   def: 0,  min: 0, max: 200 },
        { key: 'borderLeft',                 prop: SettingsManager.PROPERTY_KEYS.BORDER_LEFT,      type: 'int',   def: 0,  min: 0, max: 200, legacyProp: SettingsManager.PROPERTY_KEYS.BORDER_SIZE },
        { key: 'borderRight',                prop: SettingsManager.PROPERTY_KEYS.BORDER_RIGHT,     type: 'int',   def: 0,  min: 0, max: 200, legacyProp: SettingsManager.PROPERTY_KEYS.BORDER_SIZE },
        { key: 'borderTop',                  prop: SettingsManager.PROPERTY_KEYS.BORDER_TOP,       type: 'int',   def: 0,  min: 0, max: 200, legacyProp: SettingsManager.PROPERTY_KEYS.BORDER_SIZE },
        { key: 'borderBottom',               prop: SettingsManager.PROPERTY_KEYS.BORDER_BOTTOM,    type: 'int',   def: 0,  min: 0, max: 200, legacyProp: SettingsManager.PROPERTY_KEYS.BORDER_SIZE },
        { key: 'borderColor',                prop: SettingsManager.PROPERTY_KEYS.BORDER_COL,       type: 'color', def: GdiUtils.RGB(32, 32, 32) },
        { key: 'padLeft',                    prop: SettingsManager.PROPERTY_KEYS.PAD_LEFT,         type: 'int',   def: 0,  min: 0, max: 200 },
        { key: 'padRight',                   prop: SettingsManager.PROPERTY_KEYS.PAD_RIGHT,        type: 'int',   def: 0,  min: 0, max: 200 },
        { key: 'padTop',                     prop: SettingsManager.PROPERTY_KEYS.PAD_TOP,          type: 'int',   def: 0,  min: 0, max: 200 },
        { key: 'padBottom',                  prop: SettingsManager.PROPERTY_KEYS.PAD_BOTTOM,       type: 'int',   def: 0,  min: 0, max: 200 },

        { key: 'useCustomHighlightColor',    prop: 'user.useCustomHighlightColor',                 type: 'bool',  def: false },
        { key: 'customHighlightColor',       prop: 'user.customHighlightColor',                    type: 'color', def: GdiUtils.RGB(100, 200, 100), resetAll: true },
        { key: 'useCustomStyleColors',       prop: 'user.useCustomStyleColors',                    type: 'bool',  def: false },
        { key: 'customStyleHeaderColor',     prop: 'user.customStyleHeaderColor',                  type: 'color', def: GdiUtils.RGB(15, 15, 20),    resetAll: true },
        { key: 'customStyleRow1Color',       prop: 'user.customStyleRow1Color',                    type: 'color', def: GdiUtils.RGB(28, 28, 34),    resetAll: true },
        { key: 'customStyleRow2Color',       prop: 'user.customStyleRow2Color',                    type: 'color', def: GdiUtils.RGB(22, 22, 27),    resetAll: true },
        { key: 'customStyleBackgroundColor', prop: 'user.customStyleBackgroundColor',              type: 'color', def: GdiUtils.RGB(18, 18, 23),    resetAll: true },
        { key: 'syncStyle',                  prop: 'user.syncStyle',                               type: 'bool',  def: true, resetAll: true },
        { key: 'syncHighlight',              prop: 'user.syncHighlight',                           type: 'bool',  def: true, resetAll: true },
        { key: 'syncCrt',                    prop: 'user.syncCrt',                                 type: 'bool',  def: true, resetAll: true },
        { key: 'useAlbumFolderTextColor',    prop: 'user.useAlbumFolderTextColor',                 type: 'bool',  def: false },
        { key: 'albumFolderTextColor',       prop: 'user.albumFolderTextColor',                    type: 'color', def: GdiUtils.RGB(255, 255, 255), resetAll: true },
        { key: 'useTrackTextColor',          prop: 'user.useTrackTextColor',                       type: 'bool',  def: false },
        { key: 'trackTextColor',             prop: 'user.trackTextColor',                          type: 'color', def: GdiUtils.RGB(255, 255, 255), resetAll: true },

        { key: 'crtMode',                    prop: 'Omni.CrtMode',                                 type: 'bool',  def: false },
        { key: 'crtPhosphor',                prop: 'Omni.CrtPhosphor',                             type: 'int',   def: 0,  min: 0, max: 3 },
        { key: 'crtScanlines',               prop: 'Omni.CrtScanlines',                            type: 'bool',  def: true },
        { key: 'crtScanlineLevel',           prop: 'Omni.CrtScanlineLevel',                        type: 'int',   def: 0,  min: 0, max: 2 },
        { key: 'crtMaskType',                prop: 'Omni.CrtMaskType',                             type: 'int',   def: 0,  min: 0, max: 3 },
        { key: 'crtBezel',                   prop: 'Omni.CrtBezel',                                type: 'int',   def: 2,  min: 0, max: 4 },
        { key: 'crtBezelSize',               prop: 'Omni.CrtBezelSize',                            type: 'int',   def: 10, min: 4, max: 40 },
        { key: 'crtCurvature',               prop: 'Omni.CrtCurvature',                            type: 'int',   def: 30, min: 0, max: 100 },
        { key: 'crtVignette',                prop: 'Omni.CrtVignette',                             type: 'int',   def: 1,  min: 0, max: 5 },
        { key: 'crtGlare',                   prop: 'Omni.CrtGlare',                                type: 'bool',  def: false },
        { key: 'crtGlow',                    prop: 'Omni.CrtGlow',                                 type: 'bool',  def: true },
        { key: 'crtGlowLevel',               prop: 'Omni.CrtGlowLevel',                            type: 'int',   def: 35, min: 0, max: 100 },

        { key: 'procBezelMode',              prop: 'Omni.ProcBezelMode',                           type: 'int',   def: 0,  min: 0, max: 19 },
        { key: 'procBezelSize',              prop: 'Omni.ProcBezelSize',                           type: 'int',   def: 14, min: 4, max: 40 },
        { key: 'procBezelColor',             prop: 'Omni.ProcBezelColor',                          type: 'color', def: GdiUtils.RGB(212, 175, 55), resetAll: true },
        { key: 'procBezelColorMode',         prop: 'Omni.ProcBezelColorMode',                      type: 'int',   def: 0,  min: 0, max: 10 },
        { key: 'procBezelFrameColor',        prop: 'Omni.ProcBezelFrameColor',                     type: 'color', def: GdiUtils.RGB(64, 68, 76),   resetAll: true },
        { key: 'procBezelAccentSync',        prop: 'Omni.ProcBezelAccentSync',                     type: 'bool',  def: false },
        { key: 'procBezelUniform',           prop: 'Omni.ProcBezelUniform',                        type: 'bool',  def: false }
    ];

    static defaults() {
        const o = {};
        for (const f of this.FIELDS) o[f.key] = f.def;
        return o;
    }

    static coerce(f, raw, fallback) {
        const def = fallback !== undefined ? fallback : f.def;
        if (raw === null || raw === undefined) return def;
        switch (f.type) {
            case 'bool': {
                if (typeof raw === 'boolean') return raw;
                if (typeof raw === 'number') return Number.isFinite(raw) ? raw !== 0 : def;
                if (typeof raw === 'string') {
                    const v = raw.trim().toLowerCase();
                    if (v === 'true' || v === '1' || v === 'yes' || v === 'on') return true;
                    if (v === 'false' || v === '0' || v === 'no' || v === 'off' || v === '') return false;
                    return def;
                }
                return def;
            }
            case 'int': {
                if (typeof raw === 'boolean' || (typeof raw === 'string' && raw.trim() === '')) return def;
                const n = Number(raw);
                if (!Number.isFinite(n)) return def;
                return GdiUtils.clamp(Math.trunc(n), f.min, f.max);
            }
            case 'color': {
                if (typeof raw === 'boolean' || (typeof raw === 'string' && raw.trim() === '')) return def;
                const n = Number(raw);
                return (Number.isFinite(n) && (n >>> 0) !== 0) ? (n >>> 0) : def;
            }
            default: {
                const s = String(raw ?? def);
                return f.nonEmpty ? (s.trim() || def) : s;
            }
        }
    }

    static loadProperties(sm) {
        const out = {};
        for (const f of this.FIELDS) {
            const fallbackVal = f.legacyProp ? sm.get(f.legacyProp, f.def) : f.def;
            out[f.key] = this.coerce(f, sm.get(f.prop, fallbackVal), f.def);
        }
        return out;
    }

    static saveProperties(sm, settings) {
        for (const f of this.FIELDS) {
            if (Object.prototype.hasOwnProperty.call(settings, f.key)) {
                sm.set(f.prop, settings[f.key]);
            }
        }
        sm.flush();
    }

    static sanitize(raw, fallback) {
        const base = fallback || this.defaults();
        const out = { ...base };
        if (!raw || typeof raw !== 'object') return out;
        for (const f of this.FIELDS) {
            if (Object.prototype.hasOwnProperty.call(raw, f.key)) {
                out[f.key] = this.coerce(f, raw[f.key], base[f.key]);
            }
        }
        return out;
    }

    static reset(currentSettings, { includeResetAll = false } = {}) {
        const out = { ...currentSettings };
        for (const f of this.FIELDS) {
            if (f.resetAll && !includeResetAll) continue;
            out[f.key] = f.def;
        }
        return out;
    }
}

// ============================================================================================
// 9. LIBRARY STORE & VIRTUAL TREE AGGREGATION
// ============================================================================================
class LibraryStore {
    static NODE_TYPE = { FOLDER: 0, ALBUM: 1, TRACK: 2, DISC: 3 };
    static VIEW_MODE = { ALBUM: 0, FOLDER: 1 };
    static SORT_BY   = { ALBUM: 0, ARTIST: 1, TITLE: 2, DATE: 3 };
    static SORT_LABELS = ['Album', 'Artist', 'Title', 'Date'];

    albums = [];
    folders = [];
    flatNodes = [];
    dirToTrackMap = new Map();
    rootDirToTrackMap = new Map();
    filtAlbums = null;
    filtFolders = null;
    searchQuery = '';
    collapseState = Object.create(null);
    lastSortOrder = 0;

    playingPath = '';
    playingSubSong = -1;
    playingAlbumKey = '';
    playingFolderPath = '';
    playingDiscKeys = new Set();
    isPaused = false;

    #rawDirMap = null;
    #albumByKey = new Map();
    #diskCache = new DiskTreeCacheManager();

    get diskCache() { return this.#diskCache; }

    isCollapsed(key, isDisc = false) {
        return this.collapseState[key] ?? !isDisc;
    }

    clearRuntimeData() {
        this.albums = [];
        this.folders = [];
        this.flatNodes = [];
        this.dirToTrackMap.clear();
        this.rootDirToTrackMap.clear();
        this.#albumByKey.clear();
        this.filtAlbums = null;
        this.filtFolders = null;
        this.#rawDirMap = null;
    }

    rebuild(settings) {
        this.clearRuntimeData();
        this.lastSortOrder = settings.sortOrder || 0;

        if (!fb.IsLibraryEnabled()) {
            this.buildFlatNodes(settings.viewMode);
            return;
        }

        let handles = null;
        try {
            handles = fb.GetLibraryItems();
            if (!handles || handles.Count === 0) {
                this.buildFlatNodes(settings.viewMode);
                return;
            }

            const cached = this.#diskCache.load(handles, settings.sortBy, settings.sortOrder);
            if (cached) {
                const restored = this.#restoreFromCache(cached, handles, settings);
                if (restored) return;
                Debug.log('LibraryStore.rebuild', 'Cache restoration failed validation. Running full rebuild.');
            }

            const count = handles.Count;
            const albumMap = Object.create(null);
            const dirMap   = Object.create(null);

            const rawData = TitleFormatPipeline.compoundLibrary ? TitleFormatPipeline.compoundLibrary.EvalWithMetadbs(handles) : [];
            for (let i = 0; i < count; i++) {
                const h = handles[i];
                const raw = rawData[i] || '';
                const f = raw.split('\x01');

                const track = {
                    handle: h,
                    title: f[0] || 'Unknown',
                    tracknumber: f[1] || '',
                    discnumber: f[2] || '',
                    duration: f[3] || '0:00',
                    album: f[4] || 'Unknown Album',
                    artist: f[5] || 'Unknown Artist',
                    albumArtist: f[6] || '',
                    year: f[7] || '',
                    path: f[8] || (h ? h.Path : ''),
                    subsong: h ? (h.SubSong ?? 0) : 0,
                    dirPath: f[9] || '',
                    libIndex: i
                };

                const albArtist = track.albumArtist || track.artist || 'Unknown Artist';
                const albAlbum  = track.album || 'Unknown Album';
                const albKey = `${albArtist.toLowerCase().trim()}\x00${albAlbum.toLowerCase().trim()}`;

                if (!albumMap[albKey]) {
                    const albObj = {
                        key: albKey,
                        album: track.album,
                        artist: track.artist,
                        albumArtist: albArtist,
                        year: track.year,
                        tracks: [],
                        _searchStr: ''
                    };
                    albumMap[albKey] = albObj;
                    this.#albumByKey.set(albKey, albObj);
                } else if (track.year && (!albumMap[albKey].year || track.year < albumMap[albKey].year)) {
                    albumMap[albKey].year = track.year;
                }
                albumMap[albKey].tracks.push(track);
                (dirMap[track.dirPath] ??= []).push(track);

                const dNorm = (track.dirPath || '').toLowerCase().replace(/[\\/]+$/, '');
                if (dNorm && !this.dirToTrackMap.has(dNorm)) {
                    this.dirToTrackMap.set(dNorm, h);
                    const rNorm = DiscoveryScanner.getAlbumRootFolder(dNorm);
                    if (rNorm && !this.rootDirToTrackMap.has(rNorm)) {
                        this.rootDirToTrackMap.set(rNorm, h);
                    }
                }
            }

            this.albums = Object.values(albumMap);
            this.#rawDirMap = dirMap;

            for (const a of this.albums) {
                a._searchStr = `${a.album} ${a.artist} ${a.albumArtist} ${a.year}`.toLowerCase();
                this.sortTrackList(a.tracks);

                // Single-pass disc & dir grouping (O(N) instead of O(D*N))
                const discBuckets = new Map();
                const dirBuckets  = new Map();
                for (let ti = 0; ti < a.tracks.length; ti++) {
                    const t = a.tracks[ti];
                    const dParsed = parseInt(t.discnumber, 10) || 0;
                    if (dParsed > 0) {
                        let arr = discBuckets.get(dParsed);
                        if (!arr) { arr = []; discBuckets.set(dParsed, arr); }
                        arr.push(t);
                    }
                    let dArr = dirBuckets.get(t.dirPath);
                    if (!dArr) { dArr = []; dirBuckets.set(t.dirPath, dArr); }
                    dArr.push(t);
                }

                if (discBuckets.size > 1) {
                    const tagDiscNums = [...discBuckets.keys()].sort((x, y) => x - y);
                    const unassigned  = a.tracks.filter(t => !(parseInt(t.discnumber, 10) > 0));
                    if (unassigned.length > 0) {
                        const firstBucket = discBuckets.get(tagDiscNums[0]);
                        for (let ui = 0; ui < unassigned.length; ui++) firstBucket.push(unassigned[ui]);
                    }
                    a.discs = tagDiscNums.map(d => ({
                        key: `${a.key}\x00disc\x00${d}`,
                        discnum: d,
                        label: `Disc ${d}`,
                        tracks: discBuckets.get(d)
                    }));
                } else if (dirBuckets.size > 1) {
                    const dirPaths = [...dirBuckets.keys()].sort();
                    a.discs = dirPaths.map((dp, idx) => {
                        const folderName = dp.split('\\').pop() || `Disc ${idx + 1}`;
                        return {
                            key: `${a.key}\x00dir\x00${dp}`,
                            discnum: idx + 1,
                            label: folderName,
                            tracks: dirBuckets.get(dp)
                        };
                    });
                } else {
                    a.discs = null;
                }
            }

            this.sortAlbums(settings.sortBy, settings.sortOrder);

            if (settings.viewMode === LibraryStore.VIEW_MODE.FOLDER) {
                this.folders = this.buildFolderTree(dirMap, settings.sortOrder);
            }

            const sig = DiskTreeCacheManager.computeSignature(handles);
            this.#diskCache.save(
                this.albums,
                count,
                sig,
                settings.sortBy,
                settings.sortOrder
            );

            if (this.searchQuery) this.applyFilter(this.searchQuery, settings.viewMode);
            this.buildFlatNodes(settings.viewMode);
            this.updatePlayingState(fb.GetNowPlaying());

        } catch (e) {
            Debug.log('LibraryStore.rebuild', e);
        } finally {
            if (handles && typeof handles.Dispose === 'function') {
                try { handles.Dispose(); } catch {}
            }
        }
    }

    #restoreFromCache(cachedData, handles, settings) {
        try {
            this.dirToTrackMap.clear();
            this.rootDirToTrackMap.clear();
            this.#albumByKey.clear();
            this.albums = cachedData.albums;
            this.folders = [];
            this.lastSortOrder = settings.sortOrder || 0;

            const count = handles.Count;
            const dirMap = Object.create(null);

            let needsMap = false;
            for (const a of this.albums) {
                for (const t of a.tracks) {
                    const idx = t.libIndex;
                    const h = handles[idx];
                    if (!h || h.Path !== t.path || (t.subsong !== undefined && (h.SubSong ?? 0) !== t.subsong)) {
                        needsMap = true;
                        break;
                    }
                }
                if (needsMap) break;
            }

            const handleMap = needsMap ? new Map() : null;
            if (handleMap) {
                for (let i = 0; i < count; i++) {
                    const h = handles[i];
                    if (h) handleMap.set(`${h.Path}|${h.SubSong ?? 0}`, h);
                }
            }

            const attachTrack = t => {
                let h = t.handle;
                if (!h) {
                    h = handles[t.libIndex];
                    if (!h || h.Path !== t.path || (t.subsong !== undefined && (h.SubSong ?? 0) !== t.subsong)) {
                        h = handleMap ? (handleMap.get(`${t.path}|${t.subsong ?? 0}`) || null) : null;
                    }
                    t.handle = h;
                }
                t.subsong = t.subsong ?? (h ? (h.SubSong ?? 0) : 0);
                if (t.dirPath) {
                    (dirMap[t.dirPath] ??= []).push(t);
                    const dNorm = t.dirPath.toLowerCase().replace(/[\\/]+$/, '');
                    if (h && !this.dirToTrackMap.has(dNorm)) {
                        this.dirToTrackMap.set(dNorm, h);
                        const rNorm = DiscoveryScanner.getAlbumRootFolder(dNorm);
                        if (rNorm && !this.rootDirToTrackMap.has(rNorm)) {
                            this.rootDirToTrackMap.set(rNorm, h);
                        }
                    }
                }
            };

            for (const a of this.albums) {
                if (a.key) this.#albumByKey.set(a.key, a);
                for (const t of a.tracks) {
                    if (handleMap) t.handle = handleMap.get(`${t.path}|${t.subsong ?? 0}`) || null;
                    attachTrack(t);
                }
                if (a.discs) {
                    for (const d of a.discs) {
                        if (Array.isArray(d.trackIndices)) {
                            d.tracks = d.trackIndices.map(idx => a.tracks[idx]).filter(Boolean);
                        } else if (Array.isArray(d.tracks)) {
                            for (const t of d.tracks) {
                                if (handleMap) t.handle = handleMap.get(`${t.path}|${t.subsong ?? 0}`) || null;
                                attachTrack(t);
                            }
                        }
                    }
                }
            }

            this.#rawDirMap = dirMap;
            if (settings.viewMode === LibraryStore.VIEW_MODE.FOLDER) {
                this.folders = this.buildFolderTree(dirMap, settings.sortOrder);
            }

            if (this.searchQuery) this.applyFilter(this.searchQuery, settings.viewMode);
            this.buildFlatNodes(settings.viewMode);
            this.updatePlayingState(fb.GetNowPlaying());
            return true;
        } catch (e) {
            Debug.log('LibraryStore.restoreFromCache', e);
            return false;
        }
    }

    sortAlbums(sortBy, sortOrder) {
        const dir = sortOrder === 1 ? -1 : 1;
        this.albums.sort((a, b) => {
            const artistA = (a.albumArtist || a.artist || 'Unknown Artist').toLowerCase();
            const artistB = (b.albumArtist || b.artist || 'Unknown Artist').toLowerCase();
            const albumA  = (a.album || 'Unknown Album').toLowerCase();
            const albumB  = (b.album || 'Unknown Album').toLowerCase();
            const yearA   = (a.year || '').trim();
            const yearB   = (b.year || '').trim();

            let cmp = 0;
            switch (sortBy) {
                case LibraryStore.SORT_BY.ALBUM:
                    cmp = albumA.localeCompare(albumB, undefined, { numeric: true, sensitivity: 'base' }) ||
                          artistA.localeCompare(artistB, undefined, { numeric: true, sensitivity: 'base' });
                    break;
                case LibraryStore.SORT_BY.ARTIST:
                    cmp = artistA.localeCompare(artistB, undefined, { numeric: true, sensitivity: 'base' });
                    if (cmp === 0) {
                        if (yearA && yearB) cmp = yearA.localeCompare(yearB, undefined, { numeric: true });
                        else if (yearA && !yearB) cmp = -1;
                        else if (!yearA && yearB) cmp = 1;
                    }
                    if (cmp === 0) cmp = albumA.localeCompare(albumB, undefined, { numeric: true, sensitivity: 'base' });
                    break;
                case LibraryStore.SORT_BY.TITLE: {
                    const strip = s => s.replace(/^(the|a|an)\s+/i, '').trim();
                    cmp = strip(albumA).localeCompare(strip(albumB), undefined, { numeric: true, sensitivity: 'base' }) ||
                          artistA.localeCompare(artistB, undefined, { numeric: true, sensitivity: 'base' });
                    break;
                }
                case LibraryStore.SORT_BY.DATE:
                    if (yearA && yearB) cmp = yearA.localeCompare(yearB, undefined, { numeric: true });
                    else if (yearA && !yearB) cmp = -1;
                    else if (!yearA && yearB) cmp = 1;
                    if (cmp === 0) {
                        cmp = artistA.localeCompare(artistB, undefined, { numeric: true, sensitivity: 'base' }) ||
                              albumA.localeCompare(albumB, undefined, { numeric: true, sensitivity: 'base' });
                    }
                    break;
            }
            return cmp * dir;
        });
    }

    sortFolders(sortOrder) {
        this.lastSortOrder = sortOrder;
        const dir = sortOrder === 1 ? -1 : 1;
        const sortNode = node => {
            if (node.subfolders?.length) {
                node.subfolders.sort((a, b) => a.folderName.localeCompare(b.folderName, undefined, { numeric: true, sensitivity: 'base' }) * dir);
                node.subfolders.forEach(sortNode);
            }
        };
        this.folders.sort((a, b) => a.folderName.localeCompare(b.folderName, undefined, { numeric: true, sensitivity: 'base' }) * dir);
        this.folders.forEach(sortNode);
    }

    sortTrackList(tracks) {
        tracks.sort((a, b) => {
            const da = parseInt(a.discnumber, 10) || 1, db = parseInt(b.discnumber, 10) || 1;
            if (da !== db) return da - db;
            const ta = parseInt(a.tracknumber, 10) || 0, tb = parseInt(b.tracknumber, 10) || 0;
            if (ta !== tb) return ta - tb;
            return a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' });
        });
    }

    findCommonRoot(paths) {
        if (!paths.length) return '';
        if (paths.length === 1) {
            const i = paths[0].lastIndexOf('\\');
            return i > 0 ? paths[0].slice(0, i) : '';
        }
        const segs0 = paths[0].split('\\');
        let depth = segs0.length;
        for (let i = 1; i < paths.length && depth > 0; i++) {
            const segs = paths[i].split('\\');
            let d = 0;
            while (d < depth && d < segs.length && segs[d].toLowerCase() === segs0[d].toLowerCase()) d++;
            depth = d;
        }
        let root = depth > 0 ? segs0.slice(0, depth).join('\\') : '';
        const pathSet = new Set(paths);
        if (root && pathSet.has(root)) {
            const i = root.lastIndexOf('\\');
            root = i > 0 ? root.slice(0, i) : '';
        }
        return root;
    }

    looksLikeDisc(name) {
        const n = name.trim();
        return /^(?:cd|disc|disk|side|vinyl|disque|vol|part)[\s_.\-]*\d+/i.test(n) || /^\d{1,2}$/.test(n);
    }

    buildFolderTree(dirMap, sortOrder) {
        const allDirs = Object.keys(dirMap);
        if (!allDirs.length) return [];

        const commonRoot = this.findCommonRoot(allDirs);
        const rootPfxLen = commonRoot ? commonRoot.length + 1 : 0;
        const roots    = [];
        const rootsSet = new Set();
        const nodeMap  = Object.create(null);
        const subSets  = new Map();

        const getOrCreate = (fullPath, name) => {
            let node = nodeMap[fullPath];
            if (!node) {
                node = {
                    key: fullPath,
                    folderPath: fullPath,
                    folderName: name,
                    subfolders: [],
                    tracks: [],
                    trackCount: 0,
                    discs: null
                };
                nodeMap[fullPath] = node;
                subSets.set(node, new Set());
            }
            return node;
        };

        for (const dir of allDirs) {
            const rel = rootPfxLen > 0 ? dir.slice(rootPfxLen) : dir;
            const parts = rel ? rel.split('\\').filter(Boolean) : [dir.split('\\').pop() || dir];
            let cur = commonRoot, parent = null;

            for (let i = 0; i < parts.length; i++) {
                cur = cur ? `${cur}\\${parts[i]}` : parts[i];
                const node = getOrCreate(cur, parts[i]);
                if (i === 0 && !rootsSet.has(node)) {
                    rootsSet.add(node);
                    roots.push(node);
                }
                if (parent) {
                    const pSet = subSets.get(parent);
                    if (!pSet.has(node)) {
                        pSet.add(node);
                        parent.subfolders.push(node);
                    }
                }
                parent = node;
            }

            const leaf = nodeMap[dir];
            if (leaf) {
                leaf.tracks = dirMap[dir];
                this.sortTrackList(leaf.tracks);
            }
        }

        const dirOrder = sortOrder === 1 ? -1 : 1;
        const finalise = node => {
            node.subfolders.sort((a, b) => a.folderName.localeCompare(b.folderName, undefined, { numeric: true, sensitivity: 'base' }) * dirOrder);
            for (const sub of node.subfolders) finalise(sub);

            const subs = node.subfolders;
            if (subs.length >= 2) {
                const allLeaves = subs.every(s => s.subfolders.length === 0 && s.tracks.length > 0);
                if (allLeaves) {
                    const allDiscNames = subs.every(s => this.looksLikeDisc(s.folderName));
                    const albumNames = new Set(subs.map(s => (s.tracks[0]?.album || '').trim().toLowerCase()).filter(Boolean));
                    const isSameAlbum = albumNames.size === 1 && !albumNames.has('unknown album');
                    const discNums = new Set(subs.flatMap(s => s.tracks.map(t => parseInt(t.discnumber, 10)).filter(n => n > 0)));
                    const hasDistinctDiscs = isSameAlbum && discNums.size >= 2 && discNums.size === subs.length;

                    if (allDiscNames || hasDistinctDiscs) {
                        node.discs = subs.map((s, i) => ({
                            key: `${node.key}\x00fddisc\x00${i + 1}`,
                            discnum: i + 1,
                            label: s.folderName,
                            tracks: s.tracks
                        }));
                        node.discs.sort((a, b) => a.discnum - b.discnum);
                        node.tracks = [];
                        node.subfolders = [];
                    }
                }
            }

            const discTrackCount = node.discs ? node.discs.reduce((acc, d) => acc + d.tracks.length, 0) : 0;
            node.trackCount = node.tracks.length + discTrackCount + node.subfolders.reduce((acc, s) => acc + s.trackCount, 0);
        };

        roots.sort((a, b) => a.folderName.localeCompare(b.folderName, undefined, { numeric: true, sensitivity: 'base' }) * dirOrder);
        roots.forEach(finalise);
        subSets.clear();
        return roots;
    }

    applyFilter(query, viewMode) {
        this.searchQuery = query.trim().toLowerCase();
        if (!this.searchQuery) {
            this.filtAlbums = null;
            this.filtFolders = null;
            this.buildFlatNodes(viewMode);
            return;
        }

        if (viewMode === LibraryStore.VIEW_MODE.FOLDER && !this.folders.length && this.#rawDirMap) {
            this.folders = this.buildFolderTree(this.#rawDirMap, this.lastSortOrder || 0);
        }

        const q = this.searchQuery;

        this.filtAlbums = this.albums.filter(a =>
            a._searchStr.includes(q) ||
            a.tracks.some(t => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q))
        );

        const filterFolder = node => {
            const match = node.folderName.toLowerCase().includes(q);
            const trkMatch = t => t.title.toLowerCase().includes(q) || t.artist.toLowerCase().includes(q) || t.album.toLowerCase().includes(q);
            const tracks = match ? node.tracks : node.tracks.filter(trkMatch);
            const subfolders = node.subfolders.map(filterFolder).filter(Boolean);
            let discs = node.discs;
            if (node.discs) {
                discs = node.discs.map(d => {
                    const dt = match ? d.tracks : d.tracks.filter(trkMatch);
                    return dt.length ? { ...d, tracks: dt } : null;
                }).filter(Boolean);
            }
            if (!tracks.length && !subfolders.length && (!discs || !discs.length)) return null;
            const discCount = discs ? discs.reduce((sum, d) => sum + d.tracks.length, 0) : 0;
            return {
                ...node, tracks, subfolders, discs: discs || null,
                trackCount: tracks.length + discCount + subfolders.reduce((sum, s) => sum + s.trackCount, 0)
            };
        };

        this.filtFolders = this.folders.map(filterFolder).filter(Boolean);
        this.buildFlatNodes(viewMode);
    }

    buildFlatNodes(viewMode) {
        this.flatNodes = [];
        if (viewMode === LibraryStore.VIEW_MODE.FOLDER) {
            if (!this.folders.length && this.#rawDirMap) {
                this.folders = this.buildFolderTree(this.#rawDirMap, this.lastSortOrder || 0);
            }
            const list = this.filtFolders ?? this.folders;
            const push = (node, depth) => {
                const coll = this.isCollapsed(node.key, false);
                this.flatNodes.push({ type: LibraryStore.NODE_TYPE.FOLDER, depth, data: node, nodeKey: node.key, collapsed: coll });
                if (!coll) {
                    node.subfolders.forEach(s => push(s, depth + 1));
                    if (node.discs) {
                        for (const disc of node.discs) {
                            const dcoll = this.isCollapsed(disc.key, true);
                            this.flatNodes.push({ type: LibraryStore.NODE_TYPE.DISC, depth: depth + 1, data: disc, nodeKey: disc.key, collapsed: dcoll });
                            if (!dcoll) {
                                disc.tracks.forEach((t, i) => this.flatNodes.push({
                                    type: LibraryStore.NODE_TYPE.TRACK, depth: depth + 2, data: t, nodeKey: null, trackIndex: i, trackList: disc.tracks
                                }));
                            }
                        }
                    } else {
                        node.tracks.forEach((t, i) => this.flatNodes.push({
                            type: LibraryStore.NODE_TYPE.TRACK, depth: depth + 1, data: t, nodeKey: null, trackIndex: i, trackList: node.tracks
                        }));
                    }
                }
            };
            list.forEach(r => push(r, 0));
        } else {
            const list = this.filtAlbums ?? this.albums;
            for (const alb of list) {
                const coll = this.isCollapsed(alb.key, false);
                this.flatNodes.push({ type: LibraryStore.NODE_TYPE.ALBUM, depth: 0, data: alb, nodeKey: alb.key, collapsed: coll });
                if (!coll) {
                    if (alb.discs?.length) {
                        for (const d of alb.discs) {
                            const dcoll = this.isCollapsed(d.key, true);
                            this.flatNodes.push({ type: LibraryStore.NODE_TYPE.DISC, depth: 1, data: d, nodeKey: d.key, collapsed: dcoll });
                            if (!dcoll) {
                                d.tracks.forEach((t, i) => this.flatNodes.push({
                                    type: LibraryStore.NODE_TYPE.TRACK, depth: 2, data: t, nodeKey: null, trackIndex: i, trackList: d.tracks
                                }));
                            }
                        }
                    } else {
                        alb.tracks.forEach((t, i) => this.flatNodes.push({
                            type: LibraryStore.NODE_TYPE.TRACK, depth: 1, data: t, nodeKey: null, trackIndex: i, trackList: alb.tracks
                        }));
                    }
                }
            }
        }
    }

    toggleCollapse(nodeKey, viewMode) {
        if (!nodeKey) return;
        const isDisc = nodeKey.includes('\x00disc\x00') || nodeKey.includes('\x00fddisc\x00');
        this.collapseState[nodeKey] = !this.isCollapsed(nodeKey, isDisc);
        this.buildFlatNodes(viewMode);
    }

    updatePlayingState(metadb) {
        this.playingDiscKeys.clear();
        if (!metadb) {
            this.playingPath = ''; this.playingSubSong = -1; this.playingAlbumKey = ''; this.playingFolderPath = '';
            return;
        }
        const artist  = TitleFormatPipeline.artist      ? TitleFormatPipeline.artist.EvalWithMetadb(metadb)      || '' : '';
        const albArt  = TitleFormatPipeline.albumArtist ? TitleFormatPipeline.albumArtist.EvalWithMetadb(metadb) || '' : '';
        const album   = TitleFormatPipeline.album       ? TitleFormatPipeline.album.EvalWithMetadb(metadb)       || '' : '';
        const playingArtist = albArt || artist || 'Unknown Artist';
        const playingAlbum  = album || 'Unknown Album';
        this.playingPath       = TitleFormatPipeline.path    ? TitleFormatPipeline.path.EvalWithMetadb(metadb)    || '' : '';
        this.playingSubSong    = typeof metadb.SubSong === 'number' ? metadb.SubSong : -1;
        this.playingFolderPath = TitleFormatPipeline.dirPath ? TitleFormatPipeline.dirPath.EvalWithMetadb(metadb) || '' : '';
        this.playingAlbumKey   = `${playingArtist.toLowerCase().trim()}\x00${playingAlbum.toLowerCase().trim()}`;

        const matchesTrack = t => t.path === this.playingPath && (this.playingSubSong < 0 || (t.subsong ?? 0) === this.playingSubSong);

        if (this.playingPath && this.playingAlbumKey) {
            const currentAlbum = this.#albumByKey.get(this.playingAlbumKey);
            if (currentAlbum?.discs) {
                for (const d of currentAlbum.discs) {
                    if (d.tracks.some(matchesTrack)) {
                        this.playingDiscKeys.add(d.key);
                    }
                }
            }
        }

        if (this.playingPath && this.playingFolderPath && this.folders.length > 0) {
            const playingDirLower = this.playingFolderPath.toLowerCase().replace(/[\\/]+$/, '');
            const scanFolders = nodes => {
                for (const fd of nodes) {
                    const fp = (fd.folderPath || '').toLowerCase().replace(/[\\/]+$/, '');
                    if (fp && playingDirLower !== fp && !playingDirLower.startsWith(`${fp}\\`) && !playingDirLower.startsWith(`${fp}/`)) {
                        continue;
                    }
                    if (fd.discs) {
                        for (const d of fd.discs) {
                            if (d.tracks.some(matchesTrack)) {
                                this.playingDiscKeys.add(d.key);
                                return true;
                            }
                        }
                    }
                    if (fd.subfolders?.length && scanFolders(fd.subfolders)) return true;
                }
                return false;
            };
            scanFolders(this.folders);
        }
    }
}

// ============================================================================================
// 10. THEME MANAGER & LAYOUT METRICS
// ============================================================================================
class ThemeManager {
    static #hasFontAwesome = null;
    static #hasSegoeMDL2   = null;

    static clearFontCache() {
        ThemeManager.#hasFontAwesome = null;
        ThemeManager.#hasSegoeMDL2   = null;
    }

    static PLAY_COLOURS = [
        GdiUtils.RGB(100, 200, 100), GdiUtils.RGB(100, 160, 255), GdiUtils.RGB(220, 120, 255),
        GdiUtils.RGB(255, 160,  80), GdiUtils.RGB(255,  90,  90), GdiUtils.RGB( 80, 220, 200),
        GdiUtils.RGB(255, 220,  60), GdiUtils.RGB(140, 210, 255), GdiUtils.RGB(230, 235, 240),
        GdiUtils.RGB(255,  80, 200), GdiUtils.RGB(180, 230,  60), GdiUtils.RGB(255,  70,  40),
        GdiUtils.RGB( 40, 180, 230), GdiUtils.RGB(255, 130, 130), GdiUtils.RGB(150, 110, 255),
        GdiUtils.RGB(115, 130, 145), GdiUtils.RGB(0, 40, 110)
    ];

    static PLAY_COLOUR_NAMES = [
        'Green', 'Blue', 'Purple', 'Amber', 'Red', 'Teal', 'Yellow', 'Light Blue',
        'Soft White', 'Pink', 'Lime', 'Orange Red', 'Deep Cyan', 'Coral', 'Violet', 'Slate Grey', 'Navy Blue'
    ];

    static FONT_FAMILIES = [
        'Foobar Default', 'Segoe UI', 'Segoe UI Semibold', 'Arial', 'Calibri',
        'Verdana', 'Tahoma', 'Trebuchet MS', 'Consolas', 'Cascadia Code', 'Roboto', 'Open Sans'
    ];

    static FONT_SIZE_PX_OPTIONS = [8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28];

    static LAYOUTS = [
        { name: 'Spacious', row: 36 },
        { name: 'Standard', row: 32 },
        { name: 'Compact',  row: 28 },
        { name: 'Tiny',     row: 24 }
    ];

    static STYLES = [
        { name: 'Dynamic',         bg: 'art',     panelBg: GdiUtils.RGB(15,15,20),   colText: null,                    colDim: GdiUtils.RGBA(255,255,255,130), colNum: GdiUtils.RGBA(255,255,255,70), accentFixed: GdiUtils.RGB(120,140,180), overlay: GdiUtils.RGBA(0,0,0,60), fontSizePx: 20 },
        { name: 'Dynamic Solid',   bg: 'dynamic', panelBg: GdiUtils.RGB(15,15,20),   colText: null,                    colDim: GdiUtils.RGBA(255,255,255,130), colNum: GdiUtils.RGBA(255,255,255,70), accentFixed: GdiUtils.RGB(120,140,180), overlay: null, fontSizePx: 20 },
        { name: 'Glass',           bg: 'art',     panelBg: GdiUtils.RGB(15,15,20),   colText: null,                    colDim: GdiUtils.RGBA(255,255,255,130), colNum: GdiUtils.RGBA(255,255,255,70), accentFixed: GdiUtils.RGB(200,200,210), overlay: GdiUtils.RGBA(0,0,0,75), fontSizePx: 20 },
        { name: 'Neon',            bg: 'art',     panelBg: GdiUtils.RGB(5,5,20),     colText: GdiUtils.RGB(120,220,255), colDim: GdiUtils.RGB(70,140,220),       colNum: GdiUtils.RGB(40,100,180),      accentFixed: GdiUtils.RGB(0,210,255),   overlay: GdiUtils.RGBA(5,10,30,80), fontSizePx: 20 },
        { name: 'Frost',           bg: 'art',     panelBg: GdiUtils.RGB(15,20,30),   colText: GdiUtils.RGB(25,30,45),    colDim: GdiUtils.RGB(85,95,120),        colNum: GdiUtils.RGB(100,110,135),     accentFixed: GdiUtils.RGB(90,130,200),  overlay: GdiUtils.RGBA(230,240,255,45), fontSizePx: 20 },
        { name: 'Terminal Hacker', bg: 'solid',   panelBg: GdiUtils.RGB(26,27,38),   colText: GdiUtils.RGB(169,177,214), colDim: GdiUtils.RGB(86,95,137),        colNum: GdiUtils.RGB(187,154,247),     accentFixed: GdiUtils.RGB(125,207,255), overlay: null, fontFamily: 'Cascadia Code', fontSizePx: 20, termLayout: true, colRowStripe: GdiUtils.RGB(36,40,59) },
        { name: 'Dark Pro',        bg: 'solid',   panelBg: GdiUtils.RGB(18,18,23),   colText: GdiUtils.RGB(215,215,225), colDim: GdiUtils.RGB(135,135,150),      colNum: GdiUtils.RGB(70,70,90),        accentFixed: GdiUtils.RGB(65,125,195),  overlay: null, fontSizePx: 20 },
        { name: 'Minimal',         bg: 'solid',   panelBg: GdiUtils.RGB(22,22,26),   colText: GdiUtils.RGB(195,195,205), colDim: GdiUtils.RGB(105,105,115),      colNum: GdiUtils.RGB(58,58,72),        accentFixed: GdiUtils.RGB(175,175,195), overlay: null, rowLines: true, fontSizePx: 20 },
        { name: 'GruvBox Dark',    bg: 'solid',   panelBg: GdiUtils.RGB(40,40,40),   colText: GdiUtils.RGB(235,219,178), colDim: GdiUtils.RGB(168,153,132),      colNum: GdiUtils.RGB(124,111,100),     accentFixed: GdiUtils.RGB(191,97,106),  overlay: null, fontSizePx: 20 },
        { name: 'Nord',            bg: 'solid',   panelBg: GdiUtils.RGB(46,52,64),   colText: GdiUtils.RGB(216,222,233), colDim: GdiUtils.RGB(163,190,194),      colNum: GdiUtils.RGB(136,192,208),     accentFixed: GdiUtils.RGB(136,192,208), overlay: null, fontSizePx: 20 },
        { name: 'Dracula',         bg: 'solid',   panelBg: GdiUtils.RGB(40,42,54),   colText: GdiUtils.RGB(248,248,242), colDim: GdiUtils.RGB(189,147,249),      colNum: GdiUtils.RGB(98,114,164),      accentFixed: GdiUtils.RGB(189,147,249), overlay: null, fontSizePx: 20 },
        { name: 'Catppuccin',      bg: 'solid',   panelBg: GdiUtils.RGB(30,30,46),   colText: GdiUtils.RGB(205,214,244), colDim: GdiUtils.RGB(134,141,171),      colNum: GdiUtils.RGB(88,91,112),       accentFixed: GdiUtils.RGB(203,166,247), overlay: null, fontSizePx: 20 },
        { name: 'Monokai',         bg: 'solid',   panelBg: GdiUtils.RGB(39,40,34),   colText: GdiUtils.RGB(249,248,245), colDim: GdiUtils.RGB(189,183,107),      colNum: GdiUtils.RGB(117,113,97),      accentFixed: GdiUtils.RGB(249,38,114),  overlay: null, fontSizePx: 20 },
        { name: 'Solarized Dark',  bg: 'solid',   panelBg: GdiUtils.RGB(0,43,54),    colText: GdiUtils.RGB(131,148,150), colDim: GdiUtils.RGB(88,110,117),       colNum: GdiUtils.RGB(7,54,66),         accentFixed: GdiUtils.RGB(38,139,210),  overlay: null, fontSizePx: 20 },
        { name: 'One Dark',        bg: 'solid',   panelBg: GdiUtils.RGB(40,44,52),   colText: GdiUtils.RGB(171,178,191), colDim: GdiUtils.RGB(92,99,112),        colNum: GdiUtils.RGB(57,62,70),        accentFixed: GdiUtils.RGB(97,175,239),  overlay: null, fontSizePx: 20 },
        { name: 'One Work',        bg: 'solid',   panelBg: GdiUtils.RGB(30,34,43),   colText: GdiUtils.RGB(171,178,191), colDim: GdiUtils.RGB(92,99,112),        colNum: GdiUtils.RGB(57,62,70),        accentFixed: GdiUtils.RGB(97,175,239),  overlay: null, fontSizePx: 20 },
        { name: 'Terminal Royal',  bg: 'solid',   panelBg: GdiUtils.RGB(18,28,56),   colText: GdiUtils.RGB(225,230,245), colDim: GdiUtils.RGB(140,155,195),      colNum: GdiUtils.RGB(90,110,160),      accentFixed: GdiUtils.RGB(125,211,252), overlay: null, fontFamily: 'Cascadia Code', fontSizePx: 20, termLayout: true, colRowStripe: GdiUtils.RGB(26,40,76) },
        { name: 'Terminal Amethyst', bg: 'solid', panelBg: GdiUtils.RGB(45,24,64),   colText: GdiUtils.RGB(235,220,245), colDim: GdiUtils.RGB(170,140,190),      colNum: GdiUtils.RGB(120,90,150),      accentFixed: GdiUtils.RGB(94,234,212),  overlay: null, fontFamily: 'Cascadia Code', fontSizePx: 20, termLayout: true, colRowStripe: GdiUtils.RGB(60,34,84) },
        { name: 'Terminal Crimson',  bg: 'solid', panelBg: GdiUtils.RGB(38,14,18),   colText: GdiUtils.RGB(235,220,220), colDim: GdiUtils.RGB(170,130,130),      colNum: GdiUtils.RGB(130,90,90),       accentFixed: GdiUtils.RGB(248,113,113), overlay: null, fontFamily: 'Cascadia Code', fontSizePx: 20, termLayout: true, colRowStripe: GdiUtils.RGB(54,20,26) },
        { name: 'Terminal Frost Mint', bg: 'solid', panelBg: GdiUtils.RGB(40,48,66), colText: GdiUtils.RGB(225,235,240), colDim: GdiUtils.RGB(150,170,180),      colNum: GdiUtils.RGB(110,130,145),     accentFixed: GdiUtils.RGB(110,231,183), overlay: null, fontFamily: 'Cascadia Code', fontSizePx: 20, termLayout: true, colRowStripe: GdiUtils.RGB(52,64,84) },
        { name: 'Terminal Arctic Ocean', bg: 'solid', panelBg: GdiUtils.RGB(10,25,47), colText: GdiUtils.RGB(225,235,240), colDim: GdiUtils.RGB(150,170,180),   colNum: GdiUtils.RGB(110,130,145),     accentFixed: GdiUtils.RGB(110,231,183), overlay: null, fontFamily: 'Cascadia Code', fontSizePx: 20, termLayout: true, colRowStripe: GdiUtils.RGB(23,42,69) },
        { name: 'Terminal Urban Slate', bg: 'solid',  panelBg: GdiUtils.RGB(30,34,43), colText: GdiUtils.RGB(210,215,225), colDim: GdiUtils.RGB(135,140,155),   colNum: GdiUtils.RGB(95,100,115),      accentFixed: GdiUtils.RGB(97,175,239),  overlay: null, fontFamily: 'Cascadia Code', fontSizePx: 20, termLayout: true, colRowStripe: GdiUtils.RGB(40,44,52) }
    ];

    SF = null;
    activeSlider = null;
    dynRowCache = { stripeIdx: -1, rowEven: GdiUtils.RGBA(0, 0, 0, 25), rowOdd: GdiUtils.RGBA(0, 0, 0, 10), txtCol: GdiUtils.RGB(255, 255, 255), dimColVal: GdiUtils.RGBA(255, 255, 255, 130) };

    get blurMode()  { return this.activeSlider === 'Blur'; }
    set blurMode(v) {
        if (v) this.activeSlider = 'Blur';
        else if (this.activeSlider === 'Blur') this.activeSlider = null;
    }

    get alphaMode()  { return this.activeSlider === 'Alpha'; }
    set alphaMode(v) {
        if (v) this.activeSlider = 'Alpha';
        else if (this.activeSlider === 'Alpha') this.activeSlider = null;
    }

    get isTerminalTech() {
        return Boolean(this.SF?.s?.termLayout);
    }

    needsBlurBg(settings) {
        const s = ThemeManager.STYLES[settings.style] || ThemeManager.STYLES[0];
        return settings.style === 0 || s.bg === 'art';
    }

    needsColours(settings) {
        const s = ThemeManager.STYLES[settings.style] || ThemeManager.STYLES[0];
        return settings.style === 0 || settings.style === 1 || s.bg === 'art';
    }

    getHighlightColor(settings, compositor) {
        if (settings.useCustomHighlightColor) return settings.customHighlightColor;
        const isDyn = settings.style === 0 || settings.style === 1;
        if (isDyn && compositor.brightColours.length > 0) {
            return compositor.accent;
        }
        return ThemeManager.PLAY_COLOURS[settings.playColIdx] || compositor.accent;
    }

    applyStyle(settings, fontRegistry, textMeasurementService, compositor) {
        if (this.SF?.fonts) {
            for (const f of Object.values(this.SF.fonts)) {
                if (f) fontRegistry.unprotect(f);
            }
        }

        const s = ThemeManager.STYLES[settings.style] || ThemeManager.STYLES[0];
        const fontName = settings.fontFamily === 'Foobar Default' ? 'Segoe UI Semibold' : (settings.fontFamily || 'Segoe UI Semibold');

        const rawPx   = GdiUtils.clamp(settings.fontSizePx || s.fontSizePx || 20, 8, 120);
        const trackPx = Math.max(8, GdiUtils.scale(rawPx));
        const smallPx = Math.max(8, Math.round(trackPx * 0.85));

        if (ThemeManager.#hasFontAwesome === null) ThemeManager.#hasFontAwesome = Boolean(utils.CheckFont('FontAwesome'));
        if (ThemeManager.#hasSegoeMDL2   === null) ThemeManager.#hasSegoeMDL2   = Boolean(utils.CheckFont('Segoe MDL2 Assets'));
        const hasFontAwesome = ThemeManager.#hasFontAwesome;
        const hasSegoeMDL2   = ThemeManager.#hasSegoeMDL2;
        const iconFontName   = hasFontAwesome ? 'FontAwesome' : 'Segoe UI Symbol';

        let arrowFontName = fontName;
        const arrowStyle = settings.arrowStyle || 0;
        let arrowWeight = 1;

        if (arrowStyle === 0 || arrowStyle === 2) {
            arrowFontName = 'Segoe UI Symbol';
        } else if (arrowStyle === 4) {
            if (hasFontAwesome) {
                arrowFontName = 'FontAwesome';
                arrowWeight = 0;
            } else if (hasSegoeMDL2) {
                arrowFontName = 'Segoe MDL2 Assets';
                arrowWeight = 0;
            } else {
                arrowFontName = 'Segoe UI Symbol';
                arrowWeight = 0;
            }
        }

        const trackFont = fontRegistry.get(fontName, trackPx, 0);
        const smallFont = fontRegistry.get(fontName, smallPx, 0);
        const isMonoFont = (f) => {
            if (!f || !f.Name) return false;
            const n = f.Name.toLowerCase();
            return n.includes('consolas') || n.includes('cascadia') || n.includes('courier') || n.includes('mono');
        };

        this.SF = {
            s,
            hasFontAwesome,
            hasSegoeMDL2,
            fonts: {
                track: trackFont,
                small: smallFont,
                icon:  fontRegistry.get(iconFontName, smallPx, 0),
                arrow: fontRegistry.get(arrowFontName, Math.max(10, smallPx), arrowWeight)
            },
            isMono: {
                track: isMonoFont(trackFont),
                small: isMonoFont(smallFont)
            }
        };

        for (const f of Object.values(this.SF.fonts)) {
            if (f) fontRegistry.protect(f);
        }

        textMeasurementService.clear();
        this.updateDynamicPalette(settings, compositor);
        compositor.invalidateComposite();
    }

    updateDynamicPalette(settings, compositor) {
        const s = this.SF?.s || ThemeManager.STYLES[settings.style];
        const isDynSolid = settings.style === 1;
        const isDyn = settings.style === 0;
        const isArtBackdrop = (s?.bg === 'art');
        const isHostDark = (typeof window.IsDark === 'boolean') ? window.IsDark : true;

        if (settings.useCustomHighlightColor) {
            compositor.accent = settings.customHighlightColor;
        } else if ((isDyn || isDynSolid) && compositor.brightColours.length > 0) {
            const hlIdx = Math.min(settings.domHlIdx, compositor.brightColours.length - 1);
            compositor.accent = compositor.brightColours[hlIdx] ?? compositor.domColours[0];
        } else {
            compositor.accent = ThemeManager.PLAY_COLOURS[settings.playColIdx] || (s?.accentFixed || GdiUtils.RGB(120, 140, 180));
        }

        if ((isDyn || isDynSolid) && compositor.domColours.length > 0) {
            if (isDynSolid && compositor.darkColours.length > 0) {
                compositor.dynamicBg = compositor.darkColours[Math.min(settings.domBgIdx, compositor.darkColours.length - 1)] || compositor.domColours[0];
            } else {
                compositor.dynamicBg = null;
            }

            if (isDynSolid) {
                const stripeIdx = Math.min(settings.domStripeIdx, compositor.domColours.length - 1);
                const bgCol = compositor.domColours[stripeIdx] || compositor.domColours[0];
                const br = (bgCol >> 16) & 255, bg_ = (bgCol >> 8) & 255, bb = bgCol & 255;
                const lum = 0.299 * br + 0.587 * bg_ + 0.114 * bb;
                this.dynRowCache = {
                    stripeIdx: settings.domStripeIdx,
                    rowEven: GdiUtils.RGBA(br, bg_, bb, 100),
                    rowOdd:  GdiUtils.RGBA(br, bg_, bb, 50),
                    txtCol: lum > 128 ? GdiUtils.RGB(20, 20, 20) : GdiUtils.RGB(230, 230, 230),
                    dimColVal: lum > 128 ? GdiUtils.RGB(100, 100, 100) : GdiUtils.RGB(200, 200, 200)
                };
            } else {
                const fallbackTxt = (isHostDark || isArtBackdrop) ? GdiUtils.RGB(255, 255, 255) : GdiUtils.RGB(20, 20, 25);
                const fallbackDim = (isHostDark || isArtBackdrop) ? GdiUtils.RGBA(255, 255, 255, 130) : GdiUtils.RGBA(0, 0, 0, 130);
                this.dynRowCache = { stripeIdx: -1, rowEven: GdiUtils.RGBA(0, 0, 0, 25), rowOdd: GdiUtils.RGBA(0, 0, 0, 10), txtCol: fallbackTxt, dimColVal: fallbackDim };
            }
        } else {
            compositor.dynamicBg = null;
            const fallbackTxt = s?.colText || ((isHostDark || isArtBackdrop) ? GdiUtils.RGB(255, 255, 255) : GdiUtils.RGB(25, 25, 30));
            const fallbackDim = s?.colDim || ((isHostDark || isArtBackdrop) ? GdiUtils.RGBA(255, 255, 255, 130) : GdiUtils.RGBA(0, 0, 0, 130));
            this.dynRowCache = { stripeIdx: -1, rowEven: GdiUtils.RGBA(0, 0, 0, 25), rowOdd: GdiUtils.RGBA(0, 0, 0, 10), txtCol: fallbackTxt, dimColVal: fallbackDim };
        }
    }
}

class LayoutMetrics {
    rowH = GdiUtils.scale(32);
    headerH = GdiUtils.scale(32);

    viewX = 0;
    viewY = 0;
    viewW = 0;
    viewH = 0;
    viewRight = 0;
    viewBottom = 0;
    listTop = 0;
    listH = 0;

    rebuild(settings, themeManager) {
        const bL         = GdiUtils.scale(settings.borderLeft ?? settings.borderSize ?? 0);
        const bR         = GdiUtils.scale(settings.borderRight ?? settings.borderSize ?? 0);
        const bT         = GdiUtils.scale(settings.borderTop ?? settings.borderSize ?? 0);
        const bB         = GdiUtils.scale(settings.borderBottom ?? settings.borderSize ?? 0);
        const crtInset   = CrtOverlayEngine.getBezelInset(settings);
        const procInsets = ProceduralBezelEngine.getInsets(settings);
        const padL       = bL + GdiUtils.scale(settings.padLeft || 0)   + crtInset + procInsets.left;
        const padR       = bR + GdiUtils.scale(settings.padRight || 0)  + crtInset + procInsets.right;
        const padT       = bT + GdiUtils.scale(settings.padTop || 0)    + crtInset + procInsets.top;
        const padB       = bB + GdiUtils.scale(settings.padBottom || 0) + crtInset + procInsets.bottom;

        this.viewX = padL;
        this.viewY = padT;
        this.viewW = Math.max(10, window.Width - padL - padR);
        this.viewH = Math.max(10, window.Height - padT - padB);
        this.viewRight  = this.viewX + this.viewW;
        this.viewBottom = this.viewY + this.viewH;

        const rawRow = (ThemeManager.LAYOUTS[settings.layout] || ThemeManager.LAYOUTS[0]).row;
        let baseRow = GdiUtils.scale(rawRow);
        if (themeManager.SF?.fonts?.track) {
            baseRow = Math.max(baseRow, themeManager.SF.fonts.track.Height + GdiUtils.scale(6));
        }
        this.rowH = baseRow;
        this.headerH = baseRow;

        this.listTop = this.viewY + this.headerH;
        this.listH   = Math.max(0, this.viewH - this.headerH);
    }
}

// ============================================================================================
// PRE-BAKED TREE BRANCH ARROW & FOLDER SPRITE MANAGER (RAW BITMAP HARDWARE ACCELERATED)
// ============================================================================================
class TreeArrowSpriteManager {
    #sprites = {
        collapsed: { normal: null, playing: null },
        expanded:  { normal: null, playing: null }
    };
    #rawSprites = {
        collapsed: { normal: null, playing: null },
        expanded:  { normal: null, playing: null }
    };
    #width = GdiUtils.scale(20);
    #height = 0;
    #key = '';

    get width()  { return this.#width; }
    get height() { return this.#height; }

    getSprite(isCollapsed, isPlaying) {
        const branch = isCollapsed ? this.#sprites.collapsed : this.#sprites.expanded;
        return isPlaying ? (branch.playing || branch.normal) : branch.normal;
    }

    getRawSprite(isCollapsed, isPlaying) {
        const branch = isCollapsed ? this.#rawSprites.collapsed : this.#rawSprites.expanded;
        return isPlaying ? (branch.playing || branch.normal) : branch.normal;
    }

    invalidate() {
        this.dispose();
        this.#key = '';
    }

    rebuild(font, normalCol, playCol, rowH, style = 0) {
        if (!font || rowH <= 0) return;
        const isFolder = (style === 4);
        const h = Math.min(Math.ceil(rowH), Math.ceil(font.Height));
        const w = isFolder ? Math.max(GdiUtils.scale(22), Math.ceil(h * 1.25)) : GdiUtils.scale(20);
        if (w <= 0 || h <= 0) return;
        const dpi = GdiUtils.dpiScale;
        const key = `${w}|${h}|${normalCol}|${playCol}|${style}|${font.Name}|${font.Size}|${dpi}`;
        if (this.#key === key && this.#sprites.collapsed.normal) return;

        this.dispose();
        this.#key = key;
        this.#width = w;
        this.#height = h;

        const fn = (font.Name || '').toLowerCase();
        const isFontAwesome   = fn.includes('fontawesome');
        const isSegoeMDL2     = fn.includes('mdl2');
        const useVectorFolder = isFolder && !isFontAwesome && !isSegoeMDL2;

        let charCol = '\u25B6';
        let charExp = '\u25BC';
        let yShiftCol = 0;
        let yShiftExp = 0;

        switch (style) {
            case 1:
                charCol = '>';
                charExp = 'v';
                yShiftCol = -GdiUtils.scale(1);
                yShiftExp = -GdiUtils.scale(2);
                break;
            case 2:
                charCol = '\u203A';
                charExp = '\u2304';
                yShiftCol = -GdiUtils.scale(2);
                yShiftExp = 0;
                break;
            case 3:
                charCol = '+';
                charExp = '\u2212';
                yShiftCol = -GdiUtils.scale(1);
                yShiftExp = -GdiUtils.scale(1);
                break;
            case 4:
                if (isFontAwesome) {
                    charCol = '\uF07B'; // fa-folder (closed)
                    charExp = '\uF07C'; // fa-folder-open
                } else if (isSegoeMDL2) {
                    charCol = '\uE8B7'; // Folder (closed)
                    charExp = '\uE838'; // FolderOpen
                }
                yShiftCol = 0;
                yShiftExp = 0;
                break;
            case 0:
            default:
                charCol = '\u25B6';
                charExp = '\u25BC';
                yShiftCol = -GdiUtils.scale(1);
                yShiftExp = -GdiUtils.scale(1);
                break;
        }

        const SF_HCENTER = (((1) << 28) | ((0) << 24) | 0x1000);

        const bake = (char, col, yOffset = 0, isExp = false) => {
            let bmp = null, raw = null;
            try {
                bmp = gdi.CreateImage(w, h);
                if (!bmp) return { bmp: null, raw: null };
                const g = bmp.GetGraphics();
                if (!g) {
                    if (typeof bmp.Dispose === 'function') { try { bmp.Dispose(); } catch {} }
                    return { bmp: null, raw: null };
                }
                try {
                    g.SetSmoothingMode(2);
                    g.SetTextRenderingHint(4);
                    if (useVectorFolder) {
                        const padX = GdiUtils.scale(2);
                        const padY = Math.max(2, Math.floor((h - GdiUtils.scale(13)) / 2));
                        const fW = w - padX * 2;
                        const fH = Math.max(GdiUtils.scale(11), Math.min(h - padY * 2, GdiUtils.scale(14)));
                        const tabW = Math.round(fW * 0.42);
                        const tabH = Math.max(2, GdiUtils.scale(3));
                        g.FillSolidRect(padX, padY, tabW, tabH + 2, col);
                        if (isExp) {
                            g.DrawRect(padX, padY + tabH, fW - 1, fH - tabH - 1, 1, col);
                            const flap = [
                                padX - 1, padY + fH,
                                padX + 2, padY + tabH + 2,
                                padX + fW + 1, padY + tabH + 2,
                                padX + fW - 2, padY + fH
                            ];
                            GdiUtils.fillPolygon(g, GdiUtils.setAlpha(col, 200), 0, flap);
                            GdiUtils.drawPolygon(g, col, 1, flap);
                        } else {
                            g.FillSolidRect(padX, padY + tabH, fW, fH - tabH, GdiUtils.setAlpha(col, 215));
                            g.DrawRect(padX, padY + tabH, fW - 1, fH - tabH - 1, 1, col);
                        }
                    } else {
                        g.DrawString(char, font, col, 0, yOffset, w, h, SF_HCENTER);
                    }
                } finally {
                    try { g.SetSmoothingMode(0); } catch {}
                    try { bmp.ReleaseGraphics(g); } catch {}
                }
                if (typeof bmp.CreateRawBitmap === 'function') {
                    try { raw = bmp.CreateRawBitmap(); } catch {}
                }
                return { bmp, raw };
            } catch (e) {
                Debug.log('TreeArrowSpriteManager.bake', e);
                if (bmp && typeof bmp.Dispose === 'function') { try { bmp.Dispose(); } catch {} }
                return { bmp: null, raw: null };
            }
        };

        const cn = bake(charCol, normalCol, yShiftCol, false);
        const cp = bake(charCol, playCol,   yShiftCol, false);
        const en = bake(charExp, normalCol, yShiftExp, true);
        const ep = bake(charExp, playCol,   yShiftExp, true);

        this.#sprites.collapsed.normal     = cn.bmp;
        this.#rawSprites.collapsed.normal  = cn.raw;
        this.#sprites.collapsed.playing    = cp.bmp;
        this.#rawSprites.collapsed.playing = cp.raw;
        this.#sprites.expanded.normal      = en.bmp;
        this.#rawSprites.expanded.normal   = en.raw;
        this.#sprites.expanded.playing     = ep.bmp;
        this.#rawSprites.expanded.playing  = ep.raw;
    }

    dispose() {
        const free = bmp => { if (bmp && typeof bmp.Dispose === 'function') { try { bmp.Dispose(); } catch {} } };
        free(this.#rawSprites.collapsed.normal);
        free(this.#rawSprites.collapsed.playing);
        free(this.#rawSprites.expanded.normal);
        free(this.#rawSprites.expanded.playing);
        free(this.#sprites.collapsed.normal);
        free(this.#sprites.collapsed.playing);
        free(this.#sprites.expanded.normal);
        free(this.#sprites.expanded.playing);
        this.#rawSprites.collapsed.normal  = null;
        this.#rawSprites.collapsed.playing = null;
        this.#rawSprites.expanded.normal   = null;
        this.#rawSprites.expanded.playing  = null;
        this.#sprites.collapsed.normal     = null;
        this.#sprites.collapsed.playing    = null;
        this.#sprites.expanded.normal      = null;
        this.#sprites.expanded.playing     = null;
        this.#key = '';
    }
}

// ============================================================================================
// 11. VIRTUAL TREE ENGINE (RAW SPRITE-ACCELERATED & UNIFIED VERTICAL CENTERING)
// ============================================================================================
class VirtualTreeEngine {
    scroll = 0;
    cursor = -1;
    selectionAnchor = -1;
    selectedKeys = new Set();
    selectedIndices = new Set();
    selectedPath = '';
    selectedSubSong = -1;
    hoveredIndex = -1;
    isDraggingScrollBar = false;
    dragStartY = 0;
    dragStartScroll = 0;

    arrowSprites = new TreeArrowSpriteManager();

    maxScroll(flatCount, rowH, listH) {
        return Math.max(0, flatCount * rowH - Math.max(0, listH));
    }

    clamp(flatCount, rowH, listH) {
        this.scroll = GdiUtils.clamp(Math.round(this.scroll), 0, this.maxScroll(flatCount, rowH, listH));
    }

    rowFromY(y, rowH, listTop, listBot, flatCount) {
        if (y < listTop || y >= listBot || rowH <= 0) return -1;
        const idx = Math.floor((y - listTop + this.scroll) / rowH);
        return (idx >= 0 && idx < flatCount) ? idx : -1;
    }

    setCursor(idx, libraryStore) {
        this.cursor = idx;
        const node = libraryStore.flatNodes[idx];
        if (node?.type === LibraryStore.NODE_TYPE.TRACK) {
            this.selectedPath = node.data?.path || '';
            this.selectedSubSong = node.data?.subsong ?? -1;
        } else {
            this.selectedPath = '';
            this.selectedSubSong = -1;
        }
    }

    getNodeKey(node) {
        if (!node) return '';
        if (node.type === LibraryStore.NODE_TYPE.TRACK) {
            return node.data?.path ? `${node.data.path}|${node.data.subsong ?? 0}` : '';
        }
        return node.nodeKey || '';
    }

    clearSelection() {
        this.selectedIndices.clear();
        this.selectedKeys.clear();
        this.cursor = -1;
        this.selectionAnchor = -1;
        this.selectedPath = '';
        this.selectedSubSong = -1;
    }

    restoreSelection(libraryStore) {
        this.selectedIndices.clear();
        if (!this.selectedKeys.size) {
            this.remapCursorAfterLayout(libraryStore);
            return;
        }
        const keyMap = new Map();
        libraryStore.flatNodes.forEach((node, i) => {
            const k = this.getNodeKey(node);
            if (k && !keyMap.has(k)) keyMap.set(k, i);
        });
        for (const key of this.selectedKeys) {
            const idx = keyMap.get(key);
            if (idx !== undefined) this.selectedIndices.add(idx);
        }
        this.remapCursorAfterLayout(libraryStore);
    }

    remapCursorAfterLayout(libraryStore) {
        if (this.selectedPath) {
            const newIdx = libraryStore.flatNodes.findIndex(n =>
                n.type === LibraryStore.NODE_TYPE.TRACK &&
                n.data?.path === this.selectedPath &&
                (this.selectedSubSong < 0 || (n.data?.subsong ?? 0) === this.selectedSubSong)
            );
            this.cursor = newIdx;
        } else if (this.selectionAnchor >= 0) {
            this.cursor = Math.min(libraryStore.flatNodes.length - 1, Math.max(-1, this.cursor));
        }
    }

    ensureVisible(idx, layoutMetrics, flatCount) {
        const rowH = layoutMetrics.rowH;
        const viewH = layoutMetrics.listH;
        const top = idx * rowH;
        const bot = top + rowH;
        if (top < this.scroll) this.scroll = top;
        else if (bot > this.scroll + viewH) this.scroll = bot - viewH;
        this.clamp(flatCount, rowH, viewH);
    }

    draw(gr, libraryStore, themeManager, layoutMetrics, textMeasurer, settings, compositor) {
        const vx = layoutMetrics.viewX;
        const vw = layoutMetrics.viewW;
        const vRight = layoutMetrics.viewRight;
        const listTop = layoutMetrics.listTop;
        const listBot = layoutMetrics.viewBottom;
        const listH = layoutMetrics.listH;
        if (vw <= 0 || listH <= 0 || !themeManager.SF || layoutMetrics.rowH <= 0) return;

        const { s, fonts } = themeManager.SF;
        const isMono = themeManager.SF.isMono || {};
        const rowH = layoutMetrics.rowH;
        const nodes = libraryStore.flatNodes;
        const crtPal = CrtOverlayEngine.getPhosphor(settings);

        // Hoist DPI scales once per frame
        const s2  = GdiUtils.scale(2);
        const s3  = GdiUtils.scale(3);
        const s4  = GdiUtils.scale(4);
        const s6  = GdiUtils.scale(6);
        const s8  = GdiUtils.scale(8);
        const s14 = GdiUtils.scale(14);
        const s20 = GdiUtils.scale(20);
        const s24 = GdiUtils.scale(24);
        const s40 = GdiUtils.scale(40);
        const s48 = GdiUtils.scale(48);

        if (!nodes.length) {
            const msg = !fb.IsLibraryEnabled() ? 'Media library is not enabled'
                      : libraryStore.searchQuery ? `No results for "${libraryStore.searchQuery}"`
                      : 'Library is empty';
            if (fonts.track) {
                const vOffMsg = Math.max(0, Math.floor((listH - fonts.track.Height) / 2));
                gr.DrawString(msg, fonts.track, crtPal ? crtPal.dim : GdiUtils.RGBA(255,255,255,80), vx + s20, listTop + vOffMsg, Math.max(1, vw - s40), fonts.track.Height + s2, 0x1004);
            }
            return;
        }

        const firstIdx = Math.max(0, Math.floor(this.scroll / rowH));
        const lastIdx  = Math.min(nodes.length - 1, Math.ceil((this.scroll + listH) / rowH));

        let playCol = themeManager.getHighlightColor(settings, compositor);
        let playingTextCol = ThemeManager.PLAY_COLOURS[settings.playingTextColIdx] || GdiUtils.RGB(255, 255, 255);

        if (crtPal) {
            playCol        = crtPal.accent;
            playingTextCol = crtPal.playingText;
        }

        const plAlpha   = (settings.style === 3) ? 35 : (settings.style === 4) ? 30 : 40;
        const tintAlpha = libraryStore.isPaused ? Math.round(plAlpha * 0.5) : plAlpha;
        const playTint  = GdiUtils.RGBA((playCol >> 16) & 255, (playCol >> 8) & 255, playCol & 255, tintAlpha);

        const isTerm = Boolean(s.termLayout);

        let rowEven = GdiUtils.RGBA(0, 0, 0, 25), rowOdd = GdiUtils.RGBA(0, 0, 0, 10);
        if (isTerm) {
            rowEven = s.panelBg || GdiUtils.RGB(26,27,38);
            rowOdd = s.colRowStripe || GdiUtils.RGB(36,40,59);
        } else if (settings.style === 1 && compositor.domColours.length > 0) {
            rowEven = themeManager.dynRowCache.rowEven;
            rowOdd = themeManager.dynRowCache.rowOdd;
        }
        if (settings.useCustomStyleColors) {
            rowEven = settings.customStyleRow1Color;
            rowOdd = settings.customStyleRow2Color;
        }
        if (crtPal) {
            rowEven = crtPal.stripe1 || rowEven;
            rowOdd  = crtPal.stripe2 || rowOdd;
        }

        const useDynCols = settings.style === 1 && compositor.domColours.length > 0;
        let txtCol = settings.useAlbumFolderTextColor ? settings.albumFolderTextColor : (useDynCols ? themeManager.dynRowCache.txtCol : (s.colText || GdiUtils.RGB(255, 255, 255)));
        let trkCol = settings.useTrackTextColor ? settings.trackTextColor : (useDynCols ? themeManager.dynRowCache.txtCol : (s.colText || GdiUtils.RGB(255, 255, 255)));
        let dimCol = useDynCols ? themeManager.dynRowCache.dimColVal : (s.colDim || GdiUtils.RGBA(255,255,255,130));
        let numCol = useDynCols ? themeManager.dynRowCache.dimColVal : (s.colNum || GdiUtils.RGBA(255,255,255,70));

        if (crtPal) {
            txtCol = crtPal.text;
            trkCol = crtPal.text;
            dimCol = crtPal.dim;
            numCol = crtPal.num;
        }

        const rowLineCol = GdiUtils.RGBA(255, 255, 255, 12);
        const hovBg      = GdiUtils.RGBA(255, 255, 255, 20);
        const selBg      = crtPal ? GdiUtils.setAlpha(crtPal.accent, 60) : GdiUtils.RGBA(100, 120, 150, 80);

        const font = fonts.track;
        const smallFont = fonts.small;
        const arrowFont = fonts.arrow;

        if (arrowFont) {
            this.arrowSprites.rebuild(arrowFont, numCol, playCol, rowH, settings.arrowStyle || 0);
        }

        const SF_LEFT  = (((0) << 28) | ((0) << 24) | ((3) << 20) | 0x1000);
        const SF_RIGHT = (((2) << 28) | ((0) << 24) | ((3) << 20) | 0x1000);

        const optShift = (f, mono, isDigits = false) => {
            if (!f) return 0;
            return Math.round(f.Height * (mono ? 0.02 : (isDigits ? 0.08 : 0.04)));
        };

        const vOffTk    = font      ? Math.floor((rowH - font.Height) / 2) - optShift(font, isMono.track, false) : 0;
        const vOffSm    = smallFont ? Math.floor((rowH - smallFont.Height) / 2) - optShift(smallFont, isMono.small, true) : 0;
        const vOffArrow = arrowFont ? Math.floor((rowH - this.arrowSprites.height) / 2) : 0;

        const tkDrawH   = font      ? font.Height + s4 : rowH;
        const smDrawH   = smallFont ? smallFont.Height + s4 : rowH;
        const arrowW    = this.arrowSprites.width;
        const arrowH    = this.arrowSprites.height;
        const iconAdvance = Math.max(s24, arrowW + s4);
        const canAlphaBlend = typeof gr.GdiAlphaBlend === 'function';
        const playDir   = (libraryStore.playingFolderPath || '').toLowerCase().replace(/[\\/]+$/, '');

        const drawArrow = (collapsed, playing, x, yPos) => {
            const raw = this.arrowSprites.getRawSprite(collapsed, playing);
            if (raw && canAlphaBlend) {
                gr.GdiAlphaBlend(raw, x, yPos, arrowW, arrowH, 0, 0, arrowW, arrowH, 255);
            } else {
                const spr = this.arrowSprites.getSprite(collapsed, playing);
                if (spr) gr.DrawImage(spr, x, yPos, arrowW, arrowH, 0, 0, arrowW, arrowH);
            }
        };

        for (let i = firstIdx; i <= lastIdx; i++) {
            const node = nodes[i];
            const y = Math.floor(listTop + i * rowH - this.scroll);

            if (y + rowH <= listTop) continue;
            if (y >= listBot) break;

            const isSel = this.selectedIndices.has(i);
            const isHov = this.hoveredIndex === i;

            gr.FillSolidRect(vx, y, vw, rowH, i % 2 === 0 ? rowEven : rowOdd);
            if (s.rowLines && node.type !== LibraryStore.NODE_TYPE.TRACK) gr.FillSolidRect(vx, y + rowH - 1, vw, 1, rowLineCol);
            if (isHov) gr.FillSolidRect(vx, y, vw, rowH, hovBg);

            const indX = vx + node.depth * s14;

            if (node.type === LibraryStore.NODE_TYPE.FOLDER) {
                const fd = node.data;
                const nodeDir = (fd.folderPath || '').toLowerCase().replace(/[\\/]+$/, '');
                const playing = Boolean(playDir && nodeDir && (playDir === nodeDir || playDir.startsWith(`${nodeDir}\\`) || playDir.startsWith(`${nodeDir}/`)));
                if (playing) {
                    gr.FillSolidRect(vx, y, vw, rowH, playTint);
                    if (settings.showPlayingIndicator) {
                        gr.FillSolidRect(vx, y, s3, rowH, playCol);
                    }
                }
                const iconX = Math.max(vx, indX - s2);
                const textX = iconX + iconAdvance;

                drawArrow(node.collapsed, playing, iconX, y + vOffArrow);

                const cnt = (settings.showTrackCount && smallFont) ? fd.trackCount.toString() : '';
                const cntW = cnt ? Math.ceil(textMeasurer.get(cnt, smallFont)) + s4 : 0;
                if (font) CrtOverlayEngine.drawText(gr, fd.folderName, font, playing ? playingTextCol : txtCol, textX, y + vOffTk, Math.max(1, vRight - textX - cntW - s8), tkDrawH, SF_LEFT, settings, playing);
                if (cnt && smallFont) CrtOverlayEngine.drawText(gr, cnt, smallFont, dimCol, vRight - cntW - s6, y + vOffSm, cntW, smDrawH, SF_RIGHT, settings, false);

            } else if (node.type === LibraryStore.NODE_TYPE.ALBUM) {
                const alb = node.data;
                const playing = libraryStore.playingAlbumKey === alb.key;
                if (playing) {
                    gr.FillSolidRect(vx, y, vw, rowH, playTint);
                    if (settings.showPlayingIndicator) {
                        gr.FillSolidRect(vx, y, s3, rowH, playCol);
                    }
                }
                const iconX = indX + s4;
                const textX = iconX + iconAdvance;

                drawArrow(node.collapsed, playing, iconX, y + vOffArrow);

                const label = `${alb.year ? `[${alb.year.substring(0, 4)}] ` : ''}${alb.album}  \u2013  ${alb.albumArtist || alb.artist}`;
                const cnt = (settings.showTrackCount && smallFont) ? alb.tracks.length.toString() : '';
                const cntW = cnt ? Math.ceil(textMeasurer.get(cnt, smallFont)) + s4 : 0;
                if (font) CrtOverlayEngine.drawText(gr, label, font, playing ? playingTextCol : txtCol, textX, y + vOffTk, Math.max(1, vRight - textX - cntW - s8), tkDrawH, SF_LEFT, settings, playing);
                if (cnt && smallFont) CrtOverlayEngine.drawText(gr, cnt, smallFont, dimCol, vRight - cntW - s6, y + vOffSm, cntW, smDrawH, SF_RIGHT, settings, false);

            } else if (node.type === LibraryStore.NODE_TYPE.DISC) {
                const disc = node.data;
                const playing = libraryStore.playingDiscKeys.has(disc.key);
                if (playing) {
                    gr.FillSolidRect(vx, y, vw, rowH, playTint);
                    if (settings.showPlayingIndicator) {
                        gr.FillSolidRect(vx, y, s3, rowH, playCol);
                    }
                }
                const iconX = indX + s4;
                const textX = iconX + iconAdvance;

                drawArrow(node.collapsed, playing, iconX, y + vOffArrow);

                const cnt = (settings.showTrackCount && smallFont) ? disc.tracks.length.toString() : '';
                const cntW = cnt ? Math.ceil(textMeasurer.get(cnt, smallFont)) + s4 : 0;
                if (font) CrtOverlayEngine.drawText(gr, disc.label, font, playing ? playingTextCol : txtCol, textX, y + vOffTk, Math.max(1, vRight - textX - cntW - s8), tkDrawH, SF_LEFT, settings, playing);
                if (cnt && smallFont) CrtOverlayEngine.drawText(gr, cnt, smallFont, dimCol, vRight - cntW - s6, y + vOffSm, cntW, smDrawH, SF_RIGHT, settings, false);

            } else if (node.type === LibraryStore.NODE_TYPE.TRACK) {
                const trk = node.data;
                const playing = libraryStore.playingPath === trk.path && (libraryStore.playingSubSong < 0 || (trk.subsong ?? 0) === libraryStore.playingSubSong);
                if (playing) {
                    gr.FillSolidRect(vx, y, vw, rowH, playTint);
                    if (settings.showPlayingIndicator) {
                        gr.FillSolidRect(vx, y, s3, rowH, playCol);
                    }
                }
                const num = trk.tracknumber || '';
                const dur = (settings.showTrackLength && smallFont) ? (trk.duration || '') : '';
                const numW = (num && smallFont) ? Math.max(s20, Math.ceil(textMeasurer.get(num, smallFont)) + s8) : s20;
                const durW = (dur && smallFont) ? Math.max(s48, Math.ceil(textMeasurer.get(dur, smallFont)) + s8) : 0;

                const numX  = indX + s8;
                const textX = numX + numW;

                if (smallFont) CrtOverlayEngine.drawText(gr, num, smallFont, playing ? playCol : numCol, numX, y + vOffSm, numW, smDrawH, SF_LEFT, settings, false);
                if (font) CrtOverlayEngine.drawText(gr, trk.title, font, playing ? playingTextCol : trkCol, textX, y + vOffTk, Math.max(1, vRight - textX - durW - s8), tkDrawH, SF_LEFT, settings, playing);
                if (dur && smallFont) CrtOverlayEngine.drawText(gr, dur, smallFont, dimCol, vRight - durW - s8, y + vOffSm, durW, smDrawH, SF_RIGHT, settings, false);
            }

            if (isSel) gr.FillSolidRect(vx, y, vw, rowH, selBg);
        }
    }

    drawScrollbar(gr, flatCount, layoutMetrics, settings = null) {
        const totalH = flatCount * layoutMetrics.rowH;
        const viewH  = layoutMetrics.listH;
        if (totalH <= viewH || viewH <= 0) return;

        const crtPal = settings ? CrtOverlayEngine.getPhosphor(settings) : null;
        const thumbH = Math.max(GdiUtils.scale(20), Math.floor(viewH * viewH / totalH));
        const thumbY = layoutMetrics.listTop + Math.floor(this.scroll * (viewH - thumbH) / (totalH - viewH));
        const sbX = layoutMetrics.viewRight - GdiUtils.scale(6);
        gr.FillSolidRect(sbX, layoutMetrics.listTop, GdiUtils.scale(6), viewH, GdiUtils.RGBA(255, 255, 255, 8));
        gr.FillSolidRect(sbX, thumbY, GdiUtils.scale(6), thumbH, crtPal ? GdiUtils.setAlpha(crtPal.accent, 110) : GdiUtils.RGBA(255, 255, 255, 80));
    }

    dispose() {
        this.arrowSprites.dispose();
    }
}

// ============================================================================================
// 12. VIRTUAL KEY CODES & CURSOR CONSTANTS
// ============================================================================================
const VK_ESCAPE    = 0x1B;
const VK_RETURN    = 0x0D;
const VK_SHIFT     = 0x10;
const VK_CTRL      = 0x11;
const VK_CONTROL   = 0x11;
const VK_ALT       = 0x12;
const VK_DELETE    = 0x2E;
const VK_PAGE_UP   = 0x21;
const VK_PAGE_DOWN = 0x22;
const VK_END       = 0x23;
const VK_HOME      = 0x24;
const VK_LEFT      = 0x25;
const VK_UP        = 0x26;
const VK_RIGHT     = 0x27;
const VK_DOWN      = 0x28;

const IDC_ARROW    = 32512;
const IDC_HAND     = 32649;

// ============================================================================================
// 13. CONTEXT MENU & CONFIGURATION MANAGER (DECLARATIVE MENU BUILDER)
// ============================================================================================
class ContextMenuManager {
    #controller;

    constructor(controller) {
        this.#controller = controller;
    }

    show(x, y) {
        const c = this.#controller;
        if (c.lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return false;
        if (c.themeManager.activeSlider) {
            c.dismissActiveSlider();
        }

        const lm = c.layoutMetrics;
        const ri = (y >= lm.listTop && y < lm.viewBottom && x >= lm.viewX && x < lm.viewRight)
            ? c.virtualTree.rowFromY(y, lm.rowH, lm.listTop, lm.viewBottom, c.libraryStore.flatNodes.length)
            : -1;
        if (ri >= 0) {
            const node = c.libraryStore.flatNodes[ri];
            if (node) {
                if (!c.virtualTree.selectedIndices.has(ri)) {
                    c.virtualTree.clearSelection();
                    c.virtualTree.selectedIndices.add(ri);
                    c.virtualTree.selectedKeys.add(c.virtualTree.getNodeKey(node));
                    c.virtualTree.setCursor(ri, c.libraryStore);
                    c.virtualTree.selectionAnchor = ri;
                    c.updateGlobalSelection();
                    c.requestRepaint();
                }
                if (!fb.IsPlaying && node.data) {
                    const ref = c.artRefForNode(node);
                    if (ref.dir && ref.dir.toLowerCase() !== c.compositor.lastFolderPath.toLowerCase()) {
                        try { window.NotifyOthers('ArtFolder', ref.dir); } catch {}
                    }
                    if (ref.handle) {
                        c.loadArtworkForHandle(ref.handle, ref.dir);
                    }
                }
            }
        }

        const handles  = c.getSelectionHandles();
        const hasSel   = Boolean(handles?.Count);
        const selCount = c.virtualTree.selectedIndices.size;
        const total    = c.libraryStore.flatNodes.length;
        const s        = c.settings;
        const canBlur  = c.themeManager.needsBlurBg(s);
        const isDyn    = s.style === 0 || s.style === 1;
        const isShut   = () => c.lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN;

        const pickNormColor = (cur) => {
            const p = utils.ColourPicker(window.ID, cur);
            if (isShut() || typeof p !== 'number' || !Number.isFinite(p) || p === -1) return null;
            const col = (0xFF000000 | p) >>> 0;
            return (col !== (cur >>> 0)) ? col : null;
        };

        const topMenu = new MenuBuilder(null, 1);

        // 1. Native Foobar2000 Track Operations (ID range 5000+)
        let ctxMgr = null;
        if (hasSel) {
            try {
                ctxMgr = fb.CreateContextMenuManager();
                ctxMgr.InitContext(handles);
                const opsMenu = window.CreatePopupMenu();
                topMenu.registerRawMenu(opsMenu);
                ctxMgr.BuildMenu(opsMenu, 5000, -1);
                opsMenu.AppendTo(topMenu.raw, 0, 'Track Operations');
            } catch (e) {
                Debug.log('ContextMenuManager.BuildMenu', e);
            }
        } else {
            topMenu.addItem('Track Operations', null, { disabled: true });
        }

        // 2. Playback Queue
        topMenu.addSubMenu('Playback Queue', (queueMenu) => {
            queueMenu.addItem('Add to Playback Queue', () => {
                const hList = c.getSelectionHandles();
                if (hList) {
                    try { c.addToPlaybackQueue(hList); }
                    finally { if (typeof hList.Dispose === 'function') { try { hList.Dispose(); } catch {} } }
                }
            }, { disabled: !hasSel });
            queueMenu.addItem('Clear Playback Queue', () => {
                plman.FlushPlaybackQueue();
                try { window.NotifyOthers('PlaybackQueueSync', true); } catch {}
            });
        });

        // 3. Selection
        topMenu.addSubMenu(selCount > 0 ? `Selection (${selCount})` : 'Selection', (selMenu) => {
            selMenu.addItem('Create New Playlist from Selection...', () => {
                c.createPlaylistFromSelection();
            }, { disabled: !hasSel });

            selMenu.addItem('Add Selection to Current Playlist', () => {
                c.addSelectionToCurrentPlaylist();
            }, { disabled: !hasSel });

            selMenu.addSeparator();

            selMenu.addItem('Select All', () => {
                c.virtualTree.selectedIndices.clear();
                c.virtualTree.selectedKeys.clear();
                c.libraryStore.flatNodes.forEach((node, i) => {
                    c.virtualTree.selectedIndices.add(i);
                    c.virtualTree.selectedKeys.add(c.virtualTree.getNodeKey(node));
                });
                c.updateGlobalSelection();
                c.requestRepaint();
            }, { disabled: total === 0 });

            selMenu.addItem('Clear Selection', () => {
                c.virtualTree.clearSelection();
                c.updateGlobalSelection();
                try { window.NotifyOthers('OmniClearSelection', true); } catch {}
                c.requestRepaint();
            }, { disabled: !hasSel && selCount === 0 });
        });

        topMenu.addSeparator();

        // 4. View
        topMenu.addSubMenu('View', (viewMenu) => {
            const switchView = (mode) => {
                s.viewMode = mode;
                c.sm.setNow(SettingsManager.PROPERTY_KEYS.VIEW_MODE, s.viewMode);
                if (c.libraryStore.searchQuery) c.libraryStore.applyFilter(c.libraryStore.searchQuery, s.viewMode);
                else c.libraryStore.buildFlatNodes(s.viewMode);
                c.libraryStore.updatePlayingState(fb.GetNowPlaying());
                c.virtualTree.clearSelection();
                c.updateGlobalSelection();
                c.virtualTree.clamp(c.libraryStore.flatNodes.length, c.layoutMetrics.rowH, c.layoutMetrics.listH);
                c.rebuildLayout();
            };
            viewMenu.addItem('Album',  () => switchView(0), { radio: s.viewMode === 0 });
            viewMenu.addItem('Folder', () => switchView(1), { radio: s.viewMode === 1 });
            viewMenu.addSeparator();
            viewMenu.addItem('Show Track Count', () => {
                s.showTrackCount = !s.showTrackCount;
                c.sm.setNow(SettingsManager.PROPERTY_KEYS.SHOW_CNT, s.showTrackCount);
                c.saveStyleConfig(s.style);
                c.requestRepaint();
            }, { checked: s.showTrackCount });
            viewMenu.addItem('Show Track Length', () => {
                s.showTrackLength = !s.showTrackLength;
                c.sm.setNow(SettingsManager.PROPERTY_KEYS.SHOW_LEN, s.showTrackLength);
                c.requestRepaint();
            }, { checked: s.showTrackLength });
            viewMenu.addItem('Show Playing Indicator', () => {
                s.showPlayingIndicator = !s.showPlayingIndicator;
                c.sm.setNow(SettingsManager.PROPERTY_KEYS.SHOW_IND, s.showPlayingIndicator);
                c.requestRepaint();
            }, { checked: s.showPlayingIndicator });
        });

        // 5. Sort
        topMenu.addSubMenu('Sort', (sortMenu) => {
            const applySort = () => {
                c.libraryStore.sortAlbums(s.sortBy, s.sortOrder);
                c.libraryStore.sortFolders(s.sortOrder);
                if (c.libraryStore.searchQuery) c.libraryStore.applyFilter(c.libraryStore.searchQuery, s.viewMode);
                else c.libraryStore.buildFlatNodes(s.viewMode);
                c.virtualTree.restoreSelection(c.libraryStore);
                c.updateGlobalSelection();
                c.virtualTree.clamp(c.libraryStore.flatNodes.length, c.layoutMetrics.rowH, c.layoutMetrics.listH);
                c.requestRepaint();
            };
            LibraryStore.SORT_LABELS.forEach((l, i) => {
                sortMenu.addItem(l, () => {
                    s.sortBy = i;
                    c.sm.setNow(SettingsManager.PROPERTY_KEYS.SORTBY, s.sortBy);
                    applySort();
                }, { radio: s.sortBy === i });
            });
            sortMenu.addSeparator();
            sortMenu.addItem('Ascending', () => {
                s.sortOrder = 0;
                c.sm.setNow(SettingsManager.PROPERTY_KEYS.SORTORDER, 0);
                applySort();
            }, { radio: s.sortOrder === 0 });
            sortMenu.addItem('Descending', () => {
                s.sortOrder = 1;
                c.sm.setNow(SettingsManager.PROPERTY_KEYS.SORTORDER, 1);
                applySort();
            }, { radio: s.sortOrder === 1 });
            sortMenu.addSeparator();
            sortMenu.addItem('Sort by...', () => c.customSort());
            sortMenu.addItem('Randomize', () => c.randomizeOrder());
        });

        topMenu.addSeparator();

        // 6. Appearance
        topMenu.addSubMenu('Appearance', (appearMenu) => {
            appearMenu.addSubMenu('Style', (styleMenu) => {
                styleMenu.addItem('Sync Style Across Panels', () => {
                    s.syncStyle = !s.syncStyle;
                    c.sm.setNow('user.syncStyle', s.syncStyle);
                }, { checked: s.syncStyle });
                styleMenu.addItem('Sync Highlight Colour Across Panels', () => {
                    s.syncHighlight = !s.syncHighlight;
                    c.sm.setNow('user.syncHighlight', s.syncHighlight);
                }, { checked: s.syncHighlight });
                styleMenu.addItem('Sync CRT Mode Across Panels', () => {
                    s.syncCrt = !s.syncCrt;
                    c.sm.setNow('user.syncCrt', s.syncCrt);
                }, { checked: s.syncCrt });
                styleMenu.addSeparator();

                styleMenu.addSubMenu('Custom Style Colours', (customStyleMenu) => {
                    customStyleMenu.addItem('Use Custom Style Colours', () => {
                        s.useCustomStyleColors = !s.useCustomStyleColors;
                        c.sm.setNow('user.useCustomStyleColors', s.useCustomStyleColors);
                        c.compositor.invalidateComposite();
                        c.requestRepaint();
                    }, { checked: s.useCustomStyleColors });
                    customStyleMenu.addSeparator();

                    const styleColorKeys = [
                        ['Set Header Colour...',     'customStyleHeaderColor'],
                        ['Set Row 1 Colour...',      'customStyleRow1Color'],
                        ['Set Row 2 Colour...',      'customStyleRow2Color'],
                        ['Set Background Colour...', 'customStyleBackgroundColor']
                    ];
                    for (const [label, key] of styleColorKeys) {
                        customStyleMenu.addItem(label, () => {
                            const col = pickNormColor(s[key]);
                            if (col !== null) {
                                s[key] = col;
                                s.useCustomStyleColors = true;
                                c.sm.setNow(`user.${key}`, col);
                                c.sm.setNow('user.useCustomStyleColors', true);
                                c.compositor.invalidateComposite();
                                c.requestRepaint();
                            }
                        });
                    }
                    customStyleMenu.addSeparator();
                    customStyleMenu.addItem('Reset to Style Defaults', () => {
                        s.useCustomStyleColors = false;
                        s.customStyleHeaderColor     = GdiUtils.RGB(15, 15, 20);
                        s.customStyleRow1Color       = GdiUtils.RGB(28, 28, 34);
                        s.customStyleRow2Color       = GdiUtils.RGB(22, 22, 27);
                        s.customStyleBackgroundColor = GdiUtils.RGB(18, 18, 23);
                        c.sm.setNow('user.useCustomStyleColors', false);
                        c.sm.setNow('user.customStyleHeaderColor', s.customStyleHeaderColor);
                        c.sm.setNow('user.customStyleRow1Color', s.customStyleRow1Color);
                        c.sm.setNow('user.customStyleRow2Color', s.customStyleRow2Color);
                        c.sm.setNow('user.customStyleBackgroundColor', s.customStyleBackgroundColor);
                        c.compositor.invalidateComposite();
                        c.requestRepaint();
                    }, { disabled: !s.useCustomStyleColors });
                });

                styleMenu.addSeparator();
                const pickStyle = (i) => {
                    s.style = i;
                    c.sm.setNow(SettingsManager.PROPERTY_KEYS.STYLE, s.style);
                    c.loadStyleConfig(s.style);
                    c.applyStyle();
                    if (s.procBezelAccentSync) c.procBezel.invalidate();
                    if (!c.compositor.bg && (c.themeManager.needsBlurBg(s) || c.themeManager.needsColours(s))) {
                        c.compositor.lastArtKey = '';
                        if (fb.IsPlaying) {
                            const np = fb.GetNowPlaying();
                            if (np) c.loadArtworkForHandle(np);
                        } else {
                            c.restoreLastAlbum();
                        }
                    }
                    if (s.syncStyle) c.broadcastSharedTheme();
                    c.requestRepaint();
                };
                [0, 1, 2, 3, 4].forEach(i => {
                    if (i < ThemeManager.STYLES.length) styleMenu.addItem(ThemeManager.STYLES[i].name, () => pickStyle(i), { radio: s.style === i });
                });
                styleMenu.addSeparator();
                [5, 16, 17, 18, 19, 20, 21].forEach(i => {
                    if (i < ThemeManager.STYLES.length) styleMenu.addItem(ThemeManager.STYLES[i].name, () => pickStyle(i), { radio: s.style === i });
                });
                styleMenu.addSeparator();
                [6, 7, 8, 9, 10, 11, 12, 13, 14, 15].forEach(i => {
                    if (i < ThemeManager.STYLES.length) styleMenu.addItem(ThemeManager.STYLES[i].name, () => pickStyle(i), { radio: s.style === i });
                });
            });

            appearMenu.addSubMenu('Layout', (layoutMenu) => {
                ThemeManager.LAYOUTS.forEach((l, i) => {
                    layoutMenu.addItem(l.name, () => {
                        s.layout = i;
                        c.sm.setNow(SettingsManager.PROPERTY_KEYS.LAYOUT, s.layout);
                        c.saveStyleConfig(s.style);
                        c.rebuildLayout();
                        if (s.syncStyle) c.broadcastSharedTheme();
                        c.requestRepaint();
                    }, { radio: s.layout === i });
                });
            });

            appearMenu.addSubMenu('Branch Arrow / Folder Icon', (arrowMenu) => {
                const arrowItems = [
                    'Triangle  [ \u25B6 / \u25BC ]',
                    'Standard >  [ > / v ]',
                    'Chevron  [ \u203A / \u2304 ]',
                    'Plus / Minus  [ + / \u2212 ]',
                    'Folder  [ Closed / Open ]'
                ];
                arrowItems.forEach((lbl, i) => {
                    arrowMenu.addItem(lbl, () => {
                        s.arrowStyle = i;
                        c.sm.setNow(SettingsManager.PROPERTY_KEYS.ARROW_STYLE, s.arrowStyle);
                        c.virtualTree.arrowSprites.invalidate();
                        c.applyStyle();
                        c.rebuildLayout();
                    }, { radio: s.arrowStyle === i });
                });
            });

            appearMenu.addSeparator();

            appearMenu.addSubMenu('Colours', (coloursMenu) => {
                coloursMenu.addSubMenu('Highlight Colour', (hlColMenu) => {
                    const hlIdx = GdiUtils.clamp(s.playColIdx, 0, ThemeManager.PLAY_COLOURS.length - 1);
                    const dynBrightOverride = isDyn && c.compositor.brightColours.length > 0;
                    ThemeManager.PLAY_COLOUR_NAMES.forEach((name, i) => {
                        hlColMenu.addItem(`${name}${i === 0 ? '  (default)' : ''}`, () => {
                            s.playColIdx = i;
                            s.useCustomHighlightColor = false;
                            c.sm.setNow(SettingsManager.PROPERTY_KEYS.PLAY_COL, s.playColIdx);
                            c.sm.setNow('user.useCustomHighlightColor', false);
                            c.applyStyle();
                            if (s.procBezelAccentSync) c.procBezel.invalidate();
                            if (s.syncHighlight) c.broadcastSharedTheme();
                            c.requestRepaint();
                        }, { disabled: dynBrightOverride, radio: !dynBrightOverride && !s.useCustomHighlightColor && hlIdx === i });
                    });
                    hlColMenu.addSeparator();
                    hlColMenu.addItem('Custom Colour...', () => {
                        const col = pickNormColor(s.customHighlightColor);
                        if (col !== null) {
                            s.customHighlightColor = col;
                            s.useCustomHighlightColor = true;
                            c.sm.setNow('user.customHighlightColor', col);
                            c.sm.setNow('user.useCustomHighlightColor', true);
                            c.applyStyle();
                            if (s.procBezelAccentSync) c.procBezel.invalidate();
                            if (s.syncHighlight) c.broadcastSharedTheme();
                            c.requestRepaint();
                        }
                    }, { radio: s.useCustomHighlightColor });
                    hlColMenu.addSeparator();
                    hlColMenu.addItem(`Cycle  Alt+\u2191 / Alt+\u2193  [${s.playColIdx + 1}/${ThemeManager.PLAY_COLOURS.length}]`, () => {
                        c.cycleHighlight(1);
                    }, { disabled: dynBrightOverride });
                });

                coloursMenu.addSubMenu('Text Colours', (textColMenu) => {
                    textColMenu.addItem('Use Custom Album/Folder Text Colour', () => {
                        s.useAlbumFolderTextColor = !s.useAlbumFolderTextColor;
                        c.sm.setNow('user.useAlbumFolderTextColor', s.useAlbumFolderTextColor);
                        c.requestRepaint();
                    }, { checked: s.useAlbumFolderTextColor });
                    textColMenu.addItem('Set Album/Folder Text Colour...', () => {
                        const col = pickNormColor(s.albumFolderTextColor);
                        if (col !== null) {
                            s.albumFolderTextColor = col;
                            s.useAlbumFolderTextColor = true;
                            c.sm.setNow('user.albumFolderTextColor', col);
                            c.sm.setNow('user.useAlbumFolderTextColor', true);
                            c.requestRepaint();
                        }
                    });
                    textColMenu.addSeparator();
                    textColMenu.addItem('Use Custom Track Text Colour', () => {
                        s.useTrackTextColor = !s.useTrackTextColor;
                        c.sm.setNow('user.useTrackTextColor', s.useTrackTextColor);
                        c.requestRepaint();
                    }, { checked: s.useTrackTextColor });
                    textColMenu.addItem('Set Track Text Colour...', () => {
                        const col = pickNormColor(s.trackTextColor);
                        if (col !== null) {
                            s.trackTextColor = col;
                            s.useTrackTextColor = true;
                            c.sm.setNow('user.trackTextColor', col);
                            c.sm.setNow('user.useTrackTextColor', true);
                            c.requestRepaint();
                        }
                    });
                });

                if (isDyn) {
                    coloursMenu.addSubMenu('Dynamic Colors', (dynMenu) => {
                        if (s.style === 1) {
                            const darkLen   = c.compositor.darkColours.length;
                            const stripeLen = Math.min(10, c.compositor.domColours.length);
                            dynMenu.addItem(`Background  Alt+Shift+\u2190 / \u2192  [${s.domBgIdx + 1}/${Math.max(1, darkLen)}]`, () => {
                                if (darkLen > 1) {
                                    s.domBgIdx = (s.domBgIdx + 1) % darkLen;
                                    c.sm.setNow(SettingsManager.PROPERTY_KEYS.DOM_BG, s.domBgIdx);
                                    c.themeManager.updateDynamicPalette(s, c.compositor);
                                    c.compositor.invalidateComposite();
                                    if (s.syncStyle || s.syncHighlight) c.broadcastSharedTheme();
                                    c.showHUDNotification(`Dynamic Bg: ${s.domBgIdx + 1}/${darkLen}`);
                                }
                            }, { disabled: darkLen <= 1 });
                            dynMenu.addItem(`Row Stripe  Alt+Shift+\u2191 / \u2193  [${s.domStripeIdx + 1}/${Math.max(1, stripeLen)}]`, () => {
                                if (stripeLen > 1) {
                                    s.domStripeIdx = (s.domStripeIdx + 1) % stripeLen;
                                    c.sm.setNow(SettingsManager.PROPERTY_KEYS.DOM_STRIPE, s.domStripeIdx);
                                    c.themeManager.updateDynamicPalette(s, c.compositor);
                                    if (s.syncStyle || s.syncHighlight) c.broadcastSharedTheme();
                                    c.showHUDNotification(`Row Stripe: ${s.domStripeIdx + 1}/${stripeLen}`);
                                }
                            }, { disabled: stripeLen <= 1 });
                            dynMenu.addSeparator();
                        }
                        const brightLen = c.compositor.brightColours.length;
                        dynMenu.addItem(`Highlight   Alt+\u2191 / Alt+\u2193  [${s.domHlIdx + 1}/${Math.max(1, brightLen)}]`, () => {
                            if (brightLen > 1) {
                                s.domHlIdx = (s.domHlIdx + 1) % brightLen;
                                c.sm.setNow(SettingsManager.PROPERTY_KEYS.DOM_HL, s.domHlIdx);
                                c.themeManager.updateDynamicPalette(s, c.compositor);
                                c.sm.setNow(SettingsManager.PROPERTY_KEYS.SAVED_ACCENT, c.compositor.accent >>> 0);
                                if (s.procBezelAccentSync) c.procBezel.invalidate();
                                if (s.syncStyle || s.syncHighlight) c.broadcastSharedTheme();
                                c.showHUDNotification(`Highlight: ${s.domHlIdx + 1}/${brightLen}`);
                            }
                        }, { disabled: brightLen <= 1 });
                    });
                }
            });

            appearMenu.addSubMenu('Fonts', (fontsMenu) => {
                fontsMenu.addSubMenu('Font Family', (fontFamilyMenu) => {
                    const isCustomFontActive = s.fontFamily === s.customFont && Boolean(s.customFont);
                    ThemeManager.FONT_FAMILIES.forEach((f) => {
                        fontFamilyMenu.addItem(f, () => {
                            s.fontFamily = f;
                            c.sm.setNow(SettingsManager.PROPERTY_KEYS.FONT, s.fontFamily);
                            c.saveStyleConfig(s.style);
                            c.applyStyle();
                            c.rebuildLayout();
                        }, { radio: !isCustomFontActive && s.fontFamily === f });
                    });
                    fontFamilyMenu.addSeparator();
                    fontFamilyMenu.addItem(`Custom: ${s.customFont || 'none'}...`, () => {
                        const input = GdiUtils.prompt('Enter font name:', 'Custom Font', s.customFont || s.fontFamily);
                        if (isShut()) return;
                        if (input !== null && input.trim()) {
                            const resolved = GdiUtils.resolveInstalledFont(input.trim());
                            if (resolved) {
                                s.customFont = resolved;
                                s.fontFamily = s.customFont;
                                c.sm.setNow(SettingsManager.PROPERTY_KEYS.CUSTOM_FONT, s.customFont);
                                c.sm.setNow(SettingsManager.PROPERTY_KEYS.FONT, s.fontFamily);
                                c.saveStyleConfig(s.style);
                                c.applyStyle();
                                c.rebuildLayout();
                            } else {
                                fb.ShowPopupMessage(`Font "${input}" is not installed on this system.`, 'Custom Font');
                            }
                        }
                    }, { radio: isCustomFontActive });
                });

                fontsMenu.addSeparator();
                fontsMenu.addSubMenu('Font Size', (fontSzMenu) => {
                    const setSize = (px) => {
                        s.fontSizePx = px;
                        c.sm.setNow(SettingsManager.PROPERTY_KEYS.TRK_PX, px);
                        c.saveStyleConfig(s.style);
                        c.applyStyle();
                        c.rebuildLayout();
                    };
                    ThemeManager.FONT_SIZE_PX_OPTIONS.forEach((px) => {
                        fontSzMenu.addItem(`${px}px`, () => setSize(px), { radio: s.fontSizePx === px });
                    });
                    fontSzMenu.addItem('Custom...', () => {
                        const input = GdiUtils.prompt('Enter font size (8-120):', 'Font Size', String(s.fontSizePx));
                        if (isShut()) return;
                        if (input !== null) {
                            const trimmed = input.trim();
                            if (trimmed !== '') {
                                const n = Number(trimmed);
                                if (Number.isFinite(n)) {
                                    const v = Math.round(n);
                                    if (v >= 8 && v <= 120) setSize(v);
                                }
                            }
                        }
                    }, { radio: !ThemeManager.FONT_SIZE_PX_OPTIONS.includes(s.fontSizePx) });
                });
            });

            appearMenu.addSeparator();

            appearMenu.addSubMenu('Dynamic Background', (effectMenu) => {
                effectMenu.addItem('Adjust Background Blur\u2026', () => {
                    c.setActiveSlider('Blur');
                    c.compositor.invalidateComposite();
                    c.requestRepaint();
                }, { disabled: !canBlur });
                effectMenu.addItem(`Blur: ${s.blurRadius}  (reset to default)`, () => {
                    s.blurRadius = 220;
                    c.sm.setNow(SettingsManager.PROPERTY_KEYS.BLUR, s.blurRadius);
                    c.compositor.invalidate();
                    c.rebuildLayout();
                }, { disabled: !canBlur });
                effectMenu.addSeparator();
                effectMenu.addItem('Adjust Background Alpha\u2026', () => {
                    c.setActiveSlider('Alpha');
                    c.compositor.invalidateComposite();
                    c.requestRepaint();
                }, { disabled: !canBlur });
                effectMenu.addItem(`Alpha: ${s.bgAlpha}  (reset to default)`, () => {
                    s.bgAlpha = 8;
                    c.sm.setNow(SettingsManager.PROPERTY_KEYS.BG_ALPHA, s.bgAlpha);
                    c.compositor.invalidateComposite();
                    c.requestRepaint();
                }, { disabled: !canBlur });
            });

            appearMenu.addSubMenu('CRT Mode', (crtM) => {
                crtM.addItem('Enable CRT Mode\tCtrl+Shift+C', () => c.toggleCrtMode(), { checked: s.crtMode });
                crtM.addItem('Sync CRT Mode Across Panels', () => {
                    s.syncCrt = !s.syncCrt;
                    c.sm.setNow('user.syncCrt', s.syncCrt);
                }, { checked: s.syncCrt });
                crtM.addSeparator();
                crtM.addItem('Phosphor Bloom / RGB Fringe', () => {
                    s.crtGlow = !s.crtGlow;
                    c.sm.setNow('Omni.CrtGlow', s.crtGlow);
                    c.applyCrtChange(true, { layoutChanged: false, paletteChanged: false });
                }, { checked: s.crtGlow, disabled: !s.crtMode });
                crtM.addItem(`Adjust Phosphor Bloom... (${s.crtGlowLevel}%)`, () => {
                    if (!s.crtMode || !s.crtGlow) {
                        const wasOff = !s.crtMode;
                        s.crtMode = true;
                        s.crtGlow = true;
                        c.sm.setNow('Omni.CrtMode', true);
                        c.sm.setNow('Omni.CrtGlow', true);
                        c.applyCrtChange(true, { layoutChanged: wasOff, paletteChanged: wasOff });
                    }
                    c.setActiveSlider('CrtGlowLevel');
                });
                crtM.addItem('Top Glass Sheen', () => {
                    s.crtGlare = !s.crtGlare;
                    c.sm.setNow('Omni.CrtGlare', s.crtGlare);
                    c.applyCrtChange(true, { layoutChanged: false, paletteChanged: false });
                }, { checked: s.crtGlare, disabled: !s.crtMode });
                crtM.addSeparator();
                crtM.addSubMenu('Phosphor Profile', (phM) => {
                    CrtOverlayEngine.PHOSPHORS.forEach((p, i) => {
                        phM.addItem(p.name, () => {
                            const wasOff = !s.crtMode;
                            s.crtPhosphor = i;
                            s.crtMode = true;
                            c.sm.setNow('Omni.CrtPhosphor', i);
                            c.sm.setNow('Omni.CrtMode', true);
                            if (s.procBezelAccentSync) c.procBezel.invalidate();
                            c.applyCrtChange(true, { layoutChanged: wasOff, paletteChanged: true });
                        }, { radio: s.crtMode && s.crtPhosphor === i });
                    });
                });
                crtM.addSubMenu('Mask Type', (mkM) => {
                    CrtOverlayEngine.MASK_LABELS.forEach((lbl, i) => {
                        mkM.addItem(lbl, () => {
                            const wasOff = !s.crtMode;
                            s.crtMaskType = i;
                            s.crtMode = true;
                            c.sm.setNow('Omni.CrtMaskType', i);
                            c.sm.setNow('Omni.CrtMode', true);
                            c.applyCrtChange(true, { layoutChanged: wasOff, paletteChanged: wasOff });
                        }, { radio: s.crtMode && s.crtMaskType === i });
                    });
                });
                crtM.addSubMenu('Scanlines', (slM) => {
                    slM.addItem('Off', () => {
                        const wasOff = !s.crtMode;
                        s.crtScanlines = false;
                        s.crtMode = true;
                        c.sm.setNow('Omni.CrtScanlines', false);
                        c.sm.setNow('Omni.CrtMode', true);
                        c.applyCrtChange(true, { layoutChanged: wasOff, paletteChanged: wasOff });
                    }, { radio: s.crtMode && !s.crtScanlines });
                    slM.addSeparator();
                    CrtOverlayEngine.SCANLINE_LABELS.forEach((lbl, i) => {
                        slM.addItem(lbl, () => {
                            const wasOff = !s.crtMode;
                            s.crtScanlines = true;
                            s.crtScanlineLevel = i;
                            s.crtMode = true;
                            c.sm.setNow('Omni.CrtScanlines', true);
                            c.sm.setNow('Omni.CrtScanlineLevel', i);
                            c.sm.setNow('Omni.CrtMode', true);
                            c.applyCrtChange(true, { layoutChanged: wasOff, paletteChanged: wasOff });
                        }, { radio: s.crtMode && s.crtScanlines && s.crtScanlineLevel === i });
                    });
                });
                crtM.addSubMenu('CRT Bezel', (bzM) => {
                    CrtOverlayEngine.BEZEL_LABELS.forEach((lbl, i) => {
                        bzM.addItem(lbl, () => {
                            const wasOff = !s.crtMode;
                            s.crtBezel = i;
                            s.crtMode = true;
                            c.sm.setNow('Omni.CrtBezel', i);
                            c.sm.setNow('Omni.CrtMode', true);
                            c.applyCrtChange(true, { layoutChanged: true, paletteChanged: wasOff });
                        }, { radio: s.crtMode && s.crtBezel === i });
                    });
                    bzM.addSeparator();
                    bzM.addItem(`Adjust Bezel Size... (${s.crtBezelSize}px)`, () => {
                        if (!s.crtMode) {
                            s.crtMode = true;
                            c.sm.setNow('Omni.CrtMode', true);
                            c.applyCrtChange(true, { layoutChanged: true, paletteChanged: true });
                        }
                        c.setActiveSlider('CrtBezelSize');
                    }, { disabled: s.crtBezel < 2 });
                    bzM.addSeparator();
                    [6, 10, 16, 24].forEach((px) => {
                        bzM.addItem(`${px}px`, () => {
                            const wasOff = !s.crtMode;
                            s.crtBezelSize = px;
                            s.crtMode = true;
                            c.sm.setNow('Omni.CrtBezelSize', px);
                            c.sm.setNow('Omni.CrtMode', true);
                            c.applyCrtChange(true, { layoutChanged: true, paletteChanged: wasOff });
                        }, { radio: s.crtMode && s.crtBezel >= 2 && s.crtBezelSize === px, disabled: s.crtBezel < 2 });
                    });
                });
                crtM.addSubMenu('Screen Curvature', (cvM) => {
                    cvM.addItem(`Adjust Curvature... (${s.crtCurvature}%)`, () => {
                        if (!s.crtMode) {
                            s.crtMode = true;
                            c.sm.setNow('Omni.CrtMode', true);
                            c.applyCrtChange(true, { layoutChanged: true, paletteChanged: true });
                        }
                        c.setActiveSlider('CrtCurvature');
                    });
                    cvM.addSeparator();
                    [
                        ['0% (Flat)',      0],
                        ['25% (Subtle)',  25],
                        ['50% (Classic)', 50],
                        ['75% (Deep)',    75],
                        ['100% (Arcade)',100]
                    ].forEach(([lbl, pct]) => {
                        cvM.addItem(lbl, () => {
                            const wasOff = !s.crtMode;
                            s.crtCurvature = pct;
                            s.crtMode = true;
                            c.sm.setNow('Omni.CrtCurvature', pct);
                            c.sm.setNow('Omni.CrtMode', true);
                            c.applyCrtChange(true, { layoutChanged: wasOff, paletteChanged: wasOff });
                        }, { radio: s.crtMode && s.crtCurvature === pct });
                    });
                });
                crtM.addSubMenu('Vignette', (vgM) => {
                    CrtOverlayEngine.VIGNETTE_LABELS.forEach((lbl, i) => {
                        vgM.addItem(lbl, () => {
                            const wasOff = !s.crtMode;
                            s.crtVignette = i;
                            s.crtMode = true;
                            c.sm.setNow('Omni.CrtVignette', i);
                            c.sm.setNow('Omni.CrtMode', true);
                            c.applyCrtChange(true, { layoutChanged: wasOff, paletteChanged: wasOff });
                        }, { radio: s.crtMode && s.crtVignette === i });
                    });
                });
            });

            appearMenu.addSubMenu('Frame && Padding', (frameMenu) => {
                frameMenu.addSubMenu('Procedural Bezel', (procM) => {
                    ProceduralBezelEngine.PRESET_NAMES.forEach((name, i) => {
                        if (i === 1 || i === 5 || i === 10 || i === 14) procM.addSeparator();
                        procM.addItem(name, () => {
                            s.procBezelMode = i;
                            c.sm.setNow('Omni.ProcBezelMode', i);
                            c.procBezel.invalidate();
                            c.crtEngine.invalidate();
                            c.rebuildLayout();
                            if (s.syncStyle) c.broadcastSharedTheme();
                        }, { radio: s.procBezelMode === i });
                    });

                    procM.addSeparator();
                    procM.addSubMenu('Frame Colour', (fColM) => {
                        ProceduralBezelEngine.FRAME_COLORS.forEach((fc, i) => {
                            if (i === 1) fColM.addSeparator();
                            fColM.addItem(fc.name, () => {
                                s.procBezelColorMode = i;
                                c.sm.setNow('Omni.ProcBezelColorMode', i);
                                c.procBezel.invalidate();
                                if (s.syncStyle) c.broadcastSharedTheme();
                                c.requestRepaint();
                            }, { radio: s.procBezelColorMode === i });
                        });
                        fColM.addSeparator();
                        fColM.addItem('Custom Frame Colour...', () => {
                            const col = pickNormColor(s.procBezelFrameColor);
                            if (col !== null) {
                                s.procBezelFrameColor = col;
                                s.procBezelColorMode = ProceduralBezelEngine.FRAME_COLORS.length;
                                c.sm.setNow('Omni.ProcBezelFrameColor', col);
                                c.sm.setNow('Omni.ProcBezelColorMode', s.procBezelColorMode);
                                c.procBezel.invalidate();
                                if (s.syncStyle) c.broadcastSharedTheme();
                                c.requestRepaint();
                            }
                        }, { radio: s.procBezelColorMode === ProceduralBezelEngine.FRAME_COLORS.length });
                    }, s.procBezelMode === 0);

                    procM.addSubMenu('Accent / Pinstripe Colour', (aColM) => {
                        aColM.addItem('Sync with Active Highlight / CRT', () => {
                            s.procBezelAccentSync = !s.procBezelAccentSync;
                            c.sm.setNow('Omni.ProcBezelAccentSync', s.procBezelAccentSync);
                            c.procBezel.invalidate();
                            if (s.syncStyle) c.broadcastSharedTheme();
                            c.requestRepaint();
                        }, { checked: s.procBezelAccentSync });
                        aColM.addSeparator();
                        ProceduralBezelEngine.ACCENT_COLORS.forEach((ac) => {
                            aColM.addItem(ac.name, () => {
                                s.procBezelColor = ac.color;
                                s.procBezelAccentSync = false;
                                c.sm.setNow('Omni.ProcBezelColor', ac.color);
                                c.sm.setNow('Omni.ProcBezelAccentSync', false);
                                c.procBezel.invalidate();
                                if (s.syncStyle) c.broadcastSharedTheme();
                                c.requestRepaint();
                            }, { radio: !s.procBezelAccentSync && (s.procBezelColor >>> 0) === (ac.color >>> 0), disabled: s.procBezelAccentSync });
                        });
                        aColM.addSeparator();
                        const isCustomProcAccent = !s.procBezelAccentSync &&
                            !ProceduralBezelEngine.ACCENT_COLORS.some(ac => (ac.color >>> 0) === (s.procBezelColor >>> 0));
                        aColM.addItem('Custom Accent Colour...', () => {
                            const col = pickNormColor(s.procBezelColor);
                            if (col !== null) {
                                s.procBezelColor = col;
                                s.procBezelAccentSync = false;
                                c.sm.setNow('Omni.ProcBezelColor', col);
                                c.sm.setNow('Omni.ProcBezelAccentSync', false);
                                c.procBezel.invalidate();
                                if (s.syncStyle) c.broadcastSharedTheme();
                                c.requestRepaint();
                            }
                        }, { radio: isCustomProcAccent, disabled: s.procBezelAccentSync });
                    }, s.procBezelMode === 0);

                    procM.addSeparator();
                    procM.addItem('Uniform Colour (No Specular)', () => {
                        s.procBezelUniform = !s.procBezelUniform;
                        c.sm.setNow('Omni.ProcBezelUniform', s.procBezelUniform);
                        c.procBezel.invalidate();
                        if (s.syncStyle) c.broadcastSharedTheme();
                        c.requestRepaint();
                    }, { checked: s.procBezelUniform, disabled: s.procBezelMode === 0 });
                    procM.addItem(`Frame Thickness... (${s.procBezelSize}px)`, () => c.setActiveSlider('ProcBezelSize'), { disabled: s.procBezelMode === 0 });
                });

                frameMenu.addSubMenu('Bezel / Overlay', (bezelM) => {
                    const bezelNames = c.bezelEngine.listBezelNames();
                    const curClean = c.bezelEngine.stripExt(c.bezelEngine.fileName).toLowerCase();
                    const bezelActive = Boolean(c.bezelEngine.enabled && curClean);
                    const selIdx = bezelActive
                        ? bezelNames.findIndex(n => n.toLowerCase() === curClean)
                        : -1;
                    const onLoad = () => c.requestRepaint();

                    bezelM.addItem('Enable Bezel Frame', () => {
                        c.bezelEngine.enabled = !c.bezelEngine.enabled;
                        if (c.bezelEngine.enabled && !c.bezelEngine.fileName && bezelNames.length > 0) {
                            c.bezelEngine.fileName = bezelNames[0];
                        }
                        c.bezelEngine.loadBezel(c.imgLoader, onLoad, isShut);
                        c.saveBezelConfig();
                        c.requestRepaint();
                    }, { checked: bezelActive });
                    bezelM.addSeparator();

                    bezelM.addItem('None (No Bezel)', () => {
                        c.bezelEngine.enabled = false;
                        c.bezelEngine.fileName = '';
                        c.bezelEngine.loadBezel(c.imgLoader, onLoad, isShut);
                        c.saveBezelConfig();
                        c.requestRepaint();
                    }, { radio: !bezelActive });

                    bezelNames.forEach((name, bi) => {
                        const shortName = name.length > 42 ? `...${name.substring(name.length - 39)}` : name;
                        bezelM.addItem(shortName, () => {
                            c.bezelEngine.enabled = true;
                            c.bezelEngine.fileName = name;
                            c.bezelEngine.loadBezel(c.imgLoader, onLoad, isShut);
                            c.saveBezelConfig();
                            c.requestRepaint();
                        }, { radio: selIdx === bi });
                    });

                    bezelM.addSeparator();
                    bezelM.addItem('Set Bezel Folder...', () => {
                        const f = GdiUtils.prompt('Enter folder path containing bezel/overlay images:', 'Set Bezel Folder', c.bezelEngine.folder);
                        if (isShut()) return;
                        if (f) {
                            const cleaned = GdiUtils.sanitizePath(f);
                            const resolved = c.bezelEngine.resolveFolder(cleaned);
                            if (resolved && utils.IsDirectory(resolved)) {
                                c.bezelEngine.folder = cleaned;
                                c.bezelEngine.invalidateCache();
                                c.bezelEngine.loadBezel(c.imgLoader, onLoad, isShut);
                                c.saveBezelConfig();
                                c.requestRepaint();
                            }
                        }
                    });
                    bezelM.addItem('Reload Bezel List', () => {
                        c.bezelEngine.invalidateCache();
                        c.bezelEngine.loadBezel(c.imgLoader, onLoad, isShut);
                        c.requestRepaint();
                    });
                });

                frameMenu.addSubMenu('Border', (borderM) => {
                    borderM.addItem(`Set Border Size (All)... (${s.borderSize}px)`, () => c.setActiveSlider('BorderSize'));
                    borderM.addSeparator();
                    borderM.addItem(`Left Border... (${s.borderLeft}px)`,     () => c.setActiveSlider('BorderLeft'));
                    borderM.addItem(`Right Border... (${s.borderRight}px)`,    () => c.setActiveSlider('BorderRight'));
                    borderM.addItem(`Top Border... (${s.borderTop}px)`,        () => c.setActiveSlider('BorderTop'));
                    borderM.addItem(`Bottom Border... (${s.borderBottom}px)`,  () => c.setActiveSlider('BorderBottom'));
                    borderM.addSeparator();
                    borderM.addItem('Change Border Color...', () => {
                        const col = pickNormColor(s.borderColor);
                        if (col !== null) {
                            s.borderColor = col;
                            c.sm.setNow(SettingsManager.PROPERTY_KEYS.BORDER_COL, col);
                            c.requestRepaint();
                        }
                    });
                });

                frameMenu.addSubMenu('Padding', (padM) => {
                    padM.addItem(`Left Padding... (${s.padLeft}px)`,     () => c.setActiveSlider('PadLeft'));
                    padM.addItem(`Right Padding... (${s.padRight}px)`,   () => c.setActiveSlider('PadRight'));
                    padM.addItem(`Top Padding... (${s.padTop}px)`,       () => c.setActiveSlider('PadTop'));
                    padM.addItem(`Bottom Padding... (${s.padBottom}px)`, () => c.setActiveSlider('PadBottom'));
                });
            });
        });

        // 7. Presets
        topMenu.addSubMenu('Presets', (presetMenu) => {
            presetMenu.addSubMenu('Load', (loadPresetM) => {
                for (let i = 1; i <= 3; i++) loadPresetM.addItem(`Preset ${i}`, () => c.loadPreset(i - 1));
            });
            presetMenu.addSubMenu('Save', (savePresetM) => {
                for (let i = 1; i <= 3; i++) savePresetM.addItem(`Preset ${i}`, () => c.savePreset(i - 1));
            });
        });

        topMenu.addSeparator();

        // 8. Artwork
        topMenu.addSubMenu('Artwork', (artMenu) => {
            const refreshArt = () => {
                c.scanner.clearCaches();
                c.compositor.lastArtKey = '';
                if (fb.IsPlaying) {
                    const np = fb.GetNowPlaying();
                    if (np) c.loadArtworkForHandle(np);
                } else {
                    c.restoreLastAlbum();
                }
            };

            const activePicturePath = c.compositor.lastArtPath;
            const canViewPicture = Boolean(
                typeof fb.ShowPictureViewer === 'function' &&
                activePicturePath &&
                c.scanner.isImageFilePath(activePicturePath) &&
                utils.IsFile(activePicturePath)
            );
            artMenu.addItem('Open Artwork in Picture Viewer...', () => {
                if (canViewPicture) {
                    try { fb.ShowPictureViewer(activePicturePath); } catch {}
                }
            }, { disabled: !canViewPicture });
            artMenu.addSeparator();

            artMenu.addItem('Reload Artwork', () => {
                c.scanner.clearCaches();
                c.compositor.clearArtwork();
                if (fb.IsPlaying) {
                    const np = fb.GetNowPlaying();
                    if (np) c.loadArtworkForHandle(np);
                } else {
                    c.restoreLastAlbum();
                }
                c.showHUDNotification('Artwork Reloaded');
            });
            artMenu.addSeparator();
            artMenu.addItem('Add Custom Folder Path...', () => {
                const f = GdiUtils.prompt('Enter folder path for artwork search:', 'Add Custom Artwork Folder', '');
                if (isShut()) return;
                if (f) {
                    const cleaned = GdiUtils.sanitizePath(f);
                    const resolved = c.resolveProfileFolder(cleaned);
                    if (resolved && utils.IsDirectory(resolved)) {
                        c.customFolders.push(cleaned);
                        c.saveCustomFolders();
                        refreshArt();
                    }
                }
            });
            artMenu.addSubMenu('Folder Match Depth', (depthM) => {
                [1, 2, 3, 4].forEach(d => {
                    depthM.addItem(`${d} Sub-folder${d > 1 ? 's' : ''} Deep`, () => {
                        c.customFolderDepth = d;
                        window.SetProperty('Library.CustomFolderDepth', c.customFolderDepth);
                        refreshArt();
                    }, { radio: c.customFolderDepth === d });
                });
            });

            if (c.customFolders.length > 0) {
                artMenu.addSeparator();
                c.customFolders.forEach((f, i) => {
                    const shortName = f.length > 45 ? `...${f.substring(f.length - 42)}` : f;
                    artMenu.addItem(`Remove: ${shortName}`, () => {
                        c.customFolders.splice(i, 1);
                        c.saveCustomFolders();
                        refreshArt();
                    });
                });
                artMenu.addSeparator();
                artMenu.addItem('Clear All Custom Folders', () => {
                    c.customFolders = [];
                    c.saveCustomFolders();
                    refreshArt();
                });
            }
        });

        // 9. Maintenance
        topMenu.addSubMenu('Maintenance', (maintMenu) => {
            maintMenu.addItem('Diagnostic Logging', () => {
                Debug.enabled = !Debug.enabled;
                c.showHUDNotification(`Debug Logging: ${Debug.enabled ? 'ON' : 'OFF'}`);
            }, { checked: Debug.enabled });
            maintMenu.addSeparator();
            maintMenu.addItem('Reset Visual Settings to Defaults', () => c.resetVisualSettings());
            maintMenu.addItem('Factory Reset (All Settings)...', () => c.factoryReset());
        });

        let idx = 0;
        try {
            idx = topMenu.track(x, y);
            if (isShut()) return true;
            if (idx >= 5000 && ctxMgr) {
                try { ctxMgr.ExecuteByID(idx - 5000); } catch (e) {
                    Debug.log('ContextMenuManager.ExecuteByID', e);
                }
            }
        } finally {
            if (ctxMgr && typeof ctxMgr.Dispose === 'function') { try { ctxMgr.Dispose(); } catch {} }
            if (handles && typeof handles.Dispose === 'function') { try { handles.Dispose(); } catch {} }
        }

        return true;
    }
}

// ============================================================================================
// 14. MAIN LIBRARY OMNI CONTROLLER
// ============================================================================================
class LibraryOmniController {
    static LIFECYCLE = { BOOT: 0, INIT: 1, LIVE: 2, SHUTDOWN: 3 };

    static #createDefaultPresets() {
        return [
            { name:'Preset 1', layout:0, style:0, showTrackCount:true, showTrackLength:true, showPlayingIndicator:true, fontFamily:'Segoe UI Semibold', fontSizePx:20, sortBy:1, sortOrder:0, viewMode:0, blurRadius:180, bgAlpha:150 },
            { name:'Preset 2', layout:1, style:6, showTrackCount:true, showTrackLength:true, showPlayingIndicator:true, fontFamily:'Segoe UI Semibold', fontSizePx:20, sortBy:1, sortOrder:0, viewMode:0, blurRadius:180, bgAlpha:150 },
            { name:'Preset 3', layout:2, style:8, showTrackCount:true, showTrackLength:true, showPlayingIndicator:true, fontFamily:'Consolas',          fontSizePx:20, sortBy:1, sortOrder:0, viewMode:1, blurRadius:180, bgAlpha:150 }
        ];
    }

    #lifecycle = LibraryOmniController.LIFECYCLE.BOOT;
    #wasHidden = false;
    #lastSizeW = 0;
    #lastSizeH = 0;
    #pendingDpiChange = false;
    #initTimer = null;
    #repaintTimer = null;
    #rebuildTimer = null;
    #artLoadTimer = null;
    #artFollowTimer = null;
    #blinkTimer = null;
    #blinkWasHidden = false;
    #searchDebounceTimer = null;
    #hudNotifyTimer = null;
    #hudNotifyText = '';
    #sendPlaylistTimer = null;

    #artSearchToken = 0;
    #expectedAsyncToken = 0;
    #expectedAsyncRawPath = '';
    #libSelGuid = '';

    #imgLoader = new AsyncImageLoader();

    searchFocused = false;
    blinkVisible = true;

    lmbDown = false;
    lmbDownX = 0;
    lmbDownY = 0;
    lmbOnContent = false;
    lmbUsedShift = false;
    dragActive = false;
    dragRow = -1;
    pressRow = -1;

    customFolders = [];
    customFolderDepth = 2;
    selectionHolder = null;

    get lifecycle() {
        return this.#lifecycle;
    }

    get imgLoader() {
        return this.#imgLoader;
    }

    settings = SettingsSchema.defaults();
    presets = LibraryOmniController.#createDefaultPresets();
    styleConfigs = [];

    constructor() {
        this.sm = new SettingsManager();
        this.fontRegistry = new FontRegistry(120);
        this.textMeasurer = new TextMeasurementService(2000);
        this.compositor = new LayerCompositor();
        this.scanner = new DiscoveryScanner();
        this.libraryStore = new LibraryStore();
        this.themeManager = new ThemeManager();
        this.layoutMetrics = new LayoutMetrics();
        this.virtualTree = new VirtualTreeEngine();
        this.contextMenu = new ContextMenuManager(this);

        this.crtEngine = new CrtOverlayEngine();
        this.procBezel = new ProceduralBezelEngine();

        this.bezelEngine = new BezelOverlayEngine(
            this.sm.get('Library.BezelFolder', 'profile\\skins\\overlay'),
            this.sm.get('Library.BezelEnabled', false),
            this.sm.get('Library.BezelFile', '')
        );

        try {
            this.selectionHolder = fb.AcquireUiSelectionHolder();
        } catch (e) {
            Debug.log('LibraryOmniController.AcquireUiSelectionHolder', e);
        }

        this.#loadSettings();
        this.#loadCustomFolders();
        this.#loadPresets();
    }

    resolveProfileFolder(pathStr) {
        const clean = GdiUtils.sanitizePath(pathStr);
        if (!clean) return '';
        if (/^profile(?:[\\\/]|$)/i.test(clean)) {
            const sub = clean.replace(/^profile[\\\/]?/i, '').replace(/\//g, '\\');
            return GdiUtils.sanitizePath(`${GdiUtils.getProfilePath()}${sub}`);
        }
        return clean;
    }

    #isPlaylistWriteLocked(plIdx) {
        if (plIdx < 0) return true;
        try {
            if (typeof plman.IsAutoPlaylist === 'function' && plman.IsAutoPlaylist(plIdx)) return true;
            if (typeof plman.GetPlaylistLockedActions === 'function') {
                const actions = plman.GetPlaylistLockedActions(plIdx);
                if (Array.isArray(actions) && (actions.includes('AddItems') || actions.includes('RemoveItems'))) return true;
            }
            if (typeof plman.IsPlaylistLocked === 'function' && plman.IsPlaylistLocked(plIdx)) return true;
        } catch {}
        return false;
    }

    #loadSettings() {
        const sm = this.sm;
        const K = SettingsManager.PROPERTY_KEYS;
        this.settings = SettingsSchema.loadProperties(sm);

        this.compositor.lastFolderPath = String(sm.get(K.SAVED_FOLDER, '') || sm.get(K.LAST_FOLDER, ''));
        const savedAccent = sm.get(K.SAVED_ACCENT, 0);
        if (savedAccent && (savedAccent >>> 0) !== 0) {
            this.compositor.accent = savedAccent >>> 0;
        }
    }

    #loadCustomFolders() {
        try {
            const raw = window.GetProperty('Library.CustomFolders', '[]');
            const parsed = JSON.parse(raw);
            this.customFolders = Array.isArray(parsed)
                ? parsed.map(GdiUtils.sanitizePath).filter(p => p && utils.IsDirectory(this.resolveProfileFolder(p)))
                : [];
        } catch (e) {
            Debug.log('LibraryOmniController.loadCustomFolders', e);
            this.customFolders = [];
        }
        this.customFolderDepth = GdiUtils.clamp(window.GetProperty('Library.CustomFolderDepth', 2), 1, 4);
    }

    saveCustomFolders() {
        window.SetProperty('Library.CustomFolders', JSON.stringify(this.customFolders));
    }

    saveBezelConfig() {
        window.SetProperty('Library.BezelFolder', this.bezelEngine.folder);
        window.SetProperty('Library.BezelEnabled', this.bezelEngine.enabled);
        window.SetProperty('Library.BezelFile', this.bezelEngine.fileName);
    }

    #loadPresets() {
        this.presets = LibraryOmniController.#createDefaultPresets();
        for (let i = 0; i < 3; i++) {
            const raw = this.sm.get(`Library.Preset.${i + 1}`, null);
            if (raw) {
                try {
                    const p = JSON.parse(raw);
                    if (p && typeof p === 'object') this.presets[i] = p;
                } catch (e) {
                    Debug.log('LibraryOmniController.loadPresets', e);
                }
            }
        }
    }

    savePreset(idx) {
        if (idx < 0 || idx >= this.presets.length) return;
        const clonedStyles = this.styleConfigs.map(st => (st && typeof st === 'object') ? { ...st } : null);
        this.presets[idx] = {
            name: `Preset ${idx + 1}`,
            ...this.settings,
            styles: clonedStyles
        };
        this.sm.setNow(`Library.Preset.${idx + 1}`, JSON.stringify(this.presets[idx]));
        fb.ShowPopupMessage(`Saved to Preset ${idx + 1}`, 'Library Preset');
    }

    loadPreset(idx) {
        if (idx < 0 || idx >= this.presets.length) return;
        const p = this.presets[idx];
        if (!p) return;
        const cl = (v, lo, hi, def) => {
            if (typeof v === 'boolean' || (typeof v === 'string' && v.trim() === '')) return def;
            const n = Number(v);
            return Number.isFinite(n) ? GdiUtils.clamp(Math.trunc(n), lo, hi) : def;
        };

        this.settings = SettingsSchema.sanitize(p, this.settings);

        if (p.styles && Array.isArray(p.styles)) {
            p.styles.forEach((ps, i) => {
                if (i < ThemeManager.STYLES.length && ps && typeof ps === 'object') {
                    this.styleConfigs[i] = Object.assign(this.styleConfigs[i] || {}, {
                        fontFamily: typeof ps.fontFamily === 'string' && ps.fontFamily.trim() ? ps.fontFamily.trim() : 'Segoe UI Semibold',
                        fontSizePx: ps.fontSizePx !== undefined ? cl(ps.fontSizePx, 8, 120, 20) : 20,
                        layout:     ps.layout !== undefined ? cl(ps.layout, 0, ThemeManager.LAYOUTS.length - 1, 1) : 1,
                        showTrackCount: ps.showTrackCount !== undefined ? Boolean(ps.showTrackCount) : true
                    });
                    this.sm.setNow(`Library.StyleCfg.${i}`, JSON.stringify(this.styleConfigs[i]));
                }
            });
        }

        this.#saveAllSettings();
        this.virtualTree.arrowSprites.invalidate();
        this.crtEngine.invalidate();
        this.procBezel.invalidate();
        this.applyStyle();
        this.compositor.invalidate();
        if (this.settings.syncStyle || this.settings.syncHighlight || this.settings.syncCrt) this.broadcastSharedTheme();
        this.libraryStore.sortAlbums(this.settings.sortBy, this.settings.sortOrder);
        this.libraryStore.sortFolders(this.settings.sortOrder);
        if (this.libraryStore.searchQuery) this.libraryStore.applyFilter(this.libraryStore.searchQuery, this.settings.viewMode);
        else this.libraryStore.buildFlatNodes(this.settings.viewMode);
        this.libraryStore.updatePlayingState(fb.GetNowPlaying());
        this.virtualTree.restoreSelection(this.libraryStore);
        this.updateGlobalSelection();
        this.virtualTree.clamp(this.libraryStore.flatNodes.length, this.layoutMetrics.rowH, this.layoutMetrics.listH);
        this.rebuildLayout();
    }

    #saveAllSettings() {
        SettingsSchema.saveProperties(this.sm, this.settings);
        this.sm.setNow('user.playingTextColIdx', this.settings.playingTextColIdx);
    }

    saveStyleConfig(idx) {
        this.styleConfigs[idx] = {
            fontFamily: this.settings.fontFamily,
            fontSizePx: this.settings.fontSizePx,
            layout: this.settings.layout,
            showTrackCount: this.settings.showTrackCount
        };
        this.sm.setNow(`Library.StyleCfg.${idx}`, JSON.stringify(this.styleConfigs[idx]));
    }

    loadStyleConfig(idx) {
        let c = this.styleConfigs[idx];
        if (!c) {
            const raw = this.sm.get(`Library.StyleCfg.${idx}`, null);
            if (raw) {
                try {
                    c = JSON.parse(raw);
                    if (!c || typeof c !== 'object') c = null;
                } catch (e) {
                    Debug.log('LibraryOmniController.loadStyleConfig', e);
                    c = null;
                }
            }
            this.styleConfigs[idx] = c;
        }
        const st = ThemeManager.STYLES[idx] || {};
        if (!c) {
            this.settings.fontFamily = st.fontFamily || 'Segoe UI Semibold';
            this.settings.fontSizePx = st.fontSizePx || 20;
            this.sm.setNow(SettingsManager.PROPERTY_KEYS.FONT, this.settings.fontFamily);
            this.sm.setNow(SettingsManager.PROPERTY_KEYS.TRK_PX, this.settings.fontSizePx);
            return;
        }
        if (typeof c.fontFamily === 'string' && c.fontFamily.trim().length > 0) {
            this.settings.fontFamily = c.fontFamily.trim();
            this.sm.setNow(SettingsManager.PROPERTY_KEYS.FONT, this.settings.fontFamily);
        }
        if (c.fontSizePx !== undefined) {
            this.settings.fontSizePx = GdiUtils.clamp(Number(c.fontSizePx) || 20, 8, 120);
            this.sm.setNow(SettingsManager.PROPERTY_KEYS.TRK_PX, this.settings.fontSizePx);
        }
        if (c.layout !== undefined) {
            this.settings.layout = GdiUtils.clamp(Number(c.layout) || 0, 0, ThemeManager.LAYOUTS.length - 1);
            this.sm.setNow(SettingsManager.PROPERTY_KEYS.LAYOUT, this.settings.layout);
        }
        if (c.showTrackCount !== undefined) {
            this.settings.showTrackCount = Boolean(c.showTrackCount);
            this.sm.setNow(SettingsManager.PROPERTY_KEYS.SHOW_CNT, this.settings.showTrackCount);
        }
    }

    init() {
        this.#lifecycle = LibraryOmniController.LIFECYCLE.INIT;
        this.#lastSizeW = window.Width;
        this.#lastSizeH = window.Height;
        this.bezelEngine.loadBezel(this.#imgLoader, () => this.requestRepaint(), () => this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN);
        this.loadStyleConfig(this.settings.style);
        this.applyStyle();
        this.rebuildLayout();

        this.#initTimer = window.SetTimeout(() => {
            this.#initTimer = null;
            if (this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;
            this.libraryStore.rebuild(this.settings);
            this.#lifecycle = LibraryOmniController.LIFECYCLE.LIVE;

            if (fb.IsPlaying) {
                this.onPlaybackNewTrack(fb.GetNowPlaying());
            } else {
                this.restoreLastAlbum();
            }
            this.rebuildLayout();
        }, 10);
    }

    handleDpiChange() {
        Debug.log('Controller.handleDpiChange', `New DPI scale: ${GdiUtils.dpiScale.toFixed(2)}`);
        ThemeManager.clearFontCache();
        this.fontRegistry.clear(true);
        this.textMeasurer.clear();
        this.virtualTree.arrowSprites.invalidate();
        this.crtEngine.invalidate();
        this.procBezel.invalidate();
        this.applyStyle();
        this.rebuildLayout();
        this.compositor.invalidate();
        if (this.themeManager.needsBlurBg(this.settings) && window.Width > 0 && window.Height > 0) {
            this.compositor.buildBlur(window.Width, window.Height, this.settings.blurRadius);
        }
        this.requestRepaint();
    }

    updateGlobalSelection() {
        if (!this.selectionHolder) return;
        const handles = this.getSelectionHandles();
        if (handles && handles.Count > 0) {
            this.selectionHolder.SetSelection(handles);
            if (typeof handles.Dispose === 'function') { try { handles.Dispose(); } catch {} }
        } else {
            const empty = fb.CreateHandleList();
            this.selectionHolder.SetSelection(empty);
            if (typeof empty.Dispose === 'function') { try { empty.Dispose(); } catch {} }
        }
    }

    #resolveLibrarySelectionPlaylist() {
        let plIdx = -1;
        if (this.#libSelGuid && typeof plman.FindByGUID === 'function') {
            const gp = plman.FindByGUID(this.#libSelGuid);
            if (gp >= 0 && gp < plman.PlaylistCount && !this.#isPlaylistWriteLocked(gp)) plIdx = gp;
        }
        if (plIdx < 0) {
            const fp1 = plman.FindPlaylist('Library Selection');
            if (fp1 >= 0 && fp1 < plman.PlaylistCount && !this.#isPlaylistWriteLocked(fp1)) plIdx = fp1;
        }
        if (plIdx < 0) {
            const fp2 = plman.FindPlaylist('Library Viewer Selection');
            if (fp2 >= 0 && fp2 < plman.PlaylistCount && !this.#isPlaylistWriteLocked(fp2)) plIdx = fp2;
        }
        if (plIdx < 0) {
            plIdx = plman.CreatePlaylist(plman.PlaylistCount, 'Library Selection');
        }
        if (plIdx >= 0 && plIdx < plman.PlaylistCount && typeof plman.GetGUID === 'function') {
            try { this.#libSelGuid = plman.GetGUID(plIdx) || ''; } catch {}
        }
        return plIdx;
    }

    sendSelectionToPlaylist(debounceMs = 0) {
        if (this.#sendPlaylistTimer) {
            window.ClearTimeout(this.#sendPlaylistTimer);
            this.#sendPlaylistTimer = null;
        }

        if (fb.IsPlaying || this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;

        const run = () => {
            if (fb.IsPlaying || this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;

            const handles = this.getSelectionHandles();
            if (!handles || handles.Count === 0) {
                if (handles && typeof handles.Dispose === 'function') { try { handles.Dispose(); } catch {} }
                return;
            }

            try {
                const plIdx = this.#resolveLibrarySelectionPlaylist();
                if (plIdx < 0 || this.#isPlaylistWriteLocked(plIdx)) return;

                if (plman.ActivePlaylist !== plIdx) {
                    plman.ActivePlaylist = plIdx;
                }

                try {
                    window.NotifyOthers('JSSmoothBrowser->JSSmoothPlaylist:avoid_on_playlist_items_removed_callbacks_on_sendItemToPlaylist', true);
                } catch (e) {
                    Debug.log('sendSelectionToPlaylist.notify', e);
                }

                plman.ClearPlaylist(plIdx);
                plman.InsertPlaylistItems(plIdx, 0, handles, false);
                plman.ClearPlaylistSelection(plIdx);

                if (handles.Count === 1) {
                    plman.SetPlaylistSelectionSingle(plIdx, 0, true);
                }
                plman.SetPlaylistFocusItem(plIdx, 0);
            } catch (e) {
                Debug.log('sendSelectionToPlaylist.run', e);
            } finally {
                if (typeof handles.Dispose === 'function') { try { handles.Dispose(); } catch {} }
            }
        };

        if (debounceMs > 0) {
            this.#sendPlaylistTimer = window.SetTimeout(() => {
                this.#sendPlaylistTimer = null;
                run();
            }, debounceMs);
        } else {
            run();
        }
    }

    requestRepaint() {
        if (this.#repaintTimer || this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN ||
            !window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
        this.#repaintTimer = window.SetTimeout(() => {
            this.#repaintTimer = null;
            if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.SHUTDOWN &&
                window.IsVisible && window.Width > 0 && window.Height > 0) {
                window.Repaint();
            }
        }, 16);
    }

    markDataDirty(delay = 250) {
        if (this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;
        if (this.#rebuildTimer) window.ClearTimeout(this.#rebuildTimer);
        this.#rebuildTimer = window.SetTimeout(() => {
            this.#rebuildTimer = null;
            if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.SHUTDOWN) {
                this.libraryStore.rebuild(this.settings);
                this.virtualTree.restoreSelection(this.libraryStore);
                this.updateGlobalSelection();
                if (!this.compositor.bg && (this.themeManager.needsBlurBg(this.settings) || this.themeManager.needsColours(this.settings)) && !fb.IsPlaying) {
                    this.restoreLastAlbum();
                }
                this.rebuildLayout();
            }
        }, delay);
    }

    applyStyle() {
        this.themeManager.applyStyle(this.settings, this.fontRegistry, this.textMeasurer, this.compositor);
        this.rebuildLayout();
    }

    rebuildLayout() {
        this.layoutMetrics.rebuild(this.settings, this.themeManager);
        this.virtualTree.clamp(this.libraryStore.flatNodes.length, this.layoutMetrics.rowH, this.layoutMetrics.listH);
        if (this.settings.crtMode) {
            const procInsets = ProceduralBezelEngine.getInsets(this.settings);
            const crtB = CrtOverlayEngine.getCrtBounds(this.settings, procInsets);
            this.crtEngine.rebuildLayer(crtB.w, crtB.h, this.settings);
        }
        if (this.bezelEngine.enabled) {
            this.bezelEngine.rebuildLayer(window.Width, window.Height);
        }
        this.requestRepaint();
    }

    #getSliderMeta(target) {
        switch (target) {
            case 'Blur':          return { key: 'blurRadius',    prop: SettingsManager.PROPERTY_KEYS.BLUR,        label: 'BLUR',            min: 0, max: 240, unit: '',   step: 8, fineStep: 1,   kind: 'blur' };
            case 'Alpha':         return { key: 'bgAlpha',       prop: SettingsManager.PROPERTY_KEYS.BG_ALPHA,    label: 'ALPHA',           min: 0, max: 255, unit: '',   step: 8, fineStep: 1,   kind: 'alpha' };
            case 'CrtBezelSize':  return { key: 'crtBezelSize',  prop: 'Omni.CrtBezelSize',                       label: 'CRT Bezel Size',  min: 4, max: 40,  unit: 'px', step: 1, coarseStep: 4, kind: 'crtGeom' };
            case 'CrtCurvature':  return { key: 'crtCurvature',  prop: 'Omni.CrtCurvature',                       label: 'CRT Curvature',   min: 0, max: 100, unit: '%',  step: 5, fineStep: 1,   kind: 'crtGeom' };
            case 'CrtGlowLevel':  return { key: 'crtGlowLevel',  prop: 'Omni.CrtGlowLevel',                       label: 'Phosphor Bloom',  min: 0, max: 100, unit: '%',  step: 5, fineStep: 1,   kind: 'crtGeom' };
            case 'ProcBezelSize': return { key: 'procBezelSize', prop: 'Omni.ProcBezelSize',                      label: 'Bezel Thickness', min: 4, max: 40,  unit: 'px', step: 1, coarseStep: 4, kind: 'procGeom' };
            case 'BorderSize':    return { key: 'borderSize',    prop: SettingsManager.PROPERTY_KEYS.BORDER_SIZE,   label: 'Border Size',     min: 0, max: 200, unit: 'px', step: 1, coarseStep: 5, kind: 'geom' };
            case 'BorderLeft':    return { key: 'borderLeft',    prop: SettingsManager.PROPERTY_KEYS.BORDER_LEFT,   label: 'Left Border',     min: 0, max: 200, unit: 'px', step: 1, coarseStep: 5, kind: 'geom' };
            case 'BorderRight':   return { key: 'borderRight',   prop: SettingsManager.PROPERTY_KEYS.BORDER_RIGHT,  label: 'Right Border',    min: 0, max: 200, unit: 'px', step: 1, coarseStep: 5, kind: 'geom' };
            case 'BorderTop':     return { key: 'borderTop',     prop: SettingsManager.PROPERTY_KEYS.BORDER_TOP,    label: 'Top Border',      min: 0, max: 200, unit: 'px', step: 1, coarseStep: 5, kind: 'geom' };
            case 'BorderBottom':  return { key: 'borderBottom',  prop: SettingsManager.PROPERTY_KEYS.BORDER_BOTTOM, label: 'Bottom Border',   min: 0, max: 200, unit: 'px', step: 1, coarseStep: 5, kind: 'geom' };
            case 'PadLeft':       return { key: 'padLeft',       prop: SettingsManager.PROPERTY_KEYS.PAD_LEFT,    label: 'Left Padding',    min: 0, max: 200, unit: 'px', step: 1, coarseStep: 5, kind: 'geom' };
            case 'PadRight':      return { key: 'padRight',      prop: SettingsManager.PROPERTY_KEYS.PAD_RIGHT,   label: 'Right Padding',   min: 0, max: 200, unit: 'px', step: 1, coarseStep: 5, kind: 'geom' };
            case 'PadTop':        return { key: 'padTop',        prop: SettingsManager.PROPERTY_KEYS.PAD_TOP,     label: 'Top Padding',     min: 0, max: 200, unit: 'px', step: 1, coarseStep: 5, kind: 'geom' };
            case 'PadBottom':     return { key: 'padBottom',     prop: SettingsManager.PROPERTY_KEYS.PAD_BOTTOM,  label: 'Bottom Padding',  min: 0, max: 200, unit: 'px', step: 1, coarseStep: 5, kind: 'geom' };
            default:              return null;
        }
    }

    setActiveSlider(target) {
        if (this.themeManager.activeSlider === target) return;
        this.setSearchFocus(false);
        this.themeManager.activeSlider = target;
        this.requestRepaint();
    }

    dismissActiveSlider() {
        const cur = this.themeManager.activeSlider;
        if (!cur) return false;
        const meta = this.#getSliderMeta(cur);
        this.themeManager.activeSlider = null;
        if (meta) {
            this.sm.setNow(meta.prop, this.settings[meta.key]);
            if (cur === 'BorderSize') {
                this.sm.setNow(SettingsManager.PROPERTY_KEYS.BORDER_LEFT, this.settings.borderLeft);
                this.sm.setNow(SettingsManager.PROPERTY_KEYS.BORDER_RIGHT, this.settings.borderRight);
                this.sm.setNow(SettingsManager.PROPERTY_KEYS.BORDER_TOP, this.settings.borderTop);
                this.sm.setNow(SettingsManager.PROPERTY_KEYS.BORDER_BOTTOM, this.settings.borderBottom);
            }
            if (meta.kind === 'blur' || meta.kind === 'alpha') {
                this.compositor.invalidateComposite();
            } else if (meta.kind === 'crtGeom' && this.settings.syncCrt) {
                this.broadcastSharedTheme();
            } else if (meta.kind === 'procGeom' && this.settings.syncStyle) {
                this.broadcastSharedTheme();
            }
        }
        this.requestRepaint();
        return true;
    }

    #adjustActiveSlider(direction) {
        const cur = this.themeManager.activeSlider;
        const meta = this.#getSliderMeta(cur);
        if (!meta) return false;
        const shift = utils.IsKeyPressed(VK_SHIFT);
        const mag = meta.fineStep !== undefined
            ? (shift ? meta.fineStep : meta.step)
            : (shift ? meta.coarseStep : meta.step);
        const next = GdiUtils.clamp(this.settings[meta.key] + direction * mag, meta.min, meta.max);
        if (next === this.settings[meta.key]) return true;

        this.settings[meta.key] = next;
        this.sm.set(meta.prop, next);

        if (cur === 'BorderSize') {
            this.settings.borderLeft = next;
            this.settings.borderRight = next;
            this.settings.borderTop = next;
            this.settings.borderBottom = next;
            this.sm.set(SettingsManager.PROPERTY_KEYS.BORDER_LEFT, next);
            this.sm.set(SettingsManager.PROPERTY_KEYS.BORDER_RIGHT, next);
            this.sm.set(SettingsManager.PROPERTY_KEYS.BORDER_TOP, next);
            this.sm.set(SettingsManager.PROPERTY_KEYS.BORDER_BOTTOM, next);
        }

        if (meta.kind === 'blur') {
            this.compositor.invalidate();
            this.requestRepaint();
        } else if (meta.kind === 'alpha') {
            this.compositor.invalidateComposite();
            this.requestRepaint();
        } else if (meta.kind === 'geom') {
            this.rebuildLayout();
        } else if (meta.kind === 'crtGeom') {
            this.crtEngine.invalidate();
            this.rebuildLayout();
            if (this.settings.syncCrt) this.broadcastSharedTheme();
        } else if (meta.kind === 'procGeom') {
            this.procBezel.invalidate();
            this.crtEngine.invalidate();
            this.rebuildLayout();
            if (this.settings.syncStyle) this.broadcastSharedTheme();
        }
        return true;
    }

    #resolveProcBezelAccent() {
        if (this.settings.procBezelAccentSync) {
            const crtPal = CrtOverlayEngine.getPhosphor(this.settings);
            if (crtPal) return crtPal.accent;
            return this.themeManager.getHighlightColor(this.settings, this.compositor);
        }
        return this.settings.procBezelColor;
    }

    showHUDNotification(text) {
        this.#hudNotifyText = text;
        if (this.#hudNotifyTimer) window.ClearTimeout(this.#hudNotifyTimer);
        this.#hudNotifyTimer = window.SetTimeout(() => {
            this.#hudNotifyText = '';
            this.#hudNotifyTimer = null;
            this.requestRepaint();
        }, 1500);
        this.requestRepaint();
    }

    toggleCrtMode() {
        this.settings.crtMode = !this.settings.crtMode;
        this.sm.setNow('Omni.CrtMode', this.settings.crtMode);
        this.applyCrtChange(true, { layoutChanged: true, paletteChanged: true });
        this.showHUDNotification(`CRT Mode: ${this.settings.crtMode ? 'ON' : 'OFF'}`);
    }

    applyCrtChange(broadcast = true, { layoutChanged = true, paletteChanged = true } = {}) {
        this.crtEngine.invalidate();
        if (layoutChanged || (paletteChanged && this.settings.procBezelAccentSync)) {
            this.procBezel.invalidate();
        }
        if (paletteChanged) {
            this.compositor.invalidateComposite();
            this.applyStyle();
        } else if (layoutChanged) {
            this.rebuildLayout();
        }
        if (broadcast && this.settings.syncCrt) this.broadcastSharedTheme();
        this.requestRepaint();
    }

    cycleProcBezel(direction) {
        const names = ProceduralBezelEngine.PRESET_NAMES;
        const count = names.length;
        const currentIdx = GdiUtils.clamp(this.settings.procBezelMode | 0, 0, count - 1);
        const nextIdx = (currentIdx + direction + count) % count;

        this.settings.procBezelMode = nextIdx;
        this.sm.setNow('Omni.ProcBezelMode', nextIdx);
        this.procBezel.invalidate();
        this.crtEngine.invalidate();
        this.rebuildLayout();
        if (this.settings.syncStyle) this.broadcastSharedTheme();
        this.showHUDNotification(`Proc Bezel: ${names[nextIdx]}`);
    }

    cycleProcBezelFrameColor(direction) {
        const colors = ProceduralBezelEngine.FRAME_COLORS;
        const count = colors.length;
        const cur = this.settings.procBezelColorMode | 0;
        const nextIdx = cur >= count
            ? (direction > 0 ? 0 : count - 1)
            : (cur + direction + count) % count;

        this.settings.procBezelColorMode = nextIdx;
        this.sm.setNow('Omni.ProcBezelColorMode', nextIdx);
        this.procBezel.invalidate();
        if (this.settings.syncStyle) this.broadcastSharedTheme();
        const label = colors[nextIdx].name;
        this.showHUDNotification(this.settings.procBezelMode === 0 ? `Frame Colour: ${label} (Bezel Off)` : `Frame Colour: ${label}`);
    }

    cycleBezel(direction) {
        const chosen = this.bezelEngine.cycle(
            direction,
            this.#imgLoader,
            () => this.requestRepaint(),
            () => this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN
        );
        this.saveBezelConfig();
        this.showHUDNotification(`Bezel: ${chosen}`);
    }

    cycleStyle(direction) {
        const count = ThemeManager.STYLES.length;
        this.settings.style = (this.settings.style + direction + count) % count;
        this.sm.setNow(SettingsManager.PROPERTY_KEYS.STYLE, this.settings.style);
        this.loadStyleConfig(this.settings.style);
        this.applyStyle();
        if (this.settings.procBezelAccentSync) this.procBezel.invalidate();
        if (!this.compositor.bg && (this.themeManager.needsBlurBg(this.settings) || this.themeManager.needsColours(this.settings))) {
            this.compositor.lastArtKey = '';
            if (fb.IsPlaying) {
                const np = fb.GetNowPlaying();
                if (np) this.loadArtworkForHandle(np);
            } else {
                this.restoreLastAlbum();
            }
        }
        if (this.settings.syncStyle) this.broadcastSharedTheme();
        this.showHUDNotification(`Style: ${ThemeManager.STYLES[this.settings.style].name}`);
    }

    cycleHighlight(direction) {
        const isDyn = this.settings.style === 0 || this.settings.style === 1;
        const dir = direction;

        if (isDyn && this.compositor.brightColours.length > 0) {
            const blen = this.compositor.brightColours.length;
            if (this.settings.useCustomHighlightColor) {
                this.settings.useCustomHighlightColor = false;
                this.sm.setNow('user.useCustomHighlightColor', false);
            } else if (blen > 1) {
                this.settings.domHlIdx = (this.settings.domHlIdx + dir + blen) % blen;
                this.sm.setNow(SettingsManager.PROPERTY_KEYS.DOM_HL, this.settings.domHlIdx);
            }
            this.themeManager.updateDynamicPalette(this.settings, this.compositor);
            this.sm.setNow(SettingsManager.PROPERTY_KEYS.SAVED_ACCENT, this.compositor.accent >>> 0);
            this.compositor.invalidateComposite();
            this.showHUDNotification(`Highlight: ${this.settings.domHlIdx + 1}/${blen}`);
        } else {
            this.settings.playColIdx = (this.settings.playColIdx + dir + ThemeManager.PLAY_COLOURS.length) % ThemeManager.PLAY_COLOURS.length;
            this.settings.useCustomHighlightColor = false;
            this.sm.setNow(SettingsManager.PROPERTY_KEYS.PLAY_COL, this.settings.playColIdx);
            this.sm.setNow('user.useCustomHighlightColor', false);
            this.themeManager.updateDynamicPalette(this.settings, this.compositor);
            this.applyStyle();
            this.compositor.invalidateComposite();
            this.showHUDNotification(`Highlight: ${ThemeManager.PLAY_COLOUR_NAMES[this.settings.playColIdx]}`);
        }
        if (this.settings.procBezelAccentSync) this.procBezel.invalidate();
        if (this.settings.syncHighlight) this.broadcastSharedTheme();
        this.requestRepaint();
    }

    broadcastSharedTheme() {
        try {
            const payload = {};
            if (this.settings.syncStyle) {
                payload.style               = this.settings.style;
                payload.layout              = this.settings.layout;
                payload.procBezelMode       = this.settings.procBezelMode | 0;
                payload.procBezelSize       = this.settings.procBezelSize | 0;
                payload.procBezelColor      = this.settings.procBezelColor >>> 0;
                payload.procBezelColorMode  = this.settings.procBezelColorMode | 0;
                payload.procBezelFrameColor = this.settings.procBezelFrameColor >>> 0;
                payload.procBezelAccentSync = Boolean(this.settings.procBezelAccentSync);
                payload.procBezelUniform    = Boolean(this.settings.procBezelUniform);
            }
            if (this.settings.syncCrt) {
                payload.crtMode             = Boolean(this.settings.crtMode);
                payload.crtPhosphor         = this.settings.crtPhosphor | 0;
                payload.crtScanlines        = Boolean(this.settings.crtScanlines);
                payload.crtScanlineLevel    = this.settings.crtScanlineLevel | 0;
                payload.crtMaskType         = this.settings.crtMaskType | 0;
                payload.crtBezel            = this.settings.crtBezel | 0;
                payload.crtBezelSize        = this.settings.crtBezelSize | 0;
                payload.crtCurvature        = this.settings.crtCurvature | 0;
                payload.crtVignette         = this.settings.crtVignette | 0;
                payload.crtGlare            = Boolean(this.settings.crtGlare);
                payload.crtGlow             = Boolean(this.settings.crtGlow);
                payload.crtGlowLevel        = this.settings.crtGlowLevel | 0;
            }
            if (this.settings.syncHighlight) {
                payload.playColIdx              = this.settings.playColIdx;
                payload.playingTextColIdx       = this.settings.playingTextColIdx;
                payload.domHlIdx                = this.settings.domHlIdx | 0;
                payload.domBgIdx                = this.settings.domBgIdx | 0;
                payload.domStripeIdx            = this.settings.domStripeIdx | 0;
                payload.useCustomHighlightColor = Boolean(this.settings.useCustomHighlightColor);
                payload.customHighlightColor    = this.settings.customHighlightColor >>> 0;
            }
            if (Object.keys(payload).length > 0) {
                window.NotifyOthers('OmniThemeSync', payload);
            }
        } catch (e) {
            Debug.log('LibraryOmniController.broadcastSharedTheme', e);
        }
    }

    #repaintSearchBar() {
        if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
        const lm = this.layoutMetrics;
        if (!lm || lm.viewW <= 0 || lm.headerH <= 0) {
            this.requestRepaint();
            return;
        }
        window.RepaintRect(lm.viewX, lm.viewY, lm.viewW, lm.headerH);
    }

    #stopBlinkTimer() {
        if (this.#blinkTimer) {
            window.ClearInterval(this.#blinkTimer);
            this.#blinkTimer = null;
        }
    }

    #startBlinkTimer() {
        if (this.#blinkTimer || !this.searchFocused || this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;
        if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
            this.#blinkWasHidden = true;
            return;
        }
        this.#blinkWasHidden = false;
        this.#blinkTimer = window.SetInterval(() => {
            if (!this.searchFocused || this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) {
                this.#stopBlinkTimer();
                return;
            }
            if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
                this.#blinkWasHidden = true;
                this.#stopBlinkTimer();
                return;
            }
            this.blinkVisible = !this.blinkVisible;
            this.#repaintSearchBar();
        }, 530);
    }

    setSearchFocus(focused) {
        if (this.searchFocused === focused) return;
        this.searchFocused = focused;
        if (focused) {
            this.blinkVisible = true;
            this.#startBlinkTimer();
        } else {
            this.#blinkWasHidden = false;
            this.#stopBlinkTimer();
            this.blinkVisible = false;
        }
        this.#repaintSearchBar();
    }

    artRefForNode(node) {
        const d = node?.data;
        if (!d) return { dir: '', handle: null };

        if (node.type === LibraryStore.NODE_TYPE.FOLDER && d.folderPath) {
            let h = d.tracks?.[0]?.handle || null;
            if (!h && d.discs?.[0]?.tracks?.[0]?.handle) {
                h = d.discs[0].tracks[0].handle;
            }
            if (!h && d.subfolders?.length) {
                for (const sub of d.subfolders) {
                    if (sub.tracks?.[0]?.handle) { h = sub.tracks[0].handle; break; }
                    if (sub.discs?.[0]?.tracks?.[0]?.handle) { h = sub.discs[0].tracks[0].handle; break; }
                }
            }
            return { dir: d.folderPath, handle: h };
        }

        if (node.type === LibraryStore.NODE_TYPE.ALBUM && d.tracks?.[0]?.handle) {
            return { dir: d.tracks[0].dirPath || '', handle: d.tracks[0].handle };
        }

        if (d.handle && d.dirPath) return { dir: d.dirPath, handle: d.handle };
        if (d.tracks?.[0]?.handle) return { dir: d.tracks[0].dirPath || '', handle: d.tracks[0].handle };
        if (d.discs?.[0]?.tracks?.[0]?.handle) {
            return { dir: d.discs[0].tracks[0].dirPath || '', handle: d.discs[0].tracks[0].handle };
        }
        return { dir: '', handle: null };
    }

    triggerArtworkFollow(dir, handle) {
        if (!handle || fb.IsPlaying || this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;
        if (this.#artFollowTimer) window.ClearTimeout(this.#artFollowTimer);
        this.#artFollowTimer = window.SetTimeout(() => {
            this.#artFollowTimer = null;
            if (fb.IsPlaying || this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;
            if (dir && (dir.toLowerCase() !== this.compositor.lastFolderPath.toLowerCase())) {
                try { window.NotifyOthers('ArtFolder', dir); } catch {}
            }
            this.loadArtworkForHandle(handle, dir);
        }, 80);
    }

    playSelectedNode(node) {
        if (!node || this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;
        if (this.#sendPlaylistTimer) {
            window.ClearTimeout(this.#sendPlaylistTimer);
            this.#sendPlaylistTimer = null;
        }

        let tracks = [];
        let requestedFocusIdx = 0;

        if (node.type === LibraryStore.NODE_TYPE.TRACK) {
            tracks = node.trackList || [];
            requestedFocusIdx = node.trackIndex ?? 0;
        } else if (node.type === LibraryStore.NODE_TYPE.ALBUM) {
            tracks = node.data?.tracks || [];
        } else if (node.type === LibraryStore.NODE_TYPE.DISC) {
            tracks = node.data?.tracks || [];
        } else if (node.type === LibraryStore.NODE_TYPE.FOLDER) {
            const collect = fd => {
                let acc = [];
                if (fd.discs?.length) {
                    for (const d of fd.discs) acc = acc.concat(d.tracks);
                } else if (fd.tracks?.length) {
                    acc = acc.concat(fd.tracks);
                }
                for (const sub of fd.subfolders) acc = acc.concat(collect(sub));
                return acc;
            };
            tracks = collect(node.data);
        }

        if (!tracks.length) return;

        const plIdx = this.#resolveLibrarySelectionPlaylist();
        if (plIdx < 0 || this.#isPlaylistWriteLocked(plIdx)) return;

        const list = fb.CreateHandleList();
        let mappedFocusIdx = 0;
        try {
            for (let i = 0; i < tracks.length; i++) {
                const t = tracks[i];
                if (t?.handle) {
                    if (i === requestedFocusIdx) mappedFocusIdx = list.Count;
                    list.Add(t.handle);
                }
            }

            if (list.Count > 0) {
                const safeFocus = GdiUtils.clamp(mappedFocusIdx, 0, list.Count - 1);
                if (plman.ActivePlaylist !== plIdx) {
                    plman.ActivePlaylist = plIdx;
                }
                try {
                    window.NotifyOthers('JSSmoothBrowser->JSSmoothPlaylist:avoid_on_playlist_items_removed_callbacks_on_sendItemToPlaylist', true);
                } catch {}
                plman.ClearPlaylist(plIdx);
                plman.InsertPlaylistItems(plIdx, 0, list, false);
                plman.ClearPlaylistSelection(plIdx);
                plman.SetPlaylistSelectionSingle(plIdx, safeFocus, true);
                plman.SetPlaylistFocusItem(plIdx, safeFocus);
                plman.ExecutePlaylistDefaultAction(plIdx, safeFocus);
            }
        } catch (e) {
            Debug.log('LibraryOmniController.playSelectedNode', e);
        } finally {
            if (typeof list.Dispose === 'function') { try { list.Dispose(); } catch {} }
        }
    }

    createPlaylistFromSelection() {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;
        const handles = this.getSelectionHandles();
        if (!handles || handles.Count === 0) {
            if (handles && typeof handles.Dispose === 'function') { try { handles.Dispose(); } catch {} }
            return;
        }

        try {
            let defaultName = 'New Playlist';
            if (this.virtualTree.selectedIndices.size === 1) {
                const onlyIdx = this.virtualTree.selectedIndices.values().next().value;
                const node = this.libraryStore.flatNodes[onlyIdx];
                if (node?.data) {
                    if (node.type === LibraryStore.NODE_TYPE.ALBUM) {
                        const art = node.data.albumArtist || node.data.artist;
                        defaultName = art ? `${node.data.album} \u2013 ${art}` : (node.data.album || defaultName);
                    } else if (node.type === LibraryStore.NODE_TYPE.DISC) {
                        defaultName = node.data.label || defaultName;
                    } else if (node.type === LibraryStore.NODE_TYPE.FOLDER) {
                        defaultName = node.data.folderName || defaultName;
                    } else if (node.type === LibraryStore.NODE_TYPE.TRACK) {
                        defaultName = node.data.album || node.data.title || defaultName;
                    }
                }
            }

            const input = GdiUtils.prompt('Enter name for new playlist:', 'Create New Playlist from Selection', defaultName);
            if (this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN || input === null) return;
            const name = input.trim();
            if (!name) return;

            const plIdx = plman.CreatePlaylist(plman.PlaylistCount, name);
            if (plIdx < 0 || this.#isPlaylistWriteLocked(plIdx)) return;

            plman.InsertPlaylistItems(plIdx, 0, handles, false);
            plman.ActivePlaylist = plIdx;
            plman.ClearPlaylistSelection(plIdx);
            plman.SetPlaylistSelectionSingle(plIdx, 0, true);
            plman.SetPlaylistFocusItem(plIdx, 0);
            this.showHUDNotification(`Created Playlist: ${name} (${handles.Count})`);
        } catch (e) {
            Debug.log('LibraryOmniController.createPlaylistFromSelection', e);
        } finally {
            if (typeof handles.Dispose === 'function') { try { handles.Dispose(); } catch {} }
        }
    }

    addSelectionToCurrentPlaylist() {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;
        const handles = this.getSelectionHandles();
        if (!handles || handles.Count === 0) {
            if (handles && typeof handles.Dispose === 'function') { try { handles.Dispose(); } catch {} }
            return;
        }

        try {
            let plIdx = plman.ActivePlaylist;
            if (plIdx < 0 || plIdx >= plman.PlaylistCount) {
                plIdx = plman.CreatePlaylist(plman.PlaylistCount, 'Playlist');
                if (plIdx >= 0) plman.ActivePlaylist = plIdx;
            }
            if (plIdx < 0 || this.#isPlaylistWriteLocked(plIdx)) {
                this.showHUDNotification('Current playlist is locked');
                return;
            }
            const base = plman.PlaylistItemCount(plIdx);
            plman.InsertPlaylistItems(plIdx, base, handles, false);
            const plName = plman.GetPlaylistName(plIdx) || 'Playlist';
            this.showHUDNotification(`Added ${handles.Count} to ${plName}`);
        } catch (e) {
            Debug.log('LibraryOmniController.addSelectionToCurrentPlaylist', e);
        } finally {
            if (typeof handles.Dispose === 'function') { try { handles.Dispose(); } catch {} }
        }
    }

    getSelectionHandles() {
        if (!this.virtualTree.selectedIndices.size) return null;
        const list = fb.CreateHandleList();
        const seen = new Set();

        const addTrack = t => {
            const subsong = t?.subsong ?? t?.handle?.SubSong ?? 0;
            const trackKey = `${t?.path}|${subsong}`;
            if (t?.handle && !seen.has(trackKey)) {
                seen.add(trackKey);
                list.Add(t.handle);
            }
        };

        for (const idx of this.virtualTree.selectedIndices) {
            const node = this.libraryStore.flatNodes[idx];
            if (!node) continue;
            if (node.type === LibraryStore.NODE_TYPE.TRACK) addTrack(node.data);
            else if (node.type === LibraryStore.NODE_TYPE.DISC) node.data.tracks.forEach(addTrack);
            else if (node.type === LibraryStore.NODE_TYPE.ALBUM) node.data.tracks.forEach(addTrack);
            else if (node.type === LibraryStore.NODE_TYPE.FOLDER) {
                const collect = fd => {
                    if (fd.discs?.length) {
                        fd.discs.forEach(d => d.tracks.forEach(addTrack));
                    } else if (fd.tracks?.length) {
                        fd.tracks.forEach(addTrack);
                    }
                    fd.subfolders.forEach(collect);
                };
                collect(node.data);
            }
        }

        if (list.Count > 0) return list;
        if (typeof list.Dispose === 'function') { try { list.Dispose(); } catch {} }
        return null;
    }

    addToPlaybackQueue(handleList) {
        if (!handleList || handleList.Count === 0) return;
        for (let i = 0; i < handleList.Count; i++) {
            const h = handleList[i];
            if (h) plman.AddItemToPlaybackQueue(h);
        }
        try { window.NotifyOthers('PlaybackQueueSync', true); } catch {}
    }

    customSort() {
        const expr = GdiUtils.prompt(
            'Enter a title-formatting expression to sort by\n(e.g. %rating%, %play_count%, $year(%date%)):',
            'Sort by...', this.settings.lastCustomSortExpr || '');
        if (this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN || !expr) return;

        let tf = null;
        try { tf = fb.TitleFormat(expr); } catch { tf = null; }
        if (!tf) {
            fb.ShowPopupMessage(`Invalid title-formatting expression:\n${expr}`, 'Sort by...');
            return;
        }

        this.settings.lastCustomSortExpr = expr;
        this.sm.set(SettingsManager.PROPERTY_KEYS.CUSTOM_SORT_EXPR, expr);

        const arr = this.settings.viewMode === LibraryStore.VIEW_MODE.FOLDER ? this.libraryStore.folders : this.libraryStore.albums;
        const dir = this.settings.sortOrder === 1 ? -1 : 1;
        const keyed = arr.map(item => {
            const firstHandle = n => n?.tracks?.[0]?.handle || n?.discs?.[0]?.tracks?.[0]?.handle || (n?.subfolders || []).map(firstHandle).find(Boolean) || null;
            const h = firstHandle(item);
            let val = '';
            if (h) { try { val = tf.EvalWithMetadb(h) || ''; } catch {} }
            return { item, val: val || '' };
        });
        keyed.sort((a, b) => a.val.localeCompare(b.val, undefined, { numeric: true, sensitivity: 'base' }) * dir);
        for (let i = 0; i < arr.length; i++) arr[i] = keyed[i].item;

        if (this.libraryStore.searchQuery) {
            this.libraryStore.applyFilter(this.libraryStore.searchQuery, this.settings.viewMode);
        } else {
            this.libraryStore.buildFlatNodes(this.settings.viewMode);
        }
        this.virtualTree.clearSelection();
        this.updateGlobalSelection();
        this.virtualTree.clamp(this.libraryStore.flatNodes.length, this.layoutMetrics.rowH, this.layoutMetrics.listH);
        this.requestRepaint();
    }

    randomizeOrder() {
        const arr = this.settings.viewMode === LibraryStore.VIEW_MODE.FOLDER ? this.libraryStore.folders : this.libraryStore.albums;
        for (let i = arr.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            const tmp = arr[i]; arr[i] = arr[j]; arr[j] = tmp;
        }
        if (this.libraryStore.searchQuery) {
            this.libraryStore.applyFilter(this.libraryStore.searchQuery, this.settings.viewMode);
        } else {
            this.libraryStore.buildFlatNodes(this.settings.viewMode);
        }
        this.virtualTree.clearSelection();
        this.updateGlobalSelection();
        this.virtualTree.clamp(this.libraryStore.flatNodes.length, this.layoutMetrics.rowH, this.layoutMetrics.listH);
        this.requestRepaint();
    }

    loadArtworkForHandle(handle, dirPath) {
        if (!handle || this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;
        const dir = dirPath || (TitleFormatPipeline.dirPath ? TitleFormatPipeline.dirPath.EvalWithMetadb(handle) || '' : '');
        const artKey = this.scanner.getIdentityKey(handle, dir, TitleFormatPipeline.album, TitleFormatPipeline.discNum);

        if (artKey && artKey === this.compositor.lastArtKey) {
            this.requestRepaint();
            return;
        }

        if (dir) {
            this.compositor.lastFolderPath = dir;
            try {
                this.sm.setNow(SettingsManager.PROPERTY_KEYS.SAVED_FOLDER, dir);
                this.sm.setNow(SettingsManager.PROPERTY_KEYS.LAST_FOLDER, dir);
            } catch {}
        }

        if (!this.themeManager.needsBlurBg(this.settings) && !this.themeManager.needsColours(this.settings)) return;

        const thisToken = ++this.#artSearchToken;
        this.#expectedAsyncToken = 0;
        this.#expectedAsyncRawPath = '';

        if (this.#artLoadTimer) window.ClearTimeout(this.#artLoadTimer);
        this.#artLoadTimer = window.SetTimeout(() => {
            this.#artLoadTimer = null;
            if (thisToken !== this.#artSearchToken || this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;

            const cached = this.scanner.getCachedArtPath(artKey);
            if (cached) {
                if (cached.isNone) {
                    this.compositor.clearArtwork(dir, artKey);
                    this.themeManager.updateDynamicPalette(this.settings, this.compositor);
                    this.requestRepaint();
                    return;
                }
                if (cached.embedded) {
                    this.#expectedAsyncToken = thisToken;
                    this.#expectedAsyncRawPath = handle?.RawPath || '';
                    this.compositor.pendingArtKey = { token: thisToken, key: artKey, rawPath: this.#expectedAsyncRawPath };
                    utils.GetAlbumArtAsync(window.ID, handle, 0, false, false, false);
                    return;
                }
                if (cached.path) {
                    this.#expectedAsyncToken = 0;
                    this.#expectedAsyncRawPath = '';
                    this.#imgLoader.load(cached.path).then((img) => {
                        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE || thisToken !== this.#artSearchToken) {
                            if (img && typeof img.Dispose === 'function') { try { img.Dispose(); } catch {} }
                            return;
                        }
                        if (img && img.Width > 0 && img.Height > 0) {
                            this.setArtworkImage(img, dir, artKey, cached.path);
                            return;
                        }
                        if (img && typeof img.Dispose === 'function') { try { img.Dispose(); } catch {} }
                        this.#expectedAsyncToken = thisToken;
                        this.#expectedAsyncRawPath = handle?.RawPath || '';
                        this.compositor.pendingArtKey = { token: thisToken, key: artKey, rawPath: this.#expectedAsyncRawPath };
                        utils.GetAlbumArtAsync(window.ID, handle, 0, false, false, false);
                    });
                    return;
                }
            }

            const deadline = Date.now() + 25;
            let localArtPath = null;
            let rawDisc = TitleFormatPipeline.discNum ? (TitleFormatPipeline.discNum.EvalWithMetadb(handle) || '').trim() : '';
            if (!rawDisc && dir) {
                const dm = /[\\/](?:[\s\(\-\[]*)(?:cd|disc|disk)[\s_.\-]*(\d+)/i.exec(dir);
                if (dm) rawDisc = dm[1];
            }

            if (rawDisc && dir && utils.IsDirectory(dir)) {
                localArtPath = this.scanner.getFastDiscCover(dir, rawDisc);
            }

            if (!localArtPath && dir && utils.IsDirectory(dir)) {
                localArtPath = this.scanner.getFastCover(dir);
            }

            if (!localArtPath && dir && utils.IsDirectory(dir) && Date.now() <= deadline) {
                const specific = rawDisc ? [`cd${rawDisc}`, `cd ${rawDisc}`, `disc${rawDisc}`, `disc ${rawDisc}`] : [];
                localArtPath = this.scanner.searchDirectory(dir, specific, true, this.customFolderDepth, deadline);
            }

            if (!localArtPath && dir && utils.IsDirectory(dir) && Date.now() <= deadline) {
                const parentDir = dir.replace(DiscoveryScanner.MULTI_DISC_PARENT_RE, '');
                if (parentDir && parentDir !== dir && utils.IsDirectory(parentDir)) {
                    localArtPath = this.scanner.searchDirectory(parentDir, [], true, this.customFolderDepth, deadline);
                }
            }

            if (!localArtPath && this.customFolders.length > 0 && Date.now() <= deadline) {
                const rawArtist = TitleFormatPipeline.artist ? TitleFormatPipeline.artist.EvalWithMetadb(handle) || '' : '';
                const rawAlbum  = TitleFormatPipeline.album  ? TitleFormatPipeline.album.EvalWithMetadb(handle)  || '' : '';
                const rawFolder = TitleFormatPipeline.folder ? TitleFormatPipeline.folder.EvalWithMetadb(handle) || '' : '';

                const artistVariants = this.scanner.cleanVariants(rawArtist);
                const albumVariants  = this.scanner.cleanVariants(rawAlbum);
                const folderVariants = this.scanner.cleanVariants(rawFolder);

                const specific = [];
                if (rawDisc) {
                    specific.push(`cd${rawDisc}`, `cd ${rawDisc}`, `disc${rawDisc}`, `disc ${rawDisc}`);
                    albumVariants.forEach(alb => specific.push(`${alb} - cd${rawDisc}`, `${alb} - disc${rawDisc}`));
                }
                artistVariants.forEach(art => {
                    albumVariants.forEach(alb => specific.push(`${art} - ${alb}`, `${art}_${alb}`, `${art} ${alb}`, `${alb} - ${art}`));
                });
                albumVariants.forEach(alb => specific.push(alb));
                artistVariants.forEach(art => specific.push(art));

                for (const cFolder of this.customFolders) {
                    if (Date.now() > deadline) break;
                    const resolved = this.resolveProfileFolder(cFolder);
                    if (!resolved) continue;
                    localArtPath = this.scanner.findInCustomFolder(resolved, artistVariants, albumVariants, folderVariants, specific, this.customFolderDepth, deadline);
                    if (localArtPath) break;
                }
            }

            if (thisToken !== this.#artSearchToken || this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;

            if (localArtPath) {
                this.scanner.setCachedArtPath(artKey, localArtPath);
                this.#expectedAsyncToken = 0;
                this.#expectedAsyncRawPath = '';
                this.#imgLoader.load(localArtPath).then((img) => {
                    if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE || thisToken !== this.#artSearchToken) {
                        if (img && typeof img.Dispose === 'function') { try { img.Dispose(); } catch {} }
                        return;
                    }
                    if (img && img.Width > 0 && img.Height > 0) {
                        this.setArtworkImage(img, dir, artKey, localArtPath);
                        return;
                    }
                    if (img && typeof img.Dispose === 'function') { try { img.Dispose(); } catch {} }
                    this.#expectedAsyncToken = thisToken;
                    this.#expectedAsyncRawPath = handle?.RawPath || '';
                    this.compositor.pendingArtKey = { token: thisToken, key: artKey, rawPath: this.#expectedAsyncRawPath };
                    utils.GetAlbumArtAsync(window.ID, handle, 0, false, false, false);
                });
                return;
            }

            this.#expectedAsyncToken = thisToken;
            this.#expectedAsyncRawPath = handle?.RawPath || '';
            this.compositor.pendingArtKey = { token: thisToken, key: artKey, rawPath: this.#expectedAsyncRawPath };
            utils.GetAlbumArtAsync(window.ID, handle, 0, false, false, false);
        }, 10);
    }

    setArtworkImage(img, dirPath, artKey, rawPath = '') {
        if (this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) {
            if (img && typeof img.Dispose === 'function') try { img.Dispose(); } catch {}
            return;
        }

        let processed = img;
        if (processed && (processed.Width <= 0 || processed.Height <= 0)) {
            if (typeof processed.Dispose === 'function') { try { processed.Dispose(); } catch {} }
            processed = null;
        } else if (processed && (processed.Width > 1000 || processed.Height > 1000)) {
            try {
                const maxDim = 1000;
                let nw = maxDim, nh = maxDim;
                if (processed.Width > processed.Height) nh = Math.max(1, Math.round(maxDim * (processed.Height / processed.Width)));
                else nw = Math.max(1, Math.round(maxDim * (processed.Width / processed.Height)));
                const resized = processed.Resize(nw, nh);
                if (resized && resized.Width > 0 && resized.Height > 0) {
                    if (typeof processed.Dispose === 'function') { try { processed.Dispose(); } catch {} }
                    processed = resized;
                } else if (resized && typeof resized.Dispose === 'function') {
                    try { resized.Dispose(); } catch {}
                }
            } catch (e) {
                Debug.log('LibraryOmniController.setArtworkImage.resize', e);
            }
        }

        this.compositor.setArtwork(processed, dirPath, rawPath, artKey);
        if (processed) this.compositor.extractColours(processed, artKey);
        this.themeManager.updateDynamicPalette(this.settings, this.compositor);
        if (this.themeManager.needsBlurBg(this.settings) && window.Width > 0 && window.Height > 0) {
            this.compositor.buildBlur(window.Width, window.Height, this.settings.blurRadius);
        }
        this.requestRepaint();
    }

    restoreLastAlbum() {
        if (!this.themeManager.needsBlurBg(this.settings) && !this.themeManager.needsColours(this.settings)) return;
        const target = this.sm.get(SettingsManager.PROPERTY_KEYS.SAVED_FOLDER, '') ||
                       this.sm.get(SettingsManager.PROPERTY_KEYS.LAST_FOLDER, '') ||
                       this.sm.get('RP.SavedFolder', '') ||
                       this.sm.get('Last Folder Path', '');

        if (target) {
            const targetNorm = target.toLowerCase().replace(/[\\/]+$/, '');
            const targetRoot = this.scanner.getAlbumRootFolder(targetNorm);

            const cachedHandle = this.libraryStore.dirToTrackMap.get(targetNorm) || this.libraryStore.rootDirToTrackMap.get(targetRoot);
            if (cachedHandle) {
                this.loadArtworkForHandle(cachedHandle, target);
                return;
            }
        }

        if (this.libraryStore.albums.length > 0 && this.libraryStore.albums[0].tracks.length > 0) {
            const tr = this.libraryStore.albums[0].tracks[0];
            this.loadArtworkForHandle(tr.handle, tr.dirPath || '');
        }
    }

    resetVisualSettings() {
        this.settings = SettingsSchema.reset(this.settings, { includeResetAll: false });
        this.bezelEngine.enabled  = false;
        this.bezelEngine.fileName = '';

        this.bezelEngine.loadBezel(this.#imgLoader, () => this.requestRepaint(), () => this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN);
        this.saveBezelConfig();
        this.#saveAllSettings();

        this.virtualTree.arrowSprites.invalidate();
        this.crtEngine.invalidate();
        this.procBezel.invalidate();
        this.applyStyle();
        this.compositor.invalidate();
        this.requestRepaint();
    }

    factoryReset() {
        const confirm = GdiUtils.prompt('Type YES to reset all library settings, custom folders, presets and styles to factory defaults:', 'Confirm Factory Reset', '');
        if (this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;
        if (confirm?.toUpperCase() === 'YES') {
            this.customFolders = [];
            this.saveCustomFolders();
            this.customFolderDepth = 2;
            try { window.SetProperty('Library.CustomFolderDepth', 2); } catch {}
            this.bezelEngine.folder = 'profile\\skins\\overlay';
            this.bezelEngine.enabled = false;
            this.bezelEngine.fileName = '';
            this.bezelEngine.invalidateCache();
            this.bezelEngine.loadBezel(this.#imgLoader, () => this.requestRepaint(), () => this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN);
            this.saveBezelConfig();

            for (let i = 1; i <= 3; i++) {
                try { window.SetProperty(`Library.Preset.${i}`, null); } catch {}
            }
            this.#loadPresets();

            for (let i = 0; i < ThemeManager.STYLES.length; i++) {
                try { window.SetProperty(`Library.StyleCfg.${i}`, null); } catch {}
            }
            this.styleConfigs = [];

            try {
                window.SetProperty(SettingsManager.PROPERTY_KEYS.SAVED_FOLDER, null);
                window.SetProperty(SettingsManager.PROPERTY_KEYS.LAST_FOLDER, null);
                window.SetProperty(SettingsManager.PROPERTY_KEYS.SAVED_ACCENT, null);
            } catch {}
            this.libraryStore.collapseState = Object.create(null);

            this.settings = SettingsSchema.reset(this.settings, { includeResetAll: true });

            this.#saveAllSettings();
            this.libraryStore.diskCache.invalidate();
            this.scanner.clearCaches();
            this.virtualTree.arrowSprites.invalidate();
            this.crtEngine.invalidate();
            this.procBezel.invalidate();
            this.applyStyle();
            this.compositor.invalidate();
            this.libraryStore.sortAlbums(this.settings.sortBy, this.settings.sortOrder);
            this.libraryStore.buildFlatNodes(this.settings.viewMode);
            this.virtualTree.clearSelection();
            this.updateGlobalSelection();
            this.virtualTree.clamp(this.libraryStore.flatNodes.length, this.layoutMetrics.rowH, this.layoutMetrics.listH);
            this.requestRepaint();
            if (!fb.IsPlaying) this.restoreLastAlbum();
        }
    }

    // ========================================================================================
    // SMP INPUT & WINDOW EVENTS
    // ========================================================================================
    onPaint(gr) {
        const ww = window.Width, wh = window.Height;
        if (!gr || ww <= 0 || wh <= 0 || !this.themeManager.SF || !window.IsVisible || this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;

        if (this.#wasHidden) {
            this.#wasHidden = false;
            const sizeChanged = (ww !== this.#lastSizeW || wh !== this.#lastSizeH);
            this.#lastSizeW = ww;
            this.#lastSizeH = wh;

            if (this.#pendingDpiChange && this.#lifecycle === LibraryOmniController.LIFECYCLE.LIVE) {
                this.#pendingDpiChange = false;
                this.handleDpiChange();
            } else if (sizeChanged) {
                this.compositor.invalidate();
                this.layoutMetrics.rebuild(this.settings, this.themeManager);
                this.virtualTree.clamp(this.libraryStore.flatNodes.length, this.layoutMetrics.rowH, this.layoutMetrics.listH);
            }
        }

        if (this.#blinkWasHidden && this.searchFocused) {
            this.#blinkWasHidden = false;
            this.#startBlinkTimer();
        }

        const lm         = this.layoutMetrics;
        const crtPal     = CrtOverlayEngine.getPhosphor(this.settings);
        const procInsets = ProceduralBezelEngine.getInsets(this.settings);
        const crtB       = CrtOverlayEngine.getCrtBounds(this.settings, procInsets);

        try {
            gr.SetTextRenderingHint(4);
            if (this.themeManager.needsBlurBg(this.settings) && !this.compositor.failed && (!this.compositor.valid || this.compositor.stale)) {
                this.compositor.buildBlur(ww, wh, this.settings.blurRadius);
            }
            this.compositor.buildComposite(ww, wh, this.themeManager.SF.s, this.settings, this.themeManager.blurMode);
            if (!window.IsTransparent && this.compositor.compositeRawBmp && typeof gr.GdiDrawBitmap === 'function') {
                gr.GdiDrawBitmap(this.compositor.compositeRawBmp, 0, 0, ww, wh, 0, 0, ww, wh);
            } else if (this.compositor.compositeImg) {
                gr.SetInterpolationMode(5);
                try {
                    gr.DrawImage(this.compositor.compositeImg, 0, 0, ww, wh, 0, 0, this.compositor.compositeImg.Width, this.compositor.compositeImg.Height);
                } finally {
                    gr.SetInterpolationMode(0);
                }
            } else {
                gr.FillSolidRect(0, 0, ww, wh, crtPal ? crtPal.bg : this.themeManager.SF.s.panelBg);
            }

            this.virtualTree.draw(gr, this.libraryStore, this.themeManager, lm, this.textMeasurer, this.settings, this.compositor);
            this.virtualTree.drawScrollbar(gr, this.libraryStore.flatNodes.length, lm, this.settings);

            const s = this.themeManager.SF.s;
            const isArtOrDyn = this.themeManager.needsBlurBg(this.settings) || this.themeManager.needsColours(this.settings);
            const headerH = lm.headerH;
            const marginCol = crtPal ? crtPal.bg : (this.settings.useCustomStyleColors ? this.settings.customStyleBackgroundColor : s.panelBg);

            const drawMarginStrip = (x, y, w, h) => {
                if (w <= 0 || h <= 0) return;
                if (!window.IsTransparent && this.compositor.compositeRawBmp && typeof gr.GdiDrawBitmap === 'function') {
                    gr.GdiDrawBitmap(this.compositor.compositeRawBmp, x, y, w, h, x, y, w, h);
                } else if (this.compositor.compositeImg) {
                    gr.SetInterpolationMode(5);
                    try {
                        gr.DrawImage(this.compositor.compositeImg, x, y, w, h, x, y, w, h);
                    } finally {
                        gr.SetInterpolationMode(0);
                    }
                } else {
                    gr.FillSolidRect(x, y, w, h, marginCol);
                }
            };
            if (lm.viewX > 0 || lm.viewY > 0 || lm.viewRight < ww || lm.viewBottom < wh) {
                drawMarginStrip(0, 0, ww, lm.viewY);
                drawMarginStrip(0, lm.viewBottom, ww, wh - lm.viewBottom);
                drawMarginStrip(0, lm.viewY, lm.viewX, lm.viewH);
                drawMarginStrip(lm.viewRight, lm.viewY, ww - lm.viewRight, lm.viewH);
            }

            if (crtPal) {
                if (isArtOrDyn) drawMarginStrip(lm.viewX, lm.viewY, lm.viewW, headerH);
                gr.FillSolidRect(lm.viewX, lm.viewY, lm.viewW, headerH, isArtOrDyn ? GdiUtils.RGBA(0, 0, 0, 45) : crtPal.bg);
            } else if (this.settings.useCustomStyleColors) {
                gr.FillSolidRect(lm.viewX, lm.viewY, lm.viewW, headerH, this.settings.customStyleHeaderColor);
            } else if (isArtOrDyn) {
                drawMarginStrip(lm.viewX, lm.viewY, lm.viewW, headerH);
                gr.FillSolidRect(lm.viewX, lm.viewY, lm.viewW, headerH, GdiUtils.RGBA(0, 0, 0, 45));
            } else {
                gr.FillSolidRect(lm.viewX, lm.viewY, lm.viewW, headerH, s.panelBg);
            }
            gr.FillSolidRect(lm.viewX, lm.listTop - 1, lm.viewW, 1, crtPal ? GdiUtils.setAlpha(crtPal.accent, 65) : GdiUtils.RGBA(255, 255, 255, 30));

            const faFont = this.themeManager.SF.fonts.icon || this.themeManager.SF.fonts.small;
            const smFont = this.themeManager.SF.fonts.small;
            const vOffHdrIcon = faFont ? Math.max(0, Math.floor((headerH - faFont.Height) / 2)) : 0;
            const vOffHdrText = smFont ? Math.max(0, Math.floor((headerH - smFont.Height) / 2)) : 0;

            const searchGlyph = this.themeManager.SF.hasFontAwesome ? '\uF002' : '\u2315';
            const searchIconCol = crtPal ? crtPal.dim : s.colDim;
            if (faFont) gr.DrawString(searchGlyph, faFont, searchIconCol, lm.viewX + GdiUtils.scale(8), lm.viewY + vOffHdrIcon, GdiUtils.scale(20), faFont.Height + GdiUtils.scale(2), 0x11001000);

            const txt = this.libraryStore.searchQuery ? (this.libraryStore.searchQuery + (this.blinkVisible ? '|' : ''))
                      : (this.searchFocused ? (this.blinkVisible ? '|' : '') : 'Search');
            const searchTxtCol = crtPal ? (this.libraryStore.searchQuery || this.searchFocused ? crtPal.playingText : crtPal.dim) : (s.colText || GdiUtils.RGB(255, 255, 255));
            if (smFont) CrtOverlayEngine.drawText(gr, txt, smFont, searchTxtCol, lm.viewX + GdiUtils.scale(36), lm.viewY + vOffHdrText, Math.max(0, lm.viewW - GdiUtils.scale(36) - GdiUtils.scale(16)), smFont.Height + GdiUtils.scale(2), 0x1004, this.settings, Boolean(this.libraryStore.searchQuery || this.searchFocused));

            if (this.settings.crtMode) {
                this.crtEngine.draw(gr, crtB.x, crtB.y, crtB.w, crtB.h, this.settings);
            }

            const bL = GdiUtils.scale(this.settings.borderLeft ?? this.settings.borderSize ?? 0);
            const bR = GdiUtils.scale(this.settings.borderRight ?? this.settings.borderSize ?? 0);
            const bT = GdiUtils.scale(this.settings.borderTop ?? this.settings.borderSize ?? 0);
            const bB = GdiUtils.scale(this.settings.borderBottom ?? this.settings.borderSize ?? 0);
            if (this.settings.procBezelMode > 0) {
                this.procBezel.draw(gr, bL, bT, Math.max(10, ww - bL - bR), Math.max(10, wh - bT - bB), this.settings, this.#resolveProcBezelAccent());
            }

            if (bT > 0 || bB > 0 || bL > 0 || bR > 0) {
                const bCol = this.settings.borderColor >>> 0;
                if (bT > 0) gr.FillSolidRect(0, 0, ww, bT, bCol);
                if (bB > 0) gr.FillSolidRect(0, wh - bB, ww, bB, bCol);
                const sideH = Math.max(0, wh - bT - bB);
                if (sideH > 0) {
                    if (bL > 0) gr.FillSolidRect(0, bT, bL, sideH, bCol);
                    if (bR > 0) gr.FillSolidRect(ww - bR, bT, bR, sideH, bCol);
                }
            }

            if (this.bezelEngine.enabled) {
                this.bezelEngine.draw(gr, ww, wh);
            }

            if (this.themeManager.activeSlider) {
                const meta = this.#getSliderMeta(this.themeManager.activeSlider);
                if (meta) {
                    const val = this.settings[meta.key];
                    this.#drawValueSlider(gr, `${meta.label}  ${val}${meta.unit}`, val, meta.min, meta.max);
                }
            }

            this.#drawHUDNotification(gr);

        } catch (e) {
            Debug.log('LibraryOmniController.onPaint', e);
        }
    }

    #drawValueSlider(gr, label, value, minValue, maxValue) {
        if (maxValue <= minValue) return;
        const ww = window.Width, wh = window.Height;
        const barH  = GdiUtils.scale(4);
        const barW  = Math.max(GdiUtils.scale(40), Math.min(ww - GdiUtils.scale(60), GdiUtils.scale(400)));
        const barX  = Math.floor((ww - barW) / 2);
        const barY  = Math.max(GdiUtils.scale(22), wh - GdiUtils.scale(36));
        const ratio = GdiUtils.clamp((value - minValue) / (maxValue - minValue), 0, 1);
        const fillW = Math.floor(barW * ratio);
        const thumbX = Math.floor(barX + fillW - GdiUtils.scale(3));
        const font = this.themeManager.SF?.fonts?.small;
        if (!font) return;

        const accentCol = CrtOverlayEngine.getPhosphor(this.settings)?.accent || this.compositor.accent;
        gr.FillSolidRect(barX - GdiUtils.scale(8), barY - GdiUtils.scale(20), barW + GdiUtils.scale(16), GdiUtils.scale(48), GdiUtils.RGBA(0, 0, 0, 185));
        const lw = this.textMeasurer.get(label, font);
        gr.DrawString(label, font, GdiUtils.RGBA(255, 255, 255, 200), Math.floor((ww - lw) / 2), barY - GdiUtils.scale(18), lw + 2, font.Height + GdiUtils.scale(2), 0x1004);
        gr.FillSolidRect(barX, barY, barW, barH, GdiUtils.RGBA(255, 255, 255, 35));
        gr.FillSolidRect(barX, barY, fillW, barH, accentCol);
        gr.FillSolidRect(thumbX, barY - GdiUtils.scale(4), GdiUtils.scale(6), barH + GdiUtils.scale(8), accentCol);
    }

    #drawHUDNotification(gr) {
        if (!this.#hudNotifyText || this.themeManager.activeSlider) return;
        const font = this.fontRegistry.get('Segoe UI Semibold', GdiUtils.scale(11), 0);
        if (!font) return;
        const text = this.#hudNotifyText;
        let measuredW = 0;
        try {
            const tw = gr.CalcTextWidth(text, font);
            if (Number.isFinite(tw) && tw > 0) measuredW = Math.ceil(tw);
        } catch {
            measuredW = Math.ceil(this.textMeasurer.get(text, font));
        }
        const boxH = Math.max(20, GdiUtils.scale(24));
        const boxW = Math.max(10, Math.min(window.Width - GdiUtils.scale(20), Math.max(GdiUtils.scale(130), measuredW + GdiUtils.scale(24))));
        const bx = Math.floor((window.Width - boxW) / 2);
        const by = Math.max(0, window.Height - Math.max(22, GdiUtils.scale(30)));
        gr.FillSolidRect(bx, by, boxW, boxH, GdiUtils.RGBA(0, 0, 0, 190));
        gr.SetTextRenderingHint(4);
        gr.DrawString(text, font, GdiUtils.RGBA(255, 255, 255, 240), bx, by, boxW, boxH, 0x11000000);
    }

    onSize(dpiChanged = false) {
        if (this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;
        const w = window.Width, h = window.Height;
        if (w <= 0 || h <= 0) {
            if (dpiChanged) this.#pendingDpiChange = true;
            this.#wasHidden = true;
            if (this.searchFocused) {
                this.#blinkWasHidden = true;
                this.#stopBlinkTimer();
            }
            return;
        }
        if (!window.IsVisible) {
            if (dpiChanged) this.#pendingDpiChange = true;
            if (w !== this.#lastSizeW || h !== this.#lastSizeH) {
                this.compositor.invalidate();
                this.crtEngine.invalidate();
                this.procBezel.invalidate();
            }
            this.#wasHidden = true;
            if (this.searchFocused) {
                this.#blinkWasHidden = true;
                this.#stopBlinkTimer();
            }
            return;
        }
        this.#lastSizeW = w;
        this.#lastSizeH = h;

        if (dpiChanged || this.#pendingDpiChange) {
            this.#pendingDpiChange = false;
            if (this.#lifecycle === LibraryOmniController.LIFECYCLE.LIVE) {
                this.handleDpiChange();
                return;
            }
        }
        this.compositor.invalidate();
        this.crtEngine.invalidate();
        this.procBezel.invalidate();
        this.textMeasurer.clear();
        this.rebuildLayout();
    }

    onMouseLbtnDown(x, y) {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;

        if (this.dismissActiveSlider()) return;

        this.lmbDown      = true;
        this.lmbDownX     = x;
        this.lmbDownY     = y;
        this.lmbOnContent = false;
        this.lmbUsedShift = utils.IsKeyPressed(VK_SHIFT);
        this.dragActive   = false;
        this.dragRow      = -1;
        this.pressRow     = -1;

        const lm = this.layoutMetrics;
        if (y >= lm.viewY && y < lm.listTop && x >= lm.viewX && x < lm.viewRight) {
            this.setSearchFocus(true);
            return;
        }
        this.setSearchFocus(false);

        if (y < lm.listTop || y >= lm.viewBottom || x < lm.viewX || x >= lm.viewRight) return;

        const sbHit = Math.max(GdiUtils.scale(14), GdiUtils.scale(6));
        if (this.virtualTree.maxScroll(this.libraryStore.flatNodes.length, lm.rowH, lm.listH) > 0 &&
            x >= lm.viewRight - sbHit && x <= lm.viewRight) {
            this.virtualTree.isDraggingScrollBar = true;
            this.virtualTree.dragStartY = y;
            this.virtualTree.dragStartScroll = this.virtualTree.scroll;
            return;
        }

        const ri = this.virtualTree.rowFromY(y, lm.rowH, lm.listTop, lm.viewBottom, this.libraryStore.flatNodes.length);
        if (ri < 0) {
            this.virtualTree.clearSelection();
            this.updateGlobalSelection();
            this.requestRepaint();
            return;
        }
        const node = this.libraryStore.flatNodes[ri];
        if (!node) return;

        const indX = lm.viewX + node.depth * GdiUtils.scale(14);
        const iconX = (node.type === LibraryStore.NODE_TYPE.FOLDER) ? Math.max(lm.viewX, indX - GdiUtils.scale(2)) : indX + GdiUtils.scale(4);
        const arrowHitW = iconX + Math.max(GdiUtils.scale(24), this.virtualTree.arrowSprites.width + GdiUtils.scale(4));
        const isArrow = (node.type !== LibraryStore.NODE_TYPE.TRACK) && (x < arrowHitW);

        if (isArrow) {
            this.libraryStore.toggleCollapse(node.nodeKey, this.settings.viewMode);
            this.virtualTree.remapCursorAfterLayout(this.libraryStore);
            this.virtualTree.clamp(this.libraryStore.flatNodes.length, lm.rowH, lm.listH);
            this.requestRepaint();
            return;
        }

        this.lmbOnContent = true;
        this.dragRow      = ri;
        this.pressRow     = ri;

        if (utils.IsKeyPressed(VK_SHIFT)) {
            const anchor = this.virtualTree.selectionAnchor >= 0
                ? this.virtualTree.selectionAnchor
                : (this.virtualTree.cursor >= 0 ? this.virtualTree.cursor : ri);
            this.virtualTree.selectionAnchor = anchor;
            const lo = Math.min(anchor, ri);
            const hi = Math.max(anchor, ri);
            this.virtualTree.selectedIndices.clear();
            this.virtualTree.selectedKeys.clear();
            for (let i = lo; i <= hi; i++) {
                this.virtualTree.selectedIndices.add(i);
                this.virtualTree.selectedKeys.add(this.virtualTree.getNodeKey(this.libraryStore.flatNodes[i]));
            }
            this.virtualTree.setCursor(ri, this.libraryStore);
        } else if (utils.IsKeyPressed(VK_CTRL)) {
            if (this.virtualTree.selectedIndices.has(ri)) {
                this.virtualTree.selectedIndices.delete(ri);
                this.virtualTree.selectedKeys.delete(this.virtualTree.getNodeKey(node));
            } else {
                this.virtualTree.selectedIndices.add(ri);
                this.virtualTree.selectedKeys.add(this.virtualTree.getNodeKey(node));
            }
            this.virtualTree.setCursor(ri, this.libraryStore);
            this.virtualTree.selectionAnchor = ri;
        } else {
            if (!this.virtualTree.selectedIndices.has(ri)) {
                this.virtualTree.clearSelection();
                this.virtualTree.selectedKeys.clear();
                this.virtualTree.selectedIndices.add(ri);
                this.virtualTree.selectedKeys.add(this.virtualTree.getNodeKey(node));
            }
            this.virtualTree.setCursor(ri, this.libraryStore);
            this.virtualTree.selectionAnchor = ri;
        }

        this.updateGlobalSelection();
        this.requestRepaint();
    }

    onMouseLbtnUp() {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;
        this.virtualTree.isDraggingScrollBar = false;
        if (this.lmbOnContent && this.pressRow >= 0) {
            const node = this.libraryStore.flatNodes[this.pressRow];
            if (node?.data) {
                const ref = this.artRefForNode(node);
                this.triggerArtworkFollow(ref.dir, ref.handle);

                const isShift = this.lmbUsedShift || utils.IsKeyPressed(VK_SHIFT);
                if (!fb.IsPlaying && !isShift) {
                    this.sendSelectionToPlaylist();
                }
            }
        }
        this.lmbDown      = false;
        this.lmbOnContent = false;
        this.lmbUsedShift = false;
        this.dragActive   = false;
        this.dragRow      = -1;
        this.pressRow     = -1;
    }

    onMouseMove(x, y, mask) {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;

        if (mask !== undefined && !(mask & 1)) {
            this.virtualTree.isDraggingScrollBar = false;
            this.lmbDown      = false;
            this.lmbOnContent = false;
            this.lmbUsedShift = false;
            this.pressRow     = -1;
        }

        if (this.lmbDown && this.lmbOnContent && !this.dragActive) {
            const dx = x - this.lmbDownX, dy = y - this.lmbDownY;
            if (dx * dx + dy * dy >= GdiUtils.scale(8) ** 2) {
                this.lmbDown = false;
                this.lmbOnContent = false;
                this.lmbUsedShift = false;
                this.dragActive = true;
                this.pressRow = -1;

                const handles = this.getSelectionHandles();
                if (handles?.Count) {
                    this.requestRepaint();
                    try {
                        fb.DoDragDrop(window.ID, handles, 1 | 2 | 4);
                    } catch (e) {
                        Debug.log('LibraryOmniController.DoDragDrop', e);
                    } finally {
                        if (typeof handles.Dispose === 'function') { try { handles.Dispose(); } catch {} }
                    }
                    if (this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;
                }
                this.dragActive = false;
                this.dragRow = -1;
                this.requestRepaint();
                return;
            }
        }

        const lm = this.layoutMetrics;
        if (this.virtualTree.isDraggingScrollBar) {
            const totalH = this.libraryStore.flatNodes.length * lm.rowH;
            const viewH = lm.listH;
            if (totalH > viewH && viewH > 0) {
                const thumbH = Math.max(GdiUtils.scale(20), Math.floor(viewH * viewH / totalH));
                const maxScroll = totalH - viewH;
                if (maxScroll > 0 && (viewH - thumbH) > 0) {
                    this.virtualTree.scroll = this.virtualTree.dragStartScroll + (y - this.virtualTree.dragStartY) * maxScroll / (viewH - thumbH);
                    this.virtualTree.clamp(this.libraryStore.flatNodes.length, lm.rowH, viewH);
                    this.requestRepaint();
                }
            }
            return;
        }

        const newHov = (x >= lm.viewX && x < lm.viewRight)
            ? this.virtualTree.rowFromY(y, lm.rowH, lm.listTop, lm.viewBottom, this.libraryStore.flatNodes.length)
            : -1;
        if (newHov !== this.virtualTree.hoveredIndex) {
            this.virtualTree.hoveredIndex = newHov;
            this.requestRepaint();
        }
    }

    onMouseLeave() {
        if (this.virtualTree.hoveredIndex !== -1) {
            this.virtualTree.hoveredIndex = -1;
            this.requestRepaint();
        }
        this.virtualTree.isDraggingScrollBar = false;
        this.lmbDown = false;
        this.lmbOnContent = false;
        this.lmbUsedShift = false;
        this.pressRow = -1;
    }

    onMouseWheel(step) {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return false;
        if (!Number.isFinite(step) || step === 0) return false;
        if (this.themeManager.activeSlider) {
            return this.#adjustActiveSlider(step > 0 ? 1 : -1);
        }
        this.virtualTree.scroll -= step * this.layoutMetrics.rowH * 3;
        this.virtualTree.clamp(this.libraryStore.flatNodes.length, this.layoutMetrics.rowH, this.layoutMetrics.listH);
        this.requestRepaint();
        return true;
    }

    onMouseLbtnDblclk(x, y) {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;
        this.lmbDown = false;
        this.lmbOnContent = false;
        this.pressRow = -1;

        const lm = this.layoutMetrics;
        if (x < lm.viewX || x >= lm.viewRight) return;

        const ri = this.virtualTree.rowFromY(y, lm.rowH, lm.listTop, lm.viewBottom, this.libraryStore.flatNodes.length);
        if (ri < 0 || ri >= this.libraryStore.flatNodes.length) return;
        const node = this.libraryStore.flatNodes[ri];
        if (node) {
            const indX = lm.viewX + node.depth * GdiUtils.scale(14);
            const iconX = (node.type === LibraryStore.NODE_TYPE.FOLDER) ? Math.max(lm.viewX, indX - GdiUtils.scale(2)) : indX + GdiUtils.scale(4);
            const arrowHitW = iconX + Math.max(GdiUtils.scale(24), this.virtualTree.arrowSprites.width + GdiUtils.scale(4));
            const isArrow = (node.type !== LibraryStore.NODE_TYPE.TRACK) && (x < arrowHitW);
            if (isArrow) {
                this.libraryStore.toggleCollapse(node.nodeKey, this.settings.viewMode);
                this.virtualTree.remapCursorAfterLayout(this.libraryStore);
                this.virtualTree.clamp(this.libraryStore.flatNodes.length, lm.rowH, lm.listH);
                this.requestRepaint();
                return;
            }
        }
        this.playSelectedNode(node);
    }

    onKeyDown(key) {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return false;

        if (key === VK_ESCAPE) {
            if (this.dismissActiveSlider()) return true;
            if (this.searchFocused) {
                this.setSearchFocus(false);
                return true;
            }
            if (this.libraryStore.searchQuery) {
                this.libraryStore.searchQuery = '';
                this.libraryStore.applyFilter('', this.settings.viewMode);
                this.virtualTree.scroll = 0;
            }
            this.virtualTree.clearSelection();
            this.virtualTree.hoveredIndex = -1;
            this.updateGlobalSelection();
            try { window.NotifyOthers('OmniClearSelection', true); } catch {}
            this.requestRepaint();
            return true;
        }

        if (this.themeManager.activeSlider && !this.searchFocused && !utils.IsKeyPressed(VK_CTRL) && !utils.IsKeyPressed(VK_ALT)) {
            if (key === VK_UP || key === VK_RIGHT) return this.#adjustActiveSlider(1);
            if (key === VK_DOWN || key === VK_LEFT) return this.#adjustActiveSlider(-1);
        }

        if (utils.IsKeyPressed(VK_CTRL) && utils.IsKeyPressed(VK_SHIFT) && !utils.IsKeyPressed(VK_ALT)) {
            if (key === 0x43)     { this.toggleCrtMode(); return true; }                  // Ctrl+Shift+C
            if (key === VK_UP)    { this.cycleProcBezel(-1); return true; }               // Ctrl+Shift+Up
            if (key === VK_DOWN)  { this.cycleProcBezel(1); return true; }                // Ctrl+Shift+Down
            if (key === VK_LEFT)  { this.cycleProcBezelFrameColor(-1); return true; }     // Ctrl+Shift+Left
            if (key === VK_RIGHT) { this.cycleProcBezelFrameColor(1); return true; }      // Ctrl+Shift+Right
        }

        if (utils.IsKeyPressed(VK_CTRL) && !utils.IsKeyPressed(VK_SHIFT) && !utils.IsKeyPressed(VK_ALT)) {
            if (key === VK_UP)    { this.cycleBezel(-1); return true; }
            if (key === VK_DOWN)  { this.cycleBezel(1); return true; }
            if (key === VK_LEFT)  { this.cycleStyle(-1); return true; }
            if (key === VK_RIGHT) { this.cycleStyle(1); return true; }
        }

        if (!utils.IsKeyPressed(VK_CTRL) && utils.IsKeyPressed(VK_ALT) && !utils.IsKeyPressed(VK_SHIFT) && (key === VK_LEFT || key === VK_RIGHT)) {
            this.settings.playingTextColIdx = (this.settings.playingTextColIdx + (key === VK_RIGHT ? 1 : -1) + ThemeManager.PLAY_COLOURS.length) % ThemeManager.PLAY_COLOURS.length;
            this.sm.setNow('Shared.PlayingTextColIdx', this.settings.playingTextColIdx);
            this.sm.setNow('user.playingTextColIdx', this.settings.playingTextColIdx);
            try { window.NotifyOthers('PlayingTextCol', this.settings.playingTextColIdx); } catch {}
            this.showHUDNotification(`Text Col: ${ThemeManager.PLAY_COLOUR_NAMES[this.settings.playingTextColIdx]}`);
            return true;
        }

        if (!utils.IsKeyPressed(VK_CTRL) && utils.IsKeyPressed(VK_ALT) && !utils.IsKeyPressed(VK_SHIFT) && (key === VK_UP || key === VK_DOWN)) {
            this.cycleHighlight(key === VK_UP ? 1 : -1);
            return true;
        }

        const dynKeys = this.settings.style === 1;
        if (dynKeys && !utils.IsKeyPressed(VK_CTRL) && utils.IsKeyPressed(VK_ALT) && utils.IsKeyPressed(VK_SHIFT) && (key === VK_LEFT || key === VK_RIGHT)) {
            const dir = key === VK_RIGHT ? 1 : -1;
            const dlen = this.compositor.darkColours.length;
            if (dlen > 1) {
                this.settings.domBgIdx = (this.settings.domBgIdx + dir + dlen) % dlen;
                this.sm.setNow(SettingsManager.PROPERTY_KEYS.DOM_BG, this.settings.domBgIdx);
                this.themeManager.updateDynamicPalette(this.settings, this.compositor);
                this.compositor.invalidateComposite();
                if (this.settings.syncStyle || this.settings.syncHighlight) this.broadcastSharedTheme();
                this.showHUDNotification(`Dynamic Bg: ${this.settings.domBgIdx + 1}/${dlen}`);
            }
            return true;
        }

        if (dynKeys && !utils.IsKeyPressed(VK_CTRL) && utils.IsKeyPressed(VK_ALT) && utils.IsKeyPressed(VK_SHIFT) && (key === VK_UP || key === VK_DOWN)) {
            const dir = key === VK_UP ? 1 : -1;
            const slen = Math.min(10, this.compositor.domColours.length);
            if (slen > 1) {
                this.settings.domStripeIdx = (this.settings.domStripeIdx + dir + slen) % slen;
                this.sm.setNow(SettingsManager.PROPERTY_KEYS.DOM_STRIPE, this.settings.domStripeIdx);
                this.themeManager.updateDynamicPalette(this.settings, this.compositor);
                this.compositor.invalidateComposite();
                if (this.settings.syncStyle || this.settings.syncHighlight) this.broadcastSharedTheme();
                this.showHUDNotification(`Row Stripe: ${this.settings.domStripeIdx + 1}/${slen}`);
            }
            return true;
        }

        if (this.searchFocused) {
            if (utils.IsKeyPressed(VK_CTRL) && key === 0x56) {
                try {
                    const clip = utils.GetClipboardText();
                    if (typeof clip === 'string' && clip) {
                        this.libraryStore.searchQuery += clip.replace(/[\r\n]+/g, ' ').toLowerCase();
                        this.libraryStore.applyFilter(this.libraryStore.searchQuery, this.settings.viewMode);
                        this.virtualTree.restoreSelection(this.libraryStore);
                        this.updateGlobalSelection();
                        this.virtualTree.scroll = 0;
                        this.rebuildLayout();
                        return true;
                    }
                } catch (e) {
                    Debug.log('LibraryOmniController.clipboard', e);
                }
            }
            if (key === VK_RETURN) {
                this.setSearchFocus(false);
                return true;
            }
            if (key === VK_UP || key === VK_DOWN || key === VK_PAGE_UP || key === VK_PAGE_DOWN) {
                this.setSearchFocus(false);
            } else {
                return false;
            }
        }

        if (utils.IsKeyPressed(VK_CTRL) && key === 0x41) {
            this.virtualTree.selectedIndices.clear();
            this.virtualTree.selectedKeys.clear();
            this.libraryStore.flatNodes.forEach((node, i) => {
                this.virtualTree.selectedIndices.add(i);
                this.virtualTree.selectedKeys.add(this.virtualTree.getNodeKey(node));
            });
            this.updateGlobalSelection();
            this.requestRepaint();
            return true;
        }

        if (utils.IsKeyPressed(VK_CTRL) && key === 0x51) {
            const hList = this.getSelectionHandles();
            if (hList) {
                try { this.addToPlaybackQueue(hList); }
                finally { if (typeof hList.Dispose === 'function') { try { hList.Dispose(); } catch {} } }
            }
            return true;
        }

        if (key === VK_RETURN) {
            if (this.virtualTree.cursor >= 0 && this.virtualTree.cursor < this.libraryStore.flatNodes.length) {
                this.playSelectedNode(this.libraryStore.flatNodes[this.virtualTree.cursor]);
            }
            return true;
        }

        const total = this.libraryStore.flatNodes.length;
        if (!total) return false;

        const isNavKey = !utils.IsKeyPressed(VK_CTRL) && !utils.IsKeyPressed(VK_ALT) &&
            (key === VK_UP || key === VK_DOWN || key === VK_PAGE_UP || key === VK_PAGE_DOWN || key === VK_HOME || key === VK_END);

        if (isNavKey && utils.IsKeyPressed(VK_SHIFT)) {
            const cur = this.virtualTree.cursor >= 0 ? this.virtualTree.cursor : 0;
            let next = cur;
            if      (key === VK_UP)        next = Math.max(0, cur - 1);
            else if (key === VK_DOWN)      next = Math.min(total - 1, cur + 1);
            else if (key === VK_PAGE_UP)   next = Math.max(0, cur - 10);
            else if (key === VK_PAGE_DOWN) next = Math.min(total - 1, cur + 10);
            else if (key === VK_HOME)      next = 0;
            else if (key === VK_END)       next = total - 1;

            const anchor = this.virtualTree.selectionAnchor >= 0 ? this.virtualTree.selectionAnchor : cur;
            const lo = Math.min(anchor, next), hi = Math.max(anchor, next);
            this.virtualTree.selectedIndices.clear();
            this.virtualTree.selectedKeys.clear();
            for (let i = lo; i <= hi; i++) {
                this.virtualTree.selectedIndices.add(i);
                this.virtualTree.selectedKeys.add(this.virtualTree.getNodeKey(this.libraryStore.flatNodes[i]));
            }
            this.virtualTree.setCursor(next, this.libraryStore);
            this.virtualTree.ensureVisible(next, this.layoutMetrics, total);

            const node = this.libraryStore.flatNodes[next];
            if (node?.data) {
                const ref = this.artRefForNode(node);
                this.triggerArtworkFollow(ref.dir, ref.handle);
            }

            this.updateGlobalSelection();
            this.requestRepaint();
            return true;
        }

        if (isNavKey) {
            const cur = this.virtualTree.cursor >= 0 ? this.virtualTree.cursor : 0;
            let next = cur;
            if      (key === VK_UP)        next = Math.max(0, cur - 1);
            else if (key === VK_DOWN)      next = Math.min(total - 1, cur + 1);
            else if (key === VK_PAGE_UP)   next = Math.max(0, cur - 10);
            else if (key === VK_PAGE_DOWN) next = Math.min(total - 1, cur + 10);
            else if (key === VK_HOME)      next = 0;
            else if (key === VK_END)       next = total - 1;

            this.virtualTree.clearSelection();
            this.virtualTree.selectedIndices.add(next);
            this.virtualTree.selectedKeys.add(this.virtualTree.getNodeKey(this.libraryStore.flatNodes[next]));
            this.virtualTree.setCursor(next, this.libraryStore);
            this.virtualTree.selectionAnchor = next;
            this.virtualTree.ensureVisible(next, this.layoutMetrics, total);

            const node = this.libraryStore.flatNodes[next];
            if (node?.data) {
                const ref = this.artRefForNode(node);
                this.triggerArtworkFollow(ref.dir, ref.handle);
            }

            this.updateGlobalSelection();
            if (!fb.IsPlaying) this.sendSelectionToPlaylist(40);
            this.requestRepaint();
            return true;
        }
        return false;
    }

    onChar(code) {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return false;
        if (!this.searchFocused || code === 27) return false;

        if (code === 8) {
            this.libraryStore.searchQuery = this.libraryStore.searchQuery.slice(0, -1);
        } else if (code === 127) {
            this.libraryStore.searchQuery = this.libraryStore.searchQuery.replace(/\s*\S+$/, '');
        } else if (code >= 32) {
            this.libraryStore.searchQuery += String.fromCharCode(code).toLowerCase();
        } else {
            return false;
        }
        this.requestRepaint();

        if (this.#searchDebounceTimer) window.ClearTimeout(this.#searchDebounceTimer);
        this.#searchDebounceTimer = window.SetTimeout(() => {
            this.#searchDebounceTimer = null;
            if (this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;
            this.libraryStore.applyFilter(this.libraryStore.searchQuery, this.settings.viewMode);
            this.virtualTree.restoreSelection(this.libraryStore);
            this.updateGlobalSelection();
            this.virtualTree.scroll = 0;
            this.rebuildLayout();
        }, 180);

        return true;
    }

    onFocus(focused) {
        if (this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;
        if (!focused) {
            this.setSearchFocus(false);
        }
        this.requestRepaint();
    }

    // ========================================================================================
    // PLAYBACK & LIBRARY CALLBACKS
    // ========================================================================================
    onPlaybackStarting(cmd, isPaused) {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;
        this.libraryStore.isPaused = Boolean(isPaused);
        this.virtualTree.clearSelection();
        this.virtualTree.hoveredIndex = -1;
        this.updateGlobalSelection();
        this.requestRepaint();
    }

    onPlaybackNewTrack(metadb) {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;
        this.virtualTree.clearSelection();
        this.virtualTree.hoveredIndex = -1;
        this.updateGlobalSelection();
        this.libraryStore.updatePlayingState(metadb);
        if (metadb && (this.themeManager.needsBlurBg(this.settings) || this.themeManager.needsColours(this.settings))) {
            this.loadArtworkForHandle(metadb);
        }
        this.requestRepaint();
    }

    onPlaybackStop(reason) {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;
        if (reason === 2) return;
        this.libraryStore.updatePlayingState(null);
        this.libraryStore.isPaused = false;
        this.restoreLastAlbum();
        this.requestRepaint();
    }

    onPlaybackPause(status) {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;
        this.libraryStore.isPaused = Boolean(status);
        this.requestRepaint();
    }

    onLibraryItemsAdded() {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;
        this.libraryStore.diskCache.invalidate();
        this.markDataDirty(200);
    }

    onLibraryItemsRemoved() {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;
        this.libraryStore.diskCache.invalidate();
        this.markDataDirty(150);
    }

    onLibraryItemsChanged(handleList, fromhook) {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE || fromhook) return;
        this.libraryStore.diskCache.invalidate();
        this.markDataDirty(250);
    }

    onMetadbChanged(handles, fromhook) {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;
        if (!fromhook) {
            this.libraryStore.diskCache.invalidate();
            this.markDataDirty(200);
        }
        this.requestRepaint();
    }

    onGetAlbumArtDone(metadb, artId, img, imagePath) {
        let validImg = img;
        if (validImg && (validImg.Width <= 0 || validImg.Height <= 0)) {
            if (typeof validImg.Dispose === 'function') { try { validImg.Dispose(); } catch {} }
            validImg = null;
        }

        if (this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) {
            if (validImg && typeof validImg.Dispose === 'function') try { validImg.Dispose(); } catch {}
            return;
        }

        if (!this.#expectedAsyncToken || this.#expectedAsyncToken !== this.#artSearchToken ||
            (this.#expectedAsyncRawPath && metadb?.RawPath && metadb.RawPath !== this.#expectedAsyncRawPath)) {
            if (validImg && typeof validImg.Dispose === 'function') try { validImg.Dispose(); } catch {}
            return;
        }

        this.#expectedAsyncToken = 0;
        this.#expectedAsyncRawPath = '';

        let dir = '';
        if (metadb && TitleFormatPipeline.dirPath) {
            try { dir = TitleFormatPipeline.dirPath.EvalWithMetadb(metadb) || ''; } catch {}
        }
        const key = (this.compositor.pendingArtKey && this.compositor.pendingArtKey.token === this.#artSearchToken)
            ? this.compositor.pendingArtKey.key
            : (metadb ? this.scanner.getIdentityKey(metadb, dir, TitleFormatPipeline.album, TitleFormatPipeline.discNum) : '');
        this.compositor.pendingArtKey = { token: 0, key: '', rawPath: '' };

        if (validImg) {
            if (key) {
                if (imagePath && this.scanner.isImageFilePath(imagePath)) {
                    this.scanner.setCachedArtPath(key, imagePath);
                } else {
                    this.scanner.setCachedArtPath(key, { embedded: true });
                }
            }
            this.setArtworkImage(validImg, dir || this.compositor.lastFolderPath, key, imagePath || '');
        } else {
            if (key) {
                this.scanner.setCachedArtPath(key, { isNone: true });
            }
            this.compositor.clearArtwork(dir || this.compositor.lastFolderPath, key);
            this.themeManager.updateDynamicPalette(this.settings, this.compositor);
            this.requestRepaint();
        }
    }

    onLoadImageDone(cookie, image) {
        if (this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) {
            if (image && typeof image.Dispose === 'function') try { image.Dispose(); } catch {}
            return;
        }
        if (!this.#imgLoader.onLoadImageDone(cookie, image)) {
            if (image && typeof image.Dispose === 'function') try { image.Dispose(); } catch {}
        }
    }

    onNotifyData(name, info) {
        if (this.#lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;

        if (name === 'OmniClearSelection') {
            this.virtualTree.clearSelection();
            this.virtualTree.hoveredIndex = -1;
            this.updateGlobalSelection();
            this.requestRepaint();
            return;
        }

        if (name === 'OmniThemeSync' && info) {
            let syncInfo = null;
            try { syncInfo = JSON.parse(JSON.stringify(info)); } catch { syncInfo = null; }
            if (!syncInfo || typeof syncInfo !== 'object') return;

            let styleChanged = false;
            let layoutChanged = false;
            let hlChanged = false;
            let crtChanged = false;
            let crtLayoutChanged = false;
            let crtPaletteChanged = false;
            let procChanged = false;
            let procLayoutChanged = false;

            if (this.settings.syncStyle) {
                if (syncInfo.style !== undefined) {
                    const v = GdiUtils.clamp(syncInfo.style, 0, ThemeManager.STYLES.length - 1);
                    if (v !== this.settings.style) { this.settings.style = v; this.sm.setNow(SettingsManager.PROPERTY_KEYS.STYLE, v); styleChanged = true; }
                }
                if (syncInfo.layout !== undefined) {
                    const l = GdiUtils.clamp(syncInfo.layout, 0, ThemeManager.LAYOUTS.length - 1);
                    if (l !== this.settings.layout) { this.settings.layout = l; this.sm.setNow(SettingsManager.PROPERTY_KEYS.LAYOUT, l); layoutChanged = true; }
                }
                if (syncInfo.procBezelMode !== undefined && (syncInfo.procBezelMode | 0) !== this.settings.procBezelMode) {
                    this.settings.procBezelMode = GdiUtils.clamp(syncInfo.procBezelMode | 0, 0, ProceduralBezelEngine.PRESET_NAMES.length - 1);
                    this.sm.setNow('Omni.ProcBezelMode', this.settings.procBezelMode);
                    procChanged = true;
                    procLayoutChanged = true;
                }
                if (syncInfo.procBezelSize !== undefined && (syncInfo.procBezelSize | 0) !== this.settings.procBezelSize) {
                    this.settings.procBezelSize = GdiUtils.clamp(syncInfo.procBezelSize | 0, 4, 40);
                    this.sm.setNow('Omni.ProcBezelSize', this.settings.procBezelSize);
                    procChanged = true;
                    procLayoutChanged = true;
                }
                if (syncInfo.procBezelColor !== undefined && (syncInfo.procBezelColor >>> 0) !== 0 && (syncInfo.procBezelColor >>> 0) !== (this.settings.procBezelColor >>> 0)) {
                    this.settings.procBezelColor = syncInfo.procBezelColor >>> 0;
                    this.sm.setNow('Omni.ProcBezelColor', this.settings.procBezelColor);
                    procChanged = true;
                }
                if (syncInfo.procBezelColorMode !== undefined && (syncInfo.procBezelColorMode | 0) !== this.settings.procBezelColorMode) {
                    this.settings.procBezelColorMode = GdiUtils.clamp(syncInfo.procBezelColorMode | 0, 0, 10);
                    this.sm.setNow('Omni.ProcBezelColorMode', this.settings.procBezelColorMode);
                    procChanged = true;
                }
                if (syncInfo.procBezelFrameColor !== undefined && (syncInfo.procBezelFrameColor >>> 0) !== 0 && (syncInfo.procBezelFrameColor >>> 0) !== (this.settings.procBezelFrameColor >>> 0)) {
                    this.settings.procBezelFrameColor = syncInfo.procBezelFrameColor >>> 0;
                    this.sm.setNow('Omni.ProcBezelFrameColor', this.settings.procBezelFrameColor);
                    procChanged = true;
                }
                if (syncInfo.procBezelAccentSync !== undefined && Boolean(syncInfo.procBezelAccentSync) !== this.settings.procBezelAccentSync) {
                    this.settings.procBezelAccentSync = Boolean(syncInfo.procBezelAccentSync);
                    this.sm.setNow('Omni.ProcBezelAccentSync', this.settings.procBezelAccentSync);
                    procChanged = true;
                }
                if (syncInfo.procBezelUniform !== undefined && Boolean(syncInfo.procBezelUniform) !== this.settings.procBezelUniform) {
                    this.settings.procBezelUniform = Boolean(syncInfo.procBezelUniform);
                    this.sm.setNow('Omni.ProcBezelUniform', this.settings.procBezelUniform);
                    procChanged = true;
                }
            }
            if (this.settings.syncCrt) {
                if (syncInfo.crtMode !== undefined && Boolean(syncInfo.crtMode) !== this.settings.crtMode) {
                    this.settings.crtMode = Boolean(syncInfo.crtMode);
                    this.sm.setNow('Omni.CrtMode', this.settings.crtMode);
                    crtChanged = true;
                    crtLayoutChanged = true;
                    crtPaletteChanged = true;
                }
                if (syncInfo.crtPhosphor !== undefined && (syncInfo.crtPhosphor | 0) !== this.settings.crtPhosphor) {
                    this.settings.crtPhosphor = GdiUtils.clamp(syncInfo.crtPhosphor | 0, 0, CrtOverlayEngine.PHOSPHORS.length - 1);
                    this.sm.setNow('Omni.CrtPhosphor', this.settings.crtPhosphor);
                    crtChanged = true;
                    crtPaletteChanged = true;
                }
                if (syncInfo.crtScanlines !== undefined && Boolean(syncInfo.crtScanlines) !== this.settings.crtScanlines) {
                    this.settings.crtScanlines = Boolean(syncInfo.crtScanlines);
                    this.sm.setNow('Omni.CrtScanlines', this.settings.crtScanlines);
                    crtChanged = true;
                }
                if (syncInfo.crtScanlineLevel !== undefined && (syncInfo.crtScanlineLevel | 0) !== this.settings.crtScanlineLevel) {
                    this.settings.crtScanlineLevel = GdiUtils.clamp(syncInfo.crtScanlineLevel | 0, 0, 2);
                    this.sm.setNow('Omni.CrtScanlineLevel', this.settings.crtScanlineLevel);
                    crtChanged = true;
                }
                if (syncInfo.crtMaskType !== undefined && (syncInfo.crtMaskType | 0) !== this.settings.crtMaskType) {
                    this.settings.crtMaskType = GdiUtils.clamp(syncInfo.crtMaskType | 0, 0, 3);
                    this.sm.setNow('Omni.CrtMaskType', this.settings.crtMaskType);
                    crtChanged = true;
                }
                if (syncInfo.crtBezel !== undefined && (syncInfo.crtBezel | 0) !== this.settings.crtBezel) {
                    this.settings.crtBezel = GdiUtils.clamp(syncInfo.crtBezel | 0, 0, 4);
                    this.sm.setNow('Omni.CrtBezel', this.settings.crtBezel);
                    crtChanged = true;
                    crtLayoutChanged = true;
                }
                if (syncInfo.crtBezelSize !== undefined && (syncInfo.crtBezelSize | 0) !== this.settings.crtBezelSize) {
                    this.settings.crtBezelSize = GdiUtils.clamp(syncInfo.crtBezelSize | 0, 4, 40);
                    this.sm.setNow('Omni.CrtBezelSize', this.settings.crtBezelSize);
                    crtChanged = true;
                    crtLayoutChanged = true;
                }
                if (syncInfo.crtCurvature !== undefined && (syncInfo.crtCurvature | 0) !== this.settings.crtCurvature) {
                    this.settings.crtCurvature = GdiUtils.clamp(syncInfo.crtCurvature | 0, 0, 100);
                    this.sm.setNow('Omni.CrtCurvature', this.settings.crtCurvature);
                    crtChanged = true;
                }
                if (syncInfo.crtVignette !== undefined && (syncInfo.crtVignette | 0) !== this.settings.crtVignette) {
                    this.settings.crtVignette = GdiUtils.clamp(syncInfo.crtVignette | 0, 0, 5);
                    this.sm.setNow('Omni.CrtVignette', this.settings.crtVignette);
                    crtChanged = true;
                }
                if (syncInfo.crtGlare !== undefined && Boolean(syncInfo.crtGlare) !== this.settings.crtGlare) {
                    this.settings.crtGlare = Boolean(syncInfo.crtGlare);
                    this.sm.setNow('Omni.CrtGlare', this.settings.crtGlare);
                    crtChanged = true;
                }
                if (syncInfo.crtGlow !== undefined && Boolean(syncInfo.crtGlow) !== this.settings.crtGlow) {
                    this.settings.crtGlow = Boolean(syncInfo.crtGlow);
                    this.sm.setNow('Omni.CrtGlow', this.settings.crtGlow);
                    crtChanged = true;
                }
                if (syncInfo.crtGlowLevel !== undefined && (syncInfo.crtGlowLevel | 0) !== this.settings.crtGlowLevel) {
                    this.settings.crtGlowLevel = GdiUtils.clamp(syncInfo.crtGlowLevel | 0, 0, 100);
                    this.sm.setNow('Omni.CrtGlowLevel', this.settings.crtGlowLevel);
                    crtChanged = true;
                }
            }
            if (this.settings.syncHighlight) {
                if (syncInfo.playColIdx !== undefined) {
                    const v = GdiUtils.clamp(syncInfo.playColIdx, 0, ThemeManager.PLAY_COLOURS.length - 1);
                    if (v !== this.settings.playColIdx) {
                        this.settings.playColIdx = v;
                        this.sm.setNow(SettingsManager.PROPERTY_KEYS.PLAY_COL, this.settings.playColIdx);
                        hlChanged = true;
                    }
                }
                if (syncInfo.playingTextColIdx !== undefined) {
                    const v = GdiUtils.clamp(syncInfo.playingTextColIdx, 0, ThemeManager.PLAY_COLOURS.length - 1);
                    if (v !== this.settings.playingTextColIdx) {
                        this.settings.playingTextColIdx = v;
                        this.sm.setNow('Shared.PlayingTextColIdx', this.settings.playingTextColIdx);
                        this.sm.setNow('user.playingTextColIdx', this.settings.playingTextColIdx);
                        hlChanged = true;
                    }
                }
                if (syncInfo.domHlIdx !== undefined) {
                    const v = GdiUtils.clamp(syncInfo.domHlIdx, 0, 9);
                    if (v !== this.settings.domHlIdx) { this.settings.domHlIdx = v; this.sm.setNow(SettingsManager.PROPERTY_KEYS.DOM_HL, v); hlChanged = true; }
                }
                if (syncInfo.domBgIdx !== undefined) {
                    const v = GdiUtils.clamp(syncInfo.domBgIdx, 0, 9);
                    if (v !== this.settings.domBgIdx) { this.settings.domBgIdx = v; this.sm.setNow(SettingsManager.PROPERTY_KEYS.DOM_BG, v); hlChanged = true; }
                }
                if (syncInfo.domStripeIdx !== undefined) {
                    const v = GdiUtils.clamp(syncInfo.domStripeIdx, 0, 9);
                    if (v !== this.settings.domStripeIdx) { this.settings.domStripeIdx = v; this.sm.setNow(SettingsManager.PROPERTY_KEYS.DOM_STRIPE, v); hlChanged = true; }
                }
                if (syncInfo.useCustomHighlightColor !== undefined && Boolean(syncInfo.useCustomHighlightColor) !== this.settings.useCustomHighlightColor) {
                    this.settings.useCustomHighlightColor = Boolean(syncInfo.useCustomHighlightColor);
                    this.sm.setNow('user.useCustomHighlightColor', this.settings.useCustomHighlightColor);
                    hlChanged = true;
                }
                if (syncInfo.customHighlightColor && (syncInfo.customHighlightColor >>> 0) !== (this.settings.customHighlightColor >>> 0)) {
                    this.settings.customHighlightColor = syncInfo.customHighlightColor >>> 0;
                    this.sm.setNow('user.customHighlightColor', this.settings.customHighlightColor);
                    hlChanged = true;
                }
            }
            if (styleChanged || layoutChanged || hlChanged || crtChanged || procChanged) {
                if (styleChanged) {
                    const syncedLayout = (this.settings.syncStyle && syncInfo.layout !== undefined)
                        ? GdiUtils.clamp(syncInfo.layout, 0, ThemeManager.LAYOUTS.length - 1)
                        : null;
                    this.loadStyleConfig(this.settings.style);
                    if (syncedLayout !== null && syncedLayout !== this.settings.layout) {
                        this.settings.layout = syncedLayout;
                        this.sm.setNow(SettingsManager.PROPERTY_KEYS.LAYOUT, syncedLayout);
                    }
                    if (!this.compositor.bg && (this.themeManager.needsBlurBg(this.settings) || this.themeManager.needsColours(this.settings))) {
                        this.compositor.lastArtKey = '';
                        if (fb.IsPlaying) {
                            const np = fb.GetNowPlaying();
                            if (np) this.loadArtworkForHandle(np);
                        } else {
                            this.restoreLastAlbum();
                        }
                    }
                }
                if (procChanged) this.procBezel.invalidate();
                if (crtChanged || procLayoutChanged) this.crtEngine.invalidate();
                if (styleChanged || hlChanged || crtPaletteChanged) {
                    this.themeManager.updateDynamicPalette(this.settings, this.compositor);
                    this.compositor.invalidateComposite();
                    this.applyStyle();
                } else if (layoutChanged || crtLayoutChanged || procLayoutChanged) {
                    this.rebuildLayout();
                }
                if (procChanged && this.settings.procBezelAccentSync) this.procBezel.invalidate();
                this.requestRepaint();
            }

            return;
        }

        if (name === 'PlayingTextCol') {
            if ((typeof info === 'number' || (typeof info === 'string' && info.trim() !== '')) && Number.isFinite(Number(info))) {
                this.settings.playingTextColIdx = GdiUtils.clamp(Math.trunc(Number(info)), 0, ThemeManager.PLAY_COLOURS.length - 1);
                this.sm.setNow('Shared.PlayingTextColIdx', this.settings.playingTextColIdx);
                this.sm.setNow('user.playingTextColIdx', this.settings.playingTextColIdx);
                this.requestRepaint();
            }
        } else if (name === 'ArtFolder') {
            if (typeof info === 'string' && info && (this.themeManager.needsBlurBg(this.settings) || this.themeManager.needsColours(this.settings)) && !fb.IsPlaying) {
                const folderPath = String(info);
                const targetNorm = folderPath.toLowerCase().replace(/[\\/]+$/, '');
                const targetRoot = this.scanner.getAlbumRootFolder(targetNorm);

                const handle = this.libraryStore.dirToTrackMap.get(targetNorm) || this.libraryStore.rootDirToTrackMap.get(targetRoot);
                if (handle) {
                    this.loadArtworkForHandle(handle, folderPath);
                }
            }
        }
    }

    dispose() {
        if (this.#lifecycle === LibraryOmniController.LIFECYCLE.SHUTDOWN) return;
        this.#lifecycle = LibraryOmniController.LIFECYCLE.SHUTDOWN;
        this.#artSearchToken++;
        this.#expectedAsyncToken = 0;
        this.#expectedAsyncRawPath = '';
        this.#imgLoader.clear();
        this.#stopBlinkTimer();

        if (this.#initTimer)           { window.ClearTimeout(this.#initTimer);           this.#initTimer = null; }
        if (this.#repaintTimer)        { window.ClearTimeout(this.#repaintTimer);        this.#repaintTimer = null; }
        if (this.#rebuildTimer)        { window.ClearTimeout(this.#rebuildTimer);        this.#rebuildTimer = null; }
        if (this.#artLoadTimer)        { window.ClearTimeout(this.#artLoadTimer);        this.#artLoadTimer = null; }
        if (this.#artFollowTimer)      { window.ClearTimeout(this.#artFollowTimer);      this.#artFollowTimer = null; }
        if (this.#searchDebounceTimer) { window.ClearTimeout(this.#searchDebounceTimer); this.#searchDebounceTimer = null; }
        if (this.#hudNotifyTimer)      { window.ClearTimeout(this.#hudNotifyTimer);      this.#hudNotifyTimer = null; }
        if (this.#sendPlaylistTimer)   { window.ClearTimeout(this.#sendPlaylistTimer);   this.#sendPlaylistTimer = null; }

        if (this.selectionHolder) {
            if (typeof this.selectionHolder.Dispose === 'function') { try { this.selectionHolder.Dispose(); } catch {} }
            this.selectionHolder = null;
        }

        this.libraryStore.clearRuntimeData();

        this.compositor.dispose();
        this.fontRegistry.dispose();
        this.textMeasurer.dispose();
        this.crtEngine.dispose();
        this.procBezel.dispose();
        this.bezelEngine.dispose();
        this.virtualTree.dispose();
        this.scanner.clearCaches();

        this.#saveAllSettings();
        if (this.compositor.lastFolderPath) {
            this.sm.setNow(SettingsManager.PROPERTY_KEYS.SAVED_FOLDER, this.compositor.lastFolderPath);
            this.sm.setNow(SettingsManager.PROPERTY_KEYS.LAST_FOLDER, this.compositor.lastFolderPath);
        }
        this.sm.shutdown();
    }
}

// ============================================================================================
// 15. GLOBAL SMP CALLBACK DISPATCH (LIFECYCLE GUARDED)
// ============================================================================================
const app = new LibraryOmniController();

function on_paint(gr) {
    app.onPaint(gr);
}

function on_size() {
    const dpiChanged = GdiUtils.refreshDpi();
    app.onSize(dpiChanged);
}

function on_mouse_lbtn_down(x, y) {
    app.onMouseLbtnDown(x, y);
}

function on_mouse_lbtn_up() {
    app.onMouseLbtnUp();
}

function on_mouse_move(x, y, mask) {
    app.onMouseMove(x, y, mask);
}

function on_mouse_leave() {
    app.onMouseLeave();
}

function on_mouse_wheel(step) {
    return app.onMouseWheel(step);
}

function on_mouse_lbtn_dblclk(x, y) {
    app.onMouseLbtnDblclk(x, y);
}

function on_mouse_rbtn_up(x, y, mask) {
    if (mask & 4) return false;
    return app.contextMenu.show(x, y);
}

function on_key_down(vkey) {
    return app.onKeyDown(vkey);
}

function on_char(code) {
    return app.onChar(code);
}

function on_focus(focused) {
    app.onFocus(focused);
}

function on_playback_starting(cmd, isPaused) {
    app.onPlaybackStarting(cmd, isPaused);
}

function on_playback_new_track(metadb) {
    app.onPlaybackNewTrack(metadb);
}

function on_playback_stop(reason) {
    app.onPlaybackStop(reason);
}

function on_playback_pause(status) {
    app.onPlaybackPause(status);
}

function on_library_items_added() {
    app.onLibraryItemsAdded();
}

function on_library_items_removed() {
    app.onLibraryItemsRemoved();
}

function on_library_items_changed(handleList, fromhook) {
    app.onLibraryItemsChanged(handleList, fromhook);
}

function on_metadb_changed(handles, fromhook) {
    app.onMetadbChanged(handles, fromhook);
}

function on_colours_changed() {
    if (app.lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;
    app.applyStyle();
    app.requestRepaint();
}

function on_font_changed() {
    if (app.lifecycle !== LibraryOmniController.LIFECYCLE.LIVE) return;
    GdiUtils.refreshDpi();
    ThemeManager.clearFontCache();
    app.handleDpiChange();
}

function on_get_album_art_done(metadb, artId, image, imagePath) {
    app.onGetAlbumArtDone(metadb, artId, image, imagePath);
}

function on_load_image_done(cookie, image, image_path) {
    app.onLoadImageDone(cookie, image);
}

function on_notify_data(name, info) {
    app.onNotifyData(name, info);
}

function on_script_unload() {
    if (app && typeof app.dispose === 'function') {
        app.dispose();
    }
}

// Initialize Application Engine
app.init();