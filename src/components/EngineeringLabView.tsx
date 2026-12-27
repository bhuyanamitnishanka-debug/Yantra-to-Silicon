import { useEffect, useMemo, useRef, useState } from 'react';
import { CadParams, PartSummary, Triangle } from '../types/cad';
import {
  buildAstrolabeAlidadeTriangles,
  buildAstrolabeMaterTriangles,
  buildAstrolabePinTriangles,
  buildAstrolabeReteTriangles,
  buildAstrolabeTympanTriangles,
  buildInvoluteGearTriangles,
  buildSteppedDrumTriangles,
} from '../lib/cadKernel';
import { IntegrityReport, runCadIntegrityCheck } from '../lib/integrityCheck';

type ModelKey = 'gear' | 'astrolabe' | 'drum';

interface EngineeringLabViewProps {
  params: CadParams;
  parts: PartSummary[];
  onChangeParams: (patch: Partial<CadParams>) => void;
  onNotify: (title: string, detail: string) => void;
}

const MODEL_COPY: Record<ModelKey, { title: string; description: string; process: string }> = {
  gear: {
    title: 'Involute spur gear',
    description: 'A live solid generated from the same involute profile used by the existing STL and SVG exporters. Drag the model to inspect the tooth form and bore.',
    process: 'Parametric profile · Extruded solid · Binary STL',
  },
  astrolabe: {
    title: 'Planispheric astrolabe assembly',
    description: 'Five generated brass components are shown together as a compact assembly preview. The projection latitude and Rete angle remain linked to the existing astrolabe controls.',
    process: 'Mater · Tympan · Rete · Alidade · Pivot pin',
  },
  drum: {
    title: 'Leibniz stepped drum',
    description: 'A stepped counting drum built from the project CAD kernel. The stepped profile is a mechanical illustration, not a motion or load simulation.',
    process: 'Stepped profile · Axial extrusion · Binary STL',
  },
};

function mergeTriangles(groups: Triangle[][]): Triangle[] {
  return groups.flat();
}

function MeshViewport({ triangles, model }: { triangles: Triangle[]; model: ModelKey }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [rotation, setRotation] = useState({ x: -0.62, y: 0.62 });
  const [viewportVersion, setViewportVersion] = useState(0);
  const dragRef = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => setViewportVersion((v) => v + 1));
    observer.observe(canvas);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return;

    const bounds = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.max(1, Math.floor(bounds.width * dpr));
    const height = Math.max(1, Math.floor(bounds.height * dpr));
    canvas.width = width;
    canvas.height = height;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    const w = bounds.width;
    const h = bounds.height;
    context.clearRect(0, 0, w, h);
    context.fillStyle = '#070d17';
    context.fillRect(0, 0, w, h);

    context.strokeStyle = 'rgba(34,211,238,0.075)';
    context.lineWidth = 1;
    for (let x = 0; x < w; x += 28) {
      context.beginPath(); context.moveTo(x, 0); context.lineTo(x, h); context.stroke();
    }
    for (let y = 0; y < h; y += 28) {
      context.beginPath(); context.moveTo(0, y); context.lineTo(w, y); context.stroke();
    }

    if (!triangles.length) return;
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    for (const triangle of triangles) {
      for (const point of triangle) {
        for (let axis = 0; axis < 3; axis++) {
          min[axis] = Math.min(min[axis], point[axis]);
          max[axis] = Math.max(max[axis], point[axis]);
        }
      }
    }
    const center = min.map((v, i) => (v + max[i]) / 2);
    const extent = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2], 1);
    const scale = Math.min(w * 0.66, h * 0.66) / extent;
    const sx = Math.sin(rotation.x), cx = Math.cos(rotation.x);
    const sy = Math.sin(rotation.y), cy = Math.cos(rotation.y);

    const project = (p: number[]) => {
      const x = p[0] - center[0];
      const y = p[1] - center[1];
      const z = p[2] - center[2];
      const rx = x * cy + z * sy;
      const rz = -x * sy + z * cy;
      const ry = y * cx - rz * sx;
      const depth = y * sx + rz * cx;
      return { x: w / 2 + rx * scale, y: h / 2 - ry * scale, depth };
    };

    const faces = triangles.map((tri) => {
      const pts = tri.map((p) => project(p));
      const depth = (pts[0].depth + pts[1].depth + pts[2].depth) / 3;
      const ux = pts[1].x - pts[0].x, uy = pts[1].y - pts[0].y;
      const vx = pts[2].x - pts[0].x, vy = pts[2].y - pts[0].y;
      const facing = Math.abs(ux * vy - uy * vx);
      return { pts, depth, facing };
    }).sort((a, b) => a.depth - b.depth);

    const base = model === 'astrolabe' ? [212, 175, 55] : model === 'drum' ? [217, 119, 66] : [202, 164, 78];
    for (const face of faces) {
      if (face.facing < 0.08) continue;
      const shade = Math.max(0.34, Math.min(1, 0.56 + face.depth / extent * 0.3));
      context.beginPath();
      context.moveTo(face.pts[0].x, face.pts[0].y);
      context.lineTo(face.pts[1].x, face.pts[1].y);
      context.lineTo(face.pts[2].x, face.pts[2].y);
      context.closePath();
      context.fillStyle = 'rgba(' + base.map((v) => Math.round(v * shade)).join(',') + ',0.96)';
      context.fill();
      context.strokeStyle = 'rgba(8,13,22,0.28)';
      context.lineWidth = 0.35;
      context.stroke();
    }

    context.fillStyle = 'rgba(148,163,184,0.8)';
    context.font = '10px ui-monospace, monospace';
    context.fillText('DRAG TO ROTATE  ·  ORTHOGRAPHIC MESH PREVIEW', 14, h - 14);
  }, [triangles, rotation, model, viewportVersion]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={MODEL_COPY[model].title + ' interactive 3D mesh preview'}
      className="h-full min-h-[320px] w-full touch-none cursor-grab active:cursor-grabbing"
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId);
        dragRef.current = { x: event.clientX, y: event.clientY };
      }}
      onPointerMove={(event) => {
        if (!dragRef.current) return;
        const dx = event.clientX - dragRef.current.x;
        const dy = event.clientY - dragRef.current.y;
        dragRef.current = { x: event.clientX, y: event.clientY };
        setRotation((prev) => ({ x: Math.max(-1.45, Math.min(1.45, prev.x + dy * 0.008)), y: prev.y + dx * 0.008 }));
      }}
      onPointerUp={() => { dragRef.current = null; }}
      onPointerCancel={() => { dragRef.current = null; }}
    />
  );
}

function Metric({ label, value, unit }: { label: string; value: string; unit?: string }) {
  return (
    <div className="rounded-md border border-line bg-canvas/70 p-3">
      <p className="text-[10px] font-mono uppercase tracking-wider text-ink-dim">{label}</p>
      <p className="mt-1 font-mono text-lg text-ink tabular-nums">{value}<span className="ml-1 text-[10px] text-ink-muted">{unit}</span></p>
    </div>
  );
}

export function EngineeringLabView({ params, parts, onChangeParams, onNotify }: EngineeringLabViewProps) {
  const [model, setModel] = useState<ModelKey>('gear');
  const [report, setReport] = useState<IntegrityReport | null>(null);

  const mesh = useMemo(() => {
    if (model === 'gear') return buildInvoluteGearTriangles(params);
    if (model === 'drum') return buildSteppedDrumTriangles(params);
    return mergeTriangles([
      buildAstrolabeMaterTriangles(params),
      buildAstrolabeTympanTriangles(params),
      buildAstrolabeReteTriangles(params),
      buildAstrolabeAlidadeTriangles(params),
      buildAstrolabePinTriangles(params),
    ]);
  }, [model, params]);

  const gearPart = parts.find((part) => part.id === 'gear');
  const totalTriangles = parts.reduce((sum, part) => sum + part.triangleCount, 0);
  const totalBytes = parts.reduce((sum, part) => sum + part.byteSize, 0);
  const activeCopy = MODEL_COPY[model];

  const runAudit = () => {
    const next = runCadIntegrityCheck(params, parts);
    setReport(next);
    onNotify(next.allPassed ? 'CAD/CAM audit passed' : 'CAD/CAM audit needs review', next.passedCount + '/' + next.totalCount + ' checks passed');
  };

  return (
    <div className="space-y-6 pb-16">
      <section className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.16em] text-cyan-vec">Version 2 · Engineering validation laboratory</p>
          <h1 className="mt-2 font-display text-3xl font-medium text-ink sm:text-4xl">Interactive CAD workspace</h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-muted">Inspect generated solids, adjust shared design parameters and run the existing export-integrity checks without leaving the workspace.</p>
        </div>
        <div className="flex items-center gap-2 text-[10px] font-mono uppercase tracking-wider text-ink-dim">
          <span className="h-2 w-2 rounded-full bg-cyan-vec" /> Local browser computation
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(290px,0.8fr)]">
        <div className="overflow-hidden rounded-lg border border-line bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3">
            <div>
              <p className="text-xs font-semibold text-ink">{activeCopy.title}</p>
              <p className="mt-0.5 text-[10px] font-mono text-ink-dim">{activeCopy.process}</p>
            </div>
            <div className="flex flex-wrap gap-1 rounded-md border border-line bg-canvas p-1">
              {(['gear', 'astrolabe', 'drum'] as ModelKey[]).map((key) => (
                <button key={key} onClick={() => setModel(key)} className={'rounded px-2.5 py-1.5 text-[10px] font-mono transition-colors ' + (model === key ? 'bg-brass text-canvas' : 'text-ink-muted hover:text-ink')}>
                  {key === 'gear' ? 'GEAR' : key === 'astrolabe' ? 'ASTROLABE' : 'DRUM'}
                </button>
              ))}
            </div>
          </div>
          <div className="h-[360px] sm:h-[480px]">
            <MeshViewport triangles={mesh} model={model} />
          </div>
          <div className="border-t border-line px-4 py-3">
            <p className="text-xs leading-relaxed text-ink-muted">{activeCopy.description}</p>
          </div>
        </div>

        <aside className="space-y-4">
          <section className="rounded-lg border border-line bg-surface p-4">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-ink">Live design controls</h2>
              <span className="text-[10px] font-mono text-cyan-vec">SHARED PARAMS</span>
            </div>
            {model !== 'astrolabe' ? (
              <div className="space-y-4">
                <label className="block space-y-2">
                  <span className="flex justify-between text-xs text-ink-muted"><span>Gear module</span><strong className="font-mono text-brass">{params.module.toFixed(1)} mm</strong></span>
                  <input className="cad-slider w-full" type="range" min="0.8" max="4" step="0.1" value={params.module} onChange={(e) => onChangeParams({ module: Number(e.target.value) })} />
                </label>
                <label className="block space-y-2">
                  <span className="flex justify-between text-xs text-ink-muted"><span>Tooth count</span><strong className="font-mono text-brass">{params.teeth} T</strong></span>
                  <input className="cad-slider w-full" type="range" min="12" max="48" step="1" value={params.teeth} onChange={(e) => onChangeParams({ teeth: Number(e.target.value) })} />
                </label>
                <label className="block space-y-2">
                  <span className="flex justify-between text-xs text-ink-muted"><span>Face width</span><strong className="font-mono text-brass">{params.gearThickness} mm</strong></span>
                  <input className="cad-slider w-full" type="range" min="3" max="20" step="1" value={params.gearThickness} onChange={(e) => onChangeParams({ gearThickness: Number(e.target.value) })} />
                </label>
                <label className="flex items-center justify-between gap-3 border-t border-line pt-3 text-xs text-ink-muted">
                  <span>Brass shrinkage allowance (+2%)</span>
                  <input type="checkbox" checked={params.shrinkageEnabled} onChange={(e) => onChangeParams({ shrinkageEnabled: e.target.checked })} className="h-4 w-4 accent-[#d4af37]" />
                </label>
              </div>
            ) : (
              <div className="space-y-4">
                <label className="block space-y-2">
                  <span className="flex justify-between text-xs text-ink-muted"><span>Observer latitude</span><strong className="font-mono text-cyan-vec">{params.latitude.toFixed(1)}° N</strong></span>
                  <input className="cad-slider cad-slider-cyan w-full" type="range" min="0" max="60" step="0.5" value={params.latitude} onChange={(e) => onChangeParams({ latitude: Number(e.target.value) })} />
                </label>
                <label className="block space-y-2">
                  <span className="flex justify-between text-xs text-ink-muted"><span>Mater radius</span><strong className="font-mono text-brass">{params.astrolabeRadius} mm</strong></span>
                  <input className="cad-slider w-full" type="range" min="60" max="130" step="5" value={params.astrolabeRadius} onChange={(e) => onChangeParams({ astrolabeRadius: Number(e.target.value) })} />
                </label>
                <label className="block space-y-2">
                  <span className="flex justify-between text-xs text-ink-muted"><span>Rete rotation</span><strong className="font-mono text-brass">{Math.round(params.reteAngle)}°</strong></span>
                  <input className="cad-slider w-full" type="range" min="0" max="360" step="1" value={params.reteAngle} onChange={(e) => onChangeParams({ reteAngle: Number(e.target.value) })} />
                </label>
                <label className="flex items-center justify-between gap-3 border-t border-line pt-3 text-xs text-ink-muted">
                  <span>Brass shrinkage allowance (+2%)</span>
                  <input type="checkbox" checked={params.shrinkageEnabled} onChange={(e) => onChangeParams({ shrinkageEnabled: e.target.checked })} className="h-4 w-4 accent-[#d4af37]" />
                </label>
              </div>
            )}
          </section>

          <section className="grid grid-cols-2 gap-2">
            <Metric label="Generated mesh" value={mesh.length.toLocaleString()} unit="tris" />
            <Metric label="Project meshes" value={totalTriangles.toLocaleString()} unit="tris" />
            <Metric label="STL payload" value={(totalBytes / 1024 / 1024).toFixed(2)} unit="MB" />
            <Metric label="Active parts" value={String(parts.length)} unit="components" />
          </section>

          {model === 'gear' && gearPart && (
            <section className="rounded-lg border border-line bg-surface p-4">
              <p className="text-[10px] font-mono uppercase tracking-wider text-ink-dim">Active gear output</p>
              <p className="mt-1 text-xs text-ink">{gearPart.filename}</p>
              <p className="mt-2 text-xs font-mono text-cyan-vec">{gearPart.volumeCm3.toFixed(2)} cm³ · {gearPart.triangleCount.toLocaleString()} triangles</p>
            </section>
          )}
        </aside>
      </section>

      <section className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.8fr)]">
        <div className="rounded-lg border border-line bg-surface p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-[10px] font-mono uppercase tracking-wider text-cyan-vec">Manufacturing validation</p>
              <h2 className="mt-1 text-base font-semibold text-ink">CAD / CAM export audit</h2>
              <p className="mt-1 text-xs text-ink-muted">Checks binary STL headers and byte lengths, SVG structure and required CNC setup / end codes.</p>
            </div>
            <button onClick={runAudit} className="rounded-md border border-cyan-vec/60 px-3 py-2 text-xs font-semibold text-cyan-vec hover:bg-cyan-vec/10">Run 11-point audit</button>
          </div>
          {report ? (
            <div className="mt-4 space-y-2">
              <div className="flex items-center justify-between border-y border-line py-2 text-xs font-mono">
                <span className={report.allPassed ? 'text-cyan-vec' : 'text-copper'}>{report.allPassed ? 'ALL CHECKS PASSED' : 'REVIEW REQUIRED'}</span>
                <span className="text-ink-muted">{report.passedCount}/{report.totalCount} passed · {report.checkedAt}</span>
              </div>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2">
                {report.items.map((item) => (
                  <div key={item.id} className="flex items-start justify-between gap-2 rounded bg-canvas/70 px-2.5 py-2 text-[10px]">
                    <span className="min-w-0 text-ink-muted">{item.label}<span className="block text-ink-dim">{item.detail}</span></span>
                    <strong className={item.passed ? 'text-cyan-vec' : 'text-copper'}>{item.passed ? 'PASS' : 'FAIL'}</strong>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-4 rounded-md border border-dashed border-line p-4 text-xs text-ink-dim">No audit has been run in this session. Run the checks before treating exports as validated.</p>
          )}
        </div>

        <div className="rounded-lg border border-line bg-surface p-4">
          <p className="text-[10px] font-mono uppercase tracking-wider text-brass">Mechanism notes</p>
          <h2 className="mt-1 text-base font-semibold text-ink">From historical mechanism to CAD model</h2>
          <div className="mt-3 space-y-3 text-xs leading-relaxed text-ink-muted">
            <p><strong className="text-ink">Involute gear:</strong> a modern tooth profile designed for a near-constant angular velocity ratio under ideal conjugate meshing.</p>
            <p><strong className="text-ink">Astrolabe:</strong> a planispheric instrument whose stereographic projection maps celestial reference circles onto a flat plate.</p>
            <p><strong className="text-ink">Stepped drum:</strong> the Leibniz mechanism uses stepped geometry to support repeated addition and multiplication by shifted engagement.</p>
            <p className="border-t border-line pt-3 text-[10px] text-ink-dim">These are geometry and file-structure checks, not certification of material strength, machine safety, dimensional accuracy or toolpath collision clearance.</p>
          </div>
        </div>
      </section>
    </div>
  );
}
