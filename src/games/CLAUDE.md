# Minigame puzzles

Pure puzzle logic, no React. Components live in `src/game/games/`.

- **Generated puzzles must be fair.** Cat puzzles: exactly one answer,
  even-ish zones; easy ones (`GameSpec.easy`) have exactly one one-square zone
  as a forced first move and pass `solvableBySimpleSteps`, others have none.
  Sudoku: one answer, solvable by singles alone. Known gap: medium and hard
  cat puzzles aren't checked for how much look-ahead they need.
- **Levels.** Give every new minigame easy, medium and hard where the puzzle
  can scale (size, givens, harder words, fewer hints in the clues). Wire it
  through `MINIGAMES` in `settings.ts` and add its Play roll last in
  `PLAY_ROLLED`. If it can't scale, say why in its entry here. Each level must
  stay fair and solvable, and the case check (`src/engine/cases.*.sweep.ts`) must cover all three.
- **Generate a puzzle once per game screen**, never per render or per move.
- **Hints** are a pure `…Hint()` function here, with a test that following
  hints always reaches a win. Ladder, gentle to strong: red-pencil wrong
  letters/moves, then where to look, then fill one square; where the move has
  a reason (sudoku singles, cat simple steps) a "why" step comes first and
  the board lights it up. Save the hint count in the game's data; a game won
  with hints is still `won`. The UI is `HintButton` + `HintNote`
  (`src/game/games/Hints.tsx`). Done: crossword, sudoku, cat puzzle. To do:
  Wordle, word search, interrogation.
- **Sudoku statements** have two marked squares whose digits are a row and
  column on the floor plan, pointing at their room; each unlocks the moment
  both are right, and finishing the grid gives one more clue.
- **Scene words.** Wordle answers come from room `objects` (5 letters); the
  crossword and word search hide a room `thing` (4–9 letters, no J/X/Z).
  Words may repeat across rooms, since the revealed sentence names the room. Each
  reveals its own sentence naming the scene room. Teasers never show the room
  or the word (tested).
- **Crossword**: a real interlocking grid (no stray runs); shaded squares
  numbered 1, 2, 3… spell the word across different entries. Easy 7×7 with
  everyday words, medium 9×9 adding `mediumClueWords`, hard 11×11 with
  medium + `hardClueWords` (`src/content/crosswordWords.ts`, glued with short
  everyday words). Grids past 7 keep 44px squares and slide sideways in
  their own box. She wins only when every square is right; once the shaded
  squares are right she may stop early with "Take the clue" (still `won`).
  **Word search**: no blank squares. The builder fills the grid with listed
  words until exactly as many squares are open as the hidden word has letters,
  then writes the word into them in reading order (at most 3 hidden letters
  side by side in a row). Every listed word appears exactly once, and she can
  type the word early.
- **The word game builders have an oracle.** `wordBuildersOracle.ts` keeps
  the crossword builder as it was before it was made fast and a copy of the
  word search builder (the word-first one); `wordBuildersSweeps.ts` (`wordBuilders.sweep.ts`) and `wordBuilders.test.ts` check
  the fast ones build identical puzzles. A speed-up must keep every `Rng`
  draw in order. `wordBuilders.sweep.ts` also builds every room thing as a
  word search (no blanks, words once, leftovers spell it). A change that is meant to change grids is a content change:
  update the oracle in the same commit and bump the storage prefix.
- **Word lists.** Fill and answers come from `src/content/words.ts` (common
  words with clues; harder crossword fill in `crosswordWords.ts`) and never
  use a theme word (`themeWords`).
  `public/words.txt` (from `word-list` via `npm run build-words`) is full of
  obscure words: use it only to accept guesses. It's committed, fetched on
  demand and precached for offline; until it loads any guess is accepted.
  Every room object must be in it (tested).
- **Nosing around** (`nosing.ts` on `nosingBoard.ts`, `mentalMaths.ts`,
  `speedRound.ts`, `lock.ts`; design in `docs/nosing-around.md`): a maths board
  game on the floor plan, a Play-only stand-in for any game holding 3 or more
  clues (a picked one may hold 1 or 2: `nosingSplit` gives the lock 1 and the
  search squares the rest, so share 1 has no search clue). The saved state is only her moves (`{ moves, hints, solved? }`);
  `nosingView` replays them, `nosingStep` validates and appends, and rolls come
  from `rollFor(nosingRollSeed(seed, board.attempt), level, turn)`. Search
  clues unlock when their square is answered right (`onFound`); the rest, and
  any search square she never landed on, come with the lock, so every clue is
  guaranteed. Hints are `nosingHint` (question ladder, then `lockHint`), never in
  the speed round. The header Solve acts on the current step only (`nosingSolveKind`, `nosingSolveStep`: a question or the dog fight is answered for her as a hint; only the lock reveals the game; hidden otherwise). A speed question is a sum with one blank and four cards, rebuilt from the seed. Every roll stops first (phase `rolled`, `nosingLanding` gives the square a Move would reach); a wrong plain-obstacle answer sends the cat back 2 squares (`obstacleBack`). The exact turn bounds model ladders, snakes, the back-2 and the `steps` bonus (shared helpers in `nosingBoard.ts`), so every run, however she answers, takes `NOSING_LEVELS[level].turns`. Tests drive bots that follow hints, are always wrong, and answer at random,
  on a few fixed seeds per level. Those bots end the dog fight with `skipDog` (pass or fail) and do not play the cards. The 100-seed sweeps live in `nosingSweeps.ts`
  and run from `nosing.sweep.ts` and `nosingBoard.sweep.ts` (sampled quick, all with
  `--full`); `nosing.sweep.ts` also covers every scene room at every level.
  `node --test src/games/nosing*.sweep.ts` runs just the nosing sweeps.
- **Number grid** (`numberGrid.ts`): the shared way she builds a number, used
  by the lock and the dog fight. Up to 3 rows of at most 3 numbers; × ÷ before
  + − inside a row, then a running total top down; only whole positive results.
  A lock target must be reachable *in the grid's shape* (`solveGrid`), never
  just with free brackets. Moves are `place`, `clear` and `clearAll`; old
  `combine` and `undo` lock moves are dropped on load by `nosingUpgrade`.
- **Dog fight** (`dogFight.ts`, cards in `src/content/dogCards.ts`): one
  per Nosing run, on a seeded snake head. The dog only plays what she can
  answer with her hand; on attack it is strict-tiered (a third of turns
  doubleable, the rest only beatable). The dog stops the cat as it passes
  (a roll, `steps` or a ladder onto or past its square). A bonus (an exact
  hit on defence, or a met attack challenge) gives 6 numbers and 4 operators
  next turn. Each attack turn may carry one seeded challenge, drawn only if her
  hand can meet it while beating the dog (`challengeWay`; data, the UI words
  it). She may swap 1-2 cards once per fight (`swap` move). The nosing save
  has a version (`NOSING_VERSION`): a save from before version 3 drops its walk
  without replaying it, because the board may leave a room out and a room may hold
  a second search clue (`nosingUpgrade`). Bump it when the board or the fight rules
  change. Following hints (never
  swapping) always wins; a win
  carries the cat on to where the move was going and never gives `steps`, a
  loss slides it; `nosingBounds` models the stop, so turn bounds hold.
  Nosing bots end the fight with `skipDog` (pass or fail) and do not play the cards. Fight fairness is only `dogFightSweeps.ts`, which does not build a nosing board.
- **Follow the scent** (`scent.ts`; design in `docs/path-puzzles.md`, "Decided
  2026-12-07"): generated answer first, then scrambled; the only win is the dog
  reaching the hiding place. The save is only her moves (`ScentSave`: turn,
  pull, mirror tap), replayed by `scentView`. Items are slots
  (`{ kind, n }`); their words go in `src/content/`. `scentHint` returns the
  problem and its `fix` moves; the UI owns the cat's three steps. Tests and the
  300-seed sweep (`scentSweeps.ts`, `scent.sweep.ts`) check the answer wins,
  the start doesn't, toys stay dark, dark squares are lit, and hints win.
  **Walls** (`scentMap.ts`; `docs/path-puzzles.md`, "Walls and doorways"): the engine only knows
  `ScentHouse.walls` (a 4-bit blocked-sides mask per square) and never rooms; `generateScent(level, rng, walls?)`
  must build exactly the old houses without walls (every Rng draw kept in order; pinned in `scentMap.test.ts`).
  `scentWallsFor(plan, n, perPair)` makes the walls, `scentHouseFor` builds with 1 doorway per room pair, then 2, then one in every
  wall two rooms share, then none (never needed in the sweep), so a case never fails to build. Generation, `scentWalk` and the paw trail respect walls; the lantern beam ignores them.
  **Tutorial**: the first-time tutorial's 4x4 house is hand-built in `scentTutorial.ts` (no Rng), and its step (1, 2, 3, done) is read off the board by `tutorialStep`, never stored; `scentTutorial.test.ts` checks its beams and that hints win.
- **Creaky floorboards** (`creaky.ts`; design in `docs/creaky-floorboards.md`): a
  Minesweeper-style route to a door from two open starts. A kept floor lets her
  reach the door alone and meet the cat without guessing, and (`floor.rescue`)
  reading one number at a time needs the cat's side; after 150 tries the last
  rule is dropped (rare, counted in the sweep). The save is only her moves
  (`CreakySave`: step, mark, hint); `creakyView` replays them, and a `hint` move
  recomputes the same hint and crosses. `data.hints` is `view.hints` (creaks +
  hints asked, less the coin). The generator's work-list `Solver` and the hint's
  scanning `think` apply the same two rules: change them together. The player in
  `creakySweeps.ts` is deliberately a third, separate one; don't share code with it.
