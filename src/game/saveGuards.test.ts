import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { CampaignRef } from '../engine/campaign.ts';
import { tarotInitial } from '../games/tarot.ts';
import { nosingInitial } from '../games/nosing.ts';
import { boardInitial } from './board/boardSave.ts';
import { newCampaign } from './campaignSave.ts';
import { catsInitial, crosswordInitial, interrogationInitial, wordSearchInitial, wordleInitial } from './games/saveData.ts';
import {
  PLAY_VERSION,
  isBoardSave,
  isCatsData,
  isCreakySave,
  isCrosswordData,
  isInterrogationData,
  isNosingState,
  isScentSave,
  isSudokuData,
  isTarotState,
  isWordSearchData,
  isWordleData,
  sanitizeCampaign,
  sanitizeProgress,
  sanitizeQuick,
  sanitizeHistory,
} from './saveGuards.ts';
import { emptyHistory } from './history.ts';
import { emptyProgress, type Progress } from './state.ts';

const filled: Progress = {
  marks: { 'suspect-room|a|b': 'x', 'item-room|c|d': 'o' },
  used: ['c1', 'c2'],
  accusations: [{ suspect: 'a', item: 'b', correct: 1 }],
  solved: true,
  games: {
    wordle: { status: 'won', data: { guesses: ['crane'] } },
    cats: { status: 'playing', data: { marks: { '0,0': 'cat' } } },
    sudoku: { status: 'revealed' },
  },
  found: ['c3'],
  gridHints: { flagged: { 'k|a|b': 'x' }, target: 'k|a|b', step: 'why', count: 2 },
  endBoard: { key: 'c1,c2', save: { placed: {} } },
  talk: { a: 2 },
  at: 'study',
  seen: ['hall', 'study'],
};
const campaignRef: CampaignRef = { mode: 'campaign', code: 'K7QF2', difficulty: 'medium', possibleOnly: true, endBoard: false, perPuzzle: 2 };

test('valid saves come back deep-equal', () => {
  assert.deepEqual(sanitizeProgress(emptyProgress()), emptyProgress());
  assert.deepEqual(sanitizeProgress(JSON.parse(JSON.stringify(filled))), filled);
  const camp = { ...newCampaign(campaignRef), victims: ['a'], rounds: [filled, emptyProgress()], picked: [['cats', 'board'], []], outcome: 'caught' as const };
  assert.deepEqual(sanitizeCampaign(JSON.parse(JSON.stringify(camp))), camp);
  assert.deepEqual(sanitizeCampaign(newCampaign({ mode: 'campaign', code: 'AAAAA', difficulty: 'easy' })), newCampaign({ mode: 'campaign', code: 'AAAAA', difficulty: 'easy' }));
  const refs = [
    { mode: 'quick', code: 'K7QF2', difficulty: 'hard', length: 'long', cast: 'big', endBoard: true },
    { mode: 'quick', code: 'K7QF2', difficulty: 'easy', length: 'short' },
    { mode: 'play', code: 'K7QF2' },
    { mode: 'play', code: 'K7QF2', games: ['wordle', 'cats', 'nosing'] },
  ] as const;
  for (const ref of refs) {
    const save = JSON.parse(JSON.stringify({ ref, progress: filled, playVersion: PLAY_VERSION }));
    assert.deepEqual(sanitizeQuick(save), { ref, progress: filled });
  }
});

const sudoku = { grid: [1, 0, 3, 4], flagged: { 1: 2 }, nudged: 1, explained: 2, hints: 1, notes: { 1: [1, 2] }, showCandidates: true };
const guards: [string, (v: unknown) => boolean, unknown[], unknown[]][] = [
  ['cats', isCatsData, [catsInitial(), { marks: { '0,0': 'cat', '1,1': 'dot' }, flagged: { '1,1': 'dot' }, nudged: 'm', explained: 'm', hints: 2 }], [{ marks: { '0,0': 'rat' } }, { marks: 'x' }, { marks: {}, hints: '2' }]],
  ['crossword', isCrosswordData, [crosswordInitial(), { letters: { '0,0': 'A' }, flagged: { '0,0': 'B' }, nudged: '3 down', hints: 1, size: 7 }], [{ letters: [1] }, { letters: {}, size: '7' }]],
  ['sudoku', isSudokuData, [{ grid: [] }, sudoku], [{ grid: 'x' }, { grid: ['1'] }, { grid: [1], notes: { 1: 'a' } }, { grid: [1], showCandidates: 1 }]],
  ['wordsearch', isWordSearchData, [wordSearchInitial(), { found: ['cat'] }], [{ found: 'cat' }, { found: [1] }]],
  ['wordle', isWordleData, [wordleInitial(), { guesses: ['crane'] }], [{ guesses: [1] }, { guesses: 'crane' }]],
  ['interrogation', isInterrogationData, [interrogationInitial(), { asked: ['q'], strikes: 1, caught: true }], [{ asked: [], strikes: '1', caught: false }, { asked: [] }]],
  [
    'board',
    isBoardSave,
    [boardInitial(), { placed: { p: { section: 's', cells: [[0, 0]], shape: [[0, 0]] } }, rot: { p: 1 }, hints: { p: 2 }, hintCount: 3 }],
    [{ ...boardInitial(), hintCount: '2' }, { ...boardInitial(), placed: { p: { section: 's', cells: [[0]], shape: [] } } }, { rot: {}, hints: {}, hintCount: 0 }],
  ],
  ['tarot', isTarotState, [tarotInitial(), { picked: [1], matched: [2, 3], jokerGone: 4, peek: 5, seen: [1], hints: 1, peeks: 1 }], [{ ...tarotInitial(), picked: ['1'] }, { ...tarotInitial(), peek: undefined }]],
  [
    'nosing',
    isNosingState,
    [nosingInitial(), { moves: [{ t: 'roll' }, { t: 'answer', value: 4 }, { t: 'speed', right: 2 }, { t: 'combine', a: 1, b: 2, op: '+' }, { t: 'undo' }, { t: 'place', slot: { row: 1, kind: 'num', i: 2 }, card: 3 }, { t: 'place', slot: { row: 0, kind: 'op', i: 1 }, card: '*' }, { t: 'clear', slot: { row: 2, kind: 'rowOp' } }, { t: 'clearAll' }, { t: 'play' }, { t: 'hint' }, { t: 'solve' }, { t: 'skipDog', pass: true }], hints: 1, solved: 'revealed' }],
    [{ moves: [{ t: 'jump' }], hints: 0 }, { moves: [{ t: 'combine', a: 1, b: 2, op: '^' }], hints: 0 }, { moves: [], hints: 0, solved: 'yes' }, { moves: 'roll', hints: 0 }, { moves: [{ t: 'place', slot: { row: 0, kind: 'rowOp' }, card: 1 }], hints: 0 }, { moves: [{ t: 'place', slot: { row: 3, kind: 'num', i: 0 }, card: 1 }], hints: 0 }, { moves: [{ t: 'place', slot: { row: 0, kind: 'op', i: 2 }, card: '+' }], hints: 0 }, { moves: [{ t: 'place', slot: { row: 0, kind: 'num', i: 0 }, card: '^' }], hints: 0 }, { moves: [{ t: 'clear' }], hints: 0 }, { moves: [{ t: 'skipDog' }], hints: 0 }, { moves: [{ t: 'skipDog', pass: 1 }], hints: 0 }],
  ],
  [
    'creaky',
    isCreakySave,
    [{ moves: [], hints: 0 }, { moves: [{ kind: 'step', cell: 3 }, { kind: 'mark', cell: 0 }, { kind: 'hint' }], hints: 2, solved: true }],
    [
      null,
      { moves: [null], hints: 0 },
      { moves: [{ kind: 'step', cell: -1 }], hints: 0 },
      { moves: [{ kind: 'mark', cell: 1.5 }], hints: 0 },
      { moves: [{ kind: 'step' }], hints: 0 },
      { moves: [{ kind: 'turn', cell: 1 }], hints: 0 },
      { moves: 'step', hints: 0 },
      { moves: [] },
      { moves: [], hints: -1 },
      { moves: [], hints: 1.5 },
      { moves: [], hints: 0, solved: 'revealed' },
      { moves: [], hints: 0, solved: false },
    ],
  ],
  [
    'scent',
    isScentSave,
    [{ moves: [], hints: 0 }, { moves: [{ kind: 'turn', cell: 3 }, { kind: 'mirror', cell: 0 }, { kind: 'pull', bell: 1 }], hints: 2, solved: true }],
    [
      { moves: [{ kind: 'turn', cell: -1 }], hints: 0 },
      { moves: [{ kind: 'turn', cell: 1.5 }], hints: 0 },
      { moves: [{ kind: 'pull', cell: 1 }], hints: 0 },
      { moves: [{ kind: 'pull', bell: -2 }], hints: 0 },
      { moves: [{ kind: 'flip', cell: 1 }], hints: 0 },
      { moves: 'turn', hints: 0 },
      { moves: [], hints: -1 },
      { moves: [], hints: 1.5 },
      { moves: [], hints: 0, solved: 'revealed' },
      { moves: [], hints: 0, solved: false },
    ],
  ],
];

for (const [name, guard, good, bad] of guards) {
  test(`${name} guard accepts real data`, () => {
    for (const v of good) assert.equal(guard(v), true, JSON.stringify(v));
  });
  test(`${name} guard rejects bad data`, () => {
    for (const v of [null, undefined, 'x', 5, [], ...bad]) assert.equal(guard(v), false, JSON.stringify(v));
  });
}

test('a malformed progress repairs field by field', () => {
  const cats = { status: 'won', data: { marks: {} } };
  const p = sanitizeProgress({ ...filled, marks: 5, used: 'a', found: [1, 'f'], solved: 'yes', talk: { a: 'x' }, at: 4, seen: [1, 'hall'], gridHints: 7, endBoard: { key: 3 }, accusations: [{ suspect: 'a' }, filled.accusations[0]], games: { wordle: { status: 'nope' }, cats } });
  assert.deepEqual(p.marks, {});
  assert.deepEqual(p.used, []);
  assert.deepEqual(p.found, ['f']);
  assert.equal(p.solved, false);
  assert.equal(p.talk, undefined);
  assert.equal(p.at, undefined);
  assert.deepEqual(p.seen, ['hall']);
  assert.equal(sanitizeProgress({ seen: 'hall' }).seen, undefined);
  assert.equal(sanitizeProgress({ seen: { hall: true } }).seen, undefined);
  assert.equal(p.gridHints, undefined);
  assert.equal(p.endBoard, undefined);
  assert.deepEqual(p.accusations, filled.accusations);
  assert.deepEqual(p.games, { cats });
  assert.deepEqual(sanitizeProgress({ marks: { a: 'x', b: 'z', c: 'o' } }).marks, { a: 'x', c: 'o' });
});

test('quick saves that cannot be replayed are dropped', () => {
  const ok = { ref: { mode: 'quick', code: 'K7QF2', difficulty: 'easy', length: 'short' }, progress: emptyProgress() };
  assert.notEqual(sanitizeQuick(ok), null);
  assert.equal(sanitizeQuick({ progress: emptyProgress() }), null);
  assert.equal(sanitizeQuick({ ...ok, ref: { ...ok.ref, difficulty: 'nope' } }), null);
  assert.equal(sanitizeQuick({ ...ok, ref: { ...ok.ref, code: 5 } }), null);
  assert.equal(sanitizeQuick({ ...ok, ref: { mode: 'play', code: 'K7QF2' } }), null, 'play save without the version');
  const play = { ref: { mode: 'play', code: 'K7QF2' }, progress: emptyProgress() };
  assert.equal(sanitizeQuick({ ...play, playVersion: PLAY_VERSION - 1 }), null);
  assert.equal(sanitizeQuick({ ...play, playVersion: PLAY_VERSION, ref: { mode: 'play', code: 'K7QF2', games: ['wordle', 'bogus'] } }), null);
  assert.equal(sanitizeQuick({ ...play, playVersion: PLAY_VERSION, ref: { mode: 'play', code: 'K7QF2', games: 'wordle' } }), null);
  assert.deepEqual(sanitizeQuick({ ...play, playVersion: PLAY_VERSION, progress: 'junk' })?.progress, emptyProgress());
});

test('campaign saves are repaired or dropped', () => {
  const good = { ...newCampaign(campaignRef), victims: ['a'], rounds: [filled, emptyProgress()], picked: [['cats'], ['board']], outcome: 'escaped' };
  assert.equal(sanitizeCampaign({ ...good, ref: undefined }), null);
  assert.equal(sanitizeCampaign({ ...good, ref: { ...campaignRef, perPuzzle: 3 } }), null);
  assert.equal(sanitizeCampaign({ ...good, ref: { ...campaignRef, difficulty: 'x' } }), null);
  assert.equal(sanitizeCampaign({ ...good, rounds: [] }), null);
  assert.equal(sanitizeCampaign({ ...good, rounds: 'x' }), null);
  const fixed = sanitizeCampaign({ ...good, outcome: 'won', victims: ['a', 3], rounds: [filled, 'junk'], picked: [['cats', 'bogus'], ['board']] });
  assert.equal(fixed?.outcome, 'playing');
  assert.deepEqual(fixed?.victims, ['a']);
  assert.deepEqual(fixed?.rounds, [filled, emptyProgress()]);
  assert.deepEqual(fixed?.picked, [[], ['board']]);
  assert.deepEqual(sanitizeCampaign({ ...good, victims: 'a', picked: 'x' })?.victims, []);
});

test('garbage at the top level never throws', () => {
  for (const v of [null, undefined, 'garbage', 5, true, []]) {
    assert.equal(sanitizeQuick(v), null);
    assert.equal(sanitizeCampaign(v), null);
    assert.deepEqual(sanitizeProgress(v), emptyProgress());
  }
});

test('a malformed run history repairs field by field or reads as empty', () => {
  for (const junk of [null, 'x', 5, [], undefined]) assert.deepEqual(sanitizeHistory(junk), emptyHistory());
  const row = { id: 'a', ref: { mode: 'play', code: 'K7QF2' }, date: '2026-10-23', accusations: 2, hints: 3, solvedForHer: 1, solvedYourself: 2, puzzles: 4 };
  const good = { ...emptyHistory(), quick: [row], quickTotals: { cases: 1, first: 0, hints: 3, solvedForHer: 1, solvedYourself: 2, puzzles: 4 } };
  assert.deepEqual(sanitizeHistory(JSON.parse(JSON.stringify(good))), good);
  const bad = sanitizeHistory({
    quick: [row, { ...row, id: 5 }, { ...row, ref: { mode: 'play' } }, { ...row, date: 'soon' }, 'junk', { ...row, id: 'b', hints: 'many', puzzles: -2 }],
    campaign: [{ id: 'c', ref: 'x', ending: 'caught' }, { id: 'd', ref: { mode: 'campaign', code: 'AAAAA', difficulty: 'easy' }, date: '2026-01-02', ending: 'won' }],
    quickTotals: { cases: 'x', first: 2.7, hints: -1 },
    campaignTotals: 'junk',
  });
  assert.deepEqual(bad.quick.map((r) => r.id), ['a', 'b']);
  assert.equal(bad.quick[1].hints, 0);
  assert.equal(bad.quick[1].puzzles, 0);
  assert.deepEqual(bad.campaign, []);
  assert.equal(bad.quickTotals.cases, 0);
  assert.equal(bad.quickTotals.first, 2);
  assert.equal(bad.quickTotals.hints, 0);
  assert.deepEqual(bad.campaignTotals, emptyHistory().campaignTotals);
  const signed = sanitizeHistory({ quick: [{ ...row, killer: 'Somebody' }, { ...row, id: 'n', killer: 5 }, { ...row, id: 'e', killer: '' }] }).quick;
  assert.equal(signed[0].killer, 'Somebody');
  assert.ok(!('killer' in signed[1]) && !('killer' in signed[2]));
  assert.equal(sanitizeHistory({ quick: Array.from({ length: 50 }, (_, i) => ({ ...row, id: `r${i}` })) }).quick.length, 30);
});

test('historyId survives load only when it is a string', () => {
  const ref = { mode: 'play' as const, code: 'K7QF2' };
  const q = { ref, progress: emptyProgress(), playVersion: PLAY_VERSION };
  assert.equal(sanitizeQuick({ ...q, historyId: 'abc' })?.historyId, 'abc');
  assert.equal('historyId' in (sanitizeQuick({ ...q, historyId: 4 }) ?? {}), false);
});
