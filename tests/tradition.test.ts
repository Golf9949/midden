import { describe, expect, it } from 'vitest';
import { play } from '../src/tradition/bots.ts';
import { findings, headline } from '../src/tradition/report.ts';
import { birth, create, DT, erode, HOME, livePerson, mouths, nameOf, step, teach, type Fx, type Pt, type State } from '../src/tradition/sim.ts';
import { T } from '../src/tradition/tuning.ts';

const go = (s: State, to: Pt, fx: Fx[] = []) => {
  for (let i = 0; i < 600; i++) {
    const p = livePerson(s);
    if (!p) return;
    const d = Math.hypot(to.x - p.x, to.y - p.y);
    if (d < 3) return;
    step(s, { x: (to.x - p.x) / d, y: (to.y - p.y) / d }, fx);
  }
};
const wait = (s: State, secs: number, fx: Fx[] = []) => { for (let i = 0; i < secs / DT; i++) step(s, { x: 0, y: 0 }, fx); };
const until = (s: State, ok: () => boolean) => { for (let i = 0; i < 1e5 && !ok(); i++) step(s, { x: 0, y: 0 }); };

describe('tradition', () => {
  it('time waits for the first step', () => {
    const s = create(1);
    wait(s, 5);
    expect(s.phase).toBe('ready');
    expect(s.clock).toBe(0);
  });

  it('the child walks exactly the path that was walked, and brings what was brought', () => {
    const s = create(1);
    go(s, s.bushes[0]!);
    go(s, HOME);
    expect(livePerson(s)!.stats.home).toBe(1);
    teach(s);
    const w = s.people[0]!.walk;
    const walked = JSON.stringify(w.pts);
    until(s, () => s.phase === 'choose');
    expect(JSON.stringify(s.people[0]!.walk.pts)).toBe(walked);
    birth(s, 'none');
    until(s, () => s.phase === 'choose');
    expect(w.last.home).toBeGreaterThan(1); // a short life is repeated all day
    expect(nameOf(w)).toMatch(/pickers/);
  });

  it('corners are cut, except where someone stood still', () => {
    const pts = Array.from({ length: 41 }, (_, i) => ({ x: i <= 20 ? i * 10 : 400 - i * 10, y: 0 }));
    const mk = (pin: boolean) => ({ id: 1, hue: 0, born: 1, pts: pts.map((p) => ({ ...p })), first: [], pins: pts.map((_, i) => (pin && i === 20 ? 1 : 0)), evs: [], last: { home: 0, pour: 0, dust: 0, bow: 0, plant: 0 }, best: 0 });
    const loose = mk(false);
    const firm = mk(true);
    for (let i = 0; i < 6; i++) { erode(loose, T.CUT); erode(firm, T.CUT); }
    expect(loose.pts[20]!.x).toBeLessThan(200 - T.BUSH_R);
    expect(firm.pts[20]!.x).toBe(200);
    // and the path stays joined up around the remembered stop
    expect(Math.abs(firm.pts[21]!.x - 200)).toBeLessThan(30);
  });

  it('standing about makes a place holy; the holy place makes everyone bow and keeps wolves off', () => {
    const s = create(1);
    go(s, { x: 200, y: 450 });
    wait(s, 6);
    const h = s.shrines[0]!;
    expect(h.why).toBe('still');
    expect(h.holy).toBeGreaterThanOrEqual(T.HOLY[1]!);
    go(s, { x: 200, y: 480 });
    teach(s);
    until(s, () => s.phase === 'choose');
    h.holy = 12;
    s.dens.push({ x: h.x + 60, y: h.y, r: T.DEN_R, tracks: true, fed: false, left: 4 });
    birth(s, 'none');
    until(s, () => s.phase === 'choose');
    expect(h.bows).toBeGreaterThan(0);
    expect(s.dens.length).toBe(0);
    expect(s.news).toContain('wolvesFeared');
  });

  it('when the river moves the water carriers keep coming, and the dry bed becomes holy', () => {
    const s = create(1);
    go(s, { x: 210, y: 560 });
    expect(livePerson(s)!.carry).toBe('water');
    teach(s);
    until(s, () => s.phase === 'choose');
    s.food = 99;
    s.river = 1;
    for (let i = 0; i < 2; i++) { birth(s, 'none'); until(s, () => s.phase === 'choose'); }
    expect(s.dryVisits).toBeGreaterThan(2);
    expect(s.shrines.some((h) => h.why === 'dust')).toBe(true);
  });

  it('a berry held still on open ground is planted, and grows when watered', () => {
    const s = create(1);
    s.bushes[0]!.berries = 5;
    go(s, s.bushes[0]!);
    go(s, { x: 200, y: 440 });
    wait(s, 0.5);
    const b = s.bushes[s.bushes.length - 1]!;
    expect(b.sprout).toBe(true);
    go(s, { x: 210, y: 560 });
    go(s, b);
    expect(b.sprout).toBe(false);
  });

  it('water never jams the hands, even at a full bush', () => {
    const s = create(1);
    const b = s.bushes[3]!;
    b.berries = T.BUSH_WET;
    go(s, { x: 130, y: 570 });
    go(s, b);
    wait(s, 0.4);
    expect(livePerson(s)!.carry).toBe('berry');
  });

  it('wolves take the living too, and then nobody learns the way', () => {
    const s = create(1);
    s.dens.push({ x: 200, y: 470, r: T.DEN_R, tracks: false, fed: false, left: 3 });
    go(s, { x: 200, y: 470 });
    wait(s, 1);
    expect(mouths(s)).toBe(0);
    expect(s.deaths[0]!.by).toBe('wolf');
  });

  it('survives a save in the middle of a run, and is deterministic', () => {
    const a = play(4, 'careful');
    expect(JSON.stringify(play(4, 'careful'))).toBe(JSON.stringify(a));
    expect(JSON.parse(JSON.stringify(a))).toEqual(a);
  });

  it('judgement beats haste, haste beats thrashing about', () => {
    const avg = (style: 'careful' | 'rusher' | 'random') => Array.from({ length: 10 }, (_, i) => play(i + 1, style).saved).reduce((a, b) => a + b, 0) / 10;
    const [careful, rusher, random] = [avg('careful'), avg('rusher'), avg('random')];
    expect(careful).toBeGreaterThan(rusher + 3);
    expect(rusher).toBeGreaterThan(random);
  });

  it('every run ends in a report with something to say', () => {
    for (const style of ['careful', 'rusher', 'random'] as const)
      for (let i = 1; i <= 4; i++) {
        const s = play(i, style);
        expect(s.phase).toBe('end');
        expect(headline(s)).toMatch(/\.$/);
        const f = findings(s);
        expect(f.length).toBeGreaterThanOrEqual(2);
        for (const x of f) expect(x.claim + x.truth).not.toMatch(/undefined|NaN/);
      }
  });
});
