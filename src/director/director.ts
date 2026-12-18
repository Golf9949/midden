import { C } from '../config/era1.ts';
import { dnext } from '../sim/rng.ts';
import { M, type State } from '../sim/types.ts';
import { idx, RIVER_COL } from '../sim/world.ts';

// The director may change only the wind and when rain falls, to keep pacing.
// It never touches materials, heat, seeds, placement or outcomes, and never says anything.

function seedsWaiting(s: State): boolean {
  const g = s.g;
  for (let c = 0; c < RIVER_COL; c++)
    for (let r = 0; r <= C.SPROUT_MAX_ROW; r++) {
      const i = idx(c, r);
      if ((g.mat[i] === M.ROT || g.mat[i] === M.ASH) && g.seedy[i] && g.wet[i] < C.SPROUT_WET) return true;
    }
  return false;
}

function rotCentre(s: State): number {
  let sum = 0, n = 0;
  for (let c = 0; c < RIVER_COL; c++)
    for (let r = 0; r < 2; r++) if (s.g.mat[idx(c, r)] === M.ROT) { sum += c; n++; }
  return n ? sum / n : -1;
}

export function directorStep(s: State): void {
  if (!s.dirOn || s.ended >= 0 || s.test?.phase === 'run' || s.still > 0) return;
  const ph = s.t % C.DAY;
  const dayStart = s.t - ph;
  // wind: chosen at dawn. Carry a distant pit's smell toward camp so the consequence is seen early and weak.
  if (ph === 1) {
    const rc = rotCentre(s);
    if (rc >= 0) {
      const toward = rc > C.HEARTH_COL ? -1 : 1;
      const far = Math.abs(rc - C.HEARTH_COL) > 5;
      const want = far ? toward : -toward;
      if (want !== s.wind && dnext(s) < 0.7) {
        s.wind = want;
        s.dirCount++;
      }
    }
  }
  // rain: bring it forward when seeds lie waiting dry, or when nothing new has happened for a while.
  const rainDone = s.rainAt < s.t && s.rainAt >= dayStart;
  const rainSoon = s.rainAt >= s.t && s.rainAt - s.t <= C.DIRECTOR_RAIN_LEAD;
  if (!rainDone && !rainSoon && s.t % 10 === 0) {
    const stale = s.t - s.lastNew > C.DIRECTOR_STALE;
    if ((seedsWaiting(s) || stale) && ph < C.DAY - C.RAIN_LEN - C.DIRECTOR_RAIN_LEAD) {
      s.rainAt = s.t + C.DIRECTOR_RAIN_LEAD;
      s.dirCount++;
    }
  }
}
