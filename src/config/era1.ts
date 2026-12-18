// Every tunable number of Era I. Starting values; the bots tune them.
// Times are in ticks (one tick = TICK_MS) unless the name says otherwise.

export const TICK_MS = 500;
export const SEC = 2; // ticks per second

export const C = {
  // grid
  COLS: 18, // last column is the river
  ROWS_VISIBLE: 12,
  DEPTH: 16, // rows held in state; rows past ROWS_VISIBLE are never shown in Era I
  PUSH_FLOOR: 11, // spoil pushes shift rows 0..PUSH_FLOOR; the cell at the floor is compressed away
  HEARTH_COL: 5,

  // time
  DAY: 240, // 120 s
  NIGHT: 80, // last 40 s of the day
  MEAL_MORNING: 80, // 0:40 into the day
  // the dusk meal happens at nightfall (DAY - NIGHT)

  // heat
  HEAT_MAX: 3,
  HEAT_DECAY_EVERY: 4,
  HEARTH_BED_ROWS: 3, // the hearth holds rows 0..2 of its column at heat 3
  CARRIED_BED_ROWS: 2,
  SURFACE_HEAT_CAP: 1, // open air cools the surface; sources are exempt

  WIND_DAYS: 2, // the wind holds for two days

  // wet
  WET_MAX: 3,
  WET_DECAY_OPEN: 60, // -1 every 30 s in the open, unless raining
  WET_DECAY_BURIED: 720, // -1 every 6 min under cover
  WET_SINK_EVERY: 20, // wet sinks one row per 10 s
  RIVER_BANK_WET: 1, // the column beside the river never quite dries
  RAIN_LEN: 60,
  RAIN_ADD: 2,

  // materials
  BARK_BURN: 20, // open bark at heat >= 2 burns to ash in 10 s
  TAR_AT: 20, // buried bark at heat >= 2 for 10 s
  CHAR_AT: 90, // ... for 45 s, and only two or more rows down (less air)
  CHAR_MIN_ROW: 2,
  ROT_SMELL_AGE: 60, // rot older than 30 s smells
  ROT_SMELL_MAX_ROW: 1, // buried two rows or deeper: no smell
  ROT_MIN_WET: 1, // rot is wet by nature while fresh
  ROT_FRESH: 960, // ... for four days
  SPROUT_WET: 2,
  SPROUT_TIME: 240, // a day of wet, in total
  SOW_GROW: 120, // a sown seed comes up as a root in half a day
  SPROUT_MAX_ROW: 7, // as deep as a hafted cut reaches
  SPROUT_MAX_COVER: 2, // soil cells above a seed; rot and bone above do not count
  SETTLE_EVERY: 240, // pit waste sinks one row a day
  SETTLE_FLOOR: 2, // ... down to the pit floor
  OLD_SOIL_AGE: 720, // three days
  OLD_SOIL_ROW: 6,
  ROOT_REGROW: 480, // a column's food regrows over two days
  ROOT_ROWS: 3, // roots live in rows 0..2

  // worldgen densities (per cell, rows given)
  GEN_ROOT: 0.38,
  GEN_ROOT_SEEDY: 0.5,
  GEN_BARK: 0.1,
  GEN_FLINT: 0.06,
  GEN_STONE: 0.07,
  GEN_BONE: 0.04,
  GEN_MARK_COLS: 0.8,
  DEADFALL: 4, // bark that falls on the surface each dawn // share of columns with old letters near the surface

  // smell (air line)
  SMELL_SOURCE: 0.5,
  SMELL_KEEP: 0.9,
  SMELL_SPREAD: 0.22,
  SMELL_WIND: 0.3,
  SMELL_SHOW: 0.5,
  SMELL_FEVER: 1.2,

  // cutting
  CUT_TIME: 10,
  CUT_DEPTH: 3,
  GLUE_DEPTH: 7,
  CUT_MAX_DEPTH: 10,
  CUT_OPEN_FOR: 240, // backfills by itself after a day
  NIGHT_CUT_REACH: 4,
  SPOIL_CELLS: 2,

  // waste
  PILE_ROT: 2,
  PILE_BONE: 1,
  PILE_SEEDY: 0.6,
  LAY_SEEDY: 0.75, // roots laid by hand
  CARRY_PIT: 6,
  CARRY_RIVER: 8,
  CARRY_FIRE: 4,
  BURY_TIME: 16,
  BURY_ROW: 3,

  // memory
  // false for the curiosity-first slice: a plain 'we know' list replaces the memory panel, and
  // people, capacity, pins, teaching and habit rites are hidden. The code stays for later eras.
  FULL_MIND: false as boolean,
  CAP_PER_PERSON: 40,
  CAP_HUNGRY: 20,
  PANEL_COLS: 40,
  PANEL_ROWS: 12,
  PINS: 3,
  HOLD_SLOTS: 2,
  OVERFLOW_EVERY: 4, // one letter per 2 s
  SALIENCE_PER_LINK: 240,
  DESC_SHOW: 16, // descriptions fade after 8 s

  // people
  TEACH_TIME: 20,
  MUTATE_ONE_IN: 6,
  RELIGHT_TIME: 20,
  PLACE_FIRE_TIME: 8,
  CAMP_SPREAD: 2,

  // supplies at start
  START_FOOD: 12,
  START_BARK: 6,
  START_FLINT: 2,
  MEAL_FOOD: 2,
  HEARTH_BURN_EVERY: 80, // one bark every 40 s
  HEARTH_NIGHT_REACH: 3, // how far the hearth's light stops eyes at night
  CARRIED_REACH: 3,
  CARRIED_FIRE_LEN: 240,
  CARRIED_FIRE_BARK: 1,
  RITE_LABOUR: 20,

  // the first minutes teach the core: no deaths, no forgetting at nightfall, no rites, no teaching yet
  PILES_AFTER_KEPT: 3, // waste piles start once the player has kept a few things
  GRACE: 960, // eight minutes, or until the first working verb

  // danger. false for the curiosity-first slice: no deaths, hunger, fever, eyes, forgetting,
  // hearth burn-out or teaching mutation. The systems stay in the code for later eras.
  DANGER: false as boolean,
  FEVER_ONSET: 60, // smell over the line at camp for 30 s
  FEVER_KILL: 120, // then 60 s of fever
  EYES_STEP: 8, // eyes move a column every 4 s
  EYES_MIN_DIST: 5,
  EYES_MIN_WARN: 60, // eyes must have been visible 30 s before they can take anyone
  EYES_MAX: 2,
  EYES_ROT_AGE: 120, // rot must lie out half a day before it draws eyes
  DEATH_STILL: 4, // 2 s of stillness

  // recovery
  RECOVER_P: 0.15,
  RECOVER_P_PER_DAY: 0.05,

  // hypotheses
  TEST_DAYS: 3,
  TEST_SPEED: 24, // three days in about 15 s
  PATCH_W: 3,
  PATCH_ROWS: 5,
  HABIT_REPEAT: 3,

  // numeracy
  TALLY_REACH: 20,
  TALLY_REACH_WEAK: 5,
  TALLY_REACH_STRONG: 40,

  // director
  DIRECTOR_RAIN_LEAD: 30,
  DIRECTOR_STALE: 80,

  // persistence
  SAVE_EVERY: 10,
} as const;

// Quantity words. Each threshold is the smallest value that earns the word.
export type QtyKey = 'food' | 'bark' | 'flint' | 'band' | 'nights';
export const WORDS = ['none', 'a few', 'some', 'more than hands', 'many', 'too many to hold'] as const;
export const WORD_AT: Record<QtyKey, number[]> = {
  // none, a few, some, more than hands, many, too many to hold
  food: [0, 1, 4, 11, 21, 41],
  bark: [0, 1, 4, 11, 21, 41],
  flint: [0, 1, 3, 11, 21, 41],
  band: [0, 1, 4, 11, 21, 41],
  nights: [0, 1, 4, 11, 21, 41],
};
