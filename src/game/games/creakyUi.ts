// Creaky floorboards: what the board shows and says, as plain data. The rules are src/games/creaky.ts;
// CreakyGame.tsx only draws this. Wording and behaviour follow the approved mockup.

import {
  creakyMove,
  creakyStep,
  creakySweep,
  type CreakyFloor,
  type CreakyHint,
  type CreakyMove,
  type CreakyRefusal,
  type CreakyView,
} from '../../games/creaky.ts';

// ---------------------------------------------------------------- the magnifying glass

/** Boards across and down the glass, and the size of one of them in px. */
export const GLASS_W = 7;
export const GLASS_H = 5;
export const GLASS_CELL = 44;

export interface Spot {
  x: number;
  y: number;
}

const clamp = (v: number, max: number) => Math.max(0, Math.min(max, v));

/** The glass with its top left board at (x, y), kept on the floor. */
export const glassAt = (n: number, x: number, y: number): Spot => ({ x: clamp(x, n - GLASS_W), y: clamp(y, n - GLASS_H) });

/** Where it starts: along the bottom, over her. */
export const glassStart = (floor: CreakyFloor): Spot => glassAt(floor.n, (floor.her % floor.n) - (GLASS_W >> 1), floor.n - GLASS_H);

/** Where the glass goes for this board: centred on it, or moved only as far as keeps it off the outer ring. */
export function glassFollow(glass: Spot, n: number, cell: number, centre = false): Spot {
  const axis = (v: number, old: number, size: number) => (centre ? v - (size >> 1) : v < old + 1 ? v - 1 : v > old + size - 2 ? v - size + 2 : old);
  return glassAt(n, axis(cell % n, glass.x, GLASS_W), axis(Math.floor(cell / n), glass.y, GLASS_H));
}

// ---------------------------------------------------------------- the boards

export type BoardFace = 'open' | 'creak' | 'path' | 'marked' | 'reach' | 'covered';

export interface BoardLook {
  face: BoardFace;
  /** The number on an open board (0 shows nothing). */
  num: number;
  catSide: boolean;
  who: 'her' | 'cat' | 'door' | null;
  hint: 'cell' | 'source' | null;
  label: string;
}

/**
 * Every board as it is drawn. `done`: the game is over (nothing is in reach, the hint goes).
 * `route`: the answer is showing, so every creak is shown and this way across is gilded.
 */
export function boardLooks(floor: CreakyFloor, view: CreakyView, helper: string, done: boolean, route: number[] | null): BoardLook[] {
  const { n } = floor;
  const creaks = new Set(floor.creaks);
  const path = new Set(route ?? []);
  const hint = done ? null : view.hint;
  return view.boards.map((board, i) => {
    const open = board === 'open';
    const reach = !done && board === 'covered' && creakyStep(floor, view, i) === null;
    const creak = board === 'creaked' || (route !== null && creaks.has(i));
    const face: BoardFace = open ? 'open' : creak ? 'creak' : path.has(i) ? 'path' : board === 'marked' ? 'marked' : reach ? 'reach' : 'covered';
    const who = i === floor.her ? 'her' : i === floor.cat ? 'cat' : i === floor.door && !open ? 'door' : null;
    const mark = hint?.cell === i ? 'cell' : hint?.sources.includes(i) ? 'source' : null;
    const num = open ? floor.nums[i] : 0;
    const name = i === floor.her ? 'where you came in, ' : i === floor.cat ? `${helper}, ` : i === floor.door ? 'the red door, ' : '';
    const state = open ? (num || 'clear') : creak ? 'creaks' : board === 'marked' ? 'crossed out' : 'covered';
    const label = `Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}: ${name}${state}${reach ? ', in reach' : ''}${mark === 'cell' ? ', the gold board' : mark === 'source' ? ', outlined' : ''}`;
    return { face, num, catSide: view.catSide[i], who, hint: mark, label };
  });
}

// ---------------------------------------------------------------- words

export const CREAK_LINE = 'Creak! That counts as a hint. Go around it.';
export const CROSS_LINE = 'Tap boards you think creak. With the tick on, hold them instead.';
export const STILL_LINE = 'Still that gold board. No extra charge.';

export const metLine = (helper: string) => `You found ${helper}! Your next hint is free.`;

export function refusalLine(refusal: CreakyRefusal, helper: string): string | null {
  if (refusal === 'marked') return 'You crossed that one out. Hold it to rub the cross out.';
  if (refusal === 'far') return 'Too far. Step on a pale board.';
  if (refusal === 'door') return `The door only opens for you. Join up with ${helper} first.`;
  return null;
}

export function hintLine(floor: CreakyFloor, hint: CreakyHint, helper: string): string {
  const [a, b] = hint.sources;
  if (b !== undefined) return `${helper} sat on the gold board. Compare the two outlined numbers.`;
  if (a !== undefined) {
    const k = floor.nums[a];
    return `${helper} sat on the gold board. ${k ? `The outlined ${k} has all its creaks.` : 'Nothing creaks beside the outlined one.'}`;
  }
  return hint.cell === floor.door ? `${helper} is scratching at the door.` : `${helper} sat on the gold board. It is safe.`;
}

/** The line shown when nothing has just happened: it teaches as she goes. `revealed`: the answer is showing. */
export function tipLine(view: CreakyView, revealed: boolean, helper: string): string {
  if (revealed) return 'The gold boards were a safe way across.';
  if (view.won) return 'You made it across.';
  if (!view.steps) return `Tap a pale board, beside you or beside ${helper}.`;
  if (view.steps < 4) return 'A number counts the creaky boards around it.';
  if (view.steps < 8) return 'Think a board creaks? Hold it to mark it with a cross.';
  return view.met ? 'On to the red door.' : `Stuck? Try from ${helper}’s side.`;
}

/** "Hints: 12 (2 creaks)", or nothing until there is something to count. */
export function tallyLine(view: CreakyView): string {
  if (!view.hints && view.coin !== 'spent') return '';
  return `Hints: ${view.hints}${view.creaks ? ` (${view.creaks} ${view.creaks === 1 ? 'creak' : 'creaks'})` : ''}`;
}

// ---------------------------------------------------------------- what a press does

export interface Played {
  view: CreakyView;
  /** The moves to add to the save (none if nothing changed). */
  moves: CreakyMove[];
  /** The line to show, or null for the tip. */
  note: string | null;
}

/** A tap (`mark` false) or a press that crosses out (`mark` true) on one board. */
export function playBoard(floor: CreakyFloor, view: CreakyView, cell: number, mark: boolean, helper: string): Played {
  const nothing = (note: string | null = null): Played => ({ view, moves: [], note });
  if (view.won) return nothing();
  let moves: CreakyMove[];
  if (view.boards[cell] === 'open') moves = creakySweep(floor, view, cell);
  else if (mark) moves = view.boards[cell] === 'creaked' ? [] : [{ kind: 'mark', cell }];
  else {
    const refusal = creakyStep(floor, view, cell);
    if (refusal) return nothing(refusalLine(refusal, helper));
    moves = [{ kind: 'step', cell }];
  }
  const next = moves.reduce((v, m) => creakyMove(floor, v, m), view);
  const note = next.won ? null : next.creaks > view.creaks ? CREAK_LINE : next.met && !view.met ? metLine(helper) : null;
  return { view: next, moves, note };
}

/** The Hint button. A hint still on the floor is pointed at again, free. */
export function askCat(floor: CreakyFloor, view: CreakyView, helper: string): Played | null {
  if (view.won) return null;
  if (view.hint) return { view, moves: [], note: STILL_LINE };
  const move: CreakyMove = { kind: 'hint' };
  const next = creakyMove(floor, view, move);
  return next.hint ? { view: next, moves: [move], note: hintLine(floor, next.hint, helper) } : null;
}
