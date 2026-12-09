// Follow the scent: the first-time tutorial's house. Hand-built (no Rng), a 4x4 with one lantern, two standing
// mirrors, one dark square on the trail and one toy the beam must leave dark. Its step is read off the board,
// never stored. Design: docs/path-puzzles.md, "First-time tutorial".
//
//   0 ball(toy)   1 mirror B   2 trail     3 goal
//   4 trail       5 DARK trail 6 trail     7
//   8 trail       9            10          11
//   12 start      13 mirror A  14          15 lantern, facing west

import { rotMask, scentLit, scentWon, type CellRole, type ScentCell, type ScentHouse, type ScentState } from './scent.ts';

export type TutorialStep = 1 | 2 | 3 | 'done';

const N = 1;
const E = 2;
const S = 4;
const W = 8;

const SOL: Record<number, number> = { 12: N, 8: N | S, 4: N | E | S, 5: E | W, 6: N | W, 2: S | E, 3: W, 0: S };
const TRAIL = [12, 8, 4, 5, 6, 2, 3];

const cells: ScentCell[] = Array.from({ length: 16 }, (_, i) => {
  const role: CellRole = i === 0 ? 'toy' : TRAIL.includes(i) ? 'trail' : 'filler';
  return {
    sol: SOL[i] ?? 0,
    turns: i === 5 || i === 6,
    role,
    item: i === 0 ? { kind: 'toy', n: 0 } : null,
    toyEnd: i === 0 ? 0 : -1,
    bell: -1,
  };
});

export const TUTORIAL_HOUSE: ScentHouse = {
  level: 'medium',
  size: 4,
  cells,
  start: 12,
  goal: 3,
  trail: TRAIL,
  turning: [5, 6],
  doors: [],
  bells: [],
  lantern: { cell: 15, dir: 3 },
  answerMirrors: { 13: '\\', 1: '/' },
  dark: [5],
  toys: [0],
  standing: [13, 1],
  trayTotal: 0,
  // One quarter turn puts a turning piece right; the dark one can't be turned until it is lit.
  startRots: Array.from({ length: 16 }, (_, i) => (i === 5 || i === 6 ? 3 : 0)),
  startMirrors: { 13: '/', 1: '\\' },
};

/** 1 while the dark square is unlit; 2 while a toy is lit; 3 until the dog wins; then 'done'. */
export function tutorialStep(house: ScentHouse, state: ScentState): TutorialStep {
  const lit = scentLit(house, state);
  if (house.dark.some((d) => !lit.has(d))) return 1;
  if (house.toys.some((t) => lit.has(t))) return 2;
  return scentWon(house, state) ? 'done' : 3;
}

/** The squares to pulse: the mirror to flip (step 1: A, step 2: B), then the pieces still wrong. */
export function tutorialPulse(house: ScentHouse, state: ScentState): number[] {
  const step = tutorialStep(house, state);
  if (step === 1) return [13];
  if (step === 2) return [1];
  if (step === 3) return house.turning.filter((i) => rotMask(house.cells[i].sol, state.rots[i]) !== house.cells[i].sol);
  return [];
}

/** Steps 1 and 2 are about the lantern, step 3 about the dog. */
export const tutorialMode = (step: TutorialStep): 'lantern' | 'dog' => (step === 1 || step === 2 ? 'lantern' : 'dog');
