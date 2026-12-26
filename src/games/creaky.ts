// Creaky floorboards: the engine. A dark floor in the Minesweeper family: she crosses from the bottom
// edge to the red door one board at a time, and may work in from a second place where the cat sits.
// A number counts the creaks in all 8 boards around it; steps go up, down, left or right. No words
// here (the UI words hints and refusals). Everything she does is a move; state is rebuilt by
// replaying them. Spec: docs/creaky-floorboards.md.

import { Rng } from '../engine/rng.ts';
import type { Difficulty } from '../engine/types.ts';

export type CreakyLevel = Difficulty;
export const CREAKY_LEVELS: CreakyLevel[] = ['easy', 'medium', 'hard'];
/** Boards along a side, and how many of them creak. */
export const CREAKY_SIZES: Record<CreakyLevel, { n: number; creaks: number }> = {
  easy: { n: 8, creaks: 13 },
  medium: { n: 12, creaks: 29 },
  hard: { n: 17, creaks: 58 },
};

/** Boards are numbered row by row from the top left, 0 to n*n-1. */
export interface CreakyFloor {
  level: CreakyLevel;
  n: number;
  her: number;
  cat: number;
  door: number;
  creaks: number[]; // ascending
  nums: number[]; // creaks around each board
  /** Reading one number at a time is stuck from her side alone but not with the cat's (false = the fallback floor). */
  rescue: boolean;
  /** Steps to the door from her side alone, as counted when the floor was made. */
  alone: number;
}
export type CreakyMove = { kind: 'step'; cell: number } | { kind: 'mark'; cell: number } | { kind: 'hint' };
export interface CreakySave {
  moves: CreakyMove[];
  hints: number;
  solved?: true;
}
export type CreakyBoard = 'covered' | 'open' | 'marked' | 'creaked';
export interface CreakyHint {
  cell: number; // the safe board to show
  sources: number[]; // the one or two numbers that, with the crosses, prove it; none for the door or when no one or two numbers do
  marks: number[]; // boards this hint put a cross on
}
export interface CreakyView {
  boards: CreakyBoard[];
  /** An open board that belongs to the cat's patch (false for hers, and for anything not open). */
  catSide: boolean[];
  met: boolean;
  coin: 'none' | 'held' | 'spent';
  creaks: number; // creaks stepped on
  asked: number; // hints asked for, the free one included
  hints: number; // what goes in data.hints
  steps: number;
  won: boolean;
  hint: CreakyHint | null; // only while its board is still covered
}
/** `done`: already open or creaked, not a board, or the game is over. */
export type CreakyRefusal = 'marked' | 'far' | 'door' | 'done';

// ---------------------------------------------------------------- geometry

interface Geo {
  n: number;
  near: number[][]; // the 8 around
  side: number[][]; // the 4 a step can reach
  two: number[][]; // the others within two boards, whose numbers can share boards
  x: number[];
  y: number[];
}
const geos = new Map<number, Geo>();
function geoFor(n: number): Geo {
  let g = geos.get(n);
  if (g) return g;
  const four = [[0, -1], [-1, 0], [1, 0], [0, 1]];
  const eight = [...four, [-1, -1], [1, -1], [-1, 1], [1, 1]];
  const at = (i: number, ds: number[][]) =>
    ds
      .map(([a, b]) => [(i % n) + a, Math.floor(i / n) + b])
      .filter(([x, y]) => x >= 0 && y >= 0 && x < n && y < n)
      .map(([x, y]) => y * n + x);
  const all = Array.from({ length: n * n }, (_, i) => i);
  const five = [-2, -1, 0, 1, 2];
  const wide = five.flatMap((b) => five.map((a) => [a, b])).filter(([a, b]) => a || b);
  g = {
    n,
    near: all.map((i) => at(i, eight)),
    side: all.map((i) => at(i, four)),
    two: all.map((i) => at(i, wide)),
    x: all.map((i) => i % n),
    y: all.map((i) => Math.floor(i / n)),
  };
  geos.set(n, g);
  return g;
}
const gap = (n: number, a: number, b: number) => Math.abs((a % n) - (b % n)) + Math.abs(Math.floor(a / n) - Math.floor(b / n));

// What is known about a board while reasoning: nothing, open (its number shows), creaks, safe but covered.
const UNKNOWN = 0;
const OPEN = 1;
const CREAK = 2;
const SAFE = 4;

// ---------------------------------------------------------------- generation

// The generator's solver: the same two rules as think() below, but it only looks again at numbers
// whose boards changed. What it ends up knowing is the same whatever order it works in.
class Solver {
  readonly geo: Geo;
  readonly K: Uint8Array;
  readonly open: Uint8Array;
  readonly avoid: Uint8Array;
  private readonly unknown: Uint8Array; // unknown boards around each board
  private readonly left: Int8Array; // its number less the known creaks around it
  private readonly inOne: Uint8Array;
  private readonly inTwo: Uint8Array;
  private readonly one: number[] = [];
  private readonly two: number[] = [];
  private readonly toOpen: number[] = [];
  private auto = false; // open whatever is proved safe and in reach

  constructor(geo: Geo) {
    const nn = geo.n * geo.n;
    this.geo = geo;
    this.K = new Uint8Array(nn);
    this.open = new Uint8Array(nn);
    this.avoid = new Uint8Array(nn);
    this.unknown = new Uint8Array(nn);
    this.left = new Int8Array(nn);
    this.inOne = new Uint8Array(nn);
    this.inTwo = new Uint8Array(nn);
  }

  reset(num: ArrayLike<number>, auto: boolean): void {
    this.K.fill(UNKNOWN);
    this.open.fill(0);
    this.avoid.fill(0);
    this.inOne.fill(0);
    this.inTwo.fill(0);
    this.one.length = this.two.length = this.toOpen.length = 0;
    this.auto = auto;
    for (let i = 0; i < this.left.length; i++) {
      this.unknown[i] = this.geo.near[i].length;
      this.left[i] = num[i];
    }
  }

  touchesOpen(i: number): boolean {
    for (const j of this.geo.side[i]) if (this.open[j]) return true;
    return false;
  }

  private dirty(i: number): void {
    if (!this.inOne[i]) {
      this.inOne[i] = 1;
      this.one.push(i);
    }
    if (!this.inTwo[i]) {
      this.inTwo[i] = 1;
      this.two.push(i);
    }
  }

  private queueOpen(i: number): void {
    if (this.auto && this.K[i] === SAFE && !this.open[i] && !this.avoid[i]) this.toOpen.push(i);
  }

  know(j: number, what: number): void {
    if (this.K[j]) return;
    this.K[j] = what;
    for (const i of this.geo.near[j]) {
      this.unknown[i]--;
      if (what === CREAK) this.left[i]--;
      if (this.open[i]) this.dirty(i);
    }
    if (what === SAFE && this.touchesOpen(j)) this.queueOpen(j);
  }

  step(i: number): void {
    if (this.open[i]) return;
    this.open[i] = 1;
    if (this.K[i]) this.K[i] = OPEN;
    else this.know(i, OPEN);
    this.dirty(i);
    for (const j of this.geo.side[i]) this.queueOpen(j);
  }

  /** Compare number `a` with `b`: if a's unknown boards are all beside b, b's others may be settled. */
  private compare(a: number, b: number): boolean {
    const { near, x, y } = this.geo;
    const K = this.K;
    for (const c of near[a]) if (!K[c] && (Math.abs(x[c] - x[b]) > 1 || Math.abs(y[c] - y[b]) > 1)) return false;
    const rest = this.unknown[b] - this.unknown[a];
    const k = this.left[b] - this.left[a];
    if (k !== 0 && k !== rest) return false;
    for (const c of near[b]) if (!K[c] && (Math.abs(x[c] - x[a]) > 1 || Math.abs(y[c] - y[a]) > 1)) this.know(c, k ? CREAK : SAFE);
    return true;
  }

  /** Reason until nothing more follows. `easy` never compares two numbers. */
  run(easy: boolean): void {
    const { unknown, left } = this;
    for (;;) {
      let i = this.toOpen.pop();
      if (i !== undefined) {
        this.step(i);
        continue;
      }
      i = this.one.pop();
      if (i !== undefined) {
        this.inOne[i] = 0;
        if (unknown[i] && (left[i] === 0 || left[i] === unknown[i])) {
          const what = left[i] ? CREAK : SAFE;
          for (const j of this.geo.near[i]) this.know(j, what);
        }
        continue;
      }
      if (easy) return;
      i = this.two.pop();
      if (i === undefined) return;
      this.inTwo[i] = 0;
      if (!unknown[i]) continue;
      for (const j of this.geo.two[i]) {
        if (!this.open[j] || !unknown[j] || unknown[j] === unknown[i]) continue;
        if (unknown[j] > unknown[i] ? this.compare(i, j) : this.compare(j, i)) {
          this.dirty(i);
          break;
        }
      }
    }
  }
}

/** All that logic can tell from the open boards, and in `why` the numbers that prove it, in the hint's order. */
function think(geo: Geo, num: ArrayLike<number>, open: ArrayLike<boolean>, K: number[], why: number[][]): void {
  const { n, near } = geo;
  const left = (i: number): [number[], number] => {
    const u: number[] = [];
    let k = num[i];
    for (const j of near[i]) {
      if (K[j] === UNKNOWN) u.push(j);
      else if (K[j] === CREAK) k--;
    }
    return [u, k];
  };
  const act = (u: number[], k: number, src: number[]): boolean => {
    if (!u.length || (k && k !== u.length)) return false;
    for (const j of u) {
      K[j] = k ? CREAK : SAFE;
      why[j] = src;
    }
    return true;
  };
  for (let i = 0; i < n * n; i++) if (open[i]) K[i] = OPEN;
  for (let hit = true; hit; ) {
    hit = false;
    for (let i = 0; i < n * n; i++) if (K[i] === OPEN && act(...left(i), [i])) hit = true;
    if (hit) continue;
    for (let i = 0; i < n * n && !hit; i++) {
      if (K[i] !== OPEN || !num[i]) continue;
      const [a, p] = left(i);
      if (!a.length) continue;
      const x = i % n;
      const y = Math.floor(i / n);
      for (let v = Math.max(0, y - 2); v <= Math.min(n - 1, y + 2) && !hit; v++) {
        for (let h = Math.max(0, x - 2); h <= Math.min(n - 1, x + 2); h++) {
          const j = v * n + h;
          if (j === i || K[j] !== OPEN || !num[j]) continue;
          const [b, q] = left(j);
          if (a.length < b.length && a.every((c) => b.includes(c)) && act(b.filter((c) => !a.includes(c)), q - p, [i, j])) {
            hit = true;
            break;
          }
        }
      }
    }
  }
}

/** Walking distance to the goal from every board, going round the creaks. */
function distances(geo: Geo, bad: ArrayLike<number>, goal: number): number[] {
  const d = new Array<number>(geo.n * geo.n).fill(Infinity);
  const q = [goal];
  d[goal] = 0;
  for (const i of q) {
    for (const j of geo.side[i]) {
      if (bad[j] || d[j] !== Infinity) continue;
      d[j] = d[i] + 1;
      q.push(j);
    }
  }
  return d;
}

const touches = (geo: Geo, open: ArrayLike<number | boolean>, i: number) => geo.side[i].some((j) => open[j]);

/** Every open board joined to this one. */
function joined(geo: Geo, open: ArrayLike<number | boolean>, from: number): Set<number> {
  const seen = new Set([from]);
  for (const i of seen) for (const j of geo.side[i]) if (open[j]) seen.add(j);
  return seen;
}

/** Opens all that logic can prove from these starting places, never stepping on `avoid`. */
function explore(solver: Solver, num: ArrayLike<number>, starts: number[], sure: number[], avoid: number[], easy: boolean): Solver {
  solver.reset(num, true);
  for (const i of avoid) solver.avoid[i] = 1;
  for (const i of sure) solver.know(i, SAFE);
  for (const i of starts) solver.step(i);
  solver.run(easy);
  return solver;
}

/** The steps she takes to the door alone, always onto the provable board nearest it. */
function walk(solver: Solver, num: ArrayLike<number>, her: number, door: number, cat: number, d: ArrayLike<number>) {
  const nn = solver.K.length;
  solver.reset(num, false);
  solver.know(door, SAFE);
  solver.know(cat, SAFE);
  solver.step(her);
  for (let steps = 0; steps < nn; steps++) {
    solver.run(false);
    // Every board opened here is joined to hers.
    if (solver.open[door]) return { ok: true, steps };
    let b = -1;
    for (let i = 0; i < nn; i++) {
      if (solver.K[i] === SAFE && !solver.open[i] && i !== cat && (b < 0 || d[i] < d[b]) && solver.touchesOpen(i)) b = i;
    }
    if (b < 0) break;
    solver.step(b);
  }
  return { ok: false, steps: 0 };
}

/** A floor that can't meet rule 3 is taken after this many tries. */
const FALLBACK_AFTER = 150;
const GIVE_UP = 5000; // never reached; only so a fault can't hang the app
const MOVES_PER_TRY = 80;

/**
 * Two starting places, one door. Kept only if she can reach the door alone and can meet the cat
 * without guessing, and (unless it is the fallback) reading one number at a time needs the cat's side.
 * One troublesome creak is moved at a time until a floor works. `attempts` counts fresh floors.
 */
export function generateCreakyCounted(level: CreakyLevel, rng: Rng): { floor: CreakyFloor; attempts: number } {
  const { n, creaks } = CREAKY_SIZES[level];
  const geo = geoFor(n);
  const { near, side } = geo;
  const solver = new Solver(geo);
  const easy = new Solver(geo);
  const cellsAll = Array.from({ length: n * n }, (_, i) => i);
  let spare: CreakyFloor | null = null;
  for (let tries = 1; tries <= GIVE_UP; tries++) {
    const her = n * (n - 1) + rng.int(n);
    const door = rng.int(n);
    const spots = cellsAll.filter((i) => gap(n, i, her) >= n * 0.6 && gap(n, i, door) >= n * 0.4 && i % n > 0 && i % n < n - 1 && i >= n && i < n * (n - 1));
    const cat = rng.pick(spots);
    const safe = new Set([her, ...near[her], cat, ...near[cat], door]);
    const all = cellsAll.filter((i) => !safe.has(i));
    const pool = all.slice();
    const bad = new Array<number>(n * n).fill(0);
    for (let k = 0; k < creaks; k++) bad[pool.splice(rng.int(pool.length), 1)[0]] = 1;
    const num = near.map((around) => around.reduce((t, j) => t + bad[j], 0));
    for (let go = 0; go < MOVES_PER_TRY; go++) {
      // `w` is the solver itself: after the second explore it holds what both sides know.
      const w = explore(solver, num, [her], [door, cat], [door, cat], false);
      if (w.touchesOpen(door)) {
        explore(solver, num, [her, cat], [door], [door], false);
        if (joined(geo, solver.open, her).has(cat)) {
          // walk() reuses the solver: every path from here leaves this try's `w` behind.
          const direct = walk(solver, num, her, door, cat, distances(geo, bad, door));
          if (!direct.ok || direct.steps < gap(n, her, door) + n * 0.3 || direct.steps > n * 4 || near[cat].some((j) => solver.open[j])) break;
          // Best floors: one number at a time is stuck from her side alone, but not when she also works from the cat's.
          const stuck = !explore(easy, num, [her], [door, cat], [door, cat], true).touchesOpen(door);
          const mine = stuck ? joined(geo, explore(easy, num, [her, cat], [door], [door], true).open, her) : null;
          const rescue = !!mine && side[door].some((j) => mine.has(j));
          const floor: CreakyFloor = { level, n, her, cat, door, creaks: cellsAll.filter((i) => bad[i]), nums: num.slice(), rescue, alone: direct.steps };
          if (rescue) return { floor, attempts: tries };
          spare ??= floor;
          break;
        }
      }
      const beside = (i: number) => near[i].some((j) => w.open[j]);
      const edge = all.filter((i) => bad[i] && !w.K[i] && beside(i));
      const wall = all.filter((i) => bad[i] && beside(i));
      const from = rng.pick(edge.length ? edge : wall.length ? wall : all.filter((i) => bad[i]));
      const free = all.filter((i) => !bad[i] && !w.open[i]);
      if (!free.length) break;
      const to = rng.pick(free);
      bad[to] = 1;
      bad[from] = 0;
      for (const i of near[to]) num[i]++;
      for (const i of near[from]) num[i]--;
    }
    if (spare && tries > FALLBACK_AFTER) return { floor: spare, attempts: tries };
  }
  if (spare) return { floor: spare, attempts: GIVE_UP };
  throw new Error(`creaky: no ${level} floor in ${GIVE_UP} tries`);
}

export function generateCreaky(level: CreakyLevel, rng: Rng): CreakyFloor {
  return generateCreakyCounted(level, rng).floor;
}

// ---------------------------------------------------------------- state and moves

function startView(floor: CreakyFloor): CreakyView {
  const nn = floor.n * floor.n;
  const boards = new Array<CreakyBoard>(nn).fill('covered');
  const catSide = new Array<boolean>(nn).fill(false);
  boards[floor.her] = boards[floor.cat] = 'open';
  catSide[floor.cat] = true;
  return { boards, catSide, met: false, coin: 'none', creaks: 0, asked: 0, hints: 0, steps: 0, won: false, hint: null };
}

const isCell = (view: CreakyView, i: number) => Number.isInteger(i) && i >= 0 && i < view.boards.length;
const openOf = (view: CreakyView) => view.boards.map((b) => b === 'open');
const atDoor = (floor: CreakyFloor, view: CreakyView) => {
  const geo = geoFor(floor.n);
  const mine = joined(geo, openOf(view), floor.her);
  return geo.side[floor.door].some((j) => mine.has(j));
};

/** Why she can't step there now, or null. */
export function creakyStep(floor: CreakyFloor, view: CreakyView, cell: number): CreakyRefusal | null {
  if (view.won || !isCell(view, cell)) return 'done';
  const board = view.boards[cell];
  if (board === 'open' || board === 'creaked') return 'done';
  if (board === 'marked') return 'marked';
  if (!geoFor(floor.n).side[cell].some((j) => view.boards[j] === 'open')) return 'far';
  if (cell === floor.door && !atDoor(floor, view)) return 'door';
  return null;
}

/** An allowed step, onto a creak or not. Changes `view`. */
function doStep(floor: CreakyFloor, view: CreakyView, cell: number): void {
  if (floor.creaks.includes(cell)) {
    view.boards[cell] = 'creaked';
    view.creaks++;
  } else {
    const beside = (cat: boolean) => geoFor(floor.n).side[cell].some((j) => view.boards[j] === 'open' && view.catSide[j] === cat);
    const hers = beside(false);
    const cats = beside(true);
    view.boards[cell] = 'open';
    view.steps++;
    if (!view.met) {
      view.catSide[cell] = !hers;
      if (hers && cats) {
        view.met = true;
        view.coin = 'held';
      }
    }
    if (cell === floor.door) view.won = true;
  }
  if (view.hint && view.boards[view.hint.cell] === 'open') view.hint = null;
}

/** The next hint for this state: the one still showing, else a new one. Does not change `view`. */
export function creakyHint(floor: CreakyFloor, view: CreakyView): CreakyHint | null {
  if (view.won) return null;
  if (view.hint) return view.hint;
  const geo = geoFor(floor.n);
  const open = openOf(view);
  const K: number[] = view.boards.map((b) => (b === 'creaked' ? CREAK : UNKNOWN));
  const why: number[][] = [];
  K[floor.door] = SAFE;
  think(geo, floor.nums, open, K, why);
  const bad = new Array<number>(open.length).fill(0);
  for (const i of floor.creaks) bad[i] = 1;
  const d = distances(geo, bad, floor.door);
  const mine = joined(geo, open, floor.her);
  const reach = view.boards
    .map((_, i) => i)
    .filter((i) => !open[i] && view.boards[i] !== 'creaked' && touches(geo, open, i) && (i !== floor.door || atDoor(floor, view)));
  const sure = reach.filter((i) => K[i] === SAFE);
  const hers = sure.filter((i) => geo.side[i].some((j) => mine.has(j)));
  // The outlined numbers must be the whole proof once the known creaks around them are crossed out. A
  // comparison can also lean on boards only the solver knows are safe: then no numbers are shown.
  const beside = (i: number) => geo.near[i].filter((j) => !open[j] && K[j] !== CREAK);
  const left = (i: number) => floor.nums[i] - geo.near[i].filter((j) => K[j] === CREAK).length;
  const proves = (i: number): boolean => {
    const [a, b] = why[i] ?? [];
    if (a === undefined) return false;
    if (b === undefined) return left(a) === 0;
    const inB = beside(b);
    return left(a) === left(b) && beside(a).every((j) => inB.includes(j)) && !beside(a).includes(i);
  };
  const shown = (list: number[]) => (list.some(proves) ? list.filter(proves) : list);
  // The door needs no proof: once she can reach it, it is the hint.
  const from = hers.includes(floor.door) ? [floor.door] : hers.length ? shown(hers) : sure.length ? shown(sure) : reach.filter((i) => !bad[i]);
  if (!from.length) return null;
  const cell = from.reduce((p, c) => (d[c] < d[p] ? c : p));
  const sources = proves(cell) ? why[cell] : [];
  const marks = [...new Set(sources.flatMap((i) => geo.near[i]))].filter((j) => K[j] === CREAK && view.boards[j] === 'covered');
  return { cell, sources, marks };
}

function apply(floor: CreakyFloor, view: CreakyView, move: CreakyMove): void {
  if (view.won || !move) return;
  if (move.kind === 'step') {
    if (!creakyStep(floor, view, move.cell)) doStep(floor, view, move.cell);
  } else if (move.kind === 'mark') {
    if (!isCell(view, move.cell)) return;
    const board = view.boards[move.cell];
    if (board === 'covered') view.boards[move.cell] = 'marked';
    else if (board === 'marked') view.boards[move.cell] = 'covered';
  } else if (move.kind === 'hint') {
    if (view.hint) return;
    const hint = creakyHint(floor, view);
    if (!hint) return;
    view.asked++;
    if (view.coin === 'held') view.coin = 'spent';
    for (const j of hint.marks) view.boards[j] = 'marked';
    if (view.boards[hint.cell] === 'marked') view.boards[hint.cell] = 'covered';
    view.hint = hint;
  }
  view.hints = view.creaks + view.asked - (view.coin === 'spent' ? 1 : 0);
}

/** One move on top of a view. Returns a new view; a move that isn't allowed changes nothing. */
export function creakyMove(floor: CreakyFloor, view: CreakyView, move: CreakyMove): CreakyView {
  const next: CreakyView = { ...view, boards: view.boards.slice(), catSide: view.catSide.slice() };
  apply(floor, next, move);
  return next;
}

/** Replay her moves. A move that isn't allowed (from an old save) is skipped. */
export function creakyView(floor: CreakyFloor, moves: CreakyMove[]): CreakyView {
  const view = startView(floor);
  for (const m of moves) apply(floor, view, m);
  return view;
}

/**
 * Tapping an open board whose number is matched by crosses and known creaks (or a blank one): the
 * steps onto everything around it that she can reach, stopping at the first creak.
 */
export function creakySweep(floor: CreakyFloor, view: CreakyView, cell: number): CreakyMove[] {
  if (view.won || !isCell(view, cell) || view.boards[cell] !== 'open') return [];
  const around = geoFor(floor.n).near[cell];
  const known = around.filter((j) => view.boards[j] === 'marked' || view.boards[j] === 'creaked').length;
  if (known !== floor.nums[cell]) return [];
  const next: CreakyView = { ...view, boards: view.boards.slice(), catSide: view.catSide.slice() };
  const moves: CreakyMove[] = [];
  for (let more = true; more && next.creaks === view.creaks; ) {
    more = false;
    for (const j of around) {
      if (next.creaks !== view.creaks || creakyStep(floor, next, j)) continue;
      doStep(floor, next, j);
      moves.push({ kind: 'step', cell: j });
      more = true;
    }
  }
  return moves;
}

/** A safe way from her floor to the door, for Solve: the boards not yet open, in walking order. */
export function creakyRoute(floor: CreakyFloor, view: CreakyView): number[] {
  if (view.won) return [];
  const geo = geoFor(floor.n);
  const queue = [...joined(geo, openOf(view), floor.her)];
  const from = new Map<number, number>(queue.map((i) => [i, -1]));
  const bad = new Set(floor.creaks);
  for (const i of queue) {
    for (const j of geo.side[i]) {
      if (bad.has(j) || from.has(j)) continue;
      from.set(j, i);
      queue.push(j);
    }
  }
  const path: number[] = [];
  for (let i = from.has(floor.door) ? floor.door : -1; i >= 0; i = from.get(i) as number) {
    if (view.boards[i] !== 'open') path.push(i);
  }
  return path.reverse();
}
