import { readFileSync } from 'node:fs';
import { content } from '../src/content/index.ts';
import { caseFor, parseCaseCode } from '../src/engine/caseRef.ts';
import { Rng } from '../src/engine/rng.ts';
import { PLAY_VERSION } from '../src/game/saveGuards.ts';
import { emptyProgress } from '../src/game/state.ts';
import { generateCreaky } from '../src/games/creaky.ts';
import { expect, test } from './fixtures.ts';
import { checkScreen } from './rules.ts';

const PREFIX = /const PREFIX = '([^']+)'/.exec(readFileSync(new URL('../src/game/storage.ts', import.meta.url), 'utf8'))?.[1];
if (!PREFIX) throw new Error('No PREFIX in src/game/storage.ts');
const KEY = `${PREFIX}quick`;

// A picked case with an easy floor, and two boards beside her start: a safe one to step on, another to cross out.
const ref = parseCaseCode('E28W6+WKL')!;
const spec = caseFor(content, ref).games.find((g) => g.kind === 'creaky')!;
const floor = generateCreaky(spec.level!, new Rng(spec.seed));
const n = floor.n;
const beside = Array.from({ length: n * n }, (_, i) => i).filter((i) => Math.abs((i % n) - (floor.her % n)) + Math.abs(Math.floor(i / n) - Math.floor(floor.her / n)) === 1);
const step = beside.find((i) => !floor.creaks.includes(i))!;
const mark = beside.find((i) => i !== step)!;
const at = (i: number) => new RegExp(`^Row ${Math.floor(i / n) + 1}, column ${(i % n) + 1}: `);

test('creaky floorboards in a picked case: step, cross, reload, Solve gives the clues', async ({ page }) => {
  await page.addInitScript(
    ({ key, value }) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    },
    { key: KEY, value: JSON.stringify({ ref, progress: emptyProgress(), historyId: 'h-e2e', playVersion: PLAY_VERSION }) },
  );
  const row = page.getByRole('button', { name: /^Creaky floorboards, / });
  await page.goto('/#shelf');
  await page.getByRole('link', { name: /Your case, .*: continue/ }).click();
  await page.getByRole('button', { name: 'Find a clue' }).click();
  await row.click();
  const paper = page.getByTestId('puzzle-page');
  await paper.getByRole('button', { name: at(step) }).click();
  await paper.getByRole('button', { name: 'Cross boards out' }).click();
  await paper.getByRole('button', { name: at(mark) }).click();
  const stepped = paper.getByRole('button', { name: at(step) });
  const crossed = paper.getByRole('button', { name: at(mark) });
  await expect(crossed).toHaveAccessibleName(/crossed out/);
  await expect(stepped).not.toHaveAccessibleName(/covered/);
  const names = [await stepped.getAttribute('aria-label'), await crossed.getAttribute('aria-label')];
  await checkScreen(page, 'creaky floorboards in a case');

  await page.reload();
  // Back on the shelf; her book reopens at its list of puzzles.
  await page.getByRole('link', { name: /Your case, .*: continue/ }).click();
  await row.click();
  await expect(stepped).toHaveAttribute('aria-label', names[0]!);
  await expect(crossed).toHaveAttribute('aria-label', names[1]!);

  await paper.getByRole('button', { name: 'Solve', exact: true }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Solve it' }).click();
  await expect(paper.getByText(/^Solved by /)).toBeVisible();
  await expect(paper.locator('li')).toHaveCount(spec.clues.length);
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)!), KEY);
  expect(saved.progress.games.creaky.status).toBe('revealed');
  expect(saved.progress.games.creaky.data.moves).toHaveLength(2);
});
