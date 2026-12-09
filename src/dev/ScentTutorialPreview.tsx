// #dev/scent-tutorial: Follow the scent's first-time tutorial, always opened at step 1. Nothing is saved
// (the `tutorial` prop never writes the "seen" flag); "Skip" or "Now your house" shows a real Medium house.

import { useState } from 'react';
import { cats } from '../content/index.ts';
import { Rng, hashSeed } from '../engine/rng.ts';
import { ScentGame } from '../game/games/ScentGame.tsx';
import { generateScent, type ScentSave } from '../games/scent.ts';

export function ScentTutorialPreview() {
  const [house] = useState(() => generateScent('medium', new Rng(hashSeed('scent-tutorial-preview'))));
  const [data, setData] = useState<ScentSave>({ moves: [], hints: 0 });
  return (
    <main className="game-screen">
      <h1 style={{ padding: '0 1rem' }}>Follow the scent</h1>
      <div className="game-body">
        <ScentGame puzzle={house} data={data} finished={null} helper={cats[0]} tutorial onChange={setData} onFinish={(_, d) => setData(d)} />
      </div>
    </main>
  );
}
