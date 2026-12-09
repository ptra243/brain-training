// What the cat says in "Follow the scent". Pure text, from her point of view; the board is ScentGame.tsx.

import type { ScentWords } from '../../content/scent.ts';
import {
  lanternReport,
  scentWalk,
  type ScentHint,
  type ScentHouse,
  type ScentItem,
  type ScentLevel,
  type ScentRefusal,
  type ScentState,
  type ScentWalk,
} from '../../games/scent.ts';

export type ScentMode = 'lantern' | 'dog';

const NUM = ['no', 'one', 'two', 'three'];

export function itemWord(words: ScentWords, item: ScentItem): string {
  const list = item.kind === 'food' ? words.foods : item.kind === 'toy' ? words.toys : words.plains;
  return list[item.n] ?? '?';
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export const START_LINES: Record<ScentLevel, string> = {
  easy: "Turn the gold squares so the trail joins up. I'll draw where he'd walk.",
  medium: 'Some squares are dark. Light them with the lantern, but keep it off the toys.',
  hard: 'Mirrors from the tray this time. Dark squares, two toys, two bells. Good luck, dear.',
};

/** The tutorial cat's line for each step (the step comes from the board: scentTutorial.ts). */
export const TUTORIAL_LINES = {
  1: 'This square is too dark to see. Point the lantern at it.',
  2: "The beam lights whatever it crosses, toys included, and he'll chase a toy he can see.",
  3: 'Now turn the pieces for the dog.',
  done: 'That is all there is to it. Ready for your own house?',
} as const;

export const MODE_LINES: Record<ScentMode, string> = {
  lantern: 'Lantern. Tap a mirror and watch the light.',
  dog: 'Dog. Tap a gold square to turn it.',
};

export const KEY_LINES: Record<ScentLevel, string> = {
  easy: 'Gold squares with a dashed ring turn when you tap them. Join the trail from the scene to the ?.',
  medium: 'Dog tab: tap a gold square to turn it. Lantern tab: tap a mirror to flip it. Bells turn a few at once.',
  hard: 'Lantern tab: tap a bare quiet square to place a mirror (/, then \\, then back). Dog tab: tap to turn. Bells turn a few at once.',
};

/** What the paws would do now, as the cat sees it. */
export function summary(house: ScentHouse, state: ScentState, words: ScentWords): string {
  const w = scentWalk(house, state);
  if (w.darkAt >= 0) return 'The paws go dark here. Light that square to see more.';
  if (w.win) return 'The paws run all the way to the end. Off you go!';
  const item = house.cells[w.path[w.path.length - 1]].item;
  if (item) {
    const word = itemWord(words, item);
    if (item.kind === 'food') return `He'd stop for the ${word}.`;
    if (item.kind === 'toy') return `He'd run off after the ${word}.`;
    return `He'd sniff the ${word} and give up.`;
  }
  return "The trail stops here. He'd just stand there.";
}

export function summaryLantern(house: ScentHouse, state: ScentState, words: ScentWords): string {
  const r = lanternReport(house, state);
  if (r.toyLit) return "The light is on a toy. He'll want that.";
  if (r.dark && r.darkLit === r.dark) return 'All the dark squares are lit. Now look at the paws.';
  return summary(house, state, words);
}

/** The line under the board for her current tab. */
export function summaryFor(mode: ScentMode, house: ScentHouse, state: ScentState, words: ScentWords): string {
  return mode === 'lantern' && house.lantern ? summaryLantern(house, state, words) : summary(house, state, words);
}

/** The counter above the buttons (Lantern tab): dark squares lit, a toy lit. */
export function counterLine(house: ScentHouse, state: ScentState): string {
  const r = lanternReport(house, state);
  const dark = r.dark ? `${r.darkLit} of ${r.dark} dark squares lit` : 'No dark squares';
  return dark + (r.toyLit ? ' · a toy is lit' : '');
}

/** Why a tap did nothing. `bell` is the bell the tapped square hangs on, if any. */
export function refusalText(r: ScentRefusal, mode: ScentMode, bell: { name: string; sym: string } | null): string {
  switch (r) {
    case 'dark':
      return 'Too dark to see that one. Light it with the lantern first.';
    case 'fixed':
      return mode === 'dog' ? 'Nothing to turn there.' : 'No mirror there.';
    case 'on-bell':
      return bell ? `That one hangs on the ${bell.name} bell ${bell.sym}. Pull the bell.` : 'That one hangs on a bell. Pull the bell.';
    case 'dog-square':
      return 'The dog walks that one. No mirrors there.';
    case 'tray-empty':
      return 'No mirrors left in the tray.';
    case 'standing-only':
      return 'Mirrors stay where they stand here. Tap one to flip it.';
    case 'no-lantern':
      return 'There is no lantern in this house.';
  }
}

export const MIRROR_IN_DOG_MODE = "That's the lantern's job. Switch to Lantern.";

export function bellLine(bell: { name: string }, count: number): string {
  return `Ding. The ${bell.name} bell turned ${count} pieces.`;
}

export const NO_PROBLEM = 'Looks right to me. Off you go!';
export const UNDO_LINE = 'Back one step.';
export const NOTHING_TO_UNDO = 'Nothing to undo.';
export const SOLVED_LINE = 'There. Now send him.';
export const START_RUN = "He's off!";
export const CALL_BACK = 'Here, boy. Back to the scene.';

/** How the run ended: the line, and whether it found the hiding place. */
export function runEnding(house: ScentHouse, walk: ScentWalk, words: ScentWords, helped: boolean): string {
  if (walk.win) return helped ? "Found it! He's found the hiding place, with a little help. The clue is still yours." : "Found it! He's found the hiding place. The clue is yours.";
  const item = house.cells[walk.path[walk.path.length - 1]].item;
  if (!item) return 'He reached a dead end and looked at me.';
  const word = itemWord(words, item);
  if (item.kind === 'food') return `He found the ${word}. Very happy. Not the hiding place, though.`;
  if (item.kind === 'toy') return `${cap(word)}! He's gone off to play.`;
  return `He sniffed the ${word} and gave up.`;
}

/** The cat's three steps for one problem. Step 3 is the nudge: the component applies `hint.fix`. */
export function hintText(cat: string, hint: ScentHint, step: 1 | 2 | 3, words: ScentWords): string {
  if (step === 1) return hint.layer === 'lantern' ? `${cat} sits where the light goes wrong.` : `${cat} sits where the paws go wrong.`;
  if (step === 3) return `${cat} gives it a nudge.`;
  const w = hint.what;
  if (w.kind !== 'turns') {
    if (w.kind === 'flip') return `${cat} paws at this mirror. It should lean the other way.`;
    if (w.kind === 'remove') return `${cat} says this one doesn't belong here. Back in the tray.`;
    return `${cat} says a mirror goes on this square, leaning like ${w.lean}.`;
  }
  if (w.bell >= 0) {
    const name = words.bells[w.bell]?.name;
    return `${name ? `The ${name} bell` : 'The bell'} needs ${NUM[w.n]} more ${w.n === 1 ? 'pull' : 'pulls'}.`;
  }
  return `${cat} says this one needs ${NUM[w.n]} more ${w.n === 1 ? 'turn' : 'turns'}.`;
}

// The room map moved to src/games/scentMap.ts (it is map logic, not copy).
export { scentRooms } from '../../games/scentMap.ts';
