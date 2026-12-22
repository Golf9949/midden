# midden

A browser game about how traditions outlive their reasons. Phone first, portrait, one finger; also works with a mouse or arrow keys. A run takes about ten minutes.

You live one short life. Your child repeats exactly what you did, and so does every generation after. Then the river moves.

## Develop

```
npm install
npm run dev            # local server
npm test               # rules, determinism, difficulty ordering
npm run build          # static site in dist/
npm run bot -- 40      # headless players and balance numbers (TUNE='{"EAT":4}' tries other tuning)
node tests/play-check.cjs http://localhost:4173/ .reports 390x844   # plays the built game and takes screenshots
```

URL flags: `?reset` wipes the save, `?seed=N`, `?fast=4` speeds time up, `?dev` exposes `window.midden`.

## Layout

- `src/tradition/sim.ts` every rule, no DOM; state is one JSON object
- `src/tradition/tuning.ts` every number
- `src/tradition/text.ts`, `report.ts` the words, and the archaeologist
- `src/tradition/draw.ts`, `sound.ts`, `main.ts` canvas, audio, input and screens
- `src/tradition/bots.ts` headless players for balance
- `docs/tradition.md` the design and why

Earlier attempts are kept for reference: the first slice at `/old/` (`src/sim`, `src/ui`, ...) and the scripted opening at `/proto/`. Do not read `src/sealed/` if you intend to play the first slice.

Fonts: Alegreya and Alegreya Sans (OFL); the old slice uses DejaVu Sans Mono and Noto Sans Symbols 2. All self-hosted.
