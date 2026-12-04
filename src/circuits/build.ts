// Small helpers for writing circuits compactly.

import type { ChipNode, ConstNode, Endpoint, InNode, OutNode, PinSpec, Side, WireDef } from '../sim/types';
import { TERMINAL_PIN } from '../sim/types';

/** "node", "node[3]", "node[1:7]", "node.pin", "node.pin[0]", "node.pin[1:7]" */
export function ep(s: string): Endpoint {
  const m = /^([\w]+)(?:\.([\w]+))?(?:\[(\d+)(?::(\d+))?\])?$/.exec(s);
  if (!m) throw new Error(`Bad endpoint ${s}`);
  const [, node, pin, lo, hi] = m;
  const e: Endpoint = { node, pin: pin ?? TERMINAL_PIN };
  if (lo !== undefined) {
    e.lo = Number(lo);
    e.hi = hi !== undefined ? Number(hi) : Number(lo);
  }
  return e;
}

export function w(id: string, from: string, to: string): WireDef {
  return { id, from: ep(from), to: ep(to) };
}

export function inp(id: string, name: string, width: number, x: number, y: number, extra: Partial<InNode> = {}): InNode {
  return { id, kind: 'in', name, width, x, y, ...extra };
}

export function out(id: string, name: string, width: number, x: number, y: number, extra: Partial<OutNode> = {}): OutNode {
  return { id, kind: 'out', name, width, x, y, ...extra };
}

export function chip(id: string, type: string, x: number, y: number, extra: Partial<ChipNode> = {}): ChipNode {
  return { id, kind: 'chip', type, x, y, ...extra };
}

export function konst(id: string, value: 0 | 1, x: number, y: number): ConstNode {
  return { id, kind: 'const', value, x, y };
}

export function pin(name: string, width: number, side: Side): PinSpec {
  return { name, width, side };
}

export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
