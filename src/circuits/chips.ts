// Every part in the kit: the three primitive gates, and each chip the learner
// builds. A built chip's circuit is exactly the board they assemble in its
// lesson, so opening a chip shows the learner's own work.

import type { ChipType, Circuit } from '../sim/types';
import type { Registry } from '../sim/compile';
import { chip, inp, konst, out, pin, range, w } from './build';

const L = 'left';
const R = 'right';
const T = 'top';
const B = 'bottom';

// ---------------------------------------------------------------- primitives

const AND: ChipType = {
  id: 'AND',
  name: 'AND',
  title: 'AND gate',
  shape: 'and',
  prim: 'and',
  inputs: [pin('a', 1, L), pin('b', 1, L)],
  outputs: [pin('y', 1, R)],
  blurb: 'On only when both inputs are on.',
};

const OR: ChipType = {
  id: 'OR',
  name: 'OR',
  title: 'OR gate',
  shape: 'or',
  prim: 'or',
  inputs: [pin('a', 1, L), pin('b', 1, L)],
  outputs: [pin('y', 1, R)],
  blurb: 'On when either input is on.',
};

const NOT: ChipType = {
  id: 'NOT',
  name: 'NOT',
  title: 'NOT gate',
  shape: 'not',
  prim: 'not',
  inputs: [pin('a', 1, L)],
  outputs: [pin('y', 1, R)],
  blurb: 'Flips its input.',
};

// ---------------------------------------------------------------- warm-ups
// Boards for the first lessons, which aren't packaged into chips.

export const WIRE_BOARD: Circuit = {
  nodes: [inp('A', 'A', 1, 60, 100), out('Y', 'Lamp', 1, 360, 100)],
  wires: [w('w1', 'A', 'Y')],
};

export const NOT_BOARD: Circuit = {
  nodes: [inp('A', 'A', 1, 60, 100), chip('g', 'NOT', 220, 100), out('Y', 'Lamp', 1, 380, 100)],
  wires: [w('a', 'A', 'g.a'), w('y', 'g.y', 'Y')],
};

const twoInputBoard = (gate: string): Circuit => ({
  nodes: [inp('A', 'A', 1, 60, 70), inp('B', 'B', 1, 60, 150), chip('g', gate, 230, 110), out('Y', 'Lamp', 1, 400, 110)],
  wires: [w('a', 'A', 'g.a'), w('b', 'B', 'g.b'), w('y', 'g.y', 'Y')],
});
export const AND_BOARD = twoInputBoard('AND');
export const OR_BOARD = twoInputBoard('OR');

// ---------------------------------------------------------------- XOR

const XOR: ChipType = {
  id: 'XOR',
  name: 'XOR',
  title: 'Exclusive OR',
  shape: 'xor',
  inputs: [pin('a', 1, L), pin('b', 1, L)],
  outputs: [pin('y', 1, R)],
  blurb: 'On when exactly one input is on.',
  circuit: {
    nodes: [
      inp('A', 'a', 1, 60, 90),
      inp('B', 'b', 1, 60, 230),
      chip('or', 'OR', 250, 80),
      chip('and', 'AND', 250, 240),
      chip('not', 'NOT', 390, 240),
      chip('both', 'AND', 540, 160),
      out('Y', 'y', 1, 700, 160),
    ],
    wires: [
      w('a_or', 'A', 'or.a'),
      w('b_or', 'B', 'or.b'),
      w('a_and', 'A', 'and.a'),
      w('b_and', 'B', 'and.b'),
      w('and_not', 'and.y', 'not.a'),
      w('or_both', 'or.y', 'both.a'),
      w('not_both', 'not.y', 'both.b'),
      w('both_y', 'both.y', 'Y'),
    ],
  },
};

// ---------------------------------------------------------------- adders

const HA: ChipType = {
  id: 'HA',
  name: 'HALF ADD',
  title: 'Half adder',
  shape: 'box',
  w: 100,
  inputs: [pin('A', 1, L), pin('B', 1, L)],
  outputs: [pin('S', 1, R), pin('C', 1, R)],
  blurb: 'Adds two bits: a sum bit and a carry bit.',
  circuit: {
    nodes: [
      inp('A', 'A', 1, 60, 90),
      inp('B', 'B', 1, 60, 210),
      chip('x', 'XOR', 270, 90),
      chip('g', 'AND', 270, 210),
      out('S', 'S', 1, 470, 90),
      out('C', 'C', 1, 470, 210),
    ],
    wires: [
      w('a_x', 'A', 'x.a'),
      w('b_x', 'B', 'x.b'),
      w('x_s', 'x.y', 'S'),
      w('a_g', 'A', 'g.a'),
      w('b_g', 'B', 'g.b'),
      w('g_c', 'g.y', 'C'),
    ],
  },
};

const FA: ChipType = {
  id: 'FA',
  name: 'FULL ADD',
  title: 'Full adder',
  shape: 'box',
  w: 100,
  inputs: [pin('A', 1, L), pin('B', 1, L), pin('Cin', 1, T)],
  outputs: [pin('S', 1, R), pin('Cout', 1, B)],
  blurb: 'Adds two bits plus a carry from the column before.',
  circuit: {
    nodes: [
      inp('A', 'A', 1, 60, 80),
      inp('B', 'B', 1, 60, 150),
      inp('Cin', 'Cin', 1, 60, 320),
      chip('h1', 'HA', 240, 110),
      chip('h2', 'HA', 440, 270),
      chip('o', 'OR', 650, 150),
      out('S', 'S', 1, 820, 267),
      out('Cout', 'Cout', 1, 820, 150),
    ],
    wires: [
      w('a_h1', 'A', 'h1.A'),
      w('b_h1', 'B', 'h1.B'),
      w('s1_h2', 'h1.S', 'h2.A'),
      w('cin_h2', 'Cin', 'h2.B'),
      w('s_out', 'h2.S', 'S'),
      w('c1_o', 'h1.C', 'o.a'),
      w('c2_o', 'h2.C', 'o.b'),
      w('o_cout', 'o.y', 'Cout'),
    ],
  },
};

const ADD4: ChipType = {
  id: 'ADD4',
  name: 'ADD4',
  title: '4-bit adder',
  shape: 'box',
  w: 110,
  inputs: [pin('A', 4, L), pin('B', 4, L), pin('Cin', 1, T)],
  outputs: [pin('S', 4, R), pin('Cout', 1, B)],
  blurb: 'Adds two 4-bit numbers (0–15).',
  circuit: {
    nodes: [
      inp('Cin', 'Cin', 1, 60, 30),
      inp('A', 'A', 4, 70, 200),
      inp('B', 'B', 4, 70, 420),
      ...range(4).map((i) => chip(`fa${i}`, 'FA', 400, 110 + i * 125)),
      out('S', 'S', 4, 680, 300),
      out('Cout', 'Cout', 1, 660, 600),
    ],
    wires: [
      ...range(4).flatMap((i) => [
        w(`a${i}`, `A[${i}]`, `fa${i}.A`),
        w(`b${i}`, `B[${i}]`, `fa${i}.B`),
        w(`s${i}`, `fa${i}.S`, `S[${i}]`),
        i === 0 ? w('c0', 'Cin', 'fa0.Cin') : w(`c${i}`, `fa${i - 1}.Cout`, `fa${i}.Cin`),
      ]),
      w('cout', 'fa3.Cout', 'Cout'),
    ],
  },
};

const ADD8: ChipType = {
  id: 'ADD8',
  name: 'ADD8',
  title: '8-bit adder',
  shape: 'box',
  w: 120,
  inputs: [pin('A', 8, L), pin('B', 8, L), pin('Cin', 1, T)],
  outputs: [pin('S', 8, R), pin('Cout', 1, B)],
  blurb: 'Adds two 8-bit numbers (0–255).',
  circuit: {
    nodes: [
      inp('Cin', 'Cin', 1, 60, 30),
      inp('A', 'A', 8, 90, 170),
      inp('B', 'B', 8, 90, 360),
      chip('lo', 'ADD4', 420, 150),
      chip('hi', 'ADD4', 420, 350),
      out('S', 'S', 8, 700, 250),
      out('Cout', 'Cout', 1, 680, 470),
    ],
    wires: [
      w('alo', 'A[0:3]', 'lo.A'),
      w('blo', 'B[0:3]', 'lo.B'),
      w('cin', 'Cin', 'lo.Cin'),
      w('slo', 'lo.S', 'S[0:3]'),
      w('ahi', 'A[4:7]', 'hi.A'),
      w('bhi', 'B[4:7]', 'hi.B'),
      w('carry', 'lo.Cout', 'hi.Cin'),
      w('shi', 'hi.S', 'S[4:7]'),
      w('cout', 'hi.Cout', 'Cout'),
    ],
  },
};

// ---------------------------------------------------------------- subtraction

const FLIP8: ChipType = {
  id: 'FLIP8',
  name: 'FLIP8',
  title: 'Controlled inverter',
  shape: 'box',
  w: 110,
  inputs: [pin('X', 8, L), pin('F', 1, T)],
  outputs: [pin('Y', 8, R)],
  blurb: 'Passes 8 bits through, or flips them all when F is on.',
  circuit: {
    nodes: [
      inp('F', 'F', 1, 60, 30),
      inp('X', 'X', 8, 90, 290),
      ...range(8).map((i) => chip(`x${i}`, 'XOR', 360, 90 + i * 60)),
      out('Y', 'Y', 8, 620, 290),
    ],
    wires: range(8).flatMap((i) => [
      w(`f${i}`, 'F', `x${i}.b`),
      w(`x${i}`, `X[${i}]`, `x${i}.a`),
      w(`y${i}`, `x${i}.y`, `Y[${i}]`),
    ]),
  },
};

const ADDSUB8: ChipType = {
  id: 'ADDSUB8',
  name: 'ADD/SUB',
  title: 'Adder–subtractor',
  shape: 'box',
  w: 130,
  inputs: [pin('A', 8, L), pin('B', 8, L), pin('SUB', 1, T)],
  outputs: [pin('S', 8, R), pin('Cout', 1, R)],
  blurb: 'Computes A + B, or A − B when SUB is on.',
  circuit: {
    nodes: [
      inp('SUB', 'SUB', 1, 60, 40),
      inp('A', 'A', 8, 90, 170),
      inp('B', 'B', 8, 90, 330),
      chip('f', 'FLIP8', 310, 330),
      chip('add', 'ADD8', 540, 230),
      out('S', 'S', 8, 790, 190, { signed: true }),
      out('Cout', 'Cout', 1, 770, 380),
    ],
    wires: [
      w('b_f', 'B', 'f.X'),
      w('sub_f', 'SUB', 'f.F'),
      w('a_add', 'A', 'add.A'),
      w('f_add', 'f.Y', 'add.B'),
      w('s', 'add.S', 'S'),
      w('sub_cin', 'SUB', 'add.Cin'),
      w('cout', 'add.Cout', 'Cout'),
    ],
  },
};

// ---------------------------------------------------------------- multiplication

const AND8: ChipType = {
  id: 'AND8',
  name: 'AND8',
  title: 'AND row',
  shape: 'box',
  w: 110,
  inputs: [pin('A', 8, L), pin('b', 1, T)],
  outputs: [pin('Y', 8, R)],
  blurb: 'Multiplies an 8-bit number by a single bit.',
  circuit: {
    nodes: [
      inp('b', 'b', 1, 60, 30),
      inp('A', 'A', 8, 90, 290),
      ...range(8).map((i) => chip(`g${i}`, 'AND', 360, 90 + i * 60)),
      out('Y', 'Y', 8, 620, 290),
    ],
    wires: range(8).flatMap((i) => [
      w(`b${i}`, 'b', `g${i}.b`),
      w(`a${i}`, `A[${i}]`, `g${i}.a`),
      w(`y${i}`, `g${i}.y`, `Y[${i}]`),
    ]),
  },
};

const MULSTEP: ChipType = {
  id: 'MULSTEP',
  name: 'MUL STEP',
  title: 'Multiplier step',
  shape: 'box',
  w: 120,
  inputs: [pin('A', 8, L), pin('b', 1, L), pin('Pin', 8, T)],
  outputs: [pin('bit', 1, R), pin('Pout', 8, B)],
  blurb: 'Adds one shifted row of a long multiplication.',
  circuit: {
    nodes: [
      inp('b', 'b', 1, 60, 50),
      inp('A', 'A', 8, 90, 180),
      inp('Pin', 'Pin', 8, 90, 370),
      chip('row', 'AND8', 320, 180),
      konst('zero', 0, 470, 170),
      chip('add', 'ADD8', 560, 290),
      out('bit', 'bit', 1, 800, 180),
      out('Pout', 'Pout', 8, 820, 400),
    ],
    wires: [
      w('a_row', 'A', 'row.A'),
      w('b_row', 'b', 'row.b'),
      w('row_add', 'row.Y', 'add.A'),
      w('pin_add', 'Pin', 'add.B'),
      w('zero', 'zero', 'add.Cin'),
      w('bit', 'add.S[0]', 'bit'),
      w('shift', 'add.S[1:7]', 'Pout[0:6]'),
      w('carry', 'add.Cout', 'Pout[7]'),
    ],
  },
};

const MUL8: ChipType = {
  id: 'MUL8',
  name: 'MUL8',
  title: '8-bit multiplier',
  shape: 'box',
  w: 130,
  inputs: [pin('A', 8, L), pin('B', 8, L)],
  outputs: [pin('P', 16, R)],
  blurb: 'Multiplies two 8-bit numbers into a 16-bit product.',
  circuit: {
    nodes: [
      inp('A', 'A', 8, 90, 120),
      inp('B', 'B', 8, 90, 560),
      konst('zero', 0, 300, 20),
      ...range(8).map((i) => chip(`st${i}`, 'MULSTEP', 420, 80 + i * 125)),
      out('P', 'P', 16, 730, 520),
    ],
    wires: [
      ...range(8).flatMap((i) => [
        w(`a${i}`, 'A', `st${i}.A`),
        w(`b${i}`, `B[${i}]`, `st${i}.b`),
        w(`p${i}`, `st${i}.bit`, `P[${i}]`),
        i > 0 ? w(`c${i}`, `st${i - 1}.Pout`, `st${i}.Pin`) : w('c0', 'zero', 'st0.Pin'),
      ]),
      w('high', 'st7.Pout', 'P[8:15]'),
    ],
  },
};

// ---------------------------------------------------------------- choosing

const MUX: ChipType = {
  id: 'MUX',
  name: 'MUX',
  title: 'Multiplexer',
  shape: 'mux',
  inputs: [pin('a', 1, L), pin('b', 1, L), pin('s', 1, B)],
  outputs: [pin('y', 1, R)],
  blurb: 'A switch: passes a when s is off, b when s is on.',
  circuit: {
    nodes: [
      inp('a', 'a', 1, 60, 80),
      inp('b', 'b', 1, 60, 200),
      inp('s', 's', 1, 60, 330),
      chip('n', 'NOT', 210, 330),
      chip('ga', 'AND', 380, 100),
      chip('gb', 'AND', 380, 230),
      chip('o', 'OR', 550, 165),
      out('y', 'y', 1, 700, 165),
    ],
    wires: [
      w('s_n', 's', 'n.a'),
      w('a_ga', 'a', 'ga.a'),
      w('n_ga', 'n.y', 'ga.b'),
      w('b_gb', 'b', 'gb.a'),
      w('s_gb', 's', 'gb.b'),
      w('ga_o', 'ga.y', 'o.a'),
      w('gb_o', 'gb.y', 'o.b'),
      w('o_y', 'o.y', 'y'),
    ],
  },
};

const MUX8: ChipType = {
  id: 'MUX8',
  name: 'MUX8',
  title: '8-bit multiplexer',
  shape: 'mux',
  w: 96,
  inputs: [pin('A', 8, L), pin('B', 8, L), pin('S', 1, T)],
  outputs: [pin('Y', 8, R)],
  blurb: 'Chooses between two 8-bit numbers.',
  circuit: {
    nodes: [
      inp('A', 'A', 8, 90, 230),
      inp('B', 'B', 8, 90, 560),
      inp('S', 'S', 1, 240, -10),
      ...range(8).map((i) => chip(`m${i}`, 'MUX', 380, 70 + i * 102)),
      out('Y', 'Y', 8, 640, 400),
    ],
    wires: range(8).flatMap((i) => [
      w(`a${i}`, `A[${i}]`, `m${i}.a`),
      w(`b${i}`, `B[${i}]`, `m${i}.b`),
      w(`s${i}`, 'S', `m${i}.s`),
      w(`y${i}`, `m${i}.y`, `Y[${i}]`),
    ]),
  },
};

// ---------------------------------------------------------------- division

const DIVSTEP: ChipType = {
  id: 'DIVSTEP',
  name: 'DIV STEP',
  title: 'Divider step',
  shape: 'box',
  w: 120,
  inputs: [pin('a', 1, L), pin('D', 8, L), pin('R', 8, T)],
  outputs: [pin('q', 1, R), pin('Rout', 8, B)],
  blurb: 'One step of long division: try to subtract, keep it if it fits.',
  circuit: {
    nodes: [
      inp('R', 'R', 8, 90, 110),
      inp('a', 'a', 1, 60, 250),
      inp('D', 'D', 8, 90, 400),
      konst('one', 1, 260, 170),
      chip('sub', 'ADDSUB8', 370, 330),
      chip('fit', 'OR', 600, 120),
      chip('pick', 'MUX8', 660, 360),
      out('q', 'q', 1, 860, 120),
      out('Rout', 'Rout', 8, 880, 360),
    ],
    wires: [
      w('one', 'one', 'sub.SUB'),
      w('d', 'D', 'sub.B'),
      w('a_sub', 'a', 'sub.A[0]'),
      w('r_sub', 'R[0:6]', 'sub.A[1:7]'),
      w('r7', 'R[7]', 'fit.a'),
      w('cout', 'sub.Cout', 'fit.b'),
      w('diff', 'sub.S', 'pick.B'),
      w('a_keep', 'a', 'pick.A[0]'),
      w('r_keep', 'R[0:6]', 'pick.A[1:7]'),
      w('sel', 'fit.y', 'pick.S'),
      w('q', 'fit.y', 'q'),
      w('rout', 'pick.Y', 'Rout'),
    ],
  },
};

const DIV8: ChipType = {
  id: 'DIV8',
  name: 'DIV8',
  title: '8-bit divider',
  shape: 'box',
  w: 130,
  inputs: [pin('A', 8, L), pin('B', 8, L)],
  outputs: [pin('Q', 8, R), pin('R', 8, R)],
  blurb: 'Divides two 8-bit numbers: a quotient and a remainder.',
  circuit: {
    nodes: [
      inp('A', 'A', 8, 90, 330, { desc: true }),
      inp('B', 'B', 8, 90, 700),
      konst('zero', 0, 300, 20),
      ...range(8).map((j) => chip(`st${j}`, 'DIVSTEP', 420, 80 + j * 125)),
      out('Q', 'Q', 8, 720, 440, { desc: true }),
      out('R', 'R', 8, 720, 1020),
    ],
    wires: [
      ...range(8).flatMap((j) => [
        w(`a${j}`, `A[${7 - j}]`, `st${j}.a`),
        w(`d${j}`, 'B', `st${j}.D`),
        w(`q${j}`, `st${j}.q`, `Q[${7 - j}]`),
        j > 0 ? w(`r${j}`, `st${j - 1}.Rout`, `st${j}.R`) : w('r0', 'zero', 'st0.R'),
      ]),
      w('rem', 'st7.Rout', 'R'),
    ],
  },
};

// ---------------------------------------------------------------- the machine

const MUX16: ChipType = {
  id: 'MUX16',
  name: 'MUX16',
  title: '16-bit multiplexer',
  shape: 'mux',
  w: 104,
  inputs: [pin('A', 16, L), pin('B', 16, L), pin('S', 1, B)],
  outputs: [pin('Y', 16, R)],
  blurb: 'Chooses between two 16-bit numbers.',
  circuit: {
    nodes: [
      inp('A', 'A', 16, 100, 120),
      inp('B', 'B', 16, 100, 320),
      inp('S', 'S', 1, 230, -20),
      chip('lo', 'MUX8', 400, 130),
      chip('hi', 'MUX8', 400, 340),
      out('Y', 'Y', 16, 660, 230),
    ],
    wires: [
      w('alo', 'A[0:7]', 'lo.A'),
      w('blo', 'B[0:7]', 'lo.B'),
      w('slo', 'S', 'lo.S'),
      w('ylo', 'lo.Y', 'Y[0:7]'),
      w('ahi', 'A[8:15]', 'hi.A'),
      w('bhi', 'B[8:15]', 'hi.B'),
      w('shi', 'S', 'hi.S'),
      w('yhi', 'hi.Y', 'Y[8:15]'),
    ],
  },
};

const SEL4: ChipType = {
  id: 'SEL4',
  name: 'SELECT',
  title: 'Four-way selector',
  shape: 'mux',
  w: 124,
  inputs: [pin('in0', 16, L), pin('in1', 16, L), pin('in2', 16, L), pin('in3', 16, L), pin('S', 2, B)],
  outputs: [pin('Y', 16, R)],
  blurb: 'Picks one of four 16-bit numbers with a 2-bit code.',
  circuit: {
    nodes: [
      inp('in0', 'in0', 16, 100, 70),
      inp('in1', 'in1', 16, 100, 190),
      inp('in2', 'in2', 16, 100, 330),
      inp('in3', 'in3', 16, 100, 450),
      inp('S', 'S', 2, 100, 600),
      chip('m01', 'MUX16', 380, 130),
      chip('m23', 'MUX16', 380, 390),
      chip('pick', 'MUX16', 600, 260),
      out('Y', 'Y', 16, 880, 260),
    ],
    wires: [
      w('i0', 'in0', 'm01.A'),
      w('i1', 'in1', 'm01.B'),
      w('s01', 'S[0]', 'm01.S'),
      w('i2', 'in2', 'm23.A'),
      w('i3', 'in3', 'm23.B'),
      w('s23', 'S[0]', 'm23.S'),
      w('p01', 'm01.Y', 'pick.A'),
      w('p23', 'm23.Y', 'pick.B'),
      w('s1', 'S[1]', 'pick.S'),
      w('y', 'pick.Y', 'Y'),
    ],
  },
};

const CALC: ChipType = {
  id: 'CALC',
  name: 'CALC-8',
  title: 'Calculator',
  shape: 'box',
  w: 140,
  inputs: [pin('A', 8, L), pin('B', 8, L), pin('OP', 2, L)],
  outputs: [pin('R', 16, R)],
  blurb: 'Adds, subtracts, multiplies and divides 8-bit numbers.',
  circuit: {
    nodes: [
      inp('A', 'A', 8, 90, 150),
      inp('B', 'B', 8, 90, 380),
      inp('OP', 'OP', 2, 90, 620),
      chip('as', 'ADDSUB8', 400, 110),
      chip('neg', 'NOT', 600, 250),
      konst('zero', 0, 640, 40),
      chip('mul', 'MUL8', 400, 360),
      chip('div', 'DIV8', 400, 560),
      chip('sel', 'SEL4', 800, 360),
      out('R', 'R', 16, 1040, 360),
    ],
    wires: [
      w('a_as', 'A', 'as.A'),
      w('b_as', 'B', 'as.B'),
      w('op_as', 'OP[0]', 'as.SUB'),
      w('a_mul', 'A', 'mul.A'),
      w('b_mul', 'B', 'mul.B'),
      w('a_div', 'A', 'div.A'),
      w('b_div', 'B', 'div.B'),
      w('add_s', 'as.S', 'sel.in0[0:7]'),
      w('add_c', 'as.Cout', 'sel.in0[8]'),
      w('add_z', 'zero', 'sel.in0[9:15]'),
      w('sub_s', 'as.S', 'sel.in1[0:7]'),
      w('borrow', 'as.Cout', 'neg.a'),
      w('sign', 'neg.y', 'sel.in1[8:15]'),
      w('prod', 'mul.P', 'sel.in2'),
      w('quot', 'div.Q', 'sel.in3[0:7]'),
      w('rem', 'div.R', 'sel.in3[8:15]'),
      w('op_sel', 'OP', 'sel.S'),
      w('result', 'sel.Y', 'R'),
    ],
  },
};

export const CHIPS: ChipType[] = [
  NOT,
  AND,
  OR,
  XOR,
  HA,
  FA,
  ADD4,
  ADD8,
  FLIP8,
  ADDSUB8,
  AND8,
  MULSTEP,
  MUL8,
  MUX,
  MUX8,
  DIVSTEP,
  DIV8,
  MUX16,
  SEL4,
  CALC,
];

export const REGISTRY: Registry = Object.fromEntries(CHIPS.map((c) => [c.id, c]));
