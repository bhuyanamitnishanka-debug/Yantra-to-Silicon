import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { Box, Code2, Download, Link2, Pause, Play } from 'lucide-react';
import { CadParams, PartSummary } from '../types/cad';
import {
  computeAstrolabeProjection,
  downloadBlob,
  generateAstrolabe25DGcode,
  generateAstrolabeSvg,
} from '../lib/cadKernel';
import { ExportUnit, UNIT_LABELS, withUnitSuffix } from '../lib/stl';
import { MEDIA_ASSETS } from '../lib/media';

const StlViewer = lazy(() => import('./StlViewer'));

interface AstrolabeViewProps {
  params: CadParams;
  parts: PartSummary[];
  onChangeParams: (patch: Partial<CadParams>) => void;
  onNotify: (title: string, detail: string) => void;
  onCopyLink: () => void;
}

const STAR_POINTERS = [
  { name: 'Aldebaran', angle: 25 },
  { name: 'Rigel', angle: 65 },
  { name: 'Sirius', angle: 115 },
  { name: 'Regulus', angle: 155 },
  { name: 'Spica', angle: 205 },
  { name: 'Arcturus', angle: 245 },
  { name: 'Vega', angle: 295 },
  { name: 'Altair', angle: 335 },
];

const LAT_PRESETS = [
  { label: 'Equator', lat: 0 },
  { label: 'Salipur', lat: 20.5 },
  { label: 'Jaipur', lat: 26.9 },
  { label: 'Greenwich', lat: 51.5 },
];

export function AstrolabeView({
  params,
  parts,
  onChangeParams,
  onNotify,
  onCopyLink,
}: AstrolabeViewProps) {
  const [rotating, setRotating] = useState(false);
  const [showGcode, setShowGcode] = useState(false);
  const [viewMode, setViewMode] = useState<'2d' | '3d'>('2d');
  const [selectedPartId, setSelectedPartId] = useState<string>('mater');
  const [exportUnit, setExportUnit] = useState<ExportUnit>('mm');
  const [layers, setLayers] = useState({
    horizon: true,
    almucantars: true,
    azimuths: true,
    hours: true,
    rete: true,
    degreeTicks: true,
  });

  const rafRef = useRef<number | null>(null);
  const lastRef = useRef<number>(0);

  useEffect(() => {
    if (!rotating) {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      return;
    }
    const tick = (now: number) => {
      if (!lastRef.current) lastRef.current = now;
      const dt = Math.min(0.05, (now - lastRef.current) / 1000);
      lastRef.current = now;
      onChangeParams({ reteAngle: (params.reteAngle + dt * 15) % 360 });
      rafRef.current = requestAnimationFrame(tick);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      lastRef.current = 0;
    };
  }, [rotating, params.reteAngle, onChangeParams]);

  const proj = useMemo(
    () =>
      computeAstrolabeProjection(
        params.latitude,
        params.astrolabeRadius,
        params.shrinkageEnabled,
        10
      ),
    [params.latitude, params.astrolabeRadius, params.shrinkageEnabled]
  );

  const astrolabeParts = useMemo(
    () => parts.filter((p) => p.category === 'astrolabe'),
    [parts]
  );

  const selectedAstrolabePart = useMemo(
    () =>
      astrolabeParts.find((p) => p.id === selectedPartId) ?? astrolabeParts[0],
    [astrolabeParts, selectedPartId]
  );

  const selectedAstrolabeStl = useMemo(
    () =>
      viewMode === '3d' && selectedAstrolabePart
        ? selectedAstrolabePart.buildStl('mm')
        : null,
    [viewMode, selectedAstrolabePart]
  );

  const gcodePreview = useMemo(
    () => (showGcode ? generateAstrolabe25DGcode(params) : ''),
    [showGcode, params]
  );

  const pad = 20;
  const vbHalf = proj.rOuter + pad;
  const viewBox = `${-vbHalf} ${-vbHalf - 6} ${vbHalf * 2} ${vbHalf * 2 + 6}`;

  const handleDownloadSvg = () => {
    const svg = generateAstrolabeSvg(params);
    const latTag = params.latitude.toFixed(1).replace('.', '_');
    const fname = `astrolabe_${latTag}N_tympan${params.shrinkageEnabled ? '_shrink2pct' : ''}.svg`;
    downloadBlob(svg, fname, 'image/svg+xml;charset=utf-8');
    onNotify('Exported Astrolabe SVG', `${fname} · 1:1 mm stereographic plate`);
  };

  const handleDownloadGcode = () => {
    const nc = generateAstrolabe25DGcode(params);
    const latTag = params.latitude.toFixed(1).replace('.', '_');
    const fname = `cnc_2_5D_astrolabe_${latTag}N.nc`;
    downloadBlob(nc, fname, 'text/plain;charset=utf-8');
    onNotify('Exported 2.5D CNC G-Code', `${fname} · Tympan & Rete milling`);
  };

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-2">
          <p className="font-mono text-xs text-cyan-vec">
            03. 2D Stereographic Astrolabe Plate Generator
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
            {params.latitude.toFixed(1)}° N tympan &amp; rotatable rete
          </h1>
          <p className="text-sm text-ink-muted max-w-[65ch]">
            South-pole stereographic projection calibrated to Salipur / Cuttack,
            Odisha by default. Inspect horizon, almucantar altitude circles,
            azimuth curves, unequal planetary hours, and export all 5 cast brass
            components.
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
          <label className="sr-only" htmlFor="astrolabe-export-unit">
            STL export unit
          </label>
          <select
            id="astrolabe-export-unit"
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
            Download Plate SVG
          </button>
          <button
            onClick={handleDownloadGcode}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-md border border-line-strong text-ink hover:border-cyan-vec hover:text-cyan-vec whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            2.5D CNC .NC
          </button>
        </div>
      </div>

      {/* Split Console */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Controls */}
        <aside className="lg:col-span-4 p-6 rounded-lg bg-surface border border-line space-y-6">
          <div className="space-y-4">
            <h2 className="text-sm font-semibold text-ink">
              Projection Parameters
            </h2>

            {/* Latitude */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-ink-muted">Observer Latitude (φ)</span>
                <span className="text-cyan-vec font-semibold tabular-nums">
                  {params.latitude.toFixed(1)}° N
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={60}
                step={0.5}
                value={params.latitude}
                onChange={(e) =>
                  onChangeParams({ latitude: Number(e.target.value) })
                }
                className="cad-slider cad-slider-cyan"
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {LAT_PRESETS.map((preset) => (
                  <button
                    key={preset.label}
                    onClick={() => onChangeParams({ latitude: preset.lat })}
                    className={`px-2 py-1 text-[11px] font-mono rounded border transition-colors ${
                      Math.abs(params.latitude - preset.lat) < 0.05
                        ? 'border-cyan-vec bg-cyan-vec/15 text-cyan-vec'
                        : 'border-line text-ink-muted hover:text-ink'
                    }`}
                  >
                    {preset.label} ({preset.lat}°)
                  </button>
                ))}
              </div>
            </div>

            {/* Outer Radius */}
            <label className="block space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-ink-muted">Outer Mater Radius (R)</span>
                <span className="text-brass font-semibold tabular-nums">
                  {params.astrolabeRadius} mm (OD {params.astrolabeRadius * 2})
                </span>
              </div>
              <input
                type="range"
                min={60}
                max={130}
                step={5}
                value={params.astrolabeRadius}
                onChange={(e) =>
                  onChangeParams({ astrolabeRadius: Number(e.target.value) })
                }
                className="cad-slider"
              />
            </label>

            {/* Rete Rotation */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="text-ink-muted">Rete Star Rotation</span>
                <span className="text-brass font-semibold tabular-nums">
                  {Math.round(params.reteAngle)}°
                </span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="range"
                  min={0}
                  max={360}
                  step={1}
                  value={params.reteAngle}
                  onChange={(e) =>
                    onChangeParams({ reteAngle: Number(e.target.value) })
                  }
                  className="cad-slider flex-1"
                />
                <button
                  onClick={() => setRotating((r) => !r)}
                  aria-label={rotating ? 'Pause sky rotation' : 'Rotate sky'}
                  className="w-8 h-8 inline-flex items-center justify-center rounded border border-line-strong text-ink hover:border-brass shrink-0"
                >
                  {rotating ? (
                    <Pause className="w-3.5 h-3.5" />
                  ) : (
                    <Play className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            </div>

            {/* +2% Shrinkage */}
            <label className="flex items-center justify-between gap-3 pt-2 border-t border-line cursor-pointer">
              <div>
                <p className="text-xs font-medium text-ink">
                  +2% Brass Shrinkage Allowance
                </p>
                <p className="text-[11px] text-ink-dim">
                  Applies to SVG, 2.5D NC &amp; all 5 STLs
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
          </div>

          {/* Visibility Layers */}
          <div className="space-y-2.5 pt-4 border-t border-line">
            <p className="text-xs font-semibold text-ink">Stereographic Layers</p>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono text-ink-muted">
              {(
                [
                  ['horizon', 'Local Horizon'],
                  ['almucantars', 'Almucantars 10°'],
                  ['azimuths', 'Azimuth Arcs'],
                  ['hours', 'Planetary Hours'],
                  ['rete', 'Openwork Rete'],
                  ['degreeTicks', '360° Bezel Limb'],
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

          {/* Quick Geometry Metrics */}
          <div className="pt-4 border-t border-line grid grid-cols-2 gap-3 font-mono text-xs tabular-nums">
            <div>
              <p className="text-[10px] text-ink-dim">Tropic of Capricorn</p>
              <p className="text-brass">R = {proj.rCap.toFixed(1)} mm</p>
            </div>
            <div>
              <p className="text-[10px] text-ink-dim">Celestial Equator</p>
              <p className="text-cyan-vec">R = {proj.rEq.toFixed(1)} mm</p>
            </div>
            <div>
              <p className="text-[10px] text-ink-dim">Tropic of Cancer</p>
              <p className="text-brass">R = {proj.rCan.toFixed(1)} mm</p>
            </div>
            <div>
              <p className="text-[10px] text-ink-dim">Horizon Radius</p>
              <p className="text-ink">R = {proj.horizon.r.toFixed(1)} mm</p>
            </div>
          </div>

          <button
            onClick={() => setShowGcode((v) => !v)}
            className="w-full inline-flex items-center justify-center gap-2 py-2 px-3 rounded-md border border-line text-ink-muted hover:text-ink hover:border-cyan-vec text-xs"
          >
            <Code2 className="w-3.5 h-3.5" />
            {showGcode ? 'Hide 2.5D G-Code' : 'Preview 2.5D CNC G-Code'}
          </button>
        </aside>

        {/* Live Stereographic Projection Canvas */}
        <section className="lg:col-span-8 flex flex-col rounded-lg border border-line blueprint-grid-fine overflow-hidden">
          <div className="px-4 py-3 border-b border-line bg-surface flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-ink-muted tabular-nums">
            <div className="flex flex-wrap items-center gap-3">
              <div className="inline-flex rounded border border-line bg-canvas p-0.5">
                <button
                  onClick={() => setViewMode('2d')}
                  className={`px-2.5 py-1 rounded-[3px] transition-colors ${
                    viewMode === '2d'
                      ? 'bg-brass text-canvas font-semibold'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  2D Stereographic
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
              {viewMode === '2d' && (
                <span className="hidden sm:inline">
                  Planispheric Tympan · North Celestial Pole
                </span>
              )}
            </div>
            <span className="text-cyan-vec">
              φ = {params.latitude.toFixed(1)}° N · Rete {Math.round(params.reteAngle)}°
            </span>
          </div>

          {viewMode === '3d' && (
            <div className="px-4 py-2 bg-canvas border-b border-line flex flex-wrap items-center gap-1.5">
              {astrolabeParts.map((part) => {
                const active = selectedAstrolabePart?.id === part.id;
                return (
                  <button
                    key={part.id}
                    onClick={() => setSelectedPartId(part.id)}
                    className={`px-2.5 py-1 rounded text-[11px] font-mono border transition-colors ${
                      active
                        ? 'border-brass bg-brass/15 text-brass font-medium'
                        : 'border-line text-ink-muted hover:text-ink'
                    }`}
                  >
                    {part.partNumber} {part.shortName}
                  </button>
                );
              })}
            </div>
          )}

          {viewMode === '3d' && selectedAstrolabeStl && selectedAstrolabePart ? (
            <div className="flex-1 flex flex-col">
              <Suspense
                fallback={
                  <div className="w-full h-[500px] flex items-center justify-center bg-[#070c14] text-xs font-mono text-ink-muted">
                    Loading 3D STL Inspector...
                  </div>
                }
              >
                <StlViewer
                  stlBytes={selectedAstrolabeStl}
                  label={`${selectedAstrolabePart.partNumber}. ${selectedAstrolabePart.shortName}`}
                  heightClass="h-[460px] sm:h-[520px]"
                />
              </Suspense>
            </div>
          ) : (
            <div className="flex-1 flex items-center justify-center p-4 min-h-[420px] sm:min-h-[520px]">
              <svg
                viewBox={viewBox}
              className="w-full h-full max-w-[560px] max-h-[560px]"
            >
              <defs>
                <clipPath id="liveTympanClip">
                  <circle cx="0" cy="0" r={proj.rCap} />
                </clipPath>
              </defs>

              {/* Kursi Suspension Throne */}
              <path
                d={`M -16 ${-proj.rOuter + 2} Q 0 ${-proj.rOuter - 18} 16 ${-proj.rOuter + 2} Z`}
                fill="rgba(212,175,55,0.16)"
                stroke="#d4af37"
                strokeWidth="0.9"
              />
              <circle
                cx="0"
                cy={-proj.rOuter - 7}
                r="3.2"
                fill="#060a12"
                stroke="#d4af37"
                strokeWidth="0.7"
              />

              {/* Outer Mater Rim */}
              <circle
                cx="0"
                cy="0"
                r={proj.rOuter}
                fill="rgba(14,22,36,0.75)"
                stroke="#d4af37"
                strokeWidth="1.2"
              />
              <circle
                cx="0"
                cy="0"
                r={proj.rInner}
                fill="rgba(8,13,22,0.9)"
                stroke="#22d3ee"
                strokeWidth="0.55"
              />

              {/* 360° Degree Bezel Ticks */}
              {layers.degreeTicks &&
                Array.from({ length: 72 }, (_, i) => {
                  const deg = i * 5;
                  const rad = (deg * Math.PI) / 180;
                  const isMajor = deg % 15 === 0;
                  const r1 = proj.rOuter - (isMajor ? 5 : 2.5);
                  const r2 = proj.rOuter - 0.5;
                  return (
                    <line
                      key={deg}
                      x1={r1 * Math.sin(rad)}
                      y1={-r1 * Math.cos(rad)}
                      x2={r2 * Math.sin(rad)}
                      y2={-r2 * Math.cos(rad)}
                      stroke={isMajor ? '#d4af37' : '#64748b'}
                      strokeWidth={isMajor ? '0.6' : '0.35'}
                    />
                  );
                })}

              {/* Cardinal Axes */}
              <line x1={-proj.rCap} y1="0" x2={proj.rCap} y2="0" stroke="#334155" strokeWidth="0.4" />
              <line x1="0" y1={-proj.rCap} x2="0" y2={proj.rCap} stroke="#334155" strokeWidth="0.4" />

              {/* Clipped Stereographic Grid */}
              <g clipPath="url(#liveTympanClip)">
                {layers.azimuths &&
                  proj.azimuths.map((az, i) => (
                    <circle
                      key={`az-${i}`}
                      cx={az.cx}
                      cy={az.cy}
                      r={az.r}
                      fill="none"
                      stroke="#475569"
                      strokeWidth="0.32"
                    />
                  ))}

                {layers.almucantars &&
                  proj.almucantars.map((al, i) => (
                    <circle
                      key={`al-${i}`}
                      cx={al.cx}
                      cy={al.cy}
                      r={al.r}
                      fill="none"
                      stroke="#0891b2"
                      strokeWidth="0.38"
                    />
                  ))}

                {layers.hours &&
                  proj.hourArcs.map((d, i) => (
                    <path
                      key={`hr-${i}`}
                      d={d}
                      fill="none"
                      stroke="#d97742"
                      strokeWidth="0.42"
                      opacity="0.8"
                    />
                  ))}

                {layers.horizon && (
                  <circle
                    cx={proj.horizon.cx}
                    cy={proj.horizon.cy}
                    r={proj.horizon.r}
                    fill="none"
                    stroke="#22d3ee"
                    strokeWidth="0.95"
                  />
                )}

                {/* Zenith marker */}
                <circle cx="0" cy={proj.zenithY} r="1.4" fill="#22d3ee" />
              </g>

              {/* Three Concentric Tropical Reference Circles */}
              <circle cx="0" cy="0" r={proj.rCap} fill="none" stroke="#d4af37" strokeWidth="0.65" />
              <circle
                cx="0"
                cy="0"
                r={proj.rEq}
                fill="none"
                stroke="#22d3ee"
                strokeWidth="0.55"
                strokeDasharray="2.2 1.4"
              />
              <circle cx="0" cy="0" r={proj.rCan} fill="none" stroke="#d4af37" strokeWidth="0.5" />

              {/* Rotatable Openwork Brass Rete Overlay */}
              {layers.rete && (
                <g transform={`rotate(${params.reteAngle.toFixed(2)})`}>
                  {/* Eccentric Ecliptic Ring */}
                  <circle
                    cx={proj.ecliptic.cx}
                    cy={proj.ecliptic.cy}
                    r={proj.ecliptic.r}
                    fill="none"
                    stroke="#d4af37"
                    strokeWidth="3.2"
                    opacity="0.72"
                  />
                  <circle
                    cx={proj.ecliptic.cx}
                    cy={proj.ecliptic.cy}
                    r={proj.ecliptic.r}
                    fill="none"
                    stroke="#080d16"
                    strokeWidth="0.8"
                    strokeDasharray="3 4"
                  />
                  {/* Solstitial / Equinoctial colure bar */}
                  <line
                    x1={-proj.rCap + 2}
                    y1="0"
                    x2={proj.rCap - 2}
                    y2="0"
                    stroke="#d4af37"
                    strokeWidth="1.6"
                    opacity="0.7"
                  />
                  <line
                    x1="0"
                    y1={-proj.rCap + 2}
                    x2="0"
                    y2={proj.rCap - 2}
                    stroke="#d4af37"
                    strokeWidth="1.6"
                    opacity="0.7"
                  />
                  {/* 8 Flame Star Pointers */}
                  {STAR_POINTERS.map((star) => {
                    const rad = (star.angle * Math.PI) / 180;
                    const bx1 = (proj.rCap - 2) * Math.cos(rad - 0.075);
                    const by1 = (proj.rCap - 2) * Math.sin(rad - 0.075);
                    const bx2 = (proj.rCap - 2) * Math.cos(rad + 0.075);
                    const by2 = (proj.rCap - 2) * Math.sin(rad + 0.075);
                    const tipX = (proj.rCap - 14) * Math.cos(rad);
                    const tipY = (proj.rCap - 14) * Math.sin(rad);
                    return (
                      <g key={star.name}>
                        <polygon
                          points={`${bx1},${by1} ${bx2},${by2} ${tipX},${tipY}`}
                          fill="rgba(212,175,55,0.45)"
                          stroke="#e6c866"
                          strokeWidth="0.45"
                        />
                        <circle cx={tipX} cy={tipY} r="1" fill="#e6c866" />
                      </g>
                    );
                  })}
                </g>
              )}

              {/* Center Axis Pivot Bore */}
              <circle
                cx="0"
                cy="0"
                r={proj.rBore}
                fill="#060a12"
                stroke="#d4af37"
                strokeWidth="0.9"
              />
            </svg>
          </div>
          )}
        </section>
      </div>

      {/* 5-Part Astrolabe STL Export Strip */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">
            Export All 5 Watertight Astrolabe .STL Components
          </h2>
          <span className="font-mono text-xs text-ink-dim">
            8.50 g/cm³ cartridge brass · +15% sprue margin
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {astrolabeParts.map((part) => (
            <div
              key={part.id}
              className={`text-left p-4 rounded-lg bg-surface border transition-colors flex flex-col justify-between gap-3 ${
                viewMode === '3d' && selectedAstrolabePart?.id === part.id
                  ? 'border-brass'
                  : 'border-line hover:border-brass'
              }`}
            >
              <button
                type="button"
                onClick={() => {
                  setSelectedPartId(part.id);
                  setViewMode('3d');
                }}
                className="text-left space-y-1"
              >
                <p className="font-mono text-[11px] text-brass">
                  Part {part.partNumber}
                </p>
                <p className="text-sm font-semibold text-ink">{part.shortName}</p>
                <p className="text-[11px] text-ink-dim">{part.process}</p>
              </button>
              <div className="flex items-center justify-between text-xs font-mono pt-2 border-t border-line tabular-nums">
                <span className="text-cyan-vec">
                  {part.netBrassG.toFixed(0)} g
                </span>
                <button
                  type="button"
                  onClick={() => {
                    const stl = part.buildStl(exportUnit);
                    const fname = withUnitSuffix(part.filename, exportUnit);
                    downloadBlob(
                      stl.buffer as ArrayBuffer,
                      fname,
                      'application/octet-stream'
                    );
                    onNotify(
                      `Exported ${part.shortName} (${exportUnit})`,
                      `${fname} · ${part.netBrassG.toFixed(1)} g brass`
                    );
                  }}
                  title={`Download ${part.shortName} STL (${exportUnit})`}
                  className="inline-flex items-center gap-1 text-ink-muted hover:text-brass"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>.{exportUnit}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Optional 2.5D CNC G-Code Preview */}
      {showGcode && (
        <section className="rounded-lg bg-surface border border-line overflow-hidden">
          <div className="px-6 py-3 border-b border-line flex items-center justify-between">
            <p className="font-mono text-xs text-cyan-vec">
              cnc_2_5D_astrolabe_{params.latitude.toFixed(1).replace('.', '_')}N.nc
            </p>
            <button
              onClick={handleDownloadGcode}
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

      {/* Companion Engineering Essay + Assembling Video */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 p-6 rounded-lg bg-surface border border-line items-center">
        <div className="lg:col-span-6 space-y-4">
          <p className="font-mono text-xs text-brass">
            Engineering Essay · Stereographic Geometry &amp; Casting
          </p>
          <h2 className="font-display text-2xl font-medium text-ink">
            Why every celestial circle projects flat
          </h2>
          <p className="text-sm text-ink-muted leading-relaxed">
            Projecting the celestial sphere from the South Celestial Pole onto
            the equatorial plane preserves circles as exact circles. Armed with
            only a divider compass and straightedge, a draftsman constructs the
            Tropic of Cancer (+23.44°), Celestial Equator (0°), Tropic of
            Capricorn (−23.44°), local Horizon, and Almucantar altitude rings
            for {params.latitude.toFixed(1)}° N.
          </p>
          <p className="text-sm text-ink-muted leading-relaxed">
            In traditional <em>Madhuchhishta Vidhana</em> (lost-wax brass
            casting), the five modular layers—Mater housing, engraved Tympan,
            openwork Rete, Alidade sighting rule, and tapered Faras wedge
            pin—seat flush on a single central pivot bore for low-friction
            astronomical computation.
          </p>
        </div>
        <div className="lg:col-span-6 rounded-md overflow-hidden border border-line bg-canvas">
          <video
            src={MEDIA_ASSETS.astrolabeAssemblingVideo}
            controls
            loop
            muted
            playsInline
            className="w-full h-full max-h-[340px] object-cover"
          />
        </div>
      </section>
    </div>
  );
}
