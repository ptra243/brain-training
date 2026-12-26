// One #dev/<id> preview, full viewport. Every button does nothing: a preview never saves or leaves the page.

import '../shelf/palette.css'; // the #shelf colour tokens, for every shelf preview below
import { useEffect, useLayoutEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { cats, content } from '../content/index.ts';
import { isSceneGame } from '../engine/gameKinds.ts';
import { caseCode, newPlayCase, newQuickCase } from '../engine/caseRef.ts';
import { boardLevel, boardPuzzle, endBoard } from '../engine/caseBoard.ts';
import { houseOf } from '../content/houses.ts';
import { caseFor } from '../engine/caseRef.ts';
import { CaseBoard } from '../game/board/CaseBoard.tsx';
import { boardInitial, makeRules, trayIds, truthPlacement } from '../game/board/boardSave.ts';
import { generateCase } from '../engine/generate.ts';
import { midSentence } from '../engine/text.ts';
import type { Case } from '../engine/types.ts';
import { otherHouses, variantsOf } from '../content/houses.ts';
import { Casebook } from '../game/Casebook.tsx';
import { MapPanel } from '../game/MapPanel.tsx';
import { Dialog } from '../game/Dialog.tsx';
import { YouSheet } from '../game/YouSheet.tsx';
import { clockTime, gamesLeft } from '../game/explore.ts';
import { ROUND_TIMES } from '../game/labels.ts';
import { caseTitle, faceClass, itemName, suspectColour, suspectName } from '../game/names.ts';
import { HintButton, HintNote } from '../game/games/Hints.tsx';
import chairStyles from '../game/games/InterrogationGame.module.css';
import { SuspectCounterFace } from '../game/SuspectCounterFace.tsx';
import { NosingBoardView } from '../game/games/NosingBoardView.tsx';
import { buildNosing, nosingInitial, nosingView } from '../games/nosing.ts';
import { nosingLadders, nosingSnakes } from '../content/nosing.ts';
import { NextMurderScene } from '../game/NextMurderScene.tsx';
import { Summation } from '../game/Summation.tsx';
import { fullSteps, roundInput } from '../game/summation.ts';
import { OpeningScene } from '../game/OpeningScene.tsx';
import { campaignRound } from '../engine/campaign.ts';
import { openingScript } from '../game/opening.ts';
import { emptyProgress, gameDone, mentions, reduce, sceneUnlocked, unlockedClueIds, visibleClues, type Progress } from '../game/state.ts';
import { CreakyPreview } from './CreakyPreview.tsx';
import { DogFightStates } from './DogFightStates.tsx';
import { HousekeeperHourPreview } from './HousekeeperHourPreview.tsx';
import { MotivesPreview } from './MotivesPreview.tsx';
import { PortraitGallery } from './PortraitGallery.tsx';
import { ScentPreview } from './ScentPreview.tsx';
import { ScentTutorialPreview } from './ScentTutorialPreview.tsx';
import { StickerTin } from '../shelf/StickerTin.tsx';
import { campaignOpening, campaignAnswer, campaignCaught, campaignChapterTwo, campaignEarlier, campaignEscaped, campaignLater, campaignPlan, campaignQuestion, campaignStart, campaignTalk, finishedRuns } from './scenarios.ts';
import { GuestBook } from '../shelf/GuestBook.tsx';
import { emptyHistory } from '../game/history.ts';
import { roundCase } from '../game/campaignSave.ts';
import { OpenBook } from '../shelf/OpenBook.tsx';
import { NightReplay } from '../shelf/NightReplay.tsx';
import { shelfCite } from '../shelf/answer.ts';
import { peekLine } from '../shelf/notebook.ts';
import { PuzzleLabel } from '../shelf/PuzzleLabel.tsx';
import { labelAngle } from '../shelf/labels.ts';
import type { Difficulty, GameKind } from '../engine/types.ts';
import { DevList } from './DevList.tsx';
import { PREVIEWS } from './previews.ts';

const noop = () => {};

// Sample lines come from the content, never from names written here.
const victim = content.suspects[0].id;
const killer = content.suspects[1].id;
const guests = content.suspects.map((s) => s.id);
const weapon = content.items[0].id;

/** The campaign round both casebook previews show: built once, with at most two puzzles to play. */
let sample: Case | undefined;
function sampleRound(): Case {
  if (sample) return sample;
  const base = generateCase(content, 1, 'medium');
  const games = base.games.filter((g) => !isSceneGame(g)).length;
  sample = {
    ...base,
    explore: true,
    campaign: { round: 0, rounds: 3, budget: games >= 2 ? 2 : 1, last: false, victims: [] },
  };
  return sample;
}

/** Progress with the first `budget` puzzles won, so the clock reads midnight. */
function finishedProgress(c: Case): Progress {
  const p = emptyProgress();
  const budget = c.campaign?.budget ?? 1;
  const games = c.games.filter((g) => !isSceneGame(g)).slice(0, budget);
  for (const g of games) p.games[g.kind] = { status: 'won', data: null };
  return p;
}

/** A round-1 campaign case whose opening has a cat sheet (free evidence), the first such code from a short list. */
let openingSample: Case | undefined;
function openingCase(): Case {
  if (openingSample) return openingSample;
  let found: Case | undefined;
  for (const code of ['ABCDE', 'K7QF2', 'ZZZZZ', 'M3N4P', 'Q9R8S', 'T2U3V', 'W5X6Y', 'B7C8D']) {
    const c = campaignRound(content, { mode: 'campaign', code, difficulty: 'medium' }, []);
    found ??= c;
    if (openingScript(c).catClues.length > 0) {
      found = c;
      break;
    }
  }
  openingSample = { ...found!, explore: true };
  return openingSample;
}

/** The opening's progress with the first `n` guests (and the cat, when asked) spoken to. */
function openingProgress(c: Case, n: number, cat = false): Progress {
  let p: Progress = { ...emptyProgress(), opening: { talked: [] } };
  for (const g of c.suspects.slice(0, n)) p = reduce(c, p, { type: 'opening-talk', guest: g });
  return cat ? reduce(c, p, { type: 'opening-cat' }) : p;
}

function OpeningPreview({ kind }: { kind: 'start' | 'midway' | 'cat' | 'skip' }) {
  const c = openingCase();
  const n = c.suspects.length;
  const progress = openingProgress(c, kind === 'start' ? 0 : kind === 'cat' ? n : kind === 'skip' ? 2 : 3);
  return (
    <OpeningScene
      c={c}
      progress={progress}
      dispatch={noop}
      onHome={noop}
      initial={kind === 'midway' ? { person: c.suspects[2] } : kind === 'cat' ? { person: 'cat' } : kind === 'skip' ? { skip: 'summary' } : undefined}
    />
  );
}

function NextMurderPreview() {
  return (
    <NextMurderScene heading={`${suspectName(victim, guests)} wasn't the killer`} nextTime={ROUND_TIMES[1].toLowerCase()} onContinue={noop}>
      Later that night, {midSentence(suspectName(victim, guests))} is found dead. The killer is still among the guests, and you have 2
      accusations left.
    </NextMurderScene>
  );
}

function EscapedPreview() {
  return (
    <Dialog placement="center" labelId="escaped-title" onClose={noop}>
      <h2 id="escaped-title">The killer got away</h2>
      <p className="dialog-text">
        {suspectName(victim, guests)} wasn't the killer either. By dawn, {midSentence(suspectName(killer, guests))} was gone, with the {itemName(weapon)}.
      </p>
      <div className="dialog-actions single">
        <button data-autofocus className="primary" onClick={noop}>
          See the case
        </button>
      </div>
    </Dialog>
  );
}

/** A middle step of a full replay on a built case, with every clue found: the first from step 3 on that cites one. */
function SummationPreview({ skip }: { skip: boolean }) {
  // A campaign round has seven guests.
  const c = openingCase();
  const step = useMemo(() => {
    const found = c.clues.map((cl) => cl.id);
    const steps = fullSteps(roundInput(c, found));
    return steps.slice(2).find((s) => s.clueText) ?? steps[2];
  }, [c]);
  return <div className="casebook"><main><Summation c={c} step={step} last={false} onNext={noop} onSkip={noop} initialSkip={skip} /></main></div>;
}

function GuessNowPreview() {
  return (
    <Dialog placement="center" labelId="guess-title" onClose={noop}>
      <h2 id="guess-title">Guess now?</h2>
      <p className="dialog-text">Your clues still point at 3 people. Guess now?</p>
      <div className="dialog-actions">
        <button data-autofocus className="secondary" onClick={noop}>
          Not yet
        </button>
        <button className="primary" onClick={noop}>
          Guess now
        </button>
      </div>
    </Dialog>
  );
}

function TimeCardPreview() {
  const c = sampleRound();
  const p = emptyProgress();
  // The card after the first of two puzzles: "10:30", one game left.
  const second = { ...c, campaign: { ...c.campaign!, budget: 2 } };
  const one = second.games.filter((g) => !isSceneGame(g))[0];
  if (one) p.games[one.kind] = { status: 'won', data: null };
  const left = gamesLeft(second, p);
  return (
    <Dialog placement="center" labelId="time-title" onClose={noop}>
      <div className="time-card held">
        <h2 id="time-title">{clockTime(second, p)}</h2>
        <p>{left ? `${left} game${left === 1 ? '' : 's'} left` : "Time's up"}</p>
      </div>
    </Dialog>
  );
}

function CasebookPreview({ midnight }: { midnight: boolean }) {
  const c = sampleRound();
  const budget = c.campaign?.budget ?? 1;
  const progress = midnight ? finishedProgress(c) : emptyProgress();
  return (
    <Casebook
      c={c}
      progress={progress}
      onProgress={noop}
      onHome={noop}
      onNewCase={noop}
      title={ROUND_TIMES[midnight ? 1 : 0]}
      gate={{ budget, left: midnight ? 0 : budget, picked: [], onPick: noop }}
      startTab="map"
    />
  );
}

/** The "You" sheet over the sample round, after one puzzle, with one pick left. */
function YouSheetPreview() {
  const c = sampleRound();
  const p = emptyProgress();
  const one = c.games.filter((g) => !isSceneGame(g))[0];
  if (one) p.games[one.kind] = { status: 'won', data: null };
  return <YouSheet c={c} progress={p} picksLeft={Math.max(0, (c.campaign?.budget ?? 1) - 1)} onClose={noop} />;
}

/** Every layout in all 8 orientations (turned and mirrored), each drawn by the real map with nobody placed. */
function HousesPreview() {
  const base = generateCase(content, 1, 'medium');
  return (
    <main className="panel">
      {otherHouses.map((layout) => (
        <section key={layout.id} aria-label={layout.name}>
          <h2 style={{ color: '#f4f0e4' }}>{layout.name}</h2>
          {variantsOf(layout).map((h) => {
            const c: Case = { ...base, suspects: [], items: [], rooms: h.rooms.map((r) => r.id), sceneRoom: h.rooms[0].id };
            return (
              <div key={h.id} data-testid={`house-${h.id}`}>
                <h3 style={{ color: '#d8ccb0' }}>{h.id}</h3>
                <MapPanel c={c} progress={emptyProgress()} dispatch={noop} onAccused={noop} house={h} />
              </div>
            );
          })}
        </section>
      ))}
    </main>
  );
}

/** The case board on a thin Play case: the real puzzle, padded with Noticed groups (a room and Unknown), moves not saved. */
function CaseBoardPreview() {
  const c = useMemo(() => caseFor(content, { mode: 'play', code: 'BKVNS', games: ['wordsearch', 'cats', 'sudoku', 'interrogation', 'board', 'tarot'] } as never), []);
  const spec = c.games.find((g) => g.kind === 'board')!;
  const level = boardLevel(c.levels);
  const board = useMemo(() => boardPuzzle({ ...content, house: houseOf(c) }, c, spec, level), [c, spec, level]);
  const [save, setSave] = useState(boardInitial);
  if (!board) return <main className="panel"><p>No board for this case.</p></main>;
  return (
    <main className="panel">
      <CaseBoard board={board} level={level} c={c} save={save} onChange={setSave} finished={false} helper={cats[0]} />
    </main>
  );
}

/** The Nosing around board on each other house at medium, at the start of a game (no cat walk, no questions). */
function NosingHousesPreview() {
  return (
    <main className="panel">
      {otherHouses.map((h) => {
        const puzzle = buildNosing({ house: h, seed: `dev-${h.id}`, level: 'medium', sceneRoom: h.rooms[0].id, clues: ['c1', 'c2', 'c3', 'c4', 'c5'], ladders: nosingLadders, snakes: nosingSnakes });
        return (
          <section key={h.id} aria-label={h.name} data-testid={`nosing-${h.id}`} className="nosing">
            <h2 style={{ color: '#f4f0e4' }}>{h.name}</h2>
            <NosingBoardView puzzle={puzzle} view={nosingView(puzzle, nosingInitial())} catAt={0} />
          </section>
        );
      })}
    </main>
  );
}

/** The cat's circular counter on the hint chrome (a button per cat, an open note) and the questioning chair's portrait. */
function HintsPreview() {
  const chair = 'butler';
  return (
    <main className="panel">
      <section aria-label="Hint buttons" style={{ display: 'grid', gap: '0.6rem', justifyItems: 'start' }}>
        {cats.map((cat) => (
          <HintButton key={cat} helper={cat} onAsk={noop} />
        ))}
      </section>
      <section aria-label="Hint note">
        <HintNote helper={cats[0]} text={`${cats[0]} pads across your casebook and sits on a mark that isn't right.`} onClose={noop} />
      </section>
      <div className={chairStyles.interrogation}>
        <section className={`${chairStyles.chair} card`} aria-label="Questioning chair">
          <span className={`counter static${faceClass(chair)}`} style={{ '--counter': suspectColour(chair) } as CSSProperties} aria-hidden="true">
            <SuspectCounterFace id={chair} guests={[chair]} />
          </span>
          <div>
            <h2>{suspectName(chair, [chair])} is in the chair</h2>
            <p className="muted">3 questions left.</p>
          </div>
        </section>
      </div>
    </main>
  );
}

/**
 * The #shelf puzzle book open on Case, ribbons dropped. Its styles live under body.shelf, so borrow
 * that class, in a layout effect so it is on before the book's own effect places the ribbons.
 */
/** A sample case with its first game finished, so the shelf pages show a list without her save. */
function useShelfSample(page?: 'unplayed' | 'folded' | 'won' | 'revealed') {
  return useMemo(() => {
    // A Play case, like her saved Quick case: every game carries clues.
    const { ref, c } = newPlayCase(content, () => 0.5);
    const progress = emptyProgress();
    progress.games[c.games[0].kind] = { status: page === 'revealed' ? 'revealed' : 'won' };
    // 'folded': the open game already has a saved record, so its half-heard note opens folded.
    if (page === 'folded') progress.games[c.games[1].kind] = { status: 'playing' };
    // A puzzle page opens on the second game (still to play) or on the finished first one.
    const open = page === undefined ? undefined : page === 'unplayed' || page === 'folded' ? c.games[1].kind : c.games[0].kind;
    return { c, progress, ref: caseCode(ref), seen: true, open };
  }, [page]);
}

function ShelfFindACluePreview() {
  useLayoutEffect(() => {
    document.body.classList.add('shelf');
    return () => document.body.classList.remove('shelf');
  }, []);
  // A hard Quick start case, the one kind with a finale: one game won, one won with 2 hints, one solved by
  // the cat, the rest open and the finale locked.
  const sample = useMemo(() => {
    const { ref, c } = newQuickCase(content, 'hard', 'normal', 'classic', () => 0.5);
    const progress = emptyProgress();
    // The hinted win is a game with clues of its own; the plain win is a word game (the case's scene clue is
    // shared, so it reads "No new clues"). The cat's other game stays open so the finale stays locked.
    const words = c.games.filter((g) => g.kind !== 'finale' && g.clues.length === 0);
    const clued = c.games.filter((g) => g.kind !== 'finale' && g.clues.length > 0);
    progress.games[clued[0].kind] = { status: 'won', data: clued[0].kind === 'board' ? { hintCount: 2 } : { hints: 2 } };
    progress.games[words[0].kind] = { status: 'revealed' };
    progress.games[words[1].kind] = { status: 'won' };
    return { c, progress, ref: caseCode(ref), seen: true };
  }, []);
  return (
    <OpenBook
      title={caseTitle({ mode: 'quick', code: 'K7QF2', difficulty: 'medium', length: 'normal' })}
      tone="quick"
      from={{ left: 0, top: 0, width: 360, height: 780 }}
      onBack={noop}
      startOpen
      sample={sample}
    />
  );
}

/** The Find a clue page with a game's puzzle page already open over the book. */
function ShelfPuzzlePreview({ page }: { page: 'unplayed' | 'folded' | 'won' | 'revealed' }) {
  useLayoutEffect(() => {
    document.body.classList.add('shelf');
    return () => document.body.classList.remove('shelf');
  }, []);
  const sample = useShelfSample(page);
  return <OpenBook title={caseTitle({ mode: 'quick', code: 'K7QF2', difficulty: 'medium', length: 'normal' })} tone="quick" from={{ left: 0, top: 0, width: 360, height: 780 }} onBack={noop} sample={sample} />;
}

/** Every #shelf puzzle label on the felt: each game at each level, then the sticker states and the finale. */
/** The #shelf sticker tin open with four stickers lifted (a fixed code; nothing is read or saved). */
function ShelfTinPreview() {
  useLayoutEffect(() => {
    document.body.classList.add('shelf');
    return () => document.body.classList.remove('shelf');
  }, []);
  return <StickerTin unsolved={null} onBack={noop} onStick={noop} sample={{ code: 'K7QF2', lifted: ['wordle', 'crossword', 'sudoku', 'interrogation'] }} />;
}

/** The #shelf guest book: a sample history (two solved cases, a caught and an escaped campaign), or an empty book. Nothing is read or saved. */
function ShelfGuestBookPreview({ empty }: { empty?: boolean }) {
  useLayoutEffect(() => {
    document.body.classList.add('shelf');
    return () => document.body.classList.remove('shelf');
  }, []);
  const history = useMemo(() => (empty ? emptyHistory() : finishedRuns(true).history), [empty]);
  return <GuestBook sample={history} />;
}

function ShelfLabelsPreview() {
  useLayoutEffect(() => {
    document.body.classList.add('shelf');
    return () => document.body.classList.remove('shelf');
  }, []);
  const games: GameKind[] = ['wordle', 'crossword', 'wordsearch', 'cats', 'sudoku', 'board', 'interrogation', 'tarot', 'nosing'];
  const levels: (Difficulty | undefined)[] = ['easy', 'medium', 'hard'];
  const ref = 'K7QF2';
  const angle = (key: string) => labelAngle(ref, key);
  const cell = (note: string, label: ReactNode) => (
    <li style={{ display: 'flex', flexDirection: 'column', gap: 20, alignItems: 'flex-start', padding: '6px 14px 10px' }}>
      <span style={{ fontSize: 12, color: '#eadfc4' }}>{note}</span>
      {label}
    </li>
  );
  const heading = (text: string) => <h2 style={{ margin: '14px 14px 0', fontFamily: 'Georgia, serif', fontSize: 16 }}>{text}</h2>;
  return (
    <main style={{ boxSizing: 'border-box', width: '100%', maxWidth: 360, minHeight: '100vh', margin: 0, padding: '18px 0 24px', overflowX: 'hidden', background: '#3a7058', color: '#f6eedb', fontFamily: 'system-ui, sans-serif' }}>
      <h1 style={{ margin: '0 14px', fontFamily: 'Georgia, serif', fontSize: 22 }}>Puzzle labels</h1>
      {heading('Every game, at each level')}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
        {games.map((g) => (
          <li key={g} style={{ display: 'flex', flexWrap: 'wrap', gap: 4, padding: '8px 0 4px 14px' }}>
            {levels.map((l) => (
              <PuzzleLabel key={l} game={g} level={l} angle={angle(g + l)} />
            ))}
          </li>
        ))}
      </ul>
      {heading('No level, and a page folio')}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap' }}>
        {cell('No level', <PuzzleLabel game="cats" angle={angle('nolevel')} />)}
        {cell('Page folio', <PuzzleLabel game="wordle" level="easy" page={14} angle={angle('ring')} />)}
      </ul>
      {heading('Finished and lifted')}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap' }}>
        {cell('Won', <PuzzleLabel game="crossword" level="medium" page={24} sticker="won" angle={angle('won')} />)}
        {cell('Won, 2 hints', <PuzzleLabel game="sudoku" level="hard" page={31} sticker="won" hints={2} angle={angle('hints')} />)}
        {cell('Solved by the cat', <PuzzleLabel game="cats" level="medium" page={38} sticker="revealed" angle={angle('revealed')} />)}
        {cell('Lifted (tin)', <PuzzleLabel game="tarot" level="easy" lifted angle={angle('lifted')} />)}
      </ul>
      {heading('Final puzzle')}
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexWrap: 'wrap' }}>
        {cell('Locked', <PuzzleLabel game="finale" page={60} locked angle={angle('final')} />)}
        {cell('Open', <PuzzleLabel game="finale" level="hard" page={60} angle={angle('final')} />)}
      </ul>
    </main>
  );
}

/** The New case book over a case built from a fixed seed: the opening not yet seen, nothing saved. */
function ShelfNewCasePreview() {
  useLayoutEffect(() => {
    document.body.classList.add('shelf');
    return () => document.body.classList.remove('shelf');
  }, []);
  // The real book swaps "New case" for the built case's title; a sample has no save, so title it here.
  const [{ title, fresh }] = useState(() => {
    const { ref, c } = newPlayCase(content, () => 0.5);
    return { title: caseTitle(ref), fresh: { c, progress: emptyProgress(), ref: caseCode(ref), seen: false } };
  });
  return <OpenBook title={title} tone="fresh" from={{ left: 0, top: 0, width: 360, height: 780 }} onBack={noop} sample={fresh} />;
}

function ShelfRibbonsPreview() {
  useLayoutEffect(() => {
    document.body.classList.add('shelf');
    return () => document.body.classList.remove('shelf');
  }, []);
  const sample = useShelfSample();
  return <OpenBook title={caseTitle({ mode: 'quick', code: 'K7QF2', difficulty: 'medium', length: 'normal' })} tone="quick" from={{ left: 0, top: 0, width: 360, height: 780 }} onBack={noop} startOpen sample={sample} />;
}

/** The #shelf campaign book on Room, over a sample campaign (nothing is read or saved): chapter one, or chapter two in midnight green. */
function ShelfCampaignPreview({ title, opening, openingTalk, night, talk, plan, answer, question, later, caught, escaped, earlier }: { title?: boolean; opening?: boolean; openingTalk?: boolean; night?: boolean; talk?: boolean; plan?: boolean; answer?: boolean; question?: boolean; later?: boolean; caught?: boolean; escaped?: boolean; earlier?: boolean }) {
  useLayoutEffect(() => {
    document.body.classList.add('shelf');
    return () => document.body.classList.remove('shelf');
  }, []);
  const campaignSample = useMemo(() => {
    if (opening) return campaignOpening();
    if (openingTalk) return campaignOpening(true);
    if (caught) return campaignCaught();
    if (escaped) return campaignEscaped();
    if (earlier) return campaignEarlier();
    if (night) return campaignChapterTwo();
    if (later) return campaignLater();
    if (answer) return campaignAnswer();
    if (question) return campaignQuestion();
    if (talk) return campaignTalk();
    if (plan) return campaignPlan();
    const save = campaignStart();
    return { save, cases: [roundCase(content, save, 0)] };
  }, [opening, openingTalk, night, talk, plan, answer, question, later, caught, escaped, earlier]);
  // The title page needs no campaign: the New campaign book, open on its title page.
  if (title) return <OpenBook title="New campaign" tone="quick" from={{ left: 0, top: 0, width: 360, height: 780 }} onBack={noop} startOpen campaign newCampaign />;
  return <OpenBook title={night || later || caught || earlier ? 'Chapter two: Midnight' : escaped ? 'Chapter three: 3am' : 'Chapter one: 9pm'} tone="quick" from={{ left: 0, top: 0, width: 360, height: 780 }} onBack={noop} startOpen campaign campaignSample={campaignSample} />;
}

/**
 * The #shelf notebook over the sample case: a few games won (so there are clues), one guest placed, one
 * cross. `view` picks how it starts: peeking on Case, open on Grid, or open on a guest's page.
 */
function ShelfNotebookPreview({ view }: { view: 'peek' | 'grid' | 'grid-clues' | 'grid-house' | 'subject' }) {
  useLayoutEffect(() => {
    document.body.classList.add('shelf');
    return () => document.body.classList.remove('shelf');
  }, []);
  const sample = useMemo(() => {
    const { ref, c } = newPlayCase(content, () => 0.5);
    let progress = emptyProgress();
    for (const g of c.games.slice(0, 3)) progress = reduce(c, progress, { type: 'game-finish', kind: g.kind, status: 'won', data: null });
    progress = reduce(c, progress, { type: 'place', suspect: c.suspects[0], room: c.rooms[0] });
    progress = reduce(c, progress, { type: 'cycle', kind: 'suspect-room', row: c.suspects[1], col: c.rooms[1] });
    const found = visibleClues(c, progress);
    // The guest with the most clues about them, so the subject page has some.
    const count = (id: string) => found.filter((cl) => mentions(cl, { kind: 'suspect', id })).length;
    const guest = [...c.suspects].sort((a, b) => count(b) - count(a))[0];
    // She has given this guest a weapon, so the page shows "Accuse the ... with the ...".
    const cell = { kind: 'suspect-item' as const, row: guest, col: c.items[0] };
    progress = reduce(c, reduce(c, progress, { type: 'cycle', ...cell }), { type: 'cycle', ...cell });
    const notebook = {
      peek: {},
      grid: { open: true, tab: 'grid' as const },
      'grid-clues': { open: true, tab: 'grid' as const, sheet: 'clues' as const },
      'grid-house': { open: true, tab: 'grid' as const, sheet: 'house' as const },
      subject: { open: true, tab: 'guests' as const, subject: { kind: 'suspect' as const, id: guest } },
    }[view];
    return { c, progress, ref: caseCode(ref), seen: true, notebook };
  }, [view]);
  return <OpenBook title={caseTitle({ mode: 'quick', code: 'K7QF2', difficulty: 'medium', length: 'normal' })} tone="quick" from={{ left: 0, top: 0, width: 360, height: 780 }} onBack={noop} startOpen sample={sample} />;
}

/**
 * The #shelf notebook open on Jigsaw over a Jigsaw-finish Quick sample: two games won, the end board built
 * the way EndBoardPanel builds it, and three stickers already pressed in at their true places.
 */
function ShelfJigsawPreview() {
  useLayoutEffect(() => {
    document.body.classList.add('shelf');
    return () => document.body.classList.remove('shelf');
  }, []);
  const sample = useMemo(() => {
    const { ref, c } = newQuickCase(content, 'medium', 'normal', 'classic', () => 0.5);
    let progress = emptyProgress();
    for (const g of c.games.slice(0, 2)) progress = reduce(c, progress, { type: 'game-finish', kind: g.kind, status: 'won', data: null });
    // The same key and board EndBoardPanel makes, so its saved moves line up with this one.
    const unlocked = unlockedClueIds(c, progress);
    const scene = sceneUnlocked(c, progress);
    const left = c.games.filter((g) => (c.sceneGiven || !g.unlocksScene) && !gameDone(progress, g.kind)).length;
    const key = `${[...unlocked].sort().join(',')}|${scene ? 'scene' : ''}|${left}`;
    const board = endBoard(content, c, unlocked, scene, left);
    if (board) {
      const save = boardInitial();
      for (const pid of trayIds(makeRules(board, c.levels.logic, false, c.guests), save).slice(0, 3)) save.placed[pid] = truthPlacement(board, pid);
      progress = reduce(c, progress, { type: 'end-board', key, save });
    }
    return { c, progress, ref: caseCode(ref), seen: true, endBoard: true, notebook: { open: true, tab: 'jigsaw' as const } };
  }, []);
  return <OpenBook title={caseTitle({ mode: 'quick', code: 'K7QF2', difficulty: 'medium', length: 'normal' })} tone="quick" from={{ left: 0, top: 0, width: 360, height: 780 }} onBack={noop} startOpen sample={sample} />;
}

/** The #shelf book turned to Answer on a sample case: one wrong try crossed out, or solved after it. */
function ShelfAnswerPreview({ solved }: { solved: boolean }) {
  useLayoutEffect(() => {
    document.body.classList.add('shelf');
    return () => document.body.classList.remove('shelf');
  }, []);
  const sample = useMemo(() => {
    const { ref, c } = newPlayCase(content, () => 0.5);
    let progress = emptyProgress();
    const wrong = c.suspects.find((s) => s !== c.murderer)!;
    progress = reduce(c, progress, { type: 'accuse', suspect: wrong, item: c.weapon });
    if (solved) progress = reduce(c, progress, { type: 'accuse', suspect: c.murderer, item: c.weapon });
    return { c, progress, ref: caseCode(ref), seen: true, section: 2 };
  }, [solved]);
  return <OpenBook title={caseTitle({ mode: 'quick', code: 'K7QF2', difficulty: 'medium', length: 'normal' })} tone="quick" from={{ left: 0, top: 0, width: 360, height: 780 }} onBack={noop} startOpen sample={sample} />;
}

/**
 * The #shelf book turned to Map on a sample case: a few guests and a weapon placed, the notebook peeking, or
 * (subject) a placed guest ringed on the map with the notebook at half height on their page.
 */
function ShelfMapPreview({ subject }: { subject: boolean }) {
  useLayoutEffect(() => {
    document.body.classList.add('shelf');
    return () => document.body.classList.remove('shelf');
  }, []);
  const sample = useMemo(() => {
    const { ref, c } = newPlayCase(content, () => 0.5);
    let progress = emptyProgress();
    for (const g of c.games.slice(0, 3)) progress = reduce(c, progress, { type: 'game-finish', kind: g.kind, status: 'won', data: null });
    c.suspects.slice(0, 3).forEach((s, i) => {
      progress = reduce(c, progress, { type: 'place', suspect: s, room: c.rooms[i % c.rooms.length] });
    });
    progress = reduce(c, progress, { type: 'place-item', item: c.items[0], room: c.rooms[1] });
    const cell = { kind: 'suspect-item' as const, row: c.suspects[1], col: c.items[1] };
    progress = reduce(c, reduce(c, progress, { type: 'cycle', ...cell }), { type: 'cycle', ...cell });
    const notebook = subject ? { half: true, tab: 'guests' as const, subject: { kind: 'suspect' as const, id: c.suspects[1] } } : undefined;
    return { c, progress, ref: caseCode(ref), seen: true, section: 1, notebook };
  }, [subject]);
  return <OpenBook title={caseTitle({ mode: 'quick', code: 'K7QF2', difficulty: 'medium', length: 'normal' })} tone="quick" from={{ left: 0, top: 0, width: 360, height: 780 }} onBack={noop} startOpen sample={sample} />;
}

/** The #shelf ending at "3 of N" on a sample case, a step that cites a clue she found ("Your clue"). */
function ShelfNightPreview() {
  useLayoutEffect(() => {
    document.body.classList.add('shelf');
    return () => document.body.classList.remove('shelf');
  }, []);
  const { c, progress, at } = useMemo(() => {
    const { c } = newPlayCase(content, () => 0.5);
    let progress = emptyProgress();
    for (const g of c.games.slice(0, 3)) progress = reduce(c, progress, { type: 'game-finish', kind: g.kind, status: 'won', data: null });
    const steps = fullSteps(roundInput(c, unlockedClueIds(c, progress)));
    const found = steps.findIndex((s, i) => i >= 2 && shelfCite(c, progress, s).startsWith('Your clue'));
    return { c, progress, at: found >= 0 ? found : 2 };
  }, []);
  return <NightReplay c={c} progress={progress} onClose={noop} startAt={at} />;
}

/** The notebook strip playing its clue-slip moment on load (three new clues), with a way to play it again. */
function ShelfClueSlipPreview() {
  useLayoutEffect(() => {
    document.body.classList.add('shelf');
    return () => document.body.classList.remove('shelf');
  }, []);
  const [play, setPlay] = useState(0);
  const sample = useMemo(() => {
    const { ref, c } = newPlayCase(content, () => 0.5);
    let progress = emptyProgress();
    const before = peekLine(c, progress);
    for (const g of c.games.slice(0, 3)) progress = reduce(c, progress, { type: 'game-finish', kind: g.kind, status: 'won', data: null });
    return { c, progress, ref: caseCode(ref), seen: true, slips: { n: 3, line: before } };
  }, []);
  return (
    <>
      <OpenBook key={play} title={caseTitle({ mode: 'quick', code: 'K7QF2', difficulty: 'medium', length: 'normal' })} tone="quick" from={{ left: 0, top: 0, width: 360, height: 780 }} onBack={noop} startOpen sample={sample} />
      <button type="button" onClick={() => setPlay((n) => n + 1)} style={{ position: 'fixed', top: 64, right: 8, zIndex: 50, minHeight: 44, minWidth: 44, padding: '0 12px', font: 'inherit' }}>
        Play again
      </button>
    </>
  );
}

const SCREENS: Record<string, () => ReactNode> = {
  'shelf-night': () => <ShelfNightPreview />,
  'shelf-clue-slip': () => <ShelfClueSlipPreview />,
  'shelf-map': () => <ShelfMapPreview subject={false} />,
  'shelf-map-subject': () => <ShelfMapPreview subject />,
  'shelf-answer': () => <ShelfAnswerPreview solved={false} />,
  'shelf-answer-solved': () => <ShelfAnswerPreview solved />,
  hints: () => <HintsPreview />,
  houses: () => <HousesPreview />,
  'nosing-houses': () => <NosingHousesPreview />,
  'case-board': () => <CaseBoardPreview />,
  'next-murder': () => <NextMurderPreview />,
  opening: () => <OpeningPreview kind="start" />,
  'opening-midway': () => <OpeningPreview kind="midway" />,
  'opening-cat': () => <OpeningPreview kind="cat" />,
  'opening-skip': () => <OpeningPreview kind="skip" />,
  summation: () => <SummationPreview skip={false} />,
  'summation-skip': () => <SummationPreview skip />,
  escaped: () => <EscapedPreview />,
  'guess-now': () => <GuessNowPreview />,
  'time-card': () => <TimeCardPreview />,
  explore: () => <CasebookPreview midnight={false} />,
  midnight: () => <CasebookPreview midnight />,
  'you-sheet': () => <YouSheetPreview />,
  motives: () => <MotivesPreview />,
  'shelf-ribbons': () => <ShelfRibbonsPreview />,
  'shelf-campaign': () => <ShelfCampaignPreview />,
  'shelf-campaign-title': () => <ShelfCampaignPreview title />,
  'shelf-campaign-opening': () => <ShelfCampaignPreview opening />,
  'shelf-campaign-opening-talk': () => <ShelfCampaignPreview openingTalk />,
  'shelf-campaign-midnight': () => <ShelfCampaignPreview night />,
  'shelf-campaign-talk': () => <ShelfCampaignPreview talk />,
  'shelf-campaign-plan': () => <ShelfCampaignPreview plan />,
  'shelf-campaign-answer': () => <ShelfCampaignPreview answer />,
  'shelf-campaign-question': () => <ShelfCampaignPreview question />,
  'shelf-campaign-later': () => <ShelfCampaignPreview later />,
  'shelf-campaign-caught': () => <ShelfCampaignPreview caught />,
  'shelf-campaign-escaped': () => <ShelfCampaignPreview escaped />,
  'shelf-campaign-earlier': () => <ShelfCampaignPreview earlier />,
  'shelf-labels': () => <ShelfLabelsPreview />,
  'shelf-tin': () => <ShelfTinPreview />,
  'shelf-guest-book': () => <ShelfGuestBookPreview />,
  'shelf-guest-book-empty': () => <ShelfGuestBookPreview empty />,
  'shelf-new-case': () => <ShelfNewCasePreview />,
  'shelf-find-a-clue': () => <ShelfFindACluePreview />,
  'shelf-notebook': () => <ShelfNotebookPreview view="peek" />,
  'shelf-notebook-grid': () => <ShelfNotebookPreview view="grid" />,
  'shelf-notebook-grid-clues': () => <ShelfNotebookPreview view="grid-clues" />,
  'shelf-notebook-grid-house': () => <ShelfNotebookPreview view="grid-house" />,
  'shelf-notebook-subject': () => <ShelfNotebookPreview view="subject" />,
  'shelf-notebook-jigsaw': () => <ShelfJigsawPreview />,
  'shelf-puzzle': () => <ShelfPuzzlePreview page="unplayed" />,
  'shelf-puzzle-folded': () => <ShelfPuzzlePreview page="folded" />,
  'shelf-puzzle-won': () => <ShelfPuzzlePreview page="won" />,
  'shelf-puzzle-revealed': () => <ShelfPuzzlePreview page="revealed" />,
  portraits: () => <PortraitGallery />,
  creaky: () => <CreakyPreview />,
  dogfight: () => <DogFightStates />,
  housekeeper: () => <HousekeeperHourPreview />,
  scent: () => <ScentPreview />,
  'scent-tutorial': () => <ScentTutorialPreview />,
};

export function DevPreview({ id }: { id: string }) {
  const info = PREVIEWS.find((p) => p.id === id);
  const render = SCREENS[id];

  // A game screen keeps the baize page; the portrait gallery stays on the light dev page.
  useEffect(() => {
    document.body.classList.toggle('dev-game', info?.look === 'game');
  }, [info]);

  if (!info || !render) {
    return (
      <main className="inspector">
        <h1>No preview called "{id}"</h1>
        <DevList />
      </main>
    );
  }
  return (
    <>
      {/* The shelf book has its own back chevron; a second one would be an artefact of the preview. */}
      {id.startsWith('shelf') ? null : (
        <a className="dev-back" href="#dev" aria-label="Back to dev pages">
          ‹
        </a>
      )}
      {render()}
    </>
  );
}
