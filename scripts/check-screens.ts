// Checks `#dev` pages at phone size: sideways scroll, touch targets under 44px
// and uncaught errors, with a screenshot of each in test-results-screens/. Run with:
//   node scripts/check-screens.ts <dev-page-id...> [--url http://localhost:5173] [--no-shots]
// Without --url it starts its own Vite server and stops it at the end.
// A load/<scenario> id is loaded ("Load it") and the game it opens is checked.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, type Browser, type BrowserContextOptions, type Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { measureScreen } from '../e2e/rules.ts';
import { DEV_PAGES } from '../src/dev/previews.ts';

const USAGE = 'usage: node scripts/check-screens.ts <dev-page-id...> [--url http://localhost:5173] [--no-shots]';
const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SHOTS = join(ROOT, 'test-results-screens');
const AT_ONCE = 4;

/** Her phone, as in playwright.config.ts `use`, at scale 2 for smaller images. */
const PHONE: BrowserContextOptions = {
  viewport: { width: 360, height: 780 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2,
  reducedMotion: 'reduce',
  serviceWorkers: 'block',
};

function fail(message: string): never {
  console.error(message);
  process.exit(2);
}

const ids: string[] = [];
let url: string | undefined;
let shots = true;
const argv = process.argv.slice(2);
for (let i = 0; i < argv.length; i++) {
  if (argv[i] === '--no-shots') shots = false;
  else if (argv[i] === '--url') url = argv[++i] ?? fail(USAGE);
  else if (argv[i].startsWith('--')) fail(USAGE);
  else ids.push(argv[i]);
}
if (!ids.length) fail(USAGE);
const unknown = ids.filter((id) => !id.startsWith('load/') && !DEV_PAGES.some((p) => p.id === id));
if (unknown.length) fail(`unknown dev page: ${unknown.join(', ')} (ids are in src/dev/previews.ts)`);

async function settle(page: Page): Promise<void> {
  await page.waitForLoadState('networkidle');
  // A blank page would pass every check, so wait until something is written on it.
  await page.waitForFunction(() => document.body.innerText.trim() !== '', undefined, { timeout: 10_000 });
  // Some books build their case after opening.
  await page.getByText('Laying out the cards').waitFor({ state: 'hidden' });
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  await page.waitForTimeout(500);
}

/** The offenders for one id; empty means it passes. */
async function check(browser: Browser, base: string, id: string): Promise<{ problems: string[]; shot?: string }> {
  const context = await browser.newContext(PHONE);
  const problems: string[] = [];
  let shot: string | undefined;
  try {
    const page = await context.newPage();
    page.on('pageerror', (e) => problems.push(`page error: ${e.message.split('\n')[0]}`));
    try {
      await page.goto(`${base}/#dev/${id}`);
      await settle(page);
      if (id.startsWith('load/')) {
        // Loading changes the hash, and the app reloads itself on that.
        const reloaded = page.waitForEvent('load');
        reloaded.catch(() => {}); // Not awaited when the click fails.
        await page.getByRole('button', { name: 'Load it' }).click({ timeout: 5000 });
        await reloaded;
        await settle(page);
      }
      const { scrollW, innerW, small } = await measureScreen(page);
      if (scrollW > innerW) problems.push(`sideways scroll: ${scrollW} > ${innerW}`);
      problems.push(...small.map((o) => `under 44px: ${o.tag} "${o.name}" ${o.w}x${o.h}`));
    } catch (e) {
      problems.push(`could not check: ${(e as Error).message.split('\n')[0]}`);
    }
    if (shots) {
      const file = join(SHOTS, `${id.replace(/[^\w.-]/g, '_')}.png`);
      await page.screenshot({ path: file });
      shot = relative(process.cwd(), file);
    }
  } finally {
    await context.close();
  }
  return { problems, shot };
}

let server: ViteDevServer | undefined;
let browser: Browser | undefined;
let failed = 0;
try {
  if (!url) {
    const port = Number(execFileSync(process.execPath, [join(ROOT, 'scripts/free-port.ts')], { encoding: 'utf8' }));
    // In this process, so it can't outlive the script.
    server = await createServer({ root: ROOT, logLevel: 'error', server: { port, strictPort: true } });
    await server.listen();
    url = `http://localhost:${port}`;
  }
  if (shots) mkdirSync(SHOTS, { recursive: true });
  browser = await chromium.launch();
  // A few pages at a time, reported in the order given.
  const chrome = browser;
  const base = url.replace(/\/+$/, '');
  const results: Awaited<ReturnType<typeof check>>[] = [];
  let next = 0;
  const worker = async (): Promise<void> => {
    while (next < ids.length) {
      const i = next++;
      results[i] = await check(chrome, base, ids[i]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(AT_ONCE, ids.length) }, worker));
  for (const [i, id] of ids.entries()) {
    const { problems, shot } = results[i];
    if (problems.length) failed++;
    console.log(`${problems.length ? 'FAIL' : 'pass'}  ${id}${shot ? `  ${shot}` : ''}`);
    for (const p of problems) console.log(`  ${p}`);
  }
} finally {
  await browser?.close();
  await server?.close();
}
process.exitCode = failed ? 1 : 0;
