import { CadParams, DEFAULT_CAD_PARAMS, PressureAngle } from '../types/cad';

function clamp(val: number, min: number, max: number, fallback: number): number {
  if (!Number.isFinite(val)) return fallback;
  return Math.min(max, Math.max(min, val));
}

export function clampCadParams(raw: Partial<CadParams>): CadParams {
  const m = clamp(Number(raw.module), 1.25, 10, DEFAULT_CAD_PARAMS.module);
  const paRaw = Number(raw.pressureAngle);
  const pressureAngle: PressureAngle = paRaw === 14.5 ? 14.5 : 20;

  return {
    module: Math.round(m * 4) / 4,
    teeth: Math.round(clamp(Number(raw.teeth), 8, 40, DEFAULT_CAD_PARAMS.teeth)),
    pressureAngle,
    gearThickness: Math.round(
      clamp(Number(raw.gearThickness), 4, 20, DEFAULT_CAD_PARAMS.gearThickness)
    ),
    drumSlots: Math.round(
      clamp(Number(raw.drumSlots), 12, 12, DEFAULT_CAD_PARAMS.drumSlots)
    ),
    drumLength: Math.round(
      clamp(Number(raw.drumLength), 30, 75, DEFAULT_CAD_PARAMS.drumLength)
    ),
    latitude:
      Math.round(clamp(Number(raw.latitude), 0, 60, DEFAULT_CAD_PARAMS.latitude) * 2) /
      2,
    astrolabeRadius:
      Math.round(
        clamp(Number(raw.astrolabeRadius), 60, 130, DEFAULT_CAD_PARAMS.astrolabeRadius) /
          5
      ) * 5,
    reteAngle:
      ((Math.round(Number(raw.reteAngle ?? DEFAULT_CAD_PARAMS.reteAngle)) % 360) +
        360) %
      360,
    shrinkageEnabled:
      typeof raw.shrinkageEnabled === 'boolean'
        ? raw.shrinkageEnabled
        : DEFAULT_CAD_PARAMS.shrinkageEnabled,
    manufacturingMethod:
      raw.manufacturingMethod === 'hand-carved' ? 'hand-carved' : 'cnc-pattern',
  };
}

export function encodeCadParamsHash(params: CadParams): string {
  const q = new URLSearchParams();
  q.set('m', params.module.toFixed(2).replace(/\.?0+$/, ''));
  q.set('Z', String(params.teeth));
  q.set('a', String(params.pressureAngle));
  q.set('t', String(params.gearThickness));
  q.set('L', String(params.drumLength));
  q.set('lat', params.latitude.toFixed(1).replace(/\.0$/, ''));
  q.set('R', String(params.astrolabeRadius));
  q.set('rete', String(Math.round(params.reteAngle)));
  q.set('shrink', params.shrinkageEnabled ? '1' : '0');
  return `#${q.toString()}`;
}

export function decodeCadParamsHash(hash: string): Partial<CadParams> | null {
  const raw = hash.replace(/^#/, '').trim();
  if (!raw || !raw.includes('=')) return null;
  const q = new URLSearchParams(raw);
  const patch: Partial<CadParams> = {};
  let found = false;

  const num = (key: string): number | undefined => {
    const v = q.get(key);
    if (v === null || v === '') return undefined;
    const n = Number(v);
    return Number.isFinite(n) ? n : undefined;
  };

  const m = num('m');
  if (m !== undefined) {
    patch.module = m;
    found = true;
  }
  const z = num('Z');
  if (z !== undefined) {
    patch.teeth = z;
    found = true;
  }
  const a = num('a');
  if (a === 14.5 || a === 20) {
    patch.pressureAngle = a;
    found = true;
  }
  const t = num('t');
  if (t !== undefined) {
    patch.gearThickness = t;
    found = true;
  }
  const l = num('L');
  if (l !== undefined) {
    patch.drumLength = l;
    found = true;
  }
  const lat = num('lat');
  if (lat !== undefined) {
    patch.latitude = lat;
    found = true;
  }
  const r = num('R');
  if (r !== undefined) {
    patch.astrolabeRadius = r;
    found = true;
  }
  const rete = num('rete');
  if (rete !== undefined) {
    patch.reteAngle = rete;
    found = true;
  }
  const shrink = q.get('shrink');
  if (shrink === '1' || shrink === '0') {
    patch.shrinkageEnabled = shrink === '1';
    found = true;
  }

  return found ? patch : null;
}

export function buildShareableDesignUrl(params: CadParams): string {
  const url = new URL(window.location.href);
  url.hash = encodeCadParamsHash(params);
  return url.toString();
}
