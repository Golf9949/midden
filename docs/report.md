# Gate report: Era I slice (phases 1–4 built; owner gate pending)

The brief asks for a stop at every gate. The owner asked for autonomous work, so all phases were built in one pass. Each gate was stood in for by bot metrics, automated tests and several rounds of independent critics. The human gates (playtests, real devices) are still open; see section 4.

## 1. What was built
- **Ground.** A deterministic simulation (`src/sim/`) of heat, wet, bark → tar → cold wood, seeds → green, smell on the wind, rain, settling, cuts that let air in and throw spoil, waste, the hearth, night, wolves, fever and hunger.
- **The screen.** Memory as a glyph budget, one 40-cell row per person. It has pins, holding, teaching with spelling mutation, overflow and nightfall forgetting, death into the ground with corrupted recovery, and extinction with a new band.
- **Beliefs.** Linking leads to adopt (a rite that physically acts) or test. Tests are fenced patches you build by hand. The sim checks the claim against measured causes, and the player judges by pointing at what formed. Tallies, `count by hands`, `sow by the rot`, then the clay redraw and the end card.
- **Bots and tests.** Headless bots (`src/bot/`, 5 strategies), 29 automated tests, and a phone-browser UI rule check.

## 2. Deploy link
Not live yet. The repository is private, and free GitHub Pages needs it public. To go live:
1. Settings → General → Danger Zone → change visibility to Public.
2. Settings → Pages → Source: GitHub Actions.
3. Re-run the `pages` workflow, or push anything.

The page will then be at `https://golf9949.github.io/midden/`. Note that this URL contains your GitHub handle; see question 1.

## 3. Bot metrics against the targets
300 seeds per strategy, director on. Run: `node src/bot/run.ts 300`.

| metric | target | result |
|---|---|---|
| first entry (old letters), P90 | ≤ 10 s | careful 19 s, careless 8 s, naive 14 s |
| first tar seen, careful | P50 ≤ 60 s, P90 ≤ 120 s | 24 s / 44 s ✓ |
| gap between new states, first 10 min | median ≤ 45 s, P90 ≤ 90 s | careful 8 / 44 s ✓; naive 11 / 42 s ✓ |
| careful: no death before 6:00 | ≥ 70% | 100% ✓ |
| careless: a death before 6:00 | ≥ 90% | 55% ✗ (see note) |
| every death has ≥ 30 s of visible warning | all | 0 failures in 3,000 runs ✓ |
| careful finishes in 10–20 min | ≥ 80% | 60% ✗ (P50 10.9 min, P90 14.7 min) |
| careful finishes within 30 min | 100%, zero unwinnable | 99–100% (one food-management slip by the bot; the world was still winnable) |
| `sow by the rot` can pass | verified | automated test ✓ |
| director interventions per run | report | careful 3.5, naive 10.7, greedy 18 |

**Notes**
- **careless deaths.** Two critic-driven changes make camp safer, both in the brief's spirit:
  - The brief's hearth reach of 3 protects people at camp.
  - Eyes need rot that has lain out for half a day, so the first threat is the legible one, smell.

  Some careless runs also survive because the bot's random digging buries the rot at camp. That's real emergence, so I report the gap instead of forcing a fix.
- **careful finishing in 10–20 min.** The careful bot already knows every rule and acts at bot speed. 40% of its runs end just under 10 minutes, so humans will be slower.
- **naive bot.** It sees only what a player sees and links and tests at random. It earns a working verb in 8% of runs and never finishes. Ending now means using `sow by the rot`, waiting, then digging up what grew, which random play never does.

  This number most needs a human playtest. The round 3 fun critic's verdict was that the experiment loop isn't learnable yet without reading code. Its fixes for that (smoke above cooking bark, a fresh look for new states, the world waiting while you set up an experiment) went in last.
- **Director on vs off.** The results are nearly identical, which is the honest answer to how much it does.

## 4. Playtest notes
No human playtests yet. I can't run them from here, and the brief's Phase 0 gate needs people who haven't read the brief.

In their place, three rounds of independent AI critics did this:
- **fun:** simulated a first-time player on a phone, second by second;
- **serendipity and novelty:** read the code for leaks and recipes;
- **adversarial:** wrote scripts to break the game.

Consistent signals:
- **What lands.** The first cut showing letters that aren't yours. Watching entries rot letter by letter. The row of a dead person going dark.
- **Riskiest part.** Whether a first-timer discovers how to *build* an experiment and *point* at the result without any text.

## 5. Critic findings applied and rejected
Applied, rounds 1–3 (details in `docs/decisions.md` and the commit log):
- Truth now comes from the experiment (snapshot, fresh effects, measured causes; a confound costs a letter), not a recipe table.
- Practices instead of fake verbs.
- Rites that act on the ground.
- Hand-built experiments with a material palette, not an outcome menu.
- One memory row per person.
- `not same` with pointing.
- Feedback on every ignored tap; the fire visibly runs down; spoil seen landing.
- Rot can be picked up again; the river gives waste back.
- No undo through tabs; no free salience.
- A director limited to player-facing signals.
- Voice fixes.
- Round 3:
  - A confound adds the other cause to the verb's name (`make glue by fire`). The old version, one letter short, was itself a truth signal.
  - Practices need evidence too, which closes the "vending" exploit.
  - Each cause measures its own named partner.
  - The slice ends when food grown on purpose is dug up and eaten, not at the moment of judging. This closes the "kitchen sink" exploit. It is a deliberate change to the brief's end trigger.
  - Strange cells you haven't taken link as `that`.
  - No special tint for strange states (it highlighted discoveries).
  - Smoke rises above buried bark that is heating.
  - Newly formed states look fresh for half a day.
  - The world waits while an experiment is set up.
  - Eyes need rot that has lain out half a day.
  - Clay impressions replace the blur.
  - Fixed: a tally glyph split in half showed as `�`.

Rejected, with reasons:
- **Stars in the night sky to invite a tap.** Conflicts with the sealed hooks.
- **Merge all old letters into one `marks` entry.** Conflicts with the sealed hooks.
- **Thin out the ink of the strange glyphs** (◆ ▓ are dense). They are the brief's glyphs. All strange states instead share one tint, so none stands out above the others.
- **Make spelling act by letter position rather than length.** The brief sanctions the length effects (`carry firre` lasts longer).
- **A green tint above seeded wet rot.** It would reveal a hidden variable (`seedy`).
- **Build the belief from the experiment instead of linking first.** The novelty critic's biggest idea, and maybe the right one for the full game. It's a redesign of the core loop, so it's an owner decision, not a fix; see question 3.
- **Fold all fragments into one entry.** Conflicts with the sealed hooks.
- **Hungry people give 30 cells.** The brief says 20. One missed meal therefore erodes most unpinned memory. That is harsh, but it is avoidable and it is the brief's number.
- **Snap cuts to fixed 3-column bands.** That makes the tar beside the hearth unseeable. Instead, a tap right beside an open cut asks twice.

## 6. Choices where the brief was silent
See `docs/decisions.md`. In short:
- Sprouting, wolves and tar could not work with the brief's numbers, and were fixed as described there.
- Links can take any tappable thing.
- Judging requires pointing.
- Cuts push columns.
- Pins cost a glyph.
- A press-and-hold loupe gives precise taps.
- Phase 0 (the scripted fake) was skipped in favour of the real opening.

## 7. Sealed hooks
Implemented and tested (`src/sealed/sealed.test.ts`, 8 tests).

## 8. Open questions for the owner
1. **Neutral hosting.** Should Pages publish under your GitHub handle, or under a neutral organisation that you create and I then move the repo into? The brief wants a neutral account.
2. **Playtesters.** Who are 2–3 people who haven't read the brief? I'd keep you out of that pool. The questions are whether they find the experiment loop without text and whether they keep playing past minute 5.
3. **Core loop direction.** Right now you link two things into a belief, then run a test. The alternative the critics favoured: you run an experiment, point at a cause and an effect, and the band names the belief after everything that actually differed. It's more novel and fits "the player notices first" better, but it is a rework of the core loop. Should I prototype it as a branch?
