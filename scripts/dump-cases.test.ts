import assert from 'node:assert/strict';
import { test } from 'node:test';
import { describeChange, diffPaths, diffReport, labelDifficulty, parseArgs, wanted } from './dump-cases.ts';

test('arguments parse, and bad ones are errors', () => {
  assert.deepEqual(parseArgs([]), { kind: 'dump' });
  assert.deepEqual(parseArgs(['quick', '--difficulty', 'hard', '--count', '3', '--out', 'a.jsonl']), {
    kind: 'dump',
    mode: 'quick',
    difficulty: 'hard',
    count: 3,
    out: 'a.jsonl',
  });
  assert.deepEqual(parseArgs(['--diff', 'a', 'b']), { kind: 'diff', before: 'a', after: 'b' });
  for (const bad of [['nope'], ['--count', '3'], ['quick', '--count', '0'], ['--difficulty', 'x'], ['--out'], ['--diff', 'a'], ['play', '--difficulty', 'easy']]) {
    assert.equal(parseArgs(bad).kind, 'error', bad.join(' '));
  }
});

test('golden labels filter by mode and difficulty', () => {
  assert.equal(labelDifficulty('case-11-medium'), 'medium');
  assert.equal(labelDifficulty('campaign-ABCDE-hard-per1-round2'), 'hard');
  assert.equal(labelDifficulty('quick-ABCDE-EL'), 'easy');
  assert.equal(labelDifficulty('quick-ABCDE-HSB'), 'hard');
  assert.equal(labelDifficulty('play-ABCDE'), null);
  assert.ok(wanted('case-1-easy', 'preset', 'easy'));
  assert.ok(!wanted('campaign-ABCDE-easy-round1', 'preset'));
});

test('path diff names changed, added and removed paths', () => {
  const changes = diffPaths({ a: 1, b: [1, { c: 'x' }], d: true }, { a: 1, b: [1, { c: 'y' }, 3], e: null });
  assert.deepEqual(changes.map(describeChange), ['b[1].c: "x" -> "y"', 'b[2]: (absent) -> 3', 'd: true -> (absent)', 'e: (absent) -> null']);
});

test('long values are cut around the part that differs', () => {
  const line = describeChange({ path: 'p', before: `${'a'.repeat(100)}one`, after: `${'a'.repeat(100)}two` });
  assert.match(line, /one.*->.*two/);
});

test('report caps paths and refs and lists refs on one side', () => {
  const many = (v: number) => Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`k${i}`, v]));
  const before = new Map<string, unknown>(Array.from({ length: 22 }, (_, i) => [`r${i}`, many(1)]));
  const after = new Map<string, unknown>(Array.from({ length: 22 }, (_, i) => [`r${i}`, many(2)]));
  before.set('gone', 1);
  const { lines, differs } = diffReport(before, after);
  assert.ok(differs);
  assert.ok(lines.includes('  (+2 more paths)'));
  assert.ok(lines.includes('(+2 more changed refs)'));
  assert.ok(lines.includes('only in before: gone'));
  assert.equal(lines.at(-1), '22 changed, 0 identical, 1 only in before, 0 only in after');
  assert.equal(diffReport(before, before).differs, false);
});
