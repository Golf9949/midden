# Choices where the brief was silent or contradicted itself

Each line: what the brief said or left open → what the build does → why.

## Rules that could not work as written
- **Sprouting was unreachable.** Wet −1 every 30 s with one 30 s rain a day never holds wet ≥ 2 for two days. → Wet decays every 30 s only in the open (the surface and the top two rows of a cut). Under cover it decays every 6 min. The column beside the river never dries below 2. A seed sprouts after a total of one day at wet ≥ 2, under at most two cells of soil (rot and bone stacked above don't count). → Two days made 40–70% of careful runs unfinishable, because daily meal piles push older rot out of reach.
- **Wolves could never kill.** Eyes 5 columns away moving one column every 10 s need 50 s, and the night is 40 s. → Eyes move every 4 s, are drawn to exposed rot, and keep coming until dawn. A fire stops them within its reach (3, as in the brief). They take whoever stands in their column, and only after being visible for ≥ 30 s. Camp is safe while the hearth burns. People working out of the firelight at night are not.
- **Tar could not form beside the hearth.** Heat falls by 1 per cell, so buried bark beside the fire sat at heat 1. → The hearth holds its own column at heat 3 down to row 2. Open air caps the surface at heat 1, so bark lying beside the fire doesn't burn, but bark buried beside it turns to tar.
- **Tar turned into char before anyone judged a glue test.** → Tar forms one row down. Char needs two or more rows (less air). Burying twice by digging next to the hearth makes char out of your own spoil.
- **The true-link table read like a recipe list** (critic round 1). → A belief is true when it pairs a strange state with one of its real causes in the rules (black: bark, fire, soil, ash; cold wood: bark, black, fire, soil, ash; green: rot, roots, ash, rain, river, soil). Every such pair leads to the same verb. Verb names are the same whether a verb works or not. Beliefs about nothing strange get plain names from a fixed pool.
- **The true links needed entries that can't exist.** Bark, fire and rot are familiar and never become entries. → `link` takes any two tappable things: entries, quantity words, a ground cell you have seen, the fire or the sky.
- **`count by hands` and tallying the band were the same link.** → The first `keep the count` + `more than hands` link tallies the band. Linking them again once the tally is more than two hands earns `count by hands`.
- **The first meal at 0:40 was neither dawn nor dusk.** → Meals happen 40 s into each day and at nightfall.
- **Tap targets of 44 px vs 20 px cells.** → A quick tap acts on the cell under the finger. Press and hold shows a loupe (5×3 cells, magnified, cursor on the finger's cell); slide and release to act. The loupe magnifies every cell the same way, so it singles nothing out. Taking from the open cut accepts taps up to 0.8 columns either side of it. The sky and air bands are 44 px tall.

## Design choices
- **Experiments are built by hand** (critic round 1: the arrange menu was the recipe card). After fencing, tap `roots` or `bark` in the quantity line to pick it up, then tap patch cells to lay it. Tap the river, then a cell, to pour water. Cut beside or inside a patch so its spoil covers it. The waste pile can go into a patch. A test runs 3 days in about 15 s, and fencing or arranging can be let go.
- **Judging requires pointing.** To say `not same` you first tap the cell in the test patch that differs. A verb works only if the link is true, the effect formed in the test patch and not the control, and you pointed at it. Otherwise you get a verb that looks identical and does nothing. This removes the "always say not same" dominant strategy. The game still never prints a result.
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
- **The director** may change only the wind and when today's rain falls. Its only input is time since something new entered memory or was first seen. After 40 s of nothing new it brings today's rain forward. After a longer quiet stretch with smell in the air, it turns the wind at dawn. It reads no hidden state. The wind otherwise holds for two days, so its link with smell can be learned.
- **Smell and sprouting both use soil cover, not row depth.** Rot under fresh rot still smells and can still sprout. Two cells of soil above stop smell, and three stop sprouting.
- **Feedback rewards only what the player did.** The tremor and brightening fire on taps that put something in memory, never on rites forming or the bone arriving. `fire, carried.` is said whether or not the verb works.
- **Every ignored tap gets a bodily answer.** The cell dips, an out-of-reach column at night flashes dark, the sky ripples, a refused fence shakes the ground. The fire shrinks `*` → `+` → `·` over its last minute of fuel. Eyes are amber and blink as they step.
- **One memory row per person.** A role's 40 capacity cells are exactly one row of the 40-column panel. A person's name and what they hold sit in their row, and spoken things fill the room left in living rows. Hunger darkens half a row, and death darkens the whole row.
- **Phase 0 (the scripted fake) was skipped.** The real opening was built directly, and the Phase 0 question (do people know what to do with no text?) still needs real people. Bot and critic passes stand in until then.
- **Neutral metadata.** The git author is `midden`. Fonts are self-hosted. The page makes no third-party requests and sets a strict CSP. The repository sits under the owner's account because this environment can't create organisations.
