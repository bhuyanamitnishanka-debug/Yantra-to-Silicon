import type { Triangle } from '../types/cad';

export type ExportUnit = 'mm' | 'cm' | 'in' | 'm';

export const UNIT_SCALES: Record<ExportUnit, number> = {
  mm: 1,
  cm: 0.1,
  in: 1 / 25.4,
  m: 0.001,
};

export const UNIT_LABELS: Record<ExportUnit, string> = {
  mm: 'Millimetres (mm)',
  cm: 'Centimetres (cm)',
  in: 'Inches (in)',
  m: 'Metres (m)',
};

export function withUnitSuffix(filename: string, unit: ExportUnit): string {
  if (unit === 'mm') return filename;
  return filename.replace(/\.stl$/i, `_${unit}.stl`);
}

export function scaleTriangles(triangles: Triangle[], unit: ExportUnit): Triangle[] {
  const s = UNIT_SCALES[unit];
  if (s === 1) return triangles;
  return triangles.map(([a, b, c]) => [
    [a[0] * s, a[1] * s, a[2] * s],
    [b[0] * s, b[1] * s, b[2] * s],
    [c[0] * s, c[1] * s, c[2] * s],
  ]);
}

function sanitizeBinaryHeader(label: string, unit: ExportUnit): string {
  const cleanLabel = label.replace(/[\r\n\0]+/g, ' ').trim();
  const raw = `YantraToSilicon units=${unit} | ${cleanLabel}`;
  const safe = /^solid/i.test(raw) ? `Binary ${raw}` : raw;
  return safe.slice(0, 80);
}

export function writeBinaryStl(
  label: string,
  triangles: Triangle[],
  unit: ExportUnit = 'mm'
): Uint8Array {
  const scaled = scaleTriangles(triangles, unit);
  const byteLength = 84 + scaled.length * 50;
  const buffer = new ArrayBuffer(byteLength);
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);

  const headerText = sanitizeBinaryHeader(label, unit);
  new TextEncoder().encodeInto(headerText, new Uint8Array(buffer, 0, 80));
  view.setUint32(80, scaled.length, true);

  let offset = 84;
  for (let i = 0; i < scaled.length; i++) {
    const [v1, v2, v3] = scaled[i];
    const ux = v2[0] - v1[0];
    const uy = v2[1] - v1[1];
    const uz = v2[2] - v1[2];
    const vx = v3[0] - v1[0];
    const vy = v3[1] - v1[1];
    const vz = v3[2] - v1[2];

    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const norm = Math.hypot(nx, ny, nz) || 1;
    nx /= norm;
    ny /= norm;
    nz /= norm;

    view.setFloat32(offset, nx, true);
    view.setFloat32(offset + 4, ny, true);
    view.setFloat32(offset + 8, nz, true);
    offset += 12;

    const verts = [v1, v2, v3];
    for (let k = 0; k < 3; k++) {
      view.setFloat32(offset, verts[k][0], true);
      view.setFloat32(offset + 4, verts[k][1], true);
      view.setFloat32(offset + 8, verts[k][2], true);
      offset += 12;
    }

    view.setUint16(offset, 0, true);
    offset += 2;
  }

  return bytes;
}

export function writeAsciiStl(
  label: string,
  triangles: Triangle[],
  unit: ExportUnit = 'mm',
  maxFacets?: number
): string {
  const scaled = scaleTriangles(triangles, unit);
  const safeName = label.replace(/[^a-zA-Z0-9_-]+/g, '_').slice(0, 48) || 'part';
  const count = maxFacets ? Math.min(scaled.length, maxFacets) : scaled.length;
  const out: string[] = [`solid ${safeName}_units_${unit}`];

  for (let i = 0; i < count; i++) {
    const [v1, v2, v3] = scaled[i];
    const ux = v2[0] - v1[0];
    const uy = v2[1] - v1[1];
    const uz = v2[2] - v1[2];
    const vx = v3[0] - v1[0];
    const vy = v3[1] - v1[1];
    const vz = v3[2] - v1[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const norm = Math.hypot(nx, ny, nz) || 1;
    nx /= norm;
    ny /= norm;
    nz /= norm;

    out.push(
      `  facet normal ${nx.toFixed(6)} ${ny.toFixed(6)} ${nz.toFixed(6)}`,
      '    outer loop',
      `      vertex ${v1[0].toFixed(5)} ${v1[1].toFixed(5)} ${v1[2].toFixed(5)}`,
      `      vertex ${v2[0].toFixed(5)} ${v2[1].toFixed(5)} ${v2[2].toFixed(5)}`,
      `      vertex ${v3[0].toFixed(5)} ${v3[1].toFixed(5)} ${v3[2].toFixed(5)}`,
      '    endloop',
      '  endfacet'
    );
  }

  if (maxFacets && scaled.length > maxFacets) {
    out.push(`  ; ... ${scaled.length - maxFacets} more facets omitted in preview ...`);
  }
  out.push(`endsolid ${safeName}_units_${unit}`);
  return out.join('\n');
}

export function isBinaryStl(buf: ArrayBuffer | Uint8Array): boolean {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (bytes.byteLength < 84) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const n = view.getUint32(80, true);
  return bytes.byteLength === 84 + 50 * n;
}

export function readStlHeader(buf: ArrayBuffer | Uint8Array): string {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (bytes.byteLength < 80) return '';
  return new TextDecoder()
    .decode(bytes.subarray(0, 80))
    .replace(/\0+$/g, '')
    .trim();
}

export function parseBinaryStlBuffers(buf: ArrayBuffer | Uint8Array): {
  triangleCount: number;
  positions: Float32Array;
  normals: Float32Array;
  header: string;
} {
  const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (!isBinaryStl(bytes)) {
    throw new Error('Not a valid binary STL buffer');
  }
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const n = view.getUint32(80, true);
  const positions = new Float32Array(n * 9);
  const normals = new Float32Array(n * 9);

  for (let i = 0, o = 84; i < n; i++, o += 50) {
    const nx = view.getFloat32(o, true);
    const ny = view.getFloat32(o + 4, true);
    const nz = view.getFloat32(o + 8, true);
    for (let v = 0; v < 3; v++) {
      const dst = i * 9 + v * 3;
      normals[dst] = nx;
      normals[dst + 1] = ny;
      normals[dst + 2] = nz;
      const p = o + 12 + v * 12;
      positions[dst] = view.getFloat32(p, true);
      positions[dst + 1] = view.getFloat32(p + 4, true);
      positions[dst + 2] = view.getFloat32(p + 8, true);
    }
  }

  return {
    triangleCount: n,
    positions,
    normals,
    header: readStlHeader(bytes),
  };
}
