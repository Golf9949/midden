import type { Fire, Fragment, Item, Person, Ref, State } from './types.ts';

// Optional extension points. Modules outside sim/ register here.
export interface Hooks {
  gen?(s: State): void;
  tick?(s: State): void;
  take?(s: State, col: number, row: number): boolean;
  sky?(s: State, col: number): boolean;
  skyMarks?(s: State): { col: number; ch: string }[];
  link?(s: State, a: Ref, b: Ref): boolean;
  reach?(s: State, f: Fire, base: number): number;
  describe?(s: State, it: Item): string | null;
  glyph?(mat: number): string | null;
  familiar?(mat: number): boolean;
  death?(s: State, p: Person, col: number): void;
  extinct?(s: State): void;
  recover?(s: State, f: Fragment, col: number, row: number): boolean;
  waste?(s: State, dest: string, col: number, units: number): void;
  cut?(s: State, col: number): void;
  note?(s: State, it: Item): void;
  maxDepth?(s: State, col: number, depth: number): number;
}

const registry: Hooks[] = [];
export function register(h: Hooks): void {
  if (!registry.includes(h)) registry.push(h);
}
export function hooks(): readonly Hooks[] {
  return registry;
}
