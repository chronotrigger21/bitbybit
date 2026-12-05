// Where every node and port sits on the board.

import type { Circuit, NodeDef, Side } from '../sim/types';
import { nodePins, type Registry } from '../sim/compile';

export interface Port {
  key: string;
  node: string;
  pin: string;
  lo: number;
  hi: number;
  pinWidth: number;
  dir: 'in' | 'out';
  side: Side;
  x: number;
  y: number;
  /** Where the body edge is, for drawing a short lead from the port. */
  bx: number;
  by: number;
  label: string;
}

export interface NodeGeom {
  node: NodeDef;
  x0: number;
  y0: number;
  w: number;
  h: number;
  ports: Port[];
}

export const portKey = (node: string, pin: string, lo: number, hi: number) => `${node}:${pin}:${lo}-${hi}`;

export const SLOT = 22;
/** Extra width on a multi-tap terminal for the tap labels. */
export const GUTTER = 34;
const LEAD = 8;

export function rangeLabel(name: string, lo: number, hi: number, width: number) {
  if (lo === 0 && hi === width - 1) return name;
  const r = lo === hi ? `${lo}` : `${lo}–${hi}`;
  // "A3" reads fine, but "in03" doesn't: bracket the range after a digit.
  return /\d$/.test(name) ? `${name}[${r}]` : `${name}${r}`;
}

/** Collects the distinct bit ranges wires use on each pin, so a pin can expose several taps. */
function tapsFor(circuit: Circuit, nodeId: string, pinName: string, width: number, desc: boolean): [number, number][] {
  const seen = new Map<string, [number, number]>();
  for (const w of circuit.wires) {
    for (const e of [w.from, w.to]) {
      if (e.node !== nodeId || e.pin !== pinName) continue;
      const r: [number, number] = [e.lo ?? 0, e.hi ?? width - 1];
      seen.set(`${r[0]}-${r[1]}`, r);
    }
  }
  if (seen.size === 0) return [[0, width - 1]];
  const list = [...seen.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  return desc ? list.reverse() : list;
}

function bodySize(node: NodeDef, reg: Registry, slots: Record<Side, number>): { w: number; h: number } {
  const side = Math.max(slots.left, slots.right);
  switch (node.kind) {
    case 'const':
      return { w: 40, h: 32 };
    case 'in':
    case 'out': {
      if (node.width === 1) return { w: Math.max(node.kind === 'in' ? 68 : 60, node.name.length * 10 + (node.kind === 'in' ? 54 : 46)), h: 48 };
      const gutter = side > 1 ? GUTTER : 0;
      const minH = node.kind === 'out' && node.signed ? 108 : 96;
      return { w: Math.max(132, node.width * 14 + 36) + gutter, h: Math.max(minH, side * SLOT + 36) };
    }
    case 'chip': {
      const t = reg[node.type];
      if (t.shape === 'not') return { w: 56, h: 34 };
      if (t.shape === 'and' || t.shape === 'or' || t.shape === 'xor') return { w: 66, h: 50 };
      const tb = Math.max(slots.top, slots.bottom);
      if (t.shape === 'mux') return { w: Math.max(t.w ?? 54, tb * 30 + 24), h: Math.max(84, side * SLOT + (side > 2 ? 70 : 44)) };
      return { w: Math.max(t.w ?? 110, tb * 44 + 20), h: Math.max(70, side * SLOT + 40) };
    }
  }
}

export function layoutNode(node: NodeDef, circuit: Circuit, reg: Registry): NodeGeom {
  const { inputs, outputs } = nodePins(node, reg);
  type Tap = { pin: string; dir: 'in' | 'out'; side: Side; lo: number; hi: number; pinWidth: number };
  const taps: Tap[] = [];
  const descPins = node.kind === 'chip' ? node.desc ?? [] : node.kind === 'in' || node.kind === 'out' ? (node.desc ? ['v'] : []) : [];
  for (const [list, dir] of [
    [inputs, 'in'],
    [outputs, 'out'],
  ] as const) {
    for (const p of list) {
      for (const [lo, hi] of tapsFor(circuit, node.id, p.name, p.width, descPins.includes(p.name))) {
        taps.push({ pin: p.name, dir, side: p.side, lo, hi, pinWidth: p.width });
      }
    }
  }
  const slots: Record<Side, number> = { left: 0, right: 0, top: 0, bottom: 0 };
  for (const t of taps) slots[t.side]++;
  const { w, h } = bodySize(node, reg, slots);
  const x0 = node.x - w / 2;
  const y0 = node.y - h / 2;

  const isGate = node.kind === 'chip' && ['and', 'or', 'xor', 'not'].includes(reg[node.type].shape);
  const isMux = node.kind === 'chip' && reg[node.type].shape === 'mux';
  const isTerminal = node.kind !== 'chip';
  const counters: Record<Side, number> = { left: 0, right: 0, top: 0, bottom: 0 };
  const ports: Port[] = taps.map((t) => {
    const i = counters[t.side]++;
    const n = slots[t.side];
    let x = 0;
    let y = 0;
    let bx = 0;
    let by = 0;
    if (t.side === 'left' || t.side === 'right') {
      let spacing = SLOT;
      let cy = node.y;
      if (isGate) spacing = 24;
      else if (isTerminal) {
        if ((node as { width?: number }).width! > 1) cy = node.y + 10;
      } else if (!isMux) cy = node.y + 8; // leave room for the chip's name
      else if (slots.left > 2) cy = node.y + 12;
      y = cy + (i - (n - 1) / 2) * spacing;
      const edge = t.side === 'left' ? x0 : x0 + w;
      x = t.side === 'left' ? edge - LEAD : edge + LEAD;
      bx = edge;
      by = y;
      if (isGate && t.side === 'left') {
        const shape = reg[(node as { type: string }).type].shape;
        if (shape === 'or') bx = x0 + 6;
        if (shape === 'xor') bx = x0 + 2;
      }
    } else {
      const spacing = Math.min(44, (w - 16) / Math.max(1, n));
      x = node.x + (i - (n - 1) / 2) * spacing;
      let edge = t.side === 'top' ? y0 : y0 + h;
      if (isMux) {
        // Slanted top and bottom edges of the trapezoid.
        const slope = 14 / w;
        const off = (x - x0) * slope;
        edge = t.side === 'top' ? y0 + off : y0 + h - off;
      }
      y = t.side === 'top' ? edge - LEAD : edge + LEAD;
      bx = x;
      by = edge;
    }
    const label = isTerminal
      ? t.lo === 0 && t.hi === t.pinWidth - 1
        ? ''
        : rangeLabel((node as { name: string }).name ?? '', t.lo, t.hi, t.pinWidth)
      : rangeLabel(t.pin, t.lo, t.hi, t.pinWidth);
    return {
      key: portKey(node.id, t.pin, t.lo, t.hi),
      node: node.id,
      pin: t.pin,
      lo: t.lo,
      hi: t.hi,
      pinWidth: t.pinWidth,
      dir: t.dir,
      side: t.side,
      x,
      y,
      bx,
      by,
      label,
    };
  });
  return { node, x0, y0, w, h, ports };
}

export function layoutCircuit(circuit: Circuit, reg: Registry): Map<string, NodeGeom> {
  return new Map(circuit.nodes.map((n) => [n.id, layoutNode(n, circuit, reg)]));
}

export function endpointKey(e: { node: string; pin: string; lo?: number; hi?: number }, circuit: Circuit, reg: Registry) {
  const node = circuit.nodes.find((n) => n.id === e.node)!;
  const { inputs, outputs } = nodePins(node, reg);
  const p = [...inputs, ...outputs].find((q) => q.name === e.pin)!;
  return portKey(e.node, e.pin, e.lo ?? 0, e.hi ?? p.width - 1);
}

const DIR: Record<Side, [number, number]> = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] };

export function wirePath(a: Port, b: Port) {
  const dist = Math.hypot(b.x - a.x, b.y - a.y);
  const k = Math.max(28, Math.min(150, dist * 0.42));
  const [ax, ay] = DIR[a.side];
  const [bx, by] = DIR[b.side];
  return `M${a.x},${a.y} C${a.x + ax * k},${a.y + ay * k} ${b.x + bx * k},${b.y + by * k} ${b.x},${b.y}`;
}

export function loosePath(a: Port, x: number, y: number) {
  const dist = Math.hypot(x - a.x, y - a.y);
  const k = Math.max(20, Math.min(120, dist * 0.4));
  const [ax, ay] = DIR[a.side];
  return `M${a.x},${a.y} C${a.x + ax * k},${a.y + ay * k} ${x},${y} ${x},${y}`;
}

export function bounds(geoms: Iterable<NodeGeom>, pad = 36, minW = 860, minH = 520) {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const g of geoms) {
    x0 = Math.min(x0, g.x0 - 30);
    y0 = Math.min(y0, g.y0 - 30);
    x1 = Math.max(x1, g.x0 + g.w + 30);
    y1 = Math.max(y1, g.y0 + g.h + 30);
  }
  // Don't blow small boards up to giant size: keep a minimum canvas.
  const w = Math.max(x1 - x0 + pad * 2, minW);
  const h = Math.max(y1 - y0 + pad * 2, minH);
  return { x: (x0 + x1) / 2 - w / 2, y: (y0 + y1) / 2 - h / 2, w, h };
}

export function gatePath(shape: string, x: number, y: number, w: number, h: number) {
  switch (shape) {
    case 'and':
      return `M${x},${y} H${x + w - h / 2} A${h / 2},${h / 2} 0 0 1 ${x + w - h / 2},${y + h} H${x} Z`;
    case 'or':
      return `M${x},${y} Q${x + w * 0.55},${y} ${x + w},${y + h / 2} Q${x + w * 0.55},${y + h} ${x},${y + h} Q${x + w * 0.25},${y + h / 2} ${x},${y} Z`;
    case 'xor': {
      const o = 7;
      return `M${x + o},${y} Q${x + o + (w - o) * 0.55},${y} ${x + w},${y + h / 2} Q${x + o + (w - o) * 0.55},${y + h} ${x + o},${y + h} Q${x + o + (w - o) * 0.25},${y + h / 2} ${x + o},${y} Z M${x},${y} Q${x + (w - o) * 0.25},${y + h / 2} ${x},${y + h}`;
    }
    case 'not':
      return `M${x},${y} L${x + w - 10},${y + h / 2} L${x},${y + h} Z`;
    case 'mux':
      return `M${x},${y} L${x + w},${y + 14} L${x + w},${y + h - 14} L${x},${y + h} Z`;
    default:
      return `M${x},${y} h${w} v${h} h${-w} Z`;
  }
}
