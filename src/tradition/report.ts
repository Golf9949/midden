// The end of a run: what an archaeologist makes of what you left, and what actually happened.
import { BEDS, dirOf, HOME, mouths, riverDist, type Pt, type State } from './sim.ts';
import { T } from './tuning.ts';

export interface Finding { at: Pt | null; claim: string; truth: string }
const pick = <A>(s: State, salt: number, xs: A[]): A => xs[Math.abs((s.seed * 31 + salt * 17) | 0) % xs.length]!;
const secs = (x: number) => (Math.round(x) === 1 ? 'a second' : `${Math.round(x)} seconds`);

export function headline(s: State): string {
  const n = mouths(s);
  if (n === 0) return `The fire went out in generation ${Math.min(s.gen, T.GENS)}.`;
  if (s.saved === 0) return 'The ice came. The pit was empty.';
  if (s.saved === n) return n === 1 ? 'One person lived through the ice.' : `All ${n} lived through the ice.`;
  return `${s.saved} of ${n} lived through the ice.`;
}

export function findings(s: State): Finding[] {
  const out: Finding[] = [];
  const shrines = s.shrines.filter((h) => h.peak >= T.HOLY[1]!).sort((a, b) => b.bows - a.bows || b.peak - a.peak);
  const big = shrines[0];
  const truthOf = (h: (typeof shrines)[0]) => {
    const wasRiver = BEDS.some((_, i) => i < s.river && riverDist(i, h) < 40);
    if (h.why === 'still') return `In generation ${h.gen} you stood still here for ${secs(h.secs)}.`;
    return wasRiver ? 'There used to be water here. The river moved. They kept coming.' : 'There used to be something to pick up here. Nobody told them it was gone.';
  };
  if (big)
    out.push({
      at: big,
      claim: pick(s, 1, [
        `The ${dirOf(big)} stones are the ritual heart of the site. We propose a sky god, probably an angry one.`,
        `The ${dirOf(big)} monument aligns with the midsummer sunrise to within forty degrees. This cannot be chance.`,
        `The ${dirOf(big)} stones mark the tomb of a great king. The tomb itself has not been found.`,
      ]) + (big.bows > 20 ? ` The ground is worn by at least ${big.bows} bows.` : ''),
      truth: truthOf(big),
    });
  if (shrines[1])
    out.push({ at: shrines[1], claim: `A second, rival cult was active to the ${dirOf(shrines[1])}. Relations were clearly tense.`, truth: truthOf(shrines[1]) });

  const wolf = s.deaths.filter((d) => d.by === 'wolf');
  if (wolf.length >= 2)
    out.push({
      at: wolf[0]!,
      claim: `Remains of ${wolf.length} people, all facing the same way. A warrior cemetery.`,
      truth: 'There were wolves. They kept walking in.',
    });

  const old = [...s.people].sort((a, b) => a.walk.born - b.walk.born)[0];
  if (old && s.gen - old.walk.born >= 6) {
    const far = old.walk.first.reduce((a, p) => (Math.hypot(p.x - HOME.x, p.y - HOME.y) > Math.hypot(a.x - HOME.x, a.y - HOME.y) ? p : a), HOME as Pt);
    out.push({
      at: far,
      claim: `A processional road, in use for ${Math.min(s.gen, T.GENS) - old.walk.born} generations without a single change to its route.`,
      truth: `You walked it once, in generation ${old.walk.born}.`,
    });
  }
  const planted = s.bushes.filter((b) => !b.wild && !b.sprout);
  if (planted.length)
    out.push({
      at: planted[0]!,
      claim: planted.length > 2 ? `The orchard of ${planted.length} trees follows the stars of the Great Bear, with some errors.` : 'Here, for the first time anywhere, a human being understood farming.',
      truth: 'You stopped walking while holding a berry.',
    });
  const starved = s.deaths.filter((d) => d.by === 'hunger').length;
  if (starved >= 2) out.push({ at: null, claim: `${starved} shallow graves near the fire suggest a time of plague.`, truth: 'They were busy. There was no food.' });
  if (!shrines.length) out.push({ at: null, claim: 'No sign of religion. A cold, practical people.', truth: 'You never stood still long enough.' });
  if (s.dustTotal > 40)
    out.push({ at: null, claim: 'Their language had many words for gratitude.', truth: `They reached for something that was not there ${s.dustTotal} times.` });
  if (out.length < 3) out.push({ at: HOME, claim: `The heap by the fire holds ${s.eaten} berry stones. It was sacred.`, truth: 'It was rubbish.' });
  return out.slice(0, 5);
}
