// Creaky floorboards: the three fairness rules, hints, the coin and replay, over many seeds.
// creaky.test.ts keeps seeds 0-2 per level; this takes a sample (quick) or all CREAKY_SEEDS (SWEEP_FULL=1).

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FULL, seedsOf, sweep } from '../sweep.ts';
import { CREAKY_LEVELS, CREAKY_SEEDS, creakySeed, creakyStats } from './creakySweeps.ts';

const QUICK = { easy: 40, medium: 15, hard: 6 };

for (const level of CREAKY_LEVELS) {
  sweep(`creaky floors and hints, ${level}`, seedsOf(3, CREAKY_SEEDS[level], QUICK[level]), (i) => creakySeed(level, i));
}

const median = (a: number[]) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];

test('summary', (t) => {
  for (const level of CREAKY_LEVELS) {
    const { ms, attempts, steps, fallbacks } = creakyStats[level];
    if (!ms.length) continue;
    t.diagnostic(
      `Creaky ${level}: ${ms.length} floors, ${median(ms).toFixed(0)} ms median, ${Math.max(...ms).toFixed(0)} ms worst, ${fallbacks} fallbacks, ${median(steps)} steps median, ${median(attempts)} tries median (worst ${Math.max(...attempts)})`,
    );
    assert.ok(fallbacks <= ms.length / 20, `${level}: the fallback floor should be rare`);
  }
  t.diagnostic(`Creaky: ${FULL ? 'all' : 'sampled'} seeds`);
});
