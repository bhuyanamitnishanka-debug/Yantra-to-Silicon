import { useRef, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Cog,
  Flame,
  History,
  Layers,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { ActiveTab, CadParams, PartSummary } from '../types/cad';
import { MEDIA_ASSETS } from '../lib/media';
import { PIONEERS } from '../data/foundryData';

interface OverviewViewProps {
  params: CadParams;
  parts: PartSummary[];
  onNavigate: (tab: ActiveTab) => void;
  onOpenExport: () => void;
}

export function OverviewView({
  params,
  parts,
  onNavigate,
  onOpenExport,
}: OverviewViewProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(true);
  const [isMuted, setIsMuted] = useState(true);

  const totalGrossG = parts.reduce((acc, p) => acc + p.grossBrassG, 0);
  const totalVolCm3 = parts.reduce((acc, p) => acc + p.volumeCm3, 0);

  const togglePlay = () => {
    const vid = videoRef.current;
    if (!vid) return;
    if (vid.paused) {
      void vid.play();
      setIsPlaying(true);
    } else {
      vid.pause();
      setIsPlaying(false);
    }
  };

  const toggleMute = () => {
    const vid = videoRef.current;
    if (!vid) return;
    vid.muted = !vid.muted;
    setIsMuted(vid.muted);
  };

  const modules: Array<{
    tab: ActiveTab;
    index: string;
    title: string;
    description: string;
    meta: string;
    icon: typeof History;
  }> = [
    {
      tab: 'timeline',
      index: '01',
      title: 'Historical Simulators',
      description:
        'Pingala binary combinatorics, Vedic crosswise multiplication, Pascaline carry gears, Leibniz stepped drum, Relay vs. SSR, and 1967 TI IC logic.',
      meta: '4 Eras · 8 Interactive Models',
      icon: History,
    },
    {
      tab: 'gear-cad',
      index: '02',
      title: 'Involute Gear CAD',
      description:
        'Parametric tooth profile drafting with live meshing animation, pitch/base/addendum circles, SVG template, gear STL, and 4-axis drum G-code.',
      meta: `m=${params.module.toFixed(1)} mm · ${params.teeth}T · ${params.pressureAngle}° PA`,
      icon: Cog,
    },
    {
      tab: 'astrolabe',
      index: '03',
      title: 'Stereographic Astrolabe',
      description:
        'South-pole projection engine calibrated for coastal Odisha with horizon, almucantars, azimuths, unequal hours, rotatable Rete, and 5-part STLs.',
      meta: `${params.latitude.toFixed(1)}° N · OD ${params.astrolabeRadius * 2} mm`,
      icon: Compass,
    },
    {
      tab: 'assembly',
      index: '04',
      title: 'Exploded Mechanical View',
      description:
        'Toggle between seated alignment and exploded blueprint schematics with leader lines for both the Leibniz drivetrain and 5-part astrolabe stack.',
      meta: 'Blueprint Schematics · Renders',
      icon: Layers,
    },
    {
      tab: 'foundry',
      index: '05',
      title: 'Lost-Wax Foundry Suite',
      description:
        'Live 3D mesh volume integration, 65Cu/35Zn furnace charge weights, editable INR workshop rates, casting checklist, and printable job sheet.',
      meta: `${(totalGrossG / 1000).toFixed(2)} kg Gross Pour`,
      icon: Flame,
    },
  ];

  return (
    <div className="space-y-16 pb-20">
      {/* Engineering workspace status ribbon */}
      <div
        aria-label="Studio capabilities"
        className="flex flex-wrap items-center gap-x-5 gap-y-2 border-y border-line/80 bg-surface/45 px-4 py-3 text-[10px] font-mono uppercase tracking-[0.14em] text-ink-dim"
      >
        <span className="inline-flex items-center gap-2 text-cyan-vec">
          <span className="h-1.5 w-1.5 rounded-full bg-cyan-vec" />
          Browser-based workbench
        </span>
        <span>Parametric CAD / CAM</span>
        <span>Local file generation</span>
        <span>Odisha reference · {params.latitude.toFixed(1)}° N</span>
      </div>

      {/* Asymmetric Hero Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch pt-4">
        <div className="lg:col-span-5 flex flex-col justify-between py-2">
          <div className="space-y-6">
            <p className="font-mono text-xs tracking-wider text-cyan-vec">
              Computational History &amp; Mechanical Drafting Studio
            </p>
            <h1 className="font-display text-4xl sm:text-5xl xl:text-[3.5rem] font-medium leading-[1.08] tracking-tight text-ink text-balance">
              From brass yantra to silicon logic.
            </h1>
            <p className="text-base leading-relaxed text-ink-muted max-w-[54ch]">
              An interactive engineering workbench uniting ancient binary
              combinatorics, 17th-century mechanical calculators, and a
              calibrated 20.5° N astrolabe with live SVG drafting, 7 watertight
              binary STL exports, CNC G-code toolpaths, and lost-wax brass
              foundry calculations.
            </p>
          </div>

          <div className="pt-8 space-y-5">
            <div className="flex flex-wrap items-center gap-4">
              <button
                onClick={() => onNavigate('engineering-lab')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-canvas bg-cyan-vec hover:bg-cyan-vec/80 rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Open Interactive 3D Lab
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigate('gear-cad')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-ink border border-line-strong hover:border-brass hover:text-brass rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Gear CAD Studio
              </button>
              <button
                onClick={() => onNavigate('timeline')}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-ink border border-line-strong hover:border-cyan-vec hover:text-cyan-vec rounded-md transition-colors whitespace-nowrap shrink-0"
              >
                Explore Timeline
              </button>
            </div>
            <p className="text-xs text-ink-dim font-mono tabular-nums">
              Default build: Salipur / Cuttack ({params.latitude.toFixed(1)}° N)
              · {params.shrinkageEnabled ? '+2% brass shrinkage ON' : '1:1 nominal'}
            </p>
          </div>
        </div>

        {/* Hero Cinematic Evolution Video */}
        <div className="lg:col-span-7 relative rounded-lg overflow-hidden border border-line bg-surface min-h-[280px] sm:min-h-[360px] lg:min-h-[420px]">
          <video
            ref={videoRef}
            src={MEDIA_ASSETS.evolutionVideo}
            autoPlay
            loop
            muted={isMuted}
            playsInline
            className="w-full h-full object-cover"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-canvas/85 via-canvas/15 to-transparent" />
          <div className="absolute bottom-0 inset-x-0 p-5 flex items-end justify-between gap-4">
            <div className="space-y-1">
              <p className="font-mono text-xs text-brass">
                Palm Leaf · Cast Brass · Relay · Wafer
              </p>
              <p className="text-sm text-ink/90">
                More than two millennia of computational heritage, shown across distinct historical eras.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={togglePlay}
                aria-label={isPlaying ? 'Pause video' : 'Play video'}
                className="w-9 h-9 inline-flex items-center justify-center rounded-md bg-canvas/75 border border-line-strong text-ink hover:border-brass hover:text-brass transition-colors"
              >
                {isPlaying ? (
                  <Pause className="w-4 h-4" />
                ) : (
                  <Play className="w-4 h-4" />
                )}
              </button>
              <button
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute video' : 'Mute video'}
                className="w-9 h-9 inline-flex items-center justify-center rounded-md bg-canvas/75 border border-line-strong text-ink hover:border-brass hover:text-brass transition-colors"
              >
                {isMuted ? (
                  <VolumeX className="w-4 h-4" />
                ) : (
                  <Volume2 className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Full-width 4-Column Synchronized Metric Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 border-y border-line divide-y lg:divide-y-0 lg:divide-x divide-line bg-surface/60">
        <div className="p-6 space-y-1.5">
          <p className="text-xs font-mono text-ink-dim">Historical Span</p>
          <p className="text-2xl sm:text-3xl font-mono font-semibold text-ink tabular-nums">
            200 <span className="text-xs font-normal text-ink-muted">BCE → 1967</span>
          </p>
          <p className="text-xs text-ink-muted">Pingala binary to Kilby IC</p>
        </div>
        <div className="p-6 space-y-1.5">
          <p className="text-xs font-mono text-ink-dim">Exportable CAD Meshes</p>
          <p className="text-2xl sm:text-3xl font-mono font-semibold text-brass tabular-nums">
            7 <span className="text-xs font-normal text-ink-muted">binary .STL</span>
          </p>
          <p className="text-xs text-ink-muted">
            {totalVolCm3.toFixed(1)} cm³ integrated volume
          </p>
        </div>
        <div className="p-6 space-y-1.5">
          <p className="text-xs font-mono text-ink-dim">Astrolabe Calibration</p>
          <p className="text-2xl sm:text-3xl font-mono font-semibold text-cyan-vec tabular-nums">
            {params.latitude.toFixed(1)}°{' '}
            <span className="text-xs font-normal text-ink-muted">North</span>
          </p>
          <p className="text-xs text-ink-muted">
            2.5D &amp; 4-axis CNC .NC ready
          </p>
        </div>
        <div className="p-6 space-y-1.5">
          <p className="text-xs font-mono text-ink-dim">Gross Brass Pour</p>
          <p className="text-2xl sm:text-3xl font-mono font-semibold text-copper tabular-nums">
            {(totalGrossG / 1000).toFixed(2)}{' '}
            <span className="text-xs font-normal text-ink-muted">kg</span>
          </p>
          <p className="text-xs text-ink-muted">
            Includes 15% sprue/riser margin
          </p>
        </div>
      </section>

      {/* Studio Modules Directory */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-ink">
              Five synchronized engineering modules
            </h2>
            <p className="text-sm text-ink-muted max-w-[65ch]">
              Parameters edited in Gear CAD or Astrolabe flow immediately into
              3D mesh volumes, CNC G-code, and lost-wax foundry charges.
            </p>
          </div>
          <button
            onClick={onOpenExport}
            className="self-start sm:self-auto px-4 py-2 text-xs font-semibold text-brass border border-brass/50 hover:bg-brass/10 rounded-md transition-colors whitespace-nowrap shrink-0"
          >
            Open Export Suite
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {modules.map((mod) => {
            const Icon = mod.icon;
            return (
              <button
                key={mod.tab}
                onClick={() => onNavigate(mod.tab)}
                className="group text-left p-6 rounded-lg bg-surface border border-line hover:border-line-strong transition-colors flex flex-col justify-between gap-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs text-ink-dim">
                      {mod.index}. Studio Module
                    </span>
                    <Icon className="w-4 h-4 text-ink-muted group-hover:text-brass transition-colors" />
                  </div>
                  <h3 className="text-lg font-semibold text-ink group-hover:text-brass-soft transition-colors">
                    {mod.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-ink-muted">
                    {mod.description}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-line text-xs font-mono">
                  <span className="text-cyan-vec tabular-nums">{mod.meta}</span>
                  <span className="text-ink-muted group-hover:text-ink inline-flex items-center gap-1 transition-colors">
                    Launch
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Pioneer Spotlight: Pascal & Leibniz */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pt-4">
        <div className="lg:col-span-5 rounded-lg overflow-hidden border border-line bg-surface flex flex-col">
          <img
            src={MEDIA_ASSETS.pioneersPortraitImage}
            alt="Blaise Pascal holding the brass Pascaline calculator beside Gottfried Wilhelm Leibniz holding his stepped drum cylinder"
            referrerPolicy="no-referrer"
            className="w-full h-full min-h-[300px] object-cover object-top"
          />
        </div>

        <div className="lg:col-span-7 flex flex-col justify-between gap-6">
          <div className="space-y-2">
            <p className="font-mono text-xs text-brass">
              Mechanical Pioneers · 1642–1703
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-medium text-ink">
              Two breakthroughs that built mechanical arithmetic
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-line pt-6">
            <div className="space-y-3">
              <div className="space-y-0.5">
                <h3 className="text-lg font-semibold text-ink">
                  {PIONEERS.pascal.name}
                </h3>
                <p className="text-xs font-mono text-ink-dim">
                  {PIONEERS.pascal.years} · {PIONEERS.pascal.machine}
                </p>
              </div>
              <p className="text-sm leading-relaxed text-ink-muted">
                {PIONEERS.pascal.story}
              </p>
              <p className="text-sm leading-relaxed text-ink/90">
                {PIONEERS.pascal.mechanism}
              </p>
            </div>

            <div className="space-y-3">
              <div className="space-y-0.5">
                <h3 className="text-lg font-semibold text-ink">
                  {PIONEERS.leibniz.name}
                </h3>
                <p className="text-xs font-mono text-ink-dim">
                  {PIONEERS.leibniz.years} · {PIONEERS.leibniz.origin}
                </p>
              </div>
              <p className="text-sm leading-relaxed text-ink-muted">
                {PIONEERS.leibniz.story}
              </p>
              <p className="text-sm leading-relaxed text-ink/90">
                {PIONEERS.leibniz.mechanism}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 pt-2">
            <button
              onClick={() => onNavigate('timeline')}
              className="inline-flex items-center gap-2 text-sm font-medium text-cyan-vec hover:underline"
            >
              Try Pascaline &amp; Stepped Reckoner simulators
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
