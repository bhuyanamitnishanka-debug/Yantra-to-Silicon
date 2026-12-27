import { beforeAll, describe, expect, it } from 'vitest';
import Manifold from 'manifold-3d';
import { CadParams, DEFAULT_CAD_PARAMS, Triangle } from '../../types/cad';
import {
  computeAllPartSummaries,
  computeAstrolabeProjection,
  computeGearSpec,
  generateAstrolabe25DGcode,
  generateAstrolabeSvg,
  generateGearSvg,
  generateLeibniz4AxisGcode,
  setSolidKernel,
} from '../cadKernel';
import {
  generateValidationReportJson,
  generateValidationReportMarkdown,
  runCadIntegrityCheck,
} from '../integrityCheck';
import {
  isBinaryStl,
  parseBinaryStlBuffers,
  readStlHeader,
  withUnitSuffix,
  writeAsciiStl,
  writeBinaryStl,
} from '../stl';
import {
  clampCadParams,
  decodeCadParamsHash,
  encodeCadParamsHash,
} from '../urlState';

function countDegenerateTriangles(stl: Uint8Array): number {
  const view = new DataView(stl.buffer, stl.byteOffset, stl.byteLength);
  const triCount = view.getUint32(80, true);
  let deg = 0;
  for (let t = 0; t < triCount; t++) {
    const o = 96 + t * 50;
    const ax = view.getFloat32(o, true);
    const ay = view.getFloat32(o + 4, true);
    const az = view.getFloat32(o + 8, true);
    const bx = view.getFloat32(o + 12, true);
    const by = view.getFloat32(o + 16, true);
    const bz = view.getFloat32(o + 20, true);
    const cx = view.getFloat32(o + 24, true);
    const cy = view.getFloat32(o + 28, true);
    const cz = view.getFloat32(o + 32, true);
    const ux = bx - ax;
    const uy = by - ay;
    const uz = bz - az;
    const vx = cx - ax;
    const vy = cy - ay;
    const vz = cz - az;
    const area2 = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    if (area2 < 1e-8) deg++;
  }
  return deg;
}

beforeAll(async () => {
  const wasm = await Manifold();
  wasm.setup();
  setSolidKernel(wasm);
});

describe('Yantra-to-Silicon CAD/CAM Kernel', () => {
  it('passes all 11 integrity checks with zero degenerate triangles for default params', () => {
    const parts = computeAllPartSummaries(DEFAULT_CAD_PARAMS);
    const report = runCadIntegrityCheck(DEFAULT_CAD_PARAMS, parts);

    expect(parts).toHaveLength(7);
    expect(report.totalCount).toBe(11);
    expect(report.allPassed).toBe(true);
    expect(report.passedCount).toBe(11);

    for (const part of parts) {
      const stl = part.buildStl();
      const view = new DataView(stl.buffer, stl.byteOffset, stl.byteLength);
      const triCount = view.getUint32(80, true);
      expect(stl.byteLength).toBe(84 + triCount * 50);
      expect(part.volumeCm3).toBeGreaterThan(0);
      expect(countDegenerateTriangles(stl)).toBe(0);
    }
  });

  const edgeConfigs: Array<{ name: string; patch: Partial<CadParams> }> = [
    { name: 'minimum module 1.25mm', patch: { module: 1.25 } },
    { name: 'large module 6mm, 14.5deg PA', patch: { module: 6, pressureAngle: 14.5, teeth: 14 } },
    { name: '40 teeth, no shrinkage', patch: { teeth: 40, shrinkageEnabled: false } },
    { name: 'low latitude 10N, small radius 65mm', patch: { latitude: 10, astrolabeRadius: 65 } },
    { name: 'high latitude 51.5N, large radius 120mm', patch: { latitude: 51.5, astrolabeRadius: 120 } },
  ];

  for (const cfg of edgeConfigs) {
    it(`generates watertight zero-degenerate STLs for ${cfg.name}`, () => {
      const params: CadParams = { ...DEFAULT_CAD_PARAMS, ...cfg.patch };
      const parts = computeAllPartSummaries(params);
      const report = runCadIntegrityCheck(params, parts);
      expect(report.allPassed, JSON.stringify(report.items.filter((i) => !i.passed))).toBe(true);
      for (const part of parts) {
        expect(countDegenerateTriangles(part.buildStl())).toBe(0);
      }
    });
  }

  it('computes involute gear specs and undercut threshold accurately', () => {
    const g20 = computeGearSpec(2.0, 20, 20, 8, false);
    expect(g20.pitchDiameter).toBeCloseTo(40, 5);
    expect(g20.addendumDiameter).toBeCloseTo(44, 5);
    expect(g20.baseDiameter).toBeCloseTo(40 * Math.cos((20 * Math.PI) / 180), 5);
    expect(g20.isUndercut).toBe(false);

    const g12 = computeGearSpec(2.0, 12, 20, 8, false);
    expect(g12.isUndercut).toBe(true);
    expect(g12.minTeethNoUndercut).toBe(18);
  });

  it('computes monotonic stereographic astrolabe radii and valid SVG/G-code', () => {
    const proj = computeAstrolabeProjection(20.5, 90, true);
    expect(proj.rCap).toBeGreaterThan(proj.rEq);
    expect(proj.rEq).toBeGreaterThan(proj.rCan);
    expect(proj.rCan).toBeGreaterThan(proj.rBore);

    expect(generateGearSvg(DEFAULT_CAD_PARAMS)).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(generateAstrolabeSvg(DEFAULT_CAD_PARAMS)).toContain('xmlns="http://www.w3.org/2000/svg"');
    expect(generateAstrolabe25DGcode(DEFAULT_CAD_PARAMS)).toContain('G21 G90 G17');
    expect(generateLeibniz4AxisGcode(DEFAULT_CAD_PARAMS)).toContain('A330.000');
  });
});

describe('STL Binary/ASCII, Unit Conversion & Parser', () => {
  const sampleTris: Triangle[] = [
    [
      [0, 0, 0],
      [25.4, 0, 0],
      [0, 25.4, 0],
    ],
  ];

  it('never starts binary STL headers with "solid" and embeds units tag', () => {
    const bin = writeBinaryStl('solid tricky label', sampleTris, 'in');
    const header = readStlHeader(bin);
    expect(/^solid/i.test(header)).toBe(false);
    expect(header).toContain('units=in');
    expect(isBinaryStl(bin)).toBe(true);
    expect(isBinaryStl(new Uint8Array(40))).toBe(false);
  });

  it('scales coordinates only for the requested export unit and parses buffers accurately', () => {
    const mm = parseBinaryStlBuffers(writeBinaryStl('tri', sampleTris, 'mm'));
    const inches = parseBinaryStlBuffers(writeBinaryStl('tri', sampleTris, 'in'));
    expect(mm.triangleCount).toBe(1);
    expect(inches.triangleCount).toBe(1);
    expect(mm.positions[3]).toBeCloseTo(25.4, 4);
    expect(inches.positions[3]).toBeCloseTo(1.0, 4);
    expect(mm.normals[2]).toBeCloseTo(1.0, 4);
    expect(inches.normals[2]).toBeCloseTo(1.0, 4);
    expect(withUnitSuffix('gear.stl', 'mm')).toBe('gear.stl');
    expect(withUnitSuffix('gear.stl', 'in')).toBe('gear_in.stl');
  });

  it('writes valid ASCII STL with optional facet preview limit', () => {
    const ascii = writeAsciiStl('test_part', sampleTris, 'cm', 1);
    expect(ascii.startsWith('solid ')).toBe(true);
    expect(ascii).toContain('facet normal 0.000000 0.000000 1.000000');
    expect(ascii).toContain('vertex 2.54000 0.00000 0.00000');
    expect(ascii.trimEnd().endsWith('endsolid test_part_units_cm')).toBe(true);
    expect(isBinaryStl(new TextEncoder().encode(ascii))).toBe(false);
  });

  it('keeps foundry volume invariant in mm regardless of STL export unit', () => {
    const parts = computeAllPartSummaries(DEFAULT_CAD_PARAMS);
    const gear = parts.find((p) => p.id === 'gear')!;
    const mmBin = gear.buildStl('mm');
    const inBin = gear.buildStl('in');
    expect(parseBinaryStlBuffers(mmBin).triangleCount).toBe(gear.triangleCount);
    expect(parseBinaryStlBuffers(inBin).triangleCount).toBe(gear.triangleCount);
    expect(readStlHeader(inBin)).toContain('units=in');
    expect(gear.volumeCm3).toBeGreaterThan(0);
  });
});

describe('URL Hash State Encoding & Validation Reports', () => {
  it('round-trips CAD parameters via hash string and clamps out-of-range values', () => {
    const custom: CadParams = {
      ...DEFAULT_CAD_PARAMS,
      module: 2.5,
      teeth: 24,
      pressureAngle: 14.5,
      gearThickness: 12,
      drumLength: 55,
      latitude: 26.5,
      astrolabeRadius: 105,
      reteAngle: 135,
      shrinkageEnabled: false,
    };
    const hash = encodeCadParamsHash(custom);
    const decoded = decodeCadParamsHash(hash);
    expect(decoded).not.toBeNull();
    expect(clampCadParams({ ...DEFAULT_CAD_PARAMS, ...decoded })).toEqual(custom);

    const clamped = clampCadParams(
      decodeCadParamsHash('#m=0.5&Z=100&lat=-10&R=500&a=25&shrink=1') ?? {}
    );
    expect(clamped.module).toBe(1.25);
    expect(clamped.teeth).toBe(40);
    expect(clamped.latitude).toBe(0);
    expect(clamped.astrolabeRadius).toBe(130);
    expect(clamped.pressureAngle).toBe(20);
    expect(clamped.shrinkageEnabled).toBe(true);
    expect(decodeCadParamsHash('')).toBeNull();
  });

  it('generates JSON and Markdown validation reports with explicit engineering assumptions', () => {
    const parts = computeAllPartSummaries(DEFAULT_CAD_PARAMS);
    const report = runCadIntegrityCheck(DEFAULT_CAD_PARAMS, parts);
    const gNom = computeGearSpec(
      DEFAULT_CAD_PARAMS.module,
      DEFAULT_CAD_PARAMS.teeth,
      DEFAULT_CAD_PARAMS.pressureAngle,
      DEFAULT_CAD_PARAMS.gearThickness,
      false,
      12
    );
    const gAct = computeGearSpec(
      DEFAULT_CAD_PARAMS.module,
      DEFAULT_CAD_PARAMS.teeth,
      DEFAULT_CAD_PARAMS.pressureAngle,
      DEFAULT_CAD_PARAMS.gearThickness,
      DEFAULT_CAD_PARAMS.shrinkageEnabled,
      12
    );

    const json = JSON.parse(
      generateValidationReportJson(DEFAULT_CAD_PARAMS, parts, report, gNom, gAct)
    );
    expect(json.schemaVersion).toBe('2.1.0');
    expect(json.summary.allPassed).toBe(true);
    expect(json.parts).toHaveLength(7);
    expect(json.engineeringAssumptions.tolerancesAndLimitations.length).toBeGreaterThanOrEqual(4);

    const md = generateValidationReportMarkdown(
      DEFAULT_CAD_PARAMS,
      parts,
      report,
      gNom,
      gAct
    );
    expect(md).toContain('Engineering Validation Report');
    expect(md).toContain('Assumptions, Units, Tolerances & Limitations');
    expect(md).toContain('Min Teeth (no undercut)');
  });
});
