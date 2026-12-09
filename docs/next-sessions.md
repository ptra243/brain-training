# Next sessions

Ideas for sessions to start fresh with `/clear` (or another terminal). Each has its own
`Last touched` date. A `SessionStart` hook (`.claude/hooks/stale-sessions.mjs`) shows these as a
numbered menu when a session starts (or after `/clear`): reply "start 3" and Claude runs that entry's
starting prompt, and renames the session to that heading. It also tells Claude to mention any entry untouched for 14 days or more and ask
whether to keep, update or drop it. Each `## Session:` heading is its menu line, so keep it short.
Exploratory ideas with no settled design, and designed work the owner has put off, live in
`docs/someday-sessions.md`; the menu lists them after these, numbered on, without stale reminders.

Keeping an entry current: every session that works on something an entry covers (from the menu or
not) updates that entry before it finishes, in the same commit as the work: its `Last touched` line
(`YYYY-MM-DD`), what is now done and what is left, and a starting prompt that picks up where the work
stopped. Do the same when its handoff docs change. Delete an entry once its session is done.

Entries sit under four group headings (`# Shelf UI`, `# Campaign and story`, `# New games`,
`# Bugs and maintenance`); a new entry goes under the group it belongs to. The group that is the
current focus comes first (Shelf UI, owner 2026-11-19), so the first entry in the file is still the
next thing to do. Each group is a ranked backlog of its own. Rank within a group in tiers: (1) finished
work waiting to merge or ship, and anything that blocks other entries; (2) fixes and small wins;
(3) planned builds with a settled design; (4) design work. Exploratory ideas (5) go in
`docs/someday-sessions.md`. Within a tier, put
first whatever unblocks other entries. **Re-rank an entry whenever you add it, rewrite it, or its
status changes** (built, blocked, unblocked, done): move it to its place, don't edit it where it
stands. A blocked entry keeps its rank and names its blocker in the heading.

**Keep entries short (about 8 lines, under 1 KB).** An entry is a menu item: heading, `Last touched`,
`Reads first`, a one- or two-sentence `Goal`, and the starting prompt. Design detail, decisions and
open questions go in a linked `docs/<slug>.md`, and the entry points to it. An exploratory idea with no
settled design may stay as a short stub; give it a doc when someone starts it.

# Shelf UI

## Session: Shelf UI, beside the current game
Last touched: 2026-12-07 (every screen is built; see "Status (2026-11-10)" under "Screens 8–10, settled" in `docs/visual-theme.md`. The 360 × 780 layout review is done (2026-11-20). 2026-12-07 usability pass: the clues scroll into view after a win, "Back to the puzzles"/"Back to the room", answer blanks drawn as boxes to tap, the campaign rules as three lines, the seal a real button above the fold, title options as pills (plus a hint for who you can accuse), candles captioned, darker Walk/Talk buttons, an empty-room line, questioning cards shrink after the first question, no duplicate "So far", a swipe hint and fade on the notebook grid, "About them" in the guest sheet, a plain line in the tin, a visible brass tab for tucked ribbons, room names above map counters. Still open from that review: no line per difficulty on the title page (no copy yet); before the first question "Ask" is still below the fold; low-priority items (bookcase window icon, guest-book back link and case codes, Host/Hostess, page numbers on the puzzle list). Owner to judge on her phone: the flatter ribbons)
Reads first: `docs/visual-theme.md` ("Screens 8–10, settled" and its 2026-11-10 status, "Milestone 1" for the look option), `CONTEXT.md`.
Goal: finish the shelf. Left: her test of a whole campaign on her phone from the title page to an ending, and fixes from it; the owner's midnight palette tuning list; the motion nobody has watched (seal break, candle going out, the turn onto chapter one; e2e runs with reduced motion); the "Guess now?" warning is skipped when she accuses with a weapon from a guest's notebook page (owner to say if it should show); then make Shelf the default look (`src/game/look.ts`) and, later, remove Classic.
Starting prompt:
```
Read docs/visual-theme.md "Screens 8–10, settled" (the 2026-11-10 status and its "Left" list). The 360px review fixes are done. Ask the owner for the notes from her campaign test on her phone, the midnight palette tuning list and what they made of the flatter ribbons, turn them into one brief per screen for the implementer, look-check with browser-check, and then propose flipping the default look to Shelf (src/game/look.ts). #shelf only until the flip.
```

## Session: Shelf colour tokens, then night mode
Last touched: 2026-12-02 (step 1 done: `src/shelf/palette.css`, no visible change)
Reads first: `docs/night-mode.md` (the Lamplight look, the four steps, "Step 1 as built"), `docs/workflow.md`.
Goal: move every shelf colour into `src/shelf/palette.css` tokens with no visible change, add a
`#dev/palette` tuning page, then the Lamplight night palette; her Night setting waits for the flip
to Shelf. Steps 1–2 also make the midnight palette tuning in the entry above quick.
Starting prompt:
```
Read docs/night-mode.md ("Step 1 as built" and step 2). Brief the implementer on step 2: give palette.css's one-offs role names and fold them to about 40 tuneable tokens (screenshot every shelf-* preview before and after), then build the #dev/palette page with pickers, the palette switch and Copy CSS.
```

## Session: Her own notes in the notebook
Last touched: 2026-12-07 (design settled with the owner in `docs/her-notes.md`; nothing built)
Reads first: `docs/her-notes.md`, `src/game/CLAUDE.md`, `docs/workflow.md`.
Goal: a short note on each guest's page, a case note on the Guests tab, first lines in the Guests list and on the talk page, guest notes kept across campaign rounds. An optional saved field: no case changes, no prefix bump. `#shelf` only.
Starting prompt:
```
Read docs/her-notes.md (settled). Write a handoff, brief the implementer on the save field and guards with node tests, then the shelf UI, then have browser-check look at the guest page, the Guests tab and the talk page at 360 × 780.
```

## Session: A daily case and a streak
Last touched: 2026-12-07 (design settled with the owner in `docs/daily-case.md`; nothing built)
Reads first: `docs/daily-case.md`, `src/engine/CLAUDE.md`, `docs/art-guide.md` (the cup), `docs/workflow.md`.
Goal: a Play case a day with a code from the date, its own save slot, a "Today's case" book, a silver streak cup on the top shelf (one missed day a week forgiven), and dailies in the guest book. No existing case changes. `#shelf` only.
Starting prompt:
```
Read docs/daily-case.md (settled). Brief the implementer in two parts: the date code, daily slot and streak logic in plain TS with node tests; then the daily book, the cup, the carry-on dialog and the guest-book entries, with #dev previews. Look-check with browser-check at 360 × 780.
```

## Session: Play the same case, with a result to share
Last touched: 2026-12-07 (design settled with the owner in `docs/share-result.md`; nothing built; build after the daily case)
Reads first: `docs/share-result.md`, `docs/daily-case.md`, `docs/workflow.md`.
Goal: a spoiler-free plain-text result card shared from the answer page and guest-book entries (share sheet or copy), and a `#shelf/case/<code>` link that opens the same case. No compare screen, no time, no score.
Starting prompt:
```
Read docs/share-result.md (settled). Brief the implementer: the card text function with node tests (including a no-spoiler test), the Share buttons, and the #shelf/case/<code> route with e2e. Look-check the answer page and guest book at 360 × 780.
```

## Session: Campaign in the puzzle book (design)
Last touched: 2026-10-27
Reads first: `docs/puzzle-book.md` (settled decisions, open questions, how screenshots are made).
Goal: mock up the campaign screens in the puzzle book style, using real screenshots, so the book
covers the whole game before any of it is built. Mockups stay in `docs/mockups`. Do not change the live shell; a built screen belongs to the Shelf UI session, on `#shelf` only.
Starting prompt:
```
Read docs/puzzle-book.md, then mock up the campaign screens in the puzzle book style in docs/mockups: the rounds bar with the explore map, talking to a guest, and the You sheet.
```

## Session: Visual theme, library and puzzle book (paused)
Last touched: 2026-10-27
Reads first: `docs/visual-theme.md`.
Goal: paused. Do not restyle the live app. The look is built on `#shelf` in "Shelf UI, beside the current game". Palette not chosen. The 360px measurements are in the doc.
Starting prompt:
```
Read docs/visual-theme.md. This is paused. Do not change src/styles.css or replace Home or Casebook. New screens belong to the Shelf UI session, on #shelf only.
```

# Campaign and story

## Session: Theme content, land the lines
Last touched: 2026-11-10
Reads first: `docs/story.md` ("How a thread reads", the people and their versions, "Threads written"), `docs/talk-threads.md` ("Two topics").
Done: the story (the chocolate company's 50th), all 60 versions with real motives, the feelings grid, and guarded threads with her line before each beat, built and in the game for the Fixer, the Lawyer, the Elder heir and (2026-11-10) the Younger heir (`src/content/talk/motives.ts`; the Elder heir now borrows the Empress). The owner found the first drafts too written: "It has to sound said, not written" in `docs/story.md` is now the voice rule, and the Younger heir's threads are the model. A new guest with asks also goes in the list in `src/engine/sets.test.ts`; the talk lint rejects room words and any line another thread already uses.
Next: the Hostess, the same way (suggested: she shares the Lovers and Star with her son, and his affair thread touches hers). Also owed: the same voice pass over the Fixer's, Lawyer's and Elder heir's threads, and a reword of the Younger heir's borrowed Lovers line in `src/content/talk/index.ts` (it clashes with his engagement). Then the other guests (Host, Investor, Housekeeper, Uncle, Detective), the "About the others" pools, and "Still to do" in `docs/story.md` (renames, reaction line, the motherly Empress lines).
Starting prompt:
```
Read docs/story.md ("How a thread reads", including "Two questions for every line" and "It has to sound said, not written", the Hostess's sketch and versions, the Younger heir's threads as the model). Follow "Refining a guest" (my ideas are often just bouncing around: give honest feedback and better options, don't just apply them): go over what each of the Hostess's cards means and suggest better fits, refine the sketch and versions with me, then draft the six threads with feedback on each, testing every line yourself before I see it (show me one thread first to check the voice); once I approve, put them in motives.ts and docs/story.md.
```

## Session: Talk and threads, part B
Last touched: 2026-11-04
Reads first: `docs/talk-threads.md` (settled design and the implementer brief), `src/game/CLAUDE.md`,
`src/engine/CLAUDE.md`, `e2e/CLAUDE.md`.
Part A is built. Best after "Theme content, land the lines": tangents and `object` threads use its
lines, and both change cases, so they can share one storage prefix bump.
Goal: part B of the brief. A cold suspect's questioning game is built one level harder (from their
mood at case start; in campaigns the mood moves per round), tangents inside minigame answers, and the
`object` trigger. This changes cases: storage prefix bump and `npm run update-golden` in the same commit.
Starting prompt:
```
Read docs/talk-threads.md part B, settle how mood maps to the harder questioning with me, then hand it to the implementer.
```

## Session: Everyone has a secret (design)
Last touched: 2026-10-25
Reads first: `docs/secrets.md` (the proposal, worked example and open calls), `docs/talk-threads.md` part C,
`docs/relationships.md`. Settle it alongside the victim threads in the Relationships session.
Goal: every seated guest hides a secret, rolled blind to the killer and read only after the verdict: the
killer's becomes the motive, innocents' are cleared red herrings. Story only; cases never change.
Starting prompt:
```
Read docs/secrets.md, go through its Open list with me, then draft the six secret kinds and each guest's kinds, and write a build plan.
```

## Session: Relationships between characters
Last touched: 2026-11-04
Reads first: `docs/relationships.md` (the ideas to settle, and its last section on the theme content work), `docs/theme-draft.md` (Follow-up threads,
Model, the cast), `docs/talk-threads.md` (trigger list, settled), `docs/story.md` (the people).
Goal: make characters react to each other without anything depending on the killer: card-pair and
shared-card threads, the `heard` trigger, and campaign-only victim threads (needed by the campaign opening),
including 2 or 3 victim-opening lines per guest on why they mattered to the house.
Starting prompt:
```
Read docs/relationships.md and docs/theme-draft.md, then help me design card-pair and shared-card threads, campaign victim threads and the heard trigger.
```

## Session: New looks for the Fixer, Investor, Lawyer and Elder heir
Last touched: 2026-11-04
Reads first: `docs/art-guide.md` (Cast, Pipeline, Open), `docs/portraits.md`.
Goal: settle the ungendered-looks question, then draw the four new (modern) looks and modernise the
Detective's fedora through the pipeline, moving old looks to `earlierPortraits`. The Host is done.
Starting prompt:
```
Read docs/art-guide.md. Ask me the open question on ungendered looks, then propose modern looks for the Fixer, Investor, Lawyer and Elder heir (and the Detective without the fedora) in the #dev/portraits gallery, keeping the old ones as earlier looks.
```

## Session: Act breaks and a dinner prologue (campaign)
Last touched: 2026-11-04
Reads first: `docs/story-layer.md` (act breaks, dinner prologue), `src/game/NextMurderScene.tsx`,
`docs/campaign-opening.md`. Best after the campaign opening is built.
Goal: a short survivors scene after each next-murder scene (they react to the body and to her wrong
accusation, by mood), 4 or 5 lines of dinner before the first body, and an ending pool per card for
after the solve, with `{victim}` filled in. Content plus UI; cases unchanged.
Starting prompt:
```
Read the act breaks and dinner prologue sections of docs/story-layer.md, draft the line pools with me, then write an implementer brief.
```

## Session: Hunting the weapon (campaign)
Last touched: 2026-10-25
Reads first: `docs/weapons.md` (body signs as the shortlist, weapon stories, themed weapons, open calls),
the "Hunting the weapon" item in the What's Left doc (link in `CLAUDE.md`), `src/engine/CLAUDE.md`,
`src/engine/campaign.ts`.
Goal: one weapon all night; each body shows a true sign (wound, then trace) that narrows the weapon,
so night 1 is loose, night 2 a shortlist of 2–3, night 3 settles it. Settle `docs/weapons.md`'s open calls
and how `roundProblems` and `check-cases` prove each night, then brief. Storage prefix bump.
Starting prompt:
```
Read docs/weapons.md and the "Hunting the weapon" item in the What's Left doc, settle the open calls with me, design the body-sign clue in the engine, then write an implementer brief.
```

## Session: The second killer (campaign, medium and hard)
Last touched: 2026-10-23
Reads first: `docs/second-killer.md` (the settled design, and what to settle before the brief),
`src/engine/CLAUDE.md`, `src/engine/campaign.ts`, `src/game/campaignSave.ts`, `docs/run-history.md`.
Goal: on medium and hard, a second murder by another cleared guest after night 1, three labelled
puzzles on night 2, and a final accusation that names both killers. Easy and existing campaigns stay
unchanged. Do "Hunting the weapon" first or agree the order.
Starting prompt:
```
Read docs/second-killer.md, work out how the night 2 round is built from night 1's lineup and how roundProblems proves it, then write an implementer brief.
```

# New games

## Session: Tarot card faces
Last touched: 2026-10-23
Reads first: `docs/tarot-faces.md` (decision, plan, what to check), `src/content/tarotArt.ts`.
Goal: draw real tarot faces for the match board and dog fight: minor arcana pips first, then 22 major
emblems. Portraits are ruled out (see the doc).
Starting prompt:
```
Read docs/tarot-faces.md and src/content/tarotArt.ts, settle the pip layout and suit colours with me, then brief the implementer on step 1.
```

## Session: Housekeeper's hour, prototype (design)
Last touched: 2026-11-11
Reads first: `docs/housekeeper-dispatch.md` ("Second prototype, in the app", "What stage 1 showed" and "Guest threads").
Done: a killer-blind generator where one watched guest (picked by the game's clues) calls every round and the others make ordinary calls, a statement played as an interview that ends in the clues, each guest with a three-step thread (`src/content/housekeeperThreads.ts`, drafts), a print script (`node scripts/housekeeper-evening.ts`), and a text-only playable page at `#dev/housekeeper`. Not wired into any case. No 8:55 errand.
Next: the owner plays it and says what works (the "Tried in the prototype" list in the doc is still unconfirmed), then reviews the nine draft threads. After that: pictures in place of text, and whether it goes into a case. Final threads wait on "Everyone has a secret".
Starting prompt:
```
Read "Second prototype, in the app", "What stage 1 showed" and "Guest threads" in docs/housekeeper-dispatch.md. I have played #dev/housekeeper; ask me what worked and what did not (the "Tried in the prototype" list and the draft threads in src/content/housekeeperThreads.ts), then propose the next change.
```

## Session: Tarot reading, the Ashby Sitting (design)
Last touched: 2026-11-11
Reads first: `docs/tarot-reading.md` (the owner's feedback, the earlier prototypes, how the Ashby Sitting played, and what The Rigged Sitting does).
Goal: a tarot reading where she is a detective behind the cards. The Ashby Sitting played as separate exchanges with arbitrary choices and no goal. The Rigged Sitting replaces it: a stated goal, an honest spread of three where she lets things drop, then a deck stacked into three positions (anchor, obstacle, resolution) built backwards from the clue, and the reading told back as a story. He liked the first version but it scrolled too much; he has not yet said how the two-spread version plays. After that: different spreads for different kinds of clue. Then decide whether it joins the questioning or stands alone.
Starting prompt:
```
Read docs/tarot-reading.md, the section "The Rigged Sitting", and the artifact it links. Picking what the card means for her worked in the honest spread (version 6). Propose how the rigged spread's lines get the same treatment (the card's picture, then a statement about her that she corrects), show me sample lines before building, then we look at different spreads for different clues and whether a sitting can be generated from a case's clue.
```

## Session: Card solitaire, the witness deal (design)
Last touched: 2026-11-03
Reads first: `docs/clear-the-dungeon.md` (rules, the 6-card slack, detective reskin, open questions).
Goal: settle the open questions, then a solver over seeded deals that keeps only winnable ones, before any UI. A reskin of Clear the Dungeon: its name, text and art aren't ours.
Starting prompt:
```
Read docs/clear-the-dungeon.md. Go through its open questions with me one at a time, then prototype the solver and report how many seeded deals it wins per variant before briefing the implementer.
```

## Session: Path puzzles, Follow the scent with the lantern (build)
Last touched: 2026-12-09 (first-time tutorial; Lantern mode dims the house)
Reads first: `docs/path-puzzles.md` (the "Decided 2026-12-07" section), `src/games/CLAUDE.md`, the head of `src/games/scent.ts` (types and API), `src/game/games/ScentGame.tsx` (props: `rooms`).
Done: the engine (`src/games/scent.ts`, moves-only save `ScentSave`, hints as data with `fix` moves, item slots not words), item words in `src/content/scent.ts`, the cat's lines in `scentUi.ts`, the board `ScentGame.tsx` (`GameProps<ScentHouse, ScentSave>`), the `#dev/scent` page and its e2e landmark, the case's floor plan on the board (`scentRooms(house, n)` in `scentUi.ts`: room under each square's centre, nearest room for empty cells; the board's `rooms` prop colours squares and lists the rooms in a key below; the preview has a floor-plan picker). Walls and doorways (`src/games/scentMap.ts`: `scentWallsFor`, `scentHouseFor` with 1 doorway, then 2, then no walls; the beam ignores walls; no-walls houses unchanged and pinned). Fallbacks: 1 doorway, 2, a doorway in every shared wall (the T Lodge on easy, 2 of 8 orientations), then no walls (never needed in the full sweep). A picked clue game (`'scent'` kind, letter `D` last in `PICK_ORDER`, its roll last in `PLAY_ROLLED`, never a random stand-in; registry entry, `ScentArt` label, `isScentSave`, case check and a picked-scent scan per level in `cases.quick.sweep.ts`). Lantern mode dims the house (`scent-dim` layer; beam squares glow). The first-time tutorial (`src/games/scentTutorial.ts`: hand-built 4×4 house, the step comes from the board; `ScentTutorial` in `ScentGame.tsx`, shown on her first unfinished lantern house; Skip, "Now your house", a "How to play" link to see it again; flag `scentTutorialSeen` in `storage.ts`; `#dev/scent-tutorial`). Open question: a bell pull is refused as `'dark'` when any of its pieces is dark and unlit (the prototype let it turn); confirm with the owner.
Left, in order: the owner plays `#dev/scent` and `#dev/scent-tutorial` on her phone (does the tutorial make the lantern obvious?); later, whether it joins Play's random draw as a stand-in (own seed, like `nosingSlot`). Mirrors alone comes later on the same engine.
Starting prompt:
```
Read the "Decided 2026-12-07" and "First-time tutorial" parts of docs/path-puzzles.md and src/games/CLAUDE.md. Ask the owner how her phone play of #dev/scent and #dev/scent-tutorial went, settle the bell-pull-in-the-dark question, then decide whether Follow the scent joins Play's random draw as a stand-in.
```

## Session: FreeCell (design)
Last touched: 2026-11-03
Reads first: `docs/freecell.md` (rules, levels by free cells, the 360px layout problem).
Goal: prove 8 columns read well at 360px with a throwaway mockup, then settle levels and the solver for 3 and 2 free cells.
Starting prompt:
```
Read docs/freecell.md. Mock up the 8-column table at 360px first so we can judge readability, then settle the open questions with me.
```

## Session: Pyramid (design)
Last touched: 2026-11-03
Reads first: `docs/pyramid.md` (rules, scoring by cards cleared, levels by passes).
Goal: settle the open questions, then measure what share of seeded deals clear per level before building. Shares a card deck and table look with the other card games, so build after whichever card game comes first.
Starting prompt:
```
Read docs/pyramid.md. Settle its open questions with me, then prototype a solver and report the share of seeded deals that clear at 1 and 3 passes.
```

# Bugs and maintenance

## Session: Case check split into sweep files
Last touched: 2026-11-03
Reads first: `docs/case-check-split.md` ("Quick sweep profile and crossword letters").
Crossword boards left the case check 2026-10-27. Since PR #3 (shared-case search reuses its tables; `check-cases:full` 90 s to 50 s on 2 cores), board building is the biggest cost, about 30% of a case file. `crosswordAnswers()` (every house's things) is built by `crosswordSeed`, from `sceneGames.test.ts` and `sceneGames.sweep.ts`. Not done: case and end boards still build inside the case files.
Goal: the case files check only case logic and wiring; each game proves it always builds in its own sweep.
Starting prompt:
```
Read docs/case-check-split.md ("Quick sweep profile and crossword letters" and "After the split — builders that cannot fail"). Crosswords are done. Profile where the case and end boards still cost time inside the case files, and propose how a board can always build before briefing the implementer.
```

## Session: Session hygiene review (weekly)
Last touched: 2026-11-02 (reviewed; findings and the rule changes under "Reviews" in `docs/session-log.md`)
Reads first: `docs/session-log.md` (the checklist and "Why sessions ran long"), the "Token budget"
section of `CLAUDE.md`, `docs/workflow.md`, `.claude/agents/implementer.md`, `.claude/hooks/session-length.mjs`.
When: once a week at most, or once the log has three or more new lines since the last review. One short
session of about six steps; when the checklist is done, stop.
Goal: find the causes that repeat, and change a rule only for those; a cause seen once stays a note.
Starting prompt:
```
Read docs/session-log.md and the Token budget section of CLAUDE.md, work through the review checklist, find the causes that repeat, and propose rule changes for those only.
```
