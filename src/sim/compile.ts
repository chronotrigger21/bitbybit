// Flattens a hierarchical circuit down to primitive AND/OR/NOT gates and
// evaluates it. Every pin of every node at every depth keeps a record of the
// signals it carries, so any chip can be opened up and shown with live values.

import type { ChipType, Circuit, NodeDef, PinSpec } from './types';
import { TERMINAL_PIN } from './types';

export type Registry = Record<string, ChipType>;

export function nodePins(node: NodeDef, reg: Registry): { inputs: PinSpec[]; outputs: PinSpec[] } {
  switch (node.kind) {
    case 'in':
      return { inputs: [], outputs: [{ name: TERMINAL_PIN, width: node.width, side: node.side ?? 'right' }] };
    case 'out':
      return { inputs: [{ name: TERMINAL_PIN, width: node.width, side: node.side ?? 'left' }], outputs: [] };
    case 'const':
      return { inputs: [], outputs: [{ name: TERMINAL_PIN, width: 1, side: 'right' }] };
    case 'chip': {
      const t = reg[node.type];
      if (!t) throw new Error(`Unknown chip type ${node.type}`);
      return { inputs: t.inputs, outputs: t.outputs };
    }
  }
}

const GATE_AND = 0;
const GATE_OR = 1;
const GATE_NOT = 2;

export interface Compiled {
  /** Signal index for each recorded pin: key `${path}|${node}|${pin}`. */
  pins: Map<string, Int32Array>;
  gateCount: number;
  gateCounts: { and: number; or: number; not: number };
  /** Evaluates with the given top-level input values; returns signal values. */
  run(inputs: Record<string, number>): Uint8Array;
  /** Top-level input terminals: node id → signals. */
  inputSignals: Map<string, Int32Array>;
}

export function pinKey(path: string, node: string, pin: string) {
  return `${path}|${node}|${pin}`;
}

export function compile(circuit: Circuit, reg: Registry): Compiled {
  // Union-find over raw nets. Net 0 is constant 0, net 1 is constant 1.
  const parent: number[] = [0, 1];
  const newNet = () => {
    parent.push(parent.length);
    return parent.length - 1;
  };
  const find = (a: number): number => {
    while (parent[a] !== a) {
      parent[a] = parent[parent[a]];
      a = parent[a];
    }
    return a;
  };
  const union = (a: number, b: number) => {
    const ra = find(a);
    const rb = find(b);
    if (ra === rb) return;
    // Keep the constants as roots so they stay recognisable.
    if (rb <= 1) parent[ra] = rb;
    else parent[rb] = ra;
  };

  const rawPins = new Map<string, number[]>();
  const gates: { t: number; a: number; b: number; y: number }[] = [];
  const topInputs = new Map<string, number[]>();

  function expand(c: Circuit, path: string): Map<string, Record<string, number[]>> {
    const nets = new Map<string, Record<string, number[]>>();
    for (const node of c.nodes) {
      const { inputs, outputs } = nodePins(node, reg);
      const rec: Record<string, number[]> = {};
      for (const p of [...inputs, ...outputs]) {
        const bits = Array.from({ length: p.width }, () => newNet());
        rec[p.name] = bits;
        rawPins.set(pinKey(path, node.id, p.name), bits);
      }
      nets.set(node.id, rec);
      if (node.kind === 'const') {
        union(rec[TERMINAL_PIN][0], node.value);
      } else if (node.kind === 'in' && path === '') {
        topInputs.set(node.id, rec[TERMINAL_PIN]);
      } else if (node.kind === 'chip') {
        const t = reg[node.type];
        if (t.prim) {
          const y = rec.y[0];
          if (t.prim === 'not') gates.push({ t: GATE_NOT, a: rec.a[0], b: rec.a[0], y });
          else gates.push({ t: t.prim === 'and' ? GATE_AND : GATE_OR, a: rec.a[0], b: rec.b[0], y });
        } else if (t.circuit) {
          const childPath = path ? `${path}/${node.id}` : node.id;
          const inner = expand(t.circuit, childPath);
          for (const n of t.circuit.nodes) {
            if (n.kind !== 'in' && n.kind !== 'out') continue;
            const innerBits = inner.get(n.id)![TERMINAL_PIN];
            const outerBits = rec[n.name];
            if (!outerBits) throw new Error(`${t.id}: terminal ${n.name} has no matching pin`);
            innerBits.forEach((b, i) => union(b, outerBits[i]));
          }
        }
      }
    }
    for (const w of c.wires) {
      const from = nets.get(w.from.node)?.[w.from.pin];
      const to = nets.get(w.to.node)?.[w.to.pin];
      if (!from || !to) continue; // endpoint not on the board yet
      const fLo = w.from.lo ?? 0;
      const fHi = w.from.hi ?? from.length - 1;
      const tLo = w.to.lo ?? 0;
      const tHi = w.to.hi ?? to.length - 1;
      const fw = fHi - fLo + 1;
      const tw = tHi - tLo + 1;
      if (fw !== tw && fw !== 1) throw new Error(`Wire ${w.id}: width ${fw} into ${tw}`);
      for (let i = 0; i < tw; i++) union(to[tLo + i], from[fw === 1 ? fLo : fLo + i]);
    }
    return nets;
  }

  expand(circuit, '');

  // Compact union-find roots into signal indices. Signals 0/1 are constants.
  const sigOf = new Map<number, number>([
    [0, 0],
    [1, 1],
  ]);
  let nSig = 2;
  const sig = (net: number) => {
    const r = find(net);
    let s = sigOf.get(r);
    if (s === undefined) {
      s = nSig++;
      sigOf.set(r, s);
    }
    return s;
  };

  const flat = gates.map((g) => ({ t: g.t, a: sig(g.a), b: sig(g.b), y: sig(g.y) }));
  const pins = new Map<string, Int32Array>();
  for (const [k, bits] of rawPins) pins.set(k, Int32Array.from(bits, sig));
  const inputSignals = new Map<string, Int32Array>();
  for (const [k, bits] of topInputs) inputSignals.set(k, Int32Array.from(bits, sig));

  // Topological order: a gate runs after the gates that drive its inputs.
  const driver = new Int32Array(nSig).fill(-1);
  flat.forEach((g, i) => {
    driver[g.y] = i;
  });
  const order: number[] = [];
  const state = new Uint8Array(flat.length); // 0 new, 1 visiting, 2 done
  for (let start = 0; start < flat.length; start++) {
    if (state[start]) continue;
    const stack: number[] = [start];
    while (stack.length) {
      const i = stack[stack.length - 1];
      if (state[i] === 0) {
        state[i] = 1;
        for (const s of [flat[i].a, flat[i].b]) {
          const d = driver[s];
          if (d >= 0 && state[d] === 0) stack.push(d);
          else if (d >= 0 && state[d] === 1 && d !== i) throw new Error('Feedback loop in circuit');
        }
      } else {
        stack.pop();
        if (state[i] === 1) {
          state[i] = 2;
          order.push(i);
        }
      }
    }
  }
  const T = Uint8Array.from(order, (i) => flat[i].t);
  const A = Int32Array.from(order, (i) => flat[i].a);
  const B = Int32Array.from(order, (i) => flat[i].b);
  const Y = Int32Array.from(order, (i) => flat[i].y);
  const counts = { and: 0, or: 0, not: 0 };
  for (const g of flat) {
    if (g.t === GATE_AND) counts.and++;
    else if (g.t === GATE_OR) counts.or++;
    else counts.not++;
  }

  return {
    pins,
    gateCount: flat.length,
    gateCounts: counts,
    inputSignals,
    run(inputs) {
      const v = new Uint8Array(nSig);
      v[1] = 1;
      for (const [id, sigs] of inputSignals) {
        const val = inputs[id] ?? 0;
        sigs.forEach((s, i) => {
          v[s] = (val >> i) & 1;
        });
      }
      for (let i = 0; i < T.length; i++) {
        const t = T[i];
        v[Y[i]] = t === GATE_AND ? v[A[i]] & v[B[i]] : t === GATE_OR ? v[A[i]] | v[B[i]] : v[A[i]] ^ 1;
      }
      return v;
    },
  };
}

/** Reads a recorded pin (or a bit range of it) as an unsigned number. */
export function readPin(
  c: Compiled,
  values: Uint8Array,
  path: string,
  node: string,
  pin: string,
  lo?: number,
  hi?: number,
): number | undefined {
  const sigs = c.pins.get(pinKey(path, node, pin));
  if (!sigs) return undefined;
  const a = lo ?? 0;
  const b = hi ?? sigs.length - 1;
  let n = 0;
  for (let i = b; i >= a; i--) n = n * 2 + values[sigs[i]];
  return n;
}

/** Convenience: evaluate a chip type directly, mapping pin names to numbers. */
const benchCache = new WeakMap<ChipType, Compiled>();

export function evalChip(type: ChipType, reg: Registry, inputs: Record<string, number>): Record<string, number> {
  let c = benchCache.get(type);
  if (!c) {
    c = compile(benchCircuit(type), reg);
    benchCache.set(type, c);
  }
  const ins: Record<string, number> = {};
  for (const p of type.inputs) ins[`in_${p.name}`] = inputs[p.name] ?? 0;
  const v = c.run(ins);
  const out: Record<string, number> = {};
  for (const p of type.outputs) out[p.name] = readPin(c, v, '', 'dut', p.name)!;
  return out;
}

/** A board with one chip wired to an input terminal per input pin and a readout per output. */
export function benchCircuit(type: ChipType): Circuit {
  const circuit: Circuit = {
    nodes: [
      ...type.inputs.map((p) => ({ id: `in_${p.name}`, kind: 'in' as const, name: p.name, width: p.width, x: 0, y: 0 })),
      { id: 'dut', kind: 'chip', type: type.id, x: 0, y: 0 },
      ...type.outputs.map((p) => ({ id: `out_${p.name}`, kind: 'out' as const, name: p.name, width: p.width, x: 0, y: 0 })),
    ],
    wires: [
      ...type.inputs.map((p) => ({ id: `wi_${p.name}`, from: { node: `in_${p.name}`, pin: TERMINAL_PIN }, to: { node: 'dut', pin: p.name } })),
      ...type.outputs.map((p) => ({ id: `wo_${p.name}`, from: { node: 'dut', pin: p.name }, to: { node: `out_${p.name}`, pin: TERMINAL_PIN } })),
    ],
  };
  return circuit;
}
