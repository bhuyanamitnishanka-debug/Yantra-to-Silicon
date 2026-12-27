import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  FileCode2,
  FileImage,
  FileText,
  Package,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { CadParams, PartSummary } from '../types/cad';
import {
  downloadBlob,
  generateAstrolabe25DGcode,
  generateAstrolabeSvg,
  generateGearSvg,
  generateLeibniz4AxisGcode,
} from '../lib/cadKernel';
import {
  generateBuildCadWorkflowYml,
  generateGitHubReadmeMd,
  generateMitLicense,
  generatePortfolioGitignore,
  IntegrityReport,
  runCadIntegrityCheck,
} from '../lib/integrityCheck';

interface ExportDrawerProps {
  open: boolean;
  params: CadParams;
  parts: PartSummary[];
  onClose: () => void;
  onNotify: (title: string, detail: string) => void;
}

function formatKb(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${Math.round(bytes / 1024)} KB`;
}

export function ExportDrawer({
  open,
  params,
  parts,
  onClose,
  onNotify,
}: ExportDrawerProps) {
  const [report, setReport] = useState<IntegrityReport | null>(null);

  if (!open) return null;

  const totalBytes = parts.reduce((acc, p) => acc + p.byteSize, 0);
  const totalGrossG = parts.reduce((acc, p) => acc + p.grossBrassG, 0);

  const handleRunIntegrityCheck = () => {
    const res = runCadIntegrityCheck(params, parts);
    setReport(res);
    onNotify(
      res.allPassed ? 'All 11 CAD/CAM Checks Passed' : 'Integrity Check Found Issues',
      `${res.passedCount}/${res.totalCount} verified at ${res.checkedAt}`
    );
  };

  const downloadPortfolioFile = (
    content: string,
    filename: string,
    mime = 'text/plain;charset=utf-8'
  ) => {
    downloadBlob(content, filename, mime);
    onNotify('Downloaded Repo File', filename);
  };

  const exportGearSvg = () => {
    const fname = `involute_gear_${params.teeth}T_m${params.module.toFixed(1)}.svg`;
    downloadBlob(generateGearSvg(params), fname, 'image/svg+xml;charset=utf-8');
    onNotify('Exported Gear SVG', `${fname} · 1:1 mm scale`);
  };

  const exportAstrolabeSvg = () => {
    const latTag = params.latitude.toFixed(1).replace('.', '_');
    const fname = `astrolabe_${latTag}N_tympan.svg`;
    downloadBlob(
      generateAstrolabeSvg(params),
      fname,
      'image/svg+xml;charset=utf-8'
    );
    onNotify('Exported Astrolabe SVG', `${fname} · 1:1 mm scale`);
  };

  const export25DGcode = () => {
    const latTag = params.latitude.toFixed(1).replace('.', '_');
    const fname = `cnc_2_5D_astrolabe_${latTag}N.nc`;
    downloadBlob(
      generateAstrolabe25DGcode(params),
      fname,
      'text/plain;charset=utf-8'
    );
    onNotify('Exported 2.5D CNC Toolpath', `${fname} · Tympan & Rete`);
  };

  const export4AxisGcode = () => {
    const fname = `cnc_4th_axis_leibniz_drum_m${params.module.toFixed(1)}.nc`;
    downloadBlob(
      generateLeibniz4AxisGcode(params),
      fname,
      'text/plain;charset=utf-8'
    );
    onNotify('Exported 4-Axis CNC Toolpath', `${fname} · X,Y,Z,A rotary`);
  };

  const exportAllStls = () => {
    parts.forEach((part, index) => {
      setTimeout(() => {
        const stl = part.buildStl();
        downloadBlob(
          stl.buffer as ArrayBuffer,
          part.filename,
          'application/octet-stream'
        );
      }, index * 220);
    });
    onNotify(
      'Downloading 7 Binary STLs',
      `${formatKb(totalBytes)} total · ${(totalGrossG / 1000).toFixed(2)} kg gross brass`
    );
  };

  return (
    <div
      className="no-print fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="CAD/CAM Export Suite"
    >
      <div
        className="absolute inset-0 bg-canvas/75 backdrop-blur-xs"
        onClick={onClose}
      />

      <aside className="relative w-full max-w-lg h-full bg-surface border-l border-line flex flex-col">
        <div className="px-6 py-5 border-b border-line flex items-start justify-between gap-4">
          <div className="space-y-1">
            <h2 className="font-display text-2xl font-medium text-ink">
              Export Suite
            </h2>
            <p className="text-xs font-mono text-ink-muted tabular-nums">
              {params.latitude.toFixed(1)}° N · m={params.module.toFixed(1)} mm ·{' '}
              {params.teeth}T ·{' '}
              {params.shrinkageEnabled ? '+2% Shrinkage ON' : '1:1 Nominal'}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Close export suite"
            className="p-2 rounded-md border border-line text-ink-muted hover:text-ink"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* 2D SVG Templates */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-mono text-brass">
              2D 1:1 Scale Templates (.SVG)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={exportGearSvg}
                className="flex items-center justify-between gap-2 p-3 rounded-md bg-canvas border border-line hover:border-brass text-left transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink truncate">
                    Involute Gear SVG
                  </p>
                  <p className="text-[11px] font-mono text-ink-dim">
                    {params.teeth}T · {params.pressureAngle}° PA
                  </p>
                </div>
                <FileImage className="w-4 h-4 text-brass shrink-0" />
              </button>
              <button
                onClick={exportAstrolabeSvg}
                className="flex items-center justify-between gap-2 p-3 rounded-md bg-canvas border border-line hover:border-cyan-vec text-left transition-colors"
              >
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-ink truncate">
                    Astrolabe Plate SVG
                  </p>
                  <p className="text-[11px] font-mono text-ink-dim">
                    {params.latitude.toFixed(1)}° N Tympan
                  </p>
                </div>
                <FileImage className="w-4 h-4 text-cyan-vec shrink-0" />
              </button>
            </div>
          </section>

          {/* CNC G-Code Toolpaths */}
          <section className="space-y-2.5">
            <h3 className="text-xs font-mono text-cyan-vec">
              CNC Milling Toolpaths (.NC)
            </h3>
            <div className="space-y-2">
              <button
                onClick={export25DGcode}
                className="w-full flex items-center justify-between gap-3 p-3 rounded-md bg-canvas border border-line hover:border-cyan-vec text-left transition-colors"
              >
                <div>
                  <p className="text-xs font-semibold text-ink">
                    2.5D Astrolabe Tympan &amp; Rete
                  </p>
                  <p className="text-[11px] font-mono text-ink-dim">
                    1.5 mm endmill · Bore, engraving, ecliptic pocket
                  </p>
                </div>
                <FileCode2 className="w-4 h-4 text-cyan-vec shrink-0" />
              </button>
              <button
                onClick={export4AxisGcode}
                className="w-full flex items-center justify-between gap-3 p-3 rounded-md bg-canvas border border-line hover:border-cyan-vec text-left transition-colors"
              >
                <div>
                  <p className="text-xs font-semibold text-ink">
                    4-Axis Rotary Leibniz Stepped Drum
                  </p>
                  <p className="text-[11px] font-mono text-ink-dim">
                    X, Y, Z, A indexing · 12 slots · 2.0 mm flat mill
                  </p>
                </div>
                <FileCode2 className="w-4 h-4 text-cyan-vec shrink-0" />
              </button>
            </div>
          </section>

          {/* 7 Watertight Binary STL Meshes */}
          <section className="space-y-2.5">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-mono text-copper">
                7 Watertight 3D Meshes (.STL)
              </h3>
              <span className="text-[11px] font-mono text-ink-dim tabular-nums">
                {formatKb(totalBytes)} total
              </span>
            </div>

            <div className="divide-y divide-line border border-line rounded-md bg-canvas overflow-hidden">
              {parts.map((part) => (
                <div
                  key={part.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-ink truncate">
                      {part.partNumber}. {part.name}
                    </p>
                    <p className="text-[11px] font-mono text-ink-dim tabular-nums">
                      {part.triangleCount.toLocaleString()} tris ·{' '}
                      {part.volumeCm3.toFixed(1)} cm³ ·{' '}
                      {part.netBrassG.toFixed(0)} g
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      const stl = part.buildStl();
                      downloadBlob(
                        stl.buffer as ArrayBuffer,
                        part.filename,
                        'application/octet-stream'
                      );
                      onNotify(
                        `Exported ${part.shortName}`,
                        `${part.filename} · ${formatKb(part.byteSize)}`
                      );
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-line-strong text-[11px] font-mono text-ink hover:border-brass hover:text-brass shrink-0"
                  >
                    <Download className="w-3 h-3" />
                    .STL
                  </button>
                </div>
              ))}
            </div>
          </section>

          {/* Automated Geometry & G-Code Integrity Verification */}
          <section className="space-y-3 pt-2 border-t border-line">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-mono text-cyan-vec">
                CAD/CAM Integrity Audit
              </h3>
              <button
                onClick={handleRunIntegrityCheck}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-cyan-vec/50 text-cyan-vec hover:bg-cyan-vec/10 text-[11px] font-mono whitespace-nowrap"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                Run Integrity Check
              </button>
            </div>

            {report && (
              <div className="rounded-md border border-line bg-canvas divide-y divide-line overflow-hidden">
                <div className="px-3.5 py-2 bg-surface-elevated/50 flex items-center justify-between text-[11px] font-mono">
                  <span className={report.allPassed ? 'text-cyan-vec font-semibold' : 'text-copper font-semibold'}>
                    {report.allPassed ? 'PASS' : 'CHECK'} · {report.passedCount}/{report.totalCount} verified
                  </span>
                  <span className="text-ink-dim tabular-nums">{report.checkedAt}</span>
                </div>
                {report.items.map((item) => (
                  <div
                    key={item.id}
                    className="px-3.5 py-2 flex items-start justify-between gap-2 text-[11px] font-mono"
                  >
                    <div className="min-w-0">
                      <p className="text-ink truncate">{item.label}</p>
                      <p className="text-ink-dim text-[10px] tabular-nums">{item.detail}</p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 shrink-0 ${
                        item.passed ? 'text-cyan-vec' : 'text-copper'
                      }`}
                    >
                      {item.passed ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <XCircle className="w-3.5 h-3.5" />
                      )}
                      {item.passed ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* GitHub Portfolio Bundle */}
          <section className="space-y-2.5 pt-2 border-t border-line">
            <h3 className="text-xs font-mono text-brass">
              GitHub Repository Files
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() =>
                  downloadPortfolioFile(
                    generateBuildCadWorkflowYml(),
                    'build_cad.yml',
                    'text/yaml;charset=utf-8'
                  )
                }
                className="flex items-center justify-between gap-2 p-2.5 rounded-md bg-canvas border border-line hover:border-brass text-left transition-colors"
              >
                <span className="text-[11px] font-mono text-ink truncate">build_cad.yml</span>
                <FileCode2 className="w-3.5 h-3.5 text-brass shrink-0" />
              </button>
              <button
                onClick={() =>
                  downloadPortfolioFile(
                    generateGitHubReadmeMd(params, parts),
                    'README.md',
                    'text/markdown;charset=utf-8'
                  )
                }
                className="flex items-center justify-between gap-2 p-2.5 rounded-md bg-canvas border border-line hover:border-brass text-left transition-colors"
              >
                <span className="text-[11px] font-mono text-ink truncate">README.md</span>
                <FileText className="w-3.5 h-3.5 text-brass shrink-0" />
              </button>
              <button
                onClick={() =>
                  downloadPortfolioFile(generateMitLicense(), 'LICENSE')
                }
                className="flex items-center justify-between gap-2 p-2.5 rounded-md bg-canvas border border-line hover:border-brass text-left transition-colors"
              >
                <span className="text-[11px] font-mono text-ink truncate">LICENSE (MIT)</span>
                <FileText className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              </button>
              <button
                onClick={() =>
                  downloadPortfolioFile(generatePortfolioGitignore(), '.gitignore')
                }
                className="flex items-center justify-between gap-2 p-2.5 rounded-md bg-canvas border border-line hover:border-brass text-left transition-colors"
              >
                <span className="text-[11px] font-mono text-ink truncate">.gitignore</span>
                <FileText className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              </button>
            </div>
          </section>
        </div>

        <div className="p-5 border-t border-line bg-surface-elevated/40 flex items-center justify-between gap-3">
          <div className="text-xs font-mono text-ink-muted tabular-nums">
            Gross Pour: <strong className="text-brass">{totalGrossG.toFixed(0)} g</strong>
          </div>
          <button
            onClick={exportAllStls}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-brass text-canvas hover:bg-brass-soft whitespace-nowrap"
          >
            <Package className="w-4 h-4" />
            Download All 7 STLs
          </button>
        </div>
      </aside>
    </div>
  );
}
