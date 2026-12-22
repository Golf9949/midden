// Every family has its own note, so a village that works has a rhythm, and one that doesn't has gaps in it.
import type { Fx } from './sim.ts';
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
let ctx: AudioContext | null = null;
let out: GainNode | null = null;
export let muted = false;

export function wake() {
  try {
    if (!ctx) {
      ctx = new AudioContext();
      const comp = ctx.createDynamicsCompressor();
      out = ctx.createGain();
      out.gain.value = muted ? 0 : 0.5;
      out.connect(comp).connect(ctx.destination);
    }
    if (ctx.state === 'suspended') void ctx.resume();
  } catch { /* no sound is fine */ }
}
export function mute(m: boolean) {
  muted = m;
  if (out) out.gain.value = m ? 0 : 0.5;
}
function tone(f: number, len: number, vol: number, type: OscillatorType = 'triangle', slide = 1, at = 0) {
  if (!ctx || !out || muted || ctx.state !== 'running') return;
  const t = ctx.currentTime + at;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (slide !== 1) o.frequency.exponentialRampToValueAtTime(f * slide, t + len);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(out);
  o.start(t);
  o.stop(t + len + 0.02);
}
const hz = (semi: number) => 196 * 2 ** (semi / 12);
export function play(f: Fx, live: boolean) {
  const n = hz(SCALE[f.id % SCALE.length]!);
  const v = live ? 0.3 : 0.11;
  switch (f.k) {
    case 'berry': return tone(n, 0.22, v);
    case 'home': tone(n, 0.3, v); return tone(n * 1.5, 0.45, v, 'triangle', 1, 0.08);
    case 'water': return tone(n * 2, 0.16, v * 0.6, 'sine', 0.6);
    case 'pour': return tone(n * 2, 0.3, v * 0.7, 'sine', 1.5);
    case 'plant': return tone(n / 2, 0.3, v, 'sine', 0.8);
    case 'grow': tone(n, 0.5, v); tone(n * 1.25, 0.5, v, 'triangle', 1, 0.1); return tone(n * 1.5, 0.7, v, 'triangle', 1, 0.2);
    case 'dust': return tone(78, 0.09, 0.16, 'square', 0.7);
    case 'pin': return live ? tone(660, 0.06, 0.12, 'sine') : undefined;
    case 'bow': return tone(98, 0.7, 0.13, 'sine');
    case 'shrineUp': tone(98, 1.6, 0.25, 'sine'); return tone(147, 1.6, 0.16, 'sine', 1, 0.15);
    case 'wolf': tone(150, 0.7, 0.3, 'sawtooth', 0.35); return;
    case 'hunger': return tone(110, 1.2, 0.2, 'triangle', 0.7);
    case 'taught': tone(392, 0.4, 0.2); tone(294, 0.6, 0.2, 'triangle', 1, 0.16); return;
    default: return;
  }
}
