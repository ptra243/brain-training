import assert from 'node:assert/strict';
import { Rng, hashSeed } from '../engine/rng.ts';
import {
  CREAKY_LEVELS,
  CREAKY_SIZES,
  creakyMove,
  creakyRoute,
  creakyStep,
  creakyView,
  generateCreakyCounted,
  type CreakyFloor,
  type CreakyLevel,
  type CreakyMove,
  type CreakyView,
} from './creaky.ts';

/** Per-seed Creaky floorboards checks. `npm test` runs a few fixed seeds; the sweep runs a sample (quick) or all (--full). */
export { CREAKY_LEVELS };
export const CREAKY_SEEDS: Record<CreakyLevel, number> = { easy: 500, medium: 300, hard: 200 };

/** Generation cost, collected as the sweeps build floors. */
export const creakyStats: Record<CreakyLevel, { ms: number[]; attempts: number[]; steps: number[]; fallbacks: number }> = {
  easy: { ms: [], attempts: [], steps: [], fallbacks: 0 },
  medium: { ms: [], attempts: [], steps: [], fallbacks: 0 },
  hard: { ms: [], attempts: [], steps: [], fallbacks: 0 },
};

export const creakyRng = (level: CreakyLevel, i: number) => new Rng(hashSeed(`creaky-${level}-${i}`));

export function creakyBuild(level: CreakyLevel, i: number): CreakyFloor {
  const rng = creakyRng(level, i);
  const t0 = performance.now();
  const { floor, attempts } = generateCreakyCounted(level, rng);
  const st = creakyStats[level];
  st.ms.push(performance.now() - t0);
  st.attempts.push(attempts);
  st.steps.push(floor.alone);
  if (!floor.rescue) st.fallbacks++;
  return floor;
}

// ---------------------------------------------------------------- an independent player
// Deliberately not the generator's solver: it sees only what a creakyView shows and plays by moves.

const beside = (n: number, a: number, b: number) => Math.abs((a % n) - (b % n)) + Math.abs(Math.floor(a / n) - Math.floor(b / n)) === 1;
const around = (n: number, a: number, b: number) => a !== b && Math.abs((a % n) - (b % n)) <= 1 && Math.abs(Math.floor(a / n) - Math.floor(b / n)) <= 1;
const all = (n: number) => Array.from({ length: n * n }, (_, i) => i);

/** Open boards joined to `from`, not going through `blocked`. */
function patch(n: number, view: CreakyView, from: number, blocked: number): number[] {
  const out = [from];
  for (const i of out) for (const j of all(n)) if (j !== blocked && view.boards[j] === 'open' && beside(n, i, j) && !out.includes(j)) out.push(j);
  return out;
}

/** Boards these numbers prove safe. `compare` also takes one number's boards away from another's. */
function provenSafe(floor: CreakyFloor, view: CreakyView, numbers: number[], knownSafe: number[], compare: boolean): Set<number> {
  const { n } = floor;
  const safe = new Set(knownSafe);
  view.boards.forEach((b, i) => b === 'open' && safe.add(i));
  const creak = new Set<number>(view.boards.flatMap((b, i) => (b === 'creaked' ? [i] : [])));
  const near = numbers.map((i) => ({ num: floor.nums[i], cells: all(n).filter((j) => around(n, i, j)) }));
  const unknown = (j: number) => !safe.has(j) && !creak.has(j);
  const settle = (cells: number[], k: number): boolean => {
    if (!cells.length || (k !== 0 && k !== cells.length)) return false;
    for (const j of cells) (k ? creak : safe).add(j);
    return true;
  };
  const reduced = (c: (typeof near)[number]) => ({ cells: c.cells.filter(unknown), k: c.num - c.cells.filter((j) => creak.has(j)).length });
  for (let changed = true; changed; ) {
    changed = false;
    for (const c of near) {
      const r = reduced(c);
      if (settle(r.cells, r.k)) changed = true;
    }
    if (changed || !compare) continue;
    const live = near.map(reduced).filter((r) => r.cells.length);
    for (const a of live) {
      for (const b of live) {
        if (changed || a.cells.length >= b.cells.length || !a.cells.every((j) => b.cells.includes(j))) continue;
        changed = settle(b.cells.filter((j) => !a.cells.includes(j)), b.k - a.k);
      }
    }
  }
  return safe;
}

interface Play {
  side: 'her' | 'both'; // from her patch only (never reading the cat's start), or from either
  compare: boolean;
  door: boolean; // may step through the door
  until?: (view: CreakyView) => boolean;
}

/** Steps onto everything provable until nothing more opens. */
export function prove(floor: CreakyFloor, play: Play): { view: CreakyView; moves: CreakyMove[] } {
  const { n, her, cat, door } = floor;
  let view = creakyView(floor, []);
  const moves: CreakyMove[] = [];
  for (;;) {
    if (view.won || play.until?.(view)) break;
    const mine = play.side === 'her' ? patch(n, view, her, cat) : view.boards.flatMap((b, i) => (b === 'open' ? [i] : []));
    const safe = provenSafe(floor, view, mine, play.side === 'her' ? [door, cat] : [door], play.compare);
    const next = [...safe].filter((i) => view.boards[i] !== 'open' && (i !== door || play.door) && mine.some((m) => beside(n, i, m)));
    let stepped = false;
    for (const cell of next) {
      if (creakyStep(floor, view, cell)) continue;
      const move: CreakyMove = { kind: 'step', cell };
      view = creakyMove(floor, view, move);
      moves.push(move);
      stepped = true;
    }
    if (!stepped) break;
  }
  return { view, moves };
}

/** The door is next to a board joined to her start. */
const doorReached = (floor: CreakyFloor, view: CreakyView, blocked: number) => patch(floor.n, view, floor.her, blocked).some((i) => beside(floor.n, i, floor.door));

/** The floor's own rules, the three fairness rules among them. */
export function creakyFloorChecks(floor: CreakyFloor): void {
  const { n, her, cat, door, creaks, nums, level } = floor;
  assert.equal(n, CREAKY_SIZES[level].n);
  assert.equal(creaks.length, CREAKY_SIZES[level].creaks);
  assert.equal(new Set(creaks).size, creaks.length, 'creaks are distinct');
  assert.ok(her >= n * (n - 1) && door < n && her !== cat && cat !== door, 'she starts at the bottom, the door is at the top');
  for (const c of creaks) {
    assert.ok(c >= 0 && c < n * n);
    assert.ok(c !== door && c !== her && c !== cat && !around(n, c, her) && !around(n, c, cat), 'no creak at or around a start, or on the door');
  }
  for (const i of all(n)) assert.equal(nums[i], creaks.filter((c) => around(n, i, c)).length, 'numbers count all 8 around');

  // 1: alone, without guessing and without the cat.
  const alone = prove(floor, { side: 'her', compare: true, door: true });
  assert.ok(alone.view.won && alone.view.creaks === 0, 'rule 1: she reaches the door alone');
  // 2: the two patches join.
  const both = prove(floor, { side: 'both', compare: true, door: false, until: (v) => v.met });
  assert.ok(both.view.met && both.view.coin === 'held' && both.view.creaks === 0, 'rule 2: she can meet the cat');
  // 3: one number at a time.
  if (!floor.rescue) return;
  const one = prove(floor, { side: 'her', compare: false, door: false });
  assert.ok(!doorReached(floor, one.view, cat), 'rule 3: reading one number is stuck from her side');
  const two = prove(floor, { side: 'both', compare: false, door: false });
  assert.ok(doorReached(floor, two.view, -1), 'rule 3: and gets through with the cat');
}

/** Take hints from this state until she wins, stepping on each; returns the moves made. */
export function followHints(floor: CreakyFloor, from: CreakyView): { view: CreakyView; moves: CreakyMove[] } {
  let view = from;
  const moves: CreakyMove[] = [];
  while (!view.won) {
    const before = view;
    view = creakyMove(floor, view, { kind: 'hint' });
    const hint = view.hint;
    assert.ok(hint, 'a hint while not won');
    assert.ok(!floor.creaks.includes(hint.cell), 'the hinted board is safe');
    assert.ok(hint.sources.length <= 2 && hint.sources.every((i) => view.boards[i] === 'open'), 'the proof is one or two open numbers');
    assert.ok(hint.marks.every((i) => floor.creaks.includes(i) && view.boards[i] === 'marked'), 'hint crosses are on creaks');
    assert.equal(view.asked, before.asked + 1);
    assert.equal(view.hints, view.creaks + view.asked - (view.coin === 'spent' ? 1 : 0));
    assert.strictEqual(creakyMove(floor, view, { kind: 'hint' }).hint, hint, 'asking again shows the same one');
    assert.equal(creakyMove(floor, view, { kind: 'hint' }).hints, view.hints, 'and costs nothing');
    assert.equal(creakyStep(floor, view, hint.cell), null, 'the hinted board can be stepped on');
    view = creakyMove(floor, view, { kind: 'step', cell: hint.cell });
    moves.push({ kind: 'hint' }, { kind: 'step', cell: hint.cell });
    assert.equal(view.creaks, before.creaks, 'no creak');
    assert.equal(view.steps, before.steps + 1);
  }
  return { view, moves };
}

/** Random allowed steps until she has trodden on up to `wrong` creaks. */
export function blunder(floor: CreakyFloor, rng: Rng, wrong = 5): { view: CreakyView; moves: CreakyMove[] } {
  let view = creakyView(floor, []);
  const moves: CreakyMove[] = [];
  while (view.creaks < wrong && !view.won) {
    const open = all(floor.n).filter((i) => !creakyStep(floor, view, i));
    if (!open.length) break;
    const creaky = open.filter((i) => floor.creaks.includes(i));
    const move: CreakyMove = { kind: 'step', cell: rng.pick(creaky.length ? creaky : open) };
    view = creakyMove(floor, view, move);
    moves.push(move);
  }
  return { view, moves };
}

/** Joining the two patches makes the next hint, and only that one, free. */
export function coinChecks(floor: CreakyFloor): void {
  let { view } = prove(floor, { side: 'both', compare: true, door: false, until: (v) => v.met });
  assert.ok(view.coin === 'held' && view.hints === 0);
  for (let k = 0; k < 3 && !view.won; k++) {
    view = creakyMove(floor, view, { kind: 'hint' });
    assert.equal(view.coin, 'spent');
    assert.equal(view.hints, k, 'only the first hint is free');
    view = creakyMove(floor, view, { kind: 'step', cell: (view.hint as { cell: number }).cell });
  }
}

/** A floor, hints from the start and after wrong steps, the coin, replay and Solve's route. */
export function creakySeed(level: CreakyLevel, i: number): void {
  const floor = creakyBuild(level, i);
  creakyFloorChecks(floor);
  assert.deepEqual(generateCreakyCounted(level, creakyRng(level, i)).floor, floor, 'same seed, same floor');

  const clean = followHints(floor, creakyView(floor, []));
  assert.equal(clean.view.creaks, 0);
  const lost = blunder(floor, creakyRng(level, i + 100000));
  assert.ok(lost.view.creaks > 0);
  const found = followHints(floor, lost.view);
  assert.equal(found.view.creaks, lost.view.creaks, 'hints add no creaks');
  const saved = JSON.parse(JSON.stringify([...lost.moves, ...found.moves])) as CreakyMove[];
  assert.deepEqual(creakyView(floor, saved), found.view, 'replaying the save gives the same view');
  coinChecks(floor);

  let view = lost.view;
  for (const cell of creakyRoute(floor, view)) {
    if (view.boards[cell] === 'marked') view = creakyMove(floor, view, { kind: 'mark', cell });
    assert.equal(creakyStep(floor, view, cell), null, "Solve's route is walkable");
    view = creakyMove(floor, view, { kind: 'step', cell });
  }
  assert.ok(view.won && view.creaks === lost.view.creaks, "Solve's route reaches the door safely");
}
