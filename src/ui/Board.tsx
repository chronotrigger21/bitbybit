import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { Circuit, NodeDef, WireDef } from '../sim/types';
import { readPin, type Compiled, type Registry } from '../sim/compile';
import { bounds, endpointKey, GUTTER, layoutCircuit, loosePath, type NodeGeom, type Port, wirePath } from './geometry';

export interface Sim {
  compiled: Compiled;
  values: Uint8Array;
  path: string;
}

export interface BoardApi {
  toBoard(clientX: number, clientY: number): { x: number; y: number } | null;
  geoms: Map<string, NodeGeom>;
}

interface Props {
  circuit: Circuit;
  reg: Registry;
  placed: Set<string> | 'all';
  wired: Set<string> | 'all';
  pendingPlace?: Set<string>;
  pendingWires?: Set<string>;
  sim: Sim | null;
  onInput?: (nodeId: string, value: number) => void;
  onWire?: (wireId: string) => void;
  onPeek?: (nodeId: string) => void;
  ripple?: boolean;
  /** Ghost to highlight while a part is being dragged over the board. */
  dropTarget?: string | null;
  apiRef?: { current: BoardApi | null };
  label?: string;
  /** Smallest zoom before the board scrolls instead of shrinking. */
  minScale?: number;
}

const has = (s: Set<string> | 'all', id: string) => s === 'all' || s.has(id);

export function Board(props: Props) {
  const { circuit, reg, placed, wired, sim } = props;
  const svgRef = useRef<SVGSVGElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const el = wrapRef.current!;
    const ro = new ResizeObserver(() => setRoom({ w: el.clientWidth, h: el.clientHeight }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const geoms = useMemo(() => layoutCircuit(circuit, reg), [circuit, reg]);
  const narrow = room.w > 0 && room.w < 700;
  const box = useMemo(() => bounds(geoms.values(), narrow ? 16 : 36, narrow ? 0 : 860, narrow ? 0 : 520), [geoms, narrow]);
  const portMap = useMemo(() => {
    const m = new Map<string, Port>();
    for (const g of geoms.values()) for (const p of g.ports) m.set(p.key, p);
    return m;
  }, [geoms]);
  const wireEnds = useMemo(() => {
    const m = new Map<string, [string, string]>();
    for (const w of circuit.wires) m.set(w.id, [endpointKey(w.from, circuit, reg), endpointKey(w.to, circuit, reg)]);
    return m;
  }, [circuit, reg]);

  const toBoard = (cx: number, cy: number) => {
    const svg = svgRef.current;
    if (!svg) return null;
    const r = svg.getBoundingClientRect();
    if (cx < r.left || cx > r.right || cy < r.top || cy > r.bottom) return null;
    const ctm = svg.getScreenCTM();
    if (!ctm) return null;
    const p = new DOMPoint(cx, cy).matrixTransform(ctm.inverse());
    return { x: p.x, y: p.y };
  };
  if (props.apiRef) props.apiRef.current = { toBoard, geoms };

  const isPlaced = (id: string) => has(placed, id);
  const val = (node: string, pin: string, lo?: number, hi?: number) =>
    sim ? readPin(sim.compiled, sim.values, sim.path, node, pin, lo, hi) ?? 0 : 0;

  // Wires the learner can draw right now, indexed by port.
  const active = useMemo(() => {
    const byPort = new Map<string, { wire: string; other: string }[]>();
    for (const w of circuit.wires) {
      if (!props.pendingWires?.has(w.id) || has(wired, w.id)) continue;
      if (!isPlaced(w.from.node) || !isPlaced(w.to.node)) continue;
      const [a, b] = wireEnds.get(w.id)!;
      for (const [p, q] of [
        [a, b],
        [b, a],
      ]) {
        if (!byPort.has(p)) byPort.set(p, []);
        byPort.get(p)!.push({ wire: w.id, other: q });
      }
    }
    return byPort;
  }, [circuit, props.pendingWires, wired, placed, wireEnds]);

  // Signal depth of each node, so changes visibly ripple through the board.
  const rank = useMemo(() => {
    const r = new Map<string, number>();
    const incoming = new Map<string, string[]>();
    for (const w of circuit.wires) {
      if (!has(wired, w.id)) continue;
      if (!incoming.has(w.to.node)) incoming.set(w.to.node, []);
      incoming.get(w.to.node)!.push(w.from.node);
    }
    const visit = (id: string, depth = 0): number => {
      if (r.has(id)) return r.get(id)!;
      if (depth > 200) return 0;
      const srcs = incoming.get(id) ?? [];
      const n = circuit.nodes.find((x) => x.id === id);
      const v = n?.kind === 'chip' ? 1 + Math.max(0, ...srcs.map((s) => visit(s, depth + 1))) : n?.kind === 'out' ? Math.max(0, ...srcs.map((s) => visit(s, depth + 1))) : 0;
      r.set(id, v);
      return v;
    };
    for (const n of circuit.nodes) visit(n.id);
    return r;
  }, [circuit, wired]);

  const [drag, setDrag] = useState<{ from: Port; x: number; y: number; moved: boolean; sx: number; sy: number } | null>(null);
  const [armed, setArmed] = useState<{ from: Port; x: number; y: number } | null>(null);

  const tryComplete = (from: Port, x: number, y: number) => {
    const svg = svgRef.current;
    const scale = svg?.getScreenCTM()?.a ?? 1;
    const radius = 34 / scale;
    let best: { wire: string; d: number } | null = null;
    for (const c of active.get(from.key) ?? []) {
      const p = portMap.get(c.other)!;
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < radius && (!best || d < best.d)) best = { wire: c.wire, d };
    }
    if (best) props.onWire?.(best.wire);
    return !!best;
  };

  const onPortDown = (e: PointerEvent, p: Port) => {
    if (!active.has(p.key) && !armed) return;
    e.stopPropagation();
    e.preventDefault();
    if (armed) {
      if (active.get(armed.from.key)?.some((c) => c.other === p.key)) {
        tryComplete(armed.from, p.x, p.y);
        setArmed(null);
        return;
      }
      setArmed(null);
      if (!active.has(p.key)) return;
    }
    const pt = toBoard(e.clientX, e.clientY);
    if (!pt) return;
    (e.currentTarget as Element).releasePointerCapture?.(e.pointerId);
    svgRef.current?.setPointerCapture(e.pointerId);
    setDrag({ from: p, x: pt.x, y: pt.y, moved: false, sx: e.clientX, sy: e.clientY });
  };

  const onMove = (e: PointerEvent) => {
    if (!drag && !armed) return;
    const svg = svgRef.current;
    const ctm = svg?.getScreenCTM();
    if (!ctm) return;
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse());
    if (drag) setDrag({ ...drag, x: p.x, y: p.y, moved: drag.moved || Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 6 });
    else if (armed) setArmed({ ...armed, x: p.x, y: p.y });
  };

  const onUp = () => {
    if (!drag) return;
    if (drag.moved) tryComplete(drag.from, drag.x, drag.y);
    else setArmed({ from: drag.from, x: drag.x, y: drag.y });
    setDrag(null);
  };

  const dangling = drag ?? armed;
  const targets = new Set<string>();
  if (dangling) for (const c of active.get(dangling.from.key) ?? []) targets.add(c.other);

  const renderWire = (w: WireDef, kind: 'done' | 'guide') => {
    const [ka, kb] = wireEnds.get(w.id)!;
    const a = portMap.get(ka)!;
    const b = portMap.get(kb)!;
    const width = (w.from.hi ?? a.hi) - (w.from.lo ?? a.lo) + 1;
    const d = wirePath(a, b);
    if (kind === 'guide') return <path key={`g-${w.id}`} class={`wire-guide ${width > 1 ? 'bus' : ''}`} d={d} />;
    const v = val(w.from.node, w.from.pin, w.from.lo ?? a.lo, w.from.hi ?? a.hi);
    const lit = v !== 0;
    const delay = props.ripple ? (rank.get(w.from.node) ?? 0) * 70 : 0;
    const mid = bezierMid(a, b);
    const toWidth = b.hi - b.lo + 1;
    return (
      <g key={w.id} class={`wire ${lit ? 'lit' : ''} ${width > 1 || toWidth > 1 ? 'bus' : ''}`} style={{ '--d': `${delay}ms` }}>
        <path class="wire-glow" d={d} />
        <path class="wire-core" d={d} />
        {width > 1 && (
          <g class="bus-tag" transform={`translate(${mid.x},${mid.y})`}>
            <rect x={-tagW(v) / 2} y={-8} width={tagW(v)} height={16} rx={8} />
            <text y={4}>{v}</text>
          </g>
        )}
        {width === 1 && toWidth > 1 && (
          <g class="bus-tag fan" transform={`translate(${mid.x},${mid.y})`}>
            <rect x={-13} y={-8} width={26} height={16} rx={8} />
            <text y={4}>×{toWidth}</text>
          </g>
        )}
      </g>
    );
  };

  const placedNodes = circuit.nodes.filter((n) => isPlaced(n.id));
  const unplaced = circuit.nodes.filter((n) => !isPlaced(n.id));

  // Fit the board, but never shrink it past readability: scroll instead.
  let scale = Math.min(1.3, room.w / box.w, room.h / box.h);
  const MIN = props.minScale ?? 0.8;
  if (scale < MIN) scale = Math.min(MIN, room.w / box.w);
  if (!(scale > 0)) scale = 1;

  return (
    <div class="board-wrap" ref={wrapRef}>
    <svg
      ref={svgRef}
      class={`board ${dangling ? 'wiring' : ''}`}
      width={box.w * scale}
      height={box.h * scale}
      viewBox={`${box.x} ${box.y} ${box.w} ${box.h}`}
      preserveAspectRatio="xMidYMid meet"
      onPointerMove={onMove}
      onPointerUp={onUp}
      onPointerDown={() => armed && setArmed(null)}
      role="img"
      aria-label={props.label ?? 'Circuit board'}
    >
      <g class="footprints">
        {unplaced.map((n) => (
          <Footprint key={n.id} g={geoms.get(n.id)!} reg={reg} current={!!props.pendingPlace?.has(n.id)} hot={props.dropTarget === n.id} />
        ))}
      </g>
      <g class="wires">
        {circuit.wires.filter((w) => has(wired, w.id) && isPlaced(w.from.node) && isPlaced(w.to.node)).map((w) => renderWire(w, 'done'))}
        {circuit.wires
          .filter((w) => props.pendingWires?.has(w.id) && !has(wired, w.id) && isPlaced(w.from.node) && isPlaced(w.to.node))
          .map((w) => renderWire(w, 'guide'))}
      </g>
      <g class="nodes">
        {placedNodes.map((n) => (
          <NodeView key={n.id} g={geoms.get(n.id)!} reg={reg} val={val} onInput={props.onInput} onPeek={props.onPeek} />
        ))}
      </g>
      <g class="ports">
        {placedNodes.flatMap((n) =>
          geoms.get(n.id)!.ports.map((p) => {
            const pending = active.has(p.key);
            const target = targets.has(p.key);
            const lit = val(p.node, p.pin, p.lo, p.hi) !== 0;
            return (
              <g key={p.key} class={`port ${pending ? 'pending' : ''} ${target ? 'target' : ''} ${lit ? 'lit' : ''} ${dangling?.from.key === p.key ? 'source' : ''}`}>
                <line class="lead" x1={p.bx} y1={p.by} x2={p.x} y2={p.y} />
                <circle class="pad" cx={p.x} cy={p.y} r={p.hi > p.lo ? 5.5 : 4.5} />
                {(pending || target) && <circle class="ring" cx={p.x} cy={p.y} r={10} />}
                <circle class="hit" cx={p.x} cy={p.y} r={14} onPointerDown={(e) => onPortDown(e as PointerEvent, p)} />
              </g>
            );
          }),
        )}
      </g>
      {dangling && <path class="wire-dangling" d={loosePath(dangling.from, dangling.x, dangling.y)} />}
    </svg>
    </div>
  );
}

const tagW = (v: number) => 14 + String(v).length * 7;

function bezierMid(a: Port, b: Port) {
  // Matches wirePath's control points closely enough for a label.
  const d = wirePath(a, b).match(/-?[\d.]+/g)!.map(Number);
  const [x0, y0, x1, y1, x2, y2, x3, y3] = d;
  return { x: (x0 + 3 * x1 + 3 * x2 + x3) / 8, y: (y0 + 3 * y1 + 3 * y2 + y3) / 8 };
}

// ---------------------------------------------------------------- shapes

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

function Footprint({ g, reg, current, hot }: { g: NodeGeom; reg: Registry; current: boolean; hot: boolean }) {
  const n = g.node;
  const shape = n.kind === 'chip' ? reg[n.type].shape : 'box';
  const name = n.kind === 'chip' ? reg[n.type].name : '';
  return (
    <g class={`footprint ${current ? 'current' : ''} ${hot ? 'hot' : ''}`}>
      {shape === 'box' ? (
        <rect x={g.x0} y={g.y0} width={g.w} height={g.h} rx={5} />
      ) : (
        <path d={gatePath(shape, g.x0, g.y0, g.w, g.h)} />
      )}
      {g.ports.map((p) => (
        <circle key={p.key} cx={p.x} cy={p.y} r={3.5} />
      ))}
      {current && (
        <text x={n.x} y={g.y0 + g.h + 20} class="footprint-label">
          {name}
        </text>
      )}
    </g>
  );
}

interface NodeViewProps {
  g: NodeGeom;
  reg: Registry;
  val: (node: string, pin: string, lo?: number, hi?: number) => number;
  onInput?: (id: string, v: number) => void;
  onPeek?: (id: string) => void;
}

function NodeView({ g, reg, val, onInput, onPeek }: NodeViewProps) {
  const n = g.node;
  if (n.kind === 'in') return <InputView g={g} n={n} value={val(n.id, 'v')} onInput={onInput} />;
  if (n.kind === 'out') return <OutputView g={g} n={n} value={val(n.id, 'v')} />;
  if (n.kind === 'const')
    return (
      <g class={`node const seat ${n.value ? 'lit' : ''}`}>
        <rect x={g.x0} y={g.y0} width={g.w} height={g.h} rx={6} />
        <text x={n.x} y={n.y + 6} class="const-v">
          {n.value}
        </text>
      </g>
    );
  return <ChipView g={g} n={n} reg={reg} onPeek={onPeek} val={val} />;
}

function ChipView({ g, n, reg, onPeek, val }: { g: NodeGeom; n: Extract<NodeDef, { kind: 'chip' }>; reg: Registry; onPeek?: (id: string) => void; val: NodeViewProps['val'] }) {
  const t = reg[n.type];
  const canPeek = !!t.circuit && !!onPeek;
  const out = t.outputs.length === 1 && t.outputs[0].width === 1 ? val(n.id, t.outputs[0].name) : 0;
  const common = {
    class: `node chip seat shape-${t.shape} ${canPeek ? 'peekable' : ''} ${out ? 'on' : ''}`,
    onClick: canPeek ? () => onPeek!(n.id) : undefined,
  };
  if (t.shape !== 'box') {
    const showLabels = t.shape === 'mux';
    return (
      <g {...common}>
        <title>{canPeek ? `${t.title}: click to look inside` : t.title}</title>
        <path class="body" d={gatePath(t.shape, g.x0, g.y0, g.w, g.h)} />
        {t.shape === 'not' && <circle class="body bubble" cx={g.x0 + g.w - 5} cy={n.y} r={4.5} />}
        {t.shape === 'mux' ? (
          <text class="chip-name small" x={n.x + 4} y={g.ports.filter((p) => p.side === 'left').length > 2 ? g.y0 + 34 : n.y + 4}>
            {t.name}
          </text>
        ) : null}
        {showLabels &&
          g.ports.map((p) =>
            p.side === 'right' && g.ports.filter((q) => q.side === 'right').length === 1 ? null : p.side === 'left' || p.side === 'right' ? (
              <text key={p.key} class={`pin-label ${p.side}`} x={p.side === 'left' ? p.bx + 6 : p.bx - 6} y={p.y + 3.5}>
                {p.label}
              </text>
            ) : (
              <text key={p.key} class="pin-label" x={p.x + 7} y={(p.y + p.by) / 2 + (p.side === 'top' ? -2 : 9)}>
                {p.label}
              </text>
            ),
          )}
        {canPeek && <PeekBadge x={g.x0 + g.w - 4} y={g.y0 + 2} />}
      </g>
    );
  }
  return (
    <g {...common}>
      <title>{canPeek ? `${t.title}: click to look inside` : t.title}</title>
      <rect class="body" x={g.x0} y={g.y0} width={g.w} height={g.h} rx={4} />
      <path class="notch" d={`M${n.x - 7},${g.y0} a7,7 0 0 0 14,0`} />
      <text class="chip-name" x={n.x} y={g.y0 + 24}>
        {t.name}
      </text>
      {g.ports.map((p) => {
        if (p.side === 'left' || p.side === 'right')
          return (
            <text key={p.key} class={`pin-label ${p.side}`} x={p.side === 'left' ? p.bx + 7 : p.bx - 7} y={p.y + 3.5}>
              {p.label}
            </text>
          );
        return (
          <text key={p.key} class="pin-label" x={p.x + 7} y={(p.y + p.by) / 2 + (p.side === 'top' ? -2 : 9)}>
            {p.label}
          </text>
        );
      })}
      {canPeek && <PeekBadge x={g.x0 + g.w - 4} y={g.y0 + 4} />}
    </g>
  );
}

function PeekBadge({ x, y }: { x: number; y: number }) {
  return (
    <g class="peek-badge" transform={`translate(${x - 14},${y})`}>
      <circle cx={7} cy={7} r={4.2} />
      <line x1={10} y1={10} x2={13.5} y2={13.5} />
    </g>
  );
}

function bitsOf(v: number, width: number) {
  return Array.from({ length: width }, (_, i) => (v >> (width - 1 - i)) & 1);
}

function InputView({ g, n, value, onInput }: { g: NodeGeom; n: Extract<NodeDef, { kind: 'in' }>; value: number; onInput?: (id: string, v: number) => void }) {
  const interactive = !!onInput;
  const set = (v: number) => onInput?.(n.id, ((v % 2 ** n.width) + 2 ** n.width) % 2 ** n.width);
  if (n.width === 1) {
    return (
      <g class={`node terminal switch seat ${value ? 'lit' : ''} ${interactive ? 'interactive' : ''}`} onClick={() => set(value ^ 1)}>
        <title>{interactive ? `Input ${n.name}: click to flip` : `Input ${n.name}`}</title>
        <rect class="panel" x={g.x0} y={g.y0} width={g.w} height={g.h} rx={8} />
        <text class="term-name" x={g.x0 + 14} y={n.y + 5}>
          {n.name}
        </text>
        <rect class="track" x={g.x0 + g.w - 40} y={n.y - 10} width={30} height={20} rx={10} />
        <circle class="knob" cx={value ? g.x0 + g.w - 20 : g.x0 + g.w - 30} cy={n.y} r={7} />
      </g>
    );
  }
  const gutter = g.ports.length > 1 ? GUTTER : 0;
  const innerW = g.w - gutter;
  const cell = 13;
  const bits = bitsOf(value, n.width);
  const rowX = g.x0 + (innerW - n.width * cell) / 2;
  const rowY = g.y0 + 42;
  return (
    <g class={`node terminal bank seat ${interactive ? 'interactive' : ''}`}>
      <rect class="panel" x={g.x0} y={g.y0} width={g.w} height={g.h} rx={8} />
      <text class="term-name" x={g.x0 + 12} y={g.y0 + 24}>
        {n.name}
      </text>
      <text class="term-value" x={g.x0 + innerW - 12} y={g.y0 + 25}>
        {value}
      </text>
      {bits.map((b, i) => (
        <g key={i} class={`bit ${b ? 'lit' : ''}`} onClick={() => set(value ^ (1 << (n.width - 1 - i)))}>
          <title>{`Bit ${n.width - 1 - i} (worth ${2 ** (n.width - 1 - i)})`}</title>
          <rect x={rowX + i * cell + 1} y={rowY} width={cell - 2} height={18} rx={2} />
          <text x={rowX + i * cell + cell / 2} y={rowY + 13}>
            {b}
          </text>
        </g>
      ))}
      {interactive && (
        <g class="steppers">
          <g class="step" onClick={() => set(value - 1)}>
            <title>Subtract 1</title>
            <rect x={g.x0 + innerW / 2 - 34} y={rowY + 26} width={30} height={20} rx={4} />
            <text x={g.x0 + innerW / 2 - 19} y={rowY + 40}>
              −
            </text>
          </g>
          <g class="step" onClick={() => set(value + 1)}>
            <title>Add 1</title>
            <rect x={g.x0 + innerW / 2 + 4} y={rowY + 26} width={30} height={20} rx={4} />
            <text x={g.x0 + innerW / 2 + 19} y={rowY + 40}>
              +
            </text>
          </g>
        </g>
      )}
      {gutter > 0 &&
        g.ports.map((p) => (
          <text key={p.key} class="tap-label" x={g.x0 + g.w - 6} y={p.y + 3.5}>
            {p.label}
          </text>
        ))}
    </g>
  );
}

function OutputView({ g, n, value }: { g: NodeGeom; n: Extract<NodeDef, { kind: 'out' }>; value: number }) {
  if (n.width === 1) {
    return (
      <g class={`node terminal lamp seat ${value ? 'lit' : ''}`}>
        <rect class="panel" x={g.x0} y={g.y0} width={g.w} height={g.h} rx={8} />
        <circle class="led-glow" cx={g.x0 + g.w - 20} cy={n.y} r={16} />
        <circle class="led" cx={g.x0 + g.w - 20} cy={n.y} r={8} />
        <text class="term-name" x={g.x0 + 10} y={n.y + 5}>
          {n.name}
        </text>
      </g>
    );
  }
  const gutter = g.ports.length > 1 ? GUTTER : 0;
  const innerX = g.x0 + gutter;
  const innerW = g.w - gutter;
  const cell = 13;
  const bits = bitsOf(value, n.width);
  const rowX = innerX + (innerW - n.width * cell) / 2;
  const rowY = g.y0 + 46;
  const signedV = value >= 2 ** (n.width - 1) ? value - 2 ** n.width : value;
  return (
    <g class="node terminal readout seat">
      <rect class="panel" x={g.x0} y={g.y0} width={g.w} height={g.h} rx={8} />
      <text class="term-name" x={innerX + 12} y={g.y0 + 24}>
        {n.name}
      </text>
      <text class="term-value" x={innerX + innerW - 12} y={g.y0 + 25}>
        {value}
      </text>
      {bits.map((b, i) => (
        <circle key={i} class={`led small ${b ? 'lit' : ''}`} cx={rowX + i * cell + cell / 2} cy={rowY} r={4.5} />
      ))}
      {n.signed && (
        <text class="signed" x={innerX + innerW / 2} y={rowY + 28}>
          as a signed number: {signedV < 0 ? `−${-signedV}` : signedV}
        </text>
      )}
      {gutter > 0 &&
        g.ports.map((p) => (
          <text key={p.key} class="tap-label left" x={g.x0 + 6} y={p.y + 3.5}>
            {p.label}
          </text>
        ))}
    </g>
  );
}
