// #dev/creaky: "Creaky floorboards" on its own, on a paper page like the puzzle page so heights can be
// judged. The preview's own controls sit under the game. Nothing is saved.

import { useLayoutEffect, useState, type ReactNode } from 'react';
import { cats } from '../content/index.ts';
import { Rng, hashSeed } from '../engine/rng.ts';
import { Dialog } from '../game/Dialog.tsx';
import { CreakyGame } from '../game/games/CreakyGame.tsx';
import { CREAKY_LEVELS, generateCreaky, type CreakyLevel, type CreakySave } from '../games/creaky.ts';
import '../shelf/fonts.ts';
import page from '../shelf/PuzzlePage.module.css';

const LABELS: Record<CreakyLevel, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newSeed(): string {
  const r = crypto.getRandomValues(new Uint32Array(5));
  return Array.from(r, (n) => CODE_LETTERS[n % CODE_LETTERS.length]).join('');
}

export function CreakyPreview() {
  const [level, setLevel] = useState<CreakyLevel>('easy');
  const [seed, setSeed] = useState('K7QF2');
  useLayoutEffect(() => {
    document.body.classList.add('shelf');
    return () => document.body.classList.remove('shelf');
  }, []);
  return (
    <Page
      key={`${level}-${seed}`}
      level={level}
      seed={seed}
      controls={
        <>
          <div className="dialog-actions" role="group" aria-label="Level" style={{ gridTemplateColumns: 'repeat(3, 1fr)', margin: '1.5rem 0 0.6rem' }}>
            {CREAKY_LEVELS.map((l) => (
              <button key={l} className="secondary" style={{ color: 'inherit', borderColor: l === level ? 'var(--brass)' : 'var(--baize-line)' }} aria-pressed={l === level} onClick={() => setLevel(l)}>
                {LABELS[l]}
              </button>
            ))}
          </div>
          <button className="secondary" style={{ color: 'inherit' }} onClick={() => setSeed(newSeed())}>
            New floor
          </button>
        </>
      }
    />
  );
}

function Page({ level, seed, controls }: { level: CreakyLevel; seed: string; controls: ReactNode }) {
  // The floor is built once per level and seed, never per render.
  const [floor] = useState(() => generateCreaky(level, new Rng(hashSeed(`creaky-${level}-${seed}`))));
  const [data, setData] = useState<CreakySave>({ moves: [], hints: 0 });
  const [finished, setFinished] = useState<'won' | 'revealed' | null>(null);
  const [confirming, setConfirming] = useState(false);
  return (
    <div className={page.page}>
      <div className={page.paper}>
        <span className={page.spine} aria-hidden="true" />
        <span className={page.edge} aria-hidden="true" />
        <header className={page.head}>
          <div className={page.running}>
            <span>
              <span className={page.num}>p. 31</span>
              <span className={page.level}>{LABELS[level]} · 2 clues</span>
            </span>
            <span className={page.aside}>Find a clue</span>
          </div>
          <h1 className={page.name}>Creaky floorboards</h1>
          {!finished && (
            <button type="button" className={page.solve} onClick={() => setConfirming(true)}>
              Solve
            </button>
          )}
        </header>
        <main className={page.main}>
          <p className={page.rule}>Reach the red door. Hold to mark.</p>
          <div className="game-body" style={{ position: 'relative' }}>
            <CreakyGame
              puzzle={floor}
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
              <p className="game-message" role="status" data-testid="creaky-result">
                {finished === 'won' ? `Won with ${data.hints} ${data.hints === 1 ? 'hint' : 'hints'}` : 'Answer shown'}
              </p>
            )}
            {/* Below the page and out of its layout, so the floor gets the room it has in the real game. */}
            <div style={{ position: 'absolute', top: '100%', left: 0, right: 0, padding: '1rem' }}>{controls}</div>
          </div>
        </main>
        {confirming && (
          <Dialog placement="center" labelId="creaky-solve-title" onClose={() => setConfirming(false)}>
            <h2 id="creaky-solve-title">Solve this puzzle?</h2>
            <p className="dialog-text">Are you sure? This can't be undone. You'll see the answer and still get the clues.</p>
            <div className="dialog-actions">
              <button data-autofocus className="secondary" onClick={() => setConfirming(false)}>
                Keep playing
              </button>
              <button
                className="primary"
                onClick={() => {
                  setConfirming(false);
                  setData((d) => ({ ...d, solved: true }));
                  setFinished('revealed');
                }}
              >
                Solve it
              </button>
            </div>
          </Dialog>
        )}
      </div>
    </div>
  );
}
