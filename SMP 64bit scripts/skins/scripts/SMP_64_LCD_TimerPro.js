'use strict';
		   // ======== AUTHOR L.E.D. AI ASSISTED ======== \\
		  // ======== SMP 64bit LCD TimerPro v3.5 ========= \\
	     // ====== LCD Timer + CRT Mode + Proc Bezels ===== \\

  // ===================*** Foobar2000 64bit ***================== \\
 // ======= For Spider Monkey Panel 64bit, author: marc2003 ======= \\
// ======== Right click menu full Customization and Layout ========= \\

/* 
 * Custom License for foobar2000 Themes
 * Copyright (c) 2026 [L.E.D.]
 * Allowed: Non-commercial use and modification.
 * Prohibited: Paid products/themes, subscriptions, or cloud-bundled services.
 * See License.txt.
 */

window.DefineScript('SMP 64bit LCD TimerPro', { 
    author: 'L.E.D.', 
    version: '3.5', 
    features: { grab_focus: true } 
});

if ('DrawMode' in window) window.DrawMode = 0; // 0 = GDI+, 1 = Direct2D
window.DlgCode  = 0x0004; // DLGC_WANTALLKEYS

// ============================================================================================
// 1. HELPERS, MENU BUILDER, SETTINGS SCHEMA & MATH UTILITIES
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

    static blendColours(c1, c2, f) {
        const t = this.clamp(f, 0, 1);
        const r1 = (c1 >>> 16) & 0xFF, g1 = (c1 >>> 8) & 0xFF, b1 = c1 & 0xFF;
        const r2 = (c2 >>> 16) & 0xFF, g2 = (c2 >>> 8) & 0xFF, b2 = c2 & 0xFF;
        const r = Math.round(r1 + t * (r2 - r1)) & 0xFF;
        const g = Math.round(g1 + t * (g2 - g1)) & 0xFF;
        const b = Math.round(b1 + t * (b2 - b1)) & 0xFF;
        return (0xFF000000 | (r << 16) | (g << 8) | b) >>> 0;
    }

    static blendWithWhite(col, ratio) {
        const t = this.clamp(ratio, 0, 1);
        const r = Math.floor(((col >>> 16) & 255) + (255 - ((col >>> 16) & 255)) * t);
        const g = Math.floor(((col >>> 8) & 255) + (255 - ((col >>> 8) & 255)) * t);
        const b = Math.floor((col & 255) + (255 - (col & 255)) * t);
        return this.RGB(r, g, b);
    }

    static basename(path) {
        const s = String(path || '');
        const idx = Math.max(s.lastIndexOf('\\'), s.lastIndexOf('/'));
        return idx === -1 ? s : s.substring(idx + 1);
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

class SettingsSchema {
    static THEME_COUNT = 20;

    static FIELDS = [
        { key: 'themeIdx',             prop: 'LCD.Theme',               type: 'int',   def: 0,     min: 0,    max: 20 },
        { key: 'syncTheme',            prop: 'LCD.SyncTheme',           type: 'bool',  def: true },
        { key: 'borderMode',           prop: 'LCD.BorderPx',            type: 'int',   def: 2,     min: 0,    max: 50 },
        { key: 'showGhost',            prop: 'LCD.ShowGhost',           type: 'bool',  def: true },
        { key: 'useReflection',        prop: 'LCD.UseReflection',       type: 'bool',  def: true },
        { key: 'showShadow',           prop: 'LCD.ShowShadow',          type: 'bool',  def: false },
        { key: 'showGlow',             prop: 'LCD.ShowGlow',            type: 'bool',  def: false },
        { key: 'showScanlines',        prop: 'LCD.ShowScanlines',       type: 'bool',  def: false },
        { key: 'showPhosphor',         prop: 'LCD.ShowPhosphor',        type: 'bool',  def: true },
        { key: 'displayMode',          prop: 'LCD.DisplayMode',         type: 'int',   def: 0,     min: 0,    max: 1 },
        { key: 'autoFontSize',         prop: 'LCD.AutoFontSize',        type: 'bool',  def: true },
        { key: 'modeRemaining',        prop: 'LCD.ModeRemaining',       type: 'bool',  def: false },
        { key: 'italicSlant',          prop: 'LCD.ItalicSlant',         type: 'bool',  def: false },
        { key: 'useThemeColorForTech', prop: 'LCD.UseThemeColorForTech',type: 'bool',  def: true },
        { key: 'showM0Codec',          prop: 'LCD.ShowM0Codec',         type: 'bool',  def: true },
        { key: 'showM0Tech',           prop: 'LCD.ShowM0Tech',          type: 'bool',  def: true },
        { key: 'showM1Title',          prop: 'LCD.ShowM1Title',         type: 'bool',  def: true },
        { key: 'showM1Album',          prop: 'LCD.ShowM1Album',         type: 'bool',  def: true },
        { key: 'showM1Codec',          prop: 'LCD.ShowM1Codec',         type: 'bool',  def: true },
        { key: 'showM1Tech',           prop: 'LCD.ShowM1Tech',          type: 'bool',  def: true },

        { key: 'vOffset',              prop: 'LCD.VerticalOffset',      type: 'int',   def: 0,     min: -200, max: 200 },
        { key: 'codecOffX',            prop: 'LCD.CodecOffsetX',        type: 'int',   def: -10,   min: -200, max: 200 },
        { key: 'codecOffY',            prop: 'LCD.CodecOffsetY',        type: 'int',   def: -20,   min: -200, max: 200 },
        { key: 'detailOffX',           prop: 'LCD.DetailOffsetX',       type: 'int',   def: -10,   min: -200, max: 200 },
        { key: 'detailOffY',           prop: 'LCD.DetailOffsetY',       type: 'int',   def: -5,    min: -200, max: 200 },
        { key: 'm1TitleOffX',          prop: 'LCD.M1TitleOffsetX',      type: 'int',   def: -10,   min: -200, max: 200 },
        { key: 'm1TitleOffY',          prop: 'LCD.M1TitleOffsetY',      type: 'int',   def: -20,   min: -200, max: 200 },
        { key: 'm1CodecOffX',          prop: 'LCD.M1CodecOffsetX',      type: 'int',   def: -10,   min: -200, max: 200 },
        { key: 'm1CodecOffY',          prop: 'LCD.M1CodecOffsetY',      type: 'int',   def: -5,    min: -200, max: 200 },

        { key: 'opClock',              prop: 'LCD.OpClock',             type: 'int',   def: 255,   min: 0,    max: 255 },
        { key: 'opGhost',              prop: 'LCD.OpGhost',             type: 'int',   def: 5,     min: 0,    max: 255 },
        { key: 'opTech',               prop: 'LCD.OpTech',              type: 'int',   def: 255,   min: 0,    max: 255 },
        { key: 'opBorder',             prop: 'LCD.OpBorder',            type: 'int',   def: 60,    min: 0,    max: 255 },
        { key: 'opBG',                 prop: 'LCD.OpBG',                type: 'int',   def: 255,   min: 0,    max: 255 },
        { key: 'opReflection',         prop: 'LCD.OpReflection',        type: 'int',   def: 20,    min: 0,    max: 255 },
        { key: 'opShadow',             prop: 'LCD.OpShadow',            type: 'int',   def: 60,    min: 0,    max: 255 },
        { key: 'opGlow',               prop: 'LCD.OpGlow',              type: 'int',   def: 110,   min: 0,    max: 255 },
        { key: 'opScanlines',          prop: 'LCD.OpScanlines',         type: 'int',   def: 50,    min: 0,    max: 255 },
        { key: 'opPhosphor',           prop: 'LCD.OpPhosphor',          type: 'int',   def: 10,    min: 0,    max: 255 },
        { key: 'overlayAllOff',        prop: 'LCD.OverlayAllOff',       type: 'bool',  def: false },

        { key: 'crtMode',              prop: 'LCD.CrtMode',             type: 'bool',  def: false },
        { key: 'crtPhosphor',          prop: 'LCD.CrtPhosphor',         type: 'int',   def: 0,     min: 0,    max: 3 },
        { key: 'crtScanlines',         prop: 'LCD.CrtScanlines',        type: 'bool',  def: true },
        { key: 'crtScanlineLevel',     prop: 'LCD.CrtScanlineLevel',    type: 'int',   def: 0,     min: 0,    max: 2 },
        { key: 'crtMaskType',          prop: 'LCD.CrtMaskType',         type: 'int',   def: 0,     min: 0,    max: 3 },
        { key: 'crtBezel',             prop: 'LCD.CrtBezel',            type: 'int',   def: 2,     min: 0,    max: 4 },
        { key: 'crtBezelSize',         prop: 'LCD.CrtBezelSize',        type: 'int',   def: 10,    min: 4,    max: 40 },
        { key: 'crtCurvature',         prop: 'LCD.CrtCurvature',        type: 'int',   def: 30,    min: 0,    max: 100 },
        { key: 'crtVignette',          prop: 'LCD.CrtVignette',         type: 'int',   def: 1,     min: 0,    max: 5 },
        { key: 'crtGlare',             prop: 'LCD.CrtGlare',            type: 'bool',  def: false },
        { key: 'crtGlow',              prop: 'LCD.CrtGlow',             type: 'bool',  def: true },
        { key: 'crtGlowLevel',         prop: 'LCD.CrtGlowLevel',        type: 'int',   def: 35,    min: 0,    max: 100 },

        { key: 'bezelFolder',          prop: 'LCD.BezelFolder',         type: 'path',  def: 'profile\\skins\\overlay', resetAll: true, fallbackToDef: true },
        { key: 'bezelEnabled',         prop: 'LCD.BezelEnabled',        type: 'bool',  def: false },
        { key: 'bezelFile',            prop: 'LCD.BezelFile',           type: 'str',   def: '' },

        { key: 'procBezelMode',        prop: 'LCD.ProcBezelMode',       type: 'int',   def: 0,     min: 0,    max: 19 },
        { key: 'procBezelSize',        prop: 'LCD.ProcBezelSize',       type: 'int',   def: 14,    min: 4,    max: 40 },
        { key: 'procBezelColor',       prop: 'LCD.ProcBezelColor',      type: 'color', def: GdiUtils.RGB(212, 175, 55), resetAll: true },
        { key: 'procBezelColorMode',   prop: 'LCD.ProcBezelColorMode',  type: 'int',   def: 0,     min: 0,    max: 10 },
        { key: 'procBezelFrameColor',  prop: 'LCD.ProcBezelFrameColor', type: 'color', def: GdiUtils.RGB(64, 68, 76),   resetAll: true },
        { key: 'procBezelAccentSync',  prop: 'LCD.ProcBezelAccentSync', type: 'bool',  def: false },
        { key: 'procBezelUniform',     prop: 'LCD.ProcBezelUniform',    type: 'bool',  def: false },

        { key: 'padLeft',              prop: 'LCD.PadLeft',             type: 'int',   def: 4,     min: 0,    max: 100 },
        { key: 'padRight',             prop: 'LCD.PadRight',            type: 'int',   def: 4,     min: 0,    max: 100 },
        { key: 'padTop',               prop: 'LCD.PadTop',              type: 'int',   def: 4,     min: 0,    max: 100 },
        { key: 'padBottom',            prop: 'LCD.PadBottom',           type: 'int',   def: 4,     min: 0,    max: 100 },

        { key: 'clockFontName',        prop: 'LCD.ClockFontName',       type: 'str',   def: 'Digital',  nonEmpty: true },
        { key: 'clockFontSize',        prop: 'LCD.ClockFontSize',       type: 'int',   def: 48,    min: 8,    max: 120 },
        { key: 'codecFontName',        prop: 'LCD.CodecFontName',       type: 'str',   def: 'Segoe UI', nonEmpty: true },
        { key: 'codecFontSize',        prop: 'LCD.CodecFontSize',       type: 'int',   def: 14,    min: 8,    max: 80 },
        { key: 'techFontName',         prop: 'LCD.TechFontName',        type: 'str',   def: 'Segoe UI', nonEmpty: true },
        { key: 'techFontSize',         prop: 'LCD.TechFontSize',        type: 'int',   def: 14,    min: 8,    max: 80 },
        { key: 'textRowFontName',      prop: 'LCD.TextRowFontName',     type: 'str',   def: 'Segoe UI', nonEmpty: true },
        { key: 'textRowFontSize',      prop: 'LCD.TextRowFontSize',     type: 'int',   def: 20,    min: 8,    max: 100 },
        { key: 'm1CodecFontSize',      prop: 'LCD.M1CodecFontSize',     type: 'int',   def: 0,     min: 0,    max: 80 },

        { key: 'playIconType',         prop: 'LCD.PlayIconType',        type: 'int',   def: 2,     min: 0,    max: 3 },
        { key: 'playIconBlink',        prop: 'LCD.PlayIconBlink',       type: 'bool',  def: false },

        { key: 'custBg',               prop: 'LCD.CustomBg',            type: 'color', def: GdiUtils.RGB(10, 15, 15),   resetAll: true },
        { key: 'custLcd',              prop: 'LCD.CustomLcd',           type: 'color', def: GdiUtils.RGB(0, 255, 200),  resetAll: true },
        { key: 'custBorder',           prop: 'LCD.CustomBorder',        type: 'color', def: GdiUtils.RGB(0, 255, 200),  resetAll: true },
        { key: 'useCustomBorder',      prop: 'LCD.UseCustomBorder',     type: 'bool',  def: false }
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
                if (!Number.isFinite(n)) return fallback;
                return GdiUtils.clamp(Math.round(n), f.min, f.max);
            }
            case 'color': {
                if (typeof raw === 'boolean') return fallback;
                if (typeof raw === 'string' && raw.trim() === '') return fallback;
                const n = Number(raw);
                if (!Number.isFinite(n)) return fallback;
                const u = n >>> 0;
                if (u === 0) return fallback;
                return ((u >>> 24) === 0 ? (0xFF000000 | u) : u) >>> 0;
            }
            case 'path': {
                const s = GdiUtils.sanitizePath(String(raw || ''));
                return f.fallbackToDef ? (s || fallback) : s;
            }
            default: {
                const s = String(raw ?? fallback);
                if (f.nonEmpty) return s.trim() || fallback;
                return s;
            }
        }
    }

    static sanitize(raw, fallback) {
        const base = fallback || this.defaults();
        const out = { ...base };
        if (!raw || typeof raw !== 'object') return out;
        for (const f of this.FIELDS) {
            if (Object.prototype.hasOwnProperty.call(raw, f.key)) {
                out[f.key] = this.coerce(f, raw[f.key], f.def);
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

window.MinWidth  = GdiUtils.scale(120);
window.MinHeight = GdiUtils.scale(36);

// ============================================================================================
// 2. FONT MANAGEMENT (LRU CACHED)
// ============================================================================================
class FontRegistry {
    #cache = new Map();
    #maxSize;

    constructor(maxSize = 200) {
        this.#maxSize = Math.max(32, Math.floor(maxSize));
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
            try { f = gdi.Font('Segoe UI', s, style); } 
            catch { f = null; } 
        }

        if (f) {
            this.#cache.set(key, f);
            if (this.#cache.size > this.#maxSize) {
                const oldest = this.#cache.keys().next().value;
                const evicted = this.#cache.get(oldest);
                if (evicted && typeof evicted.Dispose === 'function') {
                    try { evicted.Dispose(); } catch {}
                }
                this.#cache.delete(oldest);
            }
        }
        return f;
    }

    fitSize(gr, text, fontName, fontStyle, maxW, maxH, startSize, minSize = 12) {
        const minBound = Math.max(4, Math.round(minSize));
        const maxBound = Math.max(minBound, Math.round(startSize));
        if (maxW <= 0 || maxH <= 0) return minBound;

        const testText = text && text.trim().length > 0 ? text : '-88:88';
        const name = (typeof fontName === 'string' && fontName.trim().length > 0) ? fontName.trim() : 'Segoe UI';

        const fits = (f) => {
            if (!f) return false;
            const fw = GdiUtils.measureTextWidth(gr, testText, f, maxW + 1);
            const fh = Number.isFinite(f.Height) && f.Height > 0 ? f.Height : 0;
            return fw <= maxW && fh <= maxH;
        };

        const topFont = this.get(name, maxBound, fontStyle);
        if (topFont) {
            const topW = GdiUtils.measureTextWidth(gr, testText, topFont, 0);
            const topH = Number.isFinite(topFont.Height) && topFont.Height > 0 ? topFont.Height : 0;
            if (topW <= maxW && topH <= maxH) return maxBound;
            if (topW > 0 && topH > 0) {
                const est = Math.round(maxBound * Math.min(maxW / topW, maxH / topH));
                let low = Math.max(minBound, est - 4);
                let high = Math.min(maxBound - 1, est + 4);
                const lowFont = this.get(name, low, fontStyle);
                if (lowFont && !fits(lowFont)) {
                    high = low - 1;
                    low = minBound;
                }
                let best = minBound;
                while (low <= high) {
                    const mid = (low + high) >>> 1;
                    const f = this.get(name, mid, fontStyle);
                    if (fits(f)) {
                        best = mid;
                        low = mid + 1;
                    } else {
                        high = mid - 1;
                    }
                }
                return Math.max(minBound, best);
            }
        }
        return minBound;
    }

    truncateToFit(gr, text, font, maxW) {
        if (!text || !font) return '';
        if (GdiUtils.measureTextWidth(gr, text, font, 0) <= maxW) return text;
        let low = 0, high = text.length, best = 0;
        while (low <= high) {
            const mid = (low + high) >>> 1;
            const sub = `${text.slice(0, mid)}...`;
            if (GdiUtils.measureTextWidth(gr, sub, font, maxW + 1) <= maxW) {
                best = mid;
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        return best > 0 ? `${text.slice(0, best)}...` : '...';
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
// 3. PROCEDURAL 7-SEGMENT VECTOR ENGINE (ZERO-ALLOCATION DUAL-PATH)
// ============================================================================================
class SevenSegmentEngine {
    static MASKS = {
        '0': 0x3F, '1': 0x06, '2': 0x5B, '3': 0x4F, '4': 0x66,
        '5': 0x6D, '6': 0x7D, '7': 0x07, '8': 0x7F, '9': 0x6F,
        '-': 0x40, ' ': 0x00
    };

    static #flat = [];
    static #pts2D = [];

    static getMetrics(clockH) {
        const h = Math.max(8, Math.round(clockH));
        const w = Math.max(5, Math.round(h * 0.50));
        const colonW = Math.max(3, Math.round(w * 0.28));
        const charGap = Math.max(1, Math.round(w * 0.08));
        return { w, h, colonW, charGap };
    }

    static drawDigit(g, ch, x, y, w, h, color, italic = false) {
        const mask = SevenSegmentEngine.MASKS[ch] ?? 0;
        if (!mask) return;

        const t = Math.max(1, Math.min(Math.round(w * 0.22), Math.floor(h * 0.22)));
        const ht = Math.max(1, Math.round(t / 2));
        const gap = w <= 8 ? 0 : Math.max(1, Math.round(w * 0.035));
        const midY = Math.round(h / 2);
        const shear = italic ? Math.round(h * 0.08) : 0;

        const pt = (px, py) => {
            const sx = shear !== 0 ? (midY - py) * (shear / h) : 0;
            return [Math.round(x + px + sx), Math.round(y + py)];
        };

        const poly = (pts) => {
            const flat = SevenSegmentEngine.#flat;
            const pts2D = SevenSegmentEngine.#pts2D;
            flat.length = 0;
            pts2D.length = 0;
            for (let i = 0; i < pts.length; i++) {
                const p = pt(pts[i][0], pts[i][1]);
                flat.push(p[0], p[1]);
                pts2D.push(p);
            }
            try {
                g.FillPolygon(color, 0, flat);
            } catch {
                try { g.FillPolygon(color, 0, pts2D); } catch {}
            }
        };

        if (mask & (1 << 0)) poly([[gap, 0], [w - gap, 0], [w - gap - t, t], [gap + t, t]]);
        if (mask & (1 << 1)) poly([[w - t, gap + t], [w, gap], [w, midY - ht - gap], [w - ht, midY - gap], [w - t, midY - ht - gap]]);
        if (mask & (1 << 2)) poly([[w - t, midY + ht + gap], [w - ht, midY + gap], [w, midY + ht + gap], [w, h - gap], [w - t, h - t - gap]]);
        if (mask & (1 << 3)) poly([[gap + t, h - t], [w - gap - t, h - t], [w - gap, h], [gap, h]]);
        if (mask & (1 << 4)) poly([[0, midY + ht + gap], [ht, midY + gap], [t, midY + ht + gap], [t, h - t - gap], [0, h - gap]]);
        if (mask & (1 << 5)) poly([[0, gap], [t, gap + t], [t, midY - ht - gap], [ht, midY - gap], [0, midY - ht - gap]]);
        if (mask & (1 << 6)) poly([[gap + ht, midY], [gap + t, midY - ht], [w - gap - t, midY - ht], [w - gap - ht, midY], [w - gap - t, midY + ht], [gap + t, midY + ht]]);
    }

    static drawColon(g, x, y, w, h, color, italic = false) {
        const t = Math.max(1, Math.round(w * 0.42));
        const ht = Math.max(1, Math.round(t / 2));
        const midY = Math.round(h / 2);
        const shear = italic ? Math.round(h * 0.08) : 0;
        const cx = Math.round(w / 2);

        const pt = (px, py) => {
            const sx = shear !== 0 ? (midY - py) * (shear / h) : 0;
            return [Math.round(x + px + sx), Math.round(y + py)];
        };

        const dot = (cy) => {
            const p1 = pt(cx - ht, cy - ht), p2 = pt(cx + ht, cy - ht);
            const p3 = pt(cx + ht, cy + ht), p4 = pt(cx - ht, cy + ht);
            const flat = [p1[0], p1[1], p2[0], p2[1], p3[0], p3[1], p4[0], p4[1]];
            const pts2D = [p1, p2, p3, p4];
            try {
                g.FillPolygon(color, 0, flat);
            } catch {
                try { g.FillPolygon(color, 0, pts2D); } catch {}
            }
        };

        dot(Math.round(midY - h * 0.22));
        dot(Math.round(midY + h * 0.22));
    }
}

class DigitSpriteCache {
    #sprites = new Map();
    #ghostSprites = new Map();
    #key = '';
    #failedKey = '';
    #digitW = 0;
    #digitH = 0;
    #colonW = 0;
    #charGap = 0;
    #margin = 0;

    invalidate() {
        this.#failedKey = '';
        this.dispose();
    }

    dispose() {
        for (const spr of this.#sprites.values()) {
            if (spr?.rawBmp) { try { spr.rawBmp.Dispose(); } catch {} }
            if (spr?.bmp)    { try { spr.bmp.Dispose(); }    catch {} }
        }
        for (const spr of this.#ghostSprites.values()) {
            if (spr?.rawBmp) { try { spr.rawBmp.Dispose(); } catch {} }
            if (spr?.bmp)    { try { spr.bmp.Dispose(); }    catch {} }
        }
        this.#sprites.clear();
        this.#ghostSprites.clear();
        this.#key = '';
        this.#digitW = 0;
        this.#digitH = 0;
        this.#colonW = 0;
        this.#charGap = 0;
        this.#margin = 0;
    }

    build(gr, isInternal, font, themeColor, opClock, opGhost, showShadow, opShadow, showGlow, opGlow, clockSize, italic = false, config = null) {
        const crtOn    = Boolean(config?.crtMode && config?.crtGlow);
        const crtPhos  = crtOn ? (config.crtPhosphor | 0) : 0;
        const crtGlowP = crtOn ? GdiUtils.clamp(config.crtGlowLevel ?? 35, 0, 100) : 0;
        const gNorm    = crtGlowP / 100;
        const crtKey   = crtOn ? `${crtPhos}|${crtGlowP}` : '0';

        const fontId = isInternal ? 'InternalDigital' : (font?.Name || '');
        const key = `${fontId}|${clockSize}|${themeColor}|${opClock}|${opGhost}|${showShadow ? opShadow : 0}|${showGlow ? opGlow : 0}|${italic ? 1 : 0}|${crtKey}`;
        if (key === this.#key && this.#sprites.size > 0) return;
        if (key === this.#failedKey) return;

        this.dispose();
        this.#key = key;
        if (clockSize <= 0) return;

        const off   = showShadow ? Math.max(1, Math.round(clockSize / 16)) : 0;
        const rad   = showGlow ? Math.max(2, Math.round(clockSize / 16)) : 0;
        const ox2   = gNorm > 0 ? Math.max(2, GdiUtils.scale(2), Math.round(clockSize / 28)) : 0;
        const ox1   = gNorm > 0 ? Math.max(1, Math.round(ox2 * 0.5)) : 0;
        const shear = (isInternal && italic) ? Math.round(clockSize * 0.08) : 0;
        const margin = Math.max(rad, off, ox2) + Math.ceil(shear / 2) + 6;
        this.#margin = margin;

        const glowCol   = GdiUtils.setAlpha(themeColor, Math.floor(opGlow * 0.35));
        const shadowCol = GdiUtils.setAlpha(GdiUtils.RGB(0, 0, 0), opShadow);
        const mainCol   = GdiUtils.setAlpha(themeColor, opClock);
        const ghostCol  = GdiUtils.setAlpha(themeColor, opGhost);

        const drawCrtPass = (drawFn) => {
            if (gNorm <= 0 || opClock <= 0) return;
            const cs = gNorm * (opClock / 255);
            if (crtPhos === 0) {
                const wA = Math.round(28 * cs);
                const cA = Math.round(135 * cs);
                if (wA > 0) {
                    const softW = GdiUtils.RGBA(255, 255, 255, wA);
                    drawFn(softW, -ox2, 0);
                    drawFn(softW,  ox2, 0);
                    drawFn(softW, 0, -ox1);
                    drawFn(softW, 0,  ox1);
                }
                if (cA > 0) {
                    drawFn(GdiUtils.RGBA(255, 40, 75, cA),  -ox2, 0);
                    drawFn(GdiUtils.RGBA(35, 225, 255, cA),  ox2, 0);
                }
            } else {
                const outA = Math.round(40 * cs);
                const inA  = Math.round(90 * cs);
                if (outA > 0) {
                    const outerGlow = GdiUtils.setAlpha(themeColor, outA);
                    drawFn(outerGlow, -ox2, -ox1);
                    drawFn(outerGlow,  ox2, -ox1);
                    drawFn(outerGlow, -ox2,  ox1);
                    drawFn(outerGlow,  ox2,  ox1);
                }
                if (inA > 0) {
                    const innerGlow = GdiUtils.setAlpha(themeColor, inA);
                    drawFn(innerGlow, -ox1, 0);
                    drawFn(innerGlow,  ox1, 0);
                    drawFn(innerGlow, 0, -ox1);
                    drawFn(innerGlow, 0,  ox1);
                }
            }
        };

        const createRaw = (bmp) => {
            if (bmp && typeof bmp.CreateRawBitmap === 'function') {
                try { return bmp.CreateRawBitmap(); } catch {}
            }
            return null;
        };

        const glyphs = ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', ':', '-'];

        if (isInternal) {
            const m = SevenSegmentEngine.getMetrics(clockSize);
            this.#digitW = m.w;
            this.#digitH = m.h;
            this.#colonW = m.colonW;
            this.#charGap = m.charGap;

            for (const ch of glyphs) {
                const gw = (ch === ':') ? this.#colonW : this.#digitW;
                const gh = this.#digitH;
                const bmpW = gw + margin * 2;
                const bmpH = gh + margin * 2;

                let bmp = null, g = null, failed = false;
                try {
                    bmp = gdi.CreateImage(bmpW, bmpH);
                    if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create sprite bitmap');
                    g = bmp.GetGraphics();
                    if (!g) throw new Error('Unable to obtain sprite graphics');
                    g.SetSmoothingMode(2);

                    const renderGlyph = (col, ox, oy) => {
                        if (ch === ':') SevenSegmentEngine.drawColon(g, margin + ox, margin + oy, gw, gh, col, italic);
                        else SevenSegmentEngine.drawDigit(g, ch, margin + ox, margin + oy, gw, gh, col, italic);
                    };

                    if (showShadow && opShadow > 0) renderGlyph(shadowCol, off, off);
                    if (showGlow && opGlow > 0) {
                        renderGlyph(glowCol, -rad, 0);
                        renderGlyph(glowCol, rad, 0);
                        renderGlyph(glowCol, 0, -rad);
                        renderGlyph(glowCol, 0, rad);
                    }
                    drawCrtPass(renderGlyph);
                    renderGlyph(mainCol, 0, 0);
                } catch {
                    failed = true;
                } finally {
                    if (g && bmp) {
                        try { bmp.ReleaseGraphics(g); } catch { failed = true; }
                    }
                    g = null;
                }
                if (!failed && bmp) {
                    this.#sprites.set(ch, { bmp, rawBmp: createRaw(bmp), w: gw, h: gh, bmpW, bmpH, margin });
                    bmp = null;
                }
                if (bmp) { try { bmp.Dispose(); } catch {} }

                let gBmp = null, gg = null, gFailed = false;
                try {
                    gBmp = gdi.CreateImage(bmpW, bmpH);
                    if (!gBmp || gBmp.Width <= 0 || gBmp.Height <= 0) throw new Error('Unable to create ghost sprite bitmap');
                    gg = gBmp.GetGraphics();
                    if (!gg) throw new Error('Unable to obtain ghost sprite graphics');
                    gg.SetSmoothingMode(2);

                    if (ch === ':') {
                        SevenSegmentEngine.drawColon(gg, margin, margin, gw, gh, ghostCol, italic);
                    } else if (ch === '-') {
                        SevenSegmentEngine.drawDigit(gg, '-', margin, margin, gw, gh, ghostCol, italic);
                    } else {
                        SevenSegmentEngine.drawDigit(gg, '8', margin, margin, gw, gh, ghostCol, italic);
                    }
                } catch {
                    gFailed = true;
                } finally {
                    if (gg && gBmp) {
                        try { gBmp.ReleaseGraphics(gg); } catch { gFailed = true; }
                    }
                    gg = null;
                }
                if (!gFailed && gBmp) {
                    this.#ghostSprites.set(ch, { bmp: gBmp, rawBmp: createRaw(gBmp), w: gw, h: gh, bmpW, bmpH, margin });
                    gBmp = null;
                }
                if (gBmp) { try { gBmp.Dispose(); } catch {} }
            }
        } else {
            if (!font || !gr) return;
            const mRef = gr.MeasureString('8', font, 0, 0, 9999, 9999);
            this.#digitW = Math.max(1, Math.ceil(mRef.Width));
            this.#digitH = Math.max(1, Math.ceil(mRef.Height));
            this.#charGap = 0;

            for (const ch of glyphs) {
                const m = gr.MeasureString(ch, font, 0, 0, 9999, 9999);
                const w = Math.max(1, Math.ceil(m.Width));
                const h = Math.max(1, Math.ceil(m.Height));
                const bmpW = w + margin * 2;
                const bmpH = h + margin * 2;

                let bmp = null, g = null, failed = false;
                try {
                    bmp = gdi.CreateImage(bmpW, bmpH);
                    if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create sprite bitmap');
                    g = bmp.GetGraphics();
                    if (!g) throw new Error('Unable to obtain sprite graphics');
                    g.SetTextRenderingHint(4);

                    const renderChar = (col, ox, oy) => {
                        g.DrawString(ch, font, col, margin + ox, margin + oy, w + 2, h + 2);
                    };

                    if (showShadow && opShadow > 0) renderChar(shadowCol, off, off);
                    if (showGlow && opGlow > 0) {
                        renderChar(glowCol, -rad, 0);
                        renderChar(glowCol,  rad, 0);
                        renderChar(glowCol, 0, -rad);
                        renderChar(glowCol, 0,  rad);
                    }
                    drawCrtPass(renderChar);
                    renderChar(mainCol, 0, 0);
                } catch {
                    failed = true;
                } finally {
                    if (g && bmp) {
                        try { bmp.ReleaseGraphics(g); } catch { failed = true; }
                    }
                    g = null;
                }
                if (!failed && bmp) {
                    this.#sprites.set(ch, { bmp, rawBmp: createRaw(bmp), w, h, bmpW, bmpH, margin });
                    if (ch === ':') this.#colonW = w;
                    bmp = null;
                }
                if (bmp) { try { bmp.Dispose(); } catch {} }

                let gBmp = null, gg = null, gFailed = false;
                try {
                    gBmp = gdi.CreateImage(bmpW, bmpH);
                    if (!gBmp || gBmp.Width <= 0 || gBmp.Height <= 0) throw new Error('Unable to create ghost sprite bitmap');
                    gg = gBmp.GetGraphics();
                    if (!gg) throw new Error('Unable to obtain ghost sprite graphics');
                    gg.SetTextRenderingHint(4);
                    const ghostCh = (ch === ':' || ch === '-') ? ch : '8';
                    gg.DrawString(ghostCh, font, ghostCol, margin, margin, w + 2, h + 2);
                } catch {
                    gFailed = true;
                } finally {
                    if (gg && gBmp) {
                        try { gBmp.ReleaseGraphics(gg); } catch { gFailed = true; }
                    }
                    gg = null;
                }
                if (!gFailed && gBmp) {
                    this.#ghostSprites.set(ch, { bmp: gBmp, rawBmp: createRaw(gBmp), w, h, bmpW, bmpH, margin });
                    gBmp = null;
                }
                if (gBmp) { try { gBmp.Dispose(); } catch {} }
            }
        }

        const complete = glyphs.every(ch => this.#sprites.has(ch)) &&
                         glyphs.every(ch => this.#ghostSprites.has(ch));
        if (!complete) {
            this.dispose();
            this.#failedKey = key;
        } else {
            this.#failedKey = '';
        }
    }

    drawGhostString(gr, ghostStr, startX, startY) {
        const useAlpha = typeof gr.GdiAlphaBlend === 'function';
        let curX = startX;
        for (let i = 0; i < ghostStr.length; i++) {
            const ch = ghostStr[i];
            if (ch === ' ') {
                curX += this.#digitW + this.#charGap;
                continue;
            }
            const spr = (ch === ':' || ch === '-') ? this.#ghostSprites.get(ch) : this.#ghostSprites.get('8');
            if (spr) {
                const dx = curX - spr.margin;
                const dy = startY - spr.margin;
                if (useAlpha && spr.rawBmp) {
                    gr.GdiAlphaBlend(spr.rawBmp, dx, dy, spr.bmpW, spr.bmpH, 0, 0, spr.bmpW, spr.bmpH, 255);
                } else {
                    gr.DrawImage(spr.bmp, dx, dy, spr.bmpW, spr.bmpH, 0, 0, spr.bmpW, spr.bmpH);
                }
            }
            curX += (ch === ':' ? this.#colonW : this.#digitW) + this.#charGap;
        }
    }

    drawTimeString(gr, rawTime, startX, startY) {
        const useAlpha = typeof gr.GdiAlphaBlend === 'function';
        let curX = startX;
        for (let i = 0; i < rawTime.length; i++) {
            const ch = rawTime[i];
            if (ch === ' ') {
                curX += this.#digitW + this.#charGap;
                continue;
            }
            const spr = this.#sprites.get(ch);
            if (spr) {
                const dx = curX - spr.margin;
                const dy = startY - spr.margin;
                if (useAlpha && spr.rawBmp) {
                    gr.GdiAlphaBlend(spr.rawBmp, dx, dy, spr.bmpW, spr.bmpH, 0, 0, spr.bmpW, spr.bmpH, 255);
                } else {
                    gr.DrawImage(spr.bmp, dx, dy, spr.bmpW, spr.bmpH, 0, 0, spr.bmpW, spr.bmpH);
                }
            }
            curX += (ch === ':' ? this.#colonW : this.#digitW) + this.#charGap;
        }
    }

    getStringWidth(rawTime) {
        let total = 0;
        for (let i = 0; i < rawTime.length; i++) {
            const ch = rawTime[i];
            if (ch === ':') total += (this.#colonW || Math.round(this.#digitW * 0.28));
            else total += this.#digitW;
            if (i < rawTime.length - 1) total += this.#charGap;
        }
        return total;
    }

    get digitW()  { return this.#digitW; }
    get digitH()  { return this.#digitH; }
    get colonW()  { return this.#colonW; }
    get charGap() { return this.#charGap; }
}

// ============================================================================================
// 4. MODE 1 TEXT COMPOSITE ENGINE (PRE-BAKED COMPOSITE SURFACE)
// ============================================================================================
class Mode1TextCache {
    #bmp       = null;
    #rawBmp    = null;
    #key       = '';
    #failedKey = '';

    invalidate() {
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

    render(w, h, lo, config, themeColor, isPlaying, scaleFn) {
        const key = `${w}|${h}|${lo.padL}|${lo.padT}|${lo.dw}|${lo.dh}|${lo.iconW}|${config.textRowFontName}|${config.codecFontName}|${lo.truncatedTitle}|${lo.truncatedAlbum}|${lo.m1TitleSize}|${lo.m1AlbumSize}|${lo.m1TechSize}|${lo.contentPad}|${lo.bottomPad}|${config.m1TitleOffX}|${config.m1TitleOffY}|${config.m1CodecOffX}|${config.m1CodecOffY}|${themeColor}|${config.opClock}|${config.opTech}|${isPlaying ? 1 : 0}|${config.showM1Title}|${config.showM1Album}|${config.showM1Codec}|${config.showM1Tech}|${config.useThemeColorForTech}|${config.crtMode ? 1 : 0}|${config.crtGlow ? 1 : 0}|${config.crtGlowLevel ?? 35}|${config.crtPhosphor}`;
        if (key === this.#key && this.#bmp) return this.#bmp;
        if (key === this.#failedKey) return null;

        this.invalidate();
        this.#key = key;
        if (w <= 0 || h <= 0) return null;

        const NO_WRAP = 0x00001000 | 0x00000004 | 0x00004000;
        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create Mode1 text cache');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain Mode1 graphics');

            g.SetTextRenderingHint(4);

            const contentPad = lo.contentPad;
            const padL = lo.padL + contentPad;
            const padT = lo.padT + contentPad;
            const leftX = Math.max(lo.padL, padL + config.m1TitleOffX);
            const rightReserved = (config.playIconType > 0 && lo.iconW > 0) ? (lo.iconW + scaleFn(12)) : 0;
            const maxTextW = Math.max(10, (lo.padL + lo.dw) - leftX - contentPad - rightReserved);
            let curY = padT + config.m1TitleOffY;

            if (isPlaying) {
                if (config.showM1Title && lo.truncatedTitle && lo.m1TitleFont) {
                    const tH = lo.m1TitleFont.Height + scaleFn(1);
                    CrtOverlayEngine.drawText(g, lo.truncatedTitle, lo.m1TitleFont, GdiUtils.setAlpha(themeColor, config.opClock), leftX, curY, maxTextW, tH, config, true, NO_WRAP);
                    curY += tH + scaleFn(2);
                }

                if (config.showM1Album && lo.truncatedAlbum && lo.m1AlbumFont) {
                    const aH = lo.m1AlbumFont.Height + scaleFn(1);
                    g.DrawString(lo.truncatedAlbum, lo.m1AlbumFont, GdiUtils.setAlpha(themeColor, Math.floor(config.opClock * 0.75)), leftX, curY, maxTextW, aH, NO_WRAP);
                }

                if ((config.showM1Codec || config.showM1Tech) && lo.m1TechFont) {
                    let xPos = Math.max(lo.padL, padL + config.m1CodecOffX);
                    const yPos = lo.padT + lo.dh - (lo.m1TechSize + 8) - lo.bottomPad + config.m1CodecOffY;
                    const sep = Math.max(4, Math.round(lo.m1TechSize * 0.35));
                    const wPad = scaleFn(4);

                    for (const part of lo.m1TechParts) {
                        const col = config.useThemeColorForTech ? themeColor : part.baseCol;
                        g.DrawString(part.text, lo.m1TechFont, GdiUtils.setAlpha(col, config.opTech), xPos, yPos, part.w + wPad, lo.dh, NO_WRAP);
                        xPos += part.w + sep;
                    }
                }
            } else {
                const standbyFont = lo.m1TitleFont || lo.m1AlbumFont;
                if (standbyFont) {
                    CrtOverlayEngine.drawText(g, 'STANDBY', standbyFont, GdiUtils.setAlpha(themeColor, Math.floor(config.opClock * 0.35)), leftX, curY, maxTextW, lo.dh, config, true, NO_WRAP);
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
            this.#bmp = bmp;
            this.#failedKey = '';
            bmp = null;
            if (typeof this.#bmp.CreateRawBitmap === 'function') {
                try { this.#rawBmp = this.#bmp.CreateRawBitmap(); } catch { this.#rawBmp = null; }
            }
            return this.#bmp;
        }

        this.#failedKey = key;
        if (bmp) {
            try { bmp.Dispose(); } catch {}
        }
        return null;
    }

    draw(gr, w, h) {
        if (!this.#bmp || w <= 0 || h <= 0) return;
        try {
            if (this.#rawBmp && typeof gr.GdiAlphaBlend === 'function') {
                gr.GdiAlphaBlend(this.#rawBmp, 0, 0, w, h, 0, 0, w, h, 255);
            } else {
                gr.DrawImage(this.#bmp, 0, 0, w, h, 0, 0, this.#bmp.Width, this.#bmp.Height);
            }
        } catch {}
    }

    dispose() {
        this.invalidate();
    }
}

// ============================================================================================
// 5. OVERLAY & LCD BACKPLATE ENGINE
// ============================================================================================
class LcdBackplateEngine {
    #staticBmp     = null;
    #staticRawBmp  = null;
    #staticOpaque  = true;
    #overlayBmp    = null;
    #overlayRawBmp = null;
    #frameBmp      = null;
    #frameRawBmp   = null;
    #staticDirty   = true;
    #overlayDirty  = true;
    #frameDirty    = true;
    #staticFailed  = false;
    #overlayFailed = false;
    #frameFailed   = false;
    #cachedW       = 0;
    #cachedH       = 0;

    static #disposeBmp(bmp) {
        if (bmp) {
            try { bmp.Dispose(); } catch {}
        }
        return null;
    }

    invalidate() {
        this.#staticDirty   = true;
        this.#overlayDirty  = true;
        this.#frameDirty    = true;
        this.#staticFailed  = false;
        this.#overlayFailed = false;
        this.#frameFailed   = false;
    }

    invalidateOverlay() {
        this.#overlayDirty  = true;
        this.#frameDirty    = true;
        this.#overlayFailed = false;
        this.#frameFailed   = false;
        this.#overlayRawBmp = LcdBackplateEngine.#disposeBmp(this.#overlayRawBmp);
        this.#overlayBmp    = LcdBackplateEngine.#disposeBmp(this.#overlayBmp);
        this.#frameRawBmp   = LcdBackplateEngine.#disposeBmp(this.#frameRawBmp);
        this.#frameBmp      = LcdBackplateEngine.#disposeBmp(this.#frameBmp);
    }

    invalidateFrame() {
        this.#frameDirty  = true;
        this.#frameFailed = false;
        this.#frameRawBmp = LcdBackplateEngine.#disposeBmp(this.#frameRawBmp);
        this.#frameBmp    = LcdBackplateEngine.#disposeBmp(this.#frameBmp);
    }

    needsOverlayRebuild(w, h) {
        return (!this.#overlayFailed && (this.#overlayDirty || this.#cachedW !== w || this.#cachedH !== h));
    }

    needsFrameRebuild(w, h) {
        return (!this.#frameFailed && (this.#frameDirty || this.#cachedW !== w || this.#cachedH !== h));
    }

    renderStatic(w, h, bgColor, opBG) {
        this.#staticOpaque = (opBG >= 255);
        if (w <= 0 || h <= 0) {
            this.#staticRawBmp = LcdBackplateEngine.#disposeBmp(this.#staticRawBmp);
            this.#staticBmp    = LcdBackplateEngine.#disposeBmp(this.#staticBmp);
            this.#staticDirty  = false;
            this.#staticFailed = false;
            return false;
        }
        if (this.#staticFailed) return false;

        let bmp = null, g = null, failed = false, rendered = false;
        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create backplate bitmap');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain backplate graphics');

            g.FillSolidRect(0, 0, w, h, GdiUtils.setAlpha(bgColor, opBG));
        } catch {
            failed = true;
        } finally {
            if (g && bmp) {
                try { bmp.ReleaseGraphics(g); } catch { failed = true; }
            }
            g = null;
        }

        if (!failed && bmp) {
            this.#staticRawBmp = LcdBackplateEngine.#disposeBmp(this.#staticRawBmp);
            this.#staticBmp    = LcdBackplateEngine.#disposeBmp(this.#staticBmp);
            this.#staticBmp    = bmp;
            bmp = null;
            if (typeof this.#staticBmp.CreateRawBitmap === 'function') {
                try { this.#staticRawBmp = this.#staticBmp.CreateRawBitmap(); } catch { this.#staticRawBmp = null; }
            }
            this.#staticDirty  = false;
            this.#staticFailed = false;
            rendered = true;
        } else {
            this.#staticFailed = true;
        }

        if (bmp) {
            try { bmp.Dispose(); } catch {}
        }
        return rendered;
    }

    drawStatic(gr, w, h, fallbackBg = 0xFF000000) {
        if (w <= 0 || h <= 0) return;
        if (!this.#staticBmp) {
            gr.FillSolidRect(0, 0, w, h, fallbackBg);
            return;
        }
        try {
            if (!window.IsTransparent && this.#staticOpaque && this.#staticRawBmp && typeof gr.GdiDrawBitmap === 'function') {
                gr.GdiDrawBitmap(this.#staticRawBmp, 0, 0, w, h, 0, 0, w, h);
            } else if (this.#staticRawBmp && typeof gr.GdiAlphaBlend === 'function') {
                gr.GdiAlphaBlend(this.#staticRawBmp, 0, 0, w, h, 0, 0, w, h, 255);
            } else {
                gr.DrawImage(this.#staticBmp, 0, 0, w, h, 0, 0, this.#staticBmp.Width, this.#staticBmp.Height);
            }
        } catch {}
    }

    renderOverlay(w, h, config, lcdColor, dpiScale = 1) {
        this.#cachedW = w;
        this.#cachedH = h;

        const hasPhosphor   = config.showPhosphor && config.opPhosphor > 0 && !config.overlayAllOff;
        const hasScanlines  = config.showScanlines && config.opScanlines > 0 && !config.overlayAllOff;
        const hasReflection = config.useReflection && config.opReflection > 0 && !config.overlayAllOff;

        if (w <= 0 || h <= 0 || (!hasPhosphor && !hasScanlines && !hasReflection)) {
            this.#overlayRawBmp = LcdBackplateEngine.#disposeBmp(this.#overlayRawBmp);
            this.#overlayBmp    = LcdBackplateEngine.#disposeBmp(this.#overlayBmp);
            this.#overlayDirty  = false;
            this.#overlayFailed = false;
            return;
        }
        if (this.#overlayFailed) return;

        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create overlay bitmap');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain overlay graphics');

            if (hasPhosphor) {
                const blended = GdiUtils.blendColours(lcdColor, GdiUtils.RGB(255, 255, 255), 0.25);
                const a = Math.floor(config.opPhosphor * 0.3);
                if (a > 0) g.FillSolidRect(0, 0, w, h, GdiUtils.setAlpha(blended, a));
            }

            if (hasScanlines) {
                const col = GdiUtils.setAlpha(GdiUtils.RGB(0, 0, 0), config.opScanlines);
                const lineH = Math.max(1, Math.round(1 * dpiScale));
                const stepH = Math.max(2, Math.round(3 * dpiScale));
                for (let y = 0; y < h; y += stepH) {
                    g.FillSolidRect(0, y, w, lineH, col);
                }
            }

            if (hasReflection) {
                const reflH = Math.floor(h * 0.45);
                if (reflH > 0) {
                    let reflStrip = null, rg = null, stripFailed = false;
                    try {
                        reflStrip = gdi.CreateImage(8, reflH);
                        if (!reflStrip || reflStrip.Width <= 0 || reflStrip.Height <= 0) throw new Error('Unable to create reflection strip');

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
                            try {
                                g.DrawImage(reflStrip, 0, 0, w, reflH, 2, 0, 4, reflH);
                            } finally {
                                try { g.SetInterpolationMode(0); } catch {}
                            }
                        }
                    } finally {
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
                try { bmp.ReleaseGraphics(g); } catch { failed = true; }
            }
            g = null;
        }

        if (!failed && bmp) {
            this.#overlayRawBmp = LcdBackplateEngine.#disposeBmp(this.#overlayRawBmp);
            this.#overlayBmp    = LcdBackplateEngine.#disposeBmp(this.#overlayBmp);
            this.#overlayBmp    = bmp;
            bmp = null;
            if (typeof this.#overlayBmp.CreateRawBitmap === 'function') {
                try { this.#overlayRawBmp = this.#overlayBmp.CreateRawBitmap(); } catch { this.#overlayRawBmp = null; }
            }
            this.#overlayDirty  = false;
            this.#overlayFailed = false;
        } else {
            this.#overlayFailed = true;
        }

        if (bmp) {
            try { bmp.Dispose(); } catch {}
        }
    }

    renderFrame(w, h, config, borderColor, bezelBmp, dpiScale) {
        this.#cachedW = w;
        this.#cachedH = h;

        const hasBorder = config.borderMode > 0 && config.opBorder > 0;
        let hasBezel = false;
        if (config.bezelEnabled && bezelBmp) {
            try {
                hasBezel = bezelBmp.Width > 0 && bezelBmp.Height > 0;
            } catch {
                hasBezel = false;
            }
        }

        if (w <= 0 || h <= 0 || (!hasBorder && !hasBezel)) {
            this.#frameRawBmp = LcdBackplateEngine.#disposeBmp(this.#frameRawBmp);
            this.#frameBmp    = LcdBackplateEngine.#disposeBmp(this.#frameBmp);
            this.#frameDirty  = false;
            this.#frameFailed = false;
            return;
        }
        if (this.#frameFailed) return;

        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create frame bitmap');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain frame graphics');

            if (hasBorder) {
                const b = Math.min(Math.round(config.borderMode * dpiScale), Math.floor(Math.min(w, h) / 2));
                if (b > 0 && w > b && h > b) {
                    g.DrawRect(b / 2, b / 2, w - b, h - b, b, GdiUtils.setAlpha(borderColor, config.opBorder));
                }
            }

            if (hasBezel) {
                try {
                    g.SetInterpolationMode(7);
                    g.DrawImage(bezelBmp, 0, 0, w, h, 0, 0, bezelBmp.Width, bezelBmp.Height);
                } catch {
                    failed = true;
                } finally {
                    try { g.SetInterpolationMode(0); } catch {}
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
            this.#frameRawBmp = LcdBackplateEngine.#disposeBmp(this.#frameRawBmp);
            this.#frameBmp    = LcdBackplateEngine.#disposeBmp(this.#frameBmp);
            this.#frameBmp    = bmp;
            bmp = null;
            if (typeof this.#frameBmp.CreateRawBitmap === 'function') {
                try { this.#frameRawBmp = this.#frameBmp.CreateRawBitmap(); } catch { this.#frameRawBmp = null; }
            }
            this.#frameDirty  = false;
            this.#frameFailed = false;
        } else {
            this.#frameFailed = true;
        }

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

    get staticBmp()      { return this.#staticBmp; }
    get overlayBmp()     { return this.#overlayBmp; }
    get isStaticDirty()  { return this.#staticDirty; }
    get isStaticFailed() { return this.#staticFailed; }
    get isOverlayDirty() { return this.#overlayDirty; }

    dispose() {
        this.#staticRawBmp  = LcdBackplateEngine.#disposeBmp(this.#staticRawBmp);
        this.#staticBmp     = LcdBackplateEngine.#disposeBmp(this.#staticBmp);
        this.#overlayRawBmp = LcdBackplateEngine.#disposeBmp(this.#overlayRawBmp);
        this.#overlayBmp    = LcdBackplateEngine.#disposeBmp(this.#overlayBmp);
        this.#frameRawBmp   = LcdBackplateEngine.#disposeBmp(this.#frameRawBmp);
        this.#frameBmp      = LcdBackplateEngine.#disposeBmp(this.#frameBmp);
        this.#staticDirty   = true;
        this.#overlayDirty  = true;
        this.#frameDirty    = true;
        this.#staticFailed  = false;
        this.#overlayFailed = false;
        this.#frameFailed   = false;
        this.#cachedW = 0;
        this.#cachedH = 0;
    }
}

// ============================================================================================
// 6. CRT OVERLAY & PROCEDURAL BEZEL ENGINES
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
        const b     = GdiUtils.scale(config.borderMode || 0);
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

// ============================================================================================
// 7. MAIN CONTROLLER & STATE MANAGEMENT
// ============================================================================================
class LcdTimerController {
    static LIFECYCLE = { BOOT: 0, INIT: 1, LIVE: 2, SHUTDOWN: 3 };

    static DIRTY = {
        NONE:      0,
        BACKPLATE: 1 << 0,
        OVERLAY:   1 << 1,
        DIGITS:    1 << 2,
        MODE1:     1 << 3,
        LAYOUT:    1 << 4,
        ALL:       ~0
    };

    static THEMES = [
        { name: 'Classic Green',  bg: GdiUtils.RGB(5, 12, 5),      lcd: GdiUtils.RGB(30, 180, 30) },
        { name: 'Retro Amber',    bg: GdiUtils.RGB(15, 8, 0),      lcd: GdiUtils.RGB(190, 110, 0) },
        { name: 'Cyber Blue',     bg: GdiUtils.RGB(0, 5, 15),      lcd: GdiUtils.RGB(0, 130, 200) },
        { name: 'Cool Blue',      bg: GdiUtils.RGB(8, 12, 12),     lcd: GdiUtils.RGB(100, 180, 215) },
        { name: 'Deep Red',       bg: GdiUtils.RGB(10, 0, 0),      lcd: GdiUtils.RGB(170, 15, 15) },
        { name: 'Steel Grey',     bg: GdiUtils.RGB(20, 20, 20),    lcd: GdiUtils.RGB(160, 160, 160) },
        { name: 'Night Purple',   bg: GdiUtils.RGB(8, 0, 12),      lcd: GdiUtils.RGB(120, 60, 180) },
        { name: 'Dim White',      bg: GdiUtils.RGB(180, 180, 180), lcd: GdiUtils.RGB(30, 30, 30) },
        { name: 'Pioneer Amber',  bg: GdiUtils.RGB(20, 12, 5),     lcd: GdiUtils.RGB(255, 178, 45) },
        { name: 'Technics Green', bg: GdiUtils.RGB(5, 17, 9),      lcd: GdiUtils.RGB(80, 248, 128) },
        { name: 'Sony ES Blue',   bg: GdiUtils.RGB(4, 11, 20),     lcd: GdiUtils.RGB(68, 180, 255) },
        { name: 'Yamaha Ice',     bg: GdiUtils.RGB(8, 17, 19),     lcd: GdiUtils.RGB(96, 242, 234) },
        { name: 'Kenwood Red',    bg: GdiUtils.RGB(22, 5, 5),      lcd: GdiUtils.RGB(255, 79, 57) },
        { name: 'Sansui Lime',    bg: GdiUtils.RGB(13, 18, 4),     lcd: GdiUtils.RGB(196, 244, 52) },
        { name: 'Marantz Blue',   bg: GdiUtils.RGB(5, 9, 17),      lcd: GdiUtils.RGB(88, 126, 255) },
        { name: 'Akai Orange',    bg: GdiUtils.RGB(24, 10, 3),     lcd: GdiUtils.RGB(255, 130, 28) },
        { name: 'Sharp Aqua',     bg: GdiUtils.RGB(2, 19, 20),     lcd: GdiUtils.RGB(20, 239, 229) },
        { name: 'Aiwa VFD',       bg: GdiUtils.RGB(2, 16, 15),     lcd: GdiUtils.RGB(52, 222, 183) },
        { name: 'Nakamichi Gold', bg: GdiUtils.RGB(21, 15, 5),     lcd: GdiUtils.RGB(247, 193, 67) },
        { name: 'JVC Violet',     bg: GdiUtils.RGB(16, 6, 22),     lcd: GdiUtils.RGB(210, 102, 255) }
    ];

    static COLORS = {
        TN_CYAN:   GdiUtils.RGB(125, 207, 255),
        TN_PINK:   GdiUtils.RGB(247, 118, 142),
        TN_YELLOW: GdiUtils.RGB(224, 175, 104),
        TN_GREEN:  GdiUtils.RGB(158, 206, 106),
        TN_ORANGE: GdiUtils.RGB(255, 158, 100)
    };

    static ICON_FONTS = ['', 'Guifx2 v2 16', 'FontAwesome', 'Segoe MDL2 Assets'];
    static ICON_CHARS = {
        'Guifx2 v2 16':      { play: '1', pause: '2' },
        'FontAwesome':        { play: '\uF04B', pause: '\uF04C' },
        'Segoe MDL2 Assets': { play: '\uE768', pause: '\uE769' }
    };

    static BEZEL_EXTS = ['.png', '.jpg', '.jpeg', '.bmp', '.gif', '.webp'];
    static DEFAULTS = SettingsSchema.defaults();

    #lifecycle  = LcdTimerController.LIFECYCLE.BOOT;
    #dpiScale   = GdiUtils.dpiScale;
    #dirtyFlags = LcdTimerController.DIRTY.ALL;
    #wasHidden  = false;
    #lastSizeW  = 0;
    #lastSizeH  = 0;

    #fonts        = new FontRegistry(200);
    #backplate    = new LcdBackplateEngine();
    #crtEngine    = new CrtOverlayEngine();
    #procBezel    = new ProceduralBezelEngine();
    #digitSprites = new DigitSpriteCache();
    #mode1Cache   = new Mode1TextCache();

    #initTimer          = null;
    #repaintTimer       = null;
    #blinkTimer         = null;
    #saveTimeout        = null;
    #bezelNotifyTimeout = null;
    #clickTimer         = null;

    #bezelBmp           = null;
    #profileBase        = '';
    #cachedBezelImages  = null;
    #cachedBezelFolder  = null;
    #bezelNotifyText    = '';
    #lastTimeStr        = '';
    #lastGhostTemplate  = '88:88';
    #btnFlash           = true;
    #codecFlash         = true;
    #displayOff         = false;
    #lastDblClkTime     = 0;
    #positionAdjustMode = null;
    #opacityTarget      = null;

    #compoundTf = fb.TitleFormat('%codec%\x01%title%\x01%artist%\x01%album%\x01%bitrate%\x01%samplerate%\x01%__bitspersample%\x01%channels%');

    #trackInfo = {
        codec: '', title: '', artist: '', album: '', bitrate: '', samplerate: '', bits: '', channels: ''
    };

    #layout = {
        clockSize: 48, codecSize: 14, techSize: 14, codecW: 0,
        clockFont: null, codecFont: null, techFont: null,
        m1TitleFont: null, m1AlbumFont: null, m1TechFont: null, iconFont: null,
        m1TitleSize: 20, m1AlbumSize: 14, m1TechSize: 12,
        truncatedTitle: '', truncatedAlbum: '',
        bottomY: 0, bottomH: 0,
        padL: 0, padR: 0, padT: 0, padB: 0, dw: 0, dh: 0,
        contentPad: 0, bottomPad: 2,
        ghostW: 0, ghostH: 0, ghostStr: '',
        m0TechParts: [], m1TechParts: [],
        iconW: 0, iconH: 0
    };

    config = { ...LcdTimerController.DEFAULTS };

    constructor() {
        this.#dpiScale = GdiUtils.dpiScale;

        let p = fb.ProfilePath || '';
        if (p && !p.endsWith('\\') && !p.endsWith('/')) p += '\\';
        this.#profileBase = p;

        this.#loadProperties();
    }

    scale(size) {
        return Math.round(size * this.#dpiScale);
    }

    isLive() {
        return this.#lifecycle === LcdTimerController.LIFECYCLE.LIVE;
    }

    init() {
        this.#lifecycle = LcdTimerController.LIFECYCLE.INIT;
        this.loadBezel(false);
        this.updateInfo();
        this.#lifecycle = LcdTimerController.LIFECYCLE.LIVE;

        this.#initTimer = window.SetTimeout(() => {
            this.#initTimer = null;
            if (!this.isLive()) return;
            if (fb.IsPlaying || fb.IsPaused) {
                this.startTimers();
                this.refreshClock(true, false);
            }
            this.requestRepaint();
        }, 0);

        this.requestRepaint();
    }

    requestRepaint() {
        if (this.#repaintTimer || this.#lifecycle !== LcdTimerController.LIFECYCLE.LIVE ||
            !window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
        this.#repaintTimer = window.SetTimeout(() => {
            this.#repaintTimer = null;
            if (this.#lifecycle === LcdTimerController.LIFECYCLE.LIVE &&
                window.IsVisible && window.Width > 0 && window.Height > 0) {
                window.Repaint();
            }
        }, 0);
    }

    static sanitizeConfig(raw, fallback = LcdTimerController.DEFAULTS) {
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

    #stripBezelExt(name) {
        const s = String(name || '');
        const low = s.toLowerCase();
        for (const ext of LcdTimerController.BEZEL_EXTS) {
            if (low.endsWith(ext)) return s.slice(0, -ext.length);
        }
        return s;
    }

    #loadProperties() {
        this.config = SettingsSchema.loadProperties(LcdTimerController.DEFAULTS);
        if (!this.config.bezelFolder) {
            this.config.bezelFolder = LcdTimerController.DEFAULTS.bezelFolder;
        }
    }

    saveAll() {
        SettingsSchema.saveProperties(this.config);
    }

    requestSave() {
        if (this.#saveTimeout) {
            window.ClearTimeout(this.#saveTimeout);
            this.#saveTimeout = null;
        }
        if (this.#lifecycle === LcdTimerController.LIFECYCLE.SHUTDOWN) return;

        this.#saveTimeout = window.SetTimeout(() => {
            this.#saveTimeout = null;
            if (this.#lifecycle === LcdTimerController.LIFECYCLE.SHUTDOWN) return;
            this.saveAll();
        }, 500);
    }

    getActiveColors() {
        const crtPal = CrtOverlayEngine.getPhosphor(this.config);
        if (crtPal) return { bg: crtPal.bg, lcd: crtPal.text };
        if (this.config.themeIdx >= LcdTimerController.THEMES.length) {
            return { bg: this.config.custBg, lcd: this.config.custLcd };
        }
        return LcdTimerController.THEMES[this.config.themeIdx];
    }

    getBorderColor() {
        return this.config.useCustomBorder ? this.config.custBorder : this.getActiveColors().lcd;
    }

    #showToast(text) {
        this.#bezelNotifyText = text;
        if (this.#bezelNotifyTimeout) window.ClearTimeout(this.#bezelNotifyTimeout);
        this.#bezelNotifyTimeout = window.SetTimeout(() => {
            this.#bezelNotifyText = '';
            this.#bezelNotifyTimeout = null;
            if (this.isLive()) this.requestRepaint();
        }, 1500);
        this.requestRepaint();
    }

    #resolveProcBezelAccent() {
        if (this.config.procBezelAccentSync) {
            return this.getActiveColors().lcd;
        }
        return this.config.procBezelColor;
    }

    resolveBezelPath(name) {
        if (typeof name !== 'string' || !name) return null;
        const folder = this.resolveProfileFolder(this.config.bezelFolder);
        if (!folder) return null;
        const cachedList = this.getBezelImages(false);
        const lower = name.toLowerCase();

        for (let i = 0; i < cachedList.length; i++) {
            const fullPath = cachedList[i];
            const fileName = GdiUtils.basename(fullPath);
            const baseName = this.#stripBezelExt(fileName);
            if (fileName.toLowerCase() === lower || baseName.toLowerCase() === lower) {
                return fullPath;
            }
        }

        const base = folder.endsWith('\\') ? folder : `${folder}\\`;
        for (const ext of LcdTimerController.BEZEL_EXTS) {
            if (lower.endsWith(ext) && utils.IsFile(`${base}${name}`)) return `${base}${name}`;
        }
        for (const ext of LcdTimerController.BEZEL_EXTS) {
            const p = `${base}${name}${ext}`;
            if (utils.IsFile(p)) return p;
        }
        return null;
    }

    loadBezel(showMissingToast = false) {
        if (this.#bezelBmp) {
            try { this.#bezelBmp.Dispose(); } catch {}
            this.#bezelBmp = null;
        }

        if (!this.config.bezelEnabled || !this.config.bezelFile) {
            this.#backplate.invalidateFrame();
            return;
        }

        const target = this.resolveBezelPath(this.config.bezelFile);
        if (target) {
            try {
                const bmp = gdi.Image(target);
                if (bmp && bmp.Width > 0 && bmp.Height > 0) {
                    this.#bezelBmp = bmp;
                } else if (bmp) {
                    try { bmp.Dispose(); } catch {}
                }
            } catch {
                this.#bezelBmp = null;
            }
        }

        this.#backplate.invalidateFrame();
        if (!this.#bezelBmp && showMissingToast) {
            this.#showToast(`Bezel not found: ${this.config.bezelFile}`);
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
                return LcdTimerController.BEZEL_EXTS.includes(ext);
            }).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
            return this.#cachedBezelImages;
        } catch {
            this.#cachedBezelImages = [];
            return this.#cachedBezelImages;
        }
    }

    listBezelNames(forceReload = false) {
        return this.getBezelImages(forceReload).map(p => this.#stripBezelExt(GdiUtils.basename(p)));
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

        this.loadBezel(true);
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
        this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
        this.#mode1Cache.invalidate();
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
        this.applyCrtChange({
            layoutChanged:  (this.config.crtBezel | 0) >= 2,
            paletteChanged: (this.config.crtPhosphor | 0) > 0,
            glowChanged:    Boolean(this.config.crtGlow),
            repaint:        false
        });
        this.#showToast(`CRT Mode: ${this.config.crtMode ? 'ON' : 'OFF'}`);
    }

    applyCrtChange({ layoutChanged = false, paletteChanged = false, glowChanged = false, repaint = true } = {}) {
        this.#crtEngine.invalidate();
        this.#backplate.invalidateOverlay();
        this.#dirtyFlags |= LcdTimerController.DIRTY.OVERLAY;

        if (paletteChanged) {
            this.#backplate.invalidate();
            this.#digitSprites.invalidate();
            this.#mode1Cache.invalidate();
            if (this.config.procBezelAccentSync) this.#procBezel.invalidate();
            this.#dirtyFlags |= (LcdTimerController.DIRTY.BACKPLATE | LcdTimerController.DIRTY.DIGITS | LcdTimerController.DIRTY.MODE1);
        } else if (glowChanged) {
            this.#digitSprites.invalidate();
            this.#mode1Cache.invalidate();
            this.#dirtyFlags |= (LcdTimerController.DIRTY.DIGITS | LcdTimerController.DIRTY.MODE1);
        }

        if (layoutChanged) {
            this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
            this.#mode1Cache.invalidate();
        }

        if (repaint) this.requestRepaint();
    }

    setThemeByName(name, broadcast = false) {
        if (!name || typeof name !== 'string') return;
        const idx = LcdTimerController.THEMES.findIndex(t => t.name.toLowerCase() === name.toLowerCase());
        if (idx === -1) return;

        const changed = (idx !== this.config.themeIdx);
        if (changed) {
            this.config.themeIdx = idx;
            this.#dirtyFlags = LcdTimerController.DIRTY.ALL;
            this.#backplate.invalidate();
            this.#digitSprites.invalidate();
            this.#mode1Cache.invalidate();
            if (this.config.procBezelAccentSync) this.#procBezel.invalidate();
            this.saveAll();
            this.requestRepaint();
        }
        if (broadcast && this.config.syncTheme) {
            try { window.NotifyOthers('LcdThemeSync', LcdTimerController.THEMES[idx].name); } catch {}
        }
    }

    getGhostTemplate(maxH, remaining, currentMinutes = 0) {
        if (maxH >= 10) return remaining ? '-88:88:88' : ' 88:88:88';
        if (maxH > 0)   return remaining ? '-8:88:88'  : ' 8:88:88';
        if (remaining && currentMinutes >= 10) return '-88:88';
        return '88:88';
    }

    updateLayout(gr, w, h) {
        const lo = this.#layout;
        const b = this.config.borderMode > 0 ? this.scale(this.config.borderMode) : 0;
        const crtInset = CrtOverlayEngine.getBezelInset(this.config);
        const procInsets = ProceduralBezelEngine.getInsets(this.config);
        const useOuterBezel = (this.config.procBezelMode > 0 || crtInset > 0);
        const bezelOffL = (useOuterBezel ? b : 0) + crtInset + procInsets.left;
        const bezelOffR = (useOuterBezel ? b : 0) + crtInset + procInsets.right;
        const bezelOffT = (useOuterBezel ? b : 0) + crtInset + procInsets.top;
        const bezelOffB = (useOuterBezel ? b : 0) + crtInset + procInsets.bottom;

        const requestedPadL = this.scale(GdiUtils.clamp(this.config.padLeft,   0, 100));
        const requestedPadR = this.scale(GdiUtils.clamp(this.config.padRight,  0, 100));
        const requestedPadT = this.scale(GdiUtils.clamp(this.config.padTop,    0, 100));
        const requestedPadB = this.scale(GdiUtils.clamp(this.config.padBottom, 0, 100));

        const availablePadW = Math.max(0, w - bezelOffL - bezelOffR - 10);
        const availablePadH = Math.max(0, h - bezelOffT - bezelOffB - 10);
        const totalPadW = requestedPadL + requestedPadR;
        const totalPadH = requestedPadT + requestedPadB;
        const scaleW = totalPadW > availablePadW && totalPadW > 0 ? availablePadW / totalPadW : 1;
        const scaleH = totalPadH > availablePadH && totalPadH > 0 ? availablePadH / totalPadH : 1;

        lo.padL = Math.round(requestedPadL * scaleW) + bezelOffL;
        lo.padR = Math.round(requestedPadR * scaleW) + bezelOffR;
        lo.padT = Math.round(requestedPadT * scaleH) + bezelOffT;
        lo.padB = Math.round(requestedPadB * scaleH) + bezelOffB;
        lo.dw = Math.max(10, w - lo.padL - lo.padR);
        lo.dh = Math.max(10, h - lo.padT - lo.padB);

        const innerBorderPad = (!useOuterBezel && b > 0) ? (Math.ceil(b / 2) + 4) : 0;
        const pad = this.scale(15) + innerBorderPad;
        const bottomPad = useOuterBezel ? 2 : Math.max(2, b);
        lo.contentPad = pad;
        lo.bottomPad  = bottomPad;

        const availW = Math.max(10, lo.dw - pad * 2);
        const minM1TextSize = Math.max(8, this.scale(9));

        const isInternal = (this.config.clockFontName === 'Digital');
        const clockStyle = this.config.italicSlant ? 3 : 1;

        if (this.config.displayMode === 0) {
            const rawLength = Number(fb.PlaybackLength);
            const rawTime   = Number(fb.PlaybackTime);
            const playbackLength = Number.isFinite(rawLength) ? Math.max(0, rawLength) : 0;
            const playbackTime   = Number.isFinite(rawTime)   ? Math.max(0, rawTime)   : 0;
            const maxLen = Math.max(playbackLength, playbackTime);
            const maxH = Math.floor(maxLen / 3600);
            const dispSec = this.config.modeRemaining
                ? Math.ceil(Math.max(0, playbackLength - playbackTime))
                : Math.floor(playbackTime);
            const curM = Math.floor((dispSec % 3600) / 60);
            const maxSampleTime = maxH >= 10 ? '-88:88:88' : (maxH > 0 ? '-8:88:88' : '-88:88');

            if (this.config.autoFontSize) {
                const targetH = Math.floor(lo.dh * 0.46);

                if (isInternal) {
                    const colons = (maxH > 0) ? 2 : 1;
                    const digits = maxSampleTime.length - colons;
                    const estW = digits * (targetH * 0.50 + targetH * 0.50 * 0.08) + colons * (targetH * 0.50 * 0.28 + targetH * 0.50 * 0.08);

                    if (estW > availW) {
                        const scaleDown = availW / estW;
                        lo.clockSize = GdiUtils.clamp(Math.floor(targetH * scaleDown), 8, 220);
                    } else {
                        lo.clockSize = GdiUtils.clamp(targetH, 8, 220);
                    }
                } else {
                    lo.clockSize = this.#fonts.fitSize(gr, maxSampleTime, this.config.clockFontName, clockStyle, availW, targetH, targetH, 8);
                }
                lo.codecSize = GdiUtils.clamp(Math.round(lo.dh * 0.14), 8, 72);
                lo.techSize  = GdiUtils.clamp(Math.round(lo.dh * 0.10), 8, 52);
            } else {
                lo.clockSize = this.scale(this.config.clockFontSize);
                lo.codecSize = this.scale(this.config.codecFontSize);
                lo.techSize  = this.scale(this.config.techFontSize);
            }

            lo.clockFont = isInternal ? null : this.#fonts.get(this.config.clockFontName, lo.clockSize, clockStyle);
            lo.codecFont = this.#fonts.get(this.config.codecFontName, lo.codecSize, 0);
            lo.techFont  = this.#fonts.get(this.config.techFontName, lo.techSize, 0);
            lo.bottomH   = Math.max(12, Math.round(lo.techSize * 1.25));
            lo.bottomY   = lo.dh - lo.bottomH - bottomPad;

            lo.codecW = (this.#trackInfo.codec && lo.codecFont) 
                ? GdiUtils.measureTextWidth(gr, this.#trackInfo.codec, lo.codecFont, 0) 
                : 0;

            const theme = this.getActiveColors();
            this.#digitSprites.build(
                gr, isInternal, lo.clockFont, theme.lcd, this.config.opClock, this.config.opGhost,
                this.config.showShadow, this.config.opShadow,
                this.config.showGlow, this.config.opGlow,
                lo.clockSize, this.config.italicSlant, this.config
            );

            lo.ghostStr = this.getGhostTemplate(maxH, this.config.modeRemaining, curM);
            this.#lastGhostTemplate = lo.ghostStr;

            lo.ghostW = this.#digitSprites.getStringWidth(lo.ghostStr);
            lo.ghostH = this.#digitSprites.digitH || lo.clockSize;

            lo.m0TechParts = lo.techFont ? [
                { text: this.#trackInfo.bitrate,    baseCol: LcdTimerController.COLORS.TN_YELLOW },
                { text: this.#trackInfo.samplerate, baseCol: LcdTimerController.COLORS.TN_CYAN },
                { text: this.#trackInfo.bits,       baseCol: LcdTimerController.COLORS.TN_GREEN },
                { text: this.#trackInfo.channels,   baseCol: LcdTimerController.COLORS.TN_ORANGE }
            ].filter(p => p.text).map(p => ({
                text: p.text, baseCol: p.baseCol, w: GdiUtils.measureTextWidth(gr, p.text, lo.techFont, 0)
            })) : [];

        } else {
            lo.iconFont = null;
            lo.iconW = 0;
            lo.iconH = 0;

            if (this.config.playIconType > 0) {
                const fontName = LcdTimerController.ICON_FONTS[this.config.playIconType];
                if (fontName && LcdTimerController.ICON_CHARS[fontName]) {
                    try {
                        const iconSizePx = GdiUtils.clamp(Math.round(lo.dh * 0.34), 18, 52);
                        lo.iconFont = this.#fonts.get(fontName, iconSizePx);
                        if (lo.iconFont) {
                            const iSize = gr.MeasureString(LcdTimerController.ICON_CHARS[fontName].play, lo.iconFont, 0, 0, 9999, 9999);
                            lo.iconW = Math.max(0, iSize.Width);
                            lo.iconH = Math.max(0, iSize.Height);
                        }
                    } catch {
                        lo.iconFont = null;
                        lo.iconW = 0;
                        lo.iconH = 0;
                    }
                }
            }

            const rightReserved = (this.config.playIconType > 0 && lo.iconW > 0) ? (lo.iconW + this.scale(14)) : 0;
            const textAvailW = Math.max(10, availW - rightReserved);

            const topAvailH = Math.max(16, Math.floor(lo.dh * 0.52));
            const bothLines = this.config.showM1Title && this.config.showM1Album;

            lo.m1TechSize = this.config.m1CodecFontSize > 0 
                ? this.scale(this.config.m1CodecFontSize) 
                : GdiUtils.clamp(Math.round(lo.dh * 0.10), 8, 30);

            if (this.config.autoFontSize) {
                const titleMaxH = bothLines ? Math.floor(topAvailH * 0.50) : Math.floor(topAvailH * 0.82);
                const albumMaxH = bothLines ? Math.floor(topAvailH * 0.38) : Math.floor(topAvailH * 0.70);

                lo.m1TitleSize = this.#fonts.fitSize(gr, this.#trackInfo.title || 'Sample Title', this.config.textRowFontName, 0, textAvailW, titleMaxH, Math.min(32, Math.floor(topAvailH * 0.60)), minM1TextSize);
                lo.m1AlbumSize = this.#fonts.fitSize(gr, this.#trackInfo.album || 'Sample Album', this.config.textRowFontName, 0, textAvailW, albumMaxH, Math.round(lo.m1TitleSize * 0.72), minM1TextSize);
            } else {
                let tSize = Math.max(minM1TextSize, this.scale(this.config.textRowFontSize));
                let aSize = Math.max(minM1TextSize, Math.round(tSize * 0.65));
                if (bothLines && (tSize + aSize) * 1.35 > topAvailH) {
                    const ratio = topAvailH / ((tSize + aSize) * 1.35);
                    tSize = Math.max(minM1TextSize, Math.floor(tSize * ratio));
                    aSize = Math.max(minM1TextSize, Math.floor(aSize * ratio));
                }
                lo.m1TitleSize = tSize;
                lo.m1AlbumSize = aSize;
            }

            lo.m1TitleFont = this.#fonts.get(this.config.textRowFontName, lo.m1TitleSize, 0);
            lo.m1AlbumFont = this.#fonts.get(this.config.textRowFontName, lo.m1AlbumSize, 0);
            lo.m1TechFont  = this.#fonts.get(this.config.codecFontName, lo.m1TechSize, 0);

            lo.truncatedTitle = this.#fonts.truncateToFit(gr, this.#trackInfo.title, lo.m1TitleFont, textAvailW);

            let line2 = this.#trackInfo.artist;
            if (this.#trackInfo.album) {
                line2 += (line2 ? ' \u2014 ' : '') + this.#trackInfo.album;
            }
            lo.truncatedAlbum = this.#fonts.truncateToFit(gr, line2, lo.m1AlbumFont, textAvailW);

            lo.m1TechParts = [];
            if (lo.m1TechFont) {
                if (this.config.showM1Codec && this.#trackInfo.codec) {
                    lo.m1TechParts.push({ text: this.#trackInfo.codec, baseCol: LcdTimerController.COLORS.TN_PINK, w: GdiUtils.measureTextWidth(gr, this.#trackInfo.codec, lo.m1TechFont, 0) });
                }
                if (this.config.showM1Tech) {
                    [
                        { text: this.#trackInfo.bitrate,    baseCol: LcdTimerController.COLORS.TN_YELLOW },
                        { text: this.#trackInfo.samplerate, baseCol: LcdTimerController.COLORS.TN_CYAN },
                        { text: this.#trackInfo.bits,       baseCol: LcdTimerController.COLORS.TN_GREEN },
                        { text: this.#trackInfo.channels,   baseCol: LcdTimerController.COLORS.TN_ORANGE }
                    ].filter(p => p.text).forEach(p => {
                        lo.m1TechParts.push({ text: p.text, baseCol: p.baseCol, w: GdiUtils.measureTextWidth(gr, p.text, lo.m1TechFont, 0) });
                    });
                }
            }

            this.#mode1Cache.invalidate();
        }

        this.#dirtyFlags &= ~LcdTimerController.DIRTY.LAYOUT;
    }

    onPaint(gr) {
        if (this.#lifecycle !== LcdTimerController.LIFECYCLE.LIVE || !window.IsVisible) return;
        const w = window.Width;
        const h = window.Height;
        if (!gr || w <= 0 || h <= 0) {
            this.stopTimers();
            return;
        }

        if (this.#wasHidden) {
            this.#wasHidden = false;
            if (fb.IsPlaying || fb.IsPaused) {
                this.startTimers();
            }
        }

        if (!this.#displayOff && this.config.displayMode === 0 && (fb.IsPlaying || fb.IsPaused)) {
            const { ghostTpl, timeStr } = this.#computeClockState();
            if (ghostTpl !== this.#lastGhostTemplate) {
                this.#lastGhostTemplate = ghostTpl;
                this.#dirtyFlags |= LcdTimerController.DIRTY.LAYOUT;
            }
            this.#lastTimeStr = timeStr;
        }

        const theme      = this.getActiveColors();
        const b          = this.config.borderMode > 0 ? Math.min(this.scale(this.config.borderMode), Math.floor(Math.min(w, h) / 2)) : 0;
        const procInsets = ProceduralBezelEngine.getInsets(this.config);
        const crtB       = CrtOverlayEngine.getCrtBounds(this.config, procInsets);

        if (this.#displayOff) {
            gr.FillSolidRect(0, 0, w, h, GdiUtils.RGB(0, 0, 0));
            this.#crtEngine.draw(gr, crtB.x, crtB.y, crtB.w, crtB.h, this.config);
            if (this.config.procBezelMode > 0) {
                this.#procBezel.draw(gr, b, b, Math.max(10, w - b * 2), Math.max(10, h - b * 2), this.config, this.#resolveProcBezelAccent());
            }
            if (this.#backplate.needsFrameRebuild(w, h)) {
                this.#backplate.renderFrame(w, h, this.config, this.getBorderColor(), this.#bezelBmp, this.#dpiScale);
            }
            this.#backplate.drawFrame(gr, w, h);
            if (this.#opacityTarget) {
                this.#drawSliderHud(gr, w, h);
            } else if (this.#positionAdjustMode) {
                this.#drawPositionHud(gr, w, h);
            } else if (this.#bezelNotifyText) {
                this.#drawBezelToast(gr, w, h);
            }
            return;
        }

        // 1. Backplate Static Composite Plate (fast GdiDrawBitmap / GdiAlphaBlend)
        if (!this.#backplate.isStaticFailed &&
            (!this.#backplate.staticBmp || (this.#dirtyFlags & LcdTimerController.DIRTY.BACKPLATE) ||
             this.#backplate.staticBmp.Width !== w || this.#backplate.staticBmp.Height !== h)) {
            const rendered = this.#backplate.renderStatic(w, h, theme.bg, this.config.opBG);
            if (rendered) {
                this.#dirtyFlags &= ~LcdTimerController.DIRTY.BACKPLATE;
            }
        }
        this.#backplate.drawStatic(gr, w, h, theme.bg);

        if (this.#dirtyFlags & LcdTimerController.DIRTY.LAYOUT) {
            this.updateLayout(gr, w, h);
        }
        const lo = this.#layout;
        const pad = lo.contentPad || this.scale(15);
        const NO_WRAP = 0x00001000 | 0x00000004 | 0x00004000;

        // MODE 0: DIGITAL TIMER
        if (this.config.displayMode === 0) {
            const isPlaying = fb.IsPlaying || fb.IsPaused;
            let rawTime = this.#lastTimeStr;
            if (!isPlaying || !rawTime) rawTime = this.config.modeRemaining ? '-0:00' : ' 0:00';

            const totalW = this.#digitSprites.getStringWidth(lo.ghostStr);
            const clockX = lo.padL + Math.round((lo.dw - totalW) / 2);
            const clockY = lo.padT + Math.round(lo.dh / 2) + this.config.vOffset - Math.round(lo.clockSize / 2);

            if (this.config.showGhost && this.config.opGhost > 0) {
                this.#digitSprites.drawGhostString(gr, lo.ghostStr, clockX, clockY);
            }

            this.#digitSprites.drawTimeString(gr, rawTime, clockX, clockY);

            if (this.config.showM0Codec && this.#trackInfo.codec && isPlaying && lo.codecFont) {
                const cCol = GdiUtils.setAlpha(theme.lcd, this.#codecFlash ? this.config.opTech : Math.floor(this.config.opTech * 0.3));
                const cX = Math.max(lo.padL, lo.padL + pad + this.config.codecOffX);
                const cW = Math.max(10, (lo.padL + lo.dw) - cX);
                gr.DrawString(this.#trackInfo.codec, lo.codecFont, cCol, cX, lo.padT + pad + this.config.codecOffY, cW, lo.dh, NO_WRAP);
            }

            if (this.config.showM0Tech && isPlaying && lo.techFont) {
                let xPos = Math.max(lo.padL, lo.padL + pad + this.config.detailOffX);
                const yPos = lo.padT + lo.bottomY + this.config.detailOffY;
                const sep = Math.max(4, Math.round(lo.techSize * 0.35));
                const wPad = this.scale(4);

                for (const part of lo.m0TechParts) {
                    const col = this.config.useThemeColorForTech ? theme.lcd : part.baseCol;
                    gr.DrawString(part.text, lo.techFont, GdiUtils.setAlpha(col, this.config.opTech), xPos, yPos, part.w + wPad, lo.bottomH, NO_WRAP);
                    xPos += part.w + sep;
                }
            }
        }

        // MODE 1: TRACK & TECHNICAL DETAILS (Bake-then-Blit)
        if (this.config.displayMode === 1) {
            const isPlaying = fb.IsPlaying || fb.IsPaused;
            const m1Bmp = this.#mode1Cache.render(w, h, lo, this.config, theme.lcd, isPlaying, s => this.scale(s));
            if (m1Bmp) {
                this.#mode1Cache.draw(gr, w, h);
            }

            if (isPlaying && this.config.playIconType > 0 && lo.iconFont && (!this.config.playIconBlink || this.#btnFlash || fb.IsPaused)) {
                const fontName = LcdTimerController.ICON_FONTS[this.config.playIconType];
                const iconSet = LcdTimerController.ICON_CHARS[fontName];
                if (iconSet) {
                    const icon = fb.IsPlaying && !fb.IsPaused ? iconSet.play : iconSet.pause;
                    if (typeof icon === 'string' && icon.length > 0) {
                        const iconX = lo.padL + lo.dw - pad - lo.iconW;
                        const iconY = lo.padT + lo.dh - pad - lo.iconH;
                        gr.DrawString(icon, lo.iconFont, GdiUtils.setAlpha(theme.lcd, this.config.opClock), iconX, iconY, lo.iconW + 6, lo.iconH + 6);
                    }
                }
            }
        }

        // ScreenFX Overlay Layer (Phosphor + Scanlines + Reflection — UNDER Bezels)
        if (this.#backplate.needsOverlayRebuild(w, h) || (this.#dirtyFlags & LcdTimerController.DIRTY.OVERLAY)) {
            const crtScanActive = Boolean(this.config.crtMode && this.config.crtScanlines !== false);
            const overlayCfg = this.config.crtMode
                ? { ...this.config, showScanlines: this.config.showScanlines && !crtScanActive, showPhosphor: false }
                : this.config;
            this.#backplate.renderOverlay(w, h, overlayCfg, theme.lcd, this.#dpiScale);
            this.#dirtyFlags &= ~LcdTimerController.DIRTY.OVERLAY;
        }
        if (this.#backplate.needsFrameRebuild(w, h)) {
            this.#backplate.renderFrame(w, h, this.config, this.getBorderColor(), this.#bezelBmp, this.#dpiScale);
        }
        this.#backplate.drawOverlay(gr, w, h);

        // CRT Overlay Layer
        this.#crtEngine.draw(gr, crtB.x, crtB.y, crtB.w, crtB.h, this.config);

        // Procedural Bezel Layer
        if (this.config.procBezelMode > 0) {
            this.#procBezel.draw(gr, b, b, Math.max(10, w - b * 2), Math.max(10, h - b * 2), this.config, this.#resolveProcBezelAccent());
        }

        // Outer Border & PNG Bezel Frame (OVER Bezels)
        this.#backplate.drawFrame(gr, w, h);

        if (this.#opacityTarget) {
            this.#drawSliderHud(gr, w, h);
        } else if (this.#positionAdjustMode) {
            this.#drawPositionHud(gr, w, h);
        } else if (this.#bezelNotifyText) {
            this.#drawBezelToast(gr, w, h);
        }
    }

    #getSliderMeta(key) {
        switch (key) {
            case 'Clock':         return { label: 'Clock',           min: 0, max: 255, unit: '',   step: 5 };
            case 'Ghost':         return { label: 'Ghost',           min: 0, max: 255, unit: '',   step: 5 };
            case 'Tech':          return { label: 'Tech',            min: 0, max: 255, unit: '',   step: 5 };
            case 'Border':        return { label: 'Border',          min: 0, max: 255, unit: '',   step: 5 };
            case 'Background':    return { label: 'Background',      min: 0, max: 255, unit: '',   step: 5 };
            case 'Reflection':    return { label: 'Reflection',      min: 0, max: 255, unit: '',   step: 5 };
            case 'Shadow':        return { label: 'Shadow',          min: 0, max: 255, unit: '',   step: 5 };
            case 'Glow':          return { label: 'Glow',            min: 0, max: 255, unit: '',   step: 5 };
            case 'Scanlines':     return { label: 'Scanlines',       min: 0, max: 255, unit: '',   step: 5 };
            case 'Phosphor':      return { label: 'Phosphor',        min: 0, max: 255, unit: '',   step: 5 };
            case 'BorderSize':    return { label: 'Border Size',     min: 0, max: 50,  unit: 'px', step: 1 };
            case 'CrtBezelSize':  return { label: 'CRT Bezel Size',  min: 4, max: 40,  unit: 'px', step: 1 };
            case 'CrtCurvature':  return { label: 'CRT Curvature',   min: 0, max: 100, unit: '%',  step: 5 };
            case 'CrtGlowLevel':  return { label: 'Phosphor Bloom',  min: 0, max: 100, unit: '%',  step: 5 };
            case 'ProcBezelSize': return { label: 'Bezel Thickness', min: 4, max: 40,  unit: 'px', step: 1 };
            case 'PadLeft':       return { label: 'Left Padding',    min: 0, max: 100, unit: 'px', step: 1 };
            case 'PadRight':      return { label: 'Right Padding',   min: 0, max: 100, unit: 'px', step: 1 };
            case 'PadTop':        return { label: 'Top Padding',     min: 0, max: 100, unit: 'px', step: 1 };
            case 'PadBottom':     return { label: 'Bottom Padding',  min: 0, max: 100, unit: 'px', step: 1 };
            default:              return null;
        }
    }

    #drawSliderHud(gr, w, h) {
        const meta = this.#getSliderMeta(this.#opacityTarget);
        if (!meta || w <= 0 || h <= 0) return;

        const padX = this.scale(8);
        const pad4 = this.scale(4);
        const maxBarW = Math.max(10, w - padX * 2);
        const barW = Math.min(maxBarW, Math.min(this.scale(220), Math.max(this.scale(40), Math.round(w * 0.6))));
        const barH = Math.max(3, this.scale(6));
        const bx = Math.max(0, Math.floor((w - barW) / 2));
        const font = this.#fonts.get('Segoe UI', this.scale(12));
        const val = this.getOpacity(this.#opacityTarget);
        const label = `${meta.label}: ${val}${meta.unit}`;
        const lH = font ? Math.max(12, Math.ceil(font.Height)) : this.scale(16);
        const lW = font ? Math.min(maxBarW, GdiUtils.measureTextWidth(gr, label, font, barW) + 4) : barW;
        const by = Math.max(0, Math.min(h - barH - this.scale(2), Math.max(lH + pad4, h - this.scale(18))));
        const ratio = meta.max > meta.min ? GdiUtils.clamp((val - meta.min) / (meta.max - meta.min), 0, 1) : 0;

        const pillW = Math.min(w, Math.max(barW, lW) + padX * 2);
        const pillX = Math.max(0, Math.floor((w - pillW) / 2));
        const pillY = Math.max(0, by - lH - pad4);
        const pillH = Math.min(h - pillY, lH + barH + this.scale(8));

        gr.FillSolidRect(pillX, pillY, pillW, pillH, GdiUtils.RGBA(0, 0, 0, 185));
        gr.FillSolidRect(bx, by, barW, barH, GdiUtils.setAlpha(GdiUtils.RGB(255, 255, 255), 60));
        gr.FillSolidRect(bx, by, Math.floor(barW * ratio), barH, GdiUtils.setAlpha(GdiUtils.RGB(255, 255, 255), 180));
        if (font) {
            gr.SetTextRenderingHint(4);
            try {
                gr.DrawString(label, font, GdiUtils.setAlpha(GdiUtils.RGB(255, 255, 255), 220), Math.max(0, Math.floor((w - lW) / 2)), Math.max(0, by - lH - 2), lW, lH);
            } finally {
                try { gr.SetTextRenderingHint(0); } catch {}
            }
        }
    }

    #drawPositionHud(gr, w, h) {
        if (w <= 0 || h <= 0) return;
        const msg = `Adjusting ${this.#positionAdjustMode} (Arrows/Wheel | Esc/Click exit)`;
        const font = this.#fonts.get('Segoe UI', this.scale(10));
        if (!font) return;
        const maxW = Math.max(10, w - this.scale(12));
        const mW = Math.min(maxW, GdiUtils.measureTextWidth(gr, msg, font, maxW) + 4);
        const mH = Math.min(h, Math.max(12, Math.ceil(font.Height)));
        const mx = Math.max(0, Math.floor((w - mW) / 2));
        const my = Math.max(0, h - Math.max(mH + 4, this.scale(25)));
        const pillX = Math.max(0, mx - 6);
        const pillW = Math.min(w - pillX, mW + 12);
        gr.FillSolidRect(pillX, Math.max(0, my - 2), pillW, Math.min(h - Math.max(0, my - 2), mH + 4), GdiUtils.setAlpha(GdiUtils.RGB(0, 0, 0), 200));
        gr.SetTextRenderingHint(4);
        try {
            gr.DrawString(msg, font, GdiUtils.RGB(255, 255, 255), mx, my, mW, mH);
        } finally {
            try { gr.SetTextRenderingHint(0); } catch {}
        }
    }

    #drawBezelToast(gr, w, h) {
        if (w <= 0 || h <= 0) return;
        const font = this.#fonts.get('Segoe UI Semibold', this.scale(11), 0);
        if (font) {
            const text = this.#bezelNotifyText;
            const measuredW = GdiUtils.measureTextWidth(gr, text, font, this.scale(130));
            const boxH = Math.min(h, Math.max(20, this.scale(24)));
            const maxW = Math.max(10, w - this.scale(20));
            const boxW = Math.min(maxW, Math.max(this.scale(130), measuredW + this.scale(24)));
            const bx = Math.max(0, Math.floor((w - boxW) / 2));
            const by = Math.max(0, h - Math.max(boxH, this.scale(30)));
            gr.FillSolidRect(bx, by, boxW, boxH, GdiUtils.setAlpha(GdiUtils.RGB(0, 0, 0), 190));
            gr.SetTextRenderingHint(4);
            try {
                gr.DrawString(text, font, GdiUtils.setAlpha(GdiUtils.RGB(255, 255, 255), 240), bx, by, boxW, boxH, 0x11000000);
            } finally {
                try { gr.SetTextRenderingHint(0); } catch {}
            }
        }
    }

    updateInfo() {
        let np = null;
        if (fb.IsPlaying || fb.IsPaused) {
            try { np = fb.GetNowPlaying(); } catch { np = null; }
        }

        let nextCodec = '', nextTitle = '', nextArtist = '', nextAlbum = '', nextBitrate = '', nextSample = '', nextBits = '', nextChannels = '';

        if (np) {
            try {
                const raw = String(this.#compoundTf.EvalWithMetadb(np) || '');
                const parts = raw.split('\x01');
                const getPart = index => String(parts[index] || '').trim();

                nextCodec    = getPart(0).toUpperCase();
                nextTitle    = getPart(1) || 'Unknown Title';
                nextArtist   = getPart(2) || 'Unknown Artist';
                nextAlbum    = getPart(3);
                const br     = getPart(4);
                const sr     = getPart(5);
                const bits   = getPart(6);
                nextBitrate  = br ? `${br} kbps` : '';
                nextSample   = sr ? `${sr} Hz` : '';
                nextBits     = bits ? `${bits} bit` : '';
                nextChannels = getPart(7);
            } catch {}
        }

        const ti = this.#trackInfo;
        const changed = (
            ti.codec      !== nextCodec ||
            ti.title      !== nextTitle ||
            ti.artist     !== nextArtist ||
            ti.album      !== nextAlbum ||
            ti.bitrate    !== nextBitrate ||
            ti.samplerate !== nextSample ||
            ti.bits       !== nextBits ||
            ti.channels   !== nextChannels
        );

        if (!changed) return false;

        ti.codec      = nextCodec;
        ti.title      = nextTitle;
        ti.artist     = nextArtist;
        ti.album      = nextAlbum;
        ti.bitrate    = nextBitrate;
        ti.samplerate = nextSample;
        ti.bits       = nextBits;
        ti.channels   = nextChannels;

        this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
        this.#mode1Cache.invalidate();
        return true;
    }

    #computeClockState() {
        const playbackLength = Number(fb.PlaybackLength);
        const playbackTime   = Number(fb.PlaybackTime);
        const length  = Number.isFinite(playbackLength) ? Math.max(0, playbackLength) : 0;
        const elapsed = Number.isFinite(playbackTime)   ? Math.max(0, playbackTime)   : 0;
        const maxLen = Math.max(length, elapsed);
        const maxH = Math.floor(maxLen / 3600);

        const t = this.config.modeRemaining ? Math.max(0, length - elapsed) : elapsed;
        const s = this.config.modeRemaining ? Math.ceil(t) : Math.floor(t);
        const h = Math.floor(s / 3600);
        const m = Math.floor((s % 3600) / 60);
        const sec = s % 60;
        const sStr = (sec < 10 ? '0' : '') + sec;
        const rem = this.config.modeRemaining;

        const ghostTpl = this.getGhostTemplate(maxH, rem, m);

        let timeStr = '';
        if (maxH >= 10) {
            const hStr = h < 10 ? (rem ? ` -${h}` : `  ${h}`) : (rem ? `-${h}` : ` ${h}`);
            timeStr = `${hStr}:${m < 10 ? '0' : ''}${m}:${sStr}`;
        } else if (maxH > 0) {
            const prefix = rem ? '-' : ' ';
            timeStr = `${prefix}${h}:${m < 10 ? '0' : ''}${m}:${sStr}`;
        } else {
            timeStr = m < 10 ? (rem ? `-${m}:${sStr}` : ` ${m}:${sStr}`) : (rem ? `-${m}:${sStr}` : `${m}:${sStr}`);
        }

        return { ghostTpl, timeStr };
    }

    refreshClock(forceImmediate = false, doRepaint = true) {
        if (this.#displayOff || this.config.displayMode !== 0 || this.#lifecycle !== LcdTimerController.LIFECYCLE.LIVE || !window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
        if (!fb.IsPlaying && !fb.IsPaused) return;

        const { ghostTpl, timeStr } = this.#computeClockState();
        const tplChanged = (ghostTpl !== this.#lastGhostTemplate);
        if (tplChanged) {
            this.#lastGhostTemplate = ghostTpl;
            this.#dirtyFlags |= LcdTimerController.DIRTY.LAYOUT;
        }

        if (forceImmediate || tplChanged || timeStr !== this.#lastTimeStr) {
            this.#lastTimeStr = timeStr;
            if (!doRepaint) return;

            if (tplChanged) {
                window.Repaint();
            } else {
                const padMargin = Math.max(this.scale(40), Math.round(this.#layout.clockSize * 0.45));
                const clockY = this.#layout.padT + (this.#layout.dh / 2) + this.config.vOffset - (this.#layout.clockSize / 2);
                const clipY = Math.max(0, Math.round(clockY - padMargin));
                const clipH = Math.min(window.Height - clipY, this.#layout.ghostH + (padMargin * 2) + Math.abs(this.config.vOffset));
                const clockW = Math.max(this.#layout.ghostW || 0, this.#digitSprites.getStringWidth(timeStr) || 0);
                const clipX = clockW > 0 ? Math.max(0, Math.round(this.#layout.padL + (this.#layout.dw - clockW) / 2 - padMargin)) : 0;
                const clipW = clockW > 0 ? Math.min(window.Width - clipX, Math.ceil(clockW + padMargin * 2)) : window.Width;
                if (clipW > 0 && clipH > 0) window.RepaintRect(clipX, clipY, clipW, clipH);
            }
        }
    }

    startTimers() {
        this.stopTimers();
        if (this.#lifecycle !== LcdTimerController.LIFECYCLE.LIVE || this.#displayOff) return;

        const canBlink = (this.config.displayMode === 0 && this.config.showM0Codec && fb.IsPaused) ||
                         (this.config.displayMode === 1 && this.config.playIconType > 0 && this.config.playIconBlink && fb.IsPlaying && !fb.IsPaused);
        if (!canBlink) return;

        // Zero-idle guard: do not run timer if invisible or collapsed to 0x0
        if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
            this.#wasHidden = true;
            return;
        }

        this.#blinkTimer = window.SetInterval(() => {
            if (this.#lifecycle !== LcdTimerController.LIFECYCLE.LIVE || this.#displayOff || (!fb.IsPlaying && !fb.IsPaused)) {
                this.stopTimers();
                return;
            }

            if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
                this.#wasHidden = true;
                this.stopTimers();
                return;
            }

            this.#btnFlash = !this.#btnFlash;
            this.#codecFlash = fb.IsPaused ? !this.#codecFlash : true;

            const pad = this.#layout.contentPad || this.scale(15);

            if (this.config.displayMode === 0 && this.config.showM0Codec && fb.IsPaused) {
                const cx = Math.max(0, this.#layout.padL + pad + this.config.codecOffX - 4);
                const cy = Math.max(0, this.#layout.padT + pad + this.config.codecOffY - 4);
                const cw = Math.min(window.Width - cx, Math.ceil((this.#layout.codecW || this.scale(60)) + 8));
                const ch = Math.min(window.Height - cy, Math.ceil((this.#layout.codecFont?.Height || this.#layout.codecSize * 1.4) + 8));
                if (cw > 0 && ch > 0) window.RepaintRect(cx, cy, cw, ch);
            } else if (this.config.displayMode === 1 && this.config.playIconType > 0 && this.config.playIconBlink && fb.IsPlaying && !fb.IsPaused) {
                const ix = Math.max(0, this.#layout.padL + this.#layout.dw - pad - this.#layout.iconW - 4);
                const iy = Math.max(0, this.#layout.padT + this.#layout.dh - pad - this.#layout.iconH - 4);
                const iw = Math.min(window.Width - ix, Math.ceil(this.#layout.iconW + 10));
                const ih = Math.min(window.Height - iy, Math.ceil(this.#layout.iconH + 10));
                if (iw > 0 && ih > 0) window.RepaintRect(ix, iy, iw, ih);
            }
        }, 500);
    }

    stopTimers() {
        if (this.#blinkTimer) {
            window.ClearInterval(this.#blinkTimer);
            this.#blinkTimer = null;
        }
        this.#btnFlash = true;
        this.#codecFlash = true;
        if (!fb.IsPlaying && !fb.IsPaused) {
            this.#lastTimeStr = '';
        }
    }

    onSize() {
        if (this.#lifecycle !== LcdTimerController.LIFECYCLE.LIVE) return;
        const w = window.Width;
        const h = window.Height;
        if (w <= 0 || h <= 0) {
            this.#wasHidden = true;
            if (this.#repaintTimer) {
                window.ClearTimeout(this.#repaintTimer);
                this.#repaintTimer = null;
            }
            this.stopTimers();
            return;
        }
        const dpiChanged = GdiUtils.refreshDpi();
        if (!dpiChanged && w === this.#lastSizeW && h === this.#lastSizeH) {
            return;
        }
        this.#lastSizeW = w;
        this.#lastSizeH = h;
        if (dpiChanged) {
            this.#dpiScale = GdiUtils.dpiScale;
            window.MinWidth  = GdiUtils.scale(120);
            window.MinHeight = GdiUtils.scale(36);
            this.#fonts.clear();
        }
        this.#dirtyFlags = LcdTimerController.DIRTY.ALL;
        this.#digitSprites.invalidate();
        this.#mode1Cache.invalidate();
        this.#backplate.invalidate();
        this.#crtEngine.invalidate();
        this.#procBezel.invalidate();
        this.requestRepaint();
    }

    adjustPosition(target, dx, dy) {
        switch (target) {
            case 'Clock':   this.config.vOffset += dy; break;
            case 'Codec':   this.config.codecOffX += dx; this.config.codecOffY += dy; break;
            case 'Details': this.config.detailOffX += dx; this.config.detailOffY += dy; break;
            case 'M1Title': this.config.m1TitleOffX += dx; this.config.m1TitleOffY += dy; break;
            case 'M1Codec': this.config.m1CodecOffX += dx; this.config.m1CodecOffY += dy; break;
        }
        this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
        this.#mode1Cache.invalidate();
    }

    getOpacity(key) {
        switch (key) {
            case 'Clock':         return this.config.opClock;
            case 'Ghost':         return this.config.opGhost;
            case 'Tech':          return this.config.opTech;
            case 'Border':        return this.config.opBorder;
            case 'Background':    return this.config.opBG;
            case 'Reflection':    return this.config.opReflection;
            case 'Shadow':        return this.config.opShadow;
            case 'Glow':          return this.config.opGlow;
            case 'Scanlines':     return this.config.opScanlines;
            case 'Phosphor':      return this.config.opPhosphor;
            case 'BorderSize':    return this.config.borderMode;
            case 'CrtBezelSize':  return this.config.crtBezelSize;
            case 'CrtCurvature':  return this.config.crtCurvature;
            case 'CrtGlowLevel':  return this.config.crtGlowLevel;
            case 'ProcBezelSize': return this.config.procBezelSize;
            case 'PadLeft':       return this.config.padLeft;
            case 'PadRight':      return this.config.padRight;
            case 'PadTop':        return this.config.padTop;
            case 'PadBottom':     return this.config.padBottom;
            default:              return 255;
        }
    }

    setOpacity(key, val) {
        if (!this.isLive()) return;
        const meta = this.#getSliderMeta(key);
        const clamped = GdiUtils.clamp(val, meta ? meta.min : 0, meta ? meta.max : 255);
        switch (key) {
            case 'Clock':      this.config.opClock = clamped; this.#digitSprites.invalidate(); this.#mode1Cache.invalidate(); break;
            case 'Ghost':      this.config.opGhost = clamped; this.#digitSprites.invalidate(); break;
            case 'Tech':       this.config.opTech = clamped; this.#mode1Cache.invalidate(); break;
            case 'Border':     this.config.opBorder = clamped; this.#backplate.invalidateFrame(); break;
            case 'Background': this.config.opBG = clamped; this.#backplate.invalidate(); this.#dirtyFlags |= LcdTimerController.DIRTY.BACKPLATE; break;
            case 'Reflection': this.config.opReflection = clamped; this.#backplate.invalidateOverlay(); this.#dirtyFlags |= LcdTimerController.DIRTY.OVERLAY; break;
            case 'Shadow':     this.config.opShadow = clamped; this.#digitSprites.invalidate(); break;
            case 'Glow':       this.config.opGlow = clamped; this.#digitSprites.invalidate(); break;
            case 'Scanlines':  this.config.opScanlines = clamped; this.#backplate.invalidateOverlay(); this.#dirtyFlags |= LcdTimerController.DIRTY.OVERLAY; break;
            case 'Phosphor':   this.config.opPhosphor = clamped; this.#backplate.invalidateOverlay(); this.#dirtyFlags |= LcdTimerController.DIRTY.OVERLAY; break;
            case 'BorderSize':
                this.config.borderMode = clamped;
                this.#crtEngine.invalidate();
                this.#procBezel.invalidate();
                this.#backplate.invalidateFrame();
                this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
                this.#mode1Cache.invalidate();
                break;
            case 'CrtBezelSize':
                this.config.crtBezelSize = clamped;
                this.#crtEngine.invalidate();
                this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
                this.#mode1Cache.invalidate();
                break;
            case 'CrtCurvature':
                this.config.crtCurvature = clamped;
                this.#crtEngine.invalidate();
                break;
            case 'CrtGlowLevel':
                this.config.crtGlowLevel = clamped;
                this.#crtEngine.invalidate();
                this.#digitSprites.invalidate();
                this.#dirtyFlags |= (LcdTimerController.DIRTY.DIGITS | LcdTimerController.DIRTY.MODE1);
                this.#mode1Cache.invalidate();
                break;
            case 'ProcBezelSize':
                this.config.procBezelSize = clamped;
                this.#procBezel.invalidate();
                this.#crtEngine.invalidate();
                this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
                this.#mode1Cache.invalidate();
                break;
            case 'PadLeft':    this.config.padLeft = clamped;   this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1); this.#mode1Cache.invalidate(); break;
            case 'PadRight':   this.config.padRight = clamped;  this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1); this.#mode1Cache.invalidate(); break;
            case 'PadTop':     this.config.padTop = clamped;    this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1); this.#mode1Cache.invalidate(); break;
            case 'PadBottom':  this.config.padBottom = clamped; this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1); this.#mode1Cache.invalidate(); break;
        }
        this.requestSave();
        this.requestRepaint();
    }

    onMouseWheel(step) {
        if (!this.isLive() || this.#displayOff) return false;
        if (!Number.isFinite(step) || step === 0) return false;
        if (this.#opacityTarget) {
            const meta = this.#getSliderMeta(this.#opacityTarget);
            const baseStep = meta ? meta.step : 5;
            const inc = (baseStep === 1 && utils.IsKeyPressed(0x10)) ? 5 : baseStep;
            this.setOpacity(this.#opacityTarget, this.getOpacity(this.#opacityTarget) + (step > 0 ? inc : -inc));
            return true;
        }
        if (this.#positionAdjustMode) {
            const isShift = utils.IsKeyPressed(0x10);
            const d = step > 0 ? -1 : 1;
            this.adjustPosition(this.#positionAdjustMode, isShift ? d : 0, isShift ? 0 : d);
            this.requestSave();
            this.requestRepaint();
            return true;
        }
        this.config.displayMode = this.config.displayMode === 0 ? 1 : 0;
        this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
        this.startTimers();
        this.requestSave();
        if (this.config.displayMode === 0) this.refreshClock(true, false);
        this.requestRepaint();
        return true;
    }

    onLbtnDblClk() {
        if (!this.isLive()) return;
        if (this.#clickTimer) {
            window.ClearTimeout(this.#clickTimer);
            this.#clickTimer = null;
        }
        this.#lastDblClkTime = Date.now();
        this.#displayOff = !this.#displayOff;
        if (this.#displayOff) {
            this.stopTimers();
        } else if (fb.IsPlaying || fb.IsPaused) {
            this.startTimers();
        }
        this.requestRepaint();
    }

    onLbtnUp() {
        if (!this.isLive()) return false;
        if (Date.now() - this.#lastDblClkTime < 300) return;
        if (this.#displayOff) return;
        if (this.#positionAdjustMode || this.#opacityTarget) {
            this.#positionAdjustMode = null;
            this.#opacityTarget = null;
            this.requestRepaint();
            return;
        }
        if (this.config.displayMode === 0) {
            if (this.#clickTimer) window.ClearTimeout(this.#clickTimer);
            this.#clickTimer = window.SetTimeout(() => {
                this.#clickTimer = null;
                if (!this.isLive() || this.#displayOff || this.config.displayMode !== 0) return;
                this.config.modeRemaining = !this.config.modeRemaining;
                this.#dirtyFlags |= LcdTimerController.DIRTY.LAYOUT;
                this.refreshClock(true, false);
                this.saveAll();
                this.requestRepaint();
            }, 220);
        }
    }

    onKeyDown(vkey) {
        if (!this.isLive()) return false;
        const ctrl  = utils.IsKeyPressed(0x11);
        const shift = utils.IsKeyPressed(0x10);
        const alt   = utils.IsKeyPressed(0x12);

        if (vkey === 0x1B) { // VK_ESCAPE
            if (this.#positionAdjustMode || this.#opacityTarget) {
                this.#positionAdjustMode = null;
                this.#opacityTarget = null;
                this.requestRepaint();
                return true;
            }
        }

        if (this.#opacityTarget && !this.#positionAdjustMode && !ctrl && !alt) {
            if (vkey === 0x26 || vkey === 0x27) return this.onMouseWheel(1);
            if (vkey === 0x28 || vkey === 0x25) return this.onMouseWheel(-1);
        }

        if (!this.#positionAdjustMode && ctrl && shift && !alt) {
            if (vkey === 0x43) { this.toggleCrtMode(); return true; }                 // Ctrl+Shift+C
            if (vkey === 0x26) { this.cycleProcBezel(-1); return true; }              // Ctrl+Shift+Up
            if (vkey === 0x28) { this.cycleProcBezel(1);  return true; }              // Ctrl+Shift+Down
            if (vkey === 0x25) { this.cycleProcBezelFrameColor(-1); return true; }    // Ctrl+Shift+Left
            if (vkey === 0x27) { this.cycleProcBezelFrameColor(1);  return true; }    // Ctrl+Shift+Right
        }

        if (!this.#positionAdjustMode && ctrl && !shift && !alt) {
            if (vkey === 0x26) { this.cycleBezel(-1); return true; } // UP
            if (vkey === 0x28) { this.cycleBezel(1);  return true; } // DOWN
        }

        if (!this.#positionAdjustMode) return false;
        const step = shift ? 5 : 1;
        let dx = 0, dy = 0;
        if (vkey === 0x25) dx = -step;
        else if (vkey === 0x27) dx = step;
        else if (vkey === 0x26) dy = -step;
        else if (vkey === 0x28) dy = step;
        else return false;

        this.adjustPosition(this.#positionAdjustMode, dx, dy);
        this.requestSave();
        this.requestRepaint();
        return true;
    }

    loadPreset(slot) {
        if (slot < 1 || slot > 3) return;
        const raw = window.GetProperty(`LCD.Preset${slot}`, null);
        if (!raw) return;
        try {
            if (this.#saveTimeout) {
                window.ClearTimeout(this.#saveTimeout);
                this.#saveTimeout = null;
            }
            const parsed = JSON.parse(raw);
            const sourceConfig = (parsed && parsed.version === 2) ? parsed.config : parsed;
            this.config = LcdTimerController.sanitizeConfig(sourceConfig, this.config);
            if (!this.config.bezelFolder) this.config.bezelFolder = LcdTimerController.DEFAULTS.bezelFolder;

            this.#positionAdjustMode = null;
            this.#opacityTarget = null;
            this.saveAll();
            this.loadBezel(true);
            this.#dirtyFlags = LcdTimerController.DIRTY.ALL;
            this.#digitSprites.invalidate();
            this.#mode1Cache.invalidate();
            this.#backplate.invalidate();
            this.#crtEngine.invalidate();
            this.#procBezel.invalidate();
            this.startTimers();
            if (this.config.displayMode === 0) this.refreshClock(true, false);
            this.requestRepaint();
        } catch (err) {
            console.log(`Failed to load preset ${slot}: ${err}`);
        }
    }

    savePreset(slot) {
        if (slot < 1 || slot > 3) return;
        const payload = {
            version: 2,
            config: { ...this.config }
        };
        window.SetProperty(`LCD.Preset${slot}`, JSON.stringify(payload));
    }
	
// ========================================================================================
    // CONTEXT MENU (DECLARATIVE MENU BUILDER)
    // ========================================================================================
    showContextMenu(x, y) {
        if (!this.isLive()) return false;
        if (this.#clickTimer) {
            window.ClearTimeout(this.#clickTimer);
            this.#clickTimer = null;
        }
        if (this.#positionAdjustMode || this.#opacityTarget) {
            this.#positionAdjustMode = null;
            this.#opacityTarget = null;
            this.requestRepaint();
        }

        const cfg = this.config;
        const m = new MenuBuilder();
        const bezelNames = this.listBezelNames();
        const crtScanActive = Boolean(cfg.crtMode && cfg.crtScanlines !== false);

        const pickNormColor = (cur) => {
            let c;
            try { c = utils.ColourPicker(window.ID, cur >>> 0); } catch { return null; }
            if (!this.isLive()) return null;
            if (c === null || c === undefined || c === -1) return null;
            return (c | 0xFF000000) >>> 0;
        };

        const parseStrictInt = (raw) => {
            if (raw === null || raw === undefined) return null;
            const trimmed = raw.trim();
            if (trimmed === '') return null;
            const n = Number(trimmed);
            return Number.isFinite(n) ? Math.round(n) : null;
        };

        // 1. Colours (Themes) (Top-Level Quick Access)
        m.addSubMenu('Colours (Themes)', (themeM) => {
            themeM.addItem('Sync Theme', () => {
                cfg.syncTheme = !cfg.syncTheme;
                this.saveAll();
                if (cfg.syncTheme) {
                    const themeName = LcdTimerController.THEMES[cfg.themeIdx]?.name;
                    if (themeName) {
                        try { window.NotifyOthers('LcdThemeSync', themeName); } catch {}
                    }
                }
            }, { checked: cfg.syncTheme });
            themeM.addSeparator();

            LcdTimerController.THEMES.forEach((t, i) => {
                if (i === 8) themeM.addSeparator();
                themeM.addItem(t.name, () => {
                    this.setThemeByName(t.name, true);
                }, { radio: cfg.themeIdx === i });
            });

            themeM.addSeparator();
            themeM.addItem('USER CUSTOM', () => {
                cfg.themeIdx = LcdTimerController.THEMES.length;
                this.#dirtyFlags = LcdTimerController.DIRTY.ALL;
                this.#backplate.invalidate();
                this.#digitSprites.invalidate();
                this.#mode1Cache.invalidate();
                if (cfg.procBezelAccentSync) this.#procBezel.invalidate();
            }, { radio: cfg.themeIdx === LcdTimerController.THEMES.length });

            themeM.addSeparator();
            themeM.addItem('Custom LCD Color...', () => {
                const next = pickNormColor(cfg.custLcd);
                if (next !== null) {
                    cfg.custLcd = next;
                    cfg.themeIdx = LcdTimerController.THEMES.length;
                    this.#dirtyFlags = LcdTimerController.DIRTY.ALL;
                    this.#backplate.invalidate();
                    this.#digitSprites.invalidate();
                    this.#mode1Cache.invalidate();
                    if (cfg.procBezelAccentSync) this.#procBezel.invalidate();
                }
            });
            themeM.addItem('Custom BG Color...', () => {
                const next = pickNormColor(cfg.custBg);
                if (next !== null) {
                    cfg.custBg = next;
                    cfg.themeIdx = LcdTimerController.THEMES.length;
                    this.#dirtyFlags = LcdTimerController.DIRTY.ALL;
                    this.#backplate.invalidate();
                    this.#digitSprites.invalidate();
                    this.#mode1Cache.invalidate();
                }
            });
            themeM.addItem('Custom Border Color...', () => {
                const next = pickNormColor(cfg.custBorder);
                if (next !== null) {
                    cfg.custBorder = next;
                    cfg.useCustomBorder = true;
                    this.#backplate.invalidateFrame();
                }
            });

            themeM.addSeparator();
            themeM.addItem('Match Tech/Codec to Theme Color', () => {
                cfg.useThemeColorForTech = !cfg.useThemeColorForTech;
                this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
                this.#mode1Cache.invalidate();
            }, { checked: cfg.useThemeColorForTech });
        });

        // 2. View
        m.addSubMenu('View', (viewM) => {
            const setMode = (mode) => {
                if (cfg.displayMode === mode) return;
                cfg.displayMode = mode;
                this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
                this.startTimers();
                if (cfg.displayMode === 0) this.refreshClock(true, false);
            };
            viewM.addItem('Mode 0: Digital Timer', () => setMode(0), { radio: cfg.displayMode === 0 });
            viewM.addItem('Mode 1: Track & Tech Details', () => setMode(1), { radio: cfg.displayMode === 1 });

            viewM.addSeparator();
            viewM.addItem('Mode 0: Show Codec Label', () => {
                cfg.showM0Codec = !cfg.showM0Codec;
                this.#dirtyFlags |= LcdTimerController.DIRTY.LAYOUT;
                this.startTimers();
            }, { checked: cfg.showM0Codec, disabled: cfg.displayMode !== 0 });
            viewM.addItem('Mode 0: Show Tech Details', () => {
                cfg.showM0Tech = !cfg.showM0Tech;
                this.#dirtyFlags |= LcdTimerController.DIRTY.LAYOUT;
            }, { checked: cfg.showM0Tech, disabled: cfg.displayMode !== 0 });

            viewM.addSeparator();
            viewM.addItem('Mode 1: Show Title', () => {
                cfg.showM1Title = !cfg.showM1Title;
                this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
            }, { checked: cfg.showM1Title, disabled: cfg.displayMode !== 1 });
            viewM.addItem('Mode 1: Show Artist & Album', () => {
                cfg.showM1Album = !cfg.showM1Album;
                this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
            }, { checked: cfg.showM1Album, disabled: cfg.displayMode !== 1 });
            viewM.addItem('Mode 1: Show Codec Name', () => {
                cfg.showM1Codec = !cfg.showM1Codec;
                this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
                this.#mode1Cache.invalidate();
            }, { checked: cfg.showM1Codec, disabled: cfg.displayMode !== 1 });
            viewM.addItem('Mode 1: Show Tech Details', () => {
                cfg.showM1Tech = !cfg.showM1Tech;
                this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
                this.#mode1Cache.invalidate();
            }, { checked: cfg.showM1Tech, disabled: cfg.displayMode !== 1 });

            viewM.addSeparator();
            viewM.addSubMenu('Play Icon (Mode 1)', (iconM) => {
                iconM.addItem('Blink When Playing', () => {
                    cfg.playIconBlink = !cfg.playIconBlink;
                    this.startTimers();
                }, { checked: cfg.playIconBlink });
                iconM.addSeparator();
                ['Hidden', 'Guifx2', 'FontAwesome', 'Segoe MDL2'].forEach((lbl, i) => {
                    iconM.addItem(lbl, () => {
                        cfg.playIconType = i;
                        this.#dirtyFlags |= LcdTimerController.DIRTY.LAYOUT;
                        this.startTimers();
                    }, { radio: cfg.playIconType === i });
                });
            });

            viewM.addSubMenu('Layout Positions', (layoutM) => {
                layoutM.addItem('Adjust Clock Position...',         () => { this.#opacityTarget = null; this.#positionAdjustMode = 'Clock'; });
                layoutM.addItem('Adjust Codec Position...',         () => { this.#opacityTarget = null; this.#positionAdjustMode = 'Codec'; });
                layoutM.addItem('Adjust Details Position...',       () => { this.#opacityTarget = null; this.#positionAdjustMode = 'Details'; });
                layoutM.addSeparator();
                layoutM.addItem('Adjust Mode 1 Title Position...',  () => { this.#opacityTarget = null; this.#positionAdjustMode = 'M1Title'; });
                layoutM.addItem('Adjust Mode 1 Codec Position...',  () => { this.#opacityTarget = null; this.#positionAdjustMode = 'M1Codec'; });
                layoutM.addSeparator();
                layoutM.addItem('Reset All Positions', () => {
                    cfg.vOffset = 0; cfg.codecOffX = -10; cfg.codecOffY = -20;
                    cfg.detailOffX = -10; cfg.detailOffY = -5;
                    cfg.m1TitleOffX = -10; cfg.m1TitleOffY = -20;
                    cfg.m1CodecOffX = -10; cfg.m1CodecOffY = -5;
                    this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
                    this.#mode1Cache.invalidate();
                });
            });
        });

        m.addSeparator();

        // 3. Appearance
        m.addSubMenu('Appearance', (appM) => {
            appM.addSubMenu('Fonts', (fontM) => {
                fontM.addItem('Auto Font Size', () => {
                    cfg.autoFontSize = !cfg.autoFontSize;
                    this.#dirtyFlags |= LcdTimerController.DIRTY.LAYOUT;
                }, { checked: cfg.autoFontSize });
                fontM.addSeparator();

                fontM.addSubMenu('Mode 0 (Timer)', (m0FontM) => {
                    m0FontM.addItem('Digital (Internal 7-Segment LCD)', () => {
                        cfg.clockFontName = 'Digital';
                        this.#dirtyFlags |= LcdTimerController.DIRTY.DIGITS | LcdTimerController.DIRTY.LAYOUT;
                        this.#digitSprites.invalidate();
                    }, { radio: cfg.clockFontName === 'Digital' });
                    m0FontM.addItem(`Custom: ${cfg.clockFontName !== 'Digital' ? cfg.clockFontName : 'Digital-7 Mono'}...`, () => {
                        const cur = cfg.clockFontName === 'Digital' ? 'Digital-7 Mono' : cfg.clockFontName;
                        const f = GdiUtils.prompt('Clock Font Name (Installed Font):', 'Font Selection', cur);
                        if (!this.isLive()) return;
                        if (f?.trim()) {
                            cfg.clockFontName = f.trim();
                            this.#dirtyFlags |= LcdTimerController.DIRTY.DIGITS | LcdTimerController.DIRTY.LAYOUT;
                            this.#digitSprites.invalidate();
                        }
                    }, { radio: cfg.clockFontName !== 'Digital' });
                    m0FontM.addSeparator();

                    m0FontM.addItem('Italic (5\u00B0 Slanted)', () => {
                        cfg.italicSlant = !cfg.italicSlant;
                        this.#dirtyFlags |= LcdTimerController.DIRTY.DIGITS | LcdTimerController.DIRTY.LAYOUT;
                        this.#digitSprites.invalidate();
                    }, { checked: cfg.italicSlant });
                    m0FontM.addSeparator();

                    m0FontM.addItem('Codec Font...', () => {
                        const f = GdiUtils.prompt('Codec Font Name:', 'Font Selection', cfg.codecFontName);
                        if (!this.isLive()) return;
                        if (f?.trim()) {
                            cfg.codecFontName = f.trim();
                            this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
                            this.#mode1Cache.invalidate();
                        }
                    });
                    m0FontM.addItem('Tech Font...', () => {
                        const f = GdiUtils.prompt('Tech Details Font Name:', 'Font Selection', cfg.techFontName);
                        if (!this.isLive()) return;
                        if (f?.trim()) { cfg.techFontName = f.trim(); this.#dirtyFlags |= LcdTimerController.DIRTY.LAYOUT; }
                    });
                    m0FontM.addSeparator();

                    m0FontM.addItem(`Clock Font Size (${cfg.clockFontSize}pt)...`, () => {
                        const s = GdiUtils.prompt('Clock Font Size (pt):', 'Font Size', cfg.clockFontSize);
                        if (!this.isLive()) return;
                        const n = parseStrictInt(s);
                        if (n !== null) {
                            cfg.clockFontSize = GdiUtils.clamp(n, 8, 120);
                            this.#dirtyFlags |= LcdTimerController.DIRTY.DIGITS | LcdTimerController.DIRTY.LAYOUT;
                            this.#digitSprites.invalidate();
                        }
                    }, { disabled: cfg.autoFontSize });
                    m0FontM.addItem('Codec Font Size...', () => {
                        const s = GdiUtils.prompt('Codec Font Size (pt):', 'Font Size', cfg.codecFontSize);
                        if (!this.isLive()) return;
                        const n = parseStrictInt(s);
                        if (n !== null) {
                            cfg.codecFontSize = GdiUtils.clamp(n, 8, 80);
                            this.#dirtyFlags |= LcdTimerController.DIRTY.LAYOUT;
                        }
                    }, { disabled: cfg.autoFontSize });
                    m0FontM.addItem('Tech Font Size...', () => {
                        const s = GdiUtils.prompt('Tech Font Size (pt):', 'Font Size', cfg.techFontSize);
                        if (!this.isLive()) return;
                        const n = parseStrictInt(s);
                        if (n !== null) {
                            cfg.techFontSize = GdiUtils.clamp(n, 8, 80);
                            this.#dirtyFlags |= LcdTimerController.DIRTY.LAYOUT;
                        }
                    }, { disabled: cfg.autoFontSize });
                }, cfg.displayMode !== 0);

                fontM.addSubMenu('Mode 1 (Text)', (m1FontM) => {
                    m1FontM.addItem('Text Row Font...', () => {
                        const f = GdiUtils.prompt('Mode 1 Text Font Name:', 'Font Selection', cfg.textRowFontName);
                        if (!this.isLive()) return;
                        if (f?.trim()) {
                            cfg.textRowFontName = f.trim();
                            this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
                            this.#mode1Cache.invalidate();
                        }
                    });
                    m1FontM.addItem('Text Row Font Size...', () => {
                        const s = GdiUtils.prompt('Mode 1 Text Font Size (pt):', 'Font Size', cfg.textRowFontSize);
                        if (!this.isLive()) return;
                        const n = parseStrictInt(s);
                        if (n !== null) {
                            cfg.textRowFontSize = GdiUtils.clamp(n, 8, 100);
                            this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
                            this.#mode1Cache.invalidate();
                        }
                    }, { disabled: cfg.autoFontSize });
                    m1FontM.addItem(`Codec Font Size (Current: ${cfg.m1CodecFontSize > 0 ? cfg.m1CodecFontSize + 'pt' : 'Auto'})...`, () => {
                        const s = GdiUtils.prompt('Mode 1 Codec Font Size (pt, 0=auto):', 'Font Size', cfg.m1CodecFontSize);
                        if (!this.isLive()) return;
                        const n = parseStrictInt(s);
                        if (n !== null) {
                            cfg.m1CodecFontSize = GdiUtils.clamp(n, 0, 80);
                            this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
                            this.#mode1Cache.invalidate();
                        }
                    });
                }, cfg.displayMode !== 1);
            });

            appM.addSeparator();

            appM.addSubMenu('CRT Mode', (crtM) => {
                const curvPresets = [0, 25, 50, 75, 100];
                const bezPresets  = [6, 10, 16, 24];

                crtM.addItem('Enable CRT Mode\tCtrl+Shift+C', () => this.toggleCrtMode(), { checked: cfg.crtMode });
                crtM.addItem('Phosphor Bloom / RGB Fringe', () => {
                    cfg.crtGlow = !cfg.crtGlow;
                    this.applyCrtChange({ glowChanged: true, repaint: false });
                }, { checked: cfg.crtGlow, disabled: !cfg.crtMode });
                crtM.addItem(`Adjust Phosphor Bloom... (${cfg.crtGlowLevel}%)`, () => {
                    if (!cfg.crtMode || !cfg.crtGlow) {
                        const wasOff = !cfg.crtMode;
                        cfg.crtMode = true;
                        cfg.crtGlow = true;
                        this.applyCrtChange({
                            layoutChanged:  wasOff && (cfg.crtBezel | 0) >= 2,
                            paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0,
                            glowChanged:    true,
                            repaint:        false
                        });
                    }
                    this.#positionAdjustMode = null;
                    this.#opacityTarget = 'CrtGlowLevel';
                });
                crtM.addItem('Top Glass Sheen', () => {
                    cfg.crtGlare = !cfg.crtGlare;
                    this.applyCrtChange({ repaint: false });
                }, { checked: cfg.crtGlare, disabled: !cfg.crtMode });
                crtM.addSeparator();

                crtM.addSubMenu('Phosphor Profile', (phM) => {
                    CrtOverlayEngine.PHOSPHORS.forEach((p, i) => {
                        phM.addItem(p.name, () => {
                            const wasOff = !cfg.crtMode;
                            const palChanged = (cfg.crtPhosphor !== i) || (wasOff && i > 0);
                            cfg.crtPhosphor = i;
                            cfg.crtMode = true;
                            this.applyCrtChange({
                                layoutChanged:  wasOff && (cfg.crtBezel | 0) >= 2,
                                paletteChanged: palChanged,
                                glowChanged:    Boolean(cfg.crtGlow && palChanged),
                                repaint:        false
                            });
                        }, { radio: cfg.crtMode && cfg.crtPhosphor === i });
                    });
                });
                crtM.addSubMenu('Mask Type', (mkM) => {
                    CrtOverlayEngine.MASK_LABELS.forEach((lbl, i) => {
                        mkM.addItem(lbl, () => {
                            const wasOff = !cfg.crtMode;
                            cfg.crtMaskType = i;
                            cfg.crtMode = true;
                            this.applyCrtChange({
                                layoutChanged:  wasOff && (cfg.crtBezel | 0) >= 2,
                                paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0,
                                glowChanged:    wasOff && Boolean(cfg.crtGlow),
                                repaint:        false
                            });
                        }, { radio: cfg.crtMode && cfg.crtMaskType === i });
                    });
                });
                crtM.addSubMenu('Scanlines', (slM) => {
                    slM.addItem('Off', () => {
                        const wasOff = !cfg.crtMode;
                        cfg.crtScanlines = false;
                        cfg.crtMode = true;
                        this.applyCrtChange({
                            layoutChanged:  wasOff && (cfg.crtBezel | 0) >= 2,
                            paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0,
                            glowChanged:    wasOff && Boolean(cfg.crtGlow),
                            repaint:        false
                        });
                    }, { radio: cfg.crtMode && !cfg.crtScanlines });
                    slM.addSeparator();
                    CrtOverlayEngine.SCANLINE_LABELS.forEach((lbl, i) => {
                        slM.addItem(lbl, () => {
                            const wasOff = !cfg.crtMode;
                            cfg.crtScanlines = true;
                            cfg.crtScanlineLevel = i;
                            cfg.crtMode = true;
                            this.applyCrtChange({
                                layoutChanged:  wasOff && (cfg.crtBezel | 0) >= 2,
                                paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0,
                                glowChanged:    wasOff && Boolean(cfg.crtGlow),
                                repaint:        false
                            });
                        }, { radio: cfg.crtMode && cfg.crtScanlines && cfg.crtScanlineLevel === i });
                    });
                });
                crtM.addSubMenu('CRT Bezel', (bzM) => {
                    CrtOverlayEngine.BEZEL_LABELS.forEach((lbl, i) => {
                        bzM.addItem(lbl, () => {
                            const wasOff = !cfg.crtMode;
                            const oldInset = CrtOverlayEngine.getBezelInset(cfg);
                            cfg.crtBezel = i;
                            cfg.crtMode = true;
                            const newInset = CrtOverlayEngine.getBezelInset(cfg);
                            this.applyCrtChange({
                                layoutChanged:  oldInset !== newInset,
                                paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0,
                                glowChanged:    wasOff && Boolean(cfg.crtGlow),
                                repaint:        false
                            });
                        }, { radio: cfg.crtMode && cfg.crtBezel === i });
                    });
                    bzM.addSeparator();
                    bzM.addItem(`Adjust Bezel Size... (${cfg.crtBezelSize}px)`, () => {
                        if (!cfg.crtMode) {
                            cfg.crtMode = true;
                            this.applyCrtChange({
                                layoutChanged:  (cfg.crtBezel | 0) >= 2,
                                paletteChanged: (cfg.crtPhosphor | 0) > 0,
                                glowChanged:    Boolean(cfg.crtGlow),
                                repaint:        false
                            });
                        }
                        this.#positionAdjustMode = null;
                        this.#opacityTarget = 'CrtBezelSize';
                    }, { radio: cfg.crtMode && cfg.crtBezel >= 2 && !bezPresets.includes(cfg.crtBezelSize), disabled: cfg.crtBezel < 2 });
                    bzM.addSeparator();
                    bezPresets.forEach((px) => {
                        bzM.addItem(`${px}px`, () => {
                            const wasOff = !cfg.crtMode;
                            cfg.crtBezelSize = px;
                            cfg.crtMode = true;
                            this.applyCrtChange({
                                layoutChanged:  true,
                                paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0,
                                glowChanged:    wasOff && Boolean(cfg.crtGlow),
                                repaint:        false
                            });
                        }, { radio: cfg.crtMode && cfg.crtBezel >= 2 && cfg.crtBezelSize === px, disabled: cfg.crtBezel < 2 });
                    });
                });
                crtM.addSubMenu('Screen Curvature', (cvM) => {
                    cvM.addItem(`Adjust Curvature... (${cfg.crtCurvature}%)`, () => {
                        if (!cfg.crtMode) {
                            cfg.crtMode = true;
                            this.applyCrtChange({
                                layoutChanged:  (cfg.crtBezel | 0) >= 2,
                                paletteChanged: (cfg.crtPhosphor | 0) > 0,
                                glowChanged:    Boolean(cfg.crtGlow),
                                repaint:        false
                            });
                        }
                        this.#positionAdjustMode = null;
                        this.#opacityTarget = 'CrtCurvature';
                    }, { radio: cfg.crtMode && !curvPresets.includes(cfg.crtCurvature) });
                    cvM.addSeparator();
                    [
                        ['0% (Flat)',       0],
                        ['25% (Subtle)',   25],
                        ['50% (Classic)',  50],
                        ['75% (Deep)',     75],
                        ['100% (Arcade)', 100]
                    ].forEach(([lbl, pct]) => {
                        cvM.addItem(lbl, () => {
                            const wasOff = !cfg.crtMode;
                            cfg.crtCurvature = pct;
                            cfg.crtMode = true;
                            this.applyCrtChange({
                                layoutChanged:  wasOff && (cfg.crtBezel | 0) >= 2,
                                paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0,
                                glowChanged:    wasOff && Boolean(cfg.crtGlow),
                                repaint:        false
                            });
                        }, { radio: cfg.crtMode && cfg.crtCurvature === pct });
                    });
                });
                crtM.addSubMenu('Vignette', (vgM) => {
                    CrtOverlayEngine.VIGNETTE_LABELS.forEach((lbl, i) => {
                        vgM.addItem(lbl, () => {
                            const wasOff = !cfg.crtMode;
                            cfg.crtVignette = i;
                            cfg.crtMode = true;
                            this.applyCrtChange({
                                layoutChanged:  wasOff && (cfg.crtBezel | 0) >= 2,
                                paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0,
                                glowChanged:    wasOff && Boolean(cfg.crtGlow),
                                repaint:        false
                            });
                        }, { radio: cfg.crtMode && cfg.crtVignette === i });
                    });
                });
            });

            appM.addSubMenu('Overlays & FX', (fxM) => {
                fxM.addItem('Disable All Overlays', () => {
                    cfg.overlayAllOff = !cfg.overlayAllOff;
                    this.#dirtyFlags |= LcdTimerController.DIRTY.OVERLAY;
                    this.#backplate.invalidateOverlay();
                }, { checked: cfg.overlayAllOff });
                fxM.addSeparator();

                fxM.addItem('Ghost Segments', () => {
                    cfg.showGhost = !cfg.showGhost;
                    this.#dirtyFlags |= LcdTimerController.DIRTY.LAYOUT;
                }, { checked: cfg.showGhost });

                fxM.addItem('LCD Reflection', () => {
                    cfg.useReflection = !cfg.useReflection;
                    this.#dirtyFlags |= LcdTimerController.DIRTY.OVERLAY;
                    this.#backplate.invalidateOverlay();
                }, { checked: cfg.useReflection });

                fxM.addItem('Segment Shadow', () => {
                    cfg.showShadow = !cfg.showShadow;
                    this.#dirtyFlags |= LcdTimerController.DIRTY.DIGITS | LcdTimerController.DIRTY.LAYOUT;
                    this.#digitSprites.invalidate();
                }, { checked: cfg.showShadow });

                fxM.addItem('CRT Glow', () => {
                    cfg.showGlow = !cfg.showGlow;
                    this.#dirtyFlags |= LcdTimerController.DIRTY.DIGITS | LcdTimerController.DIRTY.LAYOUT;
                    this.#digitSprites.invalidate();
                }, { checked: cfg.showGlow });

                fxM.addItem('CRT Scanlines', () => {
                    cfg.showScanlines = !cfg.showScanlines;
                    this.#dirtyFlags |= LcdTimerController.DIRTY.OVERLAY;
                    this.#backplate.invalidateOverlay();
                }, { checked: cfg.showScanlines && !crtScanActive, disabled: crtScanActive });

                fxM.addItem('Phosphor Mask', () => {
                    cfg.showPhosphor = !cfg.showPhosphor;
                    this.#dirtyFlags |= LcdTimerController.DIRTY.OVERLAY;
                    this.#backplate.invalidateOverlay();
                }, { checked: cfg.showPhosphor && !cfg.crtMode, disabled: cfg.crtMode });

                fxM.addSeparator();
                fxM.addSubMenu('Adjust Opacities', (opacityM) => {
                    ['Clock', 'Ghost', 'Tech', 'Border', 'Background', 'Reflection', 'Shadow', 'Glow', 'Scanlines', 'Phosphor']
                        .forEach((n) => {
                            const disabled = (n === 'Scanlines' && crtScanActive) || (n === 'Phosphor' && cfg.crtMode);
                            opacityM.addItem(n, () => { this.#opacityTarget = n; }, { disabled });
                        });
                });
            });

            appM.addSubMenu('Frame / Padding', (frameM) => {
                frameM.addSubMenu('Procedural Bezel', (procM) => {
                    ProceduralBezelEngine.PRESET_NAMES.forEach((name, i) => {
                        if (i === 1 || i === 5 || i === 10 || i === 14) procM.addSeparator();
                        procM.addItem(name, () => {
                            cfg.procBezelMode = i;
                            this.#procBezel.invalidate();
                            this.#crtEngine.invalidate();
                            this.#dirtyFlags |= (LcdTimerController.DIRTY.LAYOUT | LcdTimerController.DIRTY.MODE1);
                            this.#mode1Cache.invalidate();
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
                            const next = pickNormColor(cfg.procBezelFrameColor);
                            if (next !== null) {
                                cfg.procBezelFrameColor = next;
                                cfg.procBezelColorMode = ProceduralBezelEngine.FRAME_COLORS.length;
                                this.#procBezel.invalidate();
                            }
                        }, { radio: cfg.procBezelColorMode === ProceduralBezelEngine.FRAME_COLORS.length });
                    }, cfg.procBezelMode === 0);

                    procM.addSubMenu('Accent / Pinstripe Colour', (aColM) => {
                        aColM.addItem('Sync with Active LCD Theme Color', () => {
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
                            const next = pickNormColor(cfg.procBezelColor);
                            if (next !== null) {
                                cfg.procBezelColor = next;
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
                    procM.addItem(`Frame Thickness... (${cfg.procBezelSize}px)`, () => {
                        this.#positionAdjustMode = null;
                        this.#opacityTarget = 'ProcBezelSize';
                    }, { disabled: cfg.procBezelMode === 0 });
                });

                frameM.addSubMenu('Bezel / Overlay', (bzM) => {
                    const curClean = this.#stripBezelExt(cfg.bezelFile).toLowerCase();
                    const bezelActive = Boolean(cfg.bezelEnabled && curClean);
                    const curBzIdx = bezelActive
                        ? bezelNames.findIndex(n => n.toLowerCase() === curClean)
                        : -1;

                    bzM.addItem('Enable Bezel Frame', () => {
                        cfg.bezelEnabled = !cfg.bezelEnabled;
                        if (cfg.bezelEnabled && !cfg.bezelFile && bezelNames.length > 0) {
                            cfg.bezelFile = bezelNames[0];
                        }
                        this.loadBezel(true);
                        this.saveAll();
                    }, { checked: bezelActive });

                    bzM.addSeparator();

                    bzM.addItem('None (No Bezel)', () => {
                        cfg.bezelEnabled = false;
                        cfg.bezelFile = '';
                        this.loadBezel();
                    }, { radio: !bezelActive });

                    if (bezelNames.length > 0) {
                        bzM.addSeparator();
                        bezelNames.forEach((name, bi) => {
                            bzM.addItem(name, () => {
                                cfg.bezelEnabled = true;
                                cfg.bezelFile = name;
                                this.loadBezel(true);
                            }, { radio: curBzIdx === bi });
                        });
                    }

                    bzM.addSeparator();
                    bzM.addItem('Set Bezel Folder...', () => {
                        const f = GdiUtils.prompt('Enter folder path containing bezel/overlay images:', 'Set Bezel Folder', cfg.bezelFolder);
                        if (!this.isLive()) return;
                        if (f !== null) {
                            const cleaned = GdiUtils.sanitizePath(f);
                            const resolved = this.resolveProfileFolder(cleaned);
                            if (resolved && utils.IsDirectory(resolved)) {
                                cfg.bezelFolder = cleaned;
                                this.#cachedBezelImages = null;
                                this.#cachedBezelFolder = null;
                                this.loadBezel(true);
                            } else if (cleaned) {
                                this.#showToast('Bezel folder not found');
                            }
                        }
                    });
                    bzM.addItem('Reload Bezel List', () => {
                        this.#cachedBezelImages = null;
                        this.#cachedBezelFolder = null;
                        this.loadBezel(true);
                    });
                });

                frameM.addSubMenu('Border', (borderM) => {
                    borderM.addItem(`Set Border Size... (Current: ${cfg.borderMode}px)`, () => {
                        this.#positionAdjustMode = null;
                        this.#opacityTarget = 'BorderSize';
                    });
                    borderM.addSeparator();
                    borderM.addItem('Use Custom Border Color', () => {
                        cfg.useCustomBorder = !cfg.useCustomBorder;
                        this.#backplate.invalidateFrame();
                    }, { checked: cfg.useCustomBorder });
                    borderM.addItem('Setup Custom Border Color...', () => {
                        const next = pickNormColor(cfg.custBorder);
                        if (next !== null) {
                            cfg.custBorder = next;
                            cfg.useCustomBorder = true;
                            this.#backplate.invalidateFrame();
                        }
                    });
                });

                frameM.addSubMenu('Padding', (padM) => {
                    padM.addItem(`Left Padding... (${cfg.padLeft}px)`,     () => { this.#positionAdjustMode = null; this.#opacityTarget = 'PadLeft'; });
                    padM.addItem(`Right Padding... (${cfg.padRight}px)`,   () => { this.#positionAdjustMode = null; this.#opacityTarget = 'PadRight'; });
                    padM.addItem(`Top Padding... (${cfg.padTop}px)`,       () => { this.#positionAdjustMode = null; this.#opacityTarget = 'PadTop'; });
                    padM.addItem(`Bottom Padding... (${cfg.padBottom}px)`, () => { this.#positionAdjustMode = null; this.#opacityTarget = 'PadBottom'; });
                });
            });
        });

        // 4. Presets
        m.addSubMenu('Presets', (presetM) => {
            presetM.addSubMenu('Load', (loadM) => {
                [1, 2, 3].forEach((i) => {
                    const hasPreset = Boolean(window.GetProperty(`LCD.Preset${i}`, null));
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

        // 5. Maintenance
        m.addSubMenu('Maintenance', (maintM) => {
            maintM.addItem('Reset Visual Settings to Defaults', () => {
                this.config = SettingsSchema.reset(this.config, { includeResetAll: false, defaults: LcdTimerController.DEFAULTS });
                if (!this.config.bezelFolder) this.config.bezelFolder = LcdTimerController.DEFAULTS.bezelFolder;
                this.#positionAdjustMode = null;
                this.#opacityTarget = null;
                this.#dirtyFlags = LcdTimerController.DIRTY.ALL;
                this.#backplate.invalidate();
                this.#crtEngine.invalidate();
                this.#procBezel.invalidate();
                this.#digitSprites.invalidate();
                this.#mode1Cache.invalidate();
                this.loadBezel();
                this.startTimers();
                if (this.config.displayMode === 0) this.refreshClock(true, false);
            });
            maintM.addItem('Factory Reset (All Settings & Overlays)...', () => {
                const confirm = GdiUtils.prompt('Type YES to reset all settings, custom colors and bezel paths to factory defaults:', 'Confirm Factory Reset', '');
                if (!this.isLive()) return;
                if (confirm?.trim().toUpperCase() === 'YES') {
                    if (this.#saveTimeout) {
                        window.ClearTimeout(this.#saveTimeout);
                        this.#saveTimeout = null;
                    }
                    for (let p = 1; p <= 3; p++) window.SetProperty(`LCD.Preset${p}`, null);
                    this.config = SettingsSchema.reset(this.config, { includeResetAll: true, defaults: LcdTimerController.DEFAULTS });
                    this.saveAll();
                    this.#positionAdjustMode = null;
                    this.#opacityTarget = null;
                    this.#cachedBezelImages = null;
                    this.#cachedBezelFolder = null;
                    this.loadBezel();
                    this.#dirtyFlags = LcdTimerController.DIRTY.ALL;
                    this.#backplate.invalidate();
                    this.#crtEngine.invalidate();
                    this.#procBezel.invalidate();
                    this.#digitSprites.invalidate();
                    this.#mode1Cache.invalidate();
                    this.startTimers();
                    if (this.config.displayMode === 0) this.refreshClock(true, false);
                }
            });
        });

        const selected = m.track(x, y);
        if (!this.isLive() || selected === 0) return true;

        this.requestSave();
        this.requestRepaint();
        return true;
    }

    onColoursChanged() {
        // Panel uses internal THEMES / custom colours / CRT phosphor palettes exclusively.
    }

    onFontChanged() {
        if (!this.isLive()) return;
        const dpiChanged = GdiUtils.refreshDpi();
        this.#dpiScale = GdiUtils.dpiScale;
        if (dpiChanged) {
            window.MinWidth  = GdiUtils.scale(120);
            window.MinHeight = GdiUtils.scale(36);
        }
        this.#fonts.clear();
        this.#dirtyFlags = LcdTimerController.DIRTY.ALL;
        this.#digitSprites.invalidate();
        this.#mode1Cache.invalidate();
        this.#backplate.invalidate();
        this.#crtEngine.invalidate();
        this.#procBezel.invalidate();
        this.requestRepaint();
    }

    onNotifyData(name, info) {
        if (!this.isLive()) return;
        if (name === 'LcdThemeSync' && info !== null && info !== undefined) {
            if (!this.config.syncTheme) return;
            const themeName = String(info);
            this.setThemeByName(themeName, false);
        }
    }

    dispose() {
        if (this.#lifecycle === LcdTimerController.LIFECYCLE.SHUTDOWN) return;
        if (this.#saveTimeout) {
            window.ClearTimeout(this.#saveTimeout);
            this.#saveTimeout = null;
            this.saveAll();
        }
        this.#lifecycle = LcdTimerController.LIFECYCLE.SHUTDOWN;
        this.stopTimers();

        if (this.#initTimer)          { window.ClearTimeout(this.#initTimer);          this.#initTimer = null; }
        if (this.#repaintTimer)       { window.ClearTimeout(this.#repaintTimer);       this.#repaintTimer = null; }
        if (this.#clickTimer)         { window.ClearTimeout(this.#clickTimer);         this.#clickTimer = null; }
        if (this.#bezelNotifyTimeout) { window.ClearTimeout(this.#bezelNotifyTimeout); this.#bezelNotifyTimeout = null; }

        this.#backplate.dispose();
        this.#crtEngine.dispose();
        this.#procBezel.dispose();
        this.#digitSprites.dispose();
        this.#mode1Cache.dispose();
        if (this.#bezelBmp) { try { this.#bezelBmp.Dispose(); } catch {} this.#bezelBmp = null; }
        this.#fonts.clear();
        this.#cachedBezelImages = null;
        this.#cachedBezelFolder = null;
        this.#positionAdjustMode = null;
        this.#opacityTarget = null;
        this.#bezelNotifyText = '';
        this.#lastTimeStr = '';
        this.#lastSizeW = 0;
        this.#lastSizeH = 0;
    }
}

// ============================================================================================
// 8. SMP GLOBAL HOOKS & DISPATCH
// ============================================================================================
const app = new LcdTimerController();

function on_paint(gr) {
    app.onPaint(gr);
}

function on_size() {
    app.onSize();
}

function on_playback_starting() {
    if (!app.isLive()) return;
    const infoChanged = app.updateInfo();
    app.startTimers();
    app.refreshClock(true, !infoChanged);
    if (infoChanged || app.config.displayMode === 1) app.requestRepaint();
}

function on_playback_new_track() {
    if (!app.isLive()) return;
    const infoChanged = app.updateInfo();
    app.startTimers();
    app.refreshClock(true, !infoChanged);
    if (infoChanged || app.config.displayMode === 1) app.requestRepaint();
}

function on_playback_stop(reason) {
    if (!app.isLive()) return;
    app.stopTimers();
    if (reason !== 2) {
        app.updateInfo();
        app.requestRepaint();
    }
}

function on_playback_pause(status) {
    if (!app.isLive()) return;
    app.startTimers();
    if (!status) app.refreshClock(true, false);
    app.requestRepaint();
}

function on_playback_seek() {
    if (!app.isLive()) return;
    app.refreshClock(true, true);
}

function on_playback_time(time) {
    if (!app.isLive()) return;
    app.refreshClock(false);
}

function on_colours_changed() {
    app.onColoursChanged();
}

function on_font_changed() {
    app.onFontChanged();
}

function on_metadb_changed(handles, fromhook) {
    if (fromhook || !app.isLive() || (!fb.IsPlaying && !fb.IsPaused)) return;
    try {
        const np = fb.GetNowPlaying();
        if (np && (!handles || handles.Find(np) !== -1)) {
            if (app.updateInfo()) app.requestRepaint();
        }
    } catch {}
}

function on_mouse_wheel(step) {
    return app.onMouseWheel(step);
}

function on_mouse_lbtn_dblclk() {
    app.onLbtnDblClk();
}

function on_mouse_lbtn_up() {
    app.onLbtnUp();
}

function on_mouse_rbtn_up(x, y, mask) {
    if (!app?.isLive()) return false;
    if (mask & 4) return false;
    return app.showContextMenu(x, y);
}

function on_key_down(vkey) {
    return app.onKeyDown(vkey);
}

function on_notify_data(name, info) {
    app.onNotifyData(name, info);
}

function on_script_unload() {
    if (app && typeof app.dispose === 'function') app.dispose();
}

// Initialize Controller
app.init();