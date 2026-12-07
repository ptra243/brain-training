// Follow the scent: the engine. A house of corridor pieces she turns so the dog's trail joins up
// from the scene to the hiding place; on Medium and Hard a lantern's beam must light the dark squares
// on his route and keep every toy dark. No words here: items are slots into lists the UI takes from
// content, bells are indices. Everything she does is a move; state is rebuilt by replaying moves.
// Spec: docs/path-puzzles.md, "Decided 2026-12-07".

import { Rng } from '../engine/rng.ts';
import type { Difficulty } from '../engine/types.ts';

export type Dir = 0 | 1 | 2 | 3; // N E S W
export type Lean = '/' | '\\';
export type ScentLevel = Difficulty;
export type CellRole = 'trail' | 'door' | 'food' | 'toy' | 'side' | 'filler';
export interface ScentItem {
  kind: 'food' | 'toy' | 'plain';
  n: number;
}
export interface ScentCell {
  sol: number; // 4-bit open-sides mask in the answer
  turns: boolean; // she can turn it (trail turning piece or door)
  role: CellRole;
  item: ScentItem | null; // only on a dead end's last cell
  toyEnd: number; // toy chains: index of the toy cell, else -1
  bell: number; // bell index, else -1
}
export interface ScentHouse {
  level: ScentLevel;
  size: number;
  cells: ScentCell[];
  start: number;
  goal: number;
  trail: number[];
  turning: number[];
  doors: number[];
  bells: number[][]; // cells each bell turns (2-3, each cell on one bell only)
  lantern: { cell: number; dir: Dir } | null;
  answerMirrors: Record<number, Lean>; // includes the Medium decoy
  dark: number[];
  toys: number[]; // the toy's end cell
  standing: number[]; // mirrors that only flip (Medium all, Hard the untrayed)
  trayTotal: number;
  startRots: number[];
  startMirrors: Record<number, Lean>;
  /** Per square, a 4-bit mask of sides with a wall (N E S W, same bits as `sol`). Absent = no walls. */
  walls?: number[];
}
export interface ScentState {
  rots: number[];
  mirrors: Record<number, Lean>;
}
export type ScentMove =
  | { kind: 'turn'; cell: number } // +1 quarter turn
  | { kind: 'pull'; bell: number } // +1 on each of its cells
  | { kind: 'mirror'; cell: number }; // standing: flip; tray: none -> '/' -> '\' -> none
export type ScentRefusal = 'dark' | 'fixed' | 'on-bell' | 'dog-square' | 'tray-empty' | 'standing-only' | 'no-lantern';
export interface ScentSave {
  moves: ScentMove[];
  hints: number;
  solved?: true;
}
export interface ScentBeamStep {
  cell: number;
  din: Dir;
  dout: Dir;
}
export interface ScentWalk {
  path: number[];
  win: boolean;
  darkAt: number; // first index > 0 on the path that is dark and unlit, else -1
  end: 'goal' | 'item' | 'dead-end';
}
export interface ScentReport {
  dark: number;
  darkLit: number;
  toyLit: boolean;
}
export type ScentWhat = { kind: 'flip' | 'remove' | 'place'; lean?: Lean } | { kind: 'turns'; n: number; bell: number };
export interface ScentHint {
  layer: 'lantern' | 'dog';
  key: string;
  cell: number;
  what: ScentWhat;
  fix: ScentMove[];
}

/** How many kinds of each item the UI lists hold (n is below these). */
export const SCENT_FOODS = 3;
export const SCENT_TOYS = 3;
export const SCENT_PLAINS = 4;
export const SCENT_LEVELS: ScentLevel[] = ['easy', 'medium', 'hard'];
export const SCENT_MAX_ATTEMPTS = 60;
export const scentSize = (level: ScentLevel): number => CFG[level].n;

interface Cfg {
  n: number;
  len: [number, number];
  turn: number;
  doors: number;
  side: number;
  food: number;
  bells: number;
  toys: number;
  dark: [number, number];
  turns: [number, number];
  lantern: boolean;
  tray: [number, number] | null;
  decoy: boolean;
}
const CFG: Record<ScentLevel, Cfg> = {
  easy: { n: 5, len: [9, 13], turn: 3, doors: 0, side: 1, food: 0, bells: 0, toys: 0, dark: [0, 0], turns: [0, 0], lantern: false, tray: null, decoy: false },
  medium: { n: 6, len: [13, 19], turn: 5, doors: 1, side: 2, food: 1, bells: 1, toys: 1, dark: [1, 2], turns: [1, 3], lantern: true, tray: null, decoy: true },
  hard: { n: 7, len: [17, 25], turn: 6, doors: 2, side: 3, food: 2, bells: 2, toys: 2, dark: [2, 3], turns: [2, 4], lantern: true, tray: [2, 3], decoy: false },
};

const DR = [-1, 0, 1, 0];
const DC = [0, 1, 0, -1];
const bit = (d: number) => 1 << d;
const opp = (d: number) => (d + 2) & 3;
const REF: Record<Lean, number[]> = { '/': [1, 0, 3, 2], '\\': [3, 2, 1, 0] };
const other = (l: Lean): Lean => (l === '/' ? '\\' : '/');
const mirrorChar = (d: number, e: number): Lean => {
  const s = d + e;
  return s === 1 || s === 5 ? '/' : '\\';
};

/** Rotate an open-sides mask k quarter turns clockwise. */
export function rotMask(m: number, k: number): number {
  k &= 3;
  let r = 0;
  for (let d = 0; d < 4; d++) if (m & bit(d)) r |= bit((d + k) & 3);
  return r;
}
function nbr(n: number, i: number, d: number): number {
  const r = Math.floor(i / n) + DR[d];
  const c = (i % n) + DC[d];
  return r < 0 || c < 0 || r >= n || c >= n ? -1 : r * n + c;
}

function trace(n: number, lantern: { cell: number; dir: number }, mirrors: Record<number, Lean>): ScentBeamStep[] {
  const out: ScentBeamStep[] = [];
  let r = Math.floor(lantern.cell / n);
  let c = lantern.cell % n;
  let d = lantern.dir;
  const seen = new Set<number>();
  while (r >= 0 && c >= 0 && r < n && c < n) {
    const i = r * n + c;
    const key = i * 4 + d;
    if (seen.has(key)) break;
    seen.add(key);
    const din = d;
    const m = mirrors[i];
    if (m) d = REF[m][d];
    out.push({ cell: i, din: din as Dir, dout: d as Dir });
    r += DR[d];
    c += DC[d];
  }
  return out;
}
const litOf = (h: ScentHouse, mirrors: Record<number, Lean>): Set<number> => (h.lantern ? new Set(trace(h.size, h.lantern, mirrors).map((x) => x.cell)) : new Set());
const maskOf = (h: ScentHouse, s: ScentState, i: number) => rotMask(h.cells[i].sol, s.rots[i]);
const okFor = (h: ScentHouse, lit: Set<number>) => h.dark.every((d) => lit.has(d)) && !h.toys.some((t) => lit.has(t));

// ---------------------------------------------------------------- generation

interface Work {
  sol: number;
  turn: boolean;
  role: 'free' | 'mirror' | CellRole;
  item: ScentItem | null;
  toyEnd: number;
  bell: number;
}

function build(level: ScentLevel, rng: Rng, walls?: number[]): ScentHouse {
  const cfg = CFG[level];
  const N = cfg.n;
  const NN = N * N;
  const int = (a: number, b: number) => a + rng.int(b - a + 1);
  const rand = () => rng.next();
  // A walled edge counts as no neighbour, so every corridor the generator links keeps off the walls.
  const nb = (i: number, d: number) => (walls && (walls[i] & bit(d)) ? -1 : nbr(N, i, d));
  const cells: Work[] = [];
  for (let i = 0; i < NN; i++) cells.push({ sol: 0, turn: false, role: 'free', item: null, toyEnd: -1, bell: -1 });
  const freeAt = (i: number) => i >= 0 && cells[i].role === 'free';
  const link = (a: number, b: number, d: number) => {
    cells[a].sol |= bit(d);
    cells[b].sol |= bit(opp(d));
  };
  const dirBetween = (a: number, b: number) => {
    for (let d = 0; d < 4; d++) if (nb(a, d) === b) return d;
    return -1;
  };
  const linkChain = (from: number, d: number, chain: number[], fromBit: boolean) => {
    if (fromBit) cells[from].sol |= bit(d);
    cells[chain[0]].sol |= bit(opp(d));
    for (let k = 0; k + 1 < chain.length; k++) link(chain[k], chain[k + 1], dirBetween(chain[k], chain[k + 1]));
  };
  const mark = (chain: number[], role: CellRole, item: ScentItem) => {
    const endId = chain[chain.length - 1];
    chain.forEach((i) => {
      cells[i].role = role;
    });
    cells[endId].item = item;
    if (role === 'toy') chain.forEach((i) => (cells[i].toyEnd = endId));
  };
  const growChain = (from: number, d: number, maxLen: number): number[] => {
    const first = nb(from, d);
    if (!freeAt(first)) throw new Error('chain');
    const chain = [first];
    const target = int(1, maxLen);
    while (chain.length < target) {
      const last = chain[chain.length - 1];
      const opts = rng
        .shuffle([0, 1, 2, 3])
        .map((e) => nb(last, e))
        .filter((n) => freeAt(n) && !chain.includes(n));
      if (!opts.length) break;
      chain.push(opts[0]);
    }
    return chain;
  };
  const foodPool = rng.shuffle([0, 1, 2]);
  const toyPool = rng.shuffle([0, 1, 2]);
  let foodN = 0;
  const nextFood = (): ScentItem => ({ kind: 'food', n: foodPool[foodN++ % foodPool.length] });

  // 1 trail
  let trail: number[] | null = null;
  for (let a = 0; a < 40 && !trail; a++) {
    const start = rng.int(N) * N;
    const path = [start];
    const seen = new Set([start]);
    let budget = 3000;
    const dfs = (cur: number): boolean => {
      if (cur % N === N - 1 && path.length >= cfg.len[0]) return true;
      if (path.length >= cfg.len[1]) return false;
      for (const d of rng.shuffle([0, 1, 2, 3])) {
        const n = nb(cur, d);
        if (n < 0 || seen.has(n)) continue;
        if (--budget < 0) return false;
        seen.add(n);
        path.push(n);
        if (dfs(n)) return true;
        path.pop();
        seen.delete(n);
      }
      return false;
    };
    if (dfs(start)) trail = path.slice();
  }
  if (!trail) throw new Error('trail');
  const trailCells: number[] = trail;
  trailCells.forEach((i) => {
    cells[i].role = 'trail';
  });
  for (let k = 0; k + 1 < trailCells.length; k++) link(trailCells[k], trailCells[k + 1], dirBetween(trailCells[k], trailCells[k + 1]));
  const start = trailCells[0];
  const goal = trailCells[trailCells.length - 1];
  const inner: number[] = [];
  for (let k = 1; k < trailCells.length - 1; k++) inner.push(trailCells[k]);

  // 2 turning trail pieces
  const tt = cfg.turn - cfg.doors;
  if (inner.length < tt + 3) throw new Error('inner');
  const chosen: number[] = [];
  if (tt >= 3) {
    const s = int(0, inner.length - 2);
    chosen.push(inner[s], inner[s + 1]);
  }
  for (const i of rng.shuffle(inner)) {
    if (chosen.length >= tt) break;
    if (!chosen.includes(i)) chosen.push(i);
  }
  chosen.forEach((i) => {
    cells[i].turn = true;
  });
  const turnTrail = trailCells.filter((i) => cells[i].turn);
  const usedT = new Set<number>();
  const fixedInner = () => inner.filter((i) => !cells[i].turn && !usedT.has(i));

  // 3 doors on food
  const doors: number[] = [];
  for (let n = 0; n < cfg.doors; n++) {
    const cand: number[][] = [];
    for (const t of fixedInner()) {
      for (let d = 0; d < 4; d++) {
        const D = nb(t, d);
        const B = D >= 0 ? nb(D, d) : -1;
        // D's answer mask opens sideways, which must not face a wall either.
        if (freeAt(D) && freeAt(B) && !(walls && (walls[D] & (bit((d + 1) & 3) | bit((d + 3) & 3))))) cand.push([t, d, D, B]);
      }
    }
    if (!cand.length) throw new Error('door');
    const [t, d, D, B] = rng.pick(cand);
    usedT.add(t);
    cells[D].role = 'door';
    cells[D].turn = true;
    cells[D].sol = bit((d + 1) & 3) | bit((d + 3) & 3);
    const chain = [B];
    const B2 = nb(B, d);
    if (freeAt(B2) && rand() < 0.4) chain.push(B2);
    cells[t].sol |= bit(d);
    linkChain(D, d, chain, false);
    mark(chain, 'food', nextFood());
    doors.push(D);
  }
  // food off turning trail pieces
  const usedP = new Set<number>();
  for (let n = 0; n < cfg.food; n++) {
    let done = false;
    for (const P of rng.shuffle(turnTrail)) {
      if (usedP.has(P)) continue;
      const dirs = rng.shuffle([0, 1, 2, 3]).filter((d) => !(cells[P].sol & bit(d)) && freeAt(nb(P, d)));
      if (!dirs.length) continue;
      const d = dirs[0];
      const chain = growChain(P, d, 3);
      linkChain(P, d, chain, false);
      mark(chain, 'food', nextFood());
      usedP.add(P);
      done = true;
      break;
    }
    if (!done) throw new Error('food');
  }
  // side passages
  for (let n = 0; n < cfg.side; n++) {
    const cand: number[][] = [];
    for (const t of fixedInner()) for (let d = 0; d < 4; d++) if (freeAt(nb(t, d))) cand.push([t, d]);
    if (!cand.length) throw new Error('side');
    const [t, d] = rng.pick(cand);
    const chain = growChain(t, d, 2);
    usedT.add(t);
    linkChain(t, d, chain, true);
    mark(chain, 'side', { kind: 'plain', n: rng.int(SCENT_PLAINS) });
  }

  // 6 lantern
  let lantern: { cell: number; dir: Dir } | null = null;
  let solMirrors: Record<number, Lean> = {};
  let route: number[] = [];
  let dark: number[] = [];
  let decoy = -1;
  const toys: number[] = [];
  if (cfg.lantern) {
    const enumChains = (from: number, d: number, maxLen: number): number[][] => {
      const out: number[][] = [];
      const first = nb(from, d);
      if (!freeAt(first)) return out;
      const rec = (chain: number[]) => {
        out.push(chain);
        if (chain.length >= maxLen) return;
        const last = chain[chain.length - 1];
        for (let e = 0; e < 4; e++) {
          const n = nb(last, e);
          if (freeAt(n) && !chain.includes(n)) rec(chain.concat(n));
        }
      };
      rec([first]);
      return out;
    };
    let ok = false;
    for (let a = 0; a < 120 && !ok; a++) {
      const side = int(0, 3);
      const k = int(0, N - 1);
      let r: number;
      let c: number;
      let d: number;
      if (side === 0) {
        r = k;
        c = 0;
        d = 1;
      } else if (side === 1) {
        r = 0;
        c = k;
        d = 2;
      } else if (side === 2) {
        r = k;
        c = N - 1;
        d = 3;
      } else {
        r = N - 1;
        c = k;
        d = 0;
      }
      const lan = { cell: r * N + c, dir: d as Dir };
      const want = int(cfg.turns[0], cfg.turns[1]);
      const mir: Record<number, Lean> = {};
      const seen = new Set<number>();
      const rt: number[] = [];
      let turns = 0;
      let good = true;
      let steps = 0;
      while (r >= 0 && c >= 0 && r < N && c < N) {
        if (++steps > 6 * N) {
          good = false;
          break;
        }
        const i = r * N + c;
        if (mir[i]) {
          good = false;
          break;
        }
        const first = !seen.has(i);
        seen.add(i);
        if (turns < want && first && steps > 1 && cells[i].role === 'free' && rand() < 0.45) {
          const e = rng.shuffle([(d + 1) & 3, (d + 3) & 3])[0];
          mir[i] = mirrorChar(d, e);
          rt.push(i);
          d = e;
          turns++;
        }
        r += DR[d];
        c += DC[d];
      }
      if (!good || turns < cfg.turns[0]) continue;
      const sol: Record<number, Lean> = Object.assign({}, mir);
      let tr = trace(N, lan, sol);
      const cross = tr.map((x) => x.cell);
      const cands = cross.filter((i, ix) => cross.indexOf(i) === ix && ((cells[i].role === 'trail' && i !== start && i !== goal) || cells[i].role === 'door'));
      if (!cands.length) continue;
      const pref = rng.shuffle(cands.filter((i) => cells[i].turn));
      const rest = rng.shuffle(cands.filter((i) => !cells[i].turn));
      const dk = Math.min(cands.length, int(cfg.dark[0], cfg.dark[1]));
      const darkSet = pref.concat(rest).slice(0, dk);
      const solLit = new Set(cross);
      let dec = -1;
      if (cfg.decoy) {
        const opts = rng.shuffle(cells.map((x, id) => ({ x, id })).filter((o) => o.x.role === 'free' && !solLit.has(o.id) && !mir[o.id]).map((o) => o.id));
        if (!opts.length) continue;
        dec = opts[0];
        sol[dec] = rng.pick(['/', '\\'] as Lean[]);
        tr = trace(N, lan, sol);
        if (tr.map((x) => x.cell).some((i) => !solLit.has(i))) continue;
      }
      const wrong = new Set<number>();
      for (const m of rt) {
        const f = Object.assign({}, sol);
        f[m] = other(f[m]);
        trace(N, lan, f).forEach((x) => {
          if (!solLit.has(x.cell)) wrong.add(x.cell);
        });
      }
      // reserve mirror cells, then plan toys
      const reserved = rt.concat(dec >= 0 ? [dec] : []);
      reserved.forEach((i) => {
        cells[i].role = 'mirror';
      });
      const plan: { t: number; e: number; ch: number[]; wrong: boolean }[] = [];
      const usedC = new Set<number>();
      const usedTT = new Set<number>();
      let planOk = true;
      for (let j = 0; j < cfg.toys && planOk; j++) {
        const all: { t: number; e: number; ch: number[]; wrong: boolean }[] = [];
        for (const t of fixedInner()) {
          if (usedTT.has(t)) continue;
          for (let e = 0; e < 4; e++) {
            for (const ch of enumChains(t, e, 3)) {
              if (ch.some((x) => usedC.has(x))) continue;
              if (solLit.has(ch[ch.length - 1])) continue;
              all.push({ t, e, ch, wrong: wrong.has(ch[ch.length - 1]) });
            }
          }
        }
        let pool = all;
        if (j === 0) {
          const w = all.filter((x) => x.wrong);
          if (w.length) pool = w;
          else if (a < 100) {
            planOk = false;
            break;
          }
        }
        if (!pool.length) {
          planOk = false;
          break;
        }
        const p = rng.pick(pool);
        plan.push(p);
        usedTT.add(p.t);
        p.ch.forEach((x) => usedC.add(x));
      }
      if (!planOk) {
        reserved.forEach((i) => {
          cells[i].role = 'free';
        });
        continue;
      }
      plan.forEach((p, j) => {
        usedT.add(p.t);
        linkChain(p.t, p.e, p.ch, true);
        mark(p.ch, 'toy', { kind: 'toy', n: toyPool[j % toyPool.length] });
        toys.push(p.ch[p.ch.length - 1]);
      });
      lantern = lan;
      solMirrors = sol;
      route = rt;
      dark = darkSet;
      decoy = dec;
      ok = true;
    }
    if (!ok) throw new Error('lantern');
  }

  // 5 filler
  const fillable = (i: number) => cells[i].role === 'free' || cells[i].role === 'mirror';
  const vis = new Set<number>();
  for (let i = 0; i < NN; i++) {
    if (!fillable(i) || vis.has(i)) continue;
    const stack = [i];
    vis.add(i);
    while (stack.length) {
      const cur = stack[stack.length - 1];
      const opts = rng.shuffle([0, 1, 2, 3]).filter((d) => {
        const n = nb(cur, d);
        return n >= 0 && fillable(n) && !vis.has(n);
      });
      if (opts.length) {
        const d = opts[0];
        const n = nb(cur, d);
        link(cur, n, d);
        vis.add(n);
        stack.push(n);
      } else stack.pop();
    }
  }
  for (let i = 0; i < NN; i++) if (fillable(i)) cells[i].role = 'filler';

  // 7 bells
  const bells: number[][] = [];
  const pieces = rng.shuffle(cells.map((c, id) => ({ c, id })).filter((o) => o.c.turn).map((o) => o.id));
  let pi = 0;
  for (let b = 0; b < cfg.bells; b++) {
    const rem = pieces.length - pi;
    const n = Math.min(rem, int(2, 3));
    if (n < 2) throw new Error('bells');
    const bc = pieces.slice(pi, pi + n);
    pi += n;
    bc.forEach((i) => {
      cells[i].bell = b;
    });
    bells.push(bc);
  }
  const turning = cells.map((c, id) => ({ c, id })).filter((o) => o.c.turn).map((o) => o.id);

  const house: ScentHouse = {
    level,
    size: N,
    cells: cells.map((c) => ({ sol: c.sol, turns: c.turn, role: c.role as CellRole, item: c.item, toyEnd: c.toyEnd, bell: c.bell })),
    start,
    goal,
    trail: trailCells,
    turning,
    doors,
    bells,
    lantern,
    answerMirrors: solMirrors,
    dark,
    toys,
    standing: [],
    trayTotal: 0,
    startRots: [],
    startMirrors: {},
  };
  if (walls) house.walls = walls;

  // 6b mirror scramble
  let mirrors0: Record<number, Lean> = {};
  if (cfg.lantern && lantern) {
    let done = false;
    for (let a = 0; a < 60 && !done; a++) {
      const cur: Record<number, Lean> = {};
      let tray = 0;
      if (level === 'medium') {
        for (const m of Object.keys(solMirrors)) cur[+m] = solMirrors[+m];
        let fl = 0;
        for (const m of route) {
          if (rand() < 0.5) {
            cur[m] = other(cur[m]);
            fl++;
          }
        }
        if (!fl) {
          const m = rng.pick(route);
          cur[m] = other(cur[m]);
        }
        if (decoy >= 0 && rand() < 0.5) cur[decoy] = other(cur[decoy]);
      } else {
        const range = cfg.tray as [number, number];
        tray = Math.min(route.length, int(range[0], range[1]));
        const tc = new Set(rng.shuffle(route).slice(0, tray));
        for (const m of route) if (!tc.has(m)) cur[m] = rand() < 0.35 ? other(solMirrors[m]) : solMirrors[m];
      }
      if (!okFor(house, litOf(house, cur))) {
        mirrors0 = cur;
        house.trayTotal = tray;
        done = true;
      }
    }
    if (!done) throw new Error('mirror scramble');
    house.standing = Object.keys(mirrors0).map(Number);
  }

  // 8 scramble
  const answer = scentAnswer(house);
  if (!scentWalk(house, answer).win) throw new Error('solution does not win');
  if (!scentLanternOk(house, answer)) throw new Error('solution lantern');
  let rots: number[] | null = null;
  for (let a = 0; a < 40 && !rots; a++) {
    const r = new Array<number>(NN).fill(0);
    for (const i of turning) {
      if (cells[i].bell >= 0) continue;
      const opts = [1, 2, 3].filter((k) => rotMask(cells[i].sol, k) !== cells[i].sol);
      r[i] = rng.pick(opts);
    }
    let bad = false;
    for (const b of bells) {
      const opts = [1, 2, 3].filter((k) => b.some((i) => rotMask(cells[i].sol, k) !== cells[i].sol));
      if (!opts.length) {
        bad = true;
        break;
      }
      const k = rng.pick(opts);
      b.forEach((i) => {
        r[i] = k;
      });
    }
    if (bad) continue;
    const wrongN = turning.filter((i) => rotMask(cells[i].sol, r[i]) !== cells[i].sol).length;
    if (wrongN < 0.6 * turning.length) continue;
    if (scentWalk(house, { rots: r, mirrors: mirrors0 }).win) continue;
    rots = r;
  }
  if (!rots) throw new Error('scramble');
  house.startRots = rots;
  house.startMirrors = mirrors0;
  return house;
}

/** The house and how many tries it took (0 = the first built). */
export function generateScentCounted(level: ScentLevel, rng: Rng, walls?: number[]): { house: ScentHouse; attempts: number } {
  let err: unknown = null;
  for (let k = 0; k < SCENT_MAX_ATTEMPTS; k++) {
    try {
      return { house: build(level, rng, walls), attempts: k };
    } catch (e) {
      err = e;
    }
  }
  throw new Error(`scent: ${level} failed ${SCENT_MAX_ATTEMPTS} attempts: ${err instanceof Error ? err.message : String(err)}`);
}
export function generateScent(level: ScentLevel, rng: Rng, walls?: number[]): ScentHouse {
  return generateScentCounted(level, rng, walls).house;
}

// ---------------------------------------------------------------- state and moves

export function scentStart(house: ScentHouse): ScentState {
  return { rots: house.startRots.slice(), mirrors: Object.assign({}, house.startMirrors) };
}
export function scentAnswer(house: ScentHouse): ScentState {
  return { rots: new Array<number>(house.size * house.size).fill(0), mirrors: Object.assign({}, house.answerMirrors) };
}
export function scentBeam(house: ScentHouse, state: ScentState): ScentBeamStep[] {
  return house.lantern ? trace(house.size, house.lantern, state.mirrors) : [];
}
export function scentLit(house: ScentHouse, state: ScentState): Set<number> {
  return litOf(house, state.mirrors);
}
export function lanternReport(house: ScentHouse, state: ScentState): ScentReport {
  const lit = scentLit(house, state);
  return { dark: house.dark.length, darkLit: house.dark.filter((d) => lit.has(d)).length, toyLit: house.toys.some((t) => lit.has(t)) };
}
export function scentLanternOk(house: ScentHouse, state: ScentState): boolean {
  return okFor(house, scentLit(house, state));
}
export { scentLanternOk as lanternOk };
export function trayLeft(house: ScentHouse, state: ScentState): number {
  const standing = new Set(house.standing);
  let n = 0;
  for (const k of Object.keys(state.mirrors)) if (!standing.has(+k)) n++;
  return house.trayTotal - n;
}
const darkUnlit = (house: ScentHouse, lit: Set<number>, i: number) => house.dark.includes(i) && !lit.has(i);

function smell(house: ScentHouse, n: number, lit: Set<number>): number {
  const c = house.cells[n];
  switch (c.role) {
    case 'trail':
      return 2;
    case 'door':
    case 'food':
      return 3;
    case 'toy':
      return lit.has(c.toyEnd) ? 3 : 1;
    default:
      return 1;
  }
}

/** Where the dog goes now: strongest smell first (food or a lit toy, then the trail, then anything else). */
export function scentWalk(house: ScentHouse, state: ScentState): ScentWalk {
  const lit = scentLit(house, state);
  const path = [house.start];
  const seen = new Set(path);
  let cur = house.start;
  let win = false;
  for (;;) {
    if (cur === house.goal) {
      win = true;
      break;
    }
    const m = maskOf(house, state, cur);
    let best = -1;
    let bs = 0;
    for (let d = 0; d < 4; d++) {
      if (!(m & bit(d))) continue;
      const n = nbr(house.size, cur, d);
      if (n < 0 || seen.has(n)) continue;
      if (house.walls && house.walls[cur] & bit(d)) continue;
      if (!(maskOf(house, state, n) & bit(opp(d)))) continue;
      const s = smell(house, n, lit);
      if (s > bs) {
        bs = s;
        best = n;
      }
    }
    if (best < 0) break;
    seen.add(best);
    path.push(best);
    cur = best;
  }
  let darkAt = -1;
  for (let k = 1; k < path.length; k++) {
    if (darkUnlit(house, lit, path[k])) {
      darkAt = k;
      break;
    }
  }
  const end = win ? 'goal' : house.cells[cur].item ? 'item' : 'dead-end';
  return { path, win, darkAt, end };
}
export function scentWon(house: ScentHouse, state: ScentState): boolean {
  return scentWalk(house, state).win;
}

/** Apply one move. Returns the new state, or why it was refused. Never mutates its inputs. */
export function scentMove(house: ScentHouse, state: ScentState, move: ScentMove): ScentState | { refused: ScentRefusal } {
  const cellCount = house.cells.length;
  if (move.kind === 'mirror') {
    const i = move.cell;
    if (!(i >= 0 && i < cellCount)) return { refused: 'dog-square' };
    if (!house.lantern) return { refused: 'no-lantern' };
    const m = state.mirrors[i];
    const mirrors = Object.assign({}, state.mirrors);
    if (m) {
      if (house.standing.includes(i)) mirrors[i] = other(m);
      else if (m === '/') mirrors[i] = '\\';
      else delete mirrors[i];
      return { rots: state.rots.slice(), mirrors };
    }
    if (house.cells[i].role !== 'filler') return { refused: 'dog-square' };
    if (trayLeft(house, state) > 0) {
      mirrors[i] = '/';
      return { rots: state.rots.slice(), mirrors };
    }
    return { refused: house.trayTotal ? 'tray-empty' : 'standing-only' };
  }
  const lit = scentLit(house, state);
  const rots = state.rots.slice();
  if (move.kind === 'turn') {
    const i = move.cell;
    if (!(i >= 0 && i < cellCount)) return { refused: 'fixed' };
    if (darkUnlit(house, lit, i)) return { refused: 'dark' };
    const c = house.cells[i];
    if (!c.turns) return { refused: 'fixed' };
    if (c.bell >= 0) return { refused: 'on-bell' };
    rots[i] = (rots[i] + 1) & 3;
    return { rots, mirrors: Object.assign({}, state.mirrors) };
  }
  const cellsOf = house.bells[move.bell];
  if (!cellsOf) return { refused: 'fixed' };
  if (cellsOf.some((i) => darkUnlit(house, lit, i))) return { refused: 'dark' };
  for (const i of cellsOf) rots[i] = (rots[i] + 1) & 3;
  return { rots, mirrors: Object.assign({}, state.mirrors) };
}
export function scentReplay(house: ScentHouse, moves: ScentMove[]): ScentState {
  let s = scentStart(house);
  for (const m of moves) {
    const r = scentMove(house, s, m);
    if (!('refused' in r)) s = r;
  }
  return s;
}
export function scentView(house: ScentHouse, save: ScentSave): ScentState {
  return save.solved ? scentAnswer(house) : scentReplay(house, save.moves);
}

// ---------------------------------------------------------------- hints

/** Moves that bring the mirror on `cell` to `target` (null = none), by simulating the cycle. */
function cycleTo(house: ScentHouse, state: ScentState, cell: number, target: Lean | null): { moves: ScentMove[]; state: ScentState } {
  const moves: ScentMove[] = [];
  let s = state;
  for (let k = 0; k < 4; k++) {
    if ((s.mirrors[cell] ?? null) === target) break;
    const m: ScentMove = { kind: 'mirror', cell };
    const r = scentMove(house, s, m);
    if ('refused' in r) break;
    moves.push(m);
    s = r;
  }
  return { moves, state: s };
}

function lanternHint(house: ScentHouse, state: ScentState): ScentHint | null {
  if (!house.lantern) return null;
  const tr = scentBeam(house, state);
  if (okFor(house, new Set(tr.map((x) => x.cell)))) return null;
  const mk = (i: number): ScentHint => {
    const cur = state.mirrors[i];
    const sol = house.answerMirrors[i];
    const key = 'L' + i;
    if (cur && sol) return { layer: 'lantern', key, cell: i, what: { kind: 'flip', lean: sol }, fix: cycleTo(house, state, i, sol).moves };
    if (cur) return { layer: 'lantern', key, cell: i, what: { kind: 'remove' }, fix: cycleTo(house, state, i, null).moves };
    let s = state;
    const fix: ScentMove[] = [];
    if (trayLeft(house, s) <= 0) {
      const standing = new Set(house.standing);
      const placed = Object.keys(s.mirrors).map(Number).filter((k) => !standing.has(k));
      const k = placed.find((p) => s.mirrors[p] !== house.answerMirrors[p]) ?? placed[0];
      if (k !== undefined) {
        const r = cycleTo(house, s, k, null);
        fix.push(...r.moves);
        s = r.state;
      }
    }
    fix.push(...cycleTo(house, s, i, sol).moves);
    return { layer: 'lantern', key, cell: i, what: { kind: 'place', lean: sol }, fix };
  };
  for (const x of tr) if (state.mirrors[x.cell] !== house.answerMirrors[x.cell]) return mk(x.cell);
  for (const k of Object.keys(house.answerMirrors)) if (state.mirrors[+k] !== house.answerMirrors[+k]) return mk(+k);
  return null;
}

function dogHint(house: ScentHouse, state: ScentState): ScentHint | null {
  const order = house.trail.filter((i) => house.cells[i].turns).concat(house.doors);
  for (const i of order) {
    const sol = house.cells[i].sol;
    if (rotMask(sol, state.rots[i]) === sol) continue;
    const b = house.cells[i].bell;
    const okAfter = (p: number, n: number) => rotMask(house.cells[p].sol, (state.rots[p] + n) & 3) === house.cells[p].sol;
    let n = 0;
    for (let k = 1; k <= 3 && !n; k++) if (b >= 0 ? house.bells[b].every((p) => okAfter(p, k)) : okAfter(i, k)) n = k;
    if (!n) for (let k = 1; k <= 3 && !n; k++) if (okAfter(i, k)) n = k;
    n = n || 1;
    const move: ScentMove = b >= 0 ? { kind: 'pull', bell: b } : { kind: 'turn', cell: i };
    return { layer: 'dog', key: 'D' + i, cell: i, what: { kind: 'turns', n, bell: b }, fix: Array.from({ length: n }, () => move) };
  }
  return null;
}

/** The next thing the cat would point at: the lantern when it is wrong (or asked for), else the dog's pieces. */
export function scentHint(house: ScentHouse, state: ScentState, mode: 'lantern' | 'dog'): ScentHint | null {
  const wantLantern = !!house.lantern && (mode === 'lantern' || !scentLanternOk(house, state));
  return (wantLantern ? lanternHint(house, state) : null) ?? dogHint(house, state);
}
