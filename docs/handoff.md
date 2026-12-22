# Handoff

> **Superseded.** The game was rebuilt around one mechanic the owner chose, "tradition". Read `docs/tradition.md`. Everything below describes the old slice (now at `/old/`) and is history, except the rule about `src/sealed/`, which still holds.

# Midden, from the first build to a curiosity-first slice

> **Paused (2026-12-18).** The owner judged the `/proto/` fake generic: clear, but a reskin of the genre, with nothing novel. Lesson: the clarity fixes switched off exactly the systems that made the idea novel (memory held by mortal people, mutation when teaching, beliefs that may be false). If this resumes, the owner names the core moment, and prototypes make *that* legible in the first ten seconds. Suggested test: three tiny toys of the core mechanic; stop if none excites. Live builds stay up: the slice at `/`, the fake at `/proto/`.

> **Update, after the fifth playtest:** the curiosity slice (§3, built) still read as incomprehensible and too complex. The owner compared it unfavourably with Candy Box and Magic Research. Decisions: drop the no-digits rule and the ASCII glyphs; use simple drawn assets; keep discovery by experiment but rethink it for clarity. Numbers going up, unlocks and reveals must work together. New process: every opening is first built as a throwaway scripted fake (`proto/`, live at `/proto/`) and played by the owner before any engine work. The ladder is in `docs/opening-ladder.md`. The engine slice below stays in place until a fake is approved.

Read this first. Then `docs/decisions.md` for why the simulation works the way it does, and `README.md` for commands. The original design brief is not in the repo. The owner has it, and this document says where the plan now departs from it.

## 1. Where things stand

- **Repo:** `Golf9949/midden` (public). `main` deploys automatically to https://golf9949.github.io/midden/ through `.github/workflows/pages.yml`, which tests, builds and deploys to GitHub Pages. Pages is set to "GitHub Actions".
- **Stack:** Vite and TypeScript with no UI framework, plus vitest. Node 22 runs `.ts` directly (imports need the `.ts` extension).
- **Commands:**
  - `npm test`: 29 tests.
  - `npm run build`.
  - `node src/bot/run.ts 300 [strategy]`: headless bots and metrics.
  - `node tests/ui-check.cjs http://localhost:4173/`: UI rules in a phone browser. Run `npx vite preview --port 4173` first; add `--bypass-lock` if another preview is running.
- **Dev URL flags** (`?dev=` with comma-separated values): `reset` wipes the save, `seed=N`, `fast`, `overlay` (shows numbers), `nodir` (director off), `alt` (second treatment of key moments), `deep`.
- **Git:** the author is `midden <midden@users.noreply.github.com>`. Keep it neutral. Never put the owner's name, email or personal details in the game, repo or metadata. Commit straight to `main` in small commits, and the push deploys. Commit messages end with the session's attribution trailers. Never quote or describe the hidden layer (§5) anywhere.

### Code map
- `src/sim/`: deterministic simulation with no DOM. All state is one serialisable object (`types.ts`).
  - `world.ts`: grid, world generation, heat, wet, materials, smell, smoke.
  - `game.ts`: `createGame`, `tick`, and `act(state, action)`, the only way the player changes anything.
  - `mind.ts`: memory items, capacity, people, death, recovery, quantities and tallies, `inGrace`.
  - `hyp.ts`: link, adopt, the test flow (fence, arrange, run, look, judge), `measure()` of causes, verbs, practices, rites.
  - `hooks.ts`: extension points.
  - `rng.ts`: mulberry32.
- `src/ui/`:
  - `main.ts`: input (tap, hold for the loupe), modes, action row, nudges, effects, loop, persistence calls.
  - `view.ts`: rendering, memory panel layout.
  - `persist.ts`: localStorage with versioned saves; saves never go backwards across tabs.
  - `style.css`.
- `src/text/era1.ts`: every player-facing line. All lowercase, no `!`, no digits.
- `src/config/era1.ts`: every tunable number.
- `src/director/director.ts`: may only change wind and rain timing.
- `src/bot/`: headless strategies (careful, careless, naive, random, greedy-linker) and the runner.
- `src/sealed/`: the hidden layer; see §5.
- `tests/`: rules (no digits, no `!`, banned words, lowercase), determinism and replay, save round-trip, slice can end, layout, persistence.
- `docs/decisions.md`: every design decision so far. `docs/report.md` is the earlier gate report.

### What the simulation does today (briefly)
- **The ground.** An 18×12 side view of the ground (data is 16 rows deep), with the river in the last column. Heat comes from fires, and wet comes from rain. Bark buried hot turns to tar (`◆`, "black"), and two rows down it becomes char (`▓`, "cold wood"). Seeds in wet rot sprout (`ʎ`, "green"). A cut lets air in and throws its spoil onto the neighbouring columns. Waste piles appear at meals. The hearth burns bark.
- **Memory.** Entries are made by tapping strange things in a cut. Linking two things makes a belief. A test builds two fenced patches by hand, waits, and the player points at the difference. A working verb (`make glue`, `carry fire`, `sow by the rot`) or a "practice" results. The slice ends when a root sown with `sow by the rot` is dug up.
- **Also present:**
  - people with a memory budget, forgetting, death and corrupted recovery;
  - wolves, fever and hunger;
  - teaching with spelling mutation;
  - habit rites;
  - tallies and grouping;
  - a grace period (8 min or the first verb) that switches off deaths, rites and teaching;
  - beckoning on actionable things;
  - nudge lines after 15 s idle;
  - tap-to-look (naming things) and an explicit `dig`.

## 2. Why the direction is changing: four owner playtests

The owner played on an Android phone in Chrome four times, after rounds of fixes each time. Every time, the verdict was "no idea what is going on" and "nothing means anything to me." Specific failures:
- **No purpose or goal.** Without a question to chase, every symbol is noise.
- **ASCII glyphs carry no meaning.** `=` bark, `"` roots, `%` rot, `¦` bone, `,` ash, `:` old dirt and the letters (old writing) are unreadable without labels.
- **Too many systems at once:** dig, take, fire, waste, memory budget, link, test, judge, tally, people, deaths.
- **Every tap dug,** so the ground kept changing under the finger. This is fixed: taps now look, and `dig` is deliberate.
- **The memory panel read as noise.** When starving it showed an alarming dark red block nobody could interpret.
- **Bots and AI critics knew the rules,** so they never experienced the confusion. The metrics looked healthy while the game was unplayable. **Don't trust bot metrics as evidence of comprehension. Only the owner's playtests count.**

The owner wants the first minutes to feel like **curiosity and satisfaction, with little tension.**

## 3. The approved plan: a curiosity-first slice (all five points)

**Status (all five built and deployed; awaiting the owner's playtest):** §3.1 `C.DANGER`, §3.5 `C.FULL_MIND`, §3.2 and §3.3 `ui/goal.ts`, §3.4 `Verdict` in `sim/hyp.ts` and `verdictLine()` in `text/era1.ts`. See the last section of `docs/decisions.md`.

The owner approved all five. Together they knowingly depart from the original brief, which demanded no tutorial, no goals, no labels, permanent danger, and never revealing whether a belief is false. Keep the old systems in the code behind config switches (they may return in later eras). Turn them off for this slice. Don't delete them.

### 3.1 No survival pressure
- No deaths of any kind, and no hunger penalty.
- The hearth can't go out; it may dim visually.
- Wolves (eyes), fever and smell danger are off.
- The memory budget never erodes items: no overflow loss, no nightfall forgetting, no corruption.
- Meals and waste piles can stay as flavour and as the source of rot and seeds for sowing, but ignoring them must harm nothing.
- Add a single config switch, e.g. `C.DANGER = false`. Gate `kill`, `fever`, `wolves`, hunger death, overflow, `nightfallFade`, hearth burn-out and teaching mutation behind it. `inGrace()` already gates most of these; generalise it.

### 3.2 A visible question, always on screen
- A one-line goal in the band's voice sits in a fixed place (suggested: under the sky band, or replacing the speech line's idle state). It changes as the player progresses.
- It is driven by state, not by a timer.
- It is the game's spine: curiosity, always pointing at the next mystery.
- Suggested chain (keep the voice: lowercase, terse, no `!`, no digits):
  1. `the ground is warm in one place. dig there.` until the first dig.
  2. `someone made marks in this ground. keep what you find.` until a few things are kept.
  3. `something black lies by the fire. what makes it?` once tar is seen or kept. A nudge toward digging beside the fire if it hasn't been seen after about 60 s.
  4. Then the guided experiment (§3.3).
  5. After `make glue`: `with a hafted tool the ground goes deeper. the deep ground is older.`
  6. After finding cold wood: `wood that forgot to burn. what holds the fire?` (→ `carry fire`)
  7. After finding green: `green, where the scraps went. could food grow where we choose?` (→ `sow by the rot`, sow it, dig it up: end)
  8. Optional side question at night, once tallies are wanted: `the nights could be counted.` (bone + night → `keep the count`)
- Each line's text goes in `src/text/era1.ts`. The progression logic is a pure function of state (put it in `sim/` or `ui/` and unit-test it).

### 3.3 A guided first experiment
- **The first time only,** walk the player through linking, testing and judging with short in-world prompts in the same goal line. Highlight the one control to use next (reuse the existing `beckon` class).
- **Example sequence for black:**
  1. `link black with what you think makes it.` (the `link` button beckons)
  2. `tap black. then tap what made it.` (black beckons; then `bark` in the quantity line, or the fire, or dirt)
  3. `try it. fence two places.` (the `test` button)
  4. `two places, side by side by the fire.`
  5. `in one, lay bark (=) and cover it with dirt (.). in the other, only dirt.` (palette buttons beckon)
  6. `wait.`
  7. `look in both.`
  8. `is one different? point at it.`
- After the first test, stop guiding. The goal line keeps asking the next question.
- Make the first experiment hard to fail: suggest patch places on both sides of the hearth (equal heat). `measure()` in `hyp.ts` already compares causes between patches.

### 3.4 Satisfaction: tell the player whether they proved it, and why
- After judging, give a plain, in-world verdict (it breaks the brief's "never reveal" rule, by owner approval).
  - **Proven:** `it is true. bark, buried by the fire, turns black. the band can make glue now.` Then make the new verb visibly do something right away: the `make glue` button beckons, and the next deep cut reaches row 7.
  - **Not proven:** say why, derived from `measure()` and the fresh-effect check in `judge()`:
    - nothing formed in either patch (`the black needs heat. neither place was warm enough.`);
    - it formed in both (`both places had bark under dirt. change only one thing.`);
    - you pointed at the wrong cell (`that was there before. look for what is new.`);
    - the belief names something that isn't a cause (`black near bones. the bones made no difference.`).

    Then let them try again with no penalty.
- **Confounds:** today another differing cause is added to the verb's name (`make glue by fire`). Keep that, but explain it once in the verdict (`it worked. but the fire was different too.`).
- **False verbs and practices:** with honest verdicts, false verbs mostly disappear. Keep practices (beliefs about non-strange things become actions like `bury bark`) only if they still read clearly. Otherwise turn them off for the slice.

### 3.5 A simpler screen with labelled areas
- **Labels in small dim lowercase:** `the ground` above the grid, `we have` before the quantity line, `we know` above the knowledge list. Labels contain no digits.
- **Replace the memory panel** (40×12 capacity grid, dots, people strip) for this slice with a simple `we know` list of chips: entries and verbs. Verbs are the buttons the player uses. Tapping an entry shows its description.
- **Hide in this slice:** people, capacity, forgetting, pins, teaching, rites, letter fragments as separate entries. Fold all collected letters into one `marks` entry; see §5 before changing letter behaviour.
- **Keep:**
  - the sky band (night is just colour);
  - the air line (fire `*`, smoke `'` over buried hot bark, which is a good curiosity tell);
  - tap-to-look names (`text/era1.ts` `NAME`);
  - explicit `dig`;
  - the dark hole drawn for an open cut;
  - beckoning;
  - the press-and-hold loupe.
- Quantities stay as words (`roots some`, `bark a few`). The no-digits rule is still in force.

## 4. Rules still in force
- No digits (`0–9`, Unicode `Nd`) anywhere in the UI. Words only. A test enforces this.
- No `!`. Lowercase voice. No banned words: ancient, mysterious, suddenly, you feel, it seems, a sense of, journey, echoes, whispers. Every player-facing string lives in `src/text/era1.ts`.
- Mobile first: portrait, 360–430 px wide, one-handed, tap targets ≥ 44 px, works on iOS Safari and Android Chrome, never relies on vibration. The page never scrolls; `fit()` in `main.ts` sizes rows to the viewport.
- No accounts, analytics or third-party requests. Fonts are self-hosted (DejaVu Sans Mono subset, plus Noto Sans Symbols 2 for the tally glyph).
- The simulation stays deterministic with a seeded RNG. Inputs are recorded against `s.n` for replay.
- Saves: keep the versioned schema. If the state shape changes, bump `VERSION` in `sim/game.ts` and add a migration in `ui/persist.ts`, or reset old saves cleanly. The owner has saves from earlier builds.
- The director may only change wind and rain timing.

## 5. The hidden layer (`src/sealed/`)
- The owner has deliberately not read it, so they can be surprised as a player. It is the "sealed hooks" from the original brief.
- **Never quote, summarise or describe it** in chat, commits, comments, UI text or docs. Refer to it only as "the sealed hooks".
- Don't open `src/sealed/` unless a change breaks its tests (`src/sealed/sealed.test.ts`, run by `npm test`). Even then, keep it working without describing it.
- It plugs in through `src/sim/hooks.ts`. Changes to these areas can affect it, so run the full test suite after touching them:
  - letters and marks collection, and the `note` action on entries;
  - the sky at night;
  - the bone entry;
  - linking;
  - death and extinction;
  - the river;
  - hearth reach.

## 6. How to work
- **Build in small steps and let the owner playtest each one** at the live URL, with `?dev=reset` for a fresh start. Their reaction is the only metric that matters now.
- **For each step, check the phone view yourself first.** Use Playwright (pre-installed; `require('playwright')`, `devices['Pixel 7']` or `devices['iPhone 13']`) and look at the screenshots.
- **Suggested order:**
  1. §3.1 no danger, with config switches;
  2. §3.5 the simpler screen;
  3. §3.2 the goal line;
  4. §3.3 the guided first experiment;
  5. §3.4 verdicts.

  Deploy after each, then ask the owner to play.
- **Keep the tests green.** Update tests that assert the old design: death warnings, careless-death metrics, the memory layout, the "game never reveals" assumptions. Add tests for the goal-line progression and the verdict reasons.
- **Bots can stay** as a regression check that the slice can still be finished (the careful bot finishes 100% today). They say nothing about whether it can be understood.
- Keep `docs/decisions.md` current: one short bullet per decision, deleting stale ones.
