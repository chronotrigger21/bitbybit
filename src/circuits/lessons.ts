// The course: what the learner builds in each lesson, in what order, and what
// the guide says along the way.

import type { Circuit } from '../sim/types';
import { AND_BOARD, NOT_BOARD, OR_BOARD, REGISTRY, WIRE_BOARD } from './chips';
import { range } from './build';

export interface Step {
  say: string;
  place?: string[];
  wire?: string[];
  /** Offer a button that finishes the rest of this step. */
  helper?: string;
}

export interface TryCase {
  label: string;
  set: Record<string, number>;
}

export interface Test {
  say: string;
  truth?: boolean;
  tries?: TryCase[];
}

export interface Lesson {
  id: string;
  part: number;
  title: string;
  kind: 'build' | 'explain' | 'finale';
  board?: Circuit;
  /** The chip this lesson packages. */
  chip?: string;
  /** Parts that join the bin when this lesson starts. */
  introduces?: string[];
  widget?: 'binary' | 'twos' | 'mul' | 'div';
  intro: string;
  steps?: Step[];
  test?: Test;
  outro?: string;
}

export const PARTS = ['Switches and gates', 'Adding', 'Subtracting', 'Multiplying', 'Choosing and dividing', 'The machine'];

const board = (chip: string) => REGISTRY[chip].circuit!;
const ids = (prefix: string, from: number, to: number) => range(to - from + 1).map((i) => `${prefix}${from + i}`);

export const LESSONS: Lesson[] = [
  // ---------------------------------------------------------------- Part 1
  {
    id: 'wire',
    part: 0,
    title: 'A wire and a bit',
    kind: 'build',
    board: WIRE_BOARD,
    intro: `Every computer, from a pocket calculator to a data centre, is built on one idea: a wire is either on or off. On means 1 and off means 0. That single yes-or-no is called a **bit**.

On the board there's a switch and a lamp. They aren't connected yet.`,
    steps: [
      {
        say: 'Draw a wire from the switch to the lamp: press on the switch’s gold pad and drag to the lamp’s pad. (Or click one pad, then the other.)',
        wire: ['w1'],
      },
    ],
    test: {
      say: 'Flip the switch a few times. When it’s on, the wire carries a 1 and the lamp lights. When it’s off, the wire carries a 0.',
      truth: true,
    },
    outro: `That's all a signal is. Everything from here on is wires and switches in clever arrangements. Nothing else gets added.

Next, you'll meet the first part that does something to a signal.`,
  },
  {
    id: 'not',
    part: 0,
    title: 'NOT',
    kind: 'build',
    board: NOT_BOARD,
    introduces: ['NOT'],
    intro: `A **gate** is a tiny circuit that looks at its input wires and decides what its output wire should be. Real gates are made of a few transistors, which are switches that other wires can flip. We'll treat gates as our atoms and build everything else from them.

The simplest gate is **NOT**: its output is the opposite of its input.`,
    steps: [
      { say: 'There’s a NOT gate in your parts bin now. Drag it onto the outline printed on the board.', place: ['g'] },
      { say: 'Wire the switch into the gate, then the gate into the lamp.', wire: ['a', 'y'] },
    ],
    test: { say: 'Flip the switch. Now the lamp lights when the switch is *off*.', truth: true },
    outro: `The triangle with a little circle is how engineers draw NOT. The circle means “inverted”, and you'll see it again.`,
  },
  {
    id: 'and',
    part: 0,
    title: 'AND',
    kind: 'build',
    board: AND_BOARD,
    introduces: ['AND'],
    intro: `**AND** has two inputs. Its output is on only when input A *and* input B are both on.

Picture two switches one after the other on the same wire: current gets through only if both are closed.`,
    steps: [
      { say: 'Place the AND gate on its outline.', place: ['g'] },
      { say: 'Wire both switches into the gate, and the gate into the lamp.', wire: ['a', 'b', 'y'] },
    ],
    test: {
      say: 'Try all four combinations of A and B. The table fills in as you go. A list of every input with its result is called a **truth table**.',
      truth: true,
    },
    outro: `Only one row out of four lights the lamp. AND is how a circuit checks that two things are both true.`,
  },
  {
    id: 'or',
    part: 0,
    title: 'OR',
    kind: 'build',
    board: OR_BOARD,
    introduces: ['OR'],
    intro: `**OR** turns its output on when A *or* B is on, or both are.

Picture two switches side by side: current can take either path.`,
    steps: [
      { say: 'Place the OR gate.', place: ['g'] },
      { say: 'Wire it up the same way.', wire: ['a', 'b', 'y'] },
    ],
    test: { say: 'Try all four combinations.', truth: true },
    outro: `NOT, AND and OR are the whole toolkit. Every part from here to the finished calculator is made of these three gates and nothing else.`,
  },
  {
    id: 'xor',
    part: 0,
    title: 'Exclusive OR',
    kind: 'build',
    board: board('XOR'),
    chip: 'XOR',
    intro: `This is your first real build. Some questions take more than one gate to answer, like this one: *is exactly one of these switches on?* Not zero of them, and not both. Exactly one.

That's called **exclusive OR**, or XOR. You'll need it soon, because it turns out to be the heart of adding numbers.

The plan: XOR is on when *at least one* input is on, and the inputs are *not both* on.`,
    steps: [
      { say: 'Start with “at least one is on”. That’s just OR. Place the OR gate and wire both inputs into it.', place: ['or'], wire: ['a_or', 'b_or'] },
      { say: 'Now detect “both are on”, which is AND. Place it and give it the same two inputs. One wire can feed as many gates as you like.', place: ['and'], wire: ['a_and', 'b_and'] },
      { say: 'We want “*not* both”, so flip the AND gate’s answer with a NOT.', place: ['not'], wire: ['and_not'] },
      {
        say: 'Last, combine the two conditions: at least one is on AND not both are on. Another AND gate does that. Wire its output to Y.',
        place: ['both'],
        wire: ['or_both', 'not_both', 'both_y'],
      },
    ],
    test: { say: 'Try all four rows. Y should light only when the two switches disagree.', truth: true },
    outro: `You just turned four gates into a new kind of gate. From now on you can forget those four gates: XOR is one part, with its own symbol (an OR gate with an extra curve at the back).

That move is called **abstraction**: build something, then use it as a block without thinking about its insides. It's the most important idea in this whole course. Every chip from here on is made of the chips before it, and you can click any chip to look back inside.`,
  },

  // ---------------------------------------------------------------- Part 2
  {
    id: 'binary',
    part: 1,
    title: 'Counting in binary',
    kind: 'explain',
    widget: 'binary',
    intro: `Before you can build an adder, you need numbers made of bits.

In ordinary decimal, each place is worth ten times the place to its right: ones, tens, hundreds. **Binary** works the same way, but with twos: each place is worth twice the one to its right, so 1, 2, 4, 8, 16 and so on. Each place holds only a 0 or a 1, which is exactly what a wire can carry.

Eight wires side by side can stand for any whole number from 0 to 255. Flip the bits on the right and watch the place values add up, or press **Count** and watch the pattern.`,
    outro: `Below the counter, try adding two numbers column by column, the way you would on paper. In binary a column overflows quickly: 1 + 1 = 10 (that's two), so you write 0 and carry 1.

Notice what each column needs: two bits to add, plus a carry from the column to its right. It produces one sum bit and one carry for the next column. Build a circuit for one column and you can copy it for all the others.`,
  },
  {
    id: 'ha',
    part: 1,
    title: 'Half adder',
    kind: 'build',
    board: board('HA'),
    chip: 'HA',
    intro: `Start with the simplest column: add two bits, A and B, with no carry coming in.

There are just four cases: 0+0 = 0, 0+1 = 1, 1+0 = 1, and 1+1 = 10 in binary. So the answer needs two output bits: a **sum** bit S and a **carry** bit C.

Look at the sum bit: it's 1 when exactly one input is 1. You've already built something that does that.`,
    steps: [
      { say: 'The sum bit is on when exactly one input is on, which is your XOR. Place it and wire it up, with its output going to S.', place: ['x'], wire: ['a_x', 'b_x', 'x_s'] },
      { say: 'The carry is on only for 1 + 1, when both inputs are on. That’s AND.', place: ['g'], wire: ['a_g', 'b_g', 'g_c'] },
    ],
    test: { say: 'Check all four rows. 1 + 1 should light C and leave S off: binary 10, which is two.', truth: true },
    outro: `With two gates you have a machine that does arithmetic. It's called a **half adder** because it can't take in a carry from the column before. Next, you'll fix that.`,
  },
  {
    id: 'fa',
    part: 1,
    title: 'Full adder',
    kind: 'build',
    board: board('FA'),
    chip: 'FA',
    intro: `A real column of addition adds three bits: A, B, and the carry coming in from the column to its right (Cin). The biggest possible total is 1 + 1 + 1 = 3, binary 11, so two outputs are still enough: a sum S and a carry out, Cout.

The trick is to add in two stages, like adding three numbers on paper: add the first two, then add the third to that.`,
    steps: [
      { say: 'Place a half adder and wire A and B into it. It produces their partial sum and a carry.', place: ['h1'], wire: ['a_h1', 'b_h1'] },
      {
        say: 'Place a second half adder to add the incoming carry to that partial sum. Its sum is this column’s final sum bit.',
        place: ['h2'],
        wire: ['s1_h2', 'cin_h2', 's_out'],
      },
      {
        say: 'Either half adder might produce a carry (never both at once). If either one does, the column carries out. That’s OR.',
        place: ['o'],
        wire: ['c1_o', 'c2_o', 'o_cout'],
      },
    ],
    test: { say: 'With three inputs there are eight rows. Try 1 + 1 + 1: S and Cout both light, which is binary 11, three.', truth: true },
    outro: `This **full adder** is the column of arithmetic you do on paper, built from eleven gates. Every adding machine ever built has some version of it.

Now for the fun part: making copies.`,
  },
  {
    id: 'add4',
    part: 1,
    title: 'Four columns',
    kind: 'build',
    board: board('ADD4'),
    chip: 'ADD4',
    intro: `To add 4-bit numbers you need four columns, so four full adders, one per column. Each column's carry out becomes the next column's carry in, just like carrying the one on paper.

A and B are now 4-bit numbers. The four wires coming off each one are its place values, worth 1, 2, 4 and 8.`,
    steps: [
      {
        say: 'Place the first full adder, for the ones column (bit 0). Wire in bit 0 of A and of B, the carry in from above, and send its sum to bit 0 of S.',
        place: ['fa0'],
        wire: ['a0', 'b0', 'c0', 's0'],
      },
      {
        say: 'The next column handles the twos (bit 1). Its carry in comes straight from the column above it. That short wire *is* the carry.',
        place: ['fa1'],
        wire: ['a1', 'b1', 'c1', 's1'],
      },
      { say: 'Two more columns. They’re identical copies.', place: ['fa2', 'fa3'], helper: 'Place them for me' },
      {
        say: 'Wire them the same way: bits 2 and 3 of each number, the carry chain, and the sums.',
        wire: ['a2', 'b2', 'c2', 's2', 'a3', 'b3', 'c3', 's3'],
        helper: 'Wire the rest for me',
      },
      { say: 'The last column’s carry has nowhere left to go, so it becomes an output. It lights up when the answer is too big for 4 bits.', wire: ['cout'] },
    ],
    test: {
      say: 'Click a sum to set the inputs, or flip bits and use − and +. Watch the carries: in 15 + 1, a carry ripples down through every column in turn.',
      tries: [
        { label: '5 + 3', set: { A: 5, B: 3, Cin: 0 } },
        { label: '6 + 7', set: { A: 6, B: 7, Cin: 0 } },
        { label: '9 + 6', set: { A: 9, B: 6, Cin: 0 } },
        { label: '15 + 1', set: { A: 15, B: 1, Cin: 0 } },
      ],
    },
    outro: `This design is called a **ripple-carry adder**, after the way carries travel down the chain. It's 44 gates, and you placed four parts.

From here the pattern repeats, at bigger and bigger scales.`,
  },
  {
    id: 'add8',
    part: 1,
    title: 'Eight bits',
    kind: 'build',
    board: board('ADD8'),
    chip: 'ADD8',
    intro: `Sixteen values doesn't make much of a calculator. An 8-bit adder handles 0 to 255.

You could chain eight full adders, but you already have something better. A 4-bit adder is a block that adds four columns, so two of them, chained by their carry, add eight.

The thick wires are **buses**: bundles of wires drawn as one line. The number on a bus is the value its bits carry. A is split into its low bits (0–3) and its high bits (4–7).`,
    steps: [
      { say: 'The low half: bits 0–3 of A and B go into the first ADD4, and its sum fills bits 0–3 of S.', place: ['lo'], wire: ['alo', 'blo', 'cin', 'slo'] },
      {
        say: 'The high half takes bits 4–7, and its carry in is the low half’s carry out. It’s the same short carry wire as before, one level up.',
        place: ['hi'],
        wire: ['ahi', 'bhi', 'carry', 'shi'],
      },
      { say: 'And the final carry out.', wire: ['cout'] },
    ],
    test: {
      say: 'Try some sums. Anything over 255 sets Cout: treat it as a ninth bit, worth 256.',
      tries: [
        { label: '100 + 55', set: { A: 100, B: 55, Cin: 0 } },
        { label: '15 + 1', set: { A: 15, B: 1, Cin: 0 } },
        { label: '128 + 127', set: { A: 128, B: 127, Cin: 0 } },
        { label: '200 + 100', set: { A: 200, B: 100, Cin: 0 } },
      ],
    },
    outro: `Same idea, one scale up. In 15 + 1, a carry leaves the first chip and ripples into the second. That chip holds full adders, which hold half adders, which hold XORs, which hold AND, OR and NOT. Click a chip to go inside, and keep clicking to go deeper.

That's 88 gates, and after the first few you never wired a single gate by hand.`,
  },

  // ---------------------------------------------------------------- Part 3
  {
    id: 'twos',
    part: 2,
    title: 'Negative numbers',
    kind: 'explain',
    widget: 'twos',
    intro: `Subtraction is next, and here's the surprise: you won't build a subtractor. You'll get your adder to do it.

The trick is a way of writing negative numbers called **two's complement**. With 8 bits, numbers wrap around like a car's odometer: go one below 0 and you get 255 (11111111). So 255 behaves exactly like −1, 254 like −2, and so on.

An adder doesn't need to know any of this. 5 + 255 is 260, which is too big for 8 bits. The top carry falls off and leaves 4, the right answer for 5 − 1.

To turn B into −B: **flip every bit, then add 1**. So A − B is the same as A + (B flipped) + 1. Try it on the right.`,
    outro: `Keep the recipe in mind: flip the bits of B, add 1, then add as usual. You'll need two new things for that, a way to flip B's bits on command and a way to add the extra 1.`,
  },
  {
    id: 'flip8',
    part: 2,
    title: 'Flipping bits on command',
    kind: 'build',
    board: board('FLIP8'),
    chip: 'FLIP8',
    intro: `To subtract, you flip all of B's bits, but only when subtracting. When adding, B should pass straight through.

Look at XOR's truth table again. XOR a bit with 0 and it comes out unchanged; XOR it with 1 and it flips. So XOR is a NOT gate you can switch on and off. Eight of them sharing one control wire, F, make a **controlled inverter**.`,
    steps: [
      { say: 'Place one XOR for bit 0. Wire bit 0 of X into it, the control F into its other input, and its output to bit 0 of Y.', place: ['x0'], wire: ['x0', 'f0', 'y0'] },
      { say: 'Seven more, one for each remaining bit.', place: ids('x', 1, 7), helper: 'Place them for me' },
      {
        say: 'Each XOR gets its own bit of X and sends its own bit of Y. They all share F.',
        wire: range(7).flatMap((i) => [`x${i + 1}`, `f${i + 1}`, `y${i + 1}`]),
        helper: 'Wire the rest for me',
      },
    ],
    test: {
      say: 'With F off, Y equals X. Turn F on and every bit flips: 5 (00000101) becomes 250 (11111010).',
      tries: [
        { label: '5, F off', set: { X: 5, F: 0 } },
        { label: '5, F on', set: { X: 5, F: 1 } },
        { label: '0, F on', set: { X: 0, F: 1 } },
        { label: '170, F on', set: { X: 170, F: 1 } },
      ],
    },
    outro: `A single control wire changes what the whole row does. You'll use that move again: one signal deciding how a whole block behaves.`,
  },
  {
    id: 'addsub',
    part: 2,
    title: 'Adder–subtractor',
    kind: 'build',
    board: board('ADDSUB8'),
    chip: 'ADDSUB8',
    intro: `Now put it together: A − B = A + (B flipped) + 1. You have a part that flips B on command, and you have an adder. So where does the + 1 come from?

Look at the adder's carry in, Cin. Nothing has used it so far. It's an extra 1 the adder adds for free.`,
    steps: [
      { say: 'Send B through the FLIP8, and let the SUB switch control it.', place: ['f'], wire: ['b_f', 'sub_f'] },
      { say: 'Feed A and the maybe-flipped B into your 8-bit adder, and its sum out to S.', place: ['add'], wire: ['a_add', 'f_add', 's'] },
      { say: 'Now the + 1: connect SUB to the adder’s carry in as well. One switch now flips B *and* adds 1, which turns B into −B.', wire: ['sub_cin'] },
      { say: 'Wire up the carry out too. When subtracting, it tells you something useful.', wire: ['cout'] },
    ],
    test: {
      say: 'Flip SUB on and off. When subtracting, Cout = 1 means the answer is zero or more. Cout = 0 means it went below zero and wrapped around: 7 − 9 shows 254, which read as a signed number is −2.',
      tries: [
        { label: '20 + 22', set: { A: 20, B: 22, SUB: 0 } },
        { label: '42 − 20', set: { A: 42, B: 20, SUB: 1 } },
        { label: '100 − 1', set: { A: 100, B: 1, SUB: 1 } },
        { label: '7 − 9', set: { A: 7, B: 9, SUB: 1 } },
      ],
    },
    outro: `One wire doing two jobs, and your adder subtracts too. Real processors do it the same way: there's no separate subtraction circuit, just an adder with a row of XORs in front.`,
  },

  // ---------------------------------------------------------------- Part 4
  {
    id: 'longmul',
    part: 3,
    title: 'Multiplying in binary',
    kind: 'explain',
    widget: 'mul',
    intro: `Long multiplication on paper goes like this: multiply the top number by each digit of the bottom number, shift each row one more place to the left, then add up the rows.

In binary it's much easier, because each digit of the bottom number is either 0 or 1. Times 1 gives you the number back, and times 0 gives you 0. So each row is either A (shifted) or nothing at all.

The whole job is **AND, shift, add**, once for every bit. Step through an example on the right.`,
    outro: `Each row means asking one bit of B “are you a 1?” and adding a shifted copy of A if the answer is yes. Next you'll build the piece that makes one row.`,
  },
  {
    id: 'and8',
    part: 3,
    title: 'Multiply by one bit',
    kind: 'build',
    board: board('AND8'),
    chip: 'AND8',
    intro: `“A times one bit” means “A if the bit is 1, otherwise 0”. For a single bit, that's AND: a AND b is a when b is 1, and 0 when b is 0.

So eight AND gates sharing the bit b multiply an 8-bit number by one bit. It's built exactly like your FLIP8, with AND gates where the XORs were.`,
    steps: [
      { say: 'Place an AND gate for bit 0, and wire in bit 0 of A, the shared bit b, and the output.', place: ['g0'], wire: ['a0', 'b0', 'y0'] },
      { say: 'Seven more.', place: ids('g', 1, 7), helper: 'Place them for me' },
      { say: 'Wire them the same way.', wire: range(7).flatMap((i) => [`a${i + 1}`, `b${i + 1}`, `y${i + 1}`]), helper: 'Wire the rest for me' },
    ],
    test: {
      say: 'With b on, Y copies A. With b off, Y is 0.',
      tries: [
        { label: '13 × 1', set: { A: 13, b: 1 } },
        { label: '13 × 0', set: { A: 13, b: 0 } },
        { label: '255 × 1', set: { A: 255, b: 1 } },
      ],
    },
    outro: `That's one row of a long multiplication. Next you'll add up the rows.`,
  },
  {
    id: 'mulstep',
    part: 3,
    title: 'One row at a time',
    kind: 'build',
    board: board('MULSTEP'),
    chip: 'MULSTEP',
    intro: `Each step of a long multiplication does the same thing. It works out its row (A AND one bit of B), adds that row to the running total from the steps before, and moves on to the next place value.

This chip does one step. The running total comes in at the top (Pin) and leaves at the bottom (Pout).`,
    steps: [
      { say: 'Place an AND8 to make this step’s row: either A or zero.', place: ['row'], wire: ['a_row', 'b_row'] },
      { say: 'Place an adder to add the row to the running total coming from above.', place: ['add'], wire: ['row_add', 'pin_add'] },
      { say: 'Nothing should come in on the adder’s carry. The board has a fixed 0 for that: tie it to Cin.', wire: ['zero'] },
      {
        say: 'Here’s the key point. After this step, the lowest bit of the total can’t change any more, because every later row is shifted further left. So bit 0 of the sum is one finished bit of the answer. Send it out on its own.',
        wire: ['bit'],
      },
      {
        say: 'The rest of the total moves on to the next step, shifted one place to the right so it lines up with the next row. In hardware, shifting costs nothing: connect sum bits 1–7 to output bits 0–6, one position over. The carry becomes the top bit.',
        wire: ['shift', 'carry'],
      },
    ],
    test: {
      say: 'This step adds A (when b is on) to Pin, sends out the lowest bit of the result, and passes the rest down as Pout.',
      tries: [
        { label: '13, b on, Pin 0', set: { A: 13, b: 1, Pin: 0 } },
        { label: '13, b on, Pin 20', set: { A: 13, b: 1, Pin: 20 } },
        { label: '13, b off, Pin 20', set: { A: 13, b: 0, Pin: 20 } },
        { label: '200, b on, Pin 200', set: { A: 200, b: 1, Pin: 200 } },
      ],
    },
    outro: `The shift was just a set of wires moved over by one. Whenever this machine needs to multiply or divide by two, it costs no gates at all.`,
  },
  {
    id: 'mul8',
    part: 3,
    title: 'The multiplier',
    kind: 'build',
    board: board('MUL8'),
    chip: 'MUL8',
    intro: `Eight bits in B means eight rows, so stack eight steps, each passing its running total down to the next. Step 0 handles bit 0 of B, step 1 handles bit 1, and so on. Each step finishes one bit of the product, and the last step's total supplies the top eight bits.

The product of two 8-bit numbers can be as big as 255 × 255 = 65,025, so it needs 16 bits.`,
    steps: [
      {
        say: 'Place the first step. It gets all of A, bit 0 of B, and a running total of 0 to start. Its finished bit is bit 0 of the product.',
        place: ['st0'],
        wire: ['a0', 'b0', 'c0', 'p0'],
      },
      { say: 'The second step gets A again, bit 1 of B, and the first step’s running total.', place: ['st1'], wire: ['a1', 'b1', 'c1', 'p1'] },
      { say: 'Six more steps, all identical.', place: ids('st', 2, 7), helper: 'Place them for me' },
      { say: 'Wire them the same way.', wire: range(6).flatMap((i) => [`a${i + 2}`, `b${i + 2}`, `c${i + 2}`, `p${i + 2}`]), helper: 'Wire the rest for me' },
      { say: 'The last step’s running total becomes the top 8 bits of the product.', wire: ['high'] },
    ],
    test: {
      say: 'Try some products. With 255 × 255 every step is busy, and carries ripple across and down the whole stack.',
      tries: [
        { label: '6 × 7', set: { A: 6, B: 7 } },
        { label: '13 × 11', set: { A: 13, B: 11 } },
        { label: '100 × 3', set: { A: 100, B: 3 } },
        { label: '255 × 255', set: { A: 255, B: 255 } },
      ],
    },
    outro: `That's 768 gates: eight copies of one step, each step an AND row plus an adder, each adder two 4-bit adders, and so on down to the gates.`,
  },

  // ---------------------------------------------------------------- Part 5
  {
    id: 'mux',
    part: 4,
    title: 'Choosing',
    kind: 'build',
    board: board('MUX'),
    chip: 'MUX',
    intro: `Division needs a new skill: making a choice. At each step it asks “does the divisor fit?” and keeps one of two numbers depending on the answer.

The part that chooses is a **multiplexer**, or mux for short. It has two data inputs, a and b, and a select input s. When s is 0 the output copies a, and when s is 1 it copies b.`,
    steps: [
      { say: 'Start by making “s is off”: NOT s.', place: ['n'], wire: ['s_n'] },
      { say: 'a should get through only when s is off: a AND (NOT s).', place: ['ga'], wire: ['a_ga', 'n_ga'] },
      { say: 'b should get through only when s is on: b AND s.', place: ['gb'], wire: ['b_gb', 's_gb'] },
      { say: 'At most one of those can be on at a time, so OR them together for the output.', place: ['o'], wire: ['ga_o', 'gb_o', 'o_y'] },
    ],
    test: { say: 'Set s, then flip a and b. Only the selected input affects the lamp; the other is ignored.', truth: true },
    outro: `A mux is a switch controlled by a wire, and it's how circuits make decisions. They don't do one thing *or* the other: they work out both, then choose which result to pass on.`,
  },
  {
    id: 'mux8',
    part: 4,
    title: 'Choosing a number',
    kind: 'build',
    board: board('MUX8'),
    chip: 'MUX8',
    intro: `To choose between two 8-bit numbers, use eight muxes, one per bit, all listening to the same select wire. It's the same pattern as FLIP8 and AND8.`,
    steps: [
      { say: 'Place the mux for bit 0. It takes bit 0 of A and bit 0 of B, listens to S, and drives bit 0 of Y.', place: ['m0'], wire: ['a0', 'b0', 's0', 'y0'] },
      { say: 'Seven more.', place: ids('m', 1, 7), helper: 'Place them for me' },
      { say: 'Wire them the same way.', wire: range(7).flatMap((i) => [`a${i + 1}`, `b${i + 1}`, `s${i + 1}`, `y${i + 1}`]), helper: 'Wire the rest for me' },
    ],
    test: {
      say: 'Flip S to switch the whole number at once.',
      tries: [
        { label: 'S off', set: { A: 42, B: 200, S: 0 } },
        { label: 'S on', set: { A: 42, B: 200, S: 1 } },
      ],
    },
    outro: `Rows of identical parts sharing a control wire are everywhere inside a real processor.`,
  },
  {
    id: 'longdiv',
    part: 4,
    title: 'Dividing in binary',
    kind: 'explain',
    widget: 'div',
    intro: `Long division on paper goes like this: bring down a digit, ask how many times the divisor fits, subtract, and repeat.

In binary the question is simpler, because the divisor fits either **once or not at all**. So each step is:

1. Shift the remainder left and bring down the next bit of A.
2. Try subtracting the divisor.
3. If it fits, keep the difference and write a 1 in the answer. If not, keep the remainder as it was and write a 0.

You already have every part this needs: shifting is free wiring, your adder–subtractor subtracts, and a mux picks which result to keep.`,
    outro: `Eight bits in A means eight of those steps, one after another. Next you'll build one step.`,
  },
  {
    id: 'divstep',
    part: 4,
    title: 'One step of long division',
    kind: 'build',
    board: board('DIVSTEP'),
    chip: 'DIVSTEP',
    intro: `This chip is one step of long division. The remainder so far, R, comes in at the top. The next bit of A (called a) and the divisor D come in from the left. One bit of the answer (q) goes out on the right, and the new remainder goes out the bottom.

There's already one part on the board: a fixed 1, a wire that's always on.`,
    steps: [
      { say: 'Place an adder–subtractor. Tie its SUB pin to the fixed 1, because this one always subtracts. D is what it subtracts.', place: ['sub'], wire: ['one', 'd'] },
      {
        say: '“Shift R left and bring down a” means each of R’s bits moves up one place and a fills the empty bit 0. As always, that’s just wiring: a goes into bit 0, and R’s bits 0–6 go into bits 1–7.',
        wire: ['a_sub', 'r_sub'],
      },
      {
        say: 'Did it fit? There are two ways to tell. If R’s top bit got pushed out by the shift, the shifted number is at least 256, bigger than any divisor. Or the subtraction’s carry out is 1, which means it didn’t borrow. Either one means yes, so use an OR.',
        place: ['fit'],
        wire: ['r7', 'cout'],
      },
      {
        say: 'Now choose the new remainder. If it fit, keep the difference (mux input B). If not, keep the shifted number unchanged (input A, wired the same way as before). The “it fit” signal drives the select.',
        place: ['pick'],
        wire: ['diff', 'a_keep', 'r_keep', 'sel'],
      },
      { say: 'The “it fit” signal is also this step’s bit of the answer. Send it out as q, and send the chosen remainder out the bottom.', wire: ['q', 'rout'] },
    ],
    test: {
      say: 'R always arrives smaller than D, as it does in real long division. Shifting R left and bringing down a gives 2R + a. Check whether D fits into that.',
      tries: [
        { label: 'R 2, a 1, D 3', set: { R: 2, a: 1, D: 3 } },
        { label: 'R 1, a 0, D 3', set: { R: 1, a: 0, D: 3 } },
        { label: 'R 100, a 1, D 150', set: { R: 100, a: 1, D: 150 } },
        { label: 'R 200, a 0, D 201', set: { R: 200, a: 0, D: 201 } },
      ],
    },
    outro: `That's 153 gates of decision-making: subtract, check, choose.`,
  },
  {
    id: 'div8',
    part: 4,
    title: 'The divider',
    kind: 'build',
    board: board('DIV8'),
    chip: 'DIV8',
    intro: `Eight bits in A means eight steps. Long division starts from the *top* of the number, so the first step brings down bit 7 of A, the next brings down bit 6, and so on. Each step hands its remainder down to the next.

The first step starts with a remainder of 0.`,
    steps: [
      { say: 'Place the first step. It gets a remainder of 0, bit 7 of A, and the divisor B. Its answer bit is bit 7 of the quotient Q.', place: ['st0'], wire: ['r0', 'a0', 'd0', 'q0'] },
      { say: 'The second step takes the first step’s remainder, bit 6 of A, and B again.', place: ['st1'], wire: ['r1', 'a1', 'd1', 'q1'] },
      { say: 'Six more steps.', place: ids('st', 2, 7), helper: 'Place them for me' },
      { say: 'Wire them the same way.', wire: range(6).flatMap((i) => [`r${i + 2}`, `a${i + 2}`, `d${i + 2}`, `q${i + 2}`]), helper: 'Wire the rest for me' },
      { say: 'What’s left after the last step is the remainder.', wire: ['rem'] },
    ],
    test: {
      say: 'Try a few divisions. Dividing by zero is interesting: every step “fits”, so the circuit answers 255 remainder 42. A circuit can’t refuse a question. Real calculators add extra logic to spot the zero and show an error.',
      tries: [
        { label: '143 ÷ 11', set: { A: 143, B: 11 } },
        { label: '200 ÷ 7', set: { A: 200, B: 7 } },
        { label: '9 ÷ 10', set: { A: 9, B: 10 } },
        { label: '42 ÷ 0', set: { A: 42, B: 0 } },
      ],
    },
    outro: `At 1,224 gates, this is your biggest chip yet. It's eight subtractors, each making its own decision, and together they do long division.`,
  },

  // ---------------------------------------------------------------- Part 6
  {
    id: 'mux16',
    part: 5,
    title: 'A wider choice',
    kind: 'build',
    board: board('MUX16'),
    chip: 'MUX16',
    intro: `The last few parts put it all together. The finished calculator works out the sum, the difference, the product and the quotient all at once, then shows only the one you asked for. Choosing means multiplexers, and the results can be up to 16 bits wide.

A 16-bit mux is two 8-bit muxes side by side, one for the low 8 bits and one for the high 8, sharing a select wire.`,
    steps: [
      { say: 'The low byte: bits 0–7 of each input, plus the select.', place: ['lo'], wire: ['alo', 'blo', 'slo', 'ylo'] },
      { say: 'The high byte: bits 8–15.', place: ['hi'], wire: ['ahi', 'bhi', 'shi', 'yhi'] },
    ],
    test: {
      say: 'Same as before, twice as wide.',
      tries: [
        { label: 'S off', set: { A: 1000, B: 50000, S: 0 } },
        { label: 'S on', set: { A: 1000, B: 50000, S: 1 } },
      ],
    },
    outro: `A wider bus just means more copies.`,
  },
  {
    id: 'sel4',
    part: 5,
    title: 'Picking one of four',
    kind: 'build',
    board: board('SEL4'),
    chip: 'SEL4',
    intro: `Choosing among four results takes two select bits: 00, 01, 10 or 11. You can build that from two-way choices arranged like a small tournament: bit 0 picks a winner from each pair, then bit 1 picks between the two winners.`,
    steps: [
      { say: 'The first mux chooses between in0 and in1, using select bit 0.', place: ['m01'], wire: ['i0', 'i1', 's01'] },
      { say: 'The second chooses between in2 and in3, also using bit 0.', place: ['m23'], wire: ['i2', 'i3', 's23'] },
      { say: 'The final mux uses bit 1 to choose between the two winners.', place: ['pick'], wire: ['p01', 'p23', 's1', 'y'] },
    ],
    test: {
      say: 'S counts in binary from 0 to 3 and picks the input with that number.',
      tries: [0, 1, 2, 3].map((S) => ({ label: `S = ${S.toString(2).padStart(2, '0')}`, set: { in0: 1111, in1: 2222, in2: 3333, in3: 4444, S } })),
    },
    outro: `The select bits are a binary number naming the input you want. Hold onto that idea: it's how a computer's memory finds a location by its address, just on a much bigger scale.`,
  },
  {
    id: 'calc',
    part: 5,
    title: 'The calculator',
    kind: 'build',
    board: board('CALC'),
    chip: 'CALC',
    intro: `This is it: every chip you've made comes together here.

The operation code OP is two bits: 00 add, 01 subtract, 10 multiply, 11 divide. A and B go to *every* unit at once, and every unit works out its answer at the same time, all the time. The selector shows only the one OP asks for.

The result R is 16 bits, enough for the biggest product.`,
    steps: [
      {
        say: 'Place the adder–subtractor and give it A and B. Its SUB pin gets bit 0 of OP, which is 1 for subtract (01). For multiply and divide it doesn’t matter, because those answers come from other units.',
        place: ['as'],
        wire: ['a_as', 'b_as', 'op_as'],
      },
      { say: 'Place the multiplier and give it A and B.', place: ['mul'], wire: ['a_mul', 'b_mul'] },
      { say: 'Place the divider, and give it A and B too.', place: ['div'], wire: ['a_div', 'b_div'] },
      {
        say: 'Place the selector. Input 0 is the sum: the 8-bit sum in the low bits, the carry as bit 8 (so 200 + 100 = 300 still fits), and zeros above that, from the fixed 0.',
        place: ['sel'],
        wire: ['add_s', 'add_c', 'add_z'],
      },
      {
        say: 'Input 1 is the difference. A negative answer has to look negative across all 16 bits, so when the subtraction borrows (Cout is 0) the top 8 bits must all be 1. A NOT gate inverts Cout, and that one bit gets copied into bits 8–15. This is called **sign extension**.',
        place: ['neg'],
        wire: ['sub_s', 'borrow', 'sign'],
      },
      { say: 'Input 2 is the product, all 16 bits. Input 3 is the division: the quotient in the low byte and the remainder in the high byte.', wire: ['prod', 'quot', 'rem'] },
      { say: 'Last, OP drives the selector, and the selector’s output is the result.', wire: ['op_sel', 'result'] },
    ],
    test: {
      say: 'Each try sets A, B and OP. R shows the raw bits for now. The finished calculator’s display turns them into a proper answer.',
      tries: [
        { label: '12 + 30', set: { A: 12, B: 30, OP: 0 } },
        { label: '30 − 12', set: { A: 30, B: 12, OP: 1 } },
        { label: '7 − 9', set: { A: 7, B: 9, OP: 1 } },
        { label: '12 × 30', set: { A: 12, B: 30, OP: 2 } },
        { label: '200 ÷ 7', set: { A: 200, B: 7, OP: 3 } },
      ],
    },
    outro: `You've built a calculator out of 2,305 AND, OR and NOT gates.

All it needs now is a keypad and a display.`,
  },
  {
    id: 'finale',
    part: 5,
    title: 'Your calculator',
    kind: 'finale',
    intro: `Every key you press sets the switches on A, B and OP, and the answer comes out of your circuit: 2,305 gates working it out.

The display is the one part you didn't build. Turning binary into decimal digits takes a sizeable circuit of its own (look up *double dabble* if you're curious), so that one's supplied.

Click any chip in the circuit below the calculator to go inside it. You can go all the way down to the gates.`,
  },
];

export const LESSON_INDEX = new Map(LESSONS.map((l, i) => [l.id, i]));

/** Parts in the bin once the given lesson index has started. */
export function binAt(index: number, packagedCurrent: boolean): string[] {
  const out: string[] = [];
  LESSONS.forEach((l, i) => {
    if (i < index || (i === index && packagedCurrent)) {
      if (l.chip) out.push(l.chip);
    }
    if (i <= index) for (const t of l.introduces ?? []) out.push(t);
  });
  // Keep the order of first appearance but put gates first.
  const gates = ['NOT', 'AND', 'OR'].filter((g) => out.includes(g));
  return [...gates, ...out.filter((t) => !gates.includes(t) && t !== 'CALC')];
}
