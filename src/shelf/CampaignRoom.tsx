import { useEffect, useMemo, useRef, useState } from 'react';
import { houseDetails } from '../content/index.ts';
import { ROUNDS } from '../engine/campaign.ts';
import type { GameKind } from '../engine/types.ts';
import { atMidnight, clockLine, roomContents, whereAmI } from '../game/explore.ts';
import { DIFFICULTY_LABEL } from '../game/labels.ts';
import { GAMES } from '../game/games/registry.tsx';
import { roomName, suspectName, victimLine } from '../game/names.ts';
import type { Subject } from '../game/state.ts';
import { accusationsLeft, candleLabel, chapterTitle, guestLine, personGame, roomLine, roomRowAria, roomRows, walkTargets, type RoomRow } from './campaignBook.ts';
import { clueRows } from './findAClue.ts';
import { TalkSpread } from './TalkSpread.tsx';
import styles from './CampaignRoom.module.css';
import rowStyles from './FindAClue.module.css';
import { labelAngle, labelName } from './labels.ts';
import { PuzzleLabel } from './PuzzleLabel.tsx';
import { PuzzlePage } from './PuzzlePage.tsx';
import type { CampaignBook } from './useCampaignBook.ts';

/** A request to open the talk spread on a guest. A new `seq` is a new request. */
export interface TalkRequest {
  id: string;
  seq: number;
}

/** One drawn candle: lit with a flame, or blown out with a thin curl of smoke. */
function Candle({ lit }: { lit: boolean }) {
  return (
    <svg width="16" height="38" viewBox="0 0 16 38" aria-hidden="true" className={styles.candle}>
      <rect x="4" y="16" width="8" height="20" rx="1.5" strokeWidth="1" style={{ fill: 'var(--sh-ivory)', stroke: 'var(--sh-ink-soft)' }} />
      <path d="M4.5 22h7" strokeWidth="1" style={{ stroke: 'var(--sh-candle-wax-line)' }} />
      <path d="M8 16v-3" strokeWidth="1.2" strokeLinecap="round" style={{ stroke: 'var(--sh-ink)' }} />
      {lit ? (
        <path d="M8 3c2.6 3 3.4 5.2 3.4 6.8A3.4 3.4 0 0 1 8 13.2a3.4 3.4 0 0 1-3.4-3.4C4.6 8 6.3 6.6 8 3z" strokeWidth="0.8" style={{ fill: 'var(--sh-flame)', stroke: 'var(--sh-candle-flame-stroke)' }} />
      ) : (
        <path d="M8 12c-2-1.6 2-3 0-5s1.8-2.6 1-4.6" fill="none" strokeWidth="0.9" strokeLinecap="round" opacity="0.8" style={{ stroke: 'var(--sh-room-smoke)' }} />
      )}
    </svg>
  );
}

function Row({ r, caseRef, onOpen }: { r: RoomRow; caseRef: string; onOpen: (kind: GameKind) => void }) {
  const entry = GAMES[r.kind];
  const name = labelName(entry.label.kind, entry.name);
  return (
    <li>
      <button
        type="button"
        className={`${rowStyles.row} ${r.row.done ? rowStyles.done : ''} ${r.enabled ? '' : rowStyles.locked}`}
        disabled={!r.enabled}
        aria-label={roomRowAria(r, name, r.row.level ? DIFFICULTY_LABEL[r.row.level] : undefined)}
        onClick={() => onOpen(r.kind)}
      >
        <PuzzleLabel game={r.kind} level={r.row.level} page={r.row.page} angle={labelAngle(caseRef, r.kind)} sticker={r.row.status} hints={r.row.hints} />
        <span className={rowStyles.story}>
          {r.label}
          <span className={r.row.done ? rowStyles.found : styles.until}>{r.line}</span>
        </span>
      </button>
    </li>
  );
}

/**
 * The campaign book's Room page: the clock and candles, where she is and who is there, the objects as
 * page-3 rows (opening one spends a pick, then its puzzle page), and the other rooms to walk to.
 * Her moves go through the campaign book, which saves them. Tapping a guest opens the face-to-face talk spread.
 */
export function CampaignRoom({ book, onPuzzleOpen, onSubject, initialTalk, talkRequest }: { book: CampaignBook | null | false; onPuzzleOpen?: (open: boolean) => void; onSubject?: (s: Subject) => void; initialTalk?: string; talkRequest?: TalkRequest | null }) {
  const [picked, setPicked] = useState<GameKind | null>(null);
  const [talking, setTalking] = useState<string | null>(initialTalk ?? null);
  // A request from the Plan page opens the spread on that guest; a new `seq` is a new request.
  const [handled, setHandled] = useState(talkRequest?.seq ?? 0);
  if (talkRequest && talkRequest.seq !== handled) {
    setHandled(talkRequest.seq);
    setTalking(talkRequest.id);
  }
  const scrollRef = useRef<HTMLDivElement>(null);
  // The notebook strip stays away while a puzzle page or the talk spread is up.
  const puzzleOpen = picked !== null || talking !== null;
  useEffect(() => {
    onPuzzleOpen?.(puzzleOpen);
  }, [puzzleOpen, onPuzzleOpen]);
  const c = book ? book.c : null;
  const contents = useMemo(() => (c ? roomContents(houseDetails, c) : null), [c]);

  if (book === null) return <p className={styles.lede}>Laying out the cards…</p>;
  if (book === false || !contents) return <p className={styles.lede}>That campaign wouldn&apos;t open. Go back and try again.</p>;
  const { progress, dispatch } = book;
  const here = whereAmI(book.c, progress);
  const mine = contents[here];
  const midnight = atMidnight(book.c, progress);
  const ref = `${book.save.ref.code}-${book.round}`;
  const { readOnly } = book;
  // A chapter she can only read: only finished objects open (to their won pages), and nothing spends a pick.
  const rows = roomRows(book.c, progress, ref, mine.objects, book.picked, book.left).map((r) => (readOnly && !r.row.done ? { ...r, enabled: false, line: 'Not finished' } : r));
  // The candles as that chapter stood: an earlier one had as many bodies as its number; the current one as the save says.
  const left = accusationsLeft(book.round < book.current ? book.round : book.save.victims.length);
  const open = (kind: GameKind) => {
    if (readOnly) setPicked(kind);
    else {
      if (!book.picked.includes(kind) && !rows.find((r) => r.kind === kind)?.row.done) book.onPick(kind);
      setPicked(kind);
    }
  };
  // A guest's questioning game is not one of the room's objects, so its row comes from the whole case.
  const allRows = clueRows(book.c, progress, ref);
  const row = picked ? (rows.find((r) => r.kind === picked)?.row ?? allRows.find((r) => r.kind === picked)) : undefined;
  const spec = picked ? book.c.games.find((g) => g.kind === picked) : undefined;
  return (
    <>
      <div className={styles.scroll} ref={scrollRef}>
        <header className={styles.head}>
          <p className={styles.clock}>{clockLine(book.c, progress)}</p>
          <div className={styles.candleBox} role="img" aria-label={candleLabel(left)}>
            <div className={styles.candles} aria-hidden="true">
              {Array.from({ length: ROUNDS }, (_, i) => (
                <Candle key={i} lit={i < left} />
              ))}
            </div>
            <span className={styles.candleCaption} aria-hidden="true">
              {candleLabel(left)}
            </span>
          </div>
        </header>

        {book.round < book.current ? (
          <p className={styles.reading}>
            You are reading an earlier chapter. Nothing in it can change.{' '}
            <button type="button" onClick={() => book.showChapter(book.current)}>
              {book.over ? 'Back to the last chapter' : 'Back to tonight'}
            </button>
          </p>
        ) : null}

        {book.round > 0 ? <p className={styles.look}>{victimLine(book.c)}</p> : null}
        <h2 className={styles.here}>{roomLine(roomName(here))}</h2>
        {mine.looks.map((line) => (
          <p key={line} className={styles.look}>
            {line}
          </p>
        ))}
        {mine.guests.length > 0 ? (
          <>
            <p className={styles.guests}>
              <span>Here with you:</span>
            </p>
            <ul className={styles.people}>
              {mine.guests.map((s) => (
                <li key={s}>
                  {readOnly ? (
                    <span className={styles.still}>{suspectName(s, book.c.guests)}</span>
                  ) : (
                    <button type="button" disabled={midnight} onClick={() => setTalking(s)}>
                      <span className={styles.who}>{suspectName(s, book.c.guests)}</span>
                      <span className={styles.talk}>{guestLine(personGame(book.c, progress, s, book.picked, book.left))}</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </>
        ) : null}

        {rows.length > 0 ? (
          <>
            <h3 className={styles.sub}>Things to try</h3>
            <ul className={styles.rows}>
              {rows.map((r) => (
                <Row key={r.kind} r={r} caseRef={ref} onOpen={open} />
              ))}
            </ul>
          </>
        ) : (
          <p className={styles.empty}>{readOnly ? 'Nothing to play in here.' : 'Nothing to play in here. Walk to another room.'}</p>
        )}

        {readOnly ? null : (
          <>
            <h3 className={styles.sub}>Walk to</h3>
            <ul className={styles.walk}>
              {walkTargets(book.c, here).map((room) => (
                <li key={room}>
                  <button type="button" disabled={midnight} onClick={() => dispatch({ type: 'move', room })}>
                    {roomName(room)}
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
        <p className={styles.note}>{readOnly ? 'Nothing here can change now.' : midnight ? "It's midnight. There's no time left to look around." : 'No time taken.'}</p>

        {book.current > 0 ? (
          <>
            <h3 className={styles.sub}>Chapters</h3>
            <nav className={styles.contents} aria-label="Chapters">
              {Array.from({ length: book.current + 1 }, (_, i) => (
                <button key={i} type="button" className={styles.chapterBtn} aria-current={i === book.round ? 'true' : undefined} onClick={() => book.showChapter(i)}>
                  {chapterTitle(i)}
                  {i === book.current ? <small>{book.over ? 'last' : 'tonight'}</small> : null}
                </button>
              ))}
            </nav>
          </>
        ) : null}
      </div>
      {talking && !midnight && !readOnly ? (
        <TalkSpread
          c={book.c}
          progress={progress}
          dispatch={dispatch}
          person={talking}
          picked={book.picked}
          left={book.left}
          gameRow={(() => {
            const q = personGame(book.c, progress, talking, book.picked, book.left);
            return q.state === 'open' ? allRows.find((r) => r.kind === q.kind) : undefined;
          })()}
          caseRef={ref}
          onClose={() => setTalking(null)}
          onPlay={(kind) => {
            setTalking(null);
            open(kind);
          }}
          onClues={() => {
            const id = talking;
            setTalking(null);
            onSubject?.({ kind: 'suspect', id });
          }}
        />
      ) : null}
      {picked && row && spec ? (
        <PuzzlePage
          c={book.c}
          spec={spec}
          progress={progress}
          dispatch={dispatch}
          page={row.page}
          level={row.level}
          turn
          turnSource={() => scrollRef.current?.closest<HTMLElement>('[data-section]') ?? null}
          onClose={() => setPicked(null)}
          backTo="Back to the room"
        />
      ) : null}
    </>
  );
}
