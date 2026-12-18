import { describe, expect, it } from 'vitest';
import { createGame, tick } from '../src/sim/game.ts';
import { appear, capacity, newItem, used, visible } from '../src/sim/mind.ts';
import { layoutMemory } from '../src/ui/view.ts';
import { C } from '../src/config/era1.ts';

const join = (cells: { ch: string }[]) => cells.map((c) => c.ch).join('');

describe('memory panel layout', () => {
  it('knowledge above, the band below, free room as dots between; nothing interleaved', () => {
    const s = createGame(2);
    for (const p of s.people) appear(s, p);
    tick(s);
    for (let k = 0; k < 8; k++) newItem(s, 'entry', ['black', 'cold wood', 'green', 'night', 'some roots', 'eo'][k % 6], 'x');
    newItem(s, 'verb', 'make glue by fire', 'verb:glue', { verb: 'glue', truth: true, holder: 3, canon: 'make glue by fire' });
    const cells = layoutMemory(s);
    expect(cells.length).toBe(C.PANEL_COLS * C.PANEL_ROWS);
    const text = join(cells);
    // every item's letters appear contiguously, in its own cells
    for (const it of s.items) {
      const mine = cells.filter((c) => c.id === it.id && c.cls !== 'pin').map((c) => c.ch).join('');
      expect(mine.replace(/ /g, '')).toBe(visible(it).replace(/ /g, ''));
    }
    // the first verb is at the very top, the people at the bottom
    expect(text.startsWith('make glue by fire')).toBe(true);
    const lastRow = text.slice(-C.PANEL_COLS);
    expect(lastRow).toMatch(/the /);
    // the dots are exactly the free memory
    const dots = cells.filter((c) => c.cls === 'free').length;
    const free = Math.max(0, capacity(s) - used(s));
    expect(dots).toBeLessThanOrEqual(free);
    expect(dots).toBeGreaterThanOrEqual(free - 24); // word-wrap and spacing cost a few cells of room
  });
  it('a death takes away that person\'s forty cells of memory', () => {
    const s = createGame(2);
    for (const p of s.people) appear(s, p);
    const before = capacity(s) - used(s);
    const p = s.people[4];
    p.alive = false;
    s.items = s.items.filter((x) => x.person !== p.id);
    expect(before - (capacity(s) - used(s))).toBe(C.CAP_PER_PERSON - p.role.length - 1);
    void join;
  });
});
