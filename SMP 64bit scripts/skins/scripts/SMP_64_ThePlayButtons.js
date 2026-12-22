'use strict';

           // ============== AUTHOR L.E.D. ============== \\
          // ==-== 	  Audio PlayBack Buttons v3.3    ==-== \\
         // ========== PlayBack and Custom Sets =========== \\

  // ===================*** Foobar2000 64bit ***================== \\
 // ======= For Spider Monkey Panel 64bit, author: marc2003 ======= \\
// ===  Developed from samples Playback Buttons, author:marc2003 === \\

/* 
 * Custom License for foobar2000 Themes
 * Copyright (c) 2026 [L.E.D.]
 * Allowed: Non-commercial use and modification.
 * Prohibited: Paid products/themes, subscriptions, or cloud-bundled services.
 * See License.txt.
 */

window.DefineScript('Playback Buttons Pro', { 
    author: 'L.E.D.', 
    version: '3.3', 
    features: { grab_focus: true } 
});

if ('DrawMode' in window) window.DrawMode = 0; // 0 = GDI+, 1 = Direct2D
if ('DlgCode'  in window) window.DlgCode  = 0x0004; // DLGC_WANTALLKEYS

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
        const ca = (a < 0 ? 0 : a > 255 ? 255 : a) & 0xFF;
        return ((ca << 24) | (col & 0x00FFFFFF)) >>> 0;
    }

    static toRGB(color) {
        return [(color >>> 16) & 0xFF, (color >>> 8) & 0xFF, color & 0xFF];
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
        if (/^[a-zA-Z]:[\\\/]?$/.test(clean)) {
            return clean.substring(0, 2) + '\\';
        }
        if (/^\\\\[^\\]+\\[^\\]+[\\\/]?$/.test(clean)) {
            return clean.replace(/[\\\/]+$/, '') + '\\';
        }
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

    static createTintMask(img) {
        if (!img || img.Width <= 0 || img.Height <= 0) return null;
        const w = img.Width;
        const h = img.Height;
        let mask = null;
        let inverted = null;
        let mg = null;
        let failed = false;

        try {
            let isLight = true;
            try {
                if (typeof img.GetColourSchemeJSON === 'function') {
                    const parsed = JSON.parse(img.GetColourSchemeJSON(6));
                    if (Array.isArray(parsed) && parsed.length > 0) {
                        let weightSum = 0;
                        let lumSum = 0;
                        for (const entry of parsed) {
                            const col = Number(entry?.col);
                            const freq = Number(entry?.freq) || 1;
                            if (!Number.isFinite(col)) continue;
                            const [r, g, b] = this.toRGB(col >>> 0);
                            lumSum += (0.299 * r + 0.587 * g + 0.114 * b) * freq;
                            weightSum += freq;
                        }
                        if (weightSum > 0) {
                            isLight = (lumSum / weightSum) >= 128;
                        }
                    }
                } else {
                    const scheme = img.GetColourScheme(6);
                    if (Array.isArray(scheme) && scheme.length > 0) {
                        const [r, g, b] = this.toRGB(scheme[0] >>> 0);
                        isLight = (0.299 * r + 0.587 * g + 0.114 * b) >= 128;
                    }
                }
            } catch {}

            let maskSrc = img;
            if (isLight && typeof img.Clone === 'function') {
                try {
                    const cloned = img.Clone(0, 0, w, h);
                    if (cloned && cloned.Width > 0 && cloned.Height > 0) {
                        inverted = cloned;
                        if (typeof inverted.InvertColours === 'function') {
                            inverted.InvertColours();
                            maskSrc = inverted;
                        }
                    } else if (cloned) {
                        try { cloned.Dispose(); } catch {}
                    }
                } catch {
                    maskSrc = img;
                }
            }

            mask = gdi.CreateImage(w, h);
            if (!mask || mask.Width <= 0 || mask.Height <= 0) throw new Error('Unable to create mask bitmap');
            mg = mask.GetGraphics();
            if (!mg) throw new Error('Unable to obtain mask graphics');

            mg.FillSolidRect(0, 0, w, h, this.RGB(255, 255, 255));
            mg.DrawImage(maskSrc, 0, 0, w, h, 0, 0, w, h, 0, 255);
        } catch {
            failed = true;
        } finally {
            if (mg && mask) { try { mask.ReleaseGraphics(mg); } catch { failed = true; } mg = null; }
            if (inverted)   { try { inverted.Dispose(); }       catch {} inverted = null; }
        }

        if (!failed && mask) return mask;
        if (mask) { try { mask.Dispose(); } catch {} }
        return null;
    }

    static tintWithMask(mask, tintColour) {
        if (!mask || mask.Width <= 0 || mask.Height <= 0) return null;
        const w = mask.Width;
        const h = mask.Height;
        let bmp = null;
        let g = null;
        let failed = false;

        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create tinted bitmap');
            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain tinted graphics');

            const [r, gr, b] = this.toRGB(tintColour);
            g.FillSolidRect(0, 0, w, h, this.RGBA(r, gr, b, 255));
            bmp.ReleaseGraphics(g);
            g = null;

            bmp.ApplyMask(mask);
        } catch {
            failed = true;
        } finally {
            if (g && bmp) { try { bmp.ReleaseGraphics(g); } catch { failed = true; } g = null; }
        }

        if (!failed && bmp) return bmp;
        if (bmp) { try { bmp.Dispose(); } catch {} }
        return null;
    }

    static tintImage(img, tintColour) {
        const mask = this.createTintMask(img);
        if (!mask) return null;
        try {
            return this.tintWithMask(mask, tintColour);
        } finally {
            try { mask.Dispose(); } catch {}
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
        { key: 'btnSize',       prop: 'Buttons: Size',                                           type: 'int',   def: 128, min: 16, max: 512, group: 'style' },
        { key: 'buttonOrder',   prop: 'Buttons: Order',                                          type: 'int',   def: 0,   min: 0,  max: 3,   group: 'style' },
        { key: 'paddingGap',    prop: 'Buttons: Padding Gap',                                    type: 'int',   def: 0,   min: 0,  max: 300, group: 'style' },
        { key: 'paddingBorder', prop: 'Buttons: Padding Border',                                 type: 'int',   def: 0,   min: 0,  max: 300, group: 'style' },
        { key: 'alignV',        prop: 'Buttons: Vertical Alignment (0=Top, 1=Middle, 2=Bottom)', type: 'int',   def: 1,   min: 0,  max: 2,   group: 'style' },
        { key: 'alignH',        prop: 'Buttons: Horizontal Alignment (0=Left, 1=Centre, 2=Right)',type: 'int',  def: 1,   min: 0,  max: 2,   group: 'style' },
        { key: 'sizeMode',      prop: 'Buttons: Size Mode',                                      type: 'int',   def: 1,   min: 0,  max: 2,   group: 'style' },
        { key: 'stretchFill',   prop: 'Buttons: Stretch Fill',                                   type: 'bool',  def: false, group: 'style' },
        { key: 'useTint',       prop: 'Colors: Use Tint',                                        type: 'bool',  def: false, group: 'style' },
        { key: 'colorNormal',   prop: 'Colors: Normal',                                          type: 'color', def: GdiUtils.RGB(255, 255, 255), group: 'style' },
        { key: 'colorHover',    prop: 'Colors: Hover',                                           type: 'color', def: GdiUtils.RGB(150, 150, 150), group: 'style' },
        { key: 'colorDown',     prop: 'Colors: Down',                                            type: 'color', def: GdiUtils.RGB(100, 100, 100), group: 'style' },
        { key: 'useBgColor',    prop: 'Colors: Use Background',                                  type: 'bool',  def: true,  group: 'style' },
        { key: 'bgColor',       prop: 'Colors: Background',                                      type: 'color', def: GdiUtils.RGB(32, 32, 32), group: 'style' },

        { key: 'buttonStyle',   prop: 'Buttons: Style',                                          type: 'str',   def: '',    group: 'meta',  resetAll: true },

        { key: 'padLeft',       prop: 'Buttons: Pad Left',                                       type: 'int',   def: 4,   min: 0,  max: 100, group: 'bezel' },
        { key: 'padRight',      prop: 'Buttons: Pad Right',                                      type: 'int',   def: 4,   min: 0,  max: 100, group: 'bezel' },
        { key: 'padTop',        prop: 'Buttons: Pad Top',                                        type: 'int',   def: 4,   min: 0,  max: 100, group: 'bezel' },
        { key: 'padBottom',     prop: 'Buttons: Pad Bottom',                                     type: 'int',   def: 4,   min: 0,  max: 100, group: 'bezel' },
        { key: 'bezelFolder',   prop: 'Buttons: Bezel Folder',                                   type: 'path',  def: 'profile\\skins\\overlay', group: 'bezel', resetAll: true, fallbackToDef: true },
        { key: 'bezelEnabled',  prop: 'Buttons: Bezel Enabled',                                  type: 'bool',  def: false, group: 'bezel' },
        { key: 'bezelFile',     prop: 'Buttons: Bezel File',                                     type: 'str',   def: '',    group: 'bezel' }
    ];

    static #byKey = new Map(SettingsSchema.FIELDS.map(f => [f.key, f]));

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
            default:
                return String(raw ?? fallback);
        }
    }

    static loadProperties(fallbackDefaults) {
        const out = {};
        for (const f of this.FIELDS) {
            const def = (fallbackDefaults && f.key in fallbackDefaults) ? fallbackDefaults[f.key] : f.def;
            out[f.key] = this.coerce(f, window.GetProperty(f.prop, def), def);
        }
        return out;
    }

    static setField(config, key, value, persist = true) {
        const f = this.#byKey.get(key);
        if (!f) {
            config[key] = value;
            return value;
        }
        const coerced = this.coerce(f, value, config[key]);
        config[key] = coerced;
        if (persist) window.SetProperty(f.prop, coerced);
        return coerced;
    }

    static saveGroup(config, groupName) {
        for (const f of this.FIELDS) {
            if (f.group === groupName && Object.prototype.hasOwnProperty.call(config, f.key)) {
                window.SetProperty(f.prop, config[f.key]);
            }
        }
    }

    static captureGroup(config, groupName) {
        const out = {};
        for (const f of this.FIELDS) {
            if (f.group === groupName) out[f.key] = config[f.key];
        }
        return out;
    }

    static applyGroup(config, raw, groupName, useFieldDefaults = false) {
        if (!raw || typeof raw !== 'object') return;
        for (const f of this.FIELDS) {
            if (f.group === groupName && Object.prototype.hasOwnProperty.call(raw, f.key)) {
                config[f.key] = this.coerce(f, raw[f.key], useFieldDefaults ? f.def : config[f.key]);
            }
        }
    }
}

class FontRegistry {
    #cache = new Map();
    #maxSize;

    constructor(maxSize = 60) {
        this.#maxSize = maxSize;
    }

    get(name, size, style = 0) {
        const s = Math.max(4, Math.round(size));
        const fontName = (typeof name === 'string' && name.trim().length > 0) ? name : 'Segoe UI';
        const key = `${fontName}_${s}_${style}`;

        let f = this.#cache.get(key);
        if (f) {
            this.#cache.delete(key);
            this.#cache.set(key, f);
            return f;
        }

        try { f = gdi.Font(fontName, s, style); } catch { f = null; }
        if (f) {
            this.#cache.set(key, f);
            if (this.#cache.size > this.#maxSize) {
                const oldestKey = this.#cache.keys().next().value;
                const oldestFont = this.#cache.get(oldestKey);
                if (oldestFont && typeof oldestFont.Dispose === 'function') {
                    try { oldestFont.Dispose(); } catch {}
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
// 2. PRE-SCALED BUTTON ENTITY (HARDWARE 1:1 RAW BITMAP ARCHITECTURE)
// ============================================================================================
class PlayButton {
    id;
    baseName;
    onClick;
    tipText;
    state = 'normal';
    x = 0;
    y = 0;
    w = 0;
    h = 0;

    #failedKey = '';
    #usesFallback = false;

    #sourceSlots = {
        primary:   { src: null, hoverSrc: null, downSrc: null, normal: null, hover: null, down: null },
        alternate: { src: null, hoverSrc: null, downSrc: null, normal: null, hover: null, down: null }
    };

    #scaledSlots = {
        primary:           { normal: null, hover: null, down: null, rawNormal: null, rawHover: null, rawDown: null },
        alternate:         { normal: null, hover: null, down: null, rawNormal: null, rawHover: null, rawDown: null },
        fallback:          { normal: null, hover: null, down: null, rawNormal: null, rawHover: null, rawDown: null },
        fallbackAlternate: { normal: null, hover: null, down: null, rawNormal: null, rawHover: null, rawDown: null }
    };

    constructor(id, baseName, onClick, tipText) {
        this.id = id;
        this.baseName = baseName;
        this.onClick = onClick;
        this.tipText = tipText;
    }

    get usesFallback() {
        return this.#usesFallback;
    }

    #freeScaledSlot(slot) {
        if (!slot) return;
        const disposed = new Set();
        for (const key of ['normal', 'hover', 'down', 'rawNormal', 'rawHover', 'rawDown']) {
            const bmp = slot[key];
            if (bmp && !disposed.has(bmp)) {
                disposed.add(bmp);
                try { bmp.Dispose(); } catch {}
            }
            slot[key] = null;
        }
    }

    #freeSourceSlot(slot) {
        if (!slot) return;
        const disposed = new Set();
        const free = (bmp) => {
            if (!bmp || disposed.has(bmp) || !bmp.Dispose) return;
            disposed.add(bmp);
            try { bmp.Dispose(); } catch {}
        };

        for (const k of ['normal', 'hover', 'down', 'src', 'hoverSrc', 'downSrc']) {
            if (slot[k]) free(slot[k]);
            slot[k] = null;
        }
    }

    #loadValidImage(path) {
        if (!path || !utils.IsFile(path)) return null;
        let img = null;
        try {
            img = gdi.Image(path);
        } catch {
            img = null;
        }
        if (img && img.Width > 0 && img.Height > 0) return img;
        if (img) {
            try { img.Dispose(); } catch {}
        }
        return null;
    }

    dispose() {
        this.#failedKey = '';
        this.#usesFallback = false;

        this.#freeScaledSlot(this.#scaledSlots.primary);
        this.#freeScaledSlot(this.#scaledSlots.alternate);
        this.#freeScaledSlot(this.#scaledSlots.fallback);
        this.#freeScaledSlot(this.#scaledSlots.fallbackAlternate);

        this.#freeSourceSlot(this.#sourceSlots.primary);
        this.#freeSourceSlot(this.#sourceSlots.alternate);
    }

    loadAssets(controller) {
        this.#loadSlot(this.baseName, this.#sourceSlots.primary, controller);
        if (this.id === 'play') {
            this.#loadSlot('pause', this.#sourceSlots.alternate, controller);
        }
        this.invalidateScaledCache();
    }

    #loadSlot(name, slot, controller) {
        this.#freeSourceSlot(slot);

        const primaryPath = controller.getButtonImagePath(name);
        slot.src = this.#loadValidImage(primaryPath);

        for (const suf of ['_h', '_hover', '_hot']) {
            const hPath = controller.getButtonImagePath(name, suf);
            const hImg = this.#loadValidImage(hPath);
            if (hImg) {
                slot.hoverSrc = hImg;
                break;
            }
        }

        for (const suf of ['_d', '_down', '_p', '_pressed', '_click']) {
            const dPath = controller.getButtonImagePath(name, suf);
            const dImg = this.#loadValidImage(dPath);
            if (dImg) {
                slot.downSrc = dImg;
                break;
            }
        }

        if (slot.src) {
            if (controller.config.useTint) {
                let sharedMask = null;
                try {
                    sharedMask = GdiUtils.createTintMask(slot.src);
                    slot.normal = (sharedMask && GdiUtils.tintWithMask(sharedMask, controller.config.colorNormal)) || slot.src;
                    slot.hover  = (slot.hoverSrc
                        ? GdiUtils.tintImage(slot.hoverSrc, controller.config.colorHover)
                        : (sharedMask && GdiUtils.tintWithMask(sharedMask, controller.config.colorHover)))
                        || slot.hoverSrc || slot.src;
                    slot.down   = (slot.downSrc
                        ? GdiUtils.tintImage(slot.downSrc, controller.config.colorDown)
                        : (sharedMask && GdiUtils.tintWithMask(sharedMask, controller.config.colorDown)))
                        || slot.downSrc || slot.src;
                } finally {
                    if (sharedMask) {
                        try { sharedMask.Dispose(); } catch {}
                    }
                }
            } else {
                slot.normal = slot.src;
                slot.hover  = slot.hoverSrc || null;
                slot.down   = slot.downSrc  || null;
            }
        }
    }

    invalidateScaledCache() {
        this.#failedKey = '';
        this.#usesFallback = false;
        this.#freeScaledSlot(this.#scaledSlots.primary);
        this.#freeScaledSlot(this.#scaledSlots.alternate);
        this.#freeScaledSlot(this.#scaledSlots.fallback);
        this.#freeScaledSlot(this.#scaledSlots.fallbackAlternate);
    }

    updateBounds(x, y, w, h, controller) {
        const boundsChanged = (this.w !== w || this.h !== h);
        this.x = x;
        this.y = y;
        this.w = w;
        this.h = h;

        const hasScaled = Boolean(this.#scaledSlots.primary.normal || this.#scaledSlots.fallback.normal);
        const bakeKey = `${w}x${h}:${controller.config.stretchFill ? 1 : 0}:${controller.config.useTint ? 1 : 0}`;
        if (boundsChanged || (!hasScaled && this.#failedKey !== bakeKey)) {
            this.#bakeSprites(controller, bakeKey);
        }
    }

    #bakeSprites(controller, bakeKey) {
        this.invalidateScaledCache();
        if (this.w <= 0 || this.h <= 0) return;

        const bakeSlot = (srcSlot, destSlot) => {
            if (!srcSlot.src || srcSlot.src.Width <= 0 || srcSlot.src.Height <= 0) return false;

            const hasDedicatedHover = Boolean(srcSlot.hover);
            const hasDedicatedDown  = Boolean(srcSlot.down);

            for (const key of ['normal', 'hover', 'down']) {
                const srcBmp = srcSlot[key] || srcSlot.normal || srcSlot.src;
                if (!srcBmp || srcBmp.Width <= 0 || srcBmp.Height <= 0) continue;

                let bmp = null, g = null, failed = false;
                try {
                    bmp = gdi.CreateImage(this.w, this.h);
                    if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create button sprite bitmap');
                    g = bmp.GetGraphics();
                    if (!g) throw new Error('Unable to obtain button graphics');

                    let opacity = 255;
                    let offX = 0, offY = 0;

                    if (!controller.config.useTint) {
                        if (key === 'normal' && !hasDedicatedHover) {
                            opacity = 215;
                        } else if (key === 'hover') {
                            opacity = 255;
                        } else if (key === 'down' && !hasDedicatedDown) {
                            opacity = 255;
                            offX = Math.max(1, GdiUtils.scale(1));
                            offY = Math.max(1, GdiUtils.scale(1));
                        }
                    }

                    g.SetInterpolationMode(7);
                    try {
                        if (controller.config.stretchFill) {
                            g.DrawImage(srcBmp, offX, offY, this.w, this.h, 0, 0, srcBmp.Width, srcBmp.Height, 0, opacity);
                        } else {
                            const s = Math.min(this.w / srcBmp.Width, this.h / srcBmp.Height);
                            const dw = Math.max(1, Math.floor(srcBmp.Width * s));
                            const dh = Math.max(1, Math.floor(srcBmp.Height * s));
                            const dx = Math.round((this.w - dw) / 2) + offX;
                            const dy = Math.round((this.h - dh) / 2) + offY;
                            g.DrawImage(srcBmp, dx, dy, dw, dh, 0, 0, srcBmp.Width, srcBmp.Height, 0, opacity);
                        }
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
                    destSlot[key] = bmp;
                    const rawKey = key === 'normal' ? 'rawNormal' : (key === 'hover' ? 'rawHover' : 'rawDown');
                    if (typeof bmp.CreateRawBitmap === 'function') {
                        try { destSlot[rawKey] = bmp.CreateRawBitmap(); } catch { destSlot[rawKey] = null; }
                    }
                    bmp = null;
                } else {
                    destSlot[key] = null;
                }

                if (bmp) {
                    try { bmp.Dispose(); } catch {}
                }
            }
            return Boolean(destSlot.normal);
        };

        const hasPrimary = bakeSlot(this.#sourceSlots.primary, this.#scaledSlots.primary);
        if (this.id === 'play') {
            bakeSlot(this.#sourceSlots.alternate, this.#scaledSlots.alternate);
        }

        if (hasPrimary) {
            this.#usesFallback = false;
            this.#failedKey = '';
        } else {
            this.#usesFallback = true;
            const hasFallback = this.#bakeFallbackSprites(controller);
            this.#failedKey = hasFallback ? '' : bakeKey;
        }
    }

    #bakeFallbackSprites(controller) {
        const glyphMap = {
            stop:     '\u25A0',
            play:     '\u25B6',
            pause:    '\u23F8',
            previous: '\u23EE',
            next:     '\u23ED'
        };

        const fontSize = Math.max(12, Math.floor(Math.min(this.w, this.h) * 0.45));
        const font = controller.fonts.get('Segoe UI Symbol', fontSize, 0) || controller.fonts.get('Segoe UI', fontSize, 0);
        if (!font) return false;

        let isLightBg = false;
        if (controller.config.useBgColor) {
            const [r, g, b] = GdiUtils.toRGB(controller.config.bgColor);
            isLightBg = (0.299 * r + 0.587 * g + 0.114 * b) >= 128;
        } else {
            isLightBg = (typeof window.IsDark === 'boolean' && !window.IsDark);
        }

        const defaultNormal = isLightBg ? GdiUtils.RGB(30, 30, 30)   : GdiUtils.RGB(255, 255, 255);
        const defaultHover  = isLightBg ? GdiUtils.RGB(100, 100, 100) : GdiUtils.RGB(150, 150, 150);
        const defaultDown   = isLightBg ? GdiUtils.RGB(160, 160, 160) : GdiUtils.RGB(100, 100, 100);

        const colors = {
            normal: controller.config.useTint ? controller.config.colorNormal : defaultNormal,
            hover:  controller.config.useTint ? controller.config.colorHover  : defaultHover,
            down:   controller.config.useTint ? controller.config.colorDown   : defaultDown
        };

        const renderGlyphs = (glyphChar, destSlot) => {
            if (!glyphChar) return false;
            for (const key of ['normal', 'hover', 'down']) {
                let bmp = null, g = null, failed = false;
                try {
                    bmp = gdi.CreateImage(this.w, this.h);
                    if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create fallback sprite bitmap');
                    g = bmp.GetGraphics();
                    if (!g) throw new Error('Unable to obtain fallback graphics');

                    g.SetTextRenderingHint(4);
                    try {
                        const off = (key === 'down') ? Math.max(1, GdiUtils.scale(1)) : 0;
                        g.DrawString(glyphChar, font, colors[key], off, off, this.w, this.h, 0x11000000);
                    } finally {
                        try { g.SetTextRenderingHint(0); } catch {}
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
                    destSlot[key] = bmp;
                    const rawKey = key === 'normal' ? 'rawNormal' : (key === 'hover' ? 'rawHover' : 'rawDown');
                    if (typeof bmp.CreateRawBitmap === 'function') {
                        try { destSlot[rawKey] = bmp.CreateRawBitmap(); } catch { destSlot[rawKey] = null; }
                    }
                    bmp = null;
                } else {
                    destSlot[key] = null;
                }

                if (bmp) {
                    try { bmp.Dispose(); } catch {}
                }
            }
            return Boolean(destSlot.normal);
        };

        const ok = renderGlyphs(glyphMap[this.id] || '', this.#scaledSlots.fallback);
        if (this.id === 'play') {
            renderGlyphs(glyphMap.pause, this.#scaledSlots.fallbackAlternate);
        }
        return ok;
    }

    contains(mx, my) {
        return mx >= this.x && mx < this.x + this.w && my >= this.y && my < this.y + this.h;
    }

    draw(gr) {
        if (this.w <= 0 || this.h <= 0) return;

        const isPlaying = fb.IsPlaying && !fb.IsPaused;
        let slot = this.#scaledSlots.primary;
        if (this.id === 'play' && isPlaying && this.#scaledSlots.alternate.normal) {
            slot = this.#scaledSlots.alternate;
        }

        if (!slot.normal) {
            slot = (this.id === 'play' && isPlaying && this.#scaledSlots.fallbackAlternate.normal)
                ? this.#scaledSlots.fallbackAlternate
                : this.#scaledSlots.fallback;
        }

        const activeKey = slot[this.state] ? this.state : 'normal';
        const bakedImg = slot[activeKey];
        const rawKey = activeKey === 'hover' ? 'rawHover' : (activeKey === 'down' ? 'rawDown' : 'rawNormal');
        const rawImg = slot[rawKey];

        if (rawImg && typeof gr.GdiAlphaBlend === 'function') {
            gr.GdiAlphaBlend(rawImg, this.x, this.y, this.w, this.h, 0, 0, this.w, this.h, 255);
        } else if (bakedImg && bakedImg.Width > 0 && bakedImg.Height > 0) {
            gr.DrawImage(bakedImg, this.x, this.y, this.w, this.h, 0, 0, this.w, this.h, 0, 255);
        }
    }
}

// ============================================================================================
// 3. MAIN CONTROLLER & APPLICATION ENGINE
// ============================================================================================
class PlayButtonsController {
    static LIFECYCLE = { BOOT: 0, LIVE: 1, SHUTDOWN: 2 };

    static SIZE_PRESETS = { SMALL: 32, MEDIUM: 64, LARGE: 128, XL: 256 };
    static SIZE_MODE    = { FIXED: 0, FILL_WIDTH: 1, FIT_HEIGHT: 2 };
    static ALIGN        = { TOP: 0, MIDDLE: 1, BOTTOM: 2, LEFT: 0, CENTER: 1, RIGHT: 2 };
    static EXTENSIONS   = ['.png', '.jpg', '.jpeg', '.bmp', '.gif', '.webp'];

    static BUTTON_ORDERS = [
        { id: 0, label: 'Stop \u2022 Play \u2022 Prev \u2022 Next (Classic)', order: ['stop', 'play', 'previous', 'next'] },
        { id: 1, label: 'Prev \u2022 Play \u2022 Stop \u2022 Next (Standard)', order: ['previous', 'play', 'stop', 'next'] },
        { id: 2, label: 'Prev \u2022 Play \u2022 Next \u2022 Stop (Media)',    order: ['previous', 'play', 'next', 'stop'] },
        { id: 3, label: 'Stop \u2022 Prev \u2022 Play \u2022 Next (Studio)',   order: ['stop', 'previous', 'play', 'next'] }
    ];

    static DEFAULTS = SettingsSchema.defaults();

    #lifecycle   = PlayButtonsController.LIFECYCLE.BOOT;
    #wasHidden   = false;
    #layoutDirty = false;
    #lastSizeW   = 0;
    #lastSizeH   = 0;
    #profileBase = '';
    buttonsBaseDir = '';

    #items    = [];
    #hovered  = null;
    #pressed  = null;
    #tooltip  = null;
    #lastPlayingState = null;

    #bezelLoadToken    = 0;
    #bezelBmp          = null;
    #bezelLayerBmp     = null;
    #bezelLayerRawBmp  = null;
    #bezelLayerKey     = '';
    #bezelFailedKey    = '';
    #cachedBezelImages = null;
    #cachedBezelFolder = null;
    #cachedStyles      = null;

    #initTimer     = null;
    #repaintTimer  = null;
    #notifyText    = '';
    #notifyTimeout = null;
    #sliderTarget  = null;
    #saveTimeout   = null;

    #imgLoader = new AsyncImageLoader();
    fonts  = new FontRegistry(60);
    config = { ...PlayButtonsController.DEFAULTS };

    constructor() {
        let p = fb.ProfilePath || '';
        if (p && !p.endsWith('\\') && !p.endsWith('/')) p += '\\';
        this.#profileBase = p;

        this.buttonsBaseDir = this.#resolveButtonsBaseDir();
        this.#loadProperties();
        const savedStyleCfg = this.#loadStyleConfig(this.config.buttonStyle);
        if (savedStyleCfg) SettingsSchema.applyGroup(this.config, savedStyleCfg, 'style');
    }

    get isLive() {
        return this.#lifecycle === PlayButtonsController.LIFECYCLE.LIVE;
    }

    scale(size) {
        return GdiUtils.scale(size);
    }

    init() {
        this.#lifecycle = PlayButtonsController.LIFECYCLE.LIVE;
        this.loadBezel();
        this.initButtons();
        this.updatePlayState();

        if (window.IsVisible && window.Width > 0 && window.Height > 0) {
            this.buildLayout(window.Width, window.Height);
            this.requestRepaint();
        } else {
            this.#layoutDirty = true;
        }

        this.#initTimer = window.SetTimeout(() => {
            this.#initTimer = null;
            if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;
            if (!window.IsVisible || window.Width <= 0 || window.Height <= 0) {
                this.#layoutDirty = true;
                return;
            }
            if (this.#layoutDirty || window.Width !== this.#lastSizeW || window.Height !== this.#lastSizeH) {
                this.buildLayout(window.Width, window.Height);
                this.requestRepaint();
            }
        }, 0);
    }

    requestRepaint() {
        if (this.#repaintTimer || this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE ||
            !window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
        this.#repaintTimer = window.SetTimeout(() => {
            this.#repaintTimer = null;
            if (this.#lifecycle === PlayButtonsController.LIFECYCLE.LIVE &&
                window.IsVisible && window.Width > 0 && window.Height > 0) {
                window.Repaint();
            }
        }, 0);
    }

    #flushPendingSave() {
        if (this.#saveTimeout) {
            window.ClearTimeout(this.#saveTimeout);
            this.#saveTimeout = null;
            this.saveStyleConfig(this.config.buttonStyle);
            this.#saveCoreProperties();
            this.saveBezelConfig();
        }
    }

    #getSafeUIColour() {
        try {
            return window.InstanceType === 1 ? window.GetColourDUI(1) : window.GetColourCUI(3);
        } catch {
            return GdiUtils.RGB(32, 32, 32);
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
        for (const ext of PlayButtonsController.EXTENSIONS) {
            if (low.endsWith(ext)) return s.slice(0, -ext.length);
        }
        return s;
    }

    #loadProperties() {
        this.config = SettingsSchema.loadProperties(PlayButtonsController.DEFAULTS);
        if (!this.config.bezelFolder) {
            this.config.bezelFolder = PlayButtonsController.DEFAULTS.bezelFolder;
        }
        this.config.buttonStyle = this.validateStyle(this.config.buttonStyle);
    }

    #saveCoreProperties() {
        SettingsSchema.saveGroup(this.config, 'style');
    }

    saveBezelConfig() {
        SettingsSchema.saveGroup(this.config, 'bezel');
    }

    #styleConfigKey(name) {
        return `Buttons: StyleCfg.${name === '' ? '__default__' : name}`;
    }

    saveStyleConfig(styleName) {
        try {
            window.SetProperty(this.#styleConfigKey(styleName), JSON.stringify(SettingsSchema.captureGroup(this.config, 'style')));
        } catch {}
    }

    #loadStyleConfig(styleName) {
        try {
            const raw = window.GetProperty(this.#styleConfigKey(styleName), null);
            return raw ? JSON.parse(raw) : null;
        } catch {
            return null;
        }
    }

    #switchStylePack(styleName) {
        if (styleName === this.config.buttonStyle) return false;
        this.#flushPendingSave();
        this.saveStyleConfig(this.config.buttonStyle);
        SettingsSchema.setField(this.config, 'buttonStyle', styleName);
        SettingsSchema.applyGroup(this.config, this.#loadStyleConfig(this.config.buttonStyle) || PlayButtonsController.DEFAULTS, 'style', true);
        this.#saveCoreProperties();
        this.reloadAssets();
        if (window.IsVisible && window.Width > 0 && window.Height > 0) {
            this.buildLayout(window.Width, window.Height);
        } else {
            this.#layoutDirty = true;
        }
        return true;
    }

    #hasAnyButtonIcon(dirPath) {
        const base = dirPath.endsWith('\\') ? dirPath : `${dirPath}\\`;
        return Boolean(
            this.findIconExt(base, 'stop') ||
            this.findIconExt(base, 'play') ||
            this.findIconExt(base, 'previous') ||
            this.findIconExt(base, 'next')
        );
    }

    #resolveButtonsBaseDir() {
        const ensureSlash = (p) => (typeof p === 'string' && p) ? ((p.endsWith('\\') || p.endsWith('/')) ? p : `${p}\\`) : '';
        const foobarBase = ensureSlash(fb.FoobarPath);
        const compBase   = ensureSlash(fb.ComponentPath);

        const rawCandidates = [
            `${this.#profileBase}buttons\\`,
            `${this.#profileBase}profile\\buttons\\`,
            (foobarBase ? `${foobarBase}profile\\buttons\\` : ''),
            (foobarBase ? `${foobarBase}buttons\\` : ''),
            (compBase ? `${compBase}samples\\complete\\images\\profile\\buttons\\` : ''),
            (compBase ? `${compBase}samples\\complete\\images\\buttons\\` : ''),
            (compBase ? `${compBase}samples\\complete\\images\\` : '')
        ].filter(Boolean);

        for (let dir of rawCandidates) {
            if (!dir.endsWith('\\')) dir += '\\';
            const cleanDir = GdiUtils.sanitizePath(dir);
            if (utils.IsDirectory(cleanDir)) {
                if (this.#hasAnyButtonIcon(dir)) return dir;
                const sep = cleanDir.endsWith('\\') ? '' : '\\';
                const subdirs = utils.Glob(`${cleanDir}${sep}*`, 0);
                if (Array.isArray(subdirs)) {
                    for (const s of subdirs) {
                        if (typeof s !== 'string') continue;
                        const cleanSub = GdiUtils.sanitizePath(s);
                        const folderName = GdiUtils.basename(cleanSub);
                        if (folderName === '.' || folderName === '..') continue;
                        if (utils.IsDirectory(cleanSub) && this.#hasAnyButtonIcon(`${cleanSub}\\`)) {
                            return dir;
                        }
                    }
                }
            }
        }
        return `${this.#profileBase}buttons\\`;
    }

    findIconExt(baseDir, baseName) {
        const names = [baseName];
        if (baseName.startsWith('previous')) {
            names.push(baseName.replace('previous', 'prev'));
        } else if (baseName.startsWith('prev')) {
            names.push(baseName.replace('prev', 'previous'));
        }

        for (const n of names) {
            for (const ext of PlayButtonsController.EXTENSIONS) {
                const fullPath = `${baseDir}${n}${ext}`;
                if (utils.IsFile(fullPath)) return { ext, name: n };
            }
        }
        return null;
    }

    scanButtonStyles(force = false) {
        if (this.#cachedStyles && !force) return this.#cachedStyles;
        const styleSet = new Set(['']);
        const cleanBase = GdiUtils.sanitizePath(this.buttonsBaseDir);
        try {
            if (utils.IsDirectory(cleanBase)) {
                const sep = cleanBase.endsWith('\\') ? '' : '\\';
                const subdirs = utils.Glob(`${cleanBase}${sep}*`, 0);
                if (Array.isArray(subdirs)) {
                    for (const s of subdirs) {
                        if (typeof s !== 'string') continue;
                        const cleanSub = GdiUtils.sanitizePath(s);
                        const folderName = GdiUtils.basename(cleanSub);
                        if (folderName === '.' || folderName === '..') continue;
                        if (utils.IsDirectory(cleanSub) && this.#hasAnyButtonIcon(`${cleanSub}\\`)) {
                            styleSet.add(folderName);
                        }
                    }
                }
            }
        } catch {}

        const styles = Array.from(styleSet).sort((a, b) => {
            if (a === b) return 0;
            if (a === '') return -1;
            if (b === '') return 1;
            return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
        });

        this.#cachedStyles = styles;
        return styles;
    }

    validateStyle(val) {
        if (typeof val !== 'string' || val === '') return PlayButtonsController.DEFAULTS.buttonStyle;
        return this.scanButtonStyles(false).includes(val) ? val : PlayButtonsController.DEFAULTS.buttonStyle;
    }

    getButtonImagePath(baseName, suffix = '') {
        const targetName = suffix ? `${baseName}${suffix}` : baseName;
        if (this.config.buttonStyle) {
            const styleDir = `${this.buttonsBaseDir}${this.config.buttonStyle}\\`;
            const found = this.findIconExt(styleDir, targetName);
            return found ? `${styleDir}${found.name}${found.ext}` : '';
        }
        const foundDef = this.findIconExt(this.buttonsBaseDir, targetName);
        return foundDef ? `${this.buttonsBaseDir}${foundDef.name}${foundDef.ext}` : '';
    }

    initButtons() {
        this.clearButtons();
        this.#items = [
            new PlayButton('stop',     'stop',     () => fb.Stop(),        'Stop'),
            new PlayButton('play',     'play',     () => fb.PlayOrPause(), 'Play'),
            new PlayButton('previous', 'previous', () => fb.Prev(),        'Previous'),
            new PlayButton('next',     'next',     () => fb.Next(),        'Next')
        ];
        this.reloadAssets();
        this.initTooltip();
    }

    reloadAssets() {
        for (const item of this.#items) item.loadAssets(this);
    }

    initTooltip() {
        if (this.#tooltip?.Dispose) {
            try { this.#tooltip.Dispose(); } catch {}
            this.#tooltip = null;
        }
        try {
            this.#tooltip = window.CreateTooltip('Segoe UI', this.scale(12));
            if (this.#tooltip) this.#tooltip.SetMaxWidth(this.scale(800));
        } catch {
            this.#tooltip = null;
        }
    }

    setTooltipText(text) {
        if (!this.#tooltip) return;
        if (this.#tooltip.Text !== text) {
            this.#tooltip.Text = text;
            if (text) {
                this.#tooltip.Activate();
            } else {
                this.#tooltip.Deactivate();
            }
        }
    }

    clearButtons() {
        for (const item of this.#items) item.dispose();
        this.#items = [];
        this.#hovered = null;
        this.#pressed = null;
        this.setTooltipText('');
        if (this.#tooltip?.Dispose) {
            try { this.#tooltip.Dispose(); } catch {}
            this.#tooltip = null;
        }
    }

    buildLayout(ww, wh) {
        this.#layoutDirty = false;
        if (ww <= 0 || wh <= 0 || this.#items.length < 4) return;
        this.#lastSizeW = ww;
        this.#lastSizeH = wh;

        const gap       = this.scale(this.config.paddingGap);
        const borderPad = this.scale(this.config.paddingBorder);
        const padL      = this.scale(this.config.padLeft);
        const padR      = this.scale(this.config.padRight);
        const padT      = this.scale(this.config.padTop);
        const padB      = this.scale(this.config.padBottom);

        const availX = borderPad + padL;
        const availY = borderPad + padT;
        const availW = Math.max(1, ww - (borderPad * 2) - padL - padR);
        const availH = Math.max(1, wh - (borderPad * 2) - padT - padB);

        let bsW = 0, bsH = 0, x = 0, y = 0;

        if (this.config.sizeMode === PlayButtonsController.SIZE_MODE.FILL_WIDTH) {
            bsW = Math.max(1, Math.floor((availW - (gap * 3)) / 4));
            bsH = this.config.stretchFill ? availH : Math.min(availH, this.scale(this.config.btnSize));
            x   = availX;

            if      (this.config.alignV === PlayButtonsController.ALIGN.TOP)    { y = availY; }
            else if (this.config.alignV === PlayButtonsController.ALIGN.MIDDLE) { y = Math.max(availY, availY + Math.floor((availH - bsH) / 2)); }
            else                                                               { y = Math.max(availY, availY + availH - bsH); }

        } else if (this.config.sizeMode === PlayButtonsController.SIZE_MODE.FIT_HEIGHT) {
            bsH = availH;
            bsW = Math.min(Math.max(1, Math.floor((availW - (gap * 3)) / 4)), this.scale(this.config.btnSize));
            y   = availY;
            const totalW = (bsW * 4) + (gap * 3);

            if      (this.config.alignH === PlayButtonsController.ALIGN.LEFT)   { x = availX; }
            else if (this.config.alignH === PlayButtonsController.ALIGN.CENTER) { x = Math.max(availX, availX + Math.floor((availW - totalW) / 2)); }
            else                                                               { x = Math.max(availX, availX + availW - totalW); }

        } else {
            const maxDimension = Math.min(availH, Math.floor((availW - (gap * 3)) / 4));
            const bs = Math.min(this.scale(this.config.btnSize), Math.max(1, maxDimension));
            bsW = bsH = bs;
            const totalW = (bsW * 4) + (gap * 3);

            if      (this.config.alignV === PlayButtonsController.ALIGN.TOP)    { y = availY; }
            else if (this.config.alignV === PlayButtonsController.ALIGN.MIDDLE) { y = Math.max(availY, availY + Math.floor((availH - bsH) / 2)); }
            else                                                               { y = Math.max(availY, availY + availH - bsH); }

            if      (this.config.alignH === PlayButtonsController.ALIGN.LEFT)   { x = availX; }
            else if (this.config.alignH === PlayButtonsController.ALIGN.CENTER) { x = Math.max(availX, availX + Math.floor((availW - totalW) / 2)); }
            else                                                               { x = Math.max(availX, availX + availW - totalW); }
        }

        const orderDef = PlayButtonsController.BUTTON_ORDERS[this.config.buttonOrder] || PlayButtonsController.BUTTON_ORDERS[0];
        const orderedItems = orderDef.order.map(id => this.#items.find(b => b.id === id)).filter(Boolean);

        for (let i = 0; i < orderedItems.length; i++) {
            orderedItems[i].updateBounds(x + (bsW + gap) * i, y, bsW, bsH, this);
        }

        this.#rebuildBezelLayer(ww, wh);
    }

    updatePlayState() {
        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;
        const isPlaying = fb.IsPlaying && !fb.IsPaused;
        if (this.#lastPlayingState === isPlaying) return;
        this.#lastPlayingState = isPlaying;

        const playBtn = this.#items.find(b => b.id === 'play');
        if (playBtn) {
            playBtn.tipText = isPlaying ? 'Pause' : 'Play';
            if (this.#hovered === playBtn) {
                this.setTooltipText(playBtn.tipText);
            }
            this.invalidateButton(playBtn);
        }
    }

    invalidateButton(btn) {
        if (!btn || btn.w <= 0 || btn.h <= 0 || !window.IsVisible || window.Width <= 0 || window.Height <= 0) return;
        window.RepaintRect(btn.x, btn.y, btn.w, btn.h);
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
                const dotIdx = f.lastIndexOf('.');
                if (dotIdx === -1) return false;
                const ext = f.substring(dotIdx).toLowerCase();
                return PlayButtonsController.EXTENSIONS.includes(ext);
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
        for (const ext of PlayButtonsController.EXTENSIONS) {
            if (lower.endsWith(ext) && utils.IsFile(`${base}${name}`)) return `${base}${name}`;
        }
        for (const ext of PlayButtonsController.EXTENSIONS) {
            const p = `${base}${name}${ext}`;
            if (utils.IsFile(p)) return p;
        }
        return null;
    }

    #disposeBezelLayer() {
        this.#bezelLayerKey = '';
        if (this.#bezelLayerRawBmp) {
            try { this.#bezelLayerRawBmp.Dispose(); } catch {}
            this.#bezelLayerRawBmp = null;
        }
        if (this.#bezelLayerBmp) {
            try { this.#bezelLayerBmp.Dispose(); } catch {}
            this.#bezelLayerBmp = null;
        }
    }

    loadBezel(showMissingToast = false) {
        const bezelToken = ++this.#bezelLoadToken;
        this.#bezelFailedKey = '';
        this.#disposeBezelLayer();

        if (!this.config.bezelEnabled || !this.config.bezelFile) {
            if (this.#bezelBmp) { try { this.#bezelBmp.Dispose(); } catch {} this.#bezelBmp = null; }
            this.requestRepaint();
            return;
        }

        const target = this.resolveBezelPath(this.config.bezelFile);
        if (!target) {
            if (this.#bezelBmp) { try { this.#bezelBmp.Dispose(); } catch {} this.#bezelBmp = null; }
            if (showMissingToast) {
                this.#showNotification(`Bezel not found: ${this.config.bezelFile}`);
            } else {
                this.requestRepaint();
            }
            return;
        }

        this.#imgLoader.load(target).then((img) => {
            if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE || bezelToken !== this.#bezelLoadToken || !this.config.bezelEnabled) {
                if (img) { try { img.Dispose(); } catch {} }
                return;
            }
            if (this.#bezelBmp) { try { this.#bezelBmp.Dispose(); } catch {} this.#bezelBmp = null; }
            this.#bezelFailedKey = '';
            this.#disposeBezelLayer();

            if (img && img.Width > 0 && img.Height > 0) {
                this.#bezelBmp = img;
            } else {
                if (img) { try { img.Dispose(); } catch {} }
                if (showMissingToast) {
                    this.#showNotification(`Failed to load bezel: ${this.config.bezelFile}`);
                }
            }
            if (window.IsVisible && window.Width > 0 && window.Height > 0) {
                this.#rebuildBezelLayer(window.Width, window.Height);
                this.requestRepaint();
            }
        });
    }

    onLoadImageDone(cookie, image) {
        if (this.#lifecycle === PlayButtonsController.LIFECYCLE.SHUTDOWN) {
            if (image) { try { image.Dispose(); } catch {} }
            return;
        }
        if (!this.#imgLoader.onLoadImageDone(cookie, image)) {
            if (image) { try { image.Dispose(); } catch {} }
        }
    }

    #rebuildBezelLayer(w, h) {
        if (!this.config.bezelEnabled || !this.#bezelBmp || w <= 0 || h <= 0) {
            this.#disposeBezelLayer();
            return;
        }

        const key = `${this.#bezelLoadToken}:${w}x${h}`;
        if (this.#bezelLayerBmp && this.#bezelLayerKey === key) return;
        if (this.#bezelFailedKey === key) return;

        this.#disposeBezelLayer();

        let bmp = null, g = null, failed = false;
        try {
            bmp = gdi.CreateImage(w, h);
            if (!bmp || bmp.Width <= 0 || bmp.Height <= 0) throw new Error('Unable to create bezel layer');

            g = bmp.GetGraphics();
            if (!g) throw new Error('Unable to obtain bezel graphics');

            g.SetInterpolationMode(7);
            try {
                g.DrawImage(this.#bezelBmp, 0, 0, w, h, 0, 0, this.#bezelBmp.Width, this.#bezelBmp.Height);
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
            this.#bezelLayerBmp = bmp;
            this.#bezelLayerKey = key;
            this.#bezelFailedKey = '';
            bmp = null;
            if (typeof this.#bezelLayerBmp.CreateRawBitmap === 'function') {
                try { this.#bezelLayerRawBmp = this.#bezelLayerBmp.CreateRawBitmap(); } catch { this.#bezelLayerRawBmp = null; }
            }
        } else {
            this.#bezelFailedKey = key;
        }

        if (bmp) {
            try { bmp.Dispose(); } catch {}
        }
    }

    cycleBezel(direction) {
        const bezelNames = this.listBezelNames(true);
        if (!bezelNames.length) {
            this.#showNotification('No bezels found in folder');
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
        this.saveBezelConfig();
        if (window.IsVisible && window.Width > 0 && window.Height > 0) {
            this.buildLayout(window.Width, window.Height);
        } else {
            this.#layoutDirty = true;
        }
        this.#showNotification(`Bezel: ${chosen}`);
    }

    cycleButtonStyle(direction) {
        const stylesList = this.scanButtonStyles(true);
        if (!stylesList || stylesList.length <= 1) {
            this.#showNotification('No subfolder icon packs found');
            return;
        }

        let currentIdx = stylesList.indexOf(this.config.buttonStyle);
        if (currentIdx === -1) currentIdx = 0;

        const nextIdx = (currentIdx + direction + stylesList.length) % stylesList.length;
        const selected = stylesList[nextIdx];
        this.#switchStylePack(selected);

        const label = selected === '' ? 'Default' : selected;
        this.#showNotification(`Style: ${label}`);
    }

    #showNotification(text) {
        if (this.#sliderTarget !== null) {
            this.#sliderTarget = null;
            this.#flushPendingSave();
        }
        this.#notifyText = text;
        if (this.#notifyTimeout) window.ClearTimeout(this.#notifyTimeout);
        this.#notifyTimeout = window.SetTimeout(() => {
            this.#notifyText = '';
            this.#notifyTimeout = null;
            if (this.#lifecycle === PlayButtonsController.LIFECYCLE.LIVE &&
                window.IsVisible && window.Width > 0 && window.Height > 0) {
                this.requestRepaint();
            }
        }, 1500);
        this.requestRepaint();
    }

    // ========================================================================================
    // INTERACTIVE PADDING SLIDER HUD
    // ========================================================================================
    #getSliderMeta(target) {
        switch (target) {
            case 'PaddingGap':    return { key: 'paddingGap',    label: 'Padding Gap',    min: 0, max: 300, unit: 'px', step: 1, group: 'style' };
            case 'PaddingBorder': return { key: 'paddingBorder', label: 'Padding Border', min: 0, max: 300, unit: 'px', step: 1, group: 'style' };
            case 'PadLeft':       return { key: 'padLeft',       label: 'Left Padding',   min: 0, max: 100, unit: 'px', step: 1, group: 'bezel' };
            case 'PadRight':      return { key: 'padRight',      label: 'Right Padding',  min: 0, max: 100, unit: 'px', step: 1, group: 'bezel' };
            case 'PadTop':        return { key: 'padTop',        label: 'Top Padding',    min: 0, max: 100, unit: 'px', step: 1, group: 'bezel' };
            case 'PadBottom':     return { key: 'padBottom',     label: 'Bottom Padding', min: 0, max: 100, unit: 'px', step: 1, group: 'bezel' };
            default:              return null;
        }
    }

    setSliderTarget(target) {
        if (this.#sliderTarget === target) return;
        this.#sliderTarget = target;
        if (target === null) this.#flushPendingSave();
        this.requestRepaint();
    }

    #requestSaveSlider() {
        if (this.#saveTimeout) {
            window.ClearTimeout(this.#saveTimeout);
            this.#saveTimeout = null;
        }
        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;

        this.#saveTimeout = window.SetTimeout(() => {
            this.#saveTimeout = null;
            if (this.#lifecycle === PlayButtonsController.LIFECYCLE.SHUTDOWN) return;
            this.saveStyleConfig(this.config.buttonStyle);
            this.#saveCoreProperties();
            this.saveBezelConfig();
        }, 250);
    }

    #setSliderValue(target, val) {
        const meta = this.#getSliderMeta(target);
        if (!meta) return;
        SettingsSchema.setField(this.config, meta.key, GdiUtils.clamp(val, meta.min, meta.max), false);
        this.#requestSaveSlider();
        if (window.IsVisible && window.Width > 0 && window.Height > 0) {
            this.buildLayout(window.Width, window.Height);
            this.requestRepaint();
        } else {
            this.#layoutDirty = true;
        }
    }

    onMouseWheel(step) {
        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return false;
        if (!Number.isFinite(step) || step === 0) return false;
        if (!this.#sliderTarget) return false;
        const meta = this.#getSliderMeta(this.#sliderTarget);
        if (!meta) return false;
        const inc = utils.IsKeyPressed(0x10) ? 5 : meta.step;
        this.#setSliderValue(this.#sliderTarget, this.config[meta.key] + (step > 0 ? inc : -inc));
        return true;
    }

    #drawSliderHud(gr, w, h) {
        const meta = this.#getSliderMeta(this.#sliderTarget);
        if (!meta || w <= 0 || h <= 0) return;

        const pad2 = this.scale(2);
        const pad4 = this.scale(4);
        const pad8 = this.scale(8);
        const pillPadX = this.scale(10);

        const maxBarW = Math.max(10, w - pillPadX * 2);
        const barW = Math.min(maxBarW, Math.min(this.scale(220), Math.max(this.scale(40), Math.round(w * 0.6))));
        const barH = Math.max(3, this.scale(6));
        const bx = Math.max(0, Math.floor((w - barW) / 2));
        const lH = Math.max(14, this.scale(20));
        const by = Math.max(0, Math.min(h - barH - pad2, Math.max(lH + pad2, h - Math.max(16, this.scale(24)))));
        const val = this.config[meta.key];
        const ratio = meta.max > meta.min ? GdiUtils.clamp((val - meta.min) / (meta.max - meta.min), 0, 1) : 0;
        const label = `${meta.label}: ${val}${meta.unit}`;

        const hudFont = this.fonts.get('Segoe UI', Math.max(9, this.scale(12)), 0);
        const textW = hudFont ? GdiUtils.measureTextWidth(gr, label, hudFont, barW) : barW;
        const pillInnerW = Math.max(barW, textW);
        const pillW = Math.min(w, pillInnerW + pillPadX * 2);
        const pillX = Math.max(0, Math.floor((w - pillW) / 2));
        const pillY = Math.max(0, by - lH - pad4);
        const pillH = Math.min(h - pillY, lH + barH + pad8);

        gr.FillSolidRect(pillX, pillY, pillW, pillH, GdiUtils.RGBA(0, 0, 0, 175));
        gr.FillSolidRect(bx, by, barW, barH, GdiUtils.RGBA(255, 255, 255, 60));
        gr.FillSolidRect(bx, by, Math.floor(barW * ratio), barH, GdiUtils.RGBA(255, 255, 255, 180));
        if (hudFont) {
            gr.SetTextRenderingHint(4);
            try {
                gr.DrawString(label, hudFont, GdiUtils.RGBA(255, 255, 255, 230), 0, Math.max(0, by - lH - pad2), w, lH, 0x11000000);
            } finally {
                try { gr.SetTextRenderingHint(0); } catch {}
            }
        }
    }

    onSize(dpiChanged = false) {
        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;
        if (window.Width <= 0 || window.Height <= 0) {
            this.#wasHidden = true;
            if (this.#repaintTimer) {
                window.ClearTimeout(this.#repaintTimer);
                this.#repaintTimer = null;
            }
            return;
        }
        this.#wasHidden = false;
        if (dpiChanged) {
            this.onFontChanged(true);
            return;
        }
        if (window.Width !== this.#lastSizeW || window.Height !== this.#lastSizeH) {
            this.#layoutDirty = true;
            this.requestRepaint();
        }
    }

    onPaint(gr) {
        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE || !gr || window.Width <= 0 || window.Height <= 0) return;
        if (!window.IsVisible) return;

        if (this.#wasHidden || this.#layoutDirty) {
            this.#wasHidden = false;
            if (this.#layoutDirty || window.Width !== this.#lastSizeW || window.Height !== this.#lastSizeH) {
                this.buildLayout(window.Width, window.Height);
            }
        }

        if (this.config.useBgColor) {
            gr.FillSolidRect(0, 0, window.Width, window.Height, this.config.bgColor);
        } else if (!window.IsTransparent) {
            gr.FillSolidRect(0, 0, window.Width, window.Height, this.#getSafeUIColour());
        }

        for (const item of this.#items) item.draw(gr);

        if (this.config.bezelEnabled && this.#bezelBmp) {
            const bezelKey = `${this.#bezelLoadToken}:${window.Width}x${window.Height}`;
            if (this.#bezelFailedKey !== bezelKey &&
                (!this.#bezelLayerBmp || this.#bezelLayerKey !== bezelKey)) {
                this.#rebuildBezelLayer(window.Width, window.Height);
            }
            if (this.#bezelLayerRawBmp && typeof gr.GdiAlphaBlend === 'function') {
                gr.GdiAlphaBlend(this.#bezelLayerRawBmp, 0, 0, window.Width, window.Height, 0, 0, window.Width, window.Height, 255);
            } else if (this.#bezelLayerBmp) {
                gr.DrawImage(this.#bezelLayerBmp, 0, 0, window.Width, window.Height, 0, 0, window.Width, window.Height, 0, 255);
            }
        }

        if (this.#sliderTarget) {
            this.#drawSliderHud(gr, window.Width, window.Height);
        } else if (this.#notifyText) {
            const notifyFont = this.fonts.get('Segoe UI Semibold', Math.max(8, this.scale(11)), 0);
            if (notifyFont) {
                const boxH = Math.min(window.Height, Math.max(20, this.scale(24)));
                const maxW = Math.max(10, window.Width - this.scale(20));
                const measured = GdiUtils.measureTextWidth(gr, this.#notifyText, notifyFont, this.scale(130));
                const boxW = Math.min(maxW, Math.max(this.scale(130), measured + this.scale(24)));
                const bx = Math.max(0, Math.floor((window.Width - boxW) / 2));
                const by = Math.max(0, window.Height - Math.max(boxH, this.scale(30)));
                gr.FillSolidRect(bx, by, boxW, boxH, GdiUtils.RGBA(0, 0, 0, 190));
                gr.SetTextRenderingHint(4);
                try {
                    gr.DrawString(this.#notifyText, notifyFont, GdiUtils.RGBA(255, 255, 255, 240), bx, by, boxW, boxH, 0x11000000);
                } finally {
                    try { gr.SetTextRenderingHint(0); } catch {}
                }
            }
        }
    }

    onMouseMove(mx, my, mask) {
        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;
        if (this.#layoutDirty && window.Width > 0 && window.Height > 0) {
            this.buildLayout(window.Width, window.Height);
        }

        let hit = null;
        for (const item of this.#items) {
            if (item.contains(mx, my)) { hit = item; break; }
        }

        if (this.#pressed && mask !== undefined && !(mask & 1)) {
            this.#pressed.state = (hit === this.#pressed) ? 'hover' : 'normal';
            this.invalidateButton(this.#pressed);
            this.#pressed = null;
        }

        if (this.#hovered !== hit) {
            const oldHovered = this.#hovered;
            if (oldHovered) {
                oldHovered.state = 'normal';
                this.invalidateButton(oldHovered);
            }

            if (hit) {
                hit.state = (this.#pressed === hit) ? 'down' : 'hover';
                this.setTooltipText(hit.tipText);
                this.invalidateButton(hit);
            } else {
                this.setTooltipText('');
            }
            this.#hovered = hit;
        }
    }

    onMouseDown(mx, my) {
        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;
        if (this.#layoutDirty && window.Width > 0 && window.Height > 0) {
            this.buildLayout(window.Width, window.Height);
        }
        if (this.#sliderTarget) {
            this.setSliderTarget(null);
            return;
        }
        if (!this.#hovered || !this.#hovered.contains(mx, my)) {
            this.onMouseMove(mx, my);
        }
        if (this.#hovered) {
            this.#pressed = this.#hovered;
            this.#hovered.state = 'down';
            this.invalidateButton(this.#hovered);
        }
    }

    onMouseUp(mx, my) {
        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;
        if (this.#pressed) {
            const btn = this.#pressed;
            this.#pressed = null;
            if (btn.contains(mx, my) && btn.onClick) {
                btn.onClick();
            }
            if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;
            btn.state = (this.#hovered === btn) ? 'hover' : 'normal';
            this.invalidateButton(btn);
        }
    }

    onMouseLeave() {
        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;
        let needsRepaint = false;
        if (this.#hovered) {
            this.#hovered.state = 'normal';
            this.invalidateButton(this.#hovered);
            this.#hovered = null;
            needsRepaint = true;
        }
        if (this.#pressed) {
            this.#pressed.state = 'normal';
            this.invalidateButton(this.#pressed);
            this.#pressed = null;
            needsRepaint = true;
        }
        if (needsRepaint) this.setTooltipText('');
    }

    onFocus(isFocused) {
        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;
        if (isFocused) this.requestRepaint();
    }

    onKeyDown(vkey) {
        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return false;
        if (vkey === 0x1B && this.#sliderTarget) {
            this.setSliderTarget(null);
            return true;
        }
        if (this.#sliderTarget && !utils.IsKeyPressed(0x11) && !utils.IsKeyPressed(0x12)) {
            if (vkey === 0x26 || vkey === 0x27) return this.onMouseWheel(1);
            if (vkey === 0x28 || vkey === 0x25) return this.onMouseWheel(-1);
        }
        if (utils.IsKeyPressed(0x11) && !utils.IsKeyPressed(0x10) && !utils.IsKeyPressed(0x12)) {
            if (vkey === 0x26) { this.cycleBezel(-1); return true; }
            if (vkey === 0x28) { this.cycleBezel(1);  return true; }
            if (vkey === 0x25) { this.cycleButtonStyle(-1); return true; }
            if (vkey === 0x27) { this.cycleButtonStyle(1);  return true; }
        }
        return false;
    }

    onColoursChanged() {
        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;
        if (!this.config.useBgColor && !this.config.useTint) {
            for (const item of this.#items) {
                if (item.usesFallback) item.invalidateScaledCache();
            }
        }
        if (window.IsVisible && window.Width > 0 && window.Height > 0) {
            this.buildLayout(window.Width, window.Height);
            this.requestRepaint();
        } else {
            this.#layoutDirty = true;
        }
    }

    onFontChanged(deferRepaint = false) {
        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;
        const dpiChanged = GdiUtils.refreshDpi();
        this.fonts.clear();
        for (const item of this.#items) {
            if (dpiChanged || item.usesFallback) item.invalidateScaledCache();
        }
        this.initTooltip();
        if (deferRepaint || !window.IsVisible || window.Width <= 0 || window.Height <= 0) {
            this.#layoutDirty = true;
            this.requestRepaint();
        } else {
            this.buildLayout(window.Width, window.Height);
            this.requestRepaint();
        }
    }

    loadPreset(slot) {
        if (slot < 1 || slot > 3) return;
        const raw = window.GetProperty(`Buttons: Preset${slot}`, null);
        if (!raw) return;
        try {
            const parsed = JSON.parse(raw);
            const src = (parsed && parsed.config) ? parsed.config : parsed;
            if (!src || typeof src !== 'object') return;

            this.#flushPendingSave();
            const prevBezelFolder = this.config.bezelFolder;
            this.saveStyleConfig(this.config.buttonStyle);

            if (Object.prototype.hasOwnProperty.call(src, 'buttonStyle')) {
                this.scanButtonStyles(true);
                const validatedStyle = this.validateStyle(src.buttonStyle);
                SettingsSchema.setField(this.config, 'buttonStyle', validatedStyle);
            }
            SettingsSchema.applyGroup(this.config, src, 'style', true);
            SettingsSchema.applyGroup(this.config, src, 'bezel', true);

            if (!this.config.bezelFolder || !utils.IsDirectory(this.resolveProfileFolder(this.config.bezelFolder))) {
                this.config.bezelFolder = prevBezelFolder || PlayButtonsController.DEFAULTS.bezelFolder;
            }

            this.#cachedBezelImages = null;
            this.#cachedBezelFolder = null;
            this.#saveCoreProperties();
            this.saveStyleConfig(this.config.buttonStyle);
            this.saveBezelConfig();
            this.loadBezel(true);
            this.reloadAssets();
            if (window.IsVisible && window.Width > 0 && window.Height > 0) {
                this.buildLayout(window.Width, window.Height);
            } else {
                this.#layoutDirty = true;
            }
            this.#showNotification(`Loaded Preset ${slot}`);
        } catch {}
    }

    savePreset(slot) {
        if (slot < 1 || slot > 3) return;
        this.#flushPendingSave();
        const payload = {
            version: 1,
            config: {
                ...SettingsSchema.captureGroup(this.config, 'style'),
                ...SettingsSchema.captureGroup(this.config, 'bezel'),
                buttonStyle: this.config.buttonStyle
            }
        };
        window.SetProperty(`Buttons: Preset${slot}`, JSON.stringify(payload));
        this.#showNotification(`Saved Preset ${slot}`);
    }

    // ========================================================================================
    // CONTEXT MENU (DECLARATIVE MENU BUILDER)
    // ========================================================================================
    showContextMenu(x, y) {
        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return false;
        if (this.#sliderTarget) {
            this.setSliderTarget(null);
        }

        const cfg = this.config;
        const m = new MenuBuilder();
        let dirty = false;

        const commitStyle = (reload = false, invalidateScaled = false, fallbackOnly = false) => {
            if (reload) {
                this.reloadAssets();
            } else if (invalidateScaled) {
                for (const item of this.#items) {
                    if (!fallbackOnly || item.usesFallback) item.invalidateScaledCache();
                }
            }
            this.saveStyleConfig(cfg.buttonStyle);
            dirty = true;
        };

        // 4. View
        m.addSubMenu('View', (viewM) => {
            viewM.addItem('Fixed (Size Box)', () => {
                SettingsSchema.setField(cfg, 'sizeMode', PlayButtonsController.SIZE_MODE.FIXED);
                commitStyle();
            }, { radio: cfg.sizeMode === PlayButtonsController.SIZE_MODE.FIXED });
            viewM.addItem('Fill Width (Tile Horizontally)', () => {
                SettingsSchema.setField(cfg, 'sizeMode', PlayButtonsController.SIZE_MODE.FILL_WIDTH);
                commitStyle();
            }, { radio: cfg.sizeMode === PlayButtonsController.SIZE_MODE.FILL_WIDTH });
            viewM.addItem('Fit Height (Fill Height)', () => {
                SettingsSchema.setField(cfg, 'sizeMode', PlayButtonsController.SIZE_MODE.FIT_HEIGHT);
                commitStyle();
            }, { radio: cfg.sizeMode === PlayButtonsController.SIZE_MODE.FIT_HEIGHT });

            viewM.addSeparator();

            viewM.addItem('Maintain Aspect Ratio', () => {
                if (cfg.stretchFill) {
                    SettingsSchema.setField(cfg, 'stretchFill', false);
                    commitStyle(false, true);
                }
            }, { radio: !cfg.stretchFill });
            viewM.addItem('Stretch to Fill Panel (Full Area)', () => {
                if (!cfg.stretchFill) {
                    SettingsSchema.setField(cfg, 'stretchFill', true);
                    commitStyle(false, true);
                }
            }, { radio: cfg.stretchFill });

            viewM.addSeparator();

            viewM.addSubMenu('Horizontal Alignment', (h) => {
                ['Left', 'Centre', 'Right'].forEach((lbl, i) => {
                    h.addItem(lbl, () => {
                        SettingsSchema.setField(cfg, 'alignH', i);
                        commitStyle();
                    }, { radio: cfg.alignH === i });
                });
            }, cfg.sizeMode === PlayButtonsController.SIZE_MODE.FILL_WIDTH);

            viewM.addSubMenu('Vertical Alignment', (v) => {
                ['Top', 'Middle', 'Bottom'].forEach((lbl, i) => {
                    v.addItem(lbl, () => {
                        SettingsSchema.setField(cfg, 'alignV', i);
                        commitStyle();
                    }, { radio: cfg.alignV === i });
                });
            }, cfg.sizeMode === PlayButtonsController.SIZE_MODE.FIT_HEIGHT);
        });

        m.addSeparator();

        // 6. Appearance
        const stylesList = this.scanButtonStyles(true);
        const hasRootIcons = this.findIconExt(this.buttonsBaseDir, 'play') !== null;

        m.addSubMenu('Appearance', (appearM) => {
            appearM.addSubMenu('Button Style', (sty) => {
                stylesList.forEach((styleName) => {
                    const label = styleName === '' ? (hasRootIcons ? 'Default (Root Folder)' : 'Default') : styleName;
                    sty.addItem(label, () => {
                        if (this.#switchStylePack(styleName)) this.requestRepaint();
                    }, { radio: styleName === cfg.buttonStyle });
                });
                if (stylesList.length <= 1) {
                    sty.addSeparator();
                    sty.addItem('No subfolder icon packs found', null, { disabled: true });
                }
            });

            appearM.addSubMenu('Button Order', (ordM) => {
                PlayButtonsController.BUTTON_ORDERS.forEach((bo) => {
                    ordM.addItem(bo.label, () => {
                        SettingsSchema.setField(cfg, 'buttonOrder', bo.id);
                        commitStyle();
                    }, { radio: cfg.buttonOrder === bo.id });
                });
            });

            appearM.addSubMenu('Button Size', (s) => {
                const presets = [
                    [PlayButtonsController.SIZE_PRESETS.SMALL,  `Small (${PlayButtonsController.SIZE_PRESETS.SMALL}px)`],
                    [PlayButtonsController.SIZE_PRESETS.MEDIUM, `Medium (${PlayButtonsController.SIZE_PRESETS.MEDIUM}px)`],
                    [PlayButtonsController.SIZE_PRESETS.LARGE,  `Large (${PlayButtonsController.SIZE_PRESETS.LARGE}px)`],
                    [PlayButtonsController.SIZE_PRESETS.XL,     `Extra Large (${PlayButtonsController.SIZE_PRESETS.XL}px)`]
                ];
                const presetVals = presets.map(p => p[0]);
                for (const [val, lbl] of presets) {
                    s.addItem(lbl, () => {
                        SettingsSchema.setField(cfg, 'btnSize', val);
                        commitStyle();
                    }, { radio: cfg.btnSize === val });
                }
                s.addSeparator();
                s.addItem(`Custom (${cfg.btnSize}px)...`, () => {
                    const val = GdiUtils.prompt('Enter button size (16-512 pixels):', 'Custom Size', cfg.btnSize);
                    if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;
                    if (val !== null) {
                        const trimmed = val.trim();
                        if (trimmed !== '') {
                            const parsed = Number(trimmed);
                            if (Number.isFinite(parsed)) {
                                const newSize = GdiUtils.clamp(Math.round(parsed), 16, 512);
                                if (newSize !== cfg.btnSize) {
                                    SettingsSchema.setField(cfg, 'btnSize', newSize);
                                    commitStyle();
                                }
                            }
                        }
                    }
                }, { radio: !presetVals.includes(cfg.btnSize) });
            });

            appearM.addSeparator();

            appearM.addSubMenu('Colours & Tint', (col) => {
                const pickColor = (key) => {
                    let picked = null;
                    try {
                        picked = utils.ColourPicker(window.ID, cfg[key]);
                    } catch { return; }
                    if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;
                    if (picked !== null && picked !== undefined && picked !== -1) {
                        const next = (picked | 0xFF000000) >>> 0;
                        if (next !== cfg[key]) {
                            SettingsSchema.setField(cfg, key, next);
                            commitStyle(key !== 'bgColor', key === 'bgColor', key === 'bgColor');
                        }
                    }
                };
                col.addItem('Enable Custom Tint', () => {
                    SettingsSchema.setField(cfg, 'useTint', !cfg.useTint);
                    commitStyle(true);
                }, { checked: cfg.useTint });
                col.addSeparator();
                col.addItem('Set Normal Color...', () => pickColor('colorNormal'), { disabled: !cfg.useTint });
                col.addItem('Set Hover Color...',  () => pickColor('colorHover'),  { disabled: !cfg.useTint });
                col.addItem('Set Click Color...',  () => pickColor('colorDown'),   { disabled: !cfg.useTint });
                col.addSeparator();
                col.addItem('Enable Background Colour', () => {
                    SettingsSchema.setField(cfg, 'useBgColor', !cfg.useBgColor);
                    commitStyle(false, true, true);
                }, { checked: cfg.useBgColor });
                col.addItem('Set Background Color...', () => pickColor('bgColor'), { disabled: !cfg.useBgColor });
            });

            appearM.addSubMenu('Frame / Padding', (frameM) => {
                frameM.addSubMenu('Bezel / Overlay', (bez) => {
                    const bezelNamesList = this.listBezelNames();
                    const curClean = this.#stripBezelExt(cfg.bezelFile).toLowerCase();
                    const bezelActive = Boolean(cfg.bezelEnabled && curClean);
                    const selIdx = bezelActive
                        ? bezelNamesList.findIndex(n => n.toLowerCase() === curClean)
                        : -1;

                    bez.addItem('Enable Bezel Frame', () => {
                        SettingsSchema.setField(cfg, 'bezelEnabled', !cfg.bezelEnabled);
                        if (cfg.bezelEnabled && !cfg.bezelFile && bezelNamesList.length > 0) {
                            SettingsSchema.setField(cfg, 'bezelFile', bezelNamesList[0]);
                        }
                        this.loadBezel(true);
                        this.saveBezelConfig();
                        dirty = true;
                    }, { checked: bezelActive, disabled: !cfg.bezelFile && bezelNamesList.length === 0 });
                    bez.addSeparator();

                    bez.addItem('None (No Bezel)', () => {
                        if (cfg.bezelEnabled || cfg.bezelFile) {
                            SettingsSchema.setField(cfg, 'bezelEnabled', false);
                            SettingsSchema.setField(cfg, 'bezelFile', '');
                            this.loadBezel();
                            this.saveBezelConfig();
                            dirty = true;
                        }
                    }, { radio: !bezelActive });

                    bezelNamesList.forEach((name, bi) => {
                        bez.addItem(name, () => {
                            SettingsSchema.setField(cfg, 'bezelEnabled', true);
                            SettingsSchema.setField(cfg, 'bezelFile', name);
                            this.loadBezel(true);
                            this.saveBezelConfig();
                            dirty = true;
                        }, { radio: selIdx === bi });
                    });

                    bez.addSeparator();
                    bez.addItem('Set Bezel Folder...', () => {
                        const f = GdiUtils.prompt('Enter folder path containing bezel/overlay images:', 'Set Bezel Folder', cfg.bezelFolder);
                        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;
                        if (f !== null) {
                            const cleaned = GdiUtils.sanitizePath(f);
                            const resolved = this.resolveProfileFolder(cleaned);
                            if (resolved && utils.IsDirectory(resolved)) {
                                SettingsSchema.setField(cfg, 'bezelFolder', cleaned);
                                this.#cachedBezelImages = null;
                                this.#cachedBezelFolder = null;
                                this.loadBezel(true);
                                this.saveBezelConfig();
                                dirty = true;
                            } else if (cleaned) {
                                this.#showNotification('Bezel folder not found');
                            }
                        }
                    });
                    bez.addItem('Reload Bezel List', () => {
                        this.#cachedBezelImages = null;
                        this.#cachedBezelFolder = null;
                        this.loadBezel(true);
                        dirty = true;
                    });
                });

                frameM.addSubMenu('Padding', (padM) => {
                    padM.addItem(`Padding Gap: ${cfg.paddingGap}px...`,       () => this.setSliderTarget('PaddingGap'));
                    padM.addItem(`Padding Border: ${cfg.paddingBorder}px...`, () => this.setSliderTarget('PaddingBorder'));
                    padM.addSeparator();
                    padM.addItem(`Left padding... (${cfg.padLeft}px)`,     () => this.setSliderTarget('PadLeft'));
                    padM.addItem(`Right padding... (${cfg.padRight}px)`,   () => this.setSliderTarget('PadRight'));
                    padM.addItem(`Top padding... (${cfg.padTop}px)`,       () => this.setSliderTarget('PadTop'));
                    padM.addItem(`Bottom padding... (${cfg.padBottom}px)`, () => this.setSliderTarget('PadBottom'));
                });
            });
        });

        // 7. Presets
        m.addSubMenu('Presets', (presetM) => {
            presetM.addSubMenu('Load', (loadM) => {
                [1, 2, 3].forEach((i) => {
                    const hasPreset = Boolean(window.GetProperty(`Buttons: Preset${i}`, null));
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

        // 9. Maintenance
        m.addSubMenu('Maintenance', (maintM) => {
            maintM.addItem('Reset Current Style to Defaults', () => {
                this.#flushPendingSave();
                SettingsSchema.applyGroup(cfg, PlayButtonsController.DEFAULTS, 'style', true);
                this.#saveCoreProperties();
                commitStyle(true);
            });
            maintM.addItem('Factory Reset (All Styles & Overlays)...', () => {
                const confirm = GdiUtils.prompt('Type YES to perform a factory reset (resets all styles, button sets, presets, and overlays):', 'Confirm Factory Reset', '');
                if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return;
                if (confirm?.trim().toUpperCase() === 'YES') {
                    this.#flushPendingSave();
                    const allStyles = this.scanButtonStyles(true);
                    for (const st of allStyles) window.SetProperty(this.#styleConfigKey(st), null);
                    window.SetProperty(this.#styleConfigKey(''), null);
                    for (let p = 1; p <= 3; p++) window.SetProperty(`Buttons: Preset${p}`, null);

                    SettingsSchema.setField(cfg, 'buttonStyle', PlayButtonsController.DEFAULTS.buttonStyle);
                    SettingsSchema.applyGroup(cfg, PlayButtonsController.DEFAULTS, 'style', true);
                    SettingsSchema.applyGroup(cfg, PlayButtonsController.DEFAULTS, 'bezel', true);
                    this.#saveCoreProperties();
                    this.#cachedBezelImages = null;
                    this.#cachedBezelFolder = null;
                    this.#cachedStyles = null;
                    this.saveBezelConfig();
                    this.loadBezel();
                    commitStyle(true);
                }
            });
        });

        m.track(x, y);

        if (this.#lifecycle !== PlayButtonsController.LIFECYCLE.LIVE) return true;

        if (dirty) {
            if (window.IsVisible && window.Width > 0 && window.Height > 0) {
                this.buildLayout(window.Width, window.Height);
                this.requestRepaint();
            } else {
                this.#layoutDirty = true;
            }
        }
        return true;
    }

    dispose() {
        if (this.#lifecycle === PlayButtonsController.LIFECYCLE.SHUTDOWN) return;
        this.#lifecycle = PlayButtonsController.LIFECYCLE.SHUTDOWN;
        this.#bezelLoadToken++;
        this.#imgLoader.clear();
        if (this.#initTimer) {
            window.ClearTimeout(this.#initTimer);
            this.#initTimer = null;
        }
        if (this.#repaintTimer) {
            window.ClearTimeout(this.#repaintTimer);
            this.#repaintTimer = null;
        }
        if (this.#notifyTimeout) {
            window.ClearTimeout(this.#notifyTimeout);
            this.#notifyTimeout = null;
        }
        this.#flushPendingSave();
        this.clearButtons();
        if (this.#bezelBmp) { try { this.#bezelBmp.Dispose(); } catch {} this.#bezelBmp = null; }
        this.#disposeBezelLayer();
        this.#bezelFailedKey = '';
        this.fonts.clear();
        this.#cachedBezelImages = null;
        this.#cachedBezelFolder = null;
        this.#cachedStyles = null;
        this.#sliderTarget = null;
        this.#notifyText = '';
        this.#lastPlayingState = null;
        this.#lastSizeW = 0;
        this.#lastSizeH = 0;
    }
}

// ============================================================================================
// 4. SMP GLOBAL CALLBACK DISPATCH
// ============================================================================================
const app = new PlayButtonsController();

function on_size() {
    app.onSize(GdiUtils.refreshDpi());
}

function on_paint(gr) {
    app.onPaint(gr);
}

function on_focus(is_focused) {
    app.onFocus(is_focused);
}

function on_playback_new_track() {
    app.updatePlayState();
}

function on_playback_stop(reason) {
    if (reason !== 2) app.updatePlayState();
}

function on_playback_pause() {
    app.updatePlayState();
}

function on_playback_starting() {
    app.updatePlayState();
}

function on_mouse_move(x, y, mask) {
    app.onMouseMove(x, y, mask);
}

function on_mouse_leave() {
    app.onMouseLeave();
}

function on_mouse_lbtn_down(x, y) {
    app.onMouseDown(x, y);
}

function on_mouse_lbtn_dblclk(x, y) {
    app.onMouseDown(x, y);
}

function on_mouse_lbtn_up(x, y) {
    app.onMouseUp(x, y);
}

function on_mouse_wheel(step) {
    return app.onMouseWheel(step);
}

function on_key_down(vkey) {
    return app.onKeyDown(vkey);
}

function on_colours_changed() {
    app.onColoursChanged();
}

function on_font_changed() {
    app.onFontChanged();
}

function on_load_image_done(cookie, image, image_path) {
    app.onLoadImageDone(cookie, image);
}

function on_mouse_rbtn_up(x, y, mask) {
    if (!app?.isLive) return false;
    if (mask & 4) return false;
    return app.showContextMenu(x, y);
}

function on_script_unload() {
    if (app && typeof app.dispose === 'function') app.dispose();
}

// Initialize Controller
app.init();