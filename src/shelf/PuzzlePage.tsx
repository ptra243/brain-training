import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { cats } from '../content/index.ts';
import { isSceneGame } from '../engine/gameKinds.ts';
import type { Case, Difficulty, GameSpec } from '../engine/types.ts';
import { ClueCard } from '../game/ClueCard.tsx';
import { Dialog } from '../game/Dialog.tsx';
import { GAMES, titlesOf } from '../game/games/registry.tsx';
import { DIFFICULTY_LABEL } from '../game/labels.ts';
import { suspectName } from '../game/names.ts';
import type { Action, Progress } from '../game/state.ts';
import { plural } from './findAClue.ts';
import book from './OpenBook.module.css';
import styles from './PuzzlePage.module.css';
import { FULL_FRAME, ZOOM_MS, fitFrame, type ZoomFrame } from './puzzleZoom.ts';
import { turnLeaf } from './ribbonMotion.ts';
import { useBackLayer } from './useBackLayer.ts';

interface Props {
  c: Case;
  spec: GameSpec;
  progress: Progress;
  dispatch: (a: Action) => void;
  /** The page number printed on its line in the list. */
  page: number;
  level: Difficulty | undefined;
  /** Turn a leaf when it opens (false: it is simply there, as in the dev preview). */
  turn: boolean;
  /** The Case page the leaf is cut from. */
  turnSource: () => HTMLElement | null;
  /** Called when the turned-back leaf has landed and the book should be showing again. */
  onClose: () => void;
  /** The back button's whole label: "Back to the puzzles" in Quick play, "Back to the room" in the campaign book. */
  backTo?: string;
}

// Web Animations keyframes can't read tokens: these two are --sh-felt (#3a7058) as rgb and fully clear. Keep them in step.
const BACKDROP = 'rgb(58, 112, 88)';
const BACKDROP_CLEAR = 'rgba(58, 112, 88, 0)';
const EASE = 'ease-in-out';
/** How long the finished board is left on screen before the clues appear. */
const BOARD_HOLD_MS = 1000;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const LEAF = { leaf: book.leaf, page: book.page, back: book.back, shade: book.shade };

/**
 * One minigame on its own full-width paper page, over the open book. It repeats `GameScreen`'s glue
 * (build the puzzle once, play it, Solve with its confirm, the clues when she finishes) so that
 * screen is untouched. It is rendered on `document.body` to escape the book's transform and clipping.
 */
export function PuzzlePage({ c, spec, progress, dispatch, page, level, turn, turnSource, onClose, backTo = 'Back to the puzzles' }: Props) {
  const [confirming, setConfirming] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const entry = GAMES[spec.kind];
  const record = progress.games[spec.kind];
  const finished = record && record.status !== 'playing' ? record.status : null;
  const cat = cats[c.number % cats.length];
  // The half-heard note opens in full the first time she sees this game, folded to one line once it has a record.
  // Decided once when the page opens, so nothing moves under her finger.
  const [heardOpen, setHeardOpen] = useState(() => !record);
  const clueHeadRef = useRef<HTMLHeadingElement>(null);
  const backRef = useRef<HTMLButtonElement>(null);
  const pageRef = useRef<HTMLDivElement>(null);
  const paperRef = useRef<HTMLDivElement>(null);

  // The page sits fitted to the Case page, the leaf lifts off the Case page over it, then the page
  // zooms up to full screen. The page is already here, so it shows under the leaf.
  useLayoutEffect(() => {
    const source = turn ? turnSource() : null;
    const page = pageRef.current;
    const paper = paperRef.current;
    let dead = false;
    const held: Animation[] = [];
    if (source && page && paper && !reducedMotion()) {
      const fit = fitFrame(source.getBoundingClientRect(), paper.getBoundingClientRect());
      // Held before the first paint, so the full-screen page never shows.
      held.push(paper.animate([fit, fit], { duration: 1, fill: 'forwards' }));
      held.push(page.animate([{ backgroundColor: BACKDROP_CLEAR }, { backgroundColor: BACKDROP_CLEAR }], { duration: 1, fill: 'forwards' }));
      void turnLeaf({ source, dir: 'forward', classes: LEAF }).then(() => {
        if (dead) return;
        held.forEach((a) => a.cancel());
        void zoom(paper, page, fit, FULL_FRAME, BACKDROP_CLEAR, BACKDROP, 'none');
      });
    } else if (source) void turnLeaf({ source, dir: 'forward', classes: LEAF });
    backRef.current?.focus({ preventScroll: true });
    return () => {
      dead = true;
      held.forEach((a) => a.cancel());
    };
    // Once, when the page opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const save = (data: unknown) => dispatch({ type: 'game-save', kind: spec.kind, data });
  const finish = (status: 'won' | 'revealed', data: unknown) => dispatch({ type: 'game-finish', kind: spec.kind, status, data });

  // When she finishes, the finished board stays on screen for a moment, then the clues appear and the page
  // scrolls just enough to show them (not when it opens already finished: then they are simply there).
  const [cluesShown, setCluesShown] = useState(Boolean(finished));
  useEffect(() => {
    if (!finished || cluesShown) return;
    const id = window.setTimeout(() => setCluesShown(true), BOARD_HOLD_MS);
    return () => window.clearTimeout(id);
  }, [finished, cluesShown]);
  // The clue heading goes to the top of the view and takes focus, both when the clues appear and when the
  // page opens already finished. An unfinished puzzle is never scrolled.
  useEffect(() => {
    const heading = clueHeadRef.current;
    if (!cluesShown || !heading) return;
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
  }, [cluesShown]);

  // The puzzle is rebuilt from the seed once per game; only her moves are saved.
  const puzzle = useMemo(() => entry.build(c, spec), [entry, c, spec]);
  const { view, solved, solveStep } = entry.play(puzzle, {
    c,
    progress,
    dispatch,
    saved: record?.data,
    finished,
    helper: cat,
    onChange: save,
    onFinish: finish,
  });
  const step = solveStep && solveStep !== 'hidden' ? solveStep : null;

  const halfHeard = isSceneGame(spec) ? c.clues.find((cl) => cl.blank?.game === spec.kind) : undefined;
  const unlocked = c.clues.filter((cl) => spec.clues.includes(cl.id));
  const titles = titlesOf(entry);

  // The page zooms out onto the Case page, then turns back to it. This page stays under the leaf
  // until it lands, then goes in the same frame the leaf is removed, so the Case page never shows twice.
  const turnBack = () => {
    if (leaving) return;
    const source = turnSource();
    const page = pageRef.current;
    const paper = paperRef.current;
    if (!source) return onClose();
    setLeaving(true);
    const turn = () => void turnLeaf({ source, dir: 'back', classes: LEAF, onLanded: () => flushSync(onClose) });
    if (!page || !paper || reducedMotion()) return turn();
    const fit = fitFrame(source.getBoundingClientRect(), paper.getBoundingClientRect());
    void zoom(paper, page, FULL_FRAME, fit, BACKDROP, BACKDROP_CLEAR, 'forwards').then(turn);
  };

  // Back does what the back ribbon does (zoom out, turn back to the Case page).
  useBackLayer(true, turnBack);

  return createPortal(
    <div ref={pageRef} className={styles.page} inert={leaving} data-testid="puzzle-page">
      <div ref={paperRef} className={styles.paper} role="region" aria-label={entry.name}>
        <span className={styles.spine} aria-hidden="true" />
        <span className={styles.edge} aria-hidden="true" />
        <header className={styles.head}>
          <div className={styles.running}>
            <span>
              <span className={styles.num}>p. {page}</span>
              <span className={styles.level}>{[level ? DIFFICULTY_LABEL[level] : null, plural(spec.clues.length, 'clue')].filter(Boolean).join(' · ')}</span>
            </span>
            <span className={styles.aside}>Find a clue</span>
          </div>
          <h1 className={styles.name}>{entry.name}</h1>
          {!finished && solveStep !== 'hidden' ? (
            <button type="button" className={styles.solve} onClick={() => setConfirming(true)}>
              Solve
            </button>
          ) : null}
          <button ref={backRef} type="button" className={styles.ribbon} aria-label={backTo} onClick={turnBack}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M15 5l-7 7 7 7" />
            </svg>
          </button>
        </header>

        <main className={styles.main}>
          <p className={styles.rule}>{entry.rule}</p>

          {halfHeard?.blank && !finished ? (
            <div className={styles.halfHeard}>
              <button type="button" className={styles.fold} aria-expanded={heardOpen} aria-controls="half-heard-body" onClick={() => setHeardOpen((o) => !o)}>
                <span className={styles.foldDot} aria-hidden="true" />
                <span className={styles.foldName}>{suspectName(halfHeard.speaker ?? '', c.guests)}</span>
                {heardOpen ? null : <span className={styles.foldTeaser}>{`“${halfHeard.blank.teaser}”`}</span>}
                <svg className={styles.foldChevron} data-open={heardOpen} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M6 9l6 6 6-6" />
                </svg>
              </button>
              {heardOpen ? (
                <div id="half-heard-body" className={styles.foldBody}>
                  <ClueCard clue={{ ...halfHeard, body: halfHeard.blank.teaser }} guests={c.guests} compact />
                  <p className={styles.pencil}>Half-heard. Solve the puzzle to hear the room.</p>
                </div>
              ) : null}
            </div>
          ) : null}

          <div className="game-body">{view}</div>

          {finished && cluesShown ? (
            <section className={styles.won} aria-live="polite">
              <h2 ref={clueHeadRef} tabIndex={-1} className={styles.wonTitle}>{titles[finished]}</h2>
              {finished === 'revealed' ? <p className={styles.by}>Solved by {cat}</p> : null}
              <ul className={styles.clues}>
                {isSceneGame(spec) && !c.sceneGiven && (
                  <li className={styles.scene} style={{ animationDelay: '120ms' }}>
                    {spec.scene.text}
                  </li>
                )}
                {unlocked.map((u, i) => (
                  <li key={u.id} style={{ animationDelay: `${120 + (i + 1) * 140}ms` }}>
                    <ClueCard clue={u} guests={c.guests} compact />
                  </li>
                ))}
              </ul>
              <button type="button" className={styles.turnBack} onClick={turnBack}>
                {backTo}
              </button>
            </section>
          ) : null}
        </main>

        {confirming && (
          <Dialog placement="center" labelId="solve-title" onClose={() => setConfirming(false)}>
            <h2 id="solve-title">{step ? step.title : 'Solve this puzzle?'}</h2>
            <p className="dialog-text">{step ? step.text : "Are you sure? This can't be undone. You'll see the answer and still get the clues."}</p>
            <div className="dialog-actions">
              <button data-autofocus className="secondary" onClick={() => setConfirming(false)}>
                Keep playing
              </button>
              <button
                className="primary"
                onClick={() => {
                  setConfirming(false);
                  if (step) step.run();
                  else finish('revealed', solved());
                }}
              >
                {step ? 'Solve this step' : 'Solve it'}
              </button>
            </div>
          </Dialog>
        )}
      </div>
    </div>,
    document.body,
  );
}

/** Zooms the paper from one frame to the other while the backdrop fades. Resolves when both are done. */
function zoom(paper: HTMLElement, page: HTMLElement, from: ZoomFrame, to: ZoomFrame, bgFrom: string, bgTo: string, fill: FillMode): Promise<unknown> {
  const options = { duration: ZOOM_MS, easing: EASE, fill };
  const a = paper.animate([from, to], options);
  const b = page.animate([{ backgroundColor: bgFrom }, { backgroundColor: bgTo }], options);
  return Promise.all([a.finished, b.finished]).catch(() => {});
}
