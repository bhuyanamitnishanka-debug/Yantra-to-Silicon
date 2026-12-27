export interface ChecklistStep {
  id: string;
  phase: string;
  title: string;
  detail: string;
}

export const FOUNDRY_CHECKLIST: ChecklistStep[] = [
  {
    id: 'p1-shrinkage',
    phase: 'Phase 1: Pattern Transfer & Wax Carving',
    title: 'Verify +2% Shrinkage Scaling',
    detail:
      'Confirm the +2% brass contraction allowance is enabled before exporting SVG or STL so cooled castings match exact module (m) and pitch diameter (D).',
  },
  {
    id: 'p1-print',
    phase: 'Phase 1: Pattern Transfer & Wax Carving',
    title: 'Print 1:1 Scale Template',
    detail:
      'Print downloaded SVG at 100% scale (disable Fit to Page) and verify outer diameter with a vernier caliper before transferring.',
  },
  {
    id: 'p1-wax',
    phase: 'Phase 1: Pattern Transfer & Wax Carving',
    title: 'Transfer to Wax Sheet or 3D Print Pattern',
    detail:
      'Mount paper onto carving wax (beeswax-paraffin blend) or print castable resin master from the binary STL meshes.',
  },
  {
    id: 'p1-pierce',
    phase: 'Phase 1: Pattern Transfer & Wax Carving',
    title: 'Piercing & Tooth Profiling',
    detail:
      'Center-punch bore hole, drill undersize, and finish involute tooth flanks with fine jeweler saw and needle files.',
  },
  {
    id: 'p1-sprue',
    phase: 'Phase 1: Pattern Transfer & Wax Carving',
    title: 'Attach Wax Sprues & Air Vents',
    detail:
      'Attach primary feeder sprue and 2–3 thin air risers to the non-tooth rim so molten brass fills cleanly without porosity.',
  },
  {
    id: 'p2-primary',
    phase: 'Phase 2: Refractory Mold Building',
    title: 'Apply Primary Face Coat',
    detail:
      'Dip or brush wax pattern with fine, bubble-free silica flour or sieved river silt slurry to capture sharp involute edges.',
  },
  {
    id: 'p2-shell',
    phase: 'Phase 2: Refractory Mold Building',
    title: 'Build Secondary Reinforcement Layers',
    detail:
      'Apply 3–4 thicker coats of coarse sand-clay mixture or refractory investment to resist hydrostatic metal pressure.',
  },
  {
    id: 'p2-cure',
    phase: 'Phase 2: Refractory Mold Building',
    title: 'Cure Completely in Shade',
    detail:
      'Air-dry mold thoroughly until all residual moisture escapes to prevent steam spalling during furnace burnout.',
  },
  {
    id: 'p3-burnout',
    phase: 'Phase 3: Burnout & Melting',
    title: 'Dewaxing & Shell Vitrification',
    detail:
      'Drain melted wax inverted at 150°C–200°C, then ramp furnace to 600°C–700°C to burn out carbon residue.',
  },
  {
    id: 'p3-melt',
    phase: 'Phase 3: Burnout & Melting',
    title: 'Melt 65Cu / 35Zn Cartridge Brass',
    detail:
      'Melt copper under charcoal cover first, then plunge zinc in the musha crucible at ~960°C until fluid.',
  },
  {
    id: 'p3-flux',
    phase: 'Phase 3: Burnout & Melting',
    title: 'Flux & Skim Dross',
    detail:
      'Add a pinch of borax flux and skim oxide slag cleanly before pouring.',
  },
  {
    id: 'p4-pour',
    phase: 'Phase 4: Pouring & Finishing',
    title: 'Hot-Mold Pour',
    detail:
      'Pour steadily into the still-hot mold so thin involute tooth tips and Rete tracery do not freeze prematurely.',
  },
  {
    id: 'p4-breakout',
    phase: 'Phase 4: Pouring & Finishing',
    title: 'Controlled Cooling & Breakout',
    detail:
      'Cool naturally 30–45 minutes before quenching or gently breaking away the ceramic/clay shell.',
  },
  {
    id: 'p4-finish',
    phase: 'Phase 4: Pouring & Finishing',
    title: 'Cut Sprues, Ream Bore & Chase Teeth',
    detail:
      'Remove sprues, ream central shaft bores to sliding fit, and lightly dress mating involute faces with emery.',
  },
];

export const PIONEERS = {
  pascal: {
    name: 'Blaise Pascal',
    years: '1623–1662',
    machine: 'The Pascaline (1642–1645)',
    origin: 'Clermont-Ferrand, France',
    breakthrough: 'Gravity-Assisted Sautoir Carry Logic',
    story:
      'Educated at home by his father, tax judge Étienne Pascal, nineteen-year-old Blaise built over fifty prototypes in wood, ivory, and copper between 1642 and 1645 to relieve late-night livre, sou, and denier tax arithmetic.',
    mechanism:
      'When a 10-tooth wheel transitions from 9 to 0, its pin lifts a weighted brass sautoir pawl. Dropped by gravity, the lever advances the adjacent tens wheel by one crisp increment—solving multi-wheel cascading carry friction without jamming.',
  },
  leibniz: {
    name: 'Gottfried Wilhelm Leibniz',
    years: '1646–1716',
    machine: 'Stepped Reckoner & Binary Arithmetic (1673–1703)',
    origin: 'Leipzig, Germany',
    breakthrough: 'Variable-Tooth Stepped Drum & Formal Binary Logic',
    story:
      'After encountering Pascal’s adding machine as a diplomat in Paris in 1672, Leibniz realized multiplication required an engine that could add variable digits in a single mechanical revolution. He spent over twenty years refining the Staffelwalze.',
    mechanism:
      'Nine graduated teeth run along a cylindrical brass drum (lengths 1/9 to 9/9). Sliding a counting gear along a square steel shaft engages 0–9 teeth per crank turn—and in 1703 he published the first formal binary arithmetic system (0 and 1).',
  },
} as const;
