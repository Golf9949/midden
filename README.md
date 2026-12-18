# midden

A browser game about how humanity remembers. Played on a phone, in portrait.

This repository holds the first slice (Era I). Open the deployed page and tap the ground.

## Develop

```
npm install
npm run dev          # local server
npm test             # rules, determinism, the slice can end
npm run build        # static site in dist/
node src/bot/run.ts 1000 [strategy]   # headless bots and pacing metrics
node tests/ui-check.cjs http://localhost:4173/   # UI rules in a phone browser (after npm run build && npx vite preview)
```

Developer URL flags (comma separated in `?dev=`): `reset` wipes the save, `seed=N`, `fast`, `overlay`, `nodir` (director off).

## The opening prototype

`proto/` is a throwaway, scripted fake of the first five minutes (no simulation), deployed at `/proto/`. Flags: `?reset` wipes its save, `?fast` runs time four times faster. See `docs/opening-ladder.md`.

## Layout

- `src/sim/` deterministic simulation, no DOM
- `src/ui/` rendering and input
- `src/text/` every player-facing line
- `src/config/` every tunable number
- `src/director/` pacing (wind and rain only); switchable off
- `src/sealed/` do not read if you intend to play
- `src/bot/` headless runner
- `docs/` gate reports

Fonts: DejaVu Sans Mono (Bitstream Vera licence) and Noto Sans Symbols 2 (OFL), subset and self-hosted.
