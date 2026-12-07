// #dev/scent: "Follow the scent" on its own, on a house built here. Nothing is saved.

import { useState } from 'react';
import { cats } from '../content/index.ts';
import { allHouses } from '../content/houses.ts';
import type { House } from '../engine/types.ts';
import { Rng, hashSeed } from '../engine/rng.ts';
import type { Difficulty } from '../engine/types.ts';
import { ScentGame } from '../game/games/ScentGame.tsx';
import { SCENT_LEVELS, generateScent, type ScentLevel, type ScentSave } from '../games/scent.ts';
import { scentHouseFor, scentRooms } from '../games/scentMap.ts';

const LABELS: Record<ScentLevel, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newSeed(): string {
  const r = crypto.getRandomValues(new Uint32Array(5));
  return Array.from(r, (n) => CODE_LETTERS[n % CODE_LETTERS.length]).join('');
}

function Board({ level, seed, plan }: { level: Difficulty; seed: string; plan: House | null }) {
  // The house is built once per level and seed, never per render.
  // With a floor plan it has that plan's walls and doorways (the fallbacks inside scentHouseFor keep it buildable).
  const [house] = useState(() => {
    const rng = new Rng(hashSeed(`scent-${level}-${seed}`));
    return plan ? scentHouseFor(plan, level, rng).house : generateScent(level, rng);
  });
  const [data, setData] = useState<ScentSave>({ moves: [], hints: 0 });
  const [finished, setFinished] = useState<'won' | 'revealed' | null>(null);
  return (
    <>
      <ScentGame
        puzzle={house}
        rooms={plan ? scentRooms(plan, house.size) : undefined}
        data={data}
        finished={finished}
        helper={cats[0]}
        onChange={setData}
        onFinish={(status, d) => {
          setData(d);
          setFinished(status);
        }}
      />
      {finished && (
        <p className="game-message" role="status" data-testid="scent-result">
          {finished === 'won' ? `Won with ${data.hints} ${data.hints === 1 ? 'hint' : 'hints'}` : 'Answer shown'}
        </p>
      )}
    </>
  );
}

export function ScentPreview() {
  const [level, setLevel] = useState<ScentLevel>('easy');
  const [seed, setSeed] = useState('K7QF2');
  const [planId, setPlanId] = useState<string>(allHouses[0].id);
  const plan = allHouses.find((h) => h.id === planId) ?? null;
  return (
    <main className="game-screen">
      <h1 style={{ padding: '0 1rem' }}>Follow the scent</h1>
      <div className="game-body">
      <div className="dialog-actions" role="group" aria-label="Level" style={{ gridTemplateColumns: 'repeat(3, 1fr)', margin: '0.6rem 0' }}>
        {SCENT_LEVELS.map((l) => (
          <button key={l} className="secondary" style={{ color: 'inherit', borderColor: l === level ? 'var(--brass)' : 'var(--baize-line)' }} aria-pressed={l === level} onClick={() => setLevel(l)}>
            {LABELS[l]}
          </button>
        ))}
      </div>
      <p className="hint dark">
        House {seed}{' '}
        <button className="secondary" style={{ width: 'auto', padding: '0 0.8rem', color: 'inherit' }} onClick={() => setSeed(newSeed())}>
          New house
        </button>
      </p>
      <p className="hint dark">
        <label>
          Floor plan{' '}
          <select value={planId} onChange={(e) => setPlanId(e.target.value)} style={{ minHeight: 44 }}>
            <option value="">None</option>
            {allHouses.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>
        </label>
      </p>
      <Board key={`${level}-${seed}-${planId}`} level={level} seed={seed} plan={plan} />
      </div>
    </main>
  );
}
