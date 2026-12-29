# Yantra to Silicon

**An Interactive Computational History, Parametric CAD/CAM Drafting & Lost-Wax Foundry Studio**

[![Deploy to GitHub Pages](https://img.shields.io/badge/GitHub%20Pages-Live%20Site-22d3ee?logo=github)](https://bhuyanamitnishanka-debug.github.io/Yantra-to-Silicon/)
[![Pages Workflow](https://github.com/bhuyanamitnishanka-debug/Yantra-to-Silicon/actions/workflows/deploy-pages.yml/badge.svg)](https://github.com/bhuyanamitnishanka-debug/Yantra-to-Silicon/actions/workflows/deploy-pages.yml)
[![React 19 + TypeScript](https://img.shields.io/badge/Stack-React%2019%20%7C%20TypeScript%20%7C%20Vite-d4af37)](https://vitejs.dev)
[![CAD/CAM Exports](https://img.shields.io/badge/Exports-7%20Binary%20STL%20%7C%20SVG%20%7C%20G--Code-d97742)](#export-suite--verified-hardware-manifest)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](./LICENSE)

**Yantra to Silicon** explores more than two millennia of computational and mechanical heritage—from ancient Indian binary combinatorics and brass planispheric astrolabes to early modern mechanical calculators, electromagnetic relays, and modern integrated circuits—through a live browser-based CAD/CAM drafting studio. The timeline presents distinct historical developments; it does not imply an uninterrupted line of direct technological transmission. Every parameter change updates 2D drafting canvases, watertight 3D `.STL` meshes, CNC `.NC` toolpaths, and lost-wax (*Madhuchhishta*) cast-brass foundry calculations simultaneously.

---

## Interactive Studio Modules

| # | Module | Key Capabilities |
| :-: | :--- | :--- |
| **00** | **Cinematic Overview** | Looping evolution montage, synchronized engineering metrics, pioneer showcase, and direct launch into the central engineering laboratory. |
| **01** | **Interactive Engineering Validation Lab** | Browser-rendered 3D mesh inspection with rotate/zoom/pan/reset and five-part astrolabe isolation; kernel-linked gear geometry calculator; downloadable JSON / print-to-PDF validation report; actual binary STL facet/bounds inspection, SVG XML parsing, and NC source review; explicit units, assumptions, tolerances and reproducibility notes. The 11-point audit remains a software structure/code-marker check—not certification. |
| **02** | **Historical Timeline & Simulators** | **Ancient Indian:** Pingala *Laghu–Guru* binary converter, *Meru Prastara* explorer, and Vedic *Urdhva-Tiryagbhyam* crosswise multiplication visualizer.<br>**Mechanical Era:** Soroban Abacus, Blaise Pascal's 1642 *Pascaline* (sautoir carry logic), Gottfried Wilhelm Leibniz's 1673 *Stepped Reckoner* (0–9 tooth engagement), and Thomas de Colmar's 1820 *Arithmometer*.<br>**Electromechanical Bridge:** Live Electromechanical Relay vs. Solid-State Relay (SSR) comparison.<br>**Digital Era:** 1967 Jack Kilby Texas Instruments handheld IC calculator with live BCD binary and 7-segment LED logic gates. |
| **03** | **Involute Gear CAD** | Parametric designer for Module ($m$: 1–10 mm), Teeth ($Z$: 8–40), Face Thickness (4–20 mm), Pressure Angle ($14.5^\circ$ / $20^\circ$), and Leibniz drum length with real-time meshing animation, coordinate probe, `+2%` brass shrinkage allowance, 1:1 `.SVG`, gear `.STL`, 9-stepped drum `.STL`, and 4-axis rotary `.NC` G-code. |
| **04** | **20.5° N Stereographic Astrolabe** | South-pole stereographic projection engine defaulted to **20.5° N (Salipur / Cuttack, Odisha)** with latitude presets ($0^\circ\text{–}60^\circ\text{ N}$), Tropic circles, Horizon arc, Almucantars ($10^\circ$), Azimuth curves, Unequal Planetary Hours, rotatable brass *Rete* star pointers, 1:1 `.SVG`, 2.5D CNC `.NC`, and all 5 astrolabe `.STL` meshes. |
| **05** | **Exploded Mechanical View** | Interactive Exploded $\rightleftarrows$ Assembled separation slider with leader lines and datum axes for both the **Leibniz Stepped Drum Drivetrain** and the **5-Part 20.5° N Astrolabe Stack**, paired with reference renders. |
| **06** | **Lost-Wax Foundry Suite** | Real-time tetrahedral mesh volume integration (CuZn35 brass, $8.50\text{ g/cm}^3$ + 15% sprue/riser margin), 65Cu/35Zn crucible furnace charge, editable INR ($\text{₹}$) workshop cost estimator (3D/CNC master vs. hand-carved wax), persistent 4-phase casting checklist, and printable job sheet. |

---

## Engineering Methods & Verification Scope\n\nThe lab documents its geometry units, gear formula assumptions, shrinkage and brass-density assumptions, export inspection method, tolerance limitations, reproducibility fields, and validation boundaries in [Engineering Methods & Verification Scope](./docs/ENGINEERING_METHODS.md). Validation reports are software-generated records, not certified engineering approvals.\n\n## Export Suite & Verified Hardware Manifest

All CAD/CAM files are generated natively in the browser with zero server round-trips and audited on demand via the built-in **11-Point CAD/CAM Integrity Check** (verifying exact `84 + 50 × triangles` binary STL byte size, W3C SVG XML namespace, and CNC `G21`/`G90`/`M3`/`M5`/`M30`/`A0.000`–`A330.000` syntax).

**Default Verified Build** (`φ = 20.5° N`, `R = 90 mm`, `m = 2.0 mm`, `Z = 20T`, `α = 20°`, `+2% Brass Shrinkage ON`):

| Part # | Component Name | Triangles | File Size | Mesh Volume | Net Brass | Gross Pour (+15% Sprue) |
| :-: | :--- | ---: | ---: | ---: | ---: | ---: |
| **01** | Astrolabe Mater (Housing & Throne) | 1,668 | 83,484 B | 114.25 cm³ | 971.2 g | 1,116.8 g |
| **02** | Astrolabe Tympan (20.5° N Plate) | 5,376 | 268,884 B | 52.13 cm³ | 443.1 g | 509.6 g |
| **03** | Astrolabe Openwork Rete | 2,032 | 101,684 B | 15.05 cm³ | 127.9 g | 147.1 g |
| **04** | Astrolabe Alidade Sighting Rule | 420 | 21,084 B | 7.79 cm³ | 66.2 g | 76.2 g |
| **05** | Axis Pin & *Faras* Wedge | 588 | 29,484 B | 1.63 cm³ | 13.9 g | 16.0 g |
| **06** | Involute Counting Gear (20T, m=2.0) | 3,040 | 152,084 B | 9.97 cm³ | 84.8 g | 97.5 g |
| **07** | Leibniz 9-Stepped Drum (m=2.0) | 12,816 | 640,884 B | 12.73 cm³ | 108.2 g | 124.5 g |
| **Total** | **Complete 7-Part Foundry Charge** | **25,940** | **1.30 MB** | **213.56 cm³** | **1,815.2 g** | **2,087.5 g (~2.09 kg)** |

Additional instant downloads inside the **Export Suite** drawer:
- `involute_gear_20T_m2.0.svg` & `astrolabe_20_5N_tympan.svg` (1:1 mm W3C SVG templates)
- `cnc_2_5D_astrolabe_20_5N.nc` (2.5D milling & stereographic engraving toolpath)
- `cnc_4th_axis_leibniz_drum_m2.0.nc` (4-axis rotary `X, Y, Z, A` indexing toolpath)
- GitHub Repository Files (`build_cad.yml`, `README.md`, `LICENSE`, `.gitignore`)

---

## GitHub Pages Deployment

This repository includes an automated GitHub Actions workflow at [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml) that lints, builds with relative asset paths (`base: './'`), and publishes the static site directly to **GitHub Pages**.

### Enable GitHub Pages
1. Make sure only [`.github/workflows/deploy-pages.yml`](./.github/workflows/deploy-pages.yml) is present for Pages (delete any duplicate `static.yml` workflow created by GitHub's Static HTML starter template, since this is a Vite/React app that must be built to `./dist`).
2. Go to **Repository Settings → Pages → Build and deployment** and set **Source** to **GitHub Actions**.
3. Every push to `main` automatically deploys to:
   - **Live URL:** https://bhuyanamitnishanka-debug.github.io/Yantra-to-Silicon/

---

## Local Development

```bash
# Install dependencies
npm install

# Start development server on port 3000
npm run dev

# Type-check and build production bundle into dist/
npm run lint
npm run build
```

---

## Repository Structure

```text
yantra-to-silicon/
├── .github/workflows/
│   └── deploy-pages.yml        # Automated GitHub Pages build & deploy workflow
├── public/
│   ├── .nojekyll               # Disables Jekyll processing on GitHub Pages
│   └── assets/aistudio/        # Uploaded evolution videos & exploded brass renders
├── src/
│   ├── components/             # Overview, EngineeringLab, Timeline, Gear CAD, Astrolabe, Assembly, Foundry, ExportDrawer
│   ├── data/                   # Foundry checklist & pioneer historical essays
│   ├── lib/                    # Pure TS CAD/CAM kernel (STL/SVG/NC), integrity checker & media paths
│   ├── types/                  # Shared parametric CAD & foundry TypeScript interfaces
│   ├── App.tsx                 # Shell navigation, localStorage persistence & toast stack
│   └── index.css               # Dark slate blueprint theme, Fraunces / Plus Jakarta Sans / IBM Plex Mono
├── index.html                  # App metadata & Google Fonts
├── vite.config.ts              # Vite build config (relative base for GitHub Pages)
├── LICENSE                     # MIT License (Amit Nishanka Bhuyan)
└── README.md
```

---

## Historical Engineering Lineage

1. **Pingala's *Chandas Shastra* (~200 BCE):** *Laghu–Guru* binary combinatorics and *Meru Prastara*.
2. **Blaise Pascal (1642–1645):** *The Pascaline* and gravity-assisted *Sautoir* carry propagation.
3. **Gottfried Wilhelm Leibniz (1673–1703):** *Stepped Reckoner* variable-tooth cylinder and formal binary arithmetic (`0` and `1`).
4. **Thomas de Colmar (1820):** *Arithmometer* commercial shifting-carriage accumulator.
5. **Electromechanical Relays to Solid-State Silicon (1930s–1967):** Optical/semiconductor switching and Jack Kilby's handheld IC calculator.

---

## License

MIT License © 2026 [Amit Nishanka Bhuyan](./LICENSE)
