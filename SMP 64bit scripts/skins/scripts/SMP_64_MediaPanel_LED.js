'use strict';
		   // ============== AUTHOR L.E.D. ============== \\
		  // ==-== Panel Artwork and Trackinfo v5.5  ==-== \\
         // = Media Bar + 5 Text Modes + CRT + Bezels  = \\

  // ===================*** Foobar2000 64bit ***================== \\
 // ======= For Spider Monkey Panel 64bit, author: marc2003 ======= \\
// === SMP 64bit script samples StackBlur+Panel, author:marc2003 === \\

/* 
 * Custom License for foobar2000 Themes
 * Copyright (c) 2026 [L.E.D.]
 * Allowed: Non-commercial use and modification.
 * Prohibited: Paid products/themes, subscriptions, or cloud-bundled services.
 */

window.DefineScript('SMP 64bit Media Panel LED', { 
    author: 'L.E.D.', 
    version: '5.5',
    features: { grab_focus: true } 
});

if ('DrawMode' in window) window.DrawMode = 0; // 0 = GDI+, 1 = Direct2D
window.DlgCode = 0x0004; // DLGC_WANTALLKEYS: Captures arrow keys and modifier shortcuts

// ============================================================================================
// 1. HELPERS, MENU BUILDER, ASYNC LOADER, SETTINGS SCHEMA & MATH UTILITIES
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

    static getLuminance(col) {
        const r = (col >>> 16) & 0xFF;
        const g = (col >>> 8) & 0xFF;
        const b = col & 0xFF;
        return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    }

    static ensureMinLuminance(col, minLum = 0.45) {
        let r = (col >>> 16) & 0xFF;
        let g = (col >>> 8) & 0xFF;
        let b = col & 0xFF;
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (lum >= minLum) return (0xFF000000 | col) >>> 0;
        const ratio = Math.min(0.85, (minLum - lum) / Math.max(0.01, 1 - lum));
        r = Math.round(r + (255 - r) * ratio);
        g = Math.round(g + (255 - g) * ratio);
        b = Math.round(b + (255 - b) * ratio);
        return this.RGB(r, g, b);
    }

    static formatTime(sec) {
        if (!Number.isFinite(sec) || sec < 0) return '0:00';
        const s = Math.floor(sec);
        const hrs = Math.floor(s / 3600);
        const mins = Math.floor((s % 3600) / 60);
        const secs = s % 60;
        const pad2 = n => (n < 10 ? `0${n}` : `${n}`);
        return hrs > 0 ? `${hrs}:${pad2(mins)}:${pad2(secs)}` : `${mins}:${pad2(secs)}`;
    }

    static basename(path) {
        const s = String(path || '');
        const idx = Math.max(s.lastIndexOf('\\'), s.lastIndexOf('/'));
        return idx === -1 ? s : s.substring(idx + 1);
    }

    static dirname(path) {
        const s = String(path || '');
        const idx = Math.max(s.lastIndexOf('\\'), s.lastIndexOf('/'));
        return idx > 0 ? s.substring(0, idx) : '';
    }

    static stripExt(name, exts) {
        const s = String(name ?? '');
        const low = s.toLowerCase();
        for (let i = 0; i < exts.length; i++) {
            if (low.endsWith(exts[i])) return s.slice(0, -exts[i].length);
        }
        return s;
    }

    static sanitizePath(str) {
        if (!str || typeof str !== 'string') return '';
        const clean = str.replace(/^["']+|["']+$/g, '').trim();
        if (/^[a-zA-Z]:[\\\/]?$/.test(clean)) return clean.substring(0, 2) + '\\';
        if (/^\\\\[^\\]+\\[^\\]+[\\\/]?$/.test(clean)) return clean.replace(/[\\\/]+$/, '') + '\\';
        return clean.replace(/[\/\\]+$/, '');
    }

    static normalize(str) {
        if (!str) return '';
        return str.toLowerCase()
            .replace(/[\(\[\{][^\)\]\}]*[\)\]\}]/g, ' ')
            .replace(/[\/\\:*?"<>|\-_.,;!+=&^%$#@~`]/g, ' ')
            .replace(/\s+/g, ' ')
            .trim();
    }

    static escapeMenuLabel(str) {
        return String(str ?? '').replace(/(?<!&)&(?!&)/g, '&&');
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

    static setClipboard(text) {
        const str = String(text ?? '');
        if (!str) return false;
        try {
            if (typeof utils.SetClipboardText === 'function') {
                utils.SetClipboardText(str);
                return true;
            }
        } catch {}
        return false;
    }

    static getClipboard() {
        try {
            if (typeof utils.GetClipboardText === 'function') {
                return String(utils.GetClipboardText() || '');
            }
        } catch {}
        return '';
    }

    static prompt(promptText, titleText, defaultVal) {
        try {
            const res = utils.InputBox(window.ID, promptText, titleText, String(defaultVal ?? ''), true);
            return (res === null || res === undefined) ? null : res;
        } catch {
            return null;
        }
    }

    static parseStrictInt(raw) {
        if (raw === null || raw === undefined) return null;
        const trimmed = String(raw).trim();
        if (trimmed === '') return null;
        const n = Number(trimmed);
        return Number.isFinite(n) ? Math.round(n) : null;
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

        // Radio options use the menu's radio-check mechanism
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
    static VALID_FLOATS            = ['left', 'right', 'top', 'bottom', 'stretch'];
    static VALID_MEDIA_STYLES      = ['docked', 'autohide'];
    static VALID_MEDIA_POSITIONS   = ['bottom', 'center', 'top'];
    static VALID_MEDIA_SIZES       = ['compact', 'normal', 'large', 'veryLarge', 'fill'];
    static VALID_MEDIA_BAR_LAYOUTS = ['auto', 'single', 'two'];
    static VALID_MEDIA_DOCK_SCOPES = ['auto', 'full', 'text'];
    static VALID_MEDIA_BACKDROPS   = ['glass', 'solid', 'minimal'];
    static VALID_MEDIA_ACCENTS     = ['phosphor', 'textTheme', 'artwork', 'auto', 'white'];
    static VALID_MEDIA_LAYERS      = ['under', 'above'];
    static VALID_MEDIA_VU_STYLES   = ['bar', 'twin', 'spectrum', 'needle'];
    static VALID_DBLCLICK_ACTIONS  = ['imageMode', 'pictureViewer', 'openFolder', 'none'];
    static VALID_ART_TYPES         = [0, 1, 2, 4]; // 0=Front, 1=Back, 2=Disc, 4=Artist
    static VALID_CLOCK_DELAYS      = [0, 30, 60, 300, 600];

    static FIELDS = [
        // Album Art & Layout
        { key: 'albumArtEnabled',        prop: 'PA.AlbumArtEnabled',        type: 'bool',  def: true },
        { key: 'albumArtFloat',          prop: 'PA.AlbumArtFloat',          type: 'enum',  def: 'left', values: SettingsSchema.VALID_FLOATS },
        { key: 'albumArtPadding',        prop: 'PA.AlbumArtPadding',        type: 'int',   def: 0,    min: 0,   max: 100 },
        { key: 'artTypeId',              prop: 'PA.ArtTypeId',              type: 'int',   def: 0,    min: 0,   max: 4, values: SettingsSchema.VALID_ART_TYPES },
        { key: 'artCrossfadeEnabled',    prop: 'PA.ArtCrossfadeEnabled',    type: 'bool',  def: false },
        { key: 'vinylDiscPeek',          prop: 'PA.VinylDiscPeek',          type: 'bool',  def: false },
        { key: 'vinylSpin',              prop: 'PA.VinylSpin',              type: 'bool',  def: false },
        { key: 'dblClickAction',         prop: 'PA.DblClickAction',         type: 'enum',  def: 'imageMode', values: SettingsSchema.VALID_DBLCLICK_ACTIONS },
        { key: 'onlineArtEnabled',       prop: 'PA.OnlineArtEnabled',       type: 'bool',  def: false },
        { key: 'padLeft',                prop: 'PA.PadLeft',                type: 'int',   def: 10,   min: 0,   max: 100 },
        { key: 'padRight',               prop: 'PA.PadRight',               type: 'int',   def: 10,   min: 0,   max: 100 },
        { key: 'padTop',                 prop: 'PA.PadTop',                 type: 'int',   def: 10,   min: 0,   max: 100 },
        { key: 'padBottom',              prop: 'PA.PadBottom',              type: 'int',   def: 10,   min: 0,   max: 100 },
        { key: 'borderSize',             prop: 'PA.BorderSize',             type: 'int',   def: 10,   min: 0,   max: 50 },
        { key: 'borderColor',            prop: 'PA.BorderColor',            type: 'color', def: GdiUtils.RGB(32, 32, 32) },
        { key: 'customFolderDepth',      prop: 'PA.CustomFolderDepth',      type: 'int',   def: 2,    min: 1,   max: 4 },

        // Backdrop
        { key: 'backgroundEnabled',      prop: 'PA.BackgroundEnabled',      type: 'bool',  def: true },
        { key: 'blurEnabled',            prop: 'PA.BlurEnabled',            type: 'bool',  def: true },
        { key: 'blurRadius',             prop: 'PA.BlurRadius',             type: 'int',   def: 240,  min: 0,   max: 254 },
        { key: 'darkenValue',            prop: 'PA.DarkenValue',            type: 'int',   def: 10,   min: 0,   max: 50 },
        { key: 'customBgColor',          prop: 'PA.CustomBgColor',          type: 'color', def: GdiUtils.RGB(25, 25, 25), legacyProp: 'PA.CustomBackgroundColor' },
        { key: 'bgUseUIColor',           prop: 'PA.BgUseUIColor',           type: 'bool',  def: false },

        // Overlays & Phosphor
        { key: 'showReflection',         prop: 'PA.ShowReflection',         type: 'bool',  def: true },
        { key: 'opReflection',           prop: 'PA.OpReflection',           type: 'int',   def: 25,   min: 0,   max: 255 },
        { key: 'showGlow',               prop: 'PA.ShowGlow',               type: 'bool',  def: false },
        { key: 'opGlow',                 prop: 'PA.OpGlow',                 type: 'int',   def: 80,   min: 0,   max: 255 },
        { key: 'showScanlines',          prop: 'PA.ShowScanlines',          type: 'bool',  def: false },
        { key: 'opScanlines',            prop: 'PA.OpScanlines',            type: 'int',   def: 100,  min: 0,   max: 255 },
        { key: 'showPhosphor',           prop: 'PA.ShowPhosphor',           type: 'bool',  def: true },
        { key: 'opPhosphor',             prop: 'PA.OpPhosphor',             type: 'int',   def: 20,   min: 0,   max: 255 },
        { key: 'phosphorTheme',          prop: 'PA.PhosphorTheme',          type: 'int',   def: 8,    min: 0,   max: 10 },
        { key: 'customPhosphorColor',    prop: 'PA.CustomPhosphorColor',    type: 'color', def: 0xFFFFFFFF, resetAll: true },
        { key: 'overlayAllOff',          prop: 'PA.OverlayAllOff',          type: 'bool',  def: false },

        // Track Text Display Modes & Suite LCD Theme Sync
        { key: 'textDisplayMode',        prop: 'PA.TextDisplayMode',        type: 'int',   def: 0,    min: 0,   max: 4 },
        { key: 'syncLcdTheme',           prop: 'PA.SyncLcdTheme',           type: 'bool',  def: false },
        { key: 'currentLcdTheme',        prop: 'PA.CurrentLcdTheme',        type: 'str',   def: 'Pioneer Amber', nonEmpty: true },
        { key: 'useCustomTextColor',     prop: 'PA.UseCustomTextColor',     type: 'bool',  def: false },
        { key: 'customTextColor',        prop: 'PA.CustomTextColor',        type: 'color', def: GdiUtils.RGB(0, 235, 255), resetAll: true },

        // CRT Mode (suite-standard) + Warm-up
        { key: 'crtMode',                prop: 'PA.CrtMode',                type: 'bool',  def: false },
        { key: 'crtWarmupEnabled',       prop: 'PA.CrtWarmupEnabled',       type: 'bool',  def: false },
        { key: 'crtPhosphor',            prop: 'PA.CrtPhosphor',            type: 'int',   def: 0,    min: 0,   max: 3 },
        { key: 'crtScanlines',           prop: 'PA.CrtScanlines',           type: 'bool',  def: true },
        { key: 'crtScanlineLevel',       prop: 'PA.CrtScanlineLevel',       type: 'int',   def: 0,    min: 0,   max: 2 },
        { key: 'crtMaskType',            prop: 'PA.CrtMaskType',            type: 'int',   def: 0,    min: 0,   max: 3 },
        { key: 'crtBezel',               prop: 'PA.CrtBezel',               type: 'int',   def: 2,    min: 0,   max: 4 },
        { key: 'crtBezelSize',           prop: 'PA.CrtBezelSize',           type: 'int',   def: 10,   min: 4,   max: 40 },
        { key: 'crtCurvature',           prop: 'PA.CrtCurvature',           type: 'int',   def: 30,   min: 0,   max: 100 },
        { key: 'crtVignette',            prop: 'PA.CrtVignette',            type: 'int',   def: 1,    min: 0,   max: 5 },
        { key: 'crtGlare',               prop: 'PA.CrtGlare',               type: 'bool',  def: false },
        { key: 'crtGlow',                prop: 'PA.CrtGlow',                type: 'bool',  def: true },
        { key: 'crtGlowLevel',           prop: 'PA.CrtGlowLevel',           type: 'int',   def: 35,   min: 0,   max: 100 },

        // Procedural Bezel Engine (suite-standard 20 presets)
        { key: 'procBezelMode',          prop: 'PA.ProcBezelMode',          type: 'int',   def: 0,    min: 0,   max: 19 },
        { key: 'procBezelSize',          prop: 'PA.ProcBezelSize',          type: 'int',   def: 14,   min: 4,   max: 40 },
        { key: 'procBezelColor',         prop: 'PA.ProcBezelColor',         type: 'color', def: GdiUtils.RGB(212, 175, 55), resetAll: true },
        { key: 'procBezelColorMode',     prop: 'PA.ProcBezelColorMode',     type: 'int',   def: 0,    min: 0,   max: 10 },
        { key: 'procBezelFrameColor',    prop: 'PA.ProcBezelFrameColor',    type: 'color', def: GdiUtils.RGB(64, 68, 76),   resetAll: true },
        { key: 'procBezelAccentSync',    prop: 'PA.ProcBezelAccentSync',    type: 'bool',  def: false },
        { key: 'procBezelUniform',       prop: 'PA.ProcBezelUniform',       type: 'bool',  def: false },

        // Typography, Marquee, Codec Specs, Custom TF & Glitch
        { key: 'textEnabled',            prop: 'PA.TextEnabled',            type: 'bool',  def: true },
        { key: 'marqueeEnabled',         prop: 'PA.MarqueeEnabled',         type: 'bool',  def: false },
        { key: 'showCodecSpecs',         prop: 'PA.ShowCodecSpecs',         type: 'bool',  def: false },
        { key: 'customTfEnabled',        prop: 'PA.CustomTfEnabled',        type: 'bool',  def: false },
        { key: 'layoutAlignV',           prop: 'PA.LayoutAlignV',           type: 'int',   def: 0,    min: 0,   max: 2, legacyProp: 'PA.LayoutAlign' },
        { key: 'layoutAlignH',           prop: 'PA.LayoutAlignH',           type: 'int',   def: 1,    min: 0,   max: 2 },
        { key: 'textShadowEnabled',      prop: 'PA.TextShadowEnabled',      type: 'bool',  def: true },
        { key: 'extraInfoEnabled',       prop: 'PA.ExtraInfoEnabled',       type: 'bool',  def: true },
        { key: 'glitchEnabled',          prop: 'PA.GlitchEnabled',          type: 'bool',  def: true },
        { key: 'titleFontName',          prop: 'PA.TitleFontName',          type: 'str',   def: 'Segoe UI', nonEmpty: true },
        { key: 'titleFontSize',          prop: 'PA.TitleFontSize',          type: 'int',   def: 42,   min: 12,  max: 100 },
        { key: 'artistFontName',         prop: 'PA.ArtistFontName',         type: 'str',   def: 'Segoe UI', nonEmpty: true },
        { key: 'artistFontSize',         prop: 'PA.ArtistFontSize',         type: 'int',   def: 28,   min: 10,  max: 80 },
        { key: 'extraFontName',          prop: 'PA.ExtraFontName',          type: 'str',   def: 'Segoe UI', nonEmpty: true },
        { key: 'extraFontSize',          prop: 'PA.ExtraFontSize',          type: 'int',   def: 20,   min: 8,   max: 60 },

        // Idle Clock
        { key: 'idleClockEnabled',       prop: 'PA.IdleClockEnabled',       type: 'bool',  def: false },
        { key: 'idleClockDelaySec',      prop: 'PA.IdleClockDelaySec',      type: 'int',   def: 0,    min: 0,   max: 600, values: SettingsSchema.VALID_CLOCK_DELAYS },
        { key: 'idleClock24h',           prop: 'PA.IdleClock24h',           type: 'bool',  def: true },
        { key: 'idleClockShowSeconds',   prop: 'PA.IdleClockShowSeconds',   type: 'bool',  def: true },

        // Image / Slide / PNG Bezel
        { key: 'imageFolder',            prop: 'PA.ImageFolder',            type: 'path',  def: 'profile\\skins\\images', resetAll: true, fallbackToDef: true },
        { key: 'bezelFolder',            prop: 'PA.BezelFolder',            type: 'path',  def: 'profile\\skins\\overlay', resetAll: true, fallbackToDef: true },
        { key: 'bezelEnabled',           prop: 'PA.BezelEnabled',           type: 'bool',  def: false },
        { key: 'bezelFile',              prop: 'PA.BezelFile',              type: 'str',   def: '' },
        { key: 'bezelNineSlice',         prop: 'PA.BezelNineSlice',         type: 'bool',  def: false },
        { key: 'bezelSliceSize',         prop: 'PA.BezelSliceSize',         type: 'int',   def: 24,   min: 4,   max: 300 },
        { key: 'imageMode',              prop: 'PA.ImageMode',              type: 'bool',  def: false, skipPreset: true },
        { key: 'slideMode',              prop: 'PA.SlideMode',              type: 'bool',  def: false, skipPreset: true },

        // Media Display Bar
        { key: 'mediaDisplayEnabled',    prop: 'PA.MediaDisplayEnabled',    type: 'bool',  def: true },
        { key: 'mediaDisplayStyle',      prop: 'PA.MediaDisplayStyle',      type: 'enum',  def: 'docked',    values: SettingsSchema.VALID_MEDIA_STYLES },
        { key: 'mediaBarPosition',       prop: 'PA.MediaBarPosition',       type: 'enum',  def: 'bottom',    values: SettingsSchema.VALID_MEDIA_POSITIONS },
        { key: 'mediaBarLayout',         prop: 'PA.MediaBarLayout',         type: 'enum',  def: 'auto',      values: SettingsSchema.VALID_MEDIA_BAR_LAYOUTS },
        { key: 'mediaDockScope',         prop: 'PA.MediaDockScope',         type: 'enum',  def: 'auto',      values: SettingsSchema.VALID_MEDIA_DOCK_SCOPES },
        { key: 'mediaBarSize',           prop: 'PA.MediaBarSize',           type: 'enum',  def: 'normal',    values: SettingsSchema.VALID_MEDIA_SIZES },
        { key: 'mediaBarBackdrop',       prop: 'PA.MediaBarBackdrop',       type: 'enum',  def: 'glass',     values: SettingsSchema.VALID_MEDIA_BACKDROPS },
        { key: 'mediaAccentMode',        prop: 'PA.MediaAccentMode',        type: 'enum',  def: 'phosphor',  values: SettingsSchema.VALID_MEDIA_ACCENTS },
        { key: 'mediaLayerOrder',        prop: 'PA.MediaLayerOrder',        type: 'enum',  def: 'above',     values: SettingsSchema.VALID_MEDIA_LAYERS },
        { key: 'mediaShowTransport',     prop: 'PA.MediaShowTransport',     type: 'bool',  def: true },
        { key: 'mediaShowProgress',      prop: 'PA.MediaShowProgress',      type: 'bool',  def: true },
        { key: 'mediaTimeRemaining',     prop: 'PA.MediaTimeRemaining',     type: 'bool',  def: false },
        { key: 'mediaShowOrderBtn',      prop: 'PA.MediaShowOrderBtn',      type: 'bool',  def: true },
        { key: 'mediaShowStopAfter',     prop: 'PA.MediaShowStopAfter',     type: 'bool',  def: true },
        { key: 'mediaShowVolume',        prop: 'PA.MediaShowVolume',        type: 'bool',  def: true },
        { key: 'mediaShowVuMeter',       prop: 'PA.MediaShowVuMeter',       type: 'bool',  def: false },
        { key: 'mediaVuStyle',           prop: 'PA.MediaVuStyle',           type: 'enum',  def: 'bar',       values: SettingsSchema.VALID_MEDIA_VU_STYLES },
        { key: 'mediaKeyboardShortcuts', prop: 'PA.MediaKeyboardShortcuts', type: 'bool',  def: true }
    ];

    static FIELD_MAP = new Map(SettingsSchema.FIELDS.map(f => [f.key, f]));

    static defaults() {
        const o = {};
        for (const f of this.FIELDS) o[f.key] = f.def;
        return o;
    }

    static coerce(f, raw, defVal) {
        const fallback = defVal !== undefined ? defVal : f.def;
        if (raw === null || raw === undefined) return fallback;
        switch (f.type) {
            case 'bool':
                if (typeof raw === 'boolean') return raw;
                if (typeof raw === 'string') {
                    const v = raw.trim().toLowerCase();
                    if (['false', '0', 'no', 'off', ''].includes(v)) return false;
                    if (['true', '1', 'yes', 'on'].includes(v)) return true;
                    return fallback;
                }
                if (typeof raw === 'number') return raw !== 0 && Number.isFinite(raw);
                return fallback;
            case 'int': {
                if (typeof raw === 'boolean') return fallback;
                if (typeof raw === 'string' && raw.trim() === '') return fallback;
                const n = Number(raw);
                if (!Number.isFinite(n)) return fallback;
                const r = Math.round(n);
                if (Array.isArray(f.values)) {
                    return f.values.includes(r) ? r : fallback;
                }
                return GdiUtils.clamp(r, f.min, f.max);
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
            case 'enum':
                return (typeof raw === 'string' && f.values.includes(raw)) ? raw : fallback;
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

    static coerceKey(key, raw, defVal) {
        const f = this.FIELD_MAP.get(key);
        return f ? this.coerce(f, raw, defVal) : (raw !== undefined ? raw : defVal);
    }

    static loadProperties(fallbackDefaults) {
        const out = {};
        for (const f of this.FIELDS) {
            const def = (fallbackDefaults && f.key in fallbackDefaults) ? fallbackDefaults[f.key] : f.def;
            const raw = f.legacyProp
                ? window.GetProperty(f.prop, window.GetProperty(f.legacyProp, def))
                : window.GetProperty(f.prop, def);
            out[f.key] = this.coerce(f, raw, def);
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

    static sanitizePreset(raw, currentConfig) {
        const out = { ...currentConfig };
        if (!raw || typeof raw !== 'object') return out;
        for (const f of this.FIELDS) {
            if (f.skipPreset) continue;
            if (Object.prototype.hasOwnProperty.call(raw, f.key)) {
                out[f.key] = this.coerce(f, raw[f.key], f.def);
            }
        }
        return out;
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
// 2. FONT MANAGEMENT (LRU CACHED + LAZY LISTFONTS QUICK-PICKER)
// ============================================================================================
class FontRegistry {
    static MONO_KEYWORDS = ['mono', 'console', 'courier', 'terminal', 'fixed', 'cascadia', 'fira code', 'jetbrains', 'hack', 'inconsolata', 'lcd', 'vfd', 'led', 'segment', 'dseg', 'digital', 'vt323', 'pixel', 'retro', 'ocr', 'dot'];
    static SANS_PREFERRED = ['Segoe UI', 'Segoe UI Semibold', 'Arial', 'Calibri', 'Bahnschrift', 'Verdana', 'Tahoma', 'Trebuchet MS', 'Roboto', 'Inter', 'Franklin Gothic Medium', 'Candara'];

    #cache = new Map();
    #maxSize;
    #fontCatalog = null;

    constructor(maxSize = 150) {
        this.#maxSize = maxSize;
    }

    getCategorizedFonts() {
        if (this.#fontCatalog) return this.#fontCatalog;
        const mono = [];
        const sans = [];
        try {
            if (typeof utils.ListFonts === 'function') {
                const raw = utils.ListFonts();
                if (Array.isArray(raw)) {
                    const lowerMap = new Map();
                    for (let i = 0; i < raw.length; i++) {
                        const name = String(raw[i] || '').trim();
                        if (!name || name.startsWith('@')) continue;
                        const low = name.toLowerCase();
                        lowerMap.set(low, name);
                        if (FontRegistry.MONO_KEYWORDS.some(k => low.includes(k))) {
                            mono.push(name);
                        }
                    }
                    for (const pref of FontRegistry.SANS_PREFERRED) {
                        const hit = lowerMap.get(pref.toLowerCase());
                        if (hit) sans.push(hit);
                    }
                }
            }
        } catch {}
        mono.sort((a, b) => a.localeCompare(b));
        if (!sans.length) sans.push('Segoe UI');
        this.#fontCatalog = {
            mono: mono.slice(0, 30),
            sans: sans.slice(0, 18)
        };
        return this.#fontCatalog;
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

    fitSize(gr, text, fontName, fontStyle, maxW, maxH, startSize, minSize = 8) {
        const minBound = Math.max(4, Math.round(minSize));
        let low = minBound;
        let high = Math.max(minBound, Math.round(startSize));
        if (maxW <= 0 || maxH <= 0) return minBound;

        const testText = text && text.trim().length > 0 ? text : 'Sample Text';
        const name = (typeof fontName === 'string' && fontName.trim().length > 0) ? fontName.trim() : 'Segoe UI';
        let best = minBound;

        const topFont = this.get(name, high, fontStyle);
        if (topFont) {
            const topW = GdiUtils.measureTextWidth(gr, testText, topFont, maxW + 1);
            const topH = Number.isFinite(topFont.Height) && topFont.Height > 0 ? topFont.Height : maxH + 1;
            if (topW <= maxW && topH <= maxH) return high;
            if (topW > 0 && topH > 0) {
                const est = Math.round(high * Math.min(maxW / topW, maxH / topH));
                low = Math.max(minBound, est - 4);
                high = Math.min(high - 1, est + 4);
                const lowFont = this.get(name, low, fontStyle);
                if (lowFont) {
                    const lw = GdiUtils.measureTextWidth(gr, testText, lowFont, maxW + 1);
                    const lh = Number.isFinite(lowFont.Height) && lowFont.Height > 0 ? lowFont.Height : maxH + 1;
                    if (lw > maxW || lh > maxH) {
                        high = low - 1;
                        low = minBound;
                    }
                }
            }
        }

        while (low <= high) {
            const mid = (low + high) >>> 1;
            const font = this.get(name, mid, fontStyle);
            if (!font) { high = mid - 1; continue; }

            const mw = GdiUtils.measureTextWidth(gr, testText, font, maxW + 1);
            const mh = Number.isFinite(font.Height) && font.Height > 0 ? font.Height : maxH + 1;
            if (mw <= maxW && mh <= maxH) {
                best = mid;
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        return Math.max(minBound, best);
    }

    clear() {
        for (const font of this.#cache.values()) {
            if (font && typeof font.Dispose === 'function') {
                try { font.Dispose(); } catch {}
            }
        }
        this.#cache.clear();
        this.#fontCatalog = null;
    }
}

// ============================================================================================
// 3. ARTWORK DISCOVERY, FILE CACHE & OPTIONAL ONLINE FALLBACK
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

    getArtworkIdentityKey(trackDir, album, disc, titleOrPath = '', artTypeId = 0) {
        const alb = (album || '').trim().toLowerCase();
        const fallback = alb ? '' : `|${(titleOrPath || '').trim().toLowerCase()}`;
        return `${artTypeId}|${trackDir || ''}|${alb}|${(disc || '').trim().toLowerCase()}${fallback}`;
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
        if (!dirPath || typeof dirPath !== 'string' || !utils.IsDirectory(dirPath)) return [];
        if (this.#subfolderCache.has(dirPath)) return this.#subfolderCache.get(dirPath);

        const sep = dirPath.endsWith('\\') ? '' : '\\';
        try {
            const items = utils.Glob(`${dirPath}${sep}*`, 0);
            if (!Array.isArray(items)) return [];
            const dirs = [];
            for (let i = 0; i < items.length; i++) {
                const entry = items[i];
                if (typeof entry !== 'string') continue;
                const name = GdiUtils.basename(entry);
                if (name === '.' || name === '..') continue;
                if (utils.IsDirectory(entry)) dirs.push(entry);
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
        if (!dirPath || typeof dirPath !== 'string' || !utils.IsDirectory(dirPath)) return [];
        if (this.#dirScanCache.has(dirPath)) return this.#dirScanCache.get(dirPath);

        const sep = dirPath.endsWith('\\') ? '' : '\\';
        try {
            const files = utils.Glob(`${dirPath}${sep}*.*`);
            if (!Array.isArray(files)) return [];
            const result = [];
            for (let i = 0; i < files.length; i++) {
                const file = files[i];
                if (typeof file !== 'string') continue;
                const dot = file.lastIndexOf('.');
                if (dot === -1) continue;
                const ext = file.substring(dot).toLowerCase();
                if (ArtScanner.EXTENSIONS.includes(ext)) {
                    const base = GdiUtils.basename(file);
                    result.push({
                        path: file,
                        name: GdiUtils.stripExt(base, ArtScanner.EXTENSIONS).toLowerCase()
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
        if (!dirPath || typeof dirPath !== 'string' || Date.now() > deadline || !utils.IsDirectory(dirPath)) return null;

        const inspect = this.inspectScoredImages(dirPath, specificCover);
        if (inspect.bestMatch) return inspect.bestMatch;
        if (isRootCustom && _depth === 0) return null;

        if (_depth < maxDepth && Date.now() <= deadline) {
            const subDirs = this.getSubfolders(dirPath);
            for (const sub of subDirs) {
                if (Date.now() > deadline) break;
                const name = GdiUtils.basename(sub).toLowerCase().trim();
                if (ArtScanner.ART_SUBDIRS.includes(name) || ArtScanner.DISC_REGEX.test(name)) {
                    const found = this.searchDirectory(sub, specificCover, allowFallback, false, maxDepth, deadline, _depth + 1);
                    if (found) return found;
                }
            }
            if (subDirs.length <= 60 && _depth < 1 && Date.now() <= deadline) {
                for (const sub of subDirs) {
                    if (Date.now() > deadline) break;
                    const name = GdiUtils.basename(sub).toLowerCase().trim();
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
                const fName = GdiUtils.basename(subs[i]);
                if (this.#matchesList(fName, matchTargets) || this.#matchesList(fName, artistVariants)) {
                    foundPath = this.searchDirectory(subs[i], specificCover, true, false, maxDepth, deadline);
                    if (foundPath) return;

                    const aSubs = this.getSubfolders(subs[i]);
                    const aLimit = Math.min(aSubs.length, 60);
                    for (let j = 0; j < aLimit; j++) {
                        if (Date.now() > deadline) return;
                        const aName = GdiUtils.basename(aSubs[j]);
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
                    const fName = GdiUtils.basename(sub).toLowerCase();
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

class OnlineArtFetcher {
    #cacheDir        = '';
    #pendingHttp     = new Map();
    #pendingDownload = new Map();
    #failedKeys      = new Set();

    constructor(profileBase) {
        const cleanBase = String(profileBase || '').replace(/[\/\\]+$/, '');
        if (cleanBase) {
            this.#cacheDir = `${cleanBase}\\cache\\panelart_covers`;
        }
    }

    get cacheDir() { return this.#cacheDir; }

    #buildSafeFilePath(artist, album) {
        if (!this.#cacheDir) return '';
        let base = `${String(artist || '').trim()} - ${String(album || '').trim()}`;
        try {
            base = utils.ReplaceIllegalChars(base, true);
        } catch {
            base = base.replace(/[\/\\:*?"<>|]/g, '_');
        }
        base = base.replace(/[\s.]+$/, '').substring(0, 120).trim();
        if (!base) return '';
        return `${this.#cacheDir}\\${base}.jpg`;
    }

    tryFetch(artist, album, artKey, token, onLocalHit) {
        const a = String(artist || '').trim();
        const b = String(album || '').trim();
        if (!a || !b || !this.#cacheDir) return false;
        if (a.toLowerCase() === 'unknown artist') return false;

        const savePath = this.#buildSafeFilePath(a, b);
        if (!savePath) return false;

        if (utils.IsFile(savePath)) {
            onLocalHit(savePath, token);
            return true;
        }

        if (this.#failedKeys.has(artKey)) return false;
        if (typeof utils.HTTPRequestAsync !== 'function' || typeof utils.DownloadFileAsync !== 'function') {
            return false;
        }

        const query = encodeURIComponent(`${a} ${b}`);
        const url = `https://itunes.apple.com/search?term=${query}&entity=album&limit=3`;
        try {
            const taskId = utils.HTTPRequestAsync(0, url);
            if (taskId !== undefined && taskId !== null) {
                this.#pendingHttp.set(taskId, { artist: a, album: b, artKey, token, savePath });
                return true;
            }
        } catch {}
        return false;
    }

    onHttpRequestDone(taskId, success, responseText, status, onDone) {
        const req = this.#pendingHttp.get(taskId);
        if (!req) return false;
        this.#pendingHttp.delete(taskId);

        if (!success || status !== 200 || !responseText) {
            this.#markFailed(req.artKey);
            if (typeof onDone === 'function') onDone(null, req.token, req.artKey);
            return true;
        }

        let imgUrl = '';
        try {
            const parsed = JSON.parse(responseText);
            const results = Array.isArray(parsed?.results) ? parsed.results : [];
            if (results.length > 0) {
                const targetAlb = GdiUtils.normalize(req.album);
                const best = results.find(r => GdiUtils.normalize(r.collectionName || '') === targetAlb) || results[0];
                if (best?.artworkUrl100) {
                    imgUrl = String(best.artworkUrl100).replace('100x100bb', '600x600bb');
                }
            }
        } catch {}

        if (!imgUrl) {
            this.#markFailed(req.artKey);
            if (typeof onDone === 'function') onDone(null, req.token, req.artKey);
            return true;
        }

        try {
            if (typeof utils.CreateFolder === 'function' && !utils.CreateFolder(this.#cacheDir)) {
                this.#markFailed(req.artKey);
                if (typeof onDone === 'function') onDone(null, req.token, req.artKey);
                return true;
            }
            this.#pendingDownload.set(req.savePath, req);
            utils.DownloadFileAsync(imgUrl, req.savePath);
        } catch {
            this.#pendingDownload.delete(req.savePath);
            this.#markFailed(req.artKey);
            if (typeof onDone === 'function') onDone(null, req.token, req.artKey);
        }
        return true;
    }

    onDownloadFileDone(path, success, onDone) {
        const req = this.#pendingDownload.get(path);
        if (!req) return false;
        this.#pendingDownload.delete(path);

        if (success && utils.IsFile(path)) {
            if (typeof onDone === 'function') onDone(path, req.token, req.artKey);
        } else {
            this.#markFailed(req.artKey);
            if (typeof onDone === 'function') onDone(null, req.token, req.artKey);
        }
        return true;
    }

    #markFailed(key) {
        if (this.#failedKeys.size > 300) {
            this.#failedKeys.delete(this.#failedKeys.values().next().value);
        }
        this.#failedKeys.add(key);
    }

    clearDiskCache() {
        this.#failedKeys.clear();
        if (!this.#cacheDir) return 0;
        try {
            if (typeof utils.RemovePath === 'function') {
                return utils.RemovePath(this.#cacheDir);
            }
        } catch {}
        return -1;
    }

    clearPending() {
        this.#pendingHttp.clear();
        this.#pendingDownload.clear();
    }

    dispose() {
        this.clearPending();
        this.#failedKeys.clear();
    }
}

// ============================================================================================
// 4. OVERLAY, FRAME, BACKDROP & VINYL DISC ENGINE
// ============================================================================================
class VisualBackdrop {
    #bgBlurredBmp     = null;
    #bgCacheBmp       = null;
    #bgCacheRawBmp    = null;
    #bgCacheOpaque    = true;
    #overlayBmp       = null;
    #overlayRawBmp    = null;
    #frameBmp         = null;
    #frameRawBmp      = null;
    #glowBmp          = null;
    #glowRawBmp       = null;
    #glowOp           = 0;
    #glowFailed       = false;

    #lastBlurSrc      = null;
    #lastBlurRad      = -1;
    #lastBlurW        = 0;
    #lastBlurH        = 0;
    #blurFailedKey    = '';
    #bgFailedKey      = '';
    #overlayFailedKey = '';
    #frameFailedKey   = '';

    static #disposeBmp(bmp) {
        if (bmp) {
            try { bmp.Dispose(); } catch {}
        }
        return null;
    }

    static #createRaw(bmp) {
        if (bmp && typeof bmp.CreateRawBitmap === 'function') {
            try { return bmp.CreateRawBitmap(); } catch {}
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

        drawPatch(0,       0,       sx, sy, dx0,           dy0,           cx, cy);
        drawPatch(sw - sx, 0,       sx, sy, dx0 + dw - cx, dy0,           cx, cy);
        drawPatch(0,       sh - sy, sx, sy, dx0,           dy0 + dh - cy, cx, cy);
        drawPatch(sw - sx, sh - sy, sx, sy, dx0 + dw - cx, dy0 + dh - cy, cx, cy);

        if (dmw > 0 && smw > 0) {
            drawPatch(sx, 0,       smw, sy, dx0 + cx, dy0,           dmw, cy);
            drawPatch(sx, sh - sy, smw, sy, dx0 + cx, dy0 + dh - cy, dmw, cy);
        }
        if (dmh > 0 && smh > 0) {
            drawPatch(0,       sy, sx, smh, dx0,           dy0 + cy, cx, dmh);
            drawPatch(sw - sx, sy, sx, smh, dx0 + dw - cx, dy0 + cy, cx, dmh);
        }
        if (dmw > 0 && dmh > 0 && smw > 0 && smh > 0) {
            drawPatch(sx, sy, smw, smh, dx0 + cx, dy0 + cy, dmw, dmh);
        }
    }

    clearFailureKeys() {
        this.#blurFailedKey    = '';
        this.#bgFailedKey      = '';
        this.#overlayFailedKey = '';
        this.#frameFailedKey   = '';
        this.#glowFailed       = false;
    }

    invalidateOverlay() {
        this.#overlayFailedKey = '';
        this.#overlayRawBmp = VisualBackdrop.#disposeBmp(this.#overlayRawBmp);
        this.#overlayBmp    = VisualBackdrop.#disposeBmp(this.#overlayBmp);
    }

    invalidateFrame() {
        this.#frameFailedKey = '';
        this.#frameRawBmp = VisualBackdrop.#disposeBmp(this.#frameRawBmp);
        this.#frameBmp    = VisualBackdrop.#disposeBmp(this.#frameBmp);
    }

    invalidateCache() {
        this.#bgFailedKey   = '';
        this.#bgCacheRawBmp = VisualBackdrop.#disposeBmp(this.#bgCacheRawBmp);
        this.#bgCacheBmp    = VisualBackdrop.#disposeBmp(this.#bgCacheBmp);
    }

    rebuildBlur(activeImg, w, h, enabled, blurRadius, useUIColor) {
        if (!enabled || useUIColor || !activeImg || activeImg.Width <= 0 || activeImg.Height <= 0 || w <= 0 || h <= 0) {
            this.#bgBlurredBmp = VisualBackdrop.#disposeBmp(this.#bgBlurredBmp);
            this.#lastBlurSrc = null;
            this.#lastBlurRad = -1;
            this.#lastBlurW = 0;
            this.#lastBlurH = 0;
            this.#blurFailedKey = '';
            return;
        }

        const blurR = GdiUtils.clamp(blurRadius, 0, 254);
        if (blurR <= 0) {
            const targetW = Math.min(activeImg.Width, w);
            const targetH = Math.min(activeImg.Height, h);
            const failKey = `noblur|${targetW}x${targetH}`;
            if (this.#bgBlurredBmp && this.#lastBlurSrc === activeImg && this.#lastBlurRad === -1 &&
                this.#lastBlurW === targetW && this.#lastBlurH === targetH) return;
            if (this.#blurFailedKey === failKey && this.#lastBlurSrc === activeImg) return;

            let resized = null, g = null, failed = false;
            try {
                resized = gdi.CreateImage(targetW, targetH);
                if (!resized || resized.Width <= 0 || resized.Height <= 0) throw new Error('Unable to create backdrop image');
                g = resized.GetGraphics();
                if (!g) throw new Error('Unable to obtain backdrop graphics');
                g.SetInterpolationMode(7);
                try {
                    g.DrawImage(activeImg, 0, 0, targetW, targetH, 0, 0, activeImg.Width, activeImg.Height);
                } finally {
                    try { g.SetInterpolationMode(0); } catch {}
                }
            } catch {
                failed = true;
            } finally {
                if (g && resized) { try { resized.ReleaseGraphics(g); } catch { failed = true; } g = null; }
            }

            if (!failed && resized) {
                this.#bgBlurredBmp = VisualBackdrop.#disposeBmp(this.#bgBlurredBmp);
                this.#bgBlurredBmp = resized;
                this.#lastBlurSrc = activeImg;
                this.#lastBlurRad = -1;
                this.#lastBlurW = targetW;
                this.#lastBlurH = targetH;
                this.#blurFailedKey = '';
            } else {
                if (resized) { try { resized.Dispose(); } catch {} }
                this.#lastBlurSrc = activeImg;
                this.#blurFailedKey = failKey;
            }
            return;
        }

        const scale = blurR > 180 ? 6 : (blurR > 60 ? 4 : (blurR > 20 ? 2 : 1));
        const tw = Math.max(32, Math.floor(w / scale));
        const th = Math.max(32, Math.floor(h / scale));

        if (this.#bgBlurredBmp && this.#lastBlurSrc === activeImg && this.#lastBlurRad === blurR &&
            this.#lastBlurW === tw && this.#lastBlurH === th) return;

        const failKey = `${tw}x${th}|${blurR}`;
        if (this.#blurFailedKey === failKey && this.#lastBlurSrc === activeImg) return;

        let thumb = null, g = null, failed = false;
        try {
            thumb = gdi.CreateImage(tw, th);
            if (!thumb || thumb.Width <= 0 || thumb.Height <= 0) throw new Error('Unable to create blur thumb');
            g = thumb.GetGraphics();
            if (!g) throw new Error('Unable to obtain blur graphics');

            g.SetInterpolationMode(3);
            try {
                g.DrawImage(activeImg, 0, 0, tw, th, 0, 0, activeImg.Width, activeImg.Height);
            } finally {
                try { g.SetInterpolationMode(0); } catch {}
            }
            thumb.ReleaseGraphics(g);
            g = null;

            const maxSafeRadius = Math.max(0, Math.min(Math.floor(tw / 2) - 1, Math.floor(th / 2) - 1));
            const rawRadius = Math.min(Math.round(blurR / scale), 120, maxSafeRadius);
            const effectiveRadius = (rawRadius >= 2) ? rawRadius : (maxSafeRadius >= 2 ? 2 : 0);
            if (effectiveRadius >= 2) thumb.StackBlur(effectiveRadius);
        } catch {
            failed = true;
        } finally {
            if (g && thumb) { try { thumb.ReleaseGraphics(g); } catch { failed = true; } g = null; }
        }

        if (!failed && thumb) {
            this.#bgBlurredBmp = VisualBackdrop.#disposeBmp(this.#bgBlurredBmp);
            this.#bgBlurredBmp = thumb;
            this.#lastBlurSrc = activeImg;
            this.#lastBlurRad = blurR;
            this.#lastBlurW = tw;
            this.#lastBlurH = th;
            this.#blurFailedKey = '';
        } else {
            if (thumb) { try { thumb.Dispose(); } catch {} }
            this.#lastBlurSrc = activeImg;
            this.#blurFailedKey = failKey;
        }
    }

    rebuildCache(w, h, useUIColor, customBgColor, bgEnabled, darkenPct, uiColour) {
        if (w <= 0 || h <= 0) {
            this.invalidateCache();
            return;
        }
        const failKey = `${w}x${h}|${useUIColor ? 1 : 0}|${customBgColor}|${bgEnabled ? 1 : 0}|${darkenPct}|${uiColour}`;
        if (this.#bgFailedKey === failKey) return;

        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create bg cache');
            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain bg cache graphics');

            if (useUIColor) {
                g.FillSolidRect(0, 0, w, h, uiColour);
                this.#bgCacheOpaque = ((uiColour >>> 24) === 255);
            } else {
                const bgCol = (0xFF000000 | customBgColor) >>> 0;
                g.FillSolidRect(0, 0, w, h, bgCol);
                if (bgEnabled && this.#bgBlurredBmp && this.#bgBlurredBmp.Width > 0 && this.#bgBlurredBmp.Height > 0) {
                    g.SetInterpolationMode(2);
                    try {
                        g.DrawImage(this.#bgBlurredBmp, 0, 0, w, h, 0, 0, this.#bgBlurredBmp.Width, this.#bgBlurredBmp.Height);
                    } finally {
                        try { g.SetInterpolationMode(0); } catch {}
                    }
                }
                if (darkenPct > 0 && bgEnabled && this.#bgBlurredBmp) {
                    g.FillSolidRect(0, 0, w, h, GdiUtils.setAlpha(GdiUtils.RGB(0, 0, 0), Math.floor(darkenPct * 2.55)));
                }
                this.#bgCacheOpaque = true;
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) { try { bmp.ReleaseGraphics(g); } catch { failed = true; } g = null; }
        }

        if (!failed && bmp) {
            this.invalidateCache();
            this.#bgCacheBmp = bmp;
            this.#bgCacheRawBmp = VisualBackdrop.#createRaw(bmp);
            this.#bgFailedKey = '';
        } else {
            if (bmp) { try { bmp.Dispose(); } catch {} }
            this.#bgFailedKey = failKey;
        }
    }

    rebuildOverlay(w, h, config, dpiScale) {
        if (w <= 0 || h <= 0) {
            this.invalidateOverlay();
            return;
        }

        const crtScanActive = Boolean(config.crtMode && config.crtScanlines !== false);
        const hasPhosphor   = config.showPhosphor && !config.crtMode && config.opPhosphor > 0 && !config.overlayAllOff;
        const hasScanlines  = config.showScanlines && !crtScanActive && config.opScanlines > 0 && !config.overlayAllOff;
        const hasReflection = config.showReflection && config.opReflection > 0 && !config.overlayAllOff;

        if (!hasPhosphor && !hasScanlines && !hasReflection) {
            this.invalidateOverlay();
            return;
        }

        const failKey = `${w}x${h}|${hasPhosphor ? config.opPhosphor : 0}|${config.phosphorColor}|${hasScanlines ? config.opScanlines : 0}|${hasReflection ? config.opReflection : 0}|${dpiScale}`;
        if (this.#overlayFailedKey === failKey) return;

        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create overlay bmp');
            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain overlay graphics');

            if (hasPhosphor) {
                const blended = GdiUtils.blendWithWhite(config.phosphorColor, 0.25);
                const a = Math.floor(config.opPhosphor * 0.3);
                if (a > 0) g.FillSolidRect(0, 0, w, h, GdiUtils.setAlpha(blended, a));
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
                    let reflStrip = null, rg = null, stripFailed = false;
                    try {
                        reflStrip = gdi.CreateImage(8, reflH);
                        if (!reflStrip || reflStrip.Width <= 0 || reflStrip.Height <= 0) throw new Error('Unable to create refl strip');
                        rg = reflStrip.GetGraphics();
                        if (!rg) throw new Error('Unable to obtain refl graphics');
                        for (let y = 0; y < reflH; y++) {
                            const t = 1 - (y / reflH);
                            const a = Math.floor(config.opReflection * (t * t * (3 - 2 * t)) * 0.4);
                            if (a > 0) rg.FillSolidRect(0, y, 8, 1, GdiUtils.RGBA(255, 255, 255, a));
                        }
                    } catch {
                        stripFailed = true;
                    } finally {
                        if (rg && reflStrip) { try { reflStrip.ReleaseGraphics(rg); } catch { stripFailed = true; } rg = null; }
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
                        if (reflStrip) { try { reflStrip.Dispose(); } catch {} }
                    }
                    if (stripFailed) throw new Error('Reflection strip build failed');
                }
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) { try { bmp.ReleaseGraphics(g); } catch { failed = true; } g = null; }
        }

        if (!failed && bmp) {
            this.invalidateOverlay();
            this.#overlayBmp = bmp;
            this.#overlayRawBmp = VisualBackdrop.#createRaw(bmp);
            this.#overlayFailedKey = '';
        } else {
            if (bmp) { try { bmp.Dispose(); } catch {} }
            this.#overlayFailedKey = failKey;
        }
    }

    rebuildFrame(w, h, config, bezelImg, dpiScale, useNineSlice = false) {
        if (w <= 0 || h <= 0) {
            this.invalidateFrame();
            return;
        }

        const b = Math.min(Math.round(config.borderSize * dpiScale), Math.floor(Math.min(w, h) / 2));
        let hasBezel = false;
        let bzW = 0, bzH = 0;
        if (config.bezelEnabled && bezelImg) {
            try {
                bzW = bezelImg.Width;
                bzH = bezelImg.Height;
                hasBezel = bzW > 0 && bzH > 0;
            } catch {
                hasBezel = false;
            }
        }

        if (b <= 0 && !hasBezel) {
            this.invalidateFrame();
            return;
        }

        const failKey = `${w}x${h}|${b}|${config.borderColor >>> 0}|${hasBezel ? `${bzW}x${bzH}` : '0'}|${useNineSlice ? 1 : 0}|${config.bezelSliceSize || 0}|${dpiScale}`;
        if (this.#frameFailedKey === failKey) return;

        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create frame bmp');
            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain frame graphics');

            if (b > 0) {
                const col = (0xFF000000 | config.borderColor) >>> 0;
                g.FillSolidRect(0, 0, w, b, col);
                g.FillSolidRect(0, h - b, w, b, col);
                const sideH = Math.max(0, h - b * 2);
                if (sideH > 0) {
                    g.FillSolidRect(0, b, b, sideH, col);
                    g.FillSolidRect(w - b, b, b, sideH, col);
                }
            }

            if (hasBezel) {
                if (useNineSlice) {
                    VisualBackdrop.#drawNineSlice(g, bezelImg, 0, 0, w, h, config.bezelSliceSize, dpiScale);
                    try { g.SetInterpolationMode(0); } catch {}
                } else {
                    g.SetInterpolationMode(7);
                    try {
                        g.DrawImage(bezelImg, 0, 0, w, h, 0, 0, bzW, bzH);
                    } finally {
                        try { g.SetInterpolationMode(0); } catch {}
                    }
                }
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) { try { bmp.ReleaseGraphics(g); } catch { failed = true; } g = null; }
        }

        if (!failed && bmp) {
            this.invalidateFrame();
            this.#frameBmp = bmp;
            this.#frameRawBmp = VisualBackdrop.#createRaw(bmp);
            this.#frameFailedKey = '';
        } else {
            if (bmp) { try { bmp.Dispose(); } catch {} }
            this.#frameFailedKey = failKey;
        }
    }

    checkGlow(showGlow, opGlow, overlayAllOff) {
        if (!showGlow || opGlow <= 0 || overlayAllOff) {
            this.#glowRawBmp = VisualBackdrop.#disposeBmp(this.#glowRawBmp);
            this.#glowBmp    = VisualBackdrop.#disposeBmp(this.#glowBmp);
            this.#glowOp     = 0;
            this.#glowFailed = false;
            return;
        }

        if (this.#glowBmp && this.#glowOp === opGlow) return;
        if (this.#glowFailed && this.#glowOp === opGlow) return;

        const sz = 128;
        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(sz, sz);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create glow sprite');
            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain glow graphics');

            const center = sz / 2;
            const maxR = sz * 0.44;
            g.SetSmoothingMode(2);
            try {
                for (let i = 1; i <= 5; i++) {
                    const a = Math.floor(opGlow * (1 - i / 5) * 0.24);
                    const r = maxR * (i / 5);
                    if (a > 0) g.FillEllipse(center - r, center - r, r * 2, r * 2, GdiUtils.RGBA(255, 255, 255, a));
                }
            } finally {
                try { g.SetSmoothingMode(0); } catch {}
            }
            bmp.ReleaseGraphics(g);
            g = null;
            if (typeof bmp.StackBlur === 'function') bmp.StackBlur(10);
        } catch {
            failed = true;
        } finally {
            if (g && bmp) { try { bmp.ReleaseGraphics(g); } catch { failed = true; } g = null; }
        }

        if (!failed && bmp) {
            this.#glowRawBmp = VisualBackdrop.#disposeBmp(this.#glowRawBmp);
            this.#glowBmp    = VisualBackdrop.#disposeBmp(this.#glowBmp);
            this.#glowBmp    = bmp;
            this.#glowRawBmp = VisualBackdrop.#createRaw(bmp);
            this.#glowOp     = opGlow;
            this.#glowFailed = false;
        } else {
            if (bmp) { try { bmp.Dispose(); } catch {} }
            this.#glowOp     = opGlow;
            this.#glowFailed = true;
        }
    }

    drawCache(gr, w, h) {
        if (!this.#bgCacheBmp || w <= 0 || h <= 0) return false;
        try {
            if (!window.IsTransparent && this.#bgCacheOpaque && this.#bgCacheRawBmp && typeof gr.GdiDrawBitmap === 'function') {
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

    drawGlow(gr, x, y, drawSize) {
        if (!this.#glowBmp || drawSize <= 0) return;
        try {
            gr.SetInterpolationMode(3);
            try {
                gr.DrawImage(this.#glowBmp, x, y, drawSize, drawSize, 0, 0, this.#glowBmp.Width, this.#glowBmp.Height);
            } finally {
                try { gr.SetInterpolationMode(0); } catch {}
            }
        } catch {}
    }

    get cacheBmp()   { return this.#bgCacheBmp; }
    get overlayBmp() { return this.#overlayBmp; }
    get frameBmp()   { return this.#frameBmp; }
    get glowBmp()    { return this.#glowBmp; }

    dispose() {
        this.#bgBlurredBmp  = VisualBackdrop.#disposeBmp(this.#bgBlurredBmp);
        this.#bgCacheRawBmp = VisualBackdrop.#disposeBmp(this.#bgCacheRawBmp);
        this.#bgCacheBmp    = VisualBackdrop.#disposeBmp(this.#bgCacheBmp);
        this.#overlayRawBmp = VisualBackdrop.#disposeBmp(this.#overlayRawBmp);
        this.#overlayBmp    = VisualBackdrop.#disposeBmp(this.#overlayBmp);
        this.#frameRawBmp   = VisualBackdrop.#disposeBmp(this.#frameRawBmp);
        this.#frameBmp      = VisualBackdrop.#disposeBmp(this.#frameBmp);
        this.#glowRawBmp    = VisualBackdrop.#disposeBmp(this.#glowRawBmp);
        this.#glowBmp       = VisualBackdrop.#disposeBmp(this.#glowBmp);
        this.#lastBlurSrc   = null;
        this.#lastBlurRad   = -1;
        this.#lastBlurW     = 0;
        this.#lastBlurH     = 0;
        this.clearFailureKeys();
    }
}

class VinylDiscRenderer {
    #discBmp   = null;
    #lastColor = -1;

    #ensureDisc(accentCol) {
        const col = (0xFF000000 | accentCol) >>> 0;
        if (this.#discBmp && this.#lastColor === col) return this.#discBmp;
        this.dispose();

        const sz = 256;
        const cx = sz / 2;
        const cy = sz / 2;
        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(sz, sz);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create vinyl bitmap');
            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain vinyl graphics');

            g.SetSmoothingMode(2);
            const rOuter = 122;
            g.FillEllipse(cx - rOuter, cy - rOuter, rOuter * 2, rOuter * 2, GdiUtils.RGB(14, 14, 17));
            g.DrawEllipse(cx - rOuter, cy - rOuter, rOuter * 2, rOuter * 2, 2, GdiUtils.RGBA(255, 255, 255, 42));

            for (let r = 46; r <= 116; r += 3) {
                const a = (r % 9 === 0) ? 26 : 12;
                g.DrawEllipse(cx - r, cy - r, r * 2, r * 2, 1, GdiUtils.RGBA(255, 255, 255, a));
            }

            GdiUtils.fillPolygon(g, GdiUtils.RGBA(255, 255, 255, 22), 0, [cx, cy, cx - 28, cy - 118, cx + 28, cy - 118]);
            GdiUtils.fillPolygon(g, GdiUtils.RGBA(255, 255, 255, 18), 0, [cx, cy, cx - 24, cy + 118, cx + 24, cy + 118]);

            const rLabel = 42;
            g.FillEllipse(cx - rLabel, cy - rLabel, rLabel * 2, rLabel * 2, GdiUtils.setAlpha(col, 235));
            g.DrawEllipse(cx - rLabel, cy - rLabel, rLabel * 2, rLabel * 2, 2, GdiUtils.RGBA(0, 0, 0, 120));
            g.DrawEllipse(cx - 32, cy - 32, 64, 64, 1, GdiUtils.RGBA(255, 255, 255, 95));
            g.FillEllipse(cx - 4, cy - 26, 8, 8, GdiUtils.RGBA(12, 12, 16, 185));

            g.FillEllipse(cx - 7, cy - 7, 14, 14, GdiUtils.RGB(8, 8, 10));
            g.DrawEllipse(cx - 7, cy - 7, 14, 14, 1, GdiUtils.RGBA(255, 255, 255, 70));
            g.SetSmoothingMode(0);
        } catch {
            failed = true;
        } finally {
            if (g && bmp) { try { bmp.ReleaseGraphics(g); } catch { failed = true; } g = null; }
        }

        if (!failed && bmp) {
            this.#discBmp = bmp;
            this.#lastColor = col;
            return bmp;
        }
        if (bmp) { try { bmp.Dispose(); } catch {} }
        return null;
    }

    draw(gr, dx, dy, sz, angleDeg, accentCol) {
        const bmp = this.#ensureDisc(accentCol);
        if (!bmp || sz <= 8) return;
        try {
            gr.SetInterpolationMode(2);
            gr.DrawImage(bmp, dx, dy, sz, sz, 0, 0, bmp.Width, bmp.Height, angleDeg % 360, 255);
        } catch {} finally {
            try { gr.SetInterpolationMode(0); } catch {}
        }
    }

    dispose() {
        if (this.#discBmp) {
            try { this.#discBmp.Dispose(); } catch {}
            this.#discBmp = null;
        }
        this.#lastColor = -1;
    }
}

// ============================================================================================
// 5. AUDIO ANALYZER (RADIX-2 FFT) & MEDIA DISPLAY BAR (RAWBITMAP SPRITE VU)
// ============================================================================================
const _fftBundleCache = new Map();

function _createHannWindow(size) {
    const w = new Float32Array(size);
    if (size <= 1) { if (size === 1) w[0] = 1; return w; }
    const scale = (2 * Math.PI) / (size - 1);
    for (let i = 0; i < size; i++) w[i] = 0.5 - 0.5 * Math.cos(scale * i);
    return w;
}

function _getFftBundle(size) {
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
        window: _createHannWindow(size),
        re:  new Float32Array(size),
        im:  new Float32Array(size),
        mag: new Float32Array(half)
    };
    _fftBundleCache.set(size, bundle);
    return bundle;
}

function _fftInPlace(re, im, bundle) {
    const n = bundle.size, bitRev = bundle.bitRev;
    for (let i = 0; i < n; i++) {
        const j = bitRev[i];
        if (i < j) {
            const tr = re[i]; re[i] = re[j]; re[j] = tr;
            const ti = im[i]; im[i] = im[j]; im[j] = ti;
        }
    }
    const cosTab = bundle.cos, sinTab = bundle.sin;
    for (let len = 2; len <= n; len <<= 1) {
        const half = len >> 1, step = n / len;
        for (let i = 0; i < n; i += len) {
            for (let k = 0, idx = 0; k < half; k++, idx += step) {
                const wr = cosTab[idx], wi = sinTab[idx];
                const lo = i + k, hi = lo + half;
                const uRe = re[lo], uIm = im[lo];
                const vRe = re[hi] * wr - im[hi] * wi;
                const vIm = re[hi] * wi + im[hi] * wr;
                re[lo] = uRe + vRe; im[lo] = uIm + vIm;
                re[hi] = uRe - vRe; im[hi] = uIm - vIm;
            }
        }
    }
}

class AudioAnalyzer {
    static BAND_COUNT = 16;

    #fftN         = 512;
    #bundle       = _getFftBundle(512);
    #partialWin   = null;
    #partialWinSz = -1;
    #bandIsInterp = null;
    #bandLo       = null;
    #bandHi       = null;
    #bandFrac     = null;
    #bandKey      = '';
    #lastRate     = 44100;

    rmsL  = 0; rmsR  = 0;
    peakL = 0; peakR = 0;
    holdL = 0; holdR = 0;
    clipL = 0; clipR = 0;

    bands     = new Float32Array(AudioAnalyzer.BAND_COUNT);
    bandPeaks = new Float32Array(AudioAnalyzer.BAND_COUNT);

    #prevSignature = '';

    static toNormDb(val, floorDb = 48) {
        if (val <= 0.002) return 0;
        const db = 20 * Math.log10(val);
        return GdiUtils.clamp((db + floorDb) / floorDb, 0, 1);
    }

    #getPartialWindow(size) {
        if (this.#partialWinSz === size && this.#partialWin) return this.#partialWin;
        this.#partialWin = _createHannWindow(size);
        this.#partialWinSz = size;
        return this.#partialWin;
    }

    #ensureBandEdges(sampleRate) {
        const sr = (Number.isFinite(sampleRate) && sampleRate >= 8000) ? sampleRate : 44100;
        const key = `${sr}|${this.#fftN}`;
        if (key === this.#bandKey && this.#bandLo) return;
        this.#bandKey = key;

        const count = AudioAnalyzer.BAND_COUNT;
        const nyquist = sr / 2;
        const minFreq = Math.min(40, Math.max(1, nyquist * 0.5));
        const maxFreq = Math.max(minFreq + 1, Math.min(16000, nyquist * 0.99));
        const logMin = Math.log(minFreq);
        const logSpan = Math.log(maxFreq) - logMin;
        const binHz = sr / this.#fftN;
        const maxBin = Math.max(1, (this.#fftN >> 1) - 1);

        const isInterp = new Uint8Array(count);
        const bandLo   = new Int32Array(count);
        const bandHi   = new Int32Array(count);
        const bandFrac = new Float32Array(count);

        for (let b = 0; b < count; b++) {
            const fLo = Math.exp(logMin + logSpan * (b / count));
            const fHi = Math.exp(logMin + logSpan * ((b + 1) / count));
            const pLo = fLo / binHz;
            const pHi = fHi / binHz;
            if (pHi - pLo < 1) {
                const center = GdiUtils.clamp((pLo + pHi) * 0.5, 1, maxBin);
                const i0 = Math.floor(center);
                isInterp[b] = 1;
                bandLo[b]   = i0;
                bandHi[b]   = Math.min(i0 + 1, maxBin);
                bandFrac[b] = center - i0;
            } else {
                const lo = GdiUtils.clamp(Math.floor(pLo), 1, maxBin);
                const hi = GdiUtils.clamp(Math.ceil(pHi), lo, maxBin);
                isInterp[b] = 0;
                bandLo[b]   = lo;
                bandHi[b]   = hi;
                bandFrac[b] = 0;
            }
        }
        this.#bandIsInterp = isInterp;
        this.#bandLo = bandLo;
        this.#bandHi = bandHi;
        this.#bandFrac = bandFrac;
    }

    #checkDirty(wantSpectrum) {
        let sig = `${Math.round(this.rmsL * 128)}|${Math.round(this.rmsR * 128)}|${Math.round(this.holdL * 128)}|${Math.round(this.holdR * 128)}|${this.clipL > 0 ? 1 : 0}${this.clipR > 0 ? 1 : 0}`;
        if (wantSpectrum) {
            for (let b = 0; b < AudioAnalyzer.BAND_COUNT; b++) {
                sig += `|${Math.round(this.bands[b] * 64)},${Math.round(this.bandPeaks[b] * 64)}`;
            }
        }
        if (sig === this.#prevSignature) return false;
        this.#prevSignature = sig;
        return true;
    }

    sample(wantSpectrum = false, largeFft = false) {
        try {
            if (!fb.IsPlaying || fb.IsPaused || typeof fb.GetAudioChunk !== 'function') {
                return this.decay(wantSpectrum);
            }

            const targetN = wantSpectrum ? (largeFft ? 1024 : 512) : 512;
            if (targetN !== this.#fftN) {
                this.#fftN = targetN;
                this.#bundle = _getFftBundle(targetN);
                this.#bandKey = '';
            }

            const reqSec = wantSpectrum
                ? Math.max(0.015, (this.#fftN * 1.05) / this.#lastRate)
                : 0.032;
            const chunk = fb.GetAudioChunk(reqSec);
            const data = chunk ? (chunk.Data ?? chunk.data ?? null) : null;
            const len = data ? Number(data.Length ?? data.length ?? 0) : 0;
            if (!data || len <= 0) {
                return this.decay(wantSpectrum);
            }

            const sr = Number(chunk.SampleRate ?? chunk.sampleRate ?? 0);
            if (Number.isFinite(sr) && sr >= 8000) this.#lastRate = sr;

            const ch = Math.max(1, (chunk.ChannelCount | 0) || 2);
            const frames = (len / ch) | 0;
            let pL = 0, pR = 0, sumSqL = 0, sumSqR = 0;

            for (let i = 0; i < len; i += ch) {
                const rawL = data[i];
                const sL = (rawL === rawL) ? rawL : 0;
                const aL = sL < 0 ? -sL : sL;
                if (aL > pL) pL = aL;
                sumSqL += sL * sL;

                const rawR = ch > 1 ? data[i + 1] : sL;
                const sR = (rawR === rawR) ? rawR : 0;
                const aR = sR < 0 ? -sR : sR;
                if (aR > pR) pR = aR;
                sumSqR += sR * sR;
            }

            const invFrames = frames > 0 ? (1 / frames) : 0;
            const nPeakL = AudioAnalyzer.toNormDb(pL, 48);
            const nPeakR = AudioAnalyzer.toNormDb(pR, 48);
            const nRmsL  = AudioAnalyzer.toNormDb(Math.sqrt(sumSqL * invFrames), 42);
            const nRmsR  = AudioAnalyzer.toNormDb(Math.sqrt(sumSqR * invFrames), 42);

            this.peakL = nPeakL > this.peakL ? nPeakL : this.peakL * 0.78 + nPeakL * 0.22;
            this.peakR = nPeakR > this.peakR ? nPeakR : this.peakR * 0.78 + nPeakR * 0.22;
            this.rmsL  = nRmsL  > this.rmsL  ? this.rmsL  * 0.55 + nRmsL * 0.45 : this.rmsL * 0.80 + nRmsL * 0.20;
            this.rmsR  = nRmsR  > this.rmsR  ? this.rmsR  * 0.55 + nRmsR * 0.45 : this.rmsR * 0.80 + nRmsR * 0.20;
            this.holdL = Math.max(this.peakL, this.holdL - 0.015);
            this.holdR = Math.max(this.peakR, this.holdR - 0.015);

            if (pL >= 0.944) this.clipL = 22; else if (this.clipL > 0) this.clipL--;
            if (pR >= 0.944) this.clipR = 22; else if (this.clipR > 0) this.clipR--;

            if (wantSpectrum) {
                this.#computeFftSpectrum(data, len, ch, frames);
            }
            return this.#checkDirty(wantSpectrum);
        } catch {
            return this.decay(wantSpectrum);
        }
    }

    #computeFftSpectrum(data, len, ch, frames) {
        this.#ensureBandEdges(this.#lastRate);
        const bundle = this.#bundle;
        const re = bundle.re, im = bundle.im, n = bundle.size;
        const usable = frames < n ? frames : n;
        const offset = frames > usable ? (frames - usable) : 0;
        const winArr = usable === n ? bundle.window : this.#getPartialWindow(usable);

        if (ch === 1) {
            for (let i = 0; i < usable; i++) {
                const v = data[offset + i];
                re[i] = ((v === v) ? v : 0) * winArr[i];
                im[i] = 0;
            }
        } else {
            let base = offset * ch;
            for (let i = 0; i < usable; i++, base += ch) {
                const l = data[base];
                const r = (base + 1 < len) ? data[base + 1] : l;
                re[i] = (((l === l) ? l : 0) + ((r === r) ? r : 0)) * 0.5 * winArr[i];
                im[i] = 0;
            }
        }
        for (let i = usable; i < n; i++) { re[i] = 0; im[i] = 0; }

        _fftInPlace(re, im, bundle);

        const mag = bundle.mag;
        const halfN = bundle.half;
        const invN = 4 / (usable > 0 ? usable : 1);
        for (let i = 0; i < halfN; i++) {
            const rr = re[i] * invN, ii = im[i] * invN;
            mag[i] = rr * rr + ii * ii;
        }

        const isInterp = this.#bandIsInterp, bandLo = this.#bandLo, bandHi = this.#bandHi, bandFrac = this.#bandFrac;
        for (let b = 0; b < AudioAnalyzer.BAND_COUNT; b++) {
            let peakSq;
            if (isInterp[b]) {
                const m0 = mag[bandLo[b]];
                peakSq = Math.max(0, m0 + (mag[bandHi[b]] - m0) * bandFrac[b]);
            } else {
                const lo = bandLo[b], hi = bandHi[b];
                peakSq = 0;
                for (let k = lo; k <= hi; k++) {
                    if (mag[k] > peakSq) peakSq = mag[k];
                }
            }
            const db = peakSq > 0 ? 10 * Math.log10(peakSq) : -68;
            const norm = GdiUtils.clamp((db + 68) / 68, 0, 1);
            this.bands[b] = norm > this.bands[b]
                ? this.bands[b] * 0.30 + norm * 0.70
                : this.bands[b] * 0.70 + norm * 0.30;
            this.bandPeaks[b] = Math.max(this.bands[b], this.bandPeaks[b] - 0.022);
        }
    }

    decay(wantSpectrum = false) {
        this.peakL *= 0.78; this.peakR *= 0.78;
        this.rmsL  *= 0.78; this.rmsR  *= 0.78;
        this.holdL = Math.max(0, this.holdL - 0.025);
        this.holdR = Math.max(0, this.holdR - 0.025);
        if (this.clipL > 0) this.clipL--;
        if (this.clipR > 0) this.clipR--;
        if (this.peakL < 0.01) this.peakL = 0;
        if (this.peakR < 0.01) this.peakR = 0;
        if (this.rmsL  < 0.01) this.rmsL  = 0;
        if (this.rmsR  < 0.01) this.rmsR  = 0;
        for (let b = 0; b < AudioAnalyzer.BAND_COUNT; b++) {
            this.bands[b] *= 0.72;
            if (this.bands[b] < 0.01) this.bands[b] = 0;
            this.bandPeaks[b] = Math.max(0, this.bandPeaks[b] - 0.028);
        }
        return this.#checkDirty(wantSpectrum);
    }

    reset() {
        this.peakL = 0; this.peakR = 0;
        this.rmsL  = 0; this.rmsR  = 0;
        this.holdL = 0; this.holdR = 0;
        this.clipL = 0; this.clipR = 0;
        this.bands.fill(0);
        this.bandPeaks.fill(0);
        this.#prevSignature = '';
    }
}

class MediaDisplayBar {
    static ORDER_NAMES = [
        'Default',
        'Repeat (Playlist)',
        'Repeat (Track)',
        'Random',
        'Shuffle (Tracks)',
        'Shuffle (Albums)',
        'Shuffle (Folders)'
    ];

    #rect       = { x: 0, y: 0, w: 0, h: 0 };
    #hits       = new Map();
    #hoverId    = null;
    #pressedId  = null;

    #isSeeking        = false;
    #seekPreviewTime  = 0;
    #hoverSeekRatio   = -1;
    #lastHoverSeekSec = -1;
    #isVolDragging    = false;

    #autoHideAlpha   = 255;
    #autoHideTimer   = null;
    #fadeTimer       = null;

    #audio           = new AudioAnalyzer();
    #vuKey           = '';
    #vuBgBmp         = null;
    #vuBgRawBmp      = null;
    #vuFgBmp         = null;
    #vuFgRawBmp      = null;
    #vuSegOffsets    = null;
    #vuBarW          = 0;
    #vuBarGap        = 0;
    #vuSegPitch      = 0;
    #vuSegH          = 0;

    #artAccentColor  = null;
    #tooltip         = null;
    #lastTooltipText = '';

    get rect() { return this.#rect; }
    get isSeeking() { return this.#isSeeking; }
    get isDragging() { return this.#isSeeking || this.#isVolDragging; }

    isVisible(cfg) {
        if (!cfg.mediaDisplayEnabled) return false;
        if (!this.#hasAnyElement(cfg)) return false;
        if (cfg.mediaDisplayStyle === 'docked') return true;
        return this.#autoHideAlpha > 0;
    }

    #hasAnyElement(cfg) {
        return cfg.mediaShowTransport || cfg.mediaShowProgress || cfg.mediaShowOrderBtn ||
               cfg.mediaShowStopAfter || cfg.mediaShowVolume || cfg.mediaShowVuMeter;
    }

    #isPillVu(cfg) {
        return cfg.mediaShowVuMeter && (cfg.mediaVuStyle === 'twin' || cfg.mediaVuStyle === 'spectrum' || cfg.mediaVuStyle === 'needle');
    }

    #isSingleRow(barW, cfg, dpiScale) {
        if (cfg.mediaBarLayout === 'single') return true;
        if (cfg.mediaBarLayout === 'two') return false;
        return barW >= Math.round(380 * dpiScale);
    }

    getBarHeight(cfg, panelH, dpiScale, availBarW = 0, allowFullFill = false) {
        if (!cfg.mediaDisplayEnabled || !this.#hasAnyElement(cfg)) return 0;
        const scale = v => Math.round(v * dpiScale);
        if (cfg.mediaBarSize === 'fill') {
            return allowFullFill
                ? Math.max(scale(24), panelH)
                : Math.max(scale(24), Math.floor(panelH * 0.55));
        }

        const hasProgress = cfg.mediaShowProgress;
        const hasControls = cfg.mediaShowTransport || cfg.mediaShowOrderBtn || cfg.mediaShowStopAfter || cfg.mediaShowVolume;
        const wantsTwoRow = hasProgress && (hasControls || this.#isPillVu(cfg));
        const singleRow = !wantsTwoRow || (availBarW > 0 && this.#isSingleRow(availBarW, cfg, dpiScale));

        let table = singleRow
            ? { compact: 28, normal: 34, large: 42, veryLarge: 54 }
            : { compact: 46, normal: 58, large: 70, veryLarge: 90 };

        if (cfg.mediaShowVuMeter && cfg.mediaVuStyle === 'needle' && !singleRow) {
            table = { compact: 56, normal: 70, large: 86, veryLarge: 112 };
        }

        const base = table[cfg.mediaBarSize] ?? table.normal;
        const desired = scale(base);
        const maxAllowed = Math.max(scale(24), Math.floor(panelH * 0.65));
        return Math.min(desired, maxAllowed);
    }

    computeRect(w, h, cfg, dpiScale, extraInsets = null, dockBounds = null, allowFullFill = false) {
        if (!cfg.mediaDisplayEnabled || !this.#hasAnyElement(cfg) || w <= 0 || h <= 0) {
            this.#rect = { x: 0, y: 0, w: 0, h: 0 };
            this.#hits.clear();
            return this.#rect;
        }
        const scale = v => Math.round(v * dpiScale);
        const b = scale(cfg.borderSize);
        const inL = dockBounds ? dockBounds.x : (b + (extraInsets ? extraInsets.left   : 0) + scale(cfg.padLeft));
        const inR = b + (extraInsets ? extraInsets.right  : 0) + scale(cfg.padRight);
        const inT = b + (extraInsets ? extraInsets.top    : 0) + scale(cfg.padTop);
        const inB = b + (extraInsets ? extraInsets.bottom : 0) + scale(cfg.padBottom);

        const availH = Math.max(10, h - inT - inB);
        const barW = dockBounds ? Math.max(20, dockBounds.w) : Math.max(20, w - inL - inR);
        const barH = this.getBarHeight(cfg, availH, dpiScale, barW, allowFullFill);
        if (barH <= 0) {
            this.#rect = { x: 0, y: 0, w: 0, h: 0 };
            this.#hits.clear();
            return this.#rect;
        }

        let y;
        if (cfg.mediaBarPosition === 'top') {
            y = inT;
        } else if (cfg.mediaBarPosition === 'center') {
            y = inT + Math.max(0, Math.floor((availH - barH) / 2));
        } else {
            y = Math.max(inT, h - inB - barH);
        }

        this.#rect = { x: inL, y, w: barW, h: barH };
        return this.#rect;
    }

    extractArtAccent(img) {
        if (!img || img.Width <= 0 || img.Height <= 0) {
            this.#artAccentColor = null;
            return;
        }
        try {
            const raw = img.GetColourSchemeJSON(5);
            if (!raw) { this.#artAccentColor = null; return; }
            const arr = JSON.parse(raw);
            if (!Array.isArray(arr) || !arr.length) { this.#artAccentColor = null; return; }

            let bestCol = arr[0].col >>> 0;
            let bestScore = -1;
            for (const item of arr) {
                const c = item.col >>> 0;
                const r = (c >>> 16) & 0xFF;
                const g = (c >>> 8) & 0xFF;
                const b = c & 0xFF;
                const maxC = Math.max(r, g, b);
                const minC = Math.min(r, g, b);
                const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
                const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
                const score = sat * 2 + (lum > 0.2 && lum < 0.85 ? 1 : 0.2);
                if (score > bestScore) {
                    bestScore = score;
                    bestCol = c;
                }
            }
            this.#artAccentColor = GdiUtils.ensureMinLuminance(bestCol | 0xFF000000, 0.50);
        } catch {
            this.#artAccentColor = null;
        }
    }

    clearArtAccent() {
        this.#artAccentColor = null;
    }

    sampleAudioChunk(cfg) {
        return this.#audio.sample(
            cfg?.mediaVuStyle === 'spectrum',
            cfg?.mediaBarSize === 'fill' || cfg?.mediaBarSize === 'veryLarge'
        );
    }

    resetVu() {
        this.#audio.reset();
    }

    disposeVuSprites() {
        if (this.#vuBgRawBmp) { try { this.#vuBgRawBmp.Dispose(); } catch {} this.#vuBgRawBmp = null; }
        if (this.#vuBgBmp)    { try { this.#vuBgBmp.Dispose(); }    catch {} this.#vuBgBmp    = null; }
        if (this.#vuFgRawBmp) { try { this.#vuFgRawBmp.Dispose(); } catch {} this.#vuFgRawBmp = null; }
        if (this.#vuFgBmp)    { try { this.#vuFgBmp.Dispose(); }    catch {} this.#vuFgBmp    = null; }
        this.#vuSegOffsets = null;
        this.#vuKey = '';
    }

    stopTimers() {
        if (this.#autoHideTimer) { window.ClearTimeout(this.#autoHideTimer); this.#autoHideTimer = null; }
        if (this.#fadeTimer)     { window.ClearInterval(this.#fadeTimer);    this.#fadeTimer = null; }
    }

    syncStyle(cfg) {
        if (cfg.mediaDisplayStyle !== 'autohide') {
            this.stopTimers();
            this.#autoHideAlpha = 255;
        }
    }

    deactivate() {
        this.stopTimers();
        this.#rect = { x: 0, y: 0, w: 0, h: 0 };
        this.#hits.clear();
        const hadHover = Boolean(this.#hoverId);
        this.#hoverId = null;
        this.#pressedId = null;
        this.#isSeeking = false;
        this.#isVolDragging = false;
        this.#hoverSeekRatio = -1;
        this.#lastHoverSeekSec = -1;
        this.resetVu();
        this.disposeVuSprites();
        this.resetTooltip();
        if (hadHover) {
            try { window.SetCursor(32512); } catch {}
        }
    }

    notifyMouseActivity(cfg, repaintFn, isLiveFn) {
        if (!cfg.mediaDisplayEnabled || !this.#hasAnyElement(cfg)) return;
        if (cfg.mediaDisplayStyle !== 'autohide') {
            this.#autoHideAlpha = 255;
            return;
        }
        this.#startFade(true, repaintFn, isLiveFn);
        if (this.#autoHideTimer) window.ClearTimeout(this.#autoHideTimer);
        this.#autoHideTimer = window.SetTimeout(() => {
            this.#autoHideTimer = null;
            if ((typeof isLiveFn === 'function' && !isLiveFn()) || !window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
            if (!this.#hoverId && !this.isDragging) {
                this.#startFade(false, repaintFn, isLiveFn);
            }
        }, 2200);
    }

    hideNow(cfg, repaintFn, isLiveFn = null) {
        if (this.#autoHideTimer) { window.ClearTimeout(this.#autoHideTimer); this.#autoHideTimer = null; }
        const hadVisualState = Boolean(this.#hoverId || this.#pressedId || this.#hoverSeekRatio >= 0);
        this.#hoverId = null;
        this.#pressedId = null;
        this.#hoverSeekRatio = -1;
        this.#lastHoverSeekSec = -1;
        this.#setTooltip('');
        if (!cfg.mediaDisplayEnabled || !this.#hasAnyElement(cfg)) return;
        if (cfg.mediaDisplayStyle === 'autohide' && !this.isDragging) {
            this.#startFade(false, repaintFn, isLiveFn);
        } else if (hadVisualState) {
            repaintFn();
        }
    }

    #startFade(fadeIn, repaintFn, isLiveFn = null) {
        if (this.#fadeTimer) { window.ClearInterval(this.#fadeTimer); this.#fadeTimer = null; }
        const target = fadeIn ? 255 : 0;
        if (this.#autoHideAlpha === target) return;
        if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
            this.#autoHideAlpha = target;
            return;
        }

        this.#fadeTimer = window.SetInterval(() => {
            if ((typeof isLiveFn === 'function' && !isLiveFn()) || !window.IsVisible || window.Width <= 0 || window.Height <= 0) {
                if (this.#fadeTimer) { window.ClearInterval(this.#fadeTimer); this.#fadeTimer = null; }
                return;
            }
            if (fadeIn) {
                this.#autoHideAlpha = Math.min(255, this.#autoHideAlpha + 42);
            } else {
                this.#autoHideAlpha = Math.max(0, this.#autoHideAlpha - 28);
            }
            repaintFn();
            if (this.#autoHideAlpha === target) {
                window.ClearInterval(this.#fadeTimer);
                this.#fadeTimer = null;
            }
        }, 20);
    }

    #resolvePalette(cfg, phosphorColor, textThemeColor = null) {
        const isDarkUI = (typeof window.IsDark === 'boolean') ? window.IsDark : true;
        const lightSurface = (cfg.mediaAccentMode === 'auto' && cfg.bgUseUIColor && !isDarkUI && !cfg.crtMode);

        let accent;
        if (cfg.mediaAccentMode === 'phosphor') {
            accent = GdiUtils.ensureMinLuminance(phosphorColor, 0.48);
        } else if (cfg.mediaAccentMode === 'textTheme') {
            accent = GdiUtils.ensureMinLuminance(textThemeColor ?? phosphorColor, 0.48);
        } else if (cfg.mediaAccentMode === 'artwork') {
            accent = this.#artAccentColor ?? GdiUtils.ensureMinLuminance(phosphorColor, 0.48);
        } else if (cfg.mediaAccentMode === 'auto') {
            accent = isDarkUI ? GdiUtils.RGB(110, 220, 255) : GdiUtils.RGB(20, 105, 200);
        } else {
            accent = GdiUtils.RGB(245, 245, 245);
        }

        const fg = lightSurface ? GdiUtils.RGB(25, 25, 28) : GdiUtils.RGB(245, 245, 248);
        const fgDim = lightSurface ? GdiUtils.RGB(90, 95, 105) : GdiUtils.RGB(170, 175, 185);
        const bgBase = lightSurface ? GdiUtils.RGB(242, 244, 248) : GdiUtils.RGB(14, 15, 19);

        let bgAlpha = 185;
        let borderAlpha = 45;
        if (cfg.mediaBarBackdrop === 'solid') {
            bgAlpha = 242;
            borderAlpha = 70;
        } else if (cfg.mediaBarBackdrop === 'minimal') {
            bgAlpha = 0;
            borderAlpha = 0;
        }

        const masterA = cfg.mediaDisplayStyle === 'autohide' ? (this.#autoHideAlpha / 255) : 1;
        return {
            accent,
            fg,
            fgDim,
            clipCol: GdiUtils.RGB(255, 58, 52),
            bgCol: GdiUtils.setAlpha(bgBase, Math.round(bgAlpha * masterA)),
            borderCol: GdiUtils.setAlpha(fg, Math.round(borderAlpha * masterA)),
            trackCol: GdiUtils.setAlpha(fg, Math.round((lightSurface ? 48 : 55) * masterA)),
            hoverBg: GdiUtils.setAlpha(fg, Math.round(32 * masterA)),
            pressedBg: GdiUtils.setAlpha(fg, Math.round(58 * masterA)),
            masterA
        };
    }

    draw(gr, cfg, dpiScale, fonts, phosphorColor, textThemeColor = null) {
        if (!this.isVisible(cfg)) return;
        const r = this.#rect;
        if (r.w <= 20 || r.h <= 16) return;

        const scale = v => Math.round(v * dpiScale);
        const pal = this.#resolvePalette(cfg, phosphorColor, textThemeColor);
        const aScale = v => Math.round(v * pal.masterA);
        const applyA = (col, alpha = 255) => GdiUtils.setAlpha(col, aScale(alpha));

        this.#hits.clear();
        gr.SetSmoothingMode(2);
        gr.SetTextRenderingHint(5);

        try {
            if (cfg.mediaBarBackdrop !== 'minimal') {
                const rad = Math.min(scale(6), Math.floor(r.w / 2), Math.floor(r.h / 2));
                gr.FillRoundRect(r.x, r.y, r.w, r.h, rad, rad, pal.bgCol);
                gr.DrawRoundRect(r.x, r.y, r.w, r.h, rad, rad, Math.max(1, scale(1)), pal.borderCol);
            }

            const padX = scale(10);
            const innerX = r.x + padX;
            const innerW = Math.max(20, r.w - padX * 2);

            const hasProgress = cfg.mediaShowProgress;
            const hasControls = cfg.mediaShowTransport || cfg.mediaShowOrderBtn || cfg.mediaShowStopAfter || cfg.mediaShowVolume;
            const wantsTwoRow = hasProgress && (hasControls || this.#isPillVu(cfg));
            const singleRow = wantsTwoRow && this.#isSingleRow(r.w, cfg, dpiScale);

            if (!hasProgress && !hasControls && cfg.mediaShowVuMeter) {
                const vuArea = { x: innerX, y: r.y + scale(6), w: innerW, h: Math.max(12, r.h - scale(12)) };
                this.#drawSelectedVu(gr, vuArea, cfg, scale, fonts, pal, applyA);
            } else if (singleRow) {
                this.#drawSingleRow(gr, { x: innerX, y: r.y + scale(2), w: innerW, h: r.h - scale(4) }, cfg, dpiScale, fonts, pal, applyA);
            } else if (wantsTwoRow) {
                const row1H = Math.max(scale(14), Math.round(r.h * (cfg.mediaVuStyle === 'needle' ? 0.28 : 0.36)));
                const row2H = Math.max(scale(18), r.h - row1H);
                this.#drawProgressRow(gr, { x: innerX, y: r.y + scale(3), w: innerW, h: row1H - scale(2) }, cfg, dpiScale, fonts, pal, applyA);
                this.#drawControlRow(gr, { x: innerX, y: r.y + row1H, w: innerW, h: row2H - scale(2) }, cfg, dpiScale, fonts, pal, applyA);
            } else if (hasProgress) {
                this.#drawProgressRow(gr, { x: innerX, y: r.y + scale(2), w: innerW, h: r.h - scale(4) }, cfg, dpiScale, fonts, pal, applyA);
            } else {
                this.#drawControlRow(gr, { x: innerX, y: r.y + scale(2), w: innerW, h: r.h - scale(4) }, cfg, dpiScale, fonts, pal, applyA);
            }
        } finally {
            try { gr.SetTextRenderingHint(0); } catch {}
            try { gr.SetSmoothingMode(0); } catch {}
        }
    }

    #drawSelectedVu(gr, vr, cfg, scale, fonts, pal, applyA) {
        if (cfg.mediaVuStyle === 'spectrum') {
            this.#drawSpectrumVu(gr, vr, scale, pal, applyA);
        } else if (cfg.mediaVuStyle === 'needle') {
            this.#drawNeedleVu(gr, vr, scale, fonts, pal, applyA);
        } else {
            this.#drawTwinVu(gr, vr, scale, pal, applyA);
        }
    }

    #drawSingleRow(gr, r, cfg, dpiScale, fonts, pal, applyA) {
        const scale = v => Math.round(v * dpiScale);
        const btnSz = Math.min(r.h - scale(2), scale(
            cfg.mediaBarSize === 'fill' ? 40
            : cfg.mediaBarSize === 'veryLarge' ? 36
            : cfg.mediaBarSize === 'large' ? 28
            : (cfg.mediaBarSize === 'compact' ? 20 : 24)
        ));
        const btnGap = scale(cfg.mediaBarSize === 'compact' ? 3 : 4);
        const cy = Math.floor(r.y + (r.h - btnSz) / 2);

        let lx = r.x;
        let rx = r.x + r.w;

        if (cfg.mediaShowOrderBtn && (rx - lx) >= scale(280)) {
            const rect = { id: 'order', x: lx, y: cy, w: btnSz, h: btnSz };
            this.#hits.set('order', rect);
            this.#drawButtonBg(gr, rect, 'order', scale, pal);
            this.#drawOrderIcon(gr, rect, scale, pal, applyA);
            lx += btnSz + btnGap;
        }
        if (cfg.mediaShowStopAfter && (rx - lx) >= scale(260)) {
            const rect = { id: 'stopAfter', x: lx, y: cy, w: btnSz, h: btnSz };
            this.#hits.set('stopAfter', rect);
            this.#drawButtonBg(gr, rect, 'stopAfter', scale, pal);
            this.#drawStopAfterIcon(gr, rect, scale, pal, applyA);
            lx += btnSz + btnGap;
        }
        if (lx > r.x) lx += scale(4);

        if (cfg.mediaShowTransport && (rx - lx) >= btnSz * 4 + btnGap * 3 + scale(20)) {
            const ids = ['prev', 'play', 'stop', 'next'];
            for (let i = 0; i < ids.length; i++) {
                const id = ids[i];
                const rect = { id, x: lx, y: cy, w: btnSz, h: btnSz };
                this.#hits.set(id, rect);
                this.#drawButtonBg(gr, rect, id, scale, pal);
                this.#drawTransportIcon(gr, rect, id, scale, pal, applyA);
                lx += btnSz + btnGap;
            }
            lx += scale(6);
        }

        if (cfg.mediaShowVolume && (rx - lx) >= btnSz + scale(60)) {
            const sliderGap = scale(5);
            const maxVolW = scale(
                (cfg.mediaBarSize === 'veryLarge' || cfg.mediaBarSize === 'fill') ? 92
                : (cfg.mediaBarSize === 'large' ? 76 : 58)
            );
            const availForVol = (rx - lx) - btnSz - sliderGap - scale(90);
            const volW = availForVol >= scale(28) ? Math.min(maxVolW, availForVol) : 0;

            if (volW > 0) {
                const vx = rx - volW;
                const volRect = { id: 'vol', x: vx, y: cy, w: volW, h: btnSz };
                this.#hits.set('vol', volRect);
                this.#drawVolumeSlider(gr, volRect, scale, pal, applyA);
                rx = vx - sliderGap;
            }

            const mx = rx - btnSz;
            const muteRect = { id: 'mute', x: mx, y: cy, w: btnSz, h: btnSz };
            this.#hits.set('mute', muteRect);
            this.#drawButtonBg(gr, muteRect, 'mute', scale, pal);
            this.#drawVolumeIcon(gr, muteRect, scale, pal, applyA);
            rx = mx - scale(6);
        }

        if (this.#isPillVu(cfg) && (rx - lx) >= scale(165)) {
            const vuW = scale(cfg.mediaVuStyle === 'spectrum' ? 72 : (cfg.mediaVuStyle === 'needle' ? 78 : 54));
            const vuH = cfg.mediaVuStyle === 'needle'
                ? Math.max(scale(18), r.h - scale(4))
                : Math.max(scale(12), Math.round(btnSz * (cfg.mediaVuStyle === 'spectrum' ? 0.72 : 0.60)));
            const vuY = Math.floor(r.y + (r.h - vuH) / 2);
            this.#drawSelectedVu(gr, { x: rx - vuW, y: vuY, w: vuW, h: vuH }, cfg, scale, fonts, pal, applyA);
            rx -= (vuW + scale(6));
        }

        if (cfg.mediaShowProgress && (rx - lx) >= scale(40)) {
            const pr = { x: lx, y: r.y, w: rx - lx, h: r.h };
            if (pr.w >= scale(130)) {
                this.#drawProgressRow(gr, pr, cfg, dpiScale, fonts, pal, applyA);
            } else {
                const trackH = Math.max(scale(3), scale(4));
                const trackY = Math.floor(pr.y + (pr.h - trackH) / 2);
                const trRad = Math.max(1, Math.floor(trackH / 2));
                const isPlaying = fb.IsPlaying;
                const len = isPlaying ? fb.PlaybackLength : 0;
                const curTime = this.#isSeeking ? this.#seekPreviewTime : (isPlaying ? fb.PlaybackTime : 0);
                const ratio = (isPlaying && len > 0) ? GdiUtils.clamp(curTime / len, 0, 1) : (isPlaying && len <= 0 ? 1 : 0);
                gr.FillRoundRect(pr.x, trackY, pr.w, trackH, trRad, trRad, pal.trackCol);
                const fillW = Math.round(pr.w * ratio);
                if (fillW > 0) gr.FillRoundRect(pr.x, trackY, Math.min(pr.w, Math.max(trRad * 2, fillW)), trackH, trRad, trRad, applyA(pal.accent, 235));
                this.#hits.set('seek', { id: 'seek', x: pr.x, y: pr.y, w: pr.w, h: pr.h });
            }
        }
    }

    #drawProgressRow(gr, pr, cfg, dpiScale, fonts, pal, applyA) {
        const scale = v => Math.round(v * dpiScale);
        const sizeBump = (cfg.mediaBarSize === 'veryLarge' || cfg.mediaBarSize === 'fill') ? 2
                       : (cfg.mediaBarSize === 'large' ? 1 : (cfg.mediaBarSize === 'compact' ? -1 : 0));
        const font = fonts.get('Segoe UI', Math.max(8, scale(10 + sizeBump)), 0);

        const isPlaying = fb.IsPlaying;
        const len = isPlaying ? fb.PlaybackLength : 0;
        const curTime = this.#isSeeking ? this.#seekPreviewTime : (isPlaying ? fb.PlaybackTime : 0);
        const isLive = isPlaying && len <= 0;

        const leftText = isPlaying ? GdiUtils.formatTime(curTime) : '0:00';
        let rightText = '0:00';
        if (isLive) {
            rightText = 'LIVE';
        } else if (isPlaying && len > 0) {
            rightText = cfg.mediaTimeRemaining
                ? `-${GdiUtils.formatTime(Math.max(0, len - curTime))}`
                : GdiUtils.formatTime(len);
        }

        const timeW = Math.min(Math.floor(pr.w * 0.24), scale((len >= 3600 ? 54 : 44) + Math.max(0, sizeBump) * 4));
        const gap = scale(8);

        const leftBox  = { x: pr.x, y: pr.y, w: timeW, h: pr.h };
        const rightBox = { x: pr.x + pr.w - timeW, y: pr.y, w: timeW, h: pr.h };
        const barX = leftBox.x + leftBox.w + gap;
        const barW = Math.max(20, rightBox.x - gap - barX);

        if (font) {
            gr.DrawString(leftText, font, applyA(pal.fgDim, 235), leftBox.x, leftBox.y, leftBox.w, leftBox.h, 0x01000000);
            const rightCol = isLive ? pal.accent : (this.#hoverId === 'timeRight' ? pal.fg : pal.fgDim);
            gr.DrawString(rightText, font, applyA(rightCol, 240), rightBox.x, rightBox.y, rightBox.w, rightBox.h, 0x21000000);
        }
        this.#hits.set('timeRight', { id: 'timeRight', ...rightBox });

        const trackH = Math.max(scale(3), Math.round(scale(4)));
        const trackY = Math.floor(pr.y + (pr.h - trackH) / 2);

        if (cfg.mediaShowVuMeter && cfg.mediaVuStyle === 'bar' && (this.#audio.peakL > 0 || this.#audio.peakR > 0 || this.#audio.rmsL > 0)) {
            const vuH = Math.max(scale(2), trackH + scale(4));
            const vuY = Math.floor(pr.y + (pr.h - vuH) / 2);
            const avgRms = (this.#audio.rmsL + this.#audio.rmsR) * 0.5;
            const avgHold = (this.#audio.holdL + this.#audio.holdR) * 0.5;
            const vuW = Math.min(barW, Math.round(barW * avgRms));
            if (vuW > 0) {
                gr.FillRoundRect(barX, vuY, vuW, vuH, scale(2), scale(2), applyA(pal.accent, 65));
            }
            if (avgHold > 0.04) {
                const hx = barX + Math.min(barW - 2, Math.round(barW * avgHold));
                gr.FillSolidRect(hx, vuY, Math.max(1, scale(1.5)), vuH, applyA(pal.fg, 165));
            }
            if (this.#audio.clipL > 0 || this.#audio.clipR > 0) {
                const cSz = Math.max(3, scale(4));
                gr.FillEllipse(barX + barW - cSz, vuY + Math.floor((vuH - cSz) / 2), cSz, cSz, applyA(pal.clipCol, 240));
            }
        }

        const trRad = Math.max(1, Math.floor(trackH / 2));
        gr.FillRoundRect(barX, trackY, barW, trackH, trRad, trRad, pal.trackCol);

        const ratio = (isPlaying && len > 0) ? GdiUtils.clamp(curTime / len, 0, 1) : (isLive ? 1 : 0);
        const fillW = Math.round(barW * ratio);
        if (fillW > 0) {
            const fillAlpha = isLive ? 130 : 235;
            gr.FillRoundRect(barX, trackY, Math.min(barW, Math.max(trRad * 2, fillW)), trackH, trRad, trRad, applyA(pal.accent, fillAlpha));
        }

        if (!isLive && isPlaying && len > 0 && (this.#hoverId === 'seek' || this.#isSeeking) && this.#hoverSeekRatio >= 0) {
            const knobX = barX + Math.round(barW * ratio);
            const knobR = scale(this.#isSeeking ? 5.5 : 4.5);
            gr.FillEllipse(knobX - knobR, trackY + trackH / 2 - knobR, knobR * 2, knobR * 2, applyA(pal.fg, 250));
            gr.DrawEllipse(knobX - knobR, trackY + trackH / 2 - knobR, knobR * 2, knobR * 2, Math.max(1, scale(1)), applyA(pal.accent, 230));
        }

        this.#hits.set('seek', { id: 'seek', x: barX, y: pr.y, w: barW, h: pr.h });
    }

    #drawControlRow(gr, cr, cfg, dpiScale, fonts, pal, applyA) {
        const scale = v => Math.round(v * dpiScale);
        const btnSz = Math.min(cr.h - scale(2), scale(
            cfg.mediaBarSize === 'fill' ? 44
            : cfg.mediaBarSize === 'veryLarge' ? 38
            : cfg.mediaBarSize === 'large' ? 32
            : (cfg.mediaBarSize === 'compact' ? 22 : 26)
        ));
        const btnGap = scale(cfg.mediaBarSize === 'compact' ? 4 : 6);
        const cy = Math.floor(cr.y + (cr.h - btnSz) / 2);

        let centerLeft = cr.x + Math.floor(cr.w / 2);
        let centerRight = centerLeft;

        if (cfg.mediaShowTransport) {
            const count = 4;
            const totalW = count * btnSz + (count - 1) * btnGap;
            const startX = Math.floor(cr.x + (cr.w - totalW) / 2);
            centerLeft = startX;
            centerRight = startX + totalW;

            const ids = ['prev', 'play', 'stop', 'next'];
            ids.forEach((id, idx) => {
                const bx = startX + idx * (btnSz + btnGap);
                const rect = { id, x: bx, y: cy, w: btnSz, h: btnSz };
                this.#hits.set(id, rect);
                this.#drawButtonBg(gr, rect, id, scale, pal);
                this.#drawTransportIcon(gr, rect, id, scale, pal, applyA);
            });
        }

        let lx = cr.x;
        const leftLimit = cfg.mediaShowTransport ? centerLeft - scale(8) : cr.x + Math.floor(cr.w * 0.55);

        if (cfg.mediaShowOrderBtn && lx + btnSz <= leftLimit) {
            const rect = { id: 'order', x: lx, y: cy, w: btnSz, h: btnSz };
            this.#hits.set('order', rect);
            this.#drawButtonBg(gr, rect, 'order', scale, pal);
            this.#drawOrderIcon(gr, rect, scale, pal, applyA);
            lx += btnSz + btnGap;
        }

        if (cfg.mediaShowStopAfter && lx + btnSz <= leftLimit) {
            const rect = { id: 'stopAfter', x: lx, y: cy, w: btnSz, h: btnSz };
            this.#hits.set('stopAfter', rect);
            this.#drawButtonBg(gr, rect, 'stopAfter', scale, pal);
            this.#drawStopAfterIcon(gr, rect, scale, pal, applyA);
            lx += btnSz + btnGap;
        }

        if (this.#isPillVu(cfg)) {
            const maxVuW = cfg.mediaVuStyle === 'needle' ? scale(110) : (cfg.mediaVuStyle === 'spectrum' ? scale(96) : scale(68));
            const vuW = Math.min(maxVuW, leftLimit - lx - scale(4));
            if (vuW >= scale(28)) {
                const vuH = cfg.mediaVuStyle === 'needle'
                    ? Math.max(scale(20), cr.h - scale(4))
                    : Math.max(scale(12), Math.round(btnSz * (cfg.mediaVuStyle === 'spectrum' ? 0.78 : 0.62)));
                const vuY = Math.floor(cr.y + (cr.h - vuH) / 2);
                this.#drawSelectedVu(gr, { x: lx + scale(2), y: vuY, w: vuW, h: vuH }, cfg, scale, fonts, pal, applyA);
            }
        }

        if (cfg.mediaShowVolume) {
            const rightLimit = cfg.mediaShowTransport ? centerRight + scale(8) : lx + scale(8);
            const availRight = (cr.x + cr.w) - rightLimit;

            if (availRight >= btnSz) {
                const sliderGap = scale(6);
                const maxVolW = scale(
                    (cfg.mediaBarSize === 'veryLarge' || cfg.mediaBarSize === 'fill') ? 96
                    : (cfg.mediaBarSize === 'large' ? 84 : 68)
                );
                const volW = availRight >= btnSz + sliderGap + scale(28)
                    ? Math.min(maxVolW, availRight - btnSz - sliderGap)
                    : 0;

                const muteX = volW > 0 ? (cr.x + cr.w - volW - sliderGap - btnSz) : (cr.x + cr.w - btnSz);
                const muteRect = { id: 'mute', x: muteX, y: cy, w: btnSz, h: btnSz };
                this.#hits.set('mute', muteRect);
                this.#drawButtonBg(gr, muteRect, 'mute', scale, pal);
                this.#drawVolumeIcon(gr, muteRect, scale, pal, applyA);

                if (volW > 0) {
                    const vx = cr.x + cr.w - volW;
                    const volRect = { id: 'vol', x: vx, y: cy, w: volW, h: btnSz };
                    this.#hits.set('vol', volRect);
                    this.#drawVolumeSlider(gr, volRect, scale, pal, applyA);
                }
            }
        }
    }

    #drawButtonBg(gr, r, id, scale, pal) {
        const rad = Math.min(scale(4), Math.floor(r.w / 2), Math.floor(r.h / 2));
        if (this.#pressedId === id) {
            gr.FillRoundRect(r.x, r.y, r.w, r.h, rad, rad, pal.pressedBg);
        } else if (this.#hoverId === id) {
            gr.FillRoundRect(r.x, r.y, r.w, r.h, rad, rad, pal.hoverBg);
        }
    }

    #drawTransportIcon(gr, r, id, scale, pal, applyA) {
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        const isPlay = id === 'play';
        const active = isPlay && fb.IsPlaying && !fb.IsPaused;
        const col = applyA(active ? pal.accent : pal.fg, (id === 'stop' && !fb.IsPlaying) ? 110 : 240);
        const s = Math.max(4, Math.round(r.w * 0.24));

        if (id === 'play') {
            if (fb.IsPlaying && !fb.IsPaused) {
                const bw = Math.max(2, Math.round(s * 0.45));
                const gap = Math.max(2, Math.round(s * 0.45));
                gr.FillSolidRect(cx - gap / 2 - bw, cy - s, bw, s * 2, col);
                gr.FillSolidRect(cx + gap / 2, cy - s, bw, s * 2, col);
            } else {
                gr.FillPolygon(col, 0, [cx - s * 0.65, cy - s, cx + s * 1.0, cy, cx - s * 0.65, cy + s]);
            }
        } else if (id === 'stop') {
            const sz = Math.round(s * 1.65);
            gr.FillSolidRect(cx - sz / 2, cy - sz / 2, sz, sz, col);
        } else if (id === 'prev') {
            const bw = Math.max(2, Math.round(s * 0.34));
            const left = cx - s * 0.9;
            gr.FillSolidRect(left, cy - s * 0.85, bw, s * 1.7, col);
            gr.FillPolygon(col, 0, [cx + s * 0.9, cy - s * 0.85, left + bw + 1, cy, cx + s * 0.9, cy + s * 0.85]);
        } else if (id === 'next') {
            const bw = Math.max(2, Math.round(s * 0.34));
            const right = cx + s * 0.9 - bw;
            gr.FillSolidRect(right, cy - s * 0.85, bw, s * 1.7, col);
            gr.FillPolygon(col, 0, [cx - s * 0.9, cy - s * 0.85, right - 1, cy, cx - s * 0.9, cy + s * 0.85]);
        }
    }

    #drawOrderIcon(gr, r, scale, pal, applyA) {
        const order = plman.PlaybackOrder;
        const isDefault = order === 0;
        const col = applyA(isDefault ? pal.fgDim : pal.accent, isDefault ? 200 : 245);
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        const s = Math.max(4, Math.round(r.w * 0.24));
        const lw = Math.max(1, scale(1.4));

        if (order === 0) {
            gr.DrawLine(cx - s, cy, cx + s * 0.7, cy, lw, col);
            gr.FillPolygon(col, 0, [cx + s * 0.3, cy - s * 0.55, cx + s, cy, cx + s * 0.3, cy + s * 0.55]);
        } else if (order === 1 || order === 2) {
            gr.DrawRoundRect(cx - s, cy - s * 0.65, s * 2, s * 1.3, scale(3), scale(3), lw, col);
            if (order === 2) {
                const tinyR = Math.max(2, scale(2.3));
                gr.FillEllipse(cx - tinyR, cy - tinyR, tinyR * 2, tinyR * 2, col);
            }
        } else {
            gr.DrawLine(cx - s, cy - s * 0.6, cx + s, cy + s * 0.6, lw, col);
            gr.DrawLine(cx - s, cy + s * 0.6, cx + s, cy - s * 0.6, lw, col);
            gr.FillPolygon(col, 0, [cx + s * 0.45, cy - s * 0.85, cx + s * 1.05, cy - s * 0.6, cx + s * 0.6, cy - s * 0.2]);
            gr.FillPolygon(col, 0, [cx + s * 0.45, cy + s * 0.85, cx + s * 1.05, cy + s * 0.6, cx + s * 0.6, cy + s * 0.2]);
        }
    }

    #drawStopAfterIcon(gr, r, scale, pal, applyA) {
        const active = fb.StopAfterCurrent;
        const col = applyA(active ? pal.accent : pal.fgDim, active ? 245 : 195);
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        const s = Math.max(4, Math.round(r.w * 0.22));
        const lw = Math.max(1, scale(1.4));

        gr.DrawRect(cx - s, cy - s, s * 2, s * 2, lw, col);
        const inner = Math.max(2, Math.round(s * 0.9));
        if (active) {
            gr.FillSolidRect(cx - inner / 2, cy - inner / 2, inner, inner, col);
        } else {
            gr.DrawLine(cx + s + scale(2), cy - s * 0.7, cx + s + scale(2), cy + s * 0.7, lw, col);
        }
    }

    #drawVolumeIcon(gr, r, scale, pal, applyA) {
        const muted = fb.Volume <= -99.9;
        const col = applyA(muted ? pal.fgDim : pal.fg, muted ? 165 : 230);
        const cx = r.x + r.w / 2;
        const cy = r.y + r.h / 2;
        const s = Math.max(4, Math.round(r.w * 0.22));
        const lw = Math.max(1, scale(1.4));

        gr.FillPolygon(col, 0, [
            cx - s * 0.9,  cy - s * 0.45,
            cx - s * 0.35, cy - s * 0.45,
            cx + s * 0.25, cy - s * 0.95,
            cx + s * 0.25, cy + s * 0.95,
            cx - s * 0.35, cy + s * 0.45,
            cx - s * 0.9,  cy + s * 0.45
        ]);

        if (muted) {
            const xCol = applyA(GdiUtils.RGB(235, 95, 95), 240);
            gr.DrawLine(cx + s * 0.5, cy - s * 0.5, cx + s * 1.1, cy + s * 0.5, lw, xCol);
            gr.DrawLine(cx + s * 1.1, cy - s * 0.5, cx + s * 0.5, cy + s * 0.5, lw, xCol);
        } else {
            gr.DrawLine(cx + s * 0.65, cy - s * 0.45, cx + s * 0.65, cy + s * 0.45, lw, col);
            if (fb.Volume > -20) {
                gr.DrawLine(cx + s * 1.0, cy - s * 0.75, cx + s * 1.0, cy + s * 0.75, lw, col);
            }
        }
    }

    #drawVolumeSlider(gr, vr, scale, pal, applyA) {
        const norm = MediaDisplayBar.dbToNorm(fb.Volume);
        const trackH = Math.max(scale(3), scale(4));
        const trackY = Math.floor(vr.y + (vr.h - trackH) / 2);
        const rad = Math.max(1, Math.floor(trackH / 2));

        gr.FillRoundRect(vr.x, trackY, vr.w, trackH, rad, rad, pal.trackCol);
        const fillW = Math.round(vr.w * norm);
        if (fillW > 0) {
            gr.FillRoundRect(vr.x, trackY, Math.min(vr.w, Math.max(rad * 2, fillW)), trackH, rad, rad, applyA(pal.accent, 225));
        }

        if (this.#hoverId === 'vol' || this.#isVolDragging) {
            const kx = vr.x + fillW;
            const kr = Math.min(scale(4.5), Math.floor(vr.h / 2));
            gr.FillEllipse(kx - kr, trackY + trackH / 2 - kr, kr * 2, kr * 2, applyA(pal.fg, 250));
        }
    }

    #ensureVuSprites(kind, vr, scale, fonts, pal) {
        const key = `${kind}|${vr.w}x${vr.h}|${pal.accent >>> 0}|${pal.fg >>> 0}|${pal.fgDim >>> 0}|${pal.trackCol >>> 0}`;
        if (this.#vuKey === key && this.#vuBgBmp) return true;
        this.disposeVuSprites();

        let bgBmp = null, fgBmp = null, bgG = null, fgG = null, failed = false;
        try {
            bgBmp = gdi.CreateImage(vr.w, vr.h);
            if (!bgBmp || bgBmp.Width <= 0 || bgBmp.Height <= 0) throw new Error('VU bg fail');
            bgG = bgBmp.GetGraphics();
            if (!bgG) throw new Error('VU bg graphics fail');

            if (kind === 'twin') {
                const clipW = Math.max(3, scale(4));
                const clipGap = Math.max(2, scale(2));
                const barW = Math.max(12, vr.w - clipW - clipGap);
                const gap = Math.max(2, scale(2));
                const chH = Math.max(2, Math.floor((vr.h - gap) / 2));
                const yR = chH + gap;

                bgG.FillSolidRect(0, 0, barW, chH, GdiUtils.setAlpha(pal.fg, 55));
                bgG.FillSolidRect(0, yR, barW, chH, GdiUtils.setAlpha(pal.fg, 55));
                bgG.FillSolidRect(barW + clipGap, 0, clipW, chH, GdiUtils.setAlpha(pal.clipCol, 38));
                bgG.FillSolidRect(barW + clipGap, yR, clipW, chH, GdiUtils.setAlpha(pal.clipCol, 38));

                fgBmp = gdi.CreateImage(barW, chH);
                if (!fgBmp) throw new Error('VU fg fail');
                fgG = fgBmp.GetGraphics();
                if (!fgG) throw new Error('VU fg graphics fail');
                fgG.FillGradRect(0, 0, barW, chH, 0, GdiUtils.setAlpha(pal.accent, 210), GdiUtils.setAlpha(pal.accent, 245));
                this.#vuBarW = barW;
            } else if (kind === 'spectrum') {
                const count = AudioAnalyzer.BAND_COUNT;
                const barGap = Math.max(1, scale(1.5));
                const totalGap = barGap * (count - 1);
                const bw = Math.max(1, Math.floor((vr.w - totalGap) / count));
                const segPitch = Math.max(2, scale(3));
                const segH = Math.max(1, segPitch - 1);
                const numSegs = Math.max(3, Math.floor(vr.h / segPitch));

                const offsets = new Int32Array(numSegs);
                for (let b = 0; b < count; b++) {
                    const bx = Math.round(b * (bw + barGap));
                    for (let s = 0; s < numSegs; s++) {
                        const sy = vr.h - (s + 1) * segPitch;
                        if (sy < 0) break;
                        bgG.FillSolidRect(bx, sy, bw, segH, GdiUtils.setAlpha(pal.fg, 22));
                    }
                }

                fgBmp = gdi.CreateImage(bw, vr.h);
                if (!fgBmp) throw new Error('Spec fg fail');
                fgG = fgBmp.GetGraphics();
                if (!fgG) throw new Error('Spec fg graphics fail');
                for (let s = 0; s < numSegs; s++) {
                    const sy = vr.h - (s + 1) * segPitch;
                    if (sy < 0) break;
                    const isPeakZone = s >= numSegs * 0.85;
                    fgG.FillSolidRect(0, sy, bw, segH, isPeakZone ? GdiUtils.setAlpha(pal.clipCol, 235) : GdiUtils.setAlpha(pal.accent, 230));
                    offsets[s] = vr.h - sy;
                }
                this.#vuSegOffsets = offsets;
                this.#vuBarW = bw;
                this.#vuBarGap = barGap;
                this.#vuSegPitch = segPitch;
                this.#vuSegH = segH;
            } else if (kind === 'needle') {
                const gap = Math.max(3, scale(4));
                const mw = Math.floor((vr.w - gap) / 2);
                const mh = vr.h;
                bgG.SetSmoothingMode(2);
                bgG.SetTextRenderingHint(5);
                const drawFace = (mx, label) => {
                    const rad = Math.min(scale(3), Math.floor(mw / 4), Math.floor(mh / 4));
                    bgG.FillRoundRect(mx, 0, mw, mh, rad, rad, GdiUtils.setAlpha(pal.accent, 34));
                    bgG.DrawRoundRect(mx, 0, mw - 1, mh - 1, rad, rad, 1, GdiUtils.setAlpha(pal.fgDim, 100));
                    const pivotX = mx + mw * 0.5;
                    const pivotY = mh * 1.12;
                    const radius = Math.min(mw * 0.44, mh * 0.90);
                    for (let i = 0; i <= 8; i++) {
                        const t = i / 8;
                        const deg = -46 + 92 * t;
                        const radA = (deg - 90) * (Math.PI / 180);
                        const rIn  = radius * (i % 2 === 0 ? 0.72 : 0.80);
                        const rOut = radius * 0.95;
                        const col  = t >= 0.75 ? GdiUtils.setAlpha(pal.clipCol, 220) : GdiUtils.setAlpha(pal.fg, 165);
                        bgG.DrawLine(
                            pivotX + Math.cos(radA) * rIn,  pivotY + Math.sin(radA) * rIn,
                            pivotX + Math.cos(radA) * rOut, pivotY + Math.sin(radA) * rOut,
                            Math.max(1, scale(1)), col
                        );
                    }
                    if (mh >= scale(28)) {
                        const f = fonts.get('Segoe UI', Math.max(7, scale(8)), 1);
                        if (f) bgG.DrawString(label, f, GdiUtils.setAlpha(pal.fgDim, 195), mx + 2, 1, mw - 4, Math.ceil(f.Height) + 2, 0x01000000);
                    }
                };
                drawFace(0, 'L');
                drawFace(mw + gap, 'R');
                bgG.SetSmoothingMode(0);
                bgG.SetTextRenderingHint(0);
            }
        } catch {
            failed = true;
        } finally {
            if (bgG && bgBmp) { try { bgBmp.ReleaseGraphics(bgG); } catch { failed = true; } bgG = null; }
            if (fgG && fgBmp) { try { fgBmp.ReleaseGraphics(fgG); } catch { failed = true; } fgG = null; }
        }

        if (!failed && bgBmp) {
            this.#vuBgBmp = bgBmp; bgBmp = null;
            if (typeof this.#vuBgBmp.CreateRawBitmap === 'function') {
                try { this.#vuBgRawBmp = this.#vuBgBmp.CreateRawBitmap(); } catch { this.#vuBgRawBmp = null; }
            }
            if (fgBmp) {
                this.#vuFgBmp = fgBmp; fgBmp = null;
                if (typeof this.#vuFgBmp.CreateRawBitmap === 'function') {
                    try { this.#vuFgRawBmp = this.#vuFgBmp.CreateRawBitmap(); } catch { this.#vuFgRawBmp = null; }
                }
            }
            this.#vuKey = key;
            return true;
        }
        if (bgBmp) { try { bgBmp.Dispose(); } catch {} }
        if (fgBmp) { try { fgBmp.Dispose(); } catch {} }
        return false;
    }

    #blitSprite(gr, bmp, rawBmp, dx, dy, dw, dh, sx, sy, alpha255) {
        if (rawBmp && typeof gr.GdiAlphaBlend === 'function') {
            gr.GdiAlphaBlend(rawBmp, dx, dy, dw, dh, sx, sy, dw, dh, alpha255);
        } else if (bmp) {
            gr.DrawImage(bmp, dx, dy, dw, dh, sx, sy, dw, dh, 0, alpha255);
        }
    }

    #drawTwinVu(gr, vr, scale, pal, applyA) {
        if (!this.#ensureVuSprites('twin', vr, scale, null, pal)) return;
        const mA = Math.round(255 * pal.masterA);
        this.#blitSprite(gr, this.#vuBgBmp, this.#vuBgRawBmp, vr.x, vr.y, vr.w, vr.h, 0, 0, mA);

        const barW = this.#vuBarW;
        const clipW = Math.max(3, scale(4));
        const clipGap = Math.max(2, scale(2));
        const gap = Math.max(2, scale(2));
        const chH = Math.max(2, Math.floor((vr.h - gap) / 2));
        const yL = vr.y;
        const yR = vr.y + chH + gap;

        const wL = Math.round(barW * GdiUtils.clamp(this.#audio.rmsL, 0, 1));
        const wR = Math.round(barW * GdiUtils.clamp(this.#audio.rmsR, 0, 1));
        if (wL > 0) this.#blitSprite(gr, this.#vuFgBmp, this.#vuFgRawBmp, vr.x, yL, wL, chH, 0, 0, mA);
        if (wR > 0) this.#blitSprite(gr, this.#vuFgBmp, this.#vuFgRawBmp, vr.x, yR, wR, chH, 0, 0, mA);

        const hL = Math.round(barW * GdiUtils.clamp(this.#audio.holdL, 0, 1));
        const hR = Math.round(barW * GdiUtils.clamp(this.#audio.holdR, 0, 1));
        const tickW = Math.max(1, scale(1.5));
        if (hL > 1) gr.FillSolidRect(vr.x + Math.min(barW - tickW, hL), yL, tickW, chH, applyA(pal.fg, 240));
        if (hR > 1) gr.FillSolidRect(vr.x + Math.min(barW - tickW, hR), yR, tickW, chH, applyA(pal.fg, 240));

        const cx = vr.x + barW + clipGap;
        if (this.#audio.clipL > 0) gr.FillSolidRect(cx, yL, clipW, chH, applyA(pal.clipCol, 245));
        if (this.#audio.clipR > 0) gr.FillSolidRect(cx, yR, clipW, chH, applyA(pal.clipCol, 245));
    }

    #drawSpectrumVu(gr, vr, scale, pal, applyA) {
        if (!this.#ensureVuSprites('spectrum', vr, scale, null, pal)) return;
        const mA = Math.round(255 * pal.masterA);
        this.#blitSprite(gr, this.#vuBgBmp, this.#vuBgRawBmp, vr.x, vr.y, vr.w, vr.h, 0, 0, mA);

        const offsets = this.#vuSegOffsets;
        if (!offsets || !offsets.length) return;
        const numSegs = offsets.length;
        const bw = this.#vuBarW;
        const barGap = this.#vuBarGap;
        const segPitch = this.#vuSegPitch;
        const segH = this.#vuSegH;
        const peakCol = applyA(pal.fg, 235);
        const clipCol = applyA(pal.clipCol, 245);

        for (let b = 0; b < AudioAnalyzer.BAND_COUNT; b++) {
            const x = Math.round(vr.x + b * (bw + barGap));
            const litSegs = Math.min(numSegs, Math.round(GdiUtils.clamp(this.#audio.bands[b], 0, 1) * numSegs));
            if (litSegs > 0) {
                const litH = Math.min(vr.h, offsets[litSegs - 1]);
                const srcY = vr.h - litH;
                this.#blitSprite(gr, this.#vuFgBmp, this.#vuFgRawBmp, x, vr.y + srcY, bw, litH, 0, srcY, mA);
            }
            const pk = GdiUtils.clamp(this.#audio.bandPeaks[b], 0, 1);
            if (pk > 0.04) {
                const pkSeg = Math.min(numSegs - 1, Math.floor(pk * numSegs));
                const py = vr.y + vr.h - (pkSeg + 1) * segPitch;
                if (py >= vr.y) {
                    gr.FillSolidRect(x, py, bw, segH, pkSeg >= numSegs * 0.85 ? clipCol : peakCol);
                }
            }
        }
    }

    #drawNeedleVu(gr, vr, scale, fonts, pal, applyA) {
        const gap = Math.max(3, scale(4));
        const mw = Math.floor((vr.w - gap) / 2);
        const mh = vr.h;
        if (mw < 14 || mh < 12) return;
        if (!this.#ensureVuSprites('needle', vr, scale, fonts, pal)) return;

        const mA = Math.round(255 * pal.masterA);
        this.#blitSprite(gr, this.#vuBgBmp, this.#vuBgRawBmp, vr.x, vr.y, vr.w, vr.h, 0, 0, mA);

        const radius = Math.min(mw * 0.44, mh * 0.90);
        const capR = Math.max(2, scale(2.5));
        const lw = Math.max(1.2, scale(1.4));

        const drawNeedle = (mx, level, clipActive) => {
            const pivotX = mx + mw * 0.5;
            const pivotY = vr.y + mh * 1.12;
            const nDeg = -46 + 92 * GdiUtils.clamp(level, 0, 1);
            const nRad = (nDeg - 90) * (Math.PI / 180);
            const tipX = pivotX + Math.cos(nRad) * (radius * 0.96);
            const tipY = Math.max(vr.y + 2, pivotY + Math.sin(nRad) * (radius * 0.96));
            gr.DrawLine(pivotX, vr.y + mh - 1, tipX, tipY, lw, clipActive ? applyA(pal.clipCol, 250) : applyA(pal.fg, 245));
            gr.FillEllipse(pivotX - capR, vr.y + mh - capR, capR * 2, capR * 2, applyA(pal.fgDim, 200));
            if (clipActive) {
                const lr = Math.max(2, scale(2.2));
                gr.FillEllipse(mx + mw - lr * 2 - 2, vr.y + 2, lr * 2, lr * 2, applyA(pal.clipCol, 245));
            }
        };

        drawNeedle(vr.x, this.#audio.rmsL, this.#audio.clipL > 0);
        drawNeedle(vr.x + mw + gap, this.#audio.rmsR, this.#audio.clipR > 0);
    }

    static dbToNorm(db) {
        if (!Number.isFinite(db) || db <= -99.9) return 0;
        if (db >= 0) return 1;
        return GdiUtils.clamp(Math.pow(10, db / 50), 0, 1);
    }

    static normToDb(norm) {
        const n = GdiUtils.clamp(norm, 0, 1);
        if (n <= 0.01) return -100;
        return GdiUtils.clamp(50 * Math.log10(n), -100, 0);
    }

    containsPoint(x, y, cfg) {
        if (!this.isVisible(cfg)) return false;
        const r = this.#rect;
        return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    }

    #hitTest(x, y) {
        for (const [id, r] of this.#hits.entries()) {
            if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h) {
                return id;
            }
        }
        return null;
    }

    onMouseMove(x, y, cfg, repaintFn, isLiveFn = null) {
        if (!cfg.mediaDisplayEnabled || !this.#hasAnyElement(cfg) || this.#rect.h <= 0) return false;
        const inBar = this.containsPoint(x, y, cfg);
        const trig = GdiUtils.scale(24);
        if (cfg.mediaDisplayStyle === 'autohide' && (
            inBar ||
            (cfg.mediaBarPosition === 'bottom' && y >= this.#rect.y - trig) ||
            (cfg.mediaBarPosition === 'top' && y <= this.#rect.y + this.#rect.h + trig) ||
            (cfg.mediaBarPosition === 'center' && y >= this.#rect.y - trig && y <= this.#rect.y + this.#rect.h + trig)
        )) {
            this.notifyMouseActivity(cfg, repaintFn, isLiveFn);
        }

        if (this.#isSeeking) {
            const sr = this.#hits.get('seek');
            if (sr && sr.w > 0 && fb.IsPlaying && fb.PlaybackLength > 0) {
                const ratio = GdiUtils.clamp((x - sr.x) / sr.w, 0, 1);
                this.#hoverSeekRatio = ratio;
                this.#seekPreviewTime = ratio * fb.PlaybackLength;
                this.#setTooltip(`Seek: ${GdiUtils.formatTime(this.#seekPreviewTime)}`);
                repaintFn();
            }
            return true;
        }

        if (this.#isVolDragging) {
            const vr = this.#hits.get('vol');
            if (vr && vr.w > 0) {
                const norm = GdiUtils.clamp((x - vr.x) / vr.w, 0, 1);
                this.#applyVolumeNorm(norm);
                this.#setTooltip(`Volume: ${fb.Volume <= -99.9 ? 'Muted' : `${fb.Volume.toFixed(1)} dB`}`);
                repaintFn();
            }
            return true;
        }

        if (!this.isVisible(cfg)) return false;

        const hit = this.#hitTest(x, y);
        const prevHover = this.#hoverId;
        this.#hoverId = hit;

        if (hit === 'seek' && fb.IsPlaying && fb.PlaybackLength > 0) {
            const sr = this.#hits.get('seek');
            this.#hoverSeekRatio = GdiUtils.clamp((x - sr.x) / sr.w, 0, 1);
            const preview = this.#hoverSeekRatio * fb.PlaybackLength;
            const previewSec = Math.floor(preview);
            if (prevHover !== 'seek' || previewSec !== this.#lastHoverSeekSec) {
                this.#lastHoverSeekSec = previewSec;
                this.#setTooltip(`Seek to ${GdiUtils.formatTime(preview)}`);
                window.SetCursor(32649);
                if (prevHover !== 'seek') repaintFn();
            }
            return true;
        }

        this.#hoverSeekRatio = -1;
        this.#lastHoverSeekSec = -1;
        if (hit) {
            window.SetCursor(32649);
            this.#setTooltip(this.#tooltipFor(hit, cfg));
        } else {
            if (prevHover) window.SetCursor(32512);
            this.#setTooltip('');
        }

        if (hit !== prevHover) repaintFn();
        return inBar;
    }

    onMouseLbtnDown(x, y, cfg, repaintFn) {
        if (!this.isVisible(cfg)) return false;
        const hit = this.#hitTest(x, y);
        if (!hit) return this.containsPoint(x, y, cfg);

        this.#pressedId = hit;

        if (hit === 'seek' && fb.IsPlaying && fb.PlaybackLength > 0) {
            const sr = this.#hits.get('seek');
            const ratio = GdiUtils.clamp((x - sr.x) / sr.w, 0, 1);
            this.#isSeeking = true;
            this.#hoverSeekRatio = ratio;
            this.#seekPreviewTime = ratio * fb.PlaybackLength;
            this.#setTooltip(`Seek: ${GdiUtils.formatTime(this.#seekPreviewTime)}`);
        } else if (hit === 'vol') {
            const vr = this.#hits.get('vol');
            const norm = GdiUtils.clamp((x - vr.x) / vr.w, 0, 1);
            this.#isVolDragging = true;
            this.#applyVolumeNorm(norm);
        }

        repaintFn();
        return true;
    }

    onMouseLbtnUp(x, y, cfg, saveFn, repaintFn, isLiveFn = null) {
        const wasSeeking = this.#isSeeking;
        const wasVolDragging = this.#isVolDragging;
        const pressed = this.#pressedId;
        this.#pressedId = null;

        if (wasSeeking) {
            this.#isSeeking = false;
            if (fb.IsPlaying && fb.PlaybackLength > 0) {
                try { fb.PlaybackTime = GdiUtils.clamp(this.#seekPreviewTime, 0, fb.PlaybackLength); } catch {}
            }
            repaintFn();
            return true;
        }

        if (wasVolDragging) {
            this.#isVolDragging = false;
            repaintFn();
            return true;
        }

        if (!pressed) return false;

        const hit = this.#hitTest(x, y);
        if (hit === pressed) {
            try {
                switch (hit) {
                    case 'prev': fb.Prev(); break;
                    case 'play': fb.PlayOrPause(); break;
                    case 'stop': fb.Stop(); break;
                    case 'next': fb.Next(); break;
                    case 'order':
                        plman.PlaybackOrder = (plman.PlaybackOrder + 1) % MediaDisplayBar.ORDER_NAMES.length;
                        this.#setTooltip(this.#tooltipFor('order', cfg));
                        break;
                    case 'stopAfter':
                        fb.StopAfterCurrent = !fb.StopAfterCurrent;
                        this.#setTooltip(this.#tooltipFor('stopAfter', cfg));
                        break;
                    case 'mute':
                        fb.VolumeMute();
                        this.#setTooltip(this.#tooltipFor('mute', cfg));
                        break;
                    case 'timeRight':
                        cfg.mediaTimeRemaining = !cfg.mediaTimeRemaining;
                        saveFn();
                        break;
                }
            } catch {}
        }
        if (typeof isLiveFn === 'function' && !isLiveFn()) return true;
        repaintFn();
        return true;
    }

    onMouseWheel(step, x, y, cfg, repaintFn) {
        if (!this.isVisible(cfg) || !this.containsPoint(x, y, cfg)) return false;
        const hit = this.#hitTest(x, y);
        if (hit === 'seek' && fb.IsPlaying && fb.PlaybackLength > 0) {
            try {
                fb.PlaybackTime = GdiUtils.clamp(fb.PlaybackTime + (step > 0 ? 5 : -5), 0, fb.PlaybackLength);
            } catch {}
            repaintFn();
            return true;
        }
        try {
            const curNorm = MediaDisplayBar.dbToNorm(fb.Volume);
            this.#applyVolumeNorm(GdiUtils.clamp(curNorm + (step > 0 ? 0.05 : -0.05), 0, 1));
            this.#setTooltip(`Volume: ${fb.Volume <= -99.9 ? 'Muted' : `${fb.Volume.toFixed(1)} dB`}`);
            repaintFn();
            return true;
        } catch {
            return false;
        }
    }

    #applyVolumeNorm(norm) {
        try {
            if (typeof fb.CustomVolume === 'number' && fb.CustomVolume !== -1) {
                if (norm > MediaDisplayBar.dbToNorm(fb.Volume)) fb.VolumeUp();
                else fb.VolumeDown();
                return;
            }
            fb.Volume = MediaDisplayBar.normToDb(norm);
        } catch {}
    }

    #tooltipFor(id, cfg) {
        switch (id) {
            case 'prev':      return 'Previous Track';
            case 'play':      return (fb.IsPlaying && !fb.IsPaused) ? 'Pause' : 'Play';
            case 'stop':      return 'Stop';
            case 'next':      return 'Next Track';
            case 'order':     return `Playback Order: ${MediaDisplayBar.ORDER_NAMES[plman.PlaybackOrder] || 'Default'}`;
            case 'stopAfter': return `Stop After Current: ${fb.StopAfterCurrent ? 'On' : 'Off'}`;
            case 'mute':      return fb.Volume <= -99.9 ? 'Unmute' : `Mute (${fb.Volume.toFixed(1)} dB)`;
            case 'vol':       return `Volume: ${fb.Volume <= -99.9 ? 'Muted' : `${fb.Volume.toFixed(1)} dB`}`;
            case 'timeRight': return cfg.mediaTimeRemaining ? 'Show Total Duration' : 'Show Remaining Time';
            default:          return '';
        }
    }

    #setTooltip(text) {
        if (text === this.#lastTooltipText) return;
        this.#lastTooltipText = text;
        try {
            if (!this.#tooltip) {
                if (!text) return;
                this.#tooltip = window.CreateTooltip('Segoe UI', GdiUtils.scale(12));
                if (this.#tooltip) this.#tooltip.SetMaxWidth(GdiUtils.scale(500));
            }
            if (!this.#tooltip) return;
            this.#tooltip.Text = text;
            if (text) this.#tooltip.Activate();
            else this.#tooltip.Deactivate();
        } catch {}
    }

    resetTooltip() {
        this.#lastTooltipText = '';
        if (this.#tooltip) {
            try { this.#tooltip.Deactivate(); } catch {}
            try { this.#tooltip.Dispose(); } catch {}
            this.#tooltip = null;
        }
    }

    dispose() {
        this.deactivate();
        this.#artAccentColor = null;
    }
}

// ============================================================================================
// 6. CRT OVERLAY & PROCEDURAL BEZEL ENGINES (SUITE-STANDARD)
// ============================================================================================
class CrtOverlayEngine {
    static PHOSPHORS = [
        { name: 'Color CRT', bg: null,                     text: null,                        dim: null,                        playingText: null },
        { name: 'Green P1',  bg: GdiUtils.RGB(5, 13, 7),   text: GdiUtils.RGB(72, 245, 115),  dim: GdiUtils.RGB(36, 145, 65),   playingText: GdiUtils.RGB(205, 255, 215) },
        { name: 'Amber P3',  bg: GdiUtils.RGB(14, 9, 3),   text: GdiUtils.RGB(255, 176, 24),  dim: GdiUtils.RGB(165, 102, 16),  playingText: GdiUtils.RGB(255, 238, 175) },
        { name: 'White P4',  bg: GdiUtils.RGB(10, 12, 15), text: GdiUtils.RGB(218, 228, 240), dim: GdiUtils.RGB(125, 138, 155), playingText: GdiUtils.RGB(255, 255, 255) }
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

    static drawWarmup(gr, x, y, w, h, progress, config) {
        if (progress >= 1 || w <= 4 || h <= 4) return;
        const pal = CrtOverlayEngine.getPhosphor(config);
        const beamCol = pal ? pal.playingText : GdiUtils.RGB(215, 240, 255);
        const cy = y + Math.floor(h / 2);

        if (progress < 0.28) {
            const t = GdiUtils.clamp(progress / 0.28, 0, 1);
            const ease = 1 - Math.pow(1 - t, 2);
            const bw = Math.max(6, Math.round(w * ease));
            const bh = Math.max(2, GdiUtils.scale(3));
            const bx = x + Math.floor((w - bw) / 2);
            gr.FillSolidRect(x, y, w, h, GdiUtils.RGB(4, 5, 7));
            gr.FillSolidRect(bx, cy - Math.floor(bh / 2), bw, bh, GdiUtils.setAlpha(beamCol, 240));
            const haloH = bh * 3;
            gr.FillSolidRect(bx, cy - Math.floor(haloH / 2), bw, haloH, GdiUtils.setAlpha(beamCol, 70));
        } else {
            const t = GdiUtils.clamp((progress - 0.28) / 0.72, 0, 1);
            const ease = 1 - Math.pow(1 - t, 3);
            const openH = Math.max(4, Math.round(h * ease));
            const topH = Math.max(0, Math.floor((h - openH) / 2));
            const botY = y + topH + openH;
            const botH = Math.max(0, (y + h) - botY);
            const fadeA = Math.round(250 * (1 - t * 0.25));

            if (topH > 0) gr.FillSolidRect(x, y, w, topH, GdiUtils.RGBA(4, 5, 7, fadeA));
            if (botH > 0) gr.FillSolidRect(x, botY, w, botH, GdiUtils.RGBA(4, 5, 7, fadeA));

            const edgeA = Math.round(140 * (1 - t));
            if (edgeA > 4) {
                const lineH = Math.max(1, GdiUtils.scale(2));
                gr.FillSolidRect(x, y + topH, w, lineH, GdiUtils.setAlpha(beamCol, edgeA));
                gr.FillSolidRect(x, botY - lineH, w, lineH, GdiUtils.setAlpha(beamCol, edgeA));
            }
        }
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
                    try { bmp.ReleaseGraphics(g); } catch { failed = true; }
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
            try { gr.GdiAlphaBlend(this.#crtRawBmp, x, y, w, h, 0, 0, w, h, 255); } catch {}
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

        let img = null, g = null, failed = false;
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

            if (!img || !g) failed = true;
        } catch {
            failed = true;
        } finally {
            if (g && img) {
                try { img.ReleaseGraphics(g); } catch { failed = true; }
            }
            g = null;
        }

        if (!failed && img) {
            this.#texTiles.set(key, img);
            return img;
        }
        if (img) { try { img.Dispose(); } catch {} }
        this.#texFailed.add(key);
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
        return [x + c, y, x + w - c, y, x + w, y + c, x + w, y + h - c, x + w - c, y + h, x + c, y + h, x, y + h - c, x, y + c];
    }

    static #buildDecoPoly(x, y, w, h, s2, s1 = null) {
        const step2 = Math.max(4, Math.min(s2, Math.floor(w / 5), Math.floor(h / 5)));
        const step1 = s1 !== null ? Math.max(2, Math.min(s1, step2 - 1)) : Math.max(2, Math.floor(step2 * 0.5));
        return [
            x + step2, y, x + w - step2, y, x + w - step2, y + step1, x + w - step1, y + step1,
            x + w - step1, y + step2, x + w, y + step2, x + w, y + h - step2, x + w - step1, y + h - step2,
            x + w - step1, y + h - step1, x + w - step2, y + h - step1, x + w - step2, y + h, x + step2, y + h,
            x + step2, y + h - step1, x + step1, y + h - step1, x + step1, y + h - step2, x, y + h - step2,
            x, y + step2, x + step1, y + step2, x + step1, y + step1, x + step2, y + step1
        ];
    }

    static #buildHandheldPoly(x, y, w, h, r, brR) {
        const rad   = Math.max(2, Math.min(r, Math.floor(w / 4), Math.floor(h / 4)));
        const brRad = Math.max(rad, Math.min(brR, Math.floor(w / 3), Math.floor(h / 3)));
        const pts = [];
        for (let i = 0; i <= 6; i++)  { const a = Math.PI + (Math.PI / 2) * (i / 6);       pts.push(x + rad + Math.cos(a) * rad, y + rad + Math.sin(a) * rad); }
        for (let i = 0; i <= 6; i++)  { const a = 1.5 * Math.PI + (Math.PI / 2) * (i / 6); pts.push(x + w - rad + Math.cos(a) * rad, y + rad + Math.sin(a) * rad); }
        for (let i = 0; i <= 10; i++) { const a = (Math.PI / 2) * (i / 10);                pts.push(x + w - brRad + Math.cos(a) * brRad, y + h - brRad + Math.sin(a) * brRad); }
        for (let i = 0; i <= 6; i++)  { const a = 0.5 * Math.PI + (Math.PI / 2) * (i / 6); pts.push(x + rad + Math.cos(a) * rad, y + h - rad + Math.sin(a) * rad); }
        return pts;
    }

    static #drawCornerScrew(g, cx, cy, r, isAllen = false, uniform = false) {
        if (r < 2) return;
        g.SetSmoothingMode(2);
        if (!uniform) g.FillEllipse(cx - r - 1, cy - r - 1, (r + 1) * 2, (r + 1) * 2, GdiUtils.RGBA(0, 0, 0, 140));
        g.FillEllipse(cx - r, cy - r, r * 2, r * 2, isAllen ? GdiUtils.RGB(58, 62, 70) : GdiUtils.RGB(178, 184, 192));
        g.DrawEllipse(cx - r, cy - r, r * 2, r * 2, 1, uniform ? GdiUtils.RGBA(0, 0, 0, 140) : GdiUtils.RGBA(255, 255, 255, isAllen ? 55 : 130));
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
        if (!uniform) g.FillEllipse(cx - r - 1, cy - r - 1, (r + 1) * 2, (r + 1) * 2, GdiUtils.RGBA(0, 0, 0, 155));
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
            if (mode === 0) this.disposeTextures();
            return;
        }

        const dpi       = GdiUtils.dpiScale;
        const sizeCfg   = GdiUtils.clamp(config.procBezelSize ?? 14, 4, 40);
        const frameCol  = ProceduralBezelEngine.#resolveFrameBase(config);
        const accentCol = ((resolvedAccent ?? config.procBezelColor) >>> 0) || GdiUtils.RGB(212, 175, 55);
        const uniform   = Boolean(config.procBezelUniform);
        const key       = `${w}|${h}|${dpi}|${mode}|${sizeCfg}|${frameCol ?? 'native'}|${accentCol}|${uniform ? 1 : 0}`;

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
                    if (uniform) fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(188, 192, 198));
                    else {
                        fg.FillGradRect(0, 0, w, h, 90, frameCol ? colHi : GdiUtils.RGB(216, 220, 226), frameCol ? colLo : GdiUtils.RGB(158, 164, 172));
                        ProceduralBezelEngine.#stampTile(fg, this.#getTextureTile('brushed'), w, h, sx, sy, sw, sh);
                        fg.FillSolidRect(0, 0, w, 1, GdiUtils.RGBA(255, 255, 255, 140));
                        fg.FillSolidRect(0, h - 1, w, 1, GdiUtils.RGBA(0, 0, 0, 120));
                    }
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 2) {
                    if (uniform) fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(26, 28, 32));
                    else {
                        fg.FillGradRect(0, 0, w, h, 90, frameCol ? colHi : GdiUtils.RGB(36, 38, 44), frameCol ? colLo : GdiUtils.RGB(18, 20, 24));
                        fg.FillSolidRect(0, 0, w, 1, GdiUtils.RGBA(255, 255, 255, 35));
                        fg.FillSolidRect(0, h - 1, w, 1, GdiUtils.RGBA(0, 0, 0, 160));
                    }
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 3) {
                    if (uniform) {
                        fg.FillSolidRect(0, 0, w, h, frameCol ? ProceduralBezelEngine.#scaleColor(frameCol, 0.35) : GdiUtils.RGB(28, 28, 32));
                        const woodBase = frameCol ? colMid : GdiUtils.RGB(78, 45, 26);
                        fg.FillSolidRect(0, 0, inL, h, woodBase);
                        fg.FillSolidRect(w - inR, 0, inR, h, woodBase);
                    } else {
                        fg.FillGradRect(0, 0, w, h, 90, frameCol ? ProceduralBezelEngine.#scaleColor(frameCol, 0.45) : GdiUtils.RGB(38, 38, 42), frameCol ? ProceduralBezelEngine.#scaleColor(frameCol, 0.25) : GdiUtils.RGB(20, 20, 24));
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
                    if (uniform) fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(28, 30, 34));
                    else {
                        fg.FillGradRect(0, 0, w, h, 90, frameCol ? colHi : GdiUtils.RGB(34, 36, 40), frameCol ? colLo : GdiUtils.RGB(24, 26, 30));
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 24));
                    }
                    rad = Math.min(GdiUtils.scale(4), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 5) {
                    if (uniform) fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(102, 108, 118));
                    else {
                        fg.FillGradRect(0, 0, w, h, 135, frameCol ? colHi : GdiUtils.RGB(142, 148, 158), frameCol ? colLo : GdiUtils.RGB(62, 66, 74));
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 70));
                    }
                    rad = Math.min(GdiUtils.scale(10), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 6) {
                    fg.FillSolidRect(0, 0, w, h, frameCol ? ((0xFF000000 | colMid) >>> 0) : GdiUtils.RGB(12, 14, 18));
                    if (!uniform) fg.FillGradRect(0, 0, w, Math.max(8, Math.floor(h * 0.45)), 120, GdiUtils.RGBA(255, 255, 255, 65), GdiUtils.RGBA(255, 255, 255, 0));
                    rad = Math.min(GdiUtils.scale(10), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 7) {
                    fg.FillSolidRect(0, 0, w, h, frameCol ? (uniform ? colMid : ProceduralBezelEngine.#scaleColor(frameCol, 0.72)) : GdiUtils.RGB(14, 16, 22));
                    const cut = Math.min(GdiUtils.scale(14), Math.floor(sw / 5), Math.floor(sh / 5));
                    GdiUtils.fillPolygon(mg, 0xFFFFFFFF, 0, ProceduralBezelEngine.#buildChamferPoly(sx, sy, sw, sh, cut));
                } else if (mode === 8) {
                    fg.FillSolidRect(0, 0, w, h, frameCol ? (uniform ? colMid : ProceduralBezelEngine.#scaleColor(frameCol, 0.75)) : GdiUtils.RGB(22, 24, 28));
                    if (!uniform) ProceduralBezelEngine.#stampTile(fg, this.#getTextureTile('carbon', GdiUtils.clamp(Math.round(GdiUtils.scale(4)), 3, 7)), w, h, sx, sy, sw, sh);
                    rad = Math.min(GdiUtils.scale(8), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 9) {
                    fg.FillSolidRect(0, 0, w, h, frameCol ? ((0xFF000000 | colMid) >>> 0) : GdiUtils.RGB(8, 8, 10));
                    rad = Math.min(GdiUtils.scale(8), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 10) {
                    if (uniform) fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(42, 45, 52));
                    else {
                        fg.FillGradRect(0, 0, w, h, 90, frameCol ? colHi : GdiUtils.RGB(52, 55, 62), frameCol ? colLo : GdiUtils.RGB(34, 36, 42));
                        fg.FillSolidRect(0, 0, w, 1, GdiUtils.RGBA(255, 255, 255, 42));
                        fg.FillSolidRect(0, h - 1, w, 1, GdiUtils.RGBA(0, 0, 0, 150));
                    }
                    rad = Math.min(GdiUtils.scale(4), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 11) {
                    if (uniform) fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(40, 30, 24));
                    else {
                        fg.FillGradRect(0, 0, w, h, 90, frameCol ? colHi : GdiUtils.RGB(56, 42, 34), frameCol ? colLo : GdiUtils.RGB(24, 18, 15));
                        fg.FillGradRect(0, 0, w, h, 0, GdiUtils.RGBA(255, 225, 180, 14), GdiUtils.RGBA(0, 0, 0, 34));
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(0, 0, 0, 190));
                    }
                    GdiUtils.fillPolygon(mg, 0xFFFFFFFF, 0, ProceduralBezelEngine.#buildDecoPoly(sx, sy, sw, sh, decoStep2, decoStep1));
                } else if (mode === 12) {
                    if (uniform) fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(70, 74, 82));
                    else {
                        fg.FillGradRect(0, 0, w, h, 90, frameCol ? colHi : GdiUtils.RGB(84, 88, 98), frameCol ? colLo : GdiUtils.RGB(58, 62, 70));
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 60));
                    }
                    if (inT >= GdiUtils.scale(6) && sw > GdiUtils.scale(24)) {
                        const lineH = Math.max(1, Math.round(GdiUtils.scale(1.2)));
                        const y1 = Math.max(2, Math.floor(inT * 0.28));
                        const y2 = Math.min(inT - 2, Math.floor(inT * 0.56));
                        fg.FillSolidRect(sx, y1, sw, lineH, GdiUtils.setAlpha(accentCol, 200));
                        if (y2 > y1 + lineH) fg.FillSolidRect(sx, y2, sw, lineH, GdiUtils.setAlpha(accentCol, 125));
                    }
                    GdiUtils.fillPolygon(mg, 0xFFFFFFFF, 0, ProceduralBezelEngine.#buildHandheldPoly(sx, sy, sw, sh, hhRad, hhBrRad));
                } else if (mode === 13) {
                    if (uniform) fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(28, 30, 35));
                    else {
                        fg.FillGradRect(0, 0, w, h, 90, frameCol ? colHi : GdiUtils.RGB(38, 40, 46), frameCol ? colLo : GdiUtils.RGB(20, 22, 26));
                        ProceduralBezelEngine.#stampTile(fg, this.#getTextureTile('stipple', Math.max(2, GdiUtils.scale(3))), w, h, sx, sy, sw, sh);
                    }
                    const brLen   = Math.min(Math.max(GdiUtils.scale(20), Math.round(Math.max(inL, inT) * 2.1)), Math.floor(w * 0.24), Math.floor(h * 0.24));
                    const brThick = Math.max(GdiUtils.scale(5), Math.floor(Math.min(inL, inT) * 0.72));
                    const metalHi = uniform ? (frameCol ? GdiUtils.blendWithWhite(colMid, 0.16) : GdiUtils.RGB(112, 118, 126)) : (frameCol ? GdiUtils.blendWithWhite(colMid, 0.28) : GdiUtils.RGB(145, 152, 162));
                    const metalLo = uniform ? metalHi : (frameCol ? colLo : GdiUtils.RGB(78, 82, 90));
                    const drawLBracket = (bx, by, dx, dy) => {
                        const hx = dx > 0 ? bx : bx - brLen, hy = dy > 0 ? by : by - brThick;
                        const vx = dx > 0 ? bx : bx - brThick, vy = dy > 0 ? by : by - brLen;
                        if (uniform) { fg.FillSolidRect(hx, hy, brLen, brThick, metalHi); fg.FillSolidRect(vx, vy, brThick, brLen, metalHi); }
                        else { fg.FillGradRect(hx, hy, brLen, brThick, 90, metalHi, metalLo); fg.FillGradRect(vx, vy, brThick, brLen, 0, metalHi, metalLo); }
                        fg.DrawRect(hx, hy, brLen - 1, brThick - 1, 1, GdiUtils.RGBA(0, 0, 0, 150));
                        fg.DrawRect(vx, vy, brThick - 1, brLen - 1, 1, GdiUtils.RGBA(0, 0, 0, 150));
                    };
                    drawLBracket(0, 0, 1, 1); drawLBracket(w, 0, -1, 1); drawLBracket(0, h, 1, -1); drawLBracket(w, h, -1, -1);
                    rad = Math.min(GdiUtils.scale(4), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 14) {
                    const baseCol = frameCol ? colMid : GdiUtils.RGB(212, 204, 184);
                    if (uniform) fg.FillSolidRect(0, 0, w, h, baseCol);
                    else {
                        GdiUtils.fillPolygon(fg, GdiUtils.blendWithWhite(baseCol, 0.16), 0, [0, 0, w, 0, sx + sw, sy, sx, sy]);
                        GdiUtils.fillPolygon(fg, GdiUtils.blendWithWhite(baseCol, 0.06), 0, [0, 0, sx, sy, sx, sy + sh, 0, h]);
                        GdiUtils.fillPolygon(fg, ProceduralBezelEngine.#scaleColor(baseCol, 0.84), 0, [w, 0, w, h, sx + sw, sy + sh, sx + sw, sy]);
                        GdiUtils.fillPolygon(fg, ProceduralBezelEngine.#scaleColor(baseCol, 0.68), 0, [0, h, sx, sy + sh, sx + sw, sy + sh, w, h]);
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
                    if (uniform) fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(35, 36, 39));
                    else {
                        fg.FillGradRect(0, 0, w, h, 90, frameCol ? colHi : GdiUtils.RGB(42, 43, 46), frameCol ? colLo : GdiUtils.RGB(28, 29, 32));
                        ProceduralBezelEngine.#stampTile(fg, this.#getTextureTile('mat', Math.max(2, GdiUtils.scale(2))), w, h, sx, sy, sw, sh);
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 24));
                    }
                    mg.SetSmoothingMode(0);
                    mg.FillSolidRect(sx, sy, sw, sh, 0xFFFFFFFF);
                } else if (mode === 16) {
                    if (uniform) fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(30, 32, 36));
                    else {
                        fg.FillGradRect(0, 0, w, h, 90, frameCol ? colHi : GdiUtils.RGB(36, 38, 42), frameCol ? colLo : GdiUtils.RGB(24, 26, 30));
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 28));
                    }
                    rad = Math.min(GdiUtils.scale(8), Math.floor(sw / 4), Math.floor(sh / 4));
                    fg.SetSmoothingMode(2);
                    fg.FillRoundRect(sx - collarW, sy - collarW, sw + collarW * 2, sh + collarW * 2, rad + collarW, rad + collarW, GdiUtils.setAlpha(accentCol, 240));
                    fg.SetSmoothingMode(0);
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 17) {
                    fg.FillSolidRect(0, 0, w, h, frameCol ? ((0xFF000000 | colMid) >>> 0) : GdiUtils.RGB(18, 22, 28));
                    if (!uniform) {
                        ProceduralBezelEngine.#stampTile(fg, this.#getTextureTile('frost'), w, h, sx, sy, sw, sh);
                        fg.FillGradRect(0, 0, w, Math.max(8, Math.floor(h * 0.4)), 120, GdiUtils.RGBA(255, 255, 255, 55), GdiUtils.RGBA(255, 255, 255, 0));
                    }
                    rad = Math.min(GdiUtils.scale(8), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 18) {
                    if (uniform) fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(10, 11, 13));
                    else {
                        fg.FillGradRect(0, 0, w, h, 90, frameCol ? ProceduralBezelEngine.#scaleColor(frameCol, 0.55) : GdiUtils.RGB(14, 15, 18), frameCol ? ProceduralBezelEngine.#scaleColor(frameCol, 0.30) : GdiUtils.RGB(6, 7, 9));
                        fg.FillGradRect(0, 0, w, Math.max(10, Math.floor(h * 0.5)), 125, GdiUtils.RGBA(255, 255, 255, 34), GdiUtils.RGBA(255, 255, 255, 0));
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(225, 232, 240, 175));
                        fg.DrawRect(1, 1, w - 3, h - 3, 1, GdiUtils.RGBA(0, 0, 0, 180));
                    }
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                } else if (mode === 19) {
                    if (uniform) fg.FillSolidRect(0, 0, w, h, frameCol ? colMid : GdiUtils.RGB(84, 56, 37));
                    else {
                        fg.FillGradRect(0, 0, w, h, 90, frameCol ? colHi : GdiUtils.RGB(108, 72, 48), frameCol ? colLo : GdiUtils.RGB(62, 40, 26));
                        ProceduralBezelEngine.#stampTile(fg, this.#getTextureTile('brushedWarm'), w, h, sx, sy, sw, sh);
                        fg.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(20, 12, 8, 200));
                    }
                    rad = Math.min(GdiUtils.scale(5), Math.floor(sw / 4), Math.floor(sh / 4));
                    mg.FillRoundRect(sx, sy, sw, sh, rad, rad, 0xFFFFFFFF);
                }

                mg.SetSmoothingMode(0);
            } finally {
                if (fg && frameBmp) { try { frameBmp.ReleaseGraphics(fg); } catch { failed = true; } fg = null; }
                if (mg && maskBmp)  { try { maskBmp.ReleaseGraphics(mg);  } catch { failed = true; } mg = null; }
            }

            if (failed) throw new Error('Failed to release bezel sub-graphics');

            frameBmp.ApplyMask(maskBmp);
            g.SetInterpolationMode(3);
            g.DrawImage(frameBmp, 0, 0, w, h, 0, 0, w, h, 0, frameAlpha);

            g.SetSmoothingMode(2);
            const radBase = (mode === 5 || mode === 6) ? 10 : ((mode === 8 || mode === 9 || mode === 16 || mode === 17) ? 8 : ((mode === 19) ? 5 : ((mode === 4 || mode === 10 || mode === 13) ? 4 : ((mode === 3 || mode === 14) ? 3 : 6))));
            rad = Math.min(GdiUtils.scale(radBase), Math.floor(sw / 4), Math.floor(sh / 4));

            if (mode === 1) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 2, GdiUtils.RGBA(20, 22, 26, 225));
                if (!uniform) g.DrawRoundRect(sx - 1, sy - 1, sw + 2, sh + 2, rad + 1, rad + 1, 1, GdiUtils.RGBA(255, 255, 255, 110));
                if (inL >= GdiUtils.scale(10) && inT >= GdiUtils.scale(10)) {
                    const sr = Math.max(2, Math.min(GdiUtils.scale(4), Math.floor(Math.min(inL, inT) * 0.28))), ox = Math.floor(inL / 2), oy = Math.floor(inT / 2);
                    ProceduralBezelEngine.#drawCornerScrew(g, ox, oy, sr, false, uniform); ProceduralBezelEngine.#drawCornerScrew(g, w - ox, oy, sr, false, uniform);
                    ProceduralBezelEngine.#drawCornerScrew(g, ox, h - oy, sr, false, uniform); ProceduralBezelEngine.#drawCornerScrew(g, w - ox, h - oy, sr, false, uniform);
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
                if (!uniform) g.DrawRoundRect(sx - 1, sy - 1, sw + 2, sh + 2, rad + 1, rad + 1, 1, GdiUtils.RGBA(255, 255, 255, 32));
                if (inL >= GdiUtils.scale(10) && inT >= GdiUtils.scale(10)) {
                    const sr = Math.max(2, Math.min(GdiUtils.scale(4), Math.floor(Math.min(inL, inT) * 0.30))), ox = Math.floor(inL / 2), oy = Math.floor(inT / 2);
                    ProceduralBezelEngine.#drawCornerScrew(g, ox, oy, sr, true, uniform); ProceduralBezelEngine.#drawCornerScrew(g, w - ox, oy, sr, true, uniform);
                    ProceduralBezelEngine.#drawCornerScrew(g, ox, h - oy, sr, true, uniform); ProceduralBezelEngine.#drawCornerScrew(g, w - ox, h - oy, sr, true, uniform);
                }
            } else if (mode === 5) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 2, GdiUtils.RGBA(18, 20, 24, 210));
                if (!uniform) g.DrawRoundRect(sx - 1, sy - 1, sw + 2, sh + 2, rad + 1, rad + 1, 1, GdiUtils.RGBA(255, 255, 255, 105));
            } else if (mode === 6) {
                if (!uniform) { g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 1, GdiUtils.RGBA(255, 255, 255, 80)); g.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.RGBA(255, 255, 255, 55)); }
                else g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 1, GdiUtils.RGBA(0, 0, 0, 140));
            } else if (mode === 7) {
                const pts = ProceduralBezelEngine.#buildChamferPoly(sx, sy, sw, sh, Math.min(GdiUtils.scale(14), Math.floor(sw / 5), Math.floor(sh / 5)));
                if (!uniform) GdiUtils.drawPolygon(g, GdiUtils.setAlpha(accentCol, 70), Math.max(3, GdiUtils.scale(4)), pts);
                GdiUtils.drawPolygon(g, GdiUtils.setAlpha(accentCol, 225), Math.max(1, GdiUtils.scale(1.5)), pts);
            } else if (mode === 8) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 2, GdiUtils.RGBA(0, 0, 0, 210));
                g.DrawRoundRect(sx - 1, sy - 1, sw + 2, sh + 2, rad + 1, rad + 1, Math.max(1, GdiUtils.scale(1.2)), GdiUtils.setAlpha(accentCol, 185));
            } else if (mode === 9) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 1, uniform ? GdiUtils.RGBA(0, 0, 0, 140) : GdiUtils.RGBA(255, 255, 255, 28));
            } else if (mode === 10) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, Math.max(2, GdiUtils.scale(2)), GdiUtils.RGBA(10, 11, 14, 235));
                const stepOff = Math.max(2, Math.min(GdiUtils.scale(4), Math.floor(Math.min(inL, inT) * 0.35)));
                g.DrawRoundRect(sx - stepOff, sy - stepOff, sw + stepOff * 2, sh + stepOff * 2, rad + stepOff, rad + stepOff, 1, GdiUtils.RGBA(0, 0, 0, 130));
                if (!uniform) g.DrawRoundRect(sx - stepOff - 1, sy - stepOff - 1, sw + stepOff * 2 + 2, sh + stepOff * 2 + 2, rad + stepOff + 1, rad + stepOff + 1, 1, GdiUtils.RGBA(255, 255, 255, 22));
            } else if (mode === 11) {
                GdiUtils.drawPolygon(g, GdiUtils.RGBA(10, 6, 4, 230), Math.max(2, GdiUtils.scale(2)), ProceduralBezelEngine.#buildDecoPoly(sx, sy, sw, sh, decoStep2, decoStep1));
                const inlayOff = Math.max(2, Math.min(GdiUtils.scale(4), Math.floor(Math.min(inL, inT) * 0.32)));
                GdiUtils.drawPolygon(g, GdiUtils.setAlpha(accentCol, 210), Math.max(1, GdiUtils.scale(1.2)), ProceduralBezelEngine.#buildDecoPoly(sx - inlayOff, sy - inlayOff, sw + inlayOff * 2, sh + inlayOff * 2, decoStep2, decoStep1));
                g.DrawRect(1, 1, w - 3, h - 3, 1, GdiUtils.setAlpha(accentCol, 105));
                if (inL >= GdiUtils.scale(10) && inT >= GdiUtils.scale(10)) {
                    const sr = Math.max(2, Math.min(GdiUtils.scale(3.5), Math.floor(Math.min(inL, inT) * 0.26))), ox = Math.floor(inL / 2), oy = Math.floor(inT / 2);
                    ProceduralBezelEngine.#drawBrassStud(g, ox, oy, sr, accentCol, uniform); ProceduralBezelEngine.#drawBrassStud(g, w - ox, oy, sr, accentCol, uniform);
                    ProceduralBezelEngine.#drawBrassStud(g, ox, h - oy, sr, accentCol, uniform); ProceduralBezelEngine.#drawBrassStud(g, w - ox, h - oy, sr, accentCol, uniform);
                }
            } else if (mode === 12) {
                const pts = ProceduralBezelEngine.#buildHandheldPoly(sx, sy, sw, sh, hhRad, hhBrRad);
                GdiUtils.drawPolygon(g, GdiUtils.RGBA(18, 20, 24, 225), Math.max(2, GdiUtils.scale(2)), pts);
                if (!uniform) GdiUtils.drawPolygon(g, GdiUtils.RGBA(255, 255, 255, 45), 1, pts);
            } else if (mode === 13) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, Math.max(2, GdiUtils.scale(2)), GdiUtils.RGBA(0, 0, 0, 235));
                g.DrawRoundRect(sx - 1, sy - 1, sw + 2, sh + 2, rad + 1, rad + 1, Math.max(1, GdiUtils.scale(1.2)), GdiUtils.setAlpha(accentCol, 200));
                if (inL >= GdiUtils.scale(8) && inT >= GdiUtils.scale(8)) {
                    const sr = Math.max(2, Math.min(GdiUtils.scale(3.5), Math.floor(Math.min(inL, inT) * 0.28))), ox = Math.floor(inL / 2), oy = Math.floor(inT / 2);
                    ProceduralBezelEngine.#drawCornerScrew(g, ox, oy, sr, true, uniform); ProceduralBezelEngine.#drawCornerScrew(g, w - ox, oy, sr, true, uniform);
                    ProceduralBezelEngine.#drawCornerScrew(g, ox, h - oy, sr, true, uniform); ProceduralBezelEngine.#drawCornerScrew(g, w - ox, h - oy, sr, true, uniform);
                }
            } else if (mode === 14) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, Math.max(2, GdiUtils.scale(2)), GdiUtils.RGBA(20, 18, 15, 215));
                if (!uniform) { g.DrawLine(sx + rad, sy + sh, sx + sw - rad, sy + sh, 1, GdiUtils.RGBA(255, 255, 255, 95)); g.DrawLine(sx + sw, sy + rad, sx + sw, sy + sh - rad, 1, GdiUtils.RGBA(255, 255, 255, 50)); }
            } else if (mode === 15) {
                const bw = Math.max(2, Math.min(GdiUtils.scale(4), Math.floor(Math.min(inL, inT) * 0.35)));
                g.SetSmoothingMode(0);
                if (uniform) {
                    const u = GdiUtils.RGBA(225, 222, 214, 238);
                    GdiUtils.fillPolygon(g, u, 0, [sx - bw, sy - bw, sx + sw + bw, sy - bw, sx + sw, sy, sx, sy]);
                    GdiUtils.fillPolygon(g, u, 0, [sx - bw, sy - bw, sx, sy, sx, sy + sh, sx - bw, sy + sh + bw]);
                    GdiUtils.fillPolygon(g, u, 0, [sx, sy + sh, sx + sw, sy + sh, sx + sw + bw, sy + sh + bw, sx - bw, sy + sh + bw]);
                    GdiUtils.fillPolygon(g, u, 0, [sx + sw, sy, sx + sw + bw, sy - bw, sx + sw + bw, sy + sh + bw, sx + sw, sy + sh]);
                } else {
                    GdiUtils.fillPolygon(g, GdiUtils.RGBA(205, 201, 190, 225), 0, [sx - bw, sy - bw, sx + sw + bw, sy - bw, sx + sw, sy, sx, sy]);
                    GdiUtils.fillPolygon(g, GdiUtils.RGBA(222, 218, 208, 235), 0, [sx - bw, sy - bw, sx, sy, sx, sy + sh, sx - bw, sy + sh + bw]);
                    GdiUtils.fillPolygon(g, GdiUtils.RGBA(246, 243, 236, 248), 0, [sx, sy + sh, sx + sw, sy + sh, sx + sw + bw, sy + sh + bw, sx - bw, sy + sh + bw]);
                    GdiUtils.fillPolygon(g, GdiUtils.RGBA(234, 231, 222, 238), 0, [sx + sw, sy, sx + sw + bw, sy - bw, sx + sw + bw, sy + sh + bw, sx + sw, sy + sh]);
                }
                g.DrawRect(sx - bw, sy - bw, sw + bw * 2, sh + bw * 2, 1, GdiUtils.RGBA(0, 0, 0, 150));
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
                const drawOutwardGlow = (gw, a) => { const half = gw * 0.5; g.DrawRoundRect(sx - half, sy - half, sw + gw, sh + gw, rad + half, rad + half, gw, GdiUtils.setAlpha(accentCol, a)); };
                drawOutwardGlow(Math.min(maxGlow, Math.max(3, GdiUtils.scale(5))), 24);
                drawOutwardGlow(Math.min(maxGlow, Math.max(2, GdiUtils.scale(3))), 45);
                drawOutwardGlow(Math.min(maxGlow, Math.max(1, GdiUtils.scale(1.5))), 80);
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, Math.max(1.5, GdiUtils.scale(1.5)), GdiUtils.setAlpha(accentCol, 235));
                if (!uniform) g.DrawRoundRect(sx, sy, sw, sh, rad, rad, 1, GdiUtils.RGBA(255, 255, 255, 130));
                g.SetSmoothingMode(0);
                g.DrawRect(0, 0, w - 1, h - 1, 1, GdiUtils.setAlpha(accentCol, 120));
                g.SetSmoothingMode(2);
            } else if (mode === 18) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, Math.max(2, GdiUtils.scale(2)), GdiUtils.RGBA(0, 0, 0, 235));
                const off = Math.max(2, GdiUtils.scale(2));
                g.DrawRoundRect(sx - off, sy - off, sw + off * 2, sh + off * 2, rad + off, rad + off, Math.max(1.5, GdiUtils.scale(1.8)), GdiUtils.RGB(190, 196, 206));
                if (!uniform) g.DrawRoundRect(sx - off - 1, sy - off - 1, sw + off * 2 + 2, sh + off * 2 + 2, rad + off + 1, rad + off + 1, 1, GdiUtils.RGBA(255, 255, 255, 110));
            } else if (mode === 19) {
                g.DrawRoundRect(sx, sy, sw, sh, rad, rad, Math.max(2, GdiUtils.scale(2)), GdiUtils.RGBA(12, 8, 5, 230));
                const trimOff = Math.max(2, Math.min(GdiUtils.scale(3), Math.floor(Math.min(inL, inT) * 0.25)));
                g.DrawRoundRect(sx - trimOff, sy - trimOff, sw + trimOff * 2, sh + trimOff * 2, rad + trimOff, rad + trimOff, 1, GdiUtils.setAlpha(accentCol, 150));
                if (inL >= GdiUtils.scale(8) && inT >= GdiUtils.scale(8)) {
                    const sr = Math.max(1.5, Math.min(GdiUtils.scale(3), Math.floor(Math.min(inL, inT) * 0.24))), ox = Math.floor(inL / 2), oy = Math.floor(inT / 2);
                    const rivetCol = frameCol ? (uniform ? colMid : GdiUtils.blendWithWhite(colMid, 0.25)) : GdiUtils.RGB(196, 148, 96);
                    ProceduralBezelEngine.#drawBrassStud(g, ox, oy, sr, rivetCol, uniform); ProceduralBezelEngine.#drawBrassStud(g, w - ox, oy, sr, rivetCol, uniform);
                    ProceduralBezelEngine.#drawBrassStud(g, ox, h - oy, sr, rivetCol, uniform); ProceduralBezelEngine.#drawBrassStud(g, w - ox, h - oy, sr, rivetCol, uniform);
                    const spacing = Math.max(GdiUtils.scale(28), Math.round(sr * 12));
                    const spanX = w - ox * 2, spanY = h - oy * 2;
                    if (spanX > spacing * 1.5) {
                        const hCount = Math.floor(spanX / spacing);
                        for (let k = 1; k < hCount; k++) { const rx = ox + Math.round((spanX * k) / hCount); ProceduralBezelEngine.#drawBrassStud(g, rx, oy, sr, rivetCol, uniform); ProceduralBezelEngine.#drawBrassStud(g, rx, h - oy, sr, rivetCol, uniform); }
                    }
                    if (spanY > spacing * 1.5) {
                        const vCount = Math.floor(spanY / spacing);
                        for (let k = 1; k < vCount; k++) { const ry = oy + Math.round((spanY * k) / vCount); ProceduralBezelEngine.#drawBrassStud(g, ox, ry, sr, rivetCol, uniform); ProceduralBezelEngine.#drawBrassStud(g, w - ox, ry, sr, rivetCol, uniform); }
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
            if (frameBmp) { try { frameBmp.Dispose(); } catch {} frameBmp = null; }
            if (maskBmp)  { try { maskBmp.Dispose();  } catch {} maskBmp = null; }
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
        if (bmp) { try { bmp.Dispose(); } catch {} }
    }

    draw(gr, x, y, w, h, config, resolvedAccent = null) {
        if (!config?.procBezelMode || w <= 16 || h <= 16) return;
        this.rebuild(w, h, config, resolvedAccent);

        if (this.#rawBmp && typeof gr.GdiAlphaBlend === 'function') {
            try { gr.GdiAlphaBlend(this.#rawBmp, x, y, w, h, 0, 0, w, h, 255); } catch {}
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

    disposeTextures() {
        for (const tile of this.#texTiles.values()) {
            if (tile && typeof tile.Dispose === 'function') { try { tile.Dispose(); } catch {} }
        }
        this.#texTiles.clear();
        this.#texFailed.clear();
    }

    dispose() {
        this.invalidate();
        this.disposeTextures();
    }
}

// ============================================================================================
// 7. MAIN CONTROLLER & APPLICATION ENGINE
// ============================================================================================
class PanelArtController {
    static LIFECYCLE = { BOOT: 0, INIT: 1, LIVE: 2, SHUTDOWN: 3 };
    static BEZEL_EXTS = ['.png', '.jpg', '.jpeg', '.bmp', '.gif', '.webp'];

    static ART_TYPE_LABELS = {
        0: 'Front Cover',
        1: 'Back Cover',
        2: 'Disc Art',
        4: 'Artist Image'
    };

    static DIRTY = {
        NONE:       0,
        BACKGROUND: 1 << 0,
        OVERLAY:    1 << 1,
        FRAME:      1 << 2,
        LAYOUT:     1 << 3,
        TEXT:       1 << 4,
        ALL:        ~0
    };

    static DEFAULTS = SettingsSchema.defaults();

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

    // Per-mode saved settings (stored in PA.TextModeCfg.<id>)
    static TEXT_MODE_FIELDS = [
        'mediaDisplayEnabled',
        'textEnabled',
        'layoutAlignH',
        'layoutAlignV',
        'textShadowEnabled',
        'extraInfoEnabled',
        'showCodecSpecs',
        'customTfEnabled',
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

    static getDefaultTextModeTf(modeId) {
        if (modeId === 4) {
            return {
                line1: '$if2(%album artist%,%artist%)',
                line2: '%album%',
                line3: '$if(%discnumber%,Disc %discnumber% \u2013 ,)$if(%tracknumber%,Track $num(%tracknumber%,2): ,)%title%'
            };
        }
        return {
            line1: '%title%',
            line2: '$if2(%artist%,)',
            line3: '$if(%album%,%album%,)$if(%date%, | %date%,)$if(%length%, | %length%,)'
        };
    }

    static getTextModeDefault(modeId) {
        const base = {
            mediaDisplayEnabled: true,
            textEnabled: true,
            layoutAlignH: 1,
            layoutAlignV: 0,
            textShadowEnabled: true,
            extraInfoEnabled: true,
            showCodecSpecs: false,
            customTfEnabled: false,
            titleFontName: 'Segoe UI',
            titleFontSize: 32,
            artistFontName: 'Segoe UI',
            artistFontSize: 24,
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
            albumArtEnabled: true
        };

        switch (modeId) {
            case 0:
                return Object.assign(base, {
                    mediaDisplayEnabled: true,
                    textEnabled: true,
                    layoutAlignH: 1,
                    layoutAlignV: 0,
                    syncLcdTheme: false,
                    useCustomTextColor: false,
                    textShadowEnabled: true,
                    extraInfoEnabled: true,
                    titleFontSize: 32,
                    artistFontSize: 26,
                    extraFontSize: 20,
                    backgroundEnabled: true,
                    blurEnabled: true,
                    blurRadius: 240,
                    darkenValue: 10,
                    albumArtEnabled: true
                });

            case 1:
                return Object.assign(base, {
                    mediaDisplayEnabled: false,
                    textEnabled: true,
                    layoutAlignH: 1,
                    layoutAlignV: 0,
                    syncLcdTheme: true,
                    useCustomTextColor: false,
                    textShadowEnabled: true,
                    titleFontSize: 32,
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
                    mediaDisplayEnabled: false,
                    textEnabled: true,
                    layoutAlignH: 1,
                    layoutAlignV: 0,
                    syncLcdTheme: true,
                    useCustomTextColor: false,
                    textShadowEnabled: false,
                    titleFontSize: 32,
                    artistFontSize: 26,
                    extraFontSize: 20,
                    backgroundEnabled: false,
                    blurEnabled: true,
                    blurRadius: 245,
                    darkenValue: 20,
                    albumArtEnabled: false
                });

            case 3:
                return Object.assign(base, {
                    mediaDisplayEnabled: false,
                    textEnabled: true,
                    layoutAlignH: 1,
                    layoutAlignV: 0,
                    syncLcdTheme: false,
                    useCustomTextColor: true,
                    customTextColor: GdiUtils.RGB(240, 235, 220),
                    textShadowEnabled: true,
                    titleFontSize: 32,
                    artistFontSize: 24,
                    extraFontSize: 16,
                    backgroundEnabled: false,
                    blurEnabled: true,
                    blurRadius: 220,
                    darkenValue: 25,
                    albumArtEnabled: false
                });

            case 4:
                return Object.assign(base, {
                    mediaDisplayEnabled: false,  // true = Media bar ON, false = OFF
                    textEnabled: true,          // true = Track text ON, false = OFF
                    layoutAlignH: 0,            // Left
                    layoutAlignV: 2,            // Top
                    syncLcdTheme: true,         // Sync to VolumeKnob colour
                    currentLcdTheme: 'Sony ES Blue',
                    useCustomTextColor: false,
                    textShadowEnabled: false,
                    titleFontSize: 24,          // 28pt unified readout
                    artistFontSize: 24,
                    extraFontSize: 18,
                    backgroundEnabled: false,   // No background art
                    blurEnabled: true,
                    blurRadius: 250,
                    darkenValue: 15,
                    albumArtEnabled: false      // No artwork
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

    #lifecycle  = PanelArtController.LIFECYCLE.BOOT;
    #dirtyFlags = PanelArtController.DIRTY.ALL;
    #wasHidden  = false;
    #lastSizeW  = 0;
    #lastSizeH  = 0;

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
    #vuTimer            = null;
    #vuTimerMs          = 0;
    #saveTimeout        = null;
    #notifyTimeout      = null;

    // Optional animation / idle timers (strictly stopped when disabled/idle)
    #marqueeTimer       = null;
    #marqueeLines       = [];
    #crossfadeTimer     = null;
    #crossfadePrevImg   = null;
    #crossfadeIsMode    = false;
    #crossfadeAlpha     = 255;
    #vinylTimer         = null;
    #vinylAngle         = 0;
    #crtWarmupTimer     = null;
    #crtWarmupProgress  = 1;
    #idleClockActive    = false;
    #idleClockDelayTmr  = null;
    #idleClockTickTmr   = null;

    #fonts         = new FontRegistry(150);
    #scanner       = new ArtScanner();
    #onlineArt     = null;
    #backdrop      = new VisualBackdrop();
    #vinylRenderer = new VinylDiscRenderer();
    #crtEngine     = new CrtOverlayEngine();
    #procBezel     = new ProceduralBezelEngine();
    #mediaBar      = new MediaDisplayBar();
    #imgLoader     = new AsyncImageLoader();
    #tfCache       = new Map();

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

    #currentCoverPath   = '';
    #currentModeImgPath = '';
    #currentTrackPath   = '';
    #currentRawPath     = '';
    #currentArtKey      = '';
    #profileBase        = '';
    #customFolders      = [];
    #notifyText         = '';
    #sliderTarget       = null;
    #cachedBezelImages  = null;
    #cachedBezelFolder  = null;
    #slideImages        = null;
    #lastMouseX         = -1;
    #lastMouseY         = -1;

    #glitchFrame    = 0;
    #glitchBlackout = false;

    #textBlockBmp    = null;
    #textBlockRawBmp = null;
    #textBlockX      = 0;
    #textBlockY      = 0;
    #textBlockW      = 0;
    #textBlockH      = 0;
    #textFailedKey   = '';

    #compoundTf = fb.TitleFormat('$directory_path(%path%)\x01%artist%\x01%album%\x01$directory(%path%)\x01%title%\x01%date%\x01%length%\x01%album artist%\x01%discnumber%\x01%tracknumber%');
    #specsTf    = fb.TitleFormat('%codec%\x01%__bitspersample%\x01%samplerate%\x01%bitrate%\x01$channels()\x01%__encoding%');

    #trackInfo = {
        title: 'No track playing',
        artist: '',
        album: '',
        trackLine: '',
        extra: '',
        specs: '',
        custom1: '',
        custom2: '',
        custom3: ''
    };
    #layout = {
        artRect:   { x: 0, y: 0, w: 0, h: 0 },
        vinylRect: { x: 0, y: 0, w: 0, h: 0 }
    };

    config = { ...PanelArtController.DEFAULTS };

    constructor() {
        let p = fb.ProfilePath || '';
        if (p && !p.endsWith('\\') && !p.endsWith('/')) p += '\\';
        this.#profileBase = p;
        this.#onlineArt = new OnlineArtFetcher(p);

        this.#loadProperties();
        this.#loadCustomFolders();
    }

    isLive() {
        return this.#lifecycle === PanelArtController.LIFECYCLE.LIVE;
    }

    scale(size) {
        return GdiUtils.scale(size);
    }

    init() {
        this.#lifecycle = PanelArtController.LIFECYCLE.INIT;
        this.#applyTextMode(this.config.textDisplayMode, false, this.config.textDisplayMode === 0);
        this.loadBezel(false);
        this.#lifecycle = PanelArtController.LIFECYCLE.LIVE;

        if (window.IsVisible && window.Width > 0 && window.Height > 0) {
            this.#rebuildOverlay();
            this.#rebuildFrame();
        }
        this.#syncVuTimer();
        this.requestRepaint();

        this.#initTimer = window.SetTimeout(() => {
            this.#initTimer = null;
            if (!this.isLive()) return;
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
            this.#syncVuTimer();
        }, 0);
    }

    requestRepaint() {
        if (this.#repaintTimer || !this.isLive() || !window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
        this.#repaintTimer = window.SetTimeout(() => {
            this.#repaintTimer = null;
            if (this.isLive() && window.IsVisible && window.Width > 0 && window.Height > 0) {
                window.Repaint();
            }
        }, 0);
    }

    #loadProperties() {
        this.config = SettingsSchema.loadProperties(PanelArtController.DEFAULTS);
        if (!this.config.bezelFolder) this.config.bezelFolder = PanelArtController.DEFAULTS.bezelFolder;
        if (!this.config.imageFolder) this.config.imageFolder = PanelArtController.DEFAULTS.imageFolder;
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

    #getActivePhosphorColor() {
        const crtPal = CrtOverlayEngine.getPhosphor(this.config);
        if (crtPal) return crtPal.text;
        if (this.config.syncLcdTheme && !this.config.useCustomTextColor) {
            const match = PanelArtController.LCD_THEMES.find(
                t => t.name.toLowerCase() === String(this.config.currentLcdTheme || '').toLowerCase()
            );
            if (match) return match.color;
        }
        return this.config.phosphorTheme >= PanelArtController.PHOSPHOR_THEMES.length
            ? this.config.customPhosphorColor
            : PanelArtController.PHOSPHOR_THEMES[this.config.phosphorTheme].color;
    }

    #resolveThemeColor() {
        if (this.config.useCustomTextColor) {
            return (this.config.customTextColor >>> 0) || GdiUtils.RGB(0, 235, 255);
        }
        const curName = String(this.config.currentLcdTheme || '').toLowerCase();
        const hit = PanelArtController.LCD_THEMES.find(t => t.name.toLowerCase() === curName);
        return hit ? hit.color : PanelArtController.LCD_THEMES[8].color;
    }

    #resolveProcBezelAccent() {
        if (this.config.procBezelAccentSync) {
            return this.#getActivePhosphorColor();
        }
        return this.config.procBezelColor;
    }

    #getExtraContentInsets() {
        const crtInset = CrtOverlayEngine.getBezelInset(this.config);
        const proc     = ProceduralBezelEngine.getInsets(this.config);
        return {
            left:   crtInset + proc.left,
            right:  crtInset + proc.right,
            top:    crtInset + proc.top,
            bottom: crtInset + proc.bottom
        };
    }

    #disposeScaledCover() {
        if (this.#scaledCoverRawBmp) { try { this.#scaledCoverRawBmp.Dispose(); } catch {} this.#scaledCoverRawBmp = null; }
        if (this.#scaledCoverBmp)    { try { this.#scaledCoverBmp.Dispose(); }    catch {} this.#scaledCoverBmp    = null; }
        this.#scaledCoverSrc = null;
        this.#scaledCoverW = 0;
        this.#scaledCoverH = 0;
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
            this.#scaledCoverW = ar.w;
            this.#scaledCoverH = ar.h;
            if (typeof resized.CreateRawBitmap === 'function') {
                try { this.#scaledCoverRawBmp = resized.CreateRawBitmap(); } catch { this.#scaledCoverRawBmp = null; }
            }
            return this.#scaledCoverBmp;
        } catch {
            this.#disposeScaledCover();
            return null;
        }
    }

    #disposeScaledMode() {
        if (this.#scaledModeRawBmp) { try { this.#scaledModeRawBmp.Dispose(); } catch {} this.#scaledModeRawBmp = null; }
        if (this.#scaledModeBmp)    { try { this.#scaledModeBmp.Dispose(); }    catch {} this.#scaledModeBmp    = null; }
        this.#scaledModeSrc = null;
        this.#scaledModeW = 0;
        this.#scaledModeH = 0;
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
            this.#scaledModeW = dw;
            this.#scaledModeH = dh;
            if (typeof resized.CreateRawBitmap === 'function') {
                try { this.#scaledModeRawBmp = resized.CreateRawBitmap(); } catch { this.#scaledModeRawBmp = null; }
            }
            return this.#scaledModeBmp;
        } catch {
            this.#disposeScaledMode();
            return null;
        }
    }

    #needsArtwork() {
        if (this.config.imageMode || this.config.slideMode) return false;
        const needsMediaAccent = this.config.mediaDisplayEnabled && this.config.mediaAccentMode === 'artwork';
        return Boolean(
            this.config.albumArtEnabled ||
            (this.config.backgroundEnabled && !this.config.bgUseUIColor) ||
            needsMediaAccent
        );
    }

    #releaseArtwork() {
        this.#artGenerationToken++;
        this.#asyncArtToken = 0;
        this.#asyncArtRawPath = '';
        this.#onlineArt.clearPending();
        if (this.#pendingSearchTimer) { window.ClearTimeout(this.#pendingSearchTimer); this.#pendingSearchTimer = null; }
        this.#stopCrossfade();
        this.#disposeScaledCover();
        if (this.#coverImg) { try { this.#coverImg.Dispose(); } catch {} this.#coverImg = null; }
        this.#currentCoverPath = '';
        this.#currentArtKey = '';
        this.#layout.artRect = { x: 0, y: 0, w: 0, h: 0 };
        this.#layout.vinylRect = { x: 0, y: 0, w: 0, h: 0 };
        this.#mediaBar.clearArtAccent();
        this.#backdrop.checkGlow(false, 0, true);
        this.#backdrop.rebuildBlur(null, 0, 0, false, 0, false);
        this.#backdrop.invalidateCache();
    }

    #ensureArtworkLoaded() {
        if (!this.isLive() || !this.#needsArtwork() || this.#currentArtKey) return;
        const target = this.#getSafeHandle(null);
        if (target?.Path) this.loadArtworkForTrack(target, false);
    }

    #stopGlitch() {
        if (this.#glitchTimer) {
            window.ClearInterval(this.#glitchTimer);
            this.#glitchTimer = null;
        }
        this.#glitchFrame = 0;
        this.#glitchBlackout = false;
    }

    #stopCrossfade() {
        if (this.#crossfadeTimer) {
            window.ClearInterval(this.#crossfadeTimer);
            this.#crossfadeTimer = null;
        }
        if (this.#crossfadePrevImg) {
            try { this.#crossfadePrevImg.Dispose(); } catch {}
            this.#crossfadePrevImg = null;
        }
        this.#crossfadeIsMode = false;
        this.#crossfadeAlpha = 255;
    }

    #startCrossfade(prevImg, isMode = false) {
        this.#stopCrossfade();
        if (!prevImg || !this.config.artCrossfadeEnabled || !this.isLive() || !window.IsVisible || window.Width <= 0 || window.Height <= 0) {
            if (prevImg) { try { prevImg.Dispose(); } catch {} }
            return;
        }
        this.#crossfadePrevImg = prevImg;
        this.#crossfadeIsMode = isMode;
        this.#crossfadeAlpha = 0;
        this.#crossfadeTimer = window.SetInterval(() => {
            if (!this.isLive() || !window.IsVisible || window.Width <= 0 || window.Height <= 0) {
                this.#stopCrossfade();
                return;
            }
            this.#crossfadeAlpha = Math.min(255, this.#crossfadeAlpha + 34);
            this.requestRepaint();
            if (this.#crossfadeAlpha >= 255) {
                this.#stopCrossfade();
            }
        }, 18);
    }

    #stopVinylTimer() {
        if (this.#vinylTimer) {
            window.ClearInterval(this.#vinylTimer);
            this.#vinylTimer = null;
        }
    }

    #syncVinylTimer() {
        const shouldSpin = this.isLive() &&
                           window.IsVisible && window.Width > 0 && window.Height > 0 &&
                           !this.config.imageMode && !this.config.slideMode &&
                           this.config.albumArtEnabled &&
                           this.config.vinylDiscPeek &&
                           this.config.vinylSpin &&
                           this.#coverImg && this.#layout.vinylRect.w > 0 &&
                           fb.IsPlaying && !fb.IsPaused;

        if (shouldSpin) {
            if (!this.#vinylTimer) {
                this.#vinylTimer = window.SetInterval(() => {
                    if (!this.isLive() || !window.IsVisible || window.Width <= 0 || window.Height <= 0 || !fb.IsPlaying || fb.IsPaused) {
                        this.#stopVinylTimer();
                        return;
                    }
                    this.#vinylAngle = (this.#vinylAngle + 1.8) % 360;
                    const vr = this.#layout.vinylRect;
                    if (vr.w > 0 && vr.h > 0) {
                        window.RepaintRect(Math.max(0, vr.x), Math.max(0, vr.y), Math.min(window.Width - vr.x, vr.w), Math.min(window.Height - vr.y, vr.h));
                    } else {
                        this.requestRepaint();
                    }
                }, 40);
            }
        } else {
            this.#stopVinylTimer();
        }
    }

    #stopCrtWarmup() {
        if (this.#crtWarmupTimer) {
            window.ClearInterval(this.#crtWarmupTimer);
            this.#crtWarmupTimer = null;
        }
        this.#crtWarmupProgress = 1;
    }

    #startCrtWarmup() {
        this.#stopCrtWarmup();
        if (!this.config.crtMode || !this.config.crtWarmupEnabled || !this.isLive() || !window.IsVisible || window.Width <= 0 || window.Height <= 0) {
            return;
        }
        this.#crtWarmupProgress = 0;
        this.#crtWarmupTimer = window.SetInterval(() => {
            if (!this.isLive() || !this.config.crtMode || !window.IsVisible || window.Width <= 0 || window.Height <= 0) {
                this.#stopCrtWarmup();
                return;
            }
            this.#crtWarmupProgress = Math.min(1, this.#crtWarmupProgress + 0.055);
            this.requestRepaint();
            if (this.#crtWarmupProgress >= 1) {
                this.#stopCrtWarmup();
            }
        }, 16);
    }

    #stopIdleClockTimers() {
        if (this.#idleClockDelayTmr) { window.ClearTimeout(this.#idleClockDelayTmr); this.#idleClockDelayTmr = null; }
        if (this.#idleClockTickTmr)  { window.ClearInterval(this.#idleClockTickTmr); this.#idleClockTickTmr = null; }
    }

    #startIdleClockTicker() {
        if (this.#idleClockTickTmr) { window.ClearInterval(this.#idleClockTickTmr); this.#idleClockTickTmr = null; }
        if (!this.isLive() || !this.#idleClockActive || !window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
        const intervalMs = this.config.idleClockShowSeconds ? 1000 : 15000;
        this.#idleClockTickTmr = window.SetInterval(() => {
            if (!this.isLive() || !this.#idleClockActive || !this.config.idleClockEnabled || fb.IsPlaying || this.config.imageMode || this.config.slideMode) {
                this.#syncIdleClock();
                return;
            }
            if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
                if (this.#idleClockTickTmr) { window.ClearInterval(this.#idleClockTickTmr); this.#idleClockTickTmr = null; }
                return;
            }
            this.requestRepaint();
        }, intervalMs);
    }

    #syncIdleClock() {
        const canIdle = this.isLive() &&
                        this.config.idleClockEnabled &&
                        !this.config.imageMode && !this.config.slideMode &&
                        !fb.IsPlaying;

        if (!canIdle) {
            const wasActive = this.#idleClockActive;
            this.#stopIdleClockTimers();
            this.#idleClockActive = false;
            if (wasActive) {
                this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                this.requestRepaint();
            }
            return;
        }

        if (this.#idleClockActive) {
            this.#startIdleClockTicker();
            return;
        }

        const delayMs = Math.max(0, (this.config.idleClockDelaySec | 0) * 1000);
        if (delayMs <= 0) {
            this.#stopIdleClockTimers();
            this.#idleClockActive = true;
            this.#stopMarquee(true);
            this.#startIdleClockTicker();
            this.requestRepaint();
        } else if (!this.#idleClockDelayTmr) {
            this.#idleClockDelayTmr = window.SetTimeout(() => {
                this.#idleClockDelayTmr = null;
                if (!this.isLive() || !this.config.idleClockEnabled || fb.IsPlaying || this.config.imageMode || this.config.slideMode) return;
                this.#idleClockActive = true;
                this.#stopMarquee(true);
                this.#startIdleClockTicker();
                this.requestRepaint();
            }, delayMs);
        }
    }

    #stopMarquee(disposeBmps = true) {
        if (this.#marqueeTimer) {
            window.ClearInterval(this.#marqueeTimer);
            this.#marqueeTimer = null;
        }
        if (disposeBmps && this.#marqueeLines.length > 0) {
            for (const line of this.#marqueeLines) {
                if (line.rawBmp) { try { line.rawBmp.Dispose(); } catch {} }
                if (line.bmp)    { try { line.bmp.Dispose(); }    catch {} }
            }
            this.#marqueeLines.length = 0;
        }
    }

    #syncMarqueeTimer() {
        const shouldRun = this.isLive() &&
                          window.IsVisible && window.Width > 0 && window.Height > 0 &&
                          this.config.textEnabled &&
                          this.config.marqueeEnabled &&
                          !this.config.imageMode && !this.config.slideMode &&
                          !this.#idleClockActive &&
                          this.#marqueeLines.length > 0;

        if (shouldRun) {
            if (!this.#marqueeTimer) {
                this.#marqueeTimer = window.SetInterval(() => {
                    if (!this.isLive() || !this.config.marqueeEnabled || !this.config.textEnabled ||
                        !window.IsVisible || window.Width <= 0 || window.Height <= 0 ||
                        this.#idleClockActive || this.#marqueeLines.length === 0) {
                        this.#stopMarquee(false);
                        return;
                    }
                    let moved = false;
                    const stepPx = Math.max(1, this.scale(1));
                    for (const line of this.#marqueeLines) {
                        if (line.waitTicks > 0) {
                            line.waitTicks--;
                            continue;
                        }
                        line.offset += stepPx;
                        if (line.offset >= line.cycleW) {
                            line.offset = 0;
                            line.waitTicks = 45;
                        }
                        moved = true;
                    }
                    if (moved && this.#textBlockW > 0 && this.#textBlockH > 0) {
                        const rx = Math.max(0, this.#textBlockX);
                        const ry = Math.max(0, this.#textBlockY);
                        const rw = Math.min(window.Width - rx, this.#textBlockW);
                        const rh = Math.min(window.Height - ry, this.#textBlockH);
                        if (rw > 0 && rh > 0) window.RepaintRect(rx, ry, rw, rh);
                    }
                }, 30);
            }
        } else {
            this.#stopMarquee(false);
        }
    }

    #syncFeatureStates({ reloadArt = true } = {}) {
        if (!this.config.mediaDisplayEnabled) {
            this.#mediaBar.deactivate();
        } else {
            this.#mediaBar.syncStyle(this.config);
        }
        if (!this.config.textEnabled) {
            this.#stopMarquee(true);
            this.#disposeTextBlock();
        } else if (!this.config.marqueeEnabled) {
            this.#stopMarquee(true);
        }
        if (!this.config.glitchEnabled) {
            this.#stopGlitch();
        }
        if (!this.config.crtMode) {
            this.#stopCrtWarmup();
            this.#crtEngine.invalidate();
        }
        if (!this.config.procBezelMode) {
            this.#procBezel.invalidate();
            this.#procBezel.disposeTextures();
        }
        if (!this.config.albumArtEnabled || !this.config.vinylDiscPeek) {
            this.#stopVinylTimer();
            this.#vinylRenderer.dispose();
        }
        if (!this.config.backgroundEnabled || this.config.bgUseUIColor) {
            this.#backdrop.rebuildBlur(null, 0, 0, false, 0, false);
        }
        if (!this.#needsArtwork()) {
            this.#releaseArtwork();
        } else if (reloadArt) {
            this.#ensureArtworkLoaded();
        }
        if (this.isLive()) {
            this.#syncVuTimer();
            this.#syncVinylTimer();
            this.#syncIdleClock();
            this.#syncMarqueeTimer();
        }
    }

    #textModeConfigKey(modeId) {
        return `PA.TextModeCfg.${modeId}`;
    }

    #textModeTfKey(modeId) {
        return `PA.TextModeTf.${modeId}`;
    }

    getTextModeTf(modeId) {
        const id = GdiUtils.clamp(modeId | 0, 0, PanelArtController.TEXT_MODES.length - 1);
        const def = PanelArtController.getDefaultTextModeTf(id);
        try {
            const raw = window.GetProperty(this.#textModeTfKey(id), null);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    return {
                        line1: typeof parsed.line1 === 'string' ? parsed.line1 : def.line1,
                        line2: typeof parsed.line2 === 'string' ? parsed.line2 : def.line2,
                        line3: typeof parsed.line3 === 'string' ? parsed.line3 : def.line3
                    };
                }
            }
        } catch {}
        return def;
    }

    setTextModeTf(modeId, tfObj) {
        const id = GdiUtils.clamp(modeId | 0, 0, PanelArtController.TEXT_MODES.length - 1);
        try {
            window.SetProperty(this.#textModeTfKey(id), JSON.stringify(tfObj));
        } catch {}
    }

    #getCompiledTf(expr) {
        const s = String(expr || '');
        if (!s) return null;
        let tf = this.#tfCache.get(s);
        if (tf) return tf;
        try {
            tf = fb.TitleFormat(s);
            if (this.#tfCache.size >= 30) {
                this.#tfCache.delete(this.#tfCache.keys().next().value);
            }
            this.#tfCache.set(s, tf);
            return tf;
        } catch {
            return null;
        }
    }

    #saveTextModeConfig(modeId) {
        const id = GdiUtils.clamp((modeId ?? this.config.textDisplayMode) | 0, 0, PanelArtController.TEXT_MODES.length - 1);
        const out = {};
        for (const k of PanelArtController.TEXT_MODE_FIELDS) {
            out[k] = this.config[k];
        }
        try {
            window.SetProperty(this.#textModeConfigKey(id), JSON.stringify(out));
        } catch {}
    }

    #loadTextModeConfig(modeId, seedFromCurrent = false) {
        const id = GdiUtils.clamp(modeId | 0, 0, PanelArtController.TEXT_MODES.length - 1);
        const def = PanelArtController.getTextModeDefault(id);
        try {
            const raw = window.GetProperty(this.#textModeConfigKey(id), null);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (parsed && typeof parsed === 'object') {
                    const out = { ...def };
                    for (const k of PanelArtController.TEXT_MODE_FIELDS) {
                        if (Object.prototype.hasOwnProperty.call(parsed, k)) {
                            out[k] = SettingsSchema.coerceKey(k, parsed[k], def[k]);
                        }
                    }
                    return out;
                }
            } else if (seedFromCurrent) {
                const out = { ...def };
                for (const k of PanelArtController.TEXT_MODE_FIELDS) {
                    if (k in this.config) {
                        out[k] = SettingsSchema.coerceKey(k, this.config[k], def[k]);
                    }
                }
                return out;
            }
        } catch {}
        return def;
    }

    #applyTextMode(modeId, rebuildBg = true, seedFromCurrent = false) {
        const data = this.#loadTextModeConfig(modeId, seedFromCurrent);
        for (const k of PanelArtController.TEXT_MODE_FIELDS) {
            if (k in data) this.config[k] = data[k];
        }
        this.#backdrop.invalidateCache();
        this.#backdrop.invalidateOverlay();
        if (this.config.procBezelAccentSync) this.#procBezel.invalidate();
        this.#dirtyFlags |= (PanelArtController.DIRTY.BACKGROUND | PanelArtController.DIRTY.OVERLAY | PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);
        this.#syncFeatureStates({ reloadArt: this.isLive() });
        if (this.isLive() && this.config.textEnabled && (this.config.customTfEnabled || this.config.showCodecSpecs)) {
            const h = this.#getSafeHandle(null);
            if (h?.Path) this.#refreshDynamicTextLines(h);
        }
        if (rebuildBg && window.Width > 0 && window.Height > 0) {
            this.#rebuildBackground();
        }
    }

    resetCurrentTextMode() {
        const id = GdiUtils.clamp(this.config.textDisplayMode | 0, 0, PanelArtController.TEXT_MODES.length - 1);
        try { window.SetProperty(this.#textModeConfigKey(id), null); } catch {}
        try { window.SetProperty(this.#textModeTfKey(id), null); } catch {}
        this.#applyTextMode(id, true, false);
        this.#saveTextModeConfig(id);
        this.requestSave();
        this.#showToast(`Reset: ${PanelArtController.TEXT_MODES[id].name}`);
    }

    #isMouseOverText() {
        if (!this.config.textEnabled || this.#idleClockActive || this.#textBlockW <= 0 || this.#textBlockH <= 0) return false;
        return this.#lastMouseX >= this.#textBlockX && this.#lastMouseX <= (this.#textBlockX + this.#textBlockW) &&
               this.#lastMouseY >= this.#textBlockY && this.#lastMouseY <= (this.#textBlockY + this.#textBlockH);
    }

    cycleTextMode(direction) {
        const total = PanelArtController.TEXT_MODES.length;
        const cur = GdiUtils.clamp(this.config.textDisplayMode | 0, 0, total - 1);

        this.#saveTextModeConfig(cur);

        const next = (cur + direction + total) % total;
        this.config.textDisplayMode = next;
        this.#applyTextMode(next, true);

        this.requestSave();
        this.#showToast(`Text: ${PanelArtController.TEXT_MODES[next].name}`);
    }

    cycleLcdTheme(direction) {
        const themes = PanelArtController.LCD_THEMES;
        if (!themes || !themes.length) return;
        const curName = String(this.config.currentLcdTheme || '').toLowerCase();
        let idx = themes.findIndex(t => t.name.toLowerCase() === curName);
        if (idx === -1) idx = 8;
        const nextIdx = (idx + direction + themes.length) % themes.length;
        const chosen = themes[nextIdx];
        this.config.currentLcdTheme = chosen.name;
        this.config.useCustomTextColor = false;
        if (this.config.syncLcdTheme) {
            try { window.NotifyOthers('LcdThemeSync', chosen.name); } catch {}
        }
        this.#backdrop.invalidateOverlay();
        if (this.config.procBezelAccentSync) this.#procBezel.invalidate();
        this.#dirtyFlags |= (PanelArtController.DIRTY.OVERLAY | PanelArtController.DIRTY.TEXT);
        this.requestSave();
        this.#showToast(`Theme: ${chosen.name}`);
    }

    cycleArtType(direction) {
        const types = SettingsSchema.VALID_ART_TYPES;
        const curIdx = Math.max(0, types.indexOf(this.config.artTypeId | 0));
        const nextId = types[(curIdx + direction + types.length) % types.length];
        this.setArtType(nextId);
    }

    setArtType(artId) {
        const id = SettingsSchema.VALID_ART_TYPES.includes(artId) ? artId : 0;
        if (this.config.artTypeId === id) return;
        this.config.artTypeId = id;
        this.#currentArtKey = '';
        this.requestSave();
        const label = PanelArtController.ART_TYPE_LABELS[id] || 'Front Cover';
        this.#showToast(`Art: ${label}`);
        const h = this.#getSafeHandle(null);
        if (h?.Path && this.#needsArtwork()) {
            this.loadArtworkForTrack(h, false);
        }
    }

    #disposeTextBlock() {
        this.#stopMarquee(true);
        if (this.#textBlockRawBmp) {
            try { this.#textBlockRawBmp.Dispose(); } catch {}
            this.#textBlockRawBmp = null;
        }
        if (this.#textBlockBmp) {
            try { this.#textBlockBmp.Dispose(); } catch {}
            this.#textBlockBmp = null;
        }
        this.#textFailedKey = '';
    }

    #showToast(text) {
        this.#notifyText = text;
        if (this.#notifyTimeout) window.ClearTimeout(this.#notifyTimeout);
        this.#notifyTimeout = window.SetTimeout(() => {
            this.#notifyText = '';
            this.#notifyTimeout = null;
            if (this.isLive()) this.requestRepaint();
        }, 1500);
        this.requestRepaint();
    }

    #getBezelImages(forceReload = false) {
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
        return this.#getBezelImages(forceReload).map(p =>
            GdiUtils.stripExt(GdiUtils.basename(p), PanelArtController.BEZEL_EXTS)
        );
    }

    resolveBezelPath(name) {
        if (typeof name !== 'string' || !name) return null;
        const folder = this.resolveProfileFolder(this.config.bezelFolder);
        if (!folder) return null;
        const cachedList = this.#getBezelImages(false);
        const lower = name.toLowerCase();

        for (let i = 0; i < cachedList.length; i++) {
            const fullPath = cachedList[i];
            const fileName = GdiUtils.basename(fullPath);
            const baseName = GdiUtils.stripExt(fileName, PanelArtController.BEZEL_EXTS);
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

    loadBezel(showMissingToast = false) {
        const bezelToken = ++this.#bezelLoadToken;
        this.#backdrop.invalidateFrame();
        this.#dirtyFlags |= PanelArtController.DIRTY.FRAME;

        if (!this.config.bezelEnabled || !this.config.bezelFile) {
            if (this.#bezelBmp) { try { this.#bezelBmp.Dispose(); } catch {} this.#bezelBmp = null; }
            return;
        }

        const target = this.resolveBezelPath(this.config.bezelFile);
        if (!target) {
            if (this.#bezelBmp) { try { this.#bezelBmp.Dispose(); } catch {} this.#bezelBmp = null; }
            if (showMissingToast) this.#showToast(`Bezel not found: ${this.config.bezelFile}`);
            this.config.bezelEnabled = false;
            this.config.bezelFile = '';
            this.requestSave();
            return;
        }

        this.#imgLoader.load(target).then((img) => {
            if (this.#lifecycle === PanelArtController.LIFECYCLE.SHUTDOWN ||
                bezelToken !== this.#bezelLoadToken || !this.config.bezelEnabled) {
                if (img) { try { img.Dispose(); } catch {} }
                return;
            }
            if (this.#bezelBmp) { try { this.#bezelBmp.Dispose(); } catch {} this.#bezelBmp = null; }
            if (img && img.Width > 0 && img.Height > 0) {
                this.#bezelBmp = img;
            } else {
                if (img) { try { img.Dispose(); } catch {} }
                if (showMissingToast) this.#showToast(`Failed to load bezel: ${this.config.bezelFile}`);
                this.config.bezelEnabled = false;
                this.config.bezelFile = '';
                this.requestSave();
            }
            this.#backdrop.clearFailureKeys();
            this.#backdrop.invalidateFrame();
            this.#dirtyFlags |= PanelArtController.DIRTY.FRAME;
            this.requestRepaint();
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
            const curClean = GdiUtils.stripExt(this.config.bezelFile, PanelArtController.BEZEL_EXTS).toLowerCase();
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
        if (nextIdx === 0) this.#procBezel.disposeTextures();
        this.#crtEngine.invalidate();
        this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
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
            overlayChanged: true,
            repaint:        false
        });
        if (this.config.crtMode) {
            this.#startCrtWarmup();
        } else {
            this.#stopCrtWarmup();
        }
        this.#showToast(`CRT Mode: ${this.config.crtMode ? 'ON' : 'OFF'}`);
    }

    applyCrtChange({ layoutChanged = false, paletteChanged = false, overlayChanged = false, repaint = true } = {}) {
        this.#crtEngine.invalidate();
        if (overlayChanged || paletteChanged) {
            this.#backdrop.invalidateOverlay();
            this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
        }
        if (paletteChanged && this.config.procBezelAccentSync) {
            this.#procBezel.invalidate();
        }
        if (layoutChanged) {
            this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
        }
        if (repaint) this.requestRepaint();
    }

    #formatCodecSpecs(handle) {
        if (!handle || !this.config.showCodecSpecs) return '';
        try {
            const raw = this.#specsTf.EvalWithMetadb(handle, true) ?? '';
            const p = raw.split('\x01');
            const codec = (p[0] ?? '').trim().toUpperCase();
            const bps   = (p[1] ?? '').trim();
            const sr    = Number((p[2] ?? '').trim());
            const br    = (p[3] ?? '').trim();
            const ch    = (p[4] ?? '').trim().toUpperCase();
            const enc   = (p[5] ?? '').trim().toLowerCase();

            const out = [];
            if (codec) out.push(codec);

            const srStr = Number.isFinite(sr) && sr > 0
                ? `${(sr / 1000).toFixed(sr % 1000 === 0 ? 0 : 1)} kHz`
                : '';
            const isLossless = enc === 'lossless' || (bps && Number(bps) > 0);
            if (isLossless && bps && srStr) out.push(`${bps}-bit / ${srStr}`);
            else if (srStr) out.push(srStr);

            if (br && Number(br) > 0) out.push(`${br} kbps`);
            if (ch) out.push(ch);
            return out.join(' \u2022 ');
        } catch {
            return '';
        }
    }

    #refreshDynamicTextLines(handle) {
        this.#trackInfo.specs = this.config.showCodecSpecs ? this.#formatCodecSpecs(handle) : '';
        if (this.config.customTfEnabled && handle) {
            const tpl = this.getTextModeTf(this.config.textDisplayMode);
            const evalExpr = (expr) => {
                const tf = this.#getCompiledTf(expr);
                if (!tf) return '';
                try { return String(tf.EvalWithMetadb(handle, true) || '').trim(); } catch { return ''; }
            };
            this.#trackInfo.custom1 = evalExpr(tpl.line1);
            this.#trackInfo.custom2 = evalExpr(tpl.line2);
            this.#trackInfo.custom3 = evalExpr(tpl.line3);
        } else {
            this.#trackInfo.custom1 = '';
            this.#trackInfo.custom2 = '';
            this.#trackInfo.custom3 = '';
        }
    }

    #updateTrackMetadata(parts, handle = null) {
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
        this.#refreshDynamicTextLines(handle);
    }

    #requestEmbeddedArt(asyncHandle, token, artTypeId = 0, fallbackMeta = null) {
        this.#asyncArtToken = token;
        this.#asyncArtRawPath = asyncHandle.RawPath || '';
        const artId = SettingsSchema.VALID_ART_TYPES.includes(artTypeId) ? artTypeId : 0;

        const handleMiss = () => {
            if (artId === 0 && this.config.onlineArtEnabled && fallbackMeta &&
                this.isLive() && this.#needsArtwork() && token === this.#artGenerationToken) {
                const started = this.#onlineArt.tryFetch(
                    fallbackMeta.artist,
                    fallbackMeta.album,
                    fallbackMeta.artKey,
                    token,
                    (localPath, tok) => {
                        if (tok === this.#artGenerationToken && this.isLive() && this.#needsArtwork()) {
                            this.#scanner.setArtMemoryCache(fallbackMeta.artKey, localPath);
                            this.applyNewArtwork(localPath, tok);
                        }
                    }
                );
                if (started) return true;
            }
            return false;
        };

        if (typeof utils.GetAlbumArtAsyncV2 === 'function') {
            utils.GetAlbumArtAsyncV2(window.ID, asyncHandle, artId, false, false, false)
                .then((res) => {
                    if (!res?.image && handleMiss()) return;
                    this.onAlbumArtDone(asyncHandle, artId, res?.image || null, res?.path || '');
                })
                .catch(() => {
                    if (handleMiss()) return;
                    this.onAlbumArtDone(asyncHandle, artId, null, '');
                });
        } else {
            utils.GetAlbumArtAsync(window.ID, asyncHandle, artId, false, false, false);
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
        if (!this.isLive()) return;
        const handle = this.#getSafeHandle(metadb);
        if (!handle?.Path) {
            this.clearTrackDisplay();
            return;
        }

        const trackPath = handle.Path;
        this.#currentTrackPath = trackPath;
        try { this.#currentRawPath = handle.RawPath || ''; } catch { this.#currentRawPath = ''; }

        this.#syncIdleClock();

        if (this.config.imageMode || this.config.slideMode) return;

        const needsArt = this.#needsArtwork();
        if (!this.config.textEnabled && !needsArt) {
            if (this.#coverImg || this.#currentArtKey) this.#releaseArtwork();
            return;
        }

        let parts = [];
        try {
            const raw = this.#compoundTf.EvalWithMetadb(handle, true) ?? '';
            parts = raw.split('\x01');
        } catch {}

        const trackDir     = parts[0] ?? '';
        const rawArtist    = parts[1] ?? '';
        const rawAlbum     = parts[2] ?? '';
        const rawFolder    = parts[3] ?? '';
        const rawTitle     = parts[4] ?? '';
        const rawAlbArtist = parts[7] ?? '';
        const rawDisc      = (parts[8] ?? '').trim();

        if (this.config.textEnabled) {
            this.#updateTrackMetadata(parts, handle);
        }

        if (isTrackChange && this.config.glitchEnabled) {
            this.triggerGlitch();
        }

        this.#syncVuTimer();

        if (!needsArt) {
            if (this.#coverImg || this.#currentArtKey) this.#releaseArtwork();
            this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
            this.requestRepaint();
            return;
        }

        const artTypeId = SettingsSchema.VALID_ART_TYPES.includes(this.config.artTypeId | 0) ? (this.config.artTypeId | 0) : 0;
        const artKey = this.#scanner.getArtworkIdentityKey(trackDir, rawAlbum, rawDisc, rawTitle || trackPath, artTypeId);

        if (this.#currentArtKey && artKey === this.#currentArtKey) {
            if (this.config.textEnabled) this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
            this.requestRepaint();
            return;
        }

        this.#disposeScaledCover();
        if (this.#coverImg) {
            if (this.config.artCrossfadeEnabled && window.IsVisible) {
                this.#startCrossfade(this.#coverImg, false);
            } else {
                try { this.#coverImg.Dispose(); } catch {}
            }
            this.#coverImg = null;
        }
        this.#mediaBar.clearArtAccent();
        this.#currentCoverPath = '';
        this.#currentArtKey = artKey;
        this.#backdrop.clearFailureKeys();
        this.#dirtyFlags |= (PanelArtController.DIRTY.BACKGROUND | PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);

        const thisToken = ++this.#artGenerationToken;
        this.#asyncArtToken = 0;
        this.#asyncArtRawPath = '';
        if (this.#pendingSearchTimer) { window.ClearTimeout(this.#pendingSearchTimer); this.#pendingSearchTimer = null; }

        const fallbackMeta = {
            artist: rawAlbArtist || rawArtist,
            album:  rawAlbum,
            artKey
        };

        const cached = this.#scanner.getArtFromMemoryCache(artKey);
        if (cached) {
            if (cached.isNone) {
                if (artTypeId === 0 && this.config.onlineArtEnabled && fallbackMeta.artist && fallbackMeta.album) {
                    const started = this.#onlineArt.tryFetch(
                        fallbackMeta.artist, fallbackMeta.album, artKey, thisToken,
                        (localPath, tok) => {
                            if (tok === this.#artGenerationToken && this.isLive() && this.#needsArtwork()) {
                                this.#scanner.setArtMemoryCache(artKey, localPath);
                                this.applyNewArtwork(localPath, tok);
                            }
                        }
                    );
                    if (started) { this.requestRepaint(); return; }
                }
                this.applyNewArtwork(null, thisToken);
                return;
            }
            if (cached.embedded) {
                this.requestRepaint();
                try {
                    const asyncHandle = this.#getSafeHandle(handle);
                    if (asyncHandle?.Path) {
                        this.#requestEmbeddedArt(asyncHandle, thisToken, artTypeId, fallbackMeta);
                        return;
                    }
                } catch {}
                this.applyNewArtwork(null, thisToken);
                return;
            }
            this.applyNewArtwork(cached.path, thisToken);
            return;
        }

        this.requestRepaint();

        this.#pendingSearchTimer = window.SetTimeout(() => {
            this.#pendingSearchTimer = null;
            if (thisToken !== this.#artGenerationToken || !this.isLive() || !this.#needsArtwork()) return;

            if (artTypeId !== 0) {
                try {
                    const asyncHandle = this.#getSafeHandle(handle);
                    if (asyncHandle?.Path) {
                        this.#requestEmbeddedArt(asyncHandle, thisToken, artTypeId, fallbackMeta);
                    } else {
                        this.applyNewArtwork(null, thisToken);
                    }
                } catch {
                    this.applyNewArtwork(null, thisToken);
                }
                return;
            }

            const fastCover = this.#scanner.getFastCover(trackDir);
            if (fastCover) {
                this.#scanner.setArtMemoryCache(artKey, fastCover);
                this.applyNewArtwork(fastCover, thisToken);
                return;
            }

            const deadline = Date.now() + 25;
            let coverPath = null;
            const artistSet = new Set(this.#scanner.cleanVariants(rawArtist));
            if (rawAlbArtist && rawAlbArtist !== rawArtist) {
                for (const v of this.#scanner.cleanVariants(rawAlbArtist)) artistSet.add(v);
            }
            const artistVariants = Array.from(artistSet);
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

            if (thisToken !== this.#artGenerationToken || !this.isLive() || !this.#needsArtwork()) return;

            if (coverPath) {
                this.#scanner.setArtMemoryCache(artKey, coverPath);
                this.applyNewArtwork(coverPath, thisToken);
                return;
            }

            try {
                const asyncHandle = this.#getSafeHandle(handle);
                if (asyncHandle?.Path) {
                    this.#requestEmbeddedArt(asyncHandle, thisToken, 0, fallbackMeta);
                } else {
                    this.applyNewArtwork(null, thisToken);
                }
            } catch {
                this.applyNewArtwork(null, thisToken);
            }
        }, 15);
    }

    applyNewArtwork(coverPath, token) {
        if (!this.isLive() || !this.#needsArtwork()) return;
        if (token && token !== this.#artGenerationToken) return;

        if (coverPath && coverPath === this.#currentCoverPath && this.#coverImg) {
            this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);
            this.requestRepaint();
            return;
        }

        if (!coverPath) {
            this.#disposeScaledCover();
            if (this.#coverImg) { try { this.#coverImg.Dispose(); } catch {} this.#coverImg = null; }
            this.#currentCoverPath = '';
            this.#mediaBar.clearArtAccent();
            this.#backdrop.invalidateCache();
            this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT | PanelArtController.DIRTY.BACKGROUND);
            this.requestRepaint();
            this.#syncVinylTimer();
            return;
        }

        const expectedToken = token ?? this.#artGenerationToken;
        this.#imgLoader.load(coverPath).then((img) => {
            if (!this.isLive() || !this.#needsArtwork() || expectedToken !== this.#artGenerationToken) {
                if (img) { try { img.Dispose(); } catch {} }
                return;
            }

            const validImg = (img && img.Width > 0 && img.Height > 0) ? img : null;
            if (img && !validImg) { try { img.Dispose(); } catch {} }

            this.#disposeScaledCover();
            if (this.#coverImg) {
                if (validImg && this.config.artCrossfadeEnabled && window.IsVisible) {
                    this.#startCrossfade(this.#coverImg, false);
                } else {
                    try { this.#coverImg.Dispose(); } catch {}
                }
                this.#coverImg = null;
            }
            this.#coverImg = validImg;
            this.#currentCoverPath = validImg ? coverPath : '';

            if (validImg && this.config.mediaAccentMode === 'artwork') {
                this.#mediaBar.extractArtAccent(validImg);
            } else {
                this.#mediaBar.clearArtAccent();
            }

            this.#backdrop.invalidateCache();
            this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT | PanelArtController.DIRTY.BACKGROUND);
            this.requestRepaint();
            this.#syncVinylTimer();
        });
    }

    onHttpRequestDone(taskId, success, responseText, status) {
        if (!this.isLive() || !this.config.onlineArtEnabled) return;
        this.#onlineArt.onHttpRequestDone(taskId, success, responseText, status, (path, tok) => {
            if (!this.isLive() || !this.#needsArtwork() || tok !== this.#artGenerationToken) return;
            if (path) {
                this.#scanner.setArtMemoryCache(this.#currentArtKey, path);
                this.applyNewArtwork(path, tok);
            } else {
                this.applyNewArtwork(null, tok);
            }
        });
    }

    onDownloadFileDone(path, success) {
        if (!this.isLive() || !this.config.onlineArtEnabled) return;
        this.#onlineArt.onDownloadFileDone(path, success, (localPath, tok) => {
            if (!this.isLive() || !this.#needsArtwork() || tok !== this.#artGenerationToken) return;
            if (localPath) {
                this.#scanner.setArtMemoryCache(this.#currentArtKey, localPath);
                this.applyNewArtwork(localPath, tok);
            } else {
                this.applyNewArtwork(null, tok);
            }
        });
    }

    refreshColours() {
        if (!this.isLive()) return;
        if (this.config.bgUseUIColor) {
            this.#backdrop.invalidateCache();
            this.#dirtyFlags |= (PanelArtController.DIRTY.BACKGROUND | PanelArtController.DIRTY.TEXT);
        }
        this.#backdrop.invalidateOverlay();
        this.#backdrop.invalidateFrame();
        this.#dirtyFlags |= (PanelArtController.DIRTY.OVERLAY | PanelArtController.DIRTY.FRAME);
        this.requestRepaint();
    }

    #rebuildBackground() {
        const w = window.Width, h = window.Height;
        if (w <= 0 || h <= 0) return;
        this.#backdrop.rebuildBlur(
            this.#coverImg,
            w, h,
            this.config.backgroundEnabled && this.config.blurEnabled,
            this.config.blurRadius,
            this.config.bgUseUIColor
        );
        this.#backdrop.rebuildCache(
            w, h,
            this.config.bgUseUIColor,
            this.config.customBgColor,
            this.config.backgroundEnabled,
            this.config.darkenValue,
            this.#getSafeUIColour()
        );
        this.#dirtyFlags &= ~PanelArtController.DIRTY.BACKGROUND;
    }

    #rebuildOverlay() {
        const w = window.Width, h = window.Height;
        if (w <= 0 || h <= 0) return;
        this.#backdrop.rebuildOverlay(
            w, h,
            { ...this.config, phosphorColor: this.#getActivePhosphorColor() },
            GdiUtils.dpiScale
        );
        this.#dirtyFlags &= ~PanelArtController.DIRTY.OVERLAY;
    }

    #rebuildFrame() {
        const w = window.Width, h = window.Height;
        if (w <= 0 || h <= 0) return;
        const curClean = GdiUtils.stripExt(this.config.bezelFile || '', PanelArtController.BEZEL_EXTS).toLowerCase();
        const useNineSlice = Boolean(this.config.bezelNineSlice || /_9s$/i.test(curClean));
        this.#backdrop.rebuildFrame(w, h, this.config, this.#bezelBmp, GdiUtils.dpiScale, useNineSlice);
        this.#dirtyFlags &= ~PanelArtController.DIRTY.FRAME;
    }

    clearTrackDisplay() {
        if (!this.isLive()) return;
        this.#currentTrackPath    = '';
        this.#currentRawPath      = '';
        this.#trackInfo.title     = 'No track playing';
        this.#trackInfo.artist    = '';
        this.#trackInfo.album     = '';
        this.#trackInfo.trackLine = '';
        this.#trackInfo.extra     = '';
        this.#trackInfo.specs     = '';
        this.#trackInfo.custom1   = '';
        this.#trackInfo.custom2   = '';
        this.#trackInfo.custom3   = '';
        this.#disposeTextBlock();
        this.#mediaBar.resetVu();
        this.#syncVuTimer();
        this.#stopVinylTimer();
        this.#syncIdleClock();

        if (this.config.imageMode || this.config.slideMode) {
            return;
        }

        this.#releaseArtwork();
        this.#backdrop.clearFailureKeys();
        this.#dirtyFlags |= (PanelArtController.DIRTY.BACKGROUND | PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);
        this.requestRepaint();
    }

    triggerGlitch() {
        if (!this.isLive() || !this.config.glitchEnabled || this.config.imageMode || this.config.slideMode ||
            !window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
        this.#stopGlitch();

        let count = 0;
        const totalFrames = 6;

        this.#glitchTimer = window.SetInterval(() => {
            if (!this.isLive() || !this.config.glitchEnabled || !window.IsVisible || window.Width <= 0 || window.Height <= 0) {
                this.#stopGlitch();
                return;
            }
            count++;
            if (count >= totalFrames) {
                this.#stopGlitch();
                this.requestRepaint();
            } else {
                this.#glitchFrame = Math.random() * 0.65 + 0.35;
                this.#glitchBlackout = (count === 2 || count === 3);
                this.requestRepaint();
            }
        }, 26);
    }

    #drawGlitch(gr, w, h, intensity) {
        if (intensity <= 0 || w <= 0 || h <= 0) return;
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
            gr.FillSolidRect(bx, by, bw, bh, GdiUtils.RGB(
                Math.floor(((col >>> 16) & 0xFF) * 0.90),
                Math.floor(((col >>>  8) & 0xFF) * 0.90),
                Math.floor((col & 255) * 0.90)
            ));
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
        if (!this.isLive()) return;
        this.stopSlideMode(false);
        const thisToken = ++this.#artGenerationToken;
        let images = this.#scanner.getFolderImagesList(this.resolveProfileFolder(this.config.imageFolder));

        if (!images.length) {
            if (interactive) {
                const f = GdiUtils.prompt('No images found in image folder. Enter a valid path:', 'Set Image Folder', this.config.imageFolder);
                if (!this.isLive()) return;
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
        this.#stopGlitch();
        this.#stopVinylTimer();
        this.#syncIdleClock();
        this.#releaseArtwork();
        this.#disposeTextBlock();
        this.requestSave();

        this.#imgLoader.load(pick.path).then((img) => {
            if (!this.isLive() || thisToken !== this.#artGenerationToken || !this.config.imageMode) {
                if (img) { try { img.Dispose(); } catch {} }
                return;
            }
            this.#disposeScaledMode();
            if (this.#modeImg) { try { this.#modeImg.Dispose(); } catch {} this.#modeImg = null; }
            if (img && img.Width > 0 && img.Height > 0) {
                this.#modeImg = img;
                this.#currentModeImgPath = pick.path || '';
                this.requestRepaint();
            } else {
                if (img) { try { img.Dispose(); } catch {} }
                this.stopImageMode(true);
            }
        });
    }

    stopImageMode(restoreTrack = true) {
        this.#artGenerationToken++;
        this.#stopCrossfade();
        this.#disposeScaledMode();
        this.config.imageMode = false;
        if (this.#modeImg) { try { this.#modeImg.Dispose(); } catch {} this.#modeImg = null; this.#currentModeImgPath = ''; }
        this.requestSave();

        this.#dirtyFlags = PanelArtController.DIRTY.ALL;
        if (restoreTrack && this.isLive()) {
            this.#currentArtKey = '';
            if (fb.IsPlaying) {
                this.loadArtworkForTrack(fb.GetNowPlaying(), false);
            } else {
                const sel = this.#getSafeHandle(null);
                if (sel) this.loadArtworkForTrack(sel, false);
                else this.clearTrackDisplay();
            }
        } else {
            this.requestRepaint();
        }
    }

    #stopSlideTimerOnly() {
        if (this.#slideTimer) {
            window.ClearTimeout(this.#slideTimer);
            this.#slideTimer = null;
        }
    }

    #pickNextSlide() {
        if (!this.isLive() || !this.config.slideMode) return;
        if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
            this.#slideWasHidden = true;
            this.#stopSlideTimerOnly();
            return;
        }

        const expectedToken = this.#artGenerationToken;

        if (!this.#slideImages || !this.#slideImages.length) {
            this.#slideImages = this.#scanner.getFolderImagesList(this.resolveProfileFolder(this.config.imageFolder));
        }
        if (!this.#slideImages.length) {
            this.stopSlideMode(true);
            return;
        }
        if (this.#slideImages.length === 1 && this.#modeImg && this.#slideImages[0].path === this.#currentModeImgPath) {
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
            if (!this.isLive() || expectedToken !== this.#artGenerationToken || !this.config.slideMode) {
                if (img) { try { img.Dispose(); } catch {} }
                return;
            }
            if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
                if (img) { try { img.Dispose(); } catch {} }
                this.#slideWasHidden = true;
                this.#stopSlideTimerOnly();
                return;
            }
            this.#disposeScaledMode();
            if (this.#modeImg) {
                if (img && img.Width > 0 && img.Height > 0 && this.config.artCrossfadeEnabled) {
                    this.#startCrossfade(this.#modeImg, true);
                } else {
                    try { this.#modeImg.Dispose(); } catch {}
                }
                this.#modeImg = null;
            }
            if (img && img.Width > 0 && img.Height > 0) {
                this.#modeImg = img;
                this.#currentModeImgPath = pick.path || '';
                this.requestRepaint();
            } else {
                if (img) { try { img.Dispose(); } catch {} }
                this.stopSlideMode(true);
            }
        }).catch(() => {
            if (expectedToken === this.#artGenerationToken && this.isLive() && this.config.slideMode) {
                this.stopSlideMode(true);
            }
        });
    }

    #startSlideInterval() {
        this.#stopSlideTimerOnly();
        if (!this.config.slideMode || !this.isLive()) return;
        if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
            this.#slideWasHidden = true;
            return;
        }
        this.#slideWasHidden = false;
        this.#slideTimer = window.SetTimeout(() => {
            this.#slideTimer = null;
            if (!this.isLive() || !this.config.slideMode) return;
            if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
                this.#slideWasHidden = true;
                return;
            }
            this.#pickNextSlide();
            this.#startSlideInterval();
        }, 12000);
    }

    #syncSlideVisibility() {
        if (!this.config.slideMode || !this.isLive()) return;
        const visible = window.IsVisible && window.Width > 0 && window.Height > 0;
        if (!visible) {
            this.#slideWasHidden = true;
            this.#stopSlideTimerOnly();
            return;
        }
        if (this.#slideWasHidden) {
            this.#slideWasHidden = false;
            this.#startSlideInterval();
            if (!this.#modeImg) this.#pickNextSlide();
        }
    }

    startSlideMode(interactive = true) {
        if (!this.isLive()) return;
        this.stopImageMode(false);
        ++this.#artGenerationToken;
        this.#slideImages = this.#scanner.getFolderImagesList(this.resolveProfileFolder(this.config.imageFolder));

        if (!this.#slideImages.length) {
            if (interactive) {
                const f = GdiUtils.prompt('No images found in image folder. Enter a valid path:', 'Set Image Folder', this.config.imageFolder);
                if (!this.isLive()) return;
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
        this.#stopGlitch();
        this.#stopVinylTimer();
        this.#syncIdleClock();
        this.#releaseArtwork();
        this.#disposeTextBlock();
        this.requestSave();
        this.#pickNextSlide();
        this.#startSlideInterval();
        this.requestRepaint();
    }

    stopSlideMode(restoreTrack = true) {
        this.#artGenerationToken++;
        this.#stopCrossfade();
        this.#disposeScaledMode();
        this.#stopSlideTimerOnly();
        this.#slideWasHidden = false;
        this.config.slideMode = false;
        this.#slideImages = null;
        if (this.#modeImg) { try { this.#modeImg.Dispose(); } catch {} this.#modeImg = null; this.#currentModeImgPath = ''; }
        this.requestSave();

        this.#dirtyFlags = PanelArtController.DIRTY.ALL;
        if (restoreTrack && this.isLive()) {
            this.#currentArtKey = '';
            if (fb.IsPlaying) {
                this.loadArtworkForTrack(fb.GetNowPlaying(), false);
            } else {
                const sel = this.#getSafeHandle(null);
                if (sel) this.loadArtworkForTrack(sel, false);
                else this.clearTrackDisplay();
            }
        } else {
            this.requestRepaint();
        }
    }
	
onPaint(gr) {
        if (!this.isLive() || !window.IsVisible || !gr) return;
        const w = window.Width, h = window.Height;
        if (w <= 0 || h <= 0) return;

        if (this.#wasHidden) {
            this.#wasHidden = false;
            this.#syncVuTimer();
            this.#syncVinylTimer();
            this.#syncIdleClock();
            this.#syncMarqueeTimer();
        }
        this.#syncSlideVisibility();

        const mediaVisible = this.#mediaBar.isVisible(this.config);
        const phosphorCol  = mediaVisible ? this.#getActivePhosphorColor() : 0;
        const textThemeCol = mediaVisible ? this.#resolveThemeColor() : 0;
        const extraInsets  = this.#getExtraContentInsets();
        const procInsets   = ProceduralBezelEngine.getInsets(this.config);
        const crtB         = CrtOverlayEngine.getCrtBounds(this.config, procInsets);
        const crtPal       = CrtOverlayEngine.getPhosphor(this.config);
        const b            = this.scale(this.config.borderSize);

        // Image / Slideshow Mode
        if (this.config.imageMode || this.config.slideMode) {
            const padL = b + extraInsets.left + this.scale(3);
            const padR = b + extraInsets.right + this.scale(3);
            const padT = b + extraInsets.top + this.scale(3);
            const padB = b + extraInsets.bottom + this.scale(3);
            const dw = Math.max(10, w - padL - padR);
            const dh = Math.max(10, h - padT - padB);

            if (this.config.mediaDisplayEnabled) {
                this.#mediaBar.computeRect(w, h, this.config, GdiUtils.dpiScale, extraInsets, null, true);
            }

            gr.FillSolidRect(0, 0, w, h, crtPal ? crtPal.bg : GdiUtils.RGB(5, 5, 5));
            const fadingMode = Boolean(this.#crossfadePrevImg && this.#crossfadeIsMode && this.#crossfadeAlpha < 255);
            if (fadingMode) {
                gr.SetInterpolationMode(2);
                try {
                    gr.DrawImage(this.#crossfadePrevImg, padL, padT, dw, dh, 0, 0, this.#crossfadePrevImg.Width, this.#crossfadePrevImg.Height);
                } finally {
                    try { gr.SetInterpolationMode(0); } catch {}
                }
            }
            if (this.#modeImg && this.#modeImg.Width > 0 && this.#modeImg.Height > 0) {
                const alpha = fadingMode ? this.#crossfadeAlpha : 255;
                const scaledM = this.#ensureScaledMode(dw, dh);
                if (scaledM && this.#scaledModeRawBmp && alpha === 255 && typeof gr.GdiAlphaBlend === 'function') {
                    gr.GdiAlphaBlend(this.#scaledModeRawBmp, padL, padT, dw, dh, 0, 0, dw, dh, 255);
                } else if (scaledM) {
                    gr.DrawImage(scaledM, padL, padT, dw, dh, 0, 0, dw, dh, 0, alpha);
                } else {
                    gr.SetInterpolationMode(2);
                    try {
                        gr.DrawImage(this.#modeImg, padL, padT, dw, dh, 0, 0, this.#modeImg.Width, this.#modeImg.Height, 0, alpha);
                    } finally {
                        try { gr.SetInterpolationMode(0); } catch {}
                    }
                }
                if (crtPal) {
                    gr.FillSolidRect(padL, padT, dw, dh, GdiUtils.setAlpha(crtPal.bg, 95));
                }
            }

            if (mediaVisible && this.config.mediaLayerOrder === 'under') {
                this.#mediaBar.draw(gr, this.config, GdiUtils.dpiScale, this.#fonts, phosphorCol, textThemeCol);
            }

            this.#drawOverlayStack(gr, w, h, b, crtB);

            if (mediaVisible && this.config.mediaLayerOrder === 'above') {
                this.#mediaBar.draw(gr, this.config, GdiUtils.dpiScale, this.#fonts, phosphorCol, textThemeCol);
            }

            if (this.#sliderTarget) this.#drawSliderHud(gr, w, h);
            else if (this.#notifyText) this.#drawToast(gr, w, h);
            return;
        }

        // Layer 1: Background
        if (this.#glitchBlackout) {
            gr.FillSolidRect(0, 0, w, h, GdiUtils.RGB(6, 6, 8));
        } else {
            if (!this.#backdrop.cacheBmp || (this.#dirtyFlags & PanelArtController.DIRTY.BACKGROUND) ||
                this.#backdrop.cacheBmp.Width !== w || this.#backdrop.cacheBmp.Height !== h) {
                this.#rebuildBackground();
            }
            if (!this.#backdrop.drawCache(gr, w, h)) {
                gr.FillSolidRect(0, 0, w, h, crtPal ? crtPal.bg : ((0xFF000000 | this.config.customBgColor) >>> 0));
            } else if (crtPal) {
                gr.FillSolidRect(0, 0, w, h, GdiUtils.setAlpha(crtPal.bg, 115));
            }
        }

        if (this.#dirtyFlags & PanelArtController.DIRTY.LAYOUT) {
            this.#updateLayout(gr, w, h, extraInsets);
        } else if ((this.#dirtyFlags & PanelArtController.DIRTY.TEXT) && !this.#idleClockActive) {
            this.#bakeTypographyPlate(gr);
        }

        // Layer 2: Vinyl Peek + Cover Art
        if (this.#coverImg && this.#coverImg.Width > 0 && this.#coverImg.Height > 0 &&
            this.config.albumArtEnabled && this.#layout.artRect.w > 0) {
            const ar = this.#layout.artRect;
            const vr = this.#layout.vinylRect;

            if (!this.#glitchBlackout && this.config.vinylDiscPeek && vr.w > 0) {
                const labelCol = this.config.textDisplayMode === 0
                    ? this.#getActivePhosphorColor()
                    : this.#resolveThemeColor();
                this.#vinylRenderer.draw(gr, vr.x, vr.y, vr.w, this.#vinylAngle, labelCol);
            }

            if (this.#glitchBlackout) {
                const sliceCount = 5;
                const sliceH = Math.max(6, Math.floor(ar.h / sliceCount));
                const maxJitter = Math.round((this.#glitchFrame - 0.5) * 36);

                for (let sy = 0; sy < ar.h; sy += sliceH) {
                    const curH = Math.min(sliceH, ar.h - sy);
                    const dx = ((Math.floor(sy / sliceH) % 2 === 0) ? maxJitter : -maxJitter);
                    const srcSy = Math.floor((sy / ar.h) * this.#coverImg.Height);
                    const srcSh = Math.max(1, Math.min(this.#coverImg.Height - srcSy, Math.floor((curH / ar.h) * this.#coverImg.Height)));
                    if (srcSy < this.#coverImg.Height) {
                        gr.DrawImage(this.#coverImg, ar.x + dx, ar.y + sy, ar.w, curH, 0, srcSy, this.#coverImg.Width, srcSh);
                    }
                }
            } else {
                if (this.config.showGlow && this.config.opGlow > 0 && !this.config.overlayAllOff && this.#backdrop.glowBmp) {
                    const glowDrawSz = Math.round(Math.max(ar.w, ar.h) * 1.45);
                    const gx = Math.floor(ar.x + (ar.w - glowDrawSz) / 2);
                    const gy = Math.floor(ar.y + (ar.h - glowDrawSz) / 2);
                    this.#backdrop.drawGlow(gr, gx, gy, glowDrawSz);
                }

                const fadingCover = Boolean(this.#crossfadePrevImg && !this.#crossfadeIsMode && this.#crossfadeAlpha < 255);
                if (fadingCover) {
                    gr.SetInterpolationMode(2);
                    try {
                        gr.DrawImage(this.#crossfadePrevImg, ar.x, ar.y, ar.w, ar.h, 0, 0, this.#crossfadePrevImg.Width, this.#crossfadePrevImg.Height);
                    } finally {
                        try { gr.SetInterpolationMode(0); } catch {}
                    }
                }

                const drawAlpha = fadingCover ? this.#crossfadeAlpha : 255;
                if (this.#glitchFrame > 0 && this.config.glitchEnabled) {
                    const jx = Math.round((Math.random() - 0.5) * 8);
                    const jy = Math.round((Math.random() - 0.5) * 4);
                    gr.SetInterpolationMode(2);
                    try {
                        gr.DrawImage(this.#coverImg, ar.x + jx, ar.y + jy, ar.w, ar.h, 0, 0, this.#coverImg.Width, this.#coverImg.Height, 0, drawAlpha);
                    } finally {
                        try { gr.SetInterpolationMode(0); } catch {}
                    }
                } else {
                    const scaledC = this.#ensureScaledCover(ar);
                    if (scaledC && this.#scaledCoverRawBmp && drawAlpha === 255 && typeof gr.GdiAlphaBlend === 'function') {
                        gr.GdiAlphaBlend(this.#scaledCoverRawBmp, ar.x, ar.y, ar.w, ar.h, 0, 0, ar.w, ar.h, 255);
                    } else if (scaledC) {
                        gr.DrawImage(scaledC, ar.x, ar.y, ar.w, ar.h, 0, 0, ar.w, ar.h, 0, drawAlpha);
                    } else {
                        gr.SetInterpolationMode(2);
                        try {
                            gr.DrawImage(this.#coverImg, ar.x, ar.y, ar.w, ar.h, 0, 0, this.#coverImg.Width, this.#coverImg.Height, 0, drawAlpha);
                        } finally {
                            try { gr.SetInterpolationMode(0); } catch {}
                        }
                    }
                }

                if (crtPal) {
                    gr.FillSolidRect(ar.x, ar.y, ar.w, ar.h, GdiUtils.setAlpha(crtPal.bg, 90));
                }
            }
        }

        // Layer 3: Idle Clock OR Typography Plate + Marquee Strips
        if (!this.#glitchBlackout) {
            if (this.#idleClockActive) {
                this.#drawIdleClock(gr, w, h, extraInsets);
            } else if (this.config.textEnabled && this.#textBlockBmp && this.#textBlockW > 0 && this.#textBlockH > 0) {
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

                if (this.#marqueeLines.length > 0) {
                    for (const line of this.#marqueeLines) {
                        if (!line.bmp || line.clipW <= 0 || line.h <= 0) continue;
                        const dx = tx + line.relX;
                        const dy = ty + line.relY;
                        const sx = Math.min(line.offset, Math.max(0, line.bmp.Width - line.clipW));
                        if (line.rawBmp && typeof gr.GdiAlphaBlend === 'function') {
                            gr.GdiAlphaBlend(line.rawBmp, dx, dy, line.clipW, line.h, sx, 0, line.clipW, line.h, 255);
                        } else {
                            gr.DrawImage(line.bmp, dx, dy, line.clipW, line.h, sx, 0, line.clipW, line.h);
                        }
                    }
                }
            }
        }

        // Layer 4: CRT Glitch Noise Shader
        if (this.#glitchFrame > 0 && this.config.glitchEnabled) {
            this.#drawGlitch(gr, w, h, this.#glitchFrame);
        }

        // Layer 4.5: Media Display Bar (Under CRT / Bezel mode)
        if (mediaVisible && this.config.mediaLayerOrder === 'under') {
            this.#mediaBar.draw(gr, this.config, GdiUtils.dpiScale, this.#fonts, phosphorCol, textThemeCol);
        }

        // Layer 5: ScreenFX Overlay -> CRT Mode (+ Warm-up) -> Procedural Bezel -> Border & PNG Bezel
        this.#drawOverlayStack(gr, w, h, b, crtB);

        // Layer 5.5: Media Display Bar (Above CRT / Bezel mode)
        if (mediaVisible && this.config.mediaLayerOrder === 'above') {
            this.#mediaBar.draw(gr, this.config, GdiUtils.dpiScale, this.#fonts, phosphorCol, textThemeCol);
        }

        // Layer 6: HUD Slider & Toasts
        if (this.#sliderTarget) {
            this.#drawSliderHud(gr, w, h);
        } else if (this.#notifyText) {
            this.#drawToast(gr, w, h);
        }
    }

    #drawOverlayStack(gr, w, h, b, crtB) {
        const hasOverlay = !this.config.overlayAllOff && (
            (this.config.showReflection && this.config.opReflection > 0) ||
            (this.config.showScanlines && this.config.opScanlines > 0 && !(this.config.crtMode && this.config.crtScanlines !== false)) ||
            (this.config.showPhosphor && this.config.opPhosphor > 0 && !this.config.crtMode)
        );
        if (hasOverlay || this.#backdrop.overlayBmp) {
            if ((this.#dirtyFlags & PanelArtController.DIRTY.OVERLAY) ||
                (this.#backdrop.overlayBmp && (this.#backdrop.overlayBmp.Width !== w || this.#backdrop.overlayBmp.Height !== h))) {
                this.#rebuildOverlay();
            }
            this.#backdrop.drawOverlay(gr, w, h);
        }

        if (this.config.crtMode) {
            this.#crtEngine.draw(gr, crtB.x, crtB.y, crtB.w, crtB.h, this.config);
            if (this.#crtWarmupProgress < 1) {
                CrtOverlayEngine.drawWarmup(gr, crtB.x, crtB.y, crtB.w, crtB.h, this.#crtWarmupProgress, this.config);
            }
        }

        if (this.config.procBezelMode > 0) {
            const safeB = Math.min(b, Math.floor(Math.min(w, h) / 2));
            this.#procBezel.draw(gr, safeB, safeB, Math.max(10, w - safeB * 2), Math.max(10, h - safeB * 2), this.config, this.#resolveProcBezelAccent());
        }

        const hasFrame = this.config.borderSize > 0 || (this.config.bezelEnabled && this.#bezelBmp);
        if (hasFrame || this.#backdrop.frameBmp) {
            if ((this.#dirtyFlags & PanelArtController.DIRTY.FRAME) ||
                (this.#backdrop.frameBmp && (this.#backdrop.frameBmp.Width !== w || this.#backdrop.frameBmp.Height !== h))) {
                this.#rebuildFrame();
            }
            this.#backdrop.drawFrame(gr, w, h);
        }
    }

    #drawIdleClock(gr, w, h, extraInsets) {
        const rx = this.#textBlockW > 40 ? this.#textBlockX : (this.scale(this.config.borderSize) + extraInsets.left + this.scale(12));
        const rw = this.#textBlockW > 40 ? this.#textBlockW : Math.max(40, w - rx * 2);
        const ry = this.#textBlockH > 30 ? this.#textBlockY : (this.scale(this.config.borderSize) + extraInsets.top + this.scale(12));
        const rh = this.#textBlockH > 30 ? this.#textBlockH : Math.max(40, h - ry * 2);

        const now = new Date();
        let hrs = now.getHours();
        let suffix = '';
        if (!this.config.idleClock24h) {
            suffix = hrs >= 12 ? ' PM' : ' AM';
            hrs = hrs % 12 || 12;
        }
        const pad2 = n => (n < 10 ? `0${n}` : `${n}`);
        const timeStr = this.config.idleClockShowSeconds
            ? `${pad2(hrs)}:${pad2(now.getMinutes())}:${pad2(now.getSeconds())}${suffix}`
            : `${pad2(hrs)}:${pad2(now.getMinutes())}${suffix}`;

        const days   = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
        const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const dateStr = `${days[now.getDay()]}, ${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear()}`;

        const crtPal = CrtOverlayEngine.getPhosphor(this.config);
        const colMain = crtPal
            ? crtPal.playingText
            : (this.config.textDisplayMode === 0 ? this.#getActivePhosphorColor() : this.#resolveThemeColor());
        const colSub = GdiUtils.setAlpha(colMain, 175);

        const timeSize = this.#fonts.fitSize(gr, timeStr, this.config.titleFontName, 1, rw - this.scale(8), Math.floor(rh * 0.56), this.scale(52), this.scale(16));
        const dateSize = this.#fonts.fitSize(gr, dateStr, this.config.artistFontName, 0, rw - this.scale(8), Math.floor(rh * 0.24), this.scale(18), this.scale(10));
        const fTime = this.#fonts.get(this.config.titleFontName, timeSize, 1);
        const fDate = this.#fonts.get(this.config.artistFontName, dateSize, 0);
        if (!fTime) return;

        const tH = Math.ceil(fTime.Height || timeSize);
        const dH = fDate ? Math.ceil(fDate.Height || dateSize) : 0;
        const gap = fDate ? this.scale(4) : 0;
        const totalH = tH + gap + dH;
        const cy = ry + Math.max(0, Math.floor((rh - totalH) / 2));

        gr.SetTextRenderingHint(4);
        try {
            const flags = this.config.layoutAlignH === 0 ? 0x00000000 : (this.config.layoutAlignH === 2 ? 0x02000000 : 0x01000000);
            if (this.config.textShadowEnabled) {
                const sh = Math.max(1, this.scale(2));
                gr.DrawString(timeStr, fTime, GdiUtils.RGBA(0, 0, 0, 160), rx + sh, cy + sh, rw, tH + 4, flags);
            }
            CrtOverlayEngine.drawText(gr, timeStr, fTime, colMain, rx, cy, rw, tH + 4, this.config, true, flags);
            if (fDate) {
                CrtOverlayEngine.drawText(gr, dateStr, fDate, colSub, rx, cy + tH + gap, rw, dH + 4, this.config, false, flags);
            }
        } finally {
            try { gr.SetTextRenderingHint(0); } catch {}
        }
    }

    #updateLayout(gr, w, h, extraInsets = null) {
        const ei = extraInsets || this.#getExtraContentInsets();
        const b = this.scale(this.config.borderSize);
        const pad = this.scale(this.config.albumArtPadding);
        const baseInL = b + ei.left   + this.scale(this.config.padLeft);
        const baseInR = b + ei.right  + this.scale(this.config.padRight);
        const baseInT = b + ei.top    + this.scale(this.config.padTop);
        const baseInB = b + ei.bottom + this.scale(this.config.padBottom);

        const fullAvailW = Math.max(10, w - baseInL - baseInR);
        const fullAvailH = Math.max(10, h - baseInT - baseInB);

        const hasArt = Boolean(this.#coverImg && this.#coverImg.Width > 0 && this.#coverImg.Height > 0 && this.config.albumArtEnabled);
        let effFloat = this.config.albumArtFloat;
        const isDocked = this.config.mediaDisplayEnabled && this.config.mediaDisplayStyle === 'docked';

        if (hasArt && this.config.textEnabled && isDocked && (effFloat === 'top' || effFloat === 'bottom') &&
            fullAvailH < this.scale(210) && fullAvailW > fullAvailH * 1.45) {
            effFloat = 'left';
        }

        const canTextDock = hasArt && this.config.textEnabled && (effFloat === 'left' || effFloat === 'right');
        let useTextDock = false;
        if (isDocked && canTextDock) {
            if (this.config.mediaDockScope === 'text') {
                useTextDock = true;
            } else if (this.config.mediaDockScope === 'auto') {
                useTextDock = (fullAvailW >= this.scale(300));
            }
        }

        const allowFullFill = (!hasArt && !this.config.textEnabled) || (this.config.mediaDisplayStyle === 'autohide');

        let barRect = { x: 0, y: 0, w: 0, h: 0 };
        let dockReserve = 0;

        let inL = baseInL + pad;
        let inR = baseInR + pad;
        let inT = baseInT + pad;
        let inB = baseInB + pad;

        if (!useTextDock) {
            barRect = this.#mediaBar.computeRect(w, h, this.config, GdiUtils.dpiScale, ei, null, allowFullFill);
            dockReserve = (isDocked && barRect.h > 0) ? (barRect.h + this.scale(3)) : 0;
            if (this.config.mediaBarPosition === 'top') {
                inT += dockReserve;
            } else if (this.config.mediaBarPosition === 'bottom') {
                inB += dockReserve;
            } else if (this.config.mediaBarPosition === 'center' && isDocked && barRect.h > 0) {
                if (effFloat === 'bottom') {
                    inT = Math.max(inT, barRect.y + barRect.h + this.scale(4));
                } else {
                    inB = Math.max(inB, h - (barRect.y - this.scale(4)));
                }
            }
        }

        const contentW = Math.max(10, w - inL - inR);
        const contentH = Math.max(10, h - inT - inB);

        const textGap = this.scale(8);
        let artRect = { x: 0, y: 0, w: 0, h: 0 };
        let vinylRect = { x: 0, y: 0, w: 0, h: 0 };
        let textRect = {
            x: baseInL + textGap,
            y: inT,
            w: Math.max(10, fullAvailW - textGap * 2),
            h: Math.max(10, contentH)
        };

        const fitArtBox = (maxW, maxH, allowPeek) => {
            const peekMult = allowPeek ? 1.26 : 1.0;
            const effMaxW = Math.max(10, Math.floor(maxW / peekMult));
            const scale = Math.min(effMaxW / this.#coverImg.Width, maxH / this.#coverImg.Height);
            const drawW = Math.max(1, Math.floor(this.#coverImg.Width * scale));
            const drawH = Math.max(1, Math.floor(this.#coverImg.Height * scale));
            const discSz = allowPeek ? Math.max(10, Math.floor(Math.min(drawW, drawH) * 0.92)) : 0;
            const peekW  = allowPeek ? Math.floor(discSz * 0.28) : 0;
            return { drawW, drawH, discSz, peekW };
        };

        const wantVinyl = hasArt && this.config.vinylDiscPeek && effFloat !== 'stretch';

        if (hasArt) {
            if (!this.config.textEnabled) {
                if (effFloat === 'stretch') {
                    artRect = { x: inL, y: inT, w: contentW, h: contentH };
                } else {
                    const maxW = Math.max(10, contentW - pad * 2);
                    const maxH = Math.max(10, contentH - pad * 2);
                    const fit = fitArtBox(maxW, maxH, wantVinyl);
                    const totalW = fit.drawW + fit.peekW;
                    const drawX = inL + Math.floor((contentW - totalW) / 2);
                    const drawY = inT + Math.floor((contentH - fit.drawH) / 2);
                    artRect = { x: drawX, y: drawY, w: fit.drawW, h: fit.drawH };
                    if (wantVinyl) {
                        vinylRect = {
                            x: drawX + fit.drawW + fit.peekW - fit.discSz,
                            y: drawY + Math.floor((fit.drawH - fit.discSz) / 2),
                            w: fit.discSz,
                            h: fit.discSz
                        };
                    }
                }
            } else if (effFloat === 'left' || effFloat === 'right') {
                const maxW = Math.max(10, Math.floor(contentW * (useTextDock ? 0.45 : 0.65)) - pad);
                const maxH = Math.max(10, contentH - pad * 2);
                const fit = fitArtBox(maxW, maxH, wantVinyl);
                const totalW = fit.drawW + fit.peekW;
                const drawY = inT + Math.floor((contentH - fit.drawH) / 2);
                const drawX = effFloat === 'left' ? inL : Math.max(inL, w - inR - totalW);

                artRect = { x: drawX, y: drawY, w: fit.drawW, h: fit.drawH };
                if (wantVinyl) {
                    vinylRect = {
                        x: drawX + fit.drawW + fit.peekW - fit.discSz,
                        y: drawY + Math.floor((fit.drawH - fit.discSz) / 2),
                        w: fit.discSz,
                        h: fit.discSz
                    };
                }

                const colLeft  = effFloat === 'left' ? (drawX + totalW + textGap) : baseInL;
                const colRight = effFloat === 'left' ? (w - baseInR) : (drawX - textGap);
                const colW     = Math.max(20, colRight - colLeft);

                if (useTextDock) {
                    barRect = this.#mediaBar.computeRect(w, h, this.config, GdiUtils.dpiScale, ei, { x: colLeft, w: colW }, !this.config.textEnabled);
                    dockReserve = barRect.h > 0 ? (barRect.h + this.scale(3)) : 0;
                    let textTop = baseInT;
                    let textBot = h - baseInB;
                    if (this.config.mediaBarPosition === 'top') {
                        textTop += dockReserve;
                    } else if (this.config.mediaBarPosition === 'bottom') {
                        textBot -= dockReserve;
                    } else if (this.config.mediaBarPosition === 'center' && barRect.h > 0) {
                        textBot = Math.max(textTop + 10, barRect.y - this.scale(4));
                    }
                    textRect = {
                        x: colLeft + this.scale(4),
                        y: textTop,
                        w: Math.max(10, colW - this.scale(8)),
                        h: Math.max(10, textBot - textTop)
                    };
                } else {
                    textRect = {
                        x: colLeft,
                        y: inT,
                        w: Math.max(10, colW - this.scale(4)),
                        h: Math.max(10, contentH)
                    };
                }
            } else if (effFloat === 'top' || effFloat === 'bottom') {
                const minTextH = Math.min(Math.floor(contentH * 0.50), Math.max(this.scale(52), Math.floor(contentH * 0.40)));
                const artRatio = this.config.extraInfoEnabled ? 0.56 : 0.64;
                const maxH = Math.max(10, Math.min(Math.floor(contentH * artRatio), contentH - minTextH) - pad);
                const maxW = Math.max(10, contentW - pad * 2);
                const fit = fitArtBox(maxW, maxH, wantVinyl);
                const totalW = fit.drawW + fit.peekW;
                const drawX = inL + Math.floor((contentW - totalW) / 2);
                const drawY = effFloat === 'top' ? inT : Math.max(inT, h - inB - fit.drawH);

                artRect = { x: drawX, y: drawY, w: fit.drawW, h: fit.drawH };
                if (wantVinyl) {
                    vinylRect = {
                        x: drawX + fit.drawW + fit.peekW - fit.discSz,
                        y: drawY + Math.floor((fit.drawH - fit.discSz) / 2),
                        w: fit.discSz,
                        h: fit.discSz
                    };
                }
                const tY = effFloat === 'top' ? (drawY + fit.drawH + this.scale(4)) : inT;
                const tH = effFloat === 'top' ? Math.max(10, h - inB - tY) : Math.max(10, drawY - this.scale(4) - tY);
                textRect = {
                    x: baseInL + textGap,
                    y: tY,
                    w: Math.max(10, fullAvailW - textGap * 2),
                    h: tH
                };
            } else if (effFloat === 'stretch') {
                artRect = { x: inL, y: inT, w: contentW, h: contentH };
            }
        } else if (useTextDock) {
            this.#mediaBar.computeRect(w, h, this.config, GdiUtils.dpiScale, ei, null, allowFullFill);
        }

        if (artRect.w > 0 && this.config.showGlow && this.config.opGlow > 0 && !this.config.overlayAllOff) {
            this.#backdrop.checkGlow(true, this.config.opGlow, false);
        } else {
            this.#backdrop.checkGlow(false, 0, true);
        }

        this.#layout.artRect = artRect;
        this.#layout.vinylRect = vinylRect;
        this.#textBlockX = textRect.x;
        this.#textBlockY = textRect.y;
        this.#textBlockW = textRect.w;
        this.#textBlockH = textRect.h;

        this.#syncVinylTimer();

        if (!this.#idleClockActive) {
            this.#bakeTypographyPlate(gr);
        }
        this.#dirtyFlags &= ~PanelArtController.DIRTY.LAYOUT;
    }

    #truncateTextToFit(gr, text, font, maxW) {
        if (!text || maxW <= 0) return '';
        if (GdiUtils.measureTextWidth(gr, text, font, maxW + 1) <= maxW) return text;

        let low = 0;
        let high = text.length;
        let best = '';

        while (low <= high) {
            const mid = (low + high) >>> 1;
            const sub = text.substring(0, mid) + '\u2026';
            if (GdiUtils.measureTextWidth(gr, sub, font, maxW + 1) <= maxW) {
                best = sub;
                low = mid + 1;
            } else {
                high = mid - 1;
            }
        }
        return best || '\u2026';
    }

    #createMarqueeLineStrip(text, font, col, shadowCol, relX, relY, clipW, lineH, isHero) {
        const NO_WRAP = 0x00001000 | 0x00000004 | 0x00004000;
        const padBox = Math.max(4, this.scale(4));
        const gapW = this.scale(38);
        let bmp = null, g = null, rawBmp = null, failed = false;

        try {
            const probe = gdi.CreateImage(8, 8);
            if (!probe) return null;
            let textW = 0;
            const pg = probe.GetGraphics();
            if (pg) {
                try { textW = GdiUtils.measureTextWidth(pg, text, font, 4096); } finally { probe.ReleaseGraphics(pg); }
            }
            probe.Dispose();
            if (textW <= clipW) return null;

            const cycleW = textW + gapW;
            const totalW = cycleW + clipW + padBox;
            const h = Math.max(8, lineH + padBox);
            bmp = gdi.CreateImage(totalW, h);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) return null;
            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain marquee graphics');

            g.SetTextRenderingHint(4);
            try {
                const shOff = Math.max(1, this.scale(2));
                for (const ox of [0, cycleW]) {
                    if (this.config.textShadowEnabled && shadowCol) {
                        g.DrawString(text, font, shadowCol, ox + shOff, shOff, textW + padBox, h, NO_WRAP);
                    }
                    CrtOverlayEngine.drawText(g, text, font, col, ox, 0, textW + padBox, h, this.config, isHero, NO_WRAP);
                }
            } finally {
                try { g.SetTextRenderingHint(0); } catch {}
            }
            bmp.ReleaseGraphics(g);
            g = null;

            if (typeof bmp.CreateRawBitmap === 'function') {
                try { rawBmp = bmp.CreateRawBitmap(); } catch { rawBmp = null; }
            }

            return { bmp, rawBmp, relX, relY, clipW, h, cycleW, offset: 0, waitTicks: 45 };
        } catch {
            failed = true;
        } finally {
            if (g && bmp) { try { bmp.ReleaseGraphics(g); } catch { failed = true; } g = null; }
            if (failed && bmp) { try { bmp.Dispose(); } catch {} }
        }
        return null;
    }

    #bakeTypographyPlate(gr) {
        if (!this.config.textEnabled || this.#idleClockActive) {
            this.#disposeTextBlock();
            this.#dirtyFlags &= ~PanelArtController.DIRTY.TEXT;
            return;
        }

        const rw = this.#textBlockW;
        const rh = this.#textBlockH;
        if (!gr || rw <= 20 || rh <= 20) {
            this.#disposeTextBlock();
            this.#dirtyFlags &= ~PanelArtController.DIRTY.TEXT;
            return;
        }

        const NO_WRAP   = 0x00001000 | 0x00000004 | 0x00004000;
        const padBox    = Math.max(4, this.scale(4));
        const mode      = GdiUtils.clamp(this.config.textDisplayMode | 0, 0, PanelArtController.TEXT_MODES.length - 1);
        const hasPlate  = (mode === 1 || mode === 3);
        const padX      = hasPlate ? Math.max(8, this.scale(12)) : 0;
        const padY      = hasPlate ? Math.max(6, this.scale(9))  : 0;
        const availW    = Math.max(10, rw - padX * 2);
        const availH    = Math.max(10, rh - padY * 2);
        const syncCol   = this.#resolveThemeColor();
        const crtPal    = CrtOverlayEngine.getPhosphor(this.config);
        const isLightUi = Boolean(!crtPal && this.config.bgUseUIColor && typeof window.IsDark === 'boolean' && !window.IsDark);

        const failKey = `${mode}|${rw}x${rh}|${this.#trackInfo.title}|${this.#trackInfo.artist}|${this.#trackInfo.album}|${this.#trackInfo.trackLine}|${this.#trackInfo.extra}|${this.#trackInfo.specs}|${this.#trackInfo.custom1}|${this.#trackInfo.custom2}|${this.#trackInfo.custom3}|${syncCol}|${crtPal ? crtPal.text : 0}|${isLightUi ? 1 : 0}|${this.config.crtMode ? 1 : 0}|${this.config.crtGlow ? this.config.crtGlowLevel : 0}|${this.config.titleFontName}:${this.config.titleFontSize}|${this.config.artistFontName}:${this.config.artistFontSize}|${this.config.extraFontName}:${this.config.extraFontSize}|${this.config.layoutAlignH}:${this.config.layoutAlignV}|${this.config.textShadowEnabled ? 1 : 0}|${this.config.extraInfoEnabled ? 1 : 0}|${this.config.showCodecSpecs ? 1 : 0}|${this.config.marqueeEnabled ? 1 : 0}|${this.config.customTfEnabled ? 1 : 0}`;
        if (this.#textFailedKey === failKey) {
            this.#dirtyFlags &= ~PanelArtController.DIRTY.TEXT;
            return;
        }

        this.#disposeTextBlock();

        // =========================================================================
        // MODE 4: RACK DISPLAY (NO PLATE, UNIFIED COLOR READOUT)
        // =========================================================================
        if (mode === 4) {
            const isStopped = !this.#trackInfo.artist && !this.#trackInfo.album && !this.#trackInfo.trackLine;
            const isLiveStream = Boolean(fb.IsPlaying && fb.PlaybackLength <= 0);
            const targetSize = this.scale(this.config.titleFontSize);
            const lineGap = Math.max(2, this.scale(4));
            const hasSpecs = Boolean(!isStopped && this.config.showCodecSpecs && this.#trackInfo.specs);
            const lineCount = isStopped ? 1 : (hasSpecs ? 4 : 3);

            let bmp = null, g = null, failed = false;
            try {
                bmp = gdi.CreateImage(rw, rh);
                if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create typography bitmap');
                g = bmp.GetGraphics();
                if (!g) throw new Error('Unable to obtain typography graphics');

                g.SetTextRenderingHint(4);
                try {
                    let useSize = targetSize;
                    let font = this.#fonts.get(this.config.titleFontName, useSize, 1);
                    const minSize = this.scale(10);
                    const probeH = (f) => ((f && Number.isFinite(f.Height) && f.Height > 0) ? f.Height : useSize) * lineCount + lineGap * Math.max(0, lineCount - 1);
                    if (probeH(font) > availH && useSize > minSize) {
                        const ratio = availH / Math.max(1, probeH(font));
                        useSize = Math.max(minSize, Math.floor(useSize * ratio));
                        font = this.#fonts.get(this.config.titleFontName, useSize, 1);
                    }

                    const rawLines = [];
                    if (isStopped) {
                        rawLines.push({ raw: this.#trackInfo.title || 'No track playing', f: font, isSpec: false });
                    } else if (this.config.customTfEnabled) {
                        if (this.#trackInfo.custom1) rawLines.push({ raw: this.#trackInfo.custom1, f: font, isSpec: false });
                        if (this.#trackInfo.custom2) rawLines.push({ raw: this.#trackInfo.custom2, f: font, isSpec: false });
                        if (this.#trackInfo.custom3) rawLines.push({ raw: this.#trackInfo.custom3, f: font, isSpec: false });
                        if (!rawLines.length) rawLines.push({ raw: this.#trackInfo.title || 'Playing', f: font, isSpec: false });
                    } else {
                        rawLines.push({ raw: this.#trackInfo.artist || 'Unknown Artist', f: font, isSpec: false });
                        rawLines.push({ raw: this.#trackInfo.album || (isLiveStream ? 'LIVE STREAM' : 'Unknown Album'), f: font, isSpec: false });
                        rawLines.push({ raw: this.#trackInfo.trackLine || this.#trackInfo.title || 'Playing', f: font, isSpec: false });
                    }

                    if (hasSpecs) {
                        const specSz = Math.max(this.scale(9), Math.round(useSize * 0.62));
                        const fSpec = this.#fonts.get(this.config.extraFontName, specSz, 0);
                        rawLines.push({ raw: this.#trackInfo.specs, f: fSpec || font, isSpec: true });
                    }

                    const lines = rawLines.map(item => {
                        const textW = GdiUtils.measureTextWidth(g, item.raw, item.f, availW + 1);
                        const overflows = this.config.marqueeEnabled && textW > availW;
                        const text = overflows ? item.raw : this.#truncateTextToFit(g, item.raw, item.f, availW);
                        const m = g.MeasureString(overflows ? 'M' : text, item.f, 0, 0, 10000, 10000);
                        return { text, m, f: item.f, overflows, isSpec: item.isSpec };
                    });

                    const totalH = lines.reduce((acc, item) => acc + item.m.Height, 0) + lineGap * Math.max(0, lines.length - 1);

                    let startY = padY;
                    if (this.config.layoutAlignV === 0)      startY += Math.max(0, Math.floor((availH - totalH) / 2));
                    else if (this.config.layoutAlignV === 1) startY += Math.max(0, availH - totalH - this.scale(2));
                    else                                     startY += this.scale(2);
                    if (startY + totalH > rh - padY) startY = Math.max(padY, rh - padY - totalH);

                    let curY = startY;
                    for (const item of lines) {
                        const lineCol = item.isSpec ? GdiUtils.setAlpha(syncCol, 195) : syncCol;
                        if (item.overflows) {
                            const strip = this.#createMarqueeLineStrip(item.text, item.f, lineCol, 0, padX, curY, availW, item.m.Height, !item.isSpec);
                            if (strip) {
                                this.#marqueeLines.push(strip);
                            } else {
                                const fallback = this.#truncateTextToFit(g, item.text, item.f, availW);
                                const fm = g.MeasureString(fallback, item.f, 0, 0, 10000, 10000);
                                CrtOverlayEngine.drawText(g, fallback, item.f, lineCol, padX, curY, Math.min(availW, fm.Width + padBox), fm.Height + padBox, this.config, !item.isSpec, NO_WRAP);
                            }
                        } else {
                            const alignX = (this.config.layoutAlignH === 1)
                                ? Math.max(0, Math.floor((rw - item.m.Width) / 2))
                                : (this.config.layoutAlignH === 2 ? Math.max(0, rw - item.m.Width - padBox) : 0);
                            const drawW = Math.min(rw - alignX, item.m.Width + padBox);
                            CrtOverlayEngine.drawText(g, item.text, item.f, lineCol, alignX, curY, drawW, item.m.Height + padBox, this.config, !item.isSpec, NO_WRAP);
                        }
                        curY += item.m.Height + lineGap;
                    }
                } finally {
                    try { g.SetTextRenderingHint(0); } catch {}
                }
            } catch {
                failed = true;
            } finally {
                if (g && bmp) { try { bmp.ReleaseGraphics(g); } catch { failed = true; } g = null; }
            }

            if (!failed && bmp) {
                this.#textBlockBmp = bmp;
                this.#textFailedKey = '';
                if (typeof bmp.CreateRawBitmap === 'function') {
                    try { this.#textBlockRawBmp = bmp.CreateRawBitmap(); } catch { this.#textBlockRawBmp = null; }
                }
                this.#syncMarqueeTimer();
            } else {
                this.#stopMarquee(true);
                if (bmp) { try { bmp.Dispose(); } catch {} }
                this.#textFailedKey = failKey;
            }
            this.#dirtyFlags &= ~PanelArtController.DIRTY.TEXT;
            return;
        }

        // =========================================================================
        // STANDARD / PLATED MODES (0 - 3) — HYBRID FITSIZE + MARQUEE + CODEC SPECS
        // =========================================================================
        const rawTitle  = (this.config.customTfEnabled && this.#trackInfo.custom1) ? this.#trackInfo.custom1 : (this.#trackInfo.title || 'Playing');
        const rawArtist = this.config.customTfEnabled ? this.#trackInfo.custom2 : this.#trackInfo.artist;
        const rawExtra  = this.config.customTfEnabled ? this.#trackInfo.custom3 : this.#trackInfo.extra;
        const rawSpecs  = (this.config.showCodecSpecs && this.#trackInfo.specs) ? this.#trackInfo.specs : '';

        const hasArtist = Boolean(rawArtist && rawArtist.trim());
        const showExtra = Boolean(this.config.extraInfoEnabled && rawExtra && rawExtra.trim()) &&
                          (availH >= this.scale(62) || !hasArtist);
        const showSpecs = Boolean(rawSpecs && availH >= this.scale(72));

        const tight = availH < this.scale(96);
        let titleBudgetH, artistBudgetH, extraBudgetH, specsBudgetH = showSpecs ? Math.floor(availH * 0.16) : 0;
        const mainBudgetH = availH - specsBudgetH;
        if (hasArtist && showExtra) {
            titleBudgetH  = Math.floor(mainBudgetH * 0.44);
            artistBudgetH = Math.floor(mainBudgetH * 0.32);
            extraBudgetH  = Math.floor(mainBudgetH * 0.22);
        } else if (hasArtist || showExtra) {
            titleBudgetH  = Math.floor(mainBudgetH * 0.56);
            artistBudgetH = Math.floor(mainBudgetH * 0.38);
            extraBudgetH  = Math.floor(mainBudgetH * 0.38);
        } else {
            titleBudgetH  = Math.floor(mainBudgetH * 0.88);
            artistBudgetH = 0;
            extraBudgetH  = 0;
        }

        let titleCol, artistCol, extraCol, specsCol, shadowCol;
        if (mode === 1) {
            titleCol  = syncCol;
            artistCol = GdiUtils.blendWithWhite(syncCol, 0.55);
            extraCol  = GdiUtils.setAlpha(syncCol, 200);
            specsCol  = GdiUtils.setAlpha(syncCol, 175);
            shadowCol = GdiUtils.RGBA(0, 0, 0, 210);
        } else if (mode === 2) {
            titleCol  = syncCol;
            artistCol = GdiUtils.blendWithWhite(syncCol, 0.45);
            extraCol  = GdiUtils.setAlpha(syncCol, 190);
            specsCol  = GdiUtils.setAlpha(syncCol, 170);
            shadowCol = GdiUtils.RGBA(0, 0, 0, 190);
        } else if (mode === 3) {
            titleCol  = GdiUtils.RGB(240, 235, 220);
            artistCol = GdiUtils.RGB(200, 195, 180);
            extraCol  = GdiUtils.RGB(145, 140, 130);
            specsCol  = GdiUtils.RGB(170, 165, 152);
            shadowCol = GdiUtils.RGBA(0, 0, 0, 180);
        } else {
            titleCol  = crtPal ? crtPal.playingText : (isLightUi ? GdiUtils.RGB(20, 22, 26)    : GdiUtils.RGB(255, 255, 255));
            artistCol = crtPal ? crtPal.text        : (isLightUi ? GdiUtils.RGB(65, 68, 76)    : GdiUtils.RGB(200, 200, 200));
            extraCol  = crtPal ? crtPal.dim         : (isLightUi ? GdiUtils.RGB(100, 104, 114) : GdiUtils.RGB(170, 170, 170));
            specsCol  = GdiUtils.setAlpha(extraCol, 190);
            shadowCol = isLightUi ? GdiUtils.RGBA(0, 0, 0, 35) : GdiUtils.RGBA(0, 0, 0, 160);
        }

        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(rw, rh);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create text plate');
            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain text plate graphics');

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
            try {
                // When marquee is enabled, fit vertically (keep width spacious) so overflowing lines scroll cleanly
                const fitW = this.config.marqueeEnabled ? Math.max(availW, this.scale(1600)) : availW;
                let titleFitSize  = this.#fonts.fitSize(g, rawTitle, this.config.titleFontName, 1, fitW, titleBudgetH, this.scale(this.config.titleFontSize), this.scale(11));
                let artistFitSize = hasArtist ? this.#fonts.fitSize(g, rawArtist, this.config.artistFontName, 0, fitW, artistBudgetH, this.scale(this.config.artistFontSize), this.scale(9)) : 0;
                let extraFitSize  = showExtra ? this.#fonts.fitSize(g, rawExtra, this.config.extraFontName, 0, fitW, extraBudgetH, this.scale(this.config.extraFontSize), this.scale(8)) : 0;
                let specsFitSize  = showSpecs ? this.#fonts.fitSize(g, rawSpecs, this.config.extraFontName, 0, availW, specsBudgetH, Math.max(this.scale(9), Math.round(this.scale(this.config.extraFontSize) * 0.72)), this.scale(7)) : 0;

                let fTitle  = this.#fonts.get(this.config.titleFontName, titleFitSize, 1);
                let fArtist = hasArtist ? this.#fonts.get(this.config.artistFontName, artistFitSize, 0) : null;
                let fExtra  = showExtra ? this.#fonts.get(this.config.extraFontName, extraFitSize, 0) : null;
                let fSpecs  = showSpecs ? this.#fonts.get(this.config.extraFontName, specsFitSize, 0) : null;

                const mDim = (text, font) => font
                    ? { w: GdiUtils.measureTextWidth(g, text, font, availW), h: Math.max(8, Math.ceil((font.Height || 12) * (tight ? 0.88 : 0.94))) }
                    : { w: 0, h: 0 };

                let mTitle  = mDim(rawTitle, fTitle);
                let mArtist = hasArtist ? mDim(rawArtist, fArtist) : { w: 0, h: 0 };
                let mExtra  = showExtra ? mDim(rawExtra, fExtra)   : { w: 0, h: 0 };
                let mSpecs  = showSpecs ? mDim(rawSpecs, fSpecs)   : { w: 0, h: 0 };

                const gap1 = hasArtist ? this.scale(tight ? 2 : 4) : 0;
                const gap2 = showExtra ? this.scale(tight ? 2 : 4) : 0;
                const gap3 = showSpecs ? this.scale(tight ? 2 : 4) : 0;
                let totalH = mTitle.h + gap1 + mArtist.h + gap2 + mExtra.h + gap3 + mSpecs.h;

                const maxAllowedH = availH - this.scale(2);
                if (totalH > maxAllowedH && totalH > 0) {
                    const scaleDown = Math.max(0.55, maxAllowedH / totalH);
                    titleFitSize  = Math.max(this.scale(10), Math.floor(titleFitSize * scaleDown));
                    if (hasArtist) artistFitSize = Math.max(this.scale(9), Math.floor(artistFitSize * scaleDown));
                    if (showExtra) extraFitSize  = Math.max(this.scale(8), Math.floor(extraFitSize * scaleDown));
                    if (showSpecs) specsFitSize  = Math.max(this.scale(7), Math.floor(specsFitSize * scaleDown));

                    fTitle  = this.#fonts.get(this.config.titleFontName, titleFitSize, 1);
                    fArtist = hasArtist ? this.#fonts.get(this.config.artistFontName, artistFitSize, 0) : null;
                    fExtra  = showExtra ? this.#fonts.get(this.config.extraFontName, extraFitSize, 0) : null;
                    fSpecs  = showSpecs ? this.#fonts.get(this.config.extraFontName, specsFitSize, 0) : null;

                    mTitle  = mDim(rawTitle, fTitle);
                    mArtist = hasArtist ? mDim(rawArtist, fArtist) : { w: 0, h: 0 };
                    mExtra  = showExtra ? mDim(rawExtra, fExtra)   : { w: 0, h: 0 };
                    mSpecs  = showSpecs ? mDim(rawSpecs, fSpecs)   : { w: 0, h: 0 };
                    totalH  = mTitle.h + gap1 + mArtist.h + gap2 + mExtra.h + gap3 + mSpecs.h;
                }

                let startRelY = padY;
                if (this.config.layoutAlignV === 0)      startRelY += Math.max(0, Math.floor((availH - totalH) / 2));
                else if (this.config.layoutAlignV === 1) startRelY += Math.max(0, availH - totalH - this.scale(2));
                else                                     startRelY += this.scale(1);

                if (startRelY + totalH > rh - padY) startRelY = Math.max(padY, rh - padY - totalH);

                const getAlignedRelX = (wVal) => {
                    if (this.config.layoutAlignH === 1) return padX + Math.max(0, Math.floor((availW - Math.min(availW, wVal)) / 2));
                    if (this.config.layoutAlignH === 2) return padX + Math.max(0, availW - Math.min(availW, wVal) - 2);
                    return padX;
                };

                const shOff = Math.max(1, this.scale(2));
                let curY = startRelY;

                const drawLineOrMarquee = (rawStr, font, col, mDimVal, curLineY, isHero) => {
                    const textW = GdiUtils.measureTextWidth(g, rawStr, font, availW + 1);
                    if (this.config.marqueeEnabled && textW > availW) {
                        const strip = this.#createMarqueeLineStrip(rawStr, font, col, shadowCol, padX, curLineY, availW, Math.ceil(font.Height || mDimVal.h), isHero);
                        if (strip) {
                            this.#marqueeLines.push(strip);
                            return;
                        }
                    }
                    const trunc = this.#truncateTextToFit(g, rawStr, font, availW);
                    const tw = GdiUtils.measureTextWidth(g, trunc, font, availW);
                    const rx = getAlignedRelX(tw);
                    const drawW = Math.min(rw - rx, tw + padBox);
                    const drawH = Math.ceil(font.Height || mDimVal.h) + 2;
                    if (this.config.textShadowEnabled) {
                        g.DrawString(trunc, font, shadowCol, rx + shOff, curLineY + shOff, drawW, drawH, NO_WRAP);
                    }
                    CrtOverlayEngine.drawText(g, trunc, font, col, rx, curLineY, drawW, drawH, this.config, isHero, NO_WRAP);
                };

                if (rawTitle && fTitle) {
                    drawLineOrMarquee(rawTitle, fTitle, titleCol, mTitle, curY, true);
                    curY += mTitle.h + gap1;
                }
                if (hasArtist && fArtist) {
                    drawLineOrMarquee(rawArtist, fArtist, artistCol, mArtist, curY, false);
                    curY += mArtist.h + gap2;
                }
                if (showExtra && fExtra) {
                    drawLineOrMarquee(rawExtra, fExtra, extraCol, mExtra, curY, false);
                    curY += mExtra.h + gap3;
                }
                if (showSpecs && fSpecs) {
                    const truncSpecs = this.#truncateTextToFit(g, rawSpecs, fSpecs, availW);
                    const sw = GdiUtils.measureTextWidth(g, truncSpecs, fSpecs, availW);
                    const rx = getAlignedRelX(sw);
                    const drawW = Math.min(rw - rx, sw + padBox);
                    const drawH = Math.max(Math.ceil(fSpecs.Height || mSpecs.h) + 2, rh - curY);
                    if (this.config.textShadowEnabled) {
                        g.DrawString(truncSpecs, fSpecs, shadowCol, rx + shOff, curY + shOff, drawW, drawH, NO_WRAP);
                    }
                    g.DrawString(truncSpecs, fSpecs, specsCol, rx, curY, drawW, drawH, NO_WRAP);
                }
            } finally {
                try { g.SetTextRenderingHint(0); } catch {}
            }
        } catch {
            failed = true;
        } finally {
            if (g && bmp) { try { bmp.ReleaseGraphics(g); } catch { failed = true; } g = null; }
        }

        if (!failed && bmp) {
            this.#textBlockBmp = bmp;
            this.#textFailedKey = '';
            if (typeof bmp.CreateRawBitmap === 'function') {
                try { this.#textBlockRawBmp = bmp.CreateRawBitmap(); } catch { this.#textBlockRawBmp = null; }
            }
            this.#syncMarqueeTimer();
        } else {
            this.#stopMarquee(true);
            if (bmp) { try { bmp.Dispose(); } catch {} }
            this.#textFailedKey = failKey;
        }
        this.#dirtyFlags &= ~PanelArtController.DIRTY.TEXT;
    }

    #getSliderMeta(target) {
        switch (target) {
            case 'Reflection':     return { key: 'opReflection',    label: 'Reflection',          min: 0, max: 255, unit: '',   step: 5,  group: 'overlay' };
            case 'Glow':           return { key: 'opGlow',          label: 'Glow',                min: 0, max: 255, unit: '',   step: 5,  group: 'layout' };
            case 'Scanlines':      return { key: 'opScanlines',     label: 'Scanlines',           min: 0, max: 255, unit: '',   step: 5,  group: 'overlay' };
            case 'Phosphor':       return { key: 'opPhosphor',      label: 'Phosphor',            min: 0, max: 255, unit: '',   step: 5,  group: 'overlay' };
            case 'Padding':        return { key: 'albumArtPadding', label: 'Art Padding',         min: 0, max: 100, unit: 'px', step: 1,  group: 'layout' };
            case 'BorderSize':     return { key: 'borderSize',      label: 'Border Size',         min: 0, max: 50,  unit: 'px', step: 1,  group: 'border' };
            case 'PadLeft':        return { key: 'padLeft',         label: 'Left Padding',        min: 0, max: 100, unit: 'px', step: 1,  group: 'layout' };
            case 'PadRight':       return { key: 'padRight',        label: 'Right Padding',       min: 0, max: 100, unit: 'px', step: 1,  group: 'layout' };
            case 'PadTop':         return { key: 'padTop',          label: 'Top Padding',         min: 0, max: 100, unit: 'px', step: 1,  group: 'layout' };
            case 'PadBottom':      return { key: 'padBottom',       label: 'Bottom Padding',      min: 0, max: 100, unit: 'px', step: 1,  group: 'layout' };
            case 'CrtBezelSize':   return { key: 'crtBezelSize',    label: 'CRT Bezel Size',      min: 4, max: 40,  unit: 'px', step: 1,  group: 'crtLayout' };
            case 'CrtCurvature':   return { key: 'crtCurvature',    label: 'CRT Curvature',       min: 0, max: 100, unit: '%',  step: 5,  group: 'crt' };
            case 'CrtGlowLevel':   return { key: 'crtGlowLevel',    label: 'Phosphor Bloom',      min: 0, max: 100, unit: '%',  step: 5,  group: 'crtGlow' };
            case 'ProcBezelSize':  return { key: 'procBezelSize',   label: 'Bezel Thickness',     min: 4, max: 40,  unit: 'px', step: 1,  group: 'proc' };
            case 'BezelSliceSize': return { key: 'bezelSliceSize',  label: '9-Slice Corner Size', min: 4, max: 300, unit: 'px', step: 2,  group: 'frame' };
            case 'BlurRadius':     return { key: 'blurRadius',      label: 'Blur Radius',         min: 0, max: 254, unit: '',   step: 10, group: 'bg' };
            case 'Darken':         return { key: 'darkenValue',     label: 'Darken Backdrop',     min: 0, max: 50,  unit: '%',  step: 5,  group: 'bg' };
            default:               return null;
        }
    }

    #getBottomOverlayOffset() {
        if (this.config.mediaBarPosition !== 'bottom') return 0;
        if (!this.#mediaBar.isVisible(this.config)) return 0;
        const br = this.#mediaBar.rect;
        return br.h > 0 ? (br.h + this.scale(10)) : 0;
    }

    #drawSliderHud(gr, w, h) {
        const meta = this.#getSliderMeta(this.#sliderTarget);
        if (!meta || w <= 0 || h <= 0) return;

        const padX = this.scale(8);
        const pad4 = this.scale(4);
        const maxBarW = Math.max(10, w - padX * 2);
        const barW = Math.min(maxBarW, Math.min(this.scale(220), Math.max(this.scale(40), Math.round(w * 0.6))));
        const barH = Math.max(3, this.scale(6));
        const bx = Math.max(0, Math.floor((w - barW) / 2));
        const font = this.#fonts.get('Segoe UI', Math.max(9, this.scale(12)), 0);
        const val = this.config[meta.key];
        const label = `${meta.label}: ${val}${meta.unit}`;
        const lH = font ? Math.max(14, Math.ceil(font.Height)) : this.scale(18);
        const lW = font ? Math.min(maxBarW, GdiUtils.measureTextWidth(gr, label, font, barW) + 4) : barW;
        const by = Math.max(0, Math.min(h - barH - this.scale(2), Math.max(lH + pad4, h - Math.max(16, this.scale(24)) - this.#getBottomOverlayOffset())));
        const ratio = meta.max > meta.min ? GdiUtils.clamp((val - meta.min) / (meta.max - meta.min), 0, 1) : 0;

        const pillW = Math.min(w, Math.max(barW, lW) + padX * 2);
        const pillX = Math.max(0, Math.floor((w - pillW) / 2));
        const pillY = Math.max(0, by - lH - pad4);
        const pillH = Math.min(h - pillY, lH + barH + this.scale(8));

        gr.FillSolidRect(pillX, pillY, pillW, pillH, GdiUtils.RGBA(0, 0, 0, 185));
        gr.FillSolidRect(bx, by, barW, barH, GdiUtils.RGBA(255, 255, 255, 60));
        gr.FillSolidRect(bx, by, Math.floor(barW * ratio), barH, GdiUtils.RGBA(255, 255, 255, 180));
        if (font) {
            gr.SetTextRenderingHint(4);
            try {
                gr.DrawString(label, font, GdiUtils.RGBA(255, 255, 255, 230), Math.max(0, Math.floor((w - lW) / 2)), Math.max(0, by - lH - this.scale(2)), lW, lH);
            } finally {
                try { gr.SetTextRenderingHint(0); } catch {}
            }
        }
    }

    #drawToast(gr, w, h) {
        if (w <= 0 || h <= 0) return;
        const font = this.#fonts.get('Segoe UI Semibold', Math.max(8, this.scale(11)), 0);
        if (!font) return;
        const text = this.#notifyText;
        const measuredW = GdiUtils.measureTextWidth(gr, text, font, this.scale(130));
        const boxH = Math.min(h, Math.max(20, this.scale(24)));
        const maxW = Math.max(10, w - this.scale(20));
        const boxW = Math.min(maxW, Math.max(this.scale(130), measuredW + this.scale(24)));
        const bx = Math.max(0, Math.floor((w - boxW) / 2));
        const by = Math.max(0, h - Math.max(boxH, this.scale(32)) - this.#getBottomOverlayOffset());
        gr.FillSolidRect(bx, by, boxW, boxH, GdiUtils.RGBA(0, 0, 0, 190));
        gr.SetTextRenderingHint(4);
        try {
            gr.DrawString(text, font, GdiUtils.RGBA(255, 255, 255, 240), bx, by, boxW, boxH, 0x11000000);
        } finally {
            try { gr.SetTextRenderingHint(0); } catch {}
        }
    }

    setSliderValue(target, val) {
        if (!this.isLive()) return;
        const meta = this.#getSliderMeta(target);
        if (!meta) return;
        this.config[meta.key] = GdiUtils.clamp(Math.round(val), meta.min, meta.max);

        switch (meta.group) {
            case 'overlay':   this.#backdrop.invalidateOverlay(); this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY; break;
            case 'layout':    this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT; break;
            case 'bg':
                this.#saveTextModeConfig(this.config.textDisplayMode);
                this.#backdrop.invalidateCache();
                this.#dirtyFlags |= PanelArtController.DIRTY.BACKGROUND;
                break;
            case 'border':
                this.#crtEngine.invalidate();
                this.#procBezel.invalidate();
                this.#backdrop.invalidateFrame();
                this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.FRAME);
                break;
            case 'frame':
                this.#backdrop.invalidateFrame();
                this.#dirtyFlags |= PanelArtController.DIRTY.FRAME;
                break;
            case 'crtLayout':
                this.#crtEngine.invalidate();
                this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                break;
            case 'crt':
                this.#crtEngine.invalidate();
                break;
            case 'crtGlow':
                this.#crtEngine.invalidate();
                this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                break;
            case 'proc':
                this.#procBezel.invalidate();
                this.#crtEngine.invalidate();
                this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                break;
        }
        this.requestSave();
        this.requestRepaint();
    }

    setSliderTarget(target) {
        if (this.#sliderTarget === target) return;
        this.#sliderTarget = target;
        this.requestRepaint();
    }

    openPictureViewer() {
        const activePath = (this.config.imageMode || this.config.slideMode) ? this.#currentModeImgPath : this.#currentCoverPath;
        if (!activePath || !utils.IsFile(activePath)) return;
        try {
            if (typeof fb.ShowPictureViewer === 'function') {
                fb.ShowPictureViewer(activePath);
            }
        } catch {}
    }

    openContainingFolder() {
        const h = this.#getSafeHandle(null);
        if (!h?.Path) return;
        try {
            if (typeof fb.RunContextCommandWithMetadb === 'function') {
                fb.RunContextCommandWithMetadb('Open Containing Folder', h, 8);
                return;
            }
        } catch {}
        try {
            const dir = GdiUtils.dirname(h.Path);
            if (dir && typeof utils.Run === 'function') {
                utils.Run('explorer.exe', `"${dir}"`);
            }
        } catch {}
    }

    executeDblClickAction() {
        switch (this.config.dblClickAction) {
            case 'none':
                return;
            case 'pictureViewer':
                this.openPictureViewer();
                return;
            case 'openFolder':
                this.openContainingFolder();
                return;
            case 'imageMode':
            default:
                if (this.config.slideMode) this.stopSlideMode();
                else if (this.config.imageMode) this.stopImageMode();
                else this.startImageMode(true);
        }
    }

    copyTrackInfoToClipboard(includeSpecs = false) {
        const h = this.#getSafeHandle(null);
        if (!h?.Path) return;
        const lines = [];
        if (this.#trackInfo.artist && this.#trackInfo.title) {
            lines.push(`${this.#trackInfo.artist} \u2013 ${this.#trackInfo.title}`);
        } else if (this.#trackInfo.title) {
            lines.push(this.#trackInfo.title);
        }
        if (this.#trackInfo.album) lines.push(`Album: ${this.#trackInfo.album}`);
        if (includeSpecs) {
            const sp = this.#trackInfo.specs || this.#formatCodecSpecs(h);
            if (sp) lines.push(sp);
        }
        if (lines.length && GdiUtils.setClipboard(lines.join('\r\n'))) {
            this.#showToast(includeSpecs ? 'Copied Info + Specs' : 'Copied Track Info');
        }
    }

    getPresetDisplayName(slot) {
        const custom = window.GetProperty(`PA.PresetName${slot}`, '');
        return (typeof custom === 'string' && custom.trim()) ? custom.trim() : `Preset ${slot}`;
    }

    renamePreset(slot) {
        if (slot < 1 || slot > 3) return;
        const cur = this.getPresetDisplayName(slot);
        const next = GdiUtils.prompt(`Enter display name for Preset ${slot}:`, 'Rename Preset', cur);
        if (!this.isLive() || next === null) return;
        const trimmed = next.trim();
        window.SetProperty(`PA.PresetName${slot}`, trimmed || null);
        this.#showToast(`Renamed: ${this.getPresetDisplayName(slot)}`);
    }

    exportConfigToClipboard() {
        this.#saveTextModeConfig(this.config.textDisplayMode);
        const textModes = {};
        const textModeTfs = {};
        const presetNames = {};
        for (let i = 0; i < PanelArtController.TEXT_MODES.length; i++) {
            const rawCfg = window.GetProperty(this.#textModeConfigKey(i), null);
            if (rawCfg) {
                try { textModes[i] = JSON.parse(rawCfg); } catch {}
            }
            const rawTf = window.GetProperty(this.#textModeTfKey(i), null);
            if (rawTf) {
                try { textModeTfs[i] = JSON.parse(rawTf); } catch {}
            }
        }
        for (let s = 1; s <= 3; s++) {
            const nm = window.GetProperty(`PA.PresetName${s}`, null);
            if (nm) presetNames[s] = String(nm);
        }
        const payload = {
            panelArtExport: '5.5',
            config: { ...this.config },
            textModes,
            textModeTfs,
            presetNames
        };
        if (GdiUtils.setClipboard(JSON.stringify(payload, null, 2))) {
            this.#showToast('Config Exported to Clipboard');
        }
    }

    importConfigFromClipboard() {
        const raw = GdiUtils.getClipboard();
        if (!raw || !raw.trim().startsWith('{')) {
            this.#showToast('Clipboard has no JSON config');
            return;
        }
        try {
            const parsed = JSON.parse(raw);
            if (!parsed || typeof parsed !== 'object') {
                this.#showToast('Invalid JSON config');
                return;
            }
            const cfgSource = (parsed.panelArtExport && parsed.config && typeof parsed.config === 'object')
                ? parsed.config
                : parsed;

            const prevBezelFolder = this.config.bezelFolder;
            const prevImageFolder = this.config.imageFolder;
            this.config = SettingsSchema.sanitizePreset(cfgSource, this.config);

            if (!this.config.bezelFolder || !utils.IsDirectory(this.resolveProfileFolder(this.config.bezelFolder))) {
                this.config.bezelFolder = prevBezelFolder || PanelArtController.DEFAULTS.bezelFolder;
            }
            if (!this.config.imageFolder || !utils.IsDirectory(this.resolveProfileFolder(this.config.imageFolder))) {
                this.config.imageFolder = prevImageFolder || PanelArtController.DEFAULTS.imageFolder;
            }

            if (parsed.textModes && typeof parsed.textModes === 'object') {
                for (let i = 0; i < PanelArtController.TEXT_MODES.length; i++) {
                    if (parsed.textModes[i] && typeof parsed.textModes[i] === 'object') {
                        const def = PanelArtController.getTextModeDefault(i);
                        const clean = { ...def };
                        for (const k of PanelArtController.TEXT_MODE_FIELDS) {
                            if (Object.prototype.hasOwnProperty.call(parsed.textModes[i], k)) {
                                clean[k] = SettingsSchema.coerceKey(k, parsed.textModes[i][k], def[k]);
                            }
                        }
                        window.SetProperty(this.#textModeConfigKey(i), JSON.stringify(clean));
                    }
                }
            }
            if (parsed.textModeTfs && typeof parsed.textModeTfs === 'object') {
                for (let i = 0; i < PanelArtController.TEXT_MODES.length; i++) {
                    if (parsed.textModeTfs[i] && typeof parsed.textModeTfs[i] === 'object') {
                        this.setTextModeTf(i, parsed.textModeTfs[i]);
                    }
                }
            }
            if (parsed.presetNames && typeof parsed.presetNames === 'object') {
                for (let s = 1; s <= 3; s++) {
                    if (typeof parsed.presetNames[s] === 'string') {
                        window.SetProperty(`PA.PresetName${s}`, parsed.presetNames[s].trim() || null);
                    }
                }
            }

            this.#applyTextMode(this.config.textDisplayMode, true, false);
            this.#cachedBezelImages = null;
            this.#cachedBezelFolder = null;
            this.#sliderTarget = null;
            this.#scanner.clearCaches();
            this.#slideImages = null;
            this.#crtEngine.invalidate();
            this.#procBezel.invalidate();
            this.#backdrop.clearFailureKeys();
            this.#backdrop.invalidateCache();
            this.#backdrop.invalidateOverlay();
            this.#backdrop.invalidateFrame();
            this.#dirtyFlags = PanelArtController.DIRTY.ALL;
            this.loadBezel(true);
            this.saveAll();
            this.#syncFeatureStates({ reloadArt: true });
            this.requestRepaint();
            this.#showToast('Config Imported from Clipboard');
        } catch {
            this.#showToast('Failed to parse clipboard JSON');
        }
    }

    isPointInMediaBar(x, y) {
        return this.#mediaBar.containsPoint(x, y, this.config);
    }

    isPointInArtRect(x, y) {
        const ar = this.#layout.artRect;
        return this.config.albumArtEnabled && ar.w > 0 && x >= ar.x && x < ar.x + ar.w && y >= ar.y && y < ar.y + ar.h;
    }

    repaintMediaBar() {
        if (!this.isLive() || !window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
        if (!this.#mediaBar.isVisible(this.config)) return;
        const r = this.#mediaBar.rect;
        if (r.w > 0 && r.h > 0) {
            const rx = Math.max(0, r.x);
            const ry = Math.max(0, r.y);
            const rw = Math.min(window.Width - rx, r.w);
            const rh = Math.min(window.Height - ry, r.h);
            if (rw > 0 && rh > 0) {
                window.RepaintRect(rx, ry, rw, rh);
                return;
            }
        }
        this.requestRepaint();
    }

    #syncVuTimer() {
        const shouldRun = this.isLive() &&
                          window.IsVisible && window.Width > 0 && window.Height > 0 &&
                          this.config.mediaDisplayEnabled &&
                          this.config.mediaShowVuMeter &&
                          fb.IsPlaying && !fb.IsPaused;

        if (!shouldRun) {
            if (this.#vuTimer) {
                window.ClearInterval(this.#vuTimer);
                this.#vuTimer = null;
            }
            this.#vuTimerMs = 0;
            this.#mediaBar.resetVu();
            if (!this.config.mediaShowVuMeter || !this.config.mediaDisplayEnabled) {
                this.#mediaBar.disposeVuSprites();
            }
            if (this.isLive() && window.IsVisible) this.repaintMediaBar();
            return;
        }

        const isSpec = this.config.mediaVuStyle === 'spectrum';
        const isLargeBar = this.config.mediaBarSize === 'veryLarge' || this.config.mediaBarSize === 'fill';
        const targetMs = isSpec ? (isLargeBar ? 33 : 50) : 33;

        if (this.#vuTimer && this.#vuTimerMs === targetMs) return;
        if (this.#vuTimer) {
            window.ClearInterval(this.#vuTimer);
            this.#vuTimer = null;
        }
        this.#vuTimerMs = targetMs;
        this.#vuTimer = window.SetInterval(() => {
            if (!this.isLive() || !window.IsVisible || window.Width <= 0 || window.Height <= 0 ||
                !this.config.mediaDisplayEnabled || !this.config.mediaShowVuMeter || !fb.IsPlaying || fb.IsPaused) {
                this.#syncVuTimer();
                return;
            }
            if (!this.#mediaBar.isVisible(this.config)) return;
            if (this.#mediaBar.sampleAudioChunk(this.config)) {
                this.repaintMediaBar();
            }
        }, targetMs);
    }

    onPlaybackTime() {
        if (!this.isLive() || !window.IsVisible) return;
        if (!this.config.mediaDisplayEnabled || !this.config.mediaShowProgress) return;
        if (!this.#mediaBar.isSeeking && this.#mediaBar.isVisible(this.config)) {
            this.repaintMediaBar();
        }
    }

    onPlaybackStateChanged() {
        if (!this.isLive()) return;
        this.#syncVuTimer();
        this.#syncVinylTimer();
        this.#syncIdleClock();
        if (this.#mediaBar.isVisible(this.config) || (this.config.textEnabled && this.config.textDisplayMode === 4)) {
            this.requestRepaint();
        }
    }

    onVolumeChanged() {
        if (!this.isLive() || !this.config.mediaDisplayEnabled || !this.config.mediaShowVolume) return;
        this.repaintMediaBar();
    }

    onPlaybackOrderChanged() {
        if (!this.isLive() || !this.config.mediaDisplayEnabled || !this.config.mediaShowOrderBtn) return;
        this.repaintMediaBar();
    }

    onStopAfterCurrentChanged() {
        if (!this.isLive() || !this.config.mediaDisplayEnabled || !this.config.mediaShowStopAfter) return;
        this.repaintMediaBar();
    }

    onSize() {
        if (!this.isLive()) return;
        const w = window.Width, h = window.Height;
        if (w <= 0 || h <= 0) {
            this.#wasHidden = true;
            if (this.#repaintTimer) { window.ClearTimeout(this.#repaintTimer); this.#repaintTimer = null; }
            this.#stopGlitch();
            this.#stopCrossfade();
            this.#stopVinylTimer();
            this.#stopCrtWarmup();
            this.#stopMarquee(false);
            if (this.#idleClockTickTmr) { window.ClearInterval(this.#idleClockTickTmr); this.#idleClockTickTmr = null; }
            if (this.#vuTimer) { window.ClearInterval(this.#vuTimer); this.#vuTimer = null; }
            this.#mediaBar.stopTimers();
            this.#syncSlideVisibility();
            return;
        }
        this.#syncSlideVisibility();

        const dpiChanged = GdiUtils.refreshDpi();
        if (!dpiChanged && w === this.#lastSizeW && h === this.#lastSizeH) {
            return;
        }
        this.#lastSizeW = w;
        this.#lastSizeH = h;
        if (dpiChanged) {
            this.#fonts.clear();
            this.#mediaBar.resetTooltip();
        }
        this.#crtEngine.invalidate();
        this.#procBezel.invalidate();
        this.#backdrop.invalidateCache();
        this.#backdrop.invalidateOverlay();
        this.#backdrop.invalidateFrame();
        this.#dirtyFlags = PanelArtController.DIRTY.ALL;
        this.#syncVuTimer();
        this.#syncVinylTimer();
        this.#syncIdleClock();
        this.requestRepaint();
    }

    onAlbumArtDone(handle, art_id, image, image_path) {
        let validImg = image;
        if (validImg && (validImg.Width <= 0 || validImg.Height <= 0)) {
            try { validImg.Dispose(); } catch {}
            validImg = null;
        }

        if (!this.isLive() || !this.#needsArtwork()) {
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
            if (this.#coverImg) {
                if (this.config.artCrossfadeEnabled && window.IsVisible) {
                    this.#startCrossfade(this.#coverImg, false);
                } else {
                    try { this.#coverImg.Dispose(); } catch {}
                }
            }
            this.#coverImg = validImg;
            this.#currentCoverPath = image_path || '';
            if (this.config.mediaAccentMode === 'artwork') {
                this.#mediaBar.extractArtAccent(this.#coverImg);
            }
            if (this.#currentArtKey) {
                if (this.#scanner.isImageFilePath(this.#currentCoverPath)) {
                    this.#scanner.setArtMemoryCache(this.#currentArtKey, this.#currentCoverPath);
                } else {
                    this.#scanner.setArtMemoryCache(this.#currentArtKey, { embedded: true });
                }
            }
        } else {
            this.#disposeScaledCover();
            if (this.#coverImg) { try { this.#coverImg.Dispose(); } catch {} }
            this.#coverImg = null;
            this.#currentCoverPath = '';
            this.#mediaBar.clearArtAccent();
            if (this.#currentArtKey) {
                this.#scanner.setArtMemoryCache(this.#currentArtKey, { isNone: true });
            }
        }

        this.#backdrop.invalidateCache();
        this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT | PanelArtController.DIRTY.BACKGROUND);
        this.requestRepaint();
        this.#syncVinylTimer();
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

    onMouseMove(x, y) {
        this.#lastMouseX = (x !== undefined) ? x : -1;
        this.#lastMouseY = (y !== undefined) ? y : -1;
        if (!this.isLive()) return;

        const wasSlideHidden = this.#slideWasHidden;
        this.#syncSlideVisibility();
        if (wasSlideHidden && !this.#slideWasHidden) {
            this.#dirtyFlags = PanelArtController.DIRTY.ALL;
            this.requestRepaint();
        }

        this.#mediaBar.onMouseMove(x, y, this.config, () => this.repaintMediaBar(), () => this.isLive());
    }

    onMouseLbtnDown(x, y) {
        if (!this.isLive()) return;
        if (this.#sliderTarget) {
            this.setSliderTarget(null);
            return;
        }
        this.#mediaBar.onMouseLbtnDown(x, y, this.config, () => this.repaintMediaBar());
    }

    onMouseLbtnUp(x, y) {
        if (!this.isLive()) return;
        if (this.#mediaBar.onMouseLbtnUp(x, y, this.config, () => this.requestSave(), () => this.repaintMediaBar(), () => this.isLive())) {
            return;
        }
        this.setSliderTarget(null);
    }

    onMouseLeave() {
        this.#lastMouseX = -1;
        this.#lastMouseY = -1;
        if (!this.isLive()) return;
        window.SetCursor(32512);
        this.#mediaBar.hideNow(this.config, () => this.repaintMediaBar(), () => this.isLive());
    }

    onMouseWheel(step) {
        if (!this.isLive()) return false;
        if (!Number.isFinite(step) || step === 0) return false;

        // 1. Active slider HUD takes top priority
        if (this.#sliderTarget) {
            const meta = this.#getSliderMeta(this.#sliderTarget);
            if (!meta) return false;
            const inc = (meta.step === 1 && utils.IsKeyPressed(0x10)) ? 5 : meta.step;
            this.setSliderValue(this.#sliderTarget, this.config[meta.key] + (step > 0 ? inc : -inc));
            return true;
        }

        // 2. MediaDisplayBar seek / volume
        if (this.#lastMouseX >= 0 && this.#lastMouseY >= 0) {
            if (this.#mediaBar.onMouseWheel(step, this.#lastMouseX, this.#lastMouseY, this.config, () => this.repaintMediaBar())) {
                return true;
            }
        }

        // 3. Mouse wheel over track text cycles Text Mode (or Shift + Wheel cycles LCD Theme)
        if (this.#isMouseOverText()) {
            if (utils.IsKeyPressed(0x10)) {
                this.cycleLcdTheme(step > 0 ? 1 : -1);
            } else {
                this.cycleTextMode(step > 0 ? 1 : -1);
            }
            return true;
        }

        // 4. Mouse wheel over cover art cycles Art Type (Front / Back / Disc / Artist)
        if (this.#lastMouseX >= 0 && this.#lastMouseY >= 0 &&
            this.isPointInArtRect(this.#lastMouseX, this.#lastMouseY)) {
            this.cycleArtType(step > 0 ? 1 : -1);
            return true;
        }

        return false;
    }

    loadPreset(slot) {
        if (slot < 1 || slot > 3) return;
        const raw = window.GetProperty(`PA.Preset${slot}`, null);
        if (!raw) return;
        try {
            if (this.#saveTimeout) {
                window.ClearTimeout(this.#saveTimeout);
                this.#saveTimeout = null;
            }
            const d = JSON.parse(raw);
            if (!d || typeof d !== 'object') return;
            const prevBezelFolder = this.config.bezelFolder;
            const prevImageFolder = this.config.imageFolder;

            this.config = SettingsSchema.sanitizePreset(d, this.config);

            if (!this.config.bezelFolder || !utils.IsDirectory(this.resolveProfileFolder(this.config.bezelFolder))) {
                this.config.bezelFolder = prevBezelFolder || PanelArtController.DEFAULTS.bezelFolder;
            }
            if (!this.config.imageFolder || !utils.IsDirectory(this.resolveProfileFolder(this.config.imageFolder))) {
                this.config.imageFolder = prevImageFolder || PanelArtController.DEFAULTS.imageFolder;
            }

            if (this.config.mediaAccentMode === 'artwork' && this.#coverImg) {
                this.#mediaBar.extractArtAccent(this.#coverImg);
            }

            this.#cachedBezelImages = null;
            this.#cachedBezelFolder = null;
            this.#sliderTarget = null;
            this.#scanner.clearCaches();
            this.#slideImages = null;
            this.#crtEngine.invalidate();
            this.#procBezel.invalidate();
            this.#backdrop.clearFailureKeys();
            this.#backdrop.invalidateCache();
            this.#backdrop.invalidateOverlay();
            this.#backdrop.invalidateFrame();
            this.#dirtyFlags = PanelArtController.DIRTY.ALL;
            this.loadBezel(true);
            this.saveAll();
            this.#syncFeatureStates({ reloadArt: true });
            this.#showToast(`Loaded: ${this.getPresetDisplayName(slot)}`);
        } catch (err) {
            console.log(`[MediaPanel] Failed to load preset ${slot}: ${err}`);
        }
    }

    savePreset(slot) {
        if (slot < 1 || slot > 3) return;
        window.SetProperty(`PA.Preset${slot}`, JSON.stringify({ ...this.config }));
        this.#showToast(`Saved: ${this.getPresetDisplayName(slot)}`);
    }

    onNotifyData(name, info) {
        if (!this.isLive()) return;

        if (name === 'LcdThemeSync' && info !== null && info !== undefined) {
            const themeName = String(info);
            if (themeName === '~Preview' || !this.config.syncLcdTheme || this.config.useCustomTextColor) return;
            const match = PanelArtController.LCD_THEMES.find(t => t.name.toLowerCase() === themeName.toLowerCase());
            if (!match || this.config.currentLcdTheme.toLowerCase() === match.name.toLowerCase()) return;
            this.config.currentLcdTheme = match.name;
            this.#backdrop.invalidateOverlay();
            if (this.config.procBezelAccentSync) this.#procBezel.invalidate();
            this.#dirtyFlags |= (PanelArtController.DIRTY.OVERLAY | PanelArtController.DIRTY.TEXT);
            this.requestSave();
            this.requestRepaint();
            return;
        }

        if (name === 'ArtFolder' && typeof info === 'string' && info && !fb.IsPlaying && this.#needsArtwork() && (this.config.artTypeId | 0) === 0) {
            const folder = String(info).trim();
            if (!folder || !utils.IsDirectory(folder)) return;

            const sel = this.#getSafeHandle(null);
            if (sel && sel.Path) {
                const lastSlash = Math.max(sel.Path.lastIndexOf('\\'), sel.Path.lastIndexOf('/'));
                const trackDir = (lastSlash > 0 ? sel.Path.substring(0, lastSlash) : '').toLowerCase();
                const targetDir = folder.toLowerCase().replace(/[\\/]+$/, '');
                if (trackDir && targetDir && (trackDir === targetDir || trackDir.startsWith(`${targetDir}\\`) || trackDir.startsWith(`${targetDir}/`))) {
                    this.loadArtworkForTrack(sel, false);
                    return;
                }
            }

            const thisToken = ++this.#artGenerationToken;
            if (this.#pendingSearchTimer) { window.ClearTimeout(this.#pendingSearchTimer); this.#pendingSearchTimer = null; }

            this.#pendingSearchTimer = window.SetTimeout(() => {
                this.#pendingSearchTimer = null;
                if (thisToken !== this.#artGenerationToken || !this.isLive() || fb.IsPlaying || !this.#needsArtwork()) return;

                const res = this.#scanner.searchDirectory(folder, ArtScanner.FAST_NAMES, true, false, this.config.customFolderDepth, Date.now() + 25);
                if (thisToken !== this.#artGenerationToken || !this.isLive() || fb.IsPlaying || !this.#needsArtwork()) return;

                if (res) this.applyNewArtwork(res, thisToken);
            }, 30);
        }
    }

    onMetadbChanged(handle_list, fromhook) {
        if (fromhook || !this.isLive() || !handle_list) return;
        if (this.config.imageMode || this.config.slideMode) return;
        if (!this.config.textEnabled && !this.#needsArtwork()) return;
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
                const raw = this.#compoundTf.EvalWithMetadb(target, true) ?? '';
                parts = raw.split('\x01');
            } catch {}

            const trackDir     = parts[0] ?? '';
            const rawAlbum     = parts[2] ?? '';
            const rawTitle     = parts[4] ?? '';
            const rawDisc      = (parts[8] ?? '').trim();

            if (this.config.textEnabled) {
                this.#updateTrackMetadata(parts, target);
            }

            if (!this.#needsArtwork()) {
                this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                this.requestRepaint();
                return;
            }

            const artTypeId = SettingsSchema.VALID_ART_TYPES.includes(this.config.artTypeId | 0) ? (this.config.artTypeId | 0) : 0;
            const newArtKey = this.#scanner.getArtworkIdentityKey(trackDir, rawAlbum, rawDisc, rawTitle || target.Path, artTypeId);
            if (newArtKey === this.#currentArtKey) {
                if (this.config.textEnabled) {
                    this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                    this.requestRepaint();
                }
            } else {
                this.loadArtworkForTrack(target, false);
            }
        } catch {}
    }

    onFontChanged() {
        if (!this.isLive()) return;
        GdiUtils.refreshDpi();
        this.#fonts.clear();
        this.#mediaBar.resetTooltip();
        this.#disposeTextBlock();
        this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);
        this.requestRepaint();
    }

    onKeyDown(vkey) {
        if (!this.isLive()) return false;
        const ctrl  = utils.IsKeyPressed(0x11);
        const shift = utils.IsKeyPressed(0x10);
        const alt   = utils.IsKeyPressed(0x12);

        if (vkey === 0x1B && this.#sliderTarget !== null) {
            this.setSliderTarget(null);
            return true;
        }
        if (this.#sliderTarget && !ctrl && !alt) {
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
            if (vkey === 0x43) { this.toggleCrtMode(); return true; }
            if (vkey === 0x26) { this.cycleProcBezel(-1); return true; }
            if (vkey === 0x28) { this.cycleProcBezel(1);  return true; }
            if (vkey === 0x25) { this.cycleProcBezelFrameColor(-1); return true; }
            if (vkey === 0x27) { this.cycleProcBezelFrameColor(1);  return true; }
        }

        if (ctrl && !shift && !alt) {
            if (vkey === 0x26) { this.cycleBezel(-1); return true; }
            if (vkey === 0x28) { this.cycleBezel(1);  return true; }
        }

        if (this.config.mediaKeyboardShortcuts && !ctrl && !shift && !alt) {
            if (vkey === 0x20) { fb.PlayOrPause(); return true; }
            if (vkey === 0x4D) { fb.VolumeMute();  return true; }
            if (vkey === 0x25 && fb.IsPlaying && fb.PlaybackLength > 0) {
                try { fb.PlaybackTime = Math.max(0, fb.PlaybackTime - 5); } catch {}
                return true;
            }
            if (vkey === 0x27 && fb.IsPlaying && fb.PlaybackLength > 0) {
                try { fb.PlaybackTime = Math.min(fb.PlaybackLength, fb.PlaybackTime + 5); } catch {}
                return true;
            }
        }
        return false;
    }
	
// ========================================================================================
    // CONTEXT MENU (DECLARATIVE MENU BUILDER — SUITE STANDARD)
    // ========================================================================================
    showContextMenu(x, y) {
        if (!this.isLive()) return false;
        this.#mediaBar.hideNow(this.config, () => this.repaintMediaBar(), () => this.isLive());
        if (this.#sliderTarget) {
            this.#sliderTarget = null;
            this.requestRepaint();
        }

        const cfg = this.config;
        const m = new MenuBuilder();
        const crtScanActive = Boolean(cfg.crtMode && cfg.crtScanlines !== false);
        const activePicturePath = (cfg.imageMode || cfg.slideMode) ? this.#currentModeImgPath : this.#currentCoverPath;
        const canViewPicture = Boolean(
            typeof fb.ShowPictureViewer === 'function' &&
            activePicturePath &&
            (cfg.imageMode || cfg.slideMode || this.#scanner.isImageFilePath(activePicturePath)) &&
            utils.IsFile(activePicturePath)
        );
        const hasTrackHandle = Boolean(this.#getSafeHandle(null)?.Path);

        const reloadTrackOrDisplay = () => {
            this.#scanner.clearCaches();
            this.#currentArtKey = '';
            if (fb.IsPlaying) this.loadArtworkForTrack(fb.GetNowPlaying(), false);
            else this.clearTrackDisplay();
        };

        const pickNormColor = (cur) => {
            let c;
            try { c = utils.ColourPicker(window.ID, cur >>> 0); } catch { return null; }
            if (!this.isLive()) return null;
            if (c === null || c === undefined || c === -1) return null;
            const col = (0xFF000000 | c) >>> 0;
            return (col !== (cur >>> 0)) ? col : null;
        };

        const promptFontName = (label, nameKey) => {
            const f = GdiUtils.prompt(`${label} Font Name:`, 'Typography', cfg[nameKey]);
            if (!this.isLive() || f === null) return;
            if (f.trim()) {
                const resolved = GdiUtils.resolveInstalledFont(f.trim());
                if (resolved) {
                    cfg[nameKey] = resolved;
                    this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                } else {
                    fb.ShowPopupMessage(`Font "${f.trim()}" is not installed on this system.`, 'Typography');
                }
            }
        };

        const promptFontSize = (label, sizeKey, minPt, maxPt) => {
            const s = GdiUtils.prompt(`${label} Font Size (pt, ${minPt}-${maxPt}):`, 'Typography', cfg[sizeKey]);
            if (!this.isLive() || s === null) return;
            const n = GdiUtils.parseStrictInt(s);
            if (n !== null) {
                cfg[sizeKey] = GdiUtils.clamp(n, minPt, maxPt);
                this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
            }
        };

        const buildFontSubmenu = (parentM, label, nameKey, sizeKey, minPt, maxPt) => {
            parentM.addSubMenu(`${label} (${cfg[nameKey]}, ${cfg[sizeKey]}pt)`, (fm) => {
                fm.addItem(`Custom Font Name... (${cfg[nameKey]})`, () => promptFontName(label, nameKey));
                fm.addItem(`Font Size... (${cfg[sizeKey]}pt)`,       () => promptFontSize(label, sizeKey, minPt, maxPt));
                fm.addSeparator();
                const cat = this.#fonts.getCategorizedFonts();
                const curLow = String(cfg[nameKey] || '').toLowerCase();
                fm.addSubMenu('Monospace / Retro / LED', (monoM) => {
                    if (!cat.mono.length) {
                        monoM.addItem('(No matching fonts found)', null, { disabled: true });
                        return;
                    }
                    cat.mono.forEach((fname) => {
                        monoM.addItem(fname, () => {
                            cfg[nameKey] = fname;
                            this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                        }, { radio: fname.toLowerCase() === curLow });
                    });
                });
                fm.addSubMenu('Clean Sans / UI', (sansM) => {
                    cat.sans.forEach((fname) => {
                        sansM.addItem(fname, () => {
                            cfg[nameKey] = fname;
                            this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                        }, { radio: fname.toLowerCase() === curLow });
                    });
                });
            });
        };

        // 1. Media Display
        m.addSubMenu('Media Display', (mediaM) => {
            mediaM.addItem('Enable Media Display', () => {
                cfg.mediaDisplayEnabled = !cfg.mediaDisplayEnabled;
                this.#saveTextModeConfig(cfg.textDisplayMode);
                this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                this.#syncFeatureStates({ reloadArt: true });
            }, { checked: cfg.mediaDisplayEnabled });
            mediaM.addSeparator();

            mediaM.addSubMenu('Display Mode', (mdModeM) => {
                mdModeM.addItem('Docked (Reserves Layout Space)', () => {
                    cfg.mediaDisplayStyle = 'docked';
                    this.#mediaBar.syncStyle(cfg);
                    this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                }, { radio: cfg.mediaDisplayStyle !== 'autohide' });
                mdModeM.addItem('Auto-Hide Overlay (Show on Hover)', () => {
                    cfg.mediaDisplayStyle = 'autohide';
                    this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                    this.#mediaBar.notifyMouseActivity(cfg, () => this.repaintMediaBar(), () => this.isLive());
                }, { radio: cfg.mediaDisplayStyle === 'autohide' });
            });

            mediaM.addSubMenu('Bar Position', (mdPosM) => {
                mdPosM.addItem('Bottom', () => { cfg.mediaBarPosition = 'bottom'; this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT; }, { radio: cfg.mediaBarPosition === 'bottom' });
                mdPosM.addItem('Center', () => { cfg.mediaBarPosition = 'center'; this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT; }, { radio: cfg.mediaBarPosition === 'center' });
                mdPosM.addItem('Top',    () => { cfg.mediaBarPosition = 'top';    this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT; }, { radio: cfg.mediaBarPosition === 'top' });
            });

            mediaM.addSubMenu('Bar Layout', (mdLayM) => {
                [
                    ['auto',   'Auto (Single Row on Wide)'],
                    ['single', 'Single Row (Compact Inline)'],
                    ['two',    'Two Rows (Stacked)']
                ].forEach(([val, lbl]) => {
                    mdLayM.addItem(lbl, () => {
                        cfg.mediaBarLayout = val;
                        this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                    }, { radio: cfg.mediaBarLayout === val });
                });
            });

            mediaM.addSubMenu('Dock Scope (Left/Right Float)', (mdDockM) => {
                [
                    ['auto', 'Auto (Text Column on Wide)'],
                    ['text', 'Text Column Only (Full-Height Art)'],
                    ['full', 'Full Panel Width']
                ].forEach(([val, lbl]) => {
                    mdDockM.addItem(lbl, () => {
                        cfg.mediaDockScope = val;
                        this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                    }, { radio: cfg.mediaDockScope === val });
                });
            });

            mediaM.addSubMenu('Bar Size', (mdSizeM) => {
                [
                    ['compact',   'Compact'],
                    ['normal',    'Normal'],
                    ['large',     'Large'],
                    ['veryLarge', 'Very Large'],
                    ['fill',      'Fill Space']
                ].forEach(([val, lbl]) => {
                    mdSizeM.addItem(lbl, () => {
                        cfg.mediaBarSize = val;
                        this.#mediaBar.disposeVuSprites();
                        this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                        this.#syncVuTimer();
                    }, { radio: cfg.mediaBarSize === val });
                });
            });

            mediaM.addSubMenu('Backdrop Style', (mdBdM) => {
                [['glass', 'Translucent Glass'], ['solid', 'Solid Theme Bar'], ['minimal', 'Minimal (No Backing)']].forEach(([val, lbl]) => {
                    mdBdM.addItem(lbl, () => { cfg.mediaBarBackdrop = val; }, { radio: cfg.mediaBarBackdrop === val });
                });
            });

            mediaM.addSubMenu('Accent Color', (mdAcM) => {
                [
                    ['phosphor',  'Phosphor Palette Color'],
                    ['textTheme', 'Text Theme / Custom Color'],
                    ['artwork',   'Artwork Dynamic Color'],
                    ['auto',      'Auto (UI Light/Dark)'],
                    ['white',     'Classic White']
                ].forEach(([val, lbl]) => {
                    mdAcM.addItem(lbl, () => {
                        cfg.mediaAccentMode = val;
                        this.#mediaBar.disposeVuSprites();
                        if (val === 'artwork') {
                            if (this.#coverImg) this.#mediaBar.extractArtAccent(this.#coverImg);
                            else this.#ensureArtworkLoaded();
                        } else if (!this.#needsArtwork()) {
                            this.#releaseArtwork();
                        }
                    }, { radio: cfg.mediaAccentMode === val });
                });
            });

            mediaM.addSubMenu('CRT / Overlay Layering', (mdLayerM) => {
                mdLayerM.addItem('Below CRT & Bezel (Retro Integrated)', () => { cfg.mediaLayerOrder = 'under'; }, { radio: cfg.mediaLayerOrder === 'under' });
                mdLayerM.addItem('Above CRT & Bezel (Clean HUD)',        () => { cfg.mediaLayerOrder = 'above'; }, { radio: cfg.mediaLayerOrder !== 'under' });
            });

            mediaM.addSeparator();

            mediaM.addSubMenu('Visible Elements', (elM) => {
                elM.addItem('Transport Buttons (Prev / Play / Stop / Next)', () => { cfg.mediaShowTransport = !cfg.mediaShowTransport; this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT; }, { checked: cfg.mediaShowTransport });
                elM.addItem('Progress Bar & Timers',                         () => { cfg.mediaShowProgress = !cfg.mediaShowProgress;   this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT; }, { checked: cfg.mediaShowProgress });
                elM.addItem('Show Remaining Time (-MM:SS)',                  () => { cfg.mediaTimeRemaining = !cfg.mediaTimeRemaining; }, { checked: cfg.mediaTimeRemaining });
                elM.addSeparator();
                elM.addItem('Playback Order Button',                         () => { cfg.mediaShowOrderBtn = !cfg.mediaShowOrderBtn;   this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT; }, { checked: cfg.mediaShowOrderBtn });
                elM.addItem('Stop After Current Button',                     () => { cfg.mediaShowStopAfter = !cfg.mediaShowStopAfter; this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT; }, { checked: cfg.mediaShowStopAfter });
                elM.addItem('Volume Slider & Mute',                          () => { cfg.mediaShowVolume = !cfg.mediaShowVolume;       this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT; }, { checked: cfg.mediaShowVolume });
                elM.addItem('Live Audio VU Meter',                           () => {
                    cfg.mediaShowVuMeter = !cfg.mediaShowVuMeter;
                    this.#mediaBar.disposeVuSprites();
                    this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                    this.#syncVuTimer();
                }, { checked: cfg.mediaShowVuMeter });
            });

            mediaM.addSubMenu('VU Meter Style', (vuM) => {
                [
                    ['bar',      'Integrated Behind Seekbar'],
                    ['twin',     'Twin Stereo L/R Pill (+ CLIP LED)'],
                    ['spectrum', 'VFD Spectrum Bars (16-Band)'],
                    ['needle',   'Vintage Analog Needles (L/R)']
                ].forEach(([val, lbl]) => {
                    vuM.addItem(lbl, () => {
                        cfg.mediaVuStyle = val;
                        this.#mediaBar.disposeVuSprites();
                        this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                        this.#syncVuTimer();
                    }, { radio: cfg.mediaVuStyle === val });
                });
            });

            mediaM.addSeparator();
            mediaM.addItem('Keyboard Shortcuts (Space / Arrows / M)', () => { cfg.mediaKeyboardShortcuts = !cfg.mediaKeyboardShortcuts; }, { checked: cfg.mediaKeyboardShortcuts });
            mediaM.addItem('View Full-Size Artwork...', () => this.openPictureViewer(), { disabled: !canViewPicture });
        });

        // 2. View
        m.addSubMenu('View', (viewM) => {
            viewM.addSubMenu('Album Art', (artM) => {
                artM.addItem('Enable Album Art', () => {
                    cfg.albumArtEnabled = !cfg.albumArtEnabled;
                    this.#saveTextModeConfig(cfg.textDisplayMode);
                    this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                    this.#syncFeatureStates({ reloadArt: true });
                }, { checked: cfg.albumArtEnabled });
                artM.addSeparator();
                artM.addSubMenu('Placement Float', (floatM) => {
                    SettingsSchema.VALID_FLOATS.forEach((flt) => {
                        floatM.addItem(`Float: ${flt.toUpperCase()}`, () => {
                            cfg.albumArtFloat = flt;
                            this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                        }, { radio: cfg.albumArtFloat === flt });
                    });
                });
                artM.addSubMenu('Artwork Slot (Wheel on Art)', (typeM) => {
                    SettingsSchema.VALID_ART_TYPES.forEach((id) => {
                        typeM.addItem(PanelArtController.ART_TYPE_LABELS[id], () => this.setArtType(id), { radio: (cfg.artTypeId | 0) === id });
                    });
                });
                artM.addItem(`Art Padding... (${cfg.albumArtPadding}px)`, () => this.setSliderTarget('Padding'));
                artM.addSeparator();
                artM.addItem('Smooth Crossfade Transition', () => {
                    cfg.artCrossfadeEnabled = !cfg.artCrossfadeEnabled;
                    if (!cfg.artCrossfadeEnabled) this.#stopCrossfade();
                }, { checked: cfg.artCrossfadeEnabled });
                artM.addItem('Vinyl Disc Peek', () => {
                    cfg.vinylDiscPeek = !cfg.vinylDiscPeek;
                    this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                    this.#syncFeatureStates({ reloadArt: false });
                }, { checked: cfg.vinylDiscPeek });
                artM.addItem('Spin Vinyl While Playing', () => {
                    cfg.vinylSpin = !cfg.vinylSpin;
                    this.#syncVinylTimer();
                }, { checked: cfg.vinylSpin, disabled: !cfg.vinylDiscPeek });
                artM.addSubMenu('Double-Click Panel Action', (dblM) => {
                    [
                        ['imageMode',     'Toggle Single Image Mode'],
                        ['pictureViewer', 'Open Artwork in Picture Viewer'],
                        ['openFolder',    'Open Containing Folder'],
                        ['none',          'Disabled (None)']
                    ].forEach(([val, lbl]) => {
                        dblM.addItem(lbl, () => { cfg.dblClickAction = val; }, { radio: cfg.dblClickAction === val });
                    });
                });
            });

            viewM.addSubMenu('Text & Metadata', (textM) => {
                textM.addItem('Show Track Text & Metadata', () => {
                    cfg.textEnabled = !cfg.textEnabled;
                    this.#saveTextModeConfig(cfg.textDisplayMode);
                    this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT);
                    this.#syncFeatureStates({ reloadArt: true });
                }, { checked: cfg.textEnabled });
                textM.addItem('Auto-Scrolling Marquee (Long Lines)', () => {
                    cfg.marqueeEnabled = !cfg.marqueeEnabled;
                    this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                    this.#syncFeatureStates({ reloadArt: false });
                }, { checked: cfg.marqueeEnabled, disabled: !cfg.textEnabled });
                textM.addItem('Show Audio Specs / Codec Badge', () => {
                    cfg.showCodecSpecs = !cfg.showCodecSpecs;
                    this.#saveTextModeConfig(cfg.textDisplayMode);
                    const h = this.#getSafeHandle(null);
                    if (h?.Path) this.#refreshDynamicTextLines(h);
                    this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                }, { checked: cfg.showCodecSpecs, disabled: !cfg.textEnabled });
                textM.addSeparator();

                textM.addSubMenu('Custom TitleFormat (Current Mode)', (tfM) => {
                    tfM.addItem('Enable Custom Lines for This Mode', () => {
                        cfg.customTfEnabled = !cfg.customTfEnabled;
                        this.#saveTextModeConfig(cfg.textDisplayMode);
                        const h = this.#getSafeHandle(null);
                        if (h?.Path) this.#refreshDynamicTextLines(h);
                        this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                    }, { checked: cfg.customTfEnabled });
                    tfM.addSeparator();
                    const curTf = this.getTextModeTf(cfg.textDisplayMode);
                    ['line1', 'line2', 'line3'].forEach((lk, idx) => {
                        tfM.addItem(`Edit Line ${idx + 1}...`, () => {
                            const next = GdiUtils.prompt(`TitleFormat for Line ${idx + 1} (Mode ${cfg.textDisplayMode}):`, 'Custom TitleFormat', curTf[lk]);
                            if (!this.isLive() || next === null) return;
                            const updated = { ...curTf, [lk]: next };
                            this.setTextModeTf(cfg.textDisplayMode, updated);
                            cfg.customTfEnabled = true;
                            this.#saveTextModeConfig(cfg.textDisplayMode);
                            const h = this.#getSafeHandle(null);
                            if (h?.Path) this.#refreshDynamicTextLines(h);
                            this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                        });
                    });
                    tfM.addSeparator();
                    tfM.addItem('Reset Mode Lines to Defaults', () => {
                        try { window.SetProperty(this.#textModeTfKey(cfg.textDisplayMode), null); } catch {}
                        const h = this.#getSafeHandle(null);
                        if (h?.Path) this.#refreshDynamicTextLines(h);
                        this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                        this.#showToast('Custom Lines Reset');
                    });
                }, !cfg.textEnabled);

                textM.addSubMenu('Horizontal Alignment', (hM) => {
                    ['Left', 'Center', 'Right'].forEach((lbl, i) => {
                        hM.addItem(lbl, () => { cfg.layoutAlignH = i; this.#dirtyFlags |= PanelArtController.DIRTY.TEXT; }, { radio: cfg.layoutAlignH === i });
                    });
                }, !cfg.textEnabled);
                textM.addSubMenu('Vertical Alignment', (vM) => {
                    [[2, 'Top'], [0, 'Center'], [1, 'Bottom']].forEach(([val, lbl]) => {
                        vM.addItem(lbl, () => { cfg.layoutAlignV = val; this.#dirtyFlags |= PanelArtController.DIRTY.TEXT; }, { radio: cfg.layoutAlignV === val });
                    });
                }, !cfg.textEnabled);
                textM.addSeparator();
                textM.addItem('Text Drop Shadow', () => { cfg.textShadowEnabled = !cfg.textShadowEnabled; this.#dirtyFlags |= PanelArtController.DIRTY.TEXT; }, { checked: cfg.textShadowEnabled, disabled: !cfg.textEnabled });
                textM.addItem('Show Extra Info (Album/Date/Length)', () => { cfg.extraInfoEnabled = !cfg.extraInfoEnabled; this.#dirtyFlags |= (PanelArtController.DIRTY.LAYOUT | PanelArtController.DIRTY.TEXT); }, { checked: cfg.extraInfoEnabled, disabled: !cfg.textEnabled });
                textM.addSeparator();
                textM.addSubMenu('Fonts', (fontM) => {
                    buildFontSubmenu(fontM, 'Title Font',      'titleFontName',  'titleFontSize',  12, 100);
                    buildFontSubmenu(fontM, 'Artist Font',     'artistFontName', 'artistFontSize', 10, 80);
                    buildFontSubmenu(fontM, 'Extra Info Font', 'extraFontName',  'extraFontSize',  8,  60);
                }, !cfg.textEnabled);
            });

            viewM.addSubMenu('Idle VFD / Rack Clock', (clkM) => {
                clkM.addItem('Enable Idle Clock When Stopped', () => {
                    cfg.idleClockEnabled = !cfg.idleClockEnabled;
                    this.#syncIdleClock();
                }, { checked: cfg.idleClockEnabled });
                clkM.addItem('24-Hour Format', () => {
                    cfg.idleClock24h = !cfg.idleClock24h;
                }, { checked: cfg.idleClock24h, disabled: !cfg.idleClockEnabled });
                clkM.addItem('Show Seconds', () => {
                    cfg.idleClockShowSeconds = !cfg.idleClockShowSeconds;
                    if (this.#idleClockActive) this.#startIdleClockTicker();
                }, { checked: cfg.idleClockShowSeconds, disabled: !cfg.idleClockEnabled });
                clkM.addSubMenu('Activation Delay', (delM) => {
                    [
                        [0,   'Immediate (On Stop)'],
                        [30,  '30 Seconds'],
                        [60,  '1 Minute'],
                        [300, '5 Minutes'],
                        [600, '10 Minutes']
                    ].forEach(([sec, lbl]) => {
                        delM.addItem(lbl, () => {
                            cfg.idleClockDelaySec = sec;
                            this.#idleClockActive = false;
                            this.#stopIdleClockTimers();
                            this.#syncIdleClock();
                        }, { radio: (cfg.idleClockDelaySec | 0) === sec });
                    });
                }, !cfg.idleClockEnabled);
            });

            viewM.addSeparator();
            viewM.addItem('Copy Track Info to Clipboard', () => this.copyTrackInfoToClipboard(false), { disabled: !hasTrackHandle });
            viewM.addItem('Copy Track Info + Audio Specs', () => this.copyTrackInfoToClipboard(true), { disabled: !hasTrackHandle });
            viewM.addSeparator();
            viewM.addItem('Show Single Image', () => { cfg.imageMode ? this.stopImageMode() : this.startImageMode(true); }, { checked: cfg.imageMode });
            viewM.addItem('Slide Show',        () => { cfg.slideMode ? this.stopSlideMode() : this.startSlideMode(true); }, { checked: cfg.slideMode });
            viewM.addSeparator();
            viewM.addItem('Glitch Effect on Track Change', () => {
                cfg.glitchEnabled = !cfg.glitchEnabled;
                this.#syncFeatureStates({ reloadArt: false });
                if (cfg.glitchEnabled && !cfg.imageMode && !cfg.slideMode) this.triggerGlitch();
            }, { checked: cfg.glitchEnabled });
        });

        m.addSeparator();

        // 3. Appearance
        m.addSubMenu('Appearance', (appM) => {
            appM.addSubMenu('Track Text Display Mode', (modeM) => {
                PanelArtController.TEXT_MODES.forEach((tm) => {
                    modeM.addItem(tm.name, () => {
                        if (cfg.textDisplayMode !== tm.id) {
                            this.#saveTextModeConfig(cfg.textDisplayMode);
                            cfg.textDisplayMode = tm.id;
                            this.#applyTextMode(tm.id, true);
                            this.#showToast(`Text: ${tm.name}`);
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
                    if (cfg.procBezelAccentSync) this.#procBezel.invalidate();
                    this.#backdrop.invalidateOverlay();
                    this.#dirtyFlags |= (PanelArtController.DIRTY.OVERLAY | PanelArtController.DIRTY.TEXT);
                    this.#showToast(`Sync to VolumeKnob: ${cfg.syncLcdTheme ? 'ON' : 'OFF'}`);
                }, { checked: cfg.syncLcdTheme && !cfg.useCustomTextColor });

                modeM.addSubMenu('Select Theme (VolumeKnob Palette)', (lcdListM) => {
                    const curLcd = String(cfg.currentLcdTheme || '').toLowerCase();
                    PanelArtController.LCD_THEMES.forEach((lt) => {
                        lcdListM.addItem(lt.name, () => {
                            cfg.currentLcdTheme = lt.name;
                            cfg.useCustomTextColor = false;
                            if (cfg.syncLcdTheme) {
                                try { window.NotifyOthers('LcdThemeSync', lt.name); } catch {}
                            }
                            if (cfg.procBezelAccentSync) this.#procBezel.invalidate();
                            this.#backdrop.invalidateOverlay();
                            this.#dirtyFlags |= (PanelArtController.DIRTY.OVERLAY | PanelArtController.DIRTY.TEXT);
                            this.#showToast(`Theme: ${lt.name}`);
                        }, { radio: !cfg.useCustomTextColor && lt.name.toLowerCase() === curLcd });
                    });
                }, cfg.useCustomTextColor);

                modeM.addSeparator();

                modeM.addItem('Custom Text Colour', () => {
                    cfg.useCustomTextColor = !cfg.useCustomTextColor;
                    if (cfg.useCustomTextColor) cfg.syncLcdTheme = false;
                    this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                    this.#showToast(`Custom Text Colour: ${cfg.useCustomTextColor ? 'ON' : 'OFF'}`);
                }, { checked: cfg.useCustomTextColor });

                modeM.addItem('Set Custom Text Colour…', () => {
                    const next = pickNormColor(cfg.customTextColor || GdiUtils.RGB(0, 235, 255));
                    if (next !== null) {
                        cfg.customTextColor = next;
                        cfg.useCustomTextColor = true;
                        cfg.syncLcdTheme = false;
                        this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                        this.#showToast('Custom Text Colour Applied');
                    }
                });

                modeM.addSeparator();
                modeM.addItem('Reset Current Mode to Defaults', () => {
                    this.resetCurrentTextMode();
                });
            });

            appM.addSubMenu('CRT Mode', (crtM) => {
                const glowPresets = [15, 35, 60, 85, 100];
                const curvPresets = [0, 25, 50, 75, 100];
                const bezPresets  = [6, 10, 16, 24];

                crtM.addItem('Enable CRT Mode\tCtrl+Shift+C', () => this.toggleCrtMode(), { checked: cfg.crtMode });
                crtM.addItem('Power-On Warm-Up Animation', () => {
                    cfg.crtWarmupEnabled = !cfg.crtWarmupEnabled;
                    if (cfg.crtWarmupEnabled && cfg.crtMode) this.#startCrtWarmup();
                }, { checked: cfg.crtWarmupEnabled });
                crtM.addItem('Phosphor Bloom / RGB Fringe', () => {
                    cfg.crtGlow = !cfg.crtGlow;
                    this.applyCrtChange({ repaint: false });
                    this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                }, { checked: cfg.crtGlow, disabled: !cfg.crtMode });
                crtM.addItem(`Adjust Phosphor Bloom... (${cfg.crtGlowLevel}%)`, () => {
                    if (!cfg.crtMode || !cfg.crtGlow) {
                        const wasOff = !cfg.crtMode;
                        cfg.crtMode = true;
                        cfg.crtGlow = true;
                        this.applyCrtChange({ layoutChanged: wasOff && (cfg.crtBezel | 0) >= 2, paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0, overlayChanged: wasOff, repaint: false });
                        this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                    }
                    this.setSliderTarget('CrtGlowLevel');
                }, { radio: cfg.crtMode && cfg.crtGlow && !glowPresets.includes(cfg.crtGlowLevel) });
                crtM.addItem('Top Glass Sheen', () => { cfg.crtGlare = !cfg.crtGlare; this.applyCrtChange({ repaint: false }); }, { checked: cfg.crtGlare, disabled: !cfg.crtMode });
                crtM.addSeparator();

                crtM.addSubMenu('Phosphor Profile', (phM) => {
                    CrtOverlayEngine.PHOSPHORS.forEach((p, i) => {
                        phM.addItem(p.name, () => {
                            const wasOff = !cfg.crtMode;
                            const palChanged = (cfg.crtPhosphor !== i) || (wasOff && i > 0);
                            cfg.crtPhosphor = i;
                            cfg.crtMode = true;
                            this.applyCrtChange({ layoutChanged: wasOff && (cfg.crtBezel | 0) >= 2, paletteChanged: palChanged, overlayChanged: wasOff, repaint: false });
                            if (palChanged) this.#dirtyFlags |= PanelArtController.DIRTY.TEXT;
                        }, { radio: cfg.crtMode && cfg.crtPhosphor === i });
                    });
                });
                crtM.addSubMenu('Mask Type', (mkM) => {
                    CrtOverlayEngine.MASK_LABELS.forEach((lbl, i) => {
                        mkM.addItem(lbl, () => {
                            const wasOff = !cfg.crtMode;
                            cfg.crtMaskType = i;
                            cfg.crtMode = true;
                            this.applyCrtChange({ layoutChanged: wasOff && (cfg.crtBezel | 0) >= 2, paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0, overlayChanged: wasOff, repaint: false });
                        }, { radio: cfg.crtMode && cfg.crtMaskType === i });
                    });
                });
                crtM.addSubMenu('Scanlines', (slM) => {
                    slM.addItem('Off', () => {
                        const wasOff = !cfg.crtMode;
                        cfg.crtScanlines = false;
                        cfg.crtMode = true;
                        this.applyCrtChange({ layoutChanged: wasOff && (cfg.crtBezel | 0) >= 2, paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0, overlayChanged: true, repaint: false });
                    }, { radio: cfg.crtMode && !cfg.crtScanlines });
                    slM.addSeparator();
                    CrtOverlayEngine.SCANLINE_LABELS.forEach((lbl, i) => {
                        slM.addItem(lbl, () => {
                            const wasOff = !cfg.crtMode;
                            cfg.crtScanlines = true;
                            cfg.crtScanlineLevel = i;
                            cfg.crtMode = true;
                            this.applyCrtChange({ layoutChanged: wasOff && (cfg.crtBezel | 0) >= 2, paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0, overlayChanged: true, repaint: false });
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
                            this.applyCrtChange({ layoutChanged: oldInset !== newInset, paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0, overlayChanged: wasOff, repaint: false });
                        }, { radio: cfg.crtMode && cfg.crtBezel === i });
                    });
                    bzM.addSeparator();
                    bzM.addItem(`Adjust Bezel Size... (${cfg.crtBezelSize}px)`, () => {
                        if (!cfg.crtMode) {
                            cfg.crtMode = true;
                            this.applyCrtChange({ layoutChanged: (cfg.crtBezel | 0) >= 2, paletteChanged: (cfg.crtPhosphor | 0) > 0, overlayChanged: true, repaint: false });
                        }
                        this.setSliderTarget('CrtBezelSize');
                    }, { radio: cfg.crtMode && cfg.crtBezel >= 2 && !bezPresets.includes(cfg.crtBezelSize), disabled: cfg.crtBezel < 2 });
                    bzM.addSeparator();
                    bezPresets.forEach((px) => {
                        bzM.addItem(`${px}px`, () => {
                            const wasOff = !cfg.crtMode;
                            cfg.crtBezelSize = px;
                            cfg.crtMode = true;
                            this.applyCrtChange({ layoutChanged: true, paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0, overlayChanged: wasOff, repaint: false });
                        }, { radio: cfg.crtMode && cfg.crtBezel >= 2 && cfg.crtBezelSize === px, disabled: cfg.crtBezel < 2 });
                    });
                });
                crtM.addSubMenu('Screen Curvature', (cvM) => {
                    cvM.addItem(`Adjust Curvature... (${cfg.crtCurvature}%)`, () => {
                        if (!cfg.crtMode) {
                            cfg.crtMode = true;
                            this.applyCrtChange({ layoutChanged: (cfg.crtBezel | 0) >= 2, paletteChanged: (cfg.crtPhosphor | 0) > 0, overlayChanged: true, repaint: false });
                        }
                        this.setSliderTarget('CrtCurvature');
                    }, { radio: cfg.crtMode && !curvPresets.includes(cfg.crtCurvature) });
                    cvM.addSeparator();
                    [['0% (Flat)', 0], ['25% (Subtle)', 25], ['50% (Classic)', 50], ['75% (Deep)', 75], ['100% (Arcade)', 100]].forEach(([lbl, pct]) => {
                        cvM.addItem(lbl, () => {
                            const wasOff = !cfg.crtMode;
                            cfg.crtCurvature = pct;
                            cfg.crtMode = true;
                            this.applyCrtChange({ layoutChanged: wasOff && (cfg.crtBezel | 0) >= 2, paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0, overlayChanged: wasOff, repaint: false });
                        }, { radio: cfg.crtMode && cfg.crtCurvature === pct });
                    });
                });
                crtM.addSubMenu('Vignette', (vgM) => {
                    CrtOverlayEngine.VIGNETTE_LABELS.forEach((lbl, i) => {
                        vgM.addItem(lbl, () => {
                            const wasOff = !cfg.crtMode;
                            cfg.crtVignette = i;
                            cfg.crtMode = true;
                            this.applyCrtChange({ layoutChanged: wasOff && (cfg.crtBezel | 0) >= 2, paletteChanged: wasOff && (cfg.crtPhosphor | 0) > 0, overlayChanged: wasOff, repaint: false });
                        }, { radio: cfg.crtMode && cfg.crtVignette === i });
                    });
                });
            });

            appM.addSubMenu('Overlays & FX', (overlayM) => {
                overlayM.addSubMenu('Phosphor Palette', (phosphorM) => {
                    phosphorM.addItem('Sync LCD Theme (Suite Broadcast)', () => {
                        cfg.syncLcdTheme = !cfg.syncLcdTheme;
                        if (cfg.syncLcdTheme) {
                            cfg.useCustomTextColor = false;
                            try { window.NotifyOthers('LcdThemeSync', cfg.currentLcdTheme); } catch {}
                        }
                        if (cfg.procBezelAccentSync) this.#procBezel.invalidate();
                        this.#backdrop.invalidateOverlay();
                        this.#dirtyFlags |= (PanelArtController.DIRTY.OVERLAY | PanelArtController.DIRTY.TEXT);
                    }, { checked: cfg.syncLcdTheme });
                    phosphorM.addSeparator();
                    PanelArtController.PHOSPHOR_THEMES.forEach((pt, i) => {
                        phosphorM.addItem(pt.name, () => {
                            cfg.phosphorTheme = i;
                            cfg.syncLcdTheme = false;
                            if (cfg.procBezelAccentSync) this.#procBezel.invalidate();
                            this.#backdrop.invalidateOverlay();
                            this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                        }, { radio: !cfg.syncLcdTheme && cfg.phosphorTheme === i });
                    });
                    phosphorM.addSeparator();
                    phosphorM.addItem('Custom Color...', () => {
                        const next = pickNormColor(cfg.customPhosphorColor);
                        if (next !== null) {
                            cfg.customPhosphorColor = next;
                            cfg.phosphorTheme = PanelArtController.PHOSPHOR_THEMES.length;
                            cfg.syncLcdTheme = false;
                            if (cfg.procBezelAccentSync) this.#procBezel.invalidate();
                            this.#backdrop.invalidateOverlay();
                            this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY;
                        }
                    }, { radio: !cfg.syncLcdTheme && cfg.phosphorTheme === PanelArtController.PHOSPHOR_THEMES.length });
                });

                overlayM.addSeparator();
                overlayM.addItem('Disable All Overlays', () => { cfg.overlayAllOff = !cfg.overlayAllOff; this.#backdrop.invalidateOverlay(); this.#dirtyFlags |= (PanelArtController.DIRTY.OVERLAY | PanelArtController.DIRTY.LAYOUT); }, { checked: cfg.overlayAllOff });
                overlayM.addSeparator();
                overlayM.addItem('Reflection Highlight', () => { cfg.showReflection = !cfg.showReflection; this.#backdrop.invalidateOverlay(); this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY; }, { checked: cfg.showReflection });
                overlayM.addItem('CRT Outer Glow',       () => { cfg.showGlow = !cfg.showGlow; this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT; }, { checked: cfg.showGlow });
                overlayM.addItem('CRT Scanlines',        () => { cfg.showScanlines = !cfg.showScanlines; this.#backdrop.invalidateOverlay(); this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY; }, { checked: cfg.showScanlines && !crtScanActive, disabled: crtScanActive });
                overlayM.addItem('Phosphor Mask',        () => { cfg.showPhosphor = !cfg.showPhosphor; this.#backdrop.invalidateOverlay(); this.#dirtyFlags |= PanelArtController.DIRTY.OVERLAY; }, { checked: cfg.showPhosphor && !cfg.crtMode, disabled: cfg.crtMode });
                overlayM.addSeparator();
                overlayM.addSubMenu('Adjust Opacities', (opM) => {
                    opM.addItem(`Reflection Opacity... (${cfg.opReflection})`, () => this.setSliderTarget('Reflection'));
                    opM.addItem(`Glow Opacity... (${cfg.opGlow})`,             () => this.setSliderTarget('Glow'));
                    opM.addItem(`Scanlines Opacity... (${cfg.opScanlines})`,   () => this.setSliderTarget('Scanlines'), { disabled: crtScanActive });
                    opM.addItem(`Phosphor Opacity... (${cfg.opPhosphor})`,     () => this.setSliderTarget('Phosphor'),  { disabled: cfg.crtMode });
                });
            });

            appM.addSubMenu('Background', (bgM) => {
                bgM.addItem('Use UI Color', () => {
                    cfg.bgUseUIColor = !cfg.bgUseUIColor;
                    this.#backdrop.invalidateCache();
                    this.#dirtyFlags |= (PanelArtController.DIRTY.BACKGROUND | PanelArtController.DIRTY.TEXT);
                    this.#syncFeatureStates({ reloadArt: true });
                }, { checked: cfg.bgUseUIColor });
                bgM.addItem('Enable Background Art', () => {
                    cfg.backgroundEnabled = !cfg.backgroundEnabled;
                    this.#saveTextModeConfig(cfg.textDisplayMode);
                    this.#backdrop.invalidateCache();
                    this.#dirtyFlags |= PanelArtController.DIRTY.BACKGROUND;
                    this.#syncFeatureStates({ reloadArt: true });
                }, { checked: cfg.backgroundEnabled });
                bgM.addItem('Enable Blurred Backdrop', () => {
                    cfg.blurEnabled = !cfg.blurEnabled;
                    this.#saveTextModeConfig(cfg.textDisplayMode);
                    this.#backdrop.invalidateCache();
                    this.#dirtyFlags |= PanelArtController.DIRTY.BACKGROUND;
                }, { checked: cfg.blurEnabled });
                bgM.addItem('Custom Background Color...', () => {
                    const next = pickNormColor(cfg.customBgColor);
                    if (next !== null) {
                        cfg.customBgColor = next;
                        this.#backdrop.invalidateCache();
                        this.#dirtyFlags |= PanelArtController.DIRTY.BACKGROUND;
                    }
                });
                bgM.addSeparator();
                bgM.addSubMenu('Blur Radius', (blurM) => {
                    const rads = [20, 60, 100, 140, 180, 220, 240, 254];
                    rads.forEach((rad) => {
                        blurM.addItem(`Blur Radius: ${rad}`, () => {
                            cfg.blurRadius = rad;
                            this.#saveTextModeConfig(cfg.textDisplayMode);
                            this.#backdrop.invalidateCache();
                            this.#dirtyFlags |= PanelArtController.DIRTY.BACKGROUND;
                        }, { radio: cfg.blurRadius === rad });
                    });
                    blurM.addSeparator();
                    blurM.addItem(`Adjust Blur Radius... (${cfg.blurRadius})`, () => this.setSliderTarget('BlurRadius'), { radio: !rads.includes(cfg.blurRadius) });
                });
                bgM.addSubMenu('Darken Backdrop', (dkM) => {
                    const pcts = [0, 10, 20, 30, 40, 50];
                    pcts.forEach((pct) => {
                        dkM.addItem(`Darken ${pct}%`, () => {
                            cfg.darkenValue = pct;
                            this.#saveTextModeConfig(cfg.textDisplayMode);
                            this.#backdrop.invalidateCache();
                            this.#dirtyFlags |= PanelArtController.DIRTY.BACKGROUND;
                        }, { radio: cfg.darkenValue === pct });
                    });
                    dkM.addSeparator();
                    dkM.addItem(`Adjust Darken... (${cfg.darkenValue}%)`, () => this.setSliderTarget('Darken'), { radio: !pcts.includes(cfg.darkenValue) });
                });
            });

            appM.addSubMenu('Frame / Padding', (frameM) => {
                frameM.addSubMenu('Procedural Bezel', (procM) => {
                    ProceduralBezelEngine.PRESET_NAMES.forEach((name, i) => {
                        if (i === 1 || i === 5 || i === 10 || i === 14) procM.addSeparator();
                        procM.addItem(name, () => {
                            cfg.procBezelMode = i;
                            this.#procBezel.invalidate();
                            if (i === 0) this.#procBezel.disposeTextures();
                            this.#crtEngine.invalidate();
                            this.#dirtyFlags |= PanelArtController.DIRTY.LAYOUT;
                        }, { radio: cfg.procBezelMode === i });
                    });

                    procM.addSeparator();
                    procM.addSubMenu('Frame Colour', (fColM) => {
                        ProceduralBezelEngine.FRAME_COLORS.forEach((fc, i) => {
                            if (i === 1) fColM.addSeparator();
                            fColM.addItem(fc.name, () => { cfg.procBezelColorMode = i; this.#procBezel.invalidate(); }, { radio: cfg.procBezelColorMode === i });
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
                        aColM.addItem('Sync with Active Phosphor / CRT', () => { cfg.procBezelAccentSync = !cfg.procBezelAccentSync; this.#procBezel.invalidate(); }, { checked: cfg.procBezelAccentSync });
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
                    procM.addItem('Uniform Colour (No Specular)', () => { cfg.procBezelUniform = !cfg.procBezelUniform; this.#procBezel.invalidate(); }, { checked: cfg.procBezelUniform, disabled: cfg.procBezelMode === 0 });
                    procM.addItem(`Frame Thickness... (${cfg.procBezelSize}px)`, () => this.setSliderTarget('ProcBezelSize'), { disabled: cfg.procBezelMode === 0 });
                });

                frameM.addSubMenu('Bezel / Overlay', (bzM) => {
                    const bezelNames = this.listBezelNames();
                    const curClean = GdiUtils.stripExt(cfg.bezelFile || '', PanelArtController.BEZEL_EXTS).toLowerCase();
                    const bezelActive = Boolean(cfg.bezelEnabled && curClean);
                    const selIdx = bezelActive ? bezelNames.findIndex(n => n.toLowerCase() === curClean) : -1;

                    bzM.addItem('Enable Bezel Frame', () => {
                        cfg.bezelEnabled = !cfg.bezelEnabled;
                        if (cfg.bezelEnabled && !cfg.bezelFile && bezelNames.length > 0) cfg.bezelFile = bezelNames[0];
                        this.loadBezel(true);
                    }, { checked: bezelActive });
                    bzM.addSeparator();
                    bzM.addItem('None (No Bezel)', () => { cfg.bezelEnabled = false; cfg.bezelFile = ''; this.loadBezel(); }, { radio: !bezelActive });
                    bezelNames.forEach((name, bi) => {
                        const shortName = name.length > 42 ? `...${name.substring(name.length - 39)}` : name;
                        bzM.addItem(shortName, () => { cfg.bezelEnabled = true; cfg.bezelFile = name; this.loadBezel(true); }, { radio: selIdx === bi });
                    });
                    bzM.addSeparator();
                    bzM.addItem('9-Slice Scaling (Preserve Corners)', () => {
                        cfg.bezelNineSlice = !cfg.bezelNineSlice;
                        this.#backdrop.invalidateFrame();
                        this.#dirtyFlags |= PanelArtController.DIRTY.FRAME;
                    }, { checked: cfg.bezelNineSlice });
                    const nineSliceActive = cfg.bezelNineSlice || /_9s$/i.test(curClean);
                    bzM.addSubMenu(`9-Slice Corner Size (${cfg.bezelSliceSize}px)`, (sliceM) => {
                        [16, 24, 32, 48, 64, 96, 128].forEach((sz) => {
                            sliceM.addItem(`${sz}px`, () => {
                                cfg.bezelSliceSize = sz;
                                this.#backdrop.invalidateFrame();
                                this.#dirtyFlags |= PanelArtController.DIRTY.FRAME;
                            }, { radio: cfg.bezelSliceSize === sz });
                        });
                        sliceM.addSeparator();
                        sliceM.addItem(`Interactive Slider... (${cfg.bezelSliceSize}px)`, () => this.setSliderTarget('BezelSliceSize'));
                    }, !nineSliceActive);
                    bzM.addSeparator();
                    bzM.addItem('Set Bezel Folder...', () => {
                        const f = GdiUtils.prompt('Enter folder path containing bezel/overlay images:', 'Set Bezel Folder', cfg.bezelFolder);
                        if (!this.isLive() || f === null) return;
                        const cleaned = GdiUtils.sanitizePath(f);
                        const resolved = this.resolveProfileFolder(cleaned);
                        if (resolved && utils.IsDirectory(resolved)) {
                            cfg.bezelFolder = cleaned;
                            this.#cachedBezelImages = null;
                            this.#cachedBezelFolder = null;
                            this.loadBezel(true);
                            this.saveAll();
                        } else if (cleaned) {
                            this.#showToast('Bezel folder not found');
                        }
                    });
                    bzM.addItem('Reload Bezel List', () => {
                        this.#cachedBezelImages = null;
                        this.#cachedBezelFolder = null;
                        this.loadBezel(true);
                    });
                });

                frameM.addSubMenu('Border', (borderM) => {
                    borderM.addItem(`Set Border Size... (${cfg.borderSize}px)`, () => this.setSliderTarget('BorderSize'));
                    borderM.addItem('Change Border Color...', () => {
                        const next = pickNormColor(cfg.borderColor);
                        if (next !== null) {
                            cfg.borderColor = next;
                            this.#backdrop.invalidateFrame();
                            this.#dirtyFlags |= PanelArtController.DIRTY.FRAME;
                        }
                    });
                });

                frameM.addSubMenu('Padding', (padM) => {
                    padM.addItem(`Left Padding... (${cfg.padLeft}px)`,     () => this.setSliderTarget('PadLeft'));
                    padM.addItem(`Right Padding... (${cfg.padRight}px)`,   () => this.setSliderTarget('PadRight'));
                    padM.addItem(`Top Padding... (${cfg.padTop}px)`,       () => this.setSliderTarget('PadTop'));
                    padM.addItem(`Bottom Padding... (${cfg.padBottom}px)`, () => this.setSliderTarget('PadBottom'));
                });
            });
        });

        // 4. Artwork
        m.addSubMenu('Artwork', (artMenu) => {
            artMenu.addSubMenu('Custom Artwork Folders', (customFM) => {
                customFM.addItem('Add Custom Folder Path...', () => {
                    const f = GdiUtils.prompt('Enter folder path for artwork search:', 'Add Custom Artwork Folder', '');
                    if (!this.isLive() || f === null) return;
                    const cleaned = GdiUtils.sanitizePath(f);
                    const resolved = this.resolveProfileFolder(cleaned);
                    if (resolved && utils.IsDirectory(resolved)) {
                        this.#customFolders.push(cleaned);
                        this.saveAll();
                        reloadTrackOrDisplay();
                    } else if (cleaned) {
                        this.#showToast('Folder not found');
                    }
                });
                customFM.addSeparator();
                customFM.addSubMenu('Folder Match Depth', (depthM) => {
                    [1, 2, 3, 4].forEach((d) => {
                        depthM.addItem(`${d} Sub-folder${d > 1 ? 's' : ''} Deep`, () => {
                            cfg.customFolderDepth = d;
                            this.saveAll();
                            reloadTrackOrDisplay();
                        }, { radio: cfg.customFolderDepth === d });
                    });
                });
                if (this.#customFolders.length > 0) {
                    customFM.addSeparator();
                    this.#customFolders.forEach((f, i) => {
                        const shortName = f.length > 45 ? `...${f.substring(f.length - 42)}` : f;
                        customFM.addItem(`Remove: ${shortName}`, () => {
                            this.#customFolders.splice(i, 1);
                            this.saveAll();
                            reloadTrackOrDisplay();
                        });
                    });
                    customFM.addSeparator();
                    customFM.addItem('Clear All Custom Folders', () => {
                        this.#customFolders = [];
                        this.saveAll();
                        reloadTrackOrDisplay();
                    });
                }
            });

            const resolvedImageFolder = this.resolveProfileFolder(cfg.imageFolder);
            artMenu.addItem((resolvedImageFolder && utils.IsDirectory(resolvedImageFolder)) ? 'Change Image Folder...' : 'Set Image Folder...', () => {
                const f = GdiUtils.prompt('Enter custom image folder path for slideshow/display:', 'Set Image Folder', cfg.imageFolder);
                if (!this.isLive() || f === null) return;
                const cleaned = GdiUtils.sanitizePath(f);
                const resolved = this.resolveProfileFolder(cleaned);
                if (resolved && utils.IsDirectory(resolved)) {
                    cfg.imageFolder = cleaned;
                    this.#slideImages = null;
                    this.saveAll();
                    if (cfg.imageMode) this.startImageMode(false);
                    else if (cfg.slideMode) this.startSlideMode(false);
                } else if (cleaned) {
                    this.#showToast('Image folder not found');
                }
            });

            artMenu.addItem('Online Artwork Fallback (iTunes)', () => {
                cfg.onlineArtEnabled = !cfg.onlineArtEnabled;
                if (!cfg.onlineArtEnabled) this.#onlineArt.clearPending();
                else if (this.#needsArtwork()) reloadTrackOrDisplay();
            }, { checked: cfg.onlineArtEnabled });

            artMenu.addSeparator();
            artMenu.addItem('Open Artwork in Picture Viewer...', () => this.openPictureViewer(), { disabled: !canViewPicture });
            artMenu.addItem('Open Containing Folder', () => this.openContainingFolder(), { disabled: !hasTrackHandle });
            artMenu.addItem('Reload Artwork', () => {
                this.#scanner.clearCaches();
                this.#slideImages = null;
                this.#cachedBezelImages = null;
                this.#cachedBezelFolder = null;
                this.#currentCoverPath = '';
                this.#currentArtKey = '';
                this.#backdrop.clearFailureKeys();
                this.loadBezel(true);
                if (cfg.slideMode) this.startSlideMode(false);
                else if (cfg.imageMode) this.startImageMode(false);
                else if (fb.IsPlaying) this.loadArtworkForTrack(fb.GetNowPlaying(), false);
                else this.clearTrackDisplay();
            });
        });

        // 5. Presets
        m.addSubMenu('Presets', (presetM) => {
            presetM.addSubMenu('Load Preset', (loadM) => {
                [1, 2, 3].forEach((i) => {
                    const hasPreset = Boolean(window.GetProperty(`PA.Preset${i}`, null));
                    loadM.addItem(`${this.getPresetDisplayName(i)}${hasPreset ? '' : ' (Empty)'}`, () => this.loadPreset(i), { disabled: !hasPreset });
                });
            });
            presetM.addSubMenu('Save Preset', (saveM) => {
                [1, 2, 3].forEach((i) => saveM.addItem(this.getPresetDisplayName(i), () => this.savePreset(i)));
            });
            presetM.addSubMenu('Rename Preset', (renM) => {
                [1, 2, 3].forEach((i) => renM.addItem(`Rename ${this.getPresetDisplayName(i)}...`, () => this.renamePreset(i)));
            });
            presetM.addSeparator();
            presetM.addItem('Export Config to Clipboard', () => this.exportConfigToClipboard());
            presetM.addItem('Import Config from Clipboard', () => this.importConfigFromClipboard());
        });

        m.addSeparator();

        // 6. Maintenance
        m.addSubMenu('Maintenance', (maintM) => {
            maintM.addItem('Clear Downloaded Art Cache', () => {
                const count = this.#onlineArt.clearDiskCache();
                this.#showToast(count >= 0 ? `Cleared Cache (${count} items)` : 'Cache Clear Failed');
            });
            maintM.addSeparator();
            maintM.addItem('Reset Visual Settings to Defaults', () => {
                if (this.#saveTimeout) { window.ClearTimeout(this.#saveTimeout); this.#saveTimeout = null; }
                this.stopSlideMode(false);
                this.stopImageMode(false);
                for (let mId = 0; mId < PanelArtController.TEXT_MODES.length; mId++) {
                    try { window.SetProperty(this.#textModeConfigKey(mId), null); } catch {}
                    try { window.SetProperty(this.#textModeTfKey(mId), null); } catch {}
                }
                this.config = SettingsSchema.reset(this.config, { includeResetAll: false, defaults: PanelArtController.DEFAULTS });
                this.#applyTextMode(this.config.textDisplayMode, false);
                this.#sliderTarget = null;
                this.#scanner.clearCaches();
                this.#crtEngine.invalidate();
                this.#procBezel.invalidate();
                this.#procBezel.disposeTextures();
                this.#backdrop.clearFailureKeys();
                this.#backdrop.invalidateCache();
                this.#backdrop.invalidateOverlay();
                this.#backdrop.invalidateFrame();
                this.#dirtyFlags = PanelArtController.DIRTY.ALL;
                this.loadBezel();
                this.#syncFeatureStates({ reloadArt: false });
                if (fb.IsPlaying) this.loadArtworkForTrack(fb.GetNowPlaying(), false);
                else this.clearTrackDisplay();
            });
            maintM.addItem('Factory Reset (All Settings & Folders)...', () => {
                const confirm = GdiUtils.prompt('Type YES to reset all settings, custom folders and paths to factory defaults:', 'Confirm Factory Reset', '');
                if (!this.isLive()) return;
                if (confirm?.trim().toUpperCase() === 'YES') {
                    if (this.#saveTimeout) { window.ClearTimeout(this.#saveTimeout); this.#saveTimeout = null; }
                    this.stopSlideMode(false);
                    this.stopImageMode(false);
                    this.#customFolders = [];
                    for (let p = 1; p <= 3; p++) {
                        try { window.SetProperty(`PA.Preset${p}`, null); } catch {}
                        try { window.SetProperty(`PA.PresetName${p}`, null); } catch {}
                    }
                    for (let mId = 0; mId < PanelArtController.TEXT_MODES.length; mId++) {
                        try { window.SetProperty(this.#textModeConfigKey(mId), null); } catch {}
                        try { window.SetProperty(this.#textModeTfKey(mId), null); } catch {}
                    }
                    this.config = SettingsSchema.reset(this.config, { includeResetAll: true, defaults: PanelArtController.DEFAULTS });
                    this.#applyTextMode(this.config.textDisplayMode, false);
                    this.saveAll();
                    this.#sliderTarget = null;
                    this.#cachedBezelImages = null;
                    this.#cachedBezelFolder = null;
                    this.#scanner.clearCaches();
                    this.#onlineArt.clearDiskCache();
                    this.#slideImages = null;
                    this.#crtEngine.invalidate();
                    this.#procBezel.invalidate();
                    this.#procBezel.disposeTextures();
                    this.#backdrop.clearFailureKeys();
                    this.#backdrop.invalidateCache();
                    this.#backdrop.invalidateOverlay();
                    this.#backdrop.invalidateFrame();
                    this.#dirtyFlags = PanelArtController.DIRTY.ALL;
                    this.loadBezel();
                    this.#syncFeatureStates({ reloadArt: false });
                    if (fb.IsPlaying) this.loadArtworkForTrack(fb.GetNowPlaying(), false);
                    else this.clearTrackDisplay();
                }
            });
        });

        const selected = m.track(x, y);
        if (!this.isLive() || selected === 0) return true;

        this.requestSave();
        this.requestRepaint();
        return true;
    }

    dispose() {
        if (this.#lifecycle === PanelArtController.LIFECYCLE.SHUTDOWN) return;
        if (this.#saveTimeout) {
            window.ClearTimeout(this.#saveTimeout);
            this.#saveTimeout = null;
            this.saveAll();
        }
        this.#lifecycle = PanelArtController.LIFECYCLE.SHUTDOWN;
        this.#artGenerationToken++;
        this.#bezelLoadToken++;
        this.#asyncArtToken = 0;
        this.#asyncArtRawPath = '';
        this.#imgLoader.clear();

        if (this.#initTimer)          { window.ClearTimeout(this.#initTimer);          this.#initTimer = null; }
        if (this.#repaintTimer)       { window.ClearTimeout(this.#repaintTimer);       this.#repaintTimer = null; }
        this.#stopGlitch();
        this.#stopCrossfade();
        this.#stopVinylTimer();
        this.#stopCrtWarmup();
        this.#stopIdleClockTimers();
        this.#stopMarquee(true);
        if (this.#slideTimer)         { window.ClearTimeout(this.#slideTimer);         this.#slideTimer = null; }
        if (this.#vuTimer)            { window.ClearInterval(this.#vuTimer);           this.#vuTimer = null; }
        if (this.#notifyTimeout)      { window.ClearTimeout(this.#notifyTimeout);      this.#notifyTimeout = null; }
        if (this.#pendingSearchTimer) { window.ClearTimeout(this.#pendingSearchTimer); this.#pendingSearchTimer = null; }

        this.#disposeScaledCover();
        this.#disposeScaledMode();
        if (this.#coverImg) { try { this.#coverImg.Dispose(); } catch {} this.#coverImg = null; }
        if (this.#modeImg)  { try { this.#modeImg.Dispose(); }  catch {} this.#modeImg = null; }
        if (this.#bezelBmp) { try { this.#bezelBmp.Dispose(); } catch {} this.#bezelBmp = null; }
        this.#disposeTextBlock();

        this.#mediaBar.dispose();
        this.#vinylRenderer.dispose();
        this.#crtEngine.dispose();
        this.#procBezel.dispose();
        this.#backdrop.dispose();
        this.#fonts.clear();
        this.#scanner.clearCaches();
        this.#onlineArt.dispose();
        this.#tfCache.clear();
        _fftBundleCache.clear();
        this.#slideImages = null;
        this.#cachedBezelImages = null;
        this.#cachedBezelFolder = null;
        this.#notifyText = '';
        this.#sliderTarget = null;
        this.#lastSizeW = 0;
        this.#lastSizeH = 0;
    }
}

// ============================================================================================
// 8. SMP GLOBAL HOOKS & DISPATCH
// ============================================================================================
const app = new PanelArtController();

function on_paint(gr) {
    app.onPaint(gr);
}

function on_size() {
    app.onSize();
}

function on_playback_new_track(metadb) {
    if (!app.isLive()) return;
    app.loadArtworkForTrack(metadb, true);
}

function on_playback_stop(reason) {
    if (!app.isLive()) return;
    if (reason !== 2) app.clearTrackDisplay();
    else app.onPlaybackStateChanged();
}

function on_playback_pause() {
    if (!app.isLive()) return;
    app.onPlaybackStateChanged();
}

function on_playback_starting() {
    if (!app.isLive()) return;
    app.onPlaybackStateChanged();
}

function on_playback_seek() {
    if (!app.isLive()) return;
    app.onPlaybackTime();
}

function on_playback_time() {
    if (!app.isLive()) return;
    app.onPlaybackTime();
}

function on_volume_change() {
    if (!app.isLive()) return;
    app.onVolumeChanged();
}

function on_playback_order_changed() {
    if (!app.isLive()) return;
    app.onPlaybackOrderChanged();
}

function on_playlist_stop_after_current_changed() {
    if (!app.isLive()) return;
    app.onStopAfterCurrentChanged();
}

function on_selection_changed() {
    if (!app.isLive() || fb.IsPlaying) return;
    try {
        const sel = fb.GetSelection();
        if (sel?.Path && !app.isSameSelectedTrack(sel)) {
            app.loadArtworkForTrack(sel, false);
        }
    } catch {}
}

function on_item_focus_change() {
    if (!app.isLive() || fb.IsPlaying) return;
    try {
        const focus = (typeof fb.GetFocusItem === 'function') ? fb.GetFocusItem() : null;
        const target = focus?.Path ? focus : fb.GetSelection();
        if (target?.Path && !app.isSameSelectedTrack(target)) {
            app.loadArtworkForTrack(target, false);
        }
    } catch {}
}

function on_colours_changed() {
    app.refreshColours();
}

function on_font_changed() {
    app.onFontChanged();
}

function on_metadb_changed(handle_list, fromhook) {
    app.onMetadbChanged(handle_list, fromhook);
}

function on_get_album_art_done(handle, art_id, image, image_path) {
    app.onAlbumArtDone(handle, art_id, image, image_path);
}

function on_load_image_done(cookie, image, image_path) {
    app.onLoadImageDone(cookie, image);
}

function on_http_request_done(task_id, success, response_text, status, response_headers) {
    app.onHttpRequestDone(task_id, success, response_text, status);
}

function on_download_file_done(path, success, error_text) {
    app.onDownloadFileDone(path, success);
}

function on_mouse_wheel(step) {
    return app.onMouseWheel(step);
}

function on_mouse_move(x, y) {
    app.onMouseMove(x, y);
}

function on_mouse_lbtn_down(x, y) {
    app.onMouseLbtnDown(x, y);
}

function on_mouse_lbtn_up(x, y) {
    app.onMouseLbtnUp(x, y);
}

function on_mouse_lbtn_dblclk(x, y) {
    if (!app.isLive()) return;
    if (app.isPointInMediaBar(x, y)) return;
    app.executeDblClickAction();
}

function on_mouse_mbtn_up(x, y) {
    if (!app.isLive()) return;
    if (app.isPointInArtRect(x, y)) {
        app.openPictureViewer();
    }
}

function on_mouse_rbtn_up(x, y, mask) {
    if (!app?.isLive()) return false;
    if (mask & 4) return false;
    return app.showContextMenu(x, y);
}

function on_mouse_leave() {
    app.onMouseLeave();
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