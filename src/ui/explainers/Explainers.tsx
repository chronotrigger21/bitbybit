// Interactive explanations between builds: binary counting, two's complement,
// long multiplication and long division.

import { useEffect, useState } from 'preact/hooks';

export const fmt = (n: number) => (n < 0 ? `−${-n}` : String(n));

const bin = (v: number, w = 8) => (v >>> 0).toString(2).padStart(w, '0').slice(-w);

export function NumberPick({ label, value, onChange, max = 255 }: { label: string; value: number; onChange: (v: number) => void; max?: number }) {
  const clamp = (v: number) => Math.max(0, Math.min(max, Math.round(v) || 0));
  return (
    <label class="pick">
      <span class="pick-label">{label}</span>
      <button type="button" class="pick-btn" onClick={() => onChange(clamp(value - 1))} aria-label={`${label} minus 1`}>
        −
      </button>
      <input type="number" min={0} max={max} value={value} onInput={(e) => onChange(clamp(Number((e.target as HTMLInputElement).value)))} />
      <button type="button" class="pick-btn" onClick={() => onChange(clamp(value + 1))} aria-label={`${label} plus 1`}>
        +
      </button>
    </label>
  );
}

function Bits({ value, width = 8, dimFrom, strike }: { value: number; width?: number; dimFrom?: number; strike?: boolean }) {
  return (
    <span class={`bits ${strike ? 'strike' : ''}`}>
      {bin(value, width)
        .split('')
        .map((b, i) => (
          <span key={i} class={`b ${b === '1' ? 'one' : ''} ${dimFrom !== undefined && i >= dimFrom ? 'dim' : ''}`}>
            {b}
          </span>
        ))}
    </span>
  );
}

// ---------------------------------------------------------------- binary

export function BinaryWidget() {
  const [v, setV] = useState(74);
  const [counting, setCounting] = useState(false);
  useEffect(() => {
    if (!counting) return;
    const t = setInterval(() => setV((x) => (x + 1) % 256), 420);
    return () => clearInterval(t);
  }, [counting]);
  const places = [128, 64, 32, 16, 8, 4, 2, 1];
  const on = places.filter((p) => v & p);

  const [a, setA] = useState(11);
  const [b, setB] = useState(6);
  const [col, setCol] = useState(0);
  useEffect(() => setCol(0), [a, b]);
  const carries: number[] = [0];
  for (let i = 0; i < 8; i++) carries.push(((a >> i) & 1) + ((b >> i) & 1) + carries[i] > 1 ? 1 : 0);
  const sum = a + b;

  return (
    <div class="explainer">
      <section class="ex-card">
        <h3>Place values</h3>
        <div class="bit-row">
          {places.map((p, i) => (
            <button type="button" key={p} class={`bit-key ${v & p ? 'on' : ''}`} onClick={() => setV(v ^ p)} aria-pressed={!!(v & p)} aria-label={`Bit worth ${p}`}>
              <span class="place">{p}</span>
              <span class="digit">{(v >> (7 - i)) & 1}</span>
            </button>
          ))}
        </div>
        <p class="ex-sum">
          {on.length ? on.join(' + ') : '0'} = <strong>{v}</strong>
        </p>
        <div class="ex-actions">
          <button type="button" class="btn" onClick={() => setCounting(!counting)}>
            {counting ? 'Stop' : 'Count'}
          </button>
          <button
            type="button"
            class="btn ghost"
            onClick={() => {
              setCounting(false);
              setV(0);
            }}
          >
            Reset to 0
          </button>
        </div>
        <p class="ex-note">While it counts, watch the rightmost bit flip every time, the next one every second time, the next every fourth time.</p>
      </section>

      <section class="ex-card">
        <h3>Adding column by column</h3>
        <div class="ex-picks">
          <NumberPick label="A" value={a} onChange={setA} max={127} />
          <NumberPick label="B" value={b} onChange={setB} max={127} />
        </div>
        <div class="long-add" role="table" aria-label="Binary addition">
          <div class="row carry" role="row">
            <span class="lbl">carry</span>
            {Array.from({ length: 9 }, (_, k) => {
              const i = 8 - k;
              const shown = i > 0 && i <= col;
              return (
                <span key={k} class={`c ${shown && carries[i] ? 'one' : ''}`}>
                  {shown && carries[i] ? '1' : ''}
                </span>
              );
            })}
          </div>
          <div class="row" role="row">
            <span class="lbl">{a}</span>
            <span class="c" />
            {bin(a)
              .split('')
              .map((d, k) => (
                <span key={k} class={`c ${8 - 1 - k === col ? 'cursor' : ''}`}>
                  {d}
                </span>
              ))}
          </div>
          <div class="row" role="row">
            <span class="lbl">+ {b}</span>
            <span class="c" />
            {bin(b)
              .split('')
              .map((d, k) => (
                <span key={k} class={`c ${8 - 1 - k === col ? 'cursor' : ''}`}>
                  {d}
                </span>
              ))}
          </div>
          <div class="row total" role="row">
            <span class="lbl">{col >= 8 ? `= ${sum}` : ''}</span>
            {bin(sum, 9)
              .split('')
              .map((d, k) => {
                const i = 8 - k;
                return (
                  <span key={k} class={`c ${i < col ? 'shown' : ''}`}>
                    {i < col || (i === 8 && col >= 8) ? d : ''}
                  </span>
                );
              })}
          </div>
        </div>
        <div class="ex-actions">
          <button type="button" class="btn" onClick={() => setCol(Math.min(8, col + 1))} disabled={col >= 8}>
            Add the next column
          </button>
          <button type="button" class="btn ghost" onClick={() => setCol(8)} disabled={col >= 8}>
            Add them all
          </button>
          <button type="button" class="btn ghost" onClick={() => setCol(0)}>
            Start again
          </button>
        </div>
        {col > 0 && col <= 8 && (
          <p class="ex-note">
            Column {col - 1}: {(a >> (col - 1)) & 1} + {(b >> (col - 1)) & 1}
            {carries[col - 1] ? ' + carry 1' : ''} = {((a >> (col - 1)) & 1) + ((b >> (col - 1)) & 1) + carries[col - 1]}, so write {(((a >> (col - 1)) & 1) + ((b >> (col - 1)) & 1) + carries[col - 1]) & 1}
            {carries[col] ? ' and carry 1.' : '.'}
          </p>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- two's complement

export function TwosWidget() {
  const [a, setA] = useState(5);
  const [b, setB] = useState(9);
  const flipped = ~b & 255;
  const neg = (flipped + 1) & 255;
  const raw = a + flipped + 1;
  const res = raw & 255;
  const signed = res >= 128 ? res - 256 : res;
  const wheel = [-4, -3, -2, -1, 0, 1, 2, 3, 4];
  return (
    <div class="explainer">
      <section class="ex-card">
        <h3>The odometer</h3>
        <div class="wheel">
          {wheel.map((n) => (
            <div key={n} class={`cog ${n === 0 ? 'zero' : ''}`}>
              <span class="u">{(n + 256) % 256}</span>
              <span class="bits-sm">{bin((n + 256) % 256)}</span>
              <span class="s">{fmt(n)}</span>
            </div>
          ))}
        </div>
        <p class="ex-note">Top: the bits read as plain numbers. Bottom: the same bits read as signed numbers. In 8 bits, 255 and −1 are the same pattern.</p>
      </section>
      <section class="ex-card">
        <h3>A − B, done with an adder</h3>
        <div class="ex-picks">
          <NumberPick label="A" value={a} onChange={setA} />
          <NumberPick label="B" value={b} onChange={setB} />
        </div>
        <div class="recipe">
          <div class="r-row">
            <span class="r-what">B</span>
            <Bits value={b} />
            <span class="r-dec">{b}</span>
          </div>
          <div class="r-row">
            <span class="r-what">flip every bit</span>
            <Bits value={flipped} />
            <span class="r-dec">{flipped}</span>
          </div>
          <div class="r-row">
            <span class="r-what">add 1: that’s −B</span>
            <Bits value={neg} />
            <span class="r-dec">{neg === 0 ? 0 : `${neg}, or −${b}`}</span>
          </div>
          <div class="r-row sep">
            <span class="r-what">A</span>
            <Bits value={a} />
            <span class="r-dec">{a}</span>
          </div>
          <div class="r-row">
            <span class="r-what">A + (−B)</span>
            <span class="bits">
              <span class={`b carry-off ${raw > 255 ? 'one' : 'none'}`}>{raw > 255 ? 1 : 0}</span>
              <Bits value={res} />
            </span>
            <span class="r-dec">
              <strong>{fmt(signed)}</strong>
            </span>
          </div>
        </div>
        <p class="ex-note">
          {raw > 255
            ? 'The carry out of the top falls off the end (shown struck through), and what’s left is exactly A − B.'
            : 'No carry came out of the top, which means the answer went below zero. Read as a signed number, the bits show the negative result.'}
        </p>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- multiplication

export function MulWidget() {
  const [a, setA] = useState(13);
  const [b, setB] = useState(11);
  const [rows, setRows] = useState(0);
  useEffect(() => setRows(0), [a, b]);
  let total = 0;
  for (let i = 0; i < rows; i++) if ((b >> i) & 1) total += a << i;
  return (
    <div class="explainer">
      <section class="ex-card wide">
        <h3>Shift and add</h3>
        <div class="ex-picks">
          <NumberPick label="A" value={a} onChange={setA} />
          <NumberPick label="B" value={b} onChange={setB} />
        </div>
        <div class="long-mul">
          <div class="m-row head">
            <span class="m-why">A</span>
            <span class="m-bits">
              <Bits value={a} />
            </span>
            <span class="m-dec">{a}</span>
          </div>
          <div class="m-row head">
            <span class="m-why">× B</span>
            <span class="m-bits">
              <Bits value={b} />
            </span>
            <span class="m-dec">{b}</span>
          </div>
          {Array.from({ length: 8 }, (_, i) => {
            const bit = (b >> i) & 1;
            const shown = i < rows;
            const v = bit ? a << i : 0;
            return (
              <div key={i} class={`m-row ${shown ? 'shown' : ''} ${bit ? '' : 'zero'}`}>
                <span class="m-why">
                  bit {i} of B is {bit}
                </span>
                <span class="m-bits" style={{ paddingRight: 0 }}>
                  {shown ? <Bits value={v} width={16} dimFrom={16 - i} /> : <span class="bits placeholder">{'·'.repeat(16)}</span>}
                </span>
                <span class="m-dec">{shown ? (bit ? `${a} × ${2 ** i}` : '0') : ''}</span>
              </div>
            );
          })}
          <div class="m-row total">
            <span class="m-why">running total</span>
            <span class="m-bits">
              <Bits value={total} width={16} />
            </span>
            <span class="m-dec">
              <strong>{total}</strong>
            </span>
          </div>
        </div>
        <div class="ex-actions">
          <button type="button" class="btn" onClick={() => setRows(Math.min(8, rows + 1))} disabled={rows >= 8}>
            Add the next row
          </button>
          <button type="button" class="btn ghost" onClick={() => setRows(8)} disabled={rows >= 8}>
            Add them all
          </button>
          <button type="button" class="btn ghost" onClick={() => setRows(0)}>
            Start again
          </button>
        </div>
        {rows >= 8 && (
          <p class="ex-note">
            {a} × {b} = {a * b}. Each row was A shifted left, or nothing. The faded zeros on the right are where the shift moved A over.
          </p>
        )}
      </section>
    </div>
  );
}

// ---------------------------------------------------------------- division

export function DivWidget() {
  const [a, setA] = useState(143);
  const [d, setD] = useState(11);
  const [rows, setRows] = useState(0);
  useEffect(() => setRows(0), [a, d]);
  const steps: { bit: number; t: number; fits: boolean; r: number }[] = [];
  let r = 0;
  for (let j = 0; j < 8; j++) {
    const bit = (a >> (7 - j)) & 1;
    const t = 2 * r + bit;
    const fits = t >= d;
    r = fits ? t - d : t;
    steps.push({ bit, t, fits, r });
  }
  const q = steps.slice(0, rows).reduce((acc, s) => acc * 2 + (s.fits ? 1 : 0), 0);
  return (
    <div class="explainer">
      <section class="ex-card wide">
        <h3>Bring down, try, keep</h3>
        <div class="ex-picks">
          <NumberPick label="A" value={a} onChange={setA} />
          <NumberPick label="Divisor" value={d} onChange={(v) => setD(Math.max(1, v))} />
        </div>
        <table class="long-div">
          <thead>
            <tr>
              <th>Step</th>
              <th>Bring down</th>
              <th>Shifted remainder</th>
              <th>Does {d} fit?</th>
              <th>New remainder</th>
              <th>Answer so far</th>
            </tr>
          </thead>
          <tbody>
            {steps.map((s, j) => {
              const shown = j < rows;
              return (
                <tr key={j} class={shown ? 'shown' : ''}>
                  <td>{j + 1}</td>
                  <td>{shown ? `bit ${7 - j}: ${s.bit}` : ''}</td>
                  <td>{shown ? s.t : ''}</td>
                  <td class={shown ? (s.fits ? 'yes' : 'no') : ''}>{shown ? (s.fits ? `yes, ${s.t} − ${d}` : 'no') : ''}</td>
                  <td>{shown ? s.r : ''}</td>
                  <td class="mono">{shown ? bin(steps.slice(0, j + 1).reduce((acc, x) => acc * 2 + (x.fits ? 1 : 0), 0), j + 1) : ''}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
        <div class="ex-actions">
          <button type="button" class="btn" onClick={() => setRows(Math.min(8, rows + 1))} disabled={rows >= 8}>
            Do the next step
          </button>
          <button type="button" class="btn ghost" onClick={() => setRows(8)} disabled={rows >= 8}>
            Do them all
          </button>
          <button type="button" class="btn ghost" onClick={() => setRows(0)}>
            Start again
          </button>
        </div>
        {rows >= 8 && (
          <p class="ex-note">
            The answer bits read {bin(q)}, which is {q}, remainder {steps[7].r}. Check: {d} × {q} + {steps[7].r} = {d * q + steps[7].r}.
          </p>
        )}
      </section>
    </div>
  );
}
