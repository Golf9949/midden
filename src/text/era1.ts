// Every player-facing line of Era I lives here (the sealed hooks keep their own).
// All lowercase. No exclamation marks. No digits. Describe what a thing is like.

export const ROLES = [
  'the one who finds flint',
  'the one who knows roots',
  'the one who keeps nights',
  'the one who tends fire',
  'the quick one',
  'the one who buries',
  'the one who carries water',
  'the one who sings',
  'the young one',
  'the one with the bad hand',
  'the old one',
  'the one who watches',
] as const;

// A band that arrives after extinction has its own names.
export const ROLES_LATER = [
  'the one who digs',
  'the one who smells rain',
  'the one who counts fingers',
  'the one who chews hides',
  'the tall one',
  'the one who stays',
  'the one who fetches',
  'the one who hums',
  'the small one',
  'the one with one eye',
  'the one who limps',
  'the one who looks up',
] as const;

// Past form of each role, for death lines, and what went into the ground with them.
const PAST: Record<string, [string, string[]]> = {
  'the one who finds flint': ['the one who found flint', ['the stones stay where they are.', 'no one knows which stones bite.']],
  'the one who knows roots': ['the one who knew roots', ['the bitter ones and the good ones look the same now.', 'so are the roots.']],
  'the one who keeps nights': ['the one who kept nights', ['so is the count.', 'the bone goes with them.']],
  'the one who tends fire': ['the one who tended fire', ['the fire does not know.', 'someone else feeds it now.']],
  'the quick one': ['the quick one', ['the paths they made are still there.', 'the place they ran to is still there.']],
  'the one who buries': ['the one who buried', ['someone else will have to.', 'the ground does not mind who.']],
  'the one who carries water': ['the one who carried water', ['the path to the river stays.', 'the river does not notice.']],
  'the one who sings': ['the one who sang', ['so is the song.', 'the band is quieter by one song.']],
  'the young one': ['the young one', ['so is what they would have known.', 'the young one was not old enough to keep anything.']],
  'the one with the bad hand': ['the one with the bad hand', ['the hand is in the ground too.', 'what they held, they held badly, and now no one holds it.']],
  'the old one': ['the old one', ['so is most of what the band knew.', 'the oldest things go first.']],
  'the one who watches': ['the one who watched', ['no one watches now.', 'the edge is darker.']],
  'the one who digs': ['the one who dug', ['into the same ground.', 'the holes stay.']],
  'the one who smells rain': ['the one who smelled rain', ['the rain will come anyway.', 'so is the smell of rain.']],
  'the one who counts fingers': ['the one who counted fingers', ['so are the fingers.', 'so is the count.']],
  'the one who chews hides': ['the one who chewed hides', ['the hides go stiff.', 'so is the knack of it.']],
  'the tall one': ['the tall one', ['so is what they reached for.', 'they could see over the others. not now.']],
  'the one who stays': ['the one who stayed', ['they did not go far.', 'still here, lower down.']],
  'the one who fetches': ['the one who fetched', ['nothing comes back now.', 'the paths stay.']],
  'the one who hums': ['the one who hummed', ['so is the tune.', 'the band is quieter.']],
  'the small one': ['the small one', ['there was not much to keep.', 'so is what they had begun to keep.']],
  'the one with one eye': ['the one with one eye', ['they saw half and kept all of it.', 'so is the other half.']],
  'the one who limps': ['the one who limped', ['they kept up, mostly.', 'so is the long way round.']],
  'the one who looks up': ['the one who looked up', ['the sky does not notice.', 'no one looks up now.']],
};

export function deathLine(role: string, pick: number): string {
  const p = PAST[role] ?? [role, ['so is what they held.']];
  return `${p[0]} is in the ground now. ${p[1][pick % p[1].length]}`;
}

export const DESC: Record<string, string[]> = {
  marks: ['marks. someone made these. not us.', 'marks. made on purpose. not by us.', 'marks. someone cut these. no one here.'],
  black: [
    'black. it shines where the bark was. it does not wash off the hand.',
    'black. it holds the finger a moment. it does not wash off.',
    'black. it is warm to hold. it does not wash off the hand.',
  ],
  coldwood: [
    'wood that forgot to burn. it holds a little of the fire.',
    'cold wood. it is lighter than wood. it holds a little of the fire.',
    'wood that forgot to burn. it marks the hand grey.',
  ],
  green: ['green, where the scraps went.', 'green. soft. it was not there before.', 'green. it leans toward the light.'],
  cutbone: ['a bone with cuts. some old, some new.', 'a bone with cuts. the new ones are white.', 'a bone with cuts. someone kept adding them.'],
  night: ['night. it comes every time.', 'night. the same dark as before.', 'night. it comes back.'],
  rain: ['rain. it smells of stone.', 'rain. the ground drinks it.', 'rain. it goes down.'],
  eyes: ['eyes, where the light stops.', 'eyes. two. they wait.', 'eyes, at the edge of the fire.'],
  stink: ['the wind comes from the pit.', 'the wind brings the pit with it.', 'the pit, on the wind.'],
  name: ['a name, wrong in places.', 'someone. the letters came up wrong.', 'a name. not quite the name.'],
  qty: ['a word for it.', 'a word for how much.', 'more or less.'],
};

export const TAKE: Record<string, string[]> = {
  roots: ['roots. bitter. enough.', 'roots. dirt on them. enough.', 'roots. small. enough.'],
  bark: ['bark. dry enough.', 'bark. it will burn.', 'bark. light in the hand.'],
  flint: ['flint. it bites.', 'flint. sharp on one side.', 'flint. it sparks on stone.'],
};

export const LINES = {
  smellCamp: ['the wind comes from the pit.', 'the wind comes from the pit. it stays.', 'the pit comes into camp on the wind.'],
  eyes: ['eyes, where the light stops.', 'eyes, at the edge.', 'eyes. closer than before.'],
  fever: ['hot. the hands shake.', 'hot, and will not sit still.', 'hot. the eyes are wet.'],
  feverGone: ['the heat goes out of them.', 'cool again.', 'the shaking stops.'],
  hungry: ['nothing to eat. the band goes thin.', 'no roots. the band goes thin.', 'the meal is only talk.'],
  fed: ['the band eats.', 'roots, shared.', 'everyone eats.'],
  hearthOut: ['the fire is out.', 'the fire is out. the dark is close.', 'ash. no fire.'],
  relit: ['fire again.', 'the flint takes. fire again.', 'fire. again.'],
  carried: ['fire, carried.', 'fire, where it was not.', 'fire, moved.'],
  sunk: ['no one says it now.', 'it is not said any more.', 'gone out of the band. into the ground.'],
  recovered: ['the letters come up.', 'it comes up out of the ground.', 'it comes up.'],
  same: ['nothing. the patch is only a patch.', 'nothing. dirt is dirt.', 'nothing. the patches are the same.'],
  notSame: [
    'it happens again. it happens where we made it happen.',
    'it happens where we made it happen.',
    'again. only where we made it.',
  ],
  adopt: ['it is decided.', 'it will be done.', 'decided. no one asks why.'],
  broken: ['let go. no one does it now.', 'it stops. the band waits to see.', 'no one does it now.'],
  mutateUp: ['taught wrong. it holds longer wrong.', 'a sound too many. it holds longer.', 'said twice in one place. it holds longer.'],
  mutateDown: ['a sound went missing in the teaching.', 'taught short. something fell out.', 'a sound is gone from it.'],
  arrive: ['others come down to the river. they do not know this ground.', 'others come. the ground is new to them.', 'others. they sit where the fire was.'],
  extinct: ['no one.', 'no one is left to keep anything.', 'the band is in the ground.'],
  planted: ['here the ground was first planted.'],
  digs: ['digs.'],
  card: ['the rest is still in the ground.'],
} as const;

// Habit rites: the band turns a repeated choice into a rule.
export const HABIT: Record<string, { name: string; line: string }> = {
  'dusk:fire': { name: 'dusk rot to fire', line: 'at dusk the rot goes to the fire. no one remembers deciding this.' },
  'dusk:pit': { name: 'dusk rot to the pit', line: 'at dusk the rot goes to the pit. no one remembers deciding this.' },
  'dusk:bury': { name: 'dusk rot under', line: 'at dusk the rot goes under. no one remembers deciding this.' },
  'dusk:river': { name: 'dusk rot to the river', line: 'at dusk the rot goes to the river. no one remembers deciding this.' },
  'dawn:fire': { name: 'first cut by the fire', line: 'at dawn the first cut is by the fire. it has always been.' },
  'dawn:river': { name: 'first cut by the river', line: 'at dawn the first cut is by the river. it has always been.' },
  'dawn:far': { name: 'first cut far side', line: 'at dawn the first cut is on the far side. it has always been.' },
  'dawn:mid': { name: 'first cut between', line: 'at dawn the first cut is between the fire and the river. it has always been.' },
};

// Adopted beliefs become rites: something the band does, at a place, every day.
export const RITE_ACT: Record<string, string> = {
  bark: 'each dawn bark is buried {place}. it is not dug up.',
  root: 'each dawn a root is left in the ground {place}. no one eats it.',
  water: 'each dawn water is carried {place} and poured out.',
  vigil: 'at dusk someone goes to sit {place} until it is light.',
  feed: 'at dusk bark goes into the fire.',
  touch: 'each dawn someone touches the ground {place} twice. the same hand.',
};
// Practices: what a belief about nothing strange turns into. Named for what the hands do.
export const VERB_ACT: Record<string, string> = {
  bark: 'bury bark',
  root: 'leave a root',
  water: 'pour water',
  vigil: 'sit the night',
  feed: 'feed the fire',
  touch: 'touch the ground',
};
export const PLACE = { fire: 'by the fire', river: 'by the river', far: 'on the far side', mid: 'between the fire and the river' };

export const NOUN: Record<string, string> = {
  bark: 'bark',
  food: 'roots',
  roots: 'roots',
  flint: 'flint',
  rot: 'rot',
  ash: 'ash',
  bone: 'bone',
  soil: 'dirt',
  stone: 'stone',
  fire: 'fire',
  sky: 'sky',
  night: 'night',
  black: 'black',
  coldwood: 'cold wood',
  green: 'green',
  marks: 'marks',
  cutbone: 'cut bone',
  rain: 'rain',
  eyes: 'eyes',
  stink: 'stink',
  river: 'river',
  that: 'that',
};

export const VERB_NAME: Record<string, string> = {
  glue: 'make glue',
  carry: 'carry fire',
  count: 'keep the count',
  hands: 'count by hands',
  sow: 'sow by the rot',
};


export const QTY_NOUN: Record<string, string> = { food: 'roots', bark: 'bark', flint: 'flint', band: '', nights: 'nights' };

export const ENTRY_NAME: Record<string, string> = {
  black: 'black',
  coldwood: 'cold wood',
  green: 'green',
  cutbone: 'cut bone',
  night: 'night',
  rain: 'rain',
  eyes: 'eyes',
  stink: 'stink',
};

// Small dim labels over the parts of the screen.
export const LABEL = {
  ground: 'the ground',
  have: 'we have',
  know: 'we know',
  nothing: 'nothing yet',
};

export const ACT = {
  link: 'link',
  adopt: 'adopt',
  test: 'test',
  drop: 'let go',
  run: 'wait',
  same: 'same',
  notSame: 'not same',
  bury: 'bury',
  dig: 'dig',
  river: 'river',
  pin: 'keep',
  unpin: 'loosen',
  break: 'break',
  bark: 'lay bark',
  scraps: 'lay scraps',
  water: 'water',
  cover: 'cover',
};

// What a thing in the ground is, when tapped. The band knows these.
export const NAME: Record<string | number, string> = {
  0: 'dirt.',
  1: 'old dirt. packed hard.',
  2: 'a stone.',
  3: 'flint. sharp. it makes fire.',
  4: 'bark. dry. it burns.',
  5: 'bone.',
  6: 'scraps. they will stink.',
  7: 'ash. what fire leaves.',
  8: 'roots. food.',
  9: 'the river.',
  river: 'the river. it takes things away.',
  marks: 'a mark. {ch}. someone made it.',
  unknown: 'that. it is not dirt.',
};

// When the player has been still a while, one line about what is in front of them. In the band's voice.
export const NUDGE: Record<string, string> = {
  start: 'the ground is warm in one place.',
  dig: 'there is more in the ground.',
  take: 'something in the cut.',
  pile: 'the scraps want a place.',
  holding: 'a pit, the fire, or the river.',
  fire: 'the fire wants bark.',
  out: 'the fire is out. flint, and bark.',
  food: 'roots grow near the top.',
  link: 'a strange thing. and beside it, something known.',
  linking: 'and what else.',
  hyp: 'believe it, or try it.',
  fence: 'two places. one to change, one to leave alone.',
  arrange: 'lay something in one. leave the other as it is. then wait.',
  look: 'the patches wait to be looked at.',
  judge: 'the same, or not the same.',
  point: 'where is it different.',
};

export function vary<T>(xs: readonly T[], n: number): T {
  return xs[((n % xs.length) + xs.length) % xs.length];
}
