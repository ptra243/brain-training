// Follow the scent: the playable board. The rules and the hints are src/games/scent.ts, the cat's words
// are scentUi.ts and src/content/scent.ts; this draws the house and keeps what she is looking at.
// The save is only her moves (`ScentSave`); every move goes through `scentMove`.

import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { scentWords as defaultWords, type ScentWords } from '../../content/scent.ts';
import {
  rotMask,
  scentBeam,
  scentHint,
  scentLit,
  scentMove,
  scentReplay,
  scentView,
  scentWalk,
  trayLeft,
  type ScentHouse,
  type ScentMove,
  type ScentSave,
  type ScentState,
} from '../../games/scent.ts';
import { TUTORIAL_HOUSE, tutorialMode, tutorialPulse, tutorialStep } from '../../games/scentTutorial.ts';
import { Dialog } from '../Dialog.tsx';
import { loadScentTutorialSeen, saveScentTutorialSeen } from '../storage.ts';
import { HintButton, HintNote } from './Hints.tsx';
import styles from './ScentGame.module.css';
import {
  KEY_LINES,
  MIRROR_IN_DOG_MODE,
  MODE_LINES,
  NOTHING_TO_UNDO,
  NO_PROBLEM,
  CALL_BACK,
  SOLVED_LINE,
  START_LINES,
  START_RUN,
  TUTORIAL_LINES,
  UNDO_LINE,
  bellLine,
  counterLine,
  hintText,
  refusalText,
  runEnding,
  summaryFor,
  type ScentMode,
} from './scentUi.ts';
import type { GameProps } from './types.ts';

const DX = [0, 1, 0, -1];
const DY = [-1, 0, 1, 0];
const TINT = ['#e7d3c6', '#d6dfc6', '#ecdfbc', '#d3d9df'];
const STEP_MS = 330;
const PULSE_MS = 350;

const reduced = () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

interface Run {
  x: number;
  y: number;
  face: 1 | -1;
  running: boolean;
  /** Set once he has stopped. */
  win: boolean | null;
}

type Props = GameProps<ScentHouse, ScentSave> & {
  /** The room under each square (row-major, one per square): its colour and name for the key. Without it, made-up quarters. */
  rooms?: readonly { name: string; tint: string }[];
  words?: ScentWords;
  /** Open the first-time tutorial even if she has seen it, and never remember that she has (the dev preview). */
  tutorial?: boolean;
};

/** What the tutorial tells the board: the cat's line, the squares to pulse and the one mode that makes sense. */
interface Lesson {
  say: string;
  pulse: number[];
  mode: ScentMode;
}

type BoardProps = Props & { lesson?: Lesson; onHowTo?: () => void };

/** Follow the scent: the first time a lantern house opens (unfinished) she plays the tutorial house first. */
export function ScentGame(props: Props) {
  const { puzzle, data, finished, tutorial } = props;
  const [teaching, setTeaching] = useState(() => tutorial === true || (!!puzzle.lantern && !finished && !data.solved && !loadScentTutorialSeen()));
  if (teaching) {
    return (
      <ScentTutorial
        {...props}
        onClose={() => {
          if (!tutorial) saveScentTutorialSeen(true);
          setTeaching(false);
        }}
      />
    );
  }
  return <ScentBoard {...props} onHowTo={puzzle.lantern ? () => setTeaching(true) : undefined} />;
}

/** The tutorial house on the same board, with moves kept here only (never saved, never finishing the game). */
function ScentTutorial({ words, helper, onClose }: Props & { onClose: () => void }) {
  const [moves, setMoves] = useState<ScentSave>({ moves: [], hints: 0 });
  const state = scentReplay(TUTORIAL_HOUSE, moves.moves);
  const step = tutorialStep(TUTORIAL_HOUSE, state);
  const lesson: Lesson = { say: TUTORIAL_LINES[step], pulse: tutorialPulse(TUTORIAL_HOUSE, state), mode: tutorialMode(step) };
  return (
    <div className={styles.game} data-testid="scent-tutorial" data-step={step}>
      <ScentBoard puzzle={TUTORIAL_HOUSE} data={moves} finished={null} helper={helper} words={words} onChange={setMoves} onFinish={() => {}} lesson={lesson} />
      {step === 'done' ? (
        <button className={`${styles.btn} ${styles.go}`} onClick={onClose}>
          Now your house
        </button>
      ) : (
        <button className={styles.btn} onClick={onClose}>
          Skip
        </button>
      )}
    </div>
  );
}

function ScentBoard({ puzzle: house, data, finished, helper = 'The cat', onChange, onFinish, rooms, words = defaultWords, lesson, onHowTo }: BoardProps) {
  const N = house.size;
  const glowId = useId();
  const W = N * 100 + 48;
  const state: ScentState = scentView(house, data);
  const lit = scentLit(house, state);
  const walk = scentWalk(house, state);
  const hasLantern = !!house.lantern;

  const [pickedMode, setMode] = useState<ScentMode>('dog');
  const mode = lesson ? lesson.mode : pickedMode;
  const [say, setSay] = useState<string | null>(finished || lesson ? null : START_LINES[house.level]);
  const [note, setNote] = useState<string | null>(null);
  const [hintState, setHintState] = useState<{ key: string; step: number } | null>(null);
  const [hintCell, setHintCell] = useState<number | null>(null);
  const [pulse, setPulse] = useState<number[] | null>(null);
  const [anim, setAnim] = useState<{ cells: Set<number>; tick: number }>({ cells: new Set(), tick: 0 });
  const [run, setRun] = useState<Run | null>(null);
  const [confirming, setConfirming] = useState(false);
  const raf = useRef(0);
  const timer = useRef(0);
  useEffect(
    () => () => {
      cancelAnimationFrame(raf.current);
      clearTimeout(timer.current);
    },
    [],
  );

  const busy = pulse !== null || run?.running === true;
  const locked = !!finished || !!data.solved || busy;
  const darkUnlit = (i: number) => house.dark.includes(i) && !lit.has(i);
  const centre = (i: number) => ({ x: (i % N) * 100 + 50, y: Math.floor(i / N) * 100 + 50 });
  const tint = (i: number) => rooms?.[i]?.tint ?? TINT[(Math.floor(i / N) * 2 >= N ? 2 : 0) + ((i % N) * 2 >= N ? 1 : 0)];
  const key = rooms ? [...new Map(rooms.slice(0, N * N).map((r) => [r.name, r])).values()] : [];
  const neighbour = (i: number, d: number) => {
    const r = Math.floor(i / N) + DY[d];
    const c = (i % N) + DX[d];
    return r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c;
  };
  const mask = (i: number) => rotMask(house.cells[i].sol, state.rots[i]);
  const cellsOf = (m: ScentMove): number[] => (m.kind === 'turn' ? [m.cell] : m.kind === 'pull' ? house.bells[m.bell] : []);

  const save = (moves: ScentMove[], extra: Partial<ScentSave> = {}) => onChange({ ...data, ...extra, moves });
  const moved = (turned: number[]) => {
    setAnim((a) => ({ cells: new Set(turned), tick: a.tick + 1 }));
    setRun(null);
    setHintCell(null);
  };

  /** One move of hers: refused with a line, or saved. */
  const play = (move: ScentMove, line: string | null = null) => {
    const r = scentMove(house, state, move);
    if ('refused' in r) {
      const b = move.kind === 'turn' ? house.cells[move.cell].bell : -1;
      setSay(refusalText(r.refused, move.kind === 'mirror' ? 'lantern' : 'dog', b >= 0 ? (words.bells[b] ?? null) : null));
      return;
    }
    save([...data.moves, move]);
    moved(cellsOf(move));
    setSay(line);
  };

  const tap = (i: number) => {
    if (locked) return;
    if (mode === 'lantern' && hasLantern) return play({ kind: 'mirror', cell: i });
    if (state.mirrors[i]) return setSay(MIRROR_IN_DOG_MODE);
    play({ kind: 'turn', cell: i });
  };

  const pull = (b: number) => {
    if (locked) return;
    const cells = house.bells[b];
    const go = () => {
      setPulse(null);
      play({ kind: 'pull', bell: b }, bellLine(words.bells[b] ?? { name: 'a' }, cells.length));
    };
    if (reduced()) return go();
    setPulse(cells);
    timer.current = window.setTimeout(go, PULSE_MS);
  };

  const undo = () => {
    if (locked) return;
    if (!data.moves.length) return setSay(NOTHING_TO_UNDO);
    save(data.moves.slice(0, -1));
    moved([]);
    setSay(lesson ? null : UNDO_LINE);
  };

  const askHint = () => {
    if (locked) return;
    const h = scentHint(house, state, mode);
    if (!h) return setNote(NO_PROBLEM);
    const prev = hintState?.key === h.key ? hintState.step : 0;
    const step = Math.min(prev + 1, 3) as 1 | 2 | 3;
    const hints = (data.hints ?? 0) + 1;
    if (h.layer === 'lantern' && hasLantern) setMode('lantern');
    else setMode('dog');
    setNote(hintText(helper, h, step, words));
    if (step < 3) {
      setHintState({ key: h.key, step });
      setHintCell(h.cell);
      onChange({ ...data, hints });
      return;
    }
    setHintState(null);
    save([...data.moves, ...h.fix], { hints });
    moved(h.fix.flatMap(cellsOf));
    setSay(null);
  };

  const solve = () => {
    setConfirming(false);
    setHintCell(null);
    setNote(null);
    setSay(SOLVED_LINE);
    onFinish('revealed', { ...data, solved: true });
  };

  const runDog = () => {
    if (run) {
      cancelAnimationFrame(raf.current);
      setRun(null);
      setSay(CALL_BACK);
      return;
    }
    const w = walk;
    const pts = w.path.map(centre);
    const end = pts[pts.length - 1];
    const ending = () => {
      setRun({ x: end.x, y: end.y, face: 1, running: false, win: w.win });
      setSay(runEnding(house, w, words, !!data.solved));
      if (w.win && !finished) onFinish('won', data);
    };
    setHintCell(null);
    setNote(null);
    setSay(START_RUN);
    if (reduced() || pts.length < 2) return ending();
    let face: 1 | -1 = 1;
    const t0 = performance.now();
    const total = (pts.length - 1) * STEP_MS;
    const frame = (now: number) => {
      const t = Math.min(now - t0, total);
      const k = Math.min(Math.floor(t / STEP_MS), pts.length - 2);
      const f = (t - k * STEP_MS) / STEP_MS;
      const a = pts[k];
      const b = pts[k + 1];
      if (b.x !== a.x) face = b.x > a.x ? 1 : -1;
      setRun({ x: a.x + (b.x - a.x) * f, y: a.y + (b.y - a.y) * f, face, running: true, win: null });
      if (t < total) raf.current = requestAnimationFrame(frame);
      else ending();
    };
    setRun({ x: pts[0].x, y: pts[0].y, face: 1, running: true, win: null });
    raf.current = requestAnimationFrame(frame);
  };

  // ---- drawing
  const out: ReactNode[] = [];
  out.push(<rect key="frame" x={-24} y={-24} width={W} height={W} rx={12} fill="#4a2f1d" />);
  for (const c of house.cells.keys()) {
    const turn = house.cells[c].turns && !darkUnlit(c);
    out.push(<rect key={`f${c}`} x={(c % N) * 100} y={Math.floor(c / N) * 100} width={100} height={100} fill={turn ? '#fff0cc' : tint(c)} stroke="rgba(74,47,29,.25)" />);
  }
  for (const c of house.cells.keys()) {
    if (darkUnlit(c)) continue;
    const cell = house.cells[c];
    const { x, y } = centre(c);
    const m = mask(c);
    const arms: { x: number; y: number }[] = [];
    for (let d = 0; d < 4; d++) {
      if (!(m & (1 << d))) continue;
      const n = neighbour(c, d);
      const joined = n >= 0 && (mask(n) & (1 << ((d + 2) & 3))) !== 0;
      const len = joined ? 50.6 : 36;
      arms.push({ x: DX[d] * len, y: DY[d] * len });
    }
    const turning = anim.cells.has(c);
    out.push(
      <g key={turning ? `p${c}-${anim.tick}` : `p${c}`} transform={`translate(${x} ${y})`}>
        <g className={turning ? styles.turned : undefined}>
          {m !== 0 && (
            <>
              {arms.map((a, k) => (
                <line key={`o${k}`} x1={0} y1={0} x2={a.x} y2={a.y} stroke="#6b5640" strokeWidth={46} />
              ))}
              <circle r={23} fill="#6b5640" />
              {arms.map((a, k) => (
                <line key={`i${k}`} x1={0} y1={0} x2={a.x} y2={a.y} stroke="var(--card)" strokeWidth={30} />
              ))}
              <circle r={15} fill="var(--card)" />
            </>
          )}
          {cell.turns && <circle r={11} fill="none" stroke="var(--brass)" strokeWidth={3} strokeDasharray="5 4" />}
        </g>
      </g>,
    );
    if (cell.turns && cell.bell >= 0 && words.bells[cell.bell]) {
      const b = words.bells[cell.bell];
      const bx = (c % N) * 100 + 16;
      const by = Math.floor(c / N) * 100 + 16;
      out.push(
        b.sym === '▲' ? (
          <polygon key={`b${c}`} points={`${bx},${by - 9} ${bx + 9},${by + 7} ${bx - 9},${by + 7}`} fill={b.color} />
        ) : (
          <circle key={`b${c}`} cx={bx} cy={by} r={8} fill={b.color} />
        ),
      );
    }
    if (house.dark.includes(c)) {
      out.push(<rect key={`d${c}`} x={(c % N) * 100 + 4} y={Math.floor(c / N) * 100 + 4} width={92} height={92} fill="#ffd36a" opacity={0.16} stroke="#e8b84a" strokeDasharray="6 5" strokeWidth={2} />);
    }
  }
  // Items draw after the beam and mirrors, so a lit toy's glow and word are never hidden by them.
  const itemNodes: ReactNode[] = [];
  for (const c of house.cells.keys()) {
    const item = house.cells[c].item;
    if (!item) continue;
    const { x, y } = centre(c);
    const col = item.kind === 'food' ? 'var(--pencil)' : item.kind === 'toy' ? '#8a5a30' : '#6b5640';
    const list = item.kind === 'food' ? words.foods : item.kind === 'toy' ? words.toys : words.plains;
    if (item.kind === 'toy' && lit.has(c)) itemNodes.push(<circle key={`g${c}`} cx={x} cy={y} r={38} fill="#ffd36a" opacity={0.6} />);
    itemNodes.push(
      <text key={`i${c}`} x={x} y={y + 9} textAnchor="middle" className={styles.word} fontSize={25} fontWeight={700} fill={col} stroke="var(--card)" strokeWidth={5} paintOrder="stroke">
        {list[item.n]}
      </text>,
    );
  }
  for (const c of house.cells.keys()) {
    if (!darkUnlit(c)) continue;
    const { x, y } = centre(c);
    out.push(
      <g key={`s${c}`}>
        <rect x={x - 50} y={y - 50} width={100} height={100} fill="#2b2622" opacity={0.96} />
        <text x={x} y={y + 12} textAnchor="middle" className={styles.word} fontSize={30} fill="#7a6a58" opacity={0.7}>
          dark
        </text>
      </g>,
    );
  }
  const s = centre(house.start);
  const g = centre(house.goal);
  out.push(
    <g key="scene">
      <rect x={s.x - 41} y={s.y - 41} width={82} height={82} fill="none" stroke="var(--pencil)" strokeWidth={3} strokeDasharray="8 6" />
      <text x={s.x} y={s.y - 26} textAnchor="middle" className={styles.word} fontSize={18} fill="var(--pencil)">
        scene
      </text>
    </g>,
  );
  const found = run?.win === true || finished === 'won';
  if (found) out.push(<circle key="glow" cx={g.x} cy={g.y} r={44} fill="#ffd36a" opacity={0.6} />);
  out.push(
    <g key="goal">
      <circle cx={g.x} cy={g.y} r={26} fill="var(--brass)" stroke="var(--brass-deep)" strokeWidth={3} />
      <text x={g.x} y={g.y + 11} textAnchor="middle" className={styles.word} fontSize={34} fontWeight={700} fill="var(--ink)">
        ?
      </text>
    </g>,
  );

  const top: ReactNode[] = [];
  if (house.lantern) {
    const lm = mode === 'lantern';
    const op = lm ? 1 : 0.3;
    const beam = scentBeam(house, state);
    if (beam.length) {
      const f = beam[0];
      const fc = centre(f.cell);
      const pts = [[fc.x - DX[f.din] * 58, fc.y - DY[f.din] * 58]];
      for (const b of beam) {
        const c = centre(b.cell);
        pts.push([c.x, c.y]);
      }
      const l = beam[beam.length - 1];
      const lc = centre(l.cell);
      pts.push([lc.x + DX[l.dout] * 50, lc.y + DY[l.dout] * 50]);
      const ps = pts.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
      const line = { points: ps, fill: 'none', strokeLinejoin: 'round', strokeLinecap: 'round' } as const;
      top.push(
        <g key="beam">
          <polyline {...line} stroke="#ffd36a" strokeOpacity={0.35 * op} strokeWidth={22} />
          <polyline {...line} stroke="#ffb62e" strokeOpacity={op} strokeWidth={9} />
          <polyline {...line} stroke="#fff6c4" strokeOpacity={op} strokeWidth={3} />
        </g>,
      );
    }
    const ln = centre(house.lantern.cell);
    const d = house.lantern.dir;
    top.push(
      <g key="lantern" transform={`translate(${ln.x - DX[d] * 61} ${ln.y - DY[d] * 61}) rotate(${(d - 1) * 90}) scale(0.85)`}>
        <rect x={-10} y={-13} width={20} height={26} rx={4} fill="var(--brass)" stroke="var(--brass-deep)" strokeWidth={2} />
        <circle cx={3} cy={0} r={6} fill="#fff2b0" />
        <path d="M-10 -5h-5v10h5" fill="none" stroke="var(--brass-deep)" strokeWidth={2} />
      </g>,
    );
    if (lm && trayLeft(house, state) > 0) {
      for (const c of house.cells.keys()) {
        if (house.cells[c].role !== 'filler' || state.mirrors[c]) continue;
        const p = centre(c);
        // A dark halo under the dashes keeps the slot visible on dimmed and glowing squares alike.
        top.push(<circle key={`th${c}`} cx={p.x} cy={p.y} r={10} fill="none" stroke="#1b1410" strokeWidth={5} opacity={0.45} />);
        top.push(<circle key={`t${c}`} cx={p.x} cy={p.y} r={10} fill="none" stroke="var(--brass)" strokeWidth={2.5} strokeDasharray="3 4" />);
      }
    }
    for (const k of Object.keys(state.mirrors)) {
      const p = centre(+k);
      const a = state.mirrors[+k] === '/' ? [-30, 30, 30, -30] : [-30, -30, 30, 30];
      const stroke = (w: number, col: string) => <line x1={p.x + a[0]} y1={p.y + a[1]} x2={p.x + a[2]} y2={p.y + a[3]} stroke={col} strokeWidth={w} strokeLinecap="round" />;
      top.push(
        <g key={`m${k}`}>
          {stroke(13, '#8e6f27')}
          {stroke(8, '#e3c36a')}
          {stroke(2.5, '#fff3bd')}
        </g>,
      );
    }
  }

  // Walls between rooms: a thick line on each walled edge (drawn from the east and south sides only).
  if (house.walls) {
    house.walls.forEach((w, c) => {
      const x = (c % N) * 100;
      const y = Math.floor(c / N) * 100;
      if (w & 2) out.push(<line key={`we${c}`} data-testid="scent-wall" x1={x + 100} y1={y} x2={x + 100} y2={y + 100} stroke="#4a2f1d" strokeWidth={6} strokeLinecap="square" />);
      if (w & 4) out.push(<line key={`ws${c}`} data-testid="scent-wall" x1={x} y1={y + 100} x2={x + 100} y2={y + 100} stroke="#4a2f1d" strokeWidth={6} strokeLinecap="square" />);
    });
  }

  out.push(...itemNodes);

  if (!run?.running) {
    const path = walk.path;
    const last = walk.darkAt >= 0 ? walk.darkAt : path.length - 1;
    let side = 1;
    for (let k = 0; k < last; k++) {
      const a = centre(path[k]);
      const b = centre(path[k + 1]);
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const ang = (Math.atan2(dx, -dy) * 180) / Math.PI;
      const ts = walk.darkAt >= 0 && k === last - 1 ? [0.25] : [0.25, 0.75];
      for (const t of ts) {
        const px = a.x + dx * t + (-dy / 100) * 7 * side;
        const py = a.y + dy * t + (dx / 100) * 7 * side;
        side = -side;
        out.push(
          <g key={`w${k}-${t}`} transform={`translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${ang.toFixed(0)})`} fill="#8a5a30" opacity={0.8}>
            <ellipse rx={4.6} ry={4} />
            <circle cx={-4.4} cy={-5.2} r={2} />
            <circle cx={0} cy={-7.4} r={2} />
            <circle cx={4.4} cy={-5.2} r={2} />
          </g>,
        );
      }
    }
    if (walk.darkAt >= 0) {
      const a = centre(path[walk.darkAt - 1]);
      const b = centre(path[walk.darkAt]);
      out.push(
        <text key="q" x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 + 10} textAnchor="middle" className={styles.word} fontSize={32} fontWeight={700} fill="var(--pencil)" stroke="var(--card)" strokeWidth={4} paintOrder="stroke">
          ?
        </text>,
      );
    } else if (!run) {
      const e = path[path.length - 1];
      const p = centre(e);
      if (walk.win) out.push(<circle key="end" cx={p.x} cy={p.y} r={38} fill="none" stroke="#ffd36a" strokeWidth={5} opacity={0.9} />);
      else {
        out.push(<circle key="end" cx={p.x} cy={p.y} r={38} fill="none" stroke="var(--pencil)" strokeWidth={3} strokeDasharray="4 5" />);
        if (!house.cells[e].item) {
          out.push(
            <text key="stop" x={p.x} y={p.y + 34} textAnchor="middle" className={styles.word} fontSize={19} fill="var(--pencil)" stroke="var(--card)" strokeWidth={4} paintOrder="stroke">
              stops here
            </text>,
          );
        }
      }
    }
  }
  if (hasLantern) {
    // Lantern mode dims the house: everything drawn so far, except the beam's squares, goes down to about 58%,
    // dark unlit squares go near-black, and the beam's squares get a warm glow. Beam, lantern, mirrors and
    // tray slots (`top`) draw after this layer at full brightness. The layer fades with opacity.
    const dim: ReactNode[] = [];
    for (const c of house.cells.keys()) {
      const x = (c % N) * 100;
      const y = Math.floor(c / N) * 100;
      if (lit.has(c)) {
        dim.push(<rect key={`lg${c}`} x={x} y={y} width={100} height={100} fill={`url(#${glowId})`} />);
      } else {
        dim.push(<rect key={`dm${c}`} x={x} y={y} width={100} height={100} fill="#1b1410" opacity={0.42} />);
        if (darkUnlit(c)) {
          dim.push(<rect key={`dk${c}`} x={x} y={y} width={100} height={100} fill="#000" opacity={0.6} />);
          dim.push(
            <text key={`dt${c}`} x={x + 50} y={y + 62} textAnchor="middle" className={styles.word} fontSize={30} fill="#9a8a76" opacity={0.85}>
              dark
            </text>,
          );
        }
      }
    }
    out.push(
      <g key="dimmer" data-testid="scent-dim" className={styles.dim} pointerEvents="none" opacity={mode === 'lantern' ? 1 : 0}>
        <defs>
          <radialGradient id={glowId}>
            <stop offset="0" stopColor="#ffd36a" stopOpacity={0.3} />
            <stop offset="1" stopColor="#ffb62e" stopOpacity={0.08} />
          </radialGradient>
        </defs>
        {dim}
      </g>,
    );
  }
  out.push(...top);
  if (lesson && !finished) for (const i of lesson.pulse) out.push(<circle key={`lp${i}`} className={styles.lesson} data-testid="scent-lesson-pulse" cx={centre(i).x} cy={centre(i).y} r={40} fill="none" stroke="var(--brass-deep)" strokeWidth={5} />);
  if (pulse) for (const i of pulse) out.push(<circle key={`u${i}`} className={styles.pulse} cx={centre(i).x} cy={centre(i).y} r={38} fill="none" stroke="var(--brass)" strokeWidth={3} />);

  const dogAt = run ?? { x: s.x, y: s.y, face: 1 };
  out.push(
    <g key="dog" transform={`translate(${dogAt.x} ${dogAt.y + 6}) scale(${dogAt.face} 1)`}>
      <path d="M-24 -6 q-12 -4 -10 -20" stroke="#8a5a30" strokeWidth={6} fill="none" strokeLinecap="round" />
      <rect x={-18} y={2} width={7} height={16} rx={3} fill="#6d4624" />
      <rect x={10} y={2} width={7} height={16} rx={3} fill="#6d4624" />
      <ellipse cx={0} cy={-4} rx={26} ry={13} fill="#8a5a30" />
      <rect x={-10} y={4} width={7} height={14} rx={3} fill="#8a5a30" />
      <rect x={18} y={4} width={7} height={14} rx={3} fill="#8a5a30" />
      <circle cx={26} cy={-14} r={11} fill="#8a5a30" />
      <rect x={30} y={-13} width={14} height={9} rx={4} fill="#a8743f" />
      <circle cx={44} cy={-12} r={2.6} fill="var(--ink)" />
      <circle cx={28} cy={-17} r={2} fill="var(--ink)" />
      <ellipse cx={20} cy={-18} rx={4.5} ry={9} fill="#5a3818" transform="rotate(15 20 -18)" />
    </g>,
  );
  if (hintCell !== null) {
    const p = centre(hintCell);
    out.push(
      <g key="cat" pointerEvents="none">
        <g transform={`translate(${p.x + 22} ${p.y - 20})`}>
          <circle r={19} fill="var(--card)" opacity={0.75} />
          <polygon points="-12,-4 -11,-17 -3,-10" fill="#e39a52" />
          <polygon points="12,-4 11,-17 3,-10" fill="#e39a52" />
          <ellipse cy={9} rx={10} ry={8} fill="#e39a52" />
          <circle cy={-1} r={11} fill="#e39a52" />
          <circle cx={-4} cy={-2} r={1.8} fill="var(--ink)" />
          <circle cx={4} cy={-2} r={1.8} fill="var(--ink)" />
          <path d="M-1 3h2l-1 2z" fill="var(--pencil)" />
          <animateTransform attributeName="transform" type="translate" values={`${p.x + 22} ${p.y - 20};${p.x + 22} ${p.y - 24};${p.x + 22} ${p.y - 20}`} dur="1.2s" repeatCount="indefinite" />
        </g>
      </g>,
    );
  }
  for (const c of house.cells.keys()) {
    out.push(
      <rect
        key={`tap${c}`}
        role="button"
        aria-label={`Row ${Math.floor(c / N) + 1}, column ${(c % N) + 1}`}
        aria-disabled={locked}
        tabIndex={locked ? -1 : 0}
        x={(c % N) * 100}
        y={Math.floor(c / N) * 100}
        width={100}
        height={100}
        fill="transparent"
        className={styles.tap}
        onClick={() => tap(c)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            tap(c);
          }
        }}
      />,
    );
  }

  const line = say ?? lesson?.say ?? summaryFor(mode, house, state, words);
  const tray = trayLeft(house, state);
  const switchMode = (m: ScentMode) => {
    if (busy || lesson) return;
    setMode(m);
    setSay(MODE_LINES[m]);
  };

  return (
    <div className={styles.game}>
      <p className={styles.bubble} role="status">
        {line}
      </p>
      {hasLantern && (
        <div className={styles.row} role="group" aria-label="What to move">
          {(['lantern', 'dog'] as const).map((m) => (
            <button key={m} className={`${styles.btn} ${mode === m ? styles.on : ''}`} aria-pressed={mode === m} disabled={!!lesson} onClick={() => switchMode(m)}>
              {m === 'lantern' ? 'Lantern' : 'Dog'}
            </button>
          ))}
        </div>
      )}
      <svg className={styles.board} viewBox={`-24 -24 ${W} ${W}`} role="group" aria-label="The house">
        {out}
      </svg>
      {onHowTo && !lesson && (
        <button className={styles.howTo} onClick={onHowTo}>
          How to play
        </button>
      )}
      {key.length > 0 && (
        <ul className={styles.rooms} aria-label="Rooms">
          {key.map((r) => (
            <li key={r.name}>
              <span className={styles.swatch} style={{ background: r.tint }} aria-hidden="true" />
              {r.name}
            </li>
          ))}
        </ul>
      )}
      {hasLantern && (
        <p className={styles.counter}>
          {counterLine(house, state)}
          {mode === 'lantern' && house.trayTotal > 0 && (
            <span className={styles.tray}>
              {' · Tray: '}
              {tray > 0 ? (
                Array.from({ length: tray }, (_, k) => (
                  <svg key={k} viewBox="0 0 20 20" className={styles.trayMirror} aria-label="mirror">
                    <line x1={3} y1={17} x2={17} y2={3} stroke="var(--brass-deep)" strokeWidth={3.5} strokeLinecap="round" />
                  </svg>
                ))
              ) : (
                'empty'
              )}
            </span>
          )}
        </p>
      )}
      {house.bells.length > 0 && (
        <div className={styles.row}>
          {house.bells.map((_, b) => {
            const w = words.bells[b];
            return (
              <button key={b} className={styles.btn} style={{ borderColor: w?.color, color: w?.color }} disabled={locked} onClick={() => pull(b)}>
                {w ? `${w.sym} ${w.name[0].toUpperCase()}${w.name.slice(1)} bell` : `Bell ${b + 1}`}
              </button>
            );
          })}
        </div>
      )}
      <button className={`${styles.btn} ${styles.go}`} disabled={busy && !run?.running} onClick={runDog}>
        {run ? 'Call him back' : 'Off you go'}
      </button>
      {lesson && (
        <div className="hint-bar">
          <div className="hint-row">
            <button className={styles.btn} disabled={locked || data.moves.length === 0} onClick={undo}>
              Undo
            </button>
          </div>
        </div>
      )}
      {!finished && !lesson && (
        <div className="hint-bar">
          <div className="hint-row">
            <HintButton helper={helper} onAsk={askHint} />
            <button className={styles.btn} disabled={locked || data.moves.length === 0} onClick={undo}>
              Undo
            </button>
            <button className={styles.btn} disabled={busy} onClick={() => setConfirming(true)}>
              Solve
            </button>
          </div>
          {note && <HintNote helper={helper} text={note} onClose={() => setNote(null)} />}
        </div>
      )}
      {!lesson && <p className={styles.key}>{KEY_LINES[house.level]}</p>}
      {(data.hints ?? 0) > 0 && <p className={styles.key}>Hints: {data.hints}</p>}
      {confirming && (
        <Dialog placement="center" labelId="scent-solve-title" onClose={() => setConfirming(false)}>
          <h2 id="scent-solve-title">Show the answer?</h2>
          <p className="dialog-text">This can't be undone. You'll see the answer and still get the clue.</p>
          <div className="dialog-actions">
            <button data-autofocus className="secondary" onClick={() => setConfirming(false)}>
              Not yet
            </button>
            <button className="primary" onClick={solve}>
              Show me
            </button>
          </div>
        </Dialog>
      )}
    </div>
  );
}
