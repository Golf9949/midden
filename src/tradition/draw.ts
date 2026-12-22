// Draws a State. Holds no rules. Light comes from the upper left.
import { BEDS, CELL, COLS, denR, guard, H, HOME, level, livePerson, W, type Bush, type Den, type Fx, type Person, type Pt, type Shrine, type State, type Walk } from './sim.ts';
import { T } from './tuning.ts';

const C = {
  ground: '#dba140', groundLo: '#c98a31', groundHi: '#e8b75a', road: '#f3d490', ink: '#2a1a33', river: '#176f7d', riverHi: '#3fa3a8', bank: '#8f5f2b', dry: '#b98142',
  leaf: '#1f5b3a', leafHi: '#3b8248', leafLo: '#143d2d', berry: '#e0244e', stone: '#8d8296', stoneHi: '#c3bac6', stoneLo: '#5b4f66', ice: '#e9f6f7', iceLo: '#a9d3da',
};
export interface View { scale: number; ox: number; oy: number; w: number; h: number; dpr: number }
interface Bit { x: number; y: number; vx: number; vy: number; life: number; max: number; text?: string; color: string; r: number }
export const bits: Bit[] = [];
const noise = (n: number) => { const x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };
const still = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function burst(f: Fx, live: boolean) {
  const add = (o: Partial<Bit>) => { if (bits.length < 160) bits.push({ x: f.x, y: f.y - 10, vx: 0, vy: -26, life: 1, max: 1, color: C.ink, r: 3, ...o }); };
  const spray = (n: number, color: string, up = 40) => { for (let i = 0; i < n; i++) add({ vx: (Math.random() - 0.5) * 70, vy: -Math.random() * up, color, r: 1.5 + Math.random() * 2.5, life: 0.6, max: 0.6 }); };
  if (f.k === 'home') add({ text: '+' + (f.n ?? 1), color: C.berry, r: live ? 24 : 17, y: f.y - 24 });
  else if (f.k === 'berry' && live) spray(4, C.berry);
  else if (f.k === 'pour') spray(live ? 9 : 4, C.riverHi);
  else if (f.k === 'water' && live) spray(6, C.riverHi);
  else if (f.k === 'dust') { spray(5, '#f3d490', 20); add({ text: '?', color: C.ink, r: 20, y: f.y - 26 }); }
  else if (f.k === 'grow') spray(14, C.leafHi, 70);
  else if (f.k === 'plant') spray(6, C.bank);
  else if (f.k === 'shrineUp') spray(12, C.stoneHi, 60);
  else if (f.k === 'wolf') { spray(16, C.berry, 50); }
}

let groundCv: HTMLCanvasElement | null = null;
let groundKey = '';
function ground(v: View): HTMLCanvasElement {
  const key = `${v.w}x${v.h}`;
  if (groundCv && key === groundKey) return groundCv;
  groundKey = key;
  // Drawn once in map units with generous edges, so any screen shape is covered.
  const c = (groundCv = document.createElement('canvas'));
  const k = 2;
  c.width = (W + 1200) * k;
  c.height = (H + 500) * k;
  const g = c.getContext('2d')!;
  g.scale(k, k);
  g.translate(600, 200);
  g.fillStyle = C.ground;
  g.fillRect(-600, -200, W + 1200, H + 500);
  for (let i = 0; i < 150; i++) {
    g.fillStyle = noise(i) > 0.5 ? C.groundHi : C.groundLo;
    g.globalAlpha = 0.28;
    g.beginPath();
    g.ellipse(-600 + noise(i + 300) * 1600, 100 + noise(i + 600) * 860, 30 + noise(i + 900) * 80, 10 + noise(i + 50) * 22, 0, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  g.lineCap = 'round';
  for (let i = 0; i < 520; i++) {
    const x = -600 + noise(i + 11) * 1600;
    const y = 118 + noise(i + 77) * 830;
    g.strokeStyle = noise(i + 5) > 0.35 ? '#a8712a' : '#f0cb7c';
    g.lineWidth = 1.6;
    g.beginPath();
    for (const d of [-3, 0, 3]) { g.moveTo(x + d * 0.6, y); g.lineTo(x + d * 1.4, y - 5 - noise(i + d) * 4); }
    g.stroke();
  }
  return c;
}

function ridge(g: CanvasRenderingContext2D, y: number, amp: number, seed: number, step: number, color: string, base: number) {
  g.fillStyle = color;
  g.beginPath();
  g.moveTo(-600, base);
  for (let x = -600, i = 0; x <= W + 600; x += step, i++) g.lineTo(x, y - (i % 2 ? amp * (0.5 + noise(i + seed) * 0.5) : -amp * 0.2 * noise(i + seed)));
  g.lineTo(W + 600, base);
  g.fill();
}

function bed(g: CanvasRenderingContext2D, pts: Pt[]) {
  g.beginPath();
  g.moveTo(pts[0]!.x, pts[0]!.y);
  for (let i = 1; i < pts.length - 1; i++) {
    const a = pts[i]!;
    const b = pts[i + 1]!;
    g.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
  }
  const l = pts[pts.length - 1]!;
  g.lineTo(l.x, l.y);
}
// The curve cuts inside the control points, so widen the ends off the map.
const extended = BEDS.map((b) => {
  const a = b[0]!, c = b[1]!, y = b[b.length - 2]!, z = b[b.length - 1]!;
  return [{ x: a.x + (a.x - c.x) * 7, y: a.y + (a.y - c.y) * (Math.abs(a.x - c.x) < 30 ? 0.3 : 2) }, ...b, { x: z.x + (z.x - y.x) * 7, y: z.y + (z.y - y.y) * 1.5 }];
});

export function pathLine(g: CanvasRenderingContext2D, pts: Pt[], closed: boolean) {
  g.beginPath();
  pts.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  if (closed) g.closePath();
}

function shadow(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number) {
  g.fillStyle = 'rgba(70,32,40,.28)';
  g.beginPath();
  g.ellipse(x + rx * 0.35, y, rx, ry, 0, 0, 7);
  g.fill();
}
const disc = (g: CanvasRenderingContext2D, x: number, y: number, r: number, c: string) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };

function bush(g: CanvasRenderingContext2D, b: Bush, now: number) {
  const { x, y } = b;
  if (b.sprout) {
    shadow(g, x, y + 2, 8, 3);
    g.strokeStyle = C.leafHi;
    g.lineWidth = 3;
    g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y + 2); g.lineTo(x, y - 8); g.stroke();
    g.fillStyle = C.leafHi;
    for (const d of [-1, 1]) { g.beginPath(); g.ellipse(x + d * 5, y - 9, 6, 3, d * -0.6, 0, 7); g.fill(); }
    const dy = still ? 0 : Math.sin(now * 4) * 2;
    drop(g, x, y - 26 + dy, 6);
    return;
  }
  shadow(g, x, y + 9, 22, 8);
  const sick = b.sick;
  const lo = sick ? '#5a3a2c' : C.leafLo, mid = sick ? '#80573a' : C.leaf, hi = sick ? '#a57a4b' : C.leafHi;
  const lobes: [number, number, number][] = [[-12, 2, 11], [12, 3, 11], [0, 5, 12], [-7, -8, 11], [8, -7, 11]];
  for (const [a, c, r] of lobes) disc(g, x + a + 1.5, y + c + 2, r, lo);
  for (const [a, c, r] of lobes) disc(g, x + a, y + c, r - 0.5, mid);
  for (const [a, c, r] of lobes) disc(g, x + a - 3, y + c - 3, r * 0.5, hi);
  const at: [number, number][] = [[-10, 1], [9, -4], [1, 8], [-3, -9], [14, 7], [2, -1], [9, -13], [-15, -5], [-7, 9]];
  for (let i = 0; i < Math.floor(b.berries); i++) {
    const [a, c] = at[i % 9]!;
    disc(g, x + a, y + c, 4.2, '#8d0f33');
    disc(g, x + a - 0.6, y + c - 0.8, 3.5, C.berry);
    disc(g, x + a - 1.6, y + c - 2, 1, '#ffc0ca');
  }
}
function drop(g: CanvasRenderingContext2D, x: number, y: number, r: number) {
  g.fillStyle = C.river;
  g.beginPath();
  g.moveTo(x, y - r * 1.5);
  g.quadraticCurveTo(x + r * 1.5, y + r * 0.4, x, y + r);
  g.quadraticCurveTo(x - r * 1.5, y + r * 0.4, x, y - r * 1.5);
  g.fill();
  disc(g, x - r * 0.3, y, r * 0.25, '#c8eef0');
}

function rock(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number) {
  g.fillStyle = C.stoneLo;
  g.beginPath(); g.roundRect(x - w / 2, y - h, w, h, [w * 0.45, w * 0.4, w * 0.2, w * 0.2]); g.fill();
  g.fillStyle = C.stone;
  g.beginPath(); g.roundRect(x - w / 2, y - h, w * 0.72, h * 0.96, [w * 0.45, w * 0.2, w * 0.1, w * 0.2]); g.fill();
  g.fillStyle = C.stoneHi;
  g.beginPath(); g.ellipse(x - w * 0.2, y - h * 0.78, w * 0.16, h * 0.12, -0.4, 0, 7); g.fill();
}
function shrine(g: CanvasRenderingContext2D, h: Shrine) {
  const l = level(h);
  if (!l) return;
  shadow(g, h.x, h.y + 1, 8 + l * 4, 3 + l);
  if (l === 1) { rock(g, h.x - 5, h.y + 2, 8, 5); rock(g, h.x + 5, h.y + 3, 7, 5); rock(g, h.x, h.y - 1, 7, 5); return; }
  if (l === 2) { rock(g, h.x, h.y + 2, 22, 9); rock(g, h.x + 1, h.y - 6, 16, 8); rock(g, h.x - 1, h.y - 13, 10, 7); return; }
  if (l === 4) for (const d of [-1, 1]) { rock(g, h.x + d * 21, h.y - 6, 11, 24); rock(g, h.x + d * 15, h.y + 8, 10, 14); }
  rock(g, h.x, h.y + 2, 17, 40);
  g.strokeStyle = C.berry;
  g.lineWidth = 2;
  g.beginPath(); g.arc(h.x - 1, h.y - 22, 4, 0, 5); g.stroke();
}

function paw(g: CanvasRenderingContext2D, x: number, y: number, a: number) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = 'rgba(42,26,51,.6)';
  g.beginPath(); g.ellipse(0, 2, 4, 3.4, 0, 0, 7); g.fill();
  for (const d of [-4, -1.4, 1.4, 4]) { g.beginPath(); g.ellipse(d, -3 + Math.abs(d) * 0.4, 1.3, 2, 0, 0, 7); g.fill(); }
  g.restore();
}
function wolf(g: CanvasRenderingContext2D, x: number, y: number, dir: number, rest: boolean, t: number) {
  shadow(g, x, y + 1, 15, 4);
  g.save(); g.translate(x, y); g.scale(dir, 1);
  g.fillStyle = C.ink; g.strokeStyle = C.ink; g.lineCap = 'round'; g.lineWidth = 3;
  const up = rest ? 5 : 11;
  if (!rest) { g.beginPath(); for (const [lx, ph] of [[-9, 0], [-5, 2], [6, 1], [10, 3]] as const) { g.moveTo(lx, -8); g.lineTo(lx + Math.sin(t * 7 + ph) * 3, 0); } g.stroke(); }
  g.beginPath(); g.ellipse(0, -up, 14, 6, -0.08, 0, 7); g.fill();
  g.beginPath(); g.moveTo(-12, -up); g.quadraticCurveTo(-21, -up + 1, -22, -up + 7); g.stroke();
  g.beginPath(); g.moveTo(8, -up - 5); g.lineTo(13, -up - 14); g.lineTo(16, -up - 8); g.lineTo(25, -up - 4); g.lineTo(14, -up + 3); g.fill();
  if (!rest) disc(g, 16, -up - 5, 1.4, '#ffd34d');
  g.restore();
}
function den(g: CanvasRenderingContext2D, s: State, d: Den, now: number) {
  const r = denR(s, d);
  if (d.tracks) { for (let i = 0; i < 9; i++) paw(g, d.x + Math.cos(i * 2.4) * r * (0.25 + i * 0.08), d.y + Math.sin(i * 2.4) * r * (0.25 + i * 0.08), i); return; }
  g.fillStyle = d.fed ? 'rgba(42,26,51,.1)' : 'rgba(176,20,52,.28)';
  g.beginPath(); g.arc(d.x, d.y, r, 0, 7); g.fill();
  if (!d.fed) { g.strokeStyle = '#a01237'; g.lineWidth = 2; g.setLineDash([5, 6]); g.stroke(); g.setLineDash([]); }
}

function hut(g: CanvasRenderingContext2D, x: number, y: number) {
  shadow(g, x, y, 17, 5);
  g.fillStyle = '#7a4a34'; g.beginPath(); g.moveTo(x - 16, y); g.quadraticCurveTo(x - 4, y - 14, x, y - 32); g.quadraticCurveTo(x + 5, y - 14, x + 16, y); g.closePath(); g.fill();
  g.fillStyle = '#a8694a'; g.beginPath(); g.moveTo(x - 16, y); g.quadraticCurveTo(x - 4, y - 14, x, y - 32); g.lineTo(x + 2, y); g.closePath(); g.fill();
  g.fillStyle = C.ink; g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x, y - 13); g.lineTo(x + 5, y); g.fill();
  g.strokeStyle = C.ink; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x - 3, y - 37); g.lineTo(x + 1, y - 29); g.moveTo(x + 4, y - 37); g.lineTo(x - 1, y - 29); g.stroke();
}
function hearth(g: CanvasRenderingContext2D, s: State, now: number) {
  const { x, y } = HOME;
  // The heap: everything the village has ever eaten.
  const m = Math.min(1, Math.sqrt(s.eaten / 500));
  if (m > 0.05) {
    const w = 10 + m * 26, h = 5 + m * 22;
    shadow(g, x - 48, y + 14, w, 5);
    g.fillStyle = '#6d4636'; g.beginPath(); g.ellipse(x - 48, y + 14, w, h, 0, Math.PI, 0); g.fill();
    g.fillStyle = '#8c5c44'; g.beginPath(); g.ellipse(x - 52, y + 14, w * 0.75, h * 0.82, 0, Math.PI, 0); g.fill();
    for (let i = 0; i < m * 34; i++) { const a = noise(i) * Math.PI, q = Math.sqrt(noise(i + 40)); disc(g, x - 48 + Math.cos(a) * w * q * 0.9, y + 13 - Math.sin(a) * h * q * 0.85, 1.5, i % 3 ? '#f2dcc0' : '#8d0f33'); }
  }
  shadow(g, x, y + 5, 19, 7);
  for (let i = 0; i < 9; i++) { const a = (i / 9) * 6.28; rock(g, x + Math.cos(a) * 16, y + 5 + Math.sin(a) * 7, 8, 6); }
  const f = still ? 0 : Math.sin(now * 9) * 2 + Math.sin(now * 13) * 1.5;
  for (const [w, h, c] of [[11, 31, '#d9371f'], [8, 22, '#f28a1f'], [4.5, 12, '#ffe07a']] as const) {
    g.fillStyle = c; g.beginPath(); g.moveTo(x - w, y + 2);
    g.quadraticCurveTo(x - w * 1.1, y - h * 0.5, x + f * 0.6, y - h - f); g.quadraticCurveTo(x + w * 1.2, y - h * 0.4, x + w, y + 2); g.fill();
  }
}

export function figure(g: CanvasRenderingContext2D, x: number, y: number, hue: number, o: { live?: boolean; walk?: number; face?: number; carry?: string | null; n?: number; bow?: boolean; id?: number }) {
  const k = o.live ? 1.18 : 0.92;
  shadow(g, x, y + 1, 8 * k, 3 * k);
  g.save();
  g.translate(x, y - Math.abs(Math.sin(o.walk ?? 0)) * 2.5);
  g.scale(k * (o.face ?? 1), k);
  if (o.bow) g.transform(1, 0, -0.75, 0.72, 0, 0);
  else g.rotate(Math.sin(o.walk ?? 0) * 0.07);
  const skin = ['#5c3426', '#8a5638', '#a96f49', '#6f422d'][(o.id ?? 0) % 4]!;
  g.strokeStyle = C.ink; g.lineWidth = 3; g.lineCap = 'round';
  const st = Math.sin(o.walk ?? 0) * 4;
  g.beginPath(); g.moveTo(-2.5, -5); g.lineTo(-2.5 + st, 0); g.moveTo(2.5, -5); g.lineTo(2.5 - st, 0); g.stroke();
  const body = new Path2D('M0-22C5-22 9-12 10-4Q0-1-10-4C-9-12-5-22 0-22Z');
  g.fillStyle = `hsl(${hue} 62% 40%)`; g.fill(body);
  g.save(); g.clip(body); g.fillStyle = `hsl(${hue} 70% 56%)`; g.beginPath(); g.ellipse(-5, -12, 7, 14, 0.15, 0, 7); g.fill(); g.restore();
  g.lineWidth = 1.6; g.stroke(body);
  disc(g, 0, -24, 6.6, C.ink); disc(g, 1.3, -23, 4.8, skin);
  if (o.carry) {
    g.strokeStyle = skin; g.lineWidth = 2.6; g.beginPath(); g.moveTo(5, -16); g.lineTo(12, -19); g.stroke();
    if (o.carry === 'water') {
      g.fillStyle = '#7b4a2f'; g.beginPath(); g.arc(14, -21, 6, 0, Math.PI); g.fill(); g.fillStyle = C.riverHi; g.beginPath(); g.ellipse(14, -21, 6, 2, 0, 0, 7); g.fill();
    } else for (let i = 0; i < (o.n ?? 1); i++) { disc(g, 13 + i * 6, -22 - i * 3, 4.6, '#8d0f33'); disc(g, 12.6 + i * 6, -22.6 - i * 3, 3.7, C.berry); }
  }
  g.restore();
}

const memo = new Map<number, { x: number; y: number; w: number; f: number }>();
let wearCv: HTMLCanvasElement | null = null;
let wearAt = -9;

export function draw(g: CanvasRenderingContext2D, s: State, v: View, o: { now: number; sel: Walk | null; ice: number; hint: Pt | null; dt: number }) {
  const { now } = o;
  g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0);
  g.fillStyle = C.ground;
  g.fillRect(0, 0, v.w, v.h);
  g.setTransform(v.dpr * v.scale, 0, 0, v.dpr * v.scale, v.ox * v.dpr, v.oy * v.dpr);
  g.drawImage(ground(v), -600, -200, W + 1200, H + 500);

  if (!wearCv) { wearCv = document.createElement('canvas'); wearCv.width = COLS; wearCv.height = H / CELL; }
  if (now - wearAt > 0.4 || now < wearAt) {
    wearAt = now;
    const w = wearCv.getContext('2d')!;
    const im = w.createImageData(COLS, H / CELL);
    s.wear.forEach((x, i) => { im.data[i * 4] = 246; im.data[i * 4 + 1] = 219; im.data[i * 4 + 2] = 158; im.data[i * 4 + 3] = Math.min(205, x * 420); });
    w.putImageData(im, 0, 0);
  }
  g.imageSmoothingEnabled = true;
  g.drawImage(wearCv, 0, 0, W, H);

  // River: old beds, the one to come, the one that is.
  g.lineCap = 'round'; g.lineJoin = 'round';
  for (let i = 0; i < s.river; i++) {
    bed(g, extended[i]!);
    g.strokeStyle = C.bank; g.lineWidth = 32; g.globalAlpha = 0.45; g.stroke(); g.globalAlpha = 1;
    g.strokeStyle = C.dry; g.lineWidth = 27; g.stroke();
    g.strokeStyle = '#8f5f2b'; g.lineWidth = 1.6; g.setLineDash([9, 13, 4, 17]); g.stroke(); g.setLineDash([]);
  }
  if (s.riverSoon) { bed(g, extended[(s.river + 1) % BEDS.length]!); g.strokeStyle = C.river; g.globalAlpha = 0.75; g.lineWidth = 6; g.setLineDash([2, 13]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
  bed(g, extended[s.river]!);
  g.strokeStyle = C.bank; g.lineWidth = 36; g.stroke();
  g.strokeStyle = C.river; g.lineWidth = 30; g.stroke();
  g.strokeStyle = C.riverHi; g.lineWidth = 2.4; g.setLineDash([22, 34, 8, 40]); g.lineDashOffset = still ? 0 : -now * 26; g.stroke();
  g.save(); g.translate(5, 7); g.globalAlpha = 0.6; g.lineDashOffset = still ? 30 : 30 - now * 20; g.stroke(); g.restore();
  g.setLineDash([]); g.lineDashOffset = 0;

  // Mountains, and the ice coming down them a little every generation.
  const cold = Math.min(1, (s.gen - 1) / T.GENS);
  g.fillStyle = `hsl(${200 - cold * 5} ${52 - cold * 12}% ${70 + cold * 8}%)`;
  g.fillRect(-600, -500, W + 1200, 560);
  g.fillStyle = '#8a6f98'; g.fillRect(-600, 56, W + 1200, 62);
  ridge(g, 62, 52, 3, 46, '#8a6f98', 120);
  g.save();
  g.beginPath();
  const iceY = 24 + cold * 84;
  g.moveTo(-600, -500);
  for (let x = -600, i = 0; x <= W + 600; x += 22, i++) g.lineTo(x, iceY + (noise(i + 9) - 0.5) * (12 + cold * 14) + (i % 2 ? 7 : 0));
  g.lineTo(W + 600, -500); g.clip();
  ridge(g, 62, 52, 3, 46, C.ice, 120);
  ridge(g, 82, 30, 8, 34, C.iceLo, 130);
  g.restore();
  g.save(); g.globalAlpha = 1 - cold * 0.6; ridge(g, 100, 22, 21, 38, '#5d4169', 120); g.restore();
  if (cold > 0.4) { g.save(); g.globalAlpha = (cold - 0.4) * 1.3; ridge(g, 104, 16, 40, 27, C.ice, 122); g.restore(); }

  // Ways: all of them faintly while choosing, the chosen one plainly.
  if (s.phase === 'choose' || s.phase === 'notion') {
    for (const p of s.people) {
      if (p.live) continue;
      pathLine(g, p.walk.pts, true);
      g.strokeStyle = `hsl(${p.walk.hue} 60% 32%)`; g.globalAlpha = o.sel ? 0.16 : 0.45; g.lineWidth = 2.5; g.stroke();
    }
    g.globalAlpha = 1;
  }
  const way = (w: Walk, closed: boolean) => {
    pathLine(g, w.pts, closed);
    g.strokeStyle = C.ink; g.lineWidth = 6; g.stroke();
    g.strokeStyle = `hsl(${w.hue} 85% 66%)`; g.lineWidth = 3.2; g.stroke();
    for (let i = 1; i < w.pts.length; i++) if (w.pins[i] && !w.pins[i - 1]) { const p = w.pts[i]!; disc(g, p.x, p.y, 6, C.ink); disc(g, p.x, p.y, 3.6, '#fff3d0'); }
  };
  if (o.sel) {
    if (o.sel.first.length && o.sel.born < s.gen - 1) { pathLine(g, o.sel.first, true); g.strokeStyle = C.ink; g.globalAlpha = 0.5; g.lineWidth = 2; g.setLineDash([3, 6]); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }
    way(o.sel, true);
  }
  const me = livePerson(s);
  if (me && s.phase === 'day') way(me.walk, false);

  for (const d of s.dens) den(g, s, d, now);
  for (const h of s.shrines) if (guard(h)) { g.strokeStyle = C.stoneLo; g.globalAlpha = 0.35; g.lineWidth = 1.5; g.setLineDash([2, 7]); g.beginPath(); g.arc(h.x, h.y, guard(h), 0, 7); g.stroke(); g.setLineDash([]); g.globalAlpha = 1; }

  const things: [number, () => void][] = [];
  things.push([HOME.y, () => hearth(g, s, now)]);
  const huts = Math.min(8, Math.ceil(s.people.length / 2));
  const spots: [number, number][] = [[-40, -24], [2, -40], [-72, -2], [44, -18], [72, 8], [-38, 52], [40, 46], [-84, 34]];
  for (let i = 0; i < huts; i++) things.push([HOME.y + spots[i]![1], () => hut(g, HOME.x + spots[i]![0], HOME.y + spots[i]![1])]);
  for (const b of s.bushes) things.push([b.y, () => bush(g, b, now)]);
  for (const h of s.shrines) things.push([h.y, () => shrine(g, h)]);
  for (const d of s.dens) if (!d.tracks) for (const k of [0, 1]) {
    const a = still ? k * 3 : now * (0.5 + k * 0.2) + k * 3;
    const r = denR(s, d) * 0.55;
    const x = d.x + (d.fed ? k * 24 - 12 : Math.cos(a) * r);
    const y = d.y + (d.fed ? k * 9 : Math.sin(a) * r * 0.7);
    things.push([y, () => wolf(g, x, y, d.fed ? 1 : -Math.sin(a) > 0 ? 1 : -1, d.fed, now)]);
  }
  const crowd = s.phase === 'choose' || s.phase === 'notion';
  s.people.forEach((p: Person, i) => {
    if (p.dead) return;
    let { x, y } = p;
    if (crowd) { const a = (i / Math.max(1, s.people.length)) * 6.28 + 1; x += Math.cos(a) * 30; y += 8 + Math.sin(a) * 18; }
    const m = memo.get(p.id) ?? { x, y, w: 0, f: 1 };
    const dx = x - m.x, dy = y - m.y, q = Math.hypot(dx, dy);
    if (q > 0.05 && q < 60) m.w += q * 0.11; else m.w = 0;
    if (Math.abs(dx) > 0.15) m.f = dx > 0 ? 1 : -1;
    m.x = x; m.y = y;
    memo.set(p.id, m);
    things.push([y, () => {
      if (p.live) {
        const left = 1 - s.clock / (s.gen === 1 ? T.FIRST_DAY : T.DAY + (s.notions.includes('longday') ? T.LONGDAY : 0));
        g.lineCap = 'butt';
        g.strokeStyle = 'rgba(42,26,51,.35)'; g.lineWidth = 5; g.beginPath(); g.arc(x, y - 10, 27, 0, 7); g.stroke();
        g.strokeStyle = left < 0.25 ? C.berry : '#fff3d0'; g.beginPath(); g.arc(x, y - 10, 27, -Math.PI / 2, -Math.PI / 2 + Math.max(0, left) * 6.283); g.stroke();
      }
      figure(g, x, y, p.walk.hue, { live: p.live, walk: m.w, face: m.f, carry: p.carry, n: p.n, bow: p.bow > 0, id: p.id });
    }]);
  });
  things.sort((a, b) => a[0] - b[0]).forEach((t) => t[1]());

  if (o.hint) {
    const y = o.hint.y - 42 - (still ? 0 : Math.abs(Math.sin(now * 3.4)) * 9);
    g.fillStyle = C.ink; g.beginPath(); g.moveTo(o.hint.x - 13, y - 17); g.lineTo(o.hint.x + 13, y - 17); g.lineTo(o.hint.x, y + 3); g.fill();
    g.fillStyle = '#fff3d0'; g.beginPath(); g.moveTo(o.hint.x - 8, y - 14); g.lineTo(o.hint.x + 8, y - 14); g.lineTo(o.hint.x, y - 2); g.fill();
  }

  g.textAlign = 'center';
  for (let i = bits.length - 1; i >= 0; i--) {
    const b = bits[i]!;
    b.life -= o.dt; b.x += b.vx * o.dt; b.y += b.vy * o.dt;
    if (!b.text) b.vy += 130 * o.dt;
    if (b.life <= 0) { bits.splice(i, 1); continue; }
    g.globalAlpha = Math.min(1, (b.life / b.max) * 2);
    if (b.text) { g.font = `800 ${b.r}px 'Alegreya Sans', sans-serif`; g.lineWidth = 4; g.strokeStyle = '#fff3d0'; g.strokeText(b.text, b.x, b.y); g.fillStyle = b.color; g.fillText(b.text, b.x, b.y); }
    else disc(g, b.x, b.y, b.r, b.color);
    g.globalAlpha = 1;
  }

  // Evening.
  const day = s.gen === 1 ? T.FIRST_DAY : T.DAY;
  const dark = s.phase === 'dusk' ? 0.2 + 0.4 * Math.min(1, s.clock / T.DUSK) : s.phase === 'day' ? Math.max(0, s.clock / day - 0.75) * 0.8 : 0;
  if (dark > 0) {
    const r = g.createRadialGradient(HOME.x, HOME.y, 20, HOME.x, HOME.y, 420);
    r.addColorStop(0, `rgba(255,150,50,${dark * 0.25})`); r.addColorStop(0.35, `rgba(60,24,80,${dark * 0.75})`); r.addColorStop(1, `rgba(36,16,66,${dark * 1.3})`);
    g.fillStyle = r; g.fillRect(-700, -500, W + 1400, H + 1100);
  }
  if (o.ice > 0) {
    const y = -40 + o.ice * (H + 500);
    g.fillStyle = C.iceLo; g.beginPath(); g.moveTo(-700, -500);
    for (let x = -700, i = 0; x <= W + 700; x += 30, i++) g.lineTo(x, y + 26 + (i % 2 ? 26 : 0) * noise(i));
    g.lineTo(W + 700, -500); g.fill();
    g.fillStyle = '#e4f1f3'; g.beginPath(); g.moveTo(-700, -500);
    for (let x = -700, i = 0; x <= W + 700; x += 30, i++) g.lineTo(x, y + (i % 2 ? 30 : 0) * noise(i + 5));
    g.lineTo(W + 700, -500); g.fill();
  }
}

/** A family's way as a small sign: the shape of their loop. */
export function sign(cv: HTMLCanvasElement, w: Walk) {
  const g = cv.getContext('2d')!;
  const xs = w.pts.map((p) => p.x), ys = w.pts.map((p) => p.y);
  const x0 = Math.min(...xs), y0 = Math.min(...ys), sw = Math.max(20, Math.max(...xs) - x0), sh = Math.max(20, Math.max(...ys) - y0);
  const k = Math.min((cv.width - 24) / sw, (cv.height - 24) / sh);
  g.translate((cv.width - sw * k) / 2, (cv.height - sh * k) / 2);
  g.lineJoin = g.lineCap = 'round';
  pathLine(g, w.pts.map((p) => ({ x: (p.x - x0) * k, y: (p.y - y0) * k })), true);
  g.strokeStyle = `hsl(${w.hue} 85% 70%)`; g.lineWidth = 5; g.stroke();
}

/** The site as it is dug up. */
export function plan(cv: HTMLCanvasElement, s: State, marks: (Pt | null)[]) {
  const top = 110, k = cv.width / W;
  cv.height = (H - top) * k;
  const g = cv.getContext('2d')!;
  g.scale(k, k); g.translate(0, -top);
  g.fillStyle = '#c3dfe3'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#a9cdd3'; g.lineWidth = 1;
  for (let i = 0; i <= W; i += 50) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, H); g.moveTo(0, i + 60); g.lineTo(W, i + 60); g.stroke(); }
  BEDS.slice(0, s.river + 1).forEach((_, i) => { bed(g, extended[i]!); g.strokeStyle = '#9cc4cb'; g.lineWidth = 28; g.stroke(); });
  g.lineJoin = 'round';
  for (const p of s.people) { pathLine(g, p.walk.pts, true); g.strokeStyle = 'rgba(29,21,36,.55)'; g.lineWidth = 2; g.stroke(); }
  for (const b of s.bushes) { g.strokeStyle = '#1f5b3a'; g.lineWidth = 2.5; g.beginPath(); g.arc(b.x, b.y, 9, 0, 7); g.stroke(); }
  for (const h of s.shrines) shrine(g, h);
  for (const d of s.deaths) if (d.by === 'wolf') { g.strokeStyle = '#b3123a'; g.lineWidth = 3; g.beginPath(); g.moveTo(d.x - 5, d.y - 5); g.lineTo(d.x + 5, d.y + 5); g.moveTo(d.x + 5, d.y - 5); g.lineTo(d.x - 5, d.y + 5); g.stroke(); }
  disc(g, HOME.x, HOME.y, 12, '#1d1524');
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = "800 17px 'Alegreya Sans', sans-serif";
  marks.forEach((m, i) => { if (!m) return; const x = Math.min(W - 16, m.x + 22), y = Math.max(top + 16, m.y - 24); disc(g, x, y, 13, '#1d1524'); g.fillStyle = '#e4f1f3'; g.fillText(String(i + 1), x, y + 1); });
}
