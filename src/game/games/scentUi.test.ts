import assert from 'node:assert/strict';
import { test } from 'node:test';
import { scentWords } from '../../content/scent.ts';
import { Rng, hashSeed } from '../../engine/rng.ts';
import {
  SCENT_FOODS,
  SCENT_LEVELS,
  SCENT_PLAINS,
  SCENT_TOYS,
  generateScent,
  lanternReport,
  scentAnswer,
  scentHint,
  scentStart,
  scentWalk,
  type ScentHint,
  type ScentRefusal,
} from '../../games/scent.ts';
import { house as manorHouse } from '../../content/index.ts';
import { tLodge, lodge } from '../../content/houses.ts';
import type { House, Room } from '../../engine/types.ts';
import { counterLine, hintText, itemWord, refusalText, runEnding, scentRooms, START_LINES, summaryFor } from './scentUi.ts';

test('word lists match the engine slots', () => {
  assert.equal(scentWords.foods.length, SCENT_FOODS);
  assert.equal(scentWords.toys.length, SCENT_TOYS);
  assert.equal(scentWords.plains.length, SCENT_PLAINS);
  assert.ok(scentWords.bells.length >= 2);
  for (const w of [...scentWords.foods, ...scentWords.toys, ...scentWords.plains]) assert.ok(w.length > 0);
});

test('every item in a house has a word and every level has copy', () => {
  for (const level of SCENT_LEVELS) {
    assert.ok(START_LINES[level].length > 0);
    const house = generateScent(level, new Rng(hashSeed(`scent-ui-${level}`)));
    for (const c of house.cells) if (c.item) assert.ok(itemWord(scentWords, c.item) !== '?');
    const start = scentStart(house);
    assert.ok(summaryFor('dog', house, start, scentWords).length > 0);
    assert.ok(summaryFor('lantern', house, start, scentWords).length > 0);
    const won = scentAnswer(house);
    assert.match(summaryFor('dog', house, won, scentWords), /all the way/);
    assert.match(runEnding(house, scentWalk(house, won), scentWords, false), /^Found it/);
    assert.match(runEnding(house, scentWalk(house, won), scentWords, true), /little help/);
    const lost = scentWalk(house, start);
    assert.ok(!lost.win);
    assert.ok(runEnding(house, lost, scentWords, false).length > 0);
  }
});

test('refusals all have a line', () => {
  const all: ScentRefusal[] = ['dark', 'fixed', 'on-bell', 'dog-square', 'tray-empty', 'standing-only', 'no-lantern'];
  for (const r of all) {
    assert.ok(refusalText(r, 'dog', { name: 'blue', sym: '●' }).length > 0);
    assert.ok(refusalText(r, 'lantern', null).length > 0);
  }
  assert.match(refusalText('on-bell', 'dog', { name: 'green', sym: '▲' }), /green bell ▲/);
});

test('hint ladder text names the cat and the bell', () => {
  for (const level of SCENT_LEVELS) {
    for (let s = 0; s < 6; s++) {
      const house = generateScent(level, new Rng(hashSeed(`scent-ui-hint-${level}-${s}`)));
      const h = scentHint(house, scentStart(house), 'dog');
      assert.ok(h);
      assert.match(hintText('Biscuit', h, 1, scentWords), /Biscuit sits where the (paws|light) go(es)? wrong/);
      assert.match(hintText('Biscuit', h, 3, scentWords), /Biscuit gives it a nudge/);
      const two = hintText('Biscuit', h, 2, scentWords);
      assert.ok(two.length > 0);
      if (h.what.kind === 'turns' && h.what.bell >= 0) assert.match(two, /bell needs (one|two|three) more pulls?/);
    }
  }
  const synthetic: ScentHint = { layer: 'dog', key: 'D1', cell: 1, fix: [], what: { kind: 'turns', n: 2, bell: 1 } };
  assert.equal(hintText('Biscuit', synthetic, 2, scentWords), 'The green bell needs two more pulls.');
});

test('counter line', () => {
  const house = generateScent('medium', new Rng(hashSeed('scent-ui-counter')));
  assert.match(counterLine(house, scentStart(house)), /^\d of \d dark squares? lit/);
});

test('a lit toy shows in the counter and wins over "all dark squares lit"', () => {
  const house = generateScent('medium', new Rng(hashSeed('scent-medium-8GBK5')));
  const start = scentStart(house);
  const r = lanternReport(house, start);
  assert.ok(r.toyLit && r.darkLit === r.dark, 'this house starts with the toy lit and the dark squares lit');
  assert.equal(counterLine(house, start), '2 of 2 dark squares lit · a toy is lit');
  assert.equal(summaryFor('lantern', house, start, scentWords), "The light is on a toy. He'll want that.");
});

// ---------- scentRooms ----------


test('scentRooms: n*n entries, each a room of the house, for the manor and an L/T house', () => {
  for (const h of [manorHouse, tLodge, lodge]) {
    for (const n of [5, 6, 7]) {
      const rooms = scentRooms(h, n);
      assert.equal(rooms.length, n * n);
      for (const r of rooms) assert.ok(h.rooms.includes(r));
      assert.deepEqual(scentRooms(h, n), rooms);
    }
  }
});

test('scentRooms: a tiny house maps exactly, a void centre takes the nearest room', () => {
  const mk = (id: string, cells: [number, number][]): Room => ({ id, name: id, tint: '#000', objects: [], things: [], cells });
  // 2x2 box: A at (0,0),(0,1),(1,0); B at (1,1) is absent, so (1,1) is void. C far at (0,3) widens the box to 2x4.
  const A = mk('A', [[0, 0], [0, 1], [1, 0]]);
  const C = mk('C', [[0, 3]]);
  const h: House = { id: 't', name: 't', rows: 2, cols: 4, rooms: [A, C] };
  // n=2: centres (0.5, 1) -> cell (0,1)=A; (0.5, 3) -> (0,3)=C; (1.5, 1) -> (1,1) void: A(1,0) dist .5+.5=1, A(0,1) 1+.5... nearest A;
  // (1.5, 3) -> (1,3) void: C(0,3) dist 1+.5=1.5 vs A(0,1) 1+1.5... C
  assert.deepEqual(scentRooms(h, 2).map((r) => r.id), ['A', 'C', 'A', 'C']);
  // n=1: centre (1, 2) -> cell (1,2) void: C(0,3) 0.5+0.5... distance |0.5-1|+|3.5-2|=2, A(0,1) |0.5-1|+|1.5-2|=1 -> A
  assert.deepEqual(scentRooms(h, 1).map((r) => r.id), ['A']);
});
