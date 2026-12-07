# Her own notes in the notebook

Settled with the owner on 2026-12-07. Shelf only (`#shelf`); Classic doesn't change.

## What she gets

- **A note on each guest's page.** It sits on the guest's subject page, after "Clues that name
  them" and before "Move their counter". It's a ruled strip in the notebook style, written in Caveat,
  of about 140 characters, and saves as she types (no Save button). The placeholder is from her
  point of view, for example "What do you make of them?".
- **Weapon and room pages get no note.**
- **One case note**, in a "Your notes" strip at the top of the Guests tab.
- **Where notes show:**
  - In the Guests list, a guest with a note shows a pencil mark and the first line of the note
    under their name.
  - On the talk or questioning page for that guest, a small "Your note" strip shows the note.
    It's read-only there, and a tap opens their notebook page.
  - Map counters stay clean: the floor plan is the one bold element.
- **No new gestures** (no long-press, swipe or tab arrows). Tapping a guest on the map, in the
  campaign room, on the campaign plan or in the Guests list already opens their page.

## Campaigns

Guest notes carry across every round of a campaign. The case note starts fresh each round, because
each round is a new murder.

## Saving

- Notes are her moves, not part of the case, so no case changes and there is no storage prefix bump.
- In a Quick or Play case: an optional `notes` field on `Progress` (`src/game/state.ts`) with
  `{ case?: string; guests?: Record<suspectId, string> }`. Add a guard in `sanitizeProgress`
  (`src/game/saveGuards.ts`), the same way as `talk`, `at` and `seen`, so older saves still load.
  Trim each note to its limit and drop unknown guest ids.
- In a campaign: guest notes are an optional field on the campaign save
  (`src/game/campaignSave.ts`). The case note is on each round's `Progress`.
- Saving as she types goes through the normal guarded save. Debounce it if typing feels slow on her
  phone.

## Where the code goes

- `src/shelf/Notebook.tsx`: `SubjectPage` (about lines 388–456) gets the note for a guest, and the
  Guests tab (about line 206) gets the "Your notes" strip and the first lines.
- The talk page (`src/shelf/TalkSpread.tsx` or `QuestionSpread.tsx`, whichever shows a guest)
  gets the read-only strip.
- The logic (trimming, guards, reading and writing notes) goes in plain TS with node tests. The
  components stay thin.

## Checks

- At 360 × 780: the keyboard opening must not push the field off screen. Check the guest page with a
  long clue list. Check that the Guests tab with a note on every guest still reads well.
- Typing must not start a swipe or a ribbon pull: the field is already covered by `NO_SWIPE` in
  `src/shelf/swipe.ts` (`textarea`). Confirm it.
- Update the `shelf-*` previews in `src/dev` with a case that has notes, and add an e2e step that
  types a note, reloads and finds it.
