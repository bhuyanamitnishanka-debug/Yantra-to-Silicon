import {
  BRASS_DENSITY_G_CM3,
  CadParams,
  PartSummary,
  SHRINKAGE_FACTOR,
  SPRUE_ALLOWANCE_FACTOR,
  Triangle,
} from '../types/cad';
import { ExportUnit, writeAsciiStl, writeBinaryStl } from './stl';

const DEG = Math.PI / 180;
const OBLIQUITY_DEG = 23.44;

export interface Point2D {
  x: number;
  y: number;
}

export interface Circle2D {
  cx: number;
  cy: number;
  r: number;
  label?: string;
}

export interface AstrolabeProjection {
  scale: number;
  rOuter: number;
  rInner: number;
  rBore: number;
  rCap: number;
  rEq: number;
  rCan: number;
  zenithY: number;
  nadirY: number;
  horizon: Circle2D;
  almucantars: Circle2D[];
  azimuths: Circle2D[];
  hourArcs: string[];
  ecliptic: Circle2D;
}

// ==============================================================================
// BINARY STL & VOLUME INTEGRATION
// ==============================================================================

export function computeMeshVolumeMm3(triangles: Triangle[]): number {
  let vol6 = 0;
  for (let i = 0; i < triangles.length; i++) {
    const [v1, v2, v3] = triangles[i];
    const [x1, y1, z1] = v1;
    const [x2, y2, z2] = v2;
    const [x3, y3, z3] = v3;
    vol6 +=
      x1 * (y2 * z3 - y3 * z2) -
      y1 * (x2 * z3 - x3 * z2) +
      z1 * (x2 * y3 - x3 * y2);
  }
  return Math.abs(vol6) / 6;
}

export function encodeBinaryStl(
  label: string,
  triangles: Triangle[],
  unit: ExportUnit = 'mm'
): Uint8Array {
  return writeBinaryStl(label, triangles, unit);
}

export function downloadBlob(
  data: BlobPart,
  filename: string,
  mimeType: string
): void {
  const blob = new Blob([data], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// ==============================================================================
// 3D PRIMITIVE BUILDERS
// ==============================================================================

// Overlapping primitives are fused into one solid with the Manifold library.
// The app (main.tsx) loads it and passes it in before first render.
let solids: any;
export function setSolidKernel(wasm: any): void {
  solids = wasm;
}
const shellEnds = new WeakMap<Triangle[], number[]>();
function markShell(tris: Triangle[]): void {
  shellEnds.set(tris, [...(shellEnds.get(tris) ?? []), tris.length]);
}
function unionShells(tris: Triangle[]): Triangle[] {
  if (!solids) return tris;
  let from = 0;
  const shells = (shellEnds.get(tris) ?? []).map((to) => {
    const ids = new Map<string, number>();
    const verts: number[] = [];
    const faces: number[] = [];
    for (const t of tris.slice(from, to)) {
      for (const v of t) {
        const key = v.map((n) => Math.round(n * 1e4)).join();
        let id = ids.get(key);
        if (id === undefined) {
          id = ids.size;
          ids.set(key, id);
          verts.push(v[0], v[1], v[2]);
        }
        faces.push(id);
      }
    }
    from = to;
    const mesh = new solids.Mesh({
      numProp: 3,
      vertProperties: new Float32Array(verts),
      triVerts: new Uint32Array(faces),
    });
    return new solids.Manifold(mesh);
  });
  // simplify() removes slivers left where faces were flush
  const unioned = solids.Manifold.union(shells);
  const simplified = unioned.simplify(0.001);
  const out = simplified.getMesh();
  for (const s of shells) s.delete?.();
  unioned.delete?.();
  simplified.delete?.();
  const point = (i: number): [number, number, number] => {
    const o = out.triVerts[i] * out.numProp;
    return [out.vertProperties[o], out.vertProperties[o + 1], out.vertProperties[o + 2]];
  };
  return Array.from({ length: out.triVerts.length / 3 }, (_, f): Triangle => [
    point(3 * f),
    point(3 * f + 1),
    point(3 * f + 2),
  ]);
}

function addBox(
  tris: Triangle[],
  x0: number,
  y0: number,
  z0: number,
  x1: number,
  y1: number,
  z1: number
): void {
  tris.push(
    // Bottom
    [
      [x0, y0, z0],
      [x1, y1, z0],
      [x1, y0, z0],
    ],
    [
      [x0, y0, z0],
      [x0, y1, z0],
      [x1, y1, z0],
    ],
    // Top
    [
      [x0, y0, z1],
      [x1, y0, z1],
      [x1, y1, z1],
    ],
    [
      [x0, y0, z1],
      [x1, y1, z1],
      [x0, y1, z1],
    ],
    // Front
    [
      [x0, y0, z0],
      [x1, y0, z0],
      [x1, y0, z1],
    ],
    [
      [x0, y0, z0],
      [x1, y0, z1],
      [x0, y0, z1],
    ],
    // Back
    [
      [x0, y1, z0],
      [x1, y1, z1],
      [x1, y1, z0],
    ],
    [
      [x0, y1, z0],
      [x0, y1, z1],
      [x1, y1, z1],
    ],
    // Left
    [
      [x0, y0, z0],
      [x0, y0, z1],
      [x0, y1, z1],
    ],
    [
      [x0, y0, z0],
      [x0, y1, z1],
      [x0, y1, z0],
    ],
    // Right
    [
      [x1, y0, z0],
      [x1, y1, z1],
      [x1, y0, z1],
    ],
    [
      [x1, y0, z0],
      [x1, y1, z0],
      [x1, y1, z1],
    ]
  );
  markShell(tris);
}

function addAnnularRing(
  tris: Triangle[],
  rIn: number,
  rOut: number,
  z0: number,
  z1: number,
  cx = 0,
  cy = 0,
  segs = 96,
  aStart = 0,
  aEnd = Math.PI * 2
): void {
  const fullCircle = Math.abs(aEnd - aStart - Math.PI * 2) < 1e-6;
  for (let i = 0; i < segs; i++) {
    const a1 = aStart + ((aEnd - aStart) * i) / segs;
    const a2 = aStart + ((aEnd - aStart) * (i + 1)) / segs;
    const c1 = Math.cos(a1);
    const s1 = Math.sin(a1);
    const c2 = Math.cos(a2);
    const s2 = Math.sin(a2);

    const ix1 = cx + rIn * c1;
    const iy1 = cy + rIn * s1;
    const ix2 = cx + rIn * c2;
    const iy2 = cy + rIn * s2;
    const ox1 = cx + rOut * c1;
    const oy1 = cy + rOut * s1;
    const ox2 = cx + rOut * c2;
    const oy2 = cy + rOut * s2;

    tris.push(
      // Top
      [
        [ix1, iy1, z1],
        [ox1, oy1, z1],
        [ox2, oy2, z1],
      ],
      [
        [ix1, iy1, z1],
        [ox2, oy2, z1],
        [ix2, iy2, z1],
      ],
      // Bottom
      [
        [ix1, iy1, z0],
        [ox2, oy2, z0],
        [ox1, oy1, z0],
      ],
      [
        [ix1, iy1, z0],
        [ix2, iy2, z0],
        [ox2, oy2, z0],
      ],
      // Outer
      [
        [ox1, oy1, z0],
        [ox2, oy2, z0],
        [ox2, oy2, z1],
      ],
      [
        [ox1, oy1, z0],
        [ox2, oy2, z1],
        [ox1, oy1, z1],
      ],
      // Inner
      [
        [ix1, iy1, z0],
        [ix2, iy2, z1],
        [ix2, iy2, z0],
      ],
      [
        [ix1, iy1, z0],
        [ix1, iy1, z1],
        [ix2, iy2, z1],
      ]
    );
  }

  if (!fullCircle) {
    const ixs = cx + rIn * Math.cos(aStart);
    const iys = cy + rIn * Math.sin(aStart);
    const oxs = cx + rOut * Math.cos(aStart);
    const oys = cy + rOut * Math.sin(aStart);
    const ixe = cx + rIn * Math.cos(aEnd);
    const iye = cy + rIn * Math.sin(aEnd);
    const oxe = cx + rOut * Math.cos(aEnd);
    const oye = cy + rOut * Math.sin(aEnd);

    tris.push(
      [
        [ixs, iys, z0],
        [oxs, oys, z0],
        [oxs, oys, z1],
      ],
      [
        [ixs, iys, z0],
        [oxs, oys, z1],
        [ixs, iys, z1],
      ],
      [
        [ixe, iye, z0],
        [oxe, oye, z1],
        [oxe, oye, z0],
      ],
      [
        [ixe, iye, z0],
        [ixe, iye, z1],
        [oxe, oye, z1],
      ]
    );
  }
  markShell(tris);
}

function addWedgePointer(
  tris: Triangle[],
  rBase: number,
  rTip: number,
  angleRad: number,
  halfBaseAngle: number,
  z0: number,
  z1: number
): void {
  const bx1 = rBase * Math.cos(angleRad - halfBaseAngle);
  const by1 = rBase * Math.sin(angleRad - halfBaseAngle);
  const bx2 = rBase * Math.cos(angleRad + halfBaseAngle);
  const by2 = rBase * Math.sin(angleRad + halfBaseAngle);
  const tx = rTip * Math.cos(angleRad);
  const ty = rTip * Math.sin(angleRad);

  tris.push(
    [
      [bx1, by1, z1],
      [bx2, by2, z1],
      [tx, ty, z1],
    ],
    [
      [bx1, by1, z0],
      [tx, ty, z0],
      [bx2, by2, z0],
    ],
    [
      [bx1, by1, z0],
      [bx2, by2, z0],
      [bx2, by2, z1],
    ],
    [
      [bx1, by1, z0],
      [bx2, by2, z1],
      [bx1, by1, z1],
    ],
    [
      [bx2, by2, z0],
      [tx, ty, z0],
      [tx, ty, z1],
    ],
    [
      [bx2, by2, z0],
      [tx, ty, z1],
      [bx2, by2, z1],
    ],
    [
      [tx, ty, z0],
      [bx1, by1, z0],
      [bx1, by1, z1],
    ],
    [
      [tx, ty, z0],
      [bx1, by1, z1],
      [tx, ty, z1],
    ]
  );
  markShell(tris);
}

// ==============================================================================
// INVOLUTE GEAR & 9-STEPPED LEIBNIZ DRUM GEOMETRY
// ==============================================================================

function involutePoint(rBase: number, t: number): Point2D {
  return {
    x: rBase * (Math.cos(t) + t * Math.sin(t)),
    y: rBase * (Math.sin(t) - t * Math.cos(t)),
  };
}

export interface GearSpec {
  moduleNominal: number;
  moduleScaled: number;
  teeth: number;
  pressureAngleDeg: number;
  thicknessScaled: number;
  boreRadius: number;
  pitchDiameter: number;
  pitchRadius: number;
  baseDiameter: number;
  baseRadius: number;
  addendumDiameter: number;
  addendumRadius: number;
  dedendumDiameter: number;
  dedendumRadius: number;
  circularPitch: number;
  toothThickness: number;
  centerDistanceWithMate: number;
  contactRatioApprox: number;
  minTeethNoUndercut: number;
  isUndercut: boolean;
}

export function computeGearSpec(
  moduleVal: number,
  teeth: number,
  pressureAngleDeg: number,
  thicknessMm: number,
  shrinkageEnabled: boolean,
  mateTeeth = 12
): GearSpec {
  const scale = shrinkageEnabled ? SHRINKAGE_FACTOR : 1.0;
  const m = moduleVal * scale;
  const alpha = pressureAngleDeg * DEG;
  const pitchR = (m * teeth) / 2;
  const baseR = pitchR * Math.cos(alpha);
  const addR = pitchR + m;
  const boreR = 4.0 * scale;
  const dedR = Math.max(boreR + 1.5, pitchR - 1.25 * m);
  const circularPitch = Math.PI * m;
  const matePitchR = (m * mateTeeth) / 2;
  const mateBaseR = matePitchR * Math.cos(alpha);
  const mateAddR = matePitchR + m;
  const centerDist = pitchR + matePitchR;

  const lengthOfApproach = Math.sqrt(Math.max(0, addR * addR - baseR * baseR));
  const lengthOfRecess = Math.sqrt(
    Math.max(0, mateAddR * mateAddR - mateBaseR * mateBaseR)
  );
  const contactRatio =
    (lengthOfApproach + lengthOfRecess - centerDist * Math.sin(alpha)) /
    (circularPitch * Math.cos(alpha));
  const sinA = Math.sin(alpha);
  const minTeethNoUndercut = Math.ceil(2 / (sinA * sinA));

  return {
    moduleNominal: moduleVal,
    moduleScaled: m,
    teeth,
    pressureAngleDeg,
    thicknessScaled: thicknessMm * scale,
    boreRadius: boreR,
    pitchDiameter: pitchR * 2,
    pitchRadius: pitchR,
    baseDiameter: baseR * 2,
    baseRadius: baseR,
    addendumDiameter: addR * 2,
    addendumRadius: addR,
    dedendumDiameter: dedR * 2,
    dedendumRadius: dedR,
    circularPitch,
    toothThickness: circularPitch / 2,
    centerDistanceWithMate: centerDist,
    contactRatioApprox: Math.max(0, contactRatio),
    minTeethNoUndercut,
    isUndercut: teeth < minTeethNoUndercut,
  };
}

export function buildInvoluteGearProfile(
  moduleVal: number,
  teeth: number,
  pressureAngleDeg: number,
  boreRadius = 4.0,
  steps = 8
): Point2D[] {
  const alpha = pressureAngleDeg * DEG;
  const pitchR = (moduleVal * teeth) / 2;
  const baseR = pitchR * Math.cos(alpha);
  const addR = pitchR + moduleVal;
  const rootR = Math.max(boreRadius + 1.5, pitchR - 1.25 * moduleVal);

  const ratio = Math.max(1.0001, (addR / baseR) ** 2);
  const tMax = Math.sqrt(ratio - 1);
  const invAlpha = Math.tan(alpha) - alpha;
  const halfToothAngle = Math.PI / (2 * teeth) + invAlpha;
  const tStart =
    rootR > baseR ? Math.sqrt(Math.max(0, (rootR / baseR) ** 2 - 1)) : 0;

  const profile: Point2D[] = [];
  for (let i = 0; i < teeth; i++) {
    const centerAngle = (2 * Math.PI * i) / teeth;
    const rootStart = centerAngle - Math.PI / teeth;
    const toothRootStart = centerAngle - halfToothAngle;

    profile.push({
      x: rootR * Math.cos(rootStart),
      y: rootR * Math.sin(rootStart),
    });
    profile.push({
      x: rootR * Math.cos(toothRootStart),
      y: rootR * Math.sin(toothRootStart),
    });

    for (let s = 0; s <= steps; s++) {
      const t = tStart + ((tMax - tStart) * s) / steps;
      const p = involutePoint(baseR, t);
      const r = Math.hypot(p.x, p.y);
      const th = Math.atan2(p.y, p.x) + toothRootStart;
      profile.push({ x: r * Math.cos(th), y: r * Math.sin(th) });
    }

    const toothRootEnd = centerAngle + halfToothAngle;
    for (let s = steps; s >= 0; s--) {
      const t = tStart + ((tMax - tStart) * s) / steps;
      const p = involutePoint(baseR, t);
      const r = Math.hypot(p.x, p.y);
      const th = -Math.atan2(p.y, p.x) + toothRootEnd;
      profile.push({ x: r * Math.cos(th), y: r * Math.sin(th) });
    }

    profile.push({
      x: rootR * Math.cos(toothRootEnd),
      y: rootR * Math.sin(toothRootEnd),
    });
  }

  return profile;
}

export function profileToSvgPath(points: Point2D[]): string {
  if (!points.length) return '';
  let d = `M ${points[0].x.toFixed(3)} ${points[0].y.toFixed(3)}`;
  for (let i = 1; i < points.length; i++) {
    d += ` L ${points[i].x.toFixed(3)} ${points[i].y.toFixed(3)}`;
  }
  return `${d} Z`;
}

function extrudeProfileWithBore(
  tris: Triangle[],
  profile: Point2D[],
  boreR: number,
  z0: number,
  z1: number
): void {
  // Zero-area triangles came from repeated profile points and from radial
  // tooth flanks (two points at one angle). Merge the former, and tilt the
  // latter by 0.0001 rad (a few microns).
  const outline = profile.filter((p, i) => {
    const q = profile[(i + 1) % profile.length];
    return Math.hypot(p.x - q.x, p.y - q.y) > 1e-6;
  });
  let prev = -Infinity;
  const pts = outline.map((p) => {
    let a = Math.atan2(p.y, p.x);
    if (prev > -Infinity) a += 2 * Math.PI * Math.round((prev - a) / (2 * Math.PI));
    const next = Math.max(a, prev + 1e-4);
    prev = next;
    const r = Math.hypot(p.x, p.y);
    return { x: r * Math.cos(next), y: r * Math.sin(next) };
  });
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    const p1 = pts[i];
    const p2 = pts[j];
    const a1 = Math.atan2(p1.y, p1.x);
    const a2 = Math.atan2(p2.y, p2.x);
    const bx1 = boreR * Math.cos(a1);
    const by1 = boreR * Math.sin(a1);
    const bx2 = boreR * Math.cos(a2);
    const by2 = boreR * Math.sin(a2);

    tris.push(
      // Top cap
      [
        [bx1, by1, z1],
        [p1.x, p1.y, z1],
        [p2.x, p2.y, z1],
      ],
      [
        [bx1, by1, z1],
        [p2.x, p2.y, z1],
        [bx2, by2, z1],
      ],
      // Bottom cap
      [
        [bx1, by1, z0],
        [p2.x, p2.y, z0],
        [p1.x, p1.y, z0],
      ],
      [
        [bx1, by1, z0],
        [bx2, by2, z0],
        [p2.x, p2.y, z0],
      ],
      // Outer tooth wall
      [
        [p1.x, p1.y, z0],
        [p2.x, p2.y, z0],
        [p2.x, p2.y, z1],
      ],
      [
        [p1.x, p1.y, z0],
        [p2.x, p2.y, z1],
        [p1.x, p1.y, z1],
      ],
      // Inner bore wall
      [
        [bx1, by1, z0],
        [bx2, by2, z1],
        [bx2, by2, z0],
      ],
      [
        [bx1, by1, z0],
        [bx1, by1, z1],
        [bx2, by2, z1],
      ]
    );
  }
}

export function buildInvoluteGearTriangles(params: CadParams): Triangle[] {
  const scale = params.shrinkageEnabled ? SHRINKAGE_FACTOR : 1.0;
  const m = params.module * scale;
  const boreR = 4.0 * scale;
  const thickness = params.gearThickness * scale;
  const profile = buildInvoluteGearProfile(
    m,
    params.teeth,
    params.pressureAngle,
    boreR,
    7
  );
  const tris: Triangle[] = [];
  extrudeProfileWithBore(tris, profile, boreR, 0, thickness);
  return tris;
}

export function buildSteppedDrumTriangles(params: CadParams): Triangle[] {
  const scale = params.shrinkageEnabled ? SHRINKAGE_FACTOR : 1.0;
  const m = params.module * scale;
  const slots = params.drumSlots;
  const steppedTeeth = 9;
  const drumLength = params.drumLength * scale;
  const alpha = params.pressureAngle * DEG;
  const boreR = 5.0 * scale;

  const pitchR = (m * slots) / 2;
  const baseR = pitchR * Math.cos(alpha);
  const addR = pitchR + m;
  const rootR = Math.max(boreR + 2.0, pitchR - 1.25 * m);
  const tMax = Math.sqrt(Math.max(1.0001, (addR / baseR) ** 2) - 1);
  const halfTooth = Math.PI / (2 * slots) + (Math.tan(alpha) - alpha);
  const steps = 5;

  // One closed solid: a bored root cylinder with tooth i fused to it from
  // z = 0 up to (9 - i) steps. Walls are split at every step so edges meet.
  const sh = drumLength / steppedTeeth;
  const polar = (r: number, a: number): Point2D => ({
    x: r * Math.cos(a),
    y: r * Math.sin(a),
  });
  const tris: Triangle[] = [];
  // Skip triangles with a repeated corner (flank starting on the root circle).
  const tri = (a: Point2D, za: number, b: Point2D, zb: number, c: Point2D, zc: number) => {
    const same = (p: Point2D, zp: number, q: Point2D, zq: number) =>
      Math.hypot(p.x - q.x, p.y - q.y, zp - zq) < 1e-6;
    if (same(a, za, b, zb) || same(b, zb, c, zc) || same(c, zc, a, za)) return;
    tris.push([[a.x, a.y, za], [b.x, b.y, zb], [c.x, c.y, zc]]);
  };
  const flat = (a: Point2D, b: Point2D, c: Point2D, z: number, up: boolean) =>
    up ? tri(a, z, b, z, c, z) : tri(a, z, c, z, b, z);
  const wall = (p: Point2D, q: Point2D, from: number, to: number) => {
    for (let l = from; l < to; l++) {
      tri(p, l * sh, q, l * sh, q, (l + 1) * sh);
      tri(p, l * sh, q, (l + 1) * sh, p, (l + 1) * sh);
    }
  };

  const core: Point2D[] = [];
  for (let i = 0; i < slots; i++) {
    const ca = (2 * Math.PI * i) / slots;
    const t0 = ca - halfTooth;
    const t1 = ca + halfTooth;
    const arc = [0, 1, 2, 3, 4].map((n) => polar(rootR, t0 + ((t1 - t0) * n) / 4));
    core.push(polar(rootR, ca - Math.PI / slots), ...arc);

    const height = Math.max(0, steppedTeeth - i);
    for (let n = 0; n < 4; n++) wall(arc[n], arc[n + 1], height, steppedTeeth);
    wall(arc[4], polar(rootR, ca + Math.PI / slots), 0, steppedTeeth);
    wall(polar(rootR, ca - Math.PI / slots), arc[0], 0, steppedTeeth);
    if (height === 0) continue;

    const flank = (start: number, dir: number) =>
      Array.from({ length: steps + 1 }, (_, n) => {
        const p = involutePoint(baseR, (tMax * n) / steps);
        const r = Math.max(rootR, Math.hypot(p.x, p.y));
        return polar(r, start + dir * Math.atan2(p.y, p.x));
      });
    const left = flank(t0, 1);
    const right = flank(t1, -1);
    const outline = [arc[0], ...left, ...[...right].reverse(), arc[4]];
    for (let n = 0; n < outline.length - 1; n++) wall(outline[n], outline[n + 1], 0, height);

    for (const [z, up] of [[0, false], [height * sh, true]] as const) {
      flat(arc[0], left[0], arc[1], z, up);
      flat(arc[1], left[0], arc[2], z, up);
      flat(arc[2], left[0], right[0], z, up);
      flat(arc[2], right[0], arc[3], z, up);
      flat(arc[3], right[0], arc[4], z, up);
      for (let n = 0; n < steps; n++) {
        flat(left[n], left[n + 1], right[n + 1], z, up);
        flat(left[n], right[n + 1], right[n], z, up);
      }
    }
  }

  // End caps and bore wall
  const bore = core.map((p) => polar(boreR, Math.atan2(p.y, p.x)));
  for (let i = 0; i < core.length; i++) {
    const j = (i + 1) % core.length;
    for (const [z, up] of [[0, false], [drumLength, true]] as const) {
      flat(bore[i], core[i], core[j], z, up);
      flat(bore[i], core[j], bore[j], z, up);
    }
    wall(bore[j], bore[i], 0, steppedTeeth);
  }
  return tris;
}

// ==============================================================================
// STEREOGRAPHIC ASTROLABE PROJECTION ENGINE (20.5° N DEFAULT)
// ==============================================================================

function circleThroughThreePoints(
  p1: Point2D,
  p2: Point2D,
  p3: Point2D
): Circle2D | null {
  const d =
    2 * (p1.x * (p2.y - p3.y) + p2.x * (p3.y - p1.y) + p3.x * (p1.y - p2.y));
  if (Math.abs(d) < 1e-4) return null;
  const p1sq = p1.x * p1.x + p1.y * p1.y;
  const p2sq = p2.x * p2.x + p2.y * p2.y;
  const p3sq = p3.x * p3.x + p3.y * p3.y;
  const cx =
    (p1sq * (p2.y - p3.y) + p2sq * (p3.y - p1.y) + p3sq * (p1.y - p2.y)) / d;
  const cy =
    (p1sq * (p3.x - p2.x) + p2sq * (p1.x - p3.x) + p3sq * (p2.x - p1.x)) / d;
  const r = Math.hypot(p1.x - cx, p1.y - cy);
  if (!Number.isFinite(r) || r > 20000) return null;
  return { cx, cy, r };
}

function horizonHalfAngle(latRad: number, decRad: number): number | null {
  const val = -Math.tan(latRad) * Math.tan(decRad);
  if (val <= -1) return Math.PI; // circumpolar
  if (val >= 1) return 0; // never rises
  return Math.acos(val);
}

export function computeAstrolabeProjection(
  latitudeDeg: number,
  outerRadiusMm: number,
  shrinkageEnabled: boolean,
  almucantarStep = 10
): AstrolabeProjection {
  const scale = shrinkageEnabled ? SHRINKAGE_FACTOR : 1.0;
  const rOuter = outerRadiusMm * scale;
  const rInner = (outerRadiusMm - 10) * scale;
  const rBore = 4.0 * scale;
  const rCap = rInner - 2.0;

  const rEq = rCap / Math.tan(((90 + OBLIQUITY_DEG) / 2) * DEG);
  const rCan = rEq * Math.tan(((90 - OBLIQUITY_DEG) / 2) * DEG);

  const clampedLat = Math.max(2, Math.min(60, latitudeDeg));
  const lat = clampedLat * DEG;

  // In SVG coordinates (+Y down, North at top = -Y, South at bottom = +Y):
  // A point on the meridian at declination δ toward South has positive y.
  const yZenith = rEq * Math.tan(((90 - clampedLat) / 2) * DEG);
  const yNadir = -rEq * Math.tan(((90 + clampedLat) / 2) * DEG);

  const almucantarForAlt = (altDeg: number): Circle2D => {
    const yNorth = -rEq * Math.tan(((clampedLat - altDeg) / 2) * DEG);
    const ySouth = rEq * Math.tan(((180 - clampedLat - altDeg) / 2) * DEG);
    return {
      cx: 0,
      cy: (yNorth + ySouth) / 2,
      r: Math.abs(ySouth - yNorth) / 2,
      label: `${altDeg}°`,
    };
  };

  const horizon = almucantarForAlt(0);
  const almucantars: Circle2D[] = [];
  for (let alt = almucantarStep; alt < 90; alt += almucantarStep) {
    almucantars.push(almucantarForAlt(alt));
  }

  // Azimuth circles pass through Zenith and Nadir with centers on y = (yZenith + yNadir)/2
  const azCenterY = (yZenith + yNadir) / 2;
  const rPrime = Math.abs(yZenith - yNadir) / 2;
  const azimuths: Circle2D[] = [
    { cx: 0, cy: azCenterY, r: rPrime, label: 'E/W' },
  ];
  for (const deg of [20, 40, 60, 80, 100, 120, 140, 160]) {
    const rad = deg * DEG;
    const cx = rPrime / Math.tan(rad);
    const r = Math.abs(rPrime / Math.sin(rad));
    azimuths.push({ cx, cy: azCenterY, r, label: `${deg}°` });
  }

  // Unequal Planetary Hour lines below the horizon
  const hourArcs: string[] = [];
  const halfCan = horizonHalfAngle(lat, OBLIQUITY_DEG * DEG) ?? Math.PI * 0.5;
  const halfEq = Math.PI * 0.5;
  const halfCap = horizonHalfAngle(lat, -OBLIQUITY_DEG * DEG) ?? Math.PI * 0.5;

  // Below horizon centers on South (+Y) meridian at angle π/2
  const nightCan = Math.max(0.05, Math.PI - halfCan);
  const nightEq = Math.PI - halfEq;
  const nightCap = Math.max(0.05, Math.PI - halfCap);

  const ptOnCircle = (rad: number, angleFromNorth: number): Point2D => ({
    x: rad * Math.sin(angleFromNorth),
    y: -rad * Math.cos(angleFromNorth),
  });

  for (let h = 1; h <= 11; h++) {
    const frac = h / 12;
    const angCan = halfCan + frac * 2 * nightCan;
    const angEq = halfEq + frac * 2 * nightEq;
    const angCap = halfCap + frac * 2 * nightCap;

    const pCan = ptOnCircle(rCan, angCan);
    const pEq = ptOnCircle(rEq, angEq);
    const pCap = ptOnCircle(rCap, angCap);

    const c = circleThroughThreePoints(pCan, pEq, pCap);
    if (c) {
      const a1 = Math.atan2(pCan.y - c.cy, pCan.x - c.cx);
      const a2 = Math.atan2(pCap.y - c.cy, pCap.x - c.cx);
      let da = a2 - a1;
      while (da > Math.PI) da -= 2 * Math.PI;
      while (da < -Math.PI) da += 2 * Math.PI;
      const sweep = da >= 0 ? 1 : 0;
      hourArcs.push(
        `M ${pCan.x.toFixed(2)} ${pCan.y.toFixed(2)} A ${c.r.toFixed(2)} ${c.r.toFixed(2)} 0 0 ${sweep} ${pCap.x.toFixed(2)} ${pCap.y.toFixed(2)}`
      );
    } else {
      hourArcs.push(
        `M ${pCan.x.toFixed(2)} ${pCan.y.toFixed(2)} L ${pCap.x.toFixed(2)} ${pCap.y.toFixed(2)}`
      );
    }
  }

  // Ecliptic circle tangent to Tropic of Cancer (top) and Tropic of Capricorn (bottom)
  const eclR = (rCap + rCan) / 2;
  const eclCy = (rCap - rCan) / 2;

  return {
    scale,
    rOuter,
    rInner,
    rBore,
    rCap,
    rEq,
    rCan,
    zenithY: yZenith,
    nadirY: yNadir,
    horizon,
    almucantars,
    azimuths,
    hourArcs,
    ecliptic: { cx: 0, cy: eclCy, r: eclR },
  };
}

// ==============================================================================
// 5-PART ASTROLABE STL MESH BUILDERS
// ==============================================================================

export function buildAstrolabeMaterTriangles(params: CadParams): Triangle[] {
  const p = computeAstrolabeProjection(
    params.latitude,
    params.astrolabeRadius,
    params.shrinkageEnabled
  );
  const tris: Triangle[] = [];
  const baseH = 3.0 * p.scale;
  const rimH = 8.0 * p.scale;

  addAnnularRing(tris, p.rBore, p.rOuter, 0, baseH, 0, 0, 96);
  addAnnularRing(tris, p.rInner, p.rOuter, baseH, rimH, 0, 0, 96);
  // Suspension throne (Kursi) lug at top
  addAnnularRing(
    tris,
    p.rOuter - 1.0,
    p.rOuter + 14.0 * p.scale,
    0,
    rimH,
    0,
    0,
    16,
    78 * DEG,
    102 * DEG
  );
  return unionShells(tris);
}

export function buildAstrolabeTympanTriangles(params: CadParams): Triangle[] {
  const p = computeAstrolabeProjection(
    params.latitude,
    params.astrolabeRadius,
    params.shrinkageEnabled
  );
  const tris: Triangle[] = [];
  const tH = 2.5 * p.scale;
  const gD = 0.6 * p.scale;
  const gW = 0.5 * p.scale;

  const bands: Array<[number, number]> = [
    [p.rBore, p.rCan - gW],
    [p.rCan + gW, p.rEq - gW],
    [p.rEq + gW, p.rCap - gW],
    [p.rCap + gW, p.rInner - 0.3],
  ];
  for (const [ra, rb] of bands) {
    addAnnularRing(tris, ra, rb, 0, tH, 0, 0, 96);
  }
  for (const rg of [p.rCan, p.rEq, p.rCap]) {
    addAnnularRing(tris, rg - gW, rg + gW, 0, tH - gD, 0, 0, 96);
  }
  return unionShells(tris);
}

export function buildAstrolabeReteTriangles(params: CadParams): Triangle[] {
  const p = computeAstrolabeProjection(
    params.latitude,
    params.astrolabeRadius,
    params.shrinkageEnabled
  );
  const tris: Triangle[] = [];
  const reteH = 2.5 * p.scale;

  // Pivot hub
  addAnnularRing(tris, p.rBore, p.rBore + 5.0 * p.scale, 0, reteH, 0, 0, 48);
  // Outer Capricorn rim
  addAnnularRing(tris, p.rCap - 4.0 * p.scale, p.rCap, 0, reteH, 0, 0, 96);
  // Eccentric Ecliptic Ring
  const eclOut = p.ecliptic.r;
  const eclIn = eclOut - 5.5 * p.scale;
  addAnnularRing(tris, eclIn, eclOut, 0, reteH, 0, -p.ecliptic.cy, 96);
  // Four orthogonal colure bridge bars
  const bw = 2.2 * p.scale;
  addBox(tris, -bw, -p.rCap + 2 * p.scale, 0, bw, -p.rBore - 4 * p.scale, reteH);
  addBox(tris, -bw, p.rBore + 4 * p.scale, 0, bw, p.rCap - 2 * p.scale, reteH);
  addBox(tris, -p.rCap + 2 * p.scale, -bw, 0, -p.rBore - 4 * p.scale, bw, reteH);
  addBox(tris, p.rBore + 4 * p.scale, -bw, 0, p.rCap - 2 * p.scale, bw, reteH);
  // 8 Star Pointers
  for (const deg of [25, 65, 115, 155, 205, 245, 295, 335]) {
    addWedgePointer(
      tris,
      p.rCap - 3.5 * p.scale,
      p.rCap - 15.0 * p.scale,
      deg * DEG,
      4.5 * DEG,
      0,
      reteH
    );
  }
  return unionShells(tris);
}

export function buildAstrolabeAlidadeTriangles(params: CadParams): Triangle[] {
  const p = computeAstrolabeProjection(
    params.latitude,
    params.astrolabeRadius,
    params.shrinkageEnabled
  );
  const tris: Triangle[] = [];
  const ruleLen = p.rOuter - 2.0 * p.scale;
  const ruleW = 6.5 * p.scale;
  const ruleH = 2.5 * p.scale;
  const vaneDist = p.rInner - 10.0 * p.scale;
  const vaneH = 14.0 * p.scale;
  const vaneT = 2.5 * p.scale;

  addBox(tris, -ruleLen, -ruleW, 0, ruleLen, ruleW, ruleH);
  addAnnularRing(tris, p.rBore, ruleW + 2.5 * p.scale, 0, ruleH + 1.0 * p.scale, 0, 0, 48);
  addBox(tris, -vaneDist - vaneT, -ruleW, ruleH, -vaneDist, ruleW, ruleH + vaneH);
  addBox(tris, vaneDist, -ruleW, ruleH, vaneDist + vaneT, ruleW, ruleH + vaneH);
  return unionShells(tris);
}

export function buildAstrolabePinTriangles(params: CadParams): Triangle[] {
  const p = computeAstrolabeProjection(
    params.latitude,
    params.astrolabeRadius,
    params.shrinkageEnabled
  );
  const tris: Triangle[] = [];
  const pinR = p.rBore - 0.25 * p.scale;
  const pinLen = 22.0 * p.scale;

  addAnnularRing(tris, 0.5 * p.scale, pinR, 0, pinLen, 0, 0, 36);
  addAnnularRing(tris, 0.5 * p.scale, pinR + 3.5 * p.scale, 0, 2.5 * p.scale, 0, 0, 36);
  addBox(
    tris,
    -10 * p.scale,
    -1.5 * p.scale,
    pinLen - 5 * p.scale,
    10 * p.scale,
    1.5 * p.scale,
    pinLen - 2 * p.scale
  );
  return unionShells(tris);
}

// ==============================================================================
// UNIFIED 7-PART MANIFEST WITH LIVE VOLUME INTEGRATION
// ==============================================================================

export function computeAllPartSummaries(params: CadParams): PartSummary[] {
  const latLabel = params.latitude.toFixed(1).replace('.', '_');
  const modLabel = params.module.toFixed(1);

  const defs: Array<{
    id: string;
    partNumber: string;
    name: string;
    shortName: string;
    filename: string;
    category: 'astrolabe' | 'leibniz';
    process: string;
    featureNote: string;
    build: () => Triangle[];
  }> = [
    {
      id: 'mater',
      partNumber: '01',
      name: 'Astrolabe Mater (Housing & Throne)',
      shortName: 'Mater Housing',
      filename: `1_astrolabe_mater_${latLabel}N.stl`,
      category: 'astrolabe',
      process: 'Lost-Wax Casting / CNC',
      featureNote: `Recessed basin, 360° limb, Kursi lug · OD ${(params.astrolabeRadius * 2 * (params.shrinkageEnabled ? SHRINKAGE_FACTOR : 1)).toFixed(1)} mm`,
      build: () => buildAstrolabeMaterTriangles(params),
    },
    {
      id: 'tympan',
      partNumber: '02',
      name: `Astrolabe Tympan (${params.latitude.toFixed(1)}° N Plate)`,
      shortName: 'Tympan Plate',
      filename: `2_astrolabe_tympan_${latLabel}N.stl`,
      category: 'astrolabe',
      process: '2.5D CNC Engraving',
      featureNote: 'Tropical grooves, stereographic horizon & almucantar plate',
      build: () => buildAstrolabeTympanTriangles(params),
    },
    {
      id: 'rete',
      partNumber: '03',
      name: 'Astrolabe Openwork Rete',
      shortName: 'Openwork Rete',
      filename: `3_astrolabe_rete_${latLabel}N.stl`,
      category: 'astrolabe',
      process: '2.5D CNC / Investment Cast',
      featureNote: 'Eccentric ecliptic ring, colure bridges & 8 flame star pointers',
      build: () => buildAstrolabeReteTriangles(params),
    },
    {
      id: 'alidade',
      partNumber: '04',
      name: 'Astrolabe Alidade Sighting Rule',
      shortName: 'Alidade Rule',
      filename: `4_astrolabe_alidade_${latLabel}N.stl`,
      category: 'astrolabe',
      process: 'CNC / Cast Brass',
      featureNote: 'Balanced sighting bar with center boss & twin pinhole vanes',
      build: () => buildAstrolabeAlidadeTriangles(params),
    },
    {
      id: 'pin',
      partNumber: '05',
      name: 'Axis Pin & Faras Wedge',
      shortName: 'Axis Pin & Faras',
      filename: `5_astrolabe_axis_pin_faras.stl`,
      category: 'astrolabe',
      process: 'Lathe / Milling',
      featureNote: 'Low-friction central pivot shaft & tapered locking wedge',
      build: () => buildAstrolabePinTriangles(params),
    },
    {
      id: 'gear',
      partNumber: '06',
      name: `Involute Counting Gear (${params.teeth}T, m=${modLabel})`,
      shortName: `Counting Gear ${params.teeth}T`,
      filename: `6_involute_gear_${params.teeth}T_m${modLabel}.stl`,
      category: 'leibniz',
      process: 'CNC / Investment Cast',
      featureNote: `${params.pressureAngle}° pressure angle, ${params.gearThickness} mm thick, true involute flanks`,
      build: () => buildInvoluteGearTriangles(params),
    },
    {
      id: 'drum',
      partNumber: '07',
      name: `Leibniz 9-Stepped Drum (m=${modLabel})`,
      shortName: '9-Stepped Drum',
      filename: `7_leibniz_stepped_drum_9T_m${modLabel}.stl`,
      category: 'leibniz',
      process: '4-Axis Rotary CNC (X,Y,Z,A)',
      featureNote: `Graduated 1–9 tooth cylinder · L=${params.drumLength} mm`,
      build: () => buildSteppedDrumTriangles(params),
    },
  ];

  return defs.map((def) => {
    const tris = def.build();
    const volMm3 = computeMeshVolumeMm3(tris);
    const volCm3 = volMm3 / 1000;
    const netBrassG = volCm3 * BRASS_DENSITY_G_CM3;
    const grossBrassG = netBrassG * SPRUE_ALLOWANCE_FACTOR;
    return {
      id: def.id,
      partNumber: def.partNumber,
      name: def.name,
      shortName: def.shortName,
      filename: def.filename,
      category: def.category,
      process: def.process,
      featureNote: def.featureNote,
      volumeCm3: volCm3,
      netBrassG,
      grossBrassG,
      triangleCount: tris.length,
      byteSize: 84 + tris.length * 50,
      buildStl: (unit: ExportUnit = 'mm') => encodeBinaryStl(def.name, tris, unit),
      buildAsciiStl: (unit: ExportUnit = 'mm', maxFacets?: number) =>
        writeAsciiStl(def.name, tris, unit, maxFacets),
    };
  });
}

// ==============================================================================
// 1:1 SCALE 2D SVG EXPORT GENERATORS (STRICT W3C NAMESPACE)
// ==============================================================================

export function generateGearSvg(params: CadParams): string {
  const spec = computeGearSpec(
    params.module,
    params.teeth,
    params.pressureAngle,
    params.gearThickness,
    params.shrinkageEnabled
  );
  const profile = buildInvoluteGearProfile(
    spec.moduleScaled,
    params.teeth,
    params.pressureAngle,
    spec.boreRadius,
    10
  );
  const pad = 10;
  const half = spec.addendumRadius + pad;
  const size = half * 2;
  const path = profileToSvgPath(profile);

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size.toFixed(2)}mm" height="${size.toFixed(2)}mm" viewBox="${(-half).toFixed(2)} ${(-half).toFixed(2)} ${size.toFixed(2)} ${size.toFixed(2)}">
  <title>Involute Spur Gear m=${params.module}mm Z=${params.teeth} PA=${params.pressureAngle}deg (${params.shrinkageEnabled ? '+2% Brass Shrinkage' : '1:1 Nominal'})</title>
  <rect x="${(-half).toFixed(2)}" y="${(-half).toFixed(2)}" width="${size.toFixed(2)}" height="${size.toFixed(2)}" fill="#080d16"/>
  <circle cx="0" cy="0" r="${spec.addendumRadius.toFixed(3)}" fill="none" stroke="#22d3ee" stroke-width="0.25" stroke-dasharray="2,1.5"/>
  <circle cx="0" cy="0" r="${spec.pitchRadius.toFixed(3)}" fill="none" stroke="#d4af37" stroke-width="0.3" stroke-dasharray="4,2"/>
  <circle cx="0" cy="0" r="${spec.baseRadius.toFixed(3)}" fill="none" stroke="#d97742" stroke-width="0.2" stroke-dasharray="1.5,1.5"/>
  <circle cx="0" cy="0" r="${spec.dedendumRadius.toFixed(3)}" fill="none" stroke="#64748b" stroke-width="0.2"/>
  <path d="${path}" fill="rgba(212,175,55,0.14)" stroke="#d4af37" stroke-width="0.35" stroke-linejoin="round"/>
  <circle cx="0" cy="0" r="${spec.boreRadius.toFixed(3)}" fill="#080d16" stroke="#22d3ee" stroke-width="0.3"/>
  <line x1="${(-half + 3).toFixed(2)}" y1="0" x2="${(half - 3).toFixed(2)}" y2="0" stroke="#334155" stroke-width="0.2"/>
  <line x1="0" y1="${(-half + 3).toFixed(2)}" x2="0" y2="${(half - 3).toFixed(2)}" stroke="#334155" stroke-width="0.2"/>
  <text x="${(-half + 4).toFixed(2)}" y="${(half - 4).toFixed(2)}" fill="#94a3b8" font-family="monospace" font-size="2.8">m=${params.module}mm | Z=${params.teeth} | α=${params.pressureAngle}° | Dp=${spec.pitchDiameter.toFixed(2)}mm | ${params.shrinkageEnabled ? '+2% Shrinkage ON' : '1:1 Nominal'}</text>
</svg>`;
}

export function generateAstrolabeSvg(params: CadParams): string {
  const p = computeAstrolabeProjection(
    params.latitude,
    params.astrolabeRadius,
    params.shrinkageEnabled,
    10
  );
  const cx = p.rOuter + 8;
  const cy = p.rOuter + 8;
  const size = cx * 2;

  const almLines = p.almucantars
    .map(
      (a) =>
        `    <circle cx="${cx.toFixed(2)}" cy="${(cy + a.cy).toFixed(2)}" r="${a.r.toFixed(2)}" fill="none" stroke="#38bdf8" stroke-width="0.22"/>`
    )
    .join('\n');

  const azLines = p.azimuths
    .map(
      (a) =>
        `    <circle cx="${(cx + a.cx).toFixed(2)}" cy="${(cy + a.cy).toFixed(2)}" r="${a.r.toFixed(2)}" fill="none" stroke="#64748b" stroke-width="0.18"/>`
    )
    .join('\n');

  const hourPaths = p.hourArcs
    .map(
      (d) =>
        `    <path d="${d}" transform="translate(${cx.toFixed(2)}, ${cy.toFixed(2)})" fill="none" stroke="#d97742" stroke-width="0.25"/>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${size.toFixed(2)}mm" height="${size.toFixed(2)}mm" viewBox="0 0 ${size.toFixed(2)} ${size.toFixed(2)}">
  <title>Stereographic Astrolabe Plate ${params.latitude.toFixed(1)}° N (${params.shrinkageEnabled ? '+2% Brass Shrinkage' : '1:1 Nominal'})</title>
  <rect width="100%" height="100%" fill="#080d16"/>
  <defs>
    <clipPath id="tympanClip"><circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${p.rCap.toFixed(2)}"/></clipPath>
    <clipPath id="belowHorizon"><circle cx="${cx.toFixed(2)}" cy="${(cy + p.horizon.cy).toFixed(2)}" r="${p.horizon.r.toFixed(2)}"/></clipPath>
  </defs>
  <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${p.rOuter.toFixed(2)}" fill="none" stroke="#d4af37" stroke-width="0.6"/>
  <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${p.rInner.toFixed(2)}" fill="none" stroke="#22d3ee" stroke-width="0.35"/>
  <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${p.rCap.toFixed(2)}" fill="none" stroke="#d4af37" stroke-width="0.35"/>
  <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${p.rEq.toFixed(2)}" fill="none" stroke="#22d3ee" stroke-width="0.3" stroke-dasharray="2,1.2"/>
  <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${p.rCan.toFixed(2)}" fill="none" stroke="#d4af37" stroke-width="0.3"/>
  <line x1="${(cx - p.rInner).toFixed(2)}" y1="${cy.toFixed(2)}" x2="${(cx + p.rInner).toFixed(2)}" y2="${cy.toFixed(2)}" stroke="#475569" stroke-width="0.25"/>
  <line x1="${cx.toFixed(2)}" y1="${(cy - p.rInner).toFixed(2)}" x2="${cx.toFixed(2)}" y2="${(cy + p.rInner).toFixed(2)}" stroke="#475569" stroke-width="0.25"/>
  <g clip-path="url(#tympanClip)">
${azLines}
${almLines}
    <circle cx="${cx.toFixed(2)}" cy="${(cy + p.horizon.cy).toFixed(2)}" r="${p.horizon.r.toFixed(2)}" fill="none" stroke="#22d3ee" stroke-width="0.55"/>
${hourPaths}
  </g>
  <circle cx="${cx.toFixed(2)}" cy="${cy.toFixed(2)}" r="${p.rBore.toFixed(2)}" fill="#080d16" stroke="#d4af37" stroke-width="0.4"/>
  <text x="5" y="${(size - 4).toFixed(2)}" fill="#94a3b8" font-family="monospace" font-size="3">LAT ${params.latitude.toFixed(1)}° N | OD ${(p.rOuter * 2).toFixed(1)} mm | ${params.shrinkageEnabled ? '+2% Casting Shrinkage' : '1:1 Nominal'}</text>
</svg>`;
}

// ==============================================================================
// CNC G-CODE GENERATORS (.NC)
// ==============================================================================

export function generateAstrolabe25DGcode(params: CadParams): string {
  const p = computeAstrolabeProjection(
    params.latitude,
    params.astrolabeRadius,
    params.shrinkageEnabled
  );
  const toolDia = 1.5;
  const safeZ = 5.0;
  const engraveZ = -0.6 * p.scale;
  const cutDepth = -2.6 * p.scale;
  const feedXY = 450;
  const feedZ = 150;

  const lines: string[] = [
    `(YANTRA-TO-SILICON 2.5D CNC TOOLPATH - LATITUDE ${params.latitude.toFixed(1)}N)`,
    `(TOOL: ${toolDia}MM ENDMILL | UNITS: MM | ORIGIN: CENTER TOP Z0)`,
    `(BRASS SHRINKAGE +2%: ${params.shrinkageEnabled ? 'ENABLED' : 'DISABLED'})`,
    'G21 G90 G17',
    `G0 Z${safeZ.toFixed(2)}`,
    'M3 S14000',
    '',
    '(--- OPERATION 1: CENTER PIVOT BORE INTERPOLATION ---)',
    `G0 X${(p.rBore - toolDia / 2).toFixed(3)} Y0.000`,
    `G1 Z${cutDepth.toFixed(3)} F${feedZ}`,
    `G2 I-${(p.rBore - toolDia / 2).toFixed(3)} J0.000 F${feedXY}`,
    `G0 Z${safeZ.toFixed(2)}`,
    '',
    '(--- OPERATION 2: TYMPAN STEREOGRAPHIC CIRCLES ENGRAVING ---)',
  ];

  for (const [label, rad] of [
    ['TROPIC OF CANCER', p.rCan],
    ['CELESTIAL EQUATOR', p.rEq],
    ['TROPIC OF CAPRICORN', p.rCap],
  ] as Array<[string, number]>) {
    lines.push(
      `(ENGRAVE: ${label} R=${rad.toFixed(2)}MM)`,
      `G0 X${rad.toFixed(3)} Y0.000`,
      `G1 Z${engraveZ.toFixed(3)} F${feedZ}`,
      `G2 I-${rad.toFixed(3)} J0.000 F${feedXY}`,
      `G0 Z${safeZ.toFixed(2)}`
    );
  }

  // Clipped Local Horizon Arc (math Y-up -> flip sign from SVG cy)
  lines.push('(ENGRAVE: LOCAL HORIZON ARC)');
  const hCy = -p.horizon.cy;
  const hPts: Point2D[] = [];
  for (let deg = 0; deg <= 360; deg += 2) {
    const th = deg * DEG;
    const px = p.horizon.r * Math.cos(th);
    const py = hCy + p.horizon.r * Math.sin(th);
    if (Math.hypot(px, py) <= p.rCap) hPts.push({ x: px, y: py });
  }
  if (hPts.length > 1) {
    lines.push(
      `G0 X${hPts[0].x.toFixed(3)} Y${hPts[0].y.toFixed(3)}`,
      `G1 Z${engraveZ.toFixed(3)} F${feedZ}`
    );
    for (let i = 1; i < hPts.length; i++) {
      lines.push(
        `G1 X${hPts[i].x.toFixed(3)} Y${hPts[i].y.toFixed(3)} F${feedXY}`
      );
    }
    lines.push(`G0 Z${safeZ.toFixed(2)}`);
  }

  // Openwork Rete Eccentric Ecliptic Ring
  const eclOut = p.ecliptic.r;
  const eclIn = eclOut - 5.5 * p.scale;
  const eclCy = -p.ecliptic.cy;
  lines.push('', '(--- OPERATION 3: OPENWORK RETE ECLIPTIC RING CONTOUR ---)');
  for (const [pass, zVal] of [
    [1, cutDepth / 2],
    [2, cutDepth],
  ]) {
    lines.push(
      `(PASS ${pass} AT Z=${zVal.toFixed(3)}MM)`,
      `G0 X${(eclIn - toolDia / 2).toFixed(3)} Y${eclCy.toFixed(3)}`,
      `G1 Z${zVal.toFixed(3)} F${feedZ}`,
      `G3 I-${(eclIn - toolDia / 2).toFixed(3)} J0.000 F${feedXY}`,
      `G0 Z${safeZ.toFixed(2)}`,
      `G0 X${(eclOut + toolDia / 2).toFixed(3)} Y${eclCy.toFixed(3)}`,
      `G1 Z${zVal.toFixed(3)} F${feedZ}`,
      `G2 I-${(eclOut + toolDia / 2).toFixed(3)} J0.000 F${feedXY}`,
      `G0 Z${safeZ.toFixed(2)}`
    );
  }

  // Outer perimeter profile
  const outerCutR = p.rInner - 0.3 + toolDia / 2;
  lines.push('', '(--- OPERATION 4: OUTER PLATE PERIMETER PROFILE ---)');
  for (const zVal of [cutDepth / 2, cutDepth]) {
    lines.push(
      `G0 X${outerCutR.toFixed(3)} Y0.000`,
      `G1 Z${zVal.toFixed(3)} F${feedZ}`,
      `G2 I-${outerCutR.toFixed(3)} J0.000 F${feedXY}`,
      `G0 Z${safeZ.toFixed(2)}`
    );
  }

  lines.push('M5', 'G0 X0.000 Y0.000', 'M30');
  return lines.join('\n');
}

export function generateLeibniz4AxisGcode(params: CadParams): string {
  const scale = params.shrinkageEnabled ? SHRINKAGE_FACTOR : 1.0;
  const m = params.module * scale;
  const L = params.drumLength * scale;
  const slots = params.drumSlots;
  const steppedTeeth = 9;
  const boreR = 5.0 * scale;

  const pitchR = (m * slots) / 2;
  const outerR = pitchR + m;
  const rootR = Math.max(boreR + 2.0, pitchR - 1.25 * m);
  const toothDepth = outerR - rootR;

  const toolDia = 2.0;
  const safeZ = outerR + 6.0;
  const feedXY = 400;
  const feedZ = 120;
  const sliceLen = L / steppedTeeth;
  const indexAngle = 360 / slots;

  const lines: string[] = [
    '(YANTRA-TO-SILICON: 4-AXIS ROTARY CNC TOOLPATH - LEIBNIZ 9-STEPPED DRUM)',
    `(STOCK: BRASS CYLINDER OD ${(2 * outerR).toFixed(2)}MM x LENGTH ${L.toFixed(2)}MM | MODULE ${m.toFixed(3)}MM)`,
    `(TOOL: ${toolDia}MM FLAT ENDMILL | A-AXIS INDEXING: ${indexAngle.toFixed(2)} DEG/SLOT)`,
    'G21 G90 G17',
    `G0 Z${safeZ.toFixed(3)}`,
    'G0 A0.000',
    'M3 S12000',
    '',
  ];

  for (let slotIdx = 0; slotIdx < slots; slotIdx++) {
    const aDeg = slotIdx * indexAngle;
    const retained = slotIdx < steppedTeeth ? steppedTeeth - slotIdx : 0;
    const cutStartX = retained * sliceLen;
    const cutEndX = L + toolDia / 2;

    lines.push(
      `(--- A-AXIS SLOT ${slotIdx + 1}/${slots} | A=${aDeg.toFixed(2)} DEG | RETAINED STEPS: ${retained}/9 ---)`,
      `G0 A${aDeg.toFixed(3)}`
    );

    if (cutStartX < cutEndX) {
      for (const [pass, zTarget] of [
        [1, outerR - toothDepth * 0.55],
        [2, rootR],
      ]) {
        lines.push(
          `(PASS ${pass}: Z=${zTarget.toFixed(3)}MM FROM X=${cutStartX.toFixed(2)} TO X=${cutEndX.toFixed(2)})`,
          `G0 X${cutStartX.toFixed(3)} Y0.000`,
          `G1 Z${zTarget.toFixed(3)} F${feedZ}`,
          `G1 X${cutEndX.toFixed(3)} F${feedXY}`,
          `G0 Z${safeZ.toFixed(3)}`
        );
      }
    } else {
      lines.push('(FULL-LENGTH TOOTH #1 RETAINED - NO AXIAL RELIEF CUT)');
    }
    lines.push('');
  }

  lines.push('M5', `G0 Z${safeZ.toFixed(3)}`, 'G0 X0.000 Y0.000 A0.000', 'M30');
  return lines.join('\n');
}
