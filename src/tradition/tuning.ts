// Every number that shapes a run. Distances are in map units (the map is 400 x 660), times in seconds.
export const T = {
  GENS: 20,
  FIRST_DAY: 14,
  DAY: 24,
  LONGDAY: 6,
  DUSK: 1.8,
  SPEED: 150,
  ROAD: 0.35, // wear above which ground counts as a road
  ROAD_SPEED: 1.18,

  START_FOOD: 6,
  EAT: 3,
  THRIFT: 0.75,
  ICE: 12, // berries each person needs to live through the ice

  BUSH_MAX: 6, // what a bush grows to by itself
  BUSH_WET: 9, // what it can hold if watered
  REGROW: 2,
  WATER: 3,
  FIRST_FRUIT: 3,
  SPROUT_LIFE: 3,
  MAX_BUSHES: 14,
  COMPOST: 2,
  COMPOST_R: 100,

  HOME_R: 36,
  BUSH_R: 25,
  RIVER_R: 17,
  PLANT_HOME: 58,
  PLANT_GAP: 52,
  HAND: 0.16,

  PIN: 0.35, // stand this long and the place is remembered
  HOLY_AFTER: 0.7,
  HOLY_EVERY: 1,
  CUT: 0.25,
  CUT_WINDOW: 4,

  HOLY: [1, 4, 10, 20], // levels: pebbles, cairn, standing stone, ring
  HOLY_MAX: 30,
  HOLY_DUST: 0.6,
  HOLY_BOW: 0.25,
  FORGET: 0.82,
  SHRINE_JOIN: 34,
  BOW_R: 24,
  BOW: [0, 0, 0.5, 0.8, 1.2],
  GUARD: 85,
  GUARD_LV: 40,

  DEN_R: 42,
  DEN_STAY: 4,
  FEAR: 0.22,
  FEAR_LIVE: 0.4,
};
