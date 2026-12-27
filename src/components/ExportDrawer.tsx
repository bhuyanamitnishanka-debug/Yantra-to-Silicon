import { lazy, Suspense, useMemo, useState } from 'react';
import {
  Box,
  CheckCircle2,
  Download,
  Eye,
  FileCode2,
  FileImage,
  FileText,
  Link2,
  Package,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import { CadParams, PartSummary } from '../types/cad';
import {
  computeGearSpec,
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
  generateValidationReportJson,
  generateValidationReportMarkdown,
  IntegrityReport,
  runCadIntegrityCheck,
} from '../lib/integrityCheck';
import {
  ExportUnit,
  isBinaryStl,
  readStlHeader,
  UNIT_LABELS,
  withUnitSuffix,
} from '../lib/stl';

const StlViewer = lazy(() => import('./StlViewer'));

interface ExportDrawerProps {
  open: boolean;
  params: CadParams;
  parts: PartSummary[];
  onClose: () => void;
  onNotify: (title: string, detail: string) => void;
  onCopyLink: () => void;
}

type InspectorTab = 'stl' | 'svg-gear' | 'svg-astro' | 'nc-25d' | 'nc-4ax';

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
  onCopyLink,
}: ExportDrawerProps) {
  const [report, setReport] = useState<IntegrityReport | null>(null);
  const [exportUnit, setExportUnit] = useState<ExportUnit>('mm');
  const [previewOpen, setPreviewOpen] = useState(false);
  const [selectedPartId, setSelectedPartId] = useState<string>('gear');
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('stl');

  const selectedPart = useMemo(
    () => parts.find((p) => p.id === selectedPartId) ?? parts[0],
    [parts, selectedPartId]
  );

  // Viewer stays strictly in mm; unit scaling only applies on export/inspector
  const previewStlMm = useMemo(
    () => (open && previewOpen && selectedPart ? selectedPart.buildStl('mm') : null),
    [open, previewOpen, selectedPart]
  );

  const inspectorContent = useMemo(() => {
    if (!open || !inspectorOpen) return null;
    if (inspectorTab === 'stl' && selectedPart) {
      const bin = selectedPart.buildStl(exportUnit);
      const validBinary = isBinaryStl(bin);
      const header = readStlHeader(bin);
      const view = new DataView(bin.buffer, bin.byteOffset, bin.byteLength);
      const tris = bin.byteLength >= 84 ? view.getUint32(80, true) : 0;
      const asciiPreview = selectedPart.buildAsciiStl(exportUnit, 6);
      return {
        filename: withUnitSuffix(selectedPart.filename, exportUnit),
        meta: [
          `isBinaryStl(): ${validBinary ? 'true' : 'false'}`,
          `Header (80B): "${header}"`,
          `Byte length: ${bin.byteLength.toLocaleString()} B (expected 84 + 50 × ${tris.toLocaleString()} = ${(84 + 50 * tris).toLocaleString()} B)`,
          `Export unit: ${UNIT_LABELS[exportUnit]}`,
        ],
        snippet: asciiPreview,
      };
    }
    if (inspectorTab === 'svg-gear') {
      const svg = generateGearSvg(params);
      return {
        filename: `involute_gear_${params.teeth}T_m${params.module.toFixed(1)}.svg`,
        meta: [`W3C SVG XML · ${(svg.length / 1024).toFixed(1)} KB`],
        snippet: svg.split('\n').slice(0, 48).join('\n'),
      };
    }
    if (inspectorTab === 'svg-astro') {
      const svg = generateAstrolabeSvg(params);
      const latTag = params.latitude.toFixed(1).replace('.', '_');
      return {
        filename: `astrolabe_${latTag}N_tympan.svg`,
        meta: [`W3C SVG XML · ${(svg.length / 1024).toFixed(1)} KB`],
        snippet: svg.split('\n').slice(0, 48).join('\n'),
      };
    }
    if (inspectorTab === 'nc-25d') {
      const nc = generateAstrolabe25DGcode(params);
      const latTag = params.latitude.toFixed(1).replace('.', '_');
      return {
        filename: `cnc_2_5D_astrolabe_${latTag}N.nc`,
        meta: [`2.5D Milling G-Code · ${nc.split('\n').length} lines (preview first 55)`],
        snippet: nc.split('\n').slice(0, 55).join('\n'),
      };
    }
    const nc = generateLeibniz4AxisGcode(params);
    return {
      filename: `cnc_4th_axis_leibniz_drum_m${params.module.toFixed(1)}.nc`,
      meta: [`4-Axis Rotary G-Code · ${nc.split('\n').length} lines (preview first 55)`],
      snippet: nc.split('\n').slice(0, 55).join('\n'),
    };
  }, [open, inspectorOpen, inspectorTab, selectedPart, exportUnit, params]);

  if (!open) return null;

  const totalBytes = parts.reduce((acc, p) => acc + p.byteSize, 0);
  const totalGrossG = parts.reduce((acc, p) => acc + p.grossBrassG, 0);

  const ensureReport = () => {
    if (report) return report;
    const fresh = runCadIntegrityCheck(params, parts);
    setReport(fresh);
    return fresh;
  };

  const handleRunIntegrityCheck = () => {
    const res = runCadIntegrityCheck(params, parts);
    setReport(res);
    onNotify(
      res.allPassed ? 'All 11 CAD/CAM Checks Passed' : 'Integrity Check Found Issues',
      `${res.passedCount}/${res.totalCount} verified at ${res.checkedAt}`
    );
  };

  const handleDownloadValidationReport = (fmt: 'md' | 'json') => {
    const activeReport = ensureReport();
    const gearNominal = computeGearSpec(
      params.module,
      params.teeth,
      params.pressureAngle,
      params.gearThickness,
      false,
      12
    );
    const gearActive = computeGearSpec(
      params.module,
      params.teeth,
      params.pressureAngle,
      params.gearThickness,
      params.shrinkageEnabled,
      12
    );
    const stamp = `Z${params.teeth}_m${params.module.toFixed(1)}_${params.latitude.toFixed(1)}N`;
    if (fmt === 'json') {
      const content = generateValidationReportJson(
        params,
        parts,
        activeReport,
        gearNominal,
        gearActive
      );
      const fname = `yantra_validation_report_${stamp}.json`;
      downloadBlob(content, fname, 'application/json;charset=utf-8');
      onNotify('Exported Validation Report (JSON)', fname);
    } else {
      const content = generateValidationReportMarkdown(
        params,
        parts,
        activeReport,
        gearNominal,
        gearActive
      );
      const fname = `yantra_validation_report_${stamp}.md`;
      downloadBlob(content, fname, 'text/markdown;charset=utf-8');
      onNotify('Exported Validation Report (Markdown)', fname);
    }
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
        const stl = part.buildStl(exportUnit);
        const fname = withUnitSuffix(part.filename, exportUnit);
        downloadBlob(
          stl.buffer as ArrayBuffer,
          fname,
          'application/octet-stream'
        );
      }, index * 220);
    });
    onNotify(
      `Downloading 7 Binary STLs (${exportUnit})`,
      `${formatKb(totalBytes)} mm baseline · ${(totalGrossG / 1000).toFixed(2)} kg gross brass`
    );
  };

  const handleDownloadAsciiStl = (part: PartSummary) => {
    const ascii = part.buildAsciiStl(exportUnit);
    const fname = withUnitSuffix(part.filename, exportUnit).replace(
      /\.stl$/i,
      '_ascii.stl'
    );
    downloadBlob(ascii, fname, 'text/plain;charset=utf-8');
    onNotify(`Exported ASCII STL (${exportUnit})`, `${fname} · debug snapshot`);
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

      <aside className="relative w-full max-w-2xl h-full bg-surface border-l border-line flex flex-col">
        <div className="px-6 py-5 border-b border-line flex items-start justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <h2 className="font-display text-2xl font-medium text-ink">
              Export Suite
            </h2>
            <p className="text-xs font-mono text-ink-muted tabular-nums">
              {params.latitude.toFixed(1)}° N · m={params.module.toFixed(2)} mm ·{' '}
              {params.teeth}T ·{' '}
              {params.shrinkageEnabled ? '+2% Shrinkage ON' : '1:1 Nominal'}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={onCopyLink}
              title="Copy shareable URL for this parameter snapshot"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border border-line text-[11px] font-mono text-ink-muted hover:text-ink hover:border-brass"
            >
              <Link2 className="w-3.5 h-3.5" />
              Copy Link
            </button>
            <button
              onClick={onClose}
              aria-label="Close export suite"
              className="p-2 rounded-md border border-line text-ink-muted hover:text-ink"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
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
              CNC Reference Toolpaths (.NC)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <button
                onClick={export25DGcode}
                className="w-full flex items-center justify-between gap-3 p-3 rounded-md bg-canvas border border-line hover:border-cyan-vec text-left transition-colors"
              >
                <div>
                  <p className="text-xs font-semibold text-ink">
                    2.5D Astrolabe Tympan &amp; Rete
                  </p>
                  <p className="text-[11px] font-mono text-ink-dim">
                    1.5 mm endmill · Bore &amp; engraving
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
                    4-Axis Leibniz Stepped Drum
                  </p>
                  <p className="text-[11px] font-mono text-ink-dim">
                    X, Y, Z, A indexing · 12 slots
                  </p>
                </div>
                <FileCode2 className="w-4 h-4 text-cyan-vec shrink-0" />
              </button>
            </div>
          </section>

          {/* 7 Watertight Binary STL Meshes + Unit Selector + Lazy 3D Preview */}
          <section className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-mono text-copper">
                7 Watertight 3D Meshes (.STL)
              </h3>
              <div className="flex items-center gap-2">
                <label className="sr-only" htmlFor="drawer-export-unit">
                  STL export unit
                </label>
                <select
                  id="drawer-export-unit"
                  value={exportUnit}
                  onChange={(e) => setExportUnit(e.target.value as ExportUnit)}
                  title="Scaling applies solely at STL export time; mass stays in mm"
                  className="px-2 py-1 text-[11px] font-mono rounded bg-canvas border border-line text-ink focus:outline-none focus:border-cyan-vec"
                >
                  {(['mm', 'cm', 'in', 'm'] as ExportUnit[]).map((u) => (
                    <option key={u} value={u}>
                      Unit: {u}
                    </option>
                  ))}
                </select>
                <button
                  onClick={() => setPreviewOpen((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded border text-[11px] font-mono transition-colors ${
                    previewOpen
                      ? 'border-cyan-vec bg-cyan-vec/15 text-cyan-vec'
                      : 'border-line text-ink-muted hover:text-ink'
                  }`}
                >
                  <Box className="w-3 h-3" />
                  {previewOpen ? 'Hide 3D' : '3D Preview'}
                </button>
              </div>
            </div>

            {previewOpen && previewStlMm && selectedPart && (
              <div className="rounded-md border border-line overflow-hidden">
                <Suspense
                  fallback={
                    <div className="w-full h-[260px] flex items-center justify-center bg-[#070c14] text-xs font-mono text-ink-muted">
                      Loading 3D STL Inspector...
                    </div>
                  }
                >
                  <StlViewer
                    stlBytes={previewStlMm}
                    label={`${selectedPart.partNumber}. ${selectedPart.shortName}`}
                    heightClass="h-[260px]"
                  />
                </Suspense>
              </div>
            )}

            <div className="divide-y divide-line border border-line rounded-md bg-canvas overflow-hidden">
              {parts.map((part) => {
                const isSelected = selectedPart?.id === part.id;
                return (
                  <div
                    key={part.id}
                    className={`px-3.5 py-2.5 flex items-center justify-between gap-2 ${
                      isSelected ? 'bg-surface-elevated/40' : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPartId(part.id);
                        setInspectorTab('stl');
                      }}
                      className="min-w-0 text-left flex-1"
                    >
                      <p className="text-xs font-medium text-ink truncate">
                        {part.partNumber}. {part.name}
                      </p>
                      <p className="text-[11px] font-mono text-ink-dim tabular-nums">
                        {part.triangleCount.toLocaleString()} tris ·{' '}
                        {part.volumeCm3.toFixed(1)} cm³ ·{' '}
                        {part.netBrassG.toFixed(0)} g
                      </p>
                    </button>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedPartId(part.id);
                          setPreviewOpen(true);
                        }}
                        title={`Preview ${part.shortName} in 3D`}
                        className="p-1.5 rounded border border-line text-ink-muted hover:border-cyan-vec hover:text-cyan-vec"
                      >
                        <Box className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDownloadAsciiStl(part)}
                        title={`Download ${part.shortName} ASCII STL (${exportUnit}) for debug/diff`}
                        className="px-2 py-1.5 rounded border border-line text-[10px] font-mono text-ink-dim hover:border-brass hover:text-brass"
                      >
                        ASCII
                      </button>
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
                            `${fname} · ${formatKb(stl.byteLength)}`
                          );
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded border border-line-strong text-[11px] font-mono text-ink hover:border-brass hover:text-brass"
                      >
                        <Download className="w-3 h-3" />
                        .{exportUnit}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Actual Generated File Inspector */}
          <section className="space-y-2.5 pt-2 border-t border-line">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-mono text-ink">
                Generated File Inspector
              </h3>
              <button
                onClick={() => setInspectorOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-line text-[11px] font-mono text-ink-muted hover:text-ink hover:border-brass"
              >
                <Eye className="w-3 h-3" />
                {inspectorOpen ? 'Hide Inspector' : 'Inspect Actual Files'}
              </button>
            </div>

            {inspectorOpen && inspectorContent && (
              <div className="rounded-md border border-line bg-canvas overflow-hidden">
                <div className="px-3 py-2 border-b border-line bg-surface-elevated/40 flex flex-wrap gap-1">
                  {(
                    [
                      ['stl', `STL (${selectedPart?.shortName ?? 'Part'})`],
                      ['svg-gear', 'Gear SVG'],
                      ['svg-astro', 'Astrolabe SVG'],
                      ['nc-25d', '2.5D NC'],
                      ['nc-4ax', '4-Axis NC'],
                    ] as Array<[InspectorTab, string]>
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      onClick={() => setInspectorTab(id)}
                      className={`px-2 py-1 rounded text-[10px] font-mono transition-colors ${
                        inspectorTab === id
                          ? 'bg-brass text-canvas font-semibold'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="px-3.5 py-2.5 border-b border-line text-[10px] font-mono space-y-0.5 text-ink-muted">
                  <p className="text-cyan-vec font-semibold">
                    {inspectorContent.filename}
                  </p>
                  {inspectorContent.meta.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
                <pre className="p-3.5 text-[10px] font-mono text-ink-muted bg-[#05080f] overflow-x-auto max-h-56 leading-relaxed">
                  {inspectorContent.snippet}
                </pre>
              </div>
            )}
          </section>

          {/* Automated Geometry & G-Code Integrity Verification + Validation Reports */}
          <section className="space-y-3 pt-2 border-t border-line">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-xs font-mono text-cyan-vec">
                CAD/CAM Integrity Audit &amp; Reports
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
                  <span
                    className={
                      report.allPassed
                        ? 'text-cyan-vec font-semibold'
                        : 'text-copper font-semibold'
                    }
                  >
                    {report.allPassed ? 'PASS' : 'CHECK'} · {report.passedCount}/
                    {report.totalCount} verified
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
                      <p className="text-ink-dim text-[10px] tabular-nums">
                        {item.detail}
                      </p>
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <button
                onClick={() => handleDownloadValidationReport('md')}
                className="flex items-center justify-between gap-2 p-2.5 rounded-md bg-canvas border border-line hover:border-cyan-vec text-left transition-colors"
              >
                <span className="text-[11px] font-mono text-ink truncate">
                  Validation Report (.md)
                </span>
                <FileText className="w-3.5 h-3.5 text-cyan-vec shrink-0" />
              </button>
              <button
                onClick={() => handleDownloadValidationReport('json')}
                className="flex items-center justify-between gap-2 p-2.5 rounded-md bg-canvas border border-line hover:border-brass text-left transition-colors"
              >
                <span className="text-[11px] font-mono text-ink truncate">
                  Validation Snapshot (.json)
                </span>
                <FileCode2 className="w-3.5 h-3.5 text-brass shrink-0" />
              </button>
            </div>
            <p className="text-[11px] text-ink-dim leading-snug">
              Reports include parameter snapshots, binary STL &amp; gear audit
              metrics, and explicit assumptions, tolerances, and shop-floor
              limitations.
            </p>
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
                <span className="text-[11px] font-mono text-ink truncate">
                  build_cad.yml
                </span>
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
                <span className="text-[11px] font-mono text-ink truncate">
                  README.md
                </span>
                <FileText className="w-3.5 h-3.5 text-brass shrink-0" />
              </button>
              <button
                onClick={() =>
                  downloadPortfolioFile(generateMitLicense(), 'LICENSE')
                }
                className="flex items-center justify-between gap-2 p-2.5 rounded-md bg-canvas border border-line hover:border-brass text-left transition-colors"
              >
                <span className="text-[11px] font-mono text-ink truncate">
                  LICENSE (MIT)
                </span>
                <FileText className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              </button>
              <button
                onClick={() =>
                  downloadPortfolioFile(generatePortfolioGitignore(), '.gitignore')
                }
                className="flex items-center justify-between gap-2 p-2.5 rounded-md bg-canvas border border-line hover:border-brass text-left transition-colors"
              >
                <span className="text-[11px] font-mono text-ink truncate">
                  .gitignore
                </span>
                <FileText className="w-3.5 h-3.5 text-ink-muted shrink-0" />
              </button>
            </div>
          </section>
        </div>

        <div className="p-5 border-t border-line bg-surface-elevated/40 flex flex-wrap items-center justify-between gap-3">
          <div className="text-xs font-mono text-ink-muted tabular-nums">
            Gross Pour:{' '}
            <strong className="text-brass">{totalGrossG.toFixed(0)} g</strong>{' '}
            <span className="text-ink-dim">· {formatKb(totalBytes)}</span>
          </div>
          <button
            onClick={exportAllStls}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-brass text-canvas hover:bg-brass-soft whitespace-nowrap"
          >
            <Package className="w-4 h-4" />
            Download All 7 STLs (.{exportUnit})
          </button>
        </div>
      </aside>
    </div>
  );
}
