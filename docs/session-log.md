# Session log

Moved out of `docs/next-sessions.md` on 2026-10-26 so the menu file stays short. The weekly
"Session hygiene review" entry there reads this file.

## Review checklist

When: once a week at most, or once "Why sessions ran long" has three or more new lines since the last
review. Not in between. Time box: one short session, no more than about six steps. When the checklist
is done, stop; don't audit the audit.

1. Run `/context` in a fresh session and note the startup tokens (it was about 81k on 2026-10-23: tools 38k, MCP 21k, memory 5k). A rise of 10k or more means something new is loading.
2. Check the weekly usage figure and whether any limit was hit.
3. Skim the new "Why sessions ran long" lines for a cause that appears twice or more.
4. Change a rule only for a repeat cause; anything seen once stays a note.
5. Note what you reviewed and the date, then close the session.
Also check whether the 200k-token reminder (250k until 2026-11-02) fires at the right moment (it was a 1 MB transcript size
until 2026-10-23; tune it with `SESSION_REMIND_TOKENS`). Compare the token totals and the minutes the dated lines quote, not just their causes: a session can be cheap in tokens and still slow (long agent runs, full checks), and the fixes differ. Use the `explain-usage` skill on a session only if a cause is unclear. Mark the
lines you reviewed with the date.

## Why sessions ran long

One dated line per long session, added at the first length reminder, split or not (the session-length
hook asks for it). Not a menu entry; the "Session hygiene review" entry in `docs/next-sessions.md` reads it.
Each line should also say where the minutes went: per agent run (the task notification gives its
duration), each full check, and how many ran in order versus alongside. Older lines have tokens only.

- 2026-12-25, Creaky floorboards ideas, design and page: 56 replies, 7.5M read from cache, 653k written
  to cache, 77k output, context 285k. The game page was built, reworked and tested in the design session
  instead of a fresh one, two whole artifacts (one of them unrelated) and a 50-session list were read
  into context, and the session was picked up again over 16 days. No agents and no full checks; minutes
  weren't measured.
- 2026-10-22, Nosing around grid and dog: one session did design plus four builds. Briefs bundled
  engine and UI, the dog tuning took three rounds instead of one sweep, and follow-ups were piled onto
  a 200k-token agent. Rules added: small briefs, measure first, split after the first piece lands,
  reminder lowered to 700 KB.
- 2026-10-22, Faster e2e from saved state: the timing experiments (five full runs and a trace) and
  the review of the agent's work ran in the main session instead of a fresh one.
- 2026-10-22, Portraits (player and cat mockups): reading the Design canvas (its type instructions
  and the full reference board) filled about 90k of a 111k context before any drawing; two drawing
  rounds. Totals: 14 replies, 1.2M read from cache, 56k written, 13k output, transcript 1.1 MB.
- 2026-10-22, Nosing board polish (icons, key, encounter card, shorter boards): the board code was
  read in the main session before the design questions, and two implementer hand-backs were reviewed
  here on one task. Totals: main 22 replies, 2.1M read from cache, 60k written, 14k output, context
  115k; subagents (2) 60 replies, 4.4M read from cache, 165k written; transcript 1.0 MB.
- 2026-10-23, Houses (plumbing, nosing per house, rotation and new shapes): the main session stayed small
  but the wall clock did not. Minutes: plumbing agent 6, nosing-per-house agent 24.5 (61 tool calls, 105k
  tokens), `check-cases --full` 7.6, rotation/long house/T lodge agent 49.6 (75 tool calls, 123k tokens; it reported no
  trouble; its stop rule arrived by message mid-run and was not needed). The steps ran in order on purpose (same files), so nothing overlapped. Causes: (1) tuning was
  inside the implementer's brief, so the agent built throwaway measuring scripts, ran them and rebuilt
  them (the diagnosis scripts were a copy of the real code, which can drift from it); (2) no progress
  signal: the main session cannot see an agent until it reports, so "slow" and "going in circles"
  look the same, and it feared the sweep said one thing while the implementation could never match;
  (3) mechanism problems (`enterMax`, the lodge's early stop) surfaced mid-tuning, which a data-only
  tuner would have had to hand back. Rules added to CLAUDE.md: tuning is its own brief with a
  grid sweep script on the real builders, a stop rule (two rounds without improvement means stop and
  write "stuck"), a progress line per round in the handoff file, `npm run checks` decides done, and
  "none passes" goes to the main session before a fresh implementer. The rotation agent's brief
  predated those rules, so its stop rule was sent mid-run by message. Open question for the review:
  does the split (tuner apart from implementer) cost more in re-reads than it saves? Compare this
  session's minutes with the first run that follows the new rule.
  The rotation agent's own retrospective (from memory, not measured): about 25% waiting on checks and
  e2e (quick `check-cases` ran 4 times at 65-90s, one sweep hit the 600s foreground limit), 20% tuning
  sweeps, 15% rework. Detours: stock 25 obstacles cannot fit a 40-square path (the handoff's "25 fit"
  note covered one house only); a dead-end library (one door on a 1-cell wall) failed 14 of 120
  builds; an explicit `undefined` override overwrote stock values (528 failures). It guessed the
  variant id grammar, mirror direction and grid swap. What would have helped: a ready tuning script
  taking house, length, turns and obstacles, with a time cap; a handoff line "the path needs about
  obstacles + ladders + snakes + 8 plain squares, and a room with one 1-cell door can only end the
  path"; and `check-cases --only nosing` so a tuning loop does not rerun the whole quick check.
  Mostly missing tools and unstated constraints, not unclear goals.
  Totals for the same session at 2.9 MB: main 155 replies, 25.3M read from cache, 301k written, 82k output,
  context 252k; subagents (6) 234 replies, 16.5M read from cache, 1.2M written, 186k output. What made it
  large: three agent runs of 24, 50 and 26 minutes (the last a prototype that ended in a no-go), and a design
  discussion that kept growing after the main goal was done. The no-go prototype cost about 115k tokens and
  26 minutes to learn that the slow part was the board length windows, not the search; a measurement of
  fill per house, done first, would have shown that in minutes.
- 2026-10-26, Puzzle book mockups (real screenshots, games on paper, Quick play screens): the topic grew
  from "swap in real screenshots" into designing the puzzle book, all in one session. Every look-and-fix
  round read screenshots back into the main context (contact sheets, side-by-side shots), and design
  rounds ran here instead of handing the capture scripts to an agent. Totals: 140 replies, 25.2M read
  from cache, 547k written, 109k output, context 289k, transcript 21 MB.

## Reviews

- 2026-11-02: reviewed every line above, plus 43 transcripts from 26 Oct to 2 Nov, because no line had
  been added since 26 Oct. Startup context 71-78k, no rise (tools 36k, MCP 21k, memory 3k). Weekly use
  4% three days into the week, and the 5-hour window 15%; earlier weeks and past limit hits can't be read. Main sessions
  read 309M from cache: 84% at 100k+ context, 53% at 150k+, 31% at 200k+, 17% at 250k+. Largest: Theme
  content (239 replies, peak 334k, 51.4M), Minigame selection shelf UI (158, 334k, 36.5M), Visual theme
  milestone 1 (153, 233k, 24.6M), npm run checks performance (121, 243k, 18.9M), Shelf UI (91, 268k,
  17.0M), Quick play shelf UI (80, 239k, 12.6M). The reminder fired in all three sessions past 250k; they
  ran on for 87, 76 and 5 more replies, and none added a line here. Repeat causes: (1) design written round
  by round in the main session (`docs/story.md` 44 edits, `docs/visual-theme.md` 44, a prototype 57);
  (2) screenshots read in the main session (55 images in Quick play, 16 in two others); (3) the line
  here depends on a split being written up, so it never gets written. Open question on the tuner split
  from 23 Oct: not checked in this review, so still open. Rules changed: reminder at 200k, log line at the first reminder, about 10 design edits or 5 images in the main session prompts a move.
- 2026-11-03, Theme content, land the lines (Elder heir): 68 replies, context 204k, 10.2M read from
  cache, 413k written, 57k output. Card and version design ran round by round in the main session
  (eight owner rounds, `docs/story.md` edited about 8 times), then a backlog edit and the build were
  added on top. The build was quick (one script, two re-runs of the talk lint for repeated lines), and
  clue wording went to its own session as asked.
- 2026-11-10, Shelf UI, beside the current game (pieces 5 and 6, guest book, leftovers): 45 replies,
  context 205k, 7.4M read from cache, 159k written, 42k output; 8 subagents, 30.8M read from cache,
  1.0M written, 280k output (implementer runs of 13, 15, 19, 20, 15 and 11 minutes; full checks plus
  e2e about 2 minutes). Six build sections and two look checks were run from one main session instead
  of a new session after each commit; every hand-back report (8, about 30 lines each) and four
  handoff briefs were written here, and a remote commit needed a merge before the push.
- 2026-11-10, Tarot games critique (read-only): 19 replies at the reminder, context 211k, 2.5M read from
  cache, 165k written, 10k output; no subagents, no checks run. The request was read as the in-repo tarot
  match and dog fight first, then the prototypes turned out to be artifacts: a 60-session listing, a 43-
  artifact listing, two Docs reads and one artifact's full HTML (about 35k) all landed in the main context.
- 2026-11-10, Housekeeper's hour critique, then the in-app text prototype: 33 replies at the reminder,
  context 203k, 5.1M read from cache, 146k written, 37k output; 2 implementers (30 replies, 1.9M read,
  148k written, 56k output). A read-only critique turned into a design round and then a build in the
  same session; the first prototype's full HTML was read here, and a key-clue rule was built, measured
  (usable in 37% of seated cases) and removed again by a second agent the same day.
- 2026-11-11, Tarot reading, the Rigged Sitting prototype: 33 replies at the reminder, context 215k,
  5.1M read from cache, 158k written, 85k output; no agents, no full checks. Five versions of one
  hand-written HTML prototype were written and republished in the main session (about 10 edit rounds on
  one mockup), after the Ashby prototype's full HTML was read here for the diagnosis.
- 2026-11-11, Housekeeper's hour, guest threads then the watched guest: 57 replies at the reminder,
  context 212k, 8.9M read from cache, 282k written, 64k output; 3 implementers and 2 browser checks
  (82 replies, 4.8M read, 370k written, 69k output). A built design (three guests, three calls each)
  was replaced after five design turns in chat, so the generator, tests and page were written twice;
  the nine draft threads (81 beats) were written in the main session. Minutes: implementers about
  5, 2 and 5 in order, look checks 1 and 1.5 alongside, four full checks of about 30 s each.
- 2026-11-17, Shelf UI feedback and five layout fixes: context 220k (main 45 replies, 7.0M read, 168k
  written, 48k output; six subagents 65 replies, 1.9M read, 259k written, 38k output). The review
  screenshots were taken in a hidden browser pane where animations stall, so about a dozen images were
  wasted and two findings were wrong; every agent report came back as its own turn; a regression
  from combining two fixes (the ribbon pull strip over page content) was found only by e2e. Minutes:
  five implementers alongside, about 2 to 2.5 each; look check 3.5 alongside the first e2e run; one
  full check (about 50 s) and two full e2e runs (3.6 and 4.9).
- 2026-12-09, Follow the scent, floor plan to walls to Lantern dim: context 203k (main 101 replies,
  13.9M read, 1.0M written, 47k output; six subagents 105 replies, 6.5M read, 430k written, 55k
  output). One session carried four features after the starting one (room colours, walls and
  doorways, the T Lodge fallback, the Lantern dim) plus two spawned sessions' coordination, never
  splitting after a commit; the colours-only change was rework once the owner saw it did nothing for
  play. Two sessions shared one checkout and both edited ScentGame.tsx, so a commit swept in the
  other's half-done work and had to be undone. Minutes: implementers 2.2, 4.5 and 2.4; look checks
  1.4 to 1.8; deploy waits 4.7, 7.0 and 7.3; full checks about 30 s, three in order.
