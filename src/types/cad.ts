export type ActiveTab =
  | 'overview'
  | 'engineering-lab'
  | 'timeline'
  | 'gear-cad'
  | 'astrolabe'
  | 'assembly'
  | 'foundry';

export type PressureAngle = 14.5 | 20;
export type ManufacturingMethod = 'cnc-pattern' | 'hand-carved';
export type Vec3 = [number, number, number];
export type Triangle = [Vec3, Vec3, Vec3];

export interface CadParams {
  module: number;
  teeth: number;
  pressureAngle: PressureAngle;
  gearThickness: number;
  drumSlots: number;
  drumLength: number;
  latitude: number;
  astrolabeRadius: number;
  reteAngle: number;
  shrinkageEnabled: boolean;
  manufacturingMethod: ManufacturingMethod;
}

export interface FoundryRates {
  brassPerKg: number;
  waxPerKg: number;
  slurryPerKg: number;
  fuelAndFluxFlat: number;
  cncPatternFlat: number;
  handCarveLaborFlat: number;
}

export interface PartSummary {
  id: string;
  partNumber: string;
  name: string;
  shortName: string;
  filename: string;
  category: 'astrolabe' | 'leibniz';
  process: string;
  featureNote: string;
  volumeCm3: number;
  netBrassG: number;
  grossBrassG: number;
  triangleCount: number;
  byteSize: number;
  buildStl: (unit?: 'mm' | 'cm' | 'in' | 'm') => Uint8Array;
  buildAsciiStl: (unit?: 'mm' | 'cm' | 'in' | 'm', maxFacets?: number) => string;
}

export interface ToastNotice {
  id: number;
  title: string;
  detail: string;
}

export const DEFAULT_CAD_PARAMS: CadParams = {
  module: 2.0,
  teeth: 20,
  pressureAngle: 20,
  gearThickness: 8,
  drumSlots: 12,
  drumLength: 45,
  latitude: 20.5,
  astrolabeRadius: 90,
  reteAngle: 28,
  shrinkageEnabled: true,
  manufacturingMethod: 'cnc-pattern',
};

export const DEFAULT_FOUNDRY_RATES: FoundryRates = {
  brassPerKg: 780,
  waxPerKg: 420,
  slurryPerKg: 95,
  fuelAndFluxFlat: 480,
  cncPatternFlat: 1450,
  handCarveLaborFlat: 850,
};

export const BRASS_DENSITY_G_CM3 = 8.5;
export const SPRUE_ALLOWANCE_FACTOR = 1.15;
export const SHRINKAGE_FACTOR = 1.02;
