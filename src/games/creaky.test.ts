import { test } from 'node:test';
import assert from 'node:assert/strict';
import { creakyMove, creakyRoute, creakyStep, creakySweep, creakyView, generateCreaky, type CreakyFloor, type CreakyMove, type CreakyView } from './creaky.ts';
import { CREAKY_LEVELS, creakyBuild, creakyRng, creakySeed, prove } from './creakySweeps.ts';

test('same seed, same floor; different seeds differ', () => {
  for (const level of CREAKY_LEVELS) {
    assert.deepEqual(generateCreaky(level, creakyRng(level, 1)), generateCreaky(level, creakyRng(level, 1)));
    assert.notDeepEqual(generateCreaky(level, creakyRng(level, 1)), generateCreaky(level, creakyRng(level, 2)));
  }
});

test('fairness, hints, coin, replay and route on fixed seeds', () => {
  for (const [level, count] of [['easy', 3], ['medium', 2], ['hard', 1]] as const) for (let i = 0; i < count; i++) creakySeed(level, i);
});

const floor: CreakyFloor = creakyBuild('easy', 0);
const cells = Array.from({ length: floor.n * floor.n }, (_, i) => i);
const start = () => creakyView(floor, []);
const where = (view: CreakyView, f: (i: number) => boolean) => cells.find(f) ?? assert.fail(`no such board ${view.steps}`);

test('the start: only the two starting places are open', () => {
  const view = start();
  assert.deepEqual(cells.filter((i) => view.boards[i] === 'open'), [floor.her, floor.cat].sort((a, b) => a - b));
  assert.ok(view.catSide[floor.cat] && !view.catSide[floor.her]);
  assert.ok(!view.met && !view.won && view.coin === 'none' && view.hints === 0 && view.hint === null);
});

test('refusals, marks and creaks', () => {
  let view = start();
  assert.equal(creakyStep(floor, view, floor.her), 'done');
  assert.equal(creakyStep(floor, view, -1), 'done');
  assert.equal(creakyStep(floor, view, floor.door), 'far');
  const beside = where(view, (i) => creakyStep(floor, view, i) === null);
  view = creakyMove(floor, view, { kind: 'mark', cell: beside });
  assert.equal(creakyStep(floor, view, beside), 'marked');
  assert.equal(creakyMove(floor, view, { kind: 'step', cell: beside }).boards[beside], 'marked');
  view = creakyMove(floor, view, { kind: 'mark', cell: beside });
  assert.equal(view.boards[beside], 'covered');

  // Walk until a creak is in reach, then tread on it.
  view = prove(floor, { side: 'her', compare: true, door: false }).view;
  const creak = where(view, (i) => floor.creaks.includes(i) && creakyStep(floor, view, i) === null);
  view = creakyMove(floor, view, { kind: 'step', cell: creak });
  assert.equal(view.boards[creak], 'creaked');
  assert.equal(view.creaks, 1);
  assert.equal(view.hints, 1);
  assert.equal(creakyStep(floor, view, creak), 'done');
  assert.equal(creakyMove(floor, view, { kind: 'mark', cell: creak }).boards[creak], 'creaked');
});

test("the door doesn't open from the cat's side alone", () => {
  // Walk in from the cat only, until the door is next to an open board that isn't joined to hers.
  for (let seed = 0; seed < 100; seed++) {
    const f = creakyBuild('easy', seed);
    let view = creakyView(f, []);
    for (let moved = true; moved && !view.met; ) {
      moved = false;
      for (let i = 0; i < f.n * f.n && !view.met; i++) {
        if (i === f.door || f.creaks.includes(i) || creakyStep(f, view, i)) continue;
        const next = creakyMove(f, view, { kind: 'step', cell: i });
        if (!next.catSide[i]) continue;
        view = next;
        moved = true;
      }
    }
    if (creakyStep(f, view, f.door) !== 'door') continue;
    assert.ok(!creakyMove(f, view, { kind: 'step', cell: f.door }).won);
    return;
  }
  assert.fail('no floor where the cat reaches the door');
});

test('tapping a finished number steps around it, and stops at the first creak', () => {
  let view = start();
  const blank = creakySweep(floor, view, floor.her);
  assert.ok(floor.nums[floor.her] === 0 && blank.length > 0 && blank.every((m) => m.kind === 'step'));
  for (const m of blank) view = creakyMove(floor, view, m);
  assert.equal(view.creaks, 0);
  assert.deepEqual(creakySweep(floor, view, floor.her), []);

  // Cross the wrong boards around a number: the sweep treads on a creak and stops there.
  view = prove(floor, { side: 'her', compare: true, door: false }).view;
  let tried = false;
  for (const i of cells) {
    if (view.boards[i] !== 'open' || !floor.nums[i]) continue;
    const around = cells.filter((j) => j !== i && Math.abs((j % floor.n) - (i % floor.n)) <= 1 && Math.abs(Math.floor(j / floor.n) - Math.floor(i / floor.n)) <= 1);
    const covered = around.filter((j) => view.boards[j] === 'covered');
    const safe = covered.filter((j) => !floor.creaks.includes(j));
    if (floor.nums[i] !== 1 || !safe.length || !covered.some((j) => floor.creaks.includes(j) && creakyStep(floor, view, j) === null)) continue;
    assert.deepEqual(creakySweep(floor, view, i), [], 'not until the crosses match');
    const moves: CreakyMove[] = creakySweep(floor, creakyMove(floor, view, { kind: 'mark', cell: safe[0] }), i);
    let after = creakyMove(floor, view, { kind: 'mark', cell: safe[0] });
    for (const m of moves) after = creakyMove(floor, after, m);
    assert.equal(after.creaks, 1);
    const last = moves[moves.length - 1];
    assert.ok(last.kind === 'step' && after.boards[last.cell] === 'creaked');
    tried = true;
    break;
  }
  assert.ok(tried, 'a 1 with a wrong cross to try');
});

test('bad moves from an old save are skipped', () => {
  const junk = [null, { kind: 'step', cell: 9999 }, { kind: 'mark', cell: 1.5 }, { kind: 'jump' }, { kind: 'step', cell: floor.door }] as unknown as CreakyMove[];
  assert.deepEqual(creakyView(floor, junk), start());
});

test('after winning, nothing changes', () => {
  let view = start();
  for (const cell of creakyRoute(floor, view)) view = creakyMove(floor, view, { kind: 'step', cell });
  assert.ok(view.won);
  assert.deepEqual(creakyMove(floor, view, { kind: 'hint' }), view);
  assert.deepEqual(creakyRoute(floor, view), []);
  assert.deepEqual(creakySweep(floor, view, floor.her), []);
});

test('the numbers a hint outlines prove its board from what is on the floor', () => {
  const seen = [0, 0, 0];
  const extra: number[] = [];
  for (const level of CREAKY_LEVELS) {
    for (let s = 0; s < 6; s++) {
      const floor = generateCreaky(level, creakyRng(level, 50 + s));
      let view = creakyView(floor, []);
      while (!view.won) {
        view = creakyMove(floor, view, { kind: 'hint' });
        const { cell, sources } = view.hint!;
        seen[sources.length]++;
        // Read off the board only: an open number, less the crosses and creaks around it, and its covered boards.
        const read = (i: number) => {
          assert.equal(view.boards[i], 'open');
          const near = view.boards.map((_, j) => j).filter((j) => j !== i && Math.abs((j % floor.n) - (i % floor.n)) <= 1 && Math.abs(Math.floor(j / floor.n) - Math.floor(i / floor.n)) <= 1);
          const known = near.filter((j) => view.boards[j] === 'marked' || view.boards[j] === 'creaked').length;
          return { left: floor.nums[i] - known, covered: near.filter((j) => view.boards[j] === 'covered') };
        };
        if (sources.length === 1) {
          const a = read(sources[0]);
          assert.ok(a.left === 0 && a.covered.includes(cell));
        } else if (sources.length === 2) {
          const [a, b] = sources.map(read);
          assert.ok(a.left === b.left && a.covered.every((j) => b.covered.includes(j)) && b.covered.includes(cell) && !a.covered.includes(cell));
        }
        view = creakyMove(floor, view, { kind: 'step', cell });
      }
      extra.push(view.asked / floor.alone);
    }
  }
  // The cat leads her to the door, not all over the floor.
  assert.ok(Math.max(...extra) < 1.6, `hints over steps alone: ${extra.map((x) => x.toFixed(2)).join(' ')}`);
  // Nearly every hint shows its proof.
  assert.ok(seen[0] < (seen[1] + seen[2]) * 0.2, `unexplained ${seen[0]}, one number ${seen[1]}, two ${seen[2]}`);
});
