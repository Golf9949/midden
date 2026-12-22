// Every line the player reads. Plain and dry; the comedy is in what the village does.
import type { News, Notion } from './sim.ts';

export const SAY = {
  drag: 'Drag anywhere to walk.',
  berries: 'Touch the berries.',
  fire: 'Take them to the fire.',
  again: 'And again. You have one short life.',
  dusk1: 'Your life is over. Your child was watching.',
  gen2: 'You are a new child. The other one will do exactly what you just did.',
  bare: 'The bush is bare. They go through the motions anyway.',
  water: 'Touch the river, then a bush. Water brings berries back.',
  pin: 'Children cut corners. Stand still a moment at a bush or the river, and that stop is remembered.',
  teach: 'A short life is repeated more often. Stop whenever you like.',
  holy: 'You stood here for no reason. The child saw.',
  shrine1: 'Someone has put pebbles there.',
  shrine2: 'It is holy now. Everyone who passes will stop and bow.',
  shrine3: 'The stones are taller. The bowing is longer.',
  dustHoly: 'They keep coming here. They no longer know why.',
  plant: 'The berry went into the ground. Bring it water.',
  grow: 'It grows. Nobody will ever know who thought of this.',
  wolfLive: 'The wolves had you. Nobody learned anything.',
  wolf: 'The wolves took someone. Nobody told them to stop walking there.',
  hunger: 'There was not enough. Someone did not get up.',
  rest: 'The rest of the day goes by.',
  ice: 'The ice is here.',
};

export const NEWS: Record<News, string> = {
  wolfTracks: 'Wolf tracks. Next generation there will be wolves.',
  wolves: 'The wolves have moved in. Anyone whose way leads through will be taken.',
  wolvesLeft: 'The wolves have moved on.',
  wolvesFeared: 'The wolves will not go near the holy stones. They left.',
  riverSoon: 'Water is seeping through new ground. The river is about to move.',
  riverMoved: 'The river has moved. Nobody told the water carriers.',
  bushSick: 'An old bush is withering. This is its last season.',
  bushDead: 'The old bush is gone.',
  sproutDead: 'A sprout dried up. Nobody watered it.',
  hunger: 'The pit was empty. People starved.',
  lastLife: 'This is the last life before the ice.',
};

export const NOTION: Record<Notion, [string, string]> = {
  basket: ['Basket', 'Everyone can carry two berries.'],
  gourd: ['Gourd', 'One trip to the river waters two bushes.'],
  song: ['Work song', 'Children cut corners much less.'],
  dogs: ['Dogs', 'Wolf ground shrinks to half its width.'],
  thrift: ['Soup', 'The village eats a quarter less.'],
  compost: ['Heap', 'Bushes near the fire grow two more berries.'],
  longday: ['Embers', 'Every day is six seconds longer.'],
};
