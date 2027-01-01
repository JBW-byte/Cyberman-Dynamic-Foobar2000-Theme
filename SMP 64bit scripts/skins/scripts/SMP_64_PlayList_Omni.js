'use strict';

/*
 * ==============================================================================================
 * SMP 64bit Playlist Omni v2.8 (Production Hardened, Zero-Idle & CRT Retro Architecture)
 * Pre-Baked Rating Sprite Strips, High-Speed Virtualized Playlist Surface & CRT FX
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

window.DefineScript('Playlist_Omni', {
    author: 'L.E.D.',
    version: '2.8',
    features: { grab_focus: true, drag_n_drop: true }
});

if ('DrawMode' in window) window.DrawMode = 0; //  0 = GDI+, 1 = Direct2D JSplitter
if ('DlgCode'  in window) window.DlgCode  = 0x0004; // DLGC_WANTALLKEYS: Captures arrow keys and modifier shortcuts

// ============================================================================================
// 0. DIAGNOSTIC LOGGING SUBSYSTEM
// ============================================================================================
class Debug {
    static #enabled = Boolean(window.GetProperty('Playlist.DebugLogging', false));

    static get enabled() {
        return this.#enabled;
    }

    static set enabled(v) {
        this.#enabled = Boolean(v);
        try { window.SetProperty('Playlist.DebugLogging', this.#enabled); } catch {}
    }

    static log(scope, e) {
        if (this.#enabled) {
            const msg = (e instanceof Error) ? (e.stack || e.message) : (e?.message || e);
            console.log(`[PlaylistOmni:${scope}]`, msg);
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
// 2. RESOURCE MANAGERS (FONTS, TEXT MEASUREMENT & SPRITE BAKING)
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
        } catch (e) {
            Debug.log('FontRegistry.get.primary', e);
            try {
                font = gdi.Font('Segoe UI', Math.max(8, roundedSize), 0);
            } catch (e2) {
                Debug.log('FontRegistry.get.fallback', e2);
            }
        }

        if (font) {
            this.#cache.set(key, font);
            if (this.#cache.size > this.#maxSize) {
                for (const k of this.#cache.keys()) {
                    const cand = this.#cache.get(k);
                    if (cand && this.#protected.has(cand)) continue;
                    if (cand && typeof cand.Dispose === 'function') {
                        try { cand.Dispose(); } catch (e) { Debug.log('FontRegistry.evict', e); }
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

// --------------------------------------------------------------------------------------------
// PRE-BAKED SPRITE ENGINES (Ratings & Header Arrows with RawBitmap Hardware Acceleration)
// --------------------------------------------------------------------------------------------
class RatingSpriteManager {
    #sprites = [];
    #rawSprites = [];
    #starWidth = 0;
    #stripWidth = 0;
    #stripHeight = 0;
    #key = '';

    get starWidth()   { return this.#starWidth; }
    get stripWidth()  { return this.#stripWidth; }
    get stripHeight() { return this.#stripHeight; }

    getSprite(rating) {
        const r = GdiUtils.clamp(rating | 0, 0, 5);
        return this.#sprites[r] || null;
    }

    getRawSprite(rating) {
        const r = GdiUtils.clamp(rating | 0, 0, 5);
        return this.#rawSprites[r] || null;
    }

    rebuild(font, starColor, emptyColor, textMeasurer) {
        if (!font) return;
        const sW = Math.ceil(textMeasurer.get('\u2605', font));
        if (sW <= 0) return;

        const totalW = Math.ceil(sW * 5);
        const totalH = Math.ceil(font.Height + GdiUtils.scale(2));
        const key = `${sW}|${totalH}|${starColor}|${emptyColor}|${font.Name}|${font.Height}|${font.Style}|${GdiUtils.dpiScale}`;
        if (this.#key === key && this.#sprites.length === 6) return;

        this.dispose();
        this.#key = key;
        this.#starWidth = sW;
        this.#stripWidth = totalW;
        this.#stripHeight = totalH;

        for (let score = 0; score <= 5; score++) {
            let bmp = null;
            try {
                bmp = gdi.CreateImage(totalW, totalH);
                if (!bmp) throw new Error('CreateImage(rating) failed');
                const g = bmp.GetGraphics();
                if (!g) throw new Error('GetGraphics(rating) failed');
                try {
                    g.SetTextRenderingHint(4);
                    let sx = 0;
                    for (let si = 0; si < 5; si++) {
                        const char = si < score ? '\u2605' : '\u2606';
                        const col  = si < score ? starColor : emptyColor;
                        g.DrawString(char, font, col, sx, 0, sW + GdiUtils.scale(2), totalH);
                        sx += sW;
                    }
                } finally {
                    try { bmp.ReleaseGraphics(g); } catch {}
                }
                this.#sprites[score] = bmp;
                if (typeof bmp.CreateRawBitmap === 'function') {
                    try { this.#rawSprites[score] = bmp.CreateRawBitmap(); } catch { this.#rawSprites[score] = null; }
                } else {
                    this.#rawSprites[score] = null;
                }
            } catch (e) {
                Debug.log('RatingSpriteManager.rebuild', e);
                if (bmp && typeof bmp.Dispose === 'function') { try { bmp.Dispose(); } catch {} }
                this.#sprites[score] = null;
                this.#rawSprites[score] = null;
            }
        }
    }

    dispose() {
        for (const raw of this.#rawSprites) {
            if (raw && typeof raw.Dispose === 'function') { try { raw.Dispose(); } catch {} }
        }
        for (const bmp of this.#sprites) {
            if (bmp && typeof bmp.Dispose === 'function') { try { bmp.Dispose(); } catch {} }
        }
        this.#rawSprites = [];
        this.#sprites = [];
        this.#key = '';
    }
}

class HeaderArrowSpriteManager {
    #sprCollapsed = null;
    #rawCollapsed = null;
    #sprExpanded  = null;
    #rawExpanded  = null;
    #arrowWidth   = 0;
    #arrowHeight  = 0;
    #key = '';

    get width()  { return this.#arrowWidth; }
    get height() { return this.#arrowHeight; }

    getSprite(isCollapsed) {
        return isCollapsed ? this.#sprCollapsed : this.#sprExpanded;
    }

    getRawSprite(isCollapsed) {
        return isCollapsed ? this.#rawCollapsed : this.#rawExpanded;
    }

    rebuild(font, color, textMeasurer) {
        if (!font) return;
        const arrow = '\u25B6 ';
        const aW = Math.ceil(textMeasurer.get(arrow, font) + GdiUtils.scale(4));
        const aH = Math.ceil(font.Height + GdiUtils.scale(2));
        if (aW <= 0 || aH <= 0) return;
        const key = `${aW}|${aH}|${color}|${font.Name}|${font.Height}|${font.Style}|${GdiUtils.dpiScale}`;
        if (this.#key === key && this.#sprCollapsed && this.#sprExpanded) return;

        this.dispose();
        this.#key = key;
        this.#arrowWidth = aW;
        this.#arrowHeight = aH;

        const bake = (char) => {
            let bmp = null, raw = null;
            try {
                bmp = gdi.CreateImage(aW, aH);
                if (!bmp) return { bmp: null, raw: null };
                const g = bmp.GetGraphics();
                if (!g) {
                    if (typeof bmp.Dispose === 'function') { try { bmp.Dispose(); } catch {} }
                    return { bmp: null, raw: null };
                }
                try {
                    g.SetTextRenderingHint(4);
                    g.DrawString(char, font, color, 0, 0, aW, aH, 0x01000000);
                } finally {
                    try { bmp.ReleaseGraphics(g); } catch {}
                }
                if (typeof bmp.CreateRawBitmap === 'function') {
                    try { raw = bmp.CreateRawBitmap(); } catch {}
                }
                return { bmp, raw };
            } catch (e) {
                Debug.log('HeaderArrowSpriteManager.bake', e);
                if (bmp && typeof bmp.Dispose === 'function') { try { bmp.Dispose(); } catch {} }
                return { bmp: null, raw: null };
            }
        };

        const c = bake('\u25B6 ');
        const e = bake('\u25BC ');
        this.#sprCollapsed = c.bmp;
        this.#rawCollapsed = c.raw;
        this.#sprExpanded  = e.bmp;
        this.#rawExpanded  = e.raw;
    }

    dispose() {
        const free = bmp => { if (bmp && typeof bmp.Dispose === 'function') { try { bmp.Dispose(); } catch {} } };
        free(this.#rawCollapsed);
        free(this.#rawExpanded);
        free(this.#sprCollapsed);
        free(this.#sprExpanded);
        this.#rawCollapsed = null;
        this.#rawExpanded  = null;
        this.#sprCollapsed = null;
        this.#sprExpanded  = null;
        this.#key = '';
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

                // 1b. Bicubic Column-Sliced Curved Scanlines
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

                // 1c. Screen-Wide Phosphor Halation / Tube Bloom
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
// 2C. PROCEDURAL BEZEL ENGINE (19 ARCHITECTURAL HARDWARE FRAMES + TILE CACHE)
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
    #headerArt = null;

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
    #headerArtH = 0;
    #headerArtDirty = true;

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
    get headerArt()       { return this.#headerArt; }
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
                try { scheme = JSON.parse(target.GetColourSchemeJSON(10)); } catch (e) { Debug.log('LayerCompositor.GetColourSchemeJSON', e); }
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
        this.#headerArtDirty = true;
        if (rawPath !== undefined) this.#lastArtPath = rawPath;
        if (artKey !== undefined) this.#lastArtKey = artKey;
        this.invalidate(folder);
    }

    clearArtwork(folder, artKey = '') {
        if (this.#bg && typeof this.#bg.Dispose === 'function') { try { this.#bg.Dispose(); } catch {} }
        this.#bg = null;
        this.#headerArtDirty = true;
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

    buildComposite(w, h, s, config, blurMode) {
        if (this.#compositeValid && this.#compositeImg && this.#compositeW === w && this.#compositeH === h &&
            this.#compositeArtVersion === this.#artVersion && this.#compositeBlurVersion === this.#blurVersion) return;

        const failKey = `${w}|${h}|${this.#artVersion}|${this.#blurVersion}|${config.style}|${config.bgAlpha}|${config.useCustomStyleColors ? 1 : 0}|${config.crtMode ? 1 : 0}|${config.crtPhosphor | 0}`;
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
                const crtPal = CrtOverlayEngine.getPhosphor(config);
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
                } else if (config.useCustomStyleColors) {
                    g.FillSolidRect(0, 0, w, h, config.customStyleBackgroundColor);
                } else {
                    if (s.bg === 'art' || blurMode) {
                        if (this.#valid && this.#blurredImg && this.#blurredImg.Width > 0 && this.#blurredImg.Height > 0) {
                            g.DrawImage(this.#blurredImg, 0, 0, w, h, 0, 0, this.#blurredImg.Width, this.#blurredImg.Height);
                        } else {
                            g.FillSolidRect(0, 0, w, h, s.panelBg);
                        }
                        if (config.bgAlpha > 0) {
                            g.FillSolidRect(0, 0, w, h, GdiUtils.RGBA(0, 0, 0, config.bgAlpha));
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

    buildHeaderArt(h, headerCollapsed, showArt, isTerminalTech) {
        if (!this.#bg || this.#bg.Width <= 0 || this.#bg.Height <= 0 || headerCollapsed || !showArt || isTerminalTech) {
            if (this.#headerArt && typeof this.#headerArt.Dispose === 'function') { try { this.#headerArt.Dispose(); } catch {} }
            this.#headerArt = null;
            this.#headerArtH = h;
            this.#headerArtDirty = false;
            return;
        }
        if (!this.#headerArtDirty && this.#headerArt && this.#headerArtH === h) return;
        if (this.#headerArt && typeof this.#headerArt.Dispose === 'function') { try { this.#headerArt.Dispose(); } catch {} }
        this.#headerArt = null;

        const pad = Math.max(GdiUtils.scale(4), Math.floor(h / 10));
        const artSize = Math.max(0, h - pad * 2);
        if (artSize <= 10) {
            this.#headerArtH = h;
            this.#headerArtDirty = false;
            return;
        }

        try {
            const bw = this.#bg.Width, bh = this.#bg.Height;
            let targetW = artSize, targetH = artSize;
            if (bw > bh) targetH = Math.max(1, Math.round(artSize * (bh / bw)));
            else targetW = Math.max(1, Math.round(artSize * (bw / bh)));
            this.#headerArt = this.#bg.Resize(targetW, targetH);
            this.#headerArtH = h;
            this.#headerArtDirty = false;
        } catch (e) {
            Debug.log('LayerCompositor.buildHeaderArt', e);
        }
    }

    dispose() {
        [this.#bg, this.#blurredImg, this.#compositeImg, this.#compositeRawBmp, this.#headerArt].forEach(img => {
            if (img && typeof img.Dispose === 'function') try { img.Dispose(); } catch {}
        });
        this.#bg = null;
        this.#blurredImg = null;
        this.#compositeImg = null;
        this.#compositeRawBmp = null;
        this.#headerArt = null;
        this.#headerArtDirty = true;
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
        const names = this.listBezelNames();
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

    static isHandleInFolder(handle, folder) {
        if (!handle || !folder) return false;
        let trackDir = '';
        try {
            if (handle.Path) {
                const lastSlash = Math.max(handle.Path.lastIndexOf('\\'), handle.Path.lastIndexOf('/'));
                if (lastSlash > 0) trackDir = handle.Path.substring(0, lastSlash).toLowerCase();
            }
            if (!trackDir && TitleFormatPipeline?.dirPath) {
                trackDir = (TitleFormatPipeline.dirPath.EvalWithMetadb(handle) || '').toLowerCase();
            }
        } catch (e) {
            Debug.log('DiscoveryScanner.isHandleInFolder', e);
            return false;
        }

        trackDir = trackDir.replace(/[\\/]+$/, '');
        const targetDir = folder.toLowerCase().replace(/[\\/]+$/, '');
        if (!trackDir || !targetDir) return false;

        return trackDir === targetDir ||
               trackDir.startsWith(`${targetDir}\\`) ||
               trackDir.startsWith(`${targetDir}/`) ||
               DiscoveryScanner.getAlbumRootFolder(trackDir) === DiscoveryScanner.getAlbumRootFolder(targetDir);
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
    static album       = this.safeTF('[%album%]');
    static date        = this.safeTF('[%date%]');
    static trackNum    = this.safeTF('[%tracknumber%]');
    static dirPath     = this.safeTF('$directory_path(%path%)');
    static folder      = this.safeTF('$directory(%path%)');
    static discSub     = this.safeTF('[%discsubtitle%]');
    static discNum     = this.safeTF('[%discnumber%]');
    static artCompound = this.safeTF('$directory_path(%path%)\x01%artist%\x01%album%\x01$directory(%path%)\x01%discnumber%');

    static compoundPlaylist = this.safeTF(
        '[%title%]\x01[%tracknumber%]\x01[%discnumber%]\x01[%length%]\x01[%album%]\x01[%artist%]\x01' +
        '[%album artist%]\x01[%date%]\x01$directory_path(%path%)\x01[%discsubtitle%]\x01$directory(%path%)\x01' +
        '$max($if2(%play_count%,0),$if2(%lastfm_play_count%,0))\x01[%rating%]\x01[%bitrate%]\x01[%samplerate%]\x01' +
        '[%__bitspersample%]\x01[%channels%]\x01[%codec%]'
    );
}

// ============================================================================================
// 7. SETTINGS STORAGE, SCHEMA & CONFIGURATION
// ============================================================================================
class SettingsManager {
    static PROPERTY_KEYS = Object.freeze({
        LAYOUT: 'Layout',
        STYLE: 'Style',
        SHOW_ART: 'Show Art',
        SHOW_ARTIST: 'Show Artist In Rows',
        SHOW_ALBUM_HDRS: 'Show Album Headers',
        BLUR: 'Blur Radius',
        BG_ALPHA: 'Background Alpha',
        DOM_BG: 'Dynamic Bg Index',
        DOM_HL: 'Dynamic Highlight Index',
        DOM_STRIPE: 'Dynamic Stripe Index',
        ICON: 'Play Icon',
        ICON_BLINK: 'Play Icon Blink',
        SHOW_IND: 'Show Playing Indicator',
        FONT: 'Font Family',
        CUSTOM_FONT: 'Custom Font Family',
        HDR_SIZE: 'Header Font Size',
        TRK_SIZE: 'Track Font Size',
        ALB_SIZE: 'Album Font Size',
        LAST_FOLDER: 'Last Folder Path',
        SAVED_FOLDER: 'RP.SavedFolder',
        HDR_COLLAPSED: 'Header Collapsed',
        PLAY_COL: 'Play Colour',
        SAVED_ACCENT: 'PL.SavedAccent',
        BORDER_SIZE: 'Playlist.BorderSize',
        BORDER_LEFT: 'Playlist.BorderLeft',
        BORDER_RIGHT: 'Playlist.BorderRight',
        BORDER_TOP: 'Playlist.BorderTop',
        BORDER_BOTTOM: 'Playlist.BorderBottom',
        BORDER_COL: 'Playlist.BorderColor',
        PAD_LEFT: 'Playlist.PadLeft',
        PAD_RIGHT: 'Playlist.PadRight',
        PAD_TOP: 'Playlist.PadTop',
        PAD_BOTTOM: 'Playlist.PadBottom'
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
        { key: 'layout',                     prop: SettingsManager.PROPERTY_KEYS.LAYOUT,          type: 'int',   def: 1,     min: 0, max: 3 },
        { key: 'style',                      prop: SettingsManager.PROPERTY_KEYS.STYLE,           type: 'int',   def: 0,     min: 0, max: 21 },
        { key: 'showArt',                    prop: SettingsManager.PROPERTY_KEYS.SHOW_ART,        type: 'bool',  def: true },
        { key: 'showArtist',                 prop: SettingsManager.PROPERTY_KEYS.SHOW_ARTIST,     type: 'bool',  def: true },
        { key: 'showAlbumHeaders',           prop: SettingsManager.PROPERTY_KEYS.SHOW_ALBUM_HDRS, type: 'bool',  def: true },
        { key: 'blurRadius',                 prop: SettingsManager.PROPERTY_KEYS.BLUR,            type: 'int',   def: 220,   min: 0, max: 240 },
        { key: 'bgAlpha',                    prop: SettingsManager.PROPERTY_KEYS.BG_ALPHA,        type: 'int',   def: 8,     min: 0, max: 255 },
        { key: 'domBgIdx',                   prop: SettingsManager.PROPERTY_KEYS.DOM_BG,          type: 'int',   def: 1,     min: 0, max: 9 },
        { key: 'domHlIdx',                   prop: SettingsManager.PROPERTY_KEYS.DOM_HL,          type: 'int',   def: 0,     min: 0, max: 9 },
        { key: 'domStripeIdx',               prop: SettingsManager.PROPERTY_KEYS.DOM_STRIPE,      type: 'int',   def: 2,     min: 0, max: 9 },
        { key: 'playIcon',                   prop: SettingsManager.PROPERTY_KEYS.ICON,            type: 'int',   def: 3,     min: 0, max: 3,   resetAll: true },
        { key: 'playIconBlink',              prop: SettingsManager.PROPERTY_KEYS.ICON_BLINK,      type: 'bool',  def: false, resetAll: true },
        { key: 'showPlayingIndicator',       prop: SettingsManager.PROPERTY_KEYS.SHOW_IND,        type: 'bool',  def: false, resetAll: true },
        { key: 'fontFamily',                 prop: SettingsManager.PROPERTY_KEYS.FONT,            type: 'str',   def: 'Segoe UI Semibold', nonEmpty: true },
        { key: 'customFont',                 prop: SettingsManager.PROPERTY_KEYS.CUSTOM_FONT,     type: 'str',   def: '',    resetAll: true },
        { key: 'headerFontSizePx',           prop: SettingsManager.PROPERTY_KEYS.HDR_SIZE,        type: 'int',   def: 28,    min: 8, max: 120 },
        { key: 'trackFontSizePx',            prop: SettingsManager.PROPERTY_KEYS.TRK_SIZE,        type: 'int',   def: 20,    min: 8, max: 80 },
        { key: 'albumFontSizePx',            prop: SettingsManager.PROPERTY_KEYS.ALB_SIZE,        type: 'int',   def: 20,    min: 8, max: 100 },

        { key: 'borderSize',                 prop: SettingsManager.PROPERTY_KEYS.BORDER_SIZE,     type: 'int',   def: 0,     min: 0, max: 200 },
        { key: 'borderLeft',                 prop: SettingsManager.PROPERTY_KEYS.BORDER_LEFT,     type: 'int',   def: 0,     min: 0, max: 200, legacyProp: SettingsManager.PROPERTY_KEYS.BORDER_SIZE },
        { key: 'borderRight',                prop: SettingsManager.PROPERTY_KEYS.BORDER_RIGHT,    type: 'int',   def: 0,     min: 0, max: 200, legacyProp: SettingsManager.PROPERTY_KEYS.BORDER_SIZE },
        { key: 'borderTop',                  prop: SettingsManager.PROPERTY_KEYS.BORDER_TOP,      type: 'int',   def: 0,     min: 0, max: 200, legacyProp: SettingsManager.PROPERTY_KEYS.BORDER_SIZE },
        { key: 'borderBottom',               prop: SettingsManager.PROPERTY_KEYS.BORDER_BOTTOM,   type: 'int',   def: 0,     min: 0, max: 200, legacyProp: SettingsManager.PROPERTY_KEYS.BORDER_SIZE },
        { key: 'borderColor',                prop: SettingsManager.PROPERTY_KEYS.BORDER_COL,      type: 'color', def: GdiUtils.RGB(32, 32, 32) },
        { key: 'padLeft',                    prop: SettingsManager.PROPERTY_KEYS.PAD_LEFT,        type: 'int',   def: 0,     min: 0, max: 200 },
        { key: 'padRight',                   prop: SettingsManager.PROPERTY_KEYS.PAD_RIGHT,       type: 'int',   def: 0,     min: 0, max: 200 },
        { key: 'padTop',                     prop: SettingsManager.PROPERTY_KEYS.PAD_TOP,         type: 'int',   def: 0,     min: 0, max: 200 },
        { key: 'padBottom',                  prop: SettingsManager.PROPERTY_KEYS.PAD_BOTTOM,      type: 'int',   def: 0,     min: 0, max: 200 },

        { key: 'showPlaycount',              prop: 'user.showPlaycount',                          type: 'bool',  def: false, resetAll: true },
        { key: 'showRating',                 prop: 'user.showRating',                             type: 'bool',  def: false, resetAll: true },
        { key: 'showQueuePosition',          prop: 'user.showQueuePosition',                      type: 'bool',  def: false, resetAll: true },
        { key: 'disableTimer',               prop: 'user.disableTimer',                           type: 'bool',  def: true,  resetAll: true },
        { key: 'showBitrate',                prop: 'user.showBitrate',                            type: 'bool',  def: true,  resetAll: true },
        { key: 'showSampleRate',             prop: 'user.showSampleRate',                         type: 'bool',  def: true,  resetAll: true },
        { key: 'showBitDepth',               prop: 'user.showBitDepth',                           type: 'bool',  def: true,  resetAll: true },
        { key: 'showChannels',               prop: 'user.showChannels',                           type: 'bool',  def: true,  resetAll: true },
        { key: 'showCodec',                  prop: 'user.showCodec',                              type: 'bool',  def: true,  resetAll: true },
        { key: 'showRowExtraInfo',           prop: 'user.showRowExtraInfo',                       type: 'bool',  def: true,  resetAll: true },
        { key: 'perAlbumTrackNum',           prop: 'user.perAlbumTrackNum',                       type: 'bool',  def: true,  resetAll: true },
        { key: 'collapseOnStart',            prop: 'user.collapseOnStart',                        type: 'bool',  def: false, resetAll: true },
        { key: 'collapseOnPlaylistSwitch',   prop: 'user.collapseOnPlaylistSwitch',               type: 'bool',  def: false, resetAll: true },
        { key: 'sortOrder',                  prop: 'user.sortOrder',                              type: 'int',   def: 0,     min: 0, max: 1,   resetAll: true },
        { key: 'followPlaying',              prop: 'user.followPlaying',                          type: 'bool',  def: true,  resetAll: true },
        { key: 'autoCollapse',               prop: 'user.autoCollapse',                           type: 'bool',  def: false, resetAll: true },
        { key: 'headerCollapsed',            prop: SettingsManager.PROPERTY_KEYS.HDR_COLLAPSED,   type: 'bool',  def: false },
        { key: 'playColIdx',                 prop: SettingsManager.PROPERTY_KEYS.PLAY_COL,        type: 'int',   def: 0,     min: 0, max: 16 },
        { key: 'playingTextColIdx',          prop: 'Shared.PlayingTextColIdx',                    type: 'int',   def: 0,     min: 0, max: 16, legacyProp: 'user.playingTextColIdx' },

        { key: 'useCustomHighlightColor',    prop: 'user.useCustomHighlightColor',                type: 'bool',  def: false },
        { key: 'customHighlightColor',       prop: 'user.customHighlightColor',                   type: 'color', def: GdiUtils.RGB(100, 200, 100), resetAll: true },
        { key: 'useCustomStyleColors',       prop: 'user.useCustomStyleColors',                   type: 'bool',  def: false },
        { key: 'customStyleHeaderColor',     prop: 'user.customStyleHeaderColor',                 type: 'color', def: GdiUtils.RGB(15, 15, 20),    resetAll: true },
        { key: 'customStyleRow1Color',       prop: 'user.customStyleRow1Color',                   type: 'color', def: GdiUtils.RGB(28, 28, 34),    resetAll: true },
        { key: 'customStyleRow2Color',       prop: 'user.customStyleRow2Color',                   type: 'color', def: GdiUtils.RGB(22, 22, 27),    resetAll: true },
        { key: 'customStyleBackgroundColor', prop: 'user.customStyleBackgroundColor',             type: 'color', def: GdiUtils.RGB(18, 18, 23),    resetAll: true },
        { key: 'syncStyle',                  prop: 'user.syncStyle',                              type: 'bool',  def: true,  resetAll: true },
        { key: 'syncHighlight',              prop: 'user.syncHighlight',                          type: 'bool',  def: true,  resetAll: true },
        { key: 'syncCrt',                    prop: 'user.syncCrt',                                type: 'bool',  def: true,  resetAll: true },
        { key: 'useHeaderTextColor',         prop: 'user.useHeaderTextColor',                     type: 'bool',  def: false },
        { key: 'headerTextColor',            prop: 'user.headerTextColor',                        type: 'color', def: GdiUtils.RGB(255, 255, 255), resetAll: true },
        { key: 'useSubHeaderTextColor',      prop: 'user.useSubHeaderTextColor',                  type: 'bool',  def: false },
        { key: 'subHeaderTextColor',         prop: 'user.subHeaderTextColor',                     type: 'color', def: GdiUtils.RGB(190, 190, 190), resetAll: true },
        { key: 'useAlbumHeaderColor',        prop: 'user.useAlbumHeaderColor',                    type: 'bool',  def: false },
        { key: 'albumHeaderColor',           prop: 'user.albumHeaderColor',                       type: 'color', def: GdiUtils.RGB(200, 200, 200), resetAll: true },
        { key: 'useTrackTextColor',          prop: 'user.useTrackTextColor',                      type: 'bool',  def: false },
        { key: 'trackTextColor',             prop: 'user.trackTextColor',                         type: 'color', def: GdiUtils.RGB(255, 255, 255), resetAll: true },
        { key: 'autoLoadLibrarySelection',   prop: 'user.autoLoadLibrarySelection',               type: 'bool',  def: false, resetAll: true },

        { key: 'showPlaylistsSection',       prop: 'Playlist.ShowPlaylistsSection',               type: 'bool',  def: true },
        { key: 'playlistsExpanded',          prop: 'Playlist.PlaylistsExpanded',                  type: 'bool',  def: true },
        { key: 'playlistsFilterMode',        prop: 'Playlist.PlaylistsFilterMode',                type: 'int',   def: 0,  min: 0, max: 2 },
        { key: 'playlistsDrawerRows',        prop: 'Playlist.PlaylistsDrawerRows',                type: 'int',   def: 5,  min: 2, max: 15 },
        { key: 'playlistsMonitorInternal',   prop: 'Playlist.PlaylistsMonitorInternal',           type: 'bool',  def: true, resetAll: true },
        { key: 'playlistsCustomFolder',      prop: 'Playlist.PlaylistsCustomFolder',              type: 'str',   def: '',   resetAll: true },
        { key: 'playlistsIncludeSubfolders', prop: 'Playlist.PlaylistsIncludeSubfolders',         type: 'bool',  def: true, resetAll: true },
        { key: 'playlistsAutoMonitor',       prop: 'Playlist.PlaylistsAutoMonitor',               type: 'bool',  def: true, resetAll: true },
        { key: 'playlistsSingleClickLoad',   prop: 'Playlist.PlaylistsSingleClickLoad',           type: 'bool',  def: false, resetAll: true },

        { key: 'crtMode',                    prop: 'Omni.CrtMode',                                type: 'bool',  def: false },
        { key: 'crtPhosphor',                prop: 'Omni.CrtPhosphor',                            type: 'int',   def: 0,     min: 0, max: 3 },
        { key: 'crtScanlines',               prop: 'Omni.CrtScanlines',                           type: 'bool',  def: true },
        { key: 'crtScanlineLevel',           prop: 'Omni.CrtScanlineLevel',                       type: 'int',   def: 0,     min: 0, max: 2 },
        { key: 'crtMaskType',                prop: 'Omni.CrtMaskType',                            type: 'int',   def: 0,     min: 0, max: 3 },
        { key: 'crtBezel',                   prop: 'Omni.CrtBezel',                               type: 'int',   def: 2,     min: 0, max: 4 },
        { key: 'crtBezelSize',               prop: 'Omni.CrtBezelSize',                           type: 'int',   def: 10,    min: 4, max: 40 },
        { key: 'crtCurvature',               prop: 'Omni.CrtCurvature',                           type: 'int',   def: 30,    min: 0, max: 100 },
        { key: 'crtVignette',                prop: 'Omni.CrtVignette',                            type: 'int',   def: 1,     min: 0, max: 5 },
        { key: 'crtGlare',                   prop: 'Omni.CrtGlare',                               type: 'bool',  def: false },
        { key: 'crtGlow',                    prop: 'Omni.CrtGlow',                                type: 'bool',  def: true },
        { key: 'crtGlowLevel',               prop: 'Omni.CrtGlowLevel',                           type: 'int',   def: 35,    min: 0, max: 100 },

        { key: 'procBezelMode',              prop: 'Omni.ProcBezelMode',                          type: 'int',   def: 0,     min: 0, max: 19 },
        { key: 'procBezelSize',              prop: 'Omni.ProcBezelSize',                          type: 'int',   def: 14,    min: 4, max: 40 },
        { key: 'procBezelColor',             prop: 'Omni.ProcBezelColor',                         type: 'color', def: GdiUtils.RGB(212, 175, 55), resetAll: true },
        { key: 'procBezelColorMode',         prop: 'Omni.ProcBezelColorMode',                     type: 'int',   def: 0,     min: 0, max: 10 },
        { key: 'procBezelFrameColor',        prop: 'Omni.ProcBezelFrameColor',                    type: 'color', def: GdiUtils.RGB(64, 68, 76),   resetAll: true },
        { key: 'procBezelAccentSync',        prop: 'Omni.ProcBezelAccentSync',                    type: 'bool',  def: false },
        { key: 'procBezelUniform',           prop: 'Omni.ProcBezelUniform',                       type: 'bool',  def: false }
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
// 8. DATA STORE & PLAYLIST AGGREGATION (OPTIMIZED O(1) LOOKUPS)
// ============================================================================================
class PlaylistStore {
    static NODE_TYPE = { BANNER: 0, TRACK: 1 };

    rows = [];
    headers = [];
    flatNodes = [];
    rowByPath = new Map();
    trackToNode = new Map();
    collapsedAlbums = new Set();
    snapshot = null;

    playingIndex = -1;
    focusPlayingIndex = -1;
    pendingFocusFolder = '';
    pendingFocusRawPath = '';
    pendingFocusSubSong = -1;
    focusSticky = false;
    headerMeta = null;

    #headerMetaCacheKey = null;
    #headerMetaCacheVal = null;
    #libDirCache = { list: null, paths: null };
    #folderResolveTimer = null;
    #folderResolveKey = '';
    #libSelGuid = '';

    constructor() {
        try {
            const raw = window.GetProperty('PL.CollapsedAlbums', '[]');
            const arr = JSON.parse(raw);
            this.collapsedAlbums = new Set(Array.isArray(arr) ? arr : []);
        } catch (e) {
            Debug.log('PlaylistStore.constructor.parse', e);
            this.collapsedAlbums = new Set();
        }
    }

    #isPlaylistWriteLocked(plIdx) {
        if (plIdx < 0) return true;
        try {
            if (typeof plman.IsAutoPlaylist === 'function' && plman.IsAutoPlaylist(plIdx)) return true;
            if (typeof plman.GetPlaylistLockedActions === 'function') {
                const actions = plman.GetPlaylistLockedActions(plIdx);
                return Array.isArray(actions) && (actions.includes('AddItems') || actions.includes('RemoveItems'));
            } else if (typeof plman.IsPlaylistLocked === 'function' && plman.IsPlaylistLocked(plIdx)) {
                return true;
            }
        } catch {}
        return false;
    }

    refreshSnapshot() {
        if (this.snapshot && typeof this.snapshot.Dispose === 'function') {
            try { this.snapshot.Dispose(); } catch {}
        }
        this.snapshot = null;
        const p = plman.ActivePlaylist;
        if (p >= 0) {
            try { this.snapshot = plman.GetPlaylistItems(p); } catch (e) {
                Debug.log('PlaylistStore.refreshSnapshot', e);
            }
        }
    }

    rebuild(settings) {
        this.refreshSnapshot();
        this.rows = [];
        this.headers = [];
        this.flatNodes = [];
        this.rowByPath.clear();
        this.trackToNode.clear();
        if (!this.focusSticky) this.focusPlayingIndex = -1;

        const np = fb.GetNowPlaying();
        const loc = plman.GetPlayingItemLocation();
        this.playingIndex = (np && loc.IsValid && loc.PlaylistIndex === plman.ActivePlaylist)
            ? loc.PlaylistItemIndex
            : -1;

        if (!this.snapshot || this.snapshot.Count === 0) return;

        let currentAlbumKey = '', albumStartIndex = -1, posInAlbum = 0;
        const rawHeaders = [];
        const count = this.snapshot.Count;
        const rawData = TitleFormatPipeline.compoundPlaylist ? TitleFormatPipeline.compoundPlaylist.EvalWithMetadbs(this.snapshot) : [];

        for (let i = 0; i < count; i++) {
            const h = this.snapshot[i];
            const raw = rawData[i] || '';
            const f = raw.split('\x01');

            const title      = f[0] || 'Unknown Title';
            const trkNum     = (f[1] || '').trim();
            const rawDisc    = (f[2] || '').trim();
            const time       = f[3] || '0:00';
            const album      = (f[4] || '').trim();
            const artist     = (f[5] || '').trim();
            const albArt     = (f[6] || '').trim();
            const date       = (f[7] || '').trim();
            const dirPath    = f[8] || '';
            const discSub    = (f[9] || '').trim();
            const folder     = (f[10] || '').trim();
            const playcount  = f[11] === '?' ? '0' : (f[11] || '0');
            const rating     = parseInt(f[12], 10) || 0;
            const bitrate    = f[13] || '';
            const sampleRate = f[14] || '';
            const bitDepth   = f[15] || '';
            const channels   = f[16] || '';
            const codec      = f[17] || '';

            let parsedDisc = parseInt(rawDisc, 10) || 0;
            if (!parsedDisc) {
                const discMatch = /(?:cd|disc|disk|side|vinyl|disque|vol|part)[\s_.\-]*(\d+)/i.exec(dirPath);
                parsedDisc = discMatch ? (parseInt(discMatch[1], 10) || 1) : 1;
            }
            const parentDir = dirPath.replace(DiscoveryScanner.MULTI_DISC_PARENT_RE, '');
            const effectiveAlbum = album || folder || 'Unknown Album';

            const parentKey = `${(parentDir || dirPath).toLowerCase().trim()}\x00${effectiveAlbum.toLowerCase().trim()}`;
            const key = `${parentKey}\x00${parsedDisc}`;

            if (key !== currentAlbumKey) {
                if (albumStartIndex >= 0 && rawHeaders.length > 0) {
                    rawHeaders.at(-1).end = i - 1;
                }
                currentAlbumKey = key;
                albumStartIndex = i;
                posInAlbum = 0;
                rawHeaders.push({
                    index: albumStartIndex,
                    end: count - 1,
                    _albumKey: currentAlbumKey,
                    parentKey: parentKey,
                    album: effectiveAlbum,
                    albArt: albArt,
                    artists: new Set(artist ? [artist] : []),
                    date: date,
                    discNum: parsedDisc,
                    discSub: (discSub && discSub !== '?') ? discSub : '',
                    isCollapsed: this.collapsedAlbums.has(currentAlbumKey)
                });
            } else {
                if (rawHeaders.length > 0 && artist) {
                    rawHeaders.at(-1).artists.add(artist);
                }
            }
            posInAlbum++;

            if (h?.RawPath) {
                let arr = this.rowByPath.get(h.RawPath);
                if (!arr) {
                    arr = [];
                    this.rowByPath.set(h.RawPath, arr);
                }
                arr.push(i);
            }

            this.rows.push({
                handle: h,
                index: i,
                title: title,
                artist: albArt || artist,
                album: effectiveAlbum,
                trackNum: trkNum,
                time: time,
                albumTrackNum: posInAlbum,
                _albumKey: currentAlbumKey,
                queueIdx: -1,
                date: date,
                playcount: playcount,
                rating: rating,
                bitrateStr:    bitrate    ? `${bitrate} kbps` : '',
                sampleRateStr: sampleRate ? `${sampleRate} Hz` : '',
                bitDepthStr:   bitDepth   ? `${bitDepth}-bit`  : '',
                channels: channels,
                codec: codec
            });
        }

        const albumDiscCount = new Map();
        for (const hdr of rawHeaders) {
            albumDiscCount.set(hdr.parentKey, (albumDiscCount.get(hdr.parentKey) || 0) + 1);
        }

        this.headers = rawHeaders.map(hdr => {
            const multiDiscInSet = (albumDiscCount.get(hdr.parentKey) || 0) > 1;
            let displayArtist = hdr.albArt;
            if (!displayArtist) {
                if (hdr.artists.size === 1) {
                    displayArtist = hdr.artists.values().next().value;
                } else if (hdr.artists.size > 1) {
                    displayArtist = 'Various Artists';
                }
            }

            let bannerTitle = hdr.album || 'Unknown Album';
            if (hdr.date && hdr.date.length >= 4) {
                bannerTitle += ` [${hdr.date.substring(0, 4)}]`;
            }
            if (displayArtist) {
                bannerTitle = `${displayArtist} \u2014 ${bannerTitle}`;
            }
            if (hdr.discSub) {
                bannerTitle += ` \u2014 Disc ${hdr.discNum}: ${hdr.discSub}`;
            } else if (multiDiscInSet || (hdr.discNum && hdr.discNum > 1)) {
                bannerTitle += ` \u2014 Disc ${hdr.discNum}`;
            }
            hdr.bannerText = bannerTitle;
            return hdr;
        });

        if (settings?.showQueuePosition) {
            QueueManager.init(this);
        }

        this.buildFlatNodes(settings?.showAlbumHeaders ?? true);

        if (this.pendingFocusRawPath) {
            const prp = this.pendingFocusRawPath;
            const pss = this.pendingFocusSubSong;
            this.pendingFocusRawPath = '';
            this.pendingFocusSubSong = -1;
            this.pendingFocusFolder = '';
            const indices = this.rowByPath.get(prp);
            if (indices && indices.length > 0) {
                let matched = indices[0];
                if (pss >= 0) {
                    for (const idx of indices) {
                        if (this.rows[idx]?.handle?.SubSong === pss) {
                            matched = idx;
                            break;
                        }
                    }
                }
                this.focusPlayingIndex = matched;
                this.focusSticky = true;
            }
        } else if (this.pendingFocusFolder) {
            const pf = this.pendingFocusFolder;
            this.pendingFocusFolder = '';
            for (let idx = 0; idx < this.rows.length; idx++) {
                const h = this.rows[idx].handle;
                if (h && DiscoveryScanner.isHandleInFolder(h, pf)) {
                    this.focusPlayingIndex = idx;
                    this.focusSticky = true;
                    break;
                }
            }
        }
    }

    buildFlatNodes(showAlbumHeaders) {
        this.flatNodes = [];
        this.trackToNode.clear();
        const useHdrs = showAlbumHeaders && this.headers.length > 0;
        if (!useHdrs) {
            for (let i = 0; i < this.rows.length; i++) {
                this.trackToNode.set(i, this.flatNodes.length);
                this.flatNodes.push({ type: PlaylistStore.NODE_TYPE.TRACK, trackIdx: i, nodeKey: null, collapsed: false });
            }
            return;
        }

        for (let h = 0; h < this.headers.length; h++) {
            const hdr = this.headers[h];
            const coll = hdr.isCollapsed;
            this.flatNodes.push({ type: PlaylistStore.NODE_TYPE.BANNER, headerRef: hdr, nodeKey: hdr._albumKey, collapsed: coll });
            if (!coll) {
                const start = hdr.index;
                const end = (hdr.end !== undefined ? hdr.end + 1 : (h + 1 < this.headers.length ? this.headers[h + 1].index : this.rows.length));
                for (let i = start; i < end; i++) {
                    this.trackToNode.set(i, this.flatNodes.length);
                    this.flatNodes.push({ type: PlaylistStore.NODE_TYPE.TRACK, trackIdx: i, nodeKey: null, collapsed: false });
                }
            }
        }
    }

    findHeaderRepresentativeHandle(hdr) {
        if (!hdr || hdr.index < 0 || hdr.index >= this.rows.length) return { handle: null, dir: '' };
        const end = (hdr.end !== undefined) ? Math.min(hdr.end, this.rows.length - 1) : hdr.index;

        for (let r = hdr.index; r <= end; r++) {
            const row = this.rows[r];
            if (row?.handle) {
                try {
                    const rawDisc = TitleFormatPipeline.discNum ? TitleFormatPipeline.discNum.EvalWithMetadb(row.handle) || '' : '';
                    const dNum = parseInt(rawDisc, 10) || 1;
                    if (dNum === hdr.discNum) {
                        const dir = TitleFormatPipeline.dirPath ? (TitleFormatPipeline.dirPath.EvalWithMetadb(row.handle) || '') : '';
                        return { handle: row.handle, dir };
                    }
                } catch (e) {
                    Debug.log('PlaylistStore.findHeaderRepresentativeHandle.disc', e);
                }
            }
        }

        for (let r = hdr.index; r <= end; r++) {
            const row = this.rows[r];
            if (row?.handle) {
                const dir = TitleFormatPipeline.dirPath ? (TitleFormatPipeline.dirPath.EvalWithMetadb(row.handle) || '') : '';
                return { handle: row.handle, dir };
            }
        }
        return { handle: null, dir: '' };
    }

    setHeaderMeta(handle) {
        this.#headerMetaCacheKey = null;
        this.#headerMetaCacheVal = null;
        if (!handle) { this.headerMeta = null; return; }
        try {
            this.headerMeta = {
                title:   TitleFormatPipeline.title   ? (TitleFormatPipeline.title.EvalWithMetadb(handle)   || '') : '',
                artist:  TitleFormatPipeline.artist  ? (TitleFormatPipeline.artist.EvalWithMetadb(handle)  || '') : '',
                album:   TitleFormatPipeline.album   ? (TitleFormatPipeline.album.EvalWithMetadb(handle)   || '') : '',
                date:    TitleFormatPipeline.date    ? (TitleFormatPipeline.date.EvalWithMetadb(handle)    || '') : '',
                discSub: TitleFormatPipeline.discSub ? (TitleFormatPipeline.discSub.EvalWithMetadb(handle) || '') : '',
                discNum: TitleFormatPipeline.discNum ? (TitleFormatPipeline.discNum.EvalWithMetadb(handle) || '') : ''
            };
        } catch (e) {
            Debug.log('PlaylistStore.setHeaderMeta', e);
            this.headerMeta = null;
        }
    }

    cachedHeaderMeta(np) {
        const key = (np && np._fakeMeta) ? (this.headerMeta ? `${this.headerMeta.title}|${this.headerMeta.album}` : null) : (np ? `${np.Path}|${np.SubSong ?? 0}` : null);
        if (key && key === this.#headerMetaCacheKey) return this.#headerMetaCacheVal;

        if (np && np._fakeMeta) {
            this.#headerMetaCacheVal = { title: np.title || '', artist: np.artist || '', album: np.album || '', date: np.date || '', discSub: np.discSub || '', discNum: np.discNum || '' };
        } else if (np) {
            this.#headerMetaCacheVal = {
                title:   TitleFormatPipeline.title   ? (TitleFormatPipeline.title.EvalWithMetadb(np)   || '') : '',
                artist:  TitleFormatPipeline.artist  ? (TitleFormatPipeline.artist.EvalWithMetadb(np)  || '') : '',
                album:   TitleFormatPipeline.album   ? (TitleFormatPipeline.album.EvalWithMetadb(np)   || '') : '',
                date:    TitleFormatPipeline.date    ? (TitleFormatPipeline.date.EvalWithMetadb(np)    || '') : '',
                discSub: TitleFormatPipeline.discSub ? (TitleFormatPipeline.discSub.EvalWithMetadb(np) || '') : '',
                discNum: TitleFormatPipeline.discNum ? (TitleFormatPipeline.discNum.EvalWithMetadb(np) || '') : ''
            };
        } else {
            this.#headerMetaCacheVal = null;
        }
        this.#headerMetaCacheKey = key;
        return this.#headerMetaCacheVal;
    }

    invalidateMetaCache() {
        this.#headerMetaCacheKey = null;
        this.#headerMetaCacheVal = null;
    }

    invalidateLibDirCache() {
        if (this.#libDirCache.list && typeof this.#libDirCache.list.Dispose === 'function') {
            try { this.#libDirCache.list.Dispose(); } catch {}
        }
        this.#libDirCache.list = null;
        this.#libDirCache.paths = null;
        this.#folderResolveKey = '';
    }

    getLibDirCache() {
        if (!this.#libDirCache.list) {
            let list = null;
            try { list = fb.GetLibraryItems(); } catch (e) {
                Debug.log('PlaylistStore.getLibDirCache.GetLibraryItems', e);
                list = null;
            }
            if (list && list.Count === 0) {
                if (typeof list.Dispose === 'function') { try { list.Dispose(); } catch {} }
                list = null;
            }
            let paths = [];
            if (list) {
                try {
                    const cnt = list.Count;
                    paths = new Array(cnt);
                    for (let i = 0; i < cnt; i++) {
                        const p = list[i].Path || '';
                        const idx = Math.max(p.lastIndexOf('\\'), p.lastIndexOf('/'));
                        paths[i] = idx > 0 ? p.substring(0, idx) : p;
                    }
                } catch { paths = []; }
            }
            if (list && list.Count > 0) {
                this.#libDirCache.list = list;
                this.#libDirCache.paths = paths;
            }
        }
        return this.#libDirCache;
    }

    loadFolderIntoPlaylist(folder, focusHandle) {
        if (fb.IsPlaying) return -1;
        if (!folder) return -1;
        let items = [];
        const parentFolder = folder.replace(DiscoveryScanner.MULTI_DISC_PARENT_RE, '');
        const targetFolder = parentFolder || folder;

        const tfKey = (targetFolder || '').toLowerCase().trim().replace(/[\\/]+$/, '');
        const folderKey = (folder || '').toLowerCase().trim().replace(/[\\/]+$/, '');

        const tree = [];
        const cache = this.getLibDirCache();
        const list = cache.list;
        if (list && list.Count > 0) {
            const paths = cache.paths;
            for (let k = 0; k < list.Count; k++) {
                const p = (paths[k] || '').replace(/[\\/]+$/, '');
                const pKey = p.toLowerCase();
                if (pKey === tfKey || pKey.startsWith(`${tfKey}\\`) || pKey.startsWith(`${tfKey}/`) ||
                    pKey === folderKey || pKey.startsWith(`${folderKey}\\`) || pKey.startsWith(`${folderKey}/`)) {
                    const h = list[k];
                    if (h) tree.push(h);
                }
            }
        }
        if (!tree.length) return -1;

        const targetNorm = targetFolder.toLowerCase().replace(/[\\/]+$/, '');
        for (const h of tree) {
            try {
                let dirL = '';
                if (h.Path) {
                    const lS = Math.max(h.Path.lastIndexOf('\\'), h.Path.lastIndexOf('/'));
                    if (lS > 0) dirL = h.Path.substring(0, lS).toLowerCase();
                }
                if (!dirL && TitleFormatPipeline.dirPath) dirL = (TitleFormatPipeline.dirPath.EvalWithMetadb(h) || '').toLowerCase();
                dirL = dirL.replace(/[\\/]+$/, '');
                if (!dirL) continue;
                if (dirL === targetNorm || dirL.startsWith(`${targetNorm}\\`) || dirL.startsWith(`${targetNorm}/`)) {
                    items.push(h);
                }
            } catch (e) {
                Debug.log('PlaylistStore.loadFolderIntoPlaylist.dirCheck', e);
            }
        }
        if (!items.length) return -1;

        const discNumRe = /(?:cd|disc|disk|side|vinyl|disque|vol|part)[\s_.\-]*(\d+)/i;
        const decorated = items.map(h => {
            let pa = '', album = '', discNum = 0, trackNum = 0, title = '';
            try {
                pa       = TitleFormatPipeline.dirPath  ? TitleFormatPipeline.dirPath.EvalWithMetadb(h)  || '' : '';
                album    = (TitleFormatPipeline.album   ? TitleFormatPipeline.album.EvalWithMetadb(h)    || '' : '') ||
                           (TitleFormatPipeline.folder  ? TitleFormatPipeline.folder.EvalWithMetadb(h)   || '' : '');
                const rawDisc = TitleFormatPipeline.discNum ? TitleFormatPipeline.discNum.EvalWithMetadb(h) || '' : '';
                discNum  = parseInt(rawDisc, 10) || 0;
                if (!discNum) {
                    const dm = discNumRe.exec(pa);
                    discNum = dm ? (parseInt(dm[1], 10) || 1) : 1;
                }
                trackNum = (TitleFormatPipeline.trackNum ? parseInt(TitleFormatPipeline.trackNum.EvalWithMetadb(h), 10) : 0) || 0;
                title    = TitleFormatPipeline.title ? TitleFormatPipeline.title.EvalWithMetadb(h) || '' : '';
            } catch (e) {
                Debug.log('PlaylistStore.loadFolderIntoPlaylist.evalMeta', e);
            }
            const parent = pa.replace(DiscoveryScanner.MULTI_DISC_PARENT_RE, '');
            return { h, pa, parent, album: album.trim(), discNum, trackNum, title };
        });

        decorated.sort((a, b) => {
            const pCmp = a.parent.localeCompare(b.parent, undefined, { numeric: true, sensitivity: 'base' });
            if (pCmp !== 0) return pCmp;
            const aCmp = a.album.localeCompare(b.album, undefined, { numeric: true, sensitivity: 'base' });
            if (aCmp !== 0) return aCmp;
            if (a.discNum !== b.discNum) return a.discNum - b.discNum;
            if (a.trackNum !== b.trackNum) return a.trackNum - b.trackNum;
            return a.title.localeCompare(b.title, undefined, { numeric: true, sensitivity: 'base' });
        });
        items = decorated.map(d => d.h);

        const hlist = fb.CreateHandleList();
        let focusIdx = -1;
        try {
            for (let i = 0; i < items.length; i++) {
                hlist.Add(items[i]);
                if (focusHandle && focusIdx < 0) {
                    try {
                        if (typeof items[i].Compare === 'function' ? items[i].Compare(focusHandle) : items[i].RawPath === focusHandle.RawPath) {
                            focusIdx = i;
                        }
                    } catch {}
                }
            }

            let p = -1;
            if (this.#libSelGuid && typeof plman.FindByGUID === 'function') {
                const gp = plman.FindByGUID(this.#libSelGuid);
                if (gp >= 0 && gp < plman.PlaylistCount && !this.#isPlaylistWriteLocked(gp)) p = gp;
            }
            if (p < 0) {
                const fp = plman.FindPlaylist('Library Selection');
                if (fp >= 0 && fp < plman.PlaylistCount && !this.#isPlaylistWriteLocked(fp)) p = fp;
            }
            if (p < 0) {
                p = plman.CreatePlaylist(plman.PlaylistCount, 'Library Selection');
            }
            if (p >= 0 && p < plman.PlaylistCount && typeof plman.GetGUID === 'function') {
                try { this.#libSelGuid = plman.GetGUID(p) || ''; } catch {}
            }
            if (p >= 0 && p < plman.PlaylistCount && !this.#isPlaylistWriteLocked(p)) {
                plman.ActivePlaylist = p;
                try { plman.ClearPlaylist(p); } catch {}
                if (hlist.Count > 0) plman.InsertPlaylistItems(p, 0, hlist);
            }
        } finally {
            if (typeof hlist.Dispose === 'function') { try { hlist.Dispose(); } catch {} }
        }

        if (focusIdx >= 0 && focusHandle?.RawPath) {
            this.pendingFocusRawPath = focusHandle.RawPath;
            this.pendingFocusSubSong = typeof focusHandle.SubSong === 'number' ? focusHandle.SubSong : -1;
            this.pendingFocusFolder = '';
        } else {
            this.pendingFocusRawPath = '';
            this.pendingFocusSubSong = -1;
            this.pendingFocusFolder = folder;
        }
        return focusIdx;
    }

    scheduleFolderResolve(folder, callback) {
        if (!folder || !fb.IsLibraryEnabled()) return;
        const folderPath = String(folder);
        if (this.#folderResolveKey === folderPath) return;
        if (this.#folderResolveTimer) { window.ClearTimeout(this.#folderResolveTimer); this.#folderResolveTimer = null; }
        this.#folderResolveTimer = window.SetTimeout(() => {
            this.#folderResolveTimer = null;
            this.#resolveFolderHandle(folderPath, callback);
        }, 40);
    }

    #resolveFolderHandle(folder, callback) {
        if (!folder || !fb.IsLibraryEnabled()) return;
        let handle = null;
        const cache = this.getLibDirCache();
        const libItems = cache.list;
        if (libItems && libItems.Count > 0) {
            const paths = cache.paths;
            const fNorm = folder.toLowerCase().replace(/[\\/]+$/, '');
            for (let k = 0; k < libItems.Count; k++) {
                const pNorm = (paths[k] || '').toLowerCase().replace(/[\\/]+$/, '');
                const pParent = pNorm.replace(/[\\/](?:cd|disc|disk|side|vinyl|disque|vol|part|volume)\s*[\s_.\-]*\d+[^\\]*$/i, '');
                if (pNorm === fNorm || pParent === fNorm || pNorm.startsWith(`${fNorm}\\`)) {
                    handle = libItems[k];
                    break;
                }
            }
        }
        if (handle) {
            this.#folderResolveKey = folder;
            this.setHeaderMeta(handle);
            if (callback) callback(handle, folder);
        }
    }

    nodeFromSlot(slot) {
        return (slot >= 0 && slot < this.flatNodes.length) ? this.flatNodes[slot] : null;
    }

    trackIndexFromSlot(slot) {
        const node = this.nodeFromSlot(slot);
        return (node?.type === PlaylistStore.NODE_TYPE.TRACK) ? node.trackIdx : -1;
    }

    nodeIndexForTrack(trackIdx) {
        return this.trackToNode.get(trackIdx) ?? -1;
    }

    toggleCollapse(hdr, showAlbumHeaders) {
        hdr.isCollapsed = !hdr.isCollapsed;
        if (hdr.isCollapsed) this.collapsedAlbums.add(hdr._albumKey);
        else this.collapsedAlbums.delete(hdr._albumKey);
        try { window.SetProperty('PL.CollapsedAlbums', JSON.stringify([...this.collapsedAlbums])); } catch {}
        this.buildFlatNodes(showAlbumHeaders);
    }

    collapseAll(collapsed, showAlbumHeaders) {
        for (const hdr of this.headers) {
            hdr.isCollapsed = collapsed;
            if (collapsed) this.collapsedAlbums.add(hdr._albumKey);
            else this.collapsedAlbums.delete(hdr._albumKey);
        }
        try { window.SetProperty('PL.CollapsedAlbums', JSON.stringify([...this.collapsedAlbums])); } catch {}
        this.buildFlatNodes(showAlbumHeaders);
    }

    dispose() {
        if (this.#folderResolveTimer) { window.ClearTimeout(this.#folderResolveTimer); this.#folderResolveTimer = null; }
        if (this.snapshot && typeof this.snapshot.Dispose === 'function') { try { this.snapshot.Dispose(); } catch {} }
        this.snapshot = null;
        this.rows = [];
        this.headers = [];
        this.flatNodes = [];
        this.rowByPath.clear();
        this.trackToNode.clear();
        this.invalidateLibDirCache();
    }
}

// ============================================================================================
// 9. DRAG & DROP COORDINATOR & PLAYBACK MANAGERS (TRUE ZERO-IDLE TIMERS)
// ============================================================================================
class DragDropCoordinator {
    active = false;
    insertIdx = -1;

    getInsertIdx(y, layoutMetrics, virtualList, playlistStore) {
        if (y <= layoutMetrics.listTop || layoutMetrics.rowH <= 0) return 0;
        const slot = Math.round((y - layoutMetrics.listTop + virtualList.scroll) / layoutMetrics.rowH);
        const node = playlistStore.nodeFromSlot(slot);
        if (node) {
            if (node.type === PlaylistStore.NODE_TYPE.TRACK) return node.trackIdx;
            if (node.type === PlaylistStore.NODE_TYPE.BANNER && node.headerRef) return node.headerRef.index;
        }
        return playlistStore.rows.length;
    }
}

class QueueManager {
    static init(playlistStore) {
        const rows = playlistStore.rows;
        for (let i = 0; i < rows.length; i++) rows[i].queueIdx = -1;

        let q = null;
        try { q = plman.GetPlaybackQueueContents(); } catch (e) {
            Debug.log('QueueManager.GetPlaybackQueueContents', e);
            q = null;
        }
        if (!q || !q.length) return;

        for (let i = 0; i < q.length; i++) {
            const qItem = q[i];
            if (!qItem) continue;

            try {
                const plIdx   = qItem.PlaylistIndex     ?? qItem.playlistIndex;
                const plItem  = qItem.PlaylistItemIndex ?? qItem.playlistItemIndex;
                const qHandle = qItem.Handle            ?? qItem.handle;

                if (plIdx === plman.ActivePlaylist && plItem >= 0 && plItem < playlistStore.rows.length) {
                    if (playlistStore.rows[plItem].queueIdx === -1) {
                        playlistStore.rows[plItem].queueIdx = i + 1;
                    }
                } else if (qHandle?.RawPath) {
                    const targetIndices = playlistStore.rowByPath.get(qHandle.RawPath);
                    if (targetIndices?.length > 0) {
                        let matched = targetIndices[0];
                        if (typeof qHandle.SubSong === 'number') {
                            for (const idx of targetIndices) {
                                if (playlistStore.rows[idx]?.handle?.SubSong === qHandle.SubSong) {
                                    matched = idx;
                                    break;
                                }
                            }
                        }
                        if (playlistStore.rows[matched].queueIdx === -1) {
                            playlistStore.rows[matched].queueIdx = i + 1;
                        }
                    }
                }
            } finally {
                if (typeof qItem.Dispose === 'function') { try { qItem.Dispose(); } catch {} }
            }
        }
    }
}

class PlaybackManager {
    flashState = true;
    cachedTime = '';
    isPaused = false;
    #playbackTimer = null;
    #clockTickToggle = false;
    #wasHidden = false;
    #lastSettings = null;
    #lastFlashCb = null;
    #lastClockCb = null;

    updateState(playlistStore, settings, onArtworkLoaded, onLayoutDirty) {
        const np = fb.GetNowPlaying();
        const loc = plman.GetPlayingItemLocation();
        playlistStore.playingIndex = (np && loc.IsValid && loc.PlaylistIndex === plman.ActivePlaylist) ? loc.PlaylistItemIndex : -1;

        if (playlistStore.playingIndex >= 0) {
            playlistStore.focusPlayingIndex = -1;
            playlistStore.focusSticky = false;
            playlistStore.pendingFocusFolder = '';
            playlistStore.pendingFocusRawPath = '';
            playlistStore.pendingFocusSubSong = -1;

            if (settings.autoCollapse && settings.showAlbumHeaders && playlistStore.headers.length > 0) {
                const playingTrack = playlistStore.rows[playlistStore.playingIndex];
                if (playingTrack?._albumKey) {
                    const targetKey = playingTrack._albumKey;
                    let changed = false;
                    playlistStore.headers.forEach(h => {
                        const shouldBeCollapsed = (h._albumKey !== targetKey);
                        if (h.isCollapsed !== shouldBeCollapsed) {
                            h.isCollapsed = shouldBeCollapsed;
                            if (h.isCollapsed) playlistStore.collapsedAlbums.add(h._albumKey);
                            else playlistStore.collapsedAlbums.delete(h._albumKey);
                            changed = true;
                        }
                    });
                    if (changed) {
                        try { window.SetProperty('PL.CollapsedAlbums', JSON.stringify([...playlistStore.collapsedAlbums])); } catch {}
                        playlistStore.buildFlatNodes(settings.showAlbumHeaders);
                        if (onLayoutDirty) onLayoutDirty();
                    }
                }
            }
        }

        if (np) {
            playlistStore.setHeaderMeta(np);
            if (onArtworkLoaded) onArtworkLoaded(np);
        }
    }

    refreshTime(disableTimer) {
        let next = '';
        if (fb.IsPlaying && !disableTimer) {
            const s = fb.PlaybackLength - fb.PlaybackTime;
            if (s >= 0) {
                const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = Math.floor(s % 60);
                next = `-${h > 0 ? `${h}:` : ''}${m < 10 && h > 0 ? '0' : ''}${m}:${sec < 10 ? '0' : ''}${sec}`;
            }
        }
        const changed = (next !== this.cachedTime);
        this.cachedTime = next;
        return changed;
    }

    startTimers(settings, onFlashTick, onClockTick) {
        this.#lastSettings = settings;
        this.#lastFlashCb  = onFlashTick;
        this.#lastClockCb  = onClockTick;

        this.stopTimers(false);
        this.flashState = true;
        this.refreshTime(settings.disableTimer);

        if (!fb.IsPlaying || this.isPaused) return;

        const needFlash = (settings.playIcon !== 0 && settings.playIconBlink);
        const needClock = !settings.disableTimer;
        if (!needFlash && !needClock) return;

        if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
            this.#wasHidden = true;
            return;
        }
        this.#wasHidden = false;
        this.#clockTickToggle = false;

        const intervalMs = needFlash ? 500 : 1000;
        this.#playbackTimer = window.SetInterval(() => {
            if (!fb.IsPlaying || this.isPaused) {
                this.stopTimers(false);
                return;
            }
            if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
                this.#wasHidden = true;
                this.stopTimers(false);
                return;
            }
            if (needFlash) {
                this.flashState = !this.flashState;
                if (needClock) {
                    this.#clockTickToggle = !this.#clockTickToggle;
                    if (!this.#clockTickToggle) this.refreshTime(settings.disableTimer);
                }
                if (onFlashTick) onFlashTick();
            } else if (needClock && this.refreshTime(settings.disableTimer)) {
                if (onClockTick) onClockTick();
            }
        }, intervalMs);
    }

    resumeIfNeeded() {
        if (this.#wasHidden && this.#lastSettings && fb.IsPlaying && !this.isPaused) {
            this.#wasHidden = false;
            this.startTimers(this.#lastSettings, this.#lastFlashCb, this.#lastClockCb);
        }
    }

    markHidden() {
        if (this.#playbackTimer) {
            this.#wasHidden = true;
            this.stopTimers(false);
        }
    }

    stopTimers(clearTime = true) {
        if (this.#playbackTimer) { window.ClearInterval(this.#playbackTimer); this.#playbackTimer = null; }
        this.#clockTickToggle = false;
        this.flashState = true;
        if (clearTime || !fb.IsPlaying) {
            this.cachedTime = '';
        }
    }

    dispose() {
        this.stopTimers(true);
    }
}

// ============================================================================================
// 10. THEME MANAGER & LAYOUT METRICS
// ============================================================================================
class ThemeManager {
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

    static FONT_SIZE_PX_OPTIONS = [16, 18, 20, 22, 24, 28, 30, 32, 34, 36, 38];

    static LAYOUTS = [
        { name: 'Spacious', header: 130, row: 36, headerRows: 6, termHeaderRows: 4 },
        { name: 'Standard', header: 110, row: 32, headerRows: 5, termHeaderRows: 4 },
        { name: 'Compact',  header: 90,  row: 28, headerRows: 4, termHeaderRows: 3 },
        { name: 'Tiny',     header: 64,  row: 24, headerRows: 3, termHeaderRows: 3 }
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
    cachedHighlightColor = null;
    playTint = null;
    #playTintCol = null;
    #playTintA = null;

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
        if (this.cachedHighlightColor !== null) return this.cachedHighlightColor;
        if (settings.useCustomHighlightColor) {
            this.cachedHighlightColor = settings.customHighlightColor;
            return this.cachedHighlightColor;
        }

        const isDyn = settings.style === 0 || settings.style === 1;
        let c;
        if (isDyn && compositor.brightColours.length > 0) {
            c = compositor.accent || ThemeManager.PLAY_COLOURS[settings.playColIdx] || ThemeManager.PLAY_COLOURS[0];
        } else {
            c = ThemeManager.PLAY_COLOURS[settings.playColIdx] || compositor.accent || ThemeManager.PLAY_COLOURS[0];
        }
        this.cachedHighlightColor = c;
        return c;
    }

    getPlayTint(hlCol, tintAlpha) {
        if (this.playTint && this.#playTintCol === hlCol && this.#playTintA === tintAlpha) return this.playTint;
        this.#playTintCol = hlCol;
        this.#playTintA = tintAlpha;
        this.playTint = GdiUtils.RGBA((hlCol >> 16) & 255, (hlCol >> 8) & 255, hlCol & 255, tintAlpha);
        return this.playTint;
    }

    applyStyle(settings, fontRegistry, textMeasurementService, compositor, layoutMetrics) {
        this.cachedHighlightColor = null;
        if (this.SF) {
            const of = this.SF.fonts;
            if (of) {
                for (const k in of) if (of[k]) fontRegistry.unprotect(of[k]);
            }
            if (this.SF.scaledIconFont) fontRegistry.unprotect(this.SF.scaledIconFont);
        }

        settings.style = GdiUtils.clamp(settings.style, 0, ThemeManager.STYLES.length - 1);
        const s = ThemeManager.STYLES[settings.style];
        const fontName = settings.fontFamily === 'Foobar Default' ? 'Segoe UI Semibold' : settings.fontFamily;
        const trackPx  = Math.max(8, GdiUtils.scale(settings.trackFontSizePx));
        const smallPx  = Math.max(8, Math.round(trackPx * 0.85));
        const headerPx = Math.max(8, GdiUtils.scale(settings.headerFontSizePx));
        const albumPx  = Math.max(8, GdiUtils.scale(settings.albumFontSizePx));

        const albumFont = fontRegistry.get(fontName, albumPx, 0);
        const trackFont = fontRegistry.get(fontName, trackPx, 0);
        const smallFont = fontRegistry.get(fontName, smallPx, 0);
        const playcountFont = fontRegistry.get(fontName, smallPx + GdiUtils.scale(2), 0);
        const bfont = albumFont || smallFont || trackFont;
        const bfontPx = bfont === albumFont ? albumPx : (bfont === smallFont ? smallPx : trackPx);
        const arrowFont = bfont ? (fontRegistry.get(fontName, bfontPx + GdiUtils.scale(2), 0) || bfont) : null;

        const isMonoFont = (f) => {
            if (!f || !f.Name) return false;
            const n = f.Name.toLowerCase();
            return n.includes('consolas') || n.includes('cascadia') || n.includes('courier') || n.includes('mono');
        };

        this.SF = {
            s,
            fonts: {
                title:     fontRegistry.get(fontName, headerPx, 1),
                album:     albumFont,
                track:     trackFont,
                small:     smallFont,
                rating:    fontRegistry.get('Segoe UI Symbol', Math.max(8, trackPx), 0),
                playcount: playcountFont,
                arrow:     arrowFont
            },
            isMono: {
                track:     isMonoFont(trackFont),
                small:     isMonoFont(smallFont),
                album:     isMonoFont(bfont),
                playcount: isMonoFont(playcountFont)
            },
            scaledIconFont: null
        };

        const iconNames = ['Guifx2 v2 16', 'FontAwesome', 'Segoe MDL2 Assets'];
        if (settings.playIcon > 0 && settings.playIcon <= 3) {
            const rawL = ThemeManager.LAYOUTS[settings.layout] || ThemeManager.LAYOUTS[0];
            const Lrow = GdiUtils.scale(rawL.row);
            const trackFontH = trackFont ? trackFont.Height : Lrow;
            const smallFontH = smallFont ? smallFont.Height : Math.floor(Lrow * 0.85);
            const isDouble = !s.termLayout && settings.showArtist;
            const titleZoneH = Math.max(Lrow, trackFontH + GdiUtils.scale(6));
            const artistZoneH = Math.max(titleZoneH, smallFontH + GdiUtils.scale(6));
            const maxIconH = isDouble ? titleZoneH + artistZoneH : titleZoneH;

            let iconPx = Math.max(GdiUtils.scale(12), Math.round(trackPx * 1.5));
            let iconFont = fontRegistry.get(iconNames[settings.playIcon - 1], iconPx, 0);
            let guard = 0;
            while (guard++ < 10 && iconFont && iconFont.Height > maxIconH && iconPx > GdiUtils.scale(12)) {
                iconPx = Math.max(GdiUtils.scale(12), Math.floor(iconPx * (maxIconH / iconFont.Height)));
                iconFont = fontRegistry.get(iconNames[settings.playIcon - 1], iconPx, 0);
            }
            this.SF.scaledIconFont = iconFont;
        }

        const nf = this.SF.fonts;
        for (const k in nf) if (nf[k]) fontRegistry.protect(nf[k]);
        if (this.SF.scaledIconFont) fontRegistry.protect(this.SF.scaledIconFont);

        this.updateDynamicPalette(settings, compositor);
        compositor.invalidateComposite();
        textMeasurementService.clear();
    }

    updateDynamicPalette(settings, compositor) {
        this.cachedHighlightColor = null;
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
                const br = (bgCol >> 16) & 255, bg_ = (bgCol >> 8) & 255, bb = bgCol & 255, lum = 0.299 * br + 0.587 * bg_ + 0.114 * bb;
                this.dynRowCache = {
                    stripeIdx: settings.domStripeIdx,
                    rowEven: GdiUtils.RGBA(br, bg_, bb, 100),
                    rowOdd:  GdiUtils.RGBA(br, bg_, bb, 50),
                    txtCol: lum > 128 ? GdiUtils.RGB(20,20,20) : GdiUtils.RGB(230,230,230),
                    dimColVal: lum > 128 ? GdiUtils.RGB(120,120,120) : GdiUtils.RGB(200,200,200)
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
    rowH = 0;
    headerH = 0;
    headerTop = 0;
    isDouble = false;
    titleZoneH = 0;
    artistZoneH = 0;

    plSectionTop = 0;
    plBarH = 0;
    plDrawerTop = 0;
    plDrawerH = 0;
    plSectionH = 0;
    plRowH = 0;
    plVisibleRows = 0;

    viewX = 0;
    viewY = 0;
    viewW = 0;
    viewH = 0;
    viewRight = 0;
    viewBottom = 0;
    listTop = 0;
    listH = 0;

    tt = {
        NUM_W: GdiUtils.scale(20), TITLE_X: GdiUtils.scale(42), TITLE_W: 200,
        BIT_X: 0, BIT_W: 0, SR_X: 0, SR_W: 0, BD_X: 0, BD_W: 0, CH_X: 0, CH_W: 0, FMT_X: 0, FMT_W: 0, SHOW: {}
    };

    rebuild(settings, themeManager, compositor, textMeasurer, playlistsSection = null) {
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

        const rawL = ThemeManager.LAYOUTS[settings.layout] || ThemeManager.LAYOUTS[0];
        const L = {
            header: GdiUtils.scale(rawL.header),
            row: GdiUtils.scale(rawL.row),
            headerRows: rawL.headerRows,
            termHeaderRows: rawL.termHeaderRows
        };

        const fTrack = themeManager.SF?.fonts?.track;
        const fSmall = themeManager.SF?.fonts?.small;
        this.isDouble = !themeManager.isTerminalTech && settings.showArtist;
        const trackFontH = fTrack ? fTrack.Height : L.row;
        const smallFontH = fSmall ? fSmall.Height : Math.floor(L.row * 0.85);

        if (this.isDouble) {
            this.titleZoneH = Math.max(L.row, trackFontH + GdiUtils.scale(6));
            this.artistZoneH = Math.max(this.titleZoneH, smallFontH + GdiUtils.scale(6));
            this.rowH = this.titleZoneH + this.artistZoneH;
        } else {
            this.rowH = Math.max(L.row, trackFontH + GdiUtils.scale(6));
            this.titleZoneH = this.artistZoneH = this.rowH;
        }

        this.headerH = settings.headerCollapsed ? this.titleZoneH : this.titleZoneH * (themeManager.isTerminalTech ? (L.termHeaderRows || 4) : (L.headerRows || 5));
        if (!settings.headerCollapsed && !themeManager.isTerminalTech && (themeManager.SF?.fonts?.title || themeManager.SF?.fonts?.album)) {
            const tf = themeManager.SF.fonts.title, af = themeManager.SF.fonts.album;
            const pad = Math.max(GdiUtils.scale(4), Math.floor(this.headerH / 10));
            const tH = tf ? tf.Height : Math.max(GdiUtils.scale(18), Math.floor(this.headerH / 4));
            const sH = af ? af.Height : Math.max(GdiUtils.scale(12), Math.floor(this.headerH / 8));
            if (pad + tH + GdiUtils.scale(2) + sH + pad > this.headerH) this.headerH += this.titleZoneH;
        }

        this.plSectionTop = this.viewY;
        if (settings.showPlaylistsSection) {
            this.plRowH = Math.max(GdiUtils.scale(22), this.titleZoneH);
            this.plBarH = this.plRowH;
            const availAfterBar = Math.max(0, this.viewH - this.headerH - this.plBarH);
            const reserveTrackH = Math.min(availAfterBar, this.rowH * 2);
            const maxDrawerH = Math.max(0, availAfterBar - reserveTrackH);
            const maxRowsBySpace = this.plRowH > 0 ? Math.floor(maxDrawerH / this.plRowH) : 0;

            if (settings.playlistsExpanded && maxRowsBySpace > 0) {
                const itemCnt = playlistsSection ? Math.max(1, playlistsSection.items.length) : 1;
                const capRows = GdiUtils.clamp(settings.playlistsDrawerRows || 5, 2, 15);
                this.plVisibleRows = Math.min(itemCnt, capRows, maxRowsBySpace);
                this.plDrawerH = this.plVisibleRows * this.plRowH;
            } else {
                this.plVisibleRows = 0;
                this.plDrawerH = 0;
            }
            this.plDrawerTop = this.plSectionTop + this.plBarH;
            this.plSectionH = this.plBarH + this.plDrawerH;
        } else {
            this.plBarH = 0;
            this.plDrawerTop = this.plSectionTop;
            this.plDrawerH = 0;
            this.plSectionH = 0;
            this.plRowH = 0;
            this.plVisibleRows = 0;
        }

        this.headerTop = this.viewY + this.plSectionH;
        this.listTop   = this.headerTop + this.headerH;
        this.listH     = Math.max(0, this.viewH - this.plSectionH - this.headerH);

        if (themeManager.isTerminalTech && fTrack && window.Width > 0) {
            this.rebuildTerm(fTrack, settings, textMeasurer);
        }
        compositor.buildHeaderArt(this.headerH, settings.headerCollapsed, settings.showArt, themeManager.isTerminalTech);
    }

    rebuildTerm(font, settings, textMeasurer) {
        const meas = (s) => textMeasurer ? Math.ceil(textMeasurer.get(s, font)) : Math.ceil(GdiUtils.scale(8) * s.length);
        const colW = (r, h) => Math.max(meas(r), meas(h)) + GdiUtils.scale(6);
        this.tt.NUM_W = Math.max(GdiUtils.scale(20), colW('>99', '#'));
        this.tt.TITLE_X = this.viewX + GdiUtils.scale(4) + this.tt.NUM_W + GdiUtils.scale(4);

        const bitW = colW('320 kbps','BITRATE'), srW = colW('192000 Hz','SAMPLE'), bdW = colW('32-bit','BITS'), chW = colW('7.1','CH'), fmtW = colW('WavPack','CODEC');
        const avail = this.viewRight - this.tt.TITLE_X - GdiUtils.scale(88) - GdiUtils.scale(12) - GdiUtils.scale(8);

        const req = {
            bit: settings.showRowExtraInfo && settings.showBitrate,
            sr:  settings.showRowExtraInfo && settings.showSampleRate,
            bd:  settings.showRowExtraInfo && settings.showBitDepth,
            ch:  settings.showRowExtraInfo && settings.showChannels,
            fmt: settings.showRowExtraInfo && settings.showCodec
        };

        const ws = { bit: bitW, sr: srW, bd: bdW, ch: chW, fmt: fmtW };
        let techW = 0;
        for (const k in req) if (req[k]) techW += ws[k] + GdiUtils.scale(8);
        const drop = ['bit','sr','bd','ch','fmt'];
        for (const k of drop) {
            if (req[k] && avail - techW < GdiUtils.scale(220)) {
                req[k] = false;
                techW -= ws[k] + GdiUtils.scale(8);
            }
        }
        this.tt.SHOW = req;
        this.tt.TITLE_W = Math.max(GdiUtils.scale(80), avail - techW);
        let x = this.tt.TITLE_X + this.tt.TITLE_W + GdiUtils.scale(8);
        this.tt.BIT_X = x; this.tt.BIT_W = req.bit ? bitW : 0; if (req.bit) x += bitW + GdiUtils.scale(8);
        this.tt.SR_X  = x; this.tt.SR_W  = req.sr  ? srW  : 0; if (req.sr)  x += srW  + GdiUtils.scale(8);
        this.tt.BD_X  = x; this.tt.BD_W  = req.bd  ? bdW  : 0; if (req.bd)  x += bdW  + GdiUtils.scale(8);
        this.tt.CH_X  = x; this.tt.CH_W  = req.ch  ? chW  : 0; if (req.ch)  x += chW  + GdiUtils.scale(8);
        this.tt.FMT_X = x; this.tt.FMT_W = req.fmt ? fmtW : 0;
    }
}

// ============================================================================================
// 11. VIRTUAL LIST ENGINE (HARDWARE RAW SPRITE-ACCELERATED)
// ============================================================================================
class VirtualListEngine {
    scroll = 0;
    hoverIndex = -1;
    selectionAnchor = -1;
    keyboardIndex = -1;
    draggingSB = false;
    sbY = 0;
    sbScroll = 0;
    headerHovered = false;

    ratingSprites = new RatingSpriteManager();
    arrowSprites  = new HeaderArrowSpriteManager();

    maxScroll(itemCount, rowH, listH) {
        return Math.max(0, itemCount * rowH - Math.max(0, listH));
    }

    clamp(itemCount, rowH, listH) {
        this.scroll = GdiUtils.clamp(this.scroll, 0, this.maxScroll(itemCount, rowH, listH));
    }

    rowFromY(y, rowH, listTop, listBot, itemCount) {
        if (y < listTop || y >= listBot || rowH <= 0) return -1;
        const idx = Math.floor((y - listTop + this.scroll) / rowH);
        return (idx >= 0 && idx < itemCount) ? idx : -1;
    }

    stepVisibleTrack(curTrackIdx, delta, playlistStore) {
        const nodes = playlistStore.flatNodes;
        if (!nodes.length) return -1;

        if (delta === -Infinity) {
            for (let i = 0; i < nodes.length; i++) {
                if (nodes[i].type === PlaylistStore.NODE_TYPE.TRACK) return nodes[i].trackIdx;
            }
            return -1;
        }
        if (delta === Infinity) {
            for (let i = nodes.length - 1; i >= 0; i--) {
                if (nodes[i].type === PlaylistStore.NODE_TYPE.TRACK) return nodes[i].trackIdx;
            }
            return -1;
        }

        let slot = playlistStore.nodeIndexForTrack(curTrackIdx);
        if (slot < 0) {
            if (delta < 0) {
                for (let i = nodes.length - 1; i >= 0; i--) {
                    if (nodes[i].type === PlaylistStore.NODE_TYPE.TRACK && nodes[i].trackIdx <= curTrackIdx) {
                        return nodes[i].trackIdx;
                    }
                }
                return this.stepVisibleTrack(curTrackIdx, -Infinity, playlistStore);
            }
            for (let i = 0; i < nodes.length; i++) {
                if (nodes[i].type === PlaylistStore.NODE_TYPE.TRACK && nodes[i].trackIdx >= curTrackIdx) {
                    return nodes[i].trackIdx;
                }
            }
            return this.stepVisibleTrack(curTrackIdx, Infinity, playlistStore);
        }

        if (delta === 0) return curTrackIdx;
        const step = delta > 0 ? 1 : -1;
        let remaining = Math.abs(delta);
        let lastValid = curTrackIdx;

        for (let s = slot + step; s >= 0 && s < nodes.length; s += step) {
            if (nodes[s].type === PlaylistStore.NODE_TYPE.TRACK) {
                lastValid = nodes[s].trackIdx;
                if (--remaining <= 0) break;
            }
        }
        return lastValid;
    }

    ensureVisibleTrack(trackIdx, playlistStore, layoutMetrics) {
        if (layoutMetrics.rowH <= 0 || trackIdx < 0 || trackIdx >= playlistStore.rows.length) return;
        const slot = playlistStore.nodeIndexForTrack(trackIdx);
        if (slot < 0) return;
        const top = slot * layoutMetrics.rowH;
        const bot = top + layoutMetrics.rowH;
        const viewH = layoutMetrics.listH;
        if (top < this.scroll) this.scroll = top;
        else if (bot > this.scroll + viewH) this.scroll = bot - viewH;
        this.clamp(playlistStore.flatNodes.length, layoutMetrics.rowH, viewH);
    }

    ensureFocusVisible(rowIdx, playlistStore, layoutMetrics) {
        if (layoutMetrics.rowH <= 0 || rowIdx < 0 || rowIdx >= playlistStore.rows.length) return;
        let slot = playlistStore.nodeIndexForTrack(rowIdx);
        if (slot < 0) {
            for (let h = 0; h < playlistStore.headers.length; h++) {
                const hdr = playlistStore.headers[h];
                if (hdr.index <= rowIdx && (hdr.end === undefined || rowIdx <= hdr.end)) {
                    for (let fi = 0; fi < playlistStore.flatNodes.length; fi++) {
                        const n = playlistStore.flatNodes[fi];
                        if (n.type === PlaylistStore.NODE_TYPE.BANNER && n.headerRef === hdr) { slot = fi; break; }
                    }
                    break;
                }
            }
        }
        if (slot < 0) return;
        const top = slot * layoutMetrics.rowH;
        const bot = top + layoutMetrics.rowH;
        const viewH = layoutMetrics.listH;
        if (top < this.scroll) this.scroll = top;
        else if (bot > this.scroll + viewH) this.scroll = bot - viewH;
        this.clamp(playlistStore.flatNodes.length, layoutMetrics.rowH, viewH);
    }

    restoreSelection(playlistStore) {
        const p = plman.ActivePlaylist;
        if (p < 0 || !playlistStore.rows.length) {
            this.keyboardIndex = -1;
            return;
        }

        // O(1) fast path: focused item is already selected
        const focus = plman.GetPlaylistFocusItemIndex(p);
        if (focus >= 0 && focus < playlistStore.rows.length && plman.IsPlaylistItemSelected(p, focus)) {
            this.keyboardIndex = focus;
            return;
        }

        let hasSel = false;
        let selList = null;
        try {
            selList = plman.GetPlaylistSelectedItems(p);
            hasSel = Boolean(selList && selList.Count > 0);
        } catch {
            for (let i = 0; i < playlistStore.rows.length; i++) {
                if (plman.IsPlaylistItemSelected(p, i)) {
                    hasSel = true;
                    break;
                }
            }
        } finally {
            if (selList && typeof selList.Dispose === 'function') {
                try { selList.Dispose(); } catch {}
            }
        }

        if (!hasSel) {
            this.keyboardIndex = -1;
            return;
        }

        if (focus >= 0 && focus < playlistStore.rows.length) {
            this.keyboardIndex = focus;
        } else {
            this.keyboardIndex = -1;
            for (let i = 0; i < playlistStore.rows.length; i++) {
                if (plman.IsPlaylistItemSelected(p, i)) {
                    this.keyboardIndex = i;
                    break;
                }
            }
        }
    }

    hitTestRating(x, y, playlistStore, settings, layoutMetrics, textMeasurer, themeManager, playbackManager) {
        if (!settings.showRating || y < layoutMetrics.listTop || y >= layoutMetrics.viewBottom ||
            x < layoutMetrics.viewX || x >= layoutMetrics.viewRight || layoutMetrics.rowH <= 0 || themeManager.isTerminalTech) return null;
        const slot = Math.floor((y - layoutMetrics.listTop + this.scroll) / layoutMetrics.rowH);
        const rowTop = layoutMetrics.listTop + slot * layoutMetrics.rowH - this.scroll;
        if (layoutMetrics.isDouble && (y - rowTop > layoutMetrics.titleZoneH)) return null;

        const idx = playlistStore.trackIndexFromSlot(slot);
        if (idx < 0 || idx >= playlistStore.rows.length) return null;
        const row = playlistStore.rows[idx];
        if (!row?.handle) return null;

        const font = themeManager.SF?.fonts?.rating;
        if (!font) return null;
        const sW = this.ratingSprites.starWidth || textMeasurer.get('\u2605', font);
        if (sW <= 0) return null;

        const smallFont = themeManager.SF?.fonts?.small;
        const isPlaying = idx === playlistStore.playingIndex;
        const timeStr = (isPlaying && !settings.disableTimer) ? playbackManager.cachedTime : row.time;
        const tw = smallFont ? textMeasurer.get(timeStr, smallFont) : 0;

        let rX = layoutMetrics.viewRight - GdiUtils.scale(8) - tw - GdiUtils.scale(16);
        if (settings.showQueuePosition && row.queueIdx > 0 && smallFont) {
            rX -= (textMeasurer.get(`[${row.queueIdx}]`, smallFont) + GdiUtils.scale(12));
        }
        const ratingRight = rX;
        const ratingLeft = ratingRight - (sW * 5);

        if (x >= ratingLeft && x < ratingRight) {
            return { idx, val: Math.min(5, Math.max(1, Math.floor((x - ratingLeft) / sW) + 1)) };
        }
        return null;
    }

    draw(gr, playlistStore, themeManager, layoutMetrics, textMeasurer, settings, compositor, playbackManager) {
        if (!themeManager.SF || layoutMetrics.viewW <= 0 || layoutMetrics.listH <= 0 || layoutMetrics.rowH <= 0) return;
        const vx = layoutMetrics.viewX;
        const vw = layoutMetrics.viewW;
        const vRight = layoutMetrics.viewRight;
        const listTop = layoutMetrics.listTop;
        const listBot = layoutMetrics.viewBottom;
        const viewH = layoutMetrics.listH;
        const nodes = playlistStore.flatNodes;
        if (!nodes.length) return;

        const first = Math.max(0, Math.floor(this.scroll / layoutMetrics.rowH));
        const last = Math.min(nodes.length - 1, Math.ceil((this.scroll + viewH) / layoutMetrics.rowH));

        // Hoist DPI scales once per frame
        const s2  = GdiUtils.scale(2);
        const s3  = GdiUtils.scale(3);
        const s4  = GdiUtils.scale(4);
        const s8  = GdiUtils.scale(8);
        const s12 = GdiUtils.scale(12);
        const s16 = GdiUtils.scale(16);
        const s20 = GdiUtils.scale(20);
        const s34 = GdiUtils.scale(34);
        const s40 = GdiUtils.scale(40);

        let hlCol          = themeManager.getHighlightColor(settings, compositor);
        let playingTextCol = ThemeManager.PLAY_COLOURS[settings.playingTextColIdx] || GdiUtils.RGB(255, 255, 255);

        const crtPal = CrtOverlayEngine.getPhosphor(settings);
        if (crtPal) {
            hlCol          = crtPal.accent;
            playingTextCol = crtPal.playingText;
        }

        const plAlpha   = (settings.style === 3) ? 35 : (settings.style === 4) ? 30 : 40;
        const tintAlpha = playbackManager.isPaused ? Math.round(plAlpha * 0.5) : plAlpha;
        const playTint  = themeManager.getPlayTint(hlCol, tintAlpha);

        const s = themeManager.SF.s;
        const fonts = themeManager.SF.fonts;
        const isMono = themeManager.SF.isMono || {};
        const isTerm = themeManager.isTerminalTech;
        const rowH = layoutMetrics.rowH;
        const isDouble = layoutMetrics.isDouble;
        const activePl = plman.ActivePlaylist;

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
        let txtCol = settings.useTrackTextColor ? settings.trackTextColor : (useDynCols ? themeManager.dynRowCache.txtCol : (s.colText || GdiUtils.RGB(255, 255, 255)));
        let dimColVal = settings.useSubHeaderTextColor ? settings.subHeaderTextColor : (useDynCols ? themeManager.dynRowCache.dimColVal : (s.colDim || GdiUtils.RGBA(255,255,255,130)));
        let bannerCol = settings.useAlbumHeaderColor ? settings.albumHeaderColor : hlCol;

        if (crtPal) {
            txtCol    = crtPal.text;
            dimColVal = crtPal.dim;
            bannerCol = crtPal.accent;
        }

        // Hoist per-row overlay / accent colours outside the loop
        const bannerBg          = crtPal ? GdiUtils.setAlpha(crtPal.accent, 22) : GdiUtils.RGBA(255, 255, 255, 22);
        const bannerLine        = crtPal ? GdiUtils.setAlpha(crtPal.accent, 65) : GdiUtils.RGBA(255, 255, 255, 50);
        const queueBg           = GdiUtils.RGBA(150, 150, 150, 15);
        const selectedBg        = crtPal ? GdiUtils.setAlpha(crtPal.accent, 60) : GdiUtils.RGBA(100, 120, 150, 80);
        const kbBg              = GdiUtils.RGBA(250, 250, 250, 20);
        const rowLineCol        = GdiUtils.RGBA(255, 255, 255, 12);
        const playTimeCol       = crtPal ? crtPal.playingText : GdiUtils.RGB(255, 255, 255);
        const zeroPlaycountCol  = GdiUtils.setAlpha(dimColVal, 65);
        const termNumCol        = crtPal ? crtPal.num : (s.colNum || txtCol);
        const termBitrateCol    = crtPal ? crtPal.dim : (s.colBitrate    || GdiUtils.RGB(224,175,104));
        const termSampleRateCol = crtPal ? crtPal.dim : (s.colSampleRate || GdiUtils.RGB(125,207,255));
        const termBitDepthCol   = crtPal ? crtPal.dim : (s.colBitDepth   || GdiUtils.RGB(158,206,106));
        const termChannelsCol   = crtPal ? crtPal.dim : (s.colChannels   || GdiUtils.RGB(255,158,100));
        const termCodecCol      = crtPal ? crtPal.dim : (s.colFormat     || GdiUtils.RGB(247,118,142));

        const font = fonts.track;
        const smallFont = fonts.small;
        const bfont = fonts.album || fonts.small || fonts.track;
        const arrowFont = fonts.arrow || bfont;

        const optShift = (f, mono, isDigits = false) => {
            if (!f) return 0;
            return Math.round(f.Height * (mono ? 0.02 : (isDigits ? 0.08 : 0.04)));
        };

        const vOffTk      = font      ? Math.floor((rowH - font.Height) / 2) - optShift(font, isMono.track, false) : 0;
        const vOffSm      = smallFont ? Math.floor((rowH - smallFont.Height) / 2) - optShift(smallFont, isMono.small, true) : 0;
        const vOffTitleD  = font      ? Math.floor((layoutMetrics.titleZoneH - font.Height) / 2) - optShift(font, isMono.track, false) : 0;
        const vOffNumD    = smallFont ? Math.floor((layoutMetrics.titleZoneH - smallFont.Height) / 2) - optShift(smallFont, isMono.small, true) : 0;
        const vOffArtistD = smallFont ? Math.floor((layoutMetrics.artistZoneH - smallFont.Height) / 2) - optShift(smallFont, isMono.small, false) : 0;

        if (settings.showRating && fonts.rating) {
            const emptyStarCol = crtPal ? GdiUtils.setAlpha(crtPal.dim, 100) : GdiUtils.RGBA(255, 255, 255, 55);
            this.ratingSprites.rebuild(fonts.rating, hlCol, emptyStarCol, textMeasurer);
        }
        if (arrowFont) {
            this.arrowSprites.rebuild(arrowFont, bannerCol, textMeasurer);
        }

        const bVOffArrow = Math.max(0, Math.floor((rowH - this.arrowSprites.height) / 2));
        const bVOffText  = bfont ? Math.floor((rowH - bfont.Height) / 2) - optShift(bfont, isMono.album, false) : 0;
        const pcOff      = fonts.playcount ? Math.floor(((isDouble ? layoutMetrics.titleZoneH : rowH) - fonts.playcount.Height) / 2) - optShift(fonts.playcount, isMono.playcount, true) : 0;

        const icIcon   = themeManager.SF.scaledIconFont;
        const icYOff   = icIcon ? Math.max(0, Math.floor(((isDouble ? layoutMetrics.titleZoneH : rowH) - icIcon.Height) / 2)) : 0;
        const numSlotW = Math.max(s34, icIcon ? Math.max(s34, icIcon.Height) : s34);
        const titleX   = vx + s8 + numSlotW + s4;

        const icPaused = playbackManager.isPaused;
        const icFontName = ['', 'Guifx2 v2 16', 'FontAwesome', 'Segoe MDL2 Assets'][settings.playIcon | 0];
        const icChar = icPaused ? (icFontName === 'FontAwesome' ? '\uf04c' : icFontName === 'Segoe MDL2 Assets' ? '\uE769' : '\u23F8')
                                : (icFontName === 'FontAwesome' ? '\uf04b' : icFontName === 'Segoe MDL2 Assets' ? '\uE768' : '\u25B6');
        const effPlaying = playlistStore.playingIndex >= 0 ? playlistStore.playingIndex : -1;

        for (let i = first; i <= last; i++) {
            const node = nodes[i];
            if (!node) continue;
            const y = Math.floor(listTop + i * rowH - this.scroll);
            if (y + rowH <= listTop) continue;
            if (y >= listBot) break;

            if (node.type === PlaylistStore.NODE_TYPE.BANNER) {
                const hdr = node.headerRef;
                if (!hdr || hdr.index < 0 || hdr.index >= playlistStore.rows.length) continue;
                const hdrText = hdr.bannerText || 'Unknown Album';
                const bannerPlaying = effPlaying >= hdr.index && (hdr.end === undefined || effPlaying <= hdr.end);

                gr.FillSolidRect(vx, y, vw, rowH, bannerBg);
                gr.FillSolidRect(vx, y, vw, 1, bannerLine);

                if (node.collapsed && bannerPlaying) {
                    gr.FillSolidRect(vx, y, vw, rowH, playTint);
                    gr.FillSolidRect(vx, y, s3, rowH, hlCol);
                }

                const arrowRaw    = this.arrowSprites.getRawSprite(node.collapsed);
                const arrowSprite = this.arrowSprites.getSprite(node.collapsed);
                const aW = this.arrowSprites.width;
                const aH = this.arrowSprites.height;
                if (arrowRaw && typeof gr.GdiAlphaBlend === 'function') {
                    gr.GdiAlphaBlend(arrowRaw, vx + s8, y + bVOffArrow, aW, aH, 0, 0, aW, aH, 255);
                } else if (arrowSprite) {
                    gr.DrawImage(arrowSprite, vx + s8, y + bVOffArrow, aW, aH, 0, 0, aW, aH);
                }
                if (bfont) {
                    CrtOverlayEngine.drawText(gr, hdrText, bfont, bannerPlaying ? playingTextCol : bannerCol, vx + s8 + aW + s4, y + bVOffText, Math.max(1, vw - s16 - aW), bfont.Height + s2, 0x1004, settings, bannerPlaying);
                }
                continue;
            }

            const idx = node.trackIdx;
            if (idx < 0 || idx >= playlistStore.rows.length) continue;
            const r = playlistStore.rows[idx];
            if (!r?.handle) continue;

            const isPlaying = idx === playlistStore.playingIndex, isActive = effPlaying === idx;
            const isSelected = activePl >= 0 && plman.IsPlaylistItemSelected(activePl, idx);

            gr.FillSolidRect(vx, y, vw, rowH, idx % 2 === 0 ? rowEven : rowOdd);
            if (settings.showQueuePosition && r.queueIdx > 0) gr.FillSolidRect(vx, y, vw, rowH, queueBg);

            if (isActive) {
                gr.FillSolidRect(vx, y, vw, rowH, playTint);
                if (settings.showPlayingIndicator && !isTerm) {
                    gr.FillSolidRect(vx, y, s3, rowH, hlCol);
                }
            }
            if (isSelected) {
                gr.FillSolidRect(vx, y, vw, rowH, selectedBg);
            } else if (this.keyboardIndex === idx && !isActive) {
                gr.FillSolidRect(vx, y, vw, rowH, kbBg);
            }

            const numStr = String(settings.perAlbumTrackNum ? (r.trackNum || r.albumTrackNum) : idx + 1);
            const timeStr = (isPlaying && !settings.disableTimer) ? playbackManager.cachedTime : r.time;

            if (isTerm) {
                if (font) {
                    const termRowH = font.Height + s2;
                    CrtOverlayEngine.drawText(gr, isPlaying ? `>${numStr}` : numStr, font, isActive ? hlCol : termNumCol, vx + s4, y + vOffTk, layoutMetrics.tt.NUM_W, termRowH, 0x1004, settings, isActive);
                    CrtOverlayEngine.drawText(gr, r.title, font, isActive ? playingTextCol : txtCol, layoutMetrics.tt.TITLE_X, y + vOffTk, layoutMetrics.tt.TITLE_W, termRowH, 0x1004, settings, isActive);

                    const drawTech = (cond, txt, col, rx, rw) => { if (cond && txt) CrtOverlayEngine.drawText(gr, txt, font, col, rx, y + vOffTk, rw, termRowH, 0x1004, settings, false); };
                    drawTech(layoutMetrics.tt.SHOW.bit, r.bitrateStr,    termBitrateCol,    layoutMetrics.tt.BIT_X, layoutMetrics.tt.BIT_W);
                    drawTech(layoutMetrics.tt.SHOW.sr,  r.sampleRateStr, termSampleRateCol, layoutMetrics.tt.SR_X,  layoutMetrics.tt.SR_W);
                    drawTech(layoutMetrics.tt.SHOW.bd,  r.bitDepthStr,   termBitDepthCol,   layoutMetrics.tt.BD_X,  layoutMetrics.tt.BD_W);
                    drawTech(layoutMetrics.tt.SHOW.ch,  r.channels,      termChannelsCol,   layoutMetrics.tt.CH_X,  layoutMetrics.tt.CH_W);
                    drawTech(layoutMetrics.tt.SHOW.fmt, r.codec,         termCodecCol,      layoutMetrics.tt.FMT_X, layoutMetrics.tt.FMT_W);

                    const tw = textMeasurer.get(timeStr, font);
                    CrtOverlayEngine.drawText(gr, timeStr, font, isPlaying ? playTimeCol : dimColVal, vRight - s8 - tw, y + vOffTk, tw + s2, termRowH, 0, settings, false);
                }
            } else {
                if (s.rowLines && !isDouble) gr.FillSolidRect(titleX, y + rowH - 1, Math.max(0, vRight - titleX), 1, rowLineCol);
                let nL = numStr;
                if (isPlaying && settings.playIcon > 0 && icIcon) {
                    if (icPaused || (!settings.playIconBlink || playbackManager.flashState)) {
                        gr.DrawString(icChar, icIcon, hlCol, vx + s8, y + icYOff, numSlotW, icIcon.Height + s2, 0x0000);
                        nL = null;
                    } else nL = null;
                }
                if (nL && smallFont) {
                    const numY = y + (isDouble ? vOffNumD : vOffSm);
                    CrtOverlayEngine.drawText(gr, nL, smallFont, isActive ? hlCol : termNumCol, vx + s8, numY, numSlotW, smallFont.Height + s2, 0x1004, settings, false);
                }

                const tw = smallFont ? textMeasurer.get(timeStr, smallFont) : 0;
                let reservedRight = s8 + Math.max(tw, s40) + s16;
                if (settings.showPlaycount && fonts.playcount) {
                    reservedRight += textMeasurer.get(r.playcount, fonts.playcount) + s20;
                }
                if (settings.showRating && fonts.rating) {
                    reservedRight += (this.ratingSprites.stripWidth || (textMeasurer.get('\u2605', fonts.rating) * 5)) + s12;
                }
                if (settings.showQueuePosition && r.queueIdx > 0 && smallFont) {
                    reservedRight += textMeasurer.get(`[${r.queueIdx}]`, smallFont) + s12;
                }
                const maxTitleW = Math.max(s40, vw - (titleX - vx) - reservedRight);

                if (isDouble) {
                    if (font) CrtOverlayEngine.drawText(gr, r.title, font, isActive ? playingTextCol : txtCol, titleX, y + vOffTitleD, maxTitleW, font.Height + s2, 0x1004, settings, isActive);
                    if (smallFont) CrtOverlayEngine.drawText(gr, r.artist, smallFont, dimColVal, titleX, y + layoutMetrics.titleZoneH + vOffArtistD, maxTitleW, smallFont.Height + s2, 0x1004, settings, false);
                } else {
                    if (font) CrtOverlayEngine.drawText(gr, r.title, font, isActive ? playingTextCol : txtCol, titleX, y + vOffTk, maxTitleW, font.Height + s2, 0x1004, settings, isActive);
                }

                const rightY = y + (isDouble ? vOffNumD : vOffSm);
                if (smallFont) CrtOverlayEngine.drawText(gr, timeStr, smallFont, isPlaying ? playTimeCol : dimColVal, vRight - s8 - tw, rightY, tw + s2, smallFont.Height + s2, 0, settings, false);

                let rX = vRight - s8 - tw - s16;
                if (settings.showQueuePosition && r.queueIdx > 0 && smallFont) {
                    const qS = `[${r.queueIdx}]`, qW = textMeasurer.get(qS, smallFont);
                    CrtOverlayEngine.drawText(gr, qS, smallFont, hlCol, rX - qW, rightY, qW + s2, smallFont.Height + s2, 0, settings, false);
                    rX -= (qW + s12);
                }

                if (settings.showRating && fonts.rating) {
                    const rRaw = this.ratingSprites.getRawSprite(r.rating);
                    const rBmp = this.ratingSprites.getSprite(r.rating);
                    const rW = this.ratingSprites.stripWidth;
                    const rH = this.ratingSprites.stripHeight;
                    const sx = rX - rW;
                    const rY = y + Math.floor(((isDouble ? layoutMetrics.titleZoneH : rowH) - rH) / 2);
                    if (rRaw && typeof gr.GdiAlphaBlend === 'function') {
                        gr.GdiAlphaBlend(rRaw, sx, rY, rW, rH, 0, 0, rW, rH, 255);
                    } else if (rBmp) {
                        gr.DrawImage(rBmp, sx, rY, rW, rH, 0, 0, rW, rH);
                    }
                    rX -= (rW + s12);
                }

                if (settings.showPlaycount && fonts.playcount) {
                    const pW = textMeasurer.get(r.playcount, fonts.playcount);
                    const pcY = y + pcOff;
                    CrtOverlayEngine.drawText(gr, r.playcount, fonts.playcount, r.playcount !== '0' ? dimColVal : zeroPlaycountCol, rX - pW, pcY, pW + s2, fonts.playcount.Height + s4, 0, settings, false);
                    rX -= (pW + s20);
                }
            }
        }
    }

    drawScrollbar(gr, playlistStore, layoutMetrics, settings = null) {
        const viewH = layoutMetrics.listH;
        const totalH = playlistStore.flatNodes.length * layoutMetrics.rowH;
        if (totalH <= viewH || viewH <= 0) return;

        const crtPal = settings ? CrtOverlayEngine.getPhosphor(settings) : null;
        const tH = Math.max(GdiUtils.scale(20), Math.floor(viewH * viewH / totalH));
        const scrollRange = totalH - viewH;
        const thumbRange = viewH - tH;
        const tY = layoutMetrics.listTop + (thumbRange > 0 ? Math.floor(this.scroll * thumbRange / scrollRange) : 0);
        const sbX = layoutMetrics.viewRight - GdiUtils.scale(6);
        gr.FillSolidRect(sbX, layoutMetrics.listTop, GdiUtils.scale(6), viewH, GdiUtils.RGBA(255, 255, 255, 8));
        gr.FillSolidRect(sbX, tY, GdiUtils.scale(6), tH, crtPal ? GdiUtils.setAlpha(crtPal.accent, 110) : GdiUtils.RGBA(255, 255, 255, 80));
    }

    dispose() {
        this.ratingSprites.dispose();
        this.arrowSprites.dispose();
    }
}

// ============================================================================================
// 11B. PLAYLISTS SECTION & MONITORED FOLDER ENGINE (playlists-v2.0 + CUSTOM FORMATS)
// ============================================================================================
class PlaylistsSectionEngine {
    static EXTS = ['.fpl', '.fplite', '.m3u', '.m3u8', '.pls', '.xspf', '.asx', '.wpl', '.b4s', '.mpcpl', '.cue'];
    static FILTER_LABELS = ['All', 'v2.0', 'Folder'];
    static MAX_FILES = 500;
    static MAX_DIRS_PER_LEVEL = 50;

    internalPlaylists = [];
    folderPlaylists = [];
    items = [];
    scrollRow = 0;
    selectedFolderPath = '';
    hoveredZone = '';
    hoveredRowIdx = -1;
    draggingSB = false;
    sbY = 0;
    sbStartRow = 0;

    #internalSig = '';
    #customSig = '';
    #customCfgKey = '';
    #watchTimer = null;
    #watchWasHidden = false;
    #lastSyncState = null;
    #barRects = { filter: null, save: null, refresh: null };

    static getInternalDir() {
        return GdiUtils.sanitizePath(`${GdiUtils.getProfilePath()}playlists-v2.0`);
    }

    static parseFplitePaths(text) {
        if (!text) return [];
        const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
        const out = [];
        for (let i = 0; i < lines.length; i++) {
            let line = lines[i].trim();
            if (!line || line.startsWith('#')) continue;
            if (/^file:\/\//i.test(line)) {
                line = line.replace(/^file:\/\/\/?/i, '');
                if (/^[a-zA-Z]:/.test(line)) {
                    line = line.replace(/\//g, '\\');
                } else if (line.startsWith('/')) {
                    line = line.substring(1);
                } else {
                    line = `\\\\${line.replace(/\//g, '\\')}`;
                }
            }
            out.push(line);
        }
        return out;
    }

    #isPlaylistWriteLocked(plIdx) {
        if (plIdx < 0) return true;
        try {
            if (typeof plman.IsAutoPlaylist === 'function' && plman.IsAutoPlaylist(plIdx)) return true;
            if (typeof plman.GetPlaylistLockedActions === 'function') {
                const actions = plman.GetPlaylistLockedActions(plIdx);
                return Array.isArray(actions) && (actions.includes('AddItems') || actions.includes('RemoveItems'));
            } else if (typeof plman.IsPlaylistLocked === 'function' && plman.IsPlaylistLocked(plIdx)) {
                return true;
            }
        } catch {}
        return false;
    }

    #scanInternal(settings, force = false) {
        if (!settings.playlistsMonitorInternal) {
            const changed = this.internalPlaylists.length > 0 || this.#internalSig !== '';
            this.internalPlaylists = [];
            this.#internalSig = '';
            return changed;
        }

        const dir = PlaylistsSectionEngine.getInternalDir();
        const sigParts = [];
        const list = [];
        const seenGuids = new Set();
        const seenNames = new Set();

        const activePl = plman.ActivePlaylist;
        const plCount = plman.PlaylistCount | 0;
        let playingPl = -1;
        try {
            if (fb.IsPlaying) {
                const loc = plman.GetPlayingItemLocation();
                if (loc && loc.IsValid) playingPl = loc.PlaylistIndex;
            }
        } catch {}

        // 1. Live playlists in exact foobar2000 tab order
        for (let i = 0; i < plCount; i++) {
            let name = `Playlist ${i + 1}`;
            let count = 0;
            let guid = '';
            let isAuto = false;
            try { name = plman.GetPlaylistName(i) || name; } catch {}
            try { count = plman.PlaylistItemCount(i) | 0; } catch {}
            try { if (typeof plman.GetGUID === 'function') guid = (plman.GetGUID(i) || '').toUpperCase(); } catch {}
            try { isAuto = typeof plman.IsAutoPlaylist === 'function' && Boolean(plman.IsAutoPlaylist(i)); } catch {}

            if (guid) seenGuids.add(guid);
            seenNames.add(name.toLowerCase().trim());

            const fplitePath = (dir && guid) ? `${dir}\\playlist-${guid}.fplite` : '';
            const hasFile = Boolean(fplitePath && utils.IsFile(fplitePath));
            const fMtime = hasFile && typeof utils.GetLastModified === 'function' ? utils.GetLastModified(fplitePath) : 0;

            sigParts.push(`L:${i}:${guid}:${name}:${count}:${i === activePl ? 1 : 0}:${i === playingPl ? 1 : 0}:${fMtime}`);
            list.push({
                kind: 'internal',
                key: `v2:${guid || `${i}:${name.toLowerCase()}`}`,
                uuid: guid,
                name,
                displayName: name,
                ext: hasFile ? 'FPLITE' : 'LIVE',
                path: hasFile ? fplitePath : '',
                mtime: fMtime,
                plIndex: i,
                count,
                isActive: i === activePl,
                isPlaying: i === playingPl,
                isAuto,
                isLocked: this.#isPlaylistWriteLocked(i)
            });
        }

        // 2. Unloaded / disk-only entries from profile\playlists-v2.0\index.txt + playlist-*.fplite
        if (dir && utils.IsDirectory(dir)) {
            const indexNames = new Map();
            const indexPath = `${dir}\\index.txt`;
            if (utils.IsFile(indexPath)) {
                try {
                    const idxMtime = typeof utils.GetLastModified === 'function' ? utils.GetLastModified(indexPath) : 0;
                    sigParts.push(`IDX:${idxMtime}`);
                    const rawIdx = utils.ReadUTF8(indexPath) || '';
                    const lines = rawIdx.replace(/^\uFEFF/, '').split(/\r?\n/);
                    for (let i = 0; i < lines.length; i++) {
                        const line = lines[i].trim();
                        if (!line) continue;
                        const colon = line.indexOf(':');
                        if (colon <= 0) continue;
                        const uuid = line.substring(0, colon).trim().toUpperCase();
                        const name = line.substring(colon + 1).trim();
                        if (uuid && name) indexNames.set(uuid, name);
                    }
                } catch (e) {
                    Debug.log('PlaylistsSectionEngine.readIndexTxt', e);
                }
            }

            try {
                const fpliteFiles = utils.Glob(`${dir}\\playlist-*.fplite`);
                if (Array.isArray(fpliteFiles)) {
                    for (const fp of fpliteFiles) {
                        if (typeof fp !== 'string') continue;
                        const base = fp.substring(fp.lastIndexOf('\\') + 1, fp.lastIndexOf('.'));
                        const uuid = base.replace(/^playlist-/i, '').toUpperCase();
                        if (seenGuids.has(uuid)) continue;

                        const name = indexNames.get(uuid) || uuid;
                        if (seenNames.has(name.toLowerCase().trim())) continue;
                        const fMtime = typeof utils.GetLastModified === 'function' ? utils.GetLastModified(fp) : 0;
                        sigParts.push(`D:${uuid}:${name}:${fMtime}`);
                        list.push({
                            kind: 'internal',
                            key: `v2disk:${uuid}`,
                            uuid,
                            name,
                            displayName: indexNames.has(uuid) ? name : `${uuid} (Unindexed)`,
                            ext: 'FPLITE',
                            path: fp,
                            mtime: fMtime,
                            plIndex: -1,
                            count: -1,
                            isActive: false,
                            isPlaying: false,
                            isAuto: false,
                            isLocked: false
                        });
                    }
                }
            } catch (e) {
                Debug.log('PlaylistsSectionEngine.scanFplite', e);
            }
        }

        const newSig = sigParts.join('|');
        const changed = force || (newSig !== this.#internalSig);
        this.#internalSig = newSig;
        if (changed) this.internalPlaylists = list;
        return changed;
    }

    #scanCustom(settings, resolveDirFn, force = false) {
        const resolvedRoot = resolveDirFn(settings.playlistsCustomFolder || '');
        const includeSub = Boolean(settings.playlistsIncludeSubfolders);
        const cfgKey = `${resolvedRoot}|${includeSub ? 1 : 0}`;
        if (cfgKey !== this.#customCfgKey) {
            force = true;
            this.#customCfgKey = cfgKey;
        }

        if (!resolvedRoot || !utils.IsDirectory(resolvedRoot)) {
            const hadItems = this.folderPlaylists.length > 0 || this.#customSig !== '';
            this.folderPlaylists = [];
            this.#customSig = '';
            return hadItems;
        }

        const collected = [];
        const sigParts = [];
        const rootLen = resolvedRoot.endsWith('\\') ? resolvedRoot.length : resolvedRoot.length + 1;

        const walk = (dir, depth) => {
            if (collected.length >= PlaylistsSectionEngine.MAX_FILES) return;
            const sep = dir.endsWith('\\') ? '' : '\\';
            try {
                const dirMtime = typeof utils.GetLastModified === 'function' ? utils.GetLastModified(dir) : 0;
                sigParts.push(`D:${dir}:${dirMtime}`);

                const files = utils.Glob(`${dir}${sep}*.*`);
                if (Array.isArray(files)) {
                    for (let i = 0; i < files.length && collected.length < PlaylistsSectionEngine.MAX_FILES; i++) {
                        const f = files[i];
                        if (typeof f !== 'string') continue;
                        const dot = f.lastIndexOf('.');
                        if (dot === -1) continue;
                        const ext = f.substring(dot).toLowerCase();
                        if (!PlaylistsSectionEngine.EXTS.includes(ext)) continue;

                        const slash = f.lastIndexOf('\\');
                        const baseName = f.substring(slash + 1, dot);
                        const rel = f.substring(rootLen, dot);
                        const mtime = typeof utils.GetLastModified === 'function' ? utils.GetLastModified(f) : 0;

                        sigParts.push(`F:${f}:${mtime}`);
                        collected.push({
                            kind: 'folder',
                            key: `fld:${f.toLowerCase()}`,
                            name: baseName,
                            displayName: rel || baseName,
                            ext: ext.substring(1).toUpperCase(),
                            path: f,
                            mtime,
                            loadedIndex: -1
                        });
                    }
                }

                if (includeSub && depth < 2 && collected.length < PlaylistsSectionEngine.MAX_FILES) {
                    const subs = utils.Glob(`${dir}${sep}*`, 0);
                    if (Array.isArray(subs)) {
                        let subCount = 0;
                        for (let i = 0; i < subs.length && subCount < PlaylistsSectionEngine.MAX_DIRS_PER_LEVEL; i++) {
                            const sub = subs[i];
                            if (typeof sub !== 'string') continue;
                            const sName = sub.substring(sub.lastIndexOf('\\') + 1);
                            if (sName === '.' || sName === '..') continue;
                            if (utils.IsDirectory(sub)) {
                                subCount++;
                                walk(sub, depth + 1);
                            }
                        }
                    }
                }
            } catch (e) {
                Debug.log('PlaylistsSectionEngine.scanCustom', e);
            }
        };

        walk(resolvedRoot, 0);
        collected.sort((a, b) => a.displayName.localeCompare(b.displayName, undefined, { numeric: true, sensitivity: 'base' }));

        const newSig = sigParts.join('|');
        const changed = force || (newSig !== this.#customSig);
        this.#customSig = newSig;
        if (changed) this.folderPlaylists = collected;
        return changed;
    }

    refresh(settings, resolveDirFn, force = false) {
        const chInt = this.#scanInternal(settings, force);
        const chCus = this.#scanCustom(settings, resolveDirFn, force);

        if (chInt || chCus || force) {
            const nameToIdx = new Map();
            for (const ip of this.internalPlaylists) {
                if (ip.plIndex >= 0) {
                    const k = ip.name.toLowerCase().trim();
                    if (!nameToIdx.has(k)) nameToIdx.set(k, ip.plIndex);
                }
            }
            for (const fp of this.folderPlaylists) {
                const idx = nameToIdx.get(fp.name.toLowerCase().trim());
                fp.loadedIndex = (idx !== undefined) ? idx : -1;
            }
            this.rebuildItems(settings.playlistsFilterMode);
            return true;
        }
        return false;
    }

    rebuildItems(filterMode = 0) {
        const mode = GdiUtils.clamp(filterMode | 0, 0, 2);
        if (mode === 1) {
            this.items = this.internalPlaylists.slice();
        } else if (mode === 2) {
            this.items = this.folderPlaylists.slice();
        } else {
            this.items = [...this.internalPlaylists, ...this.folderPlaylists];
        }
        this.clampScroll(this.items.length);
    }

    clampScroll(visibleRows = 5) {
        const maxRow = Math.max(0, this.items.length - Math.max(1, visibleRows));
        this.scrollRow = GdiUtils.clamp(Math.round(this.scrollRow), 0, maxRow);
    }

    updateWatchTimer(settings, resolveDirFn, onChanged) {
        this.#lastSyncState = { settings, resolveDirFn, onChanged };
        const shouldRun = Boolean(settings.showPlaylistsSection && settings.playlistsExpanded && settings.playlistsAutoMonitor);
        if (!shouldRun) {
            this.#watchWasHidden = false;
            this.stopWatch();
            return;
        }
        if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
            this.#watchWasHidden = true;
            this.stopWatch();
            return;
        }
        this.#watchWasHidden = false;
        if (this.#watchTimer) return;

        this.#watchTimer = window.SetInterval(() => {
            if (!this.#lastSyncState) {
                this.stopWatch();
                return;
            }
            const st = this.#lastSyncState.settings;
            if (!st.showPlaylistsSection || !st.playlistsExpanded || !st.playlistsAutoMonitor) {
                this.stopWatch();
                return;
            }
            if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
                this.#watchWasHidden = true;
                this.stopWatch();
                return;
            }
            if (this.refresh(st, this.#lastSyncState.resolveDirFn, false)) {
                this.#lastSyncState.onChanged();
            }
        }, 3000);
    }

    markHidden() {
        if (this.#watchTimer) {
            this.#watchWasHidden = true;
            this.stopWatch();
        }
    }

    resumeWatchIfNeeded() {
        if (this.#watchWasHidden && this.#lastSyncState) {
            this.#watchWasHidden = false;
            const { settings, resolveDirFn, onChanged } = this.#lastSyncState;
            if (this.refresh(settings, resolveDirFn, false)) {
                onChanged();
            }
            this.updateWatchTimer(settings, resolveDirFn, onChanged);
        }
    }

    stopWatch() {
        if (this.#watchTimer) {
            window.ClearInterval(this.#watchTimer);
            this.#watchTimer = null;
        }
    }

    hitTest(x, y, lm) {
        if (!lm || lm.plSectionH <= 0 || x < lm.viewX || x >= lm.viewRight) return null;
        if (y >= lm.plSectionTop && y < lm.plSectionTop + lm.plBarH) {
            const hitBox = (r) => r && x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
            if (hitBox(this.#barRects.save))    return { zone: 'save' };
            if (hitBox(this.#barRects.refresh)) return { zone: 'refresh' };
            if (hitBox(this.#barRects.filter))  return { zone: 'filter' };
            return { zone: 'toggle' };
        }
        if (lm.plDrawerH > 0 && y >= lm.plDrawerTop && y < lm.plDrawerTop + lm.plDrawerH) {
            const sbHitW = Math.max(GdiUtils.scale(14), GdiUtils.scale(6));
            if (this.items.length > lm.plVisibleRows && x >= lm.viewRight - sbHitW) {
                return { zone: 'scrollbar' };
            }
            const relRow = Math.floor((y - lm.plDrawerTop) / lm.plRowH);
            const idx = this.scrollRow + relRow;
            if (idx >= 0 && idx < this.items.length) {
                return { zone: 'row', index: idx, item: this.items[idx] };
            }
            return { zone: 'drawerEmpty' };
        }
        return null;
    }

    draw(gr, lm, themeManager, textMeasurer, settings, compositor, playbackManager) {
        if (!settings.showPlaylistsSection || lm.plSectionH <= 0 || !themeManager.SF) return;

        const vx = lm.viewX;
        const vw = lm.viewW;
        const vRight = lm.viewRight;
        const barTop = lm.plSectionTop;
        const barH = lm.plBarH;
        const s = themeManager.SF.s;
        const smallFont = themeManager.SF.fonts.small || themeManager.SF.fonts.track;
        if (!smallFont) return;

        const crtPal = CrtOverlayEngine.getPhosphor(settings);
        let hlCol = themeManager.getHighlightColor(settings, compositor);
        let playingTextCol = ThemeManager.PLAY_COLOURS[settings.playingTextColIdx] || GdiUtils.RGB(255, 255, 255);
        let txtCol = settings.useTrackTextColor ? settings.trackTextColor : (s.colText || GdiUtils.RGB(235, 235, 240));
        let dimCol = settings.useSubHeaderTextColor ? settings.subHeaderTextColor : (s.colDim || GdiUtils.RGBA(255, 255, 255, 130));
        if (settings.style === 1 && compositor.domColours.length > 0) {
            if (!settings.useTrackTextColor) txtCol = themeManager.dynRowCache.txtCol;
            if (!settings.useSubHeaderTextColor) dimCol = themeManager.dynRowCache.dimColVal;
        }
        if (crtPal) {
            hlCol = crtPal.accent;
            playingTextCol = crtPal.playingText;
            txtCol = crtPal.text;
            dimCol = crtPal.dim;
        }

        const s2  = GdiUtils.scale(2);
        const s3  = GdiUtils.scale(3);
        const s4  = GdiUtils.scale(4);
        const s6  = GdiUtils.scale(6);
        const s8  = GdiUtils.scale(8);
        const s10 = GdiUtils.scale(10);
        const s14 = GdiUtils.scale(14);
        const s16 = GdiUtils.scale(16);

        const barBg = crtPal ? GdiUtils.setAlpha(crtPal.accent, 18) : GdiUtils.RGBA(0, 0, 0, 65);
        const lineCol = crtPal ? GdiUtils.setAlpha(crtPal.accent, 65) : GdiUtils.RGBA(255, 255, 255, 32);
        gr.FillSolidRect(vx, barTop, vw, barH, barBg);
        gr.FillSolidRect(vx, barTop, vw, 1, lineCol);
        if (this.hoveredZone === 'toggle') {
            gr.FillSolidRect(vx, barTop, vw, barH, GdiUtils.RGBA(255, 255, 255, 10));
        }

        let rx = vRight - s8;
        const pillH = Math.max(GdiUtils.scale(16), Math.min(barH - s6, smallFont.Height + s4));
        const pillY = barTop + Math.floor((barH - pillH) / 2);
        const vOffPill = Math.max(0, Math.floor((pillH - smallFont.Height) / 2));

        const drawPill = (label, zoneKey, accent = false) => {
            const tw = Math.ceil(textMeasurer.get(label, smallFont));
            const pw = Math.max(pillH, tw + s10);
            rx -= pw;
            const px = rx;
            const hov = this.hoveredZone === zoneKey;
            const bg = hov
                ? GdiUtils.setAlpha(hlCol, 80)
                : (accent ? GdiUtils.setAlpha(hlCol, 38) : GdiUtils.RGBA(255, 255, 255, 18));
            gr.FillSolidRect(px, pillY, pw, pillH, bg);
            gr.DrawRect(px, pillY, pw - 1, pillH - 1, 1, GdiUtils.setAlpha(accent ? hlCol : txtCol, hov ? 180 : 50));
            CrtOverlayEngine.drawText(gr, label, smallFont, hov ? playingTextCol : (accent ? hlCol : txtCol), px + Math.floor((pw - tw) / 2), pillY + vOffPill, tw + s2, smallFont.Height + s2, 0, settings, false);
            rx -= s6;
            return { x: px, y: pillY, w: pw, h: pillH };
        };

        this.#barRects.save = drawPill('+ Save', 'save', false);
        this.#barRects.refresh = drawPill('\u21BB', 'refresh', false);
        const fLbl = `${PlaylistsSectionEngine.FILTER_LABELS[settings.playlistsFilterMode | 0]}`;
        this.#barRects.filter = drawPill(fLbl, 'filter', (settings.playlistsFilterMode | 0) !== 0);

        const activeInternal = this.internalPlaylists.find(p => p.isActive);
        const chev = settings.playlistsExpanded ? '\u25BC' : '\u25B6';
        const summary = settings.playlistsExpanded
            ? `PLAYLISTS  (${this.internalPlaylists.length} v2.0 \u00B7 ${this.folderPlaylists.length} folder)`
            : `PLAYLISTS  \u2014  ${activeInternal ? `${activeInternal.name} (${Math.max(0, activeInternal.count)})` : 'None'}`;
        const vOffBar = Math.max(0, Math.floor((barH - smallFont.Height) / 2));
        const chevW = Math.max(s14, Math.ceil(textMeasurer.get(chev, smallFont)) + s4);
        CrtOverlayEngine.drawText(gr, chev, smallFont, hlCol, vx + s8, barTop + vOffBar, chevW, smallFont.Height + s2, 0, settings, false);
        const titleMaxW = Math.max(GdiUtils.scale(40), rx - (vx + s8 + chevW + s4) - s6);
        CrtOverlayEngine.drawText(gr, summary, smallFont, txtCol, vx + s8 + chevW + s4, barTop + vOffBar, titleMaxW, smallFont.Height + s2, 0x1004, settings, false);

        if (lm.plDrawerH > 0) {
            const dTop = lm.plDrawerTop;
            const dH = lm.plDrawerH;
            const rowH = lm.plRowH;
            const visRows = lm.plVisibleRows;

            const drawerBg = crtPal ? GdiUtils.setAlpha(crtPal.bg, 225) : GdiUtils.RGBA(0, 0, 0, 95);
            gr.FillSolidRect(vx, dTop, vw, dH, drawerBg);
            gr.FillSolidRect(vx, dTop, vw, 1, GdiUtils.RGBA(255, 255, 255, 16));

            if (this.items.length === 0) {
                const emptyMsg = settings.playlistsFilterMode === 2
                    ? (settings.playlistsCustomFolder ? `No playlist files in "${settings.playlistsCustomFolder}"` : 'No custom folder set (Right-click to set folder)')
                    : 'No playlists found';
                const vOffEmpty = Math.max(0, Math.floor((dH - smallFont.Height) / 2));
                CrtOverlayEngine.drawText(gr, emptyMsg, smallFont, dimCol, vx + s16, dTop + vOffEmpty, Math.max(1, vw - s16 * 2), smallFont.Height + s2, 0x1004, settings, false);
            } else {
                const hasSB = this.items.length > visRows;
                const sbReserve = hasSB ? s10 : 0;
                const vOffRow = Math.max(0, Math.floor((rowH - smallFont.Height) / 2));
                const iconSlotW = Math.max(s16, Math.ceil(textMeasurer.get('\u25B6', smallFont)) + s6);

                for (let r = 0; r < visRows; r++) {
                    const idx = this.scrollRow + r;
                    if (idx >= this.items.length) break;
                    const item = this.items[idx];
                    const ry = dTop + r * rowH;

                    const isInt = item.kind === 'internal';
                    const livePartner = (!isInt && item.loadedIndex >= 0)
                        ? this.internalPlaylists.find(p => p.plIndex === item.loadedIndex)
                        : null;
                    const isActive = isInt ? item.isActive : Boolean(livePartner?.isActive);
                    const isPlaying = isInt ? item.isPlaying : Boolean(livePartner?.isPlaying);
                    const isSelFolder = !isInt && this.selectedFolderPath && item.path === this.selectedFolderPath;
                    const isHov = this.hoveredZone === 'row' && this.hoveredRowIdx === idx;

                    if (r % 2 === 1) {
                        gr.FillSolidRect(vx, ry, vw - sbReserve, rowH, GdiUtils.RGBA(255, 255, 255, 6));
                    }
                    if (isActive || isPlaying) {
                        gr.FillSolidRect(vx, ry, vw - sbReserve, rowH, GdiUtils.setAlpha(hlCol, playbackManager.isPaused ? 22 : 38));
                        gr.FillSolidRect(vx, ry, s3, rowH, hlCol);
                    } else if (isSelFolder) {
                        gr.FillSolidRect(vx, ry, vw - sbReserve, rowH, GdiUtils.setAlpha(hlCol, 45));
                    }
                    if (isHov) {
                        gr.FillSolidRect(vx, ry, vw - sbReserve, rowH, GdiUtils.RGBA(255, 255, 255, 18));
                    }

                    const glyph = isPlaying ? '\u25B6' : (isInt ? (isActive ? '\u25CF' : '\u2261') : '\u25C7');
                    const glyphCol = (isPlaying || isActive) ? hlCol : dimCol;
                    CrtOverlayEngine.drawText(gr, glyph, smallFont, glyphCol, vx + s8, ry + vOffRow, iconSlotW, smallFont.Height + s2, 0, settings, false);

                    let metaStr = '';
                    if (isInt) {
                        const parts = [];
                        if (item.count >= 0) parts.push(`${item.count} trk`);
                        if (item.isAuto) parts.push('AUTO');
                        if (isPlaying) parts.push('PLAYING');
                        else if (isActive) parts.push('ACTIVE');
                        else if (item.plIndex < 0) parts.push('DISK');
                        else parts.push('v2.0');
                        metaStr = parts.join(' \u00B7 ');
                    } else {
                        metaStr = item.ext;
                        if (item.loadedIndex >= 0) metaStr += ' \u00B7 OPEN';
                    }

                    const metaW = Math.ceil(textMeasurer.get(metaStr, smallFont));
                    const metaX = vRight - s8 - sbReserve - metaW;
                    const metaCol = (isPlaying || isActive || (!isInt && item.loadedIndex >= 0)) ? hlCol : dimCol;
                    CrtOverlayEngine.drawText(gr, metaStr, smallFont, metaCol, metaX, ry + vOffRow, metaW + s2, smallFont.Height + s2, 0, settings, false);

                    const nameX = vx + s8 + iconSlotW + s2;
                    const nameMaxW = Math.max(GdiUtils.scale(40), metaX - nameX - s8);
                    const nameCol = (isPlaying || isActive) ? playingTextCol : txtCol;
                    CrtOverlayEngine.drawText(gr, item.displayName, smallFont, nameCol, nameX, ry + vOffRow, nameMaxW, smallFont.Height + s2, 0x1004, settings, isPlaying || isActive);
                }

                if (hasSB) {
                    const sbX = vRight - s6;
                    const thumbH = Math.max(GdiUtils.scale(16), Math.floor((dH * visRows) / this.items.length));
                    const maxRow = Math.max(1, this.items.length - visRows);
                    const thumbY = dTop + Math.floor((this.scrollRow * (dH - thumbH)) / maxRow);
                    gr.FillSolidRect(sbX, dTop, s6, dH, GdiUtils.RGBA(255, 255, 255, 10));
                    gr.FillSolidRect(sbX, thumbY, s6, thumbH, crtPal ? GdiUtils.setAlpha(crtPal.accent, 120) : GdiUtils.RGBA(255, 255, 255, 85));
                }
            }
        }

        gr.FillSolidRect(vx, barTop + lm.plSectionH - 1, vw, 1, lineCol);
    }

    dispose() {
        this.stopWatch();
        this.#lastSyncState = null;
        this.internalPlaylists = [];
        this.folderPlaylists = [];
        this.items = [];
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

    #isPlaylistSortLocked(plIdx) {
        if (plIdx < 0) return true;
        try {
            if (typeof plman.IsAutoPlaylist === 'function' && plman.IsAutoPlaylist(plIdx)) return true;
            if (typeof plman.GetPlaylistLockedActions === 'function') {
                const actions = plman.GetPlaylistLockedActions(plIdx);
                return Array.isArray(actions) && actions.includes('ReorderItems');
            } else if (typeof plman.IsPlaylistLocked === 'function' && plman.IsPlaylistLocked(plIdx)) {
                return true;
            }
        } catch {}
        return false;
    }

    show(x, y) {
        const c = this.#controller;
        if (c.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return false;
        if (c.themeManager.activeSlider) {
            c.dismissActiveSlider();
        }

        const plHit = c.playlistsSection.hitTest(x, y, c.layoutMetrics);
        if (plHit) {
            return this.#showPlaylistsContextMenu(x, y, plHit);
        }

        const activePl = plman.ActivePlaylist;
        const slot = (y >= c.layoutMetrics.listTop && y < c.layoutMetrics.viewBottom && c.layoutMetrics.rowH > 0)
            ? Math.floor((y - c.layoutMetrics.listTop + c.virtualList.scroll) / c.layoutMetrics.rowH)
            : -1;
        const idx = (slot >= 0) ? c.playlistStore.trackIndexFromSlot(slot) : -1;

        if (activePl >= 0 && idx >= 0 && idx < c.playlistStore.rows.length) {
            if (!plman.IsPlaylistItemSelected(activePl, idx)) {
                plman.ClearPlaylistSelection(activePl);
                plman.SetPlaylistSelectionSingle(activePl, idx, true);
                c.virtualList.keyboardIndex = idx;
                c.virtualList.selectionAnchor = idx;
                c.requestRepaint();
            }
            const row = c.playlistStore.rows[idx];
            if (row?.handle && !fb.IsPlaying) {
                c.playlistStore.setHeaderMeta(row.handle);
                const dir = TitleFormatPipeline.dirPath ? TitleFormatPipeline.dirPath.EvalWithMetadb(row.handle) : '';
                if (dir) {
                    try { window.NotifyOthers('ArtFolder', dir); } catch (e) { Debug.log('ContextMenuManager.notifyArtFolderTrack', e); }
                }
                c.loadArtworkForHandle(row.handle, dir);
            }
        }

        const s            = c.settings;
        const canAdjustBg  = c.themeManager.needsBlurBg(s);
        const isDynStyle   = s.style === 0 || s.style === 1;
        const handles      = (activePl >= 0) ? plman.GetPlaylistSelectedItems(activePl) : null;
        const selCount     = handles ? handles.Count : 0;
        const hasSel       = selCount > 0;
        const canSort      = activePl >= 0 && c.playlistStore.rows.length > 1 && !this.#isPlaylistSortLocked(activePl);
        const isShut       = () => c.lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN;

        const pickNormColor = (cur) => {
            const p = utils.ColourPicker(window.ID, cur);
            if (isShut() || typeof p !== 'number' || !Number.isFinite(p) || p === -1) return null;
            const col = (0xFF000000 | p) >>> 0;
            return (col !== (cur >>> 0)) ? col : null;
        };

        const menu = new MenuBuilder(null, 1);

        // 1. Native Foobar2000 Track Operations (ID range 6000+)
        let ctx = null;
        if (hasSel) {
            try {
                ctx = fb.CreateContextMenuManager();
                ctx.InitContext(handles);
                const ops = window.CreatePopupMenu();
                menu.registerRawMenu(ops);
                ctx.BuildMenu(ops, 6000, -1);
                ops.AppendTo(menu.raw, 0, 'Track Operations');
            } catch (e) {
                Debug.log('ContextMenuManager.BuildMenu', e);
            }
        } else {
            menu.addItem('Track Operations', null, { disabled: true });
        }

        // 2. Playback Queue
        menu.addSubMenu('Playback Queue', (queueM) => {
            queueM.addItem('Add to Playback Queue', () => {
                if (activePl >= 0) {
                    const qHandles = plman.GetPlaylistSelectedItems(activePl);
                    if (qHandles) {
                        try {
                            for (let i = 0; i < qHandles.Count; i++) if (qHandles[i]) plman.AddItemToPlaybackQueue(qHandles[i]);
                        } finally {
                            if (typeof qHandles.Dispose === 'function') { try { qHandles.Dispose(); } catch {} }
                        }
                        QueueManager.init(c.playlistStore);
                        s.showQueuePosition = true;
                        c.sm.setNow('user.showQueuePosition', true);
                        try { window.NotifyOthers('PlaybackQueueSync', true); } catch {}
                        c.requestRepaint();
                    }
                }
            }, { disabled: !hasSel });
            queueM.addItem('Clear Playback Queue', () => {
                plman.FlushPlaybackQueue();
                QueueManager.init(c.playlistStore);
                try { window.NotifyOthers('PlaybackQueueSync', true); } catch {}
                c.requestRepaint();
            });
        });

        // 3. Selection
        menu.addSubMenu(selCount > 0 ? `Selection (${selCount})` : 'Selection', (selM) => {
            selM.addItem('Select All', () => {
                if (activePl >= 0) {
                    plman.SetPlaylistSelection(activePl, Array.from({ length: c.playlistStore.rows.length }, (_, i) => i), true);
                    c.requestRepaint();
                }
            }, { disabled: activePl < 0 || c.playlistStore.rows.length === 0 });
            selM.addItem('Clear Selection', () => {
                c.virtualList.keyboardIndex = -1;
                c.virtualList.selectionAnchor = -1;
                if (activePl >= 0) plman.ClearPlaylistSelection(activePl);
                try { window.NotifyOthers('OmniClearSelection', true); } catch {}
                c.requestRepaint();
            }, { disabled: !hasSel });
        });

        menu.addSeparator();

        // 4. View (Panel-Specific Layout & Content Options)
        menu.addSubMenu('View', (viewM) => {
            viewM.addItem('Show Album Art', () => {
                s.showArt = !s.showArt;
                c.sm.setNow(SettingsManager.PROPERTY_KEYS.SHOW_ART, s.showArt);
                c.compositor.buildHeaderArt(c.layoutMetrics.headerH, s.headerCollapsed, s.showArt, c.themeManager.isTerminalTech);
                c.requestRepaint();
            }, { checked: s.showArt });
            viewM.addItem('Show Album Headers', () => {
                s.showAlbumHeaders = !s.showAlbumHeaders;
                c.sm.setNow(SettingsManager.PROPERTY_KEYS.SHOW_ALBUM_HDRS, s.showAlbumHeaders);
                c.playlistStore.buildFlatNodes(s.showAlbumHeaders);
                c.rebuildLayout();
            }, { checked: s.showAlbumHeaders });
            viewM.addItem('Use Double Spacing', () => {
                s.showArtist = !s.showArtist;
                c.sm.setNow(SettingsManager.PROPERTY_KEYS.SHOW_ARTIST, s.showArtist);
                c.saveStyleConfig(s.style);
                c.applyStyle();
            }, { checked: s.showArtist });
            viewM.addItem('Collapse Header', () => {
                s.headerCollapsed = !s.headerCollapsed;
                c.sm.setNow(SettingsManager.PROPERTY_KEYS.HDR_COLLAPSED, s.headerCollapsed);
                c.rebuildLayout();
            }, { checked: s.headerCollapsed });
            viewM.addItem('Show Playlists Section', () => {
                s.showPlaylistsSection = !s.showPlaylistsSection;
                c.sm.setNow('Playlist.ShowPlaylistsSection', s.showPlaylistsSection);
                c.playlistsSection.updateWatchTimer(s, p => c.resolveProfileFolder(p), () => c.onPlaylistsFolderChanged());
                c.rebuildLayout();
            }, { checked: s.showPlaylistsSection });
            viewM.addSubMenu('Playlists Section', (plSecM) => {
                plSecM.addItem('Expand Drawer', () => {
                    s.showPlaylistsSection = true;
                    s.playlistsExpanded = !s.playlistsExpanded;
                    c.sm.setNow('Playlist.ShowPlaylistsSection', true);
                    c.sm.setNow('Playlist.PlaylistsExpanded', s.playlistsExpanded);
                    c.playlistsSection.updateWatchTimer(s, p => c.resolveProfileFolder(p), () => c.onPlaylistsFolderChanged());
                    c.rebuildLayout();
                }, { checked: s.showPlaylistsSection && s.playlistsExpanded });
                plSecM.addItem('Export Active Playlist to Custom Folder (.fpl)...', () => {
                    c.savePlaylistToFolder(plman.ActivePlaylist);
                }, { disabled: activePl < 0 || c.playlistStore.rows.length === 0 });
                plSecM.addItem('Set Custom Playlists Folder...', () => c.promptPlaylistsFolder());
                plSecM.addItem('Refresh Playlists', () => {
                    c.refreshPlaylistsSection(true);
                    c.showHUDNotification('Playlists Refreshed');
                });
            });

            viewM.addSeparator();
            viewM.addSubMenu('Collapse / Expand', (cM) => {
                cM.addItem('Collapse All', () => { c.playlistStore.collapseAll(true, s.showAlbumHeaders); c.rebuildLayout(); });
                cM.addItem('Expand All',   () => { c.playlistStore.collapseAll(false, s.showAlbumHeaders); c.rebuildLayout(); });
                cM.addItem('Auto Collapse', () => {
                    s.autoCollapse = !s.autoCollapse;
                    c.sm.setNow('user.autoCollapse', s.autoCollapse);
                    c.requestRepaint();
                }, { checked: s.autoCollapse });
            });
            viewM.addSubMenu('Rows', (rowM) => {
                rowM.addItem('Show Playcount', () => {
                    s.showPlaycount = !s.showPlaycount;
                    c.sm.setNow('user.showPlaycount', s.showPlaycount);
                    c.markDataDirty();
                }, { checked: s.showPlaycount });
                rowM.addItem('Show Rating', () => {
                    s.showRating = !s.showRating;
                    c.sm.setNow('user.showRating', s.showRating);
                    c.markDataDirty();
                }, { checked: s.showRating });
                rowM.addItem('Show Queue Position', () => {
                    s.showQueuePosition = !s.showQueuePosition;
                    c.sm.setNow('user.showQueuePosition', s.showQueuePosition);
                    if (s.showQueuePosition) QueueManager.init(c.playlistStore);
                    c.requestRepaint();
                }, { checked: s.showQueuePosition });
                rowM.addItem('Per-Album/Disc Track Numbers', () => {
                    s.perAlbumTrackNum = !s.perAlbumTrackNum;
                    c.sm.setNow('user.perAlbumTrackNum', s.perAlbumTrackNum);
                    c.requestRepaint();
                }, { checked: s.perAlbumTrackNum });
                rowM.addItem('Show Track Length (Disable Timer)', () => {
                    s.disableTimer = !s.disableTimer;
                    c.sm.setNow('user.disableTimer', s.disableTimer);
                    c.playbackManager.startTimers(s, () => c.onFlashTick(), () => c.onClockTick());
                    c.requestRepaint();
                }, { checked: s.disableTimer });
            });
            viewM.addSubMenu('Row Extra Info (Terminal Styles)', (xInfo) => {
                xInfo.addItem('Show Extra Info', () => {
                    s.showRowExtraInfo = !s.showRowExtraInfo;
                    c.sm.setNow('user.showRowExtraInfo', s.showRowExtraInfo);
                    c.rebuildLayout();
                }, { checked: s.showRowExtraInfo });
                xInfo.addSeparator();
                ['showBitrate','showSampleRate','showBitDepth','showChannels','showCodec'].forEach((k, i) => {
                    xInfo.addItem(['Bitrate','Sample Rate','Bit Depth','Channels','Codec'][i], () => {
                        s[k] = !s[k];
                        c.sm.setNow(`user.${k}`, s[k]);
                        c.rebuildLayout();
                    }, { checked: s.showRowExtraInfo && s[k], disabled: !s.showRowExtraInfo });
                });
            });
            viewM.addSubMenu('Play Icon', (iM) => {
                iM.addItem('Playing Indicator', () => {
                    s.showPlayingIndicator = !s.showPlayingIndicator;
                    c.sm.setNow(SettingsManager.PROPERTY_KEYS.SHOW_IND, s.showPlayingIndicator);
                    c.requestRepaint();
                }, { checked: s.showPlayingIndicator });
                iM.addItem('Blink When Playing', () => {
                    s.playIconBlink = !s.playIconBlink;
                    c.sm.setNow(SettingsManager.PROPERTY_KEYS.ICON_BLINK, s.playIconBlink);
                    c.playbackManager.startTimers(s, () => c.onFlashTick(), () => c.onClockTick());
                    c.requestRepaint();
                }, { checked: s.playIconBlink });
                iM.addSeparator();
                ['Track Number','Guifx2','FontAwesome','Segoe MDL2'].forEach((n, i) => {
                    iM.addItem(n, () => {
                        s.playIcon = i;
                        c.sm.setNow(SettingsManager.PROPERTY_KEYS.ICON, s.playIcon);
                        c.applyStyle();
                        c.requestRepaint();
                    }, { radio: GdiUtils.clamp(s.playIcon, 0, 3) === i });
                });
            });

            viewM.addSeparator();
            viewM.addItem('Follow Playing (auto-scroll)', () => {
                s.followPlaying = !s.followPlaying;
                c.sm.setNow('user.followPlaying', s.followPlaying);
            }, { checked: s.followPlaying });
            viewM.addItem('Auto-load Library Selection to Playlist', () => {
                s.autoLoadLibrarySelection = !s.autoLoadLibrarySelection;
                c.sm.setNow('user.autoLoadLibrarySelection', s.autoLoadLibrarySelection);
            }, { checked: s.autoLoadLibrarySelection });
        });

        // 5. Sort
        menu.addSubMenu('Sort', (sM) => {
            ['Sort by Album','Sort by Artist','Sort by Title','Sort by Track Number','Sort by Date'].forEach((n, i) => {
                sM.addItem(n, () => {
                    const cmd = ['Edit/Sort/Sort by album','Edit/Sort/Sort by artist','Edit/Sort/Sort by title','Edit/Sort/Sort by track number','Edit/Sort/Sort by date'][i];
                    fb.RunMainMenuCommand(cmd);
                    if (s.sortOrder === 1) fb.RunMainMenuCommand('Edit/Sort/Reverse');
                }, { disabled: !canSort });
            });
            sM.addSeparator();
            sM.addItem('Ascending',  () => { s.sortOrder = 0; c.sm.setNow('user.sortOrder', 0); }, { radio: s.sortOrder === 0 });
            sM.addItem('Descending', () => { s.sortOrder = 1; c.sm.setNow('user.sortOrder', 1); }, { radio: s.sortOrder === 1 });
            sM.addSeparator();
            sM.addItem('Randomize', () => fb.RunMainMenuCommand('Edit/Sort/Randomize'), { disabled: !canSort });
        });

        menu.addSeparator();

        // 6. Appearance (Standardized Across Both Panels)
        menu.addSubMenu('Appearance', (appearMenu) => {
            appearMenu.addSubMenu('Style', (styleM) => {
                styleM.addItem('Sync Style Across Panels', () => {
                    s.syncStyle = !s.syncStyle;
                    c.sm.setNow('user.syncStyle', s.syncStyle);
                }, { checked: s.syncStyle });
                styleM.addItem('Sync Highlight Colour Across Panels', () => {
                    s.syncHighlight = !s.syncHighlight;
                    c.sm.setNow('user.syncHighlight', s.syncHighlight);
                }, { checked: s.syncHighlight });
                styleM.addItem('Sync CRT Mode Across Panels', () => {
                    s.syncCrt = !s.syncCrt;
                    c.sm.setNow('user.syncCrt', s.syncCrt);
                }, { checked: s.syncCrt });
                styleM.addSeparator();

                styleM.addSubMenu('Custom Style Colours', (customStyleM) => {
                    customStyleM.addItem('Use Custom Style Colours', () => {
                        s.useCustomStyleColors = !s.useCustomStyleColors;
                        c.sm.setNow('user.useCustomStyleColors', s.useCustomStyleColors);
                        c.compositor.invalidateComposite();
                        c.requestRepaint();
                    }, { checked: s.useCustomStyleColors });
                    customStyleM.addSeparator();

                    const styleKeys = [
                        ['Set Header Colour...',     'customStyleHeaderColor',     false],
                        ['Set Row 1 Colour...',      'customStyleRow1Color',       false],
                        ['Set Row 2 Colour...',      'customStyleRow2Color',       false],
                        ['Set Background Colour...', 'customStyleBackgroundColor', true]
                    ];
                    for (const [label, key, invComp] of styleKeys) {
                        customStyleM.addItem(label, () => {
                            const col = pickNormColor(s[key]);
                            if (col !== null) {
                                s[key] = col;
                                s.useCustomStyleColors = true;
                                c.sm.setNow(`user.${key}`, col);
                                c.sm.setNow('user.useCustomStyleColors', true);
                                if (invComp) c.compositor.invalidateComposite();
                                c.requestRepaint();
                            }
                        });
                    }
                    customStyleM.addSeparator();
                    customStyleM.addItem('Reset to Style Defaults', () => {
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

                styleM.addSeparator();
                const pickStyle = (i) => {
                    s.style = i;
                    c.sm.setNow(SettingsManager.PROPERTY_KEYS.STYLE, s.style);
                    c.loadStyleConfig(s.style);
                    c.applyStyle();
                    if (s.procBezelAccentSync) c.procBezel.invalidate();
                    if (!c.compositor.bg && (c.themeManager.needsBlurBg(s) || c.themeManager.needsColours(s))) {
                        c.compositor.lastArtKey = '';
                        if (fb.IsPlaying) c.loadArtworkForHandle(fb.GetNowPlaying());
                        else c.restoreLastAlbum();
                    }
                    if (s.syncStyle) c.broadcastSharedTheme();
                    c.requestRepaint();
                };
                [0, 1, 2, 3, 4].forEach(i => {
                    if (i < ThemeManager.STYLES.length) styleM.addItem(ThemeManager.STYLES[i].name, () => pickStyle(i), { radio: s.style === i });
                });
                styleM.addSeparator();
                [5, 16, 17, 18, 19, 20, 21].forEach(i => {
                    if (i < ThemeManager.STYLES.length) styleM.addItem(ThemeManager.STYLES[i].name, () => pickStyle(i), { radio: s.style === i });
                });
                styleM.addSeparator();
                [6, 7, 8, 9, 10, 11, 12, 13, 14, 15].forEach(i => {
                    if (i < ThemeManager.STYLES.length) styleM.addItem(ThemeManager.STYLES[i].name, () => pickStyle(i), { radio: s.style === i });
                });
            });

            appearMenu.addSubMenu('Layout', (layoutM) => {
                ThemeManager.LAYOUTS.forEach((l, i) => {
                    layoutM.addItem(l.name, () => {
                        s.layout = i;
                        c.sm.setNow(SettingsManager.PROPERTY_KEYS.LAYOUT, s.layout);
                        c.saveStyleConfig(s.style);
                        c.applyStyle();
                        if (s.syncStyle) c.broadcastSharedTheme();
                        c.requestRepaint();
                    }, { radio: s.layout === i });
                });
            });

            appearMenu.addSeparator();

            appearMenu.addSubMenu('Colours', (coloursMenu) => {
                coloursMenu.addSubMenu('Highlight Colour', (hlM) => {
                    const hlIdx = GdiUtils.clamp(s.playColIdx, 0, ThemeManager.PLAY_COLOURS.length - 1);
                    const dynBrightOverride = isDynStyle && c.compositor.brightColours.length > 0;
                    ThemeManager.PLAY_COLOUR_NAMES.forEach((n, i) => {
                        hlM.addItem(`${n}${i === 0 ? '  (default)' : ''}`, () => {
                            s.playColIdx = i;
                            s.useCustomHighlightColor = false;
                            c.sm.setNow(SettingsManager.PROPERTY_KEYS.PLAY_COL, s.playColIdx);
                            c.sm.setNow('user.useCustomHighlightColor', false);
                            c.themeManager.updateDynamicPalette(s, c.compositor);
                            c.applyStyle();
                            if (s.procBezelAccentSync) c.procBezel.invalidate();
                            if (s.syncHighlight) c.broadcastSharedTheme();
                            c.requestRepaint();
                        }, { disabled: dynBrightOverride, radio: !dynBrightOverride && !s.useCustomHighlightColor && hlIdx === i });
                    });
                    hlM.addSeparator();
                    hlM.addItem('Custom Colour...', () => {
                        const col = pickNormColor(s.customHighlightColor);
                        if (col !== null) {
                            s.customHighlightColor = col;
                            s.useCustomHighlightColor = true;
                            c.sm.setNow('user.customHighlightColor', col);
                            c.sm.setNow('user.useCustomHighlightColor', true);
                            c.themeManager.updateDynamicPalette(s, c.compositor);
                            c.applyStyle();
                            if (s.procBezelAccentSync) c.procBezel.invalidate();
                            if (s.syncHighlight) c.broadcastSharedTheme();
                            c.requestRepaint();
                        }
                    }, { radio: s.useCustomHighlightColor });
                    hlM.addSeparator();
                    hlM.addItem(`Cycle  Alt+\u2191 / Alt+\u2193  [${s.playColIdx + 1}/${ThemeManager.PLAY_COLOURS.length}]`, () => c.cycleHighlight(1), { disabled: dynBrightOverride });
                });

                coloursMenu.addSubMenu('Text Colours', (textColMenu) => {
                    const textItems = [
                        ['Use Custom Header Text Colour',     'Set Header Text Colour...',     'useHeaderTextColor',    'headerTextColor'],
                        ['Use Custom Sub-Header Text Colour', 'Set Sub-Header Text Colour...', 'useSubHeaderTextColor', 'subHeaderTextColor'],
                        ['Use Custom Album Header Colour',    'Set Album Header Colour...',    'useAlbumHeaderColor',   'albumHeaderColor'],
                        ['Use Custom Track Text Colour',      'Set Track Text Colour...',      'useTrackTextColor',     'trackTextColor']
                    ];
                    textItems.forEach(([toggleLbl, pickLbl, toggleKey, colKey], idx2) => {
                        if (idx2 > 0) textColMenu.addSeparator();
                        textColMenu.addItem(toggleLbl, () => {
                            s[toggleKey] = !s[toggleKey];
                            c.sm.setNow(`user.${toggleKey}`, s[toggleKey]);
                            c.requestRepaint();
                        }, { checked: s[toggleKey] });
                        textColMenu.addItem(pickLbl, () => {
                            const col = pickNormColor(s[colKey]);
                            if (col !== null) {
                                s[colKey] = col;
                                s[toggleKey] = true;
                                c.sm.setNow(`user.${colKey}`, col);
                                c.sm.setNow(`user.${toggleKey}`, true);
                                c.requestRepaint();
                            }
                        });
                    });
                });

                if (isDynStyle) {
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
                                    c.compositor.invalidateComposite();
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
                                c.compositor.invalidateComposite();
                                if (s.procBezelAccentSync) c.procBezel.invalidate();
                                if (s.syncStyle || s.syncHighlight) c.broadcastSharedTheme();
                                c.showHUDNotification(`Highlight: ${s.domHlIdx + 1}/${brightLen}`);
                            }
                        }, { disabled: brightLen <= 1 });
                    });
                }
            });

            appearMenu.addSubMenu('Fonts', (fontsMenu) => {
                fontsMenu.addSubMenu('Font Family', (fFamM) => {
                    const isCustActive = s.fontFamily === s.customFont && Boolean(s.customFont);
                    ThemeManager.FONT_FAMILIES.forEach((f) => {
                        fFamM.addItem(f, () => {
                            s.fontFamily = f;
                            c.sm.setNow(SettingsManager.PROPERTY_KEYS.FONT, s.fontFamily);
                            c.saveStyleConfig(s.style);
                            c.applyStyle();
                        }, { radio: !isCustActive && s.fontFamily === f });
                    });
                    fFamM.addSeparator();
                    fFamM.addItem(`Custom: ${s.customFont || 'none'}...`, () => {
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
                            } else {
                                fb.ShowPopupMessage(`Font "${input}" is not installed on this system.`, 'Custom Font');
                            }
                        }
                    }, { radio: isCustActive });
                });

                fontsMenu.addSeparator();
                const addSizeMenu = (title, key, propKey, promptTitle, minSz, maxSz) => {
                    fontsMenu.addSubMenu(title, (szM) => {
                        const setSz = (v) => {
                            s[key] = v;
                            c.sm.setNow(propKey, v);
                            c.saveStyleConfig(s.style);
                            c.applyStyle();
                        };
                        ThemeManager.FONT_SIZE_PX_OPTIONS.forEach((px) => {
                            szM.addItem(`${px}px`, () => setSz(px), { radio: s[key] === px });
                        });
                        szM.addItem('Custom...', () => {
                            const input = GdiUtils.prompt(`Enter ${promptTitle.toLowerCase()} (${minSz}-${maxSz}):`, promptTitle, String(s[key]));
                            if (isShut()) return;
                            if (input !== null) {
                                const trimmed = input.trim();
                                if (trimmed !== '') {
                                    const n = Number(trimmed);
                                    if (Number.isFinite(n)) {
                                        const v = Math.round(n);
                                        if (v >= minSz && v <= maxSz) setSz(v);
                                    }
                                }
                            }
                        }, { radio: !ThemeManager.FONT_SIZE_PX_OPTIONS.includes(s[key]) });
                    });
                };
                addSizeMenu('Header Font Size',     'headerFontSizePx', SettingsManager.PROPERTY_KEYS.HDR_SIZE, 'Header Font Size',     8, 120);
                addSizeMenu('Track Font Size',      'trackFontSizePx',  SettingsManager.PROPERTY_KEYS.TRK_SIZE, 'Track Font Size',      8, 80);
                addSizeMenu('Album/Disc Font Size', 'albumFontSizePx',  SettingsManager.PROPERTY_KEYS.ALB_SIZE, 'Album/Disc Font Size', 8, 100);
            });

            appearMenu.addSeparator();

            appearMenu.addSubMenu('Dynamic Background', (effectM) => {
                effectM.addItem('Adjust Background Blur\u2026', () => {
                    c.setActiveSlider('Blur');
                    c.compositor.invalidateComposite();
                    c.requestRepaint();
                }, { disabled: !canAdjustBg });
                effectM.addItem(`Blur: ${s.blurRadius}  (reset to default)`, () => {
                    s.blurRadius = 220;
                    c.sm.setNow(SettingsManager.PROPERTY_KEYS.BLUR, 220);
                    c.compositor.invalidate(c.compositor.lastFolderPath);
                    c.requestRepaint();
                }, { disabled: !canAdjustBg });
                effectM.addSeparator();
                effectM.addItem('Adjust Background Alpha\u2026', () => {
                    c.setActiveSlider('Alpha');
                    c.compositor.invalidateComposite();
                    c.requestRepaint();
                }, { disabled: !canAdjustBg });
                effectM.addItem(`Alpha: ${s.bgAlpha}  (reset to default)`, () => {
                    s.bgAlpha = 8;
                    c.sm.setNow(SettingsManager.PROPERTY_KEYS.BG_ALPHA, 8);
                    c.compositor.invalidateComposite();
                    c.requestRepaint();
                }, { disabled: !canAdjustBg });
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
        menu.addSubMenu('Presets', (presetM) => {
            presetM.addSubMenu('Load', (loadM) => {
                [1, 2, 3].forEach((n, i) => loadM.addItem(`Preset ${n}`, () => c.loadPreset(i)));
            });
            presetM.addSubMenu('Save', (saveM) => {
                [1, 2, 3].forEach((n, i) => saveM.addItem(`Preset ${n}`, () => c.savePreset(i)));
            });
        });

        menu.addSeparator();

        // 8. Artwork
        menu.addSubMenu('Artwork', (artM) => {
            const refreshArt = () => {
                c.scanner.clearCaches();
                c.compositor.lastArtKey = '';
                if (fb.IsPlaying) c.loadArtworkForHandle(fb.GetNowPlaying());
                else c.restoreLastAlbum();
            };

            const activePicturePath = c.compositor.lastArtPath;
            const canViewPicture = Boolean(
                typeof fb.ShowPictureViewer === 'function' &&
                activePicturePath &&
                c.scanner.isImageFilePath(activePicturePath) &&
                utils.IsFile(activePicturePath)
            );
            artM.addItem('Open Artwork in Picture Viewer...', () => {
                if (canViewPicture) {
                    try { fb.ShowPictureViewer(activePicturePath); } catch {}
                }
            }, { disabled: !canViewPicture });
            artM.addSeparator();

            artM.addItem('Reload Artwork', () => {
                c.scanner.clearCaches();
                c.compositor.clearArtwork();
                if (fb.IsPlaying) c.playbackManager.updateState(c.playlistStore, s, h => c.loadArtworkForHandle(h), () => c.rebuildLayout());
                else c.restoreLastAlbum();
                c.showHUDNotification('Artwork Reloaded');
            });
            artM.addSeparator();
            artM.addItem('Add Custom Folder Path...', () => {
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
            artM.addSubMenu('Folder Match Depth', (depthM) => {
                [1, 2, 3, 4].forEach(d => {
                    depthM.addItem(`${d} Sub-folder${d > 1 ? 's' : ''} Deep`, () => {
                        c.customFolderDepth = d;
                        window.SetProperty('Playlist.CustomFolderDepth', c.customFolderDepth);
                        refreshArt();
                    }, { radio: c.customFolderDepth === d });
                });
            });

            if (c.customFolders.length > 0) {
                artM.addSeparator();
                c.customFolders.forEach((f, i) => {
                    const shortName = f.length > 45 ? `...${f.substring(f.length - 42)}` : f;
                    artM.addItem(`Remove: ${shortName}`, () => {
                        c.customFolders.splice(i, 1);
                        c.saveCustomFolders();
                        refreshArt();
                    });
                });
                artM.addSeparator();
                artM.addItem('Clear All Custom Folders', () => {
                    c.customFolders = [];
                    c.saveCustomFolders();
                    refreshArt();
                });
            }
        });

        // 9. Maintenance
        menu.addSubMenu('Maintenance', (maintM) => {
            maintM.addItem('Diagnostic Logging', () => {
                Debug.enabled = !Debug.enabled;
                c.showHUDNotification(`Debug Logging: ${Debug.enabled ? 'ON' : 'OFF'}`);
            }, { checked: Debug.enabled });
            maintM.addSeparator();
            maintM.addItem('Reset Visual Settings to Defaults', () => c.resetVisualSettings());
            maintM.addItem('Factory Reset (All Settings)...', () => c.factoryReset());
        });

        let ret = 0;
        try {
            ret = menu.track(x, y);
            if (isShut()) return true;
            if (ret >= 6000 && ctx) {
                try { ctx.ExecuteByID(ret - 6000); } catch (e) { Debug.log('ContextMenuManager.ExecuteByID', e); }
            }
        } finally {
            if (ctx && typeof ctx.Dispose === 'function') { try { ctx.Dispose(); } catch {} }
            if (handles && typeof handles.Dispose === 'function') { try { handles.Dispose(); } catch {} }
        }

        return true;
    }

    #showPlaylistsContextMenu(x, y, plHit) {
        const c = this.#controller;
        const s = c.settings;
        const isShut = () => c.lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN;
        const menu = new MenuBuilder(null, 1);

        if (plHit.zone === 'row' && plHit.item) {
            const item = plHit.item;
            if (item.kind === 'internal' && item.plIndex >= 0) {
                menu.addItem(`Switch to "${item.name}"`, () => {
                    if (item.plIndex >= 0 && item.plIndex < plman.PlaylistCount) {
                        plman.ActivePlaylist = item.plIndex;
                    }
                });
                menu.addItem('Play Playlist', () => {
                    if (item.plIndex >= 0 && item.plIndex < plman.PlaylistCount) {
                        plman.ActivePlaylist = item.plIndex;
                        if (plman.PlaylistItemCount(item.plIndex) > 0) {
                            plman.ExecutePlaylistDefaultAction(item.plIndex, 0);
                        }
                    }
                }, { disabled: item.count === 0 });
                menu.addSeparator();
                menu.addItem('Export Copy to Custom Folder (.fpl)...', () => {
                    c.savePlaylistToFolder(item.plIndex);
                }, { disabled: item.count === 0 });
                menu.addItem('Rename Playlist...', () => {
                    const next = GdiUtils.prompt('Enter new playlist name:', 'Rename Playlist', item.name);
                    if (isShut() || next === null || !next.trim()) return;
                    plman.RenamePlaylist(item.plIndex, next.trim());
                }, { disabled: item.isLocked });
                menu.addItem('Duplicate Playlist', () => {
                    const handles = plman.GetPlaylistItems(item.plIndex);
                    try {
                        const dupIdx = plman.CreatePlaylist(plman.PlaylistCount, `${item.name} (Copy)`);
                        if (dupIdx >= 0 && handles && handles.Count > 0) {
                            plman.InsertPlaylistItems(dupIdx, 0, handles, false);
                            plman.ActivePlaylist = dupIdx;
                        }
                    } finally {
                        if (handles && typeof handles.Dispose === 'function') { try { handles.Dispose(); } catch {} }
                    }
                });
                menu.addItem('Remove Playlist', () => {
                    if (plman.PlaylistCount > 1) {
                        plman.RemovePlaylistSwitch(item.plIndex);
                    } else {
                        plman.ClearPlaylist(item.plIndex);
                    }
                });
                menu.addSeparator();
            } else {
                menu.addItem(`Load "${item.name}" into Playlist Tab`, () => c.loadDiskPlaylist(item, 'open'));
                menu.addItem('Load & Play', () => c.loadDiskPlaylist(item, 'openAndPlay'));
                menu.addItem('Load into Current Playlist (Replace)', () => c.loadDiskPlaylist(item, 'replaceCurrent'));
                menu.addItem('Append to Current Playlist', () => c.loadDiskPlaylist(item, 'appendCurrent'));
                if (item.kind === 'folder') {
                    menu.addSeparator();
                    menu.addItem('Rename File...', () => c.renameFolderPlaylist(item));
                    menu.addItem('Delete File...', () => c.deleteFolderPlaylist(item));
                }
                menu.addSeparator();
            }
        }

        menu.addItem('New Empty Playlist...', () => {
            const name = GdiUtils.prompt('Enter name for new playlist:', 'New Playlist', 'New Playlist');
            if (isShut() || name === null || !name.trim()) return;
            const idx = plman.CreatePlaylist(plman.PlaylistCount, name.trim());
            if (idx >= 0) plman.ActivePlaylist = idx;
        });
        menu.addItem('Export Active Playlist to Custom Folder (.fpl)...', () => {
            c.savePlaylistToFolder(plman.ActivePlaylist);
        }, { disabled: plman.ActivePlaylist < 0 || plman.PlaylistItemCount(plman.ActivePlaylist) === 0 });

        menu.addSeparator();
        menu.addSubMenu('Display', (dispM) => {
            PlaylistsSectionEngine.FILTER_LABELS.forEach((lbl, i) => {
                const fullLbl = i === 0 ? 'All (playlists-v2.0 + Custom Folder)' : (i === 1 ? 'Internal (playlists-v2.0) Only' : 'Custom Folder Only');
                dispM.addItem(fullLbl, () => {
                    s.playlistsFilterMode = i;
                    c.sm.setNow('Playlist.PlaylistsFilterMode', i);
                    c.playlistsSection.rebuildItems(i);
                    c.rebuildLayout();
                }, { radio: s.playlistsFilterMode === i });
            });
            dispM.addSeparator();
            dispM.addItem('Single-Click Loads Folder Playlist', () => {
                s.playlistsSingleClickLoad = !s.playlistsSingleClickLoad;
                c.sm.setNow('Playlist.PlaylistsSingleClickLoad', s.playlistsSingleClickLoad);
            }, { checked: s.playlistsSingleClickLoad });
            dispM.addSubMenu('Max Visible Rows', (rowsM) => {
                [3, 5, 8, 12].forEach(n => {
                    rowsM.addItem(`${n} Rows`, () => {
                        s.playlistsDrawerRows = n;
                        c.sm.setNow('Playlist.PlaylistsDrawerRows', n);
                        c.rebuildLayout();
                    }, { radio: s.playlistsDrawerRows === n });
                });
            });
        });

        menu.addSubMenu('Monitored Sources', (srcM) => {
            srcM.addItem('Monitor Internal Engine (profile\\playlists-v2.0)', () => {
                s.playlistsMonitorInternal = !s.playlistsMonitorInternal;
                c.sm.setNow('Playlist.PlaylistsMonitorInternal', s.playlistsMonitorInternal);
                c.refreshPlaylistsSection(true);
            }, { checked: s.playlistsMonitorInternal });
            srcM.addSeparator();
            const resolved = c.resolveProfileFolder(s.playlistsCustomFolder);
            const shortPath = resolved
                ? (resolved.length > 44 ? `...${resolved.substring(resolved.length - 41)}` : resolved)
                : '(None set)';
            srcM.addItem(`Custom Folder: ${shortPath}`, null, { disabled: true });
            srcM.addItem('Set Custom Playlists Folder...', () => c.promptPlaylistsFolder());
            srcM.addItem('Clear Custom Playlists Folder', () => {
                s.playlistsCustomFolder = '';
                c.sm.setNow('Playlist.PlaylistsCustomFolder', '');
                c.refreshPlaylistsSection(true);
            }, { disabled: !s.playlistsCustomFolder });
            srcM.addItem('Include Subfolders', () => {
                s.playlistsIncludeSubfolders = !s.playlistsIncludeSubfolders;
                c.sm.setNow('Playlist.PlaylistsIncludeSubfolders', s.playlistsIncludeSubfolders);
                c.refreshPlaylistsSection(true);
            }, { checked: s.playlistsIncludeSubfolders, disabled: !s.playlistsCustomFolder });
            srcM.addSeparator();
            srcM.addItem('Auto-Monitor Sources', () => {
                s.playlistsAutoMonitor = !s.playlistsAutoMonitor;
                c.sm.setNow('Playlist.PlaylistsAutoMonitor', s.playlistsAutoMonitor);
                c.playlistsSection.updateWatchTimer(s, p => c.resolveProfileFolder(p), () => c.onPlaylistsFolderChanged());
            }, { checked: s.playlistsAutoMonitor });
            srcM.addItem('Refresh Now', () => {
                c.refreshPlaylistsSection(true);
                c.showHUDNotification('Playlists Refreshed');
            });
        });

        menu.addSeparator();
        menu.addItem('Show Playlists Section', () => {
            s.showPlaylistsSection = !s.showPlaylistsSection;
            c.sm.setNow('Playlist.ShowPlaylistsSection', s.showPlaylistsSection);
            c.playlistsSection.updateWatchTimer(s, p => c.resolveProfileFolder(p), () => c.onPlaylistsFolderChanged());
            c.rebuildLayout();
        }, { checked: s.showPlaylistsSection });

        menu.track(x, y);
        return true;
    }
}

// ============================================================================================
// 14. MAIN PLAYLIST OMNI CONTROLLER
// ============================================================================================
class PlaylistOmniController {
    static LIFECYCLE = { BOOT: 0, INIT: 1, LIVE: 2, SHUTDOWN: 3 };

    static #createDefaultPresets() {
        return [
            { name: 'Preset 1', layout: 0, style: 0, showArt: true, showArtist: true, showAlbumHeaders: false, blurRadius: 180, bgAlpha: 150, domBgIdx: 8, domHlIdx: 2, domStripeIdx: 3, playIcon: 3, playIconBlink: false, showPlayingIndicator: true, fontFamily: 'Segoe UI Semibold', headerFontSizePx: 22, trackFontSizePx: 13, showPlaycount: false, showRating: false, showQueuePosition: false, collapseOnStart: false, collapseOnPlaylistSwitch: false, autoCollapse: false },
            { name: 'Preset 2', layout: 1, style: 6, showArt: true, showArtist: true, showAlbumHeaders: false, blurRadius: 180, bgAlpha: 150, domBgIdx: 8, domHlIdx: 2, domStripeIdx: 3, playIcon: 3, playIconBlink: false, showPlayingIndicator: true, fontFamily: 'Segoe UI Semibold', headerFontSizePx: 22, trackFontSizePx: 13, showPlaycount: false, showRating: false, showQueuePosition: false, collapseOnStart: false, collapseOnPlaylistSwitch: false, autoCollapse: false },
            { name: 'Preset 3', layout: 2, style: 8, showArt: true, showArtist: true, showAlbumHeaders: false, blurRadius: 180, bgAlpha: 150, domBgIdx: 8, domHlIdx: 2, domStripeIdx: 3, playIcon: 3, playIconBlink: false, showPlayingIndicator: true, fontFamily: 'Consolas',         headerFontSizePx: 22, trackFontSizePx: 13, showPlaycount: false, showRating: false, showQueuePosition: false, collapseOnStart: false, collapseOnPlaylistSwitch: false, autoCollapse: false }
        ];
    }

    #lifecycle = PlaylistOmniController.LIFECYCLE.BOOT;
    #wasHidden = false;
    #lastSizeW = 0;
    #lastSizeH = 0;
    #pendingDpiChange = false;
    #initTimer = null;
    #repaintTimer = null;
    #dataRebuildTimer = null;
    #artLoadTimer = null;
    #hudNotifyTimer = null;
    #hudNotifyText = '';

    #artSearchToken = 0;
    #expectedAsyncToken = 0;
    #expectedAsyncRawPath = '';
    #pendingRatingClick = null;
    #lastCursorX = -1;
    #lastCursorY = -1;
    #lastCursorHit = null;

    #imgLoader = new AsyncImageLoader();
    #pendingPlaylistLoads = new Map();

    customFolders = [];
    customFolderDepth = 2;

    get lifecycle() {
        return this.#lifecycle;
    }

    get imgLoader() {
        return this.#imgLoader;
    }

    settings = SettingsSchema.defaults();
    presets = PlaylistOmniController.#createDefaultPresets();
    styleConfigs = [];

    constructor() {
        this.sm = new SettingsManager();
        this.fontRegistry = new FontRegistry(120);
        this.textMeasurer = new TextMeasurementService(2000);
        this.compositor = new LayerCompositor();
        this.scanner = new DiscoveryScanner();
        this.playlistStore = new PlaylistStore();
        this.playbackManager = new PlaybackManager();
        this.themeManager = new ThemeManager();
        this.layoutMetrics = new LayoutMetrics();
        this.virtualList = new VirtualListEngine();
        this.playlistsSection = new PlaylistsSectionEngine();
        this.dragDrop = new DragDropCoordinator();
        this.contextMenu = new ContextMenuManager(this);

        this.crtEngine = new CrtOverlayEngine();
        this.procBezel = new ProceduralBezelEngine();

        this.bezelEngine = new BezelOverlayEngine(
            this.sm.get('Playlist.BezelFolder', 'profile\\skins\\overlay'),
            this.sm.get('Playlist.BezelEnabled', false),
            this.sm.get('Playlist.BezelFile', '')
        );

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

    #loadSettings() {
        const sm = this.sm;
        const K = SettingsManager.PROPERTY_KEYS;
        this.settings = SettingsSchema.loadProperties(sm);

        this.compositor.lastFolderPath = String(sm.get(K.LAST_FOLDER, ''));
        const savedAccent = sm.get(K.SAVED_ACCENT, 0);
        if (savedAccent && (savedAccent >>> 0) !== 0) {
            this.compositor.accent = savedAccent >>> 0;
        }
    }

    #loadCustomFolders() {
        try {
            const raw = window.GetProperty('Playlist.CustomFolders', '[]');
            const parsed = JSON.parse(raw);
            this.customFolders = Array.isArray(parsed)
                ? parsed.map(GdiUtils.sanitizePath).filter(p => p && utils.IsDirectory(this.resolveProfileFolder(p)))
                : [];
        } catch (e) {
            Debug.log('PlaylistOmniController.loadCustomFolders', e);
            this.customFolders = [];
        }
        this.customFolderDepth = GdiUtils.clamp(window.GetProperty('Playlist.CustomFolderDepth', 2), 1, 4);
    }

    saveCustomFolders() {
        window.SetProperty('Playlist.CustomFolders', JSON.stringify(this.customFolders));
    }

    saveBezelConfig() {
        window.SetProperty('Playlist.BezelFolder', this.bezelEngine.folder);
        window.SetProperty('Playlist.BezelEnabled', this.bezelEngine.enabled);
        window.SetProperty('Playlist.BezelFile', this.bezelEngine.fileName);
    }

    #loadPresets() {
        this.presets = PlaylistOmniController.#createDefaultPresets();
        for (let i = 0; i < 3; i++) {
            const raw = this.sm.get(`Preset.${i + 1}`, null);
            if (raw) {
                try {
                    const p = JSON.parse(raw);
                    if (p && typeof p === 'object') this.presets[i] = p;
                } catch (e) {
                    Debug.log('PlaylistOmniController.loadPresets', e);
                }
            }
        }
    }

    savePreset(idx) {
        if (idx < 0 || idx >= this.presets.length) return;
        const clonedStyles = this.styleConfigs.map(st => (st && typeof st === 'object') ? { ...st } : null);
        this.presets[idx] = Object.assign({}, this.settings, { name: `Preset ${idx + 1}`, styles: clonedStyles });
        this.sm.setNow(`Preset.${idx + 1}`, JSON.stringify(this.presets[idx]));
        fb.ShowPopupMessage(`Saved to Preset ${idx + 1}`, 'Playlist Preset');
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
                        headerFontSizePx: ps.headerFontSizePx !== undefined ? cl(ps.headerFontSizePx, 8, 120, 28) : 28,
                        trackFontSizePx:  ps.trackFontSizePx  !== undefined ? cl(ps.trackFontSizePx, 8, 80, 20)   : 20,
                        albumFontSizePx:  ps.albumFontSizePx  !== undefined ? cl(ps.albumFontSizePx, 8, 100, 20)  : 20,
                        showArtist:       ps.showArtist !== undefined ? Boolean(ps.showArtist) : true
                    });
                    this.sm.setNow(`style.${i}`, JSON.stringify(this.styleConfigs[i]));
                }
            });
        }

        this.#saveAllSettings();
        this.crtEngine.invalidate();
        this.procBezel.invalidate();
        this.applyStyle();
        this.compositor.invalidate();
        if (this.settings.syncStyle || this.settings.syncHighlight || this.settings.syncCrt) this.broadcastSharedTheme();
        this.markDataDirty();
    }

    #saveAllSettings() {
        SettingsSchema.saveProperties(this.sm, this.settings);
        this.sm.setNow('user.playingTextColIdx', this.settings.playingTextColIdx);
    }

    saveStyleConfig(idx) {
        this.styleConfigs[idx] = {
            fontFamily: this.settings.fontFamily,
            headerFontSizePx: this.settings.headerFontSizePx,
            trackFontSizePx: this.settings.trackFontSizePx,
            albumFontSizePx: this.settings.albumFontSizePx,
            showArtist: this.settings.showArtist
        };
        this.sm.setNow(`style.${idx}`, JSON.stringify(this.styleConfigs[idx]));
    }

    loadStyleConfig(idx) {
        let c = this.styleConfigs[idx];
        if (!c) {
            const raw = this.sm.get(`style.${idx}`, null);
            if (raw) {
                try {
                    c = JSON.parse(raw);
                    if (!c || typeof c !== 'object') c = null;
                } catch (e) {
                    Debug.log('PlaylistOmniController.loadStyleConfig', e);
                    c = null;
                }
            }
            this.styleConfigs[idx] = c;
        }
        const s = ThemeManager.STYLES[idx] || {};
        this.settings.fontFamily       = (c && typeof c.fontFamily === 'string' && c.fontFamily.trim().length > 0) ? c.fontFamily : (s.fontFamily || 'Segoe UI Semibold');
        this.settings.headerFontSizePx = (c && c.headerFontSizePx !== undefined) ? GdiUtils.clamp(Number(c.headerFontSizePx) || 28, 8, 120) : 28;
        this.settings.trackFontSizePx  = (c && c.trackFontSizePx !== undefined)  ? GdiUtils.clamp(Number(c.trackFontSizePx) || 20, 8, 80) : 20;
        this.settings.albumFontSizePx  = (c && c.albumFontSizePx !== undefined)  ? GdiUtils.clamp(Number(c.albumFontSizePx) || 20, 8, 100) : 20;
        this.settings.showArtist       = (c && c.showArtist !== undefined) ? Boolean(c.showArtist) : (s.showArtist !== undefined ? Boolean(s.showArtist) : true);
    }

    init() {
        this.#lifecycle = PlaylistOmniController.LIFECYCLE.INIT;
        this.#lastSizeW = window.Width;
        this.#lastSizeH = window.Height;
        this.bezelEngine.loadBezel(this.#imgLoader, () => this.requestRepaint(), () => this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN);
        this.loadStyleConfig(this.settings.style);
        this.applyStyle();
        this.rebuildLayout();

        this.#initTimer = window.SetTimeout(() => {
            this.#initTimer = null;
            if (this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) return;

            this.playlistStore.rebuild(this.settings);
            this.#lifecycle = PlaylistOmniController.LIFECYCLE.LIVE;
            this.refreshPlaylistsSection(true);
            this.playlistsSection.updateWatchTimer(
                this.settings,
                p => this.resolveProfileFolder(p),
                () => this.onPlaylistsFolderChanged()
            );

            if (fb.IsPlaying) {
                this.playbackManager.isPaused = fb.IsPaused;
                this.playbackManager.updateState(this.playlistStore, this.settings, h => this.loadArtworkForHandle(h), () => this.rebuildLayout());
                this.playbackManager.startTimers(this.settings, () => this.onFlashTick(), () => this.onClockTick());
            } else {
                this.restoreLastAlbum();
            }

            if (this.settings.collapseOnStart && this.settings.showAlbumHeaders) {
                this.playlistStore.collapseAll(true, this.settings.showAlbumHeaders);
            }

            this.rebuildLayout();
        }, 10);
    }

    requestRepaint() {
        if (this.#repaintTimer || this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN ||
            !window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
        this.#repaintTimer = window.SetTimeout(() => {
            this.#repaintTimer = null;
            if (this.#lifecycle !== PlaylistOmniController.LIFECYCLE.SHUTDOWN &&
                window.IsVisible && window.Width > 0 && window.Height > 0) {
                window.Repaint();
            }
        }, 16);
    }

    markDataDirty(delay = 40) {
        if (this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) return;
        if (this.#dataRebuildTimer) window.ClearTimeout(this.#dataRebuildTimer);
        this.#dataRebuildTimer = window.SetTimeout(() => {
            this.#dataRebuildTimer = null;
            if (this.#lifecycle !== PlaylistOmniController.LIFECYCLE.SHUTDOWN) {
                this.playlistStore.rebuild(this.settings);
                this.virtualList.restoreSelection(this.playlistStore);
                this.rebuildLayout();
                this.virtualList.clamp(this.playlistStore.flatNodes.length, this.layoutMetrics.rowH, this.layoutMetrics.listH);
                if (this.playlistStore.focusPlayingIndex >= 0) {
                    const fIdx = this.playlistStore.focusPlayingIndex;
                    if (!fb.IsPlaying && this.virtualList.keyboardIndex < 0) {
                        const pSel = plman.ActivePlaylist;
                        if (pSel >= 0 && fIdx < this.playlistStore.rows.length) {
                            plman.ClearPlaylistSelection(pSel);
                            plman.SetPlaylistSelectionSingle(pSel, fIdx, true);
                            plman.SetPlaylistFocusItem(pSel, fIdx);
                            this.virtualList.keyboardIndex = fIdx;
                            this.virtualList.selectionAnchor = fIdx;
                        }
                    }
                    this.virtualList.ensureFocusVisible(fIdx, this.playlistStore, this.layoutMetrics);
                    if (!fb.IsPlaying) {
                        const h = this.playlistStore.rows[fIdx]?.handle;
                        if (h) {
                            this.playlistStore.setHeaderMeta(h);
                            const hDir = (TitleFormatPipeline.dirPath ? TitleFormatPipeline.dirPath.EvalWithMetadb(h) : '') || '';
                            this.loadArtworkForHandle(h, hDir);
                        }
                    }
                }
                this.requestRepaint();
            }
        }, delay);
    }

    applyStyle() {
        this.themeManager.applyStyle(this.settings, this.fontRegistry, this.textMeasurer, this.compositor, this.layoutMetrics);
        this.rebuildLayout();
    }

    rebuildLayout() {
        this.layoutMetrics.rebuild(this.settings, this.themeManager, this.compositor, this.textMeasurer, this.playlistsSection);
        this.virtualList.clamp(this.playlistStore.flatNodes.length, this.layoutMetrics.rowH, this.layoutMetrics.listH);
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
	
	onPlaylistsFolderChanged() {
        if (this.#lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
        this.rebuildLayout();
    }

    refreshPlaylistsSection(forceScan = false) {
        this.playlistsSection.refresh(this.settings, p => this.resolveProfileFolder(p), forceScan);
        this.rebuildLayout();
    }

    promptPlaylistsFolder() {
        const input = GdiUtils.prompt(
            'Enter custom playlists folder path\n(Supports .fpl, .fplite, .m3u, .m3u8, .pls, .xspf, .asx, .wpl, .b4s, .mpcpl, .cue):',
            'Set Custom Playlists Folder',
            this.settings.playlistsCustomFolder || 'profile\\playlists'
        );
        if (this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN || input === null) return;
        const cleaned = GdiUtils.sanitizePath(input);
        if (!cleaned) return;
        const resolved = this.resolveProfileFolder(cleaned);
        if (!resolved) return;

        if (!utils.IsDirectory(resolved)) {
            if (typeof utils.CreateFolder === 'function') {
                const createConfirm = GdiUtils.prompt(`Folder does not exist:\n${resolved}\n\nType YES to create it:`, 'Create Playlists Folder', 'YES');
                if (this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN || createConfirm?.toUpperCase() !== 'YES') return;
                if (!utils.CreateFolder(resolved)) {
                    fb.ShowPopupMessage(`Could not create folder:\n${resolved}`, 'Custom Playlists Folder');
                    return;
                }
            } else {
                fb.ShowPopupMessage(`Folder does not exist:\n${resolved}`, 'Custom Playlists Folder');
                return;
            }
        }

        this.settings.playlistsCustomFolder = cleaned;
        this.sm.setNow('Playlist.PlaylistsCustomFolder', cleaned);
        this.refreshPlaylistsSection(true);
        this.playlistsSection.updateWatchTimer(this.settings, p => this.resolveProfileFolder(p), () => this.onPlaylistsFolderChanged());
        this.showHUDNotification('Custom Playlists Folder Set');
    }

    savePlaylistToFolder(plIdx) {
        if (this.#lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE || plIdx < 0 || plIdx >= plman.PlaylistCount) return;

        if (!this.settings.playlistsCustomFolder) {
            this.promptPlaylistsFolder();
            if (!this.settings.playlistsCustomFolder || this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) return;
        }

        const resolvedDir = this.resolveProfileFolder(this.settings.playlistsCustomFolder);
        if (!resolvedDir) return;
        if (resolvedDir.toLowerCase() === PlaylistsSectionEngine.getInternalDir().toLowerCase()) {
            fb.ShowPopupMessage('Cannot export .fpl files directly into profile\\playlists-v2.0.\nPlease choose a separate custom folder (e.g. profile\\playlists).', 'Export Playlist');
            return;
        }
        if (resolvedDir.split(/[\\/]/).some(seg => seg.endsWith('.'))) {
            fb.ShowPopupMessage('SaveAs requires no folder in the path ends with a period character.', 'Export Playlist');
            return;
        }

        const handles = plman.GetPlaylistItems(plIdx);
        if (!handles || handles.Count === 0) {
            if (handles && typeof handles.Dispose === 'function') { try { handles.Dispose(); } catch {} }
            this.showHUDNotification('Cannot export empty playlist');
            return;
        }

        try {
            if (!utils.IsDirectory(resolvedDir)) {
                if (typeof utils.CreateFolder !== 'function' || !utils.CreateFolder(resolvedDir)) {
                    fb.ShowPopupMessage(`Could not create folder:\n${resolvedDir}`, 'Export Playlist');
                    return;
                }
            }

            const rawName = plman.GetPlaylistName(plIdx) || 'Playlist';
            const input = GdiUtils.prompt('Enter filename (saved as native .fpl):', 'Export Playlist to Custom Folder', rawName);
            if (this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN || input === null) return;
            let fileBase = input.trim().replace(/\.fpl$/i, '');
            if (!fileBase) return;
            try {
                if (typeof utils.ReplaceIllegalChars === 'function') {
                    fileBase = utils.ReplaceIllegalChars(fileBase, true).trim();
                }
            } catch {}
            fileBase = fileBase.replace(/[\/\\:*?"<>|]/g, '_').trim();
            if (!fileBase) return;

            const sep = resolvedDir.endsWith('\\') ? '' : '\\';
            const targetPath = `${resolvedDir}${sep}${fileBase}.fpl`;
            if (utils.IsFile(targetPath)) {
                const ov = GdiUtils.prompt(`Overwrite existing file?\n${targetPath}\n\nType YES to overwrite:`, 'Confirm Overwrite', 'YES');
                if (this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN || ov?.toUpperCase() !== 'YES') return;
            }

            if (typeof handles.SaveAs !== 'function') {
                fb.ShowPopupMessage('SaveAs requires SMP 64-bit.', 'Export Playlist');
                return;
            }
            handles.SaveAs(targetPath);
            this.refreshPlaylistsSection(true);
            this.showHUDNotification(`Saved: ${fileBase}.fpl`);
        } catch (e) {
            Debug.log('PlaylistOmniController.savePlaylistToFolder', e);
            fb.ShowPopupMessage(`Failed to export playlist:\n${e?.message || e}`, 'Export Playlist');
        } finally {
            if (typeof handles.Dispose === 'function') { try { handles.Dispose(); } catch {} }
        }
    }

    loadDiskPlaylist(item, mode = 'open') {
        if (!item?.path || !utils.IsFile(item.path) || this.#lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;

        if (mode === 'open' && item.loadedIndex >= 0 && item.loadedIndex < plman.PlaylistCount) {
            plman.ActivePlaylist = item.loadedIndex;
            return;
        }
        if (mode === 'openAndPlay' && item.loadedIndex >= 0 && item.loadedIndex < plman.PlaylistCount) {
            plman.ActivePlaylist = item.loadedIndex;
            if (plman.PlaylistItemCount(item.loadedIndex) > 0) {
                plman.ExecutePlaylistDefaultAction(item.loadedIndex, 0);
            }
            return;
        }

        let targetPlGuid = '';
        if ((mode === 'replaceCurrent' || mode === 'appendCurrent') && plman.ActivePlaylist >= 0 && typeof plman.GetGUID === 'function') {
            try { targetPlGuid = plman.GetGUID(plman.ActivePlaylist) || ''; } catch {}
        }

        let locations = null;
        if (item.ext === 'FPLITE') {
            try {
                locations = PlaylistsSectionEngine.parseFplitePaths(utils.ReadUTF8(item.path) || '');
            } catch (e) {
                Debug.log('PlaylistOmniController.parseFplite', e);
                locations = [];
            }
        } else {
            locations = [item.path];
        }

        if (!locations || locations.length === 0) {
            this.showHUDNotification(`Empty playlist: ${item.name}`);
            return;
        }

        if (typeof fb.AddLocationsAsync === 'function') {
            try {
                const taskId = fb.AddLocationsAsync(locations);
                this.#pendingPlaylistLoads.set(taskId, {
                    name: item.name,
                    path: item.path,
                    mode,
                    targetPlGuid
                });
                this.showHUDNotification(`Loading: ${item.name}...`);
                return;
            } catch (e) {
                Debug.log('PlaylistOmniController.loadDiskPlaylist.async', e);
            }
        }

        try {
            let plIdx = (mode === 'replaceCurrent' || mode === 'appendCurrent') ? plman.ActivePlaylist : plman.FindPlaylist(item.name);
            if (plIdx < 0) plIdx = plman.CreatePlaylist(plman.PlaylistCount, item.name);
            if (plIdx >= 0) {
                if (mode !== 'appendCurrent') plman.ClearPlaylist(plIdx);
                const base = (mode === 'appendCurrent') ? plman.PlaylistItemCount(plIdx) : 0;
                plman.AddLocations(plIdx, locations, base === 0);
                plman.ActivePlaylist = plIdx;
            }
        } catch (e) {
            Debug.log('PlaylistOmniController.loadDiskPlaylist.fallback', e);
        }
    }

    onLocationsAdded(taskId, handleList) {
        const task = this.#pendingPlaylistLoads.get(taskId);
        if (!task) return;
        this.#pendingPlaylistLoads.delete(taskId);
        if (this.#lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;

        if (!handleList || handleList.Count === 0) {
            this.showHUDNotification(`Empty or unreadable: ${task.name}`);
            return;
        }

        const isWriteLocked = (idx) => {
            if (idx < 0) return true;
            try {
                if (typeof plman.IsAutoPlaylist === 'function' && plman.IsAutoPlaylist(idx)) return true;
                if (typeof plman.GetPlaylistLockedActions === 'function') {
                    const a = plman.GetPlaylistLockedActions(idx);
                    return Array.isArray(a) && (a.includes('AddItems') || a.includes('RemoveItems'));
                }
                if (typeof plman.IsPlaylistLocked === 'function' && plman.IsPlaylistLocked(idx)) return true;
            } catch {}
            return false;
        };

        try {
            let plIdx = -1;
            if (task.mode === 'replaceCurrent' || task.mode === 'appendCurrent') {
                if (task.targetPlGuid && typeof plman.FindByGUID === 'function') {
                    plIdx = plman.FindByGUID(task.targetPlGuid);
                }
                if (plIdx < 0) plIdx = plman.ActivePlaylist;
                if (plIdx < 0) plIdx = plman.CreatePlaylist(plman.PlaylistCount, task.name);
                if (plIdx < 0 || isWriteLocked(plIdx)) {
                    this.showHUDNotification('Target playlist is locked');
                    return;
                }
                if (task.mode === 'replaceCurrent') plman.ClearPlaylist(plIdx);
                const base = (task.mode === 'appendCurrent') ? plman.PlaylistItemCount(plIdx) : 0;
                plman.InsertPlaylistItems(plIdx, base, handleList, false);
                plman.ActivePlaylist = plIdx;
                this.showHUDNotification(`${task.mode === 'appendCurrent' ? 'Appended' : 'Loaded'}: ${task.name}`);
            } else {
                const existing = plman.FindPlaylist(task.name);
                if (existing >= 0 && !isWriteLocked(existing)) {
                    plIdx = existing;
                    plman.ClearPlaylist(plIdx);
                } else {
                    plIdx = plman.CreatePlaylist(plman.PlaylistCount, task.name);
                }
                if (plIdx < 0) return;
                plman.InsertPlaylistItems(plIdx, 0, handleList, false);
                plman.ActivePlaylist = plIdx;
                if (task.mode === 'openAndPlay' && handleList.Count > 0) {
                    plman.ExecutePlaylistDefaultAction(plIdx, 0);
                }
                this.showHUDNotification(`Loaded: ${task.name} (${handleList.Count})`);
            }
            this.refreshPlaylistsSection(false);
        } catch (e) {
            Debug.log('PlaylistOmniController.onLocationsAdded', e);
        }
    }

    renameFolderPlaylist(item) {
        if (!item?.path || !utils.IsFile(item.path) || typeof utils.RenamePath !== 'function') return;
        const input = GdiUtils.prompt('Enter new playlist filename (without extension):', 'Rename Playlist File', item.name);
        if (this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN || input === null) return;
        let nextName = input.trim();
        if (!nextName || nextName === item.name) return;
        try {
            if (typeof utils.ReplaceIllegalChars === 'function') nextName = utils.ReplaceIllegalChars(nextName, true).trim();
        } catch {}
        nextName = nextName.replace(/[\/\\:*?"<>|]/g, '_').trim();
        if (!nextName) return;

        const dir = item.path.substring(0, item.path.lastIndexOf('\\') + 1);
        const ext = item.path.substring(item.path.lastIndexOf('.'));
        const nextPath = `${dir}${nextName}${ext}`;
        if (utils.IsFile(nextPath)) {
            fb.ShowPopupMessage(`A file named "${nextName}${ext}" already exists.`, 'Rename Playlist File');
            return;
        }
        if (utils.RenamePath(item.path, nextPath)) {
            if (this.playlistsSection.selectedFolderPath === item.path) {
                this.playlistsSection.selectedFolderPath = nextPath;
            }
            this.refreshPlaylistsSection(true);
            this.showHUDNotification(`Renamed to ${nextName}${ext}`);
        }
    }

    deleteFolderPlaylist(item) {
        if (!item?.path || !utils.IsFile(item.path) || typeof utils.RemovePath !== 'function') return;
        const confirm = GdiUtils.prompt(`Type DELETE to permanently delete:\n${item.path}`, 'Delete Playlist File', '');
        if (this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN || confirm?.toUpperCase() !== 'DELETE') return;
        if (utils.RemovePath(item.path) > 0) {
            if (this.playlistsSection.selectedFolderPath === item.path) {
                this.playlistsSection.selectedFolderPath = '';
            }
            this.refreshPlaylistsSection(true);
            this.showHUDNotification(`Deleted: ${item.name}`);
        }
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
            this.compositor.invalidate(this.compositor.lastFolderPath);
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
            () => this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN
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
            if (fb.IsPlaying) this.loadArtworkForHandle(fb.GetNowPlaying());
            else this.restoreLastAlbum();
        }
        if (this.settings.syncStyle) this.broadcastSharedTheme();
        this.showHUDNotification(`Style: ${ThemeManager.STYLES[this.settings.style].name}`);
    }

    cycleHighlight(direction) {
        const isDyn = this.settings.style === 0 || this.settings.style === 1;
        if (isDyn && this.compositor.brightColours.length > 1 && !this.settings.useCustomHighlightColor) {
            const blen = this.compositor.brightColours.length;
            this.settings.domHlIdx = (this.settings.domHlIdx + direction + blen) % blen;
            this.sm.setNow(SettingsManager.PROPERTY_KEYS.DOM_HL, this.settings.domHlIdx);
            this.themeManager.updateDynamicPalette(this.settings, this.compositor);
            this.sm.setNow(SettingsManager.PROPERTY_KEYS.SAVED_ACCENT, this.compositor.accent >>> 0);
            this.compositor.invalidateComposite();
            this.showHUDNotification(`Highlight: ${this.settings.domHlIdx + 1}/${blen}`);
        } else {
            this.settings.playColIdx = (this.settings.playColIdx + direction + ThemeManager.PLAY_COLOURS.length) % ThemeManager.PLAY_COLOURS.length;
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
            if (this.settings.syncHighlight) {
                payload.playColIdx              = this.settings.playColIdx;
                payload.playingTextColIdx       = this.settings.playingTextColIdx;
                payload.domHlIdx                = this.settings.domHlIdx | 0;
                payload.domBgIdx                = this.settings.domBgIdx | 0;
                payload.domStripeIdx            = this.settings.domStripeIdx | 0;
                payload.useCustomHighlightColor = Boolean(this.settings.useCustomHighlightColor);
                payload.customHighlightColor    = this.settings.customHighlightColor >>> 0;
            }
            if (this.settings.syncCrt) {
                payload.crtMode          = Boolean(this.settings.crtMode);
                payload.crtPhosphor      = this.settings.crtPhosphor | 0;
                payload.crtScanlines     = Boolean(this.settings.crtScanlines);
                payload.crtScanlineLevel = this.settings.crtScanlineLevel | 0;
                payload.crtMaskType      = this.settings.crtMaskType | 0;
                payload.crtBezel         = this.settings.crtBezel | 0;
                payload.crtBezelSize     = this.settings.crtBezelSize | 0;
                payload.crtCurvature     = this.settings.crtCurvature | 0;
                payload.crtVignette      = this.settings.crtVignette | 0;
                payload.crtGlare         = Boolean(this.settings.crtGlare);
                payload.crtGlow          = Boolean(this.settings.crtGlow);
                payload.crtGlowLevel     = this.settings.crtGlowLevel | 0;
            }
            if (Object.keys(payload).length > 0) {
                window.NotifyOthers('OmniThemeSync', payload);
            }
        } catch (e) {
            Debug.log('PlaylistOmniController.broadcastSharedTheme', e);
        }
    }

    loadArtworkForFolder(folderPath) {
        if (!folderPath || !utils.IsDirectory(folderPath) || this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) return false;

        const parentDir = folderPath.replace(DiscoveryScanner.MULTI_DISC_PARENT_RE, '');
        let coverPath = this.scanner.getFastCover(folderPath);

        if (!coverPath && parentDir && parentDir !== folderPath && utils.IsDirectory(parentDir)) {
            coverPath = this.scanner.getFastCover(parentDir);
        }

        if (!coverPath) {
            coverPath = this.scanner.searchDirectory(folderPath, ['cover', 'front', 'folder', 'albumart'], true, this.customFolderDepth, Date.now() + 25);
        }

        if (!coverPath && parentDir && parentDir !== folderPath && utils.IsDirectory(parentDir)) {
            coverPath = this.scanner.searchDirectory(parentDir, ['cover', 'front', 'folder', 'albumart'], true, this.customFolderDepth, Date.now() + 25);
        }

        if (coverPath && utils.IsFile(coverPath)) {
            this.compositor.lastFolderPath = folderPath;
            try {
                this.sm.set(SettingsManager.PROPERTY_KEYS.SAVED_FOLDER, folderPath);
                this.sm.set(SettingsManager.PROPERTY_KEYS.LAST_FOLDER, folderPath);
            } catch {}
            const token = ++this.#artSearchToken;
            this.#expectedAsyncToken = 0;
            this.#expectedAsyncRawPath = '';
            this.#applyArtworkPath(coverPath, folderPath, folderPath, token);
            return true;
        }
        return false;
    }

    loadArtworkForHandle(handle, dirPath) {
        if (!handle || this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) return;
        const dir = dirPath || (TitleFormatPipeline.dirPath ? TitleFormatPipeline.dirPath.EvalWithMetadb(handle) || '' : '');
        const artKey = this.scanner.getIdentityKey(handle, dir, TitleFormatPipeline.album, TitleFormatPipeline.discNum);

        if (artKey && artKey === this.compositor.lastArtKey) {
            this.requestRepaint();
            return;
        }

        if (dir) {
            this.compositor.lastFolderPath = dir;
            try {
                this.sm.set(SettingsManager.PROPERTY_KEYS.SAVED_FOLDER, dir);
                this.sm.set(SettingsManager.PROPERTY_KEYS.LAST_FOLDER, dir);
            } catch {}
        }

        if (!this.themeManager.needsBlurBg(this.settings) && !this.themeManager.needsColours(this.settings) && !this.settings.showArt) return;

        const thisToken = ++this.#artSearchToken;
        this.#expectedAsyncToken = 0;
        this.#expectedAsyncRawPath = '';

        if (this.#artLoadTimer) window.ClearTimeout(this.#artLoadTimer);
        this.#artLoadTimer = window.SetTimeout(() => {
            this.#artLoadTimer = null;
            if (thisToken !== this.#artSearchToken || this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) return;
            this.#loadArtworkNow(handle, dir, thisToken, artKey);
        }, 80);
    }

    #loadArtworkNow(handle, dir, token, artKey) {
        if (token !== this.#artSearchToken || this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) return;

        const cached = this.scanner.getCachedArtPath(artKey);
        if (cached) {
            if (cached.isNone) {
                this.compositor.clearArtwork(dir, artKey);
                this.themeManager.updateDynamicPalette(this.settings, this.compositor);
                this.rebuildLayout();
                return;
            }
            if (cached.embedded) {
                this.#expectedAsyncToken = token;
                this.#expectedAsyncRawPath = handle?.RawPath || '';
                this.compositor.pendingArtKey = { token, key: artKey, rawPath: this.#expectedAsyncRawPath };
                utils.GetAlbumArtAsync(window.ID, handle, 0, false, false, false);
                return;
            }
            if (cached.path) {
                this.#expectedAsyncToken = 0;
                this.#expectedAsyncRawPath = '';
                this.#applyArtworkPath(cached.path, dir, artKey, token, handle);
                return;
            }
        }

        const deadline = Date.now() + 25;
        let localArtPath = null;
        let trackDir = dir, rawArtist = '', rawAlbum = '', rawFolder = '', rawDisc = '';
        try {
            const raw = TitleFormatPipeline.artCompound ? TitleFormatPipeline.artCompound.EvalWithMetadb(handle) || '' : '';
            const parts = raw.split('\x01');
            trackDir  = parts[0] || dir;
            rawArtist = parts[1] || '';
            rawAlbum  = parts[2] || '';
            rawFolder = parts[3] || '';
            rawDisc   = (parts[4] || '').trim();
        } catch (e) {
            Debug.log('PlaylistOmniController.loadArtworkNow.evalCompound', e);
        }

        if (!rawDisc && trackDir) {
            const dm = /[\\/](?:[\s\(\-\[]*)(?:cd|disc|disk)[\s_.\-]*(\d+)/i.exec(trackDir);
            if (dm) rawDisc = dm[1];
        }

        const parentDir = trackDir ? trackDir.replace(DiscoveryScanner.MULTI_DISC_PARENT_RE, '') : '';
        const dirParent = dir ? dir.replace(DiscoveryScanner.MULTI_DISC_PARENT_RE, '') : '';

        if (rawDisc) {
            const specific = [`cd${rawDisc}`, `cd ${rawDisc}`, `disc${rawDisc}`, `disc ${rawDisc}`];
            for (const d of [trackDir, dir]) {
                if (d && utils.IsDirectory(d)) {
                    localArtPath = this.scanner.searchDirectory(d, specific, false, 1, deadline);
                    if (localArtPath) break;
                }
            }
        }

        if (!localArtPath) {
            for (const d of [dir, dirParent, parentDir, trackDir]) {
                if (d && utils.IsDirectory(d)) {
                    localArtPath = this.scanner.getFastCover(d);
                    if (localArtPath) break;
                }
            }
        }

        if (!localArtPath && Date.now() <= deadline) {
            const specific = rawDisc ? [`cd${rawDisc}`, `cd ${rawDisc}`, `disc${rawDisc}`, `disc ${rawDisc}`] : [];
            for (const d of [dir, parentDir, trackDir]) {
                if (d && utils.IsDirectory(d)) {
                    localArtPath = this.scanner.searchDirectory(d, specific, true, this.customFolderDepth, deadline);
                    if (localArtPath) break;
                }
            }
        }

        if (!localArtPath && this.customFolders.length > 0 && Date.now() <= deadline) {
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
                const resolvedCustom = this.resolveProfileFolder(cFolder);
                if (!resolvedCustom) continue;
                localArtPath = this.scanner.findInCustomFolder(resolvedCustom, artistVariants, albumVariants, folderVariants, specific, this.customFolderDepth, deadline);
                if (localArtPath) break;
            }
        }

        if (token !== this.#artSearchToken || this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) return;

        if (localArtPath) {
            this.scanner.setCachedArtPath(artKey, localArtPath);
            this.#expectedAsyncToken = 0;
            this.#expectedAsyncRawPath = '';
            this.#applyArtworkPath(localArtPath, dir, artKey, token, handle);
        } else {
            this.#expectedAsyncToken = token;
            this.#expectedAsyncRawPath = handle?.RawPath || '';
            this.compositor.pendingArtKey = { token, key: artKey, rawPath: this.#expectedAsyncRawPath };
            utils.GetAlbumArtAsync(window.ID, handle, 0, false, false, false);
        }
    }

    #applyArtworkPath(path, dir, artKey, token, fallbackHandle = null) {
        if (!path || !utils.IsFile(path) || this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) return;
        if (token !== undefined && token !== this.#artSearchToken) return;

        if (path === this.compositor.lastArtPath && this.compositor.bg && artKey === this.compositor.lastArtKey) {
            this.requestRepaint();
            return;
        }

        this.#imgLoader.load(path).then((img) => {
            if (this.#lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE || (token !== undefined && token !== this.#artSearchToken)) {
                if (img && typeof img.Dispose === 'function') { try { img.Dispose(); } catch {} }
                return;
            }
            if (img && img.Width > 0 && img.Height > 0) {
                this.compositor.setArtwork(img, dir || this.compositor.lastFolderPath, path, artKey);
                if (this.themeManager.needsColours(this.settings)) {
                    this.compositor.extractColours(img, path);
                    this.themeManager.updateDynamicPalette(this.settings, this.compositor);
                }
                this.compositor.buildHeaderArt(this.layoutMetrics.headerH, this.settings.headerCollapsed, this.settings.showArt, this.themeManager.isTerminalTech);
                this.rebuildLayout();
            } else {
                if (img && typeof img.Dispose === 'function') { try { img.Dispose(); } catch {} }
                if (fallbackHandle) {
                    this.#expectedAsyncToken = token ?? this.#artSearchToken;
                    this.#expectedAsyncRawPath = fallbackHandle?.RawPath || '';
                    this.compositor.pendingArtKey = { token: this.#expectedAsyncToken, key: artKey, rawPath: this.#expectedAsyncRawPath };
                    utils.GetAlbumArtAsync(window.ID, fallbackHandle, 0, false, false, false);
                }
            }
        });
    }

    restoreLastAlbum() {
        if (!this.themeManager.needsBlurBg(this.settings) && !this.themeManager.needsColours(this.settings) && !this.settings.showArt) return;
        const target = this.sm.get(SettingsManager.PROPERTY_KEYS.SAVED_FOLDER, '') ||
                       this.sm.get(SettingsManager.PROPERTY_KEYS.LAST_FOLDER, '') ||
                       this.sm.get('Library.SavedFolder', '') ||
                       this.sm.get('Library Last Folder Path', '');

        if (target) {
            for (let i = 0; i < this.playlistStore.rows.length; i++) {
                const row = this.playlistStore.rows[i];
                if (row?.handle && DiscoveryScanner.isHandleInFolder(row.handle, target)) {
                    this.playlistStore.setHeaderMeta(row.handle);
                    this.loadArtworkForHandle(row.handle, target);
                    return;
                }
            }

            if (fb.IsLibraryEnabled()) {
                const cache = this.playlistStore.getLibDirCache();
                const libItems = cache.list;
                if (libItems && libItems.Count > 0) {
                    const paths = cache.paths;
                    const targetNorm = target.toLowerCase().replace(/[\\/]+$/, '');
                    const targetRoot = DiscoveryScanner.getAlbumRootFolder(targetNorm);

                    for (let k = 0; k < libItems.Count; k++) {
                        const pNorm = (paths[k] || '').toLowerCase().replace(/[\\/]+$/, '');
                        const pRoot = DiscoveryScanner.getAlbumRootFolder(pNorm);
                        if (pNorm === targetNorm || pRoot === targetRoot || pNorm.startsWith(`${targetNorm}\\`)) {
                            const h = libItems[k];
                            this.playlistStore.setHeaderMeta(h);
                            this.loadArtworkForHandle(h, target);
                            return;
                        }
                    }
                }
            }

            if (utils.IsDirectory(target)) {
                if (this.loadArtworkForFolder(target)) return;
            }
        }

        if (this.playlistStore.rows.length > 0 && this.playlistStore.rows[0]?.handle) {
            const h = this.playlistStore.rows[0].handle;
            const hDir = (TitleFormatPipeline.dirPath ? TitleFormatPipeline.dirPath.EvalWithMetadb(h) : '') || target;
            this.playlistStore.setHeaderMeta(h);
            this.loadArtworkForHandle(h, hDir);
        }
    }

    resetVisualSettings() {
        this.settings = SettingsSchema.reset(this.settings, { includeResetAll: false });
        this.bezelEngine.enabled  = false;
        this.bezelEngine.fileName = '';

        this.bezelEngine.loadBezel(this.#imgLoader, () => this.requestRepaint(), () => this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN);
        this.saveBezelConfig();
        this.#saveAllSettings();
        this.crtEngine.invalidate();
        this.procBezel.invalidate();
        this.applyStyle();
        this.compositor.invalidateComposite();
        this.requestRepaint();
    }

    factoryReset() {
        const confirm = GdiUtils.prompt('Type YES to reset all playlist settings, custom folders, presets and styles to factory defaults:', 'Confirm Factory Reset', '');
        if (this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) return;
        if (confirm?.toUpperCase() === 'YES') {
            this.customFolders = [];
            this.saveCustomFolders();
            this.customFolderDepth = 2;
            try { window.SetProperty('Playlist.CustomFolderDepth', 2); } catch {}
            this.bezelEngine.folder = 'profile\\skins\\overlay';
            this.bezelEngine.enabled = false;
            this.bezelEngine.fileName = '';
            this.bezelEngine.invalidateCache();
            this.bezelEngine.loadBezel(this.#imgLoader, () => this.requestRepaint(), () => this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN);
            this.saveBezelConfig();

            for (let i = 1; i <= 3; i++) {
                try { window.SetProperty(`Preset.${i}`, null); } catch {}
            }
            this.#loadPresets();

            for (let i = 0; i < ThemeManager.STYLES.length; i++) {
                try { window.SetProperty(`style.${i}`, null); } catch {}
            }
            this.styleConfigs = [];

            try {
                window.SetProperty('PL.CollapsedAlbums', null);
                window.SetProperty(SettingsManager.PROPERTY_KEYS.SAVED_FOLDER, null);
                window.SetProperty(SettingsManager.PROPERTY_KEYS.LAST_FOLDER, null);
                window.SetProperty(SettingsManager.PROPERTY_KEYS.SAVED_ACCENT, null);
            } catch {}
            this.playlistStore.collapsedAlbums.clear();

            this.settings = SettingsSchema.reset(this.settings, { includeResetAll: true });

            this.#saveAllSettings();
            this.scanner.clearCaches();
            this.crtEngine.invalidate();
            this.procBezel.invalidate();
            this.applyStyle();
            this.compositor.invalidateComposite();
            this.playlistStore.buildFlatNodes(this.settings.showAlbumHeaders);
            this.refreshPlaylistsSection(true);
            this.playlistsSection.updateWatchTimer(this.settings, p => this.resolveProfileFolder(p), () => this.onPlaylistsFolderChanged());
            this.virtualList.clamp(this.playlistStore.flatNodes.length, this.layoutMetrics.rowH, this.layoutMetrics.listH);
            this.requestRepaint();
            if (!fb.IsPlaying) this.restoreLastAlbum();
        }
    }

    #repaintPlayingRow() {
        if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
        if (this.playlistStore.playingIndex >= 0) {
            const slot = this.playlistStore.nodeIndexForTrack(this.playlistStore.playingIndex);
            if (slot >= 0) {
                const lm = this.layoutMetrics;
                const rowTop = lm.listTop + slot * lm.rowH - this.virtualList.scroll;
                const ry = Math.max(lm.listTop, rowTop);
                const rh = Math.min(lm.viewBottom, rowTop + lm.rowH) - ry;
                if (rh > 0) {
                    window.RepaintRect(lm.viewX, ry, lm.viewW, rh);
                }
                return;
            }
        }
        this.requestRepaint();
    }

    onFlashTick() {
        this.#repaintPlayingRow();
    }

    onClockTick() {
        this.#repaintPlayingRow();
    }

    // ========================================================================================
    // SMP INPUT & WINDOW EVENTS
    // ========================================================================================
    onPaint(gr) {
        const ww = window.Width, wh = window.Height;
        if (!gr || ww <= 0 || wh <= 0 || !this.themeManager.SF || !window.IsVisible || this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) return;

        if (this.#wasHidden) {
            this.#wasHidden = false;
            const sizeChanged = (ww !== this.#lastSizeW || wh !== this.#lastSizeH);
            this.#lastSizeW = ww;
            this.#lastSizeH = wh;

            if (this.#pendingDpiChange && this.#lifecycle === PlaylistOmniController.LIFECYCLE.LIVE) {
                this.#pendingDpiChange = false;
                this.fontRegistry.clear(true);
                this.textMeasurer.clear();
                this.virtualList.ratingSprites.dispose();
                this.virtualList.arrowSprites.dispose();
                this.crtEngine.invalidate();
                this.procBezel.invalidate();
                this.applyStyle();
            } else if (sizeChanged) {
                this.compositor.invalidate(this.compositor.lastFolderPath);
                this.layoutMetrics.rebuild(this.settings, this.themeManager, this.compositor, this.textMeasurer, this.playlistsSection);
                this.virtualList.clamp(this.playlistStore.flatNodes.length, this.layoutMetrics.rowH, this.layoutMetrics.listH);
            }
        }

        this.playbackManager.resumeIfNeeded();
        this.playlistsSection.resumeWatchIfNeeded();

        const lm         = this.layoutMetrics;
        const crtPal     = CrtOverlayEngine.getPhosphor(this.settings);
        const procInsets = ProceduralBezelEngine.getInsets(this.settings);
        const crtB       = CrtOverlayEngine.getCrtBounds(this.settings, procInsets);

        const bL = GdiUtils.scale(this.settings.borderLeft ?? this.settings.borderSize ?? 0);
        const bR = GdiUtils.scale(this.settings.borderRight ?? this.settings.borderSize ?? 0);
        const bT = GdiUtils.scale(this.settings.borderTop ?? this.settings.borderSize ?? 0);
        const bB = GdiUtils.scale(this.settings.borderBottom ?? this.settings.borderSize ?? 0);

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

            this.virtualList.draw(
                gr,
                this.playlistStore,
                this.themeManager,
                lm,
                this.textMeasurer,
                this.settings,
                this.compositor,
                this.playbackManager
            );

            if (this.dragDrop.active && this.dragDrop.insertIdx >= 0) {
                let slot = -1;
                if (this.dragDrop.insertIdx >= this.playlistStore.rows.length) {
                    slot = this.playlistStore.flatNodes.length;
                } else {
                    slot = this.playlistStore.nodeIndexForTrack(this.dragDrop.insertIdx);
                    if (slot < 0) {
                        for (let h = 0; h < this.playlistStore.headers.length; h++) {
                            if (this.playlistStore.headers[h].index === this.dragDrop.insertIdx) {
                                for (let fi = 0; fi < this.playlistStore.flatNodes.length; fi++) {
                                    if (this.playlistStore.flatNodes[fi].type === PlaylistStore.NODE_TYPE.BANNER && this.playlistStore.flatNodes[fi].headerRef === this.playlistStore.headers[h]) {
                                        slot = fi;
                                        break;
                                    }
                                }
                                break;
                            }
                        }
                    }
                }
                if (slot >= 0) {
                    const lY = lm.listTop + slot * lm.rowH - this.virtualList.scroll;
                    if (lY >= lm.listTop && lY <= lm.viewBottom) {
                        gr.FillSolidRect(lm.viewX, lY - 1, lm.viewW, 2, crtPal ? crtPal.accent : this.compositor.accent);
                    }
                }
            }
            this.virtualList.drawScrollbar(gr, this.playlistStore, lm, this.settings);

            const s = this.themeManager.SF.s;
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

            // 1. Margins around padding (top, sides and bottom)
            if (lm.viewX > 0 || lm.viewY > bT || lm.viewRight < ww || lm.viewBottom < wh) {
                drawMarginStrip(lm.viewX, bT, lm.viewW, Math.max(0, lm.viewY - bT));
                drawMarginStrip(0, lm.viewBottom, ww, wh - lm.viewBottom);
                drawMarginStrip(0, bT, lm.viewX, Math.max(0, wh - bT - bB));
                drawMarginStrip(lm.viewRight, bT, Math.max(0, ww - lm.viewRight), Math.max(0, wh - bT - bB));
            }

            // 2. Playlists Section (Top)
            if (this.settings.showPlaylistsSection) {
                this.playlistsSection.draw(gr, lm, this.themeManager, this.textMeasurer, this.settings, this.compositor, this.playbackManager);
            }

            // 3. Now Playing Header Background
            const headerTop = lm.headerTop;
            const totalHeaderH = lm.headerH;

            const isArtOrDyn = this.themeManager.needsBlurBg(this.settings) || this.themeManager.needsColours(this.settings);
            if (crtPal) {
                if (isArtOrDyn) drawMarginStrip(lm.viewX, headerTop, lm.viewW, totalHeaderH);
                gr.FillSolidRect(lm.viewX, headerTop, lm.viewW, totalHeaderH, isArtOrDyn ? GdiUtils.RGBA(0, 0, 0, 45) : crtPal.bg);
            } else if (this.settings.useCustomStyleColors) {
                gr.FillSolidRect(lm.viewX, headerTop, lm.viewW, totalHeaderH, this.settings.customStyleHeaderColor);
            } else if (isArtOrDyn) {
                drawMarginStrip(lm.viewX, headerTop, lm.viewW, totalHeaderH);
                gr.FillSolidRect(lm.viewX, headerTop, lm.viewW, totalHeaderH, GdiUtils.RGBA(0, 0, 0, 45));
            } else {
                gr.FillSolidRect(lm.viewX, headerTop, lm.viewW, totalHeaderH, this.themeManager.SF.s.panelBg);
            }
            if (this.virtualList.headerHovered) gr.FillSolidRect(lm.viewX, headerTop, lm.viewW, totalHeaderH, GdiUtils.RGBA(255, 255, 255, 10));

            this.#drawHeaderContent(gr);

            if (this.settings.crtMode) {
                this.crtEngine.draw(gr, crtB.x, crtB.y, crtB.w, crtB.h, this.settings);
            }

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
            Debug.log('PlaylistOmniController.onPaint', e);
        }
    }

    #drawHeaderContent(gr) {
        const lm = this.layoutMetrics;
        const crtPal = CrtOverlayEngine.getPhosphor(this.settings);
        const vx = lm.viewX, vy = lm.headerTop, vw = lm.viewW, vRight = lm.viewRight, hdrH = lm.headerH;
        const np = fb.GetNowPlaying() || (this.playlistStore.headerMeta ? { _fakeMeta: true, ...this.playlistStore.headerMeta } : null);
        const getMetaVal = (key) => {
            if (!np) return '';
            const m = this.playlistStore.cachedHeaderMeta(np);
            return m?.[key] || '';
        };

        const getHeaderAlbum = () => {
            if (!np) return '';
            const m = this.playlistStore.cachedHeaderMeta(np) || {};
            let a = m.album || '';
            const ds = m.discSub || '', dn = m.discNum || '';
            if (ds && ds.trim() !== '' && ds !== '?') a = `${ds.trim()}: ${a}`;
            else if (dn && dn.trim() !== '' && dn !== '1') a = `Disc ${dn.trim()}: ${a}`;
            return a;
        };

        if (this.themeManager.isTerminalTech) {
            const termFont = this.themeManager.SF.fonts.track;

            if (termFont && !this.settings.headerCollapsed) {
                const fontH = termFont.Height;
                const lineGap = Math.max(GdiUtils.scale(2), Math.floor((hdrH - fontH * 3) / 4));
                const y0 = vy + lineGap;
                const y1 = vy + lineGap + fontH + lineGap;
                const y2 = vy + hdrH - lineGap - fontH;
                const rowH = fontH + GdiUtils.scale(2);

                if (np) {
                    const artCol = crtPal ? crtPal.playingText : (this.settings.useHeaderTextColor ? this.settings.headerTextColor : (this.themeManager.SF.s.colArtist || GdiUtils.RGB(158,206,106)));
                    const albCol = crtPal ? crtPal.text        : (this.settings.useSubHeaderTextColor ? this.settings.subHeaderTextColor : (this.themeManager.SF.s.colAlbum || GdiUtils.RGB(187,154,247)));
                    CrtOverlayEngine.drawText(gr, getMetaVal('artist'), termFont, artCol, vx + GdiUtils.scale(4), y0, Math.max(1, vw - GdiUtils.scale(8)), rowH, 0x1004, this.settings, true);
                    CrtOverlayEngine.drawText(gr, getHeaderAlbum(), termFont, albCol, vx + GdiUtils.scale(4), y1, Math.max(1, vw - GdiUtils.scale(8)), rowH, 0x1004, this.settings, false);
                    const d = getMetaVal('date');
                    if (d) {
                        const dW = this.textMeasurer.get(d, termFont);
                        CrtOverlayEngine.drawText(gr, d, termFont, crtPal ? crtPal.dim : GdiUtils.RGB(86,95,137), vRight - dW - GdiUtils.scale(8), y0, dW + GdiUtils.scale(4), rowH, 0x1004, this.settings, false);
                    }
                }

                CrtOverlayEngine.drawText(gr, '#', termFont, crtPal ? crtPal.num : (this.themeManager.SF.s.colNumLabel || GdiUtils.RGB(187,154,247)), vx + GdiUtils.scale(4), y2, lm.tt.NUM_W, rowH, 0x1004, this.settings, false);
                CrtOverlayEngine.drawText(gr, 'TITLE', termFont, crtPal ? crtPal.accent : (this.themeManager.SF.s.colHeaderLabel || GdiUtils.RGB(169,177,214)), lm.tt.TITLE_X, y2, lm.tt.TITLE_W, rowH, 0x1004, this.settings, false);
                if (lm.tt.SHOW.bit) CrtOverlayEngine.drawText(gr, 'BITRATE', termFont, crtPal ? crtPal.dim : (this.themeManager.SF.s.colBitrate || GdiUtils.RGB(224,175,104)), lm.tt.BIT_X, y2, lm.tt.BIT_W, rowH, 0x1004, this.settings, false);
                if (lm.tt.SHOW.sr)  CrtOverlayEngine.drawText(gr, 'SAMPLE',  termFont, crtPal ? crtPal.dim : (this.themeManager.SF.s.colSampleRate || GdiUtils.RGB(125,207,255)), lm.tt.SR_X,  y2, lm.tt.SR_W,  rowH, 0x1004, this.settings, false);
                if (lm.tt.SHOW.bd)  CrtOverlayEngine.drawText(gr, 'BITS',    termFont, crtPal ? crtPal.dim : (this.themeManager.SF.s.colBitDepth   || GdiUtils.RGB(158,206,106)), lm.tt.BD_X,  y2, lm.tt.BD_W,  rowH, 0x1004, this.settings, false);
                if (lm.tt.SHOW.ch)  CrtOverlayEngine.drawText(gr, 'CH',      termFont, crtPal ? crtPal.dim : (this.themeManager.SF.s.colChannels   || GdiUtils.RGB(255,158,100)), lm.tt.CH_X,  y2, lm.tt.CH_W,  rowH, 0x1004, this.settings, false);
                if (lm.tt.SHOW.fmt) CrtOverlayEngine.drawText(gr, 'CODEC',   termFont, crtPal ? crtPal.dim : (this.themeManager.SF.s.colFormat     || GdiUtils.RGB(247,118,142)), lm.tt.FMT_X, y2, lm.tt.FMT_W, rowH, 0x1004, this.settings, false);
            } else if (termFont && this.settings.headerCollapsed) {
                const fontH = termFont.Height;
                const y0 = vy + Math.max(0, Math.floor((hdrH - fontH) / 2));
                const rowH = fontH + GdiUtils.scale(2);

                CrtOverlayEngine.drawText(gr, '\u25BC', termFont, crtPal ? crtPal.dim : GdiUtils.RGB(86,95,137), vRight - GdiUtils.scale(20) - GdiUtils.scale(4), y0, GdiUtils.scale(20), rowH, 0x1004, this.settings, false);
                CrtOverlayEngine.drawText(gr, '#', termFont, crtPal ? crtPal.num : (this.themeManager.SF.s.colNumLabel || GdiUtils.RGB(187,154,247)), vx + GdiUtils.scale(4), y0, lm.tt.NUM_W, rowH, 0x1004, this.settings, false);
                CrtOverlayEngine.drawText(gr, 'TITLE', termFont, crtPal ? crtPal.accent : (this.themeManager.SF.s.colHeaderLabel || GdiUtils.RGB(169,177,214)), lm.tt.TITLE_X, y0, lm.tt.TITLE_W, rowH, 0x1004, this.settings, false);
                if (lm.tt.SHOW.bit) CrtOverlayEngine.drawText(gr, 'BITRATE', termFont, crtPal ? crtPal.dim : (this.themeManager.SF.s.colBitrate || GdiUtils.RGB(224,175,104)), lm.tt.BIT_X, y0, lm.tt.BIT_W, rowH, 0x1004, this.settings, false);
                if (lm.tt.SHOW.sr)  CrtOverlayEngine.drawText(gr, 'SAMPLE',  termFont, crtPal ? crtPal.dim : (this.themeManager.SF.s.colSampleRate || GdiUtils.RGB(125,207,255)), lm.tt.SR_X,  y0, lm.tt.SR_W,  rowH, 0x1004, this.settings, false);
                if (lm.tt.SHOW.bd)  CrtOverlayEngine.drawText(gr, 'BITS',    termFont, crtPal ? crtPal.dim : (this.themeManager.SF.s.colBitDepth   || GdiUtils.RGB(158,206,106)), lm.tt.BD_X,  y0, lm.tt.BD_W,  rowH, 0x1004, this.settings, false);
                if (lm.tt.SHOW.ch)  CrtOverlayEngine.drawText(gr, 'CH',      termFont, crtPal ? crtPal.dim : (this.themeManager.SF.s.colChannels   || GdiUtils.RGB(255,158,100)), lm.tt.CH_X,  y0, lm.tt.CH_W,  rowH, 0x1004, this.settings, false);
                if (lm.tt.SHOW.fmt) CrtOverlayEngine.drawText(gr, 'CODEC',   termFont, crtPal ? crtPal.dim : (this.themeManager.SF.s.colFormat     || GdiUtils.RGB(247,118,142)), lm.tt.FMT_X, y0, lm.tt.FMT_W, rowH, 0x1004, this.settings, false);
            }
        } else {
            if (this.settings.headerCollapsed && this.themeManager.SF.fonts.small) {
                const smallH = this.themeManager.SF.fonts.small.Height;
                const yChevron = vy + Math.max(0, Math.floor((hdrH - smallH) / 2));
                const y0 = vy + Math.floor((hdrH - smallH) / 2) - Math.round(smallH * 0.04);
                CrtOverlayEngine.drawText(gr, '\u25BC', this.themeManager.SF.fonts.small, crtPal ? crtPal.dim : this.themeManager.SF.s.colDim, vRight - GdiUtils.scale(20) - GdiUtils.scale(4), yChevron, GdiUtils.scale(20), smallH + GdiUtils.scale(2), 0x1004, this.settings, false);
                if (np) {
                    let label = getMetaVal('title');
                    const artist = getMetaVal('artist');
                    const album = getHeaderAlbum();
                    const date = getMetaVal('date');

                    if (artist) label += `  \u00B7  ${artist}`;
                    if (album) label += `  \u2014  ${album}`;
                    if (date && date.length >= 4) label += `  (${date.substring(0, 4)})`;

                    const col = crtPal ? crtPal.playingText : (this.settings.useHeaderTextColor ? this.settings.headerTextColor : GdiUtils.RGB(255, 255, 255));
                    CrtOverlayEngine.drawText(gr, label, this.themeManager.SF.fonts.small, col, vx + GdiUtils.scale(8), y0, Math.max(1, vw - GdiUtils.scale(12) - GdiUtils.scale(20) - GdiUtils.scale(8)), smallH + GdiUtils.scale(2), 0x1004, this.settings, true);
                } else {
                    const col = crtPal ? crtPal.dim : (this.themeManager.SF.s.colDim || GdiUtils.RGBA(255, 255, 255, 130));
                    CrtOverlayEngine.drawText(gr, 'No track playing', this.themeManager.SF.fonts.small, col, vx + GdiUtils.scale(8), y0, Math.max(1, vw - GdiUtils.scale(12) - GdiUtils.scale(20) - GdiUtils.scale(8)), smallH + GdiUtils.scale(2), 0x1004, this.settings, false);
                }
            } else if (!this.settings.headerCollapsed) {
                const smallH = this.themeManager.SF.fonts.small ? this.themeManager.SF.fonts.small.Height : GdiUtils.scale(12);
                const yChevron = vy + Math.max(0, Math.floor((hdrH - smallH) / 2));
                if (this.themeManager.SF.fonts.small) CrtOverlayEngine.drawText(gr, '\u25B2', this.themeManager.SF.fonts.small, crtPal ? crtPal.dim : GdiUtils.RGBA(255, 255, 255, 40), vRight - GdiUtils.scale(20) - GdiUtils.scale(4), yChevron, GdiUtils.scale(20), smallH + GdiUtils.scale(2), 0x1004, this.settings, false);
                if (np) {
                    const tf = this.themeManager.SF.fonts.title, af = this.themeManager.SF.fonts.album;
                    const pad = Math.max(GdiUtils.scale(4), Math.floor(hdrH / 10));
                    const tH = tf ? tf.Height : Math.max(GdiUtils.scale(18), Math.floor(hdrH / 4));
                    const sH = af ? af.Height : Math.max(GdiUtils.scale(12), Math.floor(hdrH / 8));
                    let x = vx + pad;

                    if (this.settings.showArt && this.compositor.headerArt) {
                        const artY = vy + pad + Math.floor((Math.max(0, hdrH - pad * 2) - this.compositor.headerArt.Height) / 2);
                        gr.DrawImage(this.compositor.headerArt, x, artY, this.compositor.headerArt.Width, this.compositor.headerArt.Height, 0, 0, this.compositor.headerArt.Width, this.compositor.headerArt.Height);
                        x += this.compositor.headerArt.Width + pad;
                    }
                    const textW = Math.max(GdiUtils.scale(40), vRight - x - pad - GdiUtils.scale(24));
                    const titleCol = crtPal ? crtPal.playingText : (this.settings.useHeaderTextColor ? this.settings.headerTextColor : GdiUtils.RGB(255, 255, 255));
                    const albCol   = crtPal ? crtPal.dim         : (this.settings.useSubHeaderTextColor ? this.settings.subHeaderTextColor : this.themeManager.SF.s.colDim);
                    if (tf) CrtOverlayEngine.drawText(gr, getMetaVal('title'), tf, titleCol, x, vy + pad, textW, tH + GdiUtils.scale(2), 0x1004, this.settings, true);
                    if (af) CrtOverlayEngine.drawText(gr, getHeaderAlbum(), af, albCol, x, vy + pad + tH + GdiUtils.scale(2), textW, sH + GdiUtils.scale(2), 0x1004, this.settings, false);
                }
            }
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
        gr.FillSolidRect(barX - GdiUtils.scale(8), barY - GdiUtils.scale(20), barW + GdiUtils.scale(16), GdiUtils.scale(48), GdiUtils.RGBA(0, 0, 0, 190));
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
        if (this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) return;
        const w = window.Width, h = window.Height;
        if (w <= 0 || h <= 0) {
            if (dpiChanged) this.#pendingDpiChange = true;
            this.#wasHidden = true;
            this.playbackManager.markHidden();
            this.playlistsSection.markHidden();
            return;
        }

        if (!window.IsVisible) {
            if (dpiChanged) this.#pendingDpiChange = true;
            if (w !== this.#lastSizeW || h !== this.#lastSizeH) {
                this.compositor.invalidate(this.compositor.lastFolderPath);
                this.crtEngine.invalidate();
                this.procBezel.invalidate();
            }
            this.#wasHidden = true;
            this.playbackManager.markHidden();
            this.playlistsSection.markHidden();
            return;
        }

        this.#lastSizeW = w;
        this.#lastSizeH = h;

        if (dpiChanged || this.#pendingDpiChange) {
            this.#pendingDpiChange = false;
            this.fontRegistry.clear(true);
            this.textMeasurer.clear();
            this.virtualList.ratingSprites.dispose();
            this.virtualList.arrowSprites.dispose();
            this.crtEngine.invalidate();
            this.procBezel.invalidate();
            this.applyStyle();
        } else {
            this.textMeasurer.clear();
            this.crtEngine.invalidate();
            this.procBezel.invalidate();
        }

        this.compositor.invalidate(this.compositor.lastFolderPath);
        this.rebuildLayout();
    }

    onMouseLbtnDown(x, y) {
        if (this.#lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;

        if (this.dismissActiveSlider()) return;

        const lm = this.layoutMetrics;
        const sbHitWidth = Math.max(GdiUtils.scale(14), GdiUtils.scale(6));
        if (this.virtualList.maxScroll(this.playlistStore.flatNodes.length, lm.rowH, lm.listH) > 0 &&
            x >= lm.viewRight - sbHitWidth && x <= lm.viewRight && y >= lm.listTop && y < lm.viewBottom) {
            this.virtualList.draggingSB = true;
            this.virtualList.sbY = y;
            this.virtualList.sbScroll = this.virtualList.scroll;
            this.#pendingRatingClick = null;
            return;
        }

        if (y >= lm.headerTop && y < lm.headerTop + lm.headerH && x >= lm.viewX && x < lm.viewRight) {
            if (x >= lm.viewRight - GdiUtils.scale(24) - GdiUtils.scale(8)) {
                this.settings.headerCollapsed = !this.settings.headerCollapsed;
                this.sm.setNow(SettingsManager.PROPERTY_KEYS.HDR_COLLAPSED, this.settings.headerCollapsed);
                this.rebuildLayout();
            }
            return;
        }

        const plHit = this.playlistsSection.hitTest(x, y, lm);
        if (plHit) {
            if (plHit.zone === 'toggle') {
                this.settings.playlistsExpanded = !this.settings.playlistsExpanded;
                this.sm.setNow('Playlist.PlaylistsExpanded', this.settings.playlistsExpanded);
                this.playlistsSection.updateWatchTimer(this.settings, p => this.resolveProfileFolder(p), () => this.onPlaylistsFolderChanged());
                this.rebuildLayout();
            } else if (plHit.zone === 'filter') {
                this.settings.playlistsFilterMode = ((this.settings.playlistsFilterMode | 0) + 1) % 3;
                this.sm.setNow('Playlist.PlaylistsFilterMode', this.settings.playlistsFilterMode);
                this.playlistsSection.rebuildItems(this.settings.playlistsFilterMode);
                this.rebuildLayout();
            } else if (plHit.zone === 'save') {
                this.savePlaylistToFolder(plman.ActivePlaylist);
            } else if (plHit.zone === 'refresh') {
                this.refreshPlaylistsSection(true);
                this.showHUDNotification('Playlists Refreshed');
            } else if (plHit.zone === 'scrollbar') {
                this.playlistsSection.draggingSB = true;
                this.playlistsSection.sbY = y;
                this.playlistsSection.sbStartRow = this.playlistsSection.scrollRow;
            } else if (plHit.zone === 'row' && plHit.item) {
                const item = plHit.item;
                if (item.kind === 'internal' && item.plIndex >= 0 && item.plIndex < plman.PlaylistCount) {
                    this.playlistsSection.selectedFolderPath = '';
                    plman.ActivePlaylist = item.plIndex;
                } else {
                    this.playlistsSection.selectedFolderPath = item.path || '';
                    if (this.settings.playlistsSingleClickLoad) {
                        this.loadDiskPlaylist(item, 'open');
                    } else if (item.loadedIndex >= 0 && item.loadedIndex < plman.PlaylistCount) {
                        plman.ActivePlaylist = item.loadedIndex;
                    }
                    this.requestRepaint();
                }
            }
            return;
        }

        if (lm.rowH <= 0 || y < lm.listTop || y >= lm.viewBottom || x < lm.viewX || x >= lm.viewRight) return;

        const rHit = this.virtualList.hitTestRating(x, y, this.playlistStore, this.settings, lm, this.textMeasurer, this.themeManager, this.playbackManager);
        if (rHit) {
            this.#pendingRatingClick = rHit;
            return;
        }
        this.#pendingRatingClick = null;

        const slot = Math.floor((y - lm.listTop + this.virtualList.scroll) / lm.rowH);
        const node = this.playlistStore.nodeFromSlot(slot);
        if (!node) {
            this.virtualList.keyboardIndex = -1;
            const p = plman.ActivePlaylist;
            if (p >= 0) plman.ClearPlaylistSelection(p);
            this.requestRepaint();
            return;
        }

        if (this.settings.showAlbumHeaders && node.type === PlaylistStore.NODE_TYPE.BANNER) {
            const hdr = node.headerRef;
            if (hdr) {
                const arrowHitW = lm.viewX + Math.max(GdiUtils.scale(28), GdiUtils.scale(12) + this.virtualList.arrowSprites.width);
                if (x < arrowHitW) {
                    this.playlistStore.toggleCollapse(hdr, this.settings.showAlbumHeaders);
                    this.rebuildLayout();
                } else {
                    const p = plman.ActivePlaylist;
                    if (p >= 0) {
                        plman.ClearPlaylistSelection(p);
                        const count = Math.max(0, (hdr.end !== undefined ? hdr.end : this.playlistStore.rows.length - 1) - hdr.index + 1);
                        if (count > 0) {
                            plman.SetPlaylistSelection(p, Array.from({ length: count }, (_, i) => hdr.index + i), true);
                        }
                        plman.SetPlaylistFocusItem(p, hdr.index);
                        this.virtualList.keyboardIndex = hdr.index;
                        this.virtualList.selectionAnchor = hdr.index;
                    }

                    const rep = this.playlistStore.findHeaderRepresentativeHandle(hdr);
                    if (rep.handle && !fb.IsPlaying) {
                        this.playlistStore.setHeaderMeta(rep.handle);
                        if (rep.dir) {
                            try { window.NotifyOthers('ArtFolder', rep.dir); } catch (e) { Debug.log('onMouseLbtnDown.notifyArtFolder', e); }
                        }
                        this.loadArtworkForHandle(rep.handle, rep.dir);
                    }
                    this.requestRepaint();
                }
                return;
            }
        }

        const idx = node.type === PlaylistStore.NODE_TYPE.TRACK ? node.trackIdx : -1;
        if (idx >= 0 && idx < this.playlistStore.rows.length) {
            const p = plman.ActivePlaylist;
            if (p >= 0) {
                this.playlistStore.focusSticky = false;
                if (utils.IsKeyPressed(VK_SHIFT) && this.virtualList.selectionAnchor >= 0) {
                    const lo = Math.min(this.virtualList.selectionAnchor, idx), hi = Math.max(this.virtualList.selectionAnchor, idx);
                    plman.ClearPlaylistSelection(p);
                    plman.SetPlaylistSelection(p, Array.from({length: hi - lo + 1}, (_, i) => lo + i), true);
                    plman.SetPlaylistFocusItem(p, idx);
                    this.virtualList.keyboardIndex = idx;
                } else if (utils.IsKeyPressed(VK_CTRL)) {
                    plman.SetPlaylistSelectionSingle(p, idx, !plman.IsPlaylistItemSelected(p, idx));
                    plman.SetPlaylistFocusItem(p, idx);
                    this.virtualList.keyboardIndex = idx;
                    this.virtualList.selectionAnchor = idx;
                } else {
                    plman.ClearPlaylistSelection(p);
                    plman.SetPlaylistSelectionSingle(p, idx, true);
                    plman.SetPlaylistFocusItem(p, idx);
                    this.virtualList.keyboardIndex = idx;
                    this.virtualList.selectionAnchor = idx;
                }
            }
            const row = this.playlistStore.rows[idx];
            if (row?.handle && !fb.IsPlaying) {
                this.playlistStore.setHeaderMeta(row.handle);
                const dir = TitleFormatPipeline.dirPath ? TitleFormatPipeline.dirPath.EvalWithMetadb(row.handle) : '';
                if (dir) {
                    try { window.NotifyOthers('ArtFolder', dir); } catch (e) { Debug.log('onMouseLbtnDown.notifyArtFolderTrack', e); }
                }
                this.loadArtworkForHandle(row.handle, dir);
            }
        }
        this.requestRepaint();
    }

    onMouseLbtnUp(x, y) {
        if (this.#lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
        if (this.playlistsSection.draggingSB) {
            this.playlistsSection.draggingSB = false;
            return;
        }
        if (this.virtualList.draggingSB) {
            this.virtualList.draggingSB = false;
            this.#pendingRatingClick = null;
            return;
        }

        if (this.#pendingRatingClick) {
            const r = this.virtualList.hitTestRating(x, y, this.playlistStore, this.settings, this.layoutMetrics, this.textMeasurer, this.themeManager, this.playbackManager);
            if (r && r.idx === this.#pendingRatingClick.idx && r.idx < this.playlistStore.rows.length && this.playlistStore.rows[r.idx]?.handle) {
                if (fb.RunContextCommandWithMetadb(`Playback Statistics/Rating/${r.val}`, this.playlistStore.rows[r.idx].handle)) {
                    this.playlistStore.rows[r.idx].rating = r.val;
                    this.requestRepaint();
                }
            }
            this.#pendingRatingClick = null;
        }
    }

    onMouseLbtnDblclk(x, y) {
        if (this.#lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
        const lm = this.layoutMetrics;
        const r = this.virtualList.hitTestRating(x, y, this.playlistStore, this.settings, lm, this.textMeasurer, this.themeManager, this.playbackManager);
        if (r && r.idx < this.playlistStore.rows.length && this.playlistStore.rows[r.idx]?.handle) {
            const h = this.playlistStore.rows[r.idx].handle;
            const ok = fb.RunContextCommandWithMetadb('Playback Statistics/Rating/<not set>', h)
                    || fb.RunContextCommandWithMetadb('Playback Statistics/Rating/0', h);
            if (ok) this.playlistStore.rows[r.idx].rating = 0;
            this.#pendingRatingClick = null;
            this.requestRepaint();
            return;
        }

        if (y >= lm.headerTop && y < lm.headerTop + lm.headerH && x >= lm.viewX && x < lm.viewRight) {
            this.settings.headerCollapsed = !this.settings.headerCollapsed;
            this.sm.setNow(SettingsManager.PROPERTY_KEYS.HDR_COLLAPSED, this.settings.headerCollapsed);
            this.rebuildLayout();
            return;
        }

        const plHit = this.playlistsSection.hitTest(x, y, lm);
        if (plHit) {
            if (plHit.zone === 'row' && plHit.item) {
                const item = plHit.item;
                if (item.kind === 'internal' && item.plIndex >= 0 && item.plIndex < plman.PlaylistCount) {
                    plman.ActivePlaylist = item.plIndex;
                    if (plman.PlaylistItemCount(item.plIndex) > 0) {
                        plman.ExecutePlaylistDefaultAction(item.plIndex, 0);
                    }
                } else {
                    this.loadDiskPlaylist(item, 'openAndPlay');
                }
            }
            return;
        }

        if (lm.rowH <= 0 || y < lm.listTop || y >= lm.viewBottom || x < lm.viewX || x >= lm.viewRight) return;

        const p = plman.ActivePlaylist;
        const slot = Math.floor((y - lm.listTop + this.virtualList.scroll) / lm.rowH);
        const node = this.playlistStore.nodeFromSlot(slot);
        if (node && node.type === PlaylistStore.NODE_TYPE.BANNER && node.headerRef) {
            const arrowHitW = lm.viewX + Math.max(GdiUtils.scale(28), GdiUtils.scale(12) + this.virtualList.arrowSprites.width);
            if (x < arrowHitW) {
                this.playlistStore.toggleCollapse(node.headerRef, this.settings.showAlbumHeaders);
                this.rebuildLayout();
            } else if (p >= 0) {
                plman.ExecutePlaylistDefaultAction(p, node.headerRef.index);
            }
            return;
        }
        const idx = (node?.type === PlaylistStore.NODE_TYPE.TRACK) ? node.trackIdx : -1;
        if (p >= 0 && idx >= 0 && idx < this.playlistStore.rows.length) {
            plman.ExecutePlaylistDefaultAction(p, idx);
        }
    }

    onMouseMove(x, y, mask) {
        if (this.#lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;

        if (this.virtualList.draggingSB && mask !== undefined && !(mask & 1)) {
            this.virtualList.draggingSB = false;
            this.#pendingRatingClick = null;
        }

        const lm = this.layoutMetrics;
        if (this.virtualList.draggingSB) {
            const viewH = lm.listH;
            const totalH = this.playlistStore.flatNodes.length * lm.rowH;
            if (totalH > viewH && viewH > 0) {
                const tH = Math.max(GdiUtils.scale(20), Math.floor(viewH * viewH / totalH));
                const divisor = viewH - tH;
                if (divisor > 0) {
                    this.virtualList.scroll = this.virtualList.sbScroll + (y - this.virtualList.sbY) * (totalH - viewH) / divisor;
                    this.virtualList.clamp(this.playlistStore.flatNodes.length, lm.rowH, viewH);
                    this.requestRepaint();
                }
            }
            return;
        }

        if (this.playlistsSection.draggingSB) {
            if (mask !== undefined && !(mask & 1)) {
                this.playlistsSection.draggingSB = false;
            } else {
                const maxRow = Math.max(0, this.playlistsSection.items.length - lm.plVisibleRows);
                const thumbH = Math.max(GdiUtils.scale(16), Math.floor((lm.plDrawerH * lm.plVisibleRows) / Math.max(1, this.playlistsSection.items.length)));
                const div = Math.max(1, lm.plDrawerH - thumbH);
                this.playlistsSection.scrollRow = Math.round(this.playlistsSection.sbStartRow + ((y - this.playlistsSection.sbY) * maxRow) / div);
                this.playlistsSection.clampScroll(lm.plVisibleRows);
                this.requestRepaint();
                return;
            }
        }

        const plHit = this.playlistsSection.hitTest(x, y, lm);
        const nextZone = plHit ? plHit.zone : '';
        const nextRow = (plHit && plHit.zone === 'row') ? plHit.index : -1;
        if (nextZone !== this.playlistsSection.hoveredZone || nextRow !== this.playlistsSection.hoveredRowIdx) {
            this.playlistsSection.hoveredZone = nextZone;
            this.playlistsSection.hoveredRowIdx = nextRow;
            this.requestRepaint();
        }
        if (plHit) {
            this.#lastCursorX = x;
            this.#lastCursorY = y;
            if (this.virtualList.headerHovered) {
                this.virtualList.headerHovered = false;
                this.requestRepaint();
            }
            window.SetCursor((plHit.zone === 'row' || plHit.zone === 'filter' || plHit.zone === 'save' || plHit.zone === 'refresh' || plHit.zone === 'toggle') ? IDC_HAND : IDC_ARROW);
            return;
        }

        const hovered = (y >= lm.headerTop && y < lm.headerTop + lm.headerH && x >= lm.viewX && x < lm.viewRight);
        if (hovered !== this.virtualList.headerHovered) {
            this.virtualList.headerHovered = hovered;
            this.requestRepaint();
        }

        if (x !== this.#lastCursorX || y !== this.#lastCursorY) {
            this.#lastCursorX = x;
            this.#lastCursorY = y;
            this.#lastCursorHit = this.virtualList.hitTestRating(x, y, this.playlistStore, this.settings, lm, this.textMeasurer, this.themeManager, this.playbackManager);
        }
        window.SetCursor(this.#lastCursorHit || this.virtualList.headerHovered ? IDC_HAND : IDC_ARROW);
    }

    onMouseLeave() {
        this.virtualList.draggingSB = false;
        this.playlistsSection.draggingSB = false;
        this.#pendingRatingClick = null;
        this.#lastCursorX = -1;
        this.#lastCursorY = -1;
        this.#lastCursorHit = null;
        window.SetCursor(IDC_ARROW);
        let dirty = false;
        if (this.virtualList.headerHovered) {
            this.virtualList.headerHovered = false;
            dirty = true;
        }
        if (this.playlistsSection.hoveredZone || this.playlistsSection.hoveredRowIdx !== -1) {
            this.playlistsSection.hoveredZone = '';
            this.playlistsSection.hoveredRowIdx = -1;
            dirty = true;
        }
        if (dirty) this.requestRepaint();
    }

    onMouseWheel(s) {
        if (this.#lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return false;
        if (!Number.isFinite(s) || s === 0) return false;
        if (this.themeManager.activeSlider) {
            return this.#adjustActiveSlider(s > 0 ? 1 : -1);
        }
        if (this.settings.showPlaylistsSection && this.settings.playlistsExpanded &&
            this.layoutMetrics.plDrawerH > 0 &&
            this.#lastCursorX >= this.layoutMetrics.viewX && this.#lastCursorX < this.layoutMetrics.viewRight &&
            this.#lastCursorY >= this.layoutMetrics.plDrawerTop &&
            this.#lastCursorY < this.layoutMetrics.plDrawerTop + this.layoutMetrics.plDrawerH) {
            this.playlistsSection.scrollRow += (s > 0 ? -1 : 1);
            this.playlistsSection.clampScroll(this.layoutMetrics.plVisibleRows);
            this.requestRepaint();
            return true;
        }
        this.virtualList.scroll -= s * this.layoutMetrics.rowH * 3;
        this.virtualList.clamp(this.playlistStore.flatNodes.length, this.layoutMetrics.rowH, this.layoutMetrics.listH);
        this.requestRepaint();
        return true;
    }

    onKeyDown(k) {
        if (this.#lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return false;
        this.playlistStore.focusSticky = false;

        if (k === VK_ESCAPE) {
            if (this.dismissActiveSlider()) return true;
            this.virtualList.keyboardIndex = -1;
            this.virtualList.selectionAnchor = -1;
            const p = plman.ActivePlaylist;
            if (p >= 0) plman.ClearPlaylistSelection(p);
            try { window.NotifyOthers('OmniClearSelection', true); } catch {}
            this.requestRepaint();
            return true;
        }

        if (this.themeManager.activeSlider && !utils.IsKeyPressed(VK_CTRL) && !utils.IsKeyPressed(VK_ALT)) {
            if (k === VK_UP || k === VK_RIGHT) return this.#adjustActiveSlider(1);
            if (k === VK_DOWN || k === VK_LEFT) return this.#adjustActiveSlider(-1);
        }

        if (utils.IsKeyPressed(VK_CTRL) && utils.IsKeyPressed(VK_SHIFT) && !utils.IsKeyPressed(VK_ALT)) {
            if (k === 0x43)     { this.toggleCrtMode(); return true; }               // Ctrl+Shift+C
            if (k === VK_UP)    { this.cycleProcBezel(-1); return true; }            // Ctrl+Shift+Up
            if (k === VK_DOWN)  { this.cycleProcBezel(1); return true; }             // Ctrl+Shift+Down
            if (k === VK_LEFT)  { this.cycleProcBezelFrameColor(-1); return true; }  // Ctrl+Shift+Left
            if (k === VK_RIGHT) { this.cycleProcBezelFrameColor(1); return true; }   // Ctrl+Shift+Right
        }

        if (utils.IsKeyPressed(VK_CTRL) && k === 0x41) {
            const p = plman.ActivePlaylist;
            if (p >= 0) {
                plman.SetPlaylistSelection(p, Array.from({length: this.playlistStore.rows.length}, (_, i) => i), true);
                this.requestRepaint();
            }
            return true;
        }

        if (utils.IsKeyPressed(VK_CTRL) && k === 0x51) {
            const p = plman.ActivePlaylist;
            if (p >= 0) {
                const sel = plman.GetPlaylistSelectedItems(p);
                if (sel) {
                    try {
                        for (let i = 0; i < sel.Count; i++) if (sel[i]) plman.AddItemToPlaybackQueue(sel[i]);
                    } finally {
                        if (typeof sel.Dispose === 'function') { try { sel.Dispose(); } catch {} }
                    }
                }
                this.settings.showQueuePosition = true;
                this.sm.setNow('user.showQueuePosition', true);
                QueueManager.init(this.playlistStore);
                try { window.NotifyOthers('PlaybackQueueSync', true); } catch {}
                this.requestRepaint();
            }
            return true;
        }

        if (utils.IsKeyPressed(VK_CTRL) && !utils.IsKeyPressed(VK_SHIFT) && !utils.IsKeyPressed(VK_ALT)) {
            if (k === VK_UP)    { this.cycleBezel(-1); return true; }
            if (k === VK_DOWN)  { this.cycleBezel(1); return true; }
            if (k === VK_LEFT)  { this.cycleStyle(-1); return true; }
            if (k === VK_RIGHT) { this.cycleStyle(1); return true; }
        }

        if (!utils.IsKeyPressed(VK_CTRL) && utils.IsKeyPressed(VK_ALT) && !utils.IsKeyPressed(VK_SHIFT) && (k === VK_LEFT || k === VK_RIGHT)) {
            this.settings.playingTextColIdx = (this.settings.playingTextColIdx + (k === VK_RIGHT ? 1 : -1) + ThemeManager.PLAY_COLOURS.length) % ThemeManager.PLAY_COLOURS.length;
            this.sm.setNow('Shared.PlayingTextColIdx', this.settings.playingTextColIdx);
            this.sm.setNow('user.playingTextColIdx', this.settings.playingTextColIdx);
            try { window.NotifyOthers('PlayingTextCol', this.settings.playingTextColIdx); } catch {}
            this.showHUDNotification(`Text Col: ${ThemeManager.PLAY_COLOUR_NAMES[this.settings.playingTextColIdx]}`);
            return true;
        }

        if (!utils.IsKeyPressed(VK_CTRL) && utils.IsKeyPressed(VK_ALT) && !utils.IsKeyPressed(VK_SHIFT) && (k === VK_UP || k === VK_DOWN)) {
            this.cycleHighlight(k === VK_UP ? 1 : -1);
            return true;
        }

        const isDyn = this.settings.style === 1;
        if (isDyn && !utils.IsKeyPressed(VK_CTRL) && utils.IsKeyPressed(VK_ALT) && utils.IsKeyPressed(VK_SHIFT) && (k === VK_LEFT || k === VK_RIGHT)) {
            const dir = k === VK_RIGHT ? 1 : -1;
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

        if (isDyn && !utils.IsKeyPressed(VK_CTRL) && utils.IsKeyPressed(VK_ALT) && utils.IsKeyPressed(VK_SHIFT) && (k === VK_UP || k === VK_DOWN)) {
            const dir = k === VK_UP ? 1 : -1;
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

        const cur = this.virtualList.keyboardIndex >= 0 ? this.virtualList.keyboardIndex : 0;
        const total = this.playlistStore.rows.length;
        if (!total) return false;

        const p = plman.ActivePlaylist;
        if (p < 0) return false;

        const isNavKey = !utils.IsKeyPressed(VK_CTRL) && !utils.IsKeyPressed(VK_ALT) &&
            (k === VK_UP || k === VK_DOWN || k === VK_PAGE_UP || k === VK_PAGE_DOWN || k === VK_HOME || k === VK_END);
        if (isNavKey) {
            let delta = 0;
            if      (k === VK_UP)        delta = -1;
            else if (k === VK_DOWN)      delta = 1;
            else if (k === VK_PAGE_UP)   delta = -10;
            else if (k === VK_PAGE_DOWN) delta = 10;
            else if (k === VK_HOME)      delta = -Infinity;
            else if (k === VK_END)       delta = Infinity;

            const next = this.virtualList.stepVisibleTrack(cur, delta, this.playlistStore);
            if (next < 0) return true;

            if (utils.IsKeyPressed(VK_SHIFT)) {
                const anchor = this.virtualList.selectionAnchor >= 0 ? this.virtualList.selectionAnchor : cur;
                const lo = Math.min(anchor, next), hi = Math.max(anchor, next);
                plman.ClearPlaylistSelection(p);
                plman.SetPlaylistSelection(p, Array.from({length: hi - lo + 1}, (_, i) => lo + i), true);
                plman.SetPlaylistFocusItem(p, next);
                this.virtualList.keyboardIndex = next;
                this.virtualList.ensureVisibleTrack(next, this.playlistStore, this.layoutMetrics);
                this.requestRepaint();
                return true;
            }

            plman.ClearPlaylistSelection(p);
            plman.SetPlaylistSelectionSingle(p, next, true);
            plman.SetPlaylistFocusItem(p, next);
            this.virtualList.keyboardIndex = next;
            this.virtualList.selectionAnchor = next;
            this.virtualList.ensureVisibleTrack(next, this.playlistStore, this.layoutMetrics);
            this.requestRepaint();
            return true;
        }

        if (k === VK_RETURN && cur >= 0) { plman.ExecutePlaylistDefaultAction(p, cur); return true; }
        if (k === VK_DELETE) {
            let locked = false;
            try {
                if (typeof plman.IsAutoPlaylist === 'function' && plman.IsAutoPlaylist(p)) locked = true;
                else if (typeof plman.GetPlaylistLockedActions === 'function') {
                    const actions = plman.GetPlaylistLockedActions(p);
                    locked = Array.isArray(actions) && actions.includes('RemoveItems');
                } else if (typeof plman.IsPlaylistLocked === 'function') {
                    locked = plman.IsPlaylistLocked(p);
                }
            } catch {}
            if (!locked) {
                plman.UndoBackup(p);
                plman.RemovePlaylistSelection(p);
            }
            return true;
        }
        return false;
    }

    onFocus(focused) {
        if (this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) return;
        if (!focused) {
            this.virtualList.keyboardIndex = -1;
        } else {
            this.virtualList.restoreSelection(this.playlistStore);
            this.playlistsSection.resumeWatchIfNeeded();
        }
        this.requestRepaint();
    }

    // ========================================================================================
    // PLAYBACK & PLAYLIST CALLBACKS
    // ========================================================================================
    onPlaybackStarting(cmd, isPaused) {
        this.playbackManager.isPaused = Boolean(isPaused);
        this.virtualList.keyboardIndex = -1;
        this.virtualList.selectionAnchor = -1;
        const p = plman.ActivePlaylist;
        if (p >= 0) plman.ClearPlaylistSelection(p);
        this.requestRepaint();
    }

    onPlaybackNewTrack(metadb) {
        this.playbackManager.isPaused = fb.IsPaused;
        this.virtualList.keyboardIndex = -1;
        this.virtualList.selectionAnchor = -1;
        const p = plman.ActivePlaylist;
        if (p >= 0) plman.ClearPlaylistSelection(p);
        this.playbackManager.updateState(this.playlistStore, this.settings, h => this.loadArtworkForHandle(h), () => this.rebuildLayout());
        if (this.playlistStore.playingIndex >= 0 && this.settings.followPlaying) {
            this.virtualList.ensureVisibleTrack(this.playlistStore.playingIndex, this.playlistStore, this.layoutMetrics);
        }
        this.playbackManager.startTimers(this.settings, () => this.onFlashTick(), () => this.onClockTick());
		this.refreshPlaylistsSection(false);
        this.requestRepaint();
    }

    onPlaybackStop(reason) {
        this.playbackManager.isPaused = false;
        this.playbackManager.stopTimers(true);
        this.playlistStore.playingIndex = -1;
        if (reason !== 2) {
            this.restoreLastAlbum();
            this.markDataDirty(20);
            this.refreshPlaylistsSection(false);
        }
        this.requestRepaint();
    }

    onPlaybackPause(s) {
        this.playbackManager.isPaused = Boolean(s);
        if (this.playbackManager.isPaused) {
            this.playbackManager.stopTimers(false);
        } else {
            this.playbackManager.startTimers(this.settings, () => this.onFlashTick(), () => this.onClockTick());
        }
        this.requestRepaint();
    }

    onPlaybackSeek() {
        this.playbackManager.refreshTime(this.settings.disableTimer);
        this.requestRepaint();
    }

    onPlaylistSwitch() {
        this.playlistStore.focusSticky = false;
        if (this.settings.collapseOnPlaylistSwitch && this.settings.showAlbumHeaders) {
            this.playlistStore.collapsedAlbums.clear();
            try { window.SetProperty('PL.CollapsedAlbums', '[]'); } catch (e) { Debug.log('onPlaylistSwitch.persistCollapse', e); }
        }
        this.virtualList.scroll = 0;
        this.markDataDirty();
        this.refreshPlaylistsSection(false);
    }

    onPlaybackQueueChanged() {
        if (this.settings.showQueuePosition) {
            QueueManager.init(this.playlistStore);
            this.requestRepaint();
        }
    }

    onSelectionChanged(fromBackgroundFocus = false) {
        if (this.#lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
        if (fb.IsPlaying) return;

        let sel = null;
        try {
            if (fromBackgroundFocus && typeof fb.GetFocusItem === 'function') {
                sel = fb.GetFocusItem();
            }
            if (!sel || !sel.Path) sel = fb.GetSelection();
        } catch { sel = null; }
        if (!sel || !sel.Path) return;

        let dir = '';
        try {
            if (TitleFormatPipeline.dirPath) dir = TitleFormatPipeline.dirPath.EvalWithMetadb(sel) || '';
        } catch {}
        if (!dir && sel.Path) {
            const lS = Math.max(sel.Path.lastIndexOf('\\'), sel.Path.lastIndexOf('/'));
            if (lS > 0) dir = sel.Path.substring(0, lS);
        }

        this.playlistStore.setHeaderMeta(sel);
        if (dir) {
            this.loadArtworkForHandle(sel, dir);
        }

        const indices = this.playlistStore.rowByPath.get(sel.RawPath);
        if (indices && indices.length > 0) {
            const pSel = plman.ActivePlaylist;
            if (pSel >= 0 && indices.some(i => plman.IsPlaylistItemSelected(pSel, i))) return;

            let hit = indices[0];
            if (typeof sel.SubSong === 'number') {
                for (const i of indices) {
                    if (this.playlistStore.rows[i]?.handle?.SubSong === sel.SubSong) {
                        hit = i;
                        break;
                    }
                }
            }
            this.playlistStore.focusPlayingIndex = hit;
            this.virtualList.keyboardIndex = hit;
            this.virtualList.selectionAnchor = hit;
            if (pSel >= 0) {
                plman.ClearPlaylistSelection(pSel);
                plman.SetPlaylistSelectionSingle(pSel, hit, true);
                plman.SetPlaylistFocusItem(pSel, hit);
            }
            this.virtualList.ensureFocusVisible(hit, this.playlistStore, this.layoutMetrics);
            this.requestRepaint();
        } else if (!fromBackgroundFocus && this.settings.autoLoadLibrarySelection && fb.IsLibraryEnabled()) {
            if (dir) {
                const focusIdx = this.playlistStore.loadFolderIntoPlaylist(dir, sel);
                this.virtualList.scroll = 0;
                this.markDataDirty(20);
                if (focusIdx >= 0) {
                    this.playlistStore.focusPlayingIndex = focusIdx;
                }
            }
        }
    }

    onLibraryItemsChanged(handleList, fromhook) {
        if (fromhook) return;
        this.playlistStore.invalidateLibDirCache();
        this.markDataDirty(100);
    }

    onMetadbChanged(handles, fromhook) {
        this.playlistStore.invalidateMetaCache();
        if (fromhook) {
            if (handles && (this.settings.showPlaycount || this.settings.showRating)) {
                let anyHit = false;
                for (let i = 0; i < handles.Count; i++) {
                    const rp = handles[i].RawPath;
                    const indices = this.playlistStore.rowByPath.get(rp);
                    if (indices) {
                        for (const idx of indices) {
                            const row = this.playlistStore.rows[idx];
                            if (row?.handle) {
                                try {
                                    const raw = TitleFormatPipeline.compoundPlaylist ? TitleFormatPipeline.compoundPlaylist.EvalWithMetadb(row.handle) : '';
                                    const f = raw.split('\x01');
                                    row.playcount = f[11] === '?' ? '0' : (f[11] || '0');
                                    row.rating = parseInt(f[12], 10) || 0;
                                    anyHit = true;
                                } catch (e) {
                                    Debug.log('onMetadbChanged.evalTrack', e);
                                }
                            }
                        }
                    }
                }
                if (anyHit) this.requestRepaint();
            }
            return;
        }
        this.markDataDirty(40);
    }

    onGetAlbumArtDone(m, id, img, imagePath) {
        let validImg = img;
        if (validImg && (validImg.Width <= 0 || validImg.Height <= 0)) {
            if (typeof validImg.Dispose === 'function') { try { validImg.Dispose(); } catch {} }
            validImg = null;
        }

        if (this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) {
            if (validImg && typeof validImg.Dispose === 'function') try { validImg.Dispose(); } catch {}
            return;
        }
        if (!this.#expectedAsyncToken || this.#expectedAsyncToken !== this.#artSearchToken ||
            (this.#expectedAsyncRawPath && m?.RawPath && m.RawPath !== this.#expectedAsyncRawPath)) {
            if (validImg && typeof validImg.Dispose === 'function') try { validImg.Dispose(); } catch {}
            return;
        }

        this.#expectedAsyncToken = 0;
        this.#expectedAsyncRawPath = '';
        let artDir = this.compositor.lastFolderPath;
        if (m && TitleFormatPipeline.dirPath) {
            try { artDir = TitleFormatPipeline.dirPath.EvalWithMetadb(m) || artDir; } catch (e) { Debug.log('onGetAlbumArtDone.evalDir', e); }
        }

        const artKey = (this.compositor.pendingArtKey && this.compositor.pendingArtKey.token === this.#artSearchToken)
            ? this.compositor.pendingArtKey.key
            : (m ? this.scanner.getIdentityKey(m, artDir, TitleFormatPipeline.album, TitleFormatPipeline.discNum) : '');
        this.compositor.pendingArtKey = { token: 0, key: '', rawPath: '' };

        if (validImg) {
            this.compositor.setArtwork(validImg, artDir, imagePath || '', artKey);
            if (artKey) {
                if (imagePath && this.scanner.isImageFilePath(imagePath)) {
                    this.scanner.setCachedArtPath(artKey, imagePath);
                } else {
                    this.scanner.setCachedArtPath(artKey, { embedded: true });
                }
            }

            if (this.themeManager.needsColours(this.settings)) {
                this.compositor.extractColours(validImg, imagePath || m?.RawPath || '');
                this.themeManager.updateDynamicPalette(this.settings, this.compositor);
            }
            this.compositor.buildHeaderArt(this.layoutMetrics.headerH, this.settings.headerCollapsed, this.settings.showArt, this.themeManager.isTerminalTech);
            this.rebuildLayout();
        } else {
            if (artKey) {
                this.scanner.setCachedArtPath(artKey, { isNone: true });
            }
            this.compositor.clearArtwork(artDir, artKey);
            this.themeManager.updateDynamicPalette(this.settings, this.compositor);
            this.compositor.buildHeaderArt(this.layoutMetrics.headerH, this.settings.headerCollapsed, this.settings.showArt, this.themeManager.isTerminalTech);
            this.rebuildLayout();
        }
    }

    onLoadImageDone(cookie, image) {
        if (this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) {
            if (image && typeof image.Dispose === 'function') try { image.Dispose(); } catch {}
            return;
        }
        if (!this.#imgLoader.onLoadImageDone(cookie, image)) {
            if (image && typeof image.Dispose === 'function') try { image.Dispose(); } catch {}
        }
    }

    onNotifyData(name, info) {
        if (name === 'OmniClearSelection') {
            this.virtualList.keyboardIndex = -1;
            this.virtualList.selectionAnchor = -1;
            const p = plman.ActivePlaylist;
            if (p >= 0) plman.ClearPlaylistSelection(p);
            this.requestRepaint();
            return;
        }

        if (name === 'OmniThemeSync' && info) {
            let syncInfo = null;
            try { syncInfo = JSON.parse(JSON.stringify(info)); } catch { syncInfo = null; }
            if (!syncInfo || typeof syncInfo !== 'object') return;

            let changed = false;
            let crtChanged = false;
            let crtLayoutChanged = false;
            let crtPaletteChanged = false;
            let procChanged = false;
            let procLayoutChanged = false;

            if (this.settings.syncStyle) {
                if (syncInfo.style !== undefined) {
                    const v = GdiUtils.clamp(syncInfo.style, 0, ThemeManager.STYLES.length - 1);
                    if (v !== this.settings.style) { this.settings.style = v; this.sm.setNow(SettingsManager.PROPERTY_KEYS.STYLE, v); changed = true; }
                }
                if (syncInfo.layout !== undefined) {
                    const l = GdiUtils.clamp(syncInfo.layout, 0, ThemeManager.LAYOUTS.length - 1);
                    if (l !== this.settings.layout) { this.settings.layout = l; this.sm.setNow(SettingsManager.PROPERTY_KEYS.LAYOUT, l); changed = true; }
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
                        changed = true;
                    }
                }
                if (syncInfo.playingTextColIdx !== undefined) {
                    const v = GdiUtils.clamp(syncInfo.playingTextColIdx, 0, ThemeManager.PLAY_COLOURS.length - 1);
                    if (v !== this.settings.playingTextColIdx) {
                        this.settings.playingTextColIdx = v;
                        this.sm.setNow('Shared.PlayingTextColIdx', this.settings.playingTextColIdx);
                        this.sm.setNow('user.playingTextColIdx', this.settings.playingTextColIdx);
                        changed = true;
                    }
                }
                if (syncInfo.domHlIdx !== undefined) {
                    const v = GdiUtils.clamp(syncInfo.domHlIdx, 0, 9);
                    if (v !== this.settings.domHlIdx) { this.settings.domHlIdx = v; this.sm.setNow(SettingsManager.PROPERTY_KEYS.DOM_HL, v); changed = true; }
                }
                if (syncInfo.domBgIdx !== undefined) {
                    const v = GdiUtils.clamp(syncInfo.domBgIdx, 0, 9);
                    if (v !== this.settings.domBgIdx) { this.settings.domBgIdx = v; this.sm.setNow(SettingsManager.PROPERTY_KEYS.DOM_BG, v); changed = true; }
                }
                if (syncInfo.domStripeIdx !== undefined) {
                    const v = GdiUtils.clamp(syncInfo.domStripeIdx, 0, 9);
                    if (v !== this.settings.domStripeIdx) { this.settings.domStripeIdx = v; this.sm.setNow(SettingsManager.PROPERTY_KEYS.DOM_STRIPE, v); changed = true; }
                }
                if (syncInfo.useCustomHighlightColor !== undefined && Boolean(syncInfo.useCustomHighlightColor) !== this.settings.useCustomHighlightColor) {
                    this.settings.useCustomHighlightColor = Boolean(syncInfo.useCustomHighlightColor);
                    this.sm.setNow('user.useCustomHighlightColor', this.settings.useCustomHighlightColor);
                    changed = true;
                }
                if (syncInfo.customHighlightColor && (syncInfo.customHighlightColor >>> 0) !== (this.settings.customHighlightColor >>> 0)) {
                    this.settings.customHighlightColor = syncInfo.customHighlightColor >>> 0;
                    this.sm.setNow('user.customHighlightColor', this.settings.customHighlightColor);
                    changed = true;
                }
            }
            if (changed || crtChanged || procChanged) {
                if (changed) {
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
                        if (fb.IsPlaying) this.loadArtworkForHandle(fb.GetNowPlaying());
                        else this.restoreLastAlbum();
                    }
                }
                if (procChanged) this.procBezel.invalidate();
                if (crtChanged || procLayoutChanged) this.crtEngine.invalidate();
                if (changed || crtPaletteChanged) {
                    this.themeManager.updateDynamicPalette(this.settings, this.compositor);
                    this.compositor.invalidateComposite();
                    this.applyStyle();
                } else if (crtLayoutChanged || procLayoutChanged) {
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
        } else if (name === 'PlaybackQueueSync') {
            if (this.settings.showQueuePosition) {
                QueueManager.init(this.playlistStore);
                this.requestRepaint();
            }
        } else if (name === 'ArtFolder') {
            if (typeof info === 'string' && info && !fb.IsPlaying) {
                const folderPath = String(info);
                let handle = null, hit = -1;
                for (let idx = 0; idx < this.playlistStore.rows.length; idx++) {
                    const h = this.playlistStore.rows[idx].handle;
                    if (h && DiscoveryScanner.isHandleInFolder(h, folderPath)) {
                        handle = h; hit = idx; break;
                    }
                }

                if (hit >= 0) {
                    this.playlistStore.pendingFocusFolder = '';
                    this.playlistStore.pendingFocusRawPath = '';
                    this.playlistStore.pendingFocusSubSong = -1;
                    this.playlistStore.focusPlayingIndex = hit;
                    this.playlistStore.focusSticky = true;
                    this.virtualList.ensureFocusVisible(hit, this.playlistStore, this.layoutMetrics);
                    if (handle) {
                        this.playlistStore.setHeaderMeta(handle);
                        this.loadArtworkForHandle(handle, folderPath);
                    }
                } else if (this.settings.autoLoadLibrarySelection && fb.IsLibraryEnabled()) {
                    try {
                        this.playlistStore.pendingFocusFolder = folderPath;
                        this.playlistStore.loadFolderIntoPlaylist(folderPath, null);
                        this.virtualList.scroll = 0;
                        this.markDataDirty();
                    } catch (e) {
                        Debug.log('PlaylistOmniController.ArtFolder.loadFolderIntoPlaylist', e);
                    }
                } else {
                    this.playlistStore.scheduleFolderResolve(folderPath, (h, folder) => {
                        this.loadArtworkForHandle(h, folder);
                    });
                    this.loadArtworkForFolder(folderPath);
                }
            }
            this.requestRepaint();
        }
    }

    dispose() {
        if (this.#lifecycle === PlaylistOmniController.LIFECYCLE.SHUTDOWN) return;
        this.#lifecycle = PlaylistOmniController.LIFECYCLE.SHUTDOWN;
        this.#artSearchToken++;
        this.#expectedAsyncToken = 0;
        this.#expectedAsyncRawPath = '';
        this.#pendingRatingClick = null;
        this.#imgLoader.clear();
        this.#pendingPlaylistLoads.clear();

        if (this.#initTimer)        { window.ClearTimeout(this.#initTimer);        this.#initTimer = null; }
        if (this.#repaintTimer)     { window.ClearTimeout(this.#repaintTimer);     this.#repaintTimer = null; }
        if (this.#dataRebuildTimer) { window.ClearTimeout(this.#dataRebuildTimer); this.#dataRebuildTimer = null; }
        if (this.#artLoadTimer)     { window.ClearTimeout(this.#artLoadTimer);     this.#artLoadTimer = null; }
        if (this.#hudNotifyTimer)   { window.ClearTimeout(this.#hudNotifyTimer);   this.#hudNotifyTimer = null; }

        this.playbackManager.dispose();
        this.crtEngine.dispose();
        this.procBezel.dispose();
        this.bezelEngine.dispose();
        this.virtualList.dispose();
		this.playlistsSection.dispose();
        this.compositor.dispose();
        this.fontRegistry.dispose();
        this.textMeasurer.dispose();
        this.playlistStore.dispose();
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
const app = new PlaylistOmniController();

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

function on_mouse_lbtn_up(x, y) {
    app.onMouseLbtnUp(x, y);
}

function on_mouse_lbtn_dblclk(x, y) {
    app.onMouseLbtnDblclk(x, y);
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

function on_mouse_rbtn_up(x, y, mask) {
    if (mask & 4) return false;
    return app.contextMenu.show(x, y);
}

function on_key_down(vkey) {
    return app.onKeyDown(vkey);
}

function on_focus(focused) {
    app.onFocus(focused);
}

function _isPlaylistAddLocked(pl) {
    if (pl < 0) return false;
    try {
        if (typeof plman.IsAutoPlaylist === 'function' && plman.IsAutoPlaylist(pl)) return true;
        if (typeof plman.GetPlaylistLockedActions === 'function') {
            const actions = plman.GetPlaylistLockedActions(pl);
            return Array.isArray(actions) && actions.includes('AddItems');
        } else if (typeof plman.IsPlaylistLocked === 'function' && plman.IsPlaylistLocked(pl)) {
            return true;
        }
    } catch {}
    return false;
}

function _pickDropEffect(okEffects) {
    if (okEffects & 1) return 1; // DROPEFFECT_COPY
    if (okEffects & 2) return 2; // DROPEFFECT_MOVE
    if (okEffects & 4) return 4; // DROPEFFECT_LINK
    return 0;
}

function on_drag_enter(action, x, y, mask) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return false;
    const pl = plman.ActivePlaylist;
    if (_isPlaylistAddLocked(pl)) {
        action.Effect = 0;
        app.dragDrop.active = false;
        app.dragDrop.insertIdx = -1;
        return true;
    }
    const effect = _pickDropEffect(action.Effect);
    if (effect === 0) {
        action.Effect = 0;
        app.dragDrop.active = false;
        app.dragDrop.insertIdx = -1;
        return true;
    }
    app.dragDrop.active = true;
    app.dragDrop.insertIdx = app.dragDrop.getInsertIdx(y, app.layoutMetrics, app.virtualList, app.playlistStore);
    action.Effect = effect;
    app.requestRepaint();
    return true;
}

function on_drag_leave() {
    app.dragDrop.active = false;
    app.dragDrop.insertIdx = -1;
    app.requestRepaint();
    return true;
}

function on_drag_over(action, x, y, mask) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return false;
    const pl = plman.ActivePlaylist;
    if (_isPlaylistAddLocked(pl)) {
        action.Effect = 0;
        app.dragDrop.active = false;
        app.dragDrop.insertIdx = -1;
        return true;
    }
    const effect = _pickDropEffect(action.Effect);
    if (effect === 0) {
        action.Effect = 0;
        app.dragDrop.active = false;
        app.dragDrop.insertIdx = -1;
        return true;
    }
    const lm = app.layoutMetrics;
    app.dragDrop.insertIdx = app.dragDrop.getInsertIdx(y, lm, app.virtualList, app.playlistStore);
    if (y < lm.listTop + GdiUtils.scale(40) && app.virtualList.scroll > 0) {
        app.virtualList.scroll -= lm.rowH;
        app.virtualList.clamp(app.playlistStore.flatNodes.length, lm.rowH, lm.listH);
    } else if (y > lm.viewBottom - GdiUtils.scale(40)) {
        app.virtualList.scroll += lm.rowH;
        app.virtualList.clamp(app.playlistStore.flatNodes.length, lm.rowH, lm.listH);
    }
    action.Effect = effect;
    app.requestRepaint();
    return true;
}

function on_drag_drop(action, x, y, mask) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return false;
    let pl = plman.ActivePlaylist;
    if (_isPlaylistAddLocked(pl)) {
        action.Effect = 0;
        app.dragDrop.active = false;
        app.dragDrop.insertIdx = -1;
        return false;
    }
    const effect = _pickDropEffect(action.Effect);
    if (effect === 0) {
        action.Effect = 0;
        app.dragDrop.active = false;
        app.dragDrop.insertIdx = -1;
        return false;
    }
    action.Effect = effect;
    if (pl < 0) {
        pl = plman.CreatePlaylist(0, 'Playlist');
        plman.ActivePlaylist = pl;
    }
    action.Playlist = pl;
    action.Base = app.dragDrop.getInsertIdx(y, app.layoutMetrics, app.virtualList, app.playlistStore);
    action.ToSelect = true;
    app.dragDrop.active = false;
    app.dragDrop.insertIdx = -1;
    app.markDataDirty(20);
    return true;
}

function on_playback_starting(cmd, isPaused) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.onPlaybackStarting(cmd, isPaused);
}

function on_playback_new_track(metadb) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.onPlaybackNewTrack(metadb);
}

function on_playback_stop(reason) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.onPlaybackStop(reason);
}

function on_playback_pause(status) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.onPlaybackPause(status);
}

function on_playback_seek() {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.onPlaybackSeek();
}

function on_playlist_switch() {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.onPlaylistSwitch();
}

function on_playlist_items_added(p) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    if (p === plman.ActivePlaylist) {
        app.playlistStore.focusSticky = false;
        app.markDataDirty(20);
    }
    app.refreshPlaylistsSection(false);
}

function on_playlist_items_removed(p) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    if (p === plman.ActivePlaylist) app.markDataDirty(10);
    app.refreshPlaylistsSection(false);
}

function on_playlist_items_reordered(p) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    if (p === plman.ActivePlaylist) app.markDataDirty(10);
    app.refreshPlaylistsSection(false);
}

function on_playlists_changed() {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.refreshPlaylistsSection(false);
    app.markDataDirty(20);
}

function on_locations_added(task_id, handle_list) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.onLocationsAdded(task_id, handle_list);
}

function on_playlist_items_selection_change() {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.virtualList.restoreSelection(app.playlistStore);
    app.requestRepaint();
}

function on_item_focus_change(playlistIndex, from, to) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    if (playlistIndex === plman.ActivePlaylist) {
        app.virtualList.keyboardIndex = to;
        if (!fb.IsPlaying && to >= 0) {
            app.onSelectionChanged(true);
        }
        app.requestRepaint();
    }
}

function on_playback_queue_changed() {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.onPlaybackQueueChanged();
}

function on_library_items_added(handleList) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.onLibraryItemsChanged(handleList, false);
}

function on_library_items_removed(handleList) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.onLibraryItemsChanged(handleList, false);
}

function on_library_items_changed(handleList, fromhook) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.onLibraryItemsChanged(handleList, fromhook);
}

function on_metadb_changed(handles, fromhook) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.onMetadbChanged(handles, fromhook);
}

function on_colours_changed() {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.applyStyle();
    app.requestRepaint();
}

function on_font_changed() {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    GdiUtils.refreshDpi();
    app.fontRegistry.clear(true);
    app.virtualList.ratingSprites.dispose();
    app.virtualList.arrowSprites.dispose();
    app.applyStyle();
}

function on_get_album_art_done(metadb, artId, image, imagePath) {
    app.onGetAlbumArtDone(metadb, artId, image, imagePath);
}

function on_load_image_done(cookie, image, image_path) {
    app.onLoadImageDone(cookie, image);
}

function on_selection_changed() {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.onSelectionChanged(false);
}

function on_notify_data(name, info) {
    if (app.lifecycle !== PlaylistOmniController.LIFECYCLE.LIVE) return;
    app.onNotifyData(name, info);
}

function on_script_unload() {
    if (app && typeof app.dispose === 'function') {
        app.dispose();
    }
}

// Initialize Application Engine
app.init();