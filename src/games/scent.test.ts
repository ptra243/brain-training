import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  SCENT_LEVELS,
  generateScent,
  scentAnswer,
  scentLanternOk,
  scentLit,
  scentMove,
  scentReplay,
  scentStart,
  scentView,
  scentWon,
  type ScentHouse,
  type ScentMove,
  type ScentRefusal,
  type ScentState,
} from './scent.ts';
import { followHints, randomState, scentBuild, scentHouseChecks, scentRng } from './scentSweeps.ts';

const SEEDS = [0, 1, 2, 3];

test('same seed, same house; different seeds differ', () => {
  for (const level of SCENT_LEVELS) {
    assert.deepEqual(generateScent(level, scentRng(level, 5)), generateScent(level, scentRng(level, 5)));
    assert.notDeepEqual(generateScent(level, scentRng(level, 5)), generateScent(level, scentRng(level, 6)));
  }
});

test('house rules hold on fixed seeds', () => {
  for (const level of SCENT_LEVELS) for (const i of SEEDS) scentHouseChecks(scentBuild(level, i));
});

test('following hints wins within 40, from the start and from random states', () => {
  for (const level of SCENT_LEVELS) {
    for (const i of SEEDS) {
      const house = scentBuild(level, i);
      followHints(house, scentStart(house));
      const rng = scentRng(level, 900 + i);
      for (let k = 0; k < 4; k++) followHints(house, randomState(house, rng, 4 + k * 4).state);
    }
  }
});

function find(level: 'easy' | 'medium' | 'hard', f: (h: ScentHouse) => boolean): ScentHouse {
  for (let i = 0; i < 60; i++) {
    const h = scentBuild(level, i);
    if (f(h)) return h;
  }
  throw new Error('no house for this refusal');
}
const refusal = (h: ScentHouse, s: ScentState, m: ScentMove): ScentRefusal | null => {
  const r = scentMove(h, s, m);
  return 'refused' in r ? r.refused : null;
};

test('every refusal is reached', () => {
  const easy = scentBuild('easy', 0);
  assert.equal(refusal(easy, scentStart(easy), { kind: 'mirror', cell: 0 }), 'no-lantern');
  const fixedCell = easy.cells.findIndex((c) => !c.turns);
  assert.equal(refusal(easy, scentStart(easy), { kind: 'turn', cell: fixedCell }), 'fixed');

  // A dark square that is unlit, turnable and not on a bell.
  const dk = find('medium', (h) => h.dark.some((d) => !scentLit(h, scentStart(h)).has(d) && h.cells[d].bell < 0));
  const d = dk.dark.find((x) => !scentLit(dk, scentStart(dk)).has(x) && dk.cells[x].bell < 0);
  if (d !== undefined && dk.cells[d].turns) assert.equal(refusal(dk, scentStart(dk), { kind: 'turn', cell: d }), 'dark');
  else assert.equal(refusal(dk, scentStart(dk), { kind: 'turn', cell: d as number }), 'fixed');

  const med = find('medium', (h) => h.bells.length > 0);
  const answer = scentAnswer(med);
  assert.equal(refusal(med, answer, { kind: 'turn', cell: med.bells[0][0] }), 'on-bell');
  assert.ok(!('refused' in scentMove(med, answer, { kind: 'pull', bell: 0 })));
  const trailCell = med.trail[1];
  assert.equal(refusal(med, scentStart(med), { kind: 'mirror', cell: trailCell }), 'dog-square');
  const bare = med.cells.findIndex((c, i) => c.role === 'filler' && !scentStart(med).mirrors[i]);
  assert.equal(refusal(med, scentStart(med), { kind: 'mirror', cell: bare }), 'standing-only');

  const hard = scentBuild('hard', 0);
  let s = scentStart(hard);
  let hit: ScentRefusal | null = null;
  for (let i = 0; i < hard.cells.length && !hit; i++) {
    if (hard.cells[i].role !== 'filler' || s.mirrors[i]) continue;
    const r = scentMove(hard, s, { kind: 'mirror', cell: i });
    if ('refused' in r) hit = r.refused;
    else s = r;
  }
  assert.equal(hit, 'tray-empty');
});

test('replay equals applying moves one by one, skipping refused ones', () => {
  for (const level of SCENT_LEVELS) {
    const house = scentBuild(level, 1);
    const rng = scentRng(level, 77);
    const { moves } = randomState(house, rng, 20);
    let s = scentStart(house);
    for (const m of moves) {
      const r = scentMove(house, s, m);
      if (!('refused' in r)) s = r;
    }
    assert.deepEqual(scentReplay(house, moves), s);
    assert.deepEqual(scentView(house, { moves, hints: 0 }), s);
    assert.deepEqual(scentView(house, { moves, hints: 0, solved: true }), scentAnswer(house));
  }
});

test('moves do not mutate their inputs', () => {
  const house = scentBuild('hard', 2);
  const s = scentStart(house);
  const copy = structuredClone(s);
  scentMove(house, s, { kind: 'pull', bell: 0 });
  scentMove(house, s, { kind: 'turn', cell: house.trail[2] });
  scentMove(house, s, { kind: 'mirror', cell: 0 });
  assert.deepEqual(s, copy);
  assert.ok(scentWon(house, scentAnswer(house)) && scentLanternOk(house, scentAnswer(house)));
});
