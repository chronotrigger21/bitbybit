// The finished machine: a keypad and display wired to the learner's CALC circuit.

import { useEffect, useMemo, useState } from 'preact/hooks';
import { REGISTRY } from '../circuits/chips';
import { compile, readPin } from '../sim/compile';
import { Board } from './Board';
import { Peek } from './Peek';

const OPS = ['+', '−', '×', '÷'] as const;
type Op = 0 | 1 | 2 | 3;

export function Calculator({ gateCount }: { gateCount: (t: string) => number }) {
  const circuit = REGISTRY.CALC.circuit!;
  const compiled = useMemo(() => compile(circuit, REGISTRY), [circuit]);
  const [st, setSt] = useState<{ a: string; b: string; op: Op | null; done: boolean; warn: string }>({ a: '', b: '', op: null, done: false, warn: '' });
  const [peek, setPeek] = useState<string[] | null>(null);
  const { a, b, op } = st;

  const A = Number(a || 0);
  const B = Number(b || 0);
  const values = useMemo(() => compiled.run({ A, B, OP: op ?? 0 }), [compiled, A, B, op]);
  const R = readPin(compiled, values, '', 'R', 'v') ?? 0;

  /** Reads the answer out of the circuit's 16 result wires, as the display would. */
  const result = (o: Op, r: number, divisor: number): { text: string; value?: number; note?: string } => {
    if (o === 0 || o === 2) return { text: String(r), value: r };
    if (o === 1) return r >= 32768 ? { text: `−${65536 - r}`, value: r - 65536 } : { text: String(r), value: r };
    const q = `${r & 255} r ${r >> 8}`;
    if (divisor === 0) return { text: q, note: 'Dividing by zero: every step “fit”, so the circuit answered 255. A circuit can’t refuse a question.' };
    return { text: q };
  };
  const shown = st.done && op !== null ? result(op, R, B) : null;

  const digit = (d: string) =>
    setSt((s) => {
      if (s.done) return { a: d, b: '', op: null, done: false, warn: '' };
      const cur = s.op === null ? s.a : s.b;
      const next = (cur === '0' ? '' : cur) + d;
      if (Number(next) > 255) return { ...s, warn: 'This is an 8-bit machine: numbers go up to 255.' };
      return s.op === null ? { ...s, a: next, warn: '' } : { ...s, b: next, warn: '' };
    });
  const pickOp = (o: Op) =>
    setSt((s) => {
      if (s.done && s.op !== null) {
        const v = compiled.run({ A: Number(s.a || 0), B: Number(s.b || 0), OP: s.op });
        const prev = result(s.op, readPin(compiled, v, '', 'R', 'v') ?? 0, Number(s.b || 0)).value;
        if (prev !== undefined && prev >= 0 && prev <= 255) return { a: String(prev), b: '', op: o, done: false, warn: '' };
        return { a: '0', b: '', op: o, done: false, warn: 'That answer doesn’t fit in 8 bits, so starting again from 0.' };
      }
      return { ...s, a: s.a || '0', op: o, warn: '' };
    });
  const equals = () => setSt((s) => (s.op === null ? s : { ...s, b: s.b || '0', done: true }));
  const clear = () => setSt({ a: '', b: '', op: null, done: false, warn: '' });
  const back = () =>
    setSt((s) => {
      if (s.done) return s;
      if (s.op !== null && s.b !== '') return { ...s, b: s.b.slice(0, -1) };
      if (s.op !== null) return { ...s, op: null };
      return { ...s, a: s.a.slice(0, -1) };
    });
  const warn = st.warn;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (peek || (e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (/^\d$/.test(e.key)) digit(e.key);
      else if (e.key === '+') pickOp(0);
      else if (e.key === '-') pickOp(1);
      else if (e.key === '*' || e.key === 'x') pickOp(2);
      else if (e.key === '/') pickOp(3);
      else if (e.key === 'Enter' || e.key === '=') equals();
      else if (e.key === 'Escape' || e.key.toLowerCase() === 'c') clear();
      else if (e.key === 'Backspace') back();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [peek]);

  const entry = `${a || (op !== null ? '0' : '')}${op !== null ? ` ${OPS[op]} ` : ''}${b}`;
  const keys: [string, () => void, string?][] = [
    ['7', () => digit('7')],
    ['8', () => digit('8')],
    ['9', () => digit('9')],
    ['÷', () => pickOp(3), 'op'],
    ['4', () => digit('4')],
    ['5', () => digit('5')],
    ['6', () => digit('6')],
    ['×', () => pickOp(2), 'op'],
    ['1', () => digit('1')],
    ['2', () => digit('2')],
    ['3', () => digit('3')],
    ['−', () => pickOp(1), 'op'],
    ['C', clear, 'fn'],
    ['0', () => digit('0')],
    ['=', equals, 'eq'],
    ['+', () => pickOp(0), 'op'],
  ];
  const c = compiled.gateCounts;

  return (
    <div class="finale">
      <div class="calc-wrap">
        <div class="calc" aria-label="Calculator">
          <div class="calc-brand">
            <span>CALC-8</span>
            <span class="calc-sub">{gateCount('CALC').toLocaleString()} gates, assembled by you</span>
          </div>
          <div class="lcd" aria-live="polite">
            <div class="lcd-entry">{entry || ' '}</div>
            <div class="lcd-result">{shown ? `= ${shown.text}` : entry ? ' ' : '0'}</div>
            <div class="lcd-bits" title="The 16 result wires coming out of your circuit">
              {R.toString(2).padStart(16, '0').replace(/(.{4})/g, '$1 ').trim()}
            </div>
          </div>
          <div class="keys">
            {keys.map(([k, fn, cls]) => (
              <button type="button" key={k} class={`key ${cls ?? ''} ${cls === 'op' && op !== null && OPS[op] === k && !shown ? 'active' : ''}`} onClick={fn}>
                {k}
              </button>
            ))}
          </div>
        </div>
        <div class="calc-side">
          {warn && <p class="calc-warn">{warn}</p>}
          {shown?.note && <p class="calc-warn">{shown.note}</p>}
          <dl class="calc-io">
            <div>
              <dt>A</dt>
              <dd>
                {A} <span class="mono">{A.toString(2).padStart(8, '0')}</span>
              </dd>
            </div>
            <div>
              <dt>B</dt>
              <dd>
                {B} <span class="mono">{B.toString(2).padStart(8, '0')}</span>
              </dd>
            </div>
            <div>
              <dt>OP</dt>
              <dd>
                {op === null ? 'none yet' : ['add', 'subtract', 'multiply', 'divide'][op]} <span class="mono">{(op ?? 0).toString(2).padStart(2, '0')}</span>
              </dd>
            </div>
          </dl>
          <p class="calc-count">
            Inside: {c.and.toLocaleString()} AND gates, {c.or.toLocaleString()} OR gates and {c.not.toLocaleString()} NOT gates. You can type on your keyboard too.
          </p>
        </div>
      </div>
      <div class="finale-board stage-bg">
        <Board circuit={circuit} reg={REGISTRY} placed="all" wired="all" sim={{ compiled, values, path: '' }} onPeek={(id) => setPeek([id])} ripple minScale={0.3} label="Your calculator's circuit" />
      </div>
      {peek && (
        <Peek
          reg={REGISTRY}
          root={circuit}
          rootLabel="Calculator"
          compiled={compiled}
          values={values}
          stack={peek}
          onStack={(s) => (s.length ? setPeek(s) : setPeek(null))}
          onClose={() => setPeek(null)}
          gateCount={gateCount}
        />
      )}
    </div>
  );
}
