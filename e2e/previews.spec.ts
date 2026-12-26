import { test, expect } from './fixtures.ts';
import { checkScreen } from './rules.ts';
import { centre, touchDrag } from './touch.ts';

// The #dev/<id> previews (src/dev/CLAUDE.md): each opens straight onto its screen and obeys the layout rules.

test('next-murder preview', async ({ page }) => {
  await page.goto('/#dev/next-murder');
  await expect(page.getByText("wasn't the killer")).toBeVisible();
  await checkScreen(page, 'preview next-murder');
});

test('hints preview', async ({ page }) => {
  await page.goto('/#dev/hints');
  await expect(page.getByRole('heading', { name: 'The Butler is in the chair' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Ask .* for a hint$/ }).first()).toBeVisible();
  await expect(page.getByRole('status')).toContainText('sits on a mark');
  await checkScreen(page, 'preview hints');
});

test('escaped preview', async ({ page }) => {
  await page.goto('/#dev/escaped');
  await expect(page.getByText('The killer got away')).toBeVisible();
  await checkScreen(page, 'preview escaped');
});

test('summation preview', async ({ page }) => {
  await page.goto('/#dev/summation');
  await expect(page.getByTestId('summation-count')).toHaveText('3 of 7');
  await expect(page.getByRole('button', { name: 'Next' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Skip' })).toBeVisible();
  await expect(page.getByText(/^You knew this|^You never found this out|^You worked this out/)).toBeVisible();
  await checkScreen(page, 'preview summation');
});

test('summation-skip preview', async ({ page }) => {
  await page.goto('/#dev/summation-skip');
  await expect(page.getByRole('heading', { name: 'Are you sure?' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Keep watching' })).toBeVisible();
  await checkScreen(page, 'preview summation-skip');
});

test('guess-now preview', async ({ page }) => {
  await page.goto('/#dev/guess-now');
  await expect(page.getByText('Guess now?', { exact: true })).toBeVisible();
  await checkScreen(page, 'preview guess-now');
});

test('time-card preview', async ({ page }) => {
  await page.goto('/#dev/time-card');
  await expect(page.getByText('10:30')).toBeVisible();
  await checkScreen(page, 'preview time-card');
});

test('explore preview', async ({ page }) => {
  await page.goto('/#dev/explore');
  await expect(page.locator('.floorplan')).toBeVisible();
  await expect(page.locator('.case-title p')).toContainText('9:00');
  await checkScreen(page, 'preview explore');
});

test('midnight preview', async ({ page }) => {
  await page.goto('/#dev/midnight');
  await expect(page.getByRole('heading', { name: 'Midnight', level: 1 })).toBeVisible();
  await expect(page.locator('.room-list.greyed')).toBeVisible();
  await checkScreen(page, 'preview midnight');
});

test('you-sheet preview', async ({ page }) => {
  await page.goto('/#dev/you-sheet');
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'You' })).toBeVisible();
  await expect(page.getByText(/\d+ of \d+ clues found/)).toBeVisible();
  await checkScreen(page, 'preview you-sheet');
});

test('houses preview', async ({ page }) => {
  await page.goto('/#dev/houses');
  await expect(page.getByRole('heading', { name: 'The Courtyard House' })).toBeVisible();
  await expect(page.locator('.door-gap').first()).toBeVisible();
  await expect(page.getByRole('heading', { name: 'long/m270' })).toBeAttached();
  await expect(page.getByRole('heading', { name: 'tlodge/r90' })).toBeAttached();
  await checkScreen(page, 'preview houses');
});

test('motives preview', async ({ page }) => {
  await page.goto('/#dev/motives');
  await expect(page.getByRole('heading', { name: 'Motive threads' })).toBeVisible();
  await page.getByRole('button', { name: 'Hear all' }).click();
  await expect(page.locator('ol.talk-log li').first()).toBeVisible();
  await page.getByRole('combobox', { name: /Victim/ }).selectOption({ index: 1 });
  await checkScreen(page, 'preview motives');
});

test('portraits preview', async ({ page }) => {
  await page.goto('/#dev/portraits');
  await expect(page.locator('.pg-art svg').first()).toBeVisible();
  await checkScreen(page, 'preview portraits');
});

test('dogfight preview', async ({ page }) => {
  await page.goto('/#dev/dogfight');
  await expect(page.getByRole('heading', { name: 'Dog fight states' })).toBeVisible();
  await checkScreen(page, 'preview dogfight');
});

test('housekeeper preview', async ({ page }) => {
  await page.goto('/#dev/housekeeper');
  await expect(page.getByRole('heading', { name: '8:00' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Send them' })).toBeDisabled();
  await checkScreen(page, 'preview housekeeper');
});

test('scent tutorial preview', async ({ page }) => {
  await page.goto('/#dev/scent-tutorial');
  const tut = page.getByTestId('scent-tutorial');
  await expect(tut).toHaveAttribute('data-step', '1');
  await expect(page.getByRole('status').first()).toContainText('too dark to see');
  await expect(page.getByTestId('scent-lesson-pulse')).toHaveCount(1);
  await expect(page.getByRole('button', { name: /for a hint/ })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Solve' })).toHaveCount(0);
  await checkScreen(page, 'preview scent tutorial');
  const sq = (r: number, c: number) => page.getByRole('button', { name: `Row ${r}, column ${c}` });
  await sq(4, 2).click();
  await expect(tut).toHaveAttribute('data-step', '2');
  await sq(1, 2).click();
  await expect(tut).toHaveAttribute('data-step', '3');
  await sq(2, 2).click();
  await sq(2, 3).click();
  await expect(tut).toHaveAttribute('data-step', 'done');
  await page.getByRole('button', { name: 'Now your house' }).click();
  await expect(page.getByRole('button', { name: 'How to play' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Off you go' })).toBeVisible();
  await page.getByRole('button', { name: 'How to play' }).click();
  await expect(tut).toHaveAttribute('data-step', '1');
});

test('scent preview', async ({ page }) => {
  // Seen already, so Medium and Hard open straight on the board.
  await page.addInitScript(() => localStorage.setItem('brain-training:v12:scentTutorialSeen', 'true'));
  await page.goto('/#dev/scent');
  await expect(page.getByRole('heading', { name: 'Follow the scent' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Off you go' })).toBeVisible();
  await expect(page.getByRole('group', { name: 'The house' })).toBeVisible();
  await checkScreen(page, 'preview scent easy');
  await page.getByRole('button', { name: 'Hard' }).click();
  await expect(page.getByRole('button', { name: 'Lantern' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Ask .* for a hint/ })).toBeVisible();
  await checkScreen(page, 'preview scent hard');
  await page.getByRole('button', { name: 'Solve' }).click();
  await page.getByRole('button', { name: 'Show me' }).click();
  await page.getByRole('button', { name: 'Off you go' }).click();
  await expect(page.getByTestId('scent-result')).toHaveText('Answer shown');
  await expect(page.getByRole('status').first()).toContainText('Found it');
});

test('shelf-ribbons preview', async ({ page }) => {
  await page.goto('/#dev/shelf-ribbons');
  await expect(page.getByRole('heading', { name: 'Find a clue' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Map' })).toBeVisible();
  await checkScreen(page, 'preview shelf-ribbons');
});

test('shelf-campaign preview', async ({ page }) => {
  await page.goto('/#dev/shelf-campaign');
  await expect(page.getByRole('heading', { name: 'Chapter one: 9pm' })).toBeVisible();
  await expect(page.getByText(/^You are in the /)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Plan' })).toBeVisible();
  await expect(page.getByRole('img', { name: '3 accusations left' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Walk to' })).toBeVisible();
  await checkScreen(page, 'preview shelf-campaign');
});

test('shelf-campaign-title preview', async ({ page }) => {
  await page.goto('/#dev/shelf-campaign-title');
  await expect(page.getByTestId('campaign-title')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Medium' })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByRole('button', { name: 'Break the seal' })).toBeVisible();
  await checkScreen(page, 'preview shelf-campaign-title');
});

test('shelf-campaign-opening previews', async ({ page }) => {
  await page.goto('/#dev/shelf-campaign-opening');
  await expect(page.getByTestId('campaign-opening')).toBeVisible();
  await expect(page.getByTestId('opening-count')).toContainText('2 of');
  await checkScreen(page, 'preview shelf-campaign-opening');
  await page.goto('/#dev/shelf-campaign-opening-talk');
  await expect(page.getByTestId('opening-spread')).toBeVisible();
  await expect(page.getByText('New clue').first()).toBeVisible();
  await checkScreen(page, 'preview shelf-campaign-opening-talk');
});

test('shelf-campaign-midnight preview', async ({ page }) => {
  await page.goto('/#dev/shelf-campaign-midnight');
  await expect(page.getByRole('heading', { name: 'Chapter two: Midnight' })).toBeVisible();
  await expect(page.getByRole('img', { name: '2 accusations left' })).toBeVisible();
  await expect(page.getByRole('button', { name: /, won$/ })).toBeVisible();
  await checkScreen(page, 'preview shelf-campaign-midnight');
});

test('shelf-campaign-plan preview', async ({ page }) => {
  await page.goto('/#dev/shelf-campaign-plan');
  await expect(page.getByTestId('campaign-plan')).toBeVisible();
  await expect(page.getByText('The house tonight')).toBeVisible();
  await expect(page.getByRole('button', { name: /, you are here/ })).toBeVisible();
  await checkScreen(page, 'preview shelf-campaign-plan');
});

test('shelf-campaign-talk preview', async ({ page }) => {
  await page.goto('/#dev/shelf-campaign-talk');
  const spread = page.getByTestId('talk-spread');
  await expect(spread).toBeVisible();
  await expect(spread.getByRole('tab', { name: 'Talk' })).toHaveAttribute('aria-selected', 'true');
  await expect(spread.getByText('You', { exact: true })).toBeVisible();
  await checkScreen(page, 'preview shelf-campaign-talk');
});

test('shelf-find-a-clue preview', async ({ page }) => {
  await page.goto('/#dev/shelf-find-a-clue');
  await expect(page.getByRole('heading', { name: 'Find a clue' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Hide finished (3)' })).toBeVisible();
  await expect(page.getByRole('button', { name: /, won, 2 hints$/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /, solved by the cat$/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Final puzzle, page \d+, locked/ })).toBeDisabled();
  await checkScreen(page, 'preview shelf-find-a-clue');
});

test('shelf-labels preview', async ({ page }) => {
  await page.goto('/#dev/shelf-labels');
  await expect(page.getByRole('heading', { name: 'Puzzle labels' })).toBeVisible();
  await expect(page.getByTestId('label-finale').first()).toContainText('Locked');
  await expect(page.getByTestId('label-wordle').first()).toBeVisible();
  await checkScreen(page, 'preview shelf-labels');
});

test('shelf-tin preview', async ({ page }) => {
  await page.goto('/#dev/shelf-tin');
  await expect(page.getByRole('button', { name: 'Stick them in' })).toBeEnabled();
  await expect(page.getByTestId('tin-count')).toHaveText('4 of 7 lifted');
  await checkScreen(page, 'preview shelf-tin');
});

test('shelf-guest-book previews', async ({ page }) => {
  await page.goto('/#dev/shelf-guest-book');
  await expect(page.getByRole('heading', { name: 'Guest book', level: 1 })).toBeVisible();
  await expect(page.getByTestId('guest-signature').first()).toBeVisible();
  await expect(page.getByText('left before dessert')).toBeVisible();
  await checkScreen(page, 'preview shelf-guest-book');
  await page.goto('/#dev/shelf-guest-book-empty');
  await expect(page.getByText('No one has signed yet.')).toBeVisible();
  await checkScreen(page, 'preview shelf-guest-book-empty');
});

test('an unknown preview lists the real ones', async ({ page }) => {
  await page.goto('/#dev/nope');
  await expect(page.getByRole('link', { name: 'next-murder' })).toBeVisible();
});

for (const id of ['opening', 'opening-midway', 'opening-cat', 'opening-skip']) {
  test(`${id} preview`, async ({ page }) => {
    await page.goto(`/#dev/${id}`);
    await expect(page.getByTestId('opening-scene')).toBeVisible();
    if (id === 'opening') await expect(page.getByTestId('opening-count')).toContainText('0 of');
    if (id === 'opening-midway') await expect(page.getByTestId('opening-person')).toBeVisible();
    if (id === 'opening-cat') await expect(page.getByTestId('opening-cat')).toBeVisible();
    if (id === 'opening-skip') await expect(page.getByRole('dialog', { name: 'Skipped' })).toBeVisible();
    await checkScreen(page, `preview ${id}`);
  });
}

test('shelf-puzzle previews', async ({ page }) => {
  await page.goto('/#dev/shelf-puzzle');
  await expect(page.getByRole('button', { name: 'Solve', exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back to the puzzles' })).toBeVisible();
  await checkScreen(page, 'preview shelf-puzzle');
  await page.goto('/#dev/shelf-puzzle-won');
  await expect(page.getByRole('button', { name: 'Back to the puzzles' }).last()).toBeVisible();
  await expect(page.getByText(/^Solved by /)).toHaveCount(0);
  await checkScreen(page, 'preview shelf-puzzle-won');
  await page.goto('/#dev/shelf-puzzle-revealed');
  await expect(page.getByText(/^Solved by /)).toBeVisible();
  await checkScreen(page, 'preview shelf-puzzle-revealed');
});

test('shelf-notebook previews', async ({ page }) => {
  await page.goto('/#dev/shelf-notebook');
  await expect(page.getByRole('button', { name: /^Notebook · (\d+ of \d+ to use|all clues used)$/ })).toBeVisible();
  await checkScreen(page, 'preview shelf-notebook');
  await page.goto('/#dev/shelf-notebook-subject');
  await expect(page.getByRole('button', { name: /^‹ Guests$/ })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Move their counter' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Accuse / })).toBeVisible();
  await checkScreen(page, 'preview shelf-notebook-subject');
});

test('shelf-notebook-grid preview', async ({ page }) => {
  await page.goto('/#dev/shelf-notebook-grid');
  await expect(page.getByRole('navigation', { name: 'Notebook pages' }).getByRole('button', { name: 'Grid' })).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('button', { name: /^Ask .* for a hint$/ })).toBeVisible();
  await checkScreen(page, 'preview shelf-notebook-grid');
});

test('shelf-notebook-grid sheet previews', async ({ page }) => {
  await page.goto('/#dev/shelf-notebook-grid-clues');
  await expect(page.getByRole('region', { name: 'Clues and house' }).getByRole('button', { name: 'Close' })).toBeVisible();
  await checkScreen(page, 'preview shelf-notebook-grid-clues');
  await page.goto('/#dev/shelf-notebook-grid-house');
  await expect(page.getByText('Tap a room to see the clues about it.')).toBeVisible();
  await checkScreen(page, 'preview shelf-notebook-grid-house');
});

async function noSideways(page: import('@playwright/test').Page, label: string) {
  const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
  expect(w[0], `${label}: sideways scroll`).toBeLessThanOrEqual(w[1]);
}

test('shelf-map previews', async ({ page }) => {
  await page.goto('/#dev/shelf-map');
  await expect(page.getByText('The house, after dinner')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Notebook · / })).toBeVisible();
  await noSideways(page, 'preview shelf-map');
  await page.goto('/#dev/shelf-map-subject');
  await expect(page.getByRole('heading', { name: 'Move their counter' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Accuse / })).toBeVisible();
  await expect(page.locator('[data-ringed]')).toHaveCount(1);
  await noSideways(page, 'preview shelf-map-subject');
  // The notebook's own buttons keep the 44px rule (the map's counters and weapons are 35px by design; the plate adds touch area).
  await expect.poll(() => page.getByRole('region', { name: 'Your notebook' }).getByRole('button').evaluateAll((els) => els.filter((e) => e.getBoundingClientRect().height < 44).length)).toBe(0);
});

test('shelf-answer previews', async ({ page }) => {
  await page.goto('/#dev/shelf-answer');
  await expect(page.getByText('1 of 2 right. Keep digging.')).toBeVisible();
  await expect(page.getByText('Right now: Sharp eye')).toBeVisible();
  await checkScreen(page, 'preview shelf-answer');
  await page.goto('/#dev/shelf-answer-solved');
  await expect(page.getByText('Case closed')).toBeVisible();
  await expect(page.getByTestId('rank')).toHaveText('Sharp eye');
  await expect(page.getByRole('button', { name: 'Walk through the night' })).toBeVisible();
  await checkScreen(page, 'preview shelf-answer-solved');

  await page.goto('/#dev/shelf-night');
  await expect(page.getByTestId('summation-count')).toContainText(/^\d+ of \d+$/);
  await expect(page.getByText(/^Your clue: /)).toBeVisible();
  await checkScreen(page, 'preview shelf-night');
});

test.describe('shelf-clue-slip preview', () => {
  // The slips are an animation: they are skipped under reduced motion (the line just changes).
  test.use({ reducedMotion: 'no-preference' });
  test('the line holds until the slips land, then changes', async ({ page }) => {
    await page.goto('/#dev/shelf-clue-slip');
    await expect(page.getByRole('button', { name: 'Notebook · no clues yet' })).toBeVisible();
    await expect(page.getByRole('button', { name: /^Notebook · \d+ of \d+ to use$/ })).toBeVisible({ timeout: 4000 });
    await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible();
    await noSideways(page, 'preview shelf-clue-slip');
    await expect(page.locator('body > span[aria-hidden="true"]')).toHaveCount(0);
  });
});

test('shelf-new-case preview',async ({ page }) => {
  await page.goto('/#dev/shelf-new-case');
  await expect(page.getByRole('button', { name: 'Find a clue' })).toBeVisible();
  await checkScreen(page, 'preview shelf-new-case');
});

test('shelf-notebook-jigsaw preview', async ({ page }) => {
  await page.goto('/#dev/shelf-notebook-jigsaw');
  const tabs = page.getByRole('navigation', { name: 'Notebook pages' });
  await expect(tabs.getByRole('button', { name: 'Jigsaw' })).toHaveAttribute('aria-current', 'page');
  await expect(tabs.getByRole('button', { name: 'Grid' })).toHaveCount(0);
  await expect(page.locator('.cb-tray')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});

test('case-board preview', async ({ page }) => {
  await page.goto('/#dev/case-board');
  await expect(page.getByRole('button', { name: /^Noticed in the .+: / }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Noticed somewhere: / }).first()).toBeVisible();
  await expect(page.getByRole('button', { name: /^Clues on the board \(\d+\)$/ })).toBeVisible();
  await checkScreen(page, 'preview case-board');
});

test('shelf-campaign-answer preview', async ({ page }) => {
  await page.goto('/#dev/shelf-campaign-answer');
  await expect(page.getByRole('region', { name: /: Answer$/ })).toBeVisible();
  await expect(page.getByText('Fill in the blanks')).toBeVisible();
  await expect(page.getByRole('button', { name: /^Who: (?!choose)/ })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Fill both blanks first' })).toBeDisabled();
  await checkScreen(page, 'preview shelf-campaign-answer');
});

test('shelf-campaign-question preview', async ({ page }) => {
  await page.goto('/#dev/shelf-campaign-question');
  const spread = page.getByTestId('question-spread');
  await expect(spread).toBeVisible();
  await expect(spread.getByText('You', { exact: true })).toBeVisible();
  await expect(spread.getByTestId('exchange')).toHaveCount(2);
  await expect(spread.getByRole('button', { name: 'Skip to the verdict' })).toBeVisible();
  await checkScreen(page, 'preview shelf-campaign-question');
});

test('shelf-campaign-caught preview', async ({ page }) => {
  await page.goto('/#dev/shelf-campaign-caught');
  const over = page.getByTestId('night-over');
  await expect(over).toBeVisible();
  await expect(over.getByText('Case closed')).toBeVisible();
  await expect(over.getByTestId('closing-effort')).toBeVisible();
  await expect(over.getByRole('button', { name: 'See the night again' })).toBeVisible();
  await checkScreen(page, 'preview shelf-campaign-caught');
});

test('shelf-campaign-escaped preview', async ({ page }) => {
  await page.goto('/#dev/shelf-campaign-escaped');
  const scene = page.getByTestId('escaped-scene');
  await expect(scene).toBeVisible();
  await expect(scene.getByRole('heading', { name: 'The killer got away' })).toBeVisible();
  await expect(scene.getByRole('img', { name: 'No accusations left' })).toBeVisible();
  await expect(scene.getByRole('button', { name: 'See the case' })).toBeVisible();
  await checkScreen(page, 'preview shelf-campaign-escaped');
});

test('shelf-campaign-earlier preview', async ({ page }) => {
  await page.goto('/#dev/shelf-campaign-earlier');
  await expect(page.getByRole('heading', { name: 'Chapter one: 9pm' })).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Chapters' }).getByRole('button')).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Back to tonight' })).toBeVisible();
  await checkScreen(page, 'preview shelf-campaign-earlier');
});

test('shelf-campaign-later preview', async ({ page }) => {
  await page.goto('/#dev/shelf-campaign-later');
  const later = page.getByTestId('later-scene');
  await expect(later).toBeVisible();
  await expect(later.getByRole('img', { name: '2 accusations left' })).toBeVisible();
  await expect(later.getByText(/^Later that night, /)).toBeVisible();
  await checkScreen(page, 'preview shelf-campaign-later');
});

test('creaky preview', async ({ page }) => {
  await page.goto('/#dev/creaky');
  await expect(page.getByRole('heading', { name: 'Creaky floorboards' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Ask .* for a hint/ })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Floor' })).toBeVisible();
  await checkScreen(page, 'preview creaky easy');
  await page.getByRole('button', { name: 'Hard' }).click();
  await expect(page.getByRole('application', { name: /Whole floor/ })).toBeVisible();
  await expect(page.getByRole('group', { name: 'Magnified floorboards' })).toBeInViewport({ ratio: 1 });
  await checkScreen(page, 'preview creaky hard');
});

test('creaky preview: the floor shrinks to keep the glass on screen', async ({ page }) => {
  await page.goto('/#dev/creaky');
  await page.getByRole('button', { name: 'Hard' }).click();
  const glass = page.getByRole('group', { name: 'Magnified floorboards' });
  const floor = page.getByTestId('creaky-floor');
  await expect(glass).toBeInViewport({ ratio: 1 });
  const before = (await floor.boundingBox())!;
  // A rule line that wraps, as a wider phone font would make it.
  await page.getByText('Reach the red door. Hold to mark.').evaluate((line) => {
    line.textContent = 'Reach the red door. Hold a board to mark it, and go round the ones that creak.';
  });
  await expect.poll(async () => (await floor.boundingBox())!.height).toBeLessThan(before.height);
  const after = (await floor.boundingBox())!;
  expect(after.width).toBeCloseTo(after.height, 0);
  await expect(glass).toBeInViewport({ ratio: 1 });
  await checkScreen(page, 'preview creaky hard, wrapped rule');
});

test('creaky preview: the cross switch and a hold mark boards, a drag only pans', async ({ page }) => {
  await page.goto('/#dev/creaky');
  await page.getByRole('button', { name: 'Medium' }).click();
  const glass = page.getByRole('group', { name: 'Magnified floorboards' });
  const covered = glass.getByRole('button', { name: /: covered/ });
  const board = async (at: number) => {
    const label = (await covered.nth(at).getAttribute('aria-label'))!;
    return glass.getByRole('button', { name: new RegExp(`^${label.split(':')[0]}:`) });
  };
  const first = await board(0);
  const second = await board(1);

  await page.getByRole('button', { name: 'Cross boards out' }).click();
  await first.click();
  await expect(first).toHaveAccessibleName(/crossed out/);

  // A finger held on a board with the tick on crosses it, and letting go does not tap as well.
  await page.getByRole('button', { name: 'Step on boards' }).click();
  const at = await centre(second);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [at] });
  await expect(second).toHaveAccessibleName(/crossed out/);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await expect(second).toHaveAccessibleName(/crossed out/);
  await expect(page.getByRole('status').first()).not.toContainText('crossed that one out');

  // Right-click rubs it out again.
  await second.click({ button: 'right' });
  await expect(second).toHaveAccessibleName(/: covered/);

  const outline = page.getByTestId('creaky-outline');
  const before = (await outline.boundingBox())!;
  const lens = (await glass.boundingBox())!;
  const open = await glass.getByRole('button', { name: /column \d+: (clear|\d)/ }).count();
  const from = { x: lens.x + lens.width / 2, y: lens.y + lens.height / 2 };
  await touchDrag(page, from, { x: from.x, y: from.y + 100 });
  await expect.poll(async () => (await outline.boundingBox())!.y).toBeLessThan(before.y);
  await touchDrag(page, from, { x: from.x, y: from.y - 100 });
  await expect.poll(async () => (await outline.boundingBox())!.y).toBeCloseTo(before.y, 0);
  await expect(glass.getByRole('button', { name: /column \d+: (clear|\d)/ })).toHaveCount(open);
  await expect(page.getByText(/^Hints:/)).toHaveCount(0);
  await checkScreen(page, 'preview creaky medium');
});

test('creaky preview: following the hints reaches the door', async ({ page }) => {
  test.slow(); // one hint and one tap per board across a medium floor
  await page.goto('/#dev/creaky');
  await page.getByRole('button', { name: 'Medium' }).click();
  const hint = page.getByRole('button', { name: /Ask .* for a hint/ });
  const gold = page.getByRole('group', { name: 'Magnified floorboards' }).getByRole('button', { name: /the gold board$/ });
  const result = page.getByTestId('creaky-result');
  for (let steps = 0; steps < 140 && !(await result.isVisible()); steps++) {
    await hint.click();
    await gold.click();
  }
  await expect(result).toHaveText(/^Won with \d+ hints$/);
  await expect(page.getByRole('status').first()).toContainText('You made it across.');
  await expect(hint).toHaveCount(0);
  await expect(page.getByRole('group', { name: 'Magnified floorboards' })).toHaveCount(0);
});
