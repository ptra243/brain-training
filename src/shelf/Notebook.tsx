import { useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type ReactNode } from 'react';
import { cats } from '../content/index.ts';
import { playerPortrait } from '../content/portraits.ts';
import type { Case, Clue } from '../engine/types.ts';
import { ClueCard } from '../game/ClueCard.tsx';
import { EndBoardPanel } from '../game/EndBoardPanel.tsx';
import { PortraitCard } from '../game/ExploreMap.tsx';
import { GridPanel } from '../game/GridPanel.tsx';
import { ItemIcon } from '../game/ItemIcon.tsx';
import { itemIcons } from '../content/gridIcons.ts';
import { HintButton, HintNote, Paw } from '../game/games/Hints.tsx';
import { afterHint, gridHint, markActions } from '../game/gridHints.ts';
import { gridHintText } from '../game/gridHintText.ts';
import { faceClass, itemName, roomName, suspectColour, suspectName } from '../game/names.ts';
import { SCENE_TEASER, holderOf, itemRoom, placedRoom, sceneText, sceneUnlocked, unlockedClueIds, visibleClues, type Progress, type Subject } from '../game/state.ts';
import { SuspectCounterFace } from '../game/SuspectCounterFace.tsx';
import { youLines } from '../game/youSheet.ts';
import styles from './Notebook.module.css';
import { accuseLabel, accuseRequest, afterSwipe, peekLine, placeAction, placeRooms, placementLine, slipCount, subjectClues, subjectTitle, tabForCase, tabsFor, type AccuseRequest, type Height, type NotebookBook, type NotebookTab } from './notebook.ts';
import { GridSheet } from './GridSheet.tsx';
import { sheetClues, sheetSubjectName, type SheetFace } from './gridSheet.ts';
import { saveNotebookTab, loadNotebookTab } from './shelfStore.ts';
import { stepIndex, watchSwipe, type SwipeDir } from './swipe.ts';
import { useBackLayer } from './useBackLayer.ts';
import type { SampleCase } from './useQuickBook.ts';

/** A page on top of a tab: a guest, a weapon or a room, with the tab to go back to. */
interface Page {
  subject: Subject;
  from: NotebookTab;
}

const SWIPE = 28;

const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const SLIP_MS = 600;
const SLIP_STAGGER_MS = 120;

/**
 * `n` small paper slips fly from the upper middle of the screen to the strip, one after another, then the
 * strip wiggles once and `done` is called. Returns the cleanup: it cancels the flight and removes the slips.
 */
function flySlips(n: number, strip: HTMLElement | null, done: () => void): () => void {
  if (!strip) {
    done();
    return () => {};
  }
  const to = strip.getBoundingClientRect();
  const endX = to.left + to.width / 2 - 17;
  const endY = to.top + to.height / 2 - 11;
  const startX = window.innerWidth / 2 - 17;
  const startY = window.innerHeight * 0.22;
  const made: { el: HTMLElement; anim: Animation }[] = [];
  let dead = false;
  for (let i = 0; i < n; i++) {
    const el = document.createElement('span');
    el.className = styles.slip;
    el.setAttribute('aria-hidden', 'true');
    document.body.appendChild(el);
    const drift = (i - (n - 1) / 2) * 26;
    const anim = el.animate(
      [
        { transform: `translate(${startX + drift}px, ${startY}px) rotate(${-8 + i * 7}deg) scale(1.15)`, opacity: 0 },
        { transform: `translate(${startX + drift}px, ${startY + 12}px) rotate(${-8 + i * 7}deg) scale(1.15)`, opacity: 1, offset: 0.15 },
        { transform: `translate(${endX}px, ${endY}px) rotate(${4 - i * 3}deg) scale(0.7)`, opacity: 1 },
      ],
      { duration: SLIP_MS, delay: i * SLIP_STAGGER_MS, easing: 'ease-in', fill: 'both' },
    );
    made.push({ el, anim });
  }
  void Promise.all(made.map((m) => m.anim.finished)).then(
    () => {
      if (dead) return;
      for (const m of made) m.el.remove();
      // One short wiggle; it ends by itself, so it is not part of the cleanup (the line changing re-runs the effect).
      strip.animate([{ transform: 'rotate(0deg)' }, { transform: 'rotate(-1.2deg)' }, { transform: 'rotate(1deg)' }, { transform: 'rotate(0deg)' }], { duration: 320, easing: 'ease-in-out' });
      done();
    },
    () => {},
  );
  return () => {
    dead = true;
    for (const m of made) {
      m.anim.cancel();
      m.el.remove();
    }
  };
}

/** Pointer handlers that call `onSwipe` when a finger moves up or down far enough. */
function swipe(dir: 'up' | 'down', onSwipe: () => void) {
  let y0: number | null = null;
  return {
    onPointerDown: (e: ReactPointerEvent) => {
      y0 = e.clientY;
    },
    onPointerUp: (e: ReactPointerEvent) => {
      if (y0 === null) return;
      const dy = e.clientY - y0;
      y0 = null;
      if (dir === 'up' ? dy < -SWIPE : dy > SWIPE) onSwipe();
    },
    onPointerCancel: () => {
      y0 = null;
    },
  };
}

/** Swipes on the handle: up to full height, down to the strip. A swipe also sends a click; ignore that one. */
function handleSwipe(setHeight: (h: Height) => void, g: { y0: number | null; swiped: boolean }) {
  return {
    onPointerDown: (e: ReactPointerEvent) => {
      g.y0 = e.clientY;
      g.swiped = false;
    },
    onPointerUp: (e: ReactPointerEvent) => {
      if (g.y0 === null) return;
      const dy = e.clientY - g.y0;
      g.y0 = null;
      if (Math.abs(dy) <= SWIPE) return;
      g.swiped = true;
      setHeight(afterSwipe(dy < 0 ? 'up' : 'down'));
    },
    onPointerCancel: () => {
      g.y0 = null;
    },
    onClick: () => {
      if (!g.swiped) setHeight('peek');
      g.swiped = false;
    },
  };
}

function Counter({ id, guests }: { id: string; guests: readonly string[] }) {
  return (
    <span className={`counter static${faceClass(id)}`} style={{ '--counter': suspectColour(id) } as CSSProperties} aria-hidden="true">
      <SuspectCounterFace id={id} guests={guests} />
    </span>
  );
}

/** A weapon: its line icon in a round brass-edged badge, or a word chip when it has no icon. */
function Chip({ item }: { item: string }) {
  if (itemIcons[item]) {
    return (
      <span className={styles.badge} aria-hidden="true">
        <ItemIcon item={item} />
      </span>
    );
  }
  return (
    <span className="weapon static" aria-hidden="true">
      {itemName(item)}
    </span>
  );
}

interface ListProps {
  c: Case;
  progress: Progress;
  dispatch: NotebookBook['dispatch'];
  clues: readonly Clue[];
  pawed?: readonly string[];
}

/** Clue cards she can tick as used; the ones the cat pawed at are marked. */
function ClueList({ c, progress, dispatch, clues, pawed = [] }: ListProps) {
  return (
    <ul className={styles.clues}>
      {clues.map((clue) => (
        <li key={clue.id} className={pawed.includes(clue.id) ? styles.pawed : undefined}>
          {pawed.includes(clue.id) ? <Paw /> : null}
          <ClueCard clue={clue} guests={c.guests} compact used={progress.used.includes(clue.id)} onToggle={() => dispatch({ type: 'toggle-used', clue: clue.id })} />
        </li>
      ))}
    </ul>
  );
}

function CluesTab({ c, progress, dispatch }: Omit<ListProps, 'clues'>) {
  const clues = visibleClues(c, progress);
  return (
    <>
      <p className={styles.scene}>{sceneText(c, progress) ?? SCENE_TEASER}</p>
      {clues.length ? <ClueList c={c} progress={progress} dispatch={dispatch} clues={clues} /> : <p className={styles.note}>Play a puzzle from page 3 to find some.</p>}
    </>
  );
}

function YouTab({ c, progress }: { c: Case; progress: Progress }) {
  return (
    <>
      <h2 className={styles.title}>You</h2>
      <div className={styles.you}>
        <PortraitCard parts={playerPortrait} tint="none" caption="You" />
      </div>
      <ul className={styles.lines}>
        {youLines(c, progress).map((line) => (
          <li key={line}>{line}</li>
        ))}
      </ul>
    </>
  );
}

function GuestsTab({ c, onPick }: { c: Case; onPick: (s: Subject) => void }) {
  return (
    <>
      <ul className={styles.rows}>
        {c.suspects.map((s) => (
          <li key={s}>
            <button type="button" className={styles.row} onClick={() => onPick({ kind: 'suspect', id: s })}>
              <Counter id={s} guests={c.guests} />
              <span>{suspectName(s, c.guests)}</span>
            </button>
          </li>
        ))}
      </ul>
      <h2 className={styles.heading}>Weapons</h2>
      <ul className={styles.rows}>
        {c.items.map((item) => (
          <li key={item}>
            <button type="button" className={styles.row} onClick={() => onPick({ kind: 'item', id: item })}>
              <Chip item={item} />
              <span>The {itemName(item)}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

function GridTab({ book, onPick, startSheet }: { book: NotebookBook; onPick: (s: Subject) => void; startSheet?: SheetFace }) {
  const { c, progress, dispatch } = book;
  // The pull-up sheet: local, never saved. A label or room tap filters its Clues face.
  const [face, setFace] = useState<SheetFace | null>(startSheet ?? null);
  const [focus, setFocus] = useState<Subject | null>(null);
  // Hints on the grid come from the house cat, as in the Casebook.
  const helper = cats[c.number % cats.length];
  const [hintNote, setHintNote] = useState<string | null>(null);
  const [pawed, setPawed] = useState<string[]>([]);
  const gridRef = useRef<HTMLDivElement>(null);
  // Whether the grid can scroll further right (the paper fade), and whether she has scrolled it (the swipe note).
  const [more, setMore] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const measure = () => {
    const grid = gridRef.current;
    if (grid) setMore(grid.scrollWidth - grid.clientWidth - grid.scrollLeft > 2);
  };
  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const measureNow = () => setMore(grid.scrollWidth - grid.clientWidth - grid.scrollLeft > 2);
    measureNow();
    const watch = new ResizeObserver(measureNow);
    watch.observe(grid);
    for (const el of grid.children) watch.observe(el);
    return () => watch.disconnect();
  }, []);
  useLayoutEffect(() => {
    const grid = gridRef.current;
    // The grid sits in a wrapper that sits on the page.
    const page = grid?.parentElement?.parentElement;
    if (!grid || !page) return;
    // Nudge the grid down so its cells land on the paper's squares, whatever sits above it.
    const align = () => {
      const square = parseFloat(getComputedStyle(grid).getPropertyValue('--square')) || 14;
      const cell = grid.querySelector('td');
      if (!cell) return;
      const nudge = parseFloat(grid.style.getPropertyValue('--grid-nudge')) || 0;
      // Divide out the notebook's opening animation, which scales the page.
      const box = page.getBoundingClientRect();
      const scale = box.height / page.offsetHeight || 1;
      const top = (cell.getBoundingClientRect().top - box.top) / scale + page.scrollTop - nudge;
      grid.style.setProperty('--grid-nudge', `${(square - (top % square)) % square}px`);
    };
    align();
    const watch = new ResizeObserver(align);
    // Anything above the grid, or the grid's own instructions, can change height (fonts, hint notes).
    for (const el of page.children) watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const askHint = () => {
    const clues = visibleClues(c, progress);
    const state = progress.gridHints ?? {};
    // Only fill a square in once every clue is found: until then, a puzzle can still help.
    const unlocked = unlockedClueIds(c, progress);
    const h = gridHint(c, progress, clues, state, c.clues.every((cl) => unlocked.has(cl.id)));
    setHintNote(gridHintText(helper, h, clues, sceneUnlocked(c, progress), c.guests));
    const paws = h.kind === 'why' && h.reason.type === 'clues' ? h.reason.clues : [];
    setPawed(paws);
    // The clues the cat points at open in the sheet; any other hint is on the grid, so clear the way.
    if (paws.length) setFocus(null);
    setFace(paws.length ? 'clues' : null);
    if (h.kind === 'fill') markActions(h.cell, h.value).forEach(dispatch);
    dispatch({ type: 'grid-hint', hints: afterHint(state, h) });
  };
  const listed = pawed.length && !focus ? visibleClues(c, progress).filter((clue) => pawed.includes(clue.id)) : sheetClues(c, progress, focus);
  return (
    <>
      <div className={styles.gridWrap} data-more={more ? 'true' : undefined}>
      <div
        ref={gridRef}
        className={styles.grid}
        onScroll={() => {
          measure();
          if ((gridRef.current?.scrollLeft ?? 0) > 4) setScrolled(true);
        }}
      >
        <GridPanel
          icons
          c={c}
          progress={progress}
          dispatch={dispatch}
          focus={focus}
          onFocus={(s) => {
            setPawed([]);
            setFocus(s);
            setFace('clues');
          }}
          pawedSquare={hintNote ? progress.gridHints?.target : undefined}
          rule="Tap once to cross out, twice to tick. Tap a name to see its clues."
          aside={<HintButton helper={helper} onAsk={askHint} />}
          belowRule={
            <>
              {hintNote ? (
                <HintNote
                  helper={helper}
                  text={hintNote}
                  onClose={() => {
                    setHintNote(null);
                    setPawed([]);
                  }}
                />
              ) : null}
            </>
          }
        />
      </div>
      <span className={styles.fade} aria-hidden="true" />
      </div>
      {more && !scrolled ? <p className={styles.swipeNote}>Swipe for more →</p> : null}
      <GridSheet
        c={c}
        progress={progress}
        face={face}
        onFace={setFace}
        focus={focus}
        pawedNote={pawed.length > 0 && !focus}
        onShowAll={() => {
          setFocus(null);
          setPawed([]);
        }}
        onRoom={(room) => {
          setPawed([]);
          setFocus({ kind: 'room', id: room });
          setFace('clues');
        }}
        onOpenPage={onPick}
        clues={
          listed.length ? (
            <ClueList c={c} progress={progress} dispatch={dispatch} clues={listed} pawed={pawed} />
          ) : (
            <p className={styles.note}>{focus ? `No clue you've found names ${sheetSubjectName(c, focus)} yet.` : 'Play a puzzle from page 3 to find some.'}</p>
          )
        }
      />
    </>
  );
}

/** The Jigsaw tab: the classic end board on the notebook's page, its sticker sheet pinned as a drawer above the tabs. */
function JigsawTab({ book, onAccuse }: { book: NotebookBook; onAccuse?: () => void }) {
  const { c, progress, dispatch } = book;
  const helper = cats[c.number % cats.length];
  return (
    <div className={styles.jigsaw}>
      <p className={styles.sheetHead}>
        <span>Sticker page</span>
        <em>Fit every clue in the house</em>
      </p>
      <EndBoardPanel c={c} progress={progress} dispatch={dispatch} helper={helper} onAccuse={onAccuse} />
    </div>
  );
}

/** A guest's, a weapon's or a room's page. */
function SubjectPage({ book, page, onBack, onAccuseGuest }: { book: NotebookBook; page: Page; onBack: () => void; onAccuseGuest?: (req: AccuseRequest) => void }) {
  const { c, progress, dispatch } = book;
  const { subject } = page;
  const back = tabsFor(book.finish).find((t) => t.id === page.from)?.label ?? 'Back';
  const clues = subjectClues(c, progress, subject);
  const accuse = onAccuseGuest ? accuseRequest(c, progress, subject) : null;
  const move = subject.kind === 'suspect' ? 'Move their counter' : 'Move it';
  const them = subject.kind === 'suspect' ? 'them' : 'it';
  let head: ReactNode;
  if (subject.kind === 'room') {
    head = <h2 className={styles.title}>Clues about the {roomName(subject.id)}</h2>;
  } else {
    head = (
      <>
        <h2 className={`${styles.title} ${styles.withBadge}`}>
          {subject.kind === 'suspect' ? <Counter id={subject.id} guests={c.guests} /> : <Chip item={subject.id} />}
          <span>{subjectTitle(c, subject)}</span>
        </h2>
        <p className={styles.where}>{placementLine(c, progress, subject)}</p>
      </>
    );
  }
  return (
    <>
      <button type="button" className={styles.back} onClick={onBack}>
        ‹ {back}
      </button>
      {head}
      {subject.kind === 'room' ? null : <h3 className={styles.heading}>Clues that name {them}</h3>}
      {clues.length ? (
        <ClueList c={c} progress={progress} dispatch={dispatch} clues={clues} />
      ) : (
        <p className={styles.note}>{subject.kind === 'room' ? "No clue you've found mentions it yet." : `No clue you've found names ${them} yet.`}</p>
      )}
      {subject.kind === 'room' ? null : (
        <>
          <h3 className={styles.heading}>{move}</h3>
          <ul className={styles.rooms} aria-label={move}>
            {placeRooms(c).map((room) => {
              const here = subject.kind === 'suspect' ? placedRoom(c, progress, subject.id) === room : itemRoom(c, progress, subject.id) === room && !holderOf(c, progress, subject.id);
              return (
                <li key={room}>
                  <button
                    type="button"
                    className={here ? styles.here : undefined}
                    aria-pressed={here}
                    onClick={() => {
                      const action = placeAction(subject, room);
                      if (action) dispatch(action);
                    }}
                  >
                    {roomName(room)}
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {accuse && onAccuseGuest ? (
        <button type="button" className={styles.accuse} onClick={() => onAccuseGuest(accuse)}>
          {accuseLabel(c, accuse)}
        </button>
      ) : null}
    </>
  );
}

/** The spiral binding along the top edge. Decorative. */
function Rings() {
  return (
    <span className={styles.rings} aria-hidden="true">
      {Array.from({ length: 12 }, (_, i) => (
        <span key={i} />
      ))}
    </span>
  );
}

interface Props {
  book: NotebookBook;
  /** The dev preview's sample: where to start, and nothing is saved. */
  sample?: SampleCase;
  /** A puzzle page is open over the book: the notebook steps aside. */
  hidden: boolean;
  /** How far up it is. OpenBook owns this so the map can raise it. */
  height: Height;
  onHeight: (h: Height) => void;
  /** A counter or weapon she tapped on the map: show its page. A new `seq` is a new tap. */
  focus?: { subject: Subject; seq: number } | null;
  /** The guest or weapon page showing (none on a tab or a room page), so the map can ring it. */
  onPage?: (s: Subject | null) => void;
  /** The board's Accuse button: turn the book to its Answer page. Absent: no button (the campaign book, until its Answer page). */
  onAccuse?: () => void;
  /** A guest page's Accuse button: turn the book to Answer with this guest (and weapon) written in. Absent: no button. */
  onAccuseGuest?: (req: AccuseRequest) => void;
}

/**
 * Her notebook, on every page of the #shelf book: a strip at the bottom (the peek) that pulls up into
 * a kraft-covered pad with You, Clues, Grid and Guests tabs. It reuses the casebook's grid, clue cards
 * and talk, restyled under body.shelf. Her last tab is remembered; a subject page belongs to its tab.
 */
export function Notebook({ book, sample, hidden, height, onHeight, focus, onPage, onAccuse, onAccuseGuest }: Props) {
  const start = sample?.notebook;
  const open = height !== 'peek';
  const [gesture] = useState<{ y0: number | null; swiped: boolean }>(() => ({ y0: null, swiped: false }));
  const [tab, setTab] = useState<NotebookTab>(() => tabForCase(start?.tab ?? (sample ? 'clues' : loadNotebookTab()), book.finish));
  const [page, setPage] = useState<Page | null>(() => (start?.subject ? { subject: start.subject, from: tabForCase(start.tab ?? 'guests', book.finish) } : null));
  const peekRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLElement>(null);
  const wasOpen = useRef(open);
  const [seenFocus, setSeenFocus] = useState(focus?.seq ?? 0);
  // A map tap shows that subject's page (adjusting state while rendering, not in an effect).
  if (focus && focus.seq !== seenFocus) {
    setSeenFocus(focus.seq);
    setPage({ subject: focus.subject, from: tab });
  }
  // Coming back from a puzzle page with new clues: paper slips fly to the strip, and the line changes when
  // the last one lands. `snap` is the clue count and line from when the strip was hidden (adjusting state
  // while rendering, not in an effect). A sample plays it on load only when it asks.
  const count = visibleClues(book.c, book.progress).length;
  const line = peekLine(book.c, book.progress);
  const [prevHidden, setPrevHidden] = useState(hidden);
  const [snap, setSnap] = useState<{ count: number; line: string } | null>(null);
  const [play, setPlay] = useState<{ n: number; line: string } | null>(() => (sample?.slips && !reducedMotion() ? sample.slips : null));
  if (hidden !== prevHidden) {
    setPrevHidden(hidden);
    if (hidden) setSnap({ count, line });
    else if (snap) {
      setSnap(null);
      const n = slipCount(snap.count, count);
      if (n > 0 && !reducedMotion()) setPlay({ n, line: snap.line });
    }
  }
  useEffect(() => {
    if (!play) return;
    return flySlips(play.n, peekRef.current, () => setPlay(null));
  }, [play]);
  const pageSubject = page ? page.subject : null;
  useEffect(() => {
    onPage?.(pageSubject);
  }, [pageSubject, onPage]);

  // Focus goes into the pad when it opens and back to the strip when it closes (not on the first render).
  useEffect(() => {
    if (wasOpen.current === open) return;
    wasOpen.current = open;
    if (open) panelRef.current?.focus({ preventScroll: true });
    else peekRef.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onHeight('peek');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onHeight]);

  const choose = (t: NotebookTab) => {
    setTab(t);
    setPage(null);
    // The board needs the room: Jigsaw opens the notebook full height.
    if (t === 'jigsaw' && height === 'half') onHeight('full');
    if (!sample) saveNotebookTab(t);
  };
  // Back puts the pad away.
  useBackLayer(open, () => onHeight('peek'));

  // A sideways swipe on the raised pad changes tab (left = next, right = previous, no wrap).
  const swipeTab = useEffectEvent((dir: SwipeDir) => {
    const tabs = tabsFor(book.finish);
    const to = stepIndex(tabs.findIndex((t) => t.id === tab), tabs.length, dir);
    if (to !== null) choose(tabs[to].id);
  });
  useEffect(() => {
    const panel = panelRef.current;
    if (!panel || !open) return;
    return watchSwipe(panel, (dir) => swipeTab(dir));
  }, [open]);

  const pick = (from: NotebookTab) => (subject: Subject) => setPage({ subject, from });

  let content: ReactNode;
  if (page) content = <SubjectPage book={book} page={page} onBack={() => setPage(null)} onAccuseGuest={onAccuseGuest} />;
  else if (tab === 'you') content = <YouTab c={book.c} progress={book.progress} />;
  else if (tab === 'clues') content = <CluesTab c={book.c} progress={book.progress} dispatch={book.dispatch} />;
  else if (tab === 'grid') content = <GridTab book={book} onPick={pick('grid')} startSheet={start?.sheet} />;
  else if (tab === 'jigsaw') content = <JigsawTab book={book} onAccuse={onAccuse} />;
  else content = <GuestsTab c={book.c} onPick={pick('guests')} />;

  const close = () => onHeight('peek');
  return (
    <div className={`${styles.root} ${open ? styles.isOpen : ''} ${height === 'half' ? styles.isHalf : ''}`} hidden={hidden}>
      <button ref={peekRef} type="button" className={styles.peek} inert={open} onClick={() => onHeight('full')} {...swipe('up', () => onHeight('full'))}>
        <Rings />
        <span className={styles.peekLine}>{play ? play.line : line}</span>
      </button>
      <div className={styles.scrim} aria-hidden="true" onClick={close} />
      <section ref={panelRef} tabIndex={-1} className={styles.panel} inert={!open} aria-label="Your notebook">
        <Rings />
        <div className={styles.paper}>
          <button type="button" className={styles.handle} aria-label="Put the notebook away" {...handleSwipe(onHeight, gesture)}>
            <span className={styles.bar} />
            <span className={styles.handleText}>Pull down to put away</span>
          </button>
          <div className={styles.scroll} key={`${tab}:${page ? `${page.subject.kind}:${page.subject.id}` : ''}`}>
            {content}
          </div>
          <nav className={styles.tabs} aria-label="Notebook pages">
            {tabsFor(book.finish).map((t) => (
              <button key={t.id} type="button" aria-current={tab === t.id ? 'page' : undefined} onClick={() => choose(t.id)}>
                {t.label}
              </button>
            ))}
          </nav>
        </div>
      </section>
    </div>
  );
}
