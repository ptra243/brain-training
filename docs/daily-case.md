# A daily case and a streak

Settled with the owner on 2026-12-07. Shelf only (`#shelf`).

## The case

- It's a **Play case**, the same kind as "New case" (`play-${code}`, `src/engine/caseRef.ts`): one
  code gives one case, and each minigame's difficulty is rolled from the code. She has no difficulty
  to pick.
- **The code comes from the local date.** Turn the date into a number (for example a hash of
  `YYYY-MM-DD` through the seeded `Rng`, never `Math.random()`), take it modulo the code space, and
  pass it to `codeFor`. It's an ordinary 5-letter code, so it plays, shows and shares like any
  other. It can match a code someone once rolled by chance, which does no harm.
- No new seed text, so no existing case changes.
- The day changes at local midnight.

## Saving

- The daily has **its own save slot** (a `daily` key in `src/game/storage.ts`, with the same shape as
  `quick`: `{ ref, progress, historyId?, date }`). It never replaces her "New case", so she can have
  both going.
- If a daily is unfinished at midnight, it stays in the slot. When she next opens the daily book on a
  later day, she sees a `Dialog`: "Yesterday's case isn't finished. Carry on, or start today's?"
  Starting today's replaces it.
- A daily counts for its own date, whenever she finishes it.

## The streak

- **A day counts when she finishes that day's daily**, by any means: reveals and wrong guesses still
  count ("she can never get stuck").
- **One missed day a week is forgiven** (a calendar week, Monday to Sunday). A second miss in the
  same week resets the streak to zero.
- **Old dailies** can be played again from the guest book, but they don't add to the streak.
- The streak is stored in its own small record (dates of finished dailies, or the current and best
  counts and the last date), not worked out from the history, because the history keeps only 30
  entries (`src/game/history.ts`). Always guarded.
- The streak logic (what counts, the forgiven day, resets) goes in plain TS with node tests that
  cover month ends, the week boundary and a daily finished after midnight.

## On the bookcase (`src/shelf/Bookcase.tsx`)

- **The daily book** goes on the Quick play shelf, in place of one decorative thin spine. The spine
  reads "Today's case" with the date, and gets a ribbon once that day's daily is done.
- **The streak cup** is a small engraved silver cup on the top shelf showing the current streak,
  for example "3 evenings". It's hidden until her first finished daily. It's drawn in SVG to
  `docs/art-guide.md`.
- **The guest book** shows her best streak with the totals. Daily entries are marked as dailies, and
  each can be played again.

## Checks

- At 360 × 780: the bookcase with the daily book and the cup, the "carry on or start today's"
  dialog, and the guest book with daily entries.
- Add `#dev` previews or scenarios for: no daily yet, today's daily in progress, today's done with a
  streak of 3, and yesterday's unfinished.
- Add e2e: open the daily, finish it with Solve, see the ribbon and the cup.
