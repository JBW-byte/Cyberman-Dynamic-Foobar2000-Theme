'use strict';
		   // ============== AUTHOR L.E.D. ============== \\
		  // ==-== Panel Artwork and Trackinfo v5.6 ==-== \\
         // === Staged Resize + CRT Mode + Proc Bezels == \\

  // ===================*** Foobar2000 64bit ***================== \\
 // ======= For Spider Monkey Panel 64bit, author: marc2003 ======= \\
// === SMP 64bit script samples StackBlur+Panel, author:marc2003 === \\

/* 
 * Custom License for foobar2000 Themes
 * Copyright (c) 2026 [L.E.D.]
 * Allowed: Non-commercial use and modification.
 * Prohibited: Paid products/themes, subscriptions, or cloud-bundled services.
 * See License.txt.
 */

window.DefineScript('SMP 64bit PanelArt', { 
    author: 'L.E.D.', 
    version: '5.6',
    features: { grab_focus: true } 
});

if ('DrawMode' in window) window.DrawMode = 0; // 0 = GDI+, 1 = Direct2D
window.DlgCode = 0x0004; // DLGC_WANTALLKEYS: Captures arrow keys and modifier shortcuts

// ============================================================================================
// 1. HELPERS, MENU BUILDER, ASYNC LOADER & SETTINGS SCHEMA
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
        if (typeof utils.CheckFont === 'function' && !utils.CheckFont(clean)) {
            return null;
        }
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
        } catch {
            return null;
        }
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

    addItem(label, callback, opts = {}) {
        const id = this.#state.nextId++;
        let flags = opts.disabled ? 0x0001 : 0;

        // Normal checked items use a checkbox tick.
        if (opts.checked) flags |= 0x0008;

        this.#menu.AppendMenuItem(
            flags,
            id,
            GdiUtils.escapeMenuLabel(label)
        );

        // Radio options use the menu's radio-check mechanism.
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

class SettingsSchema {
    static VALID_FLOATS = ['left', 'right', 'top', 'bottom', 'stretch'];

    static FIELDS = [
        { key: 'albumArtEnabled',     prop: 'PA.AlbumArtEnabled',     type: 'bool',  def: false },
        { key: 'albumArtFloat',       prop: 'PA.AlbumArtFloat',       type: 'enum',  def: 'left', values: ['left', 'right', 'top', 'bottom', 'stretch'] },
        { key: 'albumArtPadding',     prop: 'PA.AlbumArtPadding',     type: 'int',   def: 0,      min: 0,  max: 100 },
        { key: 'padLeft',             prop: 'PA.PadLeft',             type: 'int',   def: 10,     min: 0,  max: 100 },
        { key: 'padRight',            prop: 'PA.PadRight',            type: 'int',   def: 10,     min: 0,  max: 100 },
        { key: 'padTop',              prop: 'PA.PadTop',              type: 'int',   def: 10,     min: 0,  max: 100 },
        { key: 'padBottom',           prop: 'PA.PadBottom',           type: 'int',   def: 10,     min: 0,  max: 100 },
        { key: 'borderSize',          prop: 'PA.BorderSize',          type: 'int',   def: 10,     min: 0,  max: 50 },
        { key: 'borderColor',         prop: 'PA.BorderColor',         type: 'color', def: GdiUtils.RGB(32, 32, 32) },
        { key: 'customFolderDepth',   prop: 'PA.CustomFolderDepth',   type: 'int',   def: 2,      min: 1,  max: 4 },

        { key: 'backgroundEnabled',   prop: 'PA.BackgroundEnabled',   type: 'bool',  def: true },
        { key: 'blurEnabled',         prop: 'PA.BlurEnabled',         type: 'bool',  def: true },
        { key: 'blurRadius',          prop: 'PA.BlurRadius',          type: 'int',   def: 240,    min: 0,  max: 254 },
        { key: 'darkenValue',         prop: 'PA.DarkenValue',         type: 'int',   def: 10,     min: 0,  max: 50 },
        { key: 'customBgColor',       prop: 'PA.CustomBgColor',       type: 'color', def: GdiUtils.RGB(25, 25, 25), legacyProp: 'PA.CustomBackgroundColor' },
        { key: 'bgUseUIColor',        prop: 'PA.BgUseUIColor',        type: 'bool',  def: false },

        { key: 'showReflection',      prop: 'PA.ShowReflection',      type: 'bool',  def: true },
        { key: 'opReflection',        prop: 'PA.OpReflection',        type: 'int',   def: 25,     min: 0,  max: 255 },
        { key: 'showGlow',            prop: 'PA.ShowGlow',            type: 'bool',  def: false },
        { key: 'opGlow',              prop: 'PA.OpGlow',              type: 'int',   def: 80,     min: 0,  max: 255 },
        { key: 'showScanlines',       prop: 'PA.ShowScanlines',       type: 'bool',  def: false },
        { key: 'opScanlines',         prop: 'PA.OpScanlines',         type: 'int',   def: 100,    min: 0,  max: 255 },
        { key: 'showPhosphor',        prop: 'PA.ShowPhosphor',        type: 'bool',  def: true },
        { key: 'opPhosphor',          prop: 'PA.OpPhosphor',          type: 'int',   def: 20,     min: 0,  max: 255 },
        { key: 'phosphorTheme',       prop: 'PA.PhosphorTheme',       type: 'int',   def: 8,      min: 0,  max: 10 },
        { key: 'customPhosphorColor', prop: 'PA.CustomPhosphorColor', type: 'color', def: 0xFFFFFFFF, resetAll: true },
        { key: 'overlayAllOff',       prop: 'PA.OverlayAllOff',       type: 'bool',  def: false },

        { key: 'crtMode',             prop: 'PA.CrtMode',             type: 'bool',  def: false },
        { key: 'crtPhosphor',         prop: 'PA.CrtPhosphor',         type: 'int',   def: 0,      min: 0,  max: 3 },
        { key: 'crtScanlines',        prop: 'PA.CrtScanlines',        type: 'bool',  def: true },
        { key: 'crtScanlineLevel',    prop: 'PA.CrtScanlineLevel',    type: 'int',   def: 0,      min: 0,  max: 2 },
        { key: 'crtMaskType',         prop: 'PA.CrtMaskType',         type: 'int',   def: 0,      min: 0,  max: 3 },
        { key: 'crtBezel',            prop: 'PA.CrtBezel',            type: 'int',   def: 2,      min: 0,  max: 4 },
        { key: 'crtBezelSize',        prop: 'PA.CrtBezelSize',        type: 'int',   def: 10,     min: 4,  max: 40 },
        { key: 'crtCurvature',        prop: 'PA.CrtCurvature',        type: 'int',   def: 30,     min: 0,  max: 100 },
        { key: 'crtVignette',         prop: 'PA.CrtVignette',         type: 'int',   def: 1,      min: 0,  max: 5 },
        { key: 'crtGlare',            prop: 'PA.CrtGlare',            type: 'bool',  def: false },
        { key: 'crtGlow',             prop: 'PA.CrtGlow',             type: 'bool',  def: true },
        { key: 'crtGlowLevel',        prop: 'PA.CrtGlowLevel',        type: 'int',   def: 35,     min: 0,  max: 100 },

        { key: 'procBezelMode',       prop: 'PA.ProcBezelMode',       type: 'int',   def: 0,      min: 0,  max: 19 },
        { key: 'procBezelSize',       prop: 'PA.ProcBezelSize',       type: 'int',   def: 14,     min: 4,  max: 40 },
        { key: 'procBezelColor',      prop: 'PA.ProcBezelColor',      type: 'color', def: GdiUtils.RGB(212, 175, 55), resetAll: true },
        { key: 'procBezelColorMode',  prop: 'PA.ProcBezelColorMode',  type: 'int',   def: 0,      min: 0,  max: 10 },
        { key: 'procBezelFrameColor', prop: 'PA.ProcBezelFrameColor', type: 'color', def: GdiUtils.RGB(64, 68, 76),   resetAll: true },
        { key: 'procBezelAccentSync', prop: 'PA.ProcBezelAccentSync', type: 'bool',  def: false },
        { key: 'procBezelUniform',    prop: 'PA.ProcBezelUniform',    type: 'bool',  def: false },

        { key: 'layoutAlignV',        prop: 'PA.LayoutAlignV',        type: 'int',   def: 0,      min: 0,  max: 2, legacyProp: 'PA.LayoutAlign' },
        { key: 'layoutAlignH',        prop: 'PA.LayoutAlignH',        type: 'int',   def: 1,      min: 0,  max: 2 },
        { key: 'textShadowEnabled',   prop: 'PA.TextShadowEnabled',   type: 'bool',  def: true },
        { key: 'extraInfoEnabled',    prop: 'PA.ExtraInfoEnabled',    type: 'bool',  def: true },
        { key: 'glitchEnabled',       prop: 'PA.GlitchEnabled',       type: 'bool',  def: true },

        { key: 'titleFontName',       prop: 'PA.TitleFontName',       type: 'str',   def: 'Segoe UI', nonEmpty: true },
        { key: 'titleFontSize',       prop: 'PA.TitleFontSize',       type: 'int',   def: 36,     min: 12, max: 100 },
        { key: 'artistFontName',      prop: 'PA.ArtistFontName',      type: 'str',   def: 'Segoe UI', nonEmpty: true },
        { key: 'artistFontSize',      prop: 'PA.ArtistFontSize',      type: 'int',   def: 26,     min: 10, max: 80 },
        { key: 'extraFontName',       prop: 'PA.ExtraFontName',       type: 'str',   def: 'Segoe UI', nonEmpty: true },
        { key: 'extraFontSize',       prop: 'PA.ExtraFontSize',       type: 'int',   def: 22,     min: 8,  max: 60 },

        { key: 'textDisplayMode',     prop: 'PA.TextDisplayMode',     type: 'int',   def: 0,      min: 0,  max: 4 },
        { key: 'currentLcdTheme',     prop: 'PA.CurrentLcdTheme',     type: 'str',   def: 'Sony ES Blue' },
        { key: 'syncLcdTheme',        prop: 'PA.SyncLcdTheme',        type: 'bool',  def: false },
        { key: 'useCustomTextColor',  prop: 'PA.UseCustomTextColor',  type: 'bool',  def: false },
        { key: 'customTextColor',     prop: 'PA.CustomTextColor',     type: 'color', def: GdiUtils.RGB(0, 235, 255), resetAll: true },

        { key: 'imageFolder',         prop: 'PA.ImageFolder',         type: 'path',  def: 'profile\\skins\\images',  resetAll: true, fallbackToDef: true },
        { key: 'bezelFolder',         prop: 'PA.BezelFolder',         type: 'path',  def: 'profile\\skins\\overlay', resetAll: true, fallbackToDef: true },
        { key: 'bezelEnabled',        prop: 'PA.BezelEnabled',        type: 'bool',  def: false },
        { key: 'bezelFile',           prop: 'PA.BezelFile',           type: 'str',   def: '' },
        { key: 'bezelNineSlice',      prop: 'PA.BezelNineSlice',      type: 'bool',  def: false },
        { key: 'bezelSliceSize',      prop: 'PA.BezelSliceSize',      type: 'int',   def: 24,     min: 4,  max: 300 },
        { key: 'imageMode',           prop: 'PA.ImageMode',           type: 'bool',  def: false,  noPreset: true },
        { key: 'slideMode',           prop: 'PA.SlideMode',           type: 'bool',  def: false,  noPreset: true }
    ];

    static defaults(overrides = null) {
        const o = {};
        for (const f of this.FIELDS) o[f.key] = f.def;
        if (overrides) Object.assign(o, overrides);
        return o;
    }

    static coerce(f, raw, defVal) {
        const fallback = defVal !== undefined ? defVal : f.def;
        if (raw === null || raw === undefined) return fallback;
        switch (f.type) {
            case 'bool':
                if (typeof raw === 'boolean') return raw;
                if (typeof raw === 'string') {
                    const value = raw.trim().toLowerCase();
                    if (['false', '0', 'no', 'off', ''].includes(value)) return false;
                    if (['true', '1', 'yes', 'on'].includes(value)) return true;
                    return fallback;
                }
                if (typeof raw === 'number') {
                    return raw !== 0 && Number.isFinite(raw);
                }
                return Boolean(raw);
            case 'int': {
                if (typeof raw === 'boolean') return fallback;
                if (typeof raw === 'string' && raw.trim() === '') return fallback;
                const n = Number(raw);
                return Number.isFinite(n) ? GdiUtils.clamp(Math.round(n), f.min, f.max) : fallback;
            }
            case 'enum':
                return f.values.includes(raw) ? raw : fallback;
            case 'color': {
                if (typeof raw === 'boolean') return fallback;
                if (typeof raw === 'string' && raw.trim() === '') return fallback;
                const n = Number(raw);
                return (Number.isFinite(n) && (n >>> 0) !== 0) ? (n >>> 0) : fallback;
            }
            case 'path': {
                const s = GdiUtils.sanitizePath(String(raw || ''));
                return f.fallbackToDef ? (s || fallback) : s;
            }
            default: {
                const s = String(raw ?? fallback);
                return f.nonEmpty ? (s.trim() || fallback) : s;
            }
        }
    }

    static sanitize(raw, fallback, { skipNoPreset = false } = {}) {
        const base = fallback || this.defaults();
        const out = { ...base };
        if (!raw || typeof raw !== 'object') return out;
        for (const f of this.FIELDS) {
            if (skipNoPreset && f.noPreset) continue;
            if (Object.prototype.hasOwnProperty.call(raw, f.key)) {
                out[f.key] = this.coerce(f, raw[f.key], base[f.key]);
            }
        }
        return out;
    }

    static loadProperties(fallbackDefaults) {
        const out = {};
        for (const f of this.FIELDS) {
            const def = (fallbackDefaults && f.key in fallbackDefaults) ? fallbackDefaults[f.key] : f.def;
            const fallbackVal = f.legacyProp ? window.GetProperty(f.legacyProp, def) : def;
            out[f.key] = this.coerce(f, window.GetProperty(f.prop, fallbackVal), def);
        }
        return out;
    }

    static saveProperties(config) {
        for (const f of this.FIELDS) {
            if (Object.prototype.hasOwnProperty.call(config, f.key)) {
                window.SetProperty(f.prop, config[f.key]);
            }
        }
    }

    static reset(currentConfig, { includeResetAll = false, defaults = null } = {}) {
        const base = defaults || this.defaults();
        const out = { ...currentConfig };
        for (const f of this.FIELDS) {
            if (f.resetAll && !includeResetAll) continue;
            out[f.key] = base[f.key] ?? f.def;
        }
        return out;
    }
}

// ============================================================================================
// 2. FONT MANAGEMENT (LRU CACHED)
// ============================================================================================
class FontRegistry {
    #cache = new Map();
    #maxSize;

    constructor(maxSize = 150) {
        this.#maxSize = maxSize;
    }

    get(name, size, style = 0) {
        const s = Math.max(4, Math.round(size));
        const fontName = (typeof name === 'string' && name.trim().length > 0) ? name.trim() : 'Segoe UI';
        const key = `${fontName}_${s}_${style}`;

        let f = this.#cache.get(key);
        if (f) {
            this.#cache.delete(key);
            this.#cache.set(key, f);
            return f;
        }

        try {
            f = gdi.Font(fontName, s, style);
        } catch {
            try { f = gdi.Font('Segoe UI', s, style); } catch { f = null; }
        }

        if (f) {
            this.#cache.set(key, f);
            if (this.#cache.size > this.#maxSize) {
                const oldestKey = this.#cache.keys().next().value;
                const evicted = this.#cache.get(oldestKey);
                if (evicted && typeof evicted.Dispose === 'function') {
                    try { evicted.Dispose(); } catch {}
                }
                this.#cache.delete(oldestKey);
            }
        }
        return f;
    }

    clear() {
        for (const font of this.#cache.values()) {
            if (font && typeof font.Dispose === 'function') {
                try { font.Dispose(); } catch {}
            }
        }
        this.#cache.clear();
    }
}

// ============================================================================================
// 3. ARTWORK DISCOVERY & FILE CACHE (BUDGET-GUARDED + EMBEDDED/NONE CACHING)
// ============================================================================================
class ArtScanner {
    static EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.gif'];
    static FAST_NAMES = ['cover', 'front', 'folder', 'albumart'];
    static BLACKLIST  = ['back', 'rear', 'tray', 'inlay', 'booklet', 'case', 'matrix', 'spine', 'inside', 'digipak'];
    static DISC_REGEX = /^(?:cd|disc|disk|side|vinyl|disque|vol|part|volume)[\s_.\-]*\d+$/i;
    static ART_SUBDIRS = ['artwork', 'scans', 'art', 'covers', 'cover', 'images', 'scan', 'disc', 'discs', 'extra', 'extras', 'cd1', 'cd2', 'disc1', 'disc2'];

    #subfolderCache = new Map();
    #dirScanCache   = new Map();
    #artPathCache   = new Map();

    clearCaches() {
        this.#subfolderCache.clear();
        this.#dirScanCache.clear();
        this.#artPathCache.clear();
    }

    isImageFilePath(filePath) {
        if (!filePath || typeof filePath !== 'string') return false;
        const dot = filePath.lastIndexOf('.');
        if (dot === -1) return false;
        return ArtScanner.EXTENSIONS.includes(filePath.substring(dot).toLowerCase());
    }

    getArtworkIdentityKey(trackDir, album, disc, titleOrPath = '') {
        const alb = (album || '').trim().toLowerCase();
        const fallback = alb ? '' : `|${(titleOrPath || '').trim().toLowerCase()}`;
        return `${trackDir || ''}|${alb}|${(disc || '').trim().toLowerCase()}${fallback}`;
    }

    getArtFromMemoryCache(key) {
        if (!this.#artPathCache.has(key)) return null;
        const cached = this.#artPathCache.get(key);
        if (cached) {
            if (cached.embedded || cached.isNone) return cached;
            if (cached.path && this.isImageFilePath(cached.path) && utils.IsFile(cached.path)) return cached;
        }
        this.#artPathCache.delete(key);
        return null;
    }

    setArtMemoryCache(key, entry) {
        if (!entry) return;
        if (typeof entry === 'string') {
            if (!this.isImageFilePath(entry)) return;
            if (this.#artPathCache.size > 500) {
                this.#artPathCache.delete(this.#artPathCache.keys().next().value);
            }
            this.#artPathCache.set(key, { path: entry, embedded: false, isNone: false });
            return;
        }
        if (entry.embedded || entry.isNone) {
            if (this.#artPathCache.size > 500) {
                this.#artPathCache.delete(this.#artPathCache.keys().next().value);
            }
            this.#artPathCache.set(key, {
                path: null,
                embedded: Boolean(entry.embedded),
                isNone: Boolean(entry.isNone)
            });
        }
    }

    getSubfolders(dirPath) {
        if (!dirPath || !utils.IsDirectory(dirPath)) return [];
        if (this.#subfolderCache.has(dirPath)) return this.#subfolderCache.get(dirPath);

        const sep = dirPath.endsWith('\\') ? '' : '\\';
        try {
            const items = utils.Glob(`${dirPath}${sep}*`, 0);
            if (!Array.isArray(items)) return [];
            const dirs = [];
            for (let i = 0; i < items.length; i++) {
                if (typeof items[i] !== 'string') continue;
                const name = items[i].substring(items[i].lastIndexOf('\\') + 1);
                if (name === '.' || name === '..') continue;
                if (utils.IsDirectory(items[i])) dirs.push(items[i]);
            }
            if (this.#subfolderCache.size > 200) {
                this.#subfolderCache.delete(this.#subfolderCache.keys().next().value);
            }
            this.#subfolderCache.set(dirPath, dirs);
            return dirs;
        } catch {
            return [];
        }
    }

    getFolderImagesList(dirPath) {
        if (!dirPath || !utils.IsDirectory(dirPath)) return [];
        if (this.#dirScanCache.has(dirPath)) return this.#dirScanCache.get(dirPath);

        const sep = dirPath.endsWith('\\') ? '' : '\\';
        try {
            const files = utils.Glob(`${dirPath}${sep}*.*`);
            if (!Array.isArray(files)) return [];
            const result = [];
            for (let i = 0; i < files.length; i++) {
                if (typeof files[i] !== 'string') continue;
                const dot = files[i].lastIndexOf('.');
                if (dot === -1) continue;
                const ext = files[i].substring(dot).toLowerCase();
                if (ArtScanner.EXTENSIONS.includes(ext)) {
                    result.push({
                        path: files[i],
                        name: files[i].substring(files[i].lastIndexOf('\\') + 1, dot).toLowerCase()
                    });
                }
            }
            if (this.#dirScanCache.size > 100) {
                this.#dirScanCache.delete(this.#dirScanCache.keys().next().value);
            }
            this.#dirScanCache.set(dirPath, result);
            return result;
        } catch {
            return [];
        }
    }

    getFastCover(dirPath) {
        const images = this.getFolderImagesList(dirPath);
        if (!images.length) return null;
        for (const target of ArtScanner.FAST_NAMES) {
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
        let bestFallback = null;

        const lowerSpecs = specificPatterns?.map(p => p.toLowerCase().trim()).filter(Boolean) ?? [];

        for (const img of images) {
            let score = 0;
            if (ArtScanner.FAST_NAMES.includes(img.name)) {
                score = 100;
            } else if (lowerSpecs.includes(img.name)) {
                score = 80;
            } else if (img.name.startsWith('cover') || img.name.startsWith('front') || img.name.startsWith('folder')) {
                score = 60;
            } else if (lowerSpecs.some(spec => img.name.startsWith(spec))) {
                score = 50;
            } else {
                const blacklisted = ArtScanner.BLACKLIST.some(kw => img.name.includes(kw));
                if (!blacklisted && !bestFallback) bestFallback = img.path;
                score = blacklisted ? 5 : 20;
            }

            if (score > highestScore) {
                highestScore = score;
                bestMatch = img.path;
            }
        }

        return {
            bestMatch: (highestScore >= 50) ? bestMatch : null,
            fallbackImage: bestFallback
        };
    }

    searchDirectory(dirPath, specificCover, allowFallback = true, isRootCustom = false, maxDepth = 2, deadline = Infinity, _depth = 0) {
        if (!dirPath || Date.now() > deadline || !utils.IsDirectory(dirPath)) return null;

        const inspect = this.inspectScoredImages(dirPath, specificCover);
        if (inspect.bestMatch) return inspect.bestMatch;
        if (isRootCustom && _depth === 0) return null;

        if (_depth < maxDepth && Date.now() <= deadline) {
            const subDirs = this.getSubfolders(dirPath);
            for (const sub of subDirs) {
                if (Date.now() > deadline) break;
                const name = sub.substring(sub.lastIndexOf('\\') + 1).toLowerCase().trim();
                if (ArtScanner.ART_SUBDIRS.includes(name) || ArtScanner.DISC_REGEX.test(name)) {
                    const found = this.searchDirectory(sub, specificCover, allowFallback, false, maxDepth, deadline, _depth + 1);
                    if (found) return found;
                }
            }
            if (subDirs.length <= 60 && _depth < 1 && Date.now() <= deadline) {
                for (const sub of subDirs) {
                    if (Date.now() > deadline) break;
                    const name = sub.substring(sub.lastIndexOf('\\') + 1).toLowerCase().trim();
                    if (!ArtScanner.ART_SUBDIRS.includes(name) && !ArtScanner.DISC_REGEX.test(name)) {
                        const found = this.searchDirectory(sub, specificCover, false, false, maxDepth, deadline, _depth + 1);
                        if (found) return found;
                    }
                }
            }
        }
        return allowFallback ? inspect.fallbackImage : null;
    }

    findInCustomFolder(cFolder, artistVariants, albumVariants, folderVariants, specificCover, maxDepth, deadline = Infinity) {
        if (Date.now() > deadline) return null;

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
                const found = this.searchDirectory(subDir, specificCover, true, false, maxDepth, deadline);
                if (found) return found;
            }
        }

        if (Date.now() <= deadline && specificCover?.length) {
            const rootRes = this.searchDirectory(cFolder, specificCover, false, true, maxDepth, deadline);
            if (rootRes) return rootRes;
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
            if (depth > maxDepth || Date.now() > deadline || foundPath || !utils.IsDirectory(dir)) return;

            const subs = this.getSubfolders(dir);
            if (!subs?.length) return;
            const limit = Math.min(subs.length, 120);

            for (let i = 0; i < limit; i++) {
                if (Date.now() > deadline) return;
                const fName = subs[i].substring(subs[i].lastIndexOf('\\') + 1);
                if (this.#matchesList(fName, matchTargets) || this.#matchesList(fName, artistVariants)) {
                    foundPath = this.searchDirectory(subs[i], specificCover, true, false, maxDepth, deadline);
                    if (foundPath) return;

                    const aSubs = this.getSubfolders(subs[i]);
                    const aLimit = Math.min(aSubs.length, 60);
                    for (let j = 0; j < aLimit; j++) {
                        if (Date.now() > deadline) return;
                        const aName = aSubs[j].substring(aSubs[j].lastIndexOf('\\') + 1);
                        if (this.#matchesList(aName, matchTargets) || this.#matchesList(aName, albumVariants)) {
                            foundPath = this.searchDirectory(aSubs[j], specificCover, true, false, maxDepth, deadline);
                            if (foundPath) return;
                        }
                    }
                }
            }

            if (depth < maxDepth && subs.length <= 60 && Date.now() <= deadline) {
                for (const sub of subs) {
                    if (Date.now() > deadline) return;
                    const fName = sub.substring(sub.lastIndexOf('\\') + 1).toLowerCase();
                    if (!ArtScanner.ART_SUBDIRS.includes(fName)) {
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
        } catch {}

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
// 4. CRT OVERLAY & PROCEDURAL BEZEL ENGINES
// ============================================================================================
class CrtOverlayEngine {
    static PHOSPHORS = [
        { name: 'Color CRT', bg: null,                     text: null,                       dim: null,                        playingText: null },
        { name: 'Green P1',  bg: GdiUtils.RGB(5, 13, 7),   text: GdiUtils.RGB(72, 245, 115), dim: GdiUtils.RGB(36, 145, 65),   playingText: GdiUtils.RGB(205, 255, 215) },
        { name: 'Amber P3',  bg: GdiUtils.RGB(14, 9, 3),   text: GdiUtils.RGB(255, 176, 24), dim: GdiUtils.RGB(165, 102, 16),  playingText: GdiUtils.RGB(255, 238, 175) },
        { name: 'White P4',  bg: GdiUtils.RGB(10, 12, 15), text: GdiUtils.RGB(218, 228, 240),dim: GdiUtils.RGB(125, 138, 155), playingText: GdiUtils.RGB(255, 255, 255) }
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
        const b     = GdiUtils.scale(config.borderSize || 0);
        const pL    = procInsets ? procInsets.left   : 0;
        const pR    = procInsets ? procInsets.right  : 0;
        const pT    = procInsets ? procInsets.top    : 0;
        const pB    = procInsets ? procInsets.bottom : 0;
        const left  = b + pL;
        const top   = b + pT;
        const right = b + pR;
        const bot   = b + pB;
        return {
            x: left,
            y: top,
            w: Math.max(10, window.Width - left - right),
            h: Math.max(10, window.Height - top - bot)
        };
    }

    static drawText(gr, text, font, col, x, y, w, h, config, isHero = false, flags = 0) {
        if (!text || !font) return;
        const gNorm = (config?.crtMode && config?.crtGlow)
            ? GdiUtils.clamp(config.crtGlowLevel ?? 35, 0, 100) / 100
            : 0;
        if (gNorm > 0) {
            const ox1 = Math.max(1, GdiUtils.scale(1));
            const ox2 = Math.max(2, GdiUtils.scale(2));
            if ((config.crtPhosphor | 0) === 0) {
                if (isHero) {
                    const wA = Math.round(28 * gNorm);
                    const cA = Math.round(135 * gNorm);
                    if (wA > 0) {
                        const softW = GdiUtils.RGBA(255, 255, 255, wA);
                        gr.DrawString(text, font, softW, x - ox2, y, w, h, flags);
                        gr.DrawString(text, font, softW, x + ox2, y, w, h, flags);
                        gr.DrawString(text, font, softW, x, y - ox1, w, h, flags);
                        gr.DrawString(text, font, softW, x, y + ox1, w, h, flags);
                    }
                    if (cA > 0) {
                        gr.DrawString(text, font, GdiUtils.RGBA(255, 40, 75, cA),  x - ox2, y, w, h, flags);
                        gr.DrawString(text, font, GdiUtils.RGBA(35, 225, 255, cA), x + ox2, y, w, h, flags);
                    }
                } else {
                    const sA = Math.round(80 * gNorm);
                    if (sA > 0) {
                        gr.DrawString(text, font, GdiUtils.RGBA(255, 45, 75, sA),  x - ox1, y, w, h, flags);
                        gr.DrawString(text, font, GdiUtils.RGBA(40, 220, 255, sA), x + ox1, y, w, h, flags);
                    }
                }
            } else {
                if (isHero) {
                    const outA = Math.round(40 * gNorm);
                    const inA  = Math.round(90 * gNorm);
                    if (outA > 0) {
                        const outerGlow = GdiUtils.setAlpha(col, outA);
                        gr.DrawString(text, font, outerGlow, x - ox2, y - ox1, w, h, flags);
                        gr.DrawString(text, font, outerGlow, x + ox2, y - ox1, w, h, flags);
                        gr.DrawString(text, font, outerGlow, x - ox2, y + ox1, w, h, flags);
                        gr.DrawString(text, font, outerGlow, x + ox2, y + ox1, w, h, flags);
                    }
                    if (inA > 0) {
                        const innerGlow = GdiUtils.setAlpha(col, inA);
                        gr.DrawString(text, font, innerGlow, x - ox1, y, w, h, flags);
                        gr.DrawString(text, font, innerGlow, x + ox1, y, w, h, flags);
                        gr.DrawString(text, font, innerGlow, x, y - ox1, w, h, flags);
                        gr.DrawString(text, font, innerGlow, x, y + ox1, w, h, flags);
                    }
                } else {
                    const subA = Math.round(56 * gNorm);
                    if (subA > 0) {
                        const subGlow = GdiUtils.setAlpha(col, subA);
                        gr.DrawString(text, font, subGlow, x - ox1, y, w, h, flags);
                        gr.DrawString(text, font, subGlow, x + ox1, y, w, h, flags);
                    }
                }
            }
        }
        gr.DrawString(text, font, col, x, y, w, h, flags);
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

    rebuildLayer(w, h, config) {
        if (!config?.crtMode || w <= 0 || h <= 0) {
            this.#disposeLayer(true);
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

        let bmp = null, tile = null, scanStrip = null, bloom = null, vig = null, vigMask = null, frameBmp = null, maskBmp = null;
        let g = null;
        let failed = false;
        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp) throw new Error('Unable to create CRT layer');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain CRT graphics');

            try {
                // 1. Pre-render integer-aligned RGB phosphor mask (+ flat cosine-wave scanlines)
                const colW      = Math.max(1, Math.round(dpi));
                const triadW    = colW * 3;
                const scanPitch = Math.max(3, Math.round([3, 4, 5][scanLvl] * dpi));
                const tileW     = triadW * 48;
                const tileH     = scanPitch * 40;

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
                    if (!tile) throw new Error('Unable to create CRT tile');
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
                    if (!scanStrip) throw new Error('Unable to create CRT scan strip');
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
                        if (!bloom) throw new Error('Unable to create CRT bloom');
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
                    if (!vig) throw new Error('Unable to create CRT vignette');
                    const vg = vig.GetGraphics();
                    if (!vg) throw new Error('Unable to obtain CRT vignette graphics');
                    try {
                        vg.FillSolidRect(0, 0, vw, vh, 0xFF000000);
                    } finally {
                        vig.ReleaseGraphics(vg);
                    }

                    vigMask = gdi.CreateImage(vw, vh);
                    if (!vigMask) throw new Error('Unable to create CRT vignette mask');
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
                    if (!frameBmp || !maskBmp) throw new Error('Unable to create CRT bezel buffers');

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

                g.SetInterpolationMode(0);
            } finally {
                if (g && bmp) {
                    try {
                        bmp.ReleaseGraphics(g);
                    } catch {
                        failed = true;
                    }
                }
                g = null;
            }

            if (failed) {
                this.#failedKey = key;
                this.#disposeLayer(false);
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
        this.#disposeLayer(true);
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

        let img = null;
        let g = null;
        let failed = false;

        try {
            if (kind === 'carbon') {
                const c = Math.max(3, param | 0);
                const cell = c * 2;
                const n = Math.max(cell, Math.floor(64 / cell) * cell);
                img = gdi.CreateImage(n, n);
                if (!img) throw new Error('Unable to create carbon tile');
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
                if (!img) throw new Error('Unable to create brushed tile');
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
                if (!img) throw new Error('Unable to create stipple tile');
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
                if (!img) throw new Error('Unable to create frost tile');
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

        return null;
    }

    static #stampTile(fg, tile, w, h, sx = 0, sy = 0, sw = 0, sh = 0) {
        if (!tile) return;
        const tw = tile.Width, th = tile.Height;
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

    invalidate(clearFail = true) {
        if (this.#rawBmp)   { try { this.#rawBmp.Dispose(); }   catch {} this.#rawBmp = null; }
        if (this.#layerBmp) { try { this.#layerBmp.Dispose(); } catch {} this.#layerBmp = null; }
        this.#key = '';
        if (clearFail) this.#failedKey = '';
    }

    rebuild(w, h, config, resolvedAccent = null) {
        const mode = GdiUtils.clamp(config?.procBezelMode | 0, 0, ProceduralBezelEngine.PRESET_NAMES.length - 1);
        if (mode === 0 || w <= 16 || h <= 16) {
            this.invalidate(true);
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

        this.invalidate(false);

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
            if (!bmp) throw new Error('Unable to create bezel layer');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain bezel graphics');

            frameBmp = gdi.CreateImage(w, h);
            maskBmp  = gdi.CreateImage(w, h);
            if (!frameBmp || !maskBmp) throw new Error('Unable to create bezel buffers');

            let fg = frameBmp.GetGraphics();
            let mg = maskBmp.GetGraphics();
            if (!fg || !mg) {
                if (fg) { try { frameBmp.ReleaseGraphics(fg); } catch {} }
                if (mg) { try { maskBmp.ReleaseGraphics(mg); } catch {} }
                throw new Error('Unable to obtain bezel sub-graphics');
            }

            let rad = Math.min(GdiUtils.scale(6), Math.floor(sw / 4), Math.floor(sh / 4));
            try {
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

            g.SetSmoothingMode(0);
            g.SetInterpolationMode(0);
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try {
                    bmp.ReleaseGraphics(g);
                } catch {
                    failed = true;
                }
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
                try {
                    this.#rawBmp = this.#layerBmp.CreateRawBitmap();
                } catch {
                    this.#rawBmp = null;
                }
            }

            this.#key = key;
            this.#failedKey = '';
        } else {
            this.#failedKey = key;
            this.invalidate(false);
        }

        if (bmp && typeof bmp.Dispose === 'function') {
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
        this.invalidate(true);
        for (const tile of this.#texTiles.values()) {
            if (tile && typeof tile.Dispose === 'function') { try { tile.Dispose(); } catch {} }
        }
        this.#texTiles.clear();
    }
}

class VisualBackdrop {
    #bgBlurredBmp     = null;
    #bgCacheBmp       = null;
    #bgCacheRawBmp    = null;
    #overlayBmp       = null;
    #overlayRawBmp    = null;
    #frameBmp         = null;
    #frameRawBmp      = null;
    #glowBmp          = null;
    #glowSize         = 0;
    #glowOp           = 0;
    #lastBlurSrc      = null;
    #lastBlurRad      = -1;
    #lastBlurW        = 0;
    #lastBlurH        = 0;
    #blurVersion      = 0;
    #bgFailedKey      = '';
    #overlayFailedKey = '';
    #frameFailedKey   = '';
    #overlayDirty     = true;
    #frameDirty       = true;
    #cachedW          = 0;
    #cachedH          = 0;

    static #disposeBmp(bmp) {
        if (bmp) {
            try { bmp.Dispose(); } catch {}
        }
        return null;
    }

    static #drawNineSlice(g, img, dx0, dy0, dw, dh, slicePx, dpiScale) {
        const sw = img.Width, sh = img.Height;
        if (sw <= 2 || sh <= 2 || dw <= 0 || dh <= 0) return;

        const sx = Math.min(Math.max(1, Math.round(slicePx)), Math.floor((sw - 1) / 2));
        const sy = Math.min(Math.max(1, Math.round(slicePx)), Math.floor((sh - 1) / 2));

        const uScale = Math.min(dpiScale, (dw * 0.5) / sx, (dh * 0.5) / sy);
        const cx = Math.max(1, Math.floor(sx * uScale));
        const cy = Math.max(1, Math.floor(sy * uScale));

        const smw = sw - sx * 2, smh = sh - sy * 2;
        const dmw = dw - cx * 2, dmh = dh - cy * 2;

        const drawPatch = (srcX, srcY, srcW, srcH, dstX, dstY, dstW, dstH) => {
            if (srcW <= 0 || srcH <= 0 || dstW <= 0 || dstH <= 0) return;
            let patch = null;
            try {
                patch = img.Clone(srcX, srcY, srcW, srcH);
                if (patch) {
                    g.SetInterpolationMode(7);
                    g.DrawImage(patch, dstX, dstY, dstW, dstH, 0, 0, srcW, srcH);
                    return;
                }
            } catch {} finally {
                if (patch && typeof patch.Dispose === 'function') { try { patch.Dispose(); } catch {} }
            }
            g.SetInterpolationMode(2);
            g.DrawImage(img, dstX, dstY, dstW, dstH, srcX, srcY, srcW, srcH);
        };

        // 4 Corners
        drawPatch(0,       0,       sx, sy, dx0,           dy0,           cx, cy);
        drawPatch(sw - sx, 0,       sx, sy, dx0 + dw - cx, dy0,           cx, cy);
        drawPatch(0,       sh - sy, sx, sy, dx0,           dy0 + dh - cy, cx, cy);
        drawPatch(sw - sx, sh - sy, sx, sy, dx0 + dw - cx, dy0 + dh - cy, cx, cy);

        // Top & Bottom Edges
        if (dmw > 0 && smw > 0) {
            drawPatch(sx, 0,       smw, sy, dx0 + cx, dy0,           dmw, cy);
            drawPatch(sx, sh - sy, smw, sy, dx0 + cx, dy0 + dh - cy, dmw, cy);
        }

        // Left & Right Edges
        if (dmh > 0 && smh > 0) {
            drawPatch(0,       sy, sx, smh, dx0,           dy0 + cy, cx, dmh);
            drawPatch(sw - sx, sy, sx, smh, dx0 + dw - cx, dy0 + cy, cx, dmh);
        }

        // Center
        if (dmw > 0 && dmh > 0 && smw > 0 && smh > 0) {
            drawPatch(sx, sy, smw, smh, dx0 + cx, dy0 + cy, dmw, dmh);
        }
    }

    invalidateOverlay() {
        this.#overlayDirty     = true;
        this.#frameDirty       = true;
        this.#overlayFailedKey = '';
        this.#frameFailedKey   = '';
        this.#overlayRawBmp    = VisualBackdrop.#disposeBmp(this.#overlayRawBmp);
        this.#overlayBmp       = VisualBackdrop.#disposeBmp(this.#overlayBmp);
        this.#frameRawBmp      = VisualBackdrop.#disposeBmp(this.#frameRawBmp);
        this.#frameBmp         = VisualBackdrop.#disposeBmp(this.#frameBmp);
    }

    resetFailures() {
        this.#bgFailedKey      = '';
        this.#overlayFailedKey = '';
        this.#frameFailedKey   = '';
    }

    needsOverlayRebuild(w, h) {
        return this.#overlayDirty || this.#frameDirty || this.#cachedW !== w || this.#cachedH !== h;
    }

    rebuildBlur(activeImg, w, h, blurRadius) {
        if (!activeImg || w <= 0 || h <= 0) {
            if (this.#bgBlurredBmp || this.#lastBlurSrc !== null) this.#blurVersion++;
            this.#bgBlurredBmp = VisualBackdrop.#disposeBmp(this.#bgBlurredBmp);
            this.#lastBlurSrc = null;
            this.#lastBlurRad = -1;
            this.#lastBlurW   = 0;
            this.#lastBlurH   = 0;
            this.#bgFailedKey = '';
            return;
        }

        const blurR = GdiUtils.clamp(blurRadius, 0, 254);

        if (blurR <= 0) {
            const tw = Math.max(1, Math.min(activeImg.Width, w));
            const th = Math.max(1, Math.min(activeImg.Height, h));
            if (this.#bgBlurredBmp && this.#lastBlurSrc === activeImg && this.#lastBlurRad === -1 &&
                this.#lastBlurW === tw && this.#lastBlurH === th) return;

            let scaled = null;
            try {
                scaled = activeImg.Resize(tw, th, 2);
                if (!scaled) return;

                this.#bgBlurredBmp = VisualBackdrop.#disposeBmp(this.#bgBlurredBmp);
                this.#bgBlurredBmp = scaled;
                scaled = null;

                this.#lastBlurSrc = activeImg;
                this.#lastBlurRad = -1;
                this.#lastBlurW   = tw;
                this.#lastBlurH   = th;
                this.#blurVersion++;
                this.#bgFailedKey = '';
            } catch {
                // Keep previous cached bitmap if resize fails
            } finally {
                if (scaled) {
                    try { scaled.Dispose(); } catch {}
                }
            }
            return;
        }

        const scale = blurR > 180 ? 6 : (blurR > 60 ? 4 : (blurR > 20 ? 2 : 1));
        const tw = Math.max(32, Math.floor(w / scale));
        const th = Math.max(32, Math.floor(h / scale));

        const sizeStable = this.#lastBlurW > 0 && this.#lastBlurH > 0 &&
            Math.abs(tw - this.#lastBlurW) <= tw * 0.25 &&
            Math.abs(th - this.#lastBlurH) <= th * 0.25;

        if (this.#bgBlurredBmp && this.#lastBlurSrc === activeImg && this.#lastBlurRad === blurR && sizeStable) return;

        let thumb = null;
        let g = null;
        let failed = false;

        try {
            thumb = gdi.CreateImage(tw, th);
            if (!thumb) throw new Error('Unable to create blur bitmap');

            g = thumb.GetGraphics();
            if (!g) throw new Error('Unable to obtain blur graphics');

            g.SetInterpolationMode(0);
            g.DrawImage(activeImg, 0, 0, tw, th, 0, 0, activeImg.Width, activeImg.Height);
        } catch {
            failed = true;
        } finally {
            if (g && thumb) {
                try {
                    thumb.ReleaseGraphics(g);
                } catch {
                    failed = true;
                }
            }
            g = null;
        }

        if (!failed && thumb) {
            try {
                const maxSafeRadius = Math.max(
                    0,
                    Math.min(Math.floor(thumb.Width / 2) - 1, Math.floor(thumb.Height / 2) - 1)
                );
                const rawRadius = Math.min(Math.round(blurR / scale), 120, maxSafeRadius);
                const effectiveRadius = rawRadius >= 2 ? rawRadius : (maxSafeRadius >= 2 ? 2 : 0);

                if (effectiveRadius >= 2) thumb.StackBlur(effectiveRadius);

                this.#bgBlurredBmp = VisualBackdrop.#disposeBmp(this.#bgBlurredBmp);
                this.#bgBlurredBmp = thumb;
                thumb = null;

                this.#lastBlurSrc = activeImg;
                this.#lastBlurRad = blurR;
                this.#lastBlurW   = tw;
                this.#lastBlurH   = th;
                this.#blurVersion++;
                this.#bgFailedKey = '';
            } catch {
                failed = true;
            }
        }

        if (thumb) {
            try { thumb.Dispose(); } catch {}
        }
    }

    rebuildCache(w, h, useUIColor, customBgColor, bgEnabled, darkenPct, uiColour, crtPal = null) {
        if (w <= 0 || h <= 0) {
            this.#bgCacheRawBmp = VisualBackdrop.#disposeBmp(this.#bgCacheRawBmp);
            this.#bgCacheBmp    = VisualBackdrop.#disposeBmp(this.#bgCacheBmp);
            this.#bgFailedKey   = '';
            return;
        }

        const failKey = `${w}|${h}|${useUIColor ? 1 : 0}|${customBgColor >>> 0}|${bgEnabled ? 1 : 0}|${darkenPct}|${uiColour >>> 0}|${crtPal ? crtPal.bg : 0}|${this.#blurVersion}`;
        if (this.#bgFailedKey === failKey) return;

        this.#bgCacheRawBmp = VisualBackdrop.#disposeBmp(this.#bgCacheRawBmp);
        this.#bgCacheBmp    = VisualBackdrop.#disposeBmp(this.#bgCacheBmp);

        let bmp = null;
        let g = null;
        let failed = false;

        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp) throw new Error('Unable to create background cache');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain background graphics');

            if (crtPal) {
                g.FillSolidRect(0, 0, w, h, crtPal.bg);

                if (bgEnabled && this.#bgBlurredBmp) {
                    g.SetInterpolationMode(2);
                    try {
                        g.DrawImage(this.#bgBlurredBmp, 0, 0, w, h, 0, 0,
                            this.#bgBlurredBmp.Width, this.#bgBlurredBmp.Height);
                    } finally {
                        try { g.SetInterpolationMode(0); } catch {}
                    }
                    g.FillSolidRect(0, 0, w, h, GdiUtils.setAlpha(crtPal.bg, 210));
                }
            } else if (useUIColor) {
                g.FillSolidRect(0, 0, w, h, uiColour);
            } else {
                g.FillSolidRect(0, 0, w, h, customBgColor >>> 0);

                if (bgEnabled && this.#bgBlurredBmp) {
                    g.SetInterpolationMode(2);
                    try {
                        g.DrawImage(this.#bgBlurredBmp, 0, 0, w, h, 0, 0,
                            this.#bgBlurredBmp.Width, this.#bgBlurredBmp.Height);
                    } finally {
                        try { g.SetInterpolationMode(0); } catch {}
                    }
                }

                if (darkenPct > 0 && bgEnabled && this.#bgBlurredBmp) {
                    g.FillSolidRect(0, 0, w, h,
                        GdiUtils.setAlpha(GdiUtils.RGB(0, 0, 0), Math.floor(darkenPct * 2.55)));
                }
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try {
                    bmp.ReleaseGraphics(g);
                } catch {
                    failed = true;
                }
            }
            g = null;
        }

        if (!failed && bmp) {
            this.#bgCacheBmp = bmp;
            bmp = null;

            if (typeof this.#bgCacheBmp.CreateRawBitmap === 'function') {
                try {
                    this.#bgCacheRawBmp = this.#bgCacheBmp.CreateRawBitmap();
                } catch {
                    this.#bgCacheRawBmp = null;
                }
            }
            this.#bgFailedKey = '';
        } else {
            this.#bgFailedKey = failKey;
        }

        if (bmp) {
            try { bmp.Dispose(); } catch {}
        }
    }

    drawCache(gr, w, h) {
        if (!this.#bgCacheBmp || w <= 0 || h <= 0) return false;
        try {
            if (!window.IsTransparent && this.#bgCacheRawBmp && typeof gr.GdiDrawBitmap === 'function') {
                gr.GdiDrawBitmap(this.#bgCacheRawBmp, 0, 0, w, h, 0, 0, w, h);
            } else if (this.#bgCacheRawBmp && typeof gr.GdiAlphaBlend === 'function') {
                gr.GdiAlphaBlend(this.#bgCacheRawBmp, 0, 0, w, h, 0, 0, w, h, 255);
            } else {
                gr.DrawImage(this.#bgCacheBmp, 0, 0, w, h, 0, 0, this.#bgCacheBmp.Width, this.#bgCacheBmp.Height);
            }
            return true;
        } catch {
            return false;
        }
    }

    rebuildOverlay(w, h, config, dpiScale) {
        this.#overlayRawBmp = VisualBackdrop.#disposeBmp(this.#overlayRawBmp);
        this.#overlayBmp    = VisualBackdrop.#disposeBmp(this.#overlayBmp);
        this.#cachedW = w;
        this.#cachedH = h;

        if (w <= 0 || h <= 0) {
            this.#overlayFailedKey = '';
            this.#overlayDirty = false;
            return;
        }

        const hasPhosphor   = config.showPhosphor && config.opPhosphor > 0 && !config.overlayAllOff;
        const hasScanlines  = config.showScanlines && config.opScanlines > 0 && !config.overlayAllOff;
        const hasReflection = config.showReflection && config.opReflection > 0 && !config.overlayAllOff;

        if (!hasPhosphor && !hasScanlines && !hasReflection) {
            this.#overlayFailedKey = '';
            this.#overlayDirty = false;
            return;
        }

        const failKey = `${w}|${h}|${hasPhosphor ? 1 : 0}|${config.opPhosphor}|${hasScanlines ? 1 : 0}|${config.opScanlines}|${hasReflection ? 1 : 0}|${config.opReflection}|${config.phosphorColor >>> 0}|${dpiScale}`;
        if (this.#overlayFailedKey === failKey) {
            this.#overlayDirty = false;
            return;
        }

        let bmp = null;
        let g = null;
        let failed = false;

        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp) throw new Error('Unable to create overlay bitmap');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain overlay graphics');

            if (hasPhosphor) {
                const blended = GdiUtils.blendWithWhite(config.phosphorColor, 0.25);
                g.FillSolidRect(0, 0, w, h, GdiUtils.setAlpha(blended, Math.floor(config.opPhosphor * 0.3)));
            }

            if (hasScanlines) {
                const scanCol = GdiUtils.setAlpha(GdiUtils.RGB(0, 0, 0), config.opScanlines);
                const lineH = Math.max(1, Math.round(1 * dpiScale));
                const stepH = Math.max(2, Math.round(3 * dpiScale));

                for (let y = 0; y < h; y += stepH) {
                    g.FillSolidRect(0, y, w, lineH, scanCol);
                }
            }

            if (hasReflection) {
                const reflH = Math.floor(h * 0.45);

                if (reflH > 0) {
                    let reflStrip = null;
                    let rg = null;
                    let stripFailed = false;

                    try {
                        reflStrip = gdi.CreateImage(8, reflH);
                        if (!reflStrip) throw new Error('Unable to create reflection strip');

                        rg = reflStrip.GetGraphics();
                        if (!rg) throw new Error('Unable to obtain reflection graphics');

                        for (let y = 0; y < reflH; y++) {
                            const t = 1 - (y / reflH);
                            const a = Math.floor(config.opReflection * (t * t * (3 - 2 * t)) * 0.4);

                            if (a > 0) {
                                rg.FillSolidRect(0, y, 8, 1, GdiUtils.RGBA(255, 255, 255, a));
                            }
                        }
                    } catch {
                        stripFailed = true;
                    } finally {
                        if (rg && reflStrip) {
                            try {
                                reflStrip.ReleaseGraphics(rg);
                            } catch {
                                stripFailed = true;
                            }
                        }
                        rg = null;
                    }

                    try {
                        if (!stripFailed && reflStrip) {
                            g.SetInterpolationMode(3);
                            g.DrawImage(reflStrip, 0, 0, w, reflH, 2, 0, 4, reflH);
                        }
                    } finally {
                        try { g.SetInterpolationMode(0); } catch {}
                        if (reflStrip) {
                            try { reflStrip.Dispose(); } catch {}
                        }
                    }

                    if (stripFailed) throw new Error('Unable to build reflection strip');
                }
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try {
                    bmp.ReleaseGraphics(g);
                } catch {
                    failed = true;
                }
            }
            g = null;
        }

        if (!failed && bmp) {
            this.#overlayBmp = bmp;
            bmp = null;

            if (typeof this.#overlayBmp.CreateRawBitmap === 'function') {
                try {
                    this.#overlayRawBmp = this.#overlayBmp.CreateRawBitmap();
                } catch {
                    this.#overlayRawBmp = null;
                }
            }
            this.#overlayFailedKey = '';
        } else {
            this.#overlayFailedKey = failKey;
        }

        this.#overlayDirty = false;

        if (bmp) {
            try { bmp.Dispose(); } catch {}
        }
    }

    rebuildFrame(w, h, config, bezelImg, dpiScale) {
        this.#frameRawBmp = VisualBackdrop.#disposeBmp(this.#frameRawBmp);
        this.#frameBmp    = VisualBackdrop.#disposeBmp(this.#frameBmp);
        this.#cachedW = w;
        this.#cachedH = h;

        let hasBezel = false;
        let bezelW = 0, bezelH = 0;
        if (config.bezelEnabled && bezelImg) {
            try {
                bezelW = bezelImg.Width;
                bezelH = bezelImg.Height;
                hasBezel = bezelW > 0 && bezelH > 0;
            } catch {
                hasBezel = false;
            }
        }

        if (w <= 0 || h <= 0 || !hasBezel) {
            this.#frameFailedKey = '';
            this.#frameDirty = false;
            return;
        }

        const failKey = `${w}|${h}|${config.bezelEnabled ? 1 : 0}|${config.bezelFile || ''}|${config.useNineSlice ? 1 : 0}|${config.bezelSliceSize}|${bezelW}x${bezelH}|${dpiScale}`;
        if (this.#frameFailedKey === failKey) {
            this.#frameDirty = false;
            return;
        }

        let bmp = null;
        let g = null;
        let failed = false;

        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp) throw new Error('Unable to create frame bitmap');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain frame graphics');

            try {
                if (config.useNineSlice) {
                    VisualBackdrop.#drawNineSlice(
                        g, bezelImg, 0, 0, w, h, config.bezelSliceSize, dpiScale
                    );
                } else {
                    g.SetInterpolationMode(7);
                    g.DrawImage(bezelImg, 0, 0, w, h, 0, 0, bezelW, bezelH);
                }
            } catch {
                failed = true;
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try { g.SetInterpolationMode(0); } catch {}
                try {
                    bmp.ReleaseGraphics(g);
                } catch {
                    failed = true;
                }
            }
            g = null;
        }

        if (!failed && bmp) {
            this.#frameBmp = bmp;
            bmp = null;

            if (typeof this.#frameBmp.CreateRawBitmap === 'function') {
                try {
                    this.#frameRawBmp = this.#frameBmp.CreateRawBitmap();
                } catch {
                    this.#frameRawBmp = null;
                }
            }
            this.#frameFailedKey = '';
        } else {
            this.#frameFailedKey = failKey;
        }

        this.#frameDirty = false;

        if (bmp) {
            try { bmp.Dispose(); } catch {}
        }
    }

    drawOverlay(gr, w, h) {
        if (!this.#overlayBmp || w <= 0 || h <= 0) return;
        try {
            if (this.#overlayRawBmp && typeof gr.GdiAlphaBlend === 'function') {
                gr.GdiAlphaBlend(this.#overlayRawBmp, 0, 0, w, h, 0, 0, w, h, 255);
            } else {
                gr.DrawImage(this.#overlayBmp, 0, 0, w, h, 0, 0, this.#overlayBmp.Width, this.#overlayBmp.Height);
            }
        } catch {}
    }

    drawFrame(gr, w, h) {
        if (!this.#frameBmp || w <= 0 || h <= 0) return;
        try {
            if (this.#frameRawBmp && typeof gr.GdiAlphaBlend === 'function') {
                gr.GdiAlphaBlend(this.#frameRawBmp, 0, 0, w, h, 0, 0, w, h, 255);
            } else {
                gr.DrawImage(this.#frameBmp, 0, 0, w, h, 0, 0, this.#frameBmp.Width, this.#frameBmp.Height);
            }
        } catch {}
    }

    checkGlow(w, h, showGlow, opGlow, overlayAllOff) {
        if (!showGlow || opGlow <= 0 || overlayAllOff || w <= 0 || h <= 0) {
            this.#glowBmp = VisualBackdrop.#disposeBmp(this.#glowBmp);
            this.#glowSize = 0;
            this.#glowOp = 0;
            return;
        }

        const sz = Math.ceil(Math.max(w, h) * 1.4);
        if (this.#glowBmp && this.#glowOp === opGlow) {
            this.#glowSize = sz;
            return;
        }

        this.#glowBmp = VisualBackdrop.#disposeBmp(this.#glowBmp);

        const texSize = 128;
        let bmp = null;
        let g = null;
        let success = false;

        try {
            bmp = gdi.CreateImage(texSize, texSize);
            if (!bmp) throw new Error('Unable to create glow bitmap');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to acquire glow graphics');

            const center = texSize / 2;
            const maxR = texSize * 0.48;
            g.SetSmoothingMode(2);
            try {
                for (let i = 1; i <= 6; i++) {
                    const a = Math.floor(opGlow * (1 - i / 6) * 0.2);
                    const r = maxR * (i / 6);
                    g.FillEllipse(
                        center - r,
                        center - r,
                        r * 2,
                        r * 2,
                        GdiUtils.setAlpha(GdiUtils.RGB(255, 255, 255), a)
                    );
                }
            } finally {
                try { g.SetSmoothingMode(0); } catch {}
            }
            success = true;
        } catch {
            success = false;
        } finally {
            if (g && bmp) {
                try {
                    bmp.ReleaseGraphics(g);
                } catch {
                    success = false;
                }
                g = null;
            }

            if (!success && bmp) {
                try {
                    bmp.Dispose();
                } catch {}
                bmp = null;
            }
        }

        if (success && bmp) {
            try { bmp.StackBlur(16); } catch {}
            this.#glowBmp = bmp;
            this.#glowSize = sz;
            this.#glowOp = opGlow;
        } else {
            this.#glowBmp = null;
            this.#glowSize = 0;
            this.#glowOp = 0;
        }
    }

    get cacheBmp()   { return this.#bgCacheBmp; }
    get overlayBmp() { return this.#overlayBmp; }
    get glowBmp()    { return this.#glowBmp; }
    get glowSize()   { return this.#glowSize; }

    dispose() {
        this.#bgBlurredBmp     = VisualBackdrop.#disposeBmp(this.#bgBlurredBmp);
        this.#bgCacheRawBmp    = VisualBackdrop.#disposeBmp(this.#bgCacheRawBmp);
        this.#bgCacheBmp       = VisualBackdrop.#disposeBmp(this.#bgCacheBmp);
        this.#overlayRawBmp    = VisualBackdrop.#disposeBmp(this.#overlayRawBmp);
        this.#overlayBmp       = VisualBackdrop.#disposeBmp(this.#overlayBmp);
        this.#frameRawBmp      = VisualBackdrop.#disposeBmp(this.#frameRawBmp);
        this.#frameBmp         = VisualBackdrop.#disposeBmp(this.#frameBmp);
        this.#glowBmp          = VisualBackdrop.#disposeBmp(this.#glowBmp);
        this.#lastBlurSrc      = null;
        this.#lastBlurRad      = -1;
        this.#lastBlurW        = 0;
        this.#lastBlurH        = 0;
        this.#blurVersion      = 0;
        this.#bgFailedKey      = '';
        this.#overlayFailedKey = '';
        this.#frameFailedKey   = '';
        this.#glowSize         = 0;
        this.#glowOp           = 0;
        this.#overlayDirty     = true;
        this.#frameDirty       = true;
        this.#cachedW          = 0;
        this.#cachedH          = 0;
    }
}

// ============================================================================================
// 5. MAIN CONTROLLER & APPLICATION ENGINE
// ============================================================================================
class PanelArtController {
    static LIFECYCLE = { BOOT: 0, INIT: 1, LIVE: 2, SHUTDOWN: 3 };
    static VALID_FLOATS = SettingsSchema.VALID_FLOATS;
    static BEZEL_EXTS = ['.png', '.jpg', '.jpeg', '.bmp', '.gif', '.webp'];

    static DIRTY = {
        NONE:       0,
        BACKGROUND: 1 << 0,
        OVERLAY:    1 << 1,
        LAYOUT:     1 << 2,
        TEXT:       1 << 3,
        ALL:        ~0
    };

    static PHOSPHOR_THEMES = [
        { name: 'Classic', color: GdiUtils.RGB(0, 255, 0) },
        { name: 'Neo',     color: GdiUtils.RGB(0, 255, 255) },
        { name: 'Dark',    color: GdiUtils.RGB(0, 200, 0) },
        { name: 'Bright',  color: GdiUtils.RGB(255, 255, 0) },
        { name: 'Retro',   color: GdiUtils.RGB(0, 255, 100) },
        { name: 'Minimal', color: GdiUtils.RGB(0, 180, 0) },
        { name: 'Matrix',  color: GdiUtils.RGB(0, 255, 50) },
        { name: 'Vapor',   color: GdiUtils.RGB(255, 180, 255) },
        { name: 'Cyber',   color: GdiUtils.RGB(0, 255, 255) },
        { name: 'Magenta', color: GdiUtils.RGB(255, 0, 255) }
    ];

    static TEXT_MODES = [
        { id: 0, name: 'Default Floating' },
        { id: 1, name: 'Theme Sync (Dark Plate)' },
        { id: 2, name: 'Theme Sync (Floating Glow)' },
        { id: 3, name: 'Hi-Fi Chassis Badge' },
        { id: 4, name: 'Rack Display' }
    ];

    static TEXT_MODE_FIELDS = [
        'layoutAlignH',
        'layoutAlignV',
        'textShadowEnabled',
        'extraInfoEnabled',
        'titleFontName',
        'titleFontSize',
        'artistFontName',
        'artistFontSize',
        'extraFontName',
        'extraFontSize',
        'syncLcdTheme',
        'useCustomTextColor',
        'customTextColor',
        'currentLcdTheme',
        'backgroundEnabled',
        'blurEnabled',
        'blurRadius',
        'darkenValue',
        'albumArtEnabled'
    ];

    static getTextModeDefault(modeId) {
        const base = {
            layoutAlignH: 1,
            layoutAlignV: 0,
            textShadowEnabled: true,
            extraInfoEnabled: true,
            titleFontName: 'Segoe UI',
            titleFontSize: 36,
            artistFontName: 'Segoe UI',
            artistFontSize: 28,
            extraFontName: 'Segoe UI',
            extraFontSize: 20,
            syncLcdTheme: true,
            useCustomTextColor: false,
            customTextColor: GdiUtils.RGB(0, 235, 255),
            currentLcdTheme: 'Sony ES Blue',
            backgroundEnabled: true,
            blurEnabled: true,
            blurRadius: 240,
            darkenValue: 10,
            albumArtEnabled: false
        };

        switch (modeId) {
            case 0:
                return Object.assign(base, {
                    layoutAlignH: 1,
                    layoutAlignV: 0,
                    syncLcdTheme: false,
                    useCustomTextColor: false,
                    textShadowEnabled: true,
                    extraInfoEnabled: true,
                    backgroundEnabled: true,
                    blurEnabled: true,
                    blurRadius: 240,
                    darkenValue: 10,
                    albumArtEnabled: true
                });

            case 1:
                return Object.assign(base, {
                    layoutAlignH: 1,
                    layoutAlignV: 0,
                    syncLcdTheme: true,
                    useCustomTextColor: false,
                    textShadowEnabled: true,
                    titleFontSize: 36,
                    artistFontSize: 24,
                    extraFontSize: 18,
                    backgroundEnabled: false,
                    blurEnabled: true,
                    blurRadius: 240,
                    darkenValue: 15,
                    albumArtEnabled: false
                });

            case 2:
                return Object.assign(base, {
                    layoutAlignH: 1,
                    layoutAlignV: 0,
                    syncLcdTheme: true,
                    useCustomTextColor: false,
                    textShadowEnabled: false,
                    backgroundEnabled: false,
                    blurEnabled: true,
                    blurRadius: 245,
                    darkenValue: 20,
                    albumArtEnabled: false
                });

            case 3:
                return Object.assign(base, {
                    layoutAlignH: 1,
                    layoutAlignV: 0,
                    syncLcdTheme: false,
                    useCustomTextColor: true,
                    customTextColor: GdiUtils.RGB(240, 235, 220),
                    textShadowEnabled: true,
                    titleFontSize: 34,
                    artistFontSize: 22,
                    extraFontSize: 16,
                    backgroundEnabled: false,
                    blurEnabled: true,
                    blurRadius: 220,
                    darkenValue: 25,
                    albumArtEnabled: false
                });

            case 4:
                return Object.assign(base, {
                    layoutAlignH: 0,
                    layoutAlignV: 0,
                    syncLcdTheme: true,
                    currentLcdTheme: 'Sony ES Blue',
                    useCustomTextColor: false,
                    textShadowEnabled: false,
                    titleFontSize: 28,
                    artistFontSize: 24,
                    extraFontSize: 18,
                    backgroundEnabled: false,
                    blurEnabled: true,
                    blurRadius: 250,
                    darkenValue: 15,
                    albumArtEnabled: false
                });

            default:
                return base;
        }
    }

    static LCD_THEMES = [
        { name: 'Classic Green',   color: GdiUtils.RGB(30, 180, 30) },
        { name: 'Retro Amber',     color: GdiUtils.RGB(190, 110, 0) },
        { name: 'Cyber Blue',      color: GdiUtils.RGB(0, 130, 200) },
        { name: 'Cool Blue',       color: GdiUtils.RGB(100, 180, 215) },
        { name: 'Deep Red',        color: GdiUtils.RGB(170, 15, 15) },
        { name: 'Steel Grey',      color: GdiUtils.RGB(160, 160, 160) },
        { name: 'Night Purple',    color: GdiUtils.RGB(120, 60, 180) },
        { name: 'Dim White',       color: GdiUtils.RGB(180, 180, 180) },
        { name: 'Pioneer Amber',   color: GdiUtils.RGB(255, 178, 45) },
        { name: 'Technics Green',  color: GdiUtils.RGB(80, 248, 128) },
        { name: 'Sony ES Blue',    color: GdiUtils.RGB(68, 180, 255) },
        { name: 'Yamaha Ice',      color: GdiUtils.RGB(96, 242, 234) },
        { name: 'Kenwood Red',     color: GdiUtils.RGB(255, 79, 57) },
        { name: 'Sansui Lime',     color: GdiUtils.RGB(196, 244, 52) },
        { name: 'Marantz Blue',    color: GdiUtils.RGB(88, 126, 255) },
        { name: 'Akai Orange',     color: GdiUtils.RGB(255, 130, 28) },
        { name: 'Sharp Aqua',      color: GdiUtils.RGB(20, 239, 229) },
        { name: 'Aiwa VFD',        color: GdiUtils.RGB(52, 222, 183) },
        { name: 'Nakamichi Gold',  color: GdiUtils.RGB(247, 193, 67) },
        { name: 'JVC Violet',      color: GdiUtils.RGB(210, 102, 255) }
    ];

    static GLITCH_CHROMA = GdiUtils.RGB(220, 225, 230);
    static GLITCH_SHIFT_COLORS = [
        GdiUtils.RGB(100, 200, 255), GdiUtils.RGB(180, 200, 230),
        GdiUtils.RGB(150, 255, 150), GdiUtils.RGB(255, 255, 100),
        GdiUtils.RGB(255, 100, 100)
    ];
    static GLITCH_SLICE_COLORS = [
        GdiUtils.RGB(100, 180, 255), GdiUtils.RGB(180, 200, 230),
        GdiUtils.RGB(200, 210, 220), GdiUtils.RGB(120, 160, 220),
        GdiUtils.RGB(150, 255, 150), GdiUtils.RGB(255, 255, 100),
        GdiUtils.RGB(255, 100, 100)
    ];
    static GLITCH_TINT_COLORS = [
        GdiUtils.RGB(100, 180, 255), GdiUtils.RGB(180, 200, 230),
        GdiUtils.RGB(200, 210, 220), GdiUtils.RGB(150, 170, 210),
        GdiUtils.RGB(100, 255, 100), GdiUtils.RGB(255, 255, 100),
        GdiUtils.RGB(255, 100, 100)
    ];
    static GLITCH_BLOCK_COLORS = [
        GdiUtils.RGB(0x64, 0xB4, 0xFF), GdiUtils.RGB(0xB4, 0xC8, 0xE6),
        GdiUtils.RGB(0xD2, 0xDA, 0xE6), GdiUtils.RGB(0x78, 0x88, 0xB8),
        GdiUtils.RGB(0xA0, 0xB0, 0xC8), GdiUtils.RGB(0xC8, 0xD0, 0xE0),
        GdiUtils.RGB(0x50, 0xFF, 0x50), GdiUtils.RGB(0xFF, 0xFF, 0x50),
        GdiUtils.RGB(0xFF, 0x50, 0x50)
    ];

    static DEFAULTS = SettingsSchema.defaults();

    #lifecycle = PanelArtController.LIFECYCLE.BOOT;
    #dpiScale  = GdiUtils.dpiScale;
    #dirtyFlags = PanelArtController.DIRTY.ALL;

    #artGenerationToken = 0;
    #bezelLoadToken     = 0;
    #asyncArtToken      = 0;
    #asyncArtRawPath    = '';
    #initTimer          = null;
    #repaintTimer       = null;
    #pendingSearchTimer = null;
    #glitchTimer        = null;
    #slideTimer         = null;
    #slideWasHidden     = false;
    #saveTimeout        = null;
    #bezelNotifyTimeout = null;

    #fonts     = new FontRegistry(150);
    #scanner   = new ArtScanner();
    #backdrop  = new VisualBackdrop();
    #crtEngine = new CrtOverlayEngine();
    #procBezel = new ProceduralBezelEngine();
    #imgLoader = new AsyncImageLoader();

    #coverImg          = null;
    #scaledCoverBmp    = null;
    #scaledCoverRawBmp = null;
    #scaledCoverSrc    = null;
    #scaledCoverW      = 0;
    #scaledCoverH      = 0;
    #modeImg           = null;
    #scaledModeBmp     = null;
    #scaledModeRawBmp  = null;
    #scaledModeSrc     = null;
    #scaledModeW       = 0;
    #scaledModeH       = 0;
    #bezelBmp          = null;
    #hudFont           = null;

    #currentCoverPath   = '';
    #currentModeImgPath = '';
    #currentTrackPath   = '';
    #currentRawPath     = '';
    #currentArtKey      = '';
    #profileBase        = '';
    #customFolders      = [];
    #bezelNotifyText    = '';
    #opacityTarget      = null;
    #cachedBezelImages  = null;
    #cachedBezelFolder  = null;
    #slideImages        = null;

    #mouseX             = -1;
    #mouseY             = -1;

    #glitchFrame    = 0;
    #glitchBlackout = false;

    #textBlockBmp    = null;
    #textBlockRawBmp = null;
    #textBlockX      = 0;
    #textBlockY      = 0;
    #textBlockW      = 0;
    #textBlockH      = 0;

    #compoundTf = fb.TitleFormat('$directory_path(%path%)\x01%artist%\x01%album%\x01$directory(%path%)\x01%title%\x01%date%\x01%length%\x01%album artist%\x01%discnumber%\x01%tracknumber%');

    #trackInfo = { title: 'No track playing', artist: '', album: '', trackLine: '', extra: '' };
    #layout = {
        artRect: { x: 0, y: 0, w: 0, h: 0 }
    };

    config = { ...PanelArtController.DEFAULTS };

    constructor() {
        this.#dpiScale = GdiUtils.dpiScale;

        let p = fb.ProfilePath || '';
        if (p && !p.endsWith('\\') && !p.endsWith('/')) p += '\\';
        this.#profileBase = p;

        this.#loadProperties();
        this.#loadCustomFolders();
    }

    get isLive() {
        return this.#lifecycle === PanelArtController.LIFECYCLE.LIVE;
    }

    scale(size) {
        return Math.round(size * this.#dpiScale);
    }

    init() {
        this.#lifecycle = PanelArtController.LIFECYCLE.INIT;
        this.loadBezel();
        this.#rebuildOverlay();
        this.#applyTextMode(this.config.textDisplayMode);

        this.#lifecycle = PanelArtController.LIFECYCLE.LIVE;
        window.Repaint();

        this.#initTimer = window.SetTimeout(() => {
            this.#initTimer = null;
            if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) return;
            if (this.config.slideMode) {
                this.startSlideMode(false);
            } else if (this.config.imageMode) {
                this.startImageMode(false);
            } else {
                try {
                    if (fb.IsPlaying) this.loadArtworkForTrack(fb.GetNowPlaying(), false);
                    else this.clearTrackDisplay();
                } catch {
                    this.clearTrackDisplay();
                }
            }
        }, 0);
    }

    requestRepaint() {
        if (this.#repaintTimer || this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE ||
            !window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
        this.#repaintTimer = window.SetTimeout(() => {
            this.#repaintTimer = null;
            if (this.#lifecycle === PanelArtController.LIFECYCLE.LIVE &&
                window.IsVisible && window.Width > 0 && window.Height > 0) {
                window.Repaint();
            }
        }, 0);
    }

    #loadProperties() {
        this.config = SettingsSchema.loadProperties(PanelArtController.DEFAULTS);
        if (!this.config.bezelFolder) {
            this.config.bezelFolder = PanelArtController.DEFAULTS.bezelFolder;
        }
    }

    resolveProfileFolder(pathStr) {
        const clean = GdiUtils.sanitizePath(pathStr);
        if (!clean) return '';
        if (/^profile(?:[\\\/]|$)/i.test(clean)) {
            const sub = clean.replace(/^profile[\\\/]?/i, '').replace(/\//g, '\\');
            return GdiUtils.sanitizePath(`${this.#profileBase}${sub}`);
        }
        return clean;
    }

    #stripBezelExt(name) {
        const s = String(name || '');
        const low = s.toLowerCase();
        for (const ext of PanelArtController.BEZEL_EXTS) {
            if (low.endsWith(ext)) return s.slice(0, -ext.length);
        }
        return s;
    }

    #loadCustomFolders() {
        this.#scanner.clearCaches();
        try {
            const raw = window.GetProperty('PA.CustomFolders', '[]');
            const parsed = JSON.parse(raw);
            this.#customFolders = Array.isArray(parsed)
                ? parsed.map(GdiUtils.sanitizePath).filter(p => p && utils.IsDirectory(this.resolveProfileFolder(p)))
                : [];
        } catch {
            this.#customFolders = [];
        }
    }

    saveAll() {
        this.#saveTextModeConfig(this.config.textDisplayMode);
        SettingsSchema.saveProperties(this.config);
        window.SetProperty('PA.CustomFolders', JSON.stringify(this.#customFolders));
    }

    requestSave() {
        if (this.#saveTimeout) {
            window.ClearTimeout(this.#saveTimeout);
            this.#saveTimeout = null;
        }
        if (this.#lifecycle === PanelArtController.LIFECYCLE.SHUTDOWN) return;

        this.#saveTimeout = window.SetTimeout(() => {
            this.#saveTimeout = null;
            if (this.#lifecycle === PanelArtController.LIFECYCLE.SHUTDOWN) return;
            this.saveAll();
        }, 500);
    }

    getHudFont() {
        this.#hudFont ??= gdi.Font('Segoe UI', Math.max(9, this.scale(12)));
        return this.#hudFont;
    }

    #showToast(text) {
        this.#bezelNotifyText = text;
        if (this.#bezelNotifyTimeout) window.ClearTimeout(this.#bezelNotifyTimeout);
        this.#bezelNotifyTimeout = window.SetTimeout(() => {
            this.#bezelNotifyText = '';
            this.#bezelNotifyTimeout = null;
            if (this.#lifecycle === PanelArtController.LIFECYCLE.LIVE && window.IsVisible) window.Repaint();
        }, 1500);
        if (window.IsVisible) window.Repaint();
    }

    #resolveProcBezelAccent() {
        if (this.config.procBezelAccentSync) {
            const crtPal = CrtOverlayEngine.getPhosphor(this.config);
            if (crtPal) return crtPal.text;
            return this.config.phosphorTheme === PanelArtController.PHOSPHOR_THEMES.length
                ? this.config.customPhosphorColor
                : PanelArtController.PHOSPHOR_THEMES[this.config.phosphorTheme].color;
        }
        return this.config.procBezelColor;
    }

    #disposeTextBlock() {
        if (this.#textBlockRawBmp) {
            try { this.#textBlockRawBmp.Dispose(); } catch {}
            this.#textBlockRawBmp = null;
        }
        if (this.#textBlockBmp) {
            try { this.#textBlockBmp.Dispose(); } catch {}
            this.#textBlockBmp = null;
        }
    }

    #disposeScaledCover() {
        if (this.#scaledCoverRawBmp) {
            try { this.#scaledCoverRawBmp.Dispose(); } catch {}
            this.#scaledCoverRawBmp = null;
        }
        if (this.#scaledCoverBmp) {
            try { this.#scaledCoverBmp.Dispose(); } catch {}
            this.#scaledCoverBmp = null;
        }
        this.#scaledCoverSrc = null;
        this.#scaledCoverW   = 0;
        this.#scaledCoverH   = 0;
    }

    #ensureScaledCover(ar) {
        if (!this.#coverImg || !this.config.albumArtEnabled || ar.w <= 0 || ar.h <= 0) {
            this.#disposeScaledCover();
            return null;
        }
        if (this.#scaledCoverBmp && this.#scaledCoverSrc === this.#coverImg &&
            this.#scaledCoverW === ar.w && this.#scaledCoverH === ar.h) {
            return this.#scaledCoverBmp;
        }
        this.#disposeScaledCover();
        try {
            const resized = this.#coverImg.Resize(ar.w, ar.h, 2);
            if (!resized || resized.Width <= 0 || resized.Height <= 0) {
                if (resized && typeof resized.Dispose === 'function') { try { resized.Dispose(); } catch {} }
                return null;
            }
            this.#scaledCoverBmp = resized;
            this.#scaledCoverSrc = this.#coverImg;
            this.#scaledCoverW   = ar.w;
            this.#scaledCoverH   = ar.h;
            if (typeof this.#scaledCoverBmp.CreateRawBitmap === 'function') {
                try { this.#scaledCoverRawBmp = this.#scaledCoverBmp.CreateRawBitmap(); } catch { this.#scaledCoverRawBmp = null; }
            }
            return this.#scaledCoverBmp;
        } catch {
            this.#disposeScaledCover();
            return null;
        }
    }

    #disposeScaledMode() {
        if (this.#scaledModeRawBmp) {
            try { this.#scaledModeRawBmp.Dispose(); } catch {}
            this.#scaledModeRawBmp = null;
        }
        if (this.#scaledModeBmp) {
            try { this.#scaledModeBmp.Dispose(); } catch {}
            this.#scaledModeBmp = null;
        }
        this.#scaledModeSrc = null;
        this.#scaledModeW   = 0;
        this.#scaledModeH   = 0;
    }

    #ensureScaledMode(dw, dh) {
        if (!this.#modeImg || dw <= 0 || dh <= 0) {
            this.#disposeScaledMode();
            return null;
        }
        if (this.#scaledModeBmp && this.#scaledModeSrc === this.#modeImg &&
            this.#scaledModeW === dw && this.#scaledModeH === dh) {
            return this.#scaledModeBmp;
        }
        this.#disposeScaledMode();
        try {
            const resized = this.#modeImg.Resize(dw, dh, 2);
            if (!resized || resized.Width <= 0 || resized.Height <= 0) {
                if (resized && typeof resized.Dispose === 'function') { try { resized.Dispose(); } catch {} }
                return null;
            }
            this.#scaledModeBmp = resized;
            this.#scaledModeSrc = this.#modeImg;
            this.#scaledModeW   = dw;
            this.#scaledModeH   = dh;
            if (typeof this.#scaledModeBmp.CreateRawBitmap === 'function') {
                try { this.#scaledModeRawBmp = this.#scaledModeBmp.CreateRawBitmap(); } catch { this.#scaledModeRawBmp = null; }
            }
            return this.#scaledModeBmp;
        } catch {
            this.#disposeScaledMode();
            return null;
        }
    }

    getBezelImages(forceReload = false) {
        const cleanFolder = this.resolveProfileFolder(this.config.bezelFolder);
        if (!cleanFolder || !utils.IsDirectory(cleanFolder)) {
            this.#cachedBezelImages = [];
            this.#cachedBezelFolder = cleanFolder;
            return this.#cachedBezelImages;
        }
        if (!forceReload && this.#cachedBezelImages !== null && this.#cachedBezelFolder === cleanFolder) {
            return this.#cachedBezelImages;
        }
        this.#cachedBezelFolder = cleanFolder;
        const sep = cleanFolder.endsWith('\\') ? '' : '\\';
        try {
            const all = utils.Glob(`${cleanFolder}${sep}*.*`);
            if (!Array.isArray(all)) {
                this.#cachedBezelImages = [];
                return this.#cachedBezelImages;
            }
            this.#cachedBezelImages = all.filter(f => {
                if (typeof f !== 'string') return false;
                const dot = f.lastIndexOf('.');
                if (dot === -1) return false;
                const ext = f.substring(dot).toLowerCase();
                return PanelArtController.BEZEL_EXTS.includes(ext);
            }).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
            return this.#cachedBezelImages;
        } catch {
            this.#cachedBezelImages = [];
            return this.#cachedBezelImages;
        }
    }

    listBezelNames(forceReload = false) {
        return this.getBezelImages(forceReload).map(p => {
            const name = p.substring(p.lastIndexOf('\\') + 1);
            return this.#stripBezelExt(name);
        });
    }

    resolveBezelPath(name) {
        const folder = this.resolveProfileFolder(this.config.bezelFolder);
        if (!folder || !name) return null;
        const cachedList = this.getBezelImages(false);
        const lower = name.toLowerCase();

        for (let i = 0; i < cachedList.length; i++) {
            const fullPath = cachedList[i];
            const fileName = fullPath.substring(fullPath.lastIndexOf('\\') + 1);
            const baseName = this.#stripBezelExt(fileName);
            if (fileName.toLowerCase() === lower || baseName.toLowerCase() === lower) {
                return fullPath;
            }
        }

        const base = folder.endsWith('\\') ? folder : `${folder}\\`;
        for (const ext of PanelArtController.BEZEL_EXTS) {
            if (lower.endsWith(ext) && utils.IsFile(`${base}${name}`)) return `${base}${name}`;
        }
        for (const ext of PanelArtController.BEZEL_EXTS) {
            const p = `${base}${name}${ext}`;
            if (utils.IsFile(p)) return p;
        }
        return null;
    }

    loadBezel() {
        const bezelToken = ++this.#bezelLoadToken;
        if (!this.config.bezelEnabled || !this.config.bezelFile) {
            if (this.#bezelBmp) { try { this.#bezelBmp.Dispose(); } catch {} this.#bezelBmp = null; }
            this.#backdrop.resetFailures();
            return;
        }

        const target = this.resolveBezelPath(this.config.bezelFile);
        if (!target) {
            if (this.#bezelBmp) { try { this.#bezelBmp.Dispose(); } catch {} this.#bezelBmp = null; }
            this.config.bezelEnabled = false;
            this.config.bezelFile = '';
            this.#backdrop.resetFailures();
            this.requestSave();
            return;
        }

        this.#imgLoader.load(target).then((img) => {
            if (this.#lifecycle === PanelArtController.LIFECYCLE.SHUTDOWN || bezelToken !== this.#bezelLoadToken || !this.config.bezelEnabled) {
                if (img) { try { img.Dispose(); } catch {} }
                return;
            }
            if (this.#bezelBmp) { try { this.#bezelBmp.Dispose(); } catch {} this.#bezelBmp = null; }
            if (img && img.Width > 0 && img.Height > 0) {
                this.#bezelBmp = img;
            } else {
                if (img) { try { img.Dispose(); } catch {} }
                this.config.bezelEnabled = false;
                this.config.bezelFile = '';
                this.requestSave();
            }
            this.#backdrop.resetFailures();
            this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
            this.#rebuildOverlay();
            window.Repaint();
        });
    }

    cycleBezel(direction) {
        const bezelNames = this.listBezelNames(true);
        if (!bezelNames.length) {
            this.#showToast('Bezel: No bezels found');
            return;
        }

        let currentIdx = 0;
        if (this.config.bezelEnabled && this.config.bezelFile) {
            const curClean = this.#stripBezelExt(this.config.bezelFile).toLowerCase();
            const found = bezelNames.findIndex(n => n.toLowerCase() === curClean);
            if (found !== -1) currentIdx = found + 1;
        }

        const count = bezelNames.length + 1;
        const nextIdx = (currentIdx + direction + count) % count;

        let chosen = 'None';
        if (nextIdx === 0) {
            this.config.bezelEnabled = false;
            this.config.bezelFile = '';
        } else {
            chosen = bezelNames[nextIdx - 1];
            this.config.bezelEnabled = true;
            this.config.bezelFile = chosen;
        }

        this.loadBezel();
        this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
        this.requestSave();
        this.#showToast(`Bezel: ${chosen}`);
    }

    cycleProcBezel(direction) {
        const names = ProceduralBezelEngine.PRESET_NAMES;
        const count = names.length;
        const currentIdx = GdiUtils.clamp(this.config.procBezelMode | 0, 0, count - 1);
        const nextIdx = (currentIdx + direction + count) % count;

        this.config.procBezelMode = nextIdx;
        this.#procBezel.invalidate();
        this.#crtEngine.invalidate();
        this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);
        this.requestSave();
        this.#showToast(`Proc Bezel: ${names[nextIdx]}`);
    }

    cycleProcBezelFrameColor(direction) {
        const colors = ProceduralBezelEngine.FRAME_COLORS;
        const count = colors.length;
        const cur = this.config.procBezelColorMode | 0;
        const nextIdx = cur >= count
            ? (direction > 0 ? 0 : count - 1)
            : (cur + direction + count) % count;

        this.config.procBezelColorMode = nextIdx;
        this.#procBezel.invalidate();
        this.requestSave();
        const label = colors[nextIdx].name;
        this.#showToast(this.config.procBezelMode === 0 ? `Frame Colour: ${label} (Bezel Off)` : `Frame Colour: ${label}`);
    }

    toggleCrtMode() {
        this.config.crtMode = !this.config.crtMode;
        this.requestSave();
        this.applyCrtChange();
        this.#showToast(`CRT Mode: ${this.config.crtMode ? 'ON' : 'OFF'}`);
    }

    applyCrtChange() {
        this.#crtEngine.invalidate();
        this.#procBezel.invalidate();
        this.#dirtyFlags |= (PanelArtController.DIRTY.BACKGROUND | PanelArtController.DIRTY.OVERLAY | PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);
        this.#rebuildBackground();
        this.#rebuildOverlay();
        window.Repaint();
    }

    #updateTrackMetadata(parts) {
        const rawArtist    = parts[1] ?? '';
        const rawAlbum     = parts[2] ?? '';
        const rawTitle     = parts[4] ?? '';
        const rawDate      = parts[5] ?? '';
        const rawLen       = parts[6] ?? '';
        const rawAlbArtist = parts[7] ?? '';
        const rawDisc      = (parts[8] ?? '').trim();
        const rawTrack     = (parts[9] ?? '').trim();

        this.#trackInfo.title  = rawTitle || 'Playing';
        this.#trackInfo.artist = rawAlbArtist || rawArtist || 'Unknown Artist';
        this.#trackInfo.album  = rawAlbum;

        let fullTrackStr = '';
        if (rawDisc) {
            fullTrackStr += `Disc ${rawDisc} \u2013 `;
        }
        if (rawTrack) {
            const padTrack = rawTrack.length === 1 ? `0${rawTrack}` : rawTrack;
            fullTrackStr += `Track ${padTrack}: `;
        }
        fullTrackStr += (rawTitle || 'Playing');
        this.#trackInfo.trackLine = fullTrackStr;

        const extraParts = [rawAlbum.trim(), rawDate.trim(), rawLen.trim()].filter(Boolean);
        this.#trackInfo.extra = extraParts.join(' | ');
    }

    #requestEmbeddedArt(asyncHandle, token) {
        this.#asyncArtToken = token;
        this.#asyncArtRawPath = asyncHandle.RawPath || '';
        if (typeof utils.GetAlbumArtAsyncV2 === 'function') {
            utils.GetAlbumArtAsyncV2(window.ID, asyncHandle, 0, false, false, false)
                .then((res) => {
                    this.onAlbumArtDone(asyncHandle, 0, res?.image || null, res?.path || '');
                })
                .catch(() => {
                    this.onAlbumArtDone(asyncHandle, 0, null, '');
                });
        } else {
            utils.GetAlbumArtAsync(window.ID, asyncHandle, 0, false, false, false);
        }
    }

    isSameSelectedTrack(handle) {
        if (!handle) return false;
        try {
            if (handle.RawPath && this.#currentRawPath) {
                return handle.RawPath === this.#currentRawPath;
            }
            return Boolean(handle.Path && handle.Path === this.#currentTrackPath);
        } catch {
            return false;
        }
    }

    loadArtworkForTrack(metadb, isTrackChange = false) {
        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) return;
        const handle = this.#getSafeHandle(metadb);
        if (!handle?.Path) {
            this.clearTrackDisplay();
            return;
        }

        const trackPath = handle.Path;
        this.#currentTrackPath = trackPath;
        try { this.#currentRawPath = handle.RawPath || ''; } catch { this.#currentRawPath = ''; }

        let parts = [];
        try {
            const raw = this.#compoundTf.EvalWithMetadb(handle) ?? '';
            parts = raw.split('\x01');
        } catch {}

        const trackDir     = parts[0] ?? '';
        const rawArtist    = parts[1] ?? '';
        const rawAlbum     = parts[2] ?? '';
        const rawFolder    = parts[3] ?? '';
        const rawTitle     = parts[4] ?? '';
        const rawAlbArtist = parts[7] ?? '';
        const rawDisc      = (parts[8] ?? '').trim();

        this.#updateTrackMetadata(parts);

        if (isTrackChange && this.config.glitchEnabled) {
            this.triggerGlitch();
        }

        if (this.config.imageMode || this.config.slideMode) {
            this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
            window.Repaint();
            return;
        }

        const artKey = this.#scanner.getArtworkIdentityKey(trackDir, rawAlbum, rawDisc, rawTitle || trackPath);

        if (this.#currentArtKey && artKey === this.#currentArtKey) {
            this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
            window.Repaint();
            return;
        }

        this.#currentArtKey = artKey;
        this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;

        const thisToken = ++this.#artGenerationToken;
        this.#asyncArtToken = 0;
        this.#asyncArtRawPath = '';
        if (this.#pendingSearchTimer) { window.ClearTimeout(this.#pendingSearchTimer); this.#pendingSearchTimer = null; }

        const cached = this.#scanner.getArtFromMemoryCache(artKey);
        if (cached) {
            if (cached.isNone) {
                this.applyNewArtwork(null, thisToken);
                return;
            }
            if (cached.embedded) {
                window.Repaint();
                try {
                    if (handle?.Path) {
                        this.#requestEmbeddedArt(handle, thisToken);
                        return;
                    }
                } catch {}
                this.applyNewArtwork(null, thisToken);
                return;
            }
            this.applyNewArtwork(cached.path, thisToken);
            return;
        }

        window.Repaint();

        this.#pendingSearchTimer = window.SetTimeout(() => {
            this.#pendingSearchTimer = null;
            if (thisToken !== this.#artGenerationToken || this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) return;

            const fastCover = this.#scanner.getFastCover(trackDir);
            if (fastCover) {
                this.#scanner.setArtMemoryCache(artKey, fastCover);
                this.applyNewArtwork(fastCover, thisToken);
                return;
            }

            const deadline = Date.now() + 25;
            let coverPath = null;
            const artistVariants = this.#scanner.cleanVariants(rawArtist);
            if (rawAlbArtist && rawAlbArtist !== rawArtist) {
                for (const v of this.#scanner.cleanVariants(rawAlbArtist)) {
                    if (!artistVariants.includes(v)) artistVariants.push(v);
                }
            }
            const albumVariants  = this.#scanner.cleanVariants(rawAlbum);
            const folderVariants = this.#scanner.cleanVariants(rawFolder);

            const specificPatterns = [];
            for (const art of artistVariants) {
                for (const alb of albumVariants) {
                    specificPatterns.push(`${art} - ${alb}`, `${art}_${alb}`, `${art} ${alb}`, `${alb} - ${art}`);
                }
            }
            specificPatterns.push(...albumVariants, ...artistVariants);

            if (trackDir && utils.IsDirectory(trackDir) && Date.now() <= deadline) {
                coverPath = this.#scanner.searchDirectory(trackDir, specificPatterns, true, false, this.config.customFolderDepth, deadline);
            }

            if (!coverPath && this.#customFolders.length > 0 && Date.now() <= deadline) {
                for (const cFolder of this.#customFolders) {
                    if (Date.now() > deadline) break;
                    const resolvedCustom = this.resolveProfileFolder(cFolder);
                    if (!resolvedCustom) continue;
                    coverPath = this.#scanner.findInCustomFolder(resolvedCustom, artistVariants, albumVariants, folderVariants, specificPatterns, this.config.customFolderDepth, deadline);
                    if (coverPath) break;
                }
            }

            if (thisToken !== this.#artGenerationToken || this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) return;

            if (coverPath) {
                this.#scanner.setArtMemoryCache(artKey, coverPath);
                this.applyNewArtwork(coverPath, thisToken);
                return;
            }

            try {
                if (handle?.Path) {
                    this.#requestEmbeddedArt(handle, thisToken);
                } else {
                    this.applyNewArtwork(null, thisToken);
                }
            } catch {
                this.applyNewArtwork(null, thisToken);
            }
        }, 15);
    }

    applyNewArtwork(coverPath, token) {
        if (token && token !== this.#artGenerationToken) return;

        if (coverPath && coverPath === this.#currentCoverPath && this.#coverImg) {
            this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
            if (!this.#backdrop.cacheBmp) this.#rebuildBackground();
            window.Repaint();
            return;
        }

        if (!coverPath) {
            const hadCover = Boolean(this.#coverImg);
            this.#disposeScaledCover();
            if (this.#coverImg) { try { this.#coverImg.Dispose(); } catch {} this.#coverImg = null; }
            this.#currentCoverPath = '';
            if (hadCover) {
                this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT | PanelArtController.DIRTY.BACKGROUND);
                this.#rebuildBackground();
            } else {
                this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                if (!this.#backdrop.cacheBmp) this.#rebuildBackground();
            }
            window.Repaint();
            return;
        }

        const expectedToken = token ?? this.#artGenerationToken;
        this.#imgLoader.load(coverPath).then((img) => {
            if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE || expectedToken !== this.#artGenerationToken) {
                if (img) { try { img.Dispose(); } catch {} }
                return;
            }

            const validImg = (img && img.Width > 0 && img.Height > 0) ? img : null;
            if (img && !validImg) { try { img.Dispose(); } catch {} }

            this.#disposeScaledCover();
            if (this.#coverImg) { try { this.#coverImg.Dispose(); } catch {} this.#coverImg = null; }
            this.#currentCoverPath = '';

            if (validImg) {
                this.#coverImg = validImg;
                this.#currentCoverPath = coverPath;
            }

            this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT | PanelArtController.DIRTY.BACKGROUND);
            this.#rebuildBackground();
            window.Repaint();
        });
    }

    refreshColours() {
        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) return;
        if (this.config.bgUseUIColor) {
            this.#dirtyFlags |= (PanelArtController.DIRTY.BACKGROUND | PanelArtController.DIRTY.TEXT);
            this.#rebuildBackground();
        }
        this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
        this.#rebuildOverlay();
        window.Repaint();
    }

    #rebuildBackground() {
        if (this.config.imageMode || this.config.slideMode) {
            this.#dirtyFlags &= ~PanelArtController.DIRTY.BACKGROUND;
            return;
        }

        const crtPal = CrtOverlayEngine.getPhosphor(this.config);
        const shouldBlur = this.config.backgroundEnabled && !this.config.bgUseUIColor;
        const blurR = (shouldBlur && this.config.blurEnabled) ? this.config.blurRadius : 0;

        this.#backdrop.rebuildBlur(
            shouldBlur ? this.#coverImg : null,
            window.Width,
            window.Height,
            blurR
        );

        this.#backdrop.rebuildCache(
            window.Width,
            window.Height,
            this.config.bgUseUIColor,
            this.config.customBgColor,
            this.config.backgroundEnabled,
            this.config.darkenValue,
            this.#getSafeUIColour(),
            crtPal
        );

        this.#dirtyFlags &= ~PanelArtController.DIRTY.BACKGROUND;
    }

    #rebuildOverlay() {
        const themeColor = this.config.phosphorTheme === PanelArtController.PHOSPHOR_THEMES.length
            ? this.config.customPhosphorColor
            : PanelArtController.PHOSPHOR_THEMES[this.config.phosphorTheme].color;

        const curClean = this.#stripBezelExt(this.config.bezelFile).toLowerCase();
        const useNineSlice = Boolean(this.config.bezelNineSlice || /_9s$/i.test(curClean));
        const crtScanActive = Boolean(this.config.crtMode && this.config.crtScanlines !== false);

        const overlayCfg = {
            ...this.config,
            showScanlines: this.config.showScanlines && !crtScanActive,
            showPhosphor:  this.config.showPhosphor  && !this.config.crtMode,
            phosphorColor: themeColor,
            useNineSlice
        };

        this.#backdrop.rebuildOverlay(window.Width, window.Height, overlayCfg, this.#dpiScale);
        this.#backdrop.rebuildFrame(window.Width, window.Height, overlayCfg, this.#bezelBmp, this.#dpiScale);
        if (!this.#backdrop.needsOverlayRebuild(window.Width, window.Height)) {
            this.#dirtyFlags &= ~PanelArtController.DIRTY.OVERLAY;
        }
    }

    clearTrackDisplay() {
        if (this.#lifecycle === PanelArtController.LIFECYCLE.SHUTDOWN) return;
        this.#currentTrackPath    = '';
        this.#currentRawPath      = '';
        this.#trackInfo.title     = 'No track playing';
        this.#trackInfo.artist    = '';
        this.#trackInfo.album     = '';
        this.#trackInfo.trackLine = '';
        this.#trackInfo.extra     = '';
        this.#disposeTextBlock();

        if (this.config.imageMode || this.config.slideMode) {
            this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
            window.Repaint();
            return;
        }

        this.#currentCoverPath = '';
        this.#currentArtKey    = '';
        this.#artGenerationToken++;
        this.#asyncArtToken = 0;
        this.#asyncArtRawPath = '';

        if (this.#pendingSearchTimer) { window.ClearTimeout(this.#pendingSearchTimer); this.#pendingSearchTimer = null; }
        this.#disposeScaledCover();
        if (this.#coverImg) { try { this.#coverImg.Dispose(); } catch {} this.#coverImg = null; }

        this.#dirtyFlags = PanelArtController.DIRTY.ALL;
        this.#backdrop.dispose();
        this.#rebuildBackground();
        window.Repaint();
    }

    triggerGlitch() {
        if (!this.config.glitchEnabled || !window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
        if (this.#glitchTimer) {
            window.ClearInterval(this.#glitchTimer);
            this.#glitchTimer = null;
        }

        let count = 0;
        const totalFrames = 6;

        this.#glitchTimer = window.SetInterval(() => {
            count++;
            if (count >= totalFrames || !window.IsVisible || window.Width <= 0 || window.Height <= 0 || this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) {
                this.#glitchFrame = 0;
                this.#glitchBlackout = false;
                window.ClearInterval(this.#glitchTimer);
                this.#glitchTimer = null;
                if (window.IsVisible && window.Width > 0 && window.Height > 0 && this.#lifecycle === PanelArtController.LIFECYCLE.LIVE) window.Repaint();
            } else {
                this.#glitchFrame = Math.random() * 0.65 + 0.35;
                this.#glitchBlackout = (count === 2 || count === 3);
                window.Repaint();
            }
        }, 26);
    }

    #drawGlitch(gr, w, h, intensity) {
        if (intensity <= 0) return;
        const pad = this.scale(this.config.borderSize) || 0;
        const gx = Math.max(pad, 0), gy = Math.max(pad, 0);
        const gw = Math.max(1, w - pad * 2);
        const gh = Math.max(1, h - pad * 2);

        const stepH = Math.max(2, this.scale(3));
        const scanOff = Math.floor(Math.random() * stepH);
        for (let y = gy + scanOff; y < gy + gh; y += stepH) {
            gr.FillSolidRect(gx, y, gw, Math.max(1, this.scale(1)), GdiUtils.setAlpha(GdiUtils.RGB(0, 0, 0), Math.floor(Math.random() * 50) + 40));
        }

        const maxShift = Math.floor(gw * 0.12);
        const shift    = Math.floor(Math.random() * maxShift);
        const shiftDir = Math.random() > 0.5 ? 1 : -1;

        if (intensity > 0.25) {
            const col1 = PanelArtController.GLITCH_SHIFT_COLORS[Math.floor(Math.random() * PanelArtController.GLITCH_SHIFT_COLORS.length)];
            const col2 = PanelArtController.GLITCH_SHIFT_COLORS[Math.floor(Math.random() * PanelArtController.GLITCH_SHIFT_COLORS.length)];
            const sx1  = gx + shift * shiftDir,  rw1 = gw - shift;
            const sx2  = gx + shift * -shiftDir, rw2 = gw - shift;
            if (rw1 > 0) gr.FillSolidRect(Math.max(sx1, gx), gy, rw1, gh, GdiUtils.setAlpha(col1, Math.floor(intensity * 70)));
            gr.FillSolidRect(gx, gy, gw, gh, GdiUtils.setAlpha(PanelArtController.GLITCH_CHROMA, 5));
            if (rw2 > 0) gr.FillSolidRect(Math.max(sx2, gx), gy, rw2, gh, GdiUtils.setAlpha(col2, Math.floor(intensity * 70)));
        }

        const numSlices = Math.floor(intensity * 7) + 2;
        for (let i = 0; i < numSlices; i++) {
            const sy = gy + Math.floor(Math.random() * gh);
            const sh = Math.floor(Math.random() * this.scale(16)) + 2;
            const ms = Math.floor(gw * 0.12);
            let sx   = gx + (Math.floor(Math.random() * ms * 2) - ms);
            let dw   = gw;
            if (sx < gx) { dw -= (gx - sx); sx = gx; }
            if (sx + dw > gx + gw) dw = gx + gw - sx;
            if (dw > 0) {
                const col = PanelArtController.GLITCH_SLICE_COLORS[Math.floor(Math.random() * PanelArtController.GLITCH_SLICE_COLORS.length)];
                gr.FillSolidRect(sx, sy, dw, sh, GdiUtils.setAlpha(col, 130));
            }
        }

        const numBlocks = Math.floor(intensity * 32) + 2;
        for (let i = 0; i < numBlocks; i++) {
            const bh = Math.floor(Math.random() * gh * 0.06) + 2;
            const bw = Math.floor(Math.random() * gw * 0.12) + 4;
            const maxSpanY = Math.max(0, gh - bh);
            const maxSpanX = Math.max(0, gw - bw);
            const by = gy + (maxSpanY > 0 ? Math.floor(Math.random() * maxSpanY) : 0);
            const bx = gx + (maxSpanX > 0 ? Math.floor(Math.random() * maxSpanX) : 0);
            const col = PanelArtController.GLITCH_BLOCK_COLORS[Math.floor(Math.random() * PanelArtController.GLITCH_BLOCK_COLORS.length)];
            const r = Math.floor(((col >>> 16) & 0xFF) * 0.90);
            const g = Math.floor(((col >>>  8) & 0xFF) * 0.90);
            const b = Math.floor((col & 255) * 0.90);
            gr.FillSolidRect(bx, by, bw, bh, GdiUtils.RGB(r, g, b));
        }

        const numInterference = Math.floor(intensity * 12) + 4;
        for (let i = 0; i < numInterference; i++) {
            const iy = gy + Math.floor(Math.random() * gh);
            const ih = Math.floor(Math.random() * 2) + 1;
            const col = PanelArtController.GLITCH_TINT_COLORS[Math.floor(Math.random() * PanelArtController.GLITCH_TINT_COLORS.length)];
            gr.FillSolidRect(gx, iy, gw, ih, GdiUtils.setAlpha(col, Math.floor(Math.random() * 60) + 40));
        }
    }

    #getSafeHandle(metadb) {
        if (metadb) {
            try { if (metadb.Path) return metadb; } catch {}
        }
        if (fb.IsPlaying) {
            try { const h = fb.GetNowPlaying(); if (h?.Path) return h; } catch {}
        }
        try { const s = fb.GetSelection(); if (s?.Path) return s; } catch {}
        return null;
    }

    #getSafeUIColour() {
        try {
            return window.InstanceType === 1 ? window.GetColourDUI(1) : window.GetColourCUI(3);
        } catch {
            return GdiUtils.RGB(32, 32, 32);
        }
    }

    startImageMode(interactive = true) {
        this.stopSlideMode(false);
        const thisToken = ++this.#artGenerationToken;
        let images = this.#scanner.getFolderImagesList(this.resolveProfileFolder(this.config.imageFolder));

        if (!images.length) {
            if (interactive) {
                const f = GdiUtils.prompt('No images found in image folder. Enter a valid path:', 'Set Image Folder', this.config.imageFolder);
                if (this.#lifecycle === PanelArtController.LIFECYCLE.SHUTDOWN) return;
                if (f) {
                    const cleaned = GdiUtils.sanitizePath(f);
                    const resolved = this.resolveProfileFolder(cleaned);
                    if (resolved && utils.IsDirectory(resolved)) {
                        this.config.imageFolder = cleaned;
                        this.saveAll();
                        images = this.#scanner.getFolderImagesList(resolved);
                    }
                }
            }
            if (!images.length) {
                this.config.imageMode = false;
                this.requestSave();
                if (fb.IsPlaying) this.loadArtworkForTrack(fb.GetNowPlaying(), false);
                else this.clearTrackDisplay();
                return;
            }
        }

        const pick = images[Math.floor(Math.random() * images.length)];
        this.config.imageMode = true;
        this.requestSave();

        this.#imgLoader.load(pick.path).then((img) => {
            if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE || thisToken !== this.#artGenerationToken || !this.config.imageMode) {
                if (img) { try { img.Dispose(); } catch {} }
                return;
            }
            this.#disposeScaledMode();
            if (this.#modeImg) { try { this.#modeImg.Dispose(); } catch {} this.#modeImg = null; }
            if (img && img.Width > 0 && img.Height > 0) {
                this.#modeImg = img;
                this.#currentModeImgPath = pick.path || '';
                window.Repaint();
            } else {
                if (img) { try { img.Dispose(); } catch {} }
                this.stopImageMode(true);
            }
        });
    }

    stopImageMode(restoreTrack = true) {
        this.#artGenerationToken++;
        this.config.imageMode = false;
        this.#disposeScaledMode();
        if (this.#modeImg) { try { this.#modeImg.Dispose(); } catch {} this.#modeImg = null; this.#currentModeImgPath = ''; }
        this.requestSave();

        this.#dirtyFlags = PanelArtController.DIRTY.ALL;
        if (restoreTrack) {
            this.#currentArtKey = '';
            if (fb.IsPlaying) {
                this.loadArtworkForTrack(fb.GetNowPlaying(), false);
            } else {
                const sel = this.#getSafeHandle(null);
                if (sel) this.loadArtworkForTrack(sel, false);
                else this.clearTrackDisplay();
            }
        } else {
            window.Repaint();
        }
    }

    #pickNextSlide() {
        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE ||
            !this.config.slideMode) return;

        if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
            this.#slideWasHidden = true;
            this.#stopSlideTimerOnly();
            return;
        }

        const expectedToken = this.#artGenerationToken;

        if (!this.#slideImages || !this.#slideImages.length) {
            this.#slideImages = this.#scanner.getFolderImagesList(
                this.resolveProfileFolder(this.config.imageFolder)
            );
        }

        if (!this.#slideImages.length) {
            this.stopSlideMode(true);
            return;
        }

        if (this.#slideImages.length === 1 && this.#modeImg &&
            this.#slideImages[0].path === this.#currentModeImgPath) {
            return;
        }

        let pick;
        if (this.#slideImages.length > 1 && this.#currentModeImgPath) {
            const candidates = this.#slideImages.filter(img => img.path !== this.#currentModeImgPath);
            const pool = candidates.length ? candidates : this.#slideImages;
            pick = pool[Math.floor(Math.random() * pool.length)];
        } else {
            pick = this.#slideImages[Math.floor(Math.random() * this.#slideImages.length)];
        }

        this.#imgLoader.load(pick.path).then((img) => {
            const stillCurrent =
                this.#lifecycle === PanelArtController.LIFECYCLE.LIVE &&
                expectedToken === this.#artGenerationToken &&
                this.config.slideMode;

            if (!stillCurrent) {
                if (img) {
                    try { img.Dispose(); } catch {}
                }
                return;
            }

            if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
                if (img) {
                    try { img.Dispose(); } catch {}
                }

                this.#slideWasHidden = true;
                this.#stopSlideTimerOnly();
                return;
            }

            this.#disposeScaledMode();
            if (this.#modeImg) {
                try { this.#modeImg.Dispose(); } catch {}
                this.#modeImg = null;
            }

            if (img && img.Width > 0 && img.Height > 0) {
                this.#modeImg = img;
                this.#currentModeImgPath = pick.path || '';
                window.Repaint();
            } else {
                if (img) { try { img.Dispose(); } catch {} }
                this.stopSlideMode(true);
            }
        }).catch(() => {
            if (expectedToken === this.#artGenerationToken &&
                this.#lifecycle === PanelArtController.LIFECYCLE.LIVE &&
                this.config.slideMode) {
                this.stopSlideMode(true);
            }
        });
    }

    #stopSlideTimerOnly() {
        if (this.#slideTimer) {
            window.ClearInterval(this.#slideTimer);
            this.#slideTimer = null;
        }
    }

    #startSlideInterval() {
        this.#stopSlideTimerOnly();

        if (!this.config.slideMode ||
            this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) {
            return;
        }

        if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
            this.#slideWasHidden = true;
            return;
        }

        this.#slideWasHidden = false;

        let elapsed = 0;

        this.#slideTimer = window.SetInterval(() => {
            if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE ||
                !this.config.slideMode) {
                this.#stopSlideTimerOnly();
                return;
            }

            if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
                this.#slideWasHidden = true;
                this.#stopSlideTimerOnly();
                return;
            }

            elapsed += 1000;

            if (elapsed >= 12000) {
                elapsed = 0;
                this.#pickNextSlide();
            }
        }, 1000);
    }

    #syncSlideVisibility() {
        if (!this.config.slideMode ||
            this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) {
            return;
        }

        const visible =
            window.IsVisible &&
            window.Width > 0 &&
            window.Height > 0;

        if (!visible) {
            this.#slideWasHidden = true;
            this.#stopSlideTimerOnly();
            return;
        }

        if (this.#slideWasHidden) {
            this.#slideWasHidden = false;
            this.#startSlideInterval();

            if (!this.#modeImg) {
                this.#pickNextSlide();
            }
        }
    }

    startSlideMode(interactive = true) {
        this.stopImageMode(false);
        ++this.#artGenerationToken;
        this.#slideImages = this.#scanner.getFolderImagesList(this.resolveProfileFolder(this.config.imageFolder));

        if (!this.#slideImages.length) {
            if (interactive) {
                const f = GdiUtils.prompt('No images found in image folder. Enter a valid path:', 'Set Image Folder', this.config.imageFolder);
                if (this.#lifecycle === PanelArtController.LIFECYCLE.SHUTDOWN) return;
                if (f) {
                    const cleaned = GdiUtils.sanitizePath(f);
                    const resolved = this.resolveProfileFolder(cleaned);
                    if (resolved && utils.IsDirectory(resolved)) {
                        this.config.imageFolder = cleaned;
                        this.saveAll();
                        this.#slideImages = this.#scanner.getFolderImagesList(resolved);
                    }
                }
            }
            if (!this.#slideImages.length) {
                this.config.slideMode = false;
                this.requestSave();
                if (fb.IsPlaying) this.loadArtworkForTrack(fb.GetNowPlaying(), false);
                else this.clearTrackDisplay();
                return;
            }
        }

        this.config.slideMode = true;
        this.requestSave();
        this.#pickNextSlide();
        this.#startSlideInterval();
        window.Repaint();
    }

    stopSlideMode(restoreTrack = true) {
        this.#artGenerationToken++;
        this.#stopSlideTimerOnly();
        this.#slideWasHidden = false;
        this.config.slideMode = false;
        this.#slideImages = null;
        this.#disposeScaledMode();
        if (this.#modeImg) { try { this.#modeImg.Dispose(); } catch {} this.#modeImg = null; this.#currentModeImgPath = ''; }
        this.requestSave();

        this.#dirtyFlags = PanelArtController.DIRTY.ALL;
        if (restoreTrack) {
            this.#currentArtKey = '';
            if (fb.IsPlaying) {
                this.loadArtworkForTrack(fb.GetNowPlaying(), false);
            } else {
                const sel = this.#getSafeHandle(null);
                if (sel) this.loadArtworkForTrack(sel, false);
                else this.clearTrackDisplay();
            }
        } else {
            window.Repaint();
        }
    }

    onPaint(gr) {
        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE || !window.IsVisible) return;
        const w = window.Width, h = window.Height;
        if (!gr || w <= 0 || h <= 0) return;

        this.#syncSlideVisibility();

        const b          = this.scale(this.config.borderSize);
        const procInsets = ProceduralBezelEngine.getInsets(this.config);
        const crtB       = CrtOverlayEngine.getCrtBounds(this.config, procInsets);
        const crtPal     = CrtOverlayEngine.getPhosphor(this.config);

        if (this.config.imageMode || this.config.slideMode) {
            const crtIn = CrtOverlayEngine.getBezelInset(this.config);
            const inL = b + procInsets.left + crtIn + this.scale(3);
            const inR = b + procInsets.right + crtIn + this.scale(3);
            const inT = b + procInsets.top + crtIn + this.scale(3);
            const inB = b + procInsets.bottom + crtIn + this.scale(3);
            const dw = Math.max(10, w - inL - inR);
            const dh = Math.max(10, h - inT - inB);

            gr.FillSolidRect(0, 0, w, h, crtPal ? crtPal.bg : GdiUtils.RGB(5, 5, 5));
            if (this.#modeImg && this.#modeImg.Width > 0 && this.#modeImg.Height > 0) {
                const scaledMode = this.#ensureScaledMode(dw, dh);
                if (scaledMode && this.#scaledModeRawBmp && typeof gr.GdiAlphaBlend === 'function') {
                    gr.GdiAlphaBlend(this.#scaledModeRawBmp, inL, inT, dw, dh, 0, 0, dw, dh, 255);
                } else if (scaledMode) {
                    gr.DrawImage(scaledMode, inL, inT, dw, dh, 0, 0, dw, dh);
                } else {
                    try {
                        gr.SetInterpolationMode(2);
                        gr.DrawImage(this.#modeImg, inL, inT, dw, dh, 0, 0, this.#modeImg.Width, this.#modeImg.Height);
                    } finally {
                        try { gr.SetInterpolationMode(0); } catch {}
                    }
                }
                if (crtPal) {
                    gr.FillSolidRect(inL, inT, dw, dh, GdiUtils.setAlpha(crtPal.bg, 95));
                }
            }

            if (this.#backdrop.needsOverlayRebuild(w, h) || (this.#dirtyFlags & PanelArtController.DIRTY.OVERLAY)) {
                this.#rebuildOverlay();
            }
            this.#backdrop.drawOverlay(gr, w, h);

            if (this.config.crtMode) {
                this.#crtEngine.draw(gr, crtB.x, crtB.y, crtB.w, crtB.h, this.config);
            }

            if (this.config.procBezelMode > 0) {
                this.#procBezel.draw(gr, b, b, Math.max(10, w - b * 2), Math.max(10, h - b * 2), this.config, this.#resolveProcBezelAccent());
            }

            if (b > 0) {
                const col = this.config.borderColor >>> 0;
                gr.FillSolidRect(0, 0, w, b, col);
                gr.FillSolidRect(0, h - b, w, b, col);
                const sideH = Math.max(0, h - b * 2);
                if (sideH > 0) {
                    gr.FillSolidRect(0, b, b, sideH, col);
                    gr.FillSolidRect(w - b, b, b, sideH, col);
                }
            }

            this.#backdrop.drawFrame(gr, w, h);

            if (this.#opacityTarget) {
                this.#drawSliderHud(gr, w, h);
            } else if (this.#bezelNotifyText) {
                this.#drawBezelToast(gr, w, h);
            }
            return;
        }

        if (this.#glitchBlackout) {
            gr.FillSolidRect(0, 0, w, h, GdiUtils.RGB(6, 6, 8));
        } else {
            if (!this.#backdrop.cacheBmp || (this.#dirtyFlags & PanelArtController.DIRTY.BACKGROUND) ||
                (this.#backdrop.cacheBmp.Width !== w || this.#backdrop.cacheBmp.Height !== h)) {
                this.#rebuildBackground();
            }
            if (!this.#backdrop.drawCache(gr, w, h)) {
                gr.FillSolidRect(0, 0, w, h, crtPal ? crtPal.bg : (this.config.customBgColor >>> 0));
            }
        }

        if (this.#dirtyFlags & PanelArtController.DIRTY.LAYOUT) {
            this.#updateLayout(gr, w, h);
        } else if (this.#dirtyFlags & PanelArtController.DIRTY.TEXT) {
            this.#bakeTypographyPlate(gr);
        }

        if (this.#coverImg && this.config.albumArtEnabled && this.#layout.artRect.w > 0) {
            const ar = this.#layout.artRect;
            const drawBmp = this.#ensureScaledCover(ar) || this.#coverImg;
            const srcW = drawBmp.Width;
            const srcH = drawBmp.Height;

            if (srcW > 0 && srcH > 0) {
                if (this.#glitchBlackout) {
                    const sliceCount = 5;
                    const sliceH = Math.max(6, Math.floor(ar.h / sliceCount));
                    const maxJitter = Math.round((this.#glitchFrame - 0.5) * 36);

                    for (let sy = 0; sy < ar.h; sy += sliceH) {
                        const curH = Math.min(sliceH, ar.h - sy);
                        const dx = ((Math.floor(sy / sliceH) % 2 === 0) ? maxJitter : -maxJitter);
                        const srcSy = Math.min(srcH - 1, Math.floor((sy / ar.h) * srcH));
                        const srcSh = Math.max(1, Math.min(srcH - srcSy, Math.floor((curH / ar.h) * srcH)));
                        gr.DrawImage(drawBmp, ar.x + dx, ar.y + sy, ar.w, curH, 0, srcSy, srcW, srcSh);
                    }
                } else {
                    if (this.config.showGlow && this.config.opGlow > 0 && !this.config.overlayAllOff && this.#backdrop.glowBmp) {
                        const gx = Math.floor(ar.x + (ar.w - this.#backdrop.glowSize) / 2);
                        const gy = Math.floor(ar.y + (ar.h - this.#backdrop.glowSize) / 2);
                        try {
                            gr.SetInterpolationMode(2);
                            gr.DrawImage(this.#backdrop.glowBmp, gx, gy, this.#backdrop.glowSize, this.#backdrop.glowSize, 0, 0, this.#backdrop.glowBmp.Width, this.#backdrop.glowBmp.Height);
                        } finally {
                            try { gr.SetInterpolationMode(0); } catch {}
                        }
                    }

                    if (this.#glitchFrame > 0 && this.config.glitchEnabled) {
                        const jx = Math.round((Math.random() - 0.5) * 8);
                        const jy = Math.round((Math.random() - 0.5) * 4);
                        try {
                            if (drawBmp === this.#coverImg) gr.SetInterpolationMode(2);
                            gr.DrawImage(drawBmp, ar.x + jx, ar.y + jy, ar.w, ar.h, 0, 0, srcW, srcH);
                        } finally {
                            if (drawBmp === this.#coverImg) { try { gr.SetInterpolationMode(0); } catch {} }
                        }
                    } else if (drawBmp === this.#scaledCoverBmp && this.#scaledCoverRawBmp && typeof gr.GdiAlphaBlend === 'function') {
                        gr.GdiAlphaBlend(this.#scaledCoverRawBmp, ar.x, ar.y, ar.w, ar.h, 0, 0, ar.w, ar.h, 255);
                    } else {
                        try {
                            if (drawBmp === this.#coverImg) gr.SetInterpolationMode(2);
                            gr.DrawImage(drawBmp, ar.x, ar.y, ar.w, ar.h, 0, 0, srcW, srcH);
                        } finally {
                            if (drawBmp === this.#coverImg) { try { gr.SetInterpolationMode(0); } catch {} }
                        }
                    }

                    if (crtPal) {
                        gr.FillSolidRect(ar.x, ar.y, ar.w, ar.h, GdiUtils.setAlpha(crtPal.bg, 90));
                    }
                }
            }
        }

        if (!this.#glitchBlackout && this.#textBlockBmp && this.#textBlockW > 0 && this.#textBlockH > 0) {
            let tx = this.#textBlockX;
            let ty = this.#textBlockY;
            if (this.#glitchFrame > 0 && this.config.glitchEnabled) {
                tx += Math.round((Math.random() - 0.5) * 10);
                ty += Math.round((Math.random() - 0.5) * 4);
            }
            if (this.#textBlockRawBmp && typeof gr.GdiAlphaBlend === 'function') {
                gr.GdiAlphaBlend(this.#textBlockRawBmp, tx, ty, this.#textBlockW, this.#textBlockH, 0, 0, this.#textBlockW, this.#textBlockH, 255);
            } else {
                gr.DrawImage(this.#textBlockBmp, tx, ty, this.#textBlockW, this.#textBlockH, 0, 0, this.#textBlockW, this.#textBlockH);
            }
        }

        if (this.#glitchFrame > 0 && this.config.glitchEnabled) {
            this.#drawGlitch(gr, w, h, this.#glitchFrame);
        }

        if (this.#backdrop.needsOverlayRebuild(w, h) || (this.#dirtyFlags & PanelArtController.DIRTY.OVERLAY)) {
            this.#rebuildOverlay();
        }
        this.#backdrop.drawOverlay(gr, w, h);

        if (this.config.crtMode) {
            this.#crtEngine.draw(gr, crtB.x, crtB.y, crtB.w, crtB.h, this.config);
        }

        if (this.config.procBezelMode > 0) {
            this.#procBezel.draw(gr, b, b, Math.max(10, w - b * 2), Math.max(10, h - b * 2), this.config, this.#resolveProcBezelAccent());
        }

        if (b > 0) {
            const col = this.config.borderColor >>> 0;
            gr.FillSolidRect(0, 0, w, b, col);
            gr.FillSolidRect(0, h - b, w, b, col);
            const sideH = Math.max(0, h - b * 2);
            if (sideH > 0) {
                gr.FillSolidRect(0, b, b, sideH, col);
                gr.FillSolidRect(w - b, b, b, sideH, col);
            }
        }

        this.#backdrop.drawFrame(gr, w, h);

        if (this.#opacityTarget) {
            this.#drawSliderHud(gr, w, h);
        } else if (this.#bezelNotifyText) {
            this.#drawBezelToast(gr, w, h);
        }
    }

    #updateLayout(gr, w, h) {
        const b          = this.scale(this.config.borderSize);
        const pad        = this.scale(this.config.albumArtPadding);
        const crtInset   = CrtOverlayEngine.getBezelInset(this.config);
        const procInsets = ProceduralBezelEngine.getInsets(this.config);

        const inL = b + pad + this.scale(this.config.padLeft)   + crtInset + procInsets.left;
        const inR = b + pad + this.scale(this.config.padRight)  + crtInset + procInsets.right;
        const inT = b + pad + this.scale(this.config.padTop)    + crtInset + procInsets.top;
        const inB = b + pad + this.scale(this.config.padBottom) + crtInset + procInsets.bottom;
        const contentW = Math.max(10, w - inL - inR);
        const contentH = Math.max(10, h - inT - inB);

        const tPad  = this.scale(8);
        const tGapV = this.scale(4);

        let artRect = { x: 0, y: 0, w: 0, h: 0 };
        let textRect = { x: inL + tPad, y: inT + tPad, w: Math.max(10, contentW - tPad * 2), h: Math.max(10, contentH - tPad * 2) };

        if (this.#coverImg && this.config.albumArtEnabled) {
            const flt = this.config.albumArtFloat;
            if (flt === 'left' || flt === 'right') {
                const maxW = Math.max(10, Math.floor(contentW * 0.65) - pad);
                const maxH = Math.max(10, contentH - pad * 2);
                const scale = Math.min(maxW / this.#coverImg.Width, maxH / this.#coverImg.Height);
                const drawW = Math.max(1, Math.floor(this.#coverImg.Width * scale));
                const drawH = Math.max(1, Math.floor(this.#coverImg.Height * scale));
                const drawY = inT + Math.floor((contentH - drawH) / 2);
                const drawX = flt === 'left' ? inL + pad : Math.max(inL, w - inR - pad - drawW);

                artRect = { x: drawX, y: drawY, w: drawW, h: drawH };
                textRect.x = flt === 'left' ? drawX + drawW + pad : inL + tPad;
                textRect.w = flt === 'left' ? Math.max(10, w - inR - textRect.x - tPad) : Math.max(10, drawX - pad - textRect.x);
            } else if (flt === 'top' || flt === 'bottom') {
                const artRatio = this.config.extraInfoEnabled ? 0.60 : 0.68;
                const maxH = Math.max(10, Math.floor(contentH * artRatio) - Math.floor(pad * 1.5));
                const maxW = Math.max(10, contentW - pad * 2);
                const scale = Math.min(maxW / this.#coverImg.Width, maxH / this.#coverImg.Height);
                const drawW = Math.max(1, Math.floor(this.#coverImg.Width * scale));
                const drawH = Math.max(1, Math.floor(this.#coverImg.Height * scale));
                const drawX = inL + Math.floor((contentW - drawW) / 2);
                const drawY = flt === 'top' ? inT + pad : Math.max(inT, h - inB - pad - drawH);

                artRect = { x: drawX, y: drawY, w: drawW, h: drawH };
                textRect.y = flt === 'top' ? drawY + drawH + Math.floor(pad * 0.5) : inT + tPad;
                textRect.h = flt === 'top' ? Math.max(10, h - inB - textRect.y - tGapV) : Math.max(10, drawY - Math.floor(pad * 0.5) - textRect.y);
            } else if (flt === 'stretch') {
                artRect = {
                    x: inL + pad,
                    y: inT + pad,
                    w: Math.max(10, contentW - pad * 2),
                    h: Math.max(10, contentH - pad * 2)
                };
                textRect = {
                    x: inL + tPad,
                    y: inT + tPad,
                    w: Math.max(10, contentW - tPad * 2),
                    h: Math.max(10, contentH - tPad * 2)
                };
            }
        }

        if (artRect.w > 0 && this.config.showGlow && this.config.opGlow > 0 && !this.config.overlayAllOff) {
            this.#backdrop.checkGlow(artRect.w, artRect.h, this.config.showGlow, this.config.opGlow, this.config.overlayAllOff);
        } else {
            this.#backdrop.checkGlow(0, 0, false, 0, true);
        }

        this.#layout.artRect = artRect;
        this.#ensureScaledCover(artRect);

        this.#textBlockX = textRect.x;
        this.#textBlockY = textRect.y;
        this.#textBlockW = textRect.w;
        this.#textBlockH = textRect.h;

        this.#bakeTypographyPlate(gr);
        this.#dirtyFlags &= ~PanelArtController.DIRTY.LAYOUT;
    }

    #textModeConfigKey(modeId) {
        return `PA.TextModeCfg.${modeId}`;
    }

    #saveTextModeConfig(modeId) {
        if (modeId === undefined || modeId === null) modeId = this.config.textDisplayMode;
        const out = {};
        for (const k of PanelArtController.TEXT_MODE_FIELDS) {
            out[k] = this.config[k];
        }
        try {
            window.SetProperty(this.#textModeConfigKey(modeId), JSON.stringify(out));
        } catch {}
    }

    #loadTextModeConfig(modeId) {
        const def = PanelArtController.getTextModeDefault(modeId);
        try {
            const raw = window.GetProperty(this.#textModeConfigKey(modeId), null);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    return Object.assign(def, parsed);
                }
            } else if (modeId === this.config.textDisplayMode) {
                const current = {};
                for (const k of PanelArtController.TEXT_MODE_FIELDS) {
                    if (k in this.config) current[k] = this.config[k];
                }
                return Object.assign(def, current);
            }
        } catch {}
        return def;
    }

    #applyTextMode(modeId) {
        const data = this.#loadTextModeConfig(modeId);
        for (const k of PanelArtController.TEXT_MODE_FIELDS) {
            if (k in data) {
                this.config[k] = data[k];
            }
        }
        this.#dirtyFlags |= (PanelArtController.DIRTY.BACKGROUND | PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);
        this.#rebuildBackground();
    }

    #resolveThemeColor() {
        if (this.config.useCustomTextColor) {
            return (this.config.customTextColor >>> 0) || GdiUtils.RGB(0, 235, 255);
        }
        const curName = (this.config.currentLcdTheme || '').toLowerCase();
        const hit = PanelArtController.LCD_THEMES.find(t => t.name.toLowerCase() === curName);
        return hit ? hit.color : PanelArtController.LCD_THEMES[8].color;
    }

    #isMouseOverText() {
        if (!this.#textBlockW || !this.#textBlockH) return false;
        return this.#mouseX >= this.#textBlockX && this.#mouseX <= (this.#textBlockX + this.#textBlockW) &&
               this.#mouseY >= this.#textBlockY && this.#mouseY <= (this.#textBlockY + this.#textBlockH);
    }

    cycleTextMode(direction) {
        const total = PanelArtController.TEXT_MODES.length;
        const cur = GdiUtils.clamp(this.config.textDisplayMode | 0, 0, total - 1);

        this.#saveTextModeConfig(cur);

        const next = (cur + direction + total) % total;
        this.config.textDisplayMode = next;

        this.#applyTextMode(next);

        this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
        this.requestSave();
        this.#showToast(`Text: ${PanelArtController.TEXT_MODES[next].name}`);
        window.Repaint();
    }

    cycleLcdTheme(direction) {
        const themes = PanelArtController.LCD_THEMES;
        if (!themes || !themes.length) return;
        const curName = (this.config.currentLcdTheme || '').toLowerCase();
        let idx = themes.findIndex(t => t.name.toLowerCase() === curName);
        if (idx === -1) idx = 8;
        const nextIdx = (idx + direction + themes.length) % themes.length;
        const chosen = themes[nextIdx];
        this.config.currentLcdTheme = chosen.name;
        this.config.useCustomTextColor = false;
        if (this.config.syncLcdTheme) {
            try { window.NotifyOthers('LcdThemeSync', chosen.name); } catch {}
        }
        this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
        this.requestSave();
        this.#showToast(`Theme: ${chosen.name}`);
        window.Repaint();
    }

    #measureWidthFast(gr, text, font) {
        if (!text || !font) return 0;
        try {
            const w = gr.CalcTextWidth(text, font);
            if (Number.isFinite(w)) return w;
        } catch {}
        try {
            const m = gr.MeasureString(text, font, 0, 0, 10000, 10000);
            return (m && Number.isFinite(m.Width)) ? m.Width : 0;
        } catch {
            return 0;
        }
    }

    #truncateTextToFit(gr, text, font, maxW) {
        if (!text || maxW <= 0) return '';
        if (this.#measureWidthFast(gr, text, font) <= maxW) return text;

        let low = 0;
        let high = text.length;
        let best = '';

        while (low <= high) {
            const mid = (low + high) >>> 1;
            const sub = text.substring(0, mid) + '\u2026';
            if (this.#measureWidthFast(gr, sub, font) <= maxW) {
                best = sub;
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        return best || '\u2026';
    }

    #bakeTypographyPlate(gr) {
        this.#disposeTextBlock();
        const rw = this.#textBlockW;
        const rh = this.#textBlockH;
        if (!gr || rw <= 20 || rh <= 20) {
            this.#dirtyFlags &= ~PanelArtController.DIRTY.TEXT;
            return;
        }

        const NO_WRAP = 0x00001000 | 0x00000004 | 0x00004000;
        const padBox  = Math.max(4, this.scale(4));
        const mode    = GdiUtils.clamp(this.config.textDisplayMode | 0, 0, PanelArtController.TEXT_MODES.length - 1);
        const hasPlate = (mode === 1 || mode === 3);
        const padX    = hasPlate ? Math.max(8, this.scale(12)) : 0;
        const padY    = hasPlate ? Math.max(6, this.scale(9))  : 0;

        const availW = Math.max(10, rw - padX * 2);
        const availH = Math.max(10, rh - padY * 2);

        const syncCol   = this.#resolveThemeColor();
        const crtPal    = CrtOverlayEngine.getPhosphor(this.config);
        const isLightUi = Boolean(!crtPal && this.config.bgUseUIColor && typeof window.IsDark === 'boolean' && !window.IsDark);

        // =========================================================================
        // MODE 4: RACK DISPLAY (NO PLATE, UNIFIED COLOR 3-LINE READOUT)
        // =========================================================================
        if (mode === 4) {
            const isStopped = !this.#trackInfo.artist && !this.#trackInfo.album && !this.#trackInfo.trackLine;
            const font = this.#fonts.get(this.config.titleFontName, this.scale(this.config.titleFontSize), 1);
            const color = syncCol;

            let bmp = null;
            let g = null;
            let failed = false;

            try {
                bmp = gdi.CreateImage(rw, rh);
                if (!bmp) throw new Error('Unable to create typography bitmap');

                g = bmp.GetGraphics();
                if (!g) throw new Error('Unable to obtain typography graphics');

                g.SetTextRenderingHint(4);

                const lineGap = Math.max(2, this.scale(4));
                const lines = [];

                if (isStopped) {
                    const text = this.#truncateTextToFit(g, this.#trackInfo.title || 'No track playing', font, availW);
                    const m = g.MeasureString(text, font, 0, 0, 10000, 10000);
                    lines.push({ text, m });
                } else {
                    const raw1 = this.#trackInfo.artist || 'Unknown Artist';
                    const raw2 = this.#trackInfo.album  || 'Unknown Album';
                    const raw3 = this.#trackInfo.trackLine || this.#trackInfo.title || 'Playing';
                    for (const rawLine of [raw1, raw2, raw3]) {
                        const text = this.#truncateTextToFit(g, rawLine, font, availW);
                        const m = g.MeasureString(text, font, 0, 0, 10000, 10000);
                        lines.push({ text, m });
                    }
                }

                const totalH = lines.reduce((acc, item) => acc + item.m.Height, 0) + lineGap * Math.max(0, lines.length - 1);

                let startY = padY;
                if (this.config.layoutAlignV === 0) {
                    startY += Math.max(0, Math.floor((availH - totalH) / 2));
                } else if (this.config.layoutAlignV === 1) {
                    startY += Math.max(0, availH - totalH - this.scale(2));
                } else {
                    startY += this.scale(2);
                }
                if (startY + totalH > rh - padY) {
                    startY = Math.max(padY, rh - padY - totalH);
                }

                let curY = startY;
                for (const { text, m } of lines) {
                    const alignX = (this.config.layoutAlignH === 1)
                        ? Math.max(0, Math.floor((rw - m.Width) / 2))
                        : (this.config.layoutAlignH === 2 ? Math.max(0, rw - m.Width - padBox) : 0);
                    const drawW = Math.min(rw - alignX, m.Width + padBox);

                    CrtOverlayEngine.drawText(g, text, font, color, alignX, curY, drawW, m.Height + padBox, this.config, true, NO_WRAP);
                    curY += m.Height + lineGap;
                }
            } catch {
                failed = true;
            } finally {
                if (g && bmp) {
                    try {
                        bmp.ReleaseGraphics(g);
                    } catch {
                        failed = true;
                    }
                }
                g = null;
            }

            if (!failed && bmp) {
                this.#textBlockBmp = bmp;
                bmp = null;
                if (typeof this.#textBlockBmp.CreateRawBitmap === 'function') {
                    try { this.#textBlockRawBmp = this.#textBlockBmp.CreateRawBitmap(); } catch { this.#textBlockRawBmp = null; }
                }
            } else {
                if (bmp) {
                    try { bmp.Dispose(); } catch {}
                }
                this.#textBlockBmp = null;
            }

            this.#dirtyFlags &= ~PanelArtController.DIRTY.TEXT;
            return;
        }

        // =========================================================================
        // STANDARD / PLATED MODES (0 - 3)
        // =========================================================================
        const hasArtist = Boolean(this.#trackInfo.artist && this.#trackInfo.artist.trim());
        const hasExtra  = Boolean(this.config.extraInfoEnabled && this.#trackInfo.extra && this.#trackInfo.extra.trim());

        const fTitle  = this.#fonts.get(this.config.titleFontName, this.scale(this.config.titleFontSize), 1);
        const fArtist = hasArtist ? this.#fonts.get(this.config.artistFontName, this.scale(this.config.artistFontSize), 0) : null;
        const fExtra  = hasExtra  ? this.#fonts.get(this.config.extraFontName, this.scale(this.config.extraFontSize), 0) : null;

        const rawTitle  = this.#trackInfo.title || 'Playing';
        const rawArtist = hasArtist ? this.#trackInfo.artist : '';
        const rawExtra  = hasExtra  ? this.#trackInfo.extra  : '';

        let titleCol, artistCol, extraCol, shadowCol;

        if (mode === 1) {
            titleCol  = syncCol;
            artistCol = GdiUtils.blendWithWhite(syncCol, 0.55);
            extraCol  = GdiUtils.setAlpha(syncCol, 200);
            shadowCol = GdiUtils.RGBA(0, 0, 0, 210);
        } else if (mode === 2) {
            titleCol  = syncCol;
            artistCol = GdiUtils.blendWithWhite(syncCol, 0.45);
            extraCol  = GdiUtils.setAlpha(syncCol, 190);
            shadowCol = GdiUtils.RGBA(0, 0, 0, 190);
        } else if (mode === 3) {
            titleCol  = GdiUtils.RGB(240, 235, 220);
            artistCol = GdiUtils.RGB(200, 195, 180);
            extraCol  = GdiUtils.RGB(145, 140, 130);
            shadowCol = GdiUtils.RGBA(0, 0, 0, 180);
        } else {
            titleCol  = crtPal ? crtPal.playingText : (isLightUi ? GdiUtils.RGB(20, 22, 26)    : GdiUtils.RGB(255, 255, 255));
            artistCol = crtPal ? crtPal.text        : (isLightUi ? GdiUtils.RGB(65, 68, 76)    : GdiUtils.RGB(200, 200, 200));
            extraCol  = crtPal ? crtPal.dim         : (isLightUi ? GdiUtils.RGB(100, 104, 114) : GdiUtils.RGB(170, 170, 170));
            shadowCol = isLightUi ? GdiUtils.RGBA(0, 0, 0, 35) : GdiUtils.setAlpha(GdiUtils.RGB(0, 0, 0), 160);
        }

        let bmp = null;
        let g = null;
        let failed = false;

        try {
            bmp = gdi.CreateImage(rw, rh);
            if (!bmp) throw new Error('Unable to create typography bitmap');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain typography graphics');

            // Background Plate Rendering
            if (mode === 1) {
                const rad = this.scale(8);
                g.SetSmoothingMode(2);
                g.FillRoundRect(0, 0, rw, rh, rad, rad, GdiUtils.RGBA(8, 10, 14, 230));
                g.DrawRoundRect(0, 0, rw - 1, rh - 1, rad, rad, 1, GdiUtils.setAlpha(syncCol, 125));
                g.DrawRoundRect(1, 1, rw - 3, rh - 3, Math.max(2, rad - 1), Math.max(2, rad - 1), 1, GdiUtils.setAlpha(syncCol, 40));
                g.DrawLine(rad, 1, rw - rad, 1, 1, GdiUtils.setAlpha(GdiUtils.blendWithWhite(syncCol, 0.4), 85));
                g.SetSmoothingMode(0);
            } else if (mode === 3) {
                g.SetSmoothingMode(0);
                g.FillSolidRect(0, 0, rw, rh, GdiUtils.RGB(22, 24, 28));
                g.DrawRect(0, 0, rw - 1, rh - 1, 1, GdiUtils.RGBA(255, 255, 255, 45));
                g.DrawRect(1, 1, rw - 3, rh - 3, 1, GdiUtils.RGBA(0, 0, 0, 180));
                const sr = Math.max(2, this.scale(3));
                const sOff = Math.max(4, this.scale(6));
                const drawStud = (sx, sy) => {
                    g.SetSmoothingMode(2);
                    g.FillEllipse(sx - sr, sy - sr, sr * 2, sr * 2, GdiUtils.RGB(140, 145, 155));
                    g.DrawEllipse(sx - sr, sy - sr, sr * 2, sr * 2, 1, GdiUtils.RGBA(0, 0, 0, 180));
                };
                drawStud(sOff, sOff);
                drawStud(rw - sOff, sOff);
                drawStud(sOff, rh - sOff);
                drawStud(rw - sOff, rh - sOff);
                g.SetSmoothingMode(0);
            }

            g.SetTextRenderingHint(4);

            const truncTitle  = this.#truncateTextToFit(g, rawTitle, fTitle, availW);
            const truncArtist = hasArtist ? this.#truncateTextToFit(g, rawArtist, fArtist, availW) : '';
            const truncExtra  = hasExtra  ? this.#truncateTextToFit(g, rawExtra, fExtra, availW)   : '';

            const mTitle  = g.MeasureString(truncTitle, fTitle, 0, 0, 10000, 10000);
            const mArtist = (hasArtist && fArtist) ? g.MeasureString(truncArtist, fArtist, 0, 0, 10000, 10000) : { Width: 0, Height: 0 };
            const mExtra  = (hasExtra && fExtra)   ? g.MeasureString(truncExtra, fExtra, 0, 0, 10000, 10000)   : { Width: 0, Height: 0 };

            const gap1 = hasArtist ? this.scale(4) : 0;
            const gap2 = hasExtra  ? this.scale(5) : 0;
            const totalH = mTitle.Height + gap1 + mArtist.Height + gap2 + mExtra.Height;

            let startRelY = padY;
            if (this.config.layoutAlignV === 0) {
                startRelY += Math.max(0, Math.floor((availH - totalH) / 2));
            } else if (this.config.layoutAlignV === 1) {
                startRelY += Math.max(0, availH - totalH - this.scale(2));
            } else {
                startRelY += this.scale(2);
            }

            if (startRelY + totalH > rh - padY) {
                startRelY = Math.max(padY, rh - padY - totalH);
            }

            const getAlignedRelX = (wVal) => {
                if (this.config.layoutAlignH === 1) return padX + Math.max(0, Math.floor((availW - wVal) / 2));
                if (this.config.layoutAlignH === 2) return padX + Math.max(0, availW - wVal - 2);
                return padX;
            };

            const shOff = Math.max(1, this.scale(2));
            let curY = startRelY;

            if (truncTitle && fTitle) {
                const rx = getAlignedRelX(mTitle.Width);
                const drawW = Math.min(rw - rx, mTitle.Width + padBox);
                if (this.config.textShadowEnabled) {
                    g.DrawString(truncTitle, fTitle, shadowCol, rx + shOff, curY + shOff, drawW, mTitle.Height + padBox, NO_WRAP);
                }
                CrtOverlayEngine.drawText(g, truncTitle, fTitle, titleCol, rx, curY, drawW, mTitle.Height + padBox, this.config, true, NO_WRAP);
                curY += mTitle.Height + gap1;
            }

            if (hasArtist && fArtist && truncArtist) {
                const rx = getAlignedRelX(mArtist.Width);
                const drawW = Math.min(rw - rx, mArtist.Width + padBox);
                if (this.config.textShadowEnabled) {
                    g.DrawString(truncArtist, fArtist, shadowCol, rx + shOff, curY + shOff, drawW, mArtist.Height + padBox, NO_WRAP);
                }
                CrtOverlayEngine.drawText(g, truncArtist, fArtist, artistCol, rx, curY, drawW, mArtist.Height + padBox, this.config, false, NO_WRAP);
                curY += mArtist.Height + gap2;
            }

            if (hasExtra && fExtra && truncExtra) {
                const rx = getAlignedRelX(mExtra.Width);
                const drawW = Math.min(rw - rx, mExtra.Width + padBox);
                const drawH = Math.max(mExtra.Height + padBox, rh - curY);
                if (this.config.textShadowEnabled) {
                    g.DrawString(truncExtra, fExtra, shadowCol, rx + shOff, curY + shOff, drawW, drawH, NO_WRAP);
                }
                CrtOverlayEngine.drawText(g, truncExtra, fExtra, extraCol, rx, curY, drawW, drawH, this.config, false, NO_WRAP);
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try {
                    bmp.ReleaseGraphics(g);
                } catch {
                    failed = true;
                }
            }
            g = null;
        }

        if (!failed && bmp) {
            this.#textBlockBmp = bmp;
            bmp = null;
            if (typeof this.#textBlockBmp.CreateRawBitmap === 'function') {
                try { this.#textBlockRawBmp = this.#textBlockBmp.CreateRawBitmap(); } catch { this.#textBlockRawBmp = null; }
            }
        } else {
            if (bmp) {
                try { bmp.Dispose(); } catch {}
            }
            this.#textBlockBmp = null;
        }

        this.#dirtyFlags &= ~PanelArtController.DIRTY.TEXT;
    }

    #getSliderMeta(target) {
        switch (target) {
            case 'BlurRadius':     return { key: 'blurRadius',      label: 'Blur Radius',         min: 0, max: 254, unit: '',   step: 5 };
            case 'DarkenValue':    return { key: 'darkenValue',     label: 'Darken Backdrop',     min: 0, max: 50,  unit: '%',  step: 2 };
            case 'Reflection':     return { key: 'opReflection',    label: 'Reflection',          min: 0, max: 255, unit: '',   step: 5 };
            case 'Glow':           return { key: 'opGlow',          label: 'Glow',                min: 0, max: 255, unit: '',   step: 5 };
            case 'Scanlines':      return { key: 'opScanlines',     label: 'Scanlines',           min: 0, max: 255, unit: '',   step: 5 };
            case 'Phosphor':       return { key: 'opPhosphor',      label: 'Phosphor',            min: 0, max: 255, unit: '',   step: 5 };
            case 'Padding':        return { key: 'albumArtPadding', label: 'Padding',             min: 0, max: 100, unit: 'px', step: 1 };
            case 'Border Size':    return { key: 'borderSize',      label: 'Border Size',         min: 0, max: 50,  unit: 'px', step: 1 };
            case 'Left Padding':   return { key: 'padLeft',         label: 'Left Padding',        min: 0, max: 100, unit: 'px', step: 1 };
            case 'Right Padding':  return { key: 'padRight',        label: 'Right Padding',       min: 0, max: 100, unit: 'px', step: 1 };
            case 'Top Padding':    return { key: 'padTop',          label: 'Top Padding',         min: 0, max: 100, unit: 'px', step: 1 };
            case 'Bottom Padding': return { key: 'padBottom',       label: 'Bottom Padding',      min: 0, max: 100, unit: 'px', step: 1 };
            case 'CrtBezelSize':   return { key: 'crtBezelSize',    label: 'CRT Bezel Size',      min: 4, max: 40,  unit: 'px', step: 1 };
            case 'CrtCurvature':   return { key: 'crtCurvature',    label: 'CRT Curvature',       min: 0, max: 100, unit: '%',  step: 5 };
            case 'CrtGlowLevel':   return { key: 'crtGlowLevel',    label: 'Phosphor Bloom',      min: 0, max: 100, unit: '%',  step: 5 };
            case 'ProcBezelSize':  return { key: 'procBezelSize',   label: 'Bezel Thickness',     min: 4, max: 40,  unit: 'px', step: 1 };
            case 'BezelSliceSize': return { key: 'bezelSliceSize',  label: '9-Slice Corner Size', min: 4, max: 300, unit: 'px', step: 2 };
            default:               return null;
        }
    }

    #drawSliderHud(gr, w, h) {
        const meta = this.#getSliderMeta(this.#opacityTarget);
        if (!meta) return;
        const barW = Math.min(this.scale(220), Math.round(w * 0.6));
        const barH = Math.max(4, this.scale(6));
        const bx = Math.floor((w - barW) / 2);
        const lH = Math.max(16, this.scale(20));
        const by = Math.min(h - barH - this.scale(2), Math.max(lH + this.scale(2), h - Math.max(16, this.scale(24))));
        const font = this.getHudFont();
        const val = this.config[meta.key];
        const ratio = meta.max > meta.min ? (val - meta.min) / (meta.max - meta.min) : 0;
        const label = `${meta.label}: ${val}${meta.unit}`;

        gr.FillSolidRect(bx - this.scale(8), by - lH - this.scale(4), barW + this.scale(16), lH + barH + this.scale(8), GdiUtils.RGBA(0, 0, 0, 185));
        gr.FillSolidRect(bx, by, barW, barH, GdiUtils.setAlpha(GdiUtils.RGB(255, 255, 255), 60));
        gr.FillSolidRect(bx, by, Math.floor(barW * ratio), barH, GdiUtils.setAlpha(GdiUtils.RGB(255, 255, 255), 180));
        gr.DrawString(label, font, GdiUtils.setAlpha(GdiUtils.RGB(255, 255, 255), 230), 0, by - lH - 2, w, lH, 0x11000000);
    }

    #drawBezelToast(gr, w, h) {
        const font = this.getHudFont();
        const text = this.#bezelNotifyText;
        let measuredW = 0;
        try {
            const tw = gr.CalcTextWidth(text, font);
            if (Number.isFinite(tw) && tw > 0) measuredW = Math.ceil(tw);
        } catch {}
        const boxH = Math.max(20, this.scale(24));
        const maxW = Math.max(10, w - this.scale(20));
        const boxW = Math.min(maxW, Math.max(this.scale(130), measuredW + this.scale(24)));
        const bx = Math.floor((w - boxW) / 2);
        const by = Math.max(0, h - Math.max(24, this.scale(32)));
        gr.FillSolidRect(bx, by, boxW, boxH, GdiUtils.setAlpha(GdiUtils.RGB(0, 0, 0), 190));
        gr.DrawString(text, font, GdiUtils.setAlpha(GdiUtils.RGB(255, 255, 255), 240), bx, by, boxW, boxH, 0x11000000);
    }
	
// ========================================================================================
    // CONTEXT MENU (DECLARATIVE MENU BUILDER)
    // ========================================================================================
    showContextMenu(x, y) {
        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) return false;
        if (this.#opacityTarget) {
            this.#opacityTarget = null;
            window.Repaint();
        }

        const cfg = this.config;
        const m = new MenuBuilder();
        const bezelNames = this.listBezelNames();
        const resolvedImageFolder = this.resolveProfileFolder(cfg.imageFolder);
        const crtScanActive = Boolean(cfg.crtMode && cfg.crtScanlines !== false);
        const isShut = () => this.#lifecycle === PanelArtController.LIFECYCLE.SHUTDOWN;

        const reloadTrackOrDisplay = () => {
            this.#scanner.clearCaches();
            this.#currentArtKey = '';
            if (fb.IsPlaying) this.loadArtworkForTrack(fb.GetNowPlaying(), false);
            else this.clearTrackDisplay();
        };

        const pickNormColor = (cur) => {
            let c;
            try { c = utils.ColourPicker(window.ID, cur >>> 0); } catch { return null; }
            if (isShut() || c === null || c === undefined || c === -1) return null;
            const col = (0xFF000000 | c) >>> 0;
            return (col !== (cur >>> 0)) ? col : null;
        };

        // 4. View
        m.addSubMenu('View', (viewM) => {
            viewM.addItem('Enable Album Art', () => {
                cfg.albumArtEnabled = !cfg.albumArtEnabled;
                this.#saveTextModeConfig(cfg.textDisplayMode);
                this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                this.requestSave();
                window.Repaint();
            }, { checked: cfg.albumArtEnabled });
            viewM.addSubMenu('Placement Float', (floatM) => {
                PanelArtController.VALID_FLOATS.forEach((flt) => {
                    floatM.addItem(`Float: ${flt.toUpperCase()}`, () => {
                        cfg.albumArtFloat = flt;
                        this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                    }, { radio: cfg.albumArtFloat === flt });
                });
            });

            viewM.addSeparator();
            viewM.addItem('Show Single Image', () => {
                cfg.imageMode ? this.stopImageMode() : this.startImageMode(true);
            }, { checked: cfg.imageMode });
            viewM.addItem('Slide Show', () => {
                cfg.slideMode ? this.stopSlideMode() : this.startSlideMode(true);
            }, { checked: cfg.slideMode });

            viewM.addSeparator();
            viewM.addSubMenu('Horizontal Alignment', (alignHM) => {
                ['Left', 'Center', 'Right'].forEach((lbl, i) => {
                    alignHM.addItem(lbl, () => {
                        cfg.layoutAlignH = i;
                        this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                    }, { radio: cfg.layoutAlignH === i });
                });
            });
            viewM.addSubMenu('Vertical Alignment', (alignVM) => {
                [[2, 'Top'], [0, 'Center'], [1, 'Bottom']].forEach(([val, lbl]) => {
                    alignVM.addItem(lbl, () => {
                        cfg.layoutAlignV = val;
                        this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                    }, { radio: cfg.layoutAlignV === val });
                });
            });
            viewM.addItem('Show Extra Info (Album/Date/Length)', () => {
                cfg.extraInfoEnabled = !cfg.extraInfoEnabled;
                this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);
            }, { checked: cfg.extraInfoEnabled });
            viewM.addItem('Text Drop Shadow', () => {
                cfg.textShadowEnabled = !cfg.textShadowEnabled;
                this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
            }, { checked: cfg.textShadowEnabled });
            viewM.addItem('Glitch Effect on Track Change', () => {
                cfg.glitchEnabled = !cfg.glitchEnabled;
                if (cfg.glitchEnabled) this.triggerGlitch();
            }, { checked: cfg.glitchEnabled });
        });

        m.addSeparator();

        // 6. Appearance
        m.addSubMenu('Appearance', (appearM) => {
            appearM.addSubMenu('Colours (Phosphor Palette)', (phosphorM) => {
                PanelArtController.PHOSPHOR_THEMES.forEach((pt, i) => {
                    phosphorM.addItem(pt.name, () => {
                        cfg.phosphorTheme = i;
                        if (cfg.procBezelAccentSync) this.#procBezel.invalidate();
                        this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                        this.#rebuildOverlay();
                    }, { radio: cfg.phosphorTheme === i });
                });
                phosphorM.addSeparator();
                phosphorM.addItem('Custom Color...', () => {
                    const newCol = pickNormColor(cfg.customPhosphorColor);
                    if (newCol !== null) {
                        cfg.customPhosphorColor = newCol;
                        cfg.phosphorTheme = PanelArtController.PHOSPHOR_THEMES.length;
                        if (cfg.procBezelAccentSync) this.#procBezel.invalidate();
                        this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                        this.#rebuildOverlay();
                    }
                }, { radio: cfg.phosphorTheme === PanelArtController.PHOSPHOR_THEMES.length });
            });

            appearM.addSubMenu('Fonts', (fontM) => {
                const promptFont = (label, nameKey, sizeKey, minSz, maxSz) => {
                    const f = GdiUtils.prompt(`${label} Font Name:`, 'Typography', cfg[nameKey]);
                    if (isShut() || f === null) return;
                    if (f.trim()) {
                        const resolved = GdiUtils.resolveInstalledFont(f.trim());
                        if (resolved) {
                            cfg[nameKey] = resolved;
                            this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                        } else {
                            fb.ShowPopupMessage(`Font "${f.trim()}" is not installed on this system.`, 'Typography');
                        }
                    }
                    const s = GdiUtils.prompt(`${label} Font Size (pt):`, 'Typography', cfg[sizeKey]);
                    if (isShut() || s === null) return;
                    const trimmed = s.trim();
                    if (trimmed !== '') {
                        const n = Number(trimmed);
                        if (Number.isFinite(n)) {
                            cfg[sizeKey] = GdiUtils.clamp(Math.round(n), minSz, maxSz);
                            this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                        }
                    }
                };
                fontM.addItem(`Title Font... (${cfg.titleFontName}, ${cfg.titleFontSize}pt)`, () => promptFont('Title', 'titleFontName', 'titleFontSize', 12, 100));
                fontM.addItem(`Artist Font... (${cfg.artistFontName}, ${cfg.artistFontSize}pt)`, () => promptFont('Artist', 'artistFontName', 'artistFontSize', 10, 80));
                fontM.addItem(`Extra Info Font... (${cfg.extraFontName}, ${cfg.extraFontSize}pt)`, () => promptFont('Extra Info', 'extraFontName', 'extraFontSize', 8, 60));
            });

            appearM.addSeparator();

            appearM.addSubMenu('Background', (bgM) => {
                bgM.addItem('Use UI Color', () => {
                    cfg.bgUseUIColor = !cfg.bgUseUIColor;
                    this.#dirtyFlags |= PanelArtController.DIRTY.BACKGROUND;
                    this.#rebuildBackground();
                }, { checked: cfg.bgUseUIColor });
                bgM.addItem('Enable Background Art', () => {
                    cfg.backgroundEnabled = !cfg.backgroundEnabled;
                    this.#saveTextModeConfig(cfg.textDisplayMode);
                    this.#dirtyFlags |= PanelArtController.DIRTY.BACKGROUND;
                    this.#rebuildBackground();
                }, { checked: cfg.backgroundEnabled });
                bgM.addItem('Enable Blurred Backdrop', () => {
                    cfg.blurEnabled = !cfg.blurEnabled;
                    this.#saveTextModeConfig(cfg.textDisplayMode);
                    this.#dirtyFlags |= PanelArtController.DIRTY.BACKGROUND;
                    this.#rebuildBackground();
                }, { checked: cfg.blurEnabled });
                bgM.addItem('Custom Background Color...', () => {
                    const newCol = pickNormColor(cfg.customBgColor);
                    if (newCol !== null) {
                        cfg.customBgColor = newCol;
                        this.#dirtyFlags |= PanelArtController.DIRTY.BACKGROUND;
                        this.#rebuildBackground();
                    }
                });
                bgM.addSeparator();
                bgM.addSubMenu('Blur Radius', (blurM) => {
                    blurM.addItem(`Adjust Blur Radius... (${cfg.blurRadius})`, () => this.setOpacityTarget('BlurRadius'), { disabled: !cfg.backgroundEnabled || !cfg.blurEnabled || cfg.bgUseUIColor });
                    blurM.addSeparator();
                    [20, 60, 100, 140, 180, 220, 240, 254].forEach((rad) => {
                        blurM.addItem(`Blur Radius: ${rad}`, () => {
                            cfg.blurRadius = rad;
                            this.#saveTextModeConfig(cfg.textDisplayMode);
                            this.#dirtyFlags |= PanelArtController.DIRTY.BACKGROUND;
                            this.#rebuildBackground();
                        }, { radio: cfg.blurRadius === rad });
                    });
                });
                bgM.addSubMenu('Darken Backdrop', (darkenM) => {
                    darkenM.addItem(`Adjust Darken... (${cfg.darkenValue}%)`, () => this.setOpacityTarget('DarkenValue'), { disabled: !cfg.backgroundEnabled || cfg.bgUseUIColor });
                    darkenM.addSeparator();
                    [0, 10, 20, 30, 40, 50].forEach((pct) => {
                        darkenM.addItem(`Darken ${pct}%`, () => {
                            cfg.darkenValue = pct;
                            this.#saveTextModeConfig(cfg.textDisplayMode);
                            this.#dirtyFlags |= PanelArtController.DIRTY.BACKGROUND;
                            this.#rebuildBackground();
                        }, { radio: cfg.darkenValue === pct });
                    });
                });
            });

            appearM.addSubMenu('CRT Mode', (crtM) => {
                crtM.addItem('Enable CRT Mode\tCtrl+Shift+C', () => this.toggleCrtMode(), { checked: cfg.crtMode });
                crtM.addItem('Phosphor Bloom / RGB Fringe', () => {
                    cfg.crtGlow = !cfg.crtGlow;
                    this.applyCrtChange();
                }, { checked: cfg.crtGlow, disabled: !cfg.crtMode });
                crtM.addItem(`Adjust Phosphor Bloom... (${cfg.crtGlowLevel}%)`, () => {
                    if (!cfg.crtMode || !cfg.crtGlow) {
                        cfg.crtMode = true;
                        cfg.crtGlow = true;
                        this.applyCrtChange();
                    }
                    this.setOpacityTarget('CrtGlowLevel');
                });
                crtM.addItem('Top Glass Sheen', () => {
                    cfg.crtGlare = !cfg.crtGlare;
                    this.applyCrtChange();
                }, { checked: cfg.crtGlare, disabled: !cfg.crtMode });
                crtM.addSeparator();

                crtM.addSubMenu('Phosphor Profile', (phM) => {
                    CrtOverlayEngine.PHOSPHORS.forEach((p, i) => {
                        phM.addItem(p.name, () => {
                            cfg.crtPhosphor = i;
                            cfg.crtMode = true;
                            if (cfg.procBezelAccentSync) this.#procBezel.invalidate();
                            this.applyCrtChange();
                        }, { radio: cfg.crtMode && cfg.crtPhosphor === i });
                    });
                });
                crtM.addSubMenu('Mask Type', (mkM) => {
                    CrtOverlayEngine.MASK_LABELS.forEach((lbl, i) => {
                        mkM.addItem(lbl, () => {
                            cfg.crtMaskType = i;
                            cfg.crtMode = true;
                            this.applyCrtChange();
                        }, { radio: cfg.crtMode && cfg.crtMaskType === i });
                    });
                });
                crtM.addSubMenu('Scanlines', (slM) => {
                    slM.addItem('Off', () => {
                        cfg.crtScanlines = false;
                        cfg.crtMode = true;
                        this.applyCrtChange();
                    }, { radio: cfg.crtMode && !cfg.crtScanlines });
                    slM.addSeparator();
                    CrtOverlayEngine.SCANLINE_LABELS.forEach((lbl, i) => {
                        slM.addItem(lbl, () => {
                            cfg.crtScanlines = true;
                            cfg.crtScanlineLevel = i;
                            cfg.crtMode = true;
                            this.applyCrtChange();
                        }, { radio: cfg.crtMode && cfg.crtScanlines && cfg.crtScanlineLevel === i });
                    });
                });
                crtM.addSubMenu('CRT Bezel', (bzM) => {
                    CrtOverlayEngine.BEZEL_LABELS.forEach((lbl, i) => {
                        bzM.addItem(lbl, () => {
                            cfg.crtBezel = i;
                            cfg.crtMode = true;
                            this.applyCrtChange();
                        }, { radio: cfg.crtMode && cfg.crtBezel === i });
                    });
                    bzM.addSeparator();
                    bzM.addItem(`Adjust Bezel Size... (${cfg.crtBezelSize}px)`, () => {
                        if (!cfg.crtMode) {
                            cfg.crtMode = true;
                            this.applyCrtChange();
                        }
                        this.setOpacityTarget('CrtBezelSize');
                    }, { disabled: cfg.crtBezel < 2 });
                    bzM.addSeparator();
                    [6, 10, 16, 24].forEach((px) => {
                        bzM.addItem(`${px}px`, () => {
                            cfg.crtBezelSize = px;
                            cfg.crtMode = true;
                            this.applyCrtChange();
                        }, { radio: cfg.crtMode && cfg.crtBezel >= 2 && cfg.crtBezelSize === px, disabled: cfg.crtBezel < 2 });
                    });
                });
                crtM.addSubMenu('Screen Curvature', (cvM) => {
                    cvM.addItem(`Adjust Curvature... (${cfg.crtCurvature}%)`, () => {
                        if (!cfg.crtMode) {
                            cfg.crtMode = true;
                            this.applyCrtChange();
                        }
                        this.setOpacityTarget('CrtCurvature');
                    });
                    cvM.addSeparator();
                    [
                        ['0% (Flat)',       0],
                        ['25% (Subtle)',   25],
                        ['50% (Classic)',  50],
                        ['75% (Deep)',     75],
                        ['100% (Arcade)', 100]
                    ].forEach(([lbl, pct]) => {
                        cvM.addItem(lbl, () => {
                            cfg.crtCurvature = pct;
                            cfg.crtMode = true;
                            this.applyCrtChange();
                        }, { radio: cfg.crtMode && cfg.crtCurvature === pct });
                    });
                });
                crtM.addSubMenu('Vignette', (vgM) => {
                    CrtOverlayEngine.VIGNETTE_LABELS.forEach((lbl, i) => {
                        vgM.addItem(lbl, () => {
                            cfg.crtVignette = i;
                            cfg.crtMode = true;
                            this.applyCrtChange();
                        }, { radio: cfg.crtMode && cfg.crtVignette === i });
                    });
                });
            });

            appearM.addSubMenu('Track Text Display Mode', (modeM) => {
                PanelArtController.TEXT_MODES.forEach((tm) => {
                    modeM.addItem(tm.name, () => {
                        if (cfg.textDisplayMode !== tm.id) {
                            this.#saveTextModeConfig(cfg.textDisplayMode);
                            cfg.textDisplayMode = tm.id;
                            this.#applyTextMode(tm.id);
                            this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                            this.requestSave();
                            window.Repaint();
                        }
                    }, { radio: cfg.textDisplayMode === tm.id });
                });

                modeM.addSeparator();

                modeM.addItem('Sync Theme to VolumeKnob', () => {
                    cfg.syncLcdTheme = !cfg.syncLcdTheme;
                    if (cfg.syncLcdTheme) {
                        cfg.useCustomTextColor = false;
                        try { window.NotifyOthers('LcdThemeSync', cfg.currentLcdTheme); } catch {}
                    }
                    this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                    this.requestSave();
                    this.#showToast(`Sync to VolumeKnob: ${cfg.syncLcdTheme ? 'ON' : 'OFF'}`);
                    window.Repaint();
                }, { checked: cfg.syncLcdTheme && !cfg.useCustomTextColor });

                modeM.addSubMenu('Select Theme (VolumeKnob Palette)', (lcdListM) => {
                    const curLcd = (cfg.currentLcdTheme || '').toLowerCase();
                    PanelArtController.LCD_THEMES.forEach((lt) => {
                        lcdListM.addItem(lt.name, () => {
                            cfg.currentLcdTheme = lt.name;
                            cfg.useCustomTextColor = false;
                            if (cfg.syncLcdTheme) {
                                try { window.NotifyOthers('LcdThemeSync', lt.name); } catch {}
                            }
                            this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                            this.requestSave();
                            this.#showToast(`Theme: ${lt.name}`);
                            window.Repaint();
                        }, { radio: !cfg.useCustomTextColor && lt.name.toLowerCase() === curLcd });
                    });
                }, cfg.useCustomTextColor);

                modeM.addSeparator();

                modeM.addItem('Custom Text Colour', () => {
                    cfg.useCustomTextColor = !cfg.useCustomTextColor;
                    if (cfg.useCustomTextColor) {
                        cfg.syncLcdTheme = false;
                    }
                    this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                    this.requestSave();
                    this.#showToast(`Custom Text Colour: ${cfg.useCustomTextColor ? 'ON' : 'OFF'}`);
                    window.Repaint();
                }, { checked: cfg.useCustomTextColor });

                modeM.addItem('Set Custom Text Colour…', () => {
                    const next = pickNormColor(cfg.customTextColor || GdiUtils.RGB(0, 235, 255));
                    if (next !== null) {
                        cfg.customTextColor = next;
                        cfg.useCustomTextColor = true;
                        cfg.syncLcdTheme = false;
                        this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                        this.requestSave();
                        this.#showToast('Custom Text Colour Applied');
                        window.Repaint();
                    }
                });
            });

            appearM.addSubMenu('Overlays && FX', (overlayM) => {
                overlayM.addItem('Disable All Overlays', () => {
                    cfg.overlayAllOff = !cfg.overlayAllOff;
                    this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                    this.#rebuildOverlay();
                }, { checked: cfg.overlayAllOff });
                overlayM.addSeparator();

                overlayM.addItem('Reflection Highlight', () => {
                    cfg.showReflection = !cfg.showReflection;
                    this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                    this.#rebuildOverlay();
                }, { checked: cfg.showReflection });
                overlayM.addItem('CRT Outer Glow', () => {
                    cfg.showGlow = !cfg.showGlow;
                    if (this.#layout.artRect.w > 0) {
                        this.#backdrop.checkGlow(this.#layout.artRect.w, this.#layout.artRect.h, cfg.showGlow, cfg.opGlow, cfg.overlayAllOff);
                    }
                }, { checked: cfg.showGlow });
                overlayM.addItem('CRT Scanlines', () => {
                    cfg.showScanlines = !cfg.showScanlines;
                    this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                    this.#rebuildOverlay();
                }, { checked: cfg.showScanlines && !crtScanActive, disabled: crtScanActive });
                overlayM.addItem('Phosphor Mask', () => {
                    cfg.showPhosphor = !cfg.showPhosphor;
                    this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                    this.#rebuildOverlay();
                }, { checked: cfg.showPhosphor && !cfg.crtMode, disabled: cfg.crtMode });

                overlayM.addSeparator();
                overlayM.addSubMenu('Adjust Opacities', (opacityM) => {
                    opacityM.addItem(`Reflection Opacity... (${cfg.opReflection})`, () => this.setOpacityTarget('Reflection'));
                    opacityM.addItem(`Glow Opacity... (${cfg.opGlow})`,             () => this.setOpacityTarget('Glow'));
                    opacityM.addItem(`Scanlines Opacity... (${cfg.opScanlines})`,   () => this.setOpacityTarget('Scanlines'), { disabled: crtScanActive });
                    opacityM.addItem(`Phosphor Opacity... (${cfg.opPhosphor})`,     () => this.setOpacityTarget('Phosphor'),  { disabled: cfg.crtMode });
                });
            });

            appearM.addSubMenu('Frame && Padding', (frameM) => {
                frameM.addSubMenu('Procedural Bezel', (procM) => {
                    ProceduralBezelEngine.PRESET_NAMES.forEach((name, i) => {
                        if (i === 1 || i === 5 || i === 10 || i === 14) procM.addSeparator();
                        procM.addItem(name, () => {
                            cfg.procBezelMode = i;
                            this.#procBezel.invalidate();
                            this.#crtEngine.invalidate();
                            this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);
                        }, { radio: cfg.procBezelMode === i });
                    });

                    procM.addSeparator();
                    procM.addSubMenu('Frame Colour', (fColM) => {
                        ProceduralBezelEngine.FRAME_COLORS.forEach((fc, i) => {
                            if (i === 1) fColM.addSeparator();
                            fColM.addItem(fc.name, () => {
                                cfg.procBezelColorMode = i;
                                this.#procBezel.invalidate();
                            }, { radio: cfg.procBezelColorMode === i });
                        });
                        fColM.addSeparator();
                        fColM.addItem('Custom Frame Colour...', () => {
                            const newCol = pickNormColor(cfg.procBezelFrameColor);
                            if (newCol !== null) {
                                cfg.procBezelFrameColor = newCol;
                                cfg.procBezelColorMode = ProceduralBezelEngine.FRAME_COLORS.length;
                                this.#procBezel.invalidate();
                            }
                        }, { radio: cfg.procBezelColorMode === ProceduralBezelEngine.FRAME_COLORS.length });
                    }, cfg.procBezelMode === 0);

                    procM.addSubMenu('Accent / Pinstripe Colour', (aColM) => {
                        aColM.addItem('Sync with Active Phosphor / CRT', () => {
                            cfg.procBezelAccentSync = !cfg.procBezelAccentSync;
                            this.#procBezel.invalidate();
                        }, { checked: cfg.procBezelAccentSync });
                        aColM.addSeparator();
                        ProceduralBezelEngine.ACCENT_COLORS.forEach((ac) => {
                            aColM.addItem(ac.name, () => {
                                cfg.procBezelColor = ac.color;
                                cfg.procBezelAccentSync = false;
                                this.#procBezel.invalidate();
                            }, { radio: !cfg.procBezelAccentSync && (cfg.procBezelColor >>> 0) === (ac.color >>> 0), disabled: cfg.procBezelAccentSync });
                        });
                        aColM.addSeparator();
                        aColM.addItem('Custom Accent Colour...', () => {
                            const newCol = pickNormColor(cfg.procBezelColor);
                            if (newCol !== null) {
                                cfg.procBezelColor = newCol;
                                cfg.procBezelAccentSync = false;
                                this.#procBezel.invalidate();
                            }
                        }, {
                            radio: !cfg.procBezelAccentSync && !ProceduralBezelEngine.ACCENT_COLORS.some(ac => (ac.color >>> 0) === (cfg.procBezelColor >>> 0)),
                            disabled: cfg.procBezelAccentSync
                        });
                    }, cfg.procBezelMode === 0);

                    procM.addSeparator();
                    procM.addItem('Uniform Colour (No Specular)', () => {
                        cfg.procBezelUniform = !cfg.procBezelUniform;
                        this.#procBezel.invalidate();
                    }, { checked: cfg.procBezelUniform, disabled: cfg.procBezelMode === 0 });
                    procM.addItem(`Frame Thickness... (${cfg.procBezelSize}px)`, () => this.setOpacityTarget('ProcBezelSize'), { disabled: cfg.procBezelMode === 0 });
                });

                frameM.addSubMenu('Bezel / Overlay (PNG)', (bezelM) => {
                    bezelM.addItem('Enable Bezel Frame', () => {
                        cfg.bezelEnabled = !cfg.bezelEnabled;
                        if (cfg.bezelEnabled && !cfg.bezelFile && bezelNames.length > 0) {
                            cfg.bezelFile = bezelNames[0];
                        }
                        this.loadBezel();
                        this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                        this.#rebuildOverlay();
                    }, { checked: Boolean(cfg.bezelEnabled && cfg.bezelFile) });

                    bezelM.addSeparator();
                    const curClean = this.#stripBezelExt(cfg.bezelFile).toLowerCase();
                    const selIdx = (cfg.bezelEnabled && curClean)
                        ? bezelNames.findIndex(n => n.toLowerCase() === curClean)
                        : -1;

                    bezelM.addItem('None (No Bezel)', () => {
                        cfg.bezelEnabled = false;
                        cfg.bezelFile = '';
                        this.loadBezel();
                        this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                        this.#rebuildOverlay();
                    }, { radio: selIdx === -1 });

                    bezelNames.forEach((name, bi) => {
                        const shortName = name.length > 42 ? `...${name.substring(name.length - 39)}` : name;
                        bezelM.addItem(shortName, () => {
                            cfg.bezelEnabled = true;
                            cfg.bezelFile = name;
                            this.loadBezel();
                            this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                            this.#rebuildOverlay();
                        }, { radio: selIdx === bi });
                    });

                    bezelM.addSeparator();
                    bezelM.addItem('9-Slice Scaling (Preserve Corners)', () => {
                        cfg.bezelNineSlice = !cfg.bezelNineSlice;
                        this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                        this.#rebuildOverlay();
                    }, { checked: cfg.bezelNineSlice });

                    const nineSliceActive = cfg.bezelNineSlice || /_9s$/i.test(curClean);
                    bezelM.addSubMenu(`9-Slice Corner Size (${cfg.bezelSliceSize}px)`, (sliceM) => {
                        [16, 24, 32, 48, 64, 96, 128].forEach((sz) => {
                            sliceM.addItem(`${sz}px`, () => {
                                cfg.bezelSliceSize = sz;
                                this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                                this.#rebuildOverlay();
                            }, { radio: cfg.bezelSliceSize === sz });
                        });
                        sliceM.addSeparator();
                        sliceM.addItem(`Interactive Slider... (${cfg.bezelSliceSize}px)`, () => this.setOpacityTarget('BezelSliceSize'));
                    }, !nineSliceActive);

                    bezelM.addSeparator();
                    bezelM.addItem('Set Bezel Folder...', () => {
                        const f = GdiUtils.prompt('Enter folder path containing bezel/overlay images:', 'Set Bezel Folder', cfg.bezelFolder);
                        if (isShut()) return;
                        if (f) {
                            const cleaned = GdiUtils.sanitizePath(f);
                            const resolved = this.resolveProfileFolder(cleaned);
                            if (resolved && utils.IsDirectory(resolved)) {
                                cfg.bezelFolder = cleaned;
                                this.#cachedBezelImages = null;
                                this.#cachedBezelFolder = null;
                                this.#backdrop.resetFailures();
                                this.loadBezel();
                                this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                                this.#rebuildOverlay();
                                this.saveAll();
                            }
                        }
                    });
                    bezelM.addItem('Reload Bezel List', () => {
                        this.#cachedBezelImages = null;
                        this.#cachedBezelFolder = null;
                        this.#backdrop.resetFailures();
                        this.loadBezel();
                        this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                        this.#rebuildOverlay();
                        this.saveAll();
                    });
                });

                frameM.addSubMenu('Border', (borderM) => {
                    borderM.addItem(`Set Border Size... (${cfg.borderSize}px)`, () => this.setOpacityTarget('Border Size'));
                    borderM.addItem('Change Border Color...', () => {
                        const newCol = pickNormColor(cfg.borderColor);
                        if (newCol !== null) {
                            cfg.borderColor = newCol;
                        }
                    });
                });

                frameM.addSubMenu('Padding', (padM) => {
                    padM.addItem(`Art Padding... (${cfg.albumArtPadding}px)`, () => this.setOpacityTarget('Padding'));
                    padM.addSeparator();
                    padM.addItem(`Left Padding... (${cfg.padLeft}px)`,     () => this.setOpacityTarget('Left Padding'));
                    padM.addItem(`Right Padding... (${cfg.padRight}px)`,   () => this.setOpacityTarget('Right Padding'));
                    padM.addItem(`Top Padding... (${cfg.padTop}px)`,       () => this.setOpacityTarget('Top Padding'));
                    padM.addItem(`Bottom Padding... (${cfg.padBottom}px)`, () => this.setOpacityTarget('Bottom Padding'));
                });
            });
        });

        // 7. Presets
        m.addSubMenu('Presets', (presetM) => {
            presetM.addSubMenu('Load', (loadM) => {
                [1, 2, 3].forEach((i) => {
                    const hasPreset = Boolean(window.GetProperty(`PA.Preset${i}`, null));
                    loadM.addItem(`Preset ${i}${hasPreset ? '' : ' (Empty)'}`, () => this.loadPreset(i), { disabled: !hasPreset });
                });
            });
            presetM.addSubMenu('Save', (saveM) => {
                [1, 2, 3].forEach((i) => {
                    saveM.addItem(`Preset ${i}`, () => this.savePreset(i));
                });
            });
        });

        m.addSeparator();

        // 8. Artwork
        m.addSubMenu('Artwork', (artM) => {
            artM.addItem('Reload Artwork', () => {
                this.#scanner.clearCaches();
                this.#backdrop.resetFailures();
                this.#slideImages = null;
                this.#cachedBezelImages = null;
                this.#cachedBezelFolder = null;
                this.#currentCoverPath = '';
                this.#currentArtKey = '';
                this.loadBezel();
                if (cfg.slideMode) this.startSlideMode(false);
                else if (cfg.imageMode) this.startImageMode(false);
                else if (fb.IsPlaying) this.loadArtworkForTrack(fb.GetNowPlaying(), false);
                else this.clearTrackDisplay();
            });

            const activePicturePath = (cfg.imageMode || cfg.slideMode) ? this.#currentModeImgPath : this.#currentCoverPath;
            const isPictureFile = Boolean(
                activePicturePath &&
                (cfg.imageMode || cfg.slideMode || this.#scanner.isImageFilePath(activePicturePath)) &&
                utils.IsFile(activePicturePath)
            );
            const canViewPicture = Boolean(typeof fb.ShowPictureViewer === 'function' && isPictureFile);
            artM.addItem('Open Artwork in Picture Viewer...', () => {
                if (canViewPicture) {
                    try { fb.ShowPictureViewer(activePicturePath); } catch {}
                }
            }, { disabled: !canViewPicture });

            artM.addSeparator();
            artM.addItem('Add Custom Folder Path...', () => {
                const f = GdiUtils.prompt('Enter folder path for artwork search:', 'Add Custom Artwork Folder', '');
                if (isShut()) return;
                if (f) {
                    const cleaned = GdiUtils.sanitizePath(f);
                    const resolved = this.resolveProfileFolder(cleaned);
                    if (resolved && utils.IsDirectory(resolved)) {
                        this.#customFolders.push(cleaned);
                        this.saveAll();
                        reloadTrackOrDisplay();
                    }
                }
            });
            artM.addSubMenu('Folder Match Depth', (depthM) => {
                [1, 2, 3, 4].forEach((d) => {
                    depthM.addItem(`${d} Sub-folder${d > 1 ? 's' : ''} Deep`, () => {
                        cfg.customFolderDepth = d;
                        this.saveAll();
                        reloadTrackOrDisplay();
                    }, { radio: cfg.customFolderDepth === d });
                });
            });
            if (this.#customFolders.length > 0) {
                artM.addSeparator();
                this.#customFolders.forEach((f, i) => {
                    const shortName = f.length > 45 ? `...${f.substring(f.length - 42)}` : f;
                    artM.addItem(`Remove: ${shortName}`, () => {
                        this.#customFolders.splice(i, 1);
                        this.saveAll();
                        reloadTrackOrDisplay();
                    });
                });
                artM.addSeparator();
                artM.addItem('Clear All Custom Folders', () => {
                    this.#customFolders = [];
                    this.saveAll();
                    reloadTrackOrDisplay();
                });
            }

            artM.addSeparator();
            artM.addItem((resolvedImageFolder && utils.IsDirectory(resolvedImageFolder)) ? 'Change Image Folder...' : 'Set Image Folder...', () => {
                const f = GdiUtils.prompt('Enter custom image folder path for slideshow/display:', 'Set Image Folder', cfg.imageFolder);
                if (isShut()) return;
                if (f) {
                    const cleaned = GdiUtils.sanitizePath(f);
                    const resolved = this.resolveProfileFolder(cleaned);
                    if (resolved && utils.IsDirectory(resolved)) {
                        cfg.imageFolder = cleaned;
                        this.#slideImages = null;
                        this.saveAll();
                        if (cfg.imageMode) this.startImageMode(false);
                        else if (cfg.slideMode) this.startSlideMode(false);
                    }
                }
            });
        });

        // 9. Maintenance
        m.addSubMenu('Maintenance', (maintM) => {
            maintM.addItem('Reset Visual Settings to Defaults', () => {
                this.stopSlideMode(false);
                this.stopImageMode(false);
                for (let mId = 0; mId < PanelArtController.TEXT_MODES.length; mId++) {
                    try { window.SetProperty(this.#textModeConfigKey(mId), null); } catch {}
                }
                this.config = SettingsSchema.reset(this.config, { includeResetAll: false, defaults: PanelArtController.DEFAULTS });
                if (!this.config.bezelFolder) this.config.bezelFolder = PanelArtController.DEFAULTS.bezelFolder;
                this.#scanner.clearCaches();
                this.#crtEngine.invalidate();
                this.#procBezel.invalidate();
                this.#backdrop.resetFailures();
                this.loadBezel();
                this.#applyTextMode(this.config.textDisplayMode);
                this.#dirtyFlags = PanelArtController.DIRTY.ALL;
                this.#rebuildBackground();
                this.#rebuildOverlay();
                if (fb.IsPlaying) this.loadArtworkForTrack(fb.GetNowPlaying(), false);
                else this.clearTrackDisplay();
            });

            maintM.addItem('Factory Reset (All Settings & Folders)...', () => {
                const confirm = GdiUtils.prompt('Type YES to reset all settings, custom folders and paths to factory defaults:', 'Confirm Factory Reset', '');
                if (isShut()) return;
                if (confirm?.toUpperCase() === 'YES') {
                    this.stopSlideMode(false);
                    this.stopImageMode(false);
                    this.#customFolders = [];
                    for (let p = 1; p <= 3; p++) window.SetProperty(`PA.Preset${p}`, null);
                    for (let mId = 0; mId < PanelArtController.TEXT_MODES.length; mId++) {
                        try { window.SetProperty(this.#textModeConfigKey(mId), null); } catch {}
                    }
                    this.config = SettingsSchema.reset(this.config, { includeResetAll: true, defaults: PanelArtController.DEFAULTS });
                    this.saveAll();
                    this.#scanner.clearCaches();
                    this.#crtEngine.invalidate();
                    this.#procBezel.invalidate();
                    this.#backdrop.resetFailures();
                    this.#cachedBezelImages = null;
                    this.#cachedBezelFolder = null;
                    this.#slideImages = null;
                    this.loadBezel();
                    this.#applyTextMode(this.config.textDisplayMode);
                    this.#dirtyFlags = PanelArtController.DIRTY.ALL;
                    this.#rebuildBackground();
                    this.#rebuildOverlay();
                    if (fb.IsPlaying) this.loadArtworkForTrack(fb.GetNowPlaying(), false);
                    else this.clearTrackDisplay();
                }
            });
        });

        const selected = m.track(x, y);
        if (isShut()) return true;
        if (selected === 0) return true;

        this.requestSave();
        window.Repaint();
        return true;
    }

    // ========================================================================================
    // EVENT DELEGATION
    // ========================================================================================
    onSize() {
        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) return;
        const w = window.Width;
        const h = window.Height;

        if (w <= 0 || h <= 0) {
            if (this.#repaintTimer) {
                window.ClearTimeout(this.#repaintTimer);
                this.#repaintTimer = null;
            }
            this.#syncSlideVisibility();
            return;
        }

        this.#syncSlideVisibility();

        if (GdiUtils.refreshDpi()) {
            this.#dpiScale = GdiUtils.dpiScale;
            this.#fonts.clear();
            if (this.#hudFont?.Dispose) { try { this.#hudFont.Dispose(); } catch {} }
            this.#hudFont = null;
        }

        this.#crtEngine.invalidate();
        this.#procBezel.invalidate();
        this.#backdrop.invalidateOverlay();
        this.#dirtyFlags = PanelArtController.DIRTY.ALL;
        this.requestRepaint();
    }

    onFocus(isFocused) {
        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) return;
        if (isFocused) {
            this.#dirtyFlags = PanelArtController.DIRTY.ALL;
            window.Repaint();
        }
    }

    onMouseMove(x, y) {
        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) return;

        this.#mouseX = (x !== undefined) ? x : -1;
        this.#mouseY = (y !== undefined) ? y : -1;

        const wasHidden = this.#slideWasHidden;
        this.#syncSlideVisibility();

        if (wasHidden && !this.#slideWasHidden) {
            this.#dirtyFlags = PanelArtController.DIRTY.ALL;
            window.Repaint();
        }
    }

    onMouseLeave() {
        this.#mouseX = -1;
        this.#mouseY = -1;
    }

    onAlbumArtDone(handle, art_id, image, image_path) {
        let validImg = image;
        if (validImg && (validImg.Width <= 0 || validImg.Height <= 0)) {
            try { validImg.Dispose(); } catch {}
            validImg = null;
        }

        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) {
            if (validImg) { try { validImg.Dispose(); } catch {} }
            return;
        }

        if (!this.#asyncArtToken || this.#asyncArtToken !== this.#artGenerationToken ||
            (this.#asyncArtRawPath && handle?.RawPath && handle.RawPath !== this.#asyncArtRawPath)) {
            if (validImg) { try { validImg.Dispose(); } catch {} }
            return;
        }
        this.#asyncArtToken = 0;
        this.#asyncArtRawPath = '';

        if (validImg) {
            this.#disposeScaledCover();
            if (this.#coverImg) { try { this.#coverImg.Dispose(); } catch {} }
            this.#coverImg = validImg;
            this.#currentCoverPath = image_path || '';
            if (this.#currentArtKey) {
                if (this.#scanner.isImageFilePath(this.#currentCoverPath)) {
                    this.#scanner.setArtMemoryCache(this.#currentArtKey, this.#currentCoverPath);
                } else {
                    this.#scanner.setArtMemoryCache(this.#currentArtKey, { embedded: true });
                }
            }
            this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT | PanelArtController.DIRTY.BACKGROUND);
            this.#rebuildBackground();
        } else {
            const hadCover = Boolean(this.#coverImg);
            this.#disposeScaledCover();
            if (this.#coverImg) { try { this.#coverImg.Dispose(); } catch {} }
            this.#coverImg = null;
            this.#currentCoverPath = '';
            if (this.#currentArtKey) {
                this.#scanner.setArtMemoryCache(this.#currentArtKey, { isNone: true });
            }
            if (hadCover) {
                this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT | PanelArtController.DIRTY.BACKGROUND);
                this.#rebuildBackground();
            } else {
                this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                if (!this.#backdrop.cacheBmp) this.#rebuildBackground();
            }
        }

        window.Repaint();
    }

    onLoadImageDone(cookie, image) {
        if (this.#lifecycle === PanelArtController.LIFECYCLE.SHUTDOWN) {
            if (image) { try { image.Dispose(); } catch {} }
            return;
        }
        if (!this.#imgLoader.onLoadImageDone(cookie, image)) {
            if (image) { try { image.Dispose(); } catch {} }
        }
    }

    getOpacity(target) {
        const meta = this.#getSliderMeta(target);
        return meta ? this.config[meta.key] : 255;
    }

    setOpacity(target, val) {
        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) return;
        const meta = this.#getSliderMeta(target);
        if (!meta) return;
        const clamped = GdiUtils.clamp(val, meta.min, meta.max);
        this.config[meta.key] = clamped;

        switch (target) {
            case 'BlurRadius':
            case 'DarkenValue':
                this.#saveTextModeConfig(this.config.textDisplayMode);
                this.#dirtyFlags |= PanelArtController.DIRTY.BACKGROUND;
                this.#rebuildBackground();
                break;
            case 'Reflection':
            case 'Scanlines':
            case 'Phosphor':
            case 'BezelSliceSize':
                this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                this.#rebuildOverlay();
                break;
            case 'Glow':
                if (this.#layout.artRect.w > 0) {
                    this.#backdrop.checkGlow(this.#layout.artRect.w, this.#layout.artRect.h, this.config.showGlow, clamped, this.config.overlayAllOff);
                }
                break;
            case 'Border Size':
                this.#crtEngine.invalidate();
                this.#procBezel.invalidate();
                this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);
                break;
            case 'CrtBezelSize':
            case 'CrtCurvature':
                this.#crtEngine.invalidate();
                this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);
                break;
            case 'CrtGlowLevel':
                this.#crtEngine.invalidate();
                this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                break;
            case 'ProcBezelSize':
                this.#procBezel.invalidate();
                this.#crtEngine.invalidate();
                this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);
                break;
            case 'Padding':
            case 'Left Padding':
            case 'Right Padding':
            case 'Top Padding':
            case 'Bottom Padding':
                this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);
                break;
        }
        this.requestSave();
        window.Repaint();
    }

    onMouseWheel(step) {
        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) return false;
        if (!Number.isFinite(step) || step === 0) return false;
        if (this.#opacityTarget) {
            const meta = this.#getSliderMeta(this.#opacityTarget);
            if (!meta) return false;
            const inc = (meta.step === 1 && utils.IsKeyPressed(0x10)) ? 5 : meta.step;
            this.setOpacity(this.#opacityTarget, this.getOpacity(this.#opacityTarget) + (step > 0 ? inc : -inc));
            return true;
        }
        if (this.#isMouseOverText()) {
            if (utils.IsKeyPressed(0x10)) {
                this.cycleLcdTheme(step > 0 ? 1 : -1);
            } else {
                this.cycleTextMode(step > 0 ? 1 : -1);
            }
            return true;
        }
        return false;
    }

    setOpacityTarget(target) {
        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) return;
        if (this.#opacityTarget === target) return;
        this.#opacityTarget = target;
        window.Repaint();
    }

    loadPreset(slot) {
        if (slot < 1 || slot > 3) return;
        const raw = window.GetProperty(`PA.Preset${slot}`, null);
        if (!raw) return;
        try {
            const d = JSON.parse(raw);
            if (!d || typeof d !== 'object') return;
            this.config = SettingsSchema.sanitize(d, this.config, { skipNoPreset: true });
            if (!this.config.bezelFolder) this.config.bezelFolder = PanelArtController.DEFAULTS.bezelFolder;

            this.#dirtyFlags = PanelArtController.DIRTY.ALL;
            this.#scanner.clearCaches();
            this.#crtEngine.invalidate();
            this.#procBezel.invalidate();
            this.#backdrop.resetFailures();
            this.#slideImages = null;
            this.loadBezel();
            this.#rebuildBackground();
            this.#rebuildOverlay();
            this.requestSave();
            window.Repaint();
        } catch (err) {
            console.log(`[PanelArt] Failed to load preset ${slot}: ${err}`);
        }
    }

    savePreset(slot) {
        if (slot < 1 || slot > 3) return;
        window.SetProperty(`PA.Preset${slot}`, JSON.stringify(this.config));
    }

    onNotifyData(name, info) {
        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) return;

        if (name === 'LcdThemeSync' && typeof info === 'string') {
            const themeName = String(info);
            if (themeName !== '~Preview' &&
                this.config.syncLcdTheme &&
                !this.config.useCustomTextColor &&
                PanelArtController.LCD_THEMES.some(t => t.name.toLowerCase() === themeName.toLowerCase()) &&
                this.config.currentLcdTheme.toLowerCase() !== themeName.toLowerCase()) {
                this.config.currentLcdTheme = themeName;
                this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                this.requestSave();
                window.Repaint();
            }
            return;
        }

        if (name === 'ArtFolder' && typeof info === 'string' && info && !fb.IsPlaying && !this.config.imageMode && !this.config.slideMode) {
            const folderPath = String(info);
            if (!utils.IsDirectory(folderPath)) return;

            const sel = this.#getSafeHandle(null);
            if (sel && sel.Path) {
                const lastSlash = Math.max(sel.Path.lastIndexOf('\\'), sel.Path.lastIndexOf('/'));
                const trackDir = (lastSlash > 0 ? sel.Path.substring(0, lastSlash) : '').toLowerCase();
                const targetDir = folderPath.toLowerCase().replace(/[\\/]+$/, '');
                if (trackDir && targetDir && (trackDir === targetDir || trackDir.startsWith(`${targetDir}\\`) || trackDir.startsWith(`${targetDir}/`))) {
                    this.loadArtworkForTrack(sel, false);
                    return;
                }
            }

            const thisToken = ++this.#artGenerationToken;
            if (this.#pendingSearchTimer) { window.ClearTimeout(this.#pendingSearchTimer); this.#pendingSearchTimer = null; }

            this.#pendingSearchTimer = window.SetTimeout(() => {
                this.#pendingSearchTimer = null;
                if (thisToken !== this.#artGenerationToken || this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE || fb.IsPlaying) return;

                const res = this.#scanner.searchDirectory(folderPath, ArtScanner.FAST_NAMES, true, false, this.config.customFolderDepth, Date.now() + 25);
                if (thisToken !== this.#artGenerationToken || this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE || fb.IsPlaying) return;

                if (res) this.applyNewArtwork(res, thisToken);
            }, 30);
        }
    }

    onMetadbChanged(handle_list, fromhook) {
        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE || fromhook || !handle_list) return;
        try {
            let target = null;
            if (fb.IsPlaying) {
                target = fb.GetNowPlaying();
            } else if (this.#currentTrackPath) {
                const sel = fb.GetSelection();
                if (sel && sel.Path === this.#currentTrackPath) target = sel;
            }
            if (!target || handle_list.Find(target) === -1) return;

            let parts = [];
            try {
                const raw = this.#compoundTf.EvalWithMetadb(target) ?? '';
                parts = raw.split('\x01');
            } catch {}

            const trackDir = parts[0] ?? '';
            const rawAlbum = parts[2] ?? '';
            const rawTitle = parts[4] ?? '';
            const rawDisc  = (parts[8] ?? '').trim();

            const newArtKey = this.#scanner.getArtworkIdentityKey(trackDir, rawAlbum, rawDisc, rawTitle || target.Path);

            this.#updateTrackMetadata(parts);

            if (newArtKey === this.#currentArtKey) {
                this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                window.Repaint();
            } else {
                this.loadArtworkForTrack(target, false);
            }
        } catch {}
    }

    onFontChanged() {
        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) return;
        GdiUtils.refreshDpi();
        this.#dpiScale = GdiUtils.dpiScale;
        this.#fonts.clear();
        if (this.#hudFont?.Dispose) { try { this.#hudFont.Dispose(); } catch {} }
        this.#hudFont = null;
        this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);
        window.Repaint();
    }

    onKeyDown(vkey) {
        if (this.#lifecycle !== PanelArtController.LIFECYCLE.LIVE) return false;
        const ctrl  = utils.IsKeyPressed(0x11);
        const shift = utils.IsKeyPressed(0x10);
        const alt   = utils.IsKeyPressed(0x12);

        if (vkey === 0x1B && this.#opacityTarget !== null) { // Escape
            this.setOpacityTarget(null);
            return true;
        }
        if (this.#opacityTarget !== null && !ctrl && !alt) {
            if (vkey === 0x26 || vkey === 0x27) return this.onMouseWheel(1);
            if (vkey === 0x28 || vkey === 0x25) return this.onMouseWheel(-1);
        }

        // Alt + Up/Down: cycle Text Display Mode
        if (!ctrl && !shift && alt && (vkey === 0x26 || vkey === 0x28)) {
            this.cycleTextMode(vkey === 0x26 ? -1 : 1);
            return true;
        }

        // Ctrl + Alt + Left/Right: cycle synced LCD Theme
        if (ctrl && !shift && alt && (vkey === 0x25 || vkey === 0x27)) {
            this.cycleLcdTheme(vkey === 0x27 ? 1 : -1);
            return true;
        }

        if (ctrl && shift && !alt) {
            if (vkey === 0x43) { // Ctrl+Shift+C
                this.toggleCrtMode();
                return true;
            }
            if (vkey === 0x26) { this.cycleProcBezel(-1); return true; }           // Ctrl+Shift+Up
            if (vkey === 0x28) { this.cycleProcBezel(1);  return true; }           // Ctrl+Shift+Down
            if (vkey === 0x25) { this.cycleProcBezelFrameColor(-1); return true; } // Ctrl+Shift+Left
            if (vkey === 0x27) { this.cycleProcBezelFrameColor(1);  return true; } // Ctrl+Shift+Right
        }
        if (ctrl && !shift && !alt) { // Ctrl only
            if (vkey === 0x26) { this.cycleBezel(-1); return true; } // UP
            if (vkey === 0x28) { this.cycleBezel(1);  return true; } // DOWN
        }
        return false;
    }

    dispose() {
        if (this.#lifecycle === PanelArtController.LIFECYCLE.SHUTDOWN) return;
        this.saveAll();
        this.#lifecycle = PanelArtController.LIFECYCLE.SHUTDOWN;
        this.#artGenerationToken++;
        this.#bezelLoadToken++;
        this.#asyncArtToken = 0;
        this.#asyncArtRawPath = '';
        this.#imgLoader.clear();

        if (this.#initTimer)          { window.ClearTimeout(this.#initTimer);          this.#initTimer = null; }
        if (this.#repaintTimer)       { window.ClearTimeout(this.#repaintTimer);       this.#repaintTimer = null; }
        if (this.#glitchTimer)        { window.ClearInterval(this.#glitchTimer);       this.#glitchTimer = null; }
        if (this.#slideTimer)         { window.ClearInterval(this.#slideTimer);        this.#slideTimer = null; }
        if (this.#saveTimeout)        { window.ClearTimeout(this.#saveTimeout);        this.#saveTimeout = null; }
        if (this.#bezelNotifyTimeout) { window.ClearTimeout(this.#bezelNotifyTimeout); this.#bezelNotifyTimeout = null; }
        if (this.#pendingSearchTimer) { window.ClearTimeout(this.#pendingSearchTimer); this.#pendingSearchTimer = null; }

        this.#disposeScaledCover();
        this.#disposeScaledMode();
        if (this.#coverImg) { try { this.#coverImg.Dispose(); } catch {} this.#coverImg = null; }
        if (this.#modeImg)  { try { this.#modeImg.Dispose(); }  catch {} this.#modeImg = null; }
        if (this.#bezelBmp) { try { this.#bezelBmp.Dispose(); } catch {} this.#bezelBmp = null; }
        if (this.#hudFont?.Dispose) { try { this.#hudFont.Dispose(); } catch {} }
        this.#hudFont = null;
        this.#disposeTextBlock();

        this.#crtEngine.dispose();
        this.#procBezel.dispose();
        this.#backdrop.dispose();
        this.#fonts.clear();
        this.#scanner.clearCaches();
        this.#slideImages = null;
    }
}

// ============================================================================================
// 6. SMP GLOBAL HOOKS & DISPATCH
// ============================================================================================
const app = new PanelArtController();

function on_paint(gr) {
    app.onPaint(gr);
}

function on_size() {
    app.onSize();
}

function on_focus(is_focused) {
    app.onFocus(is_focused);
}

function on_mouse_move(x, y, mask) {
    app.onMouseMove(x, y);
}

function on_mouse_leave() {
    app.onMouseLeave();
}

function on_playback_new_track(metadb) {
    if (!app.isLive) return;
    app.loadArtworkForTrack(metadb, true);
}

function on_playback_stop(reason) {
    if (!app.isLive) return;
    if (reason !== 2) app.clearTrackDisplay();
}

function on_playback_pause() {
    if (!app.isLive) return;
    app.requestRepaint();
}

function on_playback_starting() {
    if (!app.isLive) return;
    app.requestRepaint();
}

function on_playback_seek() {}

function on_selection_changed() {
    if (!app.isLive || fb.IsPlaying) return;
    try {
        const sel = fb.GetSelection();
        if (sel?.Path && !app.isSameSelectedTrack(sel)) {
            app.loadArtworkForTrack(sel, false);
        }
    } catch {}
}

function on_item_focus_change() {
    if (!app.isLive || fb.IsPlaying) return;
    try {
        const focus = (typeof fb.GetFocusItem === 'function') ? fb.GetFocusItem() : null;
        const target = focus?.Path ? focus : fb.GetSelection();
        if (target?.Path && !app.isSameSelectedTrack(target)) {
            app.loadArtworkForTrack(target, false);
        }
    } catch {}
}

function on_colours_changed() {
    if (!app.isLive) return;
    app.refreshColours();
}

function on_font_changed() {
    if (!app.isLive) return;
    app.onFontChanged();
}

function on_metadb_changed(handle_list, fromhook) {
    if (!app.isLive) return;
    app.onMetadbChanged(handle_list, fromhook);
}

function on_get_album_art_done(handle, art_id, image, image_path) {
    app.onAlbumArtDone(handle, art_id, image, image_path);
}

function on_load_image_done(cookie, image, image_path) {
    app.onLoadImageDone(cookie, image);
}

function on_mouse_wheel(step) {
    return app.onMouseWheel(step);
}

function on_mouse_rbtn_up(x, y, mask) {
    if (!app.isLive || (mask & 4)) return false;
    return app.showContextMenu(x, y);
}

function on_mouse_lbtn_dblclk() {
    if (!app.isLive) return;
    if (app.config.slideMode) {
        app.stopSlideMode();
    } else if (app.config.imageMode) {
        app.stopImageMode();
    } else {
        app.startImageMode(true);
    }
}

function on_mouse_lbtn_up() {
    if (!app.isLive) return;
    app.setOpacityTarget(null);
}

function on_key_down(vkey) {
    return app.onKeyDown(vkey);
}

function on_notify_data(name, info) {
    app.onNotifyData(name, info);
}

function on_script_unload() {
    if (app && typeof app.dispose === 'function') {
        app.dispose();
    }
}

// Initialize Controller
app.init();