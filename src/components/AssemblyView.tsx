import { useState } from 'react';
import { Layers, Minimize2 } from 'lucide-react';
import { CadParams } from '../types/cad';
import { MEDIA_ASSETS } from '../lib/media';

interface AssemblyViewProps {
  params: CadParams;
}

type AssemblyMode = 'leibniz' | 'astrolabe';

export function AssemblyView({ params }: AssemblyViewProps) {
  const [mode, setMode] = useState<AssemblyMode>('leibniz');
  const [explodeFactor, setExplodeFactor] = useState(1);

  const isExploded = explodeFactor > 0.5;
  const toggleExplode = () => setExplodeFactor(isExploded ? 0 : 1);

  const e = explodeFactor;

  return (
    <div className="space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-line pb-6">
        <div className="space-y-2">
          <p className="font-mono text-xs text-copper">
            04. Exploded-to-Assembled Mechanical Blueprint
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
            Precision sub-assembly stacks
          </h1>
          <p className="text-sm text-ink-muted max-w-[65ch]">
            Separate or seat the mechanical drivetrain components along their
            central datum axes with leader lines, callouts, and reference
            exploded renders.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="flex items-center gap-1 p-1 rounded-lg bg-surface border border-line">
            <button
              onClick={() => setMode('leibniz')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'leibniz'
                  ? 'bg-brass text-canvas font-semibold'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              Leibniz Drivetrain
            </button>
            <button
              onClick={() => setMode('astrolabe')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                mode === 'astrolabe'
                  ? 'bg-brass text-canvas font-semibold'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {params.latitude.toFixed(1)}° N Astrolabe
            </button>
          </div>
          <button
            onClick={toggleExplode}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-md border border-cyan-vec text-cyan-vec hover:bg-cyan-vec/10 whitespace-nowrap"
          >
            {isExploded ? (
              <>
                <Minimize2 className="w-3.5 h-3.5" /> Assemble Parts
              </>
            ) : (
              <>
                <Layers className="w-3.5 h-3.5" /> Explode View
              </>
            )}
          </button>
        </div>
      </div>

      {/* Interactive Blueprint Schematic + Controls */}
      <div className="rounded-lg border border-line blueprint-grid-fine overflow-hidden">
        <div className="px-5 py-3 border-b border-line bg-surface/90 flex flex-wrap items-center justify-between gap-4">
          <div className="text-xs font-mono text-ink-muted">
            {mode === 'leibniz'
              ? `Leibniz Stepped Drum Assembly · m=${params.module.toFixed(1)} mm · ${params.teeth}T Counting Gear`
              : `5-Part Planispheric Astrolabe Stack · φ=${params.latitude.toFixed(1)}° N · OD ${params.astrolabeRadius * 2} mm`}
          </div>
          <div className="flex items-center gap-3 text-xs font-mono">
            <span className="text-ink-dim">Separation</span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.02}
              value={explodeFactor}
              onChange={(ev) => setExplodeFactor(Number(ev.target.value))}
              className="cad-slider cad-slider-cyan w-32"
              aria-label="Exploded separation factor"
            />
            <span className="text-cyan-vec w-10 text-right tabular-nums">
              {Math.round(e * 100)}%
            </span>
          </div>
        </div>

        <div className="p-4 sm:p-6 min-h-[380px] flex items-center justify-center">
          {mode === 'leibniz' ? (
            <svg viewBox="0 0 860 360" className="w-full max-w-[860px] h-auto">
              {/* Central Datum Axis */}
              <line
                x1="70"
                y1="175"
                x2="790"
                y2="175"
                stroke="#22d3ee"
                strokeWidth="1.1"
                strokeDasharray="10 5 2 5"
                opacity="0.7"
              />

              {/* Brass Base Housing */}
              <g
                style={{
                  transform: `translateY(${e * 62}px)`,
                  transition: 'transform 220ms cubic-bezier(0.16,1,0.3,1)',
                }}
              >
                <rect
                  x="210"
                  y="218"
                  width="420"
                  height="28"
                  rx="3"
                  fill="rgba(212,175,55,0.14)"
                  stroke="#d4af37"
                  strokeWidth="1.6"
                />
                <rect x="240" y="226" width="80" height="12" rx="2" fill="#060a12" stroke="#d4af37" strokeWidth="1" />
                <rect x="350" y="226" width="120" height="12" rx="2" fill="#060a12" stroke="#d4af37" strokeWidth="1" />
                <rect x="500" y="226" width="90" height="12" rx="2" fill="#060a12" stroke="#d4af37" strokeWidth="1" />
                <text x="420" y="268" textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="IBM Plex Mono" opacity={e > 0.2 ? 1 : 0}>
                  05. Cast Brass Slotted Frame Housing
                </text>
              </g>

              {/* Left End Bracket */}
              <g
                style={{
                  transform: `translateX(${-e * 115}px)`,
                  transition: 'transform 220ms cubic-bezier(0.16,1,0.3,1)',
                }}
              >
                <rect
                  x="245"
                  y="112"
                  width="26"
                  height="112"
                  rx="3"
                  fill="rgba(212,175,55,0.22)"
                  stroke="#d4af37"
                  strokeWidth="1.6"
                />
                <circle cx="258" cy="175" r="14" fill="#060a12" stroke="#22d3ee" strokeWidth="1.3" />
                {e > 0.25 && (
                  <g>
                    <line x1="258" y1="106" x2="258" y2="66" stroke="#22d3ee" strokeWidth="0.9" strokeDasharray="3 2" />
                    <text x="258" y="56" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontFamily="IBM Plex Mono">
                      01. End Bracket
                    </text>
                  </g>
                )}
              </g>

              {/* 9-Stepped Leibniz Drum */}
              <g
                style={{
                  transform: `translateX(${-e * 48}px)`,
                  transition: 'transform 220ms cubic-bezier(0.16,1,0.3,1)',
                }}
              >
                <rect
                  x="284"
                  y="118"
                  width="116"
                  height="114"
                  rx="4"
                  fill="rgba(212,175,55,0.24)"
                  stroke="#d4af37"
                  strokeWidth="1.8"
                />
                {Array.from({ length: 9 }, (_, i) => (
                  <rect
                    key={i}
                    x={288 + (i * 108) / 9}
                    y={122}
                    width={9}
                    height={14 + ((9 - i) / 9) * 86}
                    rx="1"
                    fill="#d4af37"
                    opacity="0.72"
                  />
                ))}
                {e > 0.25 && (
                  <g>
                    <line x1="342" y1="112" x2="342" y2="48" stroke="#22d3ee" strokeWidth="0.9" strokeDasharray="3 2" />
                    <text x="342" y="38" textAnchor="middle" fill="#d4af37" fontSize="11" fontFamily="IBM Plex Mono">
                      02. 9-Stepped Drum (1–9T)
                    </text>
                  </g>
                )}
              </g>

              {/* Sliding Involute Counting Gear */}
              <g
                style={{
                  transform: `translateX(${e * 28}px)`,
                  transition: 'transform 220ms cubic-bezier(0.16,1,0.3,1)',
                }}
              >
                <rect
                  x="412"
                  y="132"
                  width="36"
                  height="86"
                  rx="3"
                  fill="rgba(217,119,66,0.25)"
                  stroke="#d97742"
                  strokeWidth="1.8"
                />
                {Array.from({ length: 7 }, (_, i) => (
                  <line
                    key={i}
                    x1="414"
                    y1={140 + i * 11}
                    x2="446"
                    y2={140 + i * 11}
                    stroke="#d97742"
                    strokeWidth="2.5"
                  />
                ))}
                {e > 0.25 && (
                  <g>
                    <line x1="430" y1="126" x2="430" y2="70" stroke="#22d3ee" strokeWidth="0.9" strokeDasharray="3 2" />
                    <text x="430" y="60" textAnchor="middle" fill="#d97742" fontSize="11" fontFamily="IBM Plex Mono">
                      03. Counting Gear ({params.teeth}T)
                    </text>
                  </g>
                )}
              </g>

              {/* Square Steel Drive Shaft */}
              <g
                style={{
                  transform: `translateX(${e * 86}px)`,
                  transition: 'transform 220ms cubic-bezier(0.16,1,0.3,1)',
                }}
              >
                <rect
                  x="456"
                  y="165"
                  width="126"
                  height="20"
                  fill="rgba(148,163,184,0.25)"
                  stroke="#cbd5e1"
                  strokeWidth="1.4"
                />
                <circle cx="515" cy="175" r="2.6" fill="#060a12" />
                {e > 0.25 && (
                  <g>
                    <line x1="518" y1="158" x2="518" y2="108" stroke="#22d3ee" strokeWidth="0.9" strokeDasharray="3 2" />
                    <text x="518" y="98" textAnchor="middle" fill="#cbd5e1" fontSize="11" fontFamily="IBM Plex Mono">
                      04. Square Steel Shaft
                    </text>
                  </g>
                )}
              </g>

              {/* Brass Crank Handle */}
              <g
                style={{
                  transform: `translateX(${e * 155}px)`,
                  transition: 'transform 220ms cubic-bezier(0.16,1,0.3,1)',
                }}
              >
                <rect x="590" y="156" width="24" height="38" rx="3" fill="rgba(212,175,55,0.28)" stroke="#d4af37" strokeWidth="1.5" />
                <path d="M 602 175 L 620 175 Q 630 175 630 205 L 630 232" fill="none" stroke="#d4af37" strokeWidth="8" strokeLinecap="round" />
                <rect x="618" y="230" width="38" height="16" rx="6" fill="#92400e" stroke="#d97742" strokeWidth="1.3" />
                {e > 0.25 && (
                  <g>
                    <line x1="602" y1="149" x2="602" y2="66" stroke="#22d3ee" strokeWidth="0.9" strokeDasharray="3 2" />
                    <text x="602" y="56" textAnchor="middle" fill="#d4af37" fontSize="11" fontFamily="IBM Plex Mono">
                      06. Crank Handle
                    </text>
                  </g>
                )}
              </g>
            </svg>
          ) : (
            <svg viewBox="0 0 760 400" className="w-full max-w-[760px] h-auto">
              {/* Vertical Pivot Datum Line */}
              <line
                x1="330"
                y1="26"
                x2="330"
                y2="374"
                stroke="#22d3ee"
                strokeWidth="1.2"
                strokeDasharray="8 5 2 5"
                opacity="0.75"
              />

              {/* 1. Mater Base Housing */}
              <g
                style={{
                  transform: `translateY(${e * 96}px)`,
                  transition: 'transform 220ms cubic-bezier(0.16,1,0.3,1)',
                }}
              >
                <ellipse cx="330" cy="212" rx="145" ry="38" fill="rgba(212,175,55,0.16)" stroke="#d4af37" strokeWidth="2" />
                <ellipse cx="330" cy="200" rx="145" ry="38" fill="rgba(14,22,36,0.9)" stroke="#d4af37" strokeWidth="1.6" />
                <ellipse cx="330" cy="200" rx="126" ry="31" fill="none" stroke="#22d3ee" strokeWidth="0.9" />
                <ellipse cx="330" cy="200" rx="10" ry="3" fill="#060a12" stroke="#d4af37" />
                <line x1="478" y1="204" x2="540" y2="204" stroke="#22d3ee" strokeWidth="0.9" strokeDasharray="3 2" />
                <text x="548" y="208" fill="#d4af37" fontSize="11.5" fontFamily="IBM Plex Mono">
                  01. Mater Housing &amp; Throne
                </text>
              </g>

              {/* 2. Tympan Latitude Plate */}
              <g
                style={{
                  transform: `translateY(${e * 42}px)`,
                  transition: 'transform 220ms cubic-bezier(0.16,1,0.3,1)',
                }}
              >
                <ellipse cx="330" cy="196" rx="122" ry="30" fill="rgba(34,211,238,0.08)" stroke="#22d3ee" strokeWidth="1.4" />
                <ellipse cx="330" cy="196" rx="84" ry="20" fill="none" stroke="#22d3ee" strokeWidth="0.8" strokeDasharray="3 2" />
                <ellipse cx="330" cy="196" rx="46" ry="11" fill="none" stroke="#d4af37" strokeWidth="0.7" />
                <ellipse cx="330" cy="196" rx="9" ry="2.8" fill="#060a12" stroke="#22d3ee" />
                {e > 0.15 && (
                  <>
                    <line x1="455" y1="196" x2="540" y2="196" stroke="#22d3ee" strokeWidth="0.9" strokeDasharray="3 2" />
                    <text x="548" y="200" fill="#22d3ee" fontSize="11.5" fontFamily="IBM Plex Mono">
                      02. Tympan ({params.latitude.toFixed(1)}° N Plate)
                    </text>
                  </>
                )}
              </g>

              {/* 3. Openwork Rete */}
              <g
                style={{
                  transform: `translateY(${-e * 18}px)`,
                  transition: 'transform 220ms cubic-bezier(0.16,1,0.3,1)',
                }}
              >
                <ellipse cx="330" cy="190" rx="116" ry="28" fill="none" stroke="#d4af37" strokeWidth="2.8" />
                <ellipse cx="348" cy="187" rx="72" ry="17" fill="none" stroke="#e6c866" strokeWidth="2" />
                <line x1="214" y1="190" x2="446" y2="190" stroke="#d4af37" strokeWidth="1.4" />
                <line x1="330" y1="162" x2="330" y2="218" stroke="#d4af37" strokeWidth="1.4" />
                <ellipse cx="330" cy="190" rx="9" ry="2.8" fill="#060a12" stroke="#d4af37" />
                {e > 0.15 && (
                  <>
                    <line x1="450" y1="190" x2="540" y2="190" stroke="#22d3ee" strokeWidth="0.9" strokeDasharray="3 2" />
                    <text x="548" y="194" fill="#e6c866" fontSize="11.5" fontFamily="IBM Plex Mono">
                      03. Openwork Rete &amp; Ecliptic
                    </text>
                  </>
                )}
              </g>

              {/* 4. Alidade Sighting Rule */}
              <g
                style={{
                  transform: `translateY(${-e * 78}px)`,
                  transition: 'transform 220ms cubic-bezier(0.16,1,0.3,1)',
                }}
              >
                <rect x="194" y="182" width="272" height="10" rx="2" fill="rgba(217,119,66,0.28)" stroke="#d97742" strokeWidth="1.5" />
                <rect x="218" y="156" width="9" height="26" rx="1" fill="rgba(217,119,66,0.4)" stroke="#d97742" strokeWidth="1.2" />
                <rect x="433" y="156" width="9" height="26" rx="1" fill="rgba(217,119,66,0.4)" stroke="#d97742" strokeWidth="1.2" />
                {e > 0.15 && (
                  <>
                    <line x1="468" y1="186" x2="540" y2="186" stroke="#22d3ee" strokeWidth="0.9" strokeDasharray="3 2" />
                    <text x="548" y="190" fill="#d97742" fontSize="11.5" fontFamily="IBM Plex Mono">
                      04. Alidade Sighting Rule
                    </text>
                  </>
                )}
              </g>

              {/* 5. Axis Pin & Faras Wedge */}
              <g
                style={{
                  transform: `translateY(${-e * 136}px)`,
                  transition: 'transform 220ms cubic-bezier(0.16,1,0.3,1)',
                }}
              >
                <rect x="325" y="168" width="10" height="32" rx="2" fill="#e6c866" stroke="#d4af37" strokeWidth="1.2" />
                <polygon points="312,168 348,168 338,158 322,158" fill="#d4af37" stroke="#f1f5f9" strokeWidth="0.7" />
                {e > 0.15 && (
                  <>
                    <line x1="352" y1="166" x2="540" y2="166" stroke="#22d3ee" strokeWidth="0.9" strokeDasharray="3 2" />
                    <text x="548" y="170" fill="#f1f5f9" fontSize="11.5" fontFamily="IBM Plex Mono">
                      05. Axis Pin &amp; Faras Wedge
                    </text>
                  </>
                )}
              </g>
            </svg>
          )}
        </div>
      </div>

      {/* Photorealistic Exploded Renders & Motion Showcase */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-lg overflow-hidden border border-line bg-surface flex flex-col">
          <img
            src={MEDIA_ASSETS.leibnizExplodedImage}
            alt="Exploded 3D render of the Leibniz stepped drum, involute counting gear, square steel drive shaft, pins, brass bracket, and crank handle"
            referrerPolicy="no-referrer"
            className="w-full h-72 object-cover"
          />
          <div className="p-5 space-y-1.5 border-t border-line">
            <p className="font-mono text-xs text-brass">
              Leibniz Drivetrain Reference Render
            </p>
            <h2 className="text-lg font-semibold text-ink">
              Stepped Drum &amp; Square Drive Shaft
            </h2>
            <p className="text-sm text-ink-muted">
              Shows bearing seat, graduated stepped drum, mating involute
              counting gear, retention cross-pins, and brass end frame.
            </p>
          </div>
        </div>

        <div className="rounded-lg overflow-hidden border border-line bg-surface flex flex-col">
          <img
            src={MEDIA_ASSETS.astrolabeExplodedImage}
            alt="Exploded 3D render of the 20.5 degree North brass astrolabe showing Mater, Tympan, openwork Rete, Alidade sighting rule, and Faras horse locking pin"
            referrerPolicy="no-referrer"
            className="w-full h-72 object-cover object-center"
          />
          <div className="p-5 space-y-1.5 border-t border-line">
            <p className="font-mono text-xs text-cyan-vec">
              20.5° N Astrolabe Reference Render
            </p>
            <h2 className="text-lg font-semibold text-ink">
              Five-Part Modular Brass Stack
            </h2>
            <p className="text-sm text-ink-muted">
              Mater basin, engraved Tympan latitude plate, openwork Rete,
              alidade rule with pinhole vanes, and Faras horse wedge pin.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}
