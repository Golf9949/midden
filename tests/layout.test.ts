import { describe, expect, it } from 'vitest';
import { createGame, tick } from '../src/sim/game.ts';
import { appear, newItem, visible } from '../src/sim/mind.ts';
import { layoutMemory } from '../src/ui/view.ts';
import { C } from '../src/config/era1.ts';

describe('memory panel layout', () => {
  it('gives each person a row with their name intact, and never overwrites one item with another', () => {
    const s = createGame(2);
    for (const p of s.people) appear(s, p);
    tick(s);
    for (let k = 0; k < 14; k++) newItem(s, 'entry', ['black', 'cold wood', 'green', 'night', 'some roots', 'eo'][k % 6], 'x');
    newItem(s, 'verb', 'make glue', 'verb:glue', { verb: 'glue', truth: true, holder: 3, canon: 'make glue' });
    const cells = layoutMemory(s);
    expect(cells.length).toBe(C.PANEL_COLS * C.PANEL_ROWS);
    for (const p of s.people) {
      const row = cells.slice(p.seat * C.PANEL_COLS, (p.seat + 1) * C.PANEL_COLS).map((c) => c.ch).join('');
      expect(row.startsWith(p.role), row).toBe(true);
    }
    // every item's visible letters appear, in order, only in its own cells
    for (const it of s.items) {
      const mine = cells.filter((c) => c.id === it.id && c.cls.indexOf('pin') < 0).map((c) => c.ch).join('');
      if (mine) expect(mine.replace(/ /g, '')).toBe(visible(it).replace(/ /g, ''));
    }
  });
  it('a dead person leaves a dark row', () => {
    const s = createGame(2);
    for (const p of s.people) appear(s, p);
    const p = s.people[4];
    p.alive = false;
    s.items = s.items.filter((x) => x.person !== p.id);
    const cells = layoutMemory(s);
    const row = cells.slice(p.seat * C.PANEL_COLS, (p.seat + 1) * C.PANEL_COLS);
    expect(row.every((c) => c.cls === 'dark')).toBe(true);
  });
});
