# Desire Lines (rough prototype)

Roguelike engine-builder with an incremental streak. Draw one line a round; its runner repeats it every round. Lines never change, but parts can be put under old ones. Twelve rounds, rising targets, one miss allowed. Buried finds change the rules; new parts unlock between runs. Not linked from the live site.

`rules.js` rules and numbers, `bot.cjs RUNS random|new|greedy [free]` balance (KNOWN=8 for a first run), `check.cjs URL OUTDIR` plays through the page. Serve the folder with any static server.
