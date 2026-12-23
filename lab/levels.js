// Picked by gen.cjs. Warden: @ you, E exit, ? the wrong door he guards, # rock, ~ water.
const WARDEN = [
  { map: '...E.../......./....#../......./.#...../#....../...@#..', say: 'Every step you take, he drops a stone on the third square of your shortest way out.' },
  { map: '.....E./......./~~~~~~~/....#../.#.#.../......./#....@.', say: 'He thinks you can swim. You can’t. But his stones can.' },
  { map: '.#..E../.....#./~~~~~~~/...#.../......./..#..../.....@.', say: 'He owns three stones. His next drop is always the oldest, taken back.' },
  { map: '....E../#..#.#./~~~~~~~/......./.....#./.#...../...#.@.', say: 'Make him take back the one in your way.' },
  { map: '.#E..../.....#?/~~~~~~~/......#/....#../......./.#..@#.', say: 'This one is guarding the wrong door. You want the green one.' },
  { map: '.#..?.E/...#.#./~~~~~~~/.#...../......./#...#.#/#...@..', say: 'Same mistake, better placed.' },
];
const MARGIN = [
  { words: 'i feel well and i miss little about you', gold: [0, 5, 8], star: 6, min: 9, max: 24, say: 'Drag left or right. Let go to burn the words touching the star.' },
  { words: 'i did not hurt him and i can not say who wanted him dead', gold: [0, 11, 12, 13], star: 13, min: 9, max: 26, say: 'Marked words won’t burn. Leave only those.' },
  { words: 'we never sold the house because we loved it very dearly', gold: [0, 2, 3, 4], star: 3, min: 10, max: 25, say: 'Every word you burn moves all the words after it.' },
  { words: 'i shall never forget how much i loved you and the day that you left us', gold: [0, 2, 7, 8], star: 8, min: 10, max: 26, say: 'Some words are only reachable while others still stand.' },
  { words: 'please do not cry the doctor says i have no fever and lots of time left to spend with you', gold: [4, 5, 6, 7, 8, 9, 14, 15], star: 8, min: 10, max: 24, say: 'Take your time.' },
];
const readMap = (s) => { const c = s.replace(/\//g, '').split(''), L = { b: c.map((x) => (x === '#' ? 1 : x === '~' ? 2 : 0)), p: c.indexOf('@'), e: c.indexOf('E') }; L.t = c.includes('?') ? c.indexOf('?') : L.e; return L; };
const readText = (m) => ({ ...m, words: m.words.split(' ') });
if (typeof module !== 'undefined') module.exports = { WARDEN, MARGIN, readMap, readText };
