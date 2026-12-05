// The landing page's zoom-out film, drawn on a canvas from the real circuits.
//
// Four gates are wired into an XOR. The camera pulls back: that XOR was one part of a
// half adder, which was one part of a full adder, and so on up through the adders and
// the multiplier to the whole calculator circuit, which turns out to be inside a
// calculator. Every layout comes from the course's own boards, and every glowing wire
// is a real signal from the calculator working out 12 × 12.
//
// The film is a pure function of time, so it can autoplay or follow the scroll position.

import { REGISTRY } from '../circuits/chips';
import { LESSONS } from '../circuits/lessons';
import { compile, readPin } from '../sim/compile';
import type { Circuit, NodeDef } from '../sim/types';
import { bounds, endpointKey, gatePath, layoutCircuit, type NodeGeom, type Port, wirePath } from '../ui/geometry';

const COL = {
  silk: [231, 238, 227],
  signal: [255, 211, 106],
  trace: [154, 106, 60],
  pad: [199, 162, 80],
  lead: [141, 147, 154],
  led: [255, 74, 54],
  ledOff: [58, 21, 18],
  panel: '#14231c',
  panelEdge: '#2e4a3d',
  gate: '#18201c',
  ic: '#1b1f1d',
  icEdge: '#3a423e',
  pcbDeep: '#0a2c22',
};
const FONT = '"IBM Plex Sans Condensed", "Arial Narrow", sans-serif';

type RGB = number[];
const rgba = (c: RGB, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
const mix = (a: RGB, b: RGB, t: number, alpha = 1) => rgba([0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)), alpha);
const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;

// ------------------------------------------------------------------ the story

/** Each level's circuit holds the previous level's chip as its `focal` part. */
const STORY = [
  { chip: 'XOR', focal: '', zoom: 0, build: 3.0, hold: 0.7 },
  { chip: 'HA', focal: 'x', zoom: 1.9, build: 1.1, hold: 0.45 },
  { chip: 'FA', focal: 'h1', zoom: 1.7, build: 1.2, hold: 0.4 },
  { chip: 'ADD4', focal: 'fa3', zoom: 1.6, build: 1.3, hold: 0.35 },
  { chip: 'ADD8', focal: 'lo', zoom: 1.5, build: 0.9, hold: 0.3 },
  { chip: 'MULSTEP', focal: 'add', zoom: 1.5, build: 1.1, hold: 0.3 },
  { chip: 'MUL8', focal: 'st3', zoom: 1.5, build: 1.5, hold: 0.35 },
  { chip: 'CALC', focal: 'mul', zoom: 1.6, build: 1.6, hold: 0.4 },
];
const INTRO = 0.5;
const FINALE = { xray: 1.4, out: 2.4, close: 1.3, hold: 3.6, fade: 0.6 };

/** The calculation every signal in the film comes from. */
export const SUM = { a: 12, b: 12, op: 2 as const, text: '12 × 12', answer: '144' };

// ------------------------------------------------------------------ circuit prep

interface WireGeom {
  id: string;
  a: Port;
  b: Port;
  bus: boolean;
  path: Path2D;
  pts: number[];
  from: { node: string; pin: string; lo: number; hi: number };
  to: string;
  toKey: string;
}

interface Prep {
  chip: string;
  circuit: Circuit;
  geoms: Map<string, NodeGeom>;
  box: { x: number; y: number; w: number; h: number };
  wires: WireGeom[];
  /** Wires arriving at each node, to know when a part has power. */
  incoming: Map<string, string[]>;
  /** The wire feeding each input port. */
  feeds: Map<string, string>;
  shapes: Map<string, Path2D>;
}

const preps = new Map<string, Prep>();
function prep(chip: string): Prep {
  const hit = preps.get(chip);
  if (hit) return hit;
  const circuit = REGISTRY[chip].circuit!;
  const geoms = layoutCircuit(circuit, REGISTRY);
  const ports = new Map<string, Port>();
  for (const g of geoms.values()) for (const p of g.ports) ports.set(p.key, p);
  const incoming = new Map<string, string[]>();
  const feeds = new Map<string, string>();
  const wires = circuit.wires.map((w) => {
    const a = ports.get(endpointKey(w.from, circuit, REGISTRY))!;
    const b = ports.get(endpointKey(w.to, circuit, REGISTRY))!;
    const d = wirePath(a, b);
    if (!incoming.has(w.to.node)) incoming.set(w.to.node, []);
    incoming.get(w.to.node)!.push(w.id);
    feeds.set(b.key, w.id);
    return {
      id: w.id,
      a,
      b,
      bus: a.hi > a.lo || b.hi > b.lo,
      path: new Path2D(d),
      pts: d.match(/-?[\d.]+/g)!.map(Number),
      from: { node: w.from.node, pin: w.from.pin, lo: w.from.lo ?? a.lo, hi: w.from.hi ?? a.hi },
      to: w.to.node,
      toKey: b.key,
    };
  });
  const shapes = new Map<string, Path2D>();
  for (const [id, g] of geoms) {
    const n = g.node;
    if (n.kind === 'chip' && REGISTRY[n.type].shape !== 'box') shapes.set(id, new Path2D(gatePath(REGISTRY[n.type].shape, g.x0, g.y0, g.w, g.h)));
  }
  // Frame boards tightly (the course pads small boards out; the film doesn't need to).
  const p: Prep = { chip, circuit, geoms, box: bounds(geoms.values(), 14, 640, 0), wires, incoming, feeds, shapes };
  preps.set(chip, p);
  return p;
}

/** Where a chip's inner circuit sits inside its body, as scale and offset. */
function interior(g: NodeGeom, chip: string) {
  const shape = REGISTRY[chip].shape;
  const inner = prep(chip).box;
  const gate = shape !== 'box' && shape !== 'mux';
  const ix = g.x0 + (gate ? 9 : 6);
  const iy = g.y0 + (gate ? 7 : 6);
  const iw = g.w - (gate ? 26 : 12);
  const ih = g.h - (gate ? 14 : 12);
  const s = Math.min(iw / inner.w, ih / inner.h);
  return { s, tx: ix + (iw - inner.w * s) / 2 - inner.x * s, ty: iy + (ih - inner.h * s) / 2 - inner.y * s };
}

// ------------------------------------------------------------------ signals

const calc = compile(REGISTRY.CALC.circuit!, REGISTRY);
const values = calc.run({ A: SUM.a, B: SUM.b, OP: SUM.op });
const val = (path: string, node: string, pin: string, lo?: number, hi?: number) => readPin(calc, values, path, node, pin, lo, hi) ?? 0;

// ------------------------------------------------------------------ timeline

/** How far along each part of a board is: nodes 0..1 (appearing), wires 0..2 (drawn, then lit). */
interface Look {
  node: (id: string) => number;
  wire: (id: string) => number;
  /** The enclosing outline of the part that came from the level below. */
  frame: number;
  focal: string;
}

interface Level {
  chip: string;
  title: string;
  gates: number;
  focal: string;
  path: string;
  start: number;
  zoomEnd: number;
  end: number;
  events: Map<string, number>;
}

const pathOf: string[] = [];
{
  // Paths from the top (CALC) down: '', 'mul', 'mul/st3', ...
  let p = '';
  for (let i = STORY.length - 1; i >= 0; i--) {
    pathOf[i] = p;
    if (i > 0) p = p ? `${p}/${STORY[i].focal}` : STORY[i].focal;
  }
}

const gateCount = (chip: string) => compile(REGISTRY[chip].circuit!, REGISTRY).gateCount;

export interface Chapter {
  chip: string;
  title: string;
  gates: number;
  start: number;
  end: number;
}

function buildTimeline() {
  const levels: Level[] = [];
  let t = INTRO;
  STORY.forEach((s, i) => {
    const start = i === 0 ? 0 : t;
    const zoomEnd = start + (i === 0 ? INTRO : s.zoom);
    // Replay the lesson's own build order, quickly.
    const lesson = LESSONS.find((l) => l.kind === 'build' && l.chip === s.chip)!;
    const order: string[] = [];
    for (const st of lesson.steps ?? []) {
      for (const n of st.place ?? []) if (n !== s.focal) order.push(`n:${n}`);
      for (const w of st.wire ?? []) order.push(`w:${w}`);
    }
    const events = new Map<string, number>();
    const span = s.build * 0.82;
    order.forEach((k, j) => events.set(k, zoomEnd + (order.length > 1 ? (j / (order.length - 1)) * span : 0)));
    const end = zoomEnd + s.build + s.hold;
    levels.push({ chip: s.chip, title: REGISTRY[s.chip].title, gates: gateCount(s.chip), focal: s.focal, path: pathOf[i], start, zoomEnd, end, events });
    t = end;
  });
  const fin = t;
  const f = {
    start: fin,
    xrayEnd: fin + FINALE.xray,
    outEnd: fin + FINALE.xray + FINALE.out,
    closeEnd: fin + FINALE.xray + FINALE.out + FINALE.close,
    end: fin + FINALE.xray + FINALE.out + FINALE.close + FINALE.hold,
  };
  return { levels, finale: f, duration: f.end };
}

const TL = buildTimeline();

// ------------------------------------------------------------------ drawing

interface View {
  ctx: CanvasRenderingContext2D;
  dpr: number;
  vw: number;
  vh: number;
  xray: number;
}

/** Local-to-screen transform: screen = o + k * local. */
interface Xf {
  k: number;
  ox: number;
  oy: number;
}

function apply(v: View, x: Xf) {
  v.ctx.setTransform(v.dpr * x.k, 0, 0, v.dpr * x.k, v.dpr * x.ox, v.dpr * x.oy);
}

function visible(v: View, x: Xf, x0: number, y0: number, w: number, h: number) {
  const sx = x.ox + x0 * x.k;
  const sy = x.oy + y0 * x.k;
  return sx < v.vw && sy < v.vh && sx + w * x.k > 0 && sy + h * x.k > 0;
}

function rr(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

function text(v: View, xf: Xf, s: string, x: number, y: number, size: number, color: string, align: CanvasTextAlign = 'left', weight = 600, spacing = 0) {
  if (size * xf.k < 3.5) return;
  const ctx = v.ctx;
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.letterSpacing = spacing ? `${spacing}px` : '0px';
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
}

/** Splits a cubic Bezier at t (de Casteljau) and returns the first part. */
function partial(p: number[], t: number) {
  const [x0, y0, x1, y1, x2, y2, x3, y3] = p;
  const l = (a: number, b: number) => a + (b - a) * t;
  const ax = l(x0, x1), ay = l(y0, y1), bx = l(x1, x2), by = l(y1, y2), cx = l(x2, x3), cy = l(y2, y3);
  const dx = l(ax, bx), dy = l(ay, by), ex = l(bx, cx), ey = l(by, cy);
  const fx = l(dx, ex), fy = l(dy, ey);
  const path = new Path2D();
  path.moveTo(x0, y0);
  path.bezierCurveTo(ax, ay, dx, dy, fx, fy);
  return path;
}

/** Draws one board, recursing into chips that are big enough on screen to show their insides. */
function drawCircuit(v: View, P: Prep, path: string, xf: Xf, look: Look | null, alpha: number) {
  const ctx = v.ctx;
  const W = (id: string) => (look ? look.wire(id) : 2);
  const N = (id: string) => (look ? look.node(id) : 1);
  const power = (id: string) => {
    let p = 1;
    for (const w of P.incoming.get(id) ?? []) p = Math.min(p, clamp01(W(w) - 1));
    return p;
  };
  const minLine = 0.7 / xf.k;
  apply(v, xf);

  // Wires: a soft glow under the lit ones, then the copper.
  for (const w of P.wires) {
    const s = W(w.id);
    if (s <= 0) continue;
    if (!visible(v, xf, Math.min(w.a.x, w.b.x) - 20, Math.min(w.a.y, w.b.y) - 160, Math.abs(w.a.x - w.b.x) + 40, Math.abs(w.a.y - w.b.y) + 320)) continue;
    const on = val(path, w.from.node, w.from.pin, w.from.lo, w.from.hi) !== 0;
    const lit = on ? clamp01(s - 1) : 0;
    const p = s >= 1 ? w.path : partial(w.pts, easeOut(s));
    ctx.lineCap = 'round';
    if (lit > 0) {
      ctx.strokeStyle = rgba(COL.signal, 0.2 * lit * alpha);
      ctx.lineWidth = Math.max(w.bus ? 13 : 9, minLine * 3);
      ctx.stroke(p);
    }
    ctx.strokeStyle = mix(COL.trace, COL.signal, lit, alpha);
    ctx.lineWidth = Math.max(w.bus ? 5 : 2.5, minLine);
    ctx.stroke(p);
    // The value a bus carries, once it's lit.
    if (w.bus && s >= 1 && xf.k * 10 > 6) {
      const [x0, y0, x1, y1, x2, y2, x3, y3] = w.pts;
      const mx = (x0 + 3 * x1 + 3 * x2 + x3) / 8;
      const my = (y0 + 3 * y1 + 3 * y2 + y3) / 8;
      const vtx = String(val(path, w.from.node, w.from.pin, w.from.lo, w.from.hi));
      const tw = 14 + vtx.length * 7;
      rr(ctx, mx - tw / 2, my - 8, tw, 16, 8);
      ctx.fillStyle = COL.pcbDeep;
      ctx.globalAlpha = alpha;
      ctx.fill();
      ctx.lineWidth = 1.2;
      ctx.strokeStyle = mix(COL.trace, COL.signal, lit, alpha);
      ctx.stroke();
      ctx.globalAlpha = 1;
      text(v, xf, vtx, mx, my + 4, 11, rgba(COL.silk, alpha * (0.55 + 0.45 * lit)), 'center');
    }
  }

  for (const [id, g] of P.geoms) {
    const na = N(id) * alpha;
    if (na <= 0.002) continue;
    if (!visible(v, xf, g.x0 - 12, g.y0 - 12, g.w + 24, g.h + 24)) continue;
    const isFocal = look?.focal === id;
    const pop = N(id) < 1 ? 1 + 0.16 * (1 - easeOut(N(id))) : 1;
    const nodeXf: Xf = pop === 1 ? xf : { k: xf.k * pop, ox: xf.ox + g.node.x * xf.k * (1 - pop), oy: xf.oy + g.node.y * xf.k * (1 - pop) };
    apply(v, nodeXf);
    const frameA = isFocal ? look!.frame : 1;
    drawNode(v, nodeXf, P, path, g, na, frameA, power(id));
    // Pads and leads.
    if (frameA > 0) {
      for (const p of g.ports) {
        const feed = P.feeds.get(p.key);
        const litA = p.dir === 'in' ? (feed ? clamp01(W(feed) - 1) : 0) : power(id);
        const on = val(path, p.node, p.pin, p.lo, p.hi) !== 0 ? litA : 0;
        const a = na * frameA;
        ctx.lineCap = 'butt';
        ctx.strokeStyle = rgba(COL.lead, a);
        ctx.lineWidth = Math.min(Math.max(2, minLine), 3 / nodeXf.k);
        ctx.beginPath();
        ctx.moveTo(p.bx, p.by);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
        ctx.beginPath();
        // Pads stay pad-sized on screen while the camera is right up close.
        ctx.arc(p.x, p.y, Math.min(p.hi > p.lo ? 5.5 : 4.5, 7 / nodeXf.k), 0, Math.PI * 2);
        ctx.fillStyle = mix(COL.pad, COL.signal, on, a);
        ctx.fill();
        if (xf.k > 0.25) {
          ctx.lineWidth = 1.2;
          ctx.strokeStyle = COL.pcbDeep;
          ctx.stroke();
        }
      }
    }
    if (pop !== 1) apply(v, xf);
  }
}

function drawNode(v: View, xf: Xf, P: Prep, path: string, g: NodeGeom, a: number, frameA: number, power: number) {
  const ctx = v.ctx;
  const n = g.node as NodeDef;
  const silk = (x = 1) => rgba(COL.silk, x * a);
  if (n.kind === 'const') {
    rr(ctx, g.x0, g.y0, g.w, g.h, 6);
    ctx.fillStyle = COL.panel;
    ctx.globalAlpha = a;
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.strokeStyle = n.value ? rgba(COL.signal, a) : rgba([46, 74, 61], a);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    text(v, xf, String(n.value), n.x, n.y + 6, 18, silk(), 'center');
    return;
  }
  if (n.kind === 'in' || n.kind === 'out') {
    rr(ctx, g.x0, g.y0, g.w, g.h, 8);
    ctx.globalAlpha = a;
    ctx.fillStyle = COL.panel;
    ctx.fill();
    ctx.strokeStyle = COL.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.globalAlpha = 1;
    const value = val(path, n.id, 'v');
    const on = n.kind === 'in' ? 1 : power;
    if (n.width === 1) {
      const lit = value ? on : 0;
      if (n.kind === 'in') {
        text(v, xf, n.name, g.x0 + 14, n.y + 5, 15, silk());
        rr(ctx, g.x0 + g.w - 40, n.y - 10, 30, 20, 10);
        ctx.fillStyle = lit ? rgba(COL.signal, 0.25 * a) : rgba([11, 23, 18], a);
        ctx.fill();
        ctx.strokeStyle = mix([60, 90, 76], COL.signal, lit, a);
        ctx.lineWidth = 1.2;
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(lit ? g.x0 + g.w - 20 : g.x0 + g.w - 30, n.y, 7, 0, Math.PI * 2);
        ctx.fillStyle = mix([154, 163, 157], COL.signal, lit, a);
        ctx.fill();
      } else {
        text(v, xf, n.name, g.x0 + 10, n.y + 5, 15, silk());
        if (lit) {
          ctx.beginPath();
          ctx.arc(g.x0 + g.w - 20, n.y, 16, 0, Math.PI * 2);
          ctx.fillStyle = rgba(COL.led, 0.28 * lit * a);
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(g.x0 + g.w - 20, n.y, 8, 0, Math.PI * 2);
        ctx.fillStyle = mix(COL.ledOff, COL.led, lit, a);
        ctx.fill();
      }
      return;
    }
    const gutter = g.ports.length > 1 ? 34 : 0;
    const innerX = n.kind === 'out' ? g.x0 + gutter : g.x0;
    const innerW = g.w - gutter;
    const cell = 13;
    const rowX = innerX + (innerW - n.width * cell) / 2;
    text(v, xf, n.name, innerX + 12, g.y0 + 24, 15, silk());
    if (on > 0) text(v, xf, String(value), innerX + innerW - 12, g.y0 + 25, 22, n.kind === 'in' ? rgba(COL.signal, a * on) : silk(on), 'right');
    if (xf.k * cell < 2) return;
    for (let i = 0; i < n.width; i++) {
      const b = (value >> (n.width - 1 - i)) & 1;
      if (n.kind === 'in') {
        rr(ctx, rowX + i * cell + 1, g.y0 + 42, cell - 2, 18, 2);
        ctx.fillStyle = b ? rgba(COL.signal, 0.22 * a) : rgba([11, 23, 18], a);
        ctx.fill();
        ctx.lineWidth = 1;
        ctx.strokeStyle = b ? rgba(COL.signal, a) : rgba([60, 90, 76], a);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(rowX + i * cell + cell / 2, g.y0 + 46, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = mix(COL.ledOff, COL.led, b * on, a);
        ctx.fill();
      }
    }
    return;
  }

  // A chip: a gate symbol or a black package, with its own circuit inside when there's room.
  const t = REGISTRY[n.type];
  const screenW = g.w * xf.k;
  const lod = t.circuit ? smooth(36, 170, screenW) : 0;
  const inside = t.circuit ? Math.max(lod, v.xray * smooth(3, 10, screenW)) : 0;
  const shape = P.shapes.get(n.id);
  const outOn = t.outputs.length === 1 && t.outputs[0].width === 1 && val(path, n.id, t.outputs[0].name) !== 0 ? power : 0;
  const fa = a * frameA;
  // The body darkens the board under it, less so while you can see inside.
  const bodyA = fa * (1 - 0.72 * inside);
  ctx.globalAlpha = bodyA;
  if (shape) {
    ctx.fillStyle = t.shape === 'mux' ? COL.ic : COL.gate;
    ctx.fill(shape);
  } else {
    rr(ctx, g.x0, g.y0, g.w, g.h, 4);
    ctx.fillStyle = COL.ic;
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  if (inside > 0.01) {
    const I = interior(g, n.type);
    const sub: Xf = { k: xf.k * I.s, ox: xf.ox + I.tx * xf.k, oy: xf.oy + I.ty * xf.k };
    drawCircuit(v, prep(n.type), path ? `${path}/${n.id}` : n.id, sub, null, a * inside);
    apply(v, xf);
  }
  if (fa <= 0.002) return;
  // Keep outlines fine even while the camera is right up against them.
  ctx.lineWidth = Math.min(Math.max(shape && t.shape !== 'mux' ? 2 : 1.5, 0.7 / xf.k), 3 / xf.k);
  if (shape) {
    ctx.strokeStyle = t.shape === 'mux' ? rgba(COL.silk, 0.55 * fa) : mix(COL.silk, COL.signal, outOn, fa);
    ctx.stroke(shape);
    if (t.shape === 'not') {
      ctx.beginPath();
      ctx.arc(g.x0 + g.w - 5, n.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = COL.gate;
      ctx.globalAlpha = fa;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.stroke();
    }
    if (t.shape === 'mux') text(v, xf, t.name, n.x + 4, n.y + 4, 10, rgba(COL.silk, 0.55 * fa * (1 - lod)), 'center');
    return;
  }
  rr(ctx, g.x0, g.y0, g.w, g.h, 4);
  ctx.strokeStyle = inside > 0.5 ? rgba(COL.silk, 0.22 * fa) : rgba([58, 66, 62], fa);
  ctx.stroke();
  const labelA = fa * Math.max(1 - smooth(0.6, 0.95, lod), 0.9 * v.xray * smooth(30, 60, screenW));
  if (labelA > 0.01) {
    ctx.beginPath();
    ctx.arc(n.x, g.y0, 7, 0, Math.PI);
    ctx.fillStyle = `rgba(14,17,16,${labelA})`;
    ctx.fill();
    if (inside > 0.3) {
      // Keep the name readable over the circuitry inside.
      ctx.font = `600 14px ${FONT}`;
      ctx.letterSpacing = '1.1px';
      const tw = ctx.measureText(t.name).width + 14;
      rr(ctx, n.x - tw / 2, g.y0 + 11, tw, 18, 4);
      ctx.fillStyle = `rgba(20,24,22,${0.85 * labelA})`;
      ctx.fill();
    }
    text(v, xf, t.name, n.x, g.y0 + 24, 14, rgba(COL.silk, labelA), 'center', 600, 1.1);
    if (inside < 0.5) for (const p of g.ports) {
      if (p.side === 'left' || p.side === 'right') text(v, xf, p.label, p.side === 'left' ? p.bx + 7 : p.bx - 7, p.y + 3.5, 10, rgba(COL.silk, 0.55 * labelA), p.side === 'left' ? 'left' : 'right', 500);
      else text(v, xf, p.label, p.x + 7, (p.y + p.by) / 2 + (p.side === 'top' ? -2 : 9), 10, rgba(COL.silk, 0.55 * labelA), 'left', 500);
    }
  }
}

// ------------------------------------------------------------------ camera

interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

function fitZ(r: Rect, vw: number, vh: number) {
  return Math.min(vw / r.w, vh / r.h);
}

/** Zooms between two framings so the motion feels even at every scale. */
function zoomBetween(a: Rect, b: Rect, u: number, vw: number, vh: number) {
  const z0 = fitZ(a, vw, vh);
  const z1 = fitZ(b, vw, vh);
  const z = Math.exp(Math.log(z0) + (Math.log(z1) - Math.log(z0)) * u);
  const w = z0 === z1 ? u : (1 / z - 1 / z0) / (1 / z1 - 1 / z0);
  const cx = a.x + a.w / 2 + (b.x + b.w / 2 - (a.x + a.w / 2)) * w;
  const cy = a.y + a.h / 2 + (b.y + b.h / 2 - (a.y + a.h / 2)) * w;
  return { k: z, ox: vw / 2 - cx * z, oy: vh / 2 - cy * z };
}

/** The rectangle a level's whole board fills, in its parent's coordinates. */
function focalRect(level: number): Rect {
  const P = prep(STORY[level].chip);
  const g = P.geoms.get(STORY[level].focal)!;
  const inner = prep(STORY[level - 1].chip).box;
  const I = interior(g, STORY[level - 1].chip);
  return { x: I.tx + inner.x * I.s, y: I.ty + inner.y * I.s, w: inner.w * I.s, h: inner.h * I.s };
}

// ------------------------------------------------------------------ the calculator case

function deviceGeom() {
  const b = prep('CALC').box;
  const side = 120;
  const top = 560;
  const bottom = 130;
  const body = { x: b.x - side, y: b.y - top, w: b.w + side * 2, h: b.h + top + bottom };
  const lcd = { x: b.x + 30, y: body.y + 170, w: b.w - 60, h: 300 };
  return { board: b, body, lcd };
}

const KEYS: [string, string][] = [
  ['7', ''], ['8', ''], ['9', ''], ['÷', 'op'],
  ['4', ''], ['5', ''], ['6', ''], ['×', 'op'],
  ['1', ''], ['2', ''], ['3', ''], ['−', 'op'],
  ['C', 'fn'], ['0', ''], ['=', 'eq'], ['+', 'op'],
];

function drawDevice(v: View, xf: Xf, caseA: number, plate: number, lcdT: number) {
  const ctx = v.ctx;
  const { board: b, body, lcd } = deviceGeom();
  apply(v, xf);
  if (caseA > 0) {
    // The case, with a window cut where the board sits.
    const grad = ctx.createLinearGradient(body.x, body.y, body.x + body.w * 0.3, body.y + body.h);
    grad.addColorStop(0, '#2f3532');
    grad.addColorStop(1, '#171a18');
    ctx.globalAlpha = caseA;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = 90 * xf.k * v.dpr;
    ctx.shadowOffsetY = 40 * xf.k * v.dpr;
    const shell = new Path2D();
    shell.roundRect(body.x, body.y, body.w, body.h, 110);
    shell.roundRect(b.x, b.y, b.w, b.h, 30);
    ctx.fillStyle = grad;
    ctx.fill(shell, 'evenodd');
    ctx.restore();
    ctx.globalAlpha = caseA;
    // Bezel around the window.
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#0c0f0d';
    rr(ctx, b.x - 5, b.y - 5, b.w + 10, b.h + 10, 34);
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    rr(ctx, body.x + 3, body.y + 3, body.w - 6, body.h - 6, 107);
    ctx.stroke();
    // Brand and display.
    text(v, xf, 'CALC-8', body.x + 150, body.y + 118, 64, rgba(COL.silk, caseA), 'left', 600, 8);
    text(v, xf, '2,305 gates', body.x + body.w - 150, body.y + 118, 40, rgba(COL.silk, 0.55 * caseA), 'right', 500);
    rr(ctx, lcd.x, lcd.y, lcd.w, lcd.h, 28);
    ctx.fillStyle = lcdT > 0 ? mix([118, 128, 100], [182, 195, 155], clamp01(lcdT * 3), caseA) : rgba([118, 128, 100], caseA);
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.35)';
    ctx.stroke();
    ctx.globalAlpha = 1;
    if (lcdT > 0) {
      const ink = (x: number) => `rgba(28,36,22,${x * caseA})`;
      const typed = SUM.text.slice(0, Math.ceil(clamp01(lcdT / 0.45) * SUM.text.length));
      text(v, xf, typed, lcd.x + lcd.w - 50, lcd.y + 95, 64, ink(0.75), 'right', 500);
      const ans = smooth(0.55, 0.75, lcdT);
      if (ans > 0) text(v, xf, `= ${SUM.answer}`, lcd.x + lcd.w - 50, lcd.y + 245, 150, ink(ans), 'right', 600);
    }
  }
  if (plate > 0) {
    // The keypad closes over the board.
    const gap = 34;
    const kw = (b.w - gap * 5) / 4;
    const kh = (b.h - gap * 5) / 4;
    ctx.globalAlpha = smooth(0, 0.5, plate) * caseA;
    rr(ctx, b.x, b.y, b.w, b.h, 30);
    ctx.fillStyle = '#202522';
    ctx.fill();
    ctx.globalAlpha = 1;
    KEYS.forEach(([k, kind], i) => {
      const r = Math.floor(i / 4);
      const c = i % 4;
      const ka = smooth(0.15 + r * 0.12, 0.45 + r * 0.12, plate) * caseA;
      if (ka <= 0) return;
      const x = b.x + gap + c * (kw + gap);
      const y = b.y + gap + r * (kh + gap) - (1 - ka) * 30;
      ctx.globalAlpha = ka;
      rr(ctx, x, y + 10, kw, kh, 26);
      ctx.fillStyle = '#141715';
      ctx.fill();
      rr(ctx, x, y, kw, kh, 26);
      ctx.fillStyle = kind === 'op' ? '#24493a' : kind === 'eq' ? '#ffd36a' : kind === 'fn' ? '#6b2a22' : '#3a403c';
      ctx.fill();
      ctx.globalAlpha = 1;
      text(v, xf, k, x + kw / 2, y + kh / 2 + 30, 84, kind === 'eq' ? `rgba(29,26,14,${ka})` : rgba(COL.silk, ka), 'center', 600);
    });
  }
}

/** Erases the frame toward transparent, for the loop's fade between runs. */
function fadeOut(v: View, amount: number) {
  if (amount <= 0) return;
  const ctx = v.ctx;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fillStyle = `rgba(0,0,0,${amount})`;
  ctx.fillRect(0, 0, v.vw * v.dpr, v.vh * v.dpr);
  ctx.globalCompositeOperation = 'source-over';
}

// ------------------------------------------------------------------ public API

export interface Frame {
  /** Index into `chapters` of the board on screen, or `chapters.length` for the case. */
  chapter: number;
  /** Gates in the biggest part on screen so far. */
  gates: number;
}

export const film = {
  duration: TL.duration,
  chapters: TL.levels.map((l): Chapter => ({ chip: l.chip, title: l.title, gates: l.gates, start: l.start, end: l.end })),
  finale: TL.finale,

  /** Draws the frame at time t (seconds) into a canvas of vw × vh CSS pixels. */
  draw(ctx: CanvasRenderingContext2D, vw: number, vh: number, dpr: number, t: number): Frame {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, vw * dpr, vh * dpr);
    const v: View = { ctx, dpr, vw, vh, xray: 0 };
    const F = TL.finale;
    const levels = TL.levels;
    // Leave a margin so boards don't touch the edges.
    const pad = (r: Rect, m: number) => ({ x: r.x - r.w * m, y: r.y - r.h * m, w: r.w * (1 + 2 * m), h: r.h * (1 + 2 * m) });
    const M = vw < 600 ? 0.02 : 0.05;

    if (t < F.start) {
      const i = Math.max(0, levels.findIndex((l) => t < l.end));
      const L = levels[i];
      const P = prep(L.chip);
      const zp = i === 0 ? 1 : clamp01((t - L.start) / (L.zoomEnd - L.start));
      const camera = i === 0 ? zoomBetween(pad(P.box, M), pad(P.box, M), 0, vw, vh) : zoomBetween(pad(focalRect(i), M), pad(P.box, M), easeInOut(zp), vw, vh);
      const look: Look = {
        focal: L.focal,
        frame: i === 0 ? 1 : smooth(0.2, 0.55, zp),
        node: (id) => {
          if (id === L.focal) return 1;
          const e = L.events.get(`n:${id}`);
          if (e !== undefined) return clamp01((t - e) / 0.28);
          // Terminals and constants arrive as the camera pulls back.
          return i === 0 ? 1 : smooth(0.55, 0.95, zp);
        },
        wire: (id) => {
          const e = L.events.get(`w:${id}`);
          return e === undefined ? 0 : Math.max(0, Math.min(2, (t - e) / 0.32));
        },
      };
      drawCircuit(v, P, L.path, camera, look, 1);
      // Fade in from the end of the previous loop.
      if (i === 0) fadeOut(v, 1 - smooth(0, 0.35, t));
      let gates = i === 0 ? 0 : levels[i - 1].gates;
      if (i === 0) {
        const placed = [...L.events.keys()].filter((k) => k.startsWith('n:') && (L.events.get(k) ?? 0) <= t).length;
        gates = placed;
      } else if (t >= L.zoomEnd) gates = L.gates;
      return { chapter: i, gates };
    }

    // The finale: see through every chip, then pull back to find it all inside a calculator.
    const P = prep('CALC');
    const dev = deviceGeom();
    v.xray = easeInOut(clamp01((t - F.start) / (F.xrayEnd - F.start)));
    const out = easeInOut(clamp01((t - F.xrayEnd) / (F.outEnd - F.xrayEnd)));
    const fit = pad(P.box, M);
    const end = pad(dev.body, vw < 600 ? 0.04 : 0.11);
    const camera = zoomBetween(fit, end, out, vw, vh);
    const plate = clamp01((t - F.outEnd) / (F.closeEnd - F.outEnd));
    if (plate < 1) drawCircuit(v, P, '', camera, null, 1);
    drawDevice(v, camera, smooth(0.08, 0.6, out), plate, clamp01((t - F.closeEnd + 0.2) / 1.6));
    fadeOut(v, smooth(TL.duration - FINALE.fade, TL.duration, t));
    return { chapter: levels.length, gates: levels[levels.length - 1].gates };
  },
};
