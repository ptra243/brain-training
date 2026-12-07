import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Rng, hashSeed } from '../engine/rng.ts';
import type { House, Room } from '../engine/types.ts';
import { allHouses, houseById } from '../content/houses.ts';
import { generateScent, scentAnswer, scentLit, scentWalk, type ScentLevel } from './scent.ts';
import { scentHouseFor, scentWallsFor } from './scentMap.ts';
import { scentRng, wallChecks, wallsSeed } from './scentSweeps.ts';

const mk = (id: string, cells: [number, number][]): Room => ({ id, name: id, tint: '#000', objects: [], things: [], cells });
// One row of three rooms; on a 3 by 3 board each column is a room.
const strip = (doors?: [string, string][]): House => ({
  id: 's',
  name: 's',
  rows: 1,
  cols: 3,
  rooms: [mk('A', [[0, 0]]), mk('B', [[0, 1]]), mk('C', [[0, 2]])],
  ...(doors ? { doors } : {}),
});

test('scentWallsFor: the middle edge of each touching pair is the doorway (manor-style, no doors)', () => {
  // A|B edges are squares 0, 3, 6 (right side): the middle is 3. B|C: 1, 4, 7: the middle is 4.
  assert.deepEqual(scentWallsFor(strip(), 3), [2, 10, 8, 0, 0, 0, 2, 10, 8]);
});

test('scentWallsFor: only door-joined pairs get a doorway', () => {
  assert.deepEqual(scentWallsFor(strip([['A', 'B']]), 3), [2, 10, 8, 0, 2, 8, 2, 10, 8]);
});

test('scentWallsFor: a pair with no board edge has no doorway, and everything else is walled', () => {
  assert.deepEqual(scentWallsFor(strip([['A', 'C']]), 3), [2, 10, 8, 2, 10, 8, 2, 10, 8]);
});

test('scentWallsFor: two doorways sit a third and two thirds along', () => {
  assert.deepEqual(scentWallsFor(strip(), 3, 2), [2, 10, 8, 0, 0, 0, 0, 0, 0]);
});

test('scentWallsFor: walls stand on both sides of an edge, only between different rooms', () => {
  for (const h of allHouses) {
    const n = 6;
    const w = scentWallsFor(h, n);
    w.forEach((m, i) => {
      for (const [bit, di, dj] of [[1, -1, 0], [2, 0, 1], [4, 1, 0], [8, 0, -1]] as const) {
        if (!(m & bit)) continue;
        const r = Math.floor(i / n) + di;
        const c = (i % n) + dj;
        assert.ok(r >= 0 && c >= 0 && r < n && c < n, 'not on the border');
        assert.ok(w[r * n + c] & ((bit << 2) | (bit >> 2)) & 15, 'both sides');
      }
    });
  }
});

test('the walk stops at a wall even when both pieces open that way', () => {
  const house = generateScent('easy', scentRng('easy', 1));
  const answer = scentAnswer(house);
  const win = scentWalk(house, answer);
  assert.ok(win.win && win.path.length > 3);
  const [a, b] = [win.path[1], win.path[2]];
  const n = house.size;
  const d = b === a + 1 ? 1 : b === a - 1 ? 3 : b === a + n ? 2 : 0;
  const walls = new Array<number>(n * n).fill(0);
  walls[a] |= 1 << d;
  walls[b] |= 1 << ((d + 2) & 3);
  const walled = { ...house, walls };
  const w = scentWalk(walled, answer);
  assert.ok(!w.win);
  assert.equal(w.path[w.path.length - 1], a);
});

test('houses with the plan walls: the answer never crosses a wall, on every house and level', () => {
  for (let b = 0; b < allHouses.length; b++) for (const level of ['easy', 'medium', 'hard'] as ScentLevel[]) wallsSeed(b, level, 0);
});

test('scentHouseFor opens every shared wall when the plan cuts the start off', () => {
  // The T lodge turned a quarter has its only west room joined through a bedroom that touches no other door room.
  for (const id of ['tlodge/r90', 'tlodge/m270']) {
    const built = scentHouseFor(houseById(id), 'easy', new Rng(hashSeed('fallback')));
    assert.equal(built.doorways, 3);
    assert.ok(built.house.walls);
    wallChecks(built.house, scentWalk(built.house, scentAnswer(built.house)).path);
  }
  const ok = scentHouseFor(houseById('lodge'), 'easy', new Rng(hashSeed('fallback')));
  assert.equal(ok.doorways, 1);
  wallChecks(ok.house, scentWalk(ok.house, scentAnswer(ok.house)).path);
});

test('the lantern beam ignores walls', () => {
  const plan = houseById('lodge');
  const { house } = scentHouseFor(plan, 'medium', new Rng(hashSeed('beam')));
  assert.ok(house.walls && house.lantern);
  const bare = { ...house, walls: undefined };
  const state = scentAnswer(house);
  assert.deepEqual([...scentLit(house, state)], [...scentLit(bare, state)]);
});

test('without walls the houses are exactly the ones built before walls existed', () => {
  const pinned: Record<ScentLevel, number[]> = {
    easy: [386441644, 1060670642, 2318673117],
    medium: [3331162805, 3048361959, 1882896324],
    hard: [2724982656, 2414402871, 911564103],
  };
  for (const level of Object.keys(pinned) as ScentLevel[]) {
    pinned[level].forEach((h, i) => {
      const house = generateScent(level, scentRng(level, i));
      assert.equal('walls' in house, false);
      assert.equal(hashSeed(JSON.stringify(house)), h, `${level} seed ${i}`);
    });
  }
});
