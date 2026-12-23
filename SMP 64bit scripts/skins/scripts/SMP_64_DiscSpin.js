'use strict';
		      // -============ AUTHOR L.E.D. ===========- \\
		     // -======= SMP 64bit Disc Spin V6.6 =======- \\
		    // -====== Spins Disc + Artwork + Cover ======- \\

    // ===================*** Foobar2000 64bit ***================== \\
   // ======= For Spider Monkey Panel 64bit, author: marc2003 ======= \\
  // ====== Masking All Images, Creates a Disc from Album Art+  ====== \\
 // ======== Sample Code ApplyMask author: T.P Wang / marc2003 ======== \\
// ==-== Inspired by "CD Album Art, @authors "marc2003, Jul23, vnav" =-==\\

/* 
 * Custom License for foobar2000 Themes
 * Copyright (c) 2026 [L.E.D.]
 * Allowed: Non-commercial use and modification.
 * Prohibited: Paid products/themes, subscriptions, or cloud-bundled services.
 * See License.txt.
 */

window.DefineScript('SMP 64bit Disc Spin', { 
    author: 'L.E.D.', 
    version: '6.6',
    features: { grab_focus: true } 
});

if ('DrawMode' in window) window.DrawMode = 0; // 0 - GDI+ mode, 1 - D2D mode Jsplitter etc.
if ('DlgCode' in window)  window.DlgCode  = 0x0004; // DLGC_WANTALLKEYS: Captures arrow keys and modifier shortcuts

// ============================================================================================
// 1. HELPERS, MENU BUILDER, ASYNC LOADER & SETTINGS SCHEMA
// ============================================================================================
class GdiUtils {
    static #dpiScale = (typeof window.DPI === 'number' && window.DPI > 0) ? window.DPI / 96 : 1;
    // Maps UI option index -> GDI+ InterpolationMode:
    // 0: Nearest Neighbor (Fastest) -> 5 | 1: Low Quality -> 1 | 2: Bilinear (High Quality) -> 3
    static INTERP_MAP = [5, 1, 3];

    static resolveInterp(mode) {
        const idx = mode | 0;
        return (idx >= 0 && idx < this.INTERP_MAP.length) ? this.INTERP_MAP[idx] : 3;
    }

    static get dpiScale() {
        return this.#dpiScale;
    }

    static refreshDpi() {
        this.#dpiScale = (typeof window.DPI === 'number' && window.DPI > 0) ? window.DPI / 96 : 1;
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
        const cr = r < 0 ? 0 : r > 255 ? 255 : r | 0;
        const cg = g < 0 ? 0 : g > 255 ? 255 : g | 0;
        const cb = b < 0 ? 0 : b > 255 ? 255 : b | 0;
        return (0xFF000000 | (cr << 16) | (cg << 8) | cb) >>> 0;
    }

    static RGBA(r, g, b, a) {
        const ca = a < 0 ? 0 : a > 255 ? 255 : a | 0;
        const cr = r < 0 ? 0 : r > 255 ? 255 : r | 0;
        const cg = g < 0 ? 0 : g > 255 ? 255 : g | 0;
        const cb = b < 0 ? 0 : b > 255 ? 255 : b | 0;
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

    static hsvToArgb(h, s, v, alpha) {
        h = ((h % 360) + 360) % 360;
        const c = v * s;
        const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
        const m = v - c;
        let r = 0, g = 0, b = 0;
        if (h < 60)       { r = c; g = x; b = 0; }
        else if (h < 120) { r = x; g = c; b = 0; }
        else if (h < 180) { r = 0; g = c; b = x; }
        else if (h < 240) { r = 0; g = x; b = c; }
        else if (h < 300) { r = x; g = 0; b = c; }
        else              { r = c; g = 0; b = x; }
        return ((alpha << 24) | (Math.round((r + m) * 255) << 16)
                      | (Math.round((g + m) * 255) << 8)
                      | Math.round((b + m) * 255)) >>> 0;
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
    static FIELDS = [
        { key: 'spinningEnabled',     prop: 'RP.SpinningEnabled',         type: 'bool',  def: true,  group: 'style' },
        { key: 'spinSpeed',           prop: 'RP.SpinSpeed',               type: 'float', def: 2.0,   min: 0.5, max: 5.0, group: 'style' },
        { key: 'spinFPS',             prop: 'RP.SpinFPS',                 type: 'enum',  def: 30,    values: [30, 60], num: true, group: 'style' },
        { key: 'useAlbumArtOnly',     prop: 'RP.UseAlbumArtOnly',         type: 'bool',  def: false, group: 'style' },
        { key: 'keepAspectRatio',     prop: 'RP.KeepAspectRatio',         type: 'bool',  def: true,  group: 'style' },
        { key: 'interpolationMode',   prop: 'RP.InterpolationMode',       type: 'int',   def: 0,     min: 0,   max: 2, group: 'style' },
        { key: 'maxImageSize',        prop: 'RP.MaxImageSize',            type: 'int',   def: 500,   min: 125, max: 2000, group: 'style' },
        { key: 'maskType',            prop: 'RP.MaskType',                type: 'int',   def: 0,     min: 0,   max: 2, group: 'style' },
        { key: 'userOverrideMask',    prop: 'RP.UserOverrideMask',        type: 'bool',  def: false, group: 'style' },
        { key: 'customFolderDepth',   prop: 'RP.CustomFolderDepth',       type: 'int',   def: 2,     min: 1,   max: 4, group: 'panel' },

        { key: 'showReflection',      prop: 'Disc.ShowReflection',        type: 'bool',  def: true,  group: 'style' },
        { key: 'opReflection',        prop: 'Disc.OpReflection',          type: 'int',   def: 25,    min: 0,   max: 255, group: 'style' },
        { key: 'showGlow',            prop: 'Disc.ShowGlow',              type: 'bool',  def: false, group: 'style' },
        { key: 'opGlow',              prop: 'Disc.OpGlow',                type: 'int',   def: 80,    min: 0,   max: 255, group: 'style' },
        { key: 'showScanlines',       prop: 'Disc.ShowScanlines',         type: 'bool',  def: false, group: 'style' },
        { key: 'opScanlines',         prop: 'Disc.OpScanlines',           type: 'int',   def: 100,   min: 0,   max: 255, group: 'style' },
        { key: 'showPhosphor',        prop: 'Disc.ShowPhosphor',          type: 'bool',  def: true,  group: 'style' },
        { key: 'opPhosphor',          prop: 'Disc.OpPhosphor',            type: 'int',   def: 20,    min: 0,   max: 255, group: 'style' },
        { key: 'phosphorTheme',       prop: 'Disc.PhosphorTheme',         type: 'int',   def: 8,     min: 0,   max: 10, group: 'style' },
        { key: 'customPhosphorColor', prop: 'Disc.CustomPhosphorColor',   type: 'color', def: 0xFFFFFFFF, group: 'style' },
        { key: 'overlayAllOff',       prop: 'Disc.OverlayAllOff',         type: 'bool',  def: false, group: 'style' },

        { key: 'crtMode',             prop: 'Disc.CrtMode',               type: 'bool',  def: false, group: 'style' },
        { key: 'crtPhosphor',         prop: 'Disc.CrtPhosphor',           type: 'int',   def: 0,     min: 0,   max: 3,   group: 'style' },
        { key: 'crtScanlines',        prop: 'Disc.CrtScanlines',          type: 'bool',  def: true,  group: 'style' },
        { key: 'crtScanlineLevel',    prop: 'Disc.CrtScanlineLevel',      type: 'int',   def: 0,     min: 0,   max: 2,   group: 'style' },
        { key: 'crtMaskType',         prop: 'Disc.CrtMaskType',           type: 'int',   def: 0,     min: 0,   max: 3,   group: 'style' },
        { key: 'crtBezel',            prop: 'Disc.CrtBezel',              type: 'int',   def: 2,     min: 0,   max: 4,   group: 'style' },
        { key: 'crtBezelSize',        prop: 'Disc.CrtBezelSize',          type: 'int',   def: 10,    min: 4,   max: 40,  group: 'style' },
        { key: 'crtCurvature',        prop: 'Disc.CrtCurvature',          type: 'int',   def: 30,    min: 0,   max: 100, group: 'style' },
        { key: 'crtVignette',         prop: 'Disc.CrtVignette',           type: 'int',   def: 1,     min: 0,   max: 5,   group: 'style' },
        { key: 'crtGlare',            prop: 'Disc.CrtGlare',              type: 'bool',  def: false, group: 'style' },
        { key: 'crtGlow',             prop: 'Disc.CrtGlow',               type: 'bool',  def: true,  group: 'style' },
        { key: 'crtGlowLevel',        prop: 'Disc.CrtGlowLevel',          type: 'int',   def: 35,    min: 0,   max: 100, group: 'style' },

        { key: 'procBezelMode',       prop: 'Disc.ProcBezelMode',         type: 'int',   def: 0,     min: 0,   max: 19,  group: 'style' },
        { key: 'procBezelSize',       prop: 'Disc.ProcBezelSize',         type: 'int',   def: 14,    min: 4,   max: 40,  group: 'style' },
        { key: 'procBezelColor',      prop: 'Disc.ProcBezelColor',        type: 'color', def: GdiUtils.RGB(212, 175, 55), group: 'style', resetAll: true },
        { key: 'procBezelColorMode',  prop: 'Disc.ProcBezelColorMode',    type: 'int',   def: 0,     min: 0,   max: 10,  group: 'style' },
        { key: 'procBezelFrameColor', prop: 'Disc.ProcBezelFrameColor',   type: 'color', def: GdiUtils.RGB(64, 68, 76),   group: 'style', resetAll: true },
        { key: 'procBezelAccentSync', prop: 'Disc.ProcBezelAccentSync',   type: 'bool',  def: false, group: 'style' },
        { key: 'procBezelUniform',    prop: 'Disc.ProcBezelUniform',      type: 'bool',  def: false, group: 'style' },

        { key: 'borderSize',          prop: 'Disc.BorderSize',            type: 'int',   def: 0,     min: 0,   max: 50, group: 'style' },
        { key: 'borderColor',         prop: 'Disc.BorderColor',           type: 'color', def: 0xFF202020, group: 'style' },
        { key: 'discPadding',         prop: 'Disc.Padding',               type: 'int',   def: 12,    min: 0,   max: 100, group: 'style' },
        { key: 'albumPadding',        prop: 'Disc.AlbumPadding',          type: 'int',   def: 0,     min: 0,   max: 100, group: 'style' },
        { key: 'padLeft',             prop: 'Disc.PadLeft',               type: 'int',   def: 0,     min: 0,   max: 100, group: 'style' },
        { key: 'padRight',            prop: 'Disc.PadRight',              type: 'int',   def: 0,     min: 0,   max: 100, group: 'style' },
        { key: 'padTop',              prop: 'Disc.PadTop',                type: 'int',   def: 0,     min: 0,   max: 100, group: 'style' },
        { key: 'padBottom',           prop: 'Disc.PadBottom',             type: 'int',   def: 0,     min: 0,   max: 100, group: 'style' },

        { key: 'bezelFolder',         prop: 'Disc.BezelFolder',           type: 'path',  def: 'profile\\skins\\overlay', group: 'panel', resetAll: true, fallbackToDef: true },
        { key: 'bezelEnabled',        prop: 'Disc.BezelEnabled',          type: 'bool',  def: false, group: 'style' },
        { key: 'bezelFile',           prop: 'Disc.BezelFile',             type: 'str',   def: '',    group: 'style' },

        { key: 'backgroundEnabled',   prop: 'Disc.BackgroundEnabled',     type: 'bool',  def: true,  group: 'style' },
        { key: 'blurRadius',          prop: 'Disc.BlurRadius',            type: 'int',   def: 240,   min: 0,   max: 254, group: 'style' },
        { key: 'blurEnabled',         prop: 'Disc.BlurEnabled',           type: 'bool',  def: true,  group: 'style' },
        { key: 'darkenValue',         prop: 'Disc.DarkenValue',           type: 'int',   def: 10,    min: 0,   max: 50, group: 'style' },
        { key: 'customBgColor',       prop: 'Disc.CustomBackgroundColor', type: 'color', def: 0xFF191919, group: 'style' },
        { key: 'bgUseUIColor',        prop: 'Disc.BgUseUIColor',          type: 'bool',  def: false, group: 'style' }
    ];

    static defaults(overrides = null) {
        const out = {};
        for (const f of this.FIELDS) out[f.key] = f.def;
        if (overrides) Object.assign(out, overrides);
        return out;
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
            case 'float': {
                if (typeof raw === 'boolean') return fallback;
                if (typeof raw === 'string' && raw.trim() === '') return fallback;
                const n = Number(raw);
                return Number.isFinite(n) ? GdiUtils.clamp(n, f.min, f.max) : fallback;
            }
            case 'enum': {
                if (f.num && (typeof raw === 'boolean' || (typeof raw === 'string' && raw.trim() === ''))) return fallback;
                const v = f.num ? Number(raw) : raw;
                return f.values.includes(v) ? v : fallback;
            }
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
            default:
                return String(raw ?? fallback);
        }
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

    static loadProperties(fallbackDefaults) {
        const out = {};
        for (const f of this.FIELDS) {
            const def = (fallbackDefaults && f.key in fallbackDefaults) ? fallbackDefaults[f.key] : f.def;
            out[f.key] = this.coerce(f, window.GetProperty(f.prop, def), def);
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
// 2. ARTWORK & DISCOVERY SCANNER (BUDGET-GUARDED ENGINE)
// ============================================================================================
class ArtScanner {
    static EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.bmp', '.gif'];
    static FAST_DISC  = ['cd', 'disc', 'vinyl', 'media', 'record', 'cd1', 'disc1'];
    static FAST_COVER = ['cover', 'front', 'folder', 'albumart'];
    static BLACKLIST  = ['back', 'rear', 'tray', 'inlay', 'booklet', 'case', 'matrix', 'spine', 'inside', 'digipak'];
    static DISC_REGEX = /^(?:cd|disc|disk|side|vinyl|disque|vol|part|volume)[\s_.\-]*\d+$/i;
    static MULTI_DISC_PARENT_RE = /[\\/](?:[\s\(\-\[]*)(?:cd|disc|disk|side|vinyl|disque|vol|part|volume)[\s_.\-]*(?:\d+|[ab])[^\\]*$/i;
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

    getMemoryCache(key) {
        if (!this.#artPathCache.has(key)) return null;
        const cached = this.#artPathCache.get(key);
        if (cached) {
            if (cached.embedded || cached.isNone) return cached;
            const discOk  = !cached.disc  || (this.isImageFilePath(cached.disc)  && utils.IsFile(cached.disc));
            const coverOk = !cached.cover || (this.isImageFilePath(cached.cover) && utils.IsFile(cached.cover));
            if (discOk && coverOk && (cached.disc || cached.cover)) return cached;
        }
        this.#artPathCache.delete(key);
        return null;
    }

    setMemoryCache(key, val) {
        if (!val) return;
        if (val.embedded || val.isNone) {
            if (this.#artPathCache.size > 500) {
                this.#artPathCache.delete(this.#artPathCache.keys().next().value);
            }
            this.#artPathCache.set(key, {
                disc: null,
                cover: null,
                embedded: Boolean(val.embedded),
                isNone: Boolean(val.isNone)
            });
            return;
        }
        const disc  = (val.disc  && this.isImageFilePath(val.disc))  ? val.disc  : null;
        const cover = (val.cover && this.isImageFilePath(val.cover)) ? val.cover : null;
        if (!disc && !cover) return;
        if (this.#artPathCache.size > 500) {
            this.#artPathCache.delete(this.#artPathCache.keys().next().value);
        }
        this.#artPathCache.set(key, { disc, cover, embedded: false, isNone: false });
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

    getFastDiscAndCover(dirPath) {
        const images = this.getFolderImagesList(dirPath);
        if (!images.length) return { disc: null, cover: null };

        let disc = null;
        let cover = null;
        for (const target of ArtScanner.FAST_DISC) {
            const hit = images.find(img => img.name === target);
            if (hit) { disc = hit.path; break; }
        }
        for (const target of ArtScanner.FAST_COVER) {
            const hit = images.find(img => img.name === target);
            if (hit) { cover = hit.path; break; }
        }
        return { disc, cover };
    }

    inspectScoredImages(dirPath, specificPatterns, isDiscMode) {
        const images = this.getFolderImagesList(dirPath);
        if (images.length === 0) return { bestMatch: null, fallbackImage: null };

        let bestMatch = null;
        let highestScore = -1;
        let bestFallback = null;

        const lowerSpecs = specificPatterns?.map(p => p.toLowerCase().trim()).filter(Boolean) ?? [];

        for (const img of images) {
            let score = 0;
            if (isDiscMode) {
                if (['disc', 'cd', 'vinyl', 'record', 'media', 'disc1', 'cd1', 'disc 1', 'cd 1'].includes(img.name)) {
                    score = 100;
                } else if (lowerSpecs.includes(img.name)) {
                    score = 80;
                } else if (img.name.startsWith('disc') || img.name.startsWith('cd') || img.name.startsWith('vinyl')) {
                    score = ArtScanner.BLACKLIST.some(kw => img.name.includes(kw)) ? 5 : 60;
                } else if (lowerSpecs.some(spec => img.name.startsWith(spec))) {
                    score = 50;
                }
            } else {
                if (ArtScanner.FAST_COVER.includes(img.name)) {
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

    searchDirectory(dirPath, specificDisc, specificCover, allowFallback = true, isRootCustom = false, maxDepth = 2, deadline = Infinity, _depth = 0) {
        if (!dirPath || Date.now() > deadline || !utils.IsDirectory(dirPath)) {
            return { disc: null, cover: null };
        }

        const discInspect  = this.inspectScoredImages(dirPath, specificDisc, true);
        const coverInspect = this.inspectScoredImages(dirPath, specificCover, false);
        let disc  = discInspect.bestMatch;
        let cover = coverInspect.bestMatch;

        if (isRootCustom && _depth === 0) return { disc, cover };

        if ((!disc || !cover) && _depth < maxDepth && Date.now() <= deadline) {
            const subDirs = this.getSubfolders(dirPath);

            for (const sub of subDirs) {
                if (Date.now() > deadline) break;
                const name = sub.substring(sub.lastIndexOf('\\') + 1).toLowerCase().trim();
                if (ArtScanner.ART_SUBDIRS.includes(name) || ArtScanner.DISC_REGEX.test(name)) {
                    const subRes = this.searchDirectory(sub, specificDisc, specificCover, allowFallback, false, maxDepth, deadline, _depth + 1);
                    disc  ||= subRes.disc;
                    cover ||= subRes.cover;
                    if (disc && cover) break;
                }
            }

            if ((!disc || !cover) && subDirs.length <= 60 && _depth < 1 && Date.now() <= deadline) {
                for (const sub of subDirs) {
                    if (Date.now() > deadline) break;
                    const name = sub.substring(sub.lastIndexOf('\\') + 1).toLowerCase().trim();
                    if (!ArtScanner.ART_SUBDIRS.includes(name) && !ArtScanner.DISC_REGEX.test(name)) {
                        const subRes = this.searchDirectory(sub, specificDisc, specificCover, false, false, maxDepth, deadline, _depth + 1);
                        disc  ||= subRes.disc;
                        cover ||= subRes.cover;
                        if (disc && cover) break;
                    }
                }
            }
        }

        if (!cover && allowFallback) cover = coverInspect.fallbackImage;
        return { disc, cover };
    }

    findInCustomFolder(cFolder, artistVariants, albumVariants, folderVariants, specificDisc, specificCover, maxDepth, deadline = Infinity, needDisc = true, needCover = true) {
        let discPath = null;
        let coverPath = null;
        const done = () => (!needDisc || discPath) && (!needCover || coverPath);

        if (Date.now() > deadline) return { disc: null, cover: null };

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
            if (Date.now() > deadline) return { disc: discPath, cover: coverPath };
            if (utils.IsDirectory(subDir)) {
                const res = this.searchDirectory(subDir, specificDisc, specificCover, true, false, maxDepth, deadline);
                if (needDisc)  discPath  ||= res.disc;
                if (needCover) coverPath ||= res.cover;
                if (done()) return { disc: discPath, cover: coverPath };
            }
        }

        if (Date.now() <= deadline && (specificDisc?.length || specificCover?.length)) {
            const rootRes = this.searchDirectory(cFolder, specificDisc, specificCover, false, true, maxDepth, deadline);
            if (needDisc)  discPath  ||= rootRes.disc;
            if (needCover) coverPath ||= rootRes.cover;
            if (done()) return { disc: discPath, cover: coverPath };
        }

        const matchTargets = [];
        for (const art of artistVariants) {
            for (const alb of albumVariants) {
                matchTargets.push(`${art} - ${alb}`, `${art}_${alb}`, `${art} ${alb}`, `${alb} - ${art}`);
            }
        }
        matchTargets.push(...albumVariants, ...folderVariants);

        const scanLevel = (dir, depth) => {
            if (depth > maxDepth || Date.now() > deadline || done() || !utils.IsDirectory(dir)) return;

            const subs = this.getSubfolders(dir);
            if (!subs?.length) return;
            const limit = Math.min(subs.length, 120);

            for (let i = 0; i < limit; i++) {
                if (Date.now() > deadline) return;
                const fName = subs[i].substring(subs[i].lastIndexOf('\\') + 1);
                if (this.#matchesList(fName, matchTargets) || this.#matchesList(fName, artistVariants)) {
                    const res = this.searchDirectory(subs[i], specificDisc, specificCover, true, false, maxDepth, deadline);
                    if (needDisc)  discPath  ||= res.disc;
                    if (needCover) coverPath ||= res.cover;
                    if (done()) return;

                    const aSubs = this.getSubfolders(subs[i]);
                    const aLimit = Math.min(aSubs.length, 60);
                    for (let j = 0; j < aLimit; j++) {
                        if (Date.now() > deadline) return;
                        const aName = aSubs[j].substring(aSubs[j].lastIndexOf('\\') + 1);
                        if (this.#matchesList(aName, matchTargets) || this.#matchesList(aName, albumVariants)) {
                            const aRes = this.searchDirectory(aSubs[j], specificDisc, specificCover, true, false, maxDepth, deadline);
                            if (needDisc)  discPath  ||= aRes.disc;
                            if (needCover) coverPath ||= aRes.cover;
                            if (done()) return;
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
                        if (done()) return;
                    }
                }
            }
        };

        scanLevel(cFolder, 1);
        return { disc: discPath, cover: coverPath };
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

    isVinylDisc(filePath) {
        if (!filePath) return false;
        const normalized = filePath.replace(/\//g, '\\');
        const lastSlash = normalized.lastIndexOf('\\');
        const fileName = (lastSlash !== -1 ? normalized.substring(lastSlash + 1) : normalized).toLowerCase();
        const baseName = fileName.substring(0, fileName.lastIndexOf('.')) || fileName;

        if (['vinyl', 'record'].includes(baseName) || baseName.startsWith('vinyl') || baseName.endsWith('vinyl') ||
            baseName.includes('_vinyl') || baseName.includes('-vinyl') || baseName.includes(' vinyl') ||
            baseName.includes('vinyl ') || baseName.startsWith('record') || /\b(?:side[\s_.\-]*[ab]|lp\d*)\b/i.test(baseName)) {
            return true;
        }

        if (lastSlash !== -1) {
            const dirPath = normalized.substring(0, lastSlash);
            const parentSlash = dirPath.lastIndexOf('\\');
            const parentDir = (parentSlash !== -1 ? dirPath.substring(parentSlash + 1) : dirPath).toLowerCase().trim();
            if (['vinyl', 'lp', 'records'].includes(parentDir) || /^(?:vinyl|lp)[\s_.\-]*\d+$/i.test(parentDir)) {
                if (!baseName.includes('cd')) return true;
            }
        }
        return false;
    }
}

// ============================================================================================
// 3. PROCEDURAL DISC, MASK & RIM ENGINE (FLAT 1D FILLPOLYGON FAST PATH)
// ============================================================================================
class ProceduralDiscEngine {
    #maskCache     = new Map();
    #rimCache      = new Map();
    #rimLayerCache = new Map();
    #procDefCache  = new Map();
    #normSrc       = null;
    #normSrcObj    = null;
    #normSrcSize   = 0;

    clearNormalizedCache() {
        if (this.#normSrc) {
            try { this.#normSrc.Dispose(); } catch {}
            this.#normSrc = null;
        }
        this.#normSrcObj = null;
        this.#normSrcSize = 0;
    }

    normalizeSquare(src, baseSize, interpMode) {
        if (!src || src.Width <= 0 || src.Height <= 0) return null;
        const size = Math.max(64, Math.round(baseSize));
        if (this.#normSrc && this.#normSrcObj === src && this.#normSrcSize === size) return this.#normSrc;

        let sq = null;
        let g = null;
        let committed = false;
        try {
            sq = gdi.CreateImage(size, size);
            if (!sq) return null;

            g = sq.GetGraphics();
            if (!g) return null;

            g.SetInterpolationMode(GdiUtils.resolveInterp(interpMode));

            const minDim = Math.min(src.Width, src.Height);
            const sx = Math.floor((src.Width - minDim) / 2);
            const sy = Math.floor((src.Height - minDim) / 2);

            g.DrawImage(src, 0, 0, size, size, sx, sy, minDim, minDim);
            sq.ReleaseGraphics(g);
            g = null;

            if (this.#normSrc && this.#normSrc !== sq) {
                try { this.#normSrc.Dispose(); } catch {}
            }
            this.#normSrc = sq;
            this.#normSrcObj = src;
            this.#normSrcSize = size;
            committed = true;
            return sq;
        } catch {
            return null;
        } finally {
            if (g && sq) { try { sq.ReleaseGraphics(g); } catch {} }
            if (!committed && sq) { try { sq.Dispose(); } catch {} }
        }
    }

    loadMask(type, size) {
        if (type >= 2 || size <= 0) return null;
        const key = `${type}:${size}`;
        if (this.#maskCache.has(key)) return this.#maskCache.get(key);

        let mask = null;
        let g = null;
        let committed = false;
        try {
            mask = gdi.CreateImage(size, size);
            if (!mask) return null;

            g = mask.GetGraphics();
            if (!g) return null;

            g.SetSmoothingMode(2);
            g.FillSolidRect(0, 0, size, size, 0xFFFFFFFF);
            g.FillEllipse(0, 0, size, size, 0xFF000000);

            const cx = size / 2, cy = size / 2;
            const holeRatio = (type === 0) ? 0.15 : 0.025;

            if (holeRatio > 0) {
                const holeSize = Math.max(type === 1 ? 3 : 6, Math.round(size * holeRatio));
                g.FillEllipse(cx - holeSize / 2, cy - holeSize / 2, holeSize, holeSize, 0xFFFFFFFF);
            }

            mask.ReleaseGraphics(g);
            g = null;
            this.#cacheStore(this.#maskCache, key, mask);
            committed = true;
            return mask;
        } catch {
            return null;
        } finally {
            if (g && mask) { try { mask.ReleaseGraphics(g); } catch {} }
            if (!committed && mask) { try { mask.Dispose(); } catch {} }
        }
    }

    loadCenterRim(size, rimPath) {
        if (size <= 0 || !rimPath || !utils.IsFile(rimPath)) return null;
        const key = `rim:${size}:${rimPath.toLowerCase()}`;
        if (this.#rimCache.has(key)) return this.#rimCache.get(key);

        let raw = null;
        let resized = null;
        let committed = false;
        try {
            raw = gdi.Image(rimPath);
            if (!raw || raw.Width <= 0 || raw.Height <= 0) return null;

            resized = raw.Resize(size, size);
            if (!resized) return null;

            this.#cacheStore(this.#rimCache, key, resized);
            committed = true;
            return resized;
        } catch {
            return null;
        } finally {
            if (raw) { try { raw.Dispose(); } catch {} }
            if (!committed && resized) { try { resized.Dispose(); } catch {} }
        }
    }

    getProceduralRimLayer(size) {
        if (size <= 0) return null;
        const key = `rimLayer:${size}`;
        if (this.#rimLayerCache.has(key)) return this.#rimLayerCache.get(key);

        let layer = null;
        let g = null;
        let committed = false;
        try {
            layer = gdi.CreateImage(size, size);
            if (!layer) return null;

            g = layer.GetGraphics();
            if (!g) return null;

            g.SetSmoothingMode(2);
            g.FillSolidRect(0, 0, size, size, 0x00000000);
            this.#drawProceduralRim(g, size);
            layer.ReleaseGraphics(g);
            g = null;

            this.#cacheStore(this.#rimLayerCache, key, layer);
            committed = true;
            return layer;
        } catch {
            return null;
        } finally {
            if (g && layer) { try { layer.ReleaseGraphics(g); } catch {} }
            if (!committed && layer) { try { layer.Dispose(); } catch {} }
        }
    }

    #drawProceduralRim(g, size) {
        const cx = size / 2, cy = size / 2, R = size / 2;
        const rOuterRim = size * 0.491;
        const lipWidth  = Math.max(1.5, (R - rOuterRim) + 1.5);
        const rMidLip   = rOuterRim + (lipWidth / 2);

        g.DrawEllipse(cx - rMidLip, cy - rMidLip, rMidLip * 2, rMidLip * 2, lipWidth, 0xFFCED2D7);

        const strokeW = Math.max(1, Math.round(size * 0.001));
        g.DrawEllipse(cx - rOuterRim, cy - rOuterRim, rOuterRim * 2, rOuterRim * 2, strokeW, 0xFF9499A0);
        g.DrawEllipse(cx - (rOuterRim - 0.5), cy - (rOuterRim - 0.5), (rOuterRim - 0.5) * 2, (rOuterRim - 0.5) * 2, 1, 0x30FFFFFF);
        g.DrawEllipse(cx - (R - 0.5), cy - (R - 0.5), (R - 0.5) * 2, (R - 0.5) * 2, 1, 0x50FFFFFF);
        g.DrawEllipse(cx - (R - 1.5), cy - (R - 1.5), (R - 1.5) * 2, (R - 1.5) * 2, 1, 0x25000000);

        const rOuterBorder = size * 0.180, rLeadInRing = size * 0.165;
        const rLeadOutRing = size * 0.152, rMirrorBand = size * 0.143;
        const rInnerCollar = size * 0.128, rHoleEdge   = size * 0.082;

        g.FillEllipse(cx - rOuterBorder, cy - rOuterBorder, rOuterBorder * 2, rOuterBorder * 2, 0xEE1E2126);
        g.DrawEllipse(cx - rOuterBorder, cy - rOuterBorder, rOuterBorder * 2, rOuterBorder * 2, 1, 0xFF0D0F12);

        this.#drawMetallicRing(g, cx, cy, rLeadOutRing - 1.0, rLeadInRing);
        g.DrawEllipse(cx - rLeadInRing, cy - rLeadInRing, rLeadInRing * 2, rLeadInRing * 2, 1, 0x558A6D2A);

        g.FillEllipse(cx - rLeadOutRing, cy - rLeadOutRing, rLeadOutRing * 2, rLeadOutRing * 2, 0xEE1E2126);
        g.DrawEllipse(cx - rLeadOutRing, cy - rLeadOutRing, rLeadOutRing * 2, rLeadOutRing * 2, 1, 0xFF0D0F12);

        g.FillEllipse(cx - rMirrorBand, cy - rMirrorBand, rMirrorBand * 2, rMirrorBand * 2, 0xEAE2E5E8);
        g.DrawEllipse(cx - rMirrorBand, cy - rMirrorBand, rMirrorBand * 2, rMirrorBand * 2, 1, 0x55FFFFFF);

        g.FillEllipse(cx - rInnerCollar, cy - rInnerCollar, rInnerCollar * 2, rInnerCollar * 2, 0xEAE2E5E8);
        g.DrawEllipse(cx - rInnerCollar, cy - rInnerCollar, rInnerCollar * 2, rInnerCollar * 2, 1, 0x509DA3AA);
        g.DrawEllipse(cx - rHoleEdge, cy - rHoleEdge, rHoleEdge * 2, rHoleEdge * 2, 1.5, 0x906E7680);
    }

    #drawMetallicRing(g, cx, cy, rInner, rOuter) {
        const steps = 240, green = Math.PI * 0.5;
        const overlap = 1.2 / rOuter;
        const twoPi = 2 * Math.PI;

        for (let i = 0; i < steps; i++) {
            const a0 = (i / steps) * twoPi - overlap;
            const a1 = ((i + 1) / steps) * twoPi + overlap;
            const am = (a0 + a1) * 0.5;
            const hue = (i / steps) * 720;
            const spec = 0.5 + 0.5 * Math.cos(am - green);
            const v = 0.6 + 0.38 * Math.pow(spec, 1.2);
            const col = GdiUtils.hsvToArgb(hue, 0.23, v, 0xFF);

            const c0 = Math.cos(a0), s0 = Math.sin(a0);
            const c1 = Math.cos(a1), s1 = Math.sin(a1);
            GdiUtils.fillPolygon(g, col, 1, [
                cx + c0 * rInner, cy + s0 * rInner,
                cx + c1 * rInner, cy + s1 * rInner,
                cx + c1 * rOuter, cy + s1 * rOuter,
                cx + c0 * rOuter, cy + s0 * rOuter
            ]);
        }
    }

    buildProceduralDefaultDisc(size) {
        if (size <= 0) return null;
        const key = `procedef:${size}`;
        if (this.#procDefCache.has(key)) {
            const hit = this.#procDefCache.get(key);
            try {
                return hit.Clone(0, 0, hit.Width, hit.Height);
            } catch {
                this.#procDefCache.delete(key);
                try { hit.Dispose(); } catch {}
            }
        }

        let target = null;
        let g = null;
        let result = null;
        let committed = false;
        try {
            target = gdi.CreateImage(size, size);
            if (!target) return null;

            g = target.GetGraphics();
            if (!g) return null;

            g.SetSmoothingMode(2);
            g.FillSolidRect(0, 0, size, size, 0xFF000000);

            const cx = size / 2, cy = size / 2, rOuter = size * 0.49;
            g.FillEllipse(cx - rOuter, cy - rOuter, rOuter * 2, rOuter * 2, 0xFFC9CFD6);

            const rayCount = Math.max(180, Math.round((Math.PI * size) / 1.1));
            const stepAngle = (Math.PI * 2) / rayCount;
            let seed = 4321;
            const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

            for (let i = 0; i < rayCount; i++) {
                const rayAngle = i * stepAngle;
                const highlight = Math.pow(Math.sin(rayAngle * 2), 4);
                const shadow    = Math.pow(Math.cos(rayAngle * 2), 4);
                if (highlight < 0.02 && shadow < 0.02) continue;

                const rStart = (i % 2 === 0) ? rOuter * 0.09 : 0;
                const cosA = Math.cos(rayAngle), sinA = Math.sin(rayAngle);
                const sx = cx + cosA * rStart, sy = cy + sinA * rStart;
                const ex = cx + cosA * (rOuter + 1), ey = cy + sinA * (rOuter + 1);

                const grain = 0.98 + rnd() * 0.16;
                const alphaH = Math.round(highlight * 26 * grain);
                const alphaS = Math.round(shadow * 34 * grain);

                if (alphaH > 0) g.DrawLine(sx, sy, ex, ey, 1, (alphaH << 24) | 0xFFFFFF);
                if (alphaS > 0) g.DrawLine(sx, sy, ex, ey, 1, (alphaS << 24) | 0x000000);
            }

            const grooveStep = Math.max(3, Math.round(size * 0.005));
            for (let r = Math.floor(rOuter); r >= grooveStep; r -= grooveStep) {
                g.DrawEllipse(cx - r, cy - r, r * 2, r * 2, 1, (12 << 24) | 0x000000);
                if (r > 1) g.DrawEllipse(cx - (r - 0.5), cy - (r - 0.5), (r - 0.5) * 2, (r - 0.5) * 2, 1, (7 << 24) | 0xFFFFFF);
            }

            this.#drawRainbowGlints(g, cx, cy, size * 0.135, size * 0.49);
            const rimLayer = this.getProceduralRimLayer(size);
            if (rimLayer) g.DrawImage(rimLayer, 0, 0, size, size, 0, 0, rimLayer.Width, rimLayer.Height);

            target.ReleaseGraphics(g);
            g = null;

            result = target.Clone(0, 0, target.Width, target.Height);
            if (!result) return null;

            this.#cacheStore(this.#procDefCache, key, target);
            committed = true;
            return result;
        } catch {
            if (result) { try { result.Dispose(); } catch {} result = null; }
            return null;
        } finally {
            if (g && target) { try { target.ReleaseGraphics(g); } catch {} }
            if (!committed && target) { try { target.Dispose(); } catch {} }
        }
    }

    #drawRainbowGlints(g, cx, cy, rInner, rOuter) {
        const steps = 240, green = Math.PI * 0.5;
        const twoPi = 2 * Math.PI;
        for (let i = 0; i < steps; i++) {
            const a0 = (i / steps) * twoPi;
            const a1 = ((i + 1) / steps) * twoPi;
            const am = (a0 + a1) * 0.5;
            const hue = (i / steps) * 720;
            const spec = 0.5 + 0.5 * Math.cos(am - green);
            const v = 0.55 + 0.28 * Math.pow(spec, 1.2);
            const col = GdiUtils.hsvToArgb(hue, 0.4, v, 0x30);

            const c0 = Math.cos(a0), s0 = Math.sin(a0);
            const c1 = Math.cos(a1), s1 = Math.sin(a1);
            GdiUtils.fillPolygon(g, col, 1, [
                cx + c0 * rInner, cy + s0 * rInner,
                cx + c1 * rInner, cy + s1 * rInner,
                cx + c1 * rOuter, cy + s1 * rOuter,
                cx + c0 * rOuter, cy + s0 * rOuter
            ]);
        }
    }

    processDisc(srcImg, size, isRealDisc, maskType, interpMode, rimPath, crtTintCol = 0) {
        if (!srcImg || size <= 0) return null;

        let target = null;
        let g = null;
        let committed = false;
        try {
            target = gdi.CreateImage(size, size);
            if (!target) return null;

            g = target.GetGraphics();
            if (!g) return null;

            g.SetInterpolationMode(GdiUtils.resolveInterp(interpMode));
            g.SetSmoothingMode(2);

            if (maskType === 0 && !isRealDisc) {
                g.FillSolidRect(0, 0, size, size, 0xFF000000);
            }

            g.DrawImage(srcImg, 0, 0, size, size, 0, 0, srcImg.Width, srcImg.Height);

            if (maskType === 0 && !isRealDisc) {
                const rim = this.loadCenterRim(size, rimPath);
                if (rim) {
                    g.DrawImage(rim, 0, 0, size, size, 0, 0, rim.Width, rim.Height);
                } else {
                    const rimLayer = this.getProceduralRimLayer(size);
                    if (rimLayer) g.DrawImage(rimLayer, 0, 0, size, size, 0, 0, rimLayer.Width, rimLayer.Height);
                }
            }

            // Pre-bake CRT phosphor tint BEFORE ApplyMask so the transparent hole & outer corners remain crisp
            if (crtTintCol) {
                if (maskType < 2 || !isRealDisc) {
                    g.FillSolidRect(0, 0, size, size, crtTintCol);
                }
            }

            target.ReleaseGraphics(g);
            g = null;

            const mask = this.loadMask(maskType, size);
            if (mask) target.ApplyMask(mask);

            committed = true;
            return target;
        } catch {
            return null;
        } finally {
            if (g && target) { try { target.ReleaseGraphics(g); } catch {} }
            if (!committed && target) { try { target.Dispose(); } catch {} }
        }
    }

    #cacheStore(map, key, bmp) {
        const existing = map.get(key);
        if (existing && existing !== bmp) {
            try { existing.Dispose(); } catch {}
        }
        map.delete(key);
        map.set(key, bmp);
        while (map.size > 8) {
            const oldestKey = map.keys().next().value;
            const oldest = map.get(oldestKey);
            try { oldest?.Dispose(); } catch {}
            map.delete(oldestKey);
        }
    }

    dispose() {
        this.clearNormalizedCache();
        for (const m of [this.#maskCache, this.#rimCache, this.#rimLayerCache, this.#procDefCache]) {
            for (const bmp of m.values()) { try { bmp?.Dispose(); } catch {} }
            m.clear();
        }
    }
}

// ============================================================================================
// 4. CRT OVERLAY & PROCEDURAL BEZEL ENGINES (FLAT 1D POLYGONS + RAW BITMAP FAST PATH)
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
            if (!bmp) throw new Error('Unable to create CRT layer');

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
                this.#disposeLayer();
                return;
            }

            this.#crtLayerBmp = bmp;
            bmp = null;
            if (typeof this.#crtLayerBmp.CreateRawBitmap === 'function') {
                try { this.#crtRawBmp = this.#crtLayerBmp.CreateRawBitmap(); } catch {}
            }
            this.#key = key;
        } catch {
            this.#disposeLayer();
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

    #layerBmp = null;
    #rawBmp   = null;
    #texTiles = new Map();
    #key      = '';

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
                const n = c * 2;
                img = gdi.CreateImage(n, n);
                g = img.GetGraphics();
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
                const n = 64;
                img = gdi.CreateImage(n, n);
                g = img.GetGraphics();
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
                g = img.GetGraphics();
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
                g = img.GetGraphics();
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
        const steps = 6, brSteps = 10;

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

        let bmp = null, frameBmp = null, maskBmp = null, g = null;
        let failed = false;

        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp) throw new Error('Unable to create bezel layer');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain bezel graphics');

            frameBmp = gdi.CreateImage(w, h);
            if (!frameBmp) throw new Error('Unable to create bezel frame buffer');

            maskBmp = gdi.CreateImage(w, h);
            if (!maskBmp) throw new Error('Unable to create bezel mask buffer');

            let fg = null;
            let mg = null;
            try {
                fg = frameBmp.GetGraphics();
                mg = maskBmp.GetGraphics();
                if (!fg || !mg) {
                    throw new Error('Unable to obtain bezel sub-graphics');
                }
                mg.FillSolidRect(0, 0, w, h, 0xFF000000);
                mg.SetSmoothingMode(2);

                let rad = Math.min(GdiUtils.scale(6), Math.floor(sw / 4), Math.floor(sh / 4));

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
                        GdiUtils.fillPolygon(fg, topP,   0, [0, 0, w, 0, sx + sw, sy, sx, sy]);
                        GdiUtils.fillPolygon(fg, leftP,  0, [0, 0, sx, sy, sx, sy + sh, 0, h]);
                        GdiUtils.fillPolygon(fg, rightP, 0, [w, 0, w, h, sx + sw, sy + sh, sx + sw, sy]);
                        GdiUtils.fillPolygon(fg, botP,   0, [0, h, sx, sy + sh, sx + sw, sy + sh, w, h]);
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
            const frameAlpha = (mode === 6) ? 155 : (mode === 9) ? 235 : (mode === 17) ? 165 : 255;
            g.SetInterpolationMode(3);
            g.DrawImage(frameBmp, 0, 0, w, h, 0, 0, w, h, 0, frameAlpha);

            g.SetSmoothingMode(2);
            const radBase = (mode === 5 || mode === 6) ? 10
                : ((mode === 8 || mode === 9 || mode === 16 || mode === 17) ? 8
                : ((mode === 19) ? 5
                : ((mode === 4 || mode === 10 || mode === 13) ? 4
                : ((mode === 3 || mode === 14) ? 3 : 6))));
            const rad = Math.min(GdiUtils.scale(radBase), Math.floor(sw / 4), Math.floor(sh / 4));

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
                const maxRing = Math.max(1, Math.min(inL, inR, inT, inB));
                const s10 = Math.min(maxRing, Math.max(6, GdiUtils.scale(10))), h10 = Math.floor(s10 / 2);
                const s6  = Math.min(maxRing, Math.max(4, GdiUtils.scale(6))),  h6  = Math.floor(s6 / 2);
                const s3  = Math.min(maxRing, Math.max(2, GdiUtils.scale(3))),  h3  = Math.floor(s3 / 2);
                g.DrawRoundRect(sx - h10, sy - h10, sw + h10 * 2, sh + h10 * 2, rad + h10, rad + h10, s10, GdiUtils.setAlpha(accentCol, 24));
                g.DrawRoundRect(sx - h6,  sy - h6,  sw + h6 * 2,  sh + h6 * 2,  rad + h6,  rad + h6,  s6,  GdiUtils.setAlpha(accentCol, 45));
                g.DrawRoundRect(sx - h3,  sy - h3,  sw + h3 * 2,  sh + h3 * 2,  rad + h3,  rad + h3,  s3,  GdiUtils.setAlpha(accentCol, 80));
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
        } else {
            this.invalidate();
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
    }
}

// ============================================================================================
// 4. (CONTINUED) VISUAL BACKDROP ENGINE
// ============================================================================================
class VisualBackdrop {
    #bgBlurredBmp   = null;
    #bgCacheBmp     = null;
    #bgCacheRawBmp  = null;
    #overlayBmp     = null;
    #overlayRawBmp  = null;
    #frameBmp       = null;
    #frameRawBmp    = null;
    #glowBmp        = null;
    #glowRawBmp     = null;
    #glowSize       = 0;
    #glowOp         = 0;
    #lastBlurSrc    = null;
    #lastBlurRad    = -1;
    #lastBlurW      = 0;
    #lastBlurH      = 0;
    #lastBlurInterp = -1;
    #frameFailedKey = '';
    #overlayDirty   = true;
    #frameDirty     = true;
    #cachedW        = 0;
    #cachedH        = 0;

    static #disposeBmp(bmp) {
        if (bmp) {
            try { bmp.Dispose(); } catch {}
        }
        return null;
    }

    resetFrameFailure() {
        this.#frameFailedKey = '';
        this.#frameDirty = true;
    }

    needsOverlayRebuild(w, h) {
        return this.#overlayDirty || this.#frameDirty || this.#cachedW !== w || this.#cachedH !== h;
    }

    rebuildBlur(activeImg, w, h, enabled, blurRadius, useUIColor, interpMode) {
        if (!enabled || useUIColor || !activeImg || w <= 0 || h <= 0) {
            this.#bgBlurredBmp   = VisualBackdrop.#disposeBmp(this.#bgBlurredBmp);
            this.#lastBlurSrc    = null;
            this.#lastBlurRad    = -1;
            this.#lastBlurW      = 0;
            this.#lastBlurH      = 0;
            this.#lastBlurInterp = -1;
            return;
        }

        const blurR = GdiUtils.clamp(blurRadius, 0, 254);
        const resolvedInterp = GdiUtils.resolveInterp(interpMode);

        if (blurR <= 0) {
            if (this.#bgBlurredBmp && this.#lastBlurSrc === activeImg && this.#lastBlurRad === -1 &&
                this.#lastBlurW === w && this.#lastBlurH === h && this.#lastBlurInterp === resolvedInterp) {
                return;
            }
            let resized = null;
            let rg = null;
            let rFailed = false;
            try {
                resized = gdi.CreateImage(w, h);
                if (!resized) return;

                rg = resized.GetGraphics();
                if (!rg) { rFailed = true; return; }

                rg.SetInterpolationMode(resolvedInterp);
                rg.DrawImage(activeImg, 0, 0, w, h, 0, 0, activeImg.Width, activeImg.Height);
            } catch {
                rFailed = true;
            } finally {
                if (rg && resized) {
                    try { rg.SetInterpolationMode(0); } catch {}
                    try { resized.ReleaseGraphics(rg); } catch { rFailed = true; }
                }
                rg = null;
            }

            if (!rFailed && resized) {
                this.#bgBlurredBmp   = VisualBackdrop.#disposeBmp(this.#bgBlurredBmp);
                this.#bgBlurredBmp   = resized;
                resized              = null;
                this.#lastBlurSrc    = activeImg;
                this.#lastBlurRad    = -1;
                this.#lastBlurW      = w;
                this.#lastBlurH      = h;
                this.#lastBlurInterp = resolvedInterp;
            }

            if (resized) { try { resized.Dispose(); } catch {} }
            return;
        }

        if (this.#bgBlurredBmp && this.#lastBlurSrc === activeImg && this.#lastBlurRad === blurR &&
            this.#lastBlurW === w && this.#lastBlurH === h) {
            return;
        }

        let thumb = null;
        let g = null;
        let failed = false;
        const scale = blurR > 180 ? 6 : (blurR > 60 ? 4 : (blurR > 20 ? 2 : 1));

        try {
            const tw = Math.max(32, Math.floor(w / scale));
            const th = Math.max(32, Math.floor(h / scale));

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
                try { thumb.ReleaseGraphics(g); } catch { failed = true; }
            }
            g = null;
        }

        if (!failed && thumb) {
            try {
                const maxSafeRadius = Math.max(0, Math.min(Math.floor(thumb.Width / 2) - 1, Math.floor(thumb.Height / 2) - 1));
                const rawRadius = Math.min(Math.round(blurR / scale), 120, maxSafeRadius);
                const effectiveRadius = (rawRadius >= 2) ? rawRadius : (maxSafeRadius >= 2 ? 2 : 0);
                if (effectiveRadius >= 2) thumb.StackBlur(effectiveRadius);

                this.#bgBlurredBmp   = VisualBackdrop.#disposeBmp(this.#bgBlurredBmp);
                this.#bgBlurredBmp   = thumb;
                thumb                = null;
                this.#lastBlurSrc    = activeImg;
                this.#lastBlurRad    = blurR;
                this.#lastBlurW      = w;
                this.#lastBlurH      = h;
                this.#lastBlurInterp = resolvedInterp;
            } catch {
                failed = true;
            }
        }

        if (thumb) {
            try { thumb.Dispose(); } catch {}
        }
    }

    rebuildCache(w, h, useUIColor, customBgColor, bgEnabled, darkenPct, uiColour, interpMode, crtPal = null) {
        if (w <= 0 || h <= 0) {
            this.#bgCacheRawBmp = VisualBackdrop.#disposeBmp(this.#bgCacheRawBmp);
            this.#bgCacheBmp    = VisualBackdrop.#disposeBmp(this.#bgCacheBmp);
            return;
        }

        let bmp = null;
        let g = null;
        let failed = false;
        const resolvedInterp = GdiUtils.resolveInterp(interpMode);

        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp) throw new Error('Unable to create background cache');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain background graphics');

            if (crtPal) {
                g.FillSolidRect(0, 0, w, h, crtPal.bg);
                if (bgEnabled && this.#bgBlurredBmp) {
                    g.SetInterpolationMode(resolvedInterp);
                    g.DrawImage(this.#bgBlurredBmp, 0, 0, w, h, 0, 0, this.#bgBlurredBmp.Width, this.#bgBlurredBmp.Height);
                    g.FillSolidRect(0, 0, w, h, GdiUtils.setAlpha(crtPal.bg, 210));
                }
            } else if (useUIColor) {
                g.FillSolidRect(0, 0, w, h, uiColour);
            } else {
                g.FillSolidRect(0, 0, w, h, customBgColor >>> 0);
                if (bgEnabled && this.#bgBlurredBmp) {
                    g.SetInterpolationMode(resolvedInterp);
                    g.DrawImage(this.#bgBlurredBmp, 0, 0, w, h, 0, 0, this.#bgBlurredBmp.Width, this.#bgBlurredBmp.Height);
                }
                if (darkenPct > 0 && bgEnabled && this.#bgBlurredBmp) {
                    g.FillSolidRect(0, 0, w, h, GdiUtils.setAlpha(GdiUtils.RGB(0, 0, 0), Math.floor(darkenPct * 2.55)));
                }
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try { g.SetInterpolationMode(0); } catch {}
                try { bmp.ReleaseGraphics(g); } catch { failed = true; }
            }
            g = null;
        }

        if (!failed && bmp) {
            this.#bgCacheRawBmp = VisualBackdrop.#disposeBmp(this.#bgCacheRawBmp);
            this.#bgCacheBmp    = VisualBackdrop.#disposeBmp(this.#bgCacheBmp);
            this.#bgCacheBmp    = bmp;
            bmp = null;

            if (typeof this.#bgCacheBmp.CreateRawBitmap === 'function') {
                try {
                    this.#bgCacheRawBmp = this.#bgCacheBmp.CreateRawBitmap();
                } catch {
                    this.#bgCacheRawBmp = null;
                }
            }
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

        const hasPhosphor   = config.showPhosphor && config.opPhosphor > 0 && !config.overlayAllOff;
        const hasScanlines  = config.showScanlines && config.opScanlines > 0 && !config.overlayAllOff;
        const hasReflection = config.showReflection && config.opReflection > 0 && !config.overlayAllOff;

        if (w <= 0 || h <= 0 || (!hasPhosphor && !hasScanlines && !hasReflection)) {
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
                            if (a > 0) rg.FillSolidRect(0, y, 8, 1, GdiUtils.RGBA(255, 255, 255, a));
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
                try { g.SetInterpolationMode(0); } catch {}
                try { bmp.ReleaseGraphics(g); } catch { failed = true; }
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
        }

        // Prevent infinite rebuild loops on every spin frame if creation fails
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

        const b = Math.round(config.borderSize * dpiScale);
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

        if (w <= 0 || h <= 0 || (b <= 0 && !hasBezel)) {
            this.#frameFailedKey = '';
            this.#frameDirty = false;
            return;
        }

        const failKey = `${w}|${h}|${b}|${config.borderColor >>> 0}|${config.bezelEnabled ? 1 : 0}|${config.bezelFile || ''}|${bezelW}x${bezelH}`;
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

            if (b > 0) {
                const col = config.borderColor >>> 0;
                g.FillSolidRect(0, 0, w, b, col);
                g.FillSolidRect(0, h - b, w, b, col);
                const sideH = Math.max(0, h - b * 2);
                if (sideH > 0) {
                    g.FillSolidRect(0, b, b, sideH, col);
                    g.FillSolidRect(w - b, b, b, sideH, col);
                }
            }

            if (hasBezel) {
                try {
                    g.SetInterpolationMode(7);
                    g.DrawImage(bezelImg, 0, 0, w, h, 0, 0, bezelW, bezelH);
                } catch {
                    failed = true;
                }
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try { g.SetInterpolationMode(0); } catch {}
                try { bmp.ReleaseGraphics(g); } catch { failed = true; }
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

    rebuildGlow(discSize, showGlow, opGlow, overlayAllOff) {
        if (!showGlow || opGlow <= 0 || overlayAllOff || discSize <= 0) {
            this.#glowRawBmp = VisualBackdrop.#disposeBmp(this.#glowRawBmp);
            this.#glowBmp    = VisualBackdrop.#disposeBmp(this.#glowBmp);
            this.#glowSize   = 0;
            this.#glowOp     = 0;
            return;
        }

        const maxR = discSize * 0.7;
        const sz = Math.ceil(maxR * 2);
        if (this.#glowBmp && this.#glowSize === sz && this.#glowOp === opGlow) return;

        this.#glowRawBmp = VisualBackdrop.#disposeBmp(this.#glowRawBmp);
        this.#glowBmp    = VisualBackdrop.#disposeBmp(this.#glowBmp);

        let bmp = null;
        let g = null;
        let success = false;

        try {
            bmp = gdi.CreateImage(sz, sz);
            if (!bmp) throw new Error('Unable to create glow bitmap');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain glow graphics');

            const center = sz / 2;
            for (let i = 1; i <= 6; i++) {
                const a = Math.floor(opGlow * (1 - i / 6) * 0.2);
                const r = maxR * (i / 6);
                g.FillEllipse(center - r, center - r, r * 2, r * 2, GdiUtils.setAlpha(GdiUtils.RGB(255, 255, 255), a));
            }
            success = true;
        } catch {
            success = false;
        } finally {
            if (g && bmp) {
                try { bmp.ReleaseGraphics(g); } catch { success = false; }
                g = null;
            }
            if (!success && bmp) {
                try { bmp.Dispose(); } catch {}
                bmp = null;
            }
        }

        if (success && bmp) {
            this.#glowBmp  = bmp;
            this.#glowSize = sz;
            this.#glowOp   = opGlow;
            if (typeof this.#glowBmp.CreateRawBitmap === 'function') {
                try {
                    this.#glowRawBmp = this.#glowBmp.CreateRawBitmap();
                } catch {
                    this.#glowRawBmp = null;
                }
            }
        } else {
            this.#glowRawBmp = null;
            this.#glowBmp    = null;
            this.#glowSize   = 0;
            this.#glowOp     = 0;
        }
    }

    drawGlow(gr, x, y) {
        if (!this.#glowBmp || this.#glowSize <= 0) return;
        try {
            if (this.#glowRawBmp && typeof gr.GdiAlphaBlend === 'function') {
                gr.GdiAlphaBlend(this.#glowRawBmp, x, y, this.#glowSize, this.#glowSize, 0, 0, this.#glowSize, this.#glowSize, 255);
            } else {
                gr.DrawImage(this.#glowBmp, x, y, this.#glowSize, this.#glowSize, 0, 0, this.#glowBmp.Width, this.#glowBmp.Height);
            }
        } catch {}
    }

    get cacheBmp()   { return this.#bgCacheBmp; }
    get overlayBmp() { return this.#overlayBmp; }
    get glowBmp()    { return this.#glowBmp; }
    get glowSize()   { return this.#glowSize; }

    dispose() {
        this.#bgBlurredBmp   = VisualBackdrop.#disposeBmp(this.#bgBlurredBmp);
        this.#bgCacheRawBmp  = VisualBackdrop.#disposeBmp(this.#bgCacheRawBmp);
        this.#bgCacheBmp     = VisualBackdrop.#disposeBmp(this.#bgCacheBmp);
        this.#overlayRawBmp  = VisualBackdrop.#disposeBmp(this.#overlayRawBmp);
        this.#overlayBmp     = VisualBackdrop.#disposeBmp(this.#overlayBmp);
        this.#frameRawBmp    = VisualBackdrop.#disposeBmp(this.#frameRawBmp);
        this.#frameBmp       = VisualBackdrop.#disposeBmp(this.#frameBmp);
        this.#glowRawBmp     = VisualBackdrop.#disposeBmp(this.#glowRawBmp);
        this.#glowBmp        = VisualBackdrop.#disposeBmp(this.#glowBmp);
        this.#lastBlurSrc    = null;
        this.#lastBlurRad    = -1;
        this.#lastBlurW      = 0;
        this.#lastBlurH      = 0;
        this.#lastBlurInterp = -1;
        this.#frameFailedKey = '';
        this.#overlayDirty   = true;
        this.#frameDirty     = true;
        this.#cachedW        = 0;
        this.#cachedH        = 0;
    }
}

// ============================================================================================
// 5. MAIN CONTROLLER & APPLICATION ENGINE
// ============================================================================================
class DiscSpinController {
    static LIFECYCLE = { BOOT: 0, INIT: 1, LIVE: 2, SHUTDOWN: 3 };
    static BEZEL_EXTS = ['.png', '.jpg', '.jpeg', '.bmp', '.gif', '.webp'];

    static MASK_TYPES = [
        { name: 'CD Mask',    id: 0 },
        { name: 'Vinyl Mask', id: 1 },
        { name: 'No Mask',    id: 2 }
    ];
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

    static DEFAULTS = SettingsSchema.defaults();

    #lifecycle        = DiscSpinController.LIFECYCLE.BOOT;
    #dpiScale         = 1;
    #needsFullRepaint = true;
    #wasHidden        = false;

    #artSearchToken       = 0;
    #bezelLoadToken       = 0;
    #expectedAsyncToken   = 0;
    #expectedAsyncRawPath = '';
    #initTimer            = null;
    #pendingSearchTimer   = null;
    #resizeRepaintTimer   = null;
    #spinTimer            = null;
    #saveTimeout          = null;
    #bezelNotifyTimeout   = null;

    #scanner   = new ArtScanner();
    #discProc  = new ProceduralDiscEngine();
    #backdrop  = new VisualBackdrop();
    #crtEngine = new CrtOverlayEngine();
    #procBezel = new ProceduralBezelEngine();
    #imgLoader = new AsyncImageLoader();

    #discImg         = null;
    #scaledDiscBmp   = null;
    #discImgSource   = null;
    #coverImg        = null;
    #bezelBmp        = null;
    #hudFont         = null;
    #lastDiscCrtTint = 0;

    #currentCoverPath  = '';
    #currentDiscPath   = '';
    #currentArtKey     = '';
    #currentTrackPath  = '';
    #profileBase       = '';
    #customFolders     = [];
    #bezelNotifyText   = '';
    #opacityTarget     = null;
    #cachedBezelImages = null;
    #cachedBezelFolder = null;

    #angle        = 0;
    #lastSpinTime = 0;
    #isPaused     = false;
    #isDedicated  = false;
    #isDefault    = false;

    #geom = {
        valid: false, w: 0, h: 0,
        discSize: 0, dx: 0, dy: 0,
        drawW: 0, drawH: 0, drawX: 0, drawY: 0,
        gx: 0, gy: 0
    };

    #paintMeta = {
        valid: false, w: -1, h: -1,
        borderSize: -1, interpRaw: -1,
        crtMode: false, crtPhosphor: -1, crtBezel: -1, crtBezelSize: -1,
        procBezelMode: -1, procBezelSize: -1, procBezelAccentSync: false, procBezelColor: -1,
        b: 0, crtB: null, crtPal: null, interpMode: 5, procBezelAccent: 0, procW: 10, procH: 10
    };

    #tf = {
        compound: fb.TitleFormat('$directory_path(%path%)\x01%artist%\x01%album%\x01$directory(%path%)\x01%discnumber%\x01%album artist%'),
        dirPath:  fb.TitleFormat('$directory_path(%path%)')
    };

    config = { ...DiscSpinController.DEFAULTS };

    constructor() {
        this.#dpiScale = GdiUtils.refreshDpi();

        let p = fb.ProfilePath || '';
        if (p && !p.endsWith('\\') && !p.endsWith('/')) p += '\\';
        this.#profileBase = p;

        this.#loadProperties();
        this.#loadCustomFolders();
    }

    get isLive() {
        return this.#lifecycle === DiscSpinController.LIFECYCLE.LIVE;
    }

    scale(size) {
        return Math.round(size * this.#dpiScale);
    }

    init() {
        this.#lifecycle = DiscSpinController.LIFECYCLE.INIT;
        this.#isPaused  = fb.IsPaused;
        this.#needsFullRepaint = true;

        this.loadBezel();

        if (window.Width > 0 && window.Height > 0) {
            this.#updateGeometry(window.Width, window.Height);
        }
        this.#rebuildOverlay();

        this.#lifecycle = DiscSpinController.LIFECYCLE.LIVE;
        window.Repaint();

        this.#initTimer = window.SetTimeout(() => {
            this.#initTimer = null;
            if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN) return;
            if (fb.IsPlaying) {
                this.loadArtworkForTrack(this.#getSafeHandle(null), false);
            } else {
                this.restoreLastAlbum();
            }
        }, 0);
    }

    static sanitizeConfig(raw, fallback = DiscSpinController.DEFAULTS) {
        return SettingsSchema.sanitize(raw, fallback);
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

    #loadProperties() {
        this.config = SettingsSchema.loadProperties(DiscSpinController.DEFAULTS);
        if (!this.config.bezelFolder) {
            this.config.bezelFolder = DiscSpinController.DEFAULTS.bezelFolder;
        }
    }

    #loadCustomFolders() {
        this.#scanner.clearCaches();
        try {
            const raw = window.GetProperty('RP.CustomFolders', '[]');
            const parsed = JSON.parse(raw);
            this.#customFolders = Array.isArray(parsed)
                ? parsed.map(GdiUtils.sanitizePath).filter(p => p && utils.IsDirectory(this.resolveProfileFolder(p)))
                : [];
        } catch {
            this.#customFolders = [];
        }
    }

    saveAll() {
        SettingsSchema.saveProperties(this.config);
        window.SetProperty('RP.CustomFolders', JSON.stringify(this.#customFolders));
    }

    requestSave() {
        if (this.#saveTimeout) {
            window.ClearTimeout(this.#saveTimeout);
            this.#saveTimeout = null;
        }
        if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN) return;

        this.#saveTimeout = window.SetTimeout(() => {
            this.#saveTimeout = null;
            if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN) return;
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
            this.#needsFullRepaint = true;
            if (this.#lifecycle === DiscSpinController.LIFECYCLE.LIVE && window.IsVisible) window.Repaint();
        }, 1500);
        this.#needsFullRepaint = true;
        if (window.IsVisible) window.Repaint();
    }

    #resolveProcBezelAccent() {
        if (this.config.procBezelAccentSync) {
            const crtPal = CrtOverlayEngine.getPhosphor(this.config);
            if (crtPal) return crtPal.text;
            return this.config.phosphorTheme === DiscSpinController.PHOSPHOR_THEMES.length
                ? this.config.customPhosphorColor
                : (DiscSpinController.PHOSPHOR_THEMES[this.config.phosphorTheme]?.color ?? GdiUtils.RGB(0, 255, 0));
        }
        return this.config.procBezelColor;
    }

    #getCurrentCrtTint() {
        const crtPal = CrtOverlayEngine.getPhosphor(this.config);
        return crtPal ? GdiUtils.setAlpha(crtPal.bg, 90) : 0;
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
        try {
            const all = utils.Glob(`${cleanFolder}\\*.*`);
            if (!Array.isArray(all)) {
                this.#cachedBezelImages = [];
                return this.#cachedBezelImages;
            }
            this.#cachedBezelImages = all.filter(f => {
                if (typeof f !== 'string') return false;
                const dotIdx = f.lastIndexOf('.');
                if (dotIdx === -1) return false;
                const ext = f.substring(dotIdx).toLowerCase();
                return DiscSpinController.BEZEL_EXTS.includes(ext);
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
            return GdiUtils.stripKnownExt(name, DiscSpinController.BEZEL_EXTS);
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
            const baseName = GdiUtils.stripKnownExt(fileName, DiscSpinController.BEZEL_EXTS);
            if (fileName.toLowerCase() === lower || baseName.toLowerCase() === lower) {
                return fullPath;
            }
        }

        const base = folder.endsWith('\\') ? folder : `${folder}\\`;
        for (const ext of DiscSpinController.BEZEL_EXTS) {
            if (lower.endsWith(ext) && utils.IsFile(`${base}${name}`)) return `${base}${name}`;
        }
        for (const ext of DiscSpinController.BEZEL_EXTS) {
            const p = `${base}${name}${ext}`;
            if (utils.IsFile(p)) return p;
        }
        return null;
    }

    loadBezel() {
        const bezelToken = ++this.#bezelLoadToken;
        if (!this.config.bezelEnabled || !this.config.bezelFile) {
            if (this.#bezelBmp) { try { this.#bezelBmp.Dispose(); } catch {} this.#bezelBmp = null; }
            this.#backdrop.resetFrameFailure();
            return;
        }

        const target = this.resolveBezelPath(this.config.bezelFile);
        if (!target) {
            if (this.#bezelBmp) { try { this.#bezelBmp.Dispose(); } catch {} this.#bezelBmp = null; }
            this.config.bezelEnabled = false;
            this.config.bezelFile = '';
            this.#backdrop.resetFrameFailure();
            this.requestSave();
            return;
        }

        this.#imgLoader.load(target).then((img) => {
            if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN || bezelToken !== this.#bezelLoadToken || !this.config.bezelEnabled) {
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
            this.#backdrop.resetFrameFailure();
            this.#rebuildOverlay();
            this.#needsFullRepaint = true;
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
            const curClean = GdiUtils.stripKnownExt(this.config.bezelFile, DiscSpinController.BEZEL_EXTS).toLowerCase();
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
        this.#rebuildOverlay();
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
        this.#geom.valid = false;
        if (window.Width > 0 && window.Height > 0) this.#updateGeometry(window.Width, window.Height);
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
        this.#geom.valid = false;

        const nextTint = this.#getCurrentCrtTint();
        if (!this.config.useAlbumArtOnly && (this.#discImgSource || this.#coverImg) && nextTint !== this.#lastDiscCrtTint) {
            this.updateDiscArtwork();
        } else {
            if (window.Width > 0 && window.Height > 0) this.#updateGeometry(window.Width, window.Height);
            this.#rebuildBackground();
        }

        this.#rebuildOverlay();
        this.#needsFullRepaint = true;
        window.Repaint();
    }

    #updateScaledDisc() {
        if (this.#scaledDiscBmp) {
            try { this.#scaledDiscBmp.Dispose(); } catch {}
            this.#scaledDiscBmp = null;
        }

        try {
            if (this.config.useAlbumArtOnly) {
                const activeSrc = this.#coverImg || this.#discImgSource;
                if (!activeSrc || activeSrc.Width <= 0 || activeSrc.Height <= 0) return;
                const targetW = this.#geom.drawW, targetH = this.#geom.drawH;
                if (targetW > 0 && targetH > 0) {
                    this.#scaledDiscBmp = activeSrc.Resize(targetW, targetH);
                }
            } else {
                if (!this.#discImg || this.#discImg.Width <= 0 || this.#discImg.Height <= 0) return;
                const targetSize = this.#geom.discSize;
                if (targetSize > 0) {
                    this.#scaledDiscBmp = this.#discImg.Resize(targetSize, targetSize);
                }
            }
        } catch {
            this.#scaledDiscBmp = null;
        }
    }

    updateDiscArtwork() {
        if (this.#discImg) { try { this.#discImg.Dispose(); } catch {} this.#discImg = null; }
        const activeSrc = this.config.useAlbumArtOnly
            ? (this.#coverImg || this.#discImgSource)
            : (this.#discImgSource || this.#coverImg);

        if (!activeSrc) {
            this.#lastDiscCrtTint = 0;
            this.#updateScaledDisc();
            this.#rebuildBackground();
            return;
        }

        if (this.config.useAlbumArtOnly) {
            // Skip intermediate Clone(); #updateScaledDisc resizes directly from activeSrc
            this.#lastDiscCrtTint = 0;
        } else {
            const discBaseSize = Math.floor(this.config.maxImageSize / 2) * 2;
            const square = this.#discProc.normalizeSquare(activeSrc, discBaseSize, this.config.interpolationMode);
            if (!square) {
                this.#lastDiscCrtTint = 0;
                this.#updateScaledDisc();
                this.#rebuildBackground();
                return;
            }
            const rimPath = `${this.#profileBase}skins\\center_album_rim.png`;
            const crtTintCol = this.#getCurrentCrtTint();
            this.#lastDiscCrtTint = crtTintCol;
            this.#discImg = this.#discProc.processDisc(
                square,
                discBaseSize,
                this.#isDedicated,
                this.config.maskType,
                this.config.interpolationMode,
                rimPath,
                crtTintCol
            );
        }

        if (window.Width > 0 && window.Height > 0) {
            this.#geom.valid = false;
            this.#updateGeometry(window.Width, window.Height);
        } else {
            this.#updateScaledDisc();
        }

        this.#rebuildBackground();
    }

    #refreshGlow() {
        const glowTargetSize = this.config.useAlbumArtOnly
            ? Math.max(this.#geom.drawW, this.#geom.drawH)
            : this.#geom.discSize;
        this.#backdrop.rebuildGlow(
            glowTargetSize,
            this.config.showGlow,
            this.config.opGlow,
            this.config.overlayAllOff
        );
    }

    #updateGeometry(w, h) {
        if (this.#geom.valid && this.#geom.w === w && this.#geom.h === h) return;
        this.#geom.w = w;
        this.#geom.h = h;

        const activePad  = this.config.useAlbumArtOnly ? this.config.albumPadding : this.config.discPadding;
        const b          = this.scale(this.config.borderSize);
        const pad        = this.scale(activePad);
        const crtInset   = CrtOverlayEngine.getBezelInset(this.config);
        const procInsets = ProceduralBezelEngine.getInsets(this.config);

        const inL = b + pad + this.scale(this.config.padLeft)   + crtInset + procInsets.left;
        const inR = b + pad + this.scale(this.config.padRight)  + crtInset + procInsets.right;
        const inT = b + pad + this.scale(this.config.padTop)    + crtInset + procInsets.top;
        const inB = b + pad + this.scale(this.config.padBottom) + crtInset + procInsets.bottom;
        const availW = Math.max(10, w - inL - inR);
        const availH = Math.max(10, h - inT - inB);

        this.#geom.discSize = Math.floor(Math.min(availW, availH) / 2) * 2;
        const activeImg = this.config.useAlbumArtOnly
            ? (this.#coverImg || this.#discImgSource)
            : (this.#discImg || this.#coverImg || this.#discImgSource);

        if (this.config.useAlbumArtOnly && activeImg) {
            let drawW = availW, drawH = availH;
            if (this.config.keepAspectRatio && activeImg.Width > 0 && activeImg.Height > 0) {
                const ratio = Math.min(availW / activeImg.Width, availH / activeImg.Height);
                drawW = Math.max(1, Math.floor(activeImg.Width * ratio));
                drawH = Math.max(1, Math.floor(activeImg.Height * ratio));
            }
            this.#geom.drawX = Math.floor(inL + (availW - drawW) / 2);
            this.#geom.drawY = Math.floor(inT + (availH - drawH) / 2);
            this.#geom.drawW = drawW;
            this.#geom.drawH = drawH;
            this.#refreshGlow();
            this.#geom.gx = Math.floor(this.#geom.drawX + (drawW - this.#backdrop.glowSize) / 2);
            this.#geom.gy = Math.floor(this.#geom.drawY + (drawH - this.#backdrop.glowSize) / 2);
        } else {
            this.#geom.dx = Math.floor(inL + (availW - this.#geom.discSize) / 2);
            this.#geom.dy = Math.floor(inT + (availH - this.#geom.discSize) / 2);
            this.#refreshGlow();
            this.#geom.gx = Math.floor(this.#geom.dx + (this.#geom.discSize - this.#backdrop.glowSize) / 2);
            this.#geom.gy = Math.floor(this.#geom.dy + (this.#geom.discSize - this.#backdrop.glowSize) / 2);
        }

        this.#geom.valid = true;
        this.#updateScaledDisc();
    }

    #rebuildBackground() {
        const activeBackdrop = this.#coverImg || this.#discImgSource;
        const bgActive = this.config.backgroundEnabled && !this.config.useAlbumArtOnly;
        const crtPal = CrtOverlayEngine.getPhosphor(this.config);
        this.#backdrop.rebuildBlur(
            activeBackdrop,
            window.Width,
            window.Height,
            bgActive,
            this.config.blurEnabled ? this.config.blurRadius : 0,
            this.config.bgUseUIColor,
            this.config.interpolationMode
        );
        this.#backdrop.rebuildCache(
            window.Width,
            window.Height,
            this.config.bgUseUIColor,
            this.config.customBgColor,
            bgActive,
            this.config.darkenValue,
            this.#getSafeUIColour(),
            this.config.interpolationMode,
            crtPal
        );
    }

    #rebuildOverlay() {
        const themeColor = this.config.phosphorTheme === DiscSpinController.PHOSPHOR_THEMES.length
            ? this.config.customPhosphorColor
            : (DiscSpinController.PHOSPHOR_THEMES[this.config.phosphorTheme]?.color ?? GdiUtils.RGB(0, 255, 0));

        const crtScanActive = Boolean(this.config.crtMode && this.config.crtScanlines !== false);

        const overlayCfg = {
            ...this.config,
            showScanlines: this.config.showScanlines && !crtScanActive,
            showPhosphor:  this.config.showPhosphor  && !this.config.crtMode,
            phosphorColor: themeColor
        };

        this.#backdrop.rebuildOverlay(window.Width, window.Height, overlayCfg, this.#dpiScale);
        this.#backdrop.rebuildFrame(window.Width, window.Height, overlayCfg, this.#bezelBmp, this.#dpiScale);
    }

    autoDetectMask(filePath) {
        if (this.config.userOverrideMask) return;
        this.config.maskType = (filePath && this.#scanner.isVinylDisc(filePath)) ? 1 : 0;
    }

    applyLoadedArtwork(discPath, coverPath, folder = '', expectedToken = null) {
        if ((discPath || '') === this.#currentDiscPath && (coverPath || '') === this.#currentCoverPath && (this.#discImgSource || this.#coverImg)) {
            if (fb.IsPlaying && !this.#isPaused && this.config.spinningEnabled && !this.config.useAlbumArtOnly && !this.#spinTimer) {
                this.startSpinTimer();
            }
            return;
        }

        const loadToken = expectedToken ?? ++this.#artSearchToken;
        if (!discPath && !coverPath) {
            this.loadDefaultArt(loadToken);
            return;
        }

        Promise.all([
            discPath  ? this.#imgLoader.load(discPath)  : Promise.resolve(null),
            coverPath ? this.#imgLoader.load(coverPath) : Promise.resolve(null)
        ]).then(([discImg, coverImg]) => {
            if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE || loadToken !== this.#artSearchToken) {
                if (discImg)  { try { discImg.Dispose(); }  catch {} }
                if (coverImg) { try { coverImg.Dispose(); } catch {} }
                return;
            }

            const validDisc  = (discImg  && discImg.Width > 0  && discImg.Height > 0)  ? discImg  : null;
            const validCover = (coverImg && coverImg.Width > 0 && coverImg.Height > 0) ? coverImg : null;
            if (discImg  && !validDisc)  { try { discImg.Dispose(); }  catch {} }
            if (coverImg && !validCover) { try { coverImg.Dispose(); } catch {} }

            this.#discProc.clearNormalizedCache();
            if (this.#discImg)       { try { this.#discImg.Dispose(); }       catch {} this.#discImg = null; }
            if (this.#scaledDiscBmp) { try { this.#scaledDiscBmp.Dispose(); } catch {} this.#scaledDiscBmp = null; }
            if (this.#discImgSource) { try { this.#discImgSource.Dispose(); } catch {} this.#discImgSource = null; }
            if (this.#coverImg)      { try { this.#coverImg.Dispose(); }      catch {} this.#coverImg = null; }

            this.#isDedicated      = false;
            this.#isDefault        = false;
            this.#currentCoverPath = '';
            this.#currentDiscPath  = '';
            this.#lastDiscCrtTint  = 0;

            this.autoDetectMask(validDisc ? discPath : null);

            if (validDisc) {
                this.#discImgSource   = validDisc;
                this.#isDedicated     = true;
                this.#currentDiscPath = discPath;
            }

            if (validCover) {
                this.#coverImg         = validCover;
                this.#currentCoverPath = coverPath;
            }

            if (!this.#discImgSource && this.#coverImg) {
                try {
                    this.#discImgSource = this.#coverImg.Clone(0, 0, this.#coverImg.Width, this.#coverImg.Height);
                    this.#isDedicated = false;
                } catch {
                    this.#discImgSource = null;
                }
            }

            if (this.#discImgSource && !this.#coverImg) {
                try {
                    this.#coverImg = this.#discImgSource.Clone(0, 0, this.#discImgSource.Width, this.#discImgSource.Height);
                } catch {
                    this.#coverImg = null;
                }
            }

            if (folder) {
                window.SetProperty('RP.SavedFolder', folder);
                window.SetProperty('Last Folder Path', folder);
            }

            if (this.#discImgSource || this.#coverImg) {
                this.updateDiscArtwork();
                this.#needsFullRepaint = true;
                this.startSpinTimer();
                window.Repaint();
            } else {
                this.loadDefaultArt(loadToken);
            }
        });
    }

    loadArtworkForTrack(metadb, isTrackChange = false) {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return;

        if (isTrackChange) {
            this.#isPaused = fb.IsPaused;
        }

        const handle = this.#getSafeHandle(metadb);
        const trackPath = handle?.Path ?? '';

        if (!handle || !trackPath) {
            this.#currentTrackPath = '';
            this.#currentArtKey = '';
            if (!this.#discImgSource && !this.#coverImg) this.loadDefaultArt();
            this.#needsFullRepaint = true;
            window.Repaint();
            return;
        }

        let trackDir = '', rawArtist = '', rawAlbum = '', rawFolder = '', rawDisc = '', rawAlbArtist = '';
        try {
            const raw = this.#tf.compound.EvalWithMetadb(handle) ?? '';
            const parts = raw.split('\x01');
            trackDir     = parts[0] ?? '';
            rawArtist    = parts[1] ?? '';
            rawAlbum     = parts[2] ?? '';
            rawFolder    = parts[3] ?? '';
            rawDisc      = (parts[4] ?? '').trim();
            rawAlbArtist = parts[5] ?? '';
        } catch {}

        const artKey = this.#scanner.getArtworkIdentityKey(trackDir, rawAlbum, rawDisc, trackPath);

        if (this.#currentArtKey && artKey === this.#currentArtKey && (this.#discImgSource || this.#coverImg)) {
            this.#currentTrackPath = trackPath;
            if (fb.IsPlaying && !this.#isPaused && this.config.spinningEnabled && !this.config.useAlbumArtOnly && !this.#spinTimer) {
                this.startSpinTimer();
            }
            return;
        }

        this.#currentArtKey    = artKey;
        this.#currentTrackPath = trackPath;

        const thisToken = ++this.#artSearchToken;
        this.#expectedAsyncToken = 0;
        this.#expectedAsyncRawPath = '';

        const cached = this.#scanner.getMemoryCache(artKey);
        if (cached) {
            if (cached.isNone) {
                this.loadDefaultArt(thisToken);
                return;
            }
            if (cached.embedded) {
                try {
                    const asyncHandle = this.#getSafeHandle(handle);
                    if (asyncHandle) {
                        this.#expectedAsyncToken = thisToken;
                        this.#expectedAsyncRawPath = asyncHandle.RawPath || '';
                        utils.GetAlbumArtAsync(window.ID, asyncHandle, 0, false, false, false);
                        return;
                    }
                } catch {}
                this.loadDefaultArt(thisToken);
                return;
            }
            this.applyLoadedArtwork(cached.disc, cached.cover, trackDir, thisToken);
            return;
        }

        if (this.#pendingSearchTimer) { window.ClearTimeout(this.#pendingSearchTimer); this.#pendingSearchTimer = null; }
        this.#pendingSearchTimer = window.SetTimeout(() => {
            this.#pendingSearchTimer = null;
            if (thisToken !== this.#artSearchToken || this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return;

            let discPath = null;
            let coverPath = null;

            if (trackDir && utils.IsDirectory(trackDir)) {
                const fast = this.#scanner.getFastDiscAndCover(trackDir);
                discPath  = fast.disc;
                coverPath = fast.cover;
                if (discPath && coverPath) {
                    this.#scanner.setMemoryCache(artKey, { disc: discPath, cover: coverPath });
                    this.applyLoadedArtwork(discPath, coverPath, trackDir, thisToken);
                    return;
                }
            }

            const deadline = Date.now() + 25;
            const artistVariants = this.#scanner.cleanVariants(rawArtist);
            if (rawAlbArtist && rawAlbArtist !== rawArtist) {
                for (const v of this.#scanner.cleanVariants(rawAlbArtist)) {
                    if (!artistVariants.includes(v)) artistVariants.push(v);
                }
            }
            const albumVariants  = this.#scanner.cleanVariants(rawAlbum);
            const folderVariants = this.#scanner.cleanVariants(rawFolder);

            const specificCoverPatterns = [];
            const specificDiscPatterns  = [];

            for (const art of artistVariants) {
                for (const alb of albumVariants) {
                    specificCoverPatterns.push(`${art} - ${alb}`, `${art}_${alb}`, `${art} ${alb}`, `${alb} - ${art}`);
                    specificDiscPatterns.push(
                        `${art} - ${alb} - disc`, `${art} - ${alb} - cd`,
                        `${art} - ${alb}_disc`, `${art} - ${alb} disc`,
                        `${art}_${alb}_disc`, `${art} - ${alb}`
                    );
                    if (rawDisc) {
                        specificDiscPatterns.push(
                            `${art} - ${alb} - cd${rawDisc}`, `${art} - ${alb} - disc${rawDisc}`,
                            `${art} - ${alb}_cd${rawDisc}`, `${art} - ${alb}_disc${rawDisc}`
                        );
                    }
                }
            }

            for (const alb of albumVariants) {
                specificCoverPatterns.push(alb);
                specificDiscPatterns.push(`${alb} - disc`, `${alb} disc`, `${alb}_disc`);
            }
            for (const art of artistVariants) {
                specificCoverPatterns.push(art);
                specificDiscPatterns.push(`${art} - disc`, `${art} disc`, `${art}_disc`, art);
            }
            if (rawDisc) {
                specificDiscPatterns.push(`disc${rawDisc}`, `disc ${rawDisc}`, `disc_${rawDisc}`, `cd${rawDisc}`, `cd ${rawDisc}`, `cd_${rawDisc}`);
            }

            if ((!discPath || !coverPath) && trackDir && utils.IsDirectory(trackDir) && Date.now() <= deadline) {
                const localRes = this.#scanner.searchDirectory(trackDir, specificDiscPatterns, specificCoverPatterns, true, false, this.config.customFolderDepth, deadline);
                discPath  ||= localRes.disc;
                coverPath ||= localRes.cover;

                if ((!discPath || !coverPath) && Date.now() <= deadline) {
                    const parentDir = trackDir.replace(ArtScanner.MULTI_DISC_PARENT_RE, '');
                    if (parentDir && parentDir !== trackDir && utils.IsDirectory(parentDir)) {
                        const parentRes = this.#scanner.searchDirectory(parentDir, specificDiscPatterns, specificCoverPatterns, true, false, this.config.customFolderDepth, deadline);
                        discPath  ||= parentRes.disc;
                        coverPath ||= parentRes.cover;
                    }
                }
            }

            if ((!discPath || !coverPath) && this.#customFolders.length > 0 && Date.now() <= deadline) {
                for (const cFolder of this.#customFolders) {
                    if (Date.now() > deadline) break;
                    const resolvedCustom = this.resolveProfileFolder(cFolder);
                    if (!resolvedCustom) continue;
                    const res = this.#scanner.findInCustomFolder(
                        resolvedCustom, artistVariants, albumVariants, folderVariants,
                        specificDiscPatterns, specificCoverPatterns, this.config.customFolderDepth,
                        deadline, !discPath, !coverPath
                    );
                    discPath  ||= res.disc;
                    coverPath ||= res.cover;
                    if (discPath && coverPath) break;
                }
            }

            if (thisToken !== this.#artSearchToken || this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return;

            if (discPath || coverPath) {
                this.#scanner.setMemoryCache(artKey, { disc: discPath, cover: coverPath });
                this.#expectedAsyncToken = 0;
                this.#expectedAsyncRawPath = '';
                this.applyLoadedArtwork(discPath, coverPath, trackDir, thisToken);
            } else {
                try {
                    const asyncHandle = this.#getSafeHandle(handle);
                    if (asyncHandle) {
                        this.#expectedAsyncToken = thisToken;
                        this.#expectedAsyncRawPath = asyncHandle.RawPath || '';
                        utils.GetAlbumArtAsync(window.ID, asyncHandle, 0, false, false, false);
                    } else {
                        this.loadDefaultArt(thisToken);
                    }
                } catch {
                    this.loadDefaultArt(thisToken);
                }
            }
        }, 15);
    }

    onAlbumArtDone(handle, art_id, image, image_path) {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) {
            if (image) { try { image.Dispose(); } catch {} }
            return;
        }

        if (!this.#expectedAsyncToken || this.#expectedAsyncToken !== this.#artSearchToken ||
            (this.#expectedAsyncRawPath && handle?.RawPath && handle.RawPath !== this.#expectedAsyncRawPath)) {
            if (image) { try { image.Dispose(); } catch {} }
            return;
        }
        this.#expectedAsyncToken = 0;
        this.#expectedAsyncRawPath = '';

        if (image && image.Width > 0 && image.Height > 0) {
            this.#discProc.clearNormalizedCache();
            if (this.#discImg)       { try { this.#discImg.Dispose(); }       catch {} this.#discImg = null; }
            if (this.#scaledDiscBmp) { try { this.#scaledDiscBmp.Dispose(); } catch {} this.#scaledDiscBmp = null; }
            if (this.#discImgSource) { try { this.#discImgSource.Dispose(); } catch {} this.#discImgSource = null; }
            if (this.#coverImg)      { try { this.#coverImg.Dispose(); }      catch {} this.#coverImg = null; }

            this.autoDetectMask(null);
            this.#coverImg = image;
            try {
                this.#discImgSource = image.Clone(0, 0, image.Width, image.Height);
            } catch {
                this.#discImgSource = null;
            }
            this.#isDedicated      = false;
            this.#isDefault        = false;
            this.#lastDiscCrtTint  = 0;
            this.#currentDiscPath  = '';
            this.#currentCoverPath = image_path || '';

            if (this.#currentArtKey) {
                if (this.#scanner.isImageFilePath(this.#currentCoverPath)) {
                    this.#scanner.setMemoryCache(this.#currentArtKey, { disc: null, cover: this.#currentCoverPath });
                } else {
                    this.#scanner.setMemoryCache(this.#currentArtKey, { embedded: true });
                }
            }

            this.updateDiscArtwork();
            this.#needsFullRepaint = true;
            if (fb.IsPlaying && !this.#isPaused) this.startSpinTimer();
            window.Repaint();
        } else {
            if (image) { try { image.Dispose(); } catch {} }
            if (this.#currentArtKey) {
                this.#scanner.setMemoryCache(this.#currentArtKey, { isNone: true });
            }
            this.loadDefaultArt(this.#artSearchToken);
        }
    }

    onLoadImageDone(cookie, image) {
        if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN) {
            if (image) { try { image.Dispose(); } catch {} }
            return;
        }
        if (!this.#imgLoader.onLoadImageDone(cookie, image)) {
            if (image) { try { image.Dispose(); } catch {} }
        }
    }

    #applyProceduralDefaultDisc() {
        const norm = Math.floor(this.config.maxImageSize / 2) * 2;
        const proc = this.#discProc.buildProceduralDefaultDisc(norm);
        if (proc && proc.Width > 0 && proc.Height > 0) {
            this.#discImgSource = proc;
            try { this.#coverImg = proc.Clone(0, 0, proc.Width, proc.Height); } catch { this.#coverImg = null; }
            this.#isDedicated     = true;
            this.#isDefault       = true;
            this.#lastDiscCrtTint = 0;
        } else if (proc) {
            try { proc.Dispose(); } catch {}
        }
        this.updateDiscArtwork();
        this.#needsFullRepaint = true;
        this.startSpinTimer();
        window.Repaint();
    }

    loadDefaultArt(expectedToken = null) {
        if (this.#isDefault && this.#discImgSource && this.#coverImg) {
            if (fb.IsPlaying && !this.#isPaused) this.startSpinTimer();
            this.#needsFullRepaint = true;
            window.Repaint();
            return;
        }

        const token = expectedToken ?? ++this.#artSearchToken;

        this.#discProc.clearNormalizedCache();
        if (this.#discImg)       { try { this.#discImg.Dispose(); }       catch {} this.#discImg = null; }
        if (this.#scaledDiscBmp) { try { this.#scaledDiscBmp.Dispose(); } catch {} this.#scaledDiscBmp = null; }
        if (this.#discImgSource) { try { this.#discImgSource.Dispose(); } catch {} this.#discImgSource = null; }
        if (this.#coverImg)      { try { this.#coverImg.Dispose(); }      catch {} this.#coverImg = null; }

        this.#currentCoverPath = '';
        this.#currentDiscPath  = '';
        this.#lastDiscCrtTint  = 0;
        this.autoDetectMask(null);

        const defaultDiscPath = `${this.#profileBase}skins\\default_disc.png`;
        if (utils.IsFile(defaultDiscPath)) {
            this.#imgLoader.load(defaultDiscPath).then((img) => {
                if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE || token !== this.#artSearchToken) {
                    if (img) { try { img.Dispose(); } catch {} }
                    return;
                }
                if (img && img.Width > 0 && img.Height > 0) {
                    this.#discImgSource = img;
                    try { this.#coverImg = img.Clone(0, 0, img.Width, img.Height); } catch { this.#coverImg = null; }
                    this.#isDedicated = true;
                    this.#isDefault   = true;
                    this.updateDiscArtwork();
                    this.#needsFullRepaint = true;
                    this.startSpinTimer();
                    window.Repaint();
                } else {
                    if (img) { try { img.Dispose(); } catch {} }
                    this.#applyProceduralDefaultDisc();
                }
            });
            return;
        }

        this.#applyProceduralDefaultDisc();
    }

    restoreLastAlbum() {
        const target = window.GetProperty('RP.SavedFolder', '') ||
                       window.GetProperty('Last Folder Path', '') ||
                       window.GetProperty('Library.SavedFolder', '') ||
                       window.GetProperty('Library Last Folder Path', '');

        if (target && utils.IsDirectory(target)) {
            const h = this.#findHandleForFolder(target);
            if (h) {
                this.loadArtworkForTrack(h, false);
                return;
            }
            const res = this.#scanner.searchDirectory(target, ArtScanner.FAST_DISC, ArtScanner.FAST_COVER, true, false, this.config.customFolderDepth);
            if (res.disc || res.cover) {
                this.applyLoadedArtwork(res.disc, res.cover, target);
                return;
            }
        }

        const sel = this.#getSafeHandle(null);
        if (sel) {
            this.loadArtworkForTrack(sel, false);
        } else {
            this.loadDefaultArt();
        }
    }

    startSpinTimer() {
        this.stopSpinTimer();
        if (!this.config.spinningEnabled || this.config.useAlbumArtOnly || !fb.IsPlaying || this.#isPaused || this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) {
            return;
        }

        // Zero-idle guard: stop timer if panel is invisible OR collapsed to 0 width/height
        if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
            this.#wasHidden = true;
            return;
        }

        this.#lastSpinTime = Date.now();
        const interval = (this.config.spinFPS === 30) ? 33 : 16;
        const speedDegPerSec = this.config.spinSpeed * 30;

        this.#spinTimer = window.SetInterval(() => {
            if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE || !fb.IsPlaying || this.#isPaused) {
                this.stopSpinTimer();
                return;
            }

            // Zero-idle guard against collapsed splitters or hidden tabs
            if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
                this.#wasHidden = true;
                this.stopSpinTimer();
                return;
            }

            const now = Date.now();
            const deltaSec = (now - this.#lastSpinTime) / 1000;
            this.#lastSpinTime = now;

            if (deltaSec > 0 && deltaSec < 0.25) {
                this.#angle = (this.#angle + (speedDegPerSec * deltaSec)) % 360;
                this.#requestRender();
            }
        }, interval);
    }

    stopSpinTimer() {
        if (this.#spinTimer) {
            window.ClearInterval(this.#spinTimer);
            this.#spinTimer = null;
        }
        this.#lastSpinTime = 0;
    }

    #requestRender() {
        if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) return;

        if (!this.#geom.valid || this.#needsFullRepaint || this.#bezelNotifyText || this.#opacityTarget) {
            window.Repaint();
            return;
        }

        const cache = this.#backdrop.cacheBmp;
        if (!cache || cache.Width !== window.Width || cache.Height !== window.Height) {
            this.#needsFullRepaint = true;
            window.Repaint();
            return;
        }

        if (this.config.useAlbumArtOnly) {
            window.RepaintRect(this.#geom.drawX, this.#geom.drawY, this.#geom.drawW, this.#geom.drawH);
            return;
        }

        const pad = Math.max(2, this.scale(2));
        const rx = Math.max(0, this.#geom.dx - pad);
        const ry = Math.max(0, this.#geom.dy - pad);
        const rw = Math.min(window.Width - rx, this.#geom.discSize + pad * 2);
        const rh = Math.min(window.Height - ry, this.#geom.discSize + pad * 2);

        window.RepaintRect(rx, ry, rw, rh);
    }

    onPaint(gr) {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE || !window.IsVisible) return;
        const w = window.Width, h = window.Height;
        if (!gr || w <= 0 || h <= 0) {
            this.stopSpinTimer();
            return;
        }

        if (this.#wasHidden) {
            this.#wasHidden = false;
            this.#needsFullRepaint = true;
            if (fb.IsPlaying && !this.#isPaused && this.config.spinningEnabled && !this.config.useAlbumArtOnly && !this.#spinTimer) {
                this.startSpinTimer();
            }
        }

        this.#updateGeometry(w, h);

        const renderBmp = this.config.useAlbumArtOnly
            ? (this.#scaledDiscBmp || this.#coverImg || this.#discImgSource)
            : (this.#scaledDiscBmp || this.#discImg);
        const cache = this.#backdrop.cacheBmp;
        const cfg   = this.config;
        const pm    = this.#paintMeta;
        if (!pm.valid || pm.w !== w || pm.h !== h ||
            pm.borderSize !== cfg.borderSize || pm.interpRaw !== cfg.interpolationMode ||
            pm.crtMode !== cfg.crtMode || pm.crtPhosphor !== cfg.crtPhosphor ||
            pm.crtBezel !== cfg.crtBezel || pm.crtBezelSize !== cfg.crtBezelSize ||
            pm.procBezelMode !== cfg.procBezelMode || pm.procBezelSize !== cfg.procBezelSize ||
            pm.procBezelAccentSync !== cfg.procBezelAccentSync || pm.procBezelColor !== cfg.procBezelColor) {
            const b = this.scale(cfg.borderSize);
            const procInsets = ProceduralBezelEngine.getInsets(cfg);
            pm.w = w; pm.h = h;
            pm.borderSize = cfg.borderSize; pm.interpRaw = cfg.interpolationMode;
            pm.crtMode = cfg.crtMode; pm.crtPhosphor = cfg.crtPhosphor;
            pm.crtBezel = cfg.crtBezel; pm.crtBezelSize = cfg.crtBezelSize;
            pm.procBezelMode = cfg.procBezelMode; pm.procBezelSize = cfg.procBezelSize;
            pm.procBezelAccentSync = cfg.procBezelAccentSync; pm.procBezelColor = cfg.procBezelColor;
            pm.b = b;
            pm.crtB = CrtOverlayEngine.getCrtBounds(cfg, procInsets);
            pm.crtPal = CrtOverlayEngine.getPhosphor(cfg);
            pm.interpMode = GdiUtils.resolveInterp(cfg.interpolationMode);
            pm.procBezelAccent = this.#resolveProcBezelAccent();
            pm.procW = Math.max(10, w - b * 2);
            pm.procH = Math.max(10, h - b * 2);
            pm.valid = true;
        }
        const b      = pm.b;
        const crtB   = pm.crtB;
        const crtPal = pm.crtPal;

        if (!cache || cache.Width !== w || cache.Height !== h) {
            this.#rebuildBackground();
        }
        if (this.#backdrop.needsOverlayRebuild(w, h)) {
            this.#rebuildOverlay();
        }

        // 1. Hardware-accelerated background backdrop (GdiDrawBitmap / GdiAlphaBlend)
        if (!this.#backdrop.drawCache(gr, w, h)) {
            gr.FillSolidRect(0, 0, w, h, crtPal ? crtPal.bg : (cfg.customBgColor >>> 0));
        }

        // 2. Spinning disc or static album art (CRT monochrome tint is pre-baked into #discImg)
        if (renderBmp && renderBmp.Width > 0 && renderBmp.Height > 0) {
            const hasGlow = cfg.showGlow && cfg.opGlow > 0 && !cfg.overlayAllOff && this.#backdrop.glowBmp;
            if (hasGlow) {
                this.#backdrop.drawGlow(gr, this.#geom.gx, this.#geom.gy);
            }

            try {
                gr.SetSmoothingMode(2);
                gr.SetInterpolationMode(pm.interpMode);

                if (cfg.useAlbumArtOnly) {
                    gr.DrawImage(renderBmp, this.#geom.drawX, this.#geom.drawY, this.#geom.drawW, this.#geom.drawH, 0, 0, renderBmp.Width, renderBmp.Height);
                    if (crtPal) {
                        gr.FillSolidRect(this.#geom.drawX, this.#geom.drawY, this.#geom.drawW, this.#geom.drawH, GdiUtils.setAlpha(crtPal.bg, 90));
                    }
                } else {
                    gr.DrawImage(renderBmp, this.#geom.dx, this.#geom.dy, this.#geom.discSize, this.#geom.discSize, 0, 0, renderBmp.Width, renderBmp.Height, cfg.spinningEnabled ? this.#angle : 0, 255);
                }
            } finally {
                try { gr.SetInterpolationMode(0); } catch {}
                try { gr.SetSmoothingMode(0); } catch {}
            }
        }

        // 3. ScreenFX: Phosphor, Scanlines & Smooth Reflection (drawn UNDER bezels)
        this.#backdrop.drawOverlay(gr, w, h);

        // 4. CRT curvature / scanlines / tube glass sheen
        if (cfg.crtMode) {
            this.#crtEngine.draw(gr, crtB.x, crtB.y, crtB.w, crtB.h, cfg);
        }

        // 5. Procedural architectural bezel
        if (cfg.procBezelMode > 0) {
            this.#procBezel.draw(gr, b, b, pm.procW, pm.procH, cfg, pm.procBezelAccent);
        }

        // 6. Outer border & custom PNG bezel frame (drawn OVER bezels)
        this.#backdrop.drawFrame(gr, w, h);

        // 7. Interactive HUD & toast notifications
        if (this.#opacityTarget) {
            this.#drawSliderHud(gr, w, h);
        } else if (this.#bezelNotifyText) {
            this.#drawBezelToast(gr, w, h);
        }

        this.#needsFullRepaint = false;
    }

    #getSliderMeta(target) {
        switch (target) {
            case 'BlurRadius':     return { key: 'blurRadius',    label: 'Blur Radius',     min: 0, max: 254, unit: '',   step: 5, kind: 'bg' };
            case 'DarkenValue':    return { key: 'darkenValue',   label: 'Darken Backdrop', min: 0, max: 50,  unit: '%',  step: 2, kind: 'bg' };
            case 'Reflection':     return { key: 'opReflection',  label: 'Reflection',      min: 0, max: 255, unit: '',   step: 5, kind: 'overlay' };
            case 'Glow':           return { key: 'opGlow',        label: 'Glow',            min: 0, max: 255, unit: '',   step: 5, kind: 'glow' };
            case 'Scanlines':      return { key: 'opScanlines',   label: 'Scanlines',       min: 0, max: 255, unit: '',   step: 5, kind: 'overlay' };
            case 'Phosphor':       return { key: 'opPhosphor',    label: 'Phosphor',        min: 0, max: 255, unit: '',   step: 5, kind: 'overlay' };
            case 'Border Size':    return { key: 'borderSize',    label: 'Border Size',     min: 0, max: 50,  unit: 'px', step: 1, kind: 'border' };
            case 'CrtBezelSize':   return { key: 'crtBezelSize',  label: 'CRT Bezel Size',  min: 4, max: 40,  unit: 'px', step: 1, kind: 'crt' };
            case 'CrtCurvature':   return { key: 'crtCurvature',  label: 'CRT Curvature',   min: 0, max: 100, unit: '%',  step: 5, kind: 'crtLayer' };
            case 'CrtGlowLevel':   return { key: 'crtGlowLevel',  label: 'Phosphor Bloom',  min: 0, max: 100, unit: '%',  step: 5, kind: 'crtLayer' };
            case 'ProcBezelSize':  return { key: 'procBezelSize', label: 'Bezel Thickness', min: 4, max: 40,  unit: 'px', step: 1, kind: 'proc' };
            case 'Disc Padding':   return { key: 'discPadding',   label: 'Disc Padding',    min: 0, max: 100, unit: 'px', step: 1, kind: 'geom' };
            case 'Album Padding':  return { key: 'albumPadding',  label: 'Album Padding',   min: 0, max: 100, unit: 'px', step: 1, kind: 'geom' };
            case 'Left Padding':   return { key: 'padLeft',       label: 'Left Padding',    min: 0, max: 100, unit: 'px', step: 1, kind: 'geom' };
            case 'Right Padding':  return { key: 'padRight',      label: 'Right Padding',   min: 0, max: 100, unit: 'px', step: 1, kind: 'geom' };
            case 'Top Padding':    return { key: 'padTop',        label: 'Top Padding',     min: 0, max: 100, unit: 'px', step: 1, kind: 'geom' };
            case 'Bottom Padding': return { key: 'padBottom',     label: 'Bottom Padding',  min: 0, max: 100, unit: 'px', step: 1, kind: 'geom' };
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

    onSize() {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return;
        const w = window.Width, h = window.Height;
        if (w <= 0 || h <= 0) {
            this.#wasHidden = true;
            this.stopSpinTimer();
            return;
        }

        this.#dpiScale = GdiUtils.refreshDpi();
        this.#needsFullRepaint = true;
        this.#geom.valid = false;
        this.#crtEngine.invalidate();
        this.#procBezel.invalidate();

        if (!window.IsVisible) {
            this.#wasHidden = true;
            this.stopSpinTimer();
            return;
        }

        this.#updateGeometry(w, h);
        this.#rebuildBackground();
        this.#rebuildOverlay();

        if (this.#resizeRepaintTimer) window.ClearTimeout(this.#resizeRepaintTimer);
        this.#resizeRepaintTimer = window.SetTimeout(() => {
            this.#resizeRepaintTimer = null;
            if (this.#lifecycle === DiscSpinController.LIFECYCLE.LIVE && window.IsVisible) {
                window.Repaint();
            }
        }, 0);
    }

    onFocus(isFocused) {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return;
        if (isFocused) {
            this.#needsFullRepaint = true;
            window.Repaint();
        }
    }

    onMouseMove() {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return;
        if (this.#wasHidden && window.IsVisible && window.Width > 0 && window.Height > 0) {
            this.#wasHidden = false;
            this.#needsFullRepaint = true;
            if (fb.IsPlaying && !this.#isPaused && this.config.spinningEnabled && !this.config.useAlbumArtOnly && !this.#spinTimer) {
                this.startSpinTimer();
            }
            window.Repaint();
        }
    }

    onPause(status) {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return;
        this.#isPaused = Boolean(status);
        if (this.#isPaused) {
            this.stopSpinTimer();
        } else {
            this.startSpinTimer();
        }
        this.#needsFullRepaint = true;
        window.Repaint();
    }

    onStop(reason) {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return;
        this.stopSpinTimer();
        if (reason !== 2) {
            this.#isPaused = false;
            this.#angle = 0;
            this.restoreLastAlbum();
            this.#needsFullRepaint = true;
            window.Repaint();
        }
    }

    onPlaybackStarting(isPaused = false) {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return;
        this.#isPaused = Boolean(isPaused);
        this.#needsFullRepaint = true;
        if (!this.#isPaused) this.startSpinTimer();
        window.Repaint();
    }

    refreshColours() {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return;
        if (this.config.bgUseUIColor) {
            this.#rebuildBackground();
            this.#needsFullRepaint = true;
            window.Repaint();
        }
    }

    onFontChanged() {
        if (this.#hudFont?.Dispose) {
            try { this.#hudFont.Dispose(); } catch {}
        }
        this.#hudFont = null;
        if (this.#lifecycle === DiscSpinController.LIFECYCLE.LIVE) {
            this.#needsFullRepaint = true;
            window.Repaint();
        }
    }

    getOpacity(target) {
        const meta = this.#getSliderMeta(target);
        return meta ? this.config[meta.key] : 255;
    }

    setOpacity(target, val) {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return;
        const meta = this.#getSliderMeta(target);
        if (!meta) return;
        const clamped = GdiUtils.clamp(val, meta.min, meta.max);
        this.config[meta.key] = clamped;

        if (meta.kind === 'bg') {
            this.#rebuildBackground();
        } else if (meta.kind === 'glow') {
            this.#geom.valid = false;
            this.#refreshGlow();
            this.#rebuildOverlay();
        } else if (meta.kind === 'overlay') {
            this.#rebuildOverlay();
        } else if (meta.kind === 'border') {
            this.#crtEngine.invalidate();
            this.#procBezel.invalidate();
            this.#geom.valid = false;
            if (window.Width > 0 && window.Height > 0) this.#updateGeometry(window.Width, window.Height);
            this.#rebuildOverlay();
        } else if (meta.kind === 'crt') {
            this.#crtEngine.invalidate();
            this.#geom.valid = false;
            if (window.Width > 0 && window.Height > 0) this.#updateGeometry(window.Width, window.Height);
        } else if (meta.kind === 'crtLayer') {
            this.#crtEngine.invalidate();
        } else if (meta.kind === 'proc') {
            this.#procBezel.invalidate();
            this.#crtEngine.invalidate();
            this.#geom.valid = false;
            if (window.Width > 0 && window.Height > 0) this.#updateGeometry(window.Width, window.Height);
        } else if (meta.kind === 'geom') {
            this.#geom.valid = false;
            if (window.Width > 0 && window.Height > 0) this.#updateGeometry(window.Width, window.Height);
        }

        this.requestSave();
        this.#needsFullRepaint = true;
        window.Repaint();
    }

    onMouseWheel(step) {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return false;
        if (!Number.isFinite(step) || step === 0) return false;
        if (this.#opacityTarget) {
            const meta = this.#getSliderMeta(this.#opacityTarget);
            if (!meta) return false;
            const inc = (meta.step === 1 && utils.IsKeyPressed(0x10)) ? 5 : meta.step;
            this.setOpacity(this.#opacityTarget, this.getOpacity(this.#opacityTarget) + (step > 0 ? inc : -inc));
            return true;
        }
        return false;
    }

    setOpacityTarget(target) {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return;
        if (this.#opacityTarget === target) return;
        this.#opacityTarget = target;
        this.#needsFullRepaint = true;
        window.Repaint();
    }

    loadPreset(slot) {
        if (slot < 1 || slot > 3) return;
        const raw = window.GetProperty(`Disc.Preset${slot}`, null);
        if (!raw) return;
        try {
            const parsed = JSON.parse(raw);
            const sourceConfig = (parsed && parsed.version === 2) ? parsed.config : parsed;
            this.config = DiscSpinController.sanitizeConfig(sourceConfig, this.config);
            if (!this.config.bezelFolder) this.config.bezelFolder = DiscSpinController.DEFAULTS.bezelFolder;

            this.#discProc.clearNormalizedCache();
            this.#scanner.clearCaches();
            this.#crtEngine.invalidate();
            this.#procBezel.invalidate();
            this.#backdrop.resetFrameFailure();
            this.loadBezel();
            this.#geom.valid = false;
            if (window.Width > 0 && window.Height > 0) this.#updateGeometry(window.Width, window.Height);
            this.autoDetectMask(this.#currentDiscPath);
            this.updateDiscArtwork();
            this.#rebuildOverlay();
            this.startSpinTimer();
            this.requestSave();
            this.#needsFullRepaint = true;
            window.Repaint();
        } catch (err) {
            console.log(`Failed to load preset ${slot}: ${err}`);
        }
    }

    savePreset(slot) {
        if (slot < 1 || slot > 3) return;
        const payload = {
            version: 2,
            config: this.config
        };
        window.SetProperty(`Disc.Preset${slot}`, JSON.stringify(payload));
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

    #getAlbumRootFolder(dir) {
        if (!dir) return '';
        return dir.replace(ArtScanner.MULTI_DISC_PARENT_RE, '').replace(/[\\/]+$/, '').toLowerCase();
    }

    #isHandleInFolder(handle, folder) {
        if (!handle || !folder || !this.#tf.dirPath) return false;
        const trackDir = (this.#tf.dirPath.EvalWithMetadb(handle) || '').toLowerCase().replace(/[\\/]+$/, '');
        const targetDir = folder.toLowerCase().replace(/[\\/]+$/, '');
        if (!trackDir || !targetDir) return false;
        return trackDir === targetDir || trackDir.startsWith(targetDir + '\\') || this.#getAlbumRootFolder(trackDir) === this.#getAlbumRootFolder(targetDir);
    }

    #findHandleForFolder(folder) {
        if (!folder) return null;
        try {
            const playing = fb.GetNowPlaying();
            if (playing && this.#isHandleInFolder(playing, folder)) return playing;
        } catch {}

        try {
            const sel = fb.GetSelection();
            if (sel && this.#isHandleInFolder(sel, folder)) return sel;
        } catch {}

        return null;
    }

    onNotifyData(name, info) {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return;
        if (name === 'ArtFolder' && typeof info === 'string' && info && !fb.IsPlaying) {
            const folderPath = String(info);
            if (!utils.IsDirectory(folderPath)) return;

            const h = this.#findHandleForFolder(folderPath);
            if (h) {
                this.loadArtworkForTrack(h, false);
                return;
            }

            const thisToken = ++this.#artSearchToken;
            this.#expectedAsyncToken = 0;
            if (this.#pendingSearchTimer) { window.ClearTimeout(this.#pendingSearchTimer); this.#pendingSearchTimer = null; }

            this.#pendingSearchTimer = window.SetTimeout(() => {
                this.#pendingSearchTimer = null;
                if (thisToken !== this.#artSearchToken || this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE || fb.IsPlaying) return;

                const res = this.#scanner.searchDirectory(folderPath, ArtScanner.FAST_DISC, ArtScanner.FAST_COVER, true, false, this.config.customFolderDepth);
                if (thisToken !== this.#artSearchToken || this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE || fb.IsPlaying) return;

                if (res.disc || res.cover) {
                    this.applyLoadedArtwork(res.disc, res.cover, folderPath, thisToken);
                } else {
                    this.loadDefaultArt(thisToken);
                }
            }, 30);
        }
    }

    onKeyDown(vkey) {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return false;
        const ctrl  = utils.IsKeyPressed(0x11);
        const shift = utils.IsKeyPressed(0x10);
        const alt   = utils.IsKeyPressed(0x12);

        if (vkey === 0x1B) { // Esc
            if (this.#opacityTarget) {
                this.#opacityTarget = null;
                this.#needsFullRepaint = true;
                window.Repaint();
                return true;
            }
        }
        if (this.#opacityTarget && !ctrl && !alt) {
            if (vkey === 0x26 || vkey === 0x27) return this.onMouseWheel(1);  // Up/Right
            if (vkey === 0x28 || vkey === 0x25) return this.onMouseWheel(-1); // Down/Left
        }
        if (ctrl && shift && !alt) {
            if (vkey === 0x43) { this.toggleCrtMode(); return true; }                 // Ctrl+Shift+C
            if (vkey === 0x26) { this.cycleProcBezel(-1); return true; }              // Ctrl+Shift+Up
            if (vkey === 0x28) { this.cycleProcBezel(1);  return true; }              // Ctrl+Shift+Down
            if (vkey === 0x25) { this.cycleProcBezelFrameColor(-1); return true; }    // Ctrl+Shift+Left
            if (vkey === 0x27) { this.cycleProcBezelFrameColor(1);  return true; }    // Ctrl+Shift+Right
        }
        if (ctrl && !shift && !alt) {
            if (vkey === 0x26) { this.cycleBezel(-1); return true; } // Ctrl+Up
            if (vkey === 0x28) { this.cycleBezel(1);  return true; } // Ctrl+Down
        }
        return false;
    }
	
// ========================================================================================
    // CONTEXT MENU (DECLARATIVE MENU BUILDER)
    // ========================================================================================
    showContextMenu(x, y) {
        if (this.#lifecycle !== DiscSpinController.LIFECYCLE.LIVE) return false;
        if (this.#opacityTarget) {
            this.#opacityTarget = null;
            this.#needsFullRepaint = true;
            window.Repaint();
        }

        const cfg = this.config;
        const m = new MenuBuilder();
        const SIZES = [250, 500, 750, 1000];
        const bezelNames = this.listBezelNames();
        const crtScanActive = Boolean(cfg.crtMode && cfg.crtScanlines !== false);

        const reloadCurrentArtwork = () => {
            this.#scanner.clearCaches();
            this.#currentArtKey = '';
            if (fb.IsPlaying) this.loadArtworkForTrack(fb.GetNowPlaying());
            else this.restoreLastAlbum();
        };

        // View
        m.addSubMenu('View', (viewM) => {
            viewM.addItem('Album Art Only (Static)', () => {
                cfg.useAlbumArtOnly = !cfg.useAlbumArtOnly;
                this.#geom.valid = false;
                this.updateDiscArtwork();
                this.startSpinTimer();
                this.#rebuildOverlay();
            }, { checked: cfg.useAlbumArtOnly });

            viewM.addItem('Spinning Enabled', () => {
                cfg.spinningEnabled = !cfg.spinningEnabled;
                this.startSpinTimer();
            }, { checked: cfg.spinningEnabled });

            viewM.addItem('Keep Aspect Ratio', () => {
                cfg.keepAspectRatio = !cfg.keepAspectRatio;
                this.#geom.valid = false;
                if (window.Width > 0 && window.Height > 0) this.#updateGeometry(window.Width, window.Height);
            }, { checked: cfg.keepAspectRatio });

            viewM.addSeparator();

            viewM.addSubMenu('Disc Settings', (discM) => {
                discM.addSubMenu('Rotation Speed', (speedM) => {
                    [1.0, 2.0, 3.0, 4.0, 5.0].forEach((spd) => {
                        speedM.addItem(`${spd.toFixed(1)}x Speed`, () => {
                            cfg.spinSpeed = spd;
                            this.startSpinTimer();
                        }, { radio: cfg.spinSpeed === spd });
                    });
                });

                discM.addSubMenu('Frame Rate', (fpsM) => {
                    fpsM.addItem('30 FPS (Power Saver)', () => { cfg.spinFPS = 30; this.startSpinTimer(); }, { radio: cfg.spinFPS === 30 });
                    fpsM.addItem('60 FPS (Ultra Smooth)', () => { cfg.spinFPS = 60; this.startSpinTimer(); }, { radio: cfg.spinFPS === 60 });
                });

                discM.addSubMenu('Mask Type', (maskM) => {
                    DiscSpinController.MASK_TYPES.forEach((mt) => {
                        maskM.addItem(mt.name, () => {
                            cfg.maskType = mt.id;
                            cfg.userOverrideMask = true;
                            this.updateDiscArtwork();
                        }, { radio: cfg.maskType === mt.id });
                    });
                    maskM.addSeparator();
                    maskM.addItem('Lock Selected Mask (Disable Auto-Detect)', () => {
                        cfg.userOverrideMask = !cfg.userOverrideMask;
                        if (!cfg.userOverrideMask) {
                            this.autoDetectMask(this.#currentDiscPath);
                            this.updateDiscArtwork();
                        }
                    }, { checked: cfg.userOverrideMask });
                });

                discM.addSubMenu('Scaling Quality', (interpM) => {
                    ['Nearest Neighbor (Fastest)', 'Low Quality', 'Bilinear (High Quality)'].forEach((name, i) => {
                        interpM.addItem(name, () => {
                            cfg.interpolationMode = i;
                            this.updateDiscArtwork();
                        }, { radio: cfg.interpolationMode === i });
                    });
                });

                discM.addSubMenu('Base Disc Size', (sizeM) => {
                    SIZES.forEach((sz) => {
                        sizeM.addItem(`Base Size: ${sz}px`, () => {
                            cfg.maxImageSize = sz;
                            this.#discProc.clearNormalizedCache();
                            this.updateDiscArtwork();
                        }, { radio: cfg.maxImageSize === sz });
                    });
                    sizeM.addSeparator();
                    sizeM.addItem(`Custom Base Size... (${cfg.maxImageSize}px)`, () => {
                        const val = GdiUtils.prompt('Enter base disc size in pixels (125-2000):', 'Base Disc Size', cfg.maxImageSize);
                        if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN) return;
                        if (val !== null) {
                            const trimmed = val.trim();
                            if (trimmed !== '') {
                                const n = Number(trimmed);
                                if (Number.isFinite(n)) {
                                    cfg.maxImageSize = GdiUtils.clamp(Math.round(n), 125, 2000);
                                    this.#discProc.clearNormalizedCache();
                                    this.updateDiscArtwork();
                                }
                            }
                        }
                    }, { radio: !SIZES.includes(cfg.maxImageSize) });
                });
            });
        });

        m.addSeparator();

        // Appearance
        m.addSubMenu('Appearance', (appearM) => {
            appearM.addSubMenu('Colours (Phosphor Palette)', (phosphorM) => {
                DiscSpinController.PHOSPHOR_THEMES.forEach((pt, i) => {
                    phosphorM.addItem(pt.name, () => {
                        cfg.phosphorTheme = i;
                        if (cfg.procBezelAccentSync) this.#procBezel.invalidate();
                        this.#rebuildOverlay();
                    }, { radio: cfg.phosphorTheme === i });
                });
                phosphorM.addSeparator();
                phosphorM.addItem('Custom Color...', () => {
                    const prevCol = cfg.customPhosphorColor >>> 0;
                    const c = utils.ColourPicker(window.ID, prevCol);
                    if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN) return;
                    if (c !== null && c !== undefined && c !== -1) {
                        const newCol = (c | 0xFF000000) >>> 0;
                        if (newCol !== prevCol) {
                            cfg.customPhosphorColor = newCol;
                            cfg.phosphorTheme = DiscSpinController.PHOSPHOR_THEMES.length;
                            if (cfg.procBezelAccentSync) this.#procBezel.invalidate();
                            this.#rebuildOverlay();
                        }
                    }
                }, { radio: cfg.phosphorTheme === DiscSpinController.PHOSPHOR_THEMES.length });
            });

            appearM.addSeparator();

            appearM.addSubMenu('Background', (bgM) => {
                bgM.addItem('Use UI Color', () => { cfg.bgUseUIColor = !cfg.bgUseUIColor; this.#rebuildBackground(); }, { checked: cfg.bgUseUIColor });
                bgM.addItem('Enable Background Art', () => { cfg.backgroundEnabled = !cfg.backgroundEnabled; this.#rebuildBackground(); }, { checked: cfg.backgroundEnabled });
                bgM.addItem('Enable Blurred Backdrop', () => { cfg.blurEnabled = !cfg.blurEnabled; this.#rebuildBackground(); }, { checked: cfg.blurEnabled });
                bgM.addItem('Custom Background Color...', () => {
                    const prevCol = cfg.customBgColor >>> 0;
                    const c = utils.ColourPicker(window.ID, prevCol);
                    if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN) return;
                    if (c !== null && c !== undefined && c !== -1) {
                        const newCol = (c | 0xFF000000) >>> 0;
                        if (newCol !== prevCol) {
                            cfg.customBgColor = newCol;
                            this.#rebuildBackground();
                        }
                    }
                });
                bgM.addSeparator();
                bgM.addSubMenu('Blur Radius', (blurM) => {
                    blurM.addItem(`Adjust Blur Radius... (${cfg.blurRadius})`, () => this.setOpacityTarget('BlurRadius'), { disabled: !cfg.backgroundEnabled || !cfg.blurEnabled || cfg.bgUseUIColor || cfg.useAlbumArtOnly });
                    blurM.addSeparator();
                    [20, 60, 100, 140, 180, 220, 240, 254].forEach((rad) => {
                        blurM.addItem(`Blur Radius: ${rad}`, () => {
                            cfg.blurRadius = rad;
                            this.#rebuildBackground();
                        }, { radio: cfg.blurRadius === rad });
                    });
                });
                bgM.addSubMenu('Darken Backdrop', (darkenM) => {
                    darkenM.addItem(`Adjust Darken... (${cfg.darkenValue}%)`, () => this.setOpacityTarget('DarkenValue'), { disabled: !cfg.backgroundEnabled || cfg.bgUseUIColor || cfg.useAlbumArtOnly });
                    darkenM.addSeparator();
                    [0, 10, 20, 30, 40, 50].forEach((pct) => {
                        darkenM.addItem(`Darken ${pct}%`, () => {
                            cfg.darkenValue = pct;
                            this.#rebuildBackground();
                        }, { radio: cfg.darkenValue === pct });
                    });
                });
            });

            appearM.addSubMenu('CRT Mode', (crtM) => {
                crtM.addItem('Enable CRT Mode\tCtrl+Shift+C', () => this.toggleCrtMode(), { checked: cfg.crtMode });
                crtM.addItem('Phosphor Bloom / Tube Glow', () => {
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

            appearM.addSubMenu('Overlays && FX', (overlayM) => {
                overlayM.addItem('Disable All Overlays', () => {
                    cfg.overlayAllOff = !cfg.overlayAllOff;
                    this.#refreshGlow();
                    this.#rebuildOverlay();
                }, { checked: cfg.overlayAllOff });
                overlayM.addSeparator();
                overlayM.addItem('Reflection Highlight', () => {
                    cfg.showReflection = !cfg.showReflection;
                    this.#rebuildOverlay();
                }, { checked: cfg.showReflection });
                overlayM.addItem('CRT Outer Glow', () => {
                    cfg.showGlow = !cfg.showGlow;
                    this.#geom.valid = false;
                    this.#refreshGlow();
                }, { checked: cfg.showGlow });
                overlayM.addItem('CRT Scanlines', () => {
                    cfg.showScanlines = !cfg.showScanlines;
                    this.#rebuildOverlay();
                }, { checked: cfg.showScanlines && !crtScanActive, disabled: crtScanActive });
                overlayM.addItem('Phosphor Mask', () => {
                    cfg.showPhosphor = !cfg.showPhosphor;
                    this.#rebuildOverlay();
                }, { checked: cfg.showPhosphor && !cfg.crtMode, disabled: cfg.crtMode });
                overlayM.addSeparator();
                overlayM.addSubMenu('Adjust Opacities', (opacityM) => {
                    opacityM.addItem(`Reflection Opacity... (${this.getOpacity('Reflection')})`, () => this.setOpacityTarget('Reflection'));
                    opacityM.addItem(`Glow Opacity... (${this.getOpacity('Glow')})`, () => this.setOpacityTarget('Glow'));
                    opacityM.addItem(`Scanlines Opacity... (${this.getOpacity('Scanlines')})`, () => this.setOpacityTarget('Scanlines'), { disabled: crtScanActive });
                    opacityM.addItem(`Phosphor Opacity... (${this.getOpacity('Phosphor')})`, () => this.setOpacityTarget('Phosphor'), { disabled: cfg.crtMode });
                });
            });

            appearM.addSubMenu('Frame / Padding', (frameM) => {
                frameM.addSubMenu('Procedural Bezel', (procM) => {
                    ProceduralBezelEngine.PRESET_NAMES.forEach((name, i) => {
                        if (i === 1 || i === 5 || i === 10 || i === 14) procM.addSeparator();
                        procM.addItem(name, () => {
                            cfg.procBezelMode = i;
                            this.#procBezel.invalidate();
                            this.#crtEngine.invalidate();
                            this.#geom.valid = false;
                            if (window.Width > 0 && window.Height > 0) this.#updateGeometry(window.Width, window.Height);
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
                            const prevCol = cfg.procBezelFrameColor >>> 0;
                            const c = utils.ColourPicker(window.ID, prevCol);
                            if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN) return;
                            if (c !== null && c !== undefined && c !== -1) {
                                const newCol = (c | 0xFF000000) >>> 0;
                                if (newCol !== prevCol) {
                                    cfg.procBezelFrameColor = newCol;
                                    cfg.procBezelColorMode = ProceduralBezelEngine.FRAME_COLORS.length;
                                    this.#procBezel.invalidate();
                                }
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
                            const prevCol = cfg.procBezelColor >>> 0;
                            const c = utils.ColourPicker(window.ID, prevCol);
                            if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN) return;
                            if (c !== null && c !== undefined && c !== -1) {
                                const newCol = (c | 0xFF000000) >>> 0;
                                if (newCol !== prevCol) {
                                    cfg.procBezelColor = newCol;
                                    cfg.procBezelAccentSync = false;
                                    this.#procBezel.invalidate();
                                }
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

                frameM.addSubMenu('Bezel / Overlay', (bzM) => {
                    const curClean = GdiUtils.stripKnownExt(cfg.bezelFile || '', DiscSpinController.BEZEL_EXTS).toLowerCase();
                    const bezelActive = Boolean(cfg.bezelEnabled && curClean);
                    const currentBzIdx = bezelActive
                        ? bezelNames.findIndex(n => n.toLowerCase() === curClean)
                        : -1;

                    bzM.addItem('Enable Bezel Frame', () => {
                        cfg.bezelEnabled = !cfg.bezelEnabled;
                        if (cfg.bezelEnabled && !cfg.bezelFile && bezelNames.length > 0) {
                            cfg.bezelFile = bezelNames[0];
                        }
                        this.loadBezel();
                        this.#rebuildOverlay();
                    }, { checked: bezelActive });

                    bzM.addSeparator();

                    bzM.addItem('None (No Bezel)', () => {
                        cfg.bezelEnabled = false;
                        cfg.bezelFile = '';
                        this.loadBezel();
                        this.#rebuildOverlay();
                    }, { radio: !bezelActive });

                    if (bezelNames.length > 0) {
                        bzM.addSeparator();
                        bezelNames.forEach((name, bi) => {
                            bzM.addItem(name, () => {
                                cfg.bezelEnabled = true;
                                cfg.bezelFile = name;
                                this.loadBezel();
                                this.#rebuildOverlay();
                            }, { radio: currentBzIdx === bi });
                        });
                    }

                    bzM.addSeparator();
                    bzM.addItem('Set Bezel Folder...', () => {
                        const f = GdiUtils.prompt('Enter folder path containing bezel/overlay images:', 'Set Bezel Folder', cfg.bezelFolder);
                        if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN) return;
                        if (f) {
                            const cleaned = GdiUtils.sanitizePath(f);
                            const resolved = this.resolveProfileFolder(cleaned);
                            if (resolved && utils.IsDirectory(resolved)) {
                                cfg.bezelFolder = cleaned;
                                this.#cachedBezelImages = null;
                                this.#cachedBezelFolder = null;
                                this.#backdrop.resetFrameFailure();
                                this.loadBezel();
                                this.#rebuildOverlay();
                                this.saveAll();
                            }
                        }
                    });
                    bzM.addItem('Reload Bezel List', () => {
                        this.#cachedBezelImages = null;
                        this.#cachedBezelFolder = null;
                        this.#backdrop.resetFrameFailure();
                        this.loadBezel();
                        this.#rebuildOverlay();
                        this.saveAll();
                    });
                });

                frameM.addSubMenu('Border', (borderM) => {
                    borderM.addItem(`Set Border Size... (${cfg.borderSize}px)`, () => this.setOpacityTarget('Border Size'));
                    borderM.addItem('Change Border Color...', () => {
                        const prevCol = cfg.borderColor >>> 0;
                        const c = utils.ColourPicker(window.ID, prevCol);
                        if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN) return;
                        if (c !== null && c !== undefined && c !== -1) {
                            const newCol = (c | 0xFF000000) >>> 0;
                            if (newCol !== prevCol) {
                                cfg.borderColor = newCol;
                                this.#rebuildOverlay();
                            }
                        }
                    });
                });

                frameM.addSubMenu('Padding', (padM) => {
                    padM.addItem(`Disc Padding... (${cfg.discPadding}px)`,       () => this.setOpacityTarget('Disc Padding'));
                    padM.addItem(`Album Art Padding... (${cfg.albumPadding}px)`, () => this.setOpacityTarget('Album Padding'));
                    padM.addSeparator();
                    padM.addItem(`Left Padding... (${cfg.padLeft}px)`,           () => this.setOpacityTarget('Left Padding'));
                    padM.addItem(`Right Padding... (${cfg.padRight}px)`,         () => this.setOpacityTarget('Right Padding'));
                    padM.addItem(`Top Padding... (${cfg.padTop}px)`,             () => this.setOpacityTarget('Top Padding'));
                    padM.addItem(`Bottom Padding... (${cfg.padBottom}px)`,       () => this.setOpacityTarget('Bottom Padding'));
                });
            });
        });

        // Presets
        m.addSubMenu('Presets', (presetM) => {
            presetM.addSubMenu('Load', (loadM) => {
                [1, 2, 3].forEach((i) => {
                    const hasPreset = Boolean(window.GetProperty(`Disc.Preset${i}`, null));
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

        // Artwork
        m.addSubMenu('Artwork', (artM) => {
            artM.addItem('Clear Image Cache && Reload', () => {
                this.#scanner.clearCaches();
                this.#discProc.clearNormalizedCache();
                this.#backdrop.resetFrameFailure();
                this.#cachedBezelImages = null;
                this.#currentCoverPath = '';
                this.#currentDiscPath = '';
                this.#currentArtKey = '';
                this.#isDefault = false;
                this.loadBezel();
                if (fb.IsPlaying) this.loadArtworkForTrack(fb.GetNowPlaying(), false);
                else this.restoreLastAlbum();
            });
            const activePicturePath = this.config.useAlbumArtOnly ? this.#currentCoverPath : (this.#currentDiscPath || this.#currentCoverPath);
            const isPictureFile = Boolean(
                activePicturePath &&
                this.#scanner.isImageFilePath(activePicturePath) &&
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
                if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN) return;
                if (f) {
                    const cleaned = GdiUtils.sanitizePath(f);
                    const resolved = this.resolveProfileFolder(cleaned);
                    if (resolved && utils.IsDirectory(resolved)) {
                        this.#customFolders.push(cleaned);
                        this.saveAll();
                        reloadCurrentArtwork();
                    }
                }
            });
            artM.addSubMenu('Folder Match Depth', (depthM) => {
                [1, 2, 3, 4].forEach((d) => {
                    depthM.addItem(`${d} Sub-folder${d > 1 ? 's' : ''} Deep`, () => {
                        cfg.customFolderDepth = d;
                        this.saveAll();
                        reloadCurrentArtwork();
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
                        reloadCurrentArtwork();
                    });
                });
                artM.addSeparator();
                artM.addItem('Clear All Custom Folders', () => {
                    this.#customFolders = [];
                    this.saveAll();
                    reloadCurrentArtwork();
                });
            }
        });

        // Maintenance
        m.addSubMenu('Maintenance', (maintM) => {
            maintM.addItem('Reset Visual Settings to Defaults', () => {
                this.config = SettingsSchema.reset(this.config, { includeResetAll: false, defaults: DiscSpinController.DEFAULTS });
                if (!this.config.bezelFolder) this.config.bezelFolder = DiscSpinController.DEFAULTS.bezelFolder;
                this.#scanner.clearCaches();
                this.#discProc.clearNormalizedCache();
                this.#crtEngine.invalidate();
                this.#procBezel.invalidate();
                this.#backdrop.resetFrameFailure();
                this.#geom.valid = false;
                if (window.Width > 0 && window.Height > 0) this.#updateGeometry(window.Width, window.Height);
                this.autoDetectMask(this.#currentDiscPath);
                this.updateDiscArtwork();
                this.loadBezel();
                this.#rebuildOverlay();
                this.startSpinTimer();
            });
            maintM.addItem('Factory Reset (All Settings && Folders)...', () => {
                const confirm = GdiUtils.prompt('Type YES to reset all settings, custom folders and paths to factory defaults:', 'Confirm Factory Reset', '');
                if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN) return;
                if (confirm?.toUpperCase() === 'YES') {
                    this.#customFolders = [];
                    for (let p = 1; p <= 3; p++) window.SetProperty(`Disc.Preset${p}`, null);
                    this.config = SettingsSchema.reset(this.config, { includeResetAll: true, defaults: DiscSpinController.DEFAULTS });
                    this.#scanner.clearCaches();
                    this.#discProc.clearNormalizedCache();
                    this.#crtEngine.invalidate();
                    this.#procBezel.invalidate();
                    this.#backdrop.resetFrameFailure();
                    this.#cachedBezelImages = null;
                    this.#cachedBezelFolder = null;
                    this.#isDefault = false;
                    this.saveAll();
                    this.loadBezel();
                    this.#geom.valid = false;
                    if (window.Width > 0 && window.Height > 0) this.#updateGeometry(window.Width, window.Height);
                    this.autoDetectMask(this.#currentDiscPath);
                    this.updateDiscArtwork();
                    this.#rebuildOverlay();
                    this.startSpinTimer();
                    window.Repaint();
                }
            });
        });

        const selected = m.track(x, y);
        if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN) return true;
        if (selected === 0) return true;

        this.requestSave();
        this.#needsFullRepaint = true;
        window.Repaint();
        return true;
    }

    dispose() {
        if (this.#lifecycle === DiscSpinController.LIFECYCLE.SHUTDOWN) return;
        this.saveAll();
        this.#lifecycle = DiscSpinController.LIFECYCLE.SHUTDOWN;
        this.#artSearchToken++;
        this.#bezelLoadToken++;
        this.#expectedAsyncToken = 0;
        this.#expectedAsyncRawPath = '';
        this.#lastDiscCrtTint = 0;
        this.#imgLoader.clear();
        this.stopSpinTimer();

        if (this.#initTimer)          { window.ClearTimeout(this.#initTimer);          this.#initTimer = null; }
        if (this.#saveTimeout)        { window.ClearTimeout(this.#saveTimeout);        this.#saveTimeout = null; }
        if (this.#bezelNotifyTimeout) { window.ClearTimeout(this.#bezelNotifyTimeout); this.#bezelNotifyTimeout = null; }
        if (this.#pendingSearchTimer) { window.ClearTimeout(this.#pendingSearchTimer); this.#pendingSearchTimer = null; }
        if (this.#resizeRepaintTimer) { window.ClearTimeout(this.#resizeRepaintTimer); this.#resizeRepaintTimer = null; }

        if (this.#discImg)       { try { this.#discImg.Dispose(); }       catch {} this.#discImg = null; }
        if (this.#scaledDiscBmp) { try { this.#scaledDiscBmp.Dispose(); } catch {} this.#scaledDiscBmp = null; }
        if (this.#discImgSource) { try { this.#discImgSource.Dispose(); } catch {} this.#discImgSource = null; }
        if (this.#coverImg)      { try { this.#coverImg.Dispose(); }      catch {} this.#coverImg = null; }
        if (this.#bezelBmp)      { try { this.#bezelBmp.Dispose(); }      catch {} this.#bezelBmp = null; }
        if (this.#hudFont?.Dispose) { try { this.#hudFont.Dispose(); } catch {} }
        this.#hudFont = null;

        this.#crtEngine.dispose();
        this.#procBezel.dispose();
        this.#backdrop.dispose();
        this.#discProc.dispose();
        this.#scanner.clearCaches();
    }
}

// ============================================================================================
// 6. SMP GLOBAL CALLBACK DISPATCH
// ============================================================================================
const app = new DiscSpinController();

function on_paint(gr) {
    app.onPaint(gr);
}

function on_size() {
    app.onSize();
}

function on_focus(is_focused) {
    app.onFocus(is_focused);
}

function on_mouse_move() {
    app.onMouseMove();
}

function on_playback_new_track(metadb) {
    if (!app.isLive) return;
    app.loadArtworkForTrack(metadb, true);
}

function on_playback_starting(cmd, is_paused) {
    app.onPlaybackStarting(is_paused);
}

function on_playback_pause(status) {
    app.onPause(status);
}

function on_playback_stop(reason) {
    app.onStop(reason);
}

function on_playback_seek() {
    if (!app.isLive) return;
    if (fb.IsPlaying) app.startSpinTimer();
}

function on_selection_changed() {
    if (!app.isLive || fb.IsPlaying) return;
    try {
        const sel = fb.GetSelection();
        app.loadArtworkForTrack(sel?.Path ? sel : null, false);
    } catch {
        app.loadArtworkForTrack(null, false);
    }
}

function on_item_focus_change() {
    if (!app.isLive || fb.IsPlaying) return;
    try {
        const focus = (typeof fb.GetFocusItem === 'function') ? fb.GetFocusItem() : null;
        const target = focus?.Path ? focus : fb.GetSelection();
        if (target?.Path) app.loadArtworkForTrack(target, false);
    } catch {}
}

function on_colours_changed() {
    if (!app.isLive) return;
    app.refreshColours();
}

function on_font_changed() {
    app.onFontChanged();
}

function on_metadb_changed(handle_list, fromhook) {
    if (!app.isLive || fromhook || !fb.IsPlaying || !handle_list) return;
    try {
        const np = fb.GetNowPlaying();
        if (np && handle_list.Find(np) !== -1) app.loadArtworkForTrack(np, false);
    } catch {}
}

function on_get_album_art_done(handle, art_id, image, image_path) {
    app.onAlbumArtDone(handle, art_id, image, image_path);
}

function on_load_image_done(cookie, image, image_path) {
    app.onLoadImageDone(cookie, image);
}

function on_notify_data(name, info) {
    app.onNotifyData(name, info);
}

function on_mouse_wheel(step) {
    return app.onMouseWheel(step);
}

function on_mouse_rbtn_up(x, y, mask) {
    if (!app.isLive || (mask & 4)) return false;
    return app.showContextMenu(x, y);
}

function on_mouse_lbtn_up() {
    app.setOpacityTarget(null);
}

function on_key_down(vkey) {
    return app.onKeyDown(vkey);
}

function on_script_unload() {
    if (app && typeof app.dispose === 'function') {
        app.dispose();
    }
}

// Initialize Controller
app.init();