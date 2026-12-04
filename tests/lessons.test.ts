import { describe, expect, it } from 'vitest';
import { LESSONS } from '../src/circuits/lessons';
import { REGISTRY } from '../src/circuits/chips';

describe('lesson scripts', () => {
  for (const l of LESSONS) {
    if (l.kind !== 'build') continue;
    it(`${l.id} places every part and draws every wire exactly once, in a buildable order`, () => {
      const board = l.board!;
      if (l.chip) expect(board).toBe(REGISTRY[l.chip].circuit);
      const placeList = (l.steps ?? []).flatMap((s) => s.place ?? []);
      const wireList = (l.steps ?? []).flatMap((s) => s.wire ?? []);
      expect(new Set(placeList).size).toBe(placeList.length);
      expect(new Set(wireList).size).toBe(wireList.length);
      expect([...wireList].sort()).toEqual(board.wires.map((w) => w.id).sort());
      // Chips are placed by the learner; terminals and constants come pre-placed.
      const chips = board.nodes.filter((n) => n.kind === 'chip').map((n) => n.id);
      expect([...placeList].sort()).toEqual([...chips].sort());
      // A wire only appears once both of its ends are on the board.
      const placed = new Set(board.nodes.filter((n) => n.kind !== 'chip').map((n) => n.id));
      for (const s of l.steps ?? []) {
        for (const id of s.place ?? []) placed.add(id);
        for (const id of s.wire ?? []) {
          const w = board.wires.find((x) => x.id === id)!;
          expect(placed.has(w.from.node) && placed.has(w.to.node), `${l.id}/${id}`).toBe(true);
        }
      }
      // Try cases only set inputs that exist.
      const ins = new Set(board.nodes.filter((n) => n.kind === 'in').map((n) => n.id));
      for (const t of l.test?.tries ?? []) for (const k of Object.keys(t.set)) expect(ins.has(k), `${l.id}: ${k}`).toBe(true);
    });
  }
});
