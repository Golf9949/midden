// Headless players. They tune difficulty; they say nothing about whether the game is clear or fun.
import { BEDS, birth, create, denR, HOME, HZ, livePerson, mouths, pickNotion, riverDist, step, teach, useful, type Notion, type Pt, type State } from './sim.ts';
import { T } from './tuning.ts';

type Stop = Pt & { wait: number };
export type Style = 'careful' | 'rusher' | 'random' | 'neverfix';
const d = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

function nearestRiver(s: State, p: Pt): Pt {
  const b = BEDS[s.river]!;
  let best: Pt = b[0]!;
  let bd = 1e9;
  for (let i = 0; i + 1 < b.length; i++)
    for (let u = 0; u <= 1; u += 0.1) {
      const q = { x: b[i]!.x + (b[i + 1]!.x - b[i]!.x) * u, y: b[i]!.y + (b[i + 1]!.y - b[i]!.y) * u };
      if (q.x < 16 || q.x > 384 || q.y < 122 || q.y > 640) continue;
      const c = d(q, p) + d(q, HOME) * 0.5;
      if (c < bd) { bd = c; best = q; }
    }
  return best;
}
const danger = (s: State, a: Pt, b: Pt) => {
  for (let u = 0; u <= 1; u += 0.05) if (s.dens.some((x) => d(x, { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u }) < denR(s, x) + 6)) return true;
  return false;
};

function plan(s: State, style: Style, r: () => number): Stop[] {
  const wait = style === 'careful' || style === 'neverfix' ? 0.4 : 0;
  if (style === 'random') return Array.from({ length: 12 }, () => ({ x: 30 + r() * 340, y: 130 + r() * 500, wait: r() < 0.3 ? r() * 1.5 : 0 }));
  const served = (b: Pt) => s.people.filter((p) => p.walk.pts.some((q) => d(q, b) < 22)).length;
  const bushes = [...s.bushes].filter((b) => !b.sick && !danger(s, HOME, b)).sort((a, b) => served(a) - served(b) || d(a, HOME) - d(b, HOME));
  const b = bushes[0];
  if (!b) return [];
  // Half the time in a crowded village, the careful player plants something new on open ground near home.
  if (wait && s.bushes.length < 10 && s.gen > 2 && served(b) >= 1 && b.berries >= 1) {
    for (let k = 0; k < 40; k++) {
      const a = r() * 6.28;
      const q = { x: HOME.x + Math.cos(a) * 85, y: HOME.y + Math.sin(a) * 85 };
      if (s.bushes.some((x) => d(x, q) < 60) || riverDist(s.river, q) < 40 || danger(s, HOME, q)) continue;
      const w = nearestRiver(s, q);
      if (danger(s, q, w)) continue;
      return [{ x: b.x, y: b.y, wait }, { ...q, wait: 0.5 }, { ...w, wait }, { ...q, wait }, { ...HOME, wait: 0 }];
    }
  }
  const w = nearestRiver(s, b);
  if (s.gen < 3 || danger(s, HOME, w) || danger(s, w, b)) return [{ x: b.x, y: b.y, wait }, { ...HOME, wait: 0 }];
  return [{ ...w, wait }, { x: b.x, y: b.y, wait: Math.max(wait, 0.3) }, { ...HOME, wait: 0 }, { x: b.x, y: b.y, wait }, { ...HOME, wait: 0 }];
}

export function play(seed: number, style: Style, trace = false, until = 99): State {
  const s = create(seed);
  let x = seed * 7919 + 13;
  const r = () => ((x = (x * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  let guard = 0;
  let stops: Stop[] = plan(s, style, r);
  let at = 0;
  let hold = 0;
  let laps = 0;
  while (s.phase !== 'end' && guard++ < 2e6) {
    if (s.phase === 'notion') {
      const like: Notion[] = ['basket', 'gourd', 'compost', 'song', 'thrift', 'longday', 'dogs'];
      pickNotion(s, style === 'random' ? s.offer[0]! : like.find((n) => s.offer.includes(n))!);
    } else if (s.phase === 'choose') {
      if (s.gen >= until) return s;
      if (trace) console.log(`g${s.gen} food ${s.food} pop ${mouths(s)} bushes ${s.bushes.length} dust ${s.dustTotal} shrines ${s.shrines.map((h) => h.holy.toFixed(1))} home ${s.people.map((p) => p.walk.last.home + '/' + p.walk.last.pour).join(' ')} news ${s.news}`);
      let into: number | null = null;
      // Grow while the pit is filling, mend when it is not.
      if (style === 'careful' && s.food < mouths(s) * T.ICE * Math.min(1, s.gen / 14)) {
        const bad = s.people.filter((p) => p.walk.born < s.gen - 1 && useful(p.walk.last) < T.EAT).sort((a, b) => useful(a.walk.last) - useful(b.walk.last))[0];
        if (bad) into = bad.id;
      }
      birth(s, into);
      stops = plan(s, style, r);
      at = hold = laps = 0;
    }
    const p = livePerson(s);
    let input = { x: 0, y: 0 };
    if (p && stops.length) {
      const t = stops[at]!;
      const dd = d(p, t);
      if (dd > 4) input = { x: (t.x - p.x) / dd, y: (t.y - p.y) / dd };
      else if ((hold += 1 / 60) >= t.wait) {
        hold = 0;
        if (++at >= stops.length) {
          at = 0;
          laps++;
          // Careful players hand on a short clean loop. Others just keep going until dark.
          if (style !== 'rusher' && style !== 'random' && p.walk.pts.length > HZ * 2 && s.phase === 'day') teach(s);
        }
      }
    } else if (p) input = { x: 1, y: 0 };
    step(s, input);
  }
  return s;
}

if (process.argv[1]?.endsWith('bots.ts')) {
  // Try other numbers without editing: TUNE='{"EAT":3}' node src/tradition/bots.ts 20
  Object.assign(T, JSON.parse(process.env.TUNE ?? '{}'));
  const n = Number(process.argv[2] ?? 40);
  if (process.argv[3]) play(n, process.argv[3] as Style, true);
  else
    for (const style of ['careful', 'neverfix', 'rusher', 'random'] as Style[]) {
      const t0 = Date.now();
      const rs = Array.from({ length: n }, (_, i) => play(i + 1, style));
      const avg = (f: (s: State) => number) => (rs.reduce((a, s) => a + f(s), 0) / n).toFixed(1);
      const pct = (p: number) => rs.map((s) => s.saved).sort((a, b) => a - b)[Math.floor(p * (n - 1))];
      console.log(style.padEnd(9), 'saved', avg((s) => s.saved), `[${pct(0.1)} ${pct(0.5)} ${pct(0.9)}]`, 'pop', avg(mouths), 'food', avg((s) => s.food), 'extinct', rs.filter((s) => s.gen <= 20).length, 'lastgen', avg((s) => s.gen), 'wolf', avg((s) => s.deaths.filter((x) => x.by === 'wolf').length), 'hunger', avg((s) => s.deaths.filter((x) => x.by === 'hunger').length), 'dust', avg((s) => s.dustTotal), 'shrines', avg((s) => s.shrines.length), `${Date.now() - t0}ms`);
    }
}
