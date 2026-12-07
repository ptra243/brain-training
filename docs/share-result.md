# Play the same case, and share the result

Settled with the owner on 2026-12-07. Shelf only (`#shelf`). Build after the daily case
(`docs/daily-case.md`), because a shared daily opens the daily book.

## What can be shared

Dailies and "New case" (Play) codes. In both, one code gives one case. Quick cases with picked
levels and campaigns are left out.

## The card

Plain text with a link, for the owner and the player. It still reads fine if sent to someone who
doesn't have the app:

```
🕯 The Velvet Gloves (daily, 7 Dec)
Solved it · 1 wrong guess
Puzzles: 3 won, 1 the cat helped with (2 hints)
Play it: https://ptra243.github.io/brain-training/#shelf/case/K7QF2
```

- The name comes from `caseName` (`src/engine/caseRef.ts`). Add "daily, <date>" only for a daily.
- The outcome line says "Solved it" or, if she never solved it, the guest book's wording ("Left
  before dessert"). Add the number of wrong guesses.
- The puzzles line counts puzzles won and puzzles revealed (the cat helped), plus the total number
  of hints. These all come from what the records already keep (`QuickRow` in `src/game/runRecord.ts`).
- **No time and no score.** A clock adds pressure, and a score makes hints and reveals look like
  failures.
- **No spoilers:** never the killer, the room, the weapon or a clue.
- The card text is built by a plain TS function with node tests, including one that proves no
  content name from the case's answer appears.

## Where she shares from

- A **Share** button on the answer page after a solve (`src/shelf/AnswerPage.tsx`), and on each
  entry in the guest book (`src/shelf/GuestBook.tsx`).
- It uses `navigator.share({ text })` where the phone has it. Otherwise it copies the text to the
  clipboard and says "Copied". A cancelled share sheet says nothing.

## Opening a shared link

- The new route is `#shelf/case/<code>` (`src/shelf/ShelfPage.tsx`). `main.tsx` already reloads on
  every hash change.
- If the code is today's daily, it opens the daily book.
- Any other code opens as a "New case" (Play case) in the usual slot. If she has an unsolved case,
  it first shows the existing "Start a new case? … replaces it" dialog (`Bookcase.tsx`). If she
  picks Cancel, she goes to the bookcase.
- An unreadable code goes to the bookcase with a quiet "That case code didn't work" line.
- After opening, the hash is replaced with `#shelf` so a reload doesn't ask again.
- There is no compare screen: you compare the cards in chat.

## Checks

- At 360 × 780: the answer page with Share, and a guest-book entry with Share.
- Add a `#dev` preview of the share text for a won, a revealed-heavy and an unsolved case.
- Add e2e: open `#shelf/case/<code>` with and without an unsolved case in the slot.
