---
name: verify
description: How to check a Bit by Bit change before committing it - type-check, the chip and lesson invariant tests, the build, and screenshots of the landing page and the course on phone and desktop. Use before committing any change and before opening a PR (pushing to main deploys publicly).
---

# Verify a Bit by Bit change

1. `npm run typecheck`, `npm test` (the chip-correctness and lesson-order invariants live here), `npm run build`.
2. If a circuit changed, check that the gate counts quoted in lesson prose (44, 88, 768, 1,224, 2,305) still match.
3. **Look at it.** `npx vite preview --port 5185 &` (serves `dist/`), then screenshot with headless Chromium (`. ~/.local/share/ms-playwright/env.sh`; `playwright-core` from `~/projects/mosswick/node_modules`): `/` (the landing film; scroll to a few points, since it's driven by scroll) and `/app/` (a lesson you changed), at a phone size (412×915) and a desktop size (1440×900). Check `prefers-reduced-motion` too if the film or animations changed (`page.emulateMedia({ reducedMotion: 'reduce' })`).
4. Try something that should fail in the lesson you touched (a wrong wire, a wrong part) and confirm the guidance appears instead of a broken board.
5. Stop the preview server by its PID (`npx` leaves a child process; stop that one) and delete scratch screenshots.

If a step here is wrong, fix this file in the same PR.
