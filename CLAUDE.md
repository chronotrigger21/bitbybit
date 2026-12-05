# Bit by Bit

Educational web app: a guided course that builds an 8-bit calculator from AND/OR/NOT gates. Vite + Preact + TypeScript, no backend. Progress lives in localStorage. See README.md for the layout.

## Commands
- `npm run dev` (vite --host, port 5173), `npm test` (vitest), `npm run typecheck`, `npm run build` (static `dist/`).

## Invariants (tests enforce these)
- Every chip in `src/circuits/chips.ts` must compute the right answer: `tests/chips.test.ts` checks each against plain arithmetic, and checks that no chip input is left floating. Unused inputs get tied to a `konst` node.
- The finished CALC is exactly 2,305 gates. The lesson text quotes gate counts (44, 88, 768, 1,224, 2,305), so update the prose if a circuit changes.
- `tests/lessons.test.ts`: every build lesson places each chip node and draws each wire exactly once, in an order where both ends of a wire already exist. Terminals and constants are pre-placed.
- Wire endpoints support bit ranges (`'A[0:3]'`) and 1-bit to n-bit fan-out. Ports per pin are derived from the ranges wires use.

## Pages
- `/` is the landing page (`index.html`, `src/landing/`); the course is at `/app/` (`app/index.html`, `src/main.tsx`). Both are Vite entries (`input` in `vite.config.ts`) and share localStorage (`bitbybit:v1`).
- The landing page's film (`src/landing/film.ts`) is a pure function of time drawn on a canvas from the real chips: XOR → HA → FA → ADD4 → ADD8 → MULSTEP → MUL8 → CALC → a calculator case. It replays each chip's build lesson order, and signal colors come from compiling CALC with 12 × 12. Scrolling drives it (`Landing.tsx`); each caption card reaches the reading line when its board is finished. With reduced motion it shows one still per card. If a chip's layout, lesson order or name changes, check the film still nests (each level's `focal` node must be the previous level's chip).

## Design
PCB board (solder-mask green, copper traces that glow when carrying 1) next to an engineer's computation pad (pale green grid paper). Fonts: IBM Plex Sans Condensed (labels, headings) and Atkinson Hyperlegible Next (prose). Not a puzzle: wrong moves are simply not accepted, and every step has a "do it for me".

## Deploy
Public repo (MIT): `chronotrigger21/bitbybit`. Pushing to `main` deploys to https://bitbybit.benratkey.com once CI passes. See `deploy/DEPLOY.md`. Check UI changes with screenshots before pushing.
