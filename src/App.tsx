import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download } from 'lucide-react';
import {
  ActiveTab,
  CadParams,
  DEFAULT_CAD_PARAMS,
  DEFAULT_FOUNDRY_RATES,
  FoundryRates,
  ToastNotice,
} from './types/cad';
import { computeAllPartSummaries } from './lib/cadKernel';
import {
  buildShareableDesignUrl,
  clampCadParams,
  decodeCadParamsHash,
  encodeCadParamsHash,
} from './lib/urlState';
import { OverviewView } from './components/OverviewView';
import { EngineeringLabView } from './components/EngineeringLabView';
import { TimelineView } from './components/TimelineView';
import { GearCadView } from './components/GearCadView';
import { AstrolabeView } from './components/AstrolabeView';
import { AssemblyView } from './components/AssemblyView';
import { FoundryView } from './components/FoundryView';
import { ExportDrawer } from './components/ExportDrawer';

const STORAGE_KEYS = {
  params: 'yantra_cad_params_v1',
  rates: 'yantra_foundry_rates_v1',
  checklist: 'yantra_foundry_checklist_v1',
} as const;

function readStorage<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return { ...fallback, ...(JSON.parse(raw) as Partial<T>) };
  } catch {
    return fallback;
  }
}

function readChecklist(): string[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEYS.checklist);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

const NAV_ITEMS: Array<{ id: ActiveTab; label: string }> = [
  { id: 'engineering-lab', label: '3D Lab' },
  { id: 'timeline', label: 'Timeline' },
  { id: 'gear-cad', label: 'Gear CAD' },
  { id: 'astrolabe', label: 'Astrolabe' },
  { id: 'assembly', label: 'Assembly' },
  { id: 'foundry', label: 'Foundry' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [exportOpen, setExportOpen] = useState(false);

  const [params, setParams] = useState<CadParams>(() => {
    const stored = readStorage(STORAGE_KEYS.params, DEFAULT_CAD_PARAMS);
    const fromHash = decodeCadParamsHash(window.location.hash);
    return clampCadParams(fromHash ? { ...stored, ...fromHash } : stored);
  });
  const [rates, setRates] = useState<FoundryRates>(() =>
    readStorage(STORAGE_KEYS.rates, DEFAULT_FOUNDRY_RATES)
  );
  const [checkedIds, setCheckedIds] = useState<string[]>(() => readChecklist());
  const [toasts, setToasts] = useState<ToastNotice[]>([]);
  const toastSeq = useRef(0);
  const skipNextHashWrite = useRef(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.params, JSON.stringify(params));
    } catch {
      // Ignore storage quota errors
    }
    if (skipNextHashWrite.current) {
      skipNextHashWrite.current = false;
      return;
    }
    const nextHash = encodeCadParamsHash(params);
    if (window.location.hash !== nextHash) {
      try {
        window.history.replaceState(null, '', nextHash);
      } catch {
        // Ignore restricted history contexts
      }
    }
  }, [params]);

  useEffect(() => {
    const onHashChange = () => {
      const parsed = decodeCadParamsHash(window.location.hash);
      if (!parsed) return;
      skipNextHashWrite.current = true;
      setParams((prev) => clampCadParams({ ...prev, ...parsed }));
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEYS.rates, JSON.stringify(rates));
    } catch {
      // Ignore storage quota errors
    }
  }, [rates]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        STORAGE_KEYS.checklist,
        JSON.stringify(checkedIds)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [checkedIds]);

  const parts = useMemo(() => computeAllPartSummaries(params), [params]);

  const handleChangeParams = useCallback((patch: Partial<CadParams>) => {
    setParams((prev) => clampCadParams({ ...prev, ...patch }));
  }, []);

  const handleChangeRates = useCallback((patch: Partial<FoundryRates>) => {
    setRates((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleToggleChecklist = useCallback((id: string) => {
    setCheckedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  }, []);

  const handleResetChecklist = useCallback(() => {
    setCheckedIds([]);
  }, []);

  const handleNotify = useCallback((title: string, detail: string) => {
    const id = ++toastSeq.current;
    setToasts((prev) => [...prev.slice(-2), { id, title, detail }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const handleCopyLink = useCallback(async () => {
    const shareUrl = buildShareableDesignUrl(params);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
      } else {
        const ta = document.createElement('textarea');
        ta.value = shareUrl;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      handleNotify('Copied Shareable Design Link', encodeCadParamsHash(params));
    } catch {
      handleNotify('Shareable Link Ready', encodeCadParamsHash(params));
    }
  }, [params, handleNotify]);

  const navigate = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  return (
    <div className="min-h-screen blueprint-grid flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="no-print sticky top-0 z-40 bg-canvas/92 backdrop-blur-sm border-b border-line">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single text element wordmark */}
          <button
            onClick={() => navigate('overview')}
            className="font-display text-lg sm:text-xl font-medium tracking-tight text-ink hover:text-brass transition-colors whitespace-nowrap shrink-0"
          >
            Yantra to Silicon
          </button>

          {/* Zone 2: 5 concise single-line text nav links */}
          <nav
            aria-label="Primary studio sections"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => navigate(item.id)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'text-brass'
                      : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span className="absolute inset-x-0 -bottom-[21px] h-[2px] bg-brass" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: 1 primary action */}
          <button
            onClick={() => setExportOpen(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-canvas bg-brass hover:bg-brass-soft rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            Export Suite
          </button>
        </div>

        {/* Compact mobile tab strip */}
        <nav
          aria-label="Mobile studio sections"
          className="md:hidden flex items-center gap-1 px-4 pb-2 overflow-x-auto no-scrollbar border-t border-line/60 pt-2"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={`px-3 py-1 text-xs font-medium rounded whitespace-nowrap shrink-0 ${
                  isActive
                    ? 'bg-brass text-canvas font-semibold'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main Studio Content */}
      <main className="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 pt-8">
        {activeTab === 'overview' && (
          <OverviewView
            params={params}
            parts={parts}
            onNavigate={navigate}
            onOpenExport={() => setExportOpen(true)}
          />
        )}
        {activeTab === 'engineering-lab' && (
          <EngineeringLabView
            params={params}
            parts={parts}
            onChangeParams={handleChangeParams}
            onNotify={handleNotify}
          />
        )}
        {activeTab === 'timeline' && <TimelineView />}
        {activeTab === 'gear-cad' && (
          <GearCadView
            params={params}
            parts={parts}
            onChangeParams={handleChangeParams}
            onNotify={handleNotify}
            onCopyLink={handleCopyLink}
          />
        )}
        {activeTab === 'astrolabe' && (
          <AstrolabeView
            params={params}
            parts={parts}
            onChangeParams={handleChangeParams}
            onNotify={handleNotify}
            onCopyLink={handleCopyLink}
          />
        )}
        {activeTab === 'assembly' && <AssemblyView params={params} />}
        {activeTab === 'foundry' && (
          <FoundryView
            params={params}
            parts={parts}
            rates={rates}
            checkedIds={checkedIds}
            onChangeParams={handleChangeParams}
            onChangeRates={handleChangeRates}
            onToggleChecklist={handleToggleChecklist}
            onResetChecklist={handleResetChecklist}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="no-print border-t border-line py-6 bg-canvas/80">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-ink-dim">
          <p>
            Yantra to Silicon — Computational History &amp; Parametric Drafting
            Studio
          </p>
          <p className="font-mono tabular-nums">
            Calibrated for {params.latitude.toFixed(1)}° N · CuZn35 Brass (8.50
            g/cm³)
          </p>
        </div>
      </footer>

      {/* Global Export Drawer */}
      <ExportDrawer
        open={exportOpen}
        params={params}
        parts={parts}
        onClose={() => setExportOpen(false)}
        onNotify={handleNotify}
        onCopyLink={handleCopyLink}
      />

      {/* Export Confirmation Toasts */}
      {toasts.length > 0 && (
        <div className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className="px-4 py-3 rounded-md bg-surface-elevated border border-brass/60 text-ink shadow-lg"
            >
              <p className="text-xs font-semibold text-brass">{t.title}</p>
              <p className="text-[11px] font-mono text-ink-muted mt-0.5 truncate">
                {t.detail}
              </p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
