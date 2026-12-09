import assert from 'node:assert/strict';
import { test } from 'node:test';
import { lanternReport, scentAnswer, scentBeam, scentHint, scentLanternOk, scentMove, scentReplay, scentStart, scentWalk, scentWon, type ScentMove, type ScentState } from './scent.ts';
import { TUTORIAL_HOUSE as H, tutorialMode, tutorialPulse, tutorialStep } from './scentTutorial.ts';

const flipA: ScentMove = { kind: 'mirror', cell: 13 };
const flipB: ScentMove = { kind: 'mirror', cell: 1 };
const turn5: ScentMove = { kind: 'turn', cell: 5 };
const turn6: ScentMove = { kind: 'turn', cell: 6 };
const beam = (s: ScentState) => scentBeam(H, s).map((b) => b.cell);

test('the start is not won and the dark square is unlit', () => {
  const s = scentStart(H);
  assert.equal(scentWon(H, s), false);
  assert.deepEqual(beam(s), [15, 14, 13]);
  assert.deepEqual(lanternReport(H, s), { dark: 1, darkLit: 0, toyLit: false });
  assert.deepEqual(scentMove(H, s, turn5), { refused: 'dark' });
});

test('flipping A lights the dark square and the ball; flipping B darkens the ball', () => {
  const a = scentReplay(H, [flipA]);
  assert.deepEqual(beam(a), [15, 14, 13, 9, 5, 1, 0]);
  assert.deepEqual(lanternReport(H, a), { dark: 1, darkLit: 1, toyLit: true });
  assert.equal(scentLanternOk(H, a), false);
  const b = scentReplay(H, [flipA, flipB]);
  assert.deepEqual(beam(b), [15, 14, 13, 9, 5, 1, 2, 3]);
  assert.equal(scentLanternOk(H, b), true);
  assert.equal(scentWon(H, b), false);
});

test('the answer wins, and a lit ball pulls the dog off the trail', () => {
  assert.equal(scentWon(H, scentAnswer(H)), true);
  const right = scentAnswer(H);
  const ballLit = { rots: right.rots, mirrors: { 13: '\\', 1: '\\' } as ScentState['mirrors'] };
  const w = scentWalk(H, ballLit);
  assert.equal(w.win, false);
  assert.equal(w.end, 'item');
  assert.deepEqual(w.path, [12, 8, 4, 0]);
});

test('the moves in order win: flips, then one turn each', () => {
  const s = scentReplay(H, [flipA, flipB, turn5, turn6]);
  assert.equal(scentWon(H, s), true);
  assert.deepEqual(scentWalk(H, s).path, [12, 8, 4, 5, 6, 2, 3]);
});

test('steps run start, A flip, B flip, turns, done', () => {
  const at = (moves: ScentMove[]) => tutorialStep(H, scentReplay(H, moves));
  assert.equal(at([]), 1);
  assert.equal(at([flipA]), 2);
  assert.equal(at([flipA, flipB]), 3);
  assert.equal(at([flipA, flipB, turn5]), 3);
  assert.equal(at([flipA, flipB, turn5, turn6]), 'done');
});

test('undoing the A flip goes back to step 1', () => {
  const moves = [flipA];
  assert.equal(tutorialStep(H, scentReplay(H, moves)), 2);
  assert.equal(tutorialStep(H, scentReplay(H, moves.slice(0, -1))), 1);
});

test('each step pulses its squares and sets its mode', () => {
  const s = (moves: ScentMove[]) => scentReplay(H, moves);
  assert.deepEqual(tutorialPulse(H, s([])), [13]);
  assert.deepEqual(tutorialPulse(H, s([flipA])), [1]);
  assert.deepEqual(tutorialPulse(H, s([flipA, flipB])), [5, 6]);
  assert.deepEqual(tutorialPulse(H, s([flipA, flipB, turn5])), [6]);
  assert.deepEqual(tutorialPulse(H, s([flipA, flipB, turn5, turn6])), []);
  assert.equal(tutorialMode(1), 'lantern');
  assert.equal(tutorialMode(2), 'lantern');
  assert.equal(tutorialMode(3), 'dog');
  assert.equal(tutorialMode('done'), 'dog');
});

test('following the cat hints from the start reaches a win', () => {
  let s = scentStart(H);
  for (let k = 0; k < 20 && !scentWon(H, s); k++) {
    const h = scentHint(H, s, 'lantern');
    assert.ok(h, 'a hint while not won');
    for (const m of h.fix) {
      const r = scentMove(H, s, m);
      assert.ok(!('refused' in r));
      s = r;
    }
  }
  assert.equal(scentWon(H, s), true);
});
