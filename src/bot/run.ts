// Headless runner: node src/bot/run.ts [seeds=1000] [strategy=all] [--out file]
import { cpus } from 'node:os';
import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { fileURLToPath } from 'node:url';
import { C } from '../config/era1.ts';
import { directorStep } from '../director/director.ts';
import { install } from '../sealed/index.ts';
import { act, createGame, tick } from '../sim/game.ts';
import { M } from '../sim/types.ts';
import { STRATEGIES } from './strategies.ts';

install();

const LIMIT = 3600; // 30 minutes
const TEN = 1200;
const SIX = 720;

export interface RunResult {
  strat: string;
  seed: number;
  dir: boolean;
  firstEntry: number;
  firstTar: number;
  gaps: number[];
  firstVerb: number;
  deathsBefore6: Record<string, number>;
  deaths: number;
  end: number;
  dirCount: number;
  warnFail: number;
  falseVerbs: number;
  practices: number;
  rites: number;
  extinct: number;
}

export function runOne(strat: string, seed: number, dir: boolean): RunResult {
  const s = createGame(seed, dir);
  const bot = STRATEGIES[strat](seed);
  while (s.t < LIMIT && s.ended < 0) {
    directorStep(s);
    tick(s);
    if (s.t % 2 === 0 && s.still === 0) {
      const a = bot.decide(s);
      if (a) act(s, a);
    }
    s.fx.length = 0;
  }
  const log = s.log;
  const sec = (t: number) => (t < 0 ? -1 : t / 2);
  const first = (k: string, f: (e: (typeof log)[number]) => boolean = () => true) => log.find((e) => e.k === k && f(e))?.t ?? -1;
  const news = log.filter((e) => ['entry', 'seen', 'verb', 'rite'].includes(e.k) && e.t <= TEN).map((e) => e.t);
  const times = [0, ...new Set(news)].sort((a, b) => a - b);
  const gaps: number[] = [];
  for (let k = 1; k < times.length; k++) gaps.push((times[k] - times[k - 1]) / 2);
  if (s.t >= TEN) gaps.push((TEN - times[times.length - 1]) / 2);
  const deaths = log.filter((e) => e.k === 'death');
  const before6: Record<string, number> = {};
  for (const d of deaths) if (d.t < SIX) before6[String(d.cause)] = (before6[String(d.cause)] ?? 0) + 1;
  return {
    strat, seed, dir,
    firstEntry: sec(first('entry', (e) => e.tag === 'marks') >= 0 ? first('entry', (e) => e.tag === 'marks') : first('entry')),
    firstTar: sec(first('seen', (e) => e.mat === M.TAR)),
    gaps,
    firstVerb: sec(first('verb', (e) => e.truth === true && !String(e.key).startsWith('act:'))),
    deathsBefore6: before6,
    deaths: deaths.length,
    end: sec(s.ended),
    dirCount: s.dirCount,
    warnFail: deaths.filter((d) => s.t >= 0 && d.t - Number(d.warn) < 60).length,
    falseVerbs: log.filter((e) => e.k === 'verb' && e.truth === false).length,
    practices: log.filter((e) => e.k === 'verb' && String(e.key).startsWith('act:')).length,
    rites: log.filter((e) => e.k === 'rite').length,
    extinct: log.filter((e) => e.k === 'extinct').length,
  };
}

const q = (xs: number[], p: number) => {
  if (!xs.length) return NaN;
  const a = [...xs].sort((x, y) => x - y);
  return a[Math.min(a.length - 1, Math.floor(p * a.length))];
};
const f = (x: number) => (Number.isNaN(x) ? '—' : x.toFixed(0));

export function summarise(rs: RunResult[]): string {
  const lines: string[] = [];
  const groups = new Map<string, RunResult[]>();
  for (const r of rs) {
    const k = `${r.strat} / director ${r.dir ? 'on' : 'off'}`;
    groups.set(k, [...(groups.get(k) ?? []), r]);
  }
  lines.push('| strategy / director | n | first entry P50/P90 s | first tar P50/P90 s | new-state gap P50/P90 s | first true verb P50/P90 s | no death before 6:00 | deaths<6:00 by cause | slice end P50/P90 s | ended ≤30 min | ended 10–20 min | warn<30s | dir/run | false verbs/run | extinctions |');
  lines.push('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const [k, g] of groups) {
    const pos = (xs: number[]) => xs.filter((x) => x >= 0);
    const fe = pos(g.map((r) => r.firstEntry));
    const ft = pos(g.map((r) => r.firstTar));
    const gaps = g.flatMap((r) => r.gaps);
    const fv = pos(g.map((r) => r.firstVerb));
    const ends = pos(g.map((r) => r.end));
    const noDeath = g.filter((r) => Object.keys(r.deathsBefore6).length === 0).length / g.length;
    const causes: Record<string, number> = {};
    for (const r of g) for (const [c, n] of Object.entries(r.deathsBefore6)) causes[c] = (causes[c] ?? 0) + n;
    const cs = Object.entries(causes).map(([c, n]) => `${c} ${n}`).join(', ') || '—';
    const in1020 = ends.filter((e) => e >= 600 && e <= 1200).length / g.length;
    lines.push(
      `| ${k} | ${g.length} | ${f(q(fe, 0.5))}/${f(q(fe, 0.9))} (${fe.length}) | ${f(q(ft, 0.5))}/${f(q(ft, 0.9))} (${ft.length}) | ${f(q(gaps, 0.5))}/${f(q(gaps, 0.9))} | ${f(q(fv, 0.5))}/${f(q(fv, 0.9))} (${fv.length}) | ${(noDeath * 100).toFixed(0)}% | ${cs} | ${f(q(ends, 0.5))}/${f(q(ends, 0.9))} | ${((ends.length / g.length) * 100).toFixed(0)}% | ${(in1020 * 100).toFixed(0)}% | ${g.reduce((a, r) => a + r.warnFail, 0)} | ${(g.reduce((a, r) => a + r.dirCount, 0) / g.length).toFixed(1)} | ${(g.reduce((a, r) => a + r.falseVerbs, 0) / g.length).toFixed(2)} | ${g.reduce((a, r) => a + r.extinct, 0)} |`,
    );
  }
  return lines.join('\n');
}

if (isMainThread && process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const n = Number(process.argv[2] ?? 1000);
  const which = process.argv[3] && process.argv[3] !== 'all' ? [process.argv[3]] : Object.keys(STRATEGIES);
  const outIdx = process.argv.indexOf('--out');
  const jobs: [string, number, boolean][] = [];
  for (const st of which) for (const dir of [true, false]) for (let k = 0; k < n; k++) jobs.push([st, 1000 + k, dir]);
  const W = Math.max(1, cpus().length);
  const chunks: (typeof jobs)[] = Array.from({ length: W }, () => []);
  jobs.forEach((j, k) => chunks[k % W].push(j));
  const t0 = Date.now();
  Promise.all(
    chunks.map(
      (chunk) =>
        new Promise<RunResult[]>((res, rej) => {
          const w = new Worker(fileURLToPath(import.meta.url), { workerData: chunk });
          w.on('message', res);
          w.on('error', rej);
        }),
    ),
  ).then((parts) => {
    const all = parts.flat();
    const table = summarise(all);
    console.log(table);
    console.log(`\n${all.length} runs in ${((Date.now() - t0) / 1000).toFixed(0)} s`);
    if (outIdx > 0) writeFileSync(process.argv[outIdx + 1], table + '\n');
  });
} else if (!isMainThread) {
  const chunk = workerData as [string, number, boolean][];
  parentPort!.postMessage(chunk.map(([st, seed, dir]) => runOne(st, seed, dir)));
}

export { C };
