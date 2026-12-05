// What the film shows at each step, in words, for captions beside or under it.

import { REGISTRY } from '../circuits/chips';
import { compile } from '../sim/compile';
import { film, SUM } from './film';

export interface Beat {
  /** Short name of the part on screen. */
  name: string;
  gates: number;
  /** One sentence on what it's made of. */
  line: string;
  start: number;
}

const LINES: Record<string, [string, string]> = {
  XOR: ['XOR', 'Four gates (OR, AND, NOT, AND) answer one question: is exactly one input on?'],
  HA: ['Half adder', 'That XOR and one AND gate add two bits together.'],
  FA: ['Full adder', 'Two half adders and an OR add three bits, so a carry can come in.'],
  ADD4: ['4-bit adder', 'Four full adders in a row, each passing its carry to the next.'],
  ADD8: ['8-bit adder', 'Two 4-bit adders make an 8-bit one: any two numbers up to 255.'],
  MULSTEP: ['Multiplier step', 'A row of AND gates and the adder do one line of long multiplication.'],
  MUL8: ['Multiplier', 'Eight steps stacked up multiply two 8-bit numbers.'],
  CALC: ['Calculator circuit', 'Add a subtractor, a divider and a selector, and it does all four operations.'],
};

const calcCounts = compile(REGISTRY.CALC.circuit!, REGISTRY).gateCounts;

export const BEATS: Beat[] = [
  ...film.chapters.map((c) => ({ name: LINES[c.chip][0], line: LINES[c.chip][1], gates: c.gates, start: c.start })),
  {
    name: 'Calculator',
    line: `All of it, ${calcCounts.and.toLocaleString()} AND, ${calcCounts.or.toLocaleString()} OR and ${calcCounts.not.toLocaleString()} NOT gates, working out ${SUM.text}.`,
    gates: film.chapters[film.chapters.length - 1].gates,
    start: film.finale.start,
  },
];

export const GATE_COUNTS = calcCounts;
