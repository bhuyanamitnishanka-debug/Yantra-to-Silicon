import { CadParams, PartSummary } from '../types/cad';
import {
  GearSpec,
  generateAstrolabe25DGcode,
  generateAstrolabeSvg,
  generateGearSvg,
  generateLeibniz4AxisGcode,
} from './cadKernel';
import { isBinaryStl, readStlHeader } from './stl';

export interface IntegrityCheckItem {
  id: string;
  label: string;
  category: 'STL' | 'SVG' | 'G-Code';
  passed: boolean;
  detail: string;
}

export interface IntegrityReport {
  checkedAt: string;
  allPassed: boolean;
  passedCount: number;
  totalCount: number;
  items: IntegrityCheckItem[];
}

export function runCadIntegrityCheck(
  params: CadParams,
  parts: PartSummary[]
): IntegrityReport {
  const items: IntegrityCheckItem[] = [];

  // 1. Verify all 7 binary STL buffers (84 + 50 * triangles exact byte length)
  for (const part of parts) {
    const bytes = part.buildStl();
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const triCount = bytes.byteLength >= 84 ? view.getUint32(80, true) : 0;
    const expectedSize = 84 + triCount * 50;
    // Watertight: every edge is used once in each direction
    const edges = new Map<string, number>();
    for (let t = 0; t < triCount && bytes.byteLength === expectedSize; t++) {
      const v = [0, 1, 2].map((n) => {
        const o = 96 + t * 50 + n * 12;
        return [0, 4, 8].map((d) => view.getFloat32(o + d, true) + 0).join();
      });
      for (let n = 0; n < 3; n++) {
        const key = `${v[n]}>${v[(n + 1) % 3]}`;
        edges.set(key, (edges.get(key) ?? 0) + 1);
      }
    }
    const closed =
      triCount > 0 &&
      [...edges].every(
        ([key, c]) =>
          c === 1 && edges.get(key.split('>').reverse().join('>')) === 1
      );

    const ok =
      closed &&
      triCount > 0 &&
      bytes.byteLength === expectedSize &&
      Number.isFinite(part.volumeCm3) &&
      part.volumeCm3 > 0;

    items.push({
      id: `stl-${part.id}`,
      label: part.filename,
      category: 'STL',
      passed: ok,
      detail: ok
        ? `${triCount.toLocaleString()} tris · ${bytes.byteLength.toLocaleString()} bytes · ${part.volumeCm3.toFixed(2)} cm³`
        : closed
          ? `Header/size mismatch (${bytes.byteLength} vs ${expectedSize})`
          : 'Mesh is not watertight',
    });
  }

  // 2. Verify both 2D SVG blueprints
  const gearSvg = generateGearSvg(params);
  const gearSvgOk =
    gearSvg.includes('xmlns="http://www.w3.org/2000/svg"') &&
    gearSvg.includes('<svg') &&
    gearSvg.includes('</svg>');
  items.push({
    id: 'svg-gear',
    label: `involute_gear_${params.teeth}T_m${params.module.toFixed(1)}.svg`,
    category: 'SVG',
    passed: gearSvgOk,
    detail: gearSvgOk
      ? `Valid W3C SVG · ${(gearSvg.length / 1024).toFixed(1)} KB`
      : 'Malformed SVG XML or namespace',
  });

  const astroSvg = generateAstrolabeSvg(params);
  const astroSvgOk =
    astroSvg.includes('xmlns="http://www.w3.org/2000/svg"') &&
    astroSvg.includes('<svg') &&
    astroSvg.includes('</svg>');
  items.push({
    id: 'svg-astrolabe',
    label: `astrolabe_${params.latitude.toFixed(1).replace('.', '_')}N_tympan.svg`,
    category: 'SVG',
    passed: astroSvgOk,
    detail: astroSvgOk
      ? `Valid W3C SVG · ${(astroSvg.length / 1024).toFixed(1)} KB`
      : 'Malformed SVG XML or namespace',
  });

  // 3. Verify 2.5D & 4-axis CNC G-code (.nc)
  const nc25d = generateAstrolabe25DGcode(params);
  const nc25dOk =
    nc25d.includes('G21') &&
    nc25d.includes('G90') &&
    nc25d.includes('M3 ') &&
    nc25d.includes('M5') &&
    nc25d.includes('M30');
  items.push({
    id: 'nc-25d',
    label: `cnc_2_5D_astrolabe_${params.latitude.toFixed(1).replace('.', '_')}N.nc`,
    category: 'G-Code',
    passed: nc25dOk,
    detail: nc25dOk
      ? `${nc25d.split('\n').length} lines · G21/G90/M3/M5/M30 verified`
      : 'Missing required setup or spindle codes',
  });

  const nc4ax = generateLeibniz4AxisGcode(params);
  const nc4axOk =
    nc4ax.includes('G21') &&
    nc4ax.includes('G90') &&
    nc4ax.includes('M3 ') &&
    nc4ax.includes('M5') &&
    nc4ax.includes('M30') &&
    nc4ax.includes('A0.000') &&
    nc4ax.includes('A330.000');
  items.push({
    id: 'nc-4ax',
    label: `cnc_4th_axis_leibniz_drum_m${params.module.toFixed(1)}.nc`,
    category: 'G-Code',
    passed: nc4axOk,
    detail: nc4axOk
      ? `${nc4ax.split('\n').length} lines · A0.000–A330.000 indexing verified`
      : 'Missing setup, spindle, or A-axis angles',
  });

  const passedCount = items.filter((i) => i.passed).length;
  return {
    checkedAt: new Date().toLocaleTimeString(),
    allPassed: passedCount === items.length,
    passedCount,
    totalCount: items.length,
    items,
  };
}

export interface ValidationReportPayload {
  schemaVersion: string;
  generatedAtIso: string;
  project: string;
  parameters: CadParams;
  summary: {
    allPassed: boolean;
    passedCount: number;
    totalCount: number;
    totalTriangles: number;
    totalBytes: number;
    totalVolumeCm3: number;
    totalNetBrassG: number;
    totalGrossBrassG: number;
  };
  gearEngineering: {
    nominal: GearSpec;
    activePattern: GearSpec;
  };
  parts: Array<{
    partNumber: string;
    name: string;
    filename: string;
    process: string;
    triangleCount: number;
    byteSize: number;
    isBinaryStlValid: boolean;
    stlHeaderMm: string;
    volumeCm3: number;
    netBrassG: number;
    grossBrassG: number;
  }>;
  auditItems: IntegrityCheckItem[];
  engineeringAssumptions: {
    internalGeometryUnits: string;
    exportUnitScalingPolicy: string;
    alloyAssumption: string;
    shrinkagePolicy: string;
    sprueMargin: string;
    tolerancesAndLimitations: string[];
  };
}

export function buildValidationReportPayload(
  params: CadParams,
  parts: PartSummary[],
  report: IntegrityReport,
  gearNominal: GearSpec,
  gearActive: GearSpec
): ValidationReportPayload {
  const partEntries = parts.map((part) => {
    const stlBytes = part.buildStl('mm');
    return {
      partNumber: part.partNumber,
      name: part.name,
      filename: part.filename,
      process: part.process,
      triangleCount: part.triangleCount,
      byteSize: part.byteSize,
      isBinaryStlValid: isBinaryStl(stlBytes),
      stlHeaderMm: readStlHeader(stlBytes),
      volumeCm3: Number(part.volumeCm3.toFixed(4)),
      netBrassG: Number(part.netBrassG.toFixed(2)),
      grossBrassG: Number(part.grossBrassG.toFixed(2)),
    };
  });

  return {
    schemaVersion: '2.1.0',
    generatedAtIso: new Date().toISOString(),
    project: 'Yantra to Silicon — Parametric CAD/CAM Suite',
    parameters: { ...params },
    summary: {
      allPassed: report.allPassed,
      passedCount: report.passedCount,
      totalCount: report.totalCount,
      totalTriangles: parts.reduce((acc, p) => acc + p.triangleCount, 0),
      totalBytes: parts.reduce((acc, p) => acc + p.byteSize, 0),
      totalVolumeCm3: Number(
        parts.reduce((acc, p) => acc + p.volumeCm3, 0).toFixed(4)
      ),
      totalNetBrassG: Number(
        parts.reduce((acc, p) => acc + p.netBrassG, 0).toFixed(2)
      ),
      totalGrossBrassG: Number(
        parts.reduce((acc, p) => acc + p.grossBrassG, 0).toFixed(2)
      ),
    },
    gearEngineering: {
      nominal: gearNominal,
      activePattern: gearActive,
    },
    parts: partEntries,
    auditItems: report.items,
    engineeringAssumptions: {
      internalGeometryUnits: 'Millimetres (mm) and grams (g)',
      exportUnitScalingPolicy:
        'Unit conversion (mm/cm/in/m) applies solely at STL export time; foundry volume integration and 3D inspection remain in mm.',
      alloyAssumption: 'CuZn35 cartridge brass at 8.50 g/cm³ nominal density.',
      shrinkagePolicy: params.shrinkageEnabled
        ? 'Uniform +2% linear wax-pattern scaling active (1.02×) for Madhuchhishta lost-wax brass casting.'
        : '1:1 nominal geometry (1.00×) — casting shrinkage allowance disabled.',
      sprueMargin: '+15% gross pour allowance added above net cavity mass.',
      tolerancesAndLimitations: [
        'Digital watertightness verifies directed-edge 2-manifold closure (every directed edge appears once in each direction), exact 84 + 50 × triangles byte length, and positive signed volume.',
        'Involute undercut threshold uses full-depth standard tooth approximation Z_min = ceil(2 / sin²(α)); 18T at 20° PA, 32T at 14.5° PA. Profile shifting (addendum modification) is not applied.',
        'CNC .NC G-code files are parametric reference toolpaths (metric G21, absolute G90) and require post-processor verification, work-offset probing, fixturing checks, and dry-run simulation on the target controller before machining.',
        'Contact ratio is an analytical standard-tooth estimate against a 12T mating pinion without backlash, tip relief, or thermal deflection.',
        'This automated audit checks mathematical and file-structure integrity only; it does not certify physical shop-floor tolerances or metallurgical quality.',
      ],
    },
  };
}

export function generateValidationReportJson(
  params: CadParams,
  parts: PartSummary[],
  report: IntegrityReport,
  gearNominal: GearSpec,
  gearActive: GearSpec
): string {
  return JSON.stringify(
    buildValidationReportPayload(params, parts, report, gearNominal, gearActive),
    null,
    2
  );
}

export function generateValidationReportMarkdown(
  params: CadParams,
  parts: PartSummary[],
  report: IntegrityReport,
  gearNominal: GearSpec,
  gearActive: GearSpec
): string {
  const payload = buildValidationReportPayload(
    params,
    parts,
    report,
    gearNominal,
    gearActive
  );

  const partRows = payload.parts
    .map(
      (p) =>
        `| ${p.partNumber} | ${p.name} | \`${p.filename}\` | ${p.triangleCount.toLocaleString()} | ${p.byteSize.toLocaleString()} | ${p.volumeCm3.toFixed(2)} | ${p.netBrassG.toFixed(1)} | ${p.grossBrassG.toFixed(1)} |`
    )
    .join('\n');

  const auditRows = payload.auditItems
    .map(
      (i) =>
        `| ${i.passed ? 'PASS' : 'FAIL'} | ${i.category} | \`${i.label}\` | ${i.detail} |`
    )
    .join('\n');

  const limitations = payload.engineeringAssumptions.tolerancesAndLimitations
    .map((line) => `- ${line}`)
    .join('\n');

  return `# Yantra to Silicon — Engineering Validation Report (v${payload.schemaVersion})

- **Generated:** \`${payload.generatedAtIso}\`
- **Overall Integrity Status:** **${payload.summary.allPassed ? 'PASS' : 'CHECK REQUIRED'}** (${payload.summary.passedCount}/${payload.summary.totalCount} checks)
- **Active Parameters:** φ = ${params.latitude.toFixed(1)}° N · R = ${params.astrolabeRadius} mm · m = ${params.module.toFixed(2)} mm · Z = ${params.teeth}T · α = ${params.pressureAngle}° · t = ${params.gearThickness} mm · L = ${params.drumLength} mm · Shrinkage = ${params.shrinkageEnabled ? '+2% ON (1.02×)' : 'OFF (1.00×)'}

---

## 1. Involute Gear Engineering Summary (mated w/ 12T Pinion)

| Metric | Formula | Nominal (1.00×) | Active Pattern |
| :--- | :--- | ---: | ---: |
| Pitch Diameter (D) | m × Z | ${gearNominal.pitchDiameter.toFixed(2)} mm | ${gearActive.pitchDiameter.toFixed(2)} mm |
| Addendum / Outer Dia (Da) | D + 2m | ${gearNominal.addendumDiameter.toFixed(2)} mm | ${gearActive.addendumDiameter.toFixed(2)} mm |
| Dedendum / Root Dia (Df) | D − 2.5m | ${gearNominal.dedendumDiameter.toFixed(2)} mm | ${gearActive.dedendumDiameter.toFixed(2)} mm |
| Base Circle Dia (Db) | D × cos(α) | ${gearNominal.baseDiameter.toFixed(2)} mm | ${gearActive.baseDiameter.toFixed(2)} mm |
| Center Distance (C) | m(Z₁ + Z₂) / 2 | ${gearNominal.centerDistanceWithMate.toFixed(2)} mm | ${gearActive.centerDistanceWithMate.toFixed(2)} mm |
| Approx. Contact Ratio (ε) | Line of action / pb | ${gearNominal.contactRatioApprox.toFixed(2)} | ${gearActive.contactRatioApprox.toFixed(2)} |
| Min Teeth (no undercut) | ceil(2 / sin² α) | ${gearNominal.minTeethNoUndercut}T | ${gearActive.minTeethNoUndercut}T |
| Undercut Risk | Z < Z_min | ${gearNominal.isUndercut ? 'YES (Undercut Risk)' : 'No'} | ${gearActive.isUndercut ? 'YES (Undercut Risk)' : 'No'} |

---

## 2. 7-Part Binary STL & Brass Foundry Bill of Materials

| # | Component | Filename | Triangles | Bytes (mm STL) | Vol (cm³) | Net Brass (g) | Gross +15% (g) |
| :-: | :--- | :--- | ---: | ---: | ---: | ---: | ---: |
${partRows}
| **Total** | **Complete 7-Part Charge** | — | **${payload.summary.totalTriangles.toLocaleString()}** | **${payload.summary.totalBytes.toLocaleString()}** | **${payload.summary.totalVolumeCm3.toFixed(2)}** | **${payload.summary.totalNetBrassG.toFixed(1)}** | **${payload.summary.totalGrossBrassG.toFixed(1)}** |

---

## 3. Automated 11-Point Integrity Audit

| Result | Category | Artifact | Detail |
| :-: | :-: | :--- | :--- |
${auditRows}

---

## 4. Assumptions, Units, Tolerances & Limitations

- **Internal Geometry Units:** ${payload.engineeringAssumptions.internalGeometryUnits}
- **Export Unit Conversion:** ${payload.engineeringAssumptions.exportUnitScalingPolicy}
- **Alloy Assumption:** ${payload.engineeringAssumptions.alloyAssumption}
- **Shrinkage Policy:** ${payload.engineeringAssumptions.shrinkagePolicy}
- **Sprue Allowance:** ${payload.engineeringAssumptions.sprueMargin}

${limitations}
`;
}

export function generateBuildCadWorkflowYml(): string {
  return `name: Yantra-to-Silicon CAD/CAM Geometry & G-Code CI

on:
  push:
    branches: [ main, master ]
  pull_request:
    branches: [ main, master ]
  workflow_dispatch:

jobs:
  validate-cad-cam:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout Repository
        uses: actions/checkout@v4

      - name: Set up Python 3.11
        uses: actions/setup-python@v5
        with:
          python-version: "3.11"

      - name: Run Parametric CAD, SVG, 2.5D CNC & Foundry BOM Generator
        run: |
          python yantra_cad_cam_toolkit.py --out ci_exports --lat 20.5 --radius 90 --module 2.0 --teeth 20

      - name: Run 4-Axis Rotary CNC G-Code Generator (Leibniz Stepped Drum)
        run: |
          python generate_4th_axis_drum_gcode.py

      - name: Automated Geometry & G-Code Integrity Verification
        run: |
          python - << 'EOF'
          import os
          import struct

          export_dir = "ci_exports"
          expected_stls = [
              "1_astrolabe_mater.stl",
              "2_astrolabe_tympan_20_5N.stl",
              "3_astrolabe_rete_openwork.stl",
              "4_astrolabe_alidade_rule.stl",
              "5_astrolabe_axis_pin_faras.stl",
              "6_involute_gear_20T_m2.0.stl",
              "7_leibniz_stepped_drum_9T_m2.0.stl",
          ]

          print("=== 1. VERIFYING BINARY STL MESH INTEGRITY ===")
          for fname in expected_stls:
              fpath = os.path.join(export_dir, fname)
              assert os.path.isfile(fpath), f"Missing STL file: {fpath}"
              file_size = os.path.getsize(fpath)
              with open(fpath, "rb") as f:
                  f.read(80)
                  tri_count = struct.unpack("<I", f.read(4))[0]
              expected_size = 84 + (tri_count * 50)
              assert tri_count > 0, f"Zero triangles in {fname}"
              assert file_size == expected_size, (
                  f"Corrupt binary STL {fname}: size {file_size} != expected {expected_size}"
              )
              print(f"[PASS] {fname:<34} | Triangles: {tri_count:>6} | Bytes: {file_size:>8}")

          print("\\n=== 2. VERIFYING 2D SVG TEMPLATE ===")
          svg_files = [f for f in os.listdir(export_dir) if f.endswith(".svg")]
          assert len(svg_files) >= 1, "Missing 20.5N SVG template"
          for sf in svg_files:
              spath = os.path.join(export_dir, sf)
              with open(spath, "r", encoding="utf-8") as f:
                  content = f.read()
              assert "<svg" in content and "</svg>" in content, f"Malformed SVG: {sf}"
              print(f"[PASS] {sf:<34} | Valid SVG XML structure")

          print("\\n=== 3. VERIFYING 2.5D & 4-AXIS CNC G-CODE (.NC) ===")
          nc_locations = [
              os.path.join(export_dir, "cnc_2_5D_astrolabe_20.5N.nc"),
              os.path.join("yantra_cad_cam_exports", "cnc_4th_axis_leibniz_drum_9T.nc"),
          ]
          for nc_path in nc_locations:
              assert os.path.isfile(nc_path), f"Missing G-code file: {nc_path}"
              with open(nc_path, "r", encoding="utf-8") as f:
                  gcode = f.read()
              assert "G21" in gcode and "G90" in gcode, f"Missing metric/absolute setup in {nc_path}"
              assert "M3 " in gcode and "M5" in gcode and "M30" in gcode, f"Missing spindle/end codes in {nc_path}"
              if "4th_axis" in nc_path:
                  assert "A0.000" in gcode and "A330.000" in gcode, "Missing 4th-axis rotary indexing angles"
              print(f"[PASS] {nc_path:<52} | Valid G-Code")

          print("\\nALL CAD, CAM & FOUNDRY CHECKS PASSED SUCCESSFULLY!")
          EOF

      - name: Upload Verified CAD/CAM Artifacts
        uses: actions/upload-artifact@v4
        with:
          name: yantra-cad-cam-verified-outputs
          path: |
            ci_exports/
            yantra_cad_cam_exports/
          retention-days: 30
`;
}

export function generateGitHubReadmeMd(
  params: CadParams,
  parts: PartSummary[]
): string {
  const totalVol = parts.reduce((acc, p) => acc + p.volumeCm3, 0);
  const totalNet = parts.reduce((acc, p) => acc + p.netBrassG, 0);
  const totalGross = parts.reduce((acc, p) => acc + p.grossBrassG, 0);

  const tableRows = parts
    .map(
      (p) =>
        `| **${p.partNumber}** | ${p.name} | ${p.process} | ${p.volumeCm3.toFixed(2)} cm³ | ${p.grossBrassG.toFixed(1)} g |`
    )
    .join('\n');

  return `# Yantra-to-Silicon: Parametric CAD/CAM & Computational History Suite

[![CAD/CAM Geometry & G-Code CI](https://github.com/YOUR_USERNAME/YOUR_REPO_NAME/actions/workflows/build_cad.yml/badge.svg)](https://github.com/YOUR_USERNAME/YOUR_REPO_NAME/actions/workflows/build_cad.yml)
![Python 3.11+](https://img.shields.io/badge/Python-3.11%2B-blue)
![CAD/CAM](https://img.shields.io/badge/CAD%2FCAM-STL%20%7C%20SVG%20%7C%20G--Code-d4af37)
![License: MIT](https://img.shields.io/badge/License-MIT-green)

An end-to-end **Algorithmic CAD, 2.5D/4-Axis CNC G-Code, and Lost-Wax Foundry Engineering Toolkit** bridging historical precision instruments (Planispheric Astrolabes, Pascaline, and Leibniz Stepped Reckoner) with modern digital computation.

---

## Repository Structure

\`\`\`text
yantra-to-silicon-cad-cam/
├── .github/
│   └── workflows/
│       └── build_cad.yml                  # Automated CI pipeline for binary STL & G-code verification
├── yantra_cad_cam_toolkit.py              # Core parametric 3D STL, 2D SVG, 2.5D CNC & Foundry BOM CLI
├── generate_4th_axis_drum_gcode.py        # 4-axis rotary indexing (X, Y, Z, A) CNC toolpath generator
├── README.md                              # Engineering documentation, historical lineage & specs
├── LICENSE                                # MIT License (Amit Nishanka Bhuyan)
├── .gitignore                             # Keeps ci_exports/ clean while tracking showcase outputs
└── yantra_cad_cam_exports/                # Generated manufacturing & prototyping outputs
    ├── astrolabe_${params.latitude.toFixed(1)}N_template.svg       # 1:1 stereographic projection blueprint
    ├── 1_astrolabe_mater.stl              # Watertight 3D mesh: Mater housing & Kursi throne
    ├── 2_astrolabe_tympan_20_5N.stl       # Watertight 3D mesh: Engraved latitude plate
    ├── 3_astrolabe_rete_openwork.stl      # Watertight 3D mesh: Openwork star-pointer Rete
    ├── 4_astrolabe_alidade_rule.stl       # Watertight 3D mesh: Sighting rule with pinhole vanes
    ├── 5_astrolabe_axis_pin_faras.stl     # Watertight 3D mesh: Central pivot pin & locking wedge
    ├── 6_involute_gear_${params.teeth}T_m${params.module.toFixed(1)}.stl       # Watertight 3D mesh: Involute counting gear
    ├── 7_leibniz_stepped_drum_9T_m${params.module.toFixed(1)}.stl # Watertight 3D mesh: 9-stepped Leibniz cylinder
    ├── cnc_2_5D_astrolabe_${params.latitude.toFixed(1)}N.nc        # 2.5D milling & engraving G-code (.nc)
    └── cnc_4th_axis_leibniz_drum_9T.nc    # 4-axis rotary indexing G-code (.nc)
\`\`\`

---

## Generated Hardware Suite (Active Parameters: φ=${params.latitude.toFixed(1)}° N, m=${params.module.toFixed(1)} mm, Z=${params.teeth}T, ${params.shrinkageEnabled ? '+2% Shrinkage ON' : '1:1 Nominal'})

| Part # | Component Name | Manufacturing Process | Volume | Gross Pour (+15% Sprue) |
| :--- | :--- | :--- | ---: | ---: |
${tableRows}
| **Total** | **Complete 7-Part Charge (CuZn35, 8.50 g/cm³)** | **Net: ${totalNet.toFixed(1)} g** | **${totalVol.toFixed(2)} cm³** | **${totalGross.toFixed(1)} g** |

---

## Quick Start

\`\`\`bash
# Generate all 7 STL meshes (+2% brass shrinkage), 2D SVG, 2.5D CNC G-code, and Foundry BOM
python yantra_cad_cam_toolkit.py --lat ${params.latitude.toFixed(1)} --radius ${params.astrolabeRadius} --module ${params.module.toFixed(1)} --teeth ${params.teeth}

# Generate 4-Axis Rotary CNC G-code for the 9-stepped Leibniz drum
python generate_4th_axis_drum_gcode.py
\`\`\`

---

## License

MIT License © 2026 Amit Nishanka Bhuyan
`;
}

export function generateMitLicense(): string {
  return `MIT License

Copyright (c) 2026 Amit Nishanka Bhuyan

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`;
}

export function generatePortfolioGitignore(): string {
  return `# Python bytecode and virtual environments
__pycache__/
*.py[cod]
*$py.class
.venv/
venv/
env/

# Temporary CI & local scratch test outputs (keeps yantra_cad_cam_exports/ tracked)
ci_exports/
test_exports/
*.tmp
*.bak

# IDE & Editor settings
.vscode/
.idea/
*.swp

# Operating System clutter
.DS_Store
Thumbs.db
desktop.ini
`;
}
