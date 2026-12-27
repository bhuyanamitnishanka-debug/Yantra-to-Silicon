import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Cpu,
  RotateCcw,
  Zap,
} from 'lucide-react';
import { MEDIA_ASSETS } from '../lib/media';
import { PIONEERS } from '../data/foundryData';

type EraId = 'ancient' | 'mechanical' | 'relays' | 'silicon';

const SEVEN_SEG_MAP: Record<string, number[]> = {
  '0': [1, 1, 1, 1, 1, 1, 0],
  '1': [0, 1, 1, 0, 0, 0, 0],
  '2': [1, 1, 0, 1, 1, 0, 1],
  '3': [1, 1, 1, 1, 0, 0, 1],
  '4': [0, 1, 1, 0, 0, 1, 1],
  '5': [1, 0, 1, 1, 0, 1, 1],
  '6': [1, 0, 1, 1, 1, 1, 1],
  '7': [1, 1, 1, 0, 0, 0, 0],
  '8': [1, 1, 1, 1, 1, 1, 1],
  '9': [1, 1, 1, 1, 0, 1, 1],
  '-': [0, 0, 0, 0, 0, 0, 1],
  'E': [1, 0, 0, 1, 1, 1, 1],
  ' ': [0, 0, 0, 0, 0, 0, 0],
};

function SevenSegDigit({ char }: { char: string }) {
  const s = SEVEN_SEG_MAP[char] ?? SEVEN_SEG_MAP[' '];
  const on = '#22d3ee';
  const off = '#132033';
  return (
    <svg viewBox="0 0 36 60" className="w-7 h-12 shrink-0" aria-label={char}>
      <polygon points="6,4 30,4 26,8 10,8" fill={s[0] ? on : off} />
      <polygon points="31,6 31,28 27,24 27,10" fill={s[1] ? on : off} />
      <polygon points="31,32 31,54 27,50 27,36" fill={s[2] ? on : off} />
      <polygon points="6,56 30,56 26,52 10,52" fill={s[3] ? on : off} />
      <polygon points="5,32 5,54 9,50 9,36" fill={s[4] ? on : off} />
      <polygon points="5,6 5,28 9,24 9,10" fill={s[5] ? on : off} />
      <polygon points="7,30 10,27 26,27 29,30 26,33 10,33" fill={s[6] ? on : off} />
    </svg>
  );
}

export function TimelineView() {
  const [era, setEra] = useState<EraId>('ancient');

  // --- Pingala Chandas Shastra State ---
  const [syllables, setSyllables] = useState<number[]>([1, 0, 1, 0, 1, 1]);
  const [meruRow, setMeruRow] = useState(5);

  const pingalaDecimal = useMemo(() => {
    return syllables.reduce(
      (acc, bit, idx) => acc + bit * Math.pow(2, syllables.length - 1 - idx),
      0
    );
  }, [syllables]);

  const meruTriangle = useMemo(() => {
    const rows: number[][] = [];
    for (let n = 0; n <= 7; n++) {
      const row = [1];
      for (let k = 1; k < n; k++) {
        row.push(rows[n - 1][k - 1] + rows[n - 1][k]);
      }
      if (n > 0) row.push(1);
      rows.push(row);
    }
    return rows;
  }, []);

  // --- Vedic Urdhva-Tiryagbhyam State ---
  const [vedicA, setVedicA] = useState(23);
  const [vedicB, setVedicB] = useState(41);
  const [vedicStep, setVedicStep] = useState(3);

  const aT = Math.floor(vedicA / 10);
  const aO = vedicA % 10;
  const bT = Math.floor(vedicB / 10);
  const bO = vedicB % 10;
  const vUnits = aO * bO;
  const vCross = aT * bO + aO * bT;
  const vTens = aT * bT;
  const vCarry1 = Math.floor(vUnits / 10);
  const vDigit0 = vUnits % 10;
  const vMidTotal = vCross + vCarry1;
  const vCarry2 = Math.floor(vMidTotal / 10);
  const vDigit1 = vMidTotal % 10;
  const vHigh = vTens + vCarry2;

  // --- Mechanical Era State ---
  const [abacusRods, setAbacusRods] = useState<Array<{ heaven: number; earth: number }>>([
    { heaven: 0, earth: 0 },
    { heaven: 0, earth: 2 },
    { heaven: 1, earth: 0 },
    { heaven: 0, earth: 4 },
    { heaven: 1, earth: 3 },
  ]);
  const abacusTotal = abacusRods.reduce(
    (acc, rod, idx) =>
      acc + (rod.heaven * 5 + rod.earth) * Math.pow(10, abacusRods.length - 1 - idx),
    0
  );

  // Pascaline 5-wheel accumulator
  const [pascalVal, setPascalVal] = useState(1998);
  const [lastCarry, setLastCarry] = useState(false);

  const addToPascal = (delta: number) => {
    const prev = pascalVal;
    const next = (prev + delta + 100000) % 100000;
    const prevDigits = String(prev).padStart(5, '0');
    const nextDigits = String(next).padStart(5, '0');
    let carried = false;
    for (let i = 4; i > 0; i--) {
      if (delta > 0 && Number(nextDigits[i]) < Number(prevDigits[i])) carried = true;
      if (delta < 0 && Number(nextDigits[i]) > Number(prevDigits[i])) carried = true;
    }
    setPascalVal(next);
    setLastCarry(carried);
  };

  // Leibniz Stepped Reckoner
  const [drumSetting, setDrumSetting] = useState(7);
  const [drumAccumulator, setDrumAccumulator] = useState(0);
  const [crankTurns, setCrankTurns] = useState(0);

  // Arithmometer
  const [arithInput, setArithInput] = useState(125);
  const [arithShift, setArithShift] = useState(1);
  const [arithResult, setArithResult] = useState(0);
  const [arithCounter, setArithCounter] = useState(0);

  // --- Relay vs SSR State ---
  const [relayEnergized, setRelayEnergized] = useState(false);

  // --- 1967 Jack Kilby TI IC Calculator State ---
  const [calcDisplay, setCalcDisplay] = useState('0');
  const [calcPrev, setCalcPrev] = useState<number | null>(null);
  const [calcOp, setCalcOp] = useState<string | null>(null);
  const [calcResetNext, setCalcResetNext] = useState(false);

  const pressDigit = (d: string) => {
    if (calcResetNext || calcDisplay === '0') {
      setCalcDisplay(d);
      setCalcResetNext(false);
    } else if (calcDisplay.length < 6) {
      setCalcDisplay(calcDisplay + d);
    }
  };

  const evaluateCalc = (a: number, b: number, op: string): string => {
    let r = b;
    if (op === '+') r = a + b;
    if (op === '-') r = a - b;
    if (op === '×') r = a * b;
    if (op === '÷') return b === 0 ? 'E' : String(Math.round(a / b));
    return String(Math.max(-99999, Math.min(999999, Math.round(r))));
  };

  const pressOp = (op: string) => {
    const cur = Number(calcDisplay);
    if (calcPrev !== null && calcOp && !calcResetNext) {
      const res = evaluateCalc(calcPrev, cur, calcOp);
      setCalcDisplay(res);
      setCalcPrev(res === 'E' ? null : Number(res));
    } else {
      setCalcPrev(cur);
    }
    setCalcOp(op);
    setCalcResetNext(true);
  };

  const pressEquals = () => {
    if (calcPrev === null || !calcOp) return;
    const res = evaluateCalc(calcPrev, Number(calcDisplay), calcOp);
    setCalcDisplay(res);
    setCalcPrev(null);
    setCalcOp(null);
    setCalcResetNext(true);
  };

  const pressClear = () => {
    setCalcDisplay('0');
    setCalcPrev(null);
    setCalcOp(null);
    setCalcResetNext(false);
  };

  const calcNumeric = Number.isFinite(Number(calcDisplay))
    ? Math.abs(parseInt(calcDisplay, 10) || 0)
    : 0;
  const calcBinary8 = (calcNumeric & 0xff).toString(2).padStart(8, '0');
  const displayChars = calcDisplay.slice(0, 6).padStart(6, ' ');
  const activeDigitNum = Math.abs(parseInt(calcDisplay.slice(-1), 10) || 0);
  const bcdBits = activeDigitNum.toString(2).padStart(4, '0');

  const eras: Array<{ id: EraId; label: string; span: string }> = [
    { id: 'ancient', label: 'Ancient Indian', span: '200 BCE–800 CE' },
    { id: 'mechanical', label: 'Mechanical Era', span: '1642–1820' },
    { id: 'relays', label: 'Relay vs. SSR', span: '1930s–1960s' },
    { id: 'silicon', label: '1967 TI IC Logic', span: '1967' },
  ];

  return (
    <div className="space-y-10 pb-20">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 border-b border-line pb-6">
        <div className="space-y-2">
          <p className="font-mono text-xs text-cyan-vec">
            01. Historical Computation Timeline &amp; Live Simulators
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-ink">
            Four eras of computational logic
          </h1>
          <p className="text-sm text-ink-muted max-w-[65ch]">
            Switch across eras to operate Pingala binary prosody, Vedic crosswise
            multiplication, Pascal’s sautoir carry gear, Leibniz’s stepped drum,
            electromagnetic vs. solid-state relays, and a 1967 7-segment IC
            calculator.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 rounded-lg bg-surface border border-line overflow-x-auto no-scrollbar shrink-0">
          {eras.map((item) => (
            <button
              key={item.id}
              onClick={() => setEra(item.id)}
              className={`px-3.5 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                era === item.id
                  ? 'bg-brass text-canvas font-semibold'
                  : 'text-ink-muted hover:text-ink'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {/* ================== ANCIENT INDIAN FOUNDATIONS ================== */}
      {era === 'ancient' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Pingala Laghu-Guru & Meru Prastara */}
          <section className="lg:col-span-7 p-6 rounded-lg bg-surface border border-line space-y-6">
            <div className="space-y-1.5">
              <p className="font-mono text-xs text-brass">
                Pingala’s Chandas Shastra · ~200 BCE
              </p>
              <h2 className="text-xl font-semibold text-ink">
                Laghu–Guru Binary Converter &amp; Meru Prastara
              </h2>
              <p className="text-sm text-ink-muted">
                Toggle poetic syllables between Laghu (short, light = 0) and Guru
                (long, heavy = 1) to inspect binary positional weight and
                combinatorial counts.
              </p>
            </div>

            <div className="grid grid-cols-6 gap-2.5">
              {syllables.map((bit, idx) => (
                <button
                  key={idx}
                  onClick={() =>
                    setSyllables((prev) =>
                      prev.map((v, i) => (i === idx ? (v ? 0 : 1) : v))
                    )
                  }
                  className={`py-4 px-2 rounded-md border text-center transition-colors ${
                    bit === 1
                      ? 'bg-brass/15 border-brass text-brass'
                      : 'bg-canvas border-line text-ink-muted hover:border-cyan-vec'
                  }`}
                >
                  <div className="font-display text-2xl leading-none">
                    {bit === 1 ? 'S' : '|'}
                  </div>
                  <div className="text-[11px] font-mono mt-2">
                    {bit === 1 ? 'Guru (1)' : 'Laghu (0)'}
                  </div>
                  <div className="text-[10px] font-mono text-ink-dim mt-0.5 tabular-nums">
                    2^{syllables.length - 1 - idx}
                  </div>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-4 border-y border-line py-4 font-mono tabular-nums">
              <div>
                <p className="text-[11px] text-ink-dim">Binary Pattern</p>
                <p className="text-lg font-semibold text-cyan-vec">
                  {syllables.join('')}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-dim">Decimal Value</p>
                <p className="text-lg font-semibold text-brass">
                  {pingalaDecimal}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-ink-dim">Prastara Index (1-based)</p>
                <p className="text-lg font-semibold text-ink">
                  {pingalaDecimal + 1} / {Math.pow(2, syllables.length)}
                </p>
              </div>
            </div>

            {/* Meru Prastara (Pascal's Triangle) */}
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-sm font-semibold text-ink">
                  Meru Prastara (Mountain of Jewels)
                </h3>
                <div className="flex items-center gap-3 text-xs font-mono">
                  <span className="text-ink-dim">Row n = {meruRow}</span>
                  <input
                    type="range"
                    min={0}
                    max={7}
                    value={meruRow}
                    onChange={(e) => setMeruRow(Number(e.target.value))}
                    className="cad-slider w-24"
                    aria-label="Highlight Meru Prastara row"
                  />
                </div>
              </div>
              <div className="p-4 rounded-md bg-canvas border border-line space-y-1.5 overflow-x-auto">
                {meruTriangle.map((row, rIdx) => (
                  <div
                    key={rIdx}
                    onClick={() => setMeruRow(rIdx)}
                    className={`flex items-center justify-center gap-2 py-0.5 rounded cursor-pointer font-mono text-xs tabular-nums transition-colors ${
                      rIdx === meruRow
                        ? 'bg-brass/15 text-brass font-semibold'
                        : 'text-ink-muted hover:text-ink'
                    }`}
                  >
                    <span className="w-6 text-right text-ink-dim text-[10px]">
                      {rIdx}
                    </span>
                    <div className="flex items-center gap-2 flex-1 justify-center">
                      {row.map((val, cIdx) => (
                        <span key={cIdx} className="min-w-[24px] text-center">
                          {val}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
              <p className="text-xs text-ink-muted font-mono tabular-nums">
                Row {meruRow} sums to 2^{meruRow} = {Math.pow(2, meruRow)} total
                unique meter patterns.
              </p>
            </div>
          </section>

          {/* Vedic Urdhva-Tiryagbhyam */}
          <section className="lg:col-span-5 p-6 rounded-lg bg-surface border border-line space-y-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="space-y-1.5">
                <p className="font-mono text-xs text-cyan-vec">
                  Vedic Sutra · Urdhva-Tiryagbhyam
                </p>
                <h2 className="text-xl font-semibold text-ink">
                  Vertical &amp; Crosswise Multiplication
                </h2>
                <p className="text-sm text-ink-muted">
                  Decomposes two-digit multiplication into three parallel partial
                  products—identical to systolic array DSP pipelines in modern
                  silicon.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <label className="space-y-1.5 text-xs font-mono text-ink-muted">
                  Multiplicand (10–99)
                  <input
                    type="number"
                    min={10}
                    max={99}
                    value={vedicA}
                    onChange={(e) =>
                      setVedicA(
                        Math.max(10, Math.min(99, Number(e.target.value) || 10))
                      )
                    }
                    className="w-full px-3 py-2 rounded-md bg-canvas border border-line text-ink font-mono tabular-nums"
                  />
                </label>
                <label className="space-y-1.5 text-xs font-mono text-ink-muted">
                  Multiplier (10–99)
                  <input
                    type="number"
                    min={10}
                    max={99}
                    value={vedicB}
                    onChange={(e) =>
                      setVedicB(
                        Math.max(10, Math.min(99, Number(e.target.value) || 10))
                      )
                    }
                    className="w-full px-3 py-2 rounded-md bg-canvas border border-line text-ink font-mono tabular-nums"
                  />
                </label>
              </div>

              {/* SVG Crosswise Diagram */}
              <div className="p-4 rounded-md bg-canvas border border-line">
                <svg viewBox="0 0 280 155" className="w-full h-40">
                  <text x="80" y="34" textAnchor="middle" fill="#f1f5f9" fontSize="26" fontFamily="IBM Plex Mono">
                    {aT}
                  </text>
                  <text x="200" y="34" textAnchor="middle" fill="#f1f5f9" fontSize="26" fontFamily="IBM Plex Mono">
                    {aO}
                  </text>
                  <text x="80" y="128" textAnchor="middle" fill="#f1f5f9" fontSize="26" fontFamily="IBM Plex Mono">
                    {bT}
                  </text>
                  <text x="200" y="128" textAnchor="middle" fill="#f1f5f9" fontSize="26" fontFamily="IBM Plex Mono">
                    {bO}
                  </text>

                  {/* Step 1: Right vertical */}
                  <line
                    x1="200"
                    y1="44"
                    x2="200"
                    y2="100"
                    stroke={vedicStep >= 1 ? '#22d3ee' : '#1e2d45'}
                    strokeWidth={vedicStep === 1 ? '3.5' : '2'}
                  />
                  {/* Step 2: Crosswise */}
                  <line
                    x1="90"
                    y1="44"
                    x2="190"
                    y2="100"
                    stroke={vedicStep >= 2 ? '#d4af37' : '#1e2d45'}
                    strokeWidth={vedicStep === 2 ? '3.5' : '2'}
                    strokeDasharray="5 3"
                  />
                  <line
                    x1="190"
                    y1="44"
                    x2="90"
                    y2="100"
                    stroke={vedicStep >= 2 ? '#d4af37' : '#1e2d45'}
                    strokeWidth={vedicStep === 2 ? '3.5' : '2'}
                    strokeDasharray="5 3"
                  />
                  {/* Step 3: Left vertical */}
                  <line
                    x1="80"
                    y1="44"
                    x2="80"
                    y2="100"
                    stroke={vedicStep >= 3 ? '#d97742' : '#1e2d45'}
                    strokeWidth={vedicStep === 3 ? '3.5' : '2'}
                  />
                  <text x="140" y="149" textAnchor="middle" fill="#64748b" fontSize="11" fontFamily="IBM Plex Mono">
                    {vedicA} × {vedicB} = {vedicA * vedicB}
                  </text>
                </svg>
              </div>

              <div className="space-y-2.5 text-xs font-mono tabular-nums">
                <div
                  className={`p-3 rounded border transition-colors ${
                    vedicStep >= 1
                      ? 'border-cyan-vec/50 bg-cyan-vec/5 text-ink'
                      : 'border-line text-ink-dim'
                  }`}
                >
                  Step 1 (Units): {aO} × {bO} = {vUnits} → write{' '}
                  <strong className="text-cyan-vec">{vDigit0}</strong>, carry{' '}
                  {vCarry1}
                </div>
                <div
                  className={`p-3 rounded border transition-colors ${
                    vedicStep >= 2
                      ? 'border-brass/50 bg-brass/5 text-ink'
                      : 'border-line text-ink-dim'
                  }`}
                >
                  Step 2 (Crosswise): ({aT}×{bO}) + ({aO}×{bT}) = {vCross} +
                  carry {vCarry1} = {vMidTotal} → write{' '}
                  <strong className="text-brass">{vDigit1}</strong>, carry{' '}
                  {vCarry2}
                </div>
                <div
                  className={`p-3 rounded border transition-colors ${
                    vedicStep >= 3
                      ? 'border-copper/50 bg-copper/5 text-ink'
                      : 'border-line text-ink-dim'
                  }`}
                >
                  Step 3 (Hundreds): {aT} × {bT} = {vTens} + carry {vCarry2} ={' '}
                  <strong className="text-copper">{vHigh}</strong>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between pt-4 border-t border-line">
              <div className="flex items-center gap-2">
                {[1, 2, 3].map((s) => (
                  <button
                    key={s}
                    onClick={() => setVedicStep(s)}
                    className={`px-3 py-1.5 text-xs font-mono rounded ${
                      vedicStep === s
                        ? 'bg-cyan-vec text-canvas font-semibold'
                        : 'bg-canvas border border-line text-ink-muted hover:text-ink'
                    }`}
                  >
                    Step {s}
                  </button>
                ))}
              </div>
              <div className="font-mono text-lg font-semibold text-brass tabular-nums">
                = {vedicA * vedicB}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ================== MECHANICAL ERA ================== */}
      {era === 'mechanical' && (
        <div className="space-y-8">
          {/* Row 1: Abacus + Arithmometer */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Abacus */}
            <section className="p-6 rounded-lg bg-surface border border-line space-y-5">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="font-mono text-xs text-brass">
                    Manual Place-Value Frame
                  </p>
                  <h2 className="text-lg font-semibold text-ink">
                    Interactive Soroban Abacus
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-2xl font-semibold text-cyan-vec tabular-nums">
                    {abacusTotal.toLocaleString()}
                  </span>
                  <button
                    onClick={() =>
                      setAbacusRods(
                        Array.from({ length: 5 }, () => ({ heaven: 0, earth: 0 }))
                      )
                    }
                    className="p-1.5 rounded border border-line text-ink-muted hover:text-ink"
                    aria-label="Reset abacus"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-5 gap-3 p-4 rounded-md bg-canvas border border-line">
                {abacusRods.map((rod, idx) => (
                  <div key={idx} className="flex flex-col items-center gap-2">
                    <button
                      onClick={() =>
                        setAbacusRods((prev) =>
                          prev.map((r, i) =>
                            i === idx ? { ...r, heaven: r.heaven ? 0 : 1 } : r
                          )
                        )
                      }
                      className={`w-11 h-6 rounded-full border transition-transform ${
                        rod.heaven
                          ? 'bg-brass border-brass translate-y-2'
                          : 'bg-surface-elevated border-line-strong'
                      }`}
                      title="Toggle heaven bead (5)"
                    />
                    <div className="w-full h-0.5 bg-brass/70 my-1.5" />
                    <div className="flex flex-col gap-1.5">
                      {[1, 2, 3, 4].map((beadNum) => {
                        const active = beadNum <= rod.earth;
                        return (
                          <button
                            key={beadNum}
                            onClick={() =>
                              setAbacusRods((prev) =>
                                prev.map((r, i) =>
                                  i === idx
                                    ? {
                                        ...r,
                                        earth: active ? beadNum - 1 : beadNum,
                                      }
                                    : r
                                )
                              )
                            }
                            className={`w-11 h-5 rounded-full border transition-transform ${
                              active
                                ? 'bg-copper border-copper -translate-y-1'
                                : 'bg-surface-elevated border-line-strong translate-y-0.5'
                            }`}
                            title={`Set earth beads to ${beadNum}`}
                          />
                        );
                      })}
                    </div>
                    <span className="font-mono text-xs text-ink-dim mt-1 tabular-nums">
                      {rod.heaven * 5 + rod.earth}
                    </span>
                  </div>
                ))}
              </div>
            </section>

            {/* Thomas de Colmar Arithmometer */}
            <section className="p-6 rounded-lg bg-surface border border-line space-y-5 flex flex-col justify-between">
              <div className="space-y-2">
                <p className="font-mono text-xs text-brass">
                  Thomas de Colmar · 1820
                </p>
                <h2 className="text-lg font-semibold text-ink">
                  Arithmometer Accumulator &amp; Shift Carriage
                </h2>
                <p className="text-sm text-ink-muted">
                  First commercially successful mechanical calculator combining
                  Leibniz stepped drums with a shifting decimal carriage.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4 font-mono tabular-nums">
                <div className="p-3.5 rounded bg-canvas border border-line">
                  <p className="text-[11px] text-ink-dim">Accumulator Result</p>
                  <p className="text-2xl font-semibold text-brass">
                    {arithResult.toLocaleString()}
                  </p>
                </div>
                <div className="p-3.5 rounded bg-canvas border border-line">
                  <p className="text-[11px] text-ink-dim">Revolution Counter</p>
                  <p className="text-2xl font-semibold text-cyan-vec">
                    {arithCounter}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs font-mono">
                <label className="space-y-1 text-ink-muted">
                  Setting Lever (1–999)
                  <input
                    type="number"
                    min={1}
                    max={999}
                    value={arithInput}
                    onChange={(e) =>
                      setArithInput(
                        Math.max(1, Math.min(999, Number(e.target.value) || 1))
                      )
                    }
                    className="w-full px-3 py-1.5 rounded bg-canvas border border-line text-ink tabular-nums"
                  />
                </label>
                <div className="space-y-1 text-ink-muted">
                  Carriage Multiplier
                  <div className="grid grid-cols-3 gap-1">
                    {[1, 10, 100].map((m) => (
                      <button
                        key={m}
                        onClick={() => setArithShift(m)}
                        className={`py-1.5 rounded border text-xs ${
                          arithShift === m
                            ? 'bg-cyan-vec text-canvas border-cyan-vec font-semibold'
                            : 'bg-canvas border-line text-ink-muted'
                        }`}
                      >
                        ×{m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={() => {
                    setArithResult((r) => r + arithInput * arithShift);
                    setArithCounter((c) => c + arithShift);
                  }}
                  className="flex-1 py-2 px-3 rounded bg-brass text-canvas text-xs font-semibold hover:bg-brass-soft"
                >
                  Add (+{arithInput * arithShift})
                </button>
                <button
                  onClick={() => {
                    setArithResult((r) => r - arithInput * arithShift);
                    setArithCounter((c) => c - arithShift);
                  }}
                  className="flex-1 py-2 px-3 rounded bg-canvas border border-line-strong text-ink text-xs font-medium hover:border-copper"
                >
                  Sub (−{arithInput * arithShift})
                </button>
                <button
                  onClick={() => {
                    setArithResult(0);
                    setArithCounter(0);
                  }}
                  className="py-2 px-3 rounded bg-canvas border border-line text-ink-muted text-xs hover:text-ink"
                >
                  Clear
                </button>
              </div>
            </section>
          </div>

          {/* Row 2: Pascaline with uploaded video */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 rounded-lg bg-surface border border-line">
            <div className="lg:col-span-6 space-y-5 flex flex-col justify-between">
              <div className="space-y-2">
                <p className="font-mono text-xs text-brass">
                  Blaise Pascal · 1642 · {PIONEERS.pascal.breakthrough}
                </p>
                <h2 className="font-display text-2xl font-medium text-ink">
                  Pascaline Carry-Gear Simulator
                </h2>
                <p className="text-sm text-ink-muted leading-relaxed">
                  {PIONEERS.pascal.mechanism}
                </p>
              </div>

              <div className="p-5 rounded-md bg-canvas border border-line space-y-4">
                <div className="flex items-center justify-center gap-3">
                  {String(pascalVal)
                    .padStart(5, '0')
                    .split('')
                    .map((digit, idx) => (
                      <div
                        key={idx}
                        className="w-14 h-16 rounded border border-brass/60 bg-surface-elevated flex flex-col items-center justify-center"
                      >
                        <span className="font-mono text-3xl font-semibold text-brass tabular-nums">
                          {digit}
                        </span>
                        <span className="text-[9px] font-mono text-ink-dim">
                          10^{4 - idx}
                        </span>
                      </div>
                    ))}
                </div>
                <div className="text-center font-mono text-xs">
                  {lastCarry ? (
                    <span className="text-cyan-vec">
                      ▲ Sautoir pawl engaged — carry rippled left
                    </span>
                  ) : (
                    <span className="text-ink-dim">
                      Turn the units dial past 9 to trigger gravity carry
                    </span>
                  )}
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <button
                    onClick={() => addToPascal(1)}
                    className="px-4 py-2 text-xs font-semibold rounded bg-brass text-canvas hover:bg-brass-soft"
                  >
                    Dial +1
                  </button>
                  <button
                    onClick={() => addToPascal(2)}
                    className="px-4 py-2 text-xs font-medium rounded border border-cyan-vec/60 text-cyan-vec hover:bg-cyan-vec/10"
                  >
                    Roll Over (+2)
                  </button>
                  <button
                    onClick={() => addToPascal(10)}
                    className="px-4 py-2 text-xs font-medium rounded border border-line-strong text-ink hover:border-brass"
                  >
                    Tens +10
                  </button>
                  <button
                    onClick={() => {
                      setPascalVal(1998);
                      setLastCarry(false);
                    }}
                    className="px-3 py-2 text-xs text-ink-muted hover:text-ink"
                  >
                    Reset
                  </button>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6 rounded-md overflow-hidden border border-line bg-canvas min-h-[260px]">
              <video
                src={MEDIA_ASSETS.pascalVideo}
                controls
                loop
                muted
                playsInline
                className="w-full h-full object-cover"
              />
            </div>
          </section>

          {/* Row 3: Leibniz Stepped Reckoner with uploaded video */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 rounded-lg bg-surface border border-line">
            <div className="lg:col-span-6 rounded-md overflow-hidden border border-line bg-canvas min-h-[260px] order-2 lg:order-1">
              <video
                src={MEDIA_ASSETS.leibnizVideo}
                controls
                loop
                muted
                playsInline
                className="w-full h-full object-cover"
              />
            </div>

            <div className="lg:col-span-6 space-y-5 order-1 lg:order-2 flex flex-col justify-between">
              <div className="space-y-2">
                <p className="font-mono text-xs text-cyan-vec">
                  Gottfried Wilhelm Leibniz · 1673 · Staffelwalze
                </p>
                <h2 className="font-display text-2xl font-medium text-ink">
                  Stepped Drum 0–9 Engagement Simulator
                </h2>
                <p className="text-sm text-ink-muted leading-relaxed">
                  {PIONEERS.leibniz.mechanism}
                </p>
              </div>

              <div className="p-5 rounded-md bg-canvas border border-line space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="text-ink-muted">
                      Sliding Gear Position (Teeth Engaged)
                    </span>
                    <span className="text-brass font-semibold tabular-nums">
                      {drumSetting} / 9 teeth
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={9}
                    value={drumSetting}
                    onChange={(e) => setDrumSetting(Number(e.target.value))}
                    className="cad-slider"
                    aria-label="Stepped drum tooth engagement"
                  />
                  {/* Visual graduated 9-tooth drum bars */}
                  <div className="grid grid-cols-9 gap-1 pt-2">
                    {Array.from({ length: 9 }, (_, i) => {
                      const toothIndex = i + 1;
                      const engaged = toothIndex <= drumSetting;
                      return (
                        <div key={toothIndex} className="flex flex-col items-center gap-1">
                          <div className="h-12 w-full flex items-end">
                            <div
                              style={{ height: `${(toothIndex / 9) * 100}%` }}
                              className={`w-full rounded-t-sm transition-colors ${
                                engaged ? 'bg-brass' : 'bg-line'
                              }`}
                            />
                          </div>
                          <span className="text-[10px] font-mono text-ink-dim tabular-nums">
                            {toothIndex}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-3 border-t border-line font-mono tabular-nums">
                  <div>
                    <p className="text-[11px] text-ink-dim">Total Product</p>
                    <p className="text-2xl font-semibold text-brass">
                      {drumAccumulator}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-ink-dim">Crank Turns</p>
                    <p className="text-2xl font-semibold text-cyan-vec">
                      {crankTurns}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      setDrumAccumulator((a) => a + drumSetting);
                      setCrankTurns((t) => t + 1);
                    }}
                    className="flex-1 py-2 px-4 rounded bg-brass text-canvas text-xs font-semibold hover:bg-brass-soft"
                  >
                    Turn Crank (+{drumSetting})
                  </button>
                  <button
                    onClick={() => {
                      setDrumAccumulator(0);
                      setCrankTurns(0);
                    }}
                    className="py-2 px-4 rounded border border-line text-ink-muted text-xs hover:text-ink"
                  >
                    Reset
                  </button>
                </div>
              </div>
            </div>
          </section>

          {/* Row 4: Cutaway Comparison Video */}
          <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 p-6 rounded-lg bg-surface border border-line items-center">
            <div className="lg:col-span-5 space-y-3">
              <p className="font-mono text-xs text-copper">
                Architectural Cutaway Comparison
              </p>
              <h3 className="font-display text-2xl font-medium text-ink">
                Pascaline vs. Stepped Reckoner
              </h3>
              <p className="text-sm text-ink-muted leading-relaxed">
                Pascal’s compact gear train excels at sequential addition via
                automatic carry propagation. Leibniz extends the mechanism along a
                transverse axis so a single crank revolution delivers variable
                multiple additions for rapid multiplication.
              </p>
            </div>
            <div className="lg:col-span-7 rounded-md overflow-hidden border border-line bg-canvas">
              <video
                src={MEDIA_ASSETS.comparingCalculatorsVideo}
                controls
                loop
                muted
                playsInline
                className="w-full h-full max-h-[340px] object-cover"
              />
            </div>
          </section>
        </div>
      )}

      {/* ================== ELECTROMECHANICAL BRIDGE ================== */}
      {era === 'relays' && (
        <div className="space-y-8">
          <div className="p-5 rounded-lg bg-surface border border-line flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="font-mono text-xs text-copper">
                Electromechanical Bridge · 1930s–1960s
              </p>
              <h2 className="text-xl font-semibold text-ink">
                Mechanical Armature vs. Solid-State Potential Barrier
              </h2>
            </div>
            <button
              onClick={() => setRelayEnergized((v) => !v)}
              className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                relayEnergized
                  ? 'bg-cyan-vec text-canvas'
                  : 'bg-brass text-canvas hover:bg-brass-soft'
              }`}
            >
              <Zap className="w-4 h-4" />
              {relayEnergized ? 'De-Energize Control Input' : 'Energize Control Input'}
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Electromechanical Relay */}
            <section className="p-6 rounded-lg bg-surface border border-line space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-ink">
                    Electromechanical Relay (EMR)
                  </h3>
                  <p className="text-xs font-mono text-ink-dim">
                    Moving brass armature · ~5–15 ms switching
                  </p>
                </div>
                <span
                  className={`text-xs font-mono ${
                    relayEnergized ? 'text-cyan-vec' : 'text-ink-dim'
                  }`}
                >
                  {relayEnergized ? '● CLOSED' : '○ OPEN'}
                </span>
              </div>

              <div className="rounded-md bg-canvas border border-line p-4">
                <svg viewBox="0 0 360 200" className="w-full h-52">
                  {/* Coil Core */}
                  <rect x="64" y="88" width="44" height="72" rx="4" fill="#1e2d45" stroke="#64748b" />
                  {[0, 1, 2, 3, 4].map((k) => (
                    <line
                      key={k}
                      x1="60"
                      y1={98 + k * 12}
                      x2="112"
                      y2={98 + k * 12}
                      stroke={relayEnergized ? '#f97316' : '#d97742'}
                      strokeWidth="4"
                    />
                  ))}
                  {/* Magnetic flux arcs when energized */}
                  {relayEnergized && (
                    <g fill="none" stroke="#22d3ee" strokeWidth="1.5" strokeDasharray="4 3">
                      <path d="M 86 88 Q 86 58 128 60" />
                      <path d="M 86 88 Q 70 48 156 54" />
                    </g>
                  )}
                  {/* Pivot & Swinging Armature */}
                  <circle cx="210" cy="68" r="5" fill="#d4af37" />
                  <g
                    style={{
                      transformOrigin: '210px 68px',
                      transform: relayEnergized ? 'rotate(-14deg)' : 'rotate(0deg)',
                      transition: 'transform 180ms cubic-bezier(0.16,1,0.3,1)',
                    }}
                  >
                    <line
                      x1="78"
                      y1="62"
                      x2="264"
                      y2="62"
                      stroke="#d4af37"
                      strokeWidth="6"
                      strokeLinecap="round"
                    />
                    <circle cx="264" cy="62" r="4.5" fill="#e6c866" />
                  </g>
                  {/* Fixed load contact */}
                  <line x1="264" y1="30" x2="320" y2="30" stroke="#94a3b8" strokeWidth="2.5" />
                  <line x1="264" y1="30" x2="264" y2="42" stroke="#94a3b8" strokeWidth="3" />
                  <circle cx="264" cy="44" r="4.5" fill={relayEnergized ? '#22d3ee' : '#64748b'} />
                  {/* Load indicator */}
                  <line x1="210" y1="68" x2="320" y2="112" stroke="#94a3b8" strokeWidth="2" />
                  <text x="86" y="182" textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="IBM Plex Mono">
                    Copper Coil ({relayEnergized ? '5V ON' : '0V OFF'})
                  </text>
                  <text x="275" y="182" textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="IBM Plex Mono">
                    {relayEnergized ? 'Load Current Active' : 'Air Gap Open'}
                  </text>
                </svg>
              </div>
              <p className="text-sm text-ink-muted">
                Coil current magnetizes the soft-iron core, physically pulling the
                pivoting brass armature across an air gap. Susceptible to contact
                bounce, arcing, and mechanical wear.
              </p>
            </section>

            {/* Solid-State Relay */}
            <section className="p-6 rounded-lg bg-surface border border-line space-y-5">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-ink">
                    Solid-State Relay (SSR)
                  </h3>
                  <p className="text-xs font-mono text-ink-dim">
                    Silicon potential barrier · &lt;0.1 ms switching
                  </p>
                </div>
                <span
                  className={`text-xs font-mono ${
                    relayEnergized ? 'text-cyan-vec' : 'text-ink-dim'
                  }`}
                >
                  {relayEnergized ? '● CONDUCTING' : '○ BLOCKING'}
                </span>
              </div>

              <div className="rounded-md bg-canvas border border-line p-4">
                <svg viewBox="0 0 360 200" className="w-full h-52">
                  {/* IR LED */}
                  <rect x="44" y="64" width="60" height="72" rx="4" fill="#0e1624" stroke="#2b4061" />
                  <polygon
                    points="64,86 84,100 64,114"
                    fill={relayEnergized ? '#22d3ee' : '#1e2d45'}
                    stroke="#22d3ee"
                    strokeWidth="1.5"
                  />
                  {/* Optical barrier dashed */}
                  <line x1="150" y1="40" x2="150" y2="160" stroke="#334155" strokeDasharray="4 4" />
                  {/* Photons */}
                  {relayEnergized && (
                    <g stroke="#22d3ee" strokeWidth="2">
                      <line x1="112" y1="88" x2="188" y2="88" />
                      <line x1="112" y1="100" x2="188" y2="100" />
                      <line x1="112" y1="112" x2="188" y2="112" />
                    </g>
                  )}
                  {/* Silicon Die P-N-P Junction */}
                  <rect x="196" y="54" width="120" height="92" rx="4" fill="#0e1624" stroke={relayEnergized ? '#22d3ee' : '#64748b'} strokeWidth="1.5" />
                  <rect x="206" y="68" width="32" height="64" fill={relayEnergized ? 'rgba(34,211,238,0.22)' : 'rgba(217,119,66,0.2)'} stroke="#d97742" strokeWidth="1" />
                  <rect x="240" y="68" width="32" height="64" fill={relayEnergized ? 'rgba(34,211,238,0.35)' : 'rgba(15,23,42,0.9)'} stroke="#22d3ee" strokeWidth="1" />
                  <rect x="274" y="68" width="32" height="64" fill={relayEnergized ? 'rgba(34,211,238,0.22)' : 'rgba(217,119,66,0.2)'} stroke="#d97742" strokeWidth="1" />
                  <text x="222" y="104" textAnchor="middle" fill="#f1f5f9" fontSize="11" fontFamily="IBM Plex Mono">P</text>
                  <text x="256" y="104" textAnchor="middle" fill="#22d3ee" fontSize="11" fontFamily="IBM Plex Mono">N</text>
                  <text x="290" y="104" textAnchor="middle" fill="#f1f5f9" fontSize="11" fontFamily="IBM Plex Mono">P</text>
                  <text x="74" y="182" textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="IBM Plex Mono">
                    IR Opto-LED
                  </text>
                  <text x="256" y="182" textAnchor="middle" fill="#94a3b8" fontSize="11" fontFamily="IBM Plex Mono">
                    {relayEnergized ? 'Barrier Collapsed' : 'Depletion Barrier High'}
                  </text>
                </svg>
              </div>
              <p className="text-sm text-ink-muted">
                Infrared photons optically trigger a silicon phototriac,
                collapsing the P-N depletion barrier cleanly without physical
                movement—zero bounce, silent operation, and millions of cycles.
              </p>
            </section>
          </div>
        </div>
      )}

      {/* ================== 1967 JACK KILBY TI IC CALCULATOR ================== */}
      {era === 'silicon' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Handheld Calculator Body */}
          <section className="lg:col-span-5 p-6 rounded-xl bg-surface border border-line-strong space-y-5">
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <p className="font-mono text-xs text-brass">
                  Texas Instruments · Cal-Tech · 1967
                </p>
                <h2 className="text-lg font-semibold text-ink">
                  Jack Kilby Handheld IC Prototype
                </h2>
              </div>
              <Cpu className="w-5 h-5 text-cyan-vec" />
            </div>

            {/* 7-Segment LED Readout */}
            <div className="p-4 rounded-lg bg-[#05080f] border border-cyan-vec/30 flex items-center justify-end gap-1 overflow-x-auto">
              {displayChars.split('').map((ch, idx) => (
                <SevenSegDigit key={idx} char={ch} />
              ))}
            </div>

            {/* Tactile Keypad */}
            <div className="grid grid-cols-4 gap-2.5">
              {['7', '8', '9', '÷', '4', '5', '6', '×', '1', '2', '3', '-', 'C', '0', '=', '+'].map(
                (key) => {
                  const isOp = ['÷', '×', '-', '+'].includes(key);
                  const isEq = key === '=';
                  const isClear = key === 'C';
                  return (
                    <button
                      key={key}
                      onClick={() => {
                        if (isClear) pressClear();
                        else if (isEq) pressEquals();
                        else if (isOp) pressOp(key);
                        else pressDigit(key);
                      }}
                      className={`h-12 rounded-md font-mono text-base font-semibold transition-colors ${
                        isEq
                          ? 'bg-brass text-canvas hover:bg-brass-soft'
                          : isOp
                            ? 'bg-surface-elevated border border-brass/40 text-brass hover:bg-brass/15'
                            : isClear
                              ? 'bg-surface-elevated border border-copper/40 text-copper hover:bg-copper/15'
                              : 'bg-canvas border border-line text-ink hover:border-cyan-vec'
                      }`}
                    >
                      {key}
                    </button>
                  );
                }
              )}
            </div>
          </section>

          {/* Live Binary-to-7-Segment Logic Gate Inspector */}
          <section className="lg:col-span-7 p-6 rounded-lg bg-surface border border-line space-y-6">
            <div className="space-y-1.5">
              <p className="font-mono text-xs text-cyan-vec">
                BCD → 7-Segment Decoder Logic
              </p>
              <h3 className="text-xl font-semibold text-ink">
                Live Binary Register &amp; Segment Gate States
              </h3>
              <p className="text-sm text-ink-muted">
                Every button press converts decimal integers into binary voltage
                states routed through integrated AND / OR / NOT logic gates to
                illuminate individual LED segments (a–g).
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 font-mono tabular-nums">
              <div className="p-3.5 rounded bg-canvas border border-line">
                <p className="text-[11px] text-ink-dim">Active LSD Digit</p>
                <p className="text-2xl font-semibold text-brass">
                  {activeDigitNum}
                </p>
              </div>
              <div className="p-3.5 rounded bg-canvas border border-line">
                <p className="text-[11px] text-ink-dim">4-Bit BCD (D C B A)</p>
                <p className="text-2xl font-semibold text-cyan-vec">
                  {bcdBits}
                </p>
              </div>
              <div className="p-3.5 rounded bg-canvas border border-line col-span-2">
                <p className="text-[11px] text-ink-dim">8-Bit Binary Register</p>
                <p className="text-2xl font-semibold text-ink tracking-wider">
                  {calcBinary8.slice(0, 4)} {calcBinary8.slice(4)}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <p className="text-xs font-mono text-ink-dim">
                7-Segment Driver Outputs for BCD {bcdBits} (Digit {activeDigitNum})
              </p>
              <div className="grid grid-cols-7 gap-2 font-mono text-xs text-center tabular-nums">
                {['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((seg, i) => {
                  const active = (SEVEN_SEG_MAP[String(activeDigitNum)] ?? [])[i] === 1;
                  return (
                    <div
                      key={seg}
                      className={`py-3 rounded border ${
                        active
                          ? 'border-cyan-vec bg-cyan-vec/15 text-cyan-vec font-semibold'
                          : 'border-line bg-canvas text-ink-dim'
                      }`}
                    >
                      <div className="text-[11px] uppercase">{seg}</div>
                      <div className="text-base mt-0.5">{active ? '1' : '0'}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-line flex items-center justify-between text-xs text-ink-muted">
              <span>
                Pending operation:{' '}
                <strong className="font-mono text-ink">
                  {calcPrev !== null && calcOp ? `${calcPrev} ${calcOp}` : 'None'}
                </strong>
              </span>
              <span className="inline-flex items-center gap-1 text-brass font-mono">
                400 years: Laghu–Guru → Silicon <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
