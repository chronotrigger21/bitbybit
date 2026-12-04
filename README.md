# Bit by Bit

**Try it: https://bitbybit.benratkey.com**

A guided, hands-on course that builds a working 8-bit calculator out of AND, OR and NOT gates.

You drag parts onto outlines printed on a circuit board and draw wires between glowing pads. Every board you finish gets packaged into a chip, and that chip becomes a part in the next build. There are 26 lessons, from a single wire to the finished machine: 2,305 gates that add, subtract, multiply and divide numbers from 0 to 255.

Nothing in it is a puzzle. Only the right part fits each outline, and only the right pad accepts each wire, so you can't break anything. The "do it for me" buttons skip the repetitive parts.

## Run it

```sh
npm ci
npm run dev        # http://localhost:5173 (also on the LAN/tailnet: vite --host)
npm test           # simulator + lesson-script checks
npm run build      # static site in dist/
```

## How it's put together

- `src/sim/`: the data model (`types.ts`) and a compiler (`compile.ts`) that flattens any circuit down to primitive gates, sorts them topologically and evaluates them. It records the signals on every pin at every depth, which is what lets you open any chip and see live values inside.
- `src/circuits/chips.ts`: every chip's netlist and board layout. A chip's circuit is the same board the learner builds in its lesson.
- `src/circuits/lessons.ts`: the course: what's placed and wired in each step, the narration, and the "try it" cases.
- `src/ui/`: Preact components: `Board` (SVG board, drag-to-wire), `Bin` (parts bin), `Peek` (look inside a chip), `Calculator` (the finale), and `explainers/` (binary, two's complement, long multiplication and long division widgets).

Pushing to `main` tests, builds and deploys the site: see [deploy/DEPLOY.md](deploy/DEPLOY.md).

Progress is saved in `localStorage` (`bitbybit:v1`). The lesson map has "Unlock every lesson" and "Start over".
