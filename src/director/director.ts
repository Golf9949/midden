import { C } from '../config/era1.ts';
import { dnext } from '../sim/rng.ts';
import type { State } from '../sim/types.ts';

// The director may change only the wind and when rain falls, to keep pacing.
// Its only input is a player-facing signal: how long since something new entered memory or was first seen.
// It never reads hidden state (seeds, unobserved cells), never touches materials, heat, placement or outcomes,
// and never says anything.

export function directorStep(s: State): void {
  if (!s.dirOn || s.ended >= 0 || s.test?.phase === 'run' || s.still > 0) return;
  if (s.t % 10 !== 0) return;
  const ph = s.t % C.DAY;
  const dayStart = s.t - ph;
  // after the player pits rot, rain within the day, so what follows follows from their choice
  let pitted: State['log'][number] | undefined;
  for (let k = s.log.length - 1; k >= 0 && !pitted; k--) if (s.log[k].k === 'waste' && s.log[k].dest === 'pit' && !s.log[k].auto) pitted = s.log[k];
  const todayRainAhead = s.rainAt >= s.t && s.rainAt < dayStart + C.DAY - C.RAIN_LEN;
  if (pitted && s.t - pitted.t === 10 && todayRainAhead && s.rainAt - s.t > C.DAY / 2) {
    s.rainAt = s.t + C.DIRECTOR_RAIN_LEAD + Math.floor(dnext(s) * (s.rainAt - s.t - C.DIRECTOR_RAIN_LEAD));
    s.dirCount++;
    return;
  }
  const stale = s.t - s.lastNew > C.DIRECTOR_STALE;
  if (!stale) return;
  // rain: if today's has not fallen and is not about to, bring it forward
  const rainDone = s.rainAt < s.t && s.rainAt >= dayStart;
  const rainSoon = s.rainAt >= s.t && s.rainAt - s.t <= C.DIRECTOR_RAIN_LEAD;
  if (!rainDone && !rainSoon && ph < C.DAY - C.RAIN_LEN - C.DIRECTOR_RAIN_LEAD) {
    s.rainAt = s.t + C.DIRECTOR_RAIN_LEAD + Math.floor(dnext(s) * 20);
    s.dirCount++;
    return;
  }
  // wind: after a long quiet stretch with smell in the air, turn it, so the air line moves
  const smelly = s.smell.some((v) => v > C.SMELL_SHOW);
  if (smelly && s.t - s.lastNew > C.DIRECTOR_STALE * 2 && ph === 0 && dnext(s) < 0.5) {
    s.wind = -s.wind;
    s.dirCount++;
  }
}
