# Bit by Bit

**Build a working calculator out of AND, OR and NOT gates, one guided step at a time.**

### [▶ Try it at bitbybit.benratkey.com](https://bitbybit.benratkey.com)

![The 4-bit ripple-carry adder working out 6 + 7, with glowing wires carrying the 1s](docs/ripple-adder.jpg)

Bit by Bit recreates the best part of a computer architecture course: the semester where you start from bare logic gates and keep packaging what you've built into bigger and bigger parts until, at the end, you have a machine that does arithmetic.

You drag parts onto outlines printed on a circuit board and draw wires between pads. Signals glow as they move through the circuit. Each board you finish is packaged into a chip, which becomes a part for the next build. Twenty-six short lessons later, you've built a calculator from **2,305 gates** that adds, subtracts, multiplies and divides numbers from 0 to 255.

It's guided, not a puzzle. Only the right part fits each outline and only the right pad accepts each wire, so nothing can break. The narration explains every step as you make it.

## What you build

| Part | You build | From |
|---|---|---|
| 1. Switches and gates | NOT, AND, OR, then **XOR** | transistor-level gates taken as given |
| 2. Adding | half adder → full adder → 4-bit adder → **8-bit adder** | XOR, AND, OR |
| 3. Subtracting | controlled inverter → **adder–subtractor** | XOR, your adder, two's complement |
| 4. Multiplying | AND row → multiplier step → **8-bit multiplier** | shift-and-add, eight steps stacked |
| 5. Choosing and dividing | multiplexer → **8-bit divider** | restoring long division, eight steps |
| 6. The machine | 4-way selector → **the calculator** | everything above |

Between builds, interactive explainers cover counting in binary, negative numbers, and long multiplication and division done in base 2.

<table>
  <tr>
    <td width="50%"><img src="docs/build-xor.jpg" alt="Building XOR: dashed outlines show where the next gate goes, and the guide explains why"></td>
    <td width="50%"><img src="docs/calculator.jpg" alt="The finished calculator working out 200 ÷ 7 = 28 r 4, with its live circuit below"></td>
  </tr>
  <tr>
    <td>Building XOR from AND, OR and NOT. Outlines show where each part goes.</td>
    <td>The finished machine. Every answer comes out of your 2,305 gates.</td>
  </tr>
</table>

## Things worth trying

- **Look inside any chip.** Click a chip on any board to open it with live signals, and keep clicking: calculator → divider → divider step → adder–subtractor → 8-bit adder → 4-bit adder → full adder → half adder → XOR → gates.
- **Watch a carry ripple.** In the 4-bit adder, try 15 + 1 and see the carry travel down the columns one after another.
- **Divide by zero.** The circuit can't refuse, so it answers 255. The lesson explains why.

## How it works

The simulator is real. Each chip is a netlist of the chips before it, and `src/sim/compile.ts` flattens the whole hierarchy down to primitive gates, sorts them topologically, and evaluates them on every input change. It keeps a record of the signals on every pin at every depth, which is what makes the look-inside view possible. The tests check every chip against plain arithmetic: exhaustively where the inputs are small, and on hundreds of sample pairs for the 8-bit units.

```
src/sim/        data model and gate-level compiler/evaluator
src/circuits/   every chip's netlist and board layout, and the lesson scripts
src/ui/         board (SVG), parts bin, look-inside view, explainers, calculator
src/landing/    the landing page and its zoom-out animation (canvas, drawn from the real circuits)
tests/          chip arithmetic checks and lesson-script consistency checks
```

The site has two pages: the landing page at `/` (`index.html`) and the course at `/app/` (`app/index.html`). The landing page's animation is drawn from the same netlists and layouts as the course, and every lit wire is a real signal from the calculator working out 12 × 12.

Built with [Preact](https://preactjs.com), [Vite](https://vite.dev) and TypeScript. There's no backend: progress is saved in your browser.

## Running it locally

```sh
npm ci
npm run dev      # landing page at http://localhost:5173, course at /app/
npm test
npm run build    # static site in dist/
```

Pushing to `main` tests, builds and deploys the site. See [deploy/DEPLOY.md](deploy/DEPLOY.md).

## License

[MIT](LICENSE) © 2026 Ben Ratkey
