// Writes generated cases as JSON lines, and diffs two such dumps, to see WHAT a
// change did to cases (golden.json only says that one changed). Run with:
//   node scripts/dump-cases.ts [play|quick|campaign|preset] [--difficulty easy|medium|hard] [--count N] [--out file]
//   node scripts/dump-cases.ts --diff before.jsonl after.jsonl
// Without --count it dumps the golden refs. --diff exits 1 when anything differs.
import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { content } from '../src/content/index.ts';
import { campaignRound } from '../src/engine/campaign.ts';
import { caseCode, caseFor, codeFor, type Cast, type PlayRef, type QuickRef } from '../src/engine/caseRef.ts';
import { generateCase } from '../src/engine/generate.ts';
import { goldenRefs, stableJson } from '../src/engine/golden.ts';
import { DIFFICULTIES, LENGTHS, PRESETS } from '../src/engine/settings.ts';
import type { Case, Difficulty } from '../src/engine/types.ts';

const MODES = ['play', 'quick', 'campaign', 'preset'] as const;
export type Mode = (typeof MODES)[number];

export type Args =
  | { kind: 'dump'; mode?: Mode; difficulty?: Difficulty; count?: number; out?: string }
  | { kind: 'diff'; before: string; after: string }
  | { kind: 'error'; message: string };

export const USAGE =
  'usage: node scripts/dump-cases.ts [play|quick|campaign|preset] [--difficulty easy|medium|hard] [--count N] [--out file] | --diff before.jsonl after.jsonl';

export function parseArgs(argv: readonly string[]): Args {
  const error = (message: string): Args => ({ kind: 'error', message });
  if (argv[0] === '--diff') {
    return argv.length === 3 ? { kind: 'diff', before: argv[1], after: argv[2] } : error('--diff takes two files');
  }
  const out: Extract<Args, { kind: 'dump' }> = { kind: 'dump' };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--difficulty' || a === '--count' || a === '--out') {
      const value = argv[++i];
      if (value === undefined || value.startsWith('--')) return error(`${a} needs a value`);
      if (a === '--out') out.out = value;
      else if (a === '--count') {
        if (!/^[1-9]\d*$/.test(value)) return error('--count must be a whole number above 0');
        out.count = Number(value);
      } else {
        if (!(DIFFICULTIES as readonly string[]).includes(value)) return error(`unknown difficulty "${value}"`);
        out.difficulty = value as Difficulty;
      }
    } else if ((MODES as readonly string[]).includes(a) && !out.mode) out.mode = a as Mode;
    else return error(`unknown argument "${a}"`);
  }
  if (out.count && !out.mode) return error('--count needs a mode');
  if (out.mode === 'play' && out.difficulty) return error('--difficulty does not apply to play (the code rolls it)');
  return out;
}

const PREFIX: Record<Mode, string> = { play: 'play-', quick: 'quick-', campaign: 'campaign-', preset: 'case-' };
const LETTERS: Record<string, Difficulty> = { E: 'easy', M: 'medium', H: 'hard' };

/** The difficulty a golden label names; null for Play, whose code rolls it. */
export function labelDifficulty(label: string): Difficulty | null {
  if (label.startsWith('play-')) return null;
  if (label.startsWith('quick-')) return LETTERS[label.split('-')[2]?.[0] ?? ''] ?? null;
  return (/-(easy|medium|hard)(-|$)/.exec(label)?.[1] as Difficulty | undefined) ?? null;
}

export const wanted = (label: string, mode?: Mode, difficulty?: Difficulty): boolean =>
  (!mode || label.startsWith(PREFIX[mode])) && (!difficulty || labelDifficulty(label) === difficulty);

/** `count` refs of one mode, seeded with the same strides golden.ts uses. */
function countedRefs(mode: Mode, count: number, difficulty?: Difficulty): [string, () => Case][] {
  const levels = difficulty ? [difficulty] : DIFFICULTIES;
  const casts: Cast[] = ['classic', 'big'];
  const quick = levels.flatMap((d) => LENGTHS.flatMap((length) => casts.map((cast) => ({ difficulty: d, length, cast }))));
  return Array.from({ length: count }, (_, k): [string, () => Case] => {
    const i = k + 1;
    const d = levels[k % levels.length];
    if (mode === 'preset') return [`case-${i}-${d}`, () => generateCase(content, i, PRESETS[d])];
    if (mode === 'campaign') {
      const code = codeFor(i * 2_654_435);
      return [`campaign-${code}-${d}-round1`, () => campaignRound(content, { mode: 'campaign', code, difficulty: d }, [])];
    }
    const ref: PlayRef | QuickRef =
      mode === 'play' ? { mode, code: codeFor(i * 1_215_773) } : { mode, code: codeFor(i * 3_141_592), ...quick[k % quick.length] };
    return [`${mode}-${caseCode(ref)}`, () => caseFor(content, ref)];
  });
}

export interface Change {
  path: string;
  before: unknown;
  after: unknown;
}

const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object';

/** The paths at which two JSON values differ; a key on one side only is `undefined` on the other. */
export function diffPaths(before: unknown, after: unknown, path = ''): Change[] {
  if (before === after) return [];
  if (!isObject(before) || !isObject(after) || Array.isArray(before) !== Array.isArray(after)) return [{ path, before, after }];
  const array = Array.isArray(before);
  const keys = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  if (!array) keys.sort();
  return keys.flatMap((k) => diffPaths(before[k], after[k], array ? `${path}[${k}]` : path ? `${path}.${k}` : k));
}

const SHOWN = 40;

/** A value cut short for a diff line, starting near `from` so the part that differs shows. */
function short(value: unknown, from: number): string {
  if (value === undefined) return '(absent)';
  const s = stableJson(value);
  if (s.length <= SHOWN) return s;
  const start = Math.max(0, Math.min(from - 10, s.length - SHOWN));
  return `${start ? '…' : ''}${s.slice(start, start + SHOWN)}${start + SHOWN < s.length ? '…' : ''}`;
}

export function describeChange({ path, before, after }: Change): string {
  const a = before === undefined ? '' : stableJson(before);
  const b = after === undefined ? '' : stableJson(after);
  let same = 0;
  while (same < a.length && a[same] === b[same]) same++;
  return `${path || '(whole case)'}: ${short(before, same)} -> ${short(after, same)}`;
}

const MAX_REFS = 20;
const MAX_PATHS = 8;

/** The report for two dumps (label to case), and whether they differ. */
export function diffReport(before: Map<string, unknown>, after: Map<string, unknown>): { lines: string[]; differs: boolean } {
  const onlyBefore = [...before.keys()].filter((ref) => !after.has(ref));
  const onlyAfter = [...after.keys()].filter((ref) => !before.has(ref));
  const both = [...before.keys()].filter((ref) => after.has(ref));
  const changed = both
    .map((ref) => ({ ref, changes: diffPaths(before.get(ref), after.get(ref)) }))
    .filter((r) => r.changes.length);
  const lines: string[] = [];
  for (const { ref, changes } of changed.slice(0, MAX_REFS)) {
    lines.push(ref, ...changes.slice(0, MAX_PATHS).map((c) => `  ${describeChange(c)}`));
    if (changes.length > MAX_PATHS) lines.push(`  (+${changes.length - MAX_PATHS} more paths)`);
  }
  if (changed.length > MAX_REFS) lines.push(`(+${changed.length - MAX_REFS} more changed refs)`);
  for (const [title, refs] of [['only in before', onlyBefore], ['only in after', onlyAfter]] as const) {
    if (!refs.length) continue;
    const more = refs.length > MAX_REFS ? ` (+${refs.length - MAX_REFS} more)` : '';
    lines.push(`${title}: ${refs.slice(0, MAX_REFS).join(', ')}${more}`);
  }
  lines.push(`${changed.length} changed, ${both.length - changed.length} identical, ${onlyBefore.length} only in before, ${onlyAfter.length} only in after`);
  return { lines, differs: changed.length + onlyBefore.length + onlyAfter.length > 0 };
}

function readDump(file: string): Map<string, unknown> {
  // PowerShell's `>` writes UTF-16 with a byte order mark; take that too.
  const bytes = readFileSync(file);
  const text = bytes[0] === 0xff && bytes[1] === 0xfe ? bytes.toString('utf16le') : bytes.toString('utf8');
  const lines = text.replace(/^\uFEFF/, '').split('\n').filter((l) => l.trim());
  return new Map(lines.map((l) => {
    const { ref, case: c } = JSON.parse(l) as { ref: string; case: unknown };
    return [ref, c];
  }));
}

function main(args: Args): number {
  if (args.kind === 'error') {
    console.error(`${args.message}; ${USAGE}`);
    return 2;
  }
  if (args.kind === 'diff') {
    let dumps: Map<string, unknown>[];
    try {
      dumps = [args.before, args.after].map(readDump);
    } catch (e) {
      console.error(`cannot read dump: ${(e as Error).message}`);
      return 2;
    }
    const { lines, differs } = diffReport(dumps[0], dumps[1]);
    console.log(lines.join('\n'));
    return differs ? 1 : 0;
  }
  const { mode, difficulty, count, out } = args;
  const refs =
    mode && count
      ? countedRefs(mode, count, difficulty)
      : Object.entries(goldenRefs())
          .filter(([label]) => wanted(label, mode, difficulty))
          .sort(([a], [b]) => (a < b ? -1 : 1));
  const lines = refs.map(([ref, build]) => {
    try {
      return stableJson({ ref, case: build() }) + '\n';
    } catch (e) {
      console.error(`failed to build ${ref}`);
      throw e;
    }
  });
  if (out) writeFileSync(out, lines.join(''));
  else process.stdout.write(lines.join(''));
  console.error(`${lines.length} cases${out ? ` written to ${out}` : ''}`);
  return 0;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) process.exitCode = main(parseArgs(process.argv.slice(2)));
