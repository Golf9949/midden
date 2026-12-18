# Choices where the brief was silent or contradicted itself

Each line: what the brief said or left open → what the build does → why.

## Rules that could not work as written
- **Sprouting was unreachable.** Wet −1 every 30 s with one 30 s rain a day never holds wet ≥ 2 for two days. → Wet decays every 30 s only in the open (the surface and the top two rows of a cut). Under cover it decays every 6 min. The column beside the river never dries below 2. A seed sprouts after a total of one day at wet ≥ 2, under at most two cells of soil (rot and bone stacked above don't count). → Two days made 40–70% of careful runs unfinishable, because daily meal piles push older rot out of reach.
- **Wolves could never kill.** Eyes 5 columns away moving one column every 10 s need 50 s, and the night is 40 s. → Eyes move every 4 s, are drawn to exposed rot, and keep coming until dawn. A fire stops them within its reach (3, as in the brief). They take whoever stands in their column, and only after being visible for ≥ 30 s. Camp is safe while the hearth burns. People working out of the firelight at night are not.
- **Tar could not form beside the hearth.** Heat falls by 1 per cell, so buried bark beside the fire sat at heat 1. → The hearth holds its own column at heat 3 down to row 2. Open air caps the surface at heat 1, so bark lying beside the fire doesn't burn, but bark buried beside it turns to tar.
- **Tar turned into char before anyone judged a glue test.** → Tar forms one row down. Char needs two or more rows (less air). Burying twice by digging next to the hearth makes char out of your own spoil.
- **Truth is decided by the experiment, not a table.** When `wait` begins, the sim snapshots both patches. It records the strange cells already present and measures each cause: bark count, tar count, highest heat, soil heaped since fencing, seeded rot, and wet cells. A verb works only if all four hold:
  - the linked partner is a real cause of the state (black: bark, fire, or soil/rot/bone/stone as cover; cold wood: the same plus black; green: rot/roots for seed, rain/river for wet);
  - that cause measured higher in the test patch than in the control;
  - the state newly formed in the test patch and not in the control;
  - the player pointed at a newly formed cell.

  If another of the state's causes also differed, that cause is added to the verb's name (`make glue by fire`). The verb is just as strong, but muddier knowledge costs more to remember, and the name gives nothing away about truth. False verbs come out the same way. Each cause measures its own named partner: stone, bone and rot are counted as themselves.
- **The slice ends on a consequence.** It ends when a root grown from `sow by the rot` is dug up and eaten, not when the verb is earned: "food grows on purpose". This deliberately changes the brief's trigger. Without it, a no-understanding "kitchen sink" test ended the slice faster than careful play.
- **Practices need evidence.** The pointed cell must have changed during the wait and differ from the control's matching cell. Otherwise the practice comes out false and only touches the ground.
- **Strange cells you haven't taken link as `that`.** Link mode can't be used to detect them.
- **Smoke rises above buried bark that is heating**, a visible tell of a hidden process.
- **Newly formed states look fresh for half a day**, a tell for age. That makes "what formed during the test" visible.
- **The world waits while an experiment is set up**, not only while it runs. Only the hands move.
- **Eyes need rot that has lain on the surface for half a day.**
- **Beliefs about nothing strange become practices.** Each is named for what it physically does (`bury bark`, `leave a root`, `pour water`, `sit the night`, `feed the fire`, `touch the ground`) and does exactly that at the tapped column. That way superstition can make or destroy a real state.
- **A strange cell can be linked only once it has an entry.** The game never names a thing the player hasn't taken. The river column can be linked.
- **The true links needed entries that can't exist.** Bark, fire and rot are familiar and never become entries. → `link` takes any two tappable things: entries, quantity words, a ground cell you have seen, the fire or the sky.
- **`count by hands` and tallying the band were the same link.** → The first `keep the count` + `more than hands` link tallies the band. Linking them again once the tally is more than two hands earns `count by hands`.
- **The first meal at 0:40 was neither dawn nor dusk.** → Meals happen 40 s into each day and at nightfall.
- **Tap targets of 44 px vs 20 px cells.** → A quick tap acts on the cell under the finger. Press and hold shows a loupe (5×3 cells, magnified, cursor on the finger's cell); slide and release to act. The loupe magnifies every cell the same way, so it singles nothing out. Taking from the open cut accepts taps up to 0.8 columns either side of it. The sky and air bands are 44 px tall.

## Design choices
- **Experiments are built by hand.** After fencing, the action row becomes a palette of materials, not outcomes: `=` bark, `"` roots (laid as scraps), `≈` water from the river, `.` heaped soil. Pick one, then tap patch cells. Cutting beside a patch also covers it. A test runs 3 days in about 15 s. You can `let go` while fencing, arranging or looking (letting go after the run counts as `same`). Heat and wet show inside the fences once the wait begins.
- **Judging requires pointing.** To say `not same` you first tap the cell in the test patch that differs. A verb works only if the link is true, the effect formed in the test patch and not the control, and you pointed at it. With `C.FULL_MIND` on (the old design) you otherwise get a verb that looks identical and does nothing, and the game never prints a result. In the curiosity slice the verdict is honest; see below.
- **Cuts.** A tap cuts the column under the finger. Spoil is taken from the bottom of the cut, so what lies near the top stays where it is, and it is thrown onto both neighbours (pushing their columns down). Each dawn, bark falls on a few surface cells (the hearth needs fuel, and fresh bark keeps the tar path open).
- **Observation.** Nothing is seen at the start, including the surface. A surface cell is seen while a band member stands within one column of it (by day) or within firelight (at night). The river column shows once the cells beside it have been seen. Surface heat ≥ 2 always shows as colour, which is the warm cell on the opening screen.
- **People appear only when they act on a player's command** (cut, carry, bury, teach, relight). Eating doesn't count. The bone comes with the one who keeps nights.
- **Old letters are taken one by one.** The letters taken from one cut form one entry, spelled in the order they were tapped. The entry shows those letters rather than the word `marks`. Its description is the `marks` line.
- **Pins cost one glyph.** A pinned item shows `o ` before it.
- **Memory panel layout.** Items wrap at word boundaries. Cells lost at the end of a row cost nothing. Free capacity shows as exactly `capacity − cost` dots.
- **Quantities.** Shown as a line of words between the ground and the panel. It is chrome, so it is free. Each word appears once the band first has that quantity. A quantity entry in memory is live and costs its current spelling. Tallies show only while a working `keep the count` is in memory: forget it and the precision goes.
- **Spelling as the parameter.**
  - `make glue`: row 7 (+1 row per extra letter); one letter short reaches row 4; two short reaches row 3, the same as a plain cut.
  - `carry fire`: lasts a day (+half a day per extra letter), halving for each missing letter.
  - `keep the count`: tallies up to four hands, or eight with an extra letter, or one hand if a letter is missing.
  - `count by hands`: missing a letter, it groups as `||||/`, which saves nothing.
- **Degraded rites** run only on alternate days.
- **False verbs** are used like `carry fire`: tap the verb, then a column. Some spend a person's time. `feed the …` buries a bark.
- **Adopted beliefs** become rites that do something physical, daily, at a place taken from the belief: bury a bark, leave a root (which can seed), pour water, sit out the night (exposed to eyes), or feed the fire at dusk. One line describes the act. So a superstition can make or destroy a real state by accident.
- **Habit rites** form from 3 dusk waste destinations in a row, or from 3 days of first cuts in the same area.
- **Teaching** never produces an obscene spelling. A short blocklist rejects bad mutations and corrupted recoveries; the first sighting was `keep the c*nt`.
- **The director** may change only the wind and when today's rain falls, and never makes a second rain in a day. It reads no hidden state. Its only input is time since something new happened:
  - After 40 s with nothing new, it brings today's rain forward (with a little jitter).
  - After a long quiet stretch with smell in the air, it turns the wind at dawn.

  Rain triggered by pitting was removed: it aimed at one discovery and taught a false rule.
- **Smell and sprouting both use soil cover, not row depth.** Rot under fresh rot still smells and can still sprout. Two cells of soil above stop smell, and three stop sprouting.
- **Feedback rewards only what the player did.** The tremor and brightening fire on taps that put something in memory, never on rites forming or the bone arriving. `fire, carried.` is said whether or not the verb works.
- **Every ignored tap gets a bodily answer.** The cell dips, an out-of-reach column at night flashes dark, the sky ripples, a refused fence shakes the ground. The fire shrinks `*` → `+` → `·` over its last minute of fuel. Eyes are amber and blink as they step.
- **The river gives back.** Waste thrown in the river washes up on the bank column at the next rain, where it can smell and sprout.
- **Rot can be picked back up** from a cut into the hand and carried elsewhere. That is the only answer to a smell at camp.
- **The first tar's cause is seen.** The surface a spoil heap lands on is observed just before it is covered, and the spoil drops in visibly.
- **The ground opens as you dig.** Rows below the deepest seen row collapse to thin bands, and the open rows get taller.
- **Strange states are drawn like everything else.** They dim with age the same way, and only their glyph shapes differ. A shared tint was tried and removed because it worked as a highlight. Held items have a dotted underline.
- **Saves never go backwards.** Each save records its step count. A tab, or a page restored from the browser cache, that is behind the newest save takes it instead of overwriting it. A save that can't be read is kept aside and never overwritten.
- **Salience comes only from acting on beliefs** (adopting or testing them). Reading a description is not using the item, so link-then-let-go can't keep things from fading.
- **A tap right beside an open cut asks twice.** The first tap marks the column; a second tap there cuts. A near-miss can't destroy what you were reading.
- **Tools stay in hand during tests.** Verbs other than `make glue` and waste disposal still work, because the world keeps running between tests.
- **Hunger kills someone already seen** when there is anyone, never a stranger.
- **The wind changes daily**, as the brief says.
- **`count by hands`** needs a tallied quantity above one hand, not two, so it stays reachable after deaths.
- **One memory row per person.** A role's 40 capacity cells are exactly one row of the 40-column panel. A person's name and what they hold sit in their row, and spoken things fill the room left in living rows. Hunger darkens half a row, and death darkens the whole row.
- **Phase 0 (the scripted fake) was skipped.** The real opening was built directly, and the Phase 0 question (do people know what to do with no text?) still needs real people. Bot and critic passes stand in until then.
- **Neutral metadata.** The git author is `midden`. Fonts are self-hosted. The page makes no third-party requests and sets a strict CSP. The repository sits under the owner's account because this environment can't create organisations.

## Curiosity-first slice (owner-approved departures from the brief)
- **No survival pressure.** `C.DANGER = false` switches off hunger, fever, eyes, memory overflow, nightfall forgetting, hearth burn-out and teaching mutation. `danger(s)` (= `C.DANGER` and past the grace period) gates them. The code stays for later eras. The hearth only dims when bark runs out, and stops beckoning. Meals and waste piles remain as the source of rot and seeds.
- **A simpler screen.** `C.FULL_MIND = false` replaces the memory panel with a `we know` list of chips (`knowList()` in `ui/view.ts`): verbs first as buttons, then entries. Every collected letter folds into one `marks` chip in the UI only; each tap notes the next marks entry, so the sim and the sealed hooks see the same items as before. People, capacity, pins, teaching, habit rites and `adopt` are hidden; `us` leaves the quantity line. Labels `the ground`, `we have`, `we know` sit in small dim type. The action row is anchored at the bottom for the thumb, and ground rows may grow to 40 px.
- **A question always on screen.** `goal()` in `ui/goal.ts` is a pure function of the state and the hand's mode; it picks one line from `GOAL` in `text/era1.ts` and says what should breathe (a button, a chip, a quantity, a palette glyph or a ground cell). It sits in a band at the very top, above the sky, so the picture of sky, air and ground stays whole. The old idle nudges are off in the simple screen; the goal line replaces them. If no black has been seen a minute into the world's time (or after a few things are kept), the line points beside the fire.
- **The guided first experiment.** Until a true verb exists or three tests have been judged, a test about black is walked through step by step. Fences are only taken two columns either side of the hearth (equal heat, hearth in neither patch); the control is suggested on the side with no loose bark near the surface. The palette shows only bark and dirt, and lays are only taken where the line says: bark beside the fire in one, dirt over it, dirt beside the fire in the other. A player who follows the line proves `make glue` in 59 of 60 seeds (`tests/goal.test.ts`).
- **Honest verdicts.** `judge()` stores a `Verdict` (`s.verdict`) with a reason: proven, confound, notCause, none (with why: cold, noBark, open, shallow, noSeed, dry), both, missed, wrongCell, causeSame. `verdictLine()` turns it into one sentence, shown in the goal band until the next real action. A failed test gives no verb; the belief goes back into the hand to try again or let go. A confound still adds the cause to the verb's name and the verdict says it once (`it worked. but the fire was different too.`).
- **Materials are compared by what was added.** Bark, rot, bone, stone, black and scraps count as the increase since the fences went up, over the whole pushable column depth. Heat and wet compare as they are; cover already counted from the fences. Before this, stones already in a patch, or pushed past the patch floor by laying, showed up as false confounds (`make glue by stone`).
- **Practices are off in the slice.** A link with no strange thing in it says it is nothing to try, and makes no belief.
- **Saves are version two.** `judged` and `verdict` were added; a version one save migrates with both empty.
