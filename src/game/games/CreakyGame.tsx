// Creaky floorboards: the playable board. The rules are src/games/creaky.ts, the words and what each
// board looks like are creakyUi.ts; this draws them and keeps what she is looking at (the tick or
// cross, where the glass is, the line in the bar). The save is only her moves (`CreakySave`). The page
// around it (title, rule line, Solve, clues) is the caller's.

import { memo, useEffect, useEffectEvent, useMemo, useRef, useState, type KeyboardEvent, type MouseEvent, type PointerEvent } from 'react';
import { playerPortrait } from '../../content/portraits.ts';
import { creakyRoute, creakyView, type CreakyFloor, type CreakySave } from '../../games/creaky.ts';
import { Portrait } from '../Portrait.tsx';
import { coatForCat } from '../portrait.ts';
import styles from './CreakyGame.module.css';
import {
  CROSS_LINE,
  GLASS_CELL,
  GLASS_H,
  GLASS_W,
  askCat,
  boardLooks,
  glassAt,
  glassFollow,
  glassStart,
  playBoard,
  tallyLine,
  tipLine,
  type BoardLook,
  type Played,
} from './creakyUi.ts';
import { HintButton } from './Hints.tsx';
import type { GameProps } from './types.ts';

/** Press and hold this long to cross a board out. */
const HOLD_MS = 380;
/** A finger that moves this far in the glass is panning, not tapping. */
const DRAG_PX = 10;
/** The glass is drawn one board wider all round, so a pan never shows an edge. */
const TRAY_W = GLASS_W + 2;
const TRAY_H = GLASS_H + 2;
const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const buzz = (ms: number) => {
  try {
    navigator.vibrate?.(ms);
  } catch {
    // No vibration here.
  }
};
/** The board a press is on, or -1. */
const cellOf = (target: EventTarget) => Number((target as Element).closest('button[data-i]')?.getAttribute('data-i') ?? -1);

function classFor(look: BoardLook, i: number, n: number, warn: boolean): string {
  const x = i % n;
  const y = Math.floor(i / n);
  const names = [styles.cell];
  if ((x + y * 3) % 4 < 2) names.push(styles.alt);
  if (look.face === 'open') names.push(styles.open, look.num ? styles[`n${look.num}`] : '', look.catSide ? styles.catSide : '');
  else if (look.face !== 'covered') names.push(styles[look.face]);
  if (look.who === 'door') names.push(styles.door);
  else if (look.who) names.push(styles.counter);
  if (look.hint) names.push(look.hint === 'cell' ? styles.gold : styles.source);
  if (warn) names.push(styles.warn);
  return names.filter(Boolean).join(' ');
}

interface FaceProps {
  look: BoardLook;
  helper: string;
}

/** What stands on a board: her or the cat, else its number. */
function Face({ look, helper }: FaceProps) {
  if (look.who === 'her' || look.who === 'cat') {
    return (
      <span className={styles.face}>
        {look.who === 'her' ? <Portrait parts={playerPortrait} view="counter" /> : <Portrait coat={coatForCat(helper)} view="counter" />}
      </span>
    );
  }
  return look.num || null;
}

interface FloorProps {
  looks: BoardLook[];
  n: number;
  helper: string;
  /** The small floors are tapped directly; the big ones are a map under the glass. */
  tappable: boolean;
  disabled: boolean;
  warn: number;
}

/** The whole floor. Memoised: hard has 289 boards, and moving the glass must not draw them again. */
const Floor = memo(function Floor({ looks, n, helper, tappable, disabled, warn }: FloorProps) {
  return (
    <div className={styles.grid} style={{ gridTemplate: `repeat(${n}, minmax(0, 1fr)) / repeat(${n}, minmax(0, 1fr))`, fontSize: `calc(var(--floor) / ${n} * 0.66)` }}>
      {looks.map((look, i) =>
        tappable ? (
          <button key={i} type="button" data-i={i} className={classFor(look, i, n, warn === i)} aria-label={look.label} disabled={disabled}>
            <Face look={look} helper={helper} />
          </button>
        ) : (
          <div key={i} className={classFor(look, i, n, false)}>
            <Face look={look} helper={helper} />
          </div>
        ),
      )}
    </div>
  );
});

export function CreakyGame({ puzzle: floor, data, finished, helper = 'The cat', onChange, onFinish }: GameProps<CreakyFloor, CreakySave>) {
  const { n } = floor;
  const big = n > 8;
  const view = useMemo(() => creakyView(floor, data.moves), [floor, data.moves]);
  const revealed = !!data.solved || finished === 'revealed';
  const done = !!finished || revealed || view.won;
  const looks = useMemo(() => boardLooks(floor, view, helper, done, revealed ? creakyRoute(floor, view) : null), [floor, view, helper, done, revealed]);

  const [cross, setCross] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  /** The board under her finger or mouse button. */
  const [press, setPress] = useState<number | null>(null);
  /** The glass's top left board, and how far (px) a pan has pulled its boards off the grid. */
  const [glass, setGlass] = useState(() => ({ ...glassStart(floor), ox: 0, oy: 0 }));
  const held = useRef(false);
  const drag = useRef<{ id: number; cx: number; cy: number; x: number; y: number; on: boolean } | null>(null);
  const floorDrag = useRef<number | null>(null);
  const tray = useRef<HTMLDivElement>(null);

  /** Show what a press or the Hint button did, and save its moves. */
  const commit = (played: Played) => {
    setNote(played.note);
    if (!played.moves.length) return;
    if (played.view.creaks > view.creaks) buzz(60);
    const next: CreakySave = { ...data, moves: [...data.moves, ...played.moves], hints: played.view.hints };
    if (played.view.won) onFinish('won', next);
    else onChange(next);
  };

  const follow = (cell: number, centre = false) => {
    if (!big) return;
    const to = glassFollow(glass, n, cell, centre);
    const dx = to.x - glass.x;
    const dy = to.y - glass.y;
    if (!dx && !dy) return;
    setGlass({ ...to, ox: 0, oy: 0 });
    // A move of one board slides; a longer one jumps.
    if (Math.abs(dx) <= 1 && Math.abs(dy) <= 1 && !reduced()) {
      tray.current?.animate([{ transform: `translate(${dx * GLASS_CELL}px, ${dy * GLASS_CELL}px)` }, { transform: 'translate(0px, 0px)' }], { duration: 120, easing: 'ease-out' });
    }
  };

  const play = (cell: number, mark: boolean) => {
    const played = playBoard(floor, view, cell, mark, helper);
    commit(played);
    if (played.view.steps !== view.steps && !played.view.won) follow(cell);
  };

  const ask = () => {
    const played = done ? null : askCat(floor, view, helper);
    if (!played) return;
    commit(played);
    if (played.view.hint) follow(played.view.hint.cell, true);
  };

  const holdDown = useEffectEvent((cell: number) => {
    if (done || view.boards[cell] === 'open') return;
    held.current = true;
    commit(playBoard(floor, view, cell, true, helper));
    buzz(15);
  });
  useEffect(() => {
    if (press === null) return;
    const id = window.setTimeout(() => holdDown(press), HOLD_MS);
    return () => window.clearTimeout(id);
  }, [press]);

  // ---- presses on boards (the small floor, and the glass)

  const release = () => setPress(null);
  const down = (e: PointerEvent) => {
    if (!e.isPrimary) return;
    held.current = false;
    const cell = cellOf(e.target);
    if (cell < 0 || done) return;
    if (e.button === 2) {
      if (view.boards[cell] !== 'open') play(cell, true);
    } else if (e.button === 0) setPress(cell);
  };
  const click = (e: MouseEvent) => {
    const cell = cellOf(e.target);
    if (cell < 0 || done) return;
    // The click that ends a hold or a pan does nothing more (a keyboard click has no detail).
    if (held.current && e.detail !== 0) {
      held.current = false;
      return;
    }
    play(cell, cross);
  };
  const presses = {
    onPointerDown: down,
    onPointerUp: release,
    onPointerCancel: release,
    onPointerLeave: release,
    onClick: click,
    onContextMenu: (e: MouseEvent) => e.preventDefault(),
  };

  // ---- panning the glass

  const lensDown = (e: PointerEvent) => {
    down(e);
    if (e.isPrimary && e.button === 0) drag.current = { id: e.pointerId, cx: e.clientX, cy: e.clientY, x: glass.x, y: glass.y, on: false };
  };
  const lensMove = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    const dx = e.clientX - d.cx;
    const dy = e.clientY - d.cy;
    if (!d.on) {
      // A mouse moving with its button already up is not a drag.
      if (held.current || !e.buttons || Math.hypot(dx, dy) < DRAG_PX) return;
      d.on = true;
      held.current = true;
      release();
      e.currentTarget.setPointerCapture(d.id);
    }
    const x = Math.max(0, Math.min(n - GLASS_W, d.x - dx / GLASS_CELL));
    const y = Math.max(0, Math.min(n - GLASS_H, d.y - dy / GLASS_CELL));
    const to = glassAt(n, Math.round(x), Math.round(y));
    setGlass({ ...to, ox: (to.x - x) * GLASS_CELL, oy: (to.y - y) * GLASS_CELL });
  };
  const lensUp = (e: PointerEvent) => {
    release();
    const d = drag.current;
    if (!d || e.pointerId !== d.id) return;
    drag.current = null;
    if (d.on) setGlass((g) => ({ ...g, ox: 0, oy: 0 }));
  };

  // ---- moving the glass from the floor

  const moveTo = (x: number, y: number) => setGlass({ ...glassAt(n, x, y), ox: 0, oy: 0 });
  const centreOn = (e: PointerEvent) => {
    const r = e.currentTarget.getBoundingClientRect();
    moveTo(Math.floor(((e.clientX - r.left) / r.width) * n) - (GLASS_W >> 1), Math.floor(((e.clientY - r.top) / r.height) * n) - (GLASS_H >> 1));
  };
  const floorEnd = (e: PointerEvent) => {
    if (e.pointerId === floorDrag.current) floorDrag.current = null;
  };
  const mapProps = {
    role: 'application',
    tabIndex: 0,
    'aria-label': 'Whole floor. Drag, or use the arrow keys, to move the magnifying glass.',
    'data-noswipe': true,
    onPointerDown: (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      floorDrag.current = e.pointerId;
      e.currentTarget.setPointerCapture(e.pointerId);
      centreOn(e);
    },
    onPointerMove: (e: PointerEvent) => {
      if (e.pointerId === floorDrag.current) centreOn(e);
    },
    onPointerUp: floorEnd,
    onPointerCancel: floorEnd,
    onKeyDown: (e: KeyboardEvent) => {
      const d = ARROWS[e.key];
      if (!d) return;
      e.preventDefault();
      moveTo(glass.x + d[0], glass.y + d[1]);
    },
  };

  const pick = (on: boolean) => {
    setCross(on);
    setNote(on ? CROSS_LINE : null);
  };
  const glassShown = big && !done;
  const marking = cross && !done;

  return (
    <div className={[styles.game, big ? styles.big : styles.plain, glassShown ? styles.playing : '', marking ? styles.marking : ''].filter(Boolean).join(' ')}>
      <div className={styles.bar}>
        <p className={styles.say} role="status">
          {(!done && note) || tipLine(view, revealed, helper)}
        </p>
        {!done && <HintButton helper={helper} free={view.coin === 'held'} onAsk={ask} />}
      </div>
      <div className={styles.stage}>
        <div
          className={styles.floor}
          data-testid="creaky-floor"
          {...(glassShown ? mapProps : big ? {} : { role: 'group', 'aria-label': 'Floor', 'data-noswipe': true, ...presses })}
        >
          <Floor looks={looks} n={n} helper={helper} tappable={!big} disabled={done} warn={big ? -1 : (press ?? -1)} />
        </div>
        {glassShown && (
          <div className={styles.clip}>
            <div
              className={styles.outline}
              data-testid="creaky-outline"
              style={{ left: `${(glass.x / n) * 100}%`, top: `${(glass.y / n) * 100}%`, width: `${(GLASS_W / n) * 100}%`, height: `${(GLASS_H / n) * 100}%` }}
            />
          </div>
        )}
      </div>
      <div className={styles.tools}>
        <p className={styles.tally}>{tallyLine(view)}</p>
        {!done && (
          <div className={styles.mode} role="group" aria-label="What a tap does">
            <button type="button" className={styles.tick} aria-label="Step on boards" aria-pressed={!cross} onClick={() => pick(false)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 13l5.5 5.5L20 6.5" />
              </svg>
            </button>
            <button type="button" className={styles.cross} aria-label="Cross boards out" aria-pressed={cross} onClick={() => pick(true)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M5.5 5.5l13 13M18.5 5.5l-13 13" />
              </svg>
            </button>
          </div>
        )}
      </div>
      {glassShown && (
        <div className={styles.lens} role="group" aria-label="Magnified floorboards" data-noswipe {...presses} onPointerDown={lensDown} onPointerMove={lensMove} onPointerUp={lensUp} onPointerCancel={lensUp}>
          <div ref={tray} className={styles.tray} style={{ transform: `translate(${glass.ox}px, ${glass.oy}px)` }}>
            {Array.from({ length: TRAY_W * TRAY_H }, (_, k) => {
              const col = k % TRAY_W;
              const row = Math.floor(k / TRAY_W);
              const x = glass.x + col - 1;
              const y = glass.y + row - 1;
              if (x < 0 || y < 0 || x >= n || y >= n) return <span key={k} />;
              const i = y * n + x;
              const look = looks[i];
              const spare = col === 0 || row === 0 || col === TRAY_W - 1 || row === TRAY_H - 1;
              return (
                <button key={k} type="button" data-i={i} className={classFor(look, i, n, press === i)} aria-label={look.label} tabIndex={spare ? -1 : 0} aria-hidden={spare || undefined}>
                  <Face look={look} helper={helper} />
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
