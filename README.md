# Cyberman-Dynamic Skin Theme for Foobar2000 2.0+ (64-bit)

![Foobar2000](https://img.shields.io/badge/Foobar2000-v2.x-blue)
![Component](https://img.shields.io/badge/Spider%20Monkey%20Panel-x64-green)
![License](https://img.shields.io/badge/License-Personal%20Use-lightgrey)
![Status](https://img.shields.io/badge/Status-Active-brightgreen)
[![Ko-fi](https://img.shields.io/badge/Ko--fi-FF5E5B?logo=ko-fi&logoColor=white)](https://ko-fi.com/led_jbw)

**Cyberman-Dynamic** is a clean, modern Foobar2000 skin built on the **Default User Interface (DUI)** for **Foobar2000 2.0+ 64-bit**, designed for **portable mode**. Easy to customize.

It features a **dynamic colour scheme based on album artwork**, custom playback controls, multiple VU meter skins, and configurable spectrum and layout presets.

> **Last updated:** 1 Jan 2027 Fix's. OmniRack Theme added. Bug Fix's. Added MilkDrop2 and ESLyric. Updated componets. Script Rewrite upgrade. Bezel and overlay effects added to my scripts. +more

---

## Features

* Dynamic colour scheme derived from the currently playing album art
* Multiple layouts with custom spectrum analyzer presets
* Custom play buttons(4 styles, can add custom sets, folder and 5 icons)
* Volume Knob, custom colour themes
* Disk spinner panel (album art or CD-style disc)
* Artwork blur panel
* Multiple VU meter skins
* Right-click configuration options on custom panels
* 4 Themes

**Display notes:**

* Default layout is designed for **1440p** displays
* You may need to resize layout boxes for other resolutions

---

## Screenshots

![Main layout](screenshots/cyberman-dynamic.png)


<p float="left">
  <img src="https://raw.githubusercontent.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/refs/heads/main/screenshots/cyberman-dynamic_2.png" width="32%" />
  <img src="https://raw.githubusercontent.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/refs/heads/main/screenshots/cyberman-dynamic_3.png"  width="32%" />
  <img src="https://raw.githubusercontent.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/refs/heads/main/screenshots/cyberman-dynamic_4.png" width="32%" />
</p>

---

## Artwork & Disc Media

* Disc artwork files must be named one of the following:

  * `media`, `disc`, `vinyl`, `cd`, `CD`, `Media`, `Disc`, `Vinyl`,
* Supported formats: `.jpg` `.png` `.jpeg` `.webp` `.bmp`
* Artwork **Multiple locations supported, any sub folder in a named folder** some edge cases might not work depending on naming.
* Disc masking is applied automatically to generate disc visuals from album art

---

# Quick Install (Recommended)

This method uses a preconfigured **profile folder**.

1. Download and extract **Foobar2000 64-bit**:

   * [https://www.foobar2000.org/windows](https://www.foobar2000.org/windows)

2. Download the profile folder and portable mode file:

   * [https://drive.google.com/file/d/1rbt565eTzlPOWeJIfT3RrfoZncBm9rTf/view](https://drive.google.com/file/d/1rbt565eTzlPOWeJIfT3RrfoZncBm9rTf/view)

3. Extract the contents directly into your Foobar2000 root directory (e.g. `Foobar2000/`).

4. Launch Foobar2000.

5. On first launch, add your media library:

   * `File → Preferences → Media Library → Add (+) Folder`

### Automatic Artwork Fetching.

If your library has missing or incompatible artwork:

Album Artwork Downloader is a good option for artwork downloads.  
Added Biography-v1.4.2.mod.46, for artwork that downlaods a cover to your music folder.  

* A **Last.fm API key** (may be broken now will look into diffrent options) is required for some options:

  * [https://www.last.fm/api](https://www.last.fm/api)

* A 2nd modular theme * `File → Preferences → Display → Default User Interface → Import Theme` Cyberman-Dynamic-V2.ftl
* A 3rd OneRack theme, uses my custom Library and Playlist scripts. very minimal, low memory/CPU resource usage * `File → Preferences → Display → Default User Interface → Import Theme` Cyberman-Dynamic-OneRack.ftl  
<p float="left">
  <img src="https://raw.githubusercontent.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/refs/heads/main/screenshots/Cyberman-Dynamic%20V2.png" width="49%" alt="Cyberman-Dynamic_v2" title="Cyberman-Dynamic-v2"/>
  <img src="https://raw.githubusercontent.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/refs/heads/main/screenshots/Cyberman-Dynamic-OneRack.png" width="49%" alt="Cyberman-Dynamic_OneRack" title="Cyberman-Dynamic-OneRack" />
</p>  

---
* A 4th OmniRack theme, A Complete Skin, uses my custom Library and Playlist scripts. very minimal, low memory/CPU resource usage* `File → Preferences → Display → Default User Interface → Import Theme` Cyberman-OmniRack.ftl  

![Main layout](https://raw.githubusercontent.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/refs/heads/main/screenshots/Cyberman-OmniRack.png)


<p float="left">
  <img src="https://raw.githubusercontent.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/refs/heads/main/screenshots/Cyberman-OmniRack-3.png" width="49%" />
  <img src="https://raw.githubusercontent.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/refs/heads/main/screenshots/Cyberman-OmniRack-2.png"  width="49%" />
</p>
To cycle Library and Playlist theme, click on either panel, Ctrl + left or right arrow keys.

---

## Fonts (Required for Icons)

Some UI icons require additional fonts:

* [https://github.com/regorxxx/foobar2000-assets/tree/main/Fonts](https://github.com/regorxxx/foobar2000-assets/tree/main/Fonts)
* [https://www.fontrepo.com/font/27754/guifx-v2-transports](https://www.fontrepo.com/font/27754/guifx-v2-transports)
* no longer required [LCD Font Digital-7 Mono](https://www.dafont.com/digital-7.font)

Install the `.ttf` files.

---


### Optional Components

* Additional Components and audio outputs/codecs:
  [https://www.foobar2000.org/components](https://www.foobar2000.org/components)

* SACD and DSD Decoder:
  [https://www.foobar2000.org/components/view/foo_input_dsd/release/3.0.2](https://www.foobar2000.org/components/view/foo_input_dsd/release/3.0.2)<br><br><br>


## Credits & Dependencies

This theme includes and depends on community-developed components and scripts from the
[Hydrogenaudio Foobar2000 Forum](https://hydrogenaudio.org/index.php?board=28.0).

### Required Components

* **Waveform Minibar (mod)** — Case
  [https://www.foobar2000.org/components/view/foo_wave_minibar_mod](https://www.foobar2000.org/components/view/foo_wave_minibar_mod)

* **Analog VU Meter Visualization** — oops
  [https://www.foobar2000.org/components/view/foo_vis_vumeter](https://www.foobar2000.org/components/view/foo_vis_vumeter)

* **MilkDrop 2 Visualisation** — oops
  [https://www.foobar2000.org/components/view/foo_vis_milk2](https://www.foobar2000.org/components/view/foo_vis_milk2)

* **ESLyric** — ESLyric
  [https://github.com/ESLyric/release](https://github.com/ESLyric/release)

* **Spectrum Analyzer** — pqyt
  [https://www.foobar2000.org/components/view/foo_vis_spectrum_analyzer](https://www.foobar2000.org/components/view/foo_vis_spectrum_analyzer)

* **Spider Monkey Panel (64-bit)** — marc2k3 — (Unfortunatly this has been removed or locked at the moment)<br>
  new source added courtesy of LUR
  [https://github.com/spider-monkey-panel-x64/releases](https://github.com/dima-lur/spider-monkey-panel-x64/releases)

  or replace with **[Jsplitter(D2D Supported)](https://foobar2000.club/forum/viewtopic.php?t=6378)** panel  — LUR

* **Library Tree SMP** — regor
  [https://github.com/regorxxx/Library-Tree-SMP](https://github.com/regorxxx/Library-Tree-SMP)

* **Biography** — regor
  [Biography](https://hydrogenaudio.org/index.php/topic,112914.msg1086723.html#msg1086723)

---
# Full Manual Installation

Use this method if you prefer a clean or custom setup.

### 1. Install Foobar2000

Download and extract **Foobar2000 64-bit**:

* [https://www.foobar2000.org/windows](https://www.foobar2000.org/windows)

Enable portable mode by adding this file to the Foobar2000 root folder:

* [https://github.com/JBW-byte/Modern-Classic-RGB-Foobar2000-2.0-64bit/blob/main/portable_mode_enabled](https://github.com/JBW-byte/Modern-Classic-RGB-Foobar2000-2.0-64bit/blob/main/portable_mode_enabled)

### 2. Install Components

Download the required components listed above.

Install them via:

* `File → Preferences → Components → Install`

Select all downloaded component files, apply changes, and restart Foobar2000.

---

### 3. Install Scripts & Skins

* Extra scripts and images:

  * [https://github.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/blob/main/scripts_extra.zip](https://github.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/blob/main/scripts_extra.zip)
  * Extract to `Foobar2000/profile/`

* VU Meter skins:

  * [https://github.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/blob/main/vumeter.zip](https://github.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/blob/main/vumeter.zip)
  * Extract to `Foobar2000/profile/`

---

### 4. Install Theme

1. Download the theme file:

   * [Original Cyberman-Dynamic.fth](https://github.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/blob/main/Cyberman-Dynamic.fth)
   * [Minimal Cyberman-Dynamic_V2.fth](https://github.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/blob/main/Cyberman-Dynamic-V2.fth)

2. Import the theme:

   * `File → Preferences → Display → Default User Interface → Import Theme`

---

### 5. Library Panel Setup

On first load, errors may appear due to the Library Tree panel not being configured.

1. Go to the **Library** tab
2. Right-click the panel → **Configure Panel**
3. Select **Package → Import**
4. Locate `Library-Tree-SMP-package.zip` (recommended location: `profile/packages/`)
5. Click **OK**
6. REpeat for Bio, Locate `Biography-v1.4.2.mod.29.zip` (recommended location: `profile/packages/`)

Re-import the theme file to fully activate the layout.

---

### 6. Spectrum Presets

Spectrum presets are included in the theme but can be overridden.

Optional presets:

* [https://github.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/blob/main/Spectrum%20preset.zip](https://github.com/JBW-byte/Cyberman-Dynamic-Foobar2000-Theme/blob/main/Spectrum%20preset.zip)

Extract to the `profile/` folder.

---

### Appearance Notes

* Enable **Dark Mode** in:

  * `Preferences → Display → Colors and Fonts`
* Alternatively, use a system-wide dark desktop theme
* This ensures borders and panel colors match the intended design

---

## License

This theme is shared for Personal use Only. Individual components remain licensed under their respective authors.

---

## Acknowledgements

Thanks to the Foobar2000 Devs and modding community and all script and component authors who made this theme possible.
