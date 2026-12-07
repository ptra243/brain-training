// Follow the scent: every house rule and hints reaching a win, over many seeds.
// scent.test.ts keeps seeds 0-3 per level; this takes more (quick) or all SCENT_SEEDS (SWEEP_FULL=1).

import { test } from 'node:test';
import { FULL, seedsOf, sweep } from '../sweep.ts';
import { allHouses } from '../content/houses.ts';
import { SCENT_LEVELS, SCENT_SEEDS, WALL_SEEDS, scentSeed, scentStats, wallStats, wallsSeed } from './scentSweeps.ts';

for (const level of SCENT_LEVELS) {
  sweep(`scent houses and hints, ${level}`, seedsOf(4, SCENT_SEEDS, 24), (i) => scentSeed(level, i));
}

// Every house x 8 orientations x 3 levels, built with the plan's walls (1 doorway per pair, then 2, then none).
allHouses.forEach((base, b) => {
  for (const level of SCENT_LEVELS) sweep(`scent walls, ${base.name}, ${level}`, seedsOf(0, WALL_SEEDS, FULL ? WALL_SEEDS : 2), (i) => wallsSeed(b, level, i));
});

test('summary', (t) => {
  for (const [name, st] of Object.entries(wallStats)) {
    t.diagnostic(`Scent walls ${name}: ${st.built} houses; 1 doorway ${st.doorways[1]}, 2 doorways ${st.doorways[2]}, every wall ${st.doorways[3]}, no walls ${st.doorways[0]}`);
  }
  for (const level of SCENT_LEVELS) {
    const { ms, attempts } = scentStats[level];
    if (!ms.length) continue;
    const mean = ms.reduce((a, b) => a + b, 0) / ms.length;
    const retries = attempts.reduce((a, b) => a + b, 0);
    t.diagnostic(`Scent ${level}: ${ms.length} houses, ${mean.toFixed(1)} ms mean, ${Math.max(...ms).toFixed(0)} ms worst, ${retries} failed attempts (worst ${Math.max(...attempts)})`);
  }
  t.diagnostic(`Scent: ${FULL ? SCENT_SEEDS : 24} seeds per level`);
});
