import assert from 'node:assert/strict';
import test from 'node:test';
import { Rng } from '../../engine/rng.ts';
import { creakyHint, creakyMove, creakyRoute, creakyStep, creakyView, generateCreaky, type CreakyFloor, type CreakyView } from '../../games/creaky.ts';
import {
  CREAK_LINE,
  STILL_LINE,
  askCat,
  boardLooks,
  glassAt,
  glassFollow,
  glassStart,
  hintLine,
  metLine,
  playBoard,
  refusalLine,
  tallyLine,
  tipLine,
} from './creakyUi.ts';

const floor = generateCreaky('medium', new Rng(7));
const fresh = creakyView(floor, []);
const where = (view: CreakyView, f: CreakyFloor, what: string) => view.boards.findIndex((_, i) => creakyStep(f, view, i) === what);

test('the tip follows how far she has got', () => {
  const at = (steps: number, met = false) => tipLine({ ...fresh, steps, met }, false, 'Biscuit');
  assert.equal(at(0), 'Tap a pale board, beside you or beside Biscuit.');
  assert.match(at(3), /counts the creaky boards/);
  assert.match(at(7), /Hold it/);
  assert.equal(at(8), 'Stuck? Try from Biscuit’s side.');
  assert.equal(at(8, true), 'On to the red door.');
  assert.equal(tipLine({ ...fresh, won: true }, false, 'Biscuit'), 'You made it across.');
  assert.match(tipLine(fresh, true, 'Biscuit'), /gold boards/);
});

test('a refused tap says why and saves nothing', () => {
  const far = where(fresh, floor, 'far');
  const played = playBoard(floor, fresh, far, false, 'Biscuit');
  assert.deepEqual(played, { view: fresh, moves: [], note: refusalLine('far', 'Biscuit') });
  const crossed = playBoard(floor, fresh, far, true, 'Biscuit');
  assert.equal(crossed.view.boards[far], 'marked');
  assert.match(playBoard(floor, crossed.view, far, false, 'Biscuit').note ?? '', /Hold it to rub/);
  assert.match(refusalLine('door', 'Biscuit') ?? '', /Join up with Biscuit/);
  assert.equal(refusalLine('done', 'Biscuit'), null);
});

test('stepping on a creak says so and counts', () => {
  const creak = floor.creaks.find((c) => !creakyStep(floor, fresh, c));
  // No creak touches either start, so make room with one safe step first.
  let view = fresh;
  let target = creak;
  for (const i of creakyRoute(floor, view)) {
    if (target !== undefined) break;
    view = creakyMove(floor, view, { kind: 'step', cell: i });
    target = floor.creaks.find((c) => !creakyStep(floor, view, c));
  }
  assert.ok(target !== undefined);
  const played = playBoard(floor, view, target, false, 'Biscuit');
  assert.equal(played.note, CREAK_LINE);
  assert.equal(tallyLine(played.view), 'Hints: 1 (1 creak)');
  assert.equal(tallyLine(fresh), '');
});

test('following hints wins, and asking twice costs nothing', () => {
  let view = fresh;
  for (let k = 0; k < 500 && !view.won; k++) {
    const asked = askCat(floor, view, 'Biscuit');
    assert.ok(asked?.view.hint);
    const again = askCat(floor, asked.view, 'Biscuit');
    assert.equal(again?.note, STILL_LINE);
    assert.equal(again.view.hints, asked.view.hints);
    assert.equal(asked.note, hintLine(floor, asked.view.hint, 'Biscuit'));
    view = playBoard(floor, asked.view, asked.view.hint.cell, false, 'Biscuit').view;
  }
  assert.ok(view.won);
  assert.equal(askCat(floor, view, 'Biscuit'), null);
});

test('joining the two patches says so once and makes one hint free', () => {
  let view = fresh;
  const notes: string[] = [];
  // Step on every safe board in reach, except the door, until they meet.
  while (!view.met) {
    const cell = view.boards.findIndex((_, i) => i !== floor.door && !floor.creaks.includes(i) && creakyStep(floor, view, i) === null);
    assert.ok(cell >= 0);
    const played = playBoard(floor, view, cell, false, 'Biscuit');
    if (played.note) notes.push(played.note);
    view = played.view;
  }
  assert.deepEqual(notes, [metLine('Biscuit')]);
  assert.equal(view.coin, 'held');
  const free = askCat(floor, view, 'Biscuit')!.view;
  assert.deepEqual([free.coin, free.hints], ['spent', 0]);
  const next = playBoard(floor, free, free.hint!.cell, false, 'Biscuit').view;
  if (!next.won) assert.equal(askCat(floor, next, 'Biscuit')!.view.hints, 1);
});

test('hint wording names what is outlined', () => {
  const zero = floor.nums.indexOf(0);
  const some = floor.nums.findIndex((k) => k === 2);
  const say = (sources: number[], cell = 0) => hintLine(floor, { cell, sources, marks: [] }, 'Biscuit');
  assert.match(say([zero]), /Nothing creaks beside/);
  assert.match(say([some]), /The outlined 2 has all its creaks/);
  assert.match(say([zero, some]), /Compare the two/);
  assert.equal(say([], floor.door), 'Biscuit is scratching at the door.');
  assert.match(say([], floor.door === 0 ? 1 : 0), /It is safe/);
});

test('boards: reach, the hint and the shown answer', () => {
  const looks = boardLooks(floor, fresh, 'Biscuit', false, null);
  assert.equal(looks[floor.her].who, 'her');
  assert.equal(looks[floor.cat].who, 'cat');
  assert.match(looks[floor.door].label, /the red door, covered$/);
  assert.ok(looks.some((l) => l.face === 'reach' && l.label.endsWith(', in reach')));
  const hinted = creakyMove(floor, fresh, { kind: 'hint' });
  const cell = creakyHint(floor, hinted)!.cell;
  assert.match(boardLooks(floor, hinted, 'Biscuit', false, null)[cell].label, /, the gold board$/);
  const route = creakyRoute(floor, fresh);
  const shown = boardLooks(floor, fresh, 'Biscuit', true, route);
  assert.ok(floor.creaks.every((c) => shown[c].face === 'creak'));
  assert.ok(route.every((i) => shown[i].face === 'path'));
  assert.ok(shown.every((l) => l.face !== 'reach' && !l.hint));
});

test('the glass starts over her, follows by one and stays on the floor', () => {
  const start = glassStart(floor);
  assert.equal(start.y, floor.n - 5);
  assert.ok(start.x <= floor.her % floor.n && floor.her % floor.n < start.x + 7);
  const at = (x: number, y: number) => y * 17 + x;
  const g = { x: 5, y: 6 };
  assert.deepEqual(glassFollow(g, 17, at(8, 8)), g);
  assert.deepEqual(glassFollow(g, 17, at(5, 8)), { x: 4, y: 6 });
  assert.deepEqual(glassFollow(g, 17, at(11, 10)), { x: 6, y: 7 });
  assert.deepEqual(glassFollow(g, 17, at(2, 2), true), { x: 0, y: 0 });
  assert.deepEqual(glassAt(12, 99, -3), { x: 5, y: 0 });
});
