// Follow the scent: every house rule and hints reaching a win, over many seeds.
// scent.test.ts keeps seeds 0-3 per level; this takes more (quick) or all SCENT_SEEDS (SWEEP_FULL=1).

import { test } from 'node:test';
import { FULL, seedsOf, sweep } from '../sweep.ts';
import { SCENT_LEVELS, SCENT_SEEDS, scentSeed, scentStats } from './scentSweeps.ts';

for (const level of SCENT_LEVELS) {
  sweep(`scent houses and hints, ${level}`, seedsOf(4, SCENT_SEEDS, 24), (i) => scentSeed(level, i));
}

test('summary', (t) => {
  for (const level of SCENT_LEVELS) {
    const { ms, attempts } = scentStats[level];
    if (!ms.length) continue;
    const mean = ms.reduce((a, b) => a + b, 0) / ms.length;
    const retries = attempts.reduce((a, b) => a + b, 0);
    t.diagnostic(`Scent ${level}: ${ms.length} houses, ${mean.toFixed(1)} ms mean, ${Math.max(...ms).toFixed(0)} ms worst, ${retries} failed attempts (worst ${Math.max(...attempts)})`);
  }
  t.diagnostic(`Scent: ${FULL ? SCENT_SEEDS : 24} seeds per level`);
});
