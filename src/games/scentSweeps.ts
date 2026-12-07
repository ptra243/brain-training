import assert from 'node:assert/strict';
import { allHouses, variantsOf } from '../content/houses.ts';
import { Rng, hashSeed } from '../engine/rng.ts';
import {
  SCENT_LEVELS,
  generateScentCounted,
  lanternReport,
  scentAnswer,
  scentHint,
  scentLanternOk,
  scentLit,
  scentMove,
  scentReplay,
  scentStart,
  scentWalk,
  scentWon,
  type ScentHouse,
  type ScentLevel,
  type ScentMove,
  type ScentState,
} from './scent.ts';
import { scentHouseFor } from './scentMap.ts';

/** Per-seed Follow-the-scent checks. `npm test` runs a few fixed seeds; the sweep runs a sample (quick) or all (--full). */
export { SCENT_LEVELS };
export const SCENT_SEEDS = 300;
export const SCENT_HINT_LIMIT = 40;

/** Generation cost, collected as the sweeps build houses. */
export const scentStats: Record<ScentLevel, { ms: number[]; attempts: number[] }> = {
  easy: { ms: [], attempts: [] },
  medium: { ms: [], attempts: [] },
  hard: { ms: [], attempts: [] },
};

export const scentRng = (level: ScentLevel, i: number) => new Rng(hashSeed(`scent-${level}-${i}`));

export function scentBuild(level: ScentLevel, i: number): ScentHouse {
  const t0 = performance.now();
  const { house, attempts } = generateScentCounted(level, scentRng(level, i));
  scentStats[level].ms.push(performance.now() - t0);
  scentStats[level].attempts.push(attempts);
  return house;
}

/** Follow the dog hint (which switches to the lantern when it is wrong) until she wins; returns the hints used. */
export function followHints(house: ScentHouse, from: ScentState, limit = SCENT_HINT_LIMIT): number {
  let s = from;
  for (let n = 0; n <= limit; n++) {
    if (scentWon(house, s)) return n;
    const hint = scentHint(house, s, 'dog');
    assert.ok(hint, 'a hint while not won');
    assert.ok(hint.fix.length > 0, 'a hint fixes something');
    for (const m of hint.fix) {
      const r = scentMove(house, s, m);
      assert.ok(!('refused' in r), `hint move refused: ${JSON.stringify(m)} ${'refused' in r ? r.refused : ''}`);
      s = r;
    }
  }
  assert.fail(`not won within ${limit} hints`);
}

/** A state a few random moves from the start. */
export function randomState(house: ScentHouse, rng: Rng, moves = 8): { state: ScentState; moves: ScentMove[] } {
  const list: ScentMove[] = [];
  const n = house.size * house.size;
  for (let k = 0; k < moves; k++) {
    const roll = rng.int(3);
    if (roll === 0 && house.bells.length) list.push({ kind: 'pull', bell: rng.int(house.bells.length) });
    else if (roll === 1 || !house.lantern) list.push({ kind: 'turn', cell: rng.pick(house.turning) });
    else list.push({ kind: 'mirror', cell: rng.int(n) });
  }
  return { state: scentReplay(house, list), moves: list };
}

const BELLS = { easy: 0, medium: 1, hard: 2 };

/** The house's own rules. */
export function scentHouseChecks(house: ScentHouse): void {
  const level = house.level;
  const answer = scentAnswer(house);
  const start = scentStart(house);
  const walk = scentWalk(house, answer);
  assert.ok(walk.win && walk.end === 'goal', 'answer wins');
  assert.ok(scentLanternOk(house, answer), 'answer lantern ok');
  assert.ok(!scentWon(house, start), 'start does not win');
  if (house.lantern) assert.ok(!scentLanternOk(house, start), 'start lantern is wrong');
  // Toys unlit, dark squares lit, under the answer beam.
  const lit = scentLit(house, answer);
  for (const t of house.toys) assert.ok(!lit.has(t), 'toy is dark');
  for (const d of house.dark) assert.ok(lit.has(d), 'dark square is lit');
  assert.equal(house.toys.length, level === 'easy' ? 0 : level === 'medium' ? 1 : 2);
  const rep = lanternReport(house, answer);
  assert.ok(rep.darkLit === rep.dark && !rep.toyLit);
  // Mirrors only on filler squares; the dog's answer path never crosses one.
  for (const m of [house.answerMirrors, house.startMirrors]) {
    for (const k of Object.keys(m)) assert.equal(house.cells[+k].role, 'filler', 'mirror on a filler square');
  }
  for (const k of Object.keys(house.answerMirrors)) assert.ok(!walk.path.includes(+k), 'dog never crosses a mirror');
  house.cells.forEach((c, i) => {
    if (c.role === 'filler' || start.mirrors[i]) return;
    const r = scentMove(house, start, { kind: 'mirror', cell: i });
    assert.ok('refused' in r, 'no mirror can be placed off the filler squares');
  });
  // Bells: 2-3 cells, each turning cell on at most one bell.
  assert.equal(house.bells.length, BELLS[level]);
  const seen = new Set<number>();
  house.bells.forEach((cells, b) => {
    assert.ok(cells.length >= 2 && cells.length <= 3, 'a bell turns 2-3 squares');
    for (const i of cells) {
      assert.ok(!seen.has(i), 'a square is on one bell only');
      seen.add(i);
      assert.ok(house.cells[i].turns && house.cells[i].bell === b);
    }
  });
  house.cells.forEach((c, i) => assert.ok(c.bell < 0 || seen.has(i)));
  // Dark squares are trail squares or doors (a door is shut to the trail in the answer).
  for (const d of house.dark) assert.ok(house.cells[d].role === 'door' || walk.path.includes(d), 'dark square on the route or a door');
  if (house.walls) wallChecks(house, walk.path);
  // Items sit only on a dead end's last square.
  house.cells.forEach((c) => c.item && assert.ok(['food', 'toy', 'side'].includes(c.role)));
}

/** Houses, then hints from the start and from random states. */
export function scentSeed(level: ScentLevel, i: number): void {
  const house = scentBuild(level, i);
  scentHouseChecks(house);
  followHints(house, scentStart(house));
  const rng = scentRng(level, i + 100000);
  for (let k = 0; k < 3; k++) followHints(house, randomState(house, rng).state);
}

const DY = [-1, 0, 1, 0];
const DX = [0, 1, 0, -1];

/** The answer links and the answer walk never cross a wall. */
export function wallChecks(house: ScentHouse, answerPath: number[]): void {
  const walls = house.walls as number[];
  const n = house.size;
  assert.equal(walls.length, n * n);
  house.cells.forEach((c, i) => {
    for (let d = 0; d < 4; d++) {
      if (!(walls[i] & (1 << d))) continue;
      assert.ok(!(c.sol & (1 << d)), `answer opens square ${i} side ${d} onto a wall`);
      const r = Math.floor(i / n) + DY[d];
      const col = (i % n) + DX[d];
      assert.ok(r >= 0 && col >= 0 && r < n && col < n, 'a wall only stands between two squares');
      assert.ok(walls[r * n + col] & (1 << ((d + 2) & 3)), 'walls are on both sides of an edge');
    }
  });
  for (let k = 0; k + 1 < answerPath.length; k++) {
    const a = answerPath[k];
    const b = answerPath[k + 1];
    for (let d = 0; d < 4; d++) {
      const r = Math.floor(a / n) + DY[d];
      const col = (a % n) + DX[d];
      if (r * n + col === b) assert.ok(!(walls[a] & (1 << d)), 'the answer walk crosses a wall');
    }
  }
}

/** How often each fallback was used, per base house and level. */
export const wallStats: Record<string, { built: number; doorways: [number, number, number, number] }> = {};
export const WALL_SEEDS = 12;

/** Every house in every orientation, at every level: a house with the plan's walls builds and plays. */
export function wallsSeed(baseIndex: number, level: ScentLevel, i: number): void {
  const base = allHouses[baseIndex];
  for (const plan of variantsOf(base)) {
    const rng = new Rng(hashSeed(`scent-walls-${plan.id}-${level}-${i}`));
    const { house, doorways } = scentHouseFor(plan, level, rng);
    const st = (wallStats[`${base.name} ${level}`] ??= { built: 0, doorways: [0, 0, 0, 0] });
    st.built++;
    st.doorways[doorways]++;
    assert.equal(!!house.walls, doorways > 0, 'walls exactly when a doorway count is reported');
    scentHouseChecks(house);
    followHints(house, scentStart(house));
  }
}
