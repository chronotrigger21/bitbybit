import { describe, expect, it } from 'vitest';
import { REGISTRY, CHIPS } from '../src/circuits/chips';
import { compile, evalChip } from '../src/sim/compile';
import { nodePins } from '../src/sim/compile';

const ev = (id: string, ins: Record<string, number>) => evalChip(REGISTRY[id], REGISTRY, ins);

// A small deterministic pseudo-random sample of 8-bit pairs plus edge cases.
function pairs(): [number, number][] {
  const out: [number, number][] = [];
  const edge = [0, 1, 2, 3, 7, 15, 16, 127, 128, 200, 254, 255];
  for (const a of edge) for (const b of edge) out.push([a, b]);
  let s = 12345;
  const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) >> 8) & 255;
  for (let i = 0; i < 400; i++) out.push([rnd(), rnd()]);
  return out;
}

describe('chip definitions', () => {
  it('every wire references real pins with matching widths', () => {
    for (const t of CHIPS) {
      if (!t.circuit) continue;
      const ids = new Set(t.circuit.nodes.map((n) => n.id));
      for (const w of t.circuit.wires) {
        expect(ids.has(w.from.node), `${t.id}/${w.id} from`).toBe(true);
        expect(ids.has(w.to.node), `${t.id}/${w.id} to`).toBe(true);
      }
      // Compiling checks widths.
      expect(() => compile(t.circuit!, REGISTRY)).not.toThrow();
      // Terminals line up with the chip's declared pins.
      const ins = t.circuit.nodes.filter((n) => n.kind === 'in');
      const outs = t.circuit.nodes.filter((n) => n.kind === 'out');
      expect(ins.map((n) => n.kind === 'in' && `${n.name}:${n.width}`).sort()).toEqual(
        t.inputs.map((p) => `${p.name}:${p.width}`).sort(),
      );
      expect(outs.map((n) => n.kind === 'out' && `${n.name}:${n.width}`).sort()).toEqual(
        t.outputs.map((p) => `${p.name}:${p.width}`).sort(),
      );
      // Every input pin bit of every inner node is driven (no floating inputs).
      for (const n of t.circuit.nodes) {
        const { inputs } = nodePins(n, REGISTRY);
        for (const p of inputs) {
          const covered = new Set<number>();
          for (const w of t.circuit.wires) {
            if (w.to.node !== n.id || w.to.pin !== p.name) continue;
            for (let i = w.to.lo ?? 0; i <= (w.to.hi ?? p.width - 1); i++) covered.add(i);
          }
          expect(covered.size, `${t.id}: ${n.id}.${p.name} fully driven`).toBe(p.width);
        }
      }
    }
  });

  it('XOR, half adder, full adder', () => {
    for (let a = 0; a < 2; a++)
      for (let b = 0; b < 2; b++) {
        expect(ev('XOR', { a, b }).y).toBe(a ^ b);
        expect(ev('HA', { A: a, B: b })).toEqual({ S: (a + b) & 1, C: (a + b) >> 1 });
        for (let c = 0; c < 2; c++) expect(ev('FA', { A: a, B: b, Cin: c })).toEqual({ S: (a + b + c) & 1, Cout: (a + b + c) >> 1 });
      }
  });

  it('ADD4 exhaustively', () => {
    for (let a = 0; a < 16; a++)
      for (let b = 0; b < 16; b++)
        for (let c = 0; c < 2; c++) {
          const r = ev('ADD4', { A: a, B: b, Cin: c });
          expect(r.S + 16 * r.Cout).toBe(a + b + c);
        }
  });

  it('ADD8, FLIP8, ADDSUB8, AND8', () => {
    for (const [a, b] of pairs()) {
      const r = ev('ADD8', { A: a, B: b, Cin: 1 });
      expect(r.S + 256 * r.Cout).toBe(a + b + 1);
      expect(ev('FLIP8', { X: a, F: 1 }).Y).toBe(~a & 255);
      expect(ev('FLIP8', { X: a, F: 0 }).Y).toBe(a);
      const add = ev('ADDSUB8', { A: a, B: b, SUB: 0 });
      expect(add.S + 256 * add.Cout).toBe(a + b);
      const sub = ev('ADDSUB8', { A: a, B: b, SUB: 1 });
      expect(sub.S).toBe((a - b) & 255);
      expect(sub.Cout).toBe(a >= b ? 1 : 0);
      expect(ev('AND8', { A: a, b: 1 }).Y).toBe(a);
      expect(ev('AND8', { A: a, b: 0 }).Y).toBe(0);
    }
  });

  it('MULSTEP and MUL8', () => {
    for (const [a, p] of pairs()) {
      for (const b of [0, 1]) {
        const r = ev('MULSTEP', { A: a, b, Pin: p });
        const v = p + a * b;
        expect(r.bit).toBe(v & 1);
        expect(r.Pout).toBe(v >> 1);
      }
    }
    for (const [a, b] of pairs()) expect(ev('MUL8', { A: a, B: b }).P).toBe(a * b);
  });

  it('MUX family', () => {
    for (let s = 0; s < 2; s++) {
      for (let a = 0; a < 2; a++) for (let b = 0; b < 2; b++) expect(ev('MUX', { a, b, s }).y).toBe(s ? b : a);
    }
    for (const [a, b] of pairs()) {
      expect(ev('MUX8', { A: a, B: b, S: 0 }).Y).toBe(a);
      expect(ev('MUX8', { A: a, B: b, S: 1 }).Y).toBe(b);
      expect(ev('MUX16', { A: a * 257, B: b * 256, S: 1 }).Y).toBe(b * 256);
    }
    const ins = { in0: 1000, in1: 2000, in2: 30000, in3: 65535 };
    expect([0, 1, 2, 3].map((S) => ev('SEL4', { ...ins, S }).Y)).toEqual([1000, 2000, 30000, 65535]);
  });

  it('DIVSTEP and DIV8', () => {
    for (let d = 1; d < 256; d += 7)
      for (let r = 0; r < d; r += 3)
        for (const a of [0, 1]) {
          const t = 2 * r + a;
          const res = ev('DIVSTEP', { R: r, a, D: d });
          expect(res.q).toBe(t >= d ? 1 : 0);
          expect(res.Rout).toBe(t >= d ? t - d : t);
        }
    for (const [a, b] of pairs()) {
      if (b === 0) continue;
      const r = ev('DIV8', { A: a, B: b });
      expect(r).toEqual({ Q: Math.floor(a / b), R: a % b });
    }
    // Dividing by zero: every step "fits", so the quotient is all ones.
    expect(ev('DIV8', { A: 77, B: 0 })).toEqual({ Q: 255, R: 77 });
  });

  it('CALC', () => {
    for (const [a, b] of pairs()) {
      expect(ev('CALC', { A: a, B: b, OP: 0 }).R).toBe(a + b);
      expect(ev('CALC', { A: a, B: b, OP: 1 }).R).toBe((a - b) & 0xffff);
      expect(ev('CALC', { A: a, B: b, OP: 2 }).R).toBe(a * b);
      if (b) expect(ev('CALC', { A: a, B: b, OP: 3 }).R).toBe(Math.floor(a / b) | ((a % b) << 8));
    }
  });

  it('gate counts add up', () => {
    const c = compile({ nodes: [{ id: 'x', kind: 'chip', type: 'CALC', x: 0, y: 0 }], wires: [] }, REGISTRY);
    expect(c.gateCount).toBe(2305);
  });
});
