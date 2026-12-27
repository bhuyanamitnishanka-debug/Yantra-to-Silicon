import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Box,
  Code2,
  Download,
  Link2,
  Pause,
  Play,
  RotateCcw,
} from 'lucide-react';
import { CadParams, PartSummary, PressureAngle } from '../types/cad';
import {
  buildInvoluteGearProfile,
  computeGearSpec,
  downloadBlob,
  generateGearSvg,
  generateLeibniz4AxisGcode,
  profileToSvgPath,
} from '../lib/cadKernel';
import { ExportUnit, UNIT_LABELS, withUnitSuffix } from '../lib/stl';

const StlViewer = lazy(() => import('./StlViewer'));

interface GearCadViewProps {
  params: CadParams;
  parts: PartSummary[];
  onChangeParams: (patch: Partial<CadParams>) => void;
  onNotify: (title: string, detail: string) => void;
  onCopyLink: () => void;
}

export function GearCadView({
  params,
  parts,
  onChangeParams,
  onNotify,
  onCopyLink,
}: GearCadViewProps) {
  const mateTeeth = 12;
  const [animating, setAnimating] = useState(true);
  const [angleDeg, setAngleDeg] = useState(0);
  const [zoom, setZoom] = useState(1);
  const [probe, setProbe] = useState<{ x: number; y: number } | null>(null);
  const [showGcode, setShowGcode] = useState(false);
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [previewPart, setPreviewPart] = useState<'gear' | 'drum'>('gear');
  const [exportUnit, setExportUnit] = useState<ExportUnit>('mm');

  const [layers, setLayers] = useState({
    pitch: true,
    addendum: true,
    dedendum: true,
    base: true,
    pressureLine: true,
    mate: true,
  });

  const rafRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(0);

  useEffect(() => {
    if (!animating) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const tick = (now: number) => {
      if (!lastTimeRef.current) lastTimeRef.current = now;
      const dt = Math.min(0.05, (now - lastTimeRef.current) / 1000);
      lastTimeRef.current = now;
      setAngleDeg((prev) => (prev + dt * 18) % 3600);
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastTimeRef.current = 0;
    };
  }, [animating]);

  const specNominal = useMemo(
    () =>
      computeGearSpec(
        params.module,
        params.teeth,
        params.pressureAngle,
        params.gearThickness,
        false,
        mateTeeth
      ),
    [params.module, params.teeth, params.pressureAngle, params.gearThickness]
  );

  const specActive = useMemo(
    () =>
      computeGearSpec(
        params.module,
        params.teeth,
        params.pressureAngle,
        params.gearThickness,
        params.shrinkageEnabled,
        mateTeeth
      ),
    [
      params.module,
      params.teeth,
      params.pressureAngle,
      params.gearThickness,
      params.shrinkageEnabled,
    ]
  );

  const primaryPath = useMemo(() => {
    const pts = buildInvoluteGearProfile(
      specActive.moduleScaled,
      params.teeth,
      params.pressureAngle,
      specActive.boreRadius,
      8
    );
    return profileToSvgPath(pts);
  }, [specActive, params.teeth, params.pressureAngle]);

  const mateSpec = useMemo(
    () =>
      computeGearSpec(
        params.module,
        mateTeeth,
        params.pressureAngle,
        params.gearThickness,
        params.shrinkageEnabled,
        params.teeth
      ),
    [params.module, params.pressureAngle, params.gearThickness, params.shrinkageEnabled, params.teeth]
  );

  const matePath = useMemo(() => {
    const pts = buildInvoluteGearProfile(
      mateSpec.moduleScaled,
      mateTeeth,
      params.pressureAngle,
      mateSpec.boreRadius,
      8
    );
    return profileToSvgPath(pts);
  }, [mateSpec, params.pressureAngle]);

  const gcodePreview = useMemo(
    () => (showGcode ? generateLeibniz4AxisGcode(params) : ''),
    [showGcode, params]
  );

  const gearPart = parts.find((p) => p.id === 'gear');
  const drumPart = parts.find((p) => p.id === 'drum');

  // ViewBox geometry framing both meshing gears
  const centerDist = specActive.centerDistanceWithMate;
  const totalWidth =
    specActive.addendumRadius + mateSpec.addendumRadius + centerDist + 24;
  const maxHeight =
    Math.max(specActive.addendumRadius, mateSpec.addendumRadius) * 2 + 24;
  const vbW = Math.max(totalWidth, maxHeight * 1.15) / zoom;
  const vbH = Math.max(maxHeight, totalWidth * 0.6) / zoom;
  const vbMidX = (mateSpec.addendumRadius - specActive.addendumRadius + centerDist) / 2;
  const viewBox = `${(vbMidX - vbW / 2).toFixed(2)} ${(-vbH / 2).toFixed(2)} ${vbW.toFixed(2)} ${vbH.toFixed(2)}`;

  const mateAngleDeg =
    -angleDeg * (params.teeth / mateTeeth) + 180 / mateTeeth;

  const alphaRad = (params.pressureAngle * Math.PI) / 180;
  const pLen = specActive.pitchRadius * 0.9;
  const plX1 = specActive.pitchRadius - pLen * Math.sin(alphaRad);
  const plY1 = -pLen * Math.cos(alphaRad);
  const plX2 = specActive.pitchRadius + pLen * Math.sin(alphaRad);
  const plY2 = pLen * Math.cos(alphaRad);

  const handleSvgMove = (e: React.MouseEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;
    const ny = (e.clientY - rect.top) / rect.height;
    setProbe({
      x: vbMidX - vbW / 2 + nx * vbW,
      y: -(ny * vbH - vbH / 2),
    });
  };

  const handleDownloadSvg = () => {
    const svg = generateGearSvg(params);
    const fname = `involute_gear_${params.teeth}T_m${params.module.toFixed(1)}${params.shrinkageEnabled ? '_shrink2pct' : ''}.svg`;
    downloadBlob(svg, fname, 'image/svg+xml;charset=utf-8');
    onNotify('Exported Gear SVG', `${fname} · 1:1 mm drafting template`);
  };

  const handleDownloadGearStl = () => {
    if (!gearPart) return;
    const stl = gearPart.buildStl(exportUnit);
    const fname = withUnitSuffix(gearPart.filename, exportUnit);
    downloadBlob(stl.buffer as ArrayBuffer, fname, 'application/octet-stream');
    onNotify(
      `Exported Binary STL (${exportUnit})`,
      `${fname} · ${gearPart.triangleCount.toLocaleString()} triangles`
    );
  };

  const handleDownloadDrumStl = () => {
    if (!drumPart) return;
    const stl = drumPart.buildStl(exportUnit);
    const fname = withUnitSuffix(drumPart.filename, exportUnit);
    downloadBlob(stl.buffer as ArrayBuffer, fname, 'application/octet-stream');
    onNotify(
      `Exported Stepped Drum STL (${exportUnit})`,
      `${fname} · ${drumPart.triangleCount.toLocaleString()} triangles`
    );
  };

  const activePreviewPart = previewPart === 'drum' ? drumPart : gearPart;
  const activePreviewStl = useMemo(
    () => (viewMode === '3d' && activePreviewPart ? activePreviewPart.buildStl('mm') : null),
    [viewMode, activePreviewPart]
  );

  const handleDownloadDrumGcode = () => {
    const nc = generateLeibniz4AxisGcode(params);
    const fname = `cnc_4th_axis_leibniz_drum_m${params.module.toFixed(1)}.nc`;
    downloadBlob(nc, fname, 'text/plain;charset=utf-8');
    onNotify('Exported 4-Axis CNC G-Code', `${fname} · X,Y,Z,A rotary indexing`);
  };

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-2">
          <p className="font-mono text-xs text-brass">
            02. Parametric 2D CAD &amp; Involute Tooth Designer
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
            Involute gear &amp; stepped drum studio
          </h1>
          <p className="text-sm text-ink-muted max-w-[65ch]">
            Adjust module, tooth count, pressure angle, and casting shrinkage.
            Every parameter updates the meshing canvas, binary STL meshes,
            4-axis CNC G-code, and lost-wax foundry weights simultaneously.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            onClick={onCopyLink}
            title="Copy shareable design URL"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-mono rounded-md border border-line text-ink-muted hover:text-ink hover:border-brass whitespace-nowrap"
          >
            <Link2 className="w-3.5 h-3.5" />
            Copy Link
          </button>
          <label className="sr-only" htmlFor="gear-export-unit">
            STL export unit
          </label>
          <select
            id="gear-export-unit"
            value={exportUnit}
            onChange={(e) => setExportUnit(e.target.value as ExportUnit)}
            title="Unit scale applied only on STL download (viewer & mass stay in mm)"
            className="px-2.5 py-2 text-xs font-mono rounded-md bg-canvas border border-line text-ink hover:border-cyan-vec focus:outline-none focus:border-cyan-vec"
          >
            {(['mm', 'cm', 'in', 'm'] as ExportUnit[]).map((u) => (
              <option key={u} value={u}>
                STL: {u} ({UNIT_LABELS[u].split(' ')[0]})
              </option>
            ))}
          </select>
          <button
            onClick={handleDownloadSvg}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-md bg-brass text-canvas hover:bg-brass-soft whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Download Gear SVG
          </button>
          <button
            onClick={handleDownloadGearStl}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-line-strong text-ink hover:border-cyan-vec hover:text-cyan-vec whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Gear .STL ({exportUnit})
          </button>
        </div>
      </div>

      {/* Asymmetric CAD Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left Parameter Deck */}
        <aside className="lg:col-span-4 p-6 rounded-lg bg-surface border border-line space-y-6">
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-ink">
              Gear Tooth Parameters
            </h2>

            {/* Module */}
            <label className="block space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-ink-muted">Module (m)</span>
                <span className="text-brass font-semibold tabular-nums">
                  {params.module.toFixed(1)} mm
                </span>
              </div>
              <input
                type="range"
                min={1.25}
                max={10}
                step={0.25}
                value={params.module}
                onChange={(e) => onChangeParams({ module: Number(e.target.value) })}
                className="cad-slider"
              />
            </label>

            {/* Teeth Z */}
            <label className="block space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-ink-muted">Number of Teeth (Z)</span>
                <span className="text-brass font-semibold tabular-nums">
                  {params.teeth} teeth
                </span>
              </div>
              <input
                type="range"
                min={8}
                max={40}
                step={1}
                value={params.teeth}
                onChange={(e) => onChangeParams({ teeth: Number(e.target.value) })}
                className="cad-slider"
              />
            </label>

            {/* Gear Thickness */}
            <label className="block space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-ink-muted">Face Thickness (t)</span>
                <span className="text-cyan-vec font-semibold tabular-nums">
                  {params.gearThickness} mm
                </span>
              </div>
              <input
                type="range"
                min={4}
                max={20}
                step={1}
                value={params.gearThickness}
                onChange={(e) =>
                  onChangeParams({ gearThickness: Number(e.target.value) })
                }
                className="cad-slider cad-slider-cyan"
              />
            </label>

            {/* Leibniz Drum Length */}
            <label className="block space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-ink-muted">Stepped Drum Length (L)</span>
                <span className="text-cyan-vec font-semibold tabular-nums">
                  {params.drumLength} mm
                </span>
              </div>
              <input
                type="range"
                min={30}
                max={75}
                step={1}
                value={params.drumLength}
                onChange={(e) =>
                  onChangeParams({ drumLength: Number(e.target.value) })
                }
                className="cad-slider cad-slider-cyan"
              />
            </label>

            {/* Pressure Angle */}
            <div className="space-y-2 pt-1">
              <span className="block text-xs font-mono text-ink-muted">
                Pressure Angle (α)
              </span>
              <div className="grid grid-cols-2 gap-1.5 p-1 rounded-md bg-canvas border border-line">
                {([14.5, 20] as PressureAngle[]).map((ang) => (
                  <button
                    key={ang}
                    onClick={() => onChangeParams({ pressureAngle: ang })}
                    className={`py-1.5 text-xs font-mono rounded transition-colors ${
                      params.pressureAngle === ang
                        ? 'bg-brass text-canvas font-semibold'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    {ang}°
                  </button>
                ))}
              </div>
            </div>

            {/* +2% Brass Shrinkage Toggle */}
            <label className="flex items-center justify-between gap-3 pt-2 border-t border-line cursor-pointer">
              <div>
                <p className="text-xs font-medium text-ink">
                  +2% Brass Shrinkage Allowance
                </p>
                <p className="text-[11px] text-ink-dim">
                  Madhuchhishta lost-wax compensation
                </p>
              </div>
              <input
                type="checkbox"
                checked={params.shrinkageEnabled}
                onChange={(e) =>
                  onChangeParams({ shrinkageEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-[#d4af37]"
              />
            </label>

            {/* Undercut screening callout */}
            {specActive.isUndercut ? (
              <div className="p-3 rounded-md bg-copper/10 border border-copper/50 text-xs space-y-1">
                <p className="font-semibold text-copper inline-flex items-center gap-1.5">
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                  Undercut risk ({params.teeth}T &lt; {specActive.minTeethNoUndercut}T)
                </p>
                <p className="text-[11px] text-ink-muted leading-snug">
                  Standard full-depth {params.pressureAngle}° teeth undercut below{' '}
                  <span className="font-mono text-ink">{specActive.minTeethNoUndercut}T</span>.
                  Increase teeth or switch to 20° PA (or apply profile shift externally).
                </p>
              </div>
            ) : (
              <div className="px-3 py-2 rounded-md bg-canvas border border-line flex items-center justify-between text-[11px] font-mono">
                <span className="text-ink-dim">Undercut Check</span>
                <span className="text-cyan-vec">
                  Clear · Z_min {specActive.minTeethNoUndercut}T
                </span>
              </div>
            )}
          </div>

          {/* Layer toggles */}
          <div className="space-y-2.5 pt-4 border-t border-line">
            <p className="text-xs font-semibold text-ink">Drafting Layers</p>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono text-ink-muted">
              {(
                [
                  ['pitch', 'Pitch Circle'],
                  ['addendum', 'Addendum'],
                  ['dedendum', 'Dedendum'],
                  ['base', 'Base Circle'],
                  ['pressureLine', 'Line of Action'],
                  ['mate', '12T Pinion Mate'],
                ] as Array<[keyof typeof layers, string]>
              ).map(([key, label]) => (
                <label key={key} className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={layers[key]}
                    onChange={(e) =>
                      setLayers((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="accent-[#22d3ee]"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Additional CAD/CAM Exports */}
          <div className="space-y-2 pt-4 border-t border-line">
            <button
              onClick={handleDownloadDrumStl}
              className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-md border border-brass/50 text-brass hover:bg-brass/10 text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              Export 9-Stepped Drum .STL
            </button>
            <button
              onClick={handleDownloadDrumGcode}
              className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-md border border-cyan-vec/40 text-cyan-vec hover:bg-cyan-vec/10 text-xs font-medium"
            >
              <Download className="w-3.5 h-3.5" />
              Export 4-Axis Rotary G-Code (.nc)
            </button>
            <button
              onClick={() => setShowGcode((v) => !v)}
              className="w-full inline-flex items-center justify-center gap-2 py-1.5 px-3 text-xs text-ink-muted hover:text-ink"
            >
              <Code2 className="w-3.5 h-3.5" />
              {showGcode ? 'Hide G-Code Preview' : 'Preview 4-Axis G-Code'}
            </button>
          </div>
        </aside>

        {/* Right Interactive CAD Blueprint Viewport */}
        <section className="lg:col-span-8 flex flex-col rounded-lg border border-line blueprint-grid-fine overflow-hidden">
          {/* Viewport HUD Toolbar */}
          <div className="px-4 py-3 border-b border-line bg-surface flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3 text-xs font-mono tabular-nums text-ink-muted">
              <div className="inline-flex rounded border border-line bg-canvas p-0.5">
                <button
                  onClick={() => setViewMode('2d')}
                  className={`px-2.5 py-1 rounded-[3px] transition-colors ${
                    viewMode === '2d'
                      ? 'bg-brass text-canvas font-semibold'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  2D Meshing
                </button>
                <button
                  onClick={() => setViewMode('3d')}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-[3px] transition-colors ${
                    viewMode === '3d'
                      ? 'bg-cyan-vec text-canvas font-semibold'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  <Box className="w-3 h-3" />
                  3D Mesh
                </button>
              </div>
              <span>
                D ={' '}
                <strong className="text-brass">
                  {specActive.pitchDiameter.toFixed(2)} mm
                </strong>
              </span>
              <span>
                ε ={' '}
                <strong className="text-cyan-vec">
                  {specActive.contactRatioApprox.toFixed(2)}
                </strong>
              </span>
              {viewMode === '2d' && (
                <span className="hidden xl:inline">
                  {probe
                    ? `X ${probe.x.toFixed(1)} · Y ${probe.y.toFixed(1)} mm`
                    : 'Cursor probe'}
                </span>
              )}
            </div>

            {viewMode === '2d' ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setAnimating((a) => !a)}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-mono rounded border border-line-strong text-ink hover:border-brass"
                >
                  {animating ? (
                    <>
                      <Pause className="w-3 h-3" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="w-3 h-3" /> Mesh
                    </>
                  )}
                </button>
                <button
                  onClick={() => setZoom((z) => Math.min(2.2, +(z + 0.25).toFixed(2)))}
                  className="px-2 py-1 text-xs font-mono rounded border border-line text-ink-muted hover:text-ink"
                >
                  +
                </button>
                <button
                  onClick={() => setZoom((z) => Math.max(0.75, +(z - 0.25).toFixed(2)))}
                  className="px-2 py-1 text-xs font-mono rounded border border-line text-ink-muted hover:text-ink"
                >
                  −
                </button>
                <button
                  onClick={() => {
                    setZoom(1);
                    setAngleDeg(0);
                  }}
                  aria-label="Reset view"
                  className="p-1.5 rounded border border-line text-ink-muted hover:text-ink"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="inline-flex rounded border border-line bg-canvas p-0.5 text-xs font-mono">
                <button
                  onClick={() => setPreviewPart('gear')}
                  className={`px-2.5 py-1 rounded-[3px] transition-colors ${
                    previewPart === 'gear'
                      ? 'bg-surface-elevated text-brass font-medium'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Gear {params.teeth}T
                </button>
                <button
                  onClick={() => setPreviewPart('drum')}
                  className={`px-2.5 py-1 rounded-[3px] transition-colors ${
                    previewPart === 'drum'
                      ? 'bg-surface-elevated text-brass font-medium'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  9-Stepped Drum
                </button>
              </div>
            )}
          </div>

          {/* 2D SVG Meshing Stage or Lazy 3D STL Inspector */}
          {viewMode === '3d' && activePreviewStl && activePreviewPart ? (
            <div className="flex-1 flex flex-col">
              <Suspense
                fallback={
                  <div className="w-full h-[460px] flex items-center justify-center bg-[#070c14] text-xs font-mono text-ink-muted">
                    Loading 3D STL Inspector...
                  </div>
                }
              >
                <StlViewer
                  stlBytes={activePreviewStl}
                  label={`${activePreviewPart.partNumber}. ${activePreviewPart.shortName}`}
                  heightClass="h-[420px] sm:h-[490px]"
                />
              </Suspense>
            </div>
          ) : (
            <>
              <div className="flex-1 min-h-[380px] sm:min-h-[460px] relative">
                <svg
                  viewBox={viewBox}
                  onMouseMove={handleSvgMove}
                  onMouseLeave={() => setProbe(null)}
                  className="w-full h-full cursor-crosshair"
                >
                  {/* Axis crosshairs */}
                  <line
                    x1={vbMidX - vbW}
                    y1="0"
                    x2={vbMidX + vbW}
                    y2="0"
                    stroke="#1e2d45"
                    strokeWidth="0.35"
                  />
                  <line
                    x1="0"
                    y1={-vbH}
                    x2="0"
                    y2={vbH}
                    stroke="#1e2d45"
                    strokeWidth="0.35"
                  />
                  {layers.mate && (
                    <line
                      x1={centerDist}
                      y1={-vbH}
                      x2={centerDist}
                      y2={vbH}
                      stroke="#1e2d45"
                      strokeWidth="0.35"
                    />
                  )}

                  {/* Primary Gear */}
                  <g transform={`rotate(${angleDeg.toFixed(2)})`}>
                    <path
                      d={primaryPath}
                      fill="rgba(212, 175, 55, 0.14)"
                      stroke="#d4af37"
                      strokeWidth="0.45"
                      strokeLinejoin="round"
                    />
                    <circle
                      cx="0"
                      cy="0"
                      r={specActive.boreRadius}
                      fill="#060a12"
                      stroke="#22d3ee"
                      strokeWidth="0.35"
                    />
                    {/* Reference spoke dot */}
                    <circle
                      cx={specActive.dedendumRadius * 0.55}
                      cy="0"
                      r={Math.max(0.9, params.module * 0.5)}
                      fill="#22d3ee"
                    />
                  </g>

                  {/* Mating 12-Tooth Pinion */}
                  {layers.mate && (
                    <g
                      transform={`translate(${centerDist.toFixed(3)}, 0) rotate(${mateAngleDeg.toFixed(2)})`}
                    >
                      <path
                        d={matePath}
                        fill="rgba(217, 119, 66, 0.12)"
                        stroke="#d97742"
                        strokeWidth="0.45"
                        strokeLinejoin="round"
                      />
                      <circle
                        cx="0"
                        cy="0"
                        r={mateSpec.boreRadius}
                        fill="#060a12"
                        stroke="#d97742"
                        strokeWidth="0.35"
                      />
                      <circle
                        cx={-mateSpec.dedendumRadius * 0.55}
                        cy="0"
                        r={Math.max(0.8, params.module * 0.45)}
                        fill="#d97742"
                      />
                    </g>
                  )}

                  {/* Technical Reference Circles */}
                  {layers.addendum && (
                    <circle
                      cx="0"
                      cy="0"
                      r={specActive.addendumRadius}
                      fill="none"
                      stroke="#22d3ee"
                      strokeWidth="0.3"
                      strokeDasharray="2 1.5"
                    />
                  )}
                  {layers.pitch && (
                    <circle
                      cx="0"
                      cy="0"
                      r={specActive.pitchRadius}
                      fill="none"
                      stroke="#d4af37"
                      strokeWidth="0.35"
                      strokeDasharray="3.5 2"
                    />
                  )}
                  {layers.base && (
                    <circle
                      cx="0"
                      cy="0"
                      r={specActive.baseRadius}
                      fill="none"
                      stroke="#d97742"
                      strokeWidth="0.28"
                      strokeDasharray="1.4 1.4"
                    />
                  )}
                  {layers.dedendum && (
                    <circle
                      cx="0"
                      cy="0"
                      r={specActive.dedendumRadius}
                      fill="none"
                      stroke="#64748b"
                      strokeWidth="0.25"
                    />
                  )}

                  {/* Pressure Line / Line of Action */}
                  {layers.pressureLine && layers.mate && (
                    <g>
                      <line
                        x1={plX1}
                        y1={plY1}
                        x2={plX2}
                        y2={plY2}
                        stroke="#22d3ee"
                        strokeWidth="0.45"
                        strokeDasharray="2 1"
                      />
                      <circle
                        cx={specActive.pitchRadius}
                        cy="0"
                        r={Math.max(0.7, params.module * 0.35)}
                        fill="#22d3ee"
                      />
                    </g>
                  )}
                </svg>
              </div>

              {/* Inline Legend */}
              <div className="px-4 py-2.5 border-t border-line bg-surface flex flex-wrap items-center gap-x-5 gap-y-1 text-[11px] font-mono text-ink-muted">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-brass" /> Pitch (D = mZ)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-cyan-vec" /> Addendum (D + 2m)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-copper" /> Base (D cos α)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-3 h-0.5 bg-ink-dim" /> Root (D − 2.5m)
                </span>
              </div>
            </>
          )}
        </section>
      </div>

      {/* Live Specification & Shrinkage Table */}
      <section className="rounded-lg bg-surface border border-line overflow-hidden">
        <div className="px-6 py-4 border-b border-line flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink">
            Manufacturing Specifications &amp; 2% Brass Shrinkage Allowance
          </h2>
          <span className="font-mono text-xs text-ink-dim">
            Nominal 1:1 vs. Wax Pattern Scale ({params.shrinkageEnabled ? '1.02× Active' : '1.00× Nominal'})
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm font-mono tabular-nums">
            <thead className="text-xs text-ink-dim border-b border-line text-left">
              <tr>
                <th className="py-3 px-6 font-normal">Dimension</th>
                <th className="py-3 px-4 font-normal">Formula</th>
                <th className="py-3 px-4 font-normal text-right">Nominal (mm)</th>
                <th className="py-3 px-6 font-normal text-right text-brass">
                  Active Cast Pattern (mm)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line text-xs sm:text-sm">
              {[
                ['Pitch Diameter (D)', 'm × Z', specNominal.pitchDiameter, specActive.pitchDiameter],
                ['Addendum / Outer Dia (Da)', 'D + 2m', specNominal.addendumDiameter, specActive.addendumDiameter],
                ['Dedendum / Root Dia (Df)', 'D − 2.5m', specNominal.dedendumDiameter, specActive.dedendumDiameter],
                ['Base Circle Dia (Db)', 'D × cos(α)', specNominal.baseDiameter, specActive.baseDiameter],
                ['Circular Pitch (p)', 'π × m', specNominal.circularPitch, specActive.circularPitch],
                ['Tooth Thickness (s)', 'p / 2', specNominal.toothThickness, specActive.toothThickness],
                ['Center Distance (w/ 12T)', 'm(Z₁ + Z₂) / 2', specNominal.centerDistanceWithMate, specActive.centerDistanceWithMate, 2],
                ['Contact Ratio (ε, approx.)', 'LoA / (p cos α)', specNominal.contactRatioApprox, specActive.contactRatioApprox, 2],
                ['Min Teeth (no undercut)', '⌈2 / sin² α⌉', specNominal.minTeethNoUndercut, specActive.minTeethNoUndercut, 0],
              ].map(([label, formula, nom, act, digits]) => (
                <tr key={label as string} className="hover:bg-surface-elevated/50">
                  <td className="py-3 px-6 font-sans text-ink">{label as string}</td>
                  <td className="py-3 px-4 text-ink-dim">{formula as string}</td>
                  <td className="py-3 px-4 text-right text-ink-muted">
                    {(nom as number).toFixed((digits as number | undefined) ?? 2)}
                    {digits === 0 ? 'T' : ''}
                  </td>
                  <td className="py-3 px-6 text-right text-brass font-medium">
                    {(act as number).toFixed((digits as number | undefined) ?? 2)}
                    {digits === 0 ? 'T' : ''}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Optional 4-Axis CNC G-Code Preview */}
      {showGcode && (
        <section className="rounded-lg bg-surface border border-line overflow-hidden">
          <div className="px-6 py-3 border-b border-line flex items-center justify-between">
            <p className="font-mono text-xs text-cyan-vec">
              cnc_4th_axis_leibniz_drum_m{params.module.toFixed(1)}.nc
            </p>
            <button
              onClick={handleDownloadDrumGcode}
              className="text-xs font-mono text-brass hover:underline"
            >
              Download .nc
            </button>
          </div>
          <pre className="p-5 text-xs font-mono text-ink-muted bg-[#05080f] overflow-x-auto max-h-72 leading-relaxed">
            {gcodePreview}
          </pre>
        </section>
      )}
    </div>
  );
}
