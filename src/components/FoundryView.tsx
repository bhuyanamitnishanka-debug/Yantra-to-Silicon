import { CheckSquare, Printer, RotateCcw, Square } from 'lucide-react';
import {
  CadParams,
  FoundryRates,
  ManufacturingMethod,
  PartSummary,
} from '../types/cad';
import { FOUNDRY_CHECKLIST } from '../data/foundryData';

interface FoundryViewProps {
  params: CadParams;
  parts: PartSummary[];
  rates: FoundryRates;
  checkedIds: string[];
  onChangeParams: (patch: Partial<CadParams>) => void;
  onChangeRates: (patch: Partial<FoundryRates>) => void;
  onToggleChecklist: (id: string) => void;
  onResetChecklist: () => void;
}

export function FoundryView({
  params,
  parts,
  rates,
  checkedIds,
  onChangeParams,
  onChangeRates,
  onToggleChecklist,
  onResetChecklist,
}: FoundryViewProps) {
  const totalVolCm3 = parts.reduce((acc, p) => acc + p.volumeCm3, 0);
  const totalNetG = parts.reduce((acc, p) => acc + p.netBrassG, 0);
  const totalGrossG = parts.reduce((acc, p) => acc + p.grossBrassG, 0);
  const copperG = totalGrossG * 0.65;
  const zincG = totalGrossG * 0.35;

  // Dynamic consumables derived from total metal charge
  const waxKg = Math.max(0.18, (totalVolCm3 * 0.92) / 1000 * 1.45);
  const slurryKg = Math.max(2.2, (totalGrossG / 1000) * 2.8);

  const brassCost = (totalGrossG / 1000) * rates.brassPerKg;
  const waxCost = waxKg * rates.waxPerKg;
  const slurryCost = slurryKg * rates.slurryPerKg;
  const patternCost =
    params.manufacturingMethod === 'cnc-pattern'
      ? rates.cncPatternFlat
      : rates.handCarveLaborFlat;
  const totalCostInr =
    brassCost + waxCost + slurryCost + rates.fuelAndFluxFlat + patternCost;

  const phases = Array.from(new Set(FOUNDRY_CHECKLIST.map((s) => s.phase)));
  const completionPct = Math.round(
    (checkedIds.length / FOUNDRY_CHECKLIST.length) * 100
  );

  const formatInr = (val: number) =>
    `₹${Math.round(val).toLocaleString('en-IN')}`;

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-2">
          <p className="font-mono text-xs text-copper">
            05. Lost-Wax (Madhuchhishta) Foundry Suite
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
            Brass charge, INR BOM &amp; casting checklist
          </h1>
          <p className="text-sm text-ink-muted max-w-[65ch]">
            Every mass figure below is integrated directly from the signed
            tetrahedral volume of your active 7 watertight STL meshes using
            8.50 g/cm³ cartridge brass density plus 15% sprue/riser margin.
          </p>
        </div>

        <button
          onClick={() => window.print()}
          className="no-print inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold rounded-md bg-brass text-canvas hover:bg-brass-soft whitespace-nowrap shrink-0"
        >
          <Printer className="w-4 h-4" />
          Print Foundry Job Sheet
        </button>
      </div>

      {/* Crucible Furnace Charge Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border border-line rounded-lg overflow-hidden divide-y lg:divide-y-0 lg:divide-x divide-line bg-surface print-surface">
        <div className="p-5 space-y-1">
          <p className="font-mono text-[11px] text-ink-dim">Net Cast Brass</p>
          <p className="font-mono text-2xl font-semibold text-ink tabular-nums">
            {totalNetG.toFixed(1)}{' '}
            <span className="text-xs font-normal text-ink-muted">g</span>
          </p>
          <p className="text-xs text-ink-dim tabular-nums">
            {totalVolCm3.toFixed(2)} cm³ mesh volume
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="font-mono text-[11px] text-ink-dim">
            Gross Pour (+15% Sprue)
          </p>
          <p className="font-mono text-2xl font-semibold text-brass tabular-nums">
            {totalGrossG.toFixed(1)}{' '}
            <span className="text-xs font-normal text-ink-muted">g</span>
          </p>
          <p className="text-xs text-ink-dim">
            Shrinkage: {params.shrinkageEnabled ? '+2.0% ON' : '1:1 Nominal'}
          </p>
        </div>
        <div className="p-5 space-y-1">
          <p className="font-mono text-[11px] text-ink-dim">
            Crucible Charge (65Cu / 35Zn)
          </p>
          <p className="font-mono text-lg font-semibold text-copper tabular-nums">
            {Math.round(copperG)}g Cu + {Math.round(zincG)}g Zn
          </p>
          <p className="text-xs text-ink-dim">Pour at 960°C–1000°C</p>
        </div>
        <div className="p-5 space-y-1">
          <p className="font-mono text-[11px] text-ink-dim">
            Est. Workshop Cost (INR)
          </p>
          <p className="font-mono text-2xl font-semibold text-cyan-vec tabular-nums">
            {formatInr(totalCostInr)}
          </p>
          <p className="text-xs text-ink-dim">
            {params.manufacturingMethod === 'cnc-pattern'
              ? '3D-Printed / CNC Master'
              : 'Hand-Carved Wax'}
          </p>
        </div>
      </section>

      {/* Live 7-Part Mesh Volume & Mass Table */}
      <section className="rounded-lg bg-surface border border-line overflow-hidden print-surface">
        <div className="px-6 py-4 border-b border-line flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink">
            7-Part Binary STL Volume &amp; Brass Weight Integration
          </h2>
          <span className="font-mono text-xs text-ink-dim">
            CuZn35 · 8.50 g/cm³
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm font-mono tabular-nums">
            <thead className="text-xs text-ink-dim border-b border-line text-left">
              <tr>
                <th className="py-3 px-6 font-normal">Part Description</th>
                <th className="py-3 px-4 font-normal text-right">Volume (cm³)</th>
                <th className="py-3 px-4 font-normal text-right">Net Brass (g)</th>
                <th className="py-3 px-6 font-normal text-right text-brass">
                  With 15% Sprue (g)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-xs sm:text-sm">
              {parts.map((p) => (
                <tr key={p.id} className="hover:bg-surface-elevated/40">
                  <td className="py-3 px-6 font-sans text-ink">
                    <span className="font-mono text-xs text-ink-dim mr-2">
                      {p.partNumber}.
                    </span>
                    {p.name}
                  </td>
                  <td className="py-3 px-4 text-right text-ink-muted">
                    {p.volumeCm3.toFixed(2)}
                  </td>
                  <td className="py-3 px-4 text-right text-ink">
                    {p.netBrassG.toFixed(1)}
                  </td>
                  <td className="py-3 px-6 text-right text-brass font-medium">
                    {p.grossBrassG.toFixed(1)}
                  </td>
                </tr>
              ))}
              <tr className="bg-surface-elevated/60 font-semibold">
                <td className="py-3.5 px-6 font-sans text-ink">
                  Total Foundry Charge (All 7 Parts)
                </td>
                <td className="py-3.5 px-4 text-right text-cyan-vec">
                  {totalVolCm3.toFixed(2)}
                </td>
                <td className="py-3.5 px-4 text-right text-ink">
                  {totalNetG.toFixed(1)}
                </td>
                <td className="py-3.5 px-6 text-right text-brass">
                  {totalGrossG.toFixed(1)}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      {/* INR Cost Estimator & Local Rate Controls */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-lg bg-surface border border-line overflow-hidden print-surface">
          <div className="px-6 py-4 border-b border-line flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-sm font-semibold text-ink">
              Itemized Material BOM &amp; INR Workshop Cost
            </h2>
            <div className="no-print flex items-center gap-1 p-1 rounded bg-canvas border border-line">
              {(
                [
                  ['cnc-pattern', '3D/CNC Master'],
                  ['hand-carved', 'Hand-Carved Wax'],
                ] as Array<[ManufacturingMethod, string]>
              ).map(([m, label]) => (
                <button
                  key={m}
                  onClick={() => onChangeParams({ manufacturingMethod: m })}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded transition-colors ${
                    params.manufacturingMethod === m
                      ? 'bg-brass text-canvas font-semibold'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-xs sm:text-sm font-mono tabular-nums">
              <thead className="text-xs text-ink-dim border-b border-line text-left">
                <tr>
                  <th className="py-3 px-6 font-normal">Material / Operation</th>
                  <th className="py-3 px-4 font-normal text-right">Quantity</th>
                  <th className="py-3 px-6 font-normal text-right text-cyan-vec">
                    Cost (₹)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                <tr>
                  <td className="py-3 px-6 font-sans text-ink">
                    Brass Ingot / Scrap (65% Cu / 35% Zn)
                  </td>
                  <td className="py-3 px-4 text-right text-ink-muted">
                    {(totalGrossG / 1000).toFixed(2)} kg
                  </td>
                  <td className="py-3 px-6 text-right text-ink">
                    {formatInr(brassCost)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-6 font-sans text-ink">
                    Carving / Beeswax–Paraffin Blend
                  </td>
                  <td className="py-3 px-4 text-right text-ink-muted">
                    {waxKg.toFixed(2)} kg
                  </td>
                  <td className="py-3 px-6 text-right text-ink">
                    {formatInr(waxCost)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-6 font-sans text-ink">
                    Fine Silica Slurry &amp; Refractory Clay
                  </td>
                  <td className="py-3 px-4 text-right text-ink-muted">
                    {slurryKg.toFixed(2)} kg
                  </td>
                  <td className="py-3 px-6 text-right text-ink">
                    {formatInr(slurryCost)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-6 font-sans text-ink">
                    Charcoal Fuel, Crucible &amp; Borax Flux
                  </td>
                  <td className="py-3 px-4 text-right text-ink-muted">1 batch</td>
                  <td className="py-3 px-6 text-right text-ink">
                    {formatInr(rates.fuelAndFluxFlat)}
                  </td>
                </tr>
                <tr>
                  <td className="py-3 px-6 font-sans text-ink">
                    {params.manufacturingMethod === 'cnc-pattern'
                      ? '3D Printed / CNC Master Pattern'
                      : 'Artisan Hand-Carving Wax Labor'}
                  </td>
                  <td className="py-3 px-4 text-right text-ink-muted">1 set</td>
                  <td className="py-3 px-6 text-right text-ink">
                    {formatInr(patternCost)}
                  </td>
                </tr>
                <tr className="bg-surface-elevated/60 font-semibold">
                  <td className="py-3.5 px-6 font-sans text-ink">
                    Estimated Total Cast Suite
                  </td>
                  <td className="py-3.5 px-4 text-right text-ink-dim">7 parts</td>
                  <td className="py-3.5 px-6 text-right text-cyan-vec">
                    {formatInr(totalCostInr)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        {/* Editable Unit Rates */}
        <div className="no-print lg:col-span-5 p-6 rounded-lg bg-surface border border-line space-y-4">
          <div className="space-y-1">
            <h2 className="text-sm font-semibold text-ink">
              Adjust Local INR Unit Rates
            </h2>
            <p className="text-xs text-ink-dim">
              Overrides persist automatically in your browser.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
            {(
              [
                ['brassPerKg', 'Brass (₹/kg)'],
                ['waxPerKg', 'Beeswax Blend (₹/kg)'],
                ['slurryPerKg', 'Refractory Clay (₹/kg)'],
                ['fuelAndFluxFlat', 'Fuel & Flux (₹/batch)'],
                ['cncPatternFlat', '3D/CNC Pattern (₹)'],
                ['handCarveLaborFlat', 'Hand-Carve Labor (₹)'],
              ] as Array<[keyof FoundryRates, string]>
            ).map(([key, label]) => (
              <label key={key} className="space-y-1 text-ink-muted">
                {label}
                <input
                  type="number"
                  min={0}
                  step={10}
                  value={rates[key]}
                  onChange={(e) =>
                    onChangeRates({ [key]: Math.max(0, Number(e.target.value) || 0) })
                  }
                  className="w-full px-3 py-1.5 rounded bg-canvas border border-line text-ink tabular-nums"
                />
              </label>
            ))}
          </div>
        </div>
      </section>

      {/* 4-Phase Lost-Wax Foundry Checklist */}
      <section className="p-6 rounded-lg bg-surface border border-line space-y-6 print-surface">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-lg font-semibold text-ink">
              Lost-Wax Foundry Checklist (SVG/STL to Cast Brass)
            </h2>
            <p className="text-xs font-mono text-ink-muted tabular-nums">
              {checkedIds.length} of {FOUNDRY_CHECKLIST.length} steps complete (
              {completionPct}%)
            </p>
          </div>
          <button
            onClick={onResetChecklist}
            className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded border border-line text-ink-muted hover:text-ink"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Reset Checklist
          </button>
        </div>

        <div className="w-full h-1.5 rounded-full bg-canvas overflow-hidden">
          <div
            className="h-full bg-brass transition-all duration-200"
            style={{ width: `${completionPct}%` }}
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {phases.map((phase) => (
            <div key={phase} className="space-y-3">
              <h3 className="text-xs font-mono text-brass border-b border-line pb-1.5">
                {phase}
              </h3>
              <div className="space-y-2">
                {FOUNDRY_CHECKLIST.filter((s) => s.phase === phase).map((step) => {
                  const done = checkedIds.includes(step.id);
                  return (
                    <button
                      key={step.id}
                      onClick={() => onToggleChecklist(step.id)}
                      className="w-full text-left flex items-start gap-2.5 p-2.5 rounded-md hover:bg-surface-elevated/60 transition-colors"
                    >
                      {done ? (
                        <CheckSquare className="w-4 h-4 text-brass shrink-0 mt-0.5" />
                      ) : (
                        <Square className="w-4 h-4 text-ink-dim shrink-0 mt-0.5" />
                      )}
                      <div className="space-y-0.5">
                        <p
                          className={`text-sm font-medium ${
                            done ? 'line-through text-ink-dim' : 'text-ink'
                          }`}
                        >
                          {step.title}
                        </p>
                        <p className="text-xs leading-relaxed text-ink-muted">
                          {step.detail}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
