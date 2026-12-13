# Creaky floorboards

Status: idea, shaped with the owner on 2026-12-09. Nothing built.

A deduction game on one room's parquet floor, in the family of Minesweeper but walked, not tapped
anywhere. She and the house cat sneak in from opposite sides, meet in the middle, then cross to the
desk together, with the cat scouting a few boards ahead.

## Decided with the owner

- **Walked, not tapped.** She can only step onto a board next to one she (or the cat) has stood on.
  A board shows its number (creaky boards around it) only once someone stands on it. Numbers printed
  up front would make it trivial.
- **Two walkers, then two stages.**
  1. **Meet up.** She starts at the door, the cat at the window. She moves either one, in any
     order; each shows numbers where it stands. Stage 1 ends when the two trails touch.
  2. **Reach the desk.** The desk is a goal board elsewhere on the floor. Now the cat walks with
     her as a scout: **3 scout steps**, each onto any board next to their trail. A cat is light, so
     a scouted board never creaks; it shows its number, or a creak mark if it is creaky. Scouted
     boards count as stood on.
- **Hints stay separate from scout steps.** A hint is "the cat sniffed out a board": it marks one
  board that is certainly safe from what she can already see. Hints are data from the solver, like
  Follow the scent's `fix` moves.
- **A plain room, not the case's floor plan**, so it does not feel like a second Follow the scent.

## Rules to carry over from the project

- A complete puzzle on its own; the answer is a route, never a room, suspect or weapon name.
- Red-pencil marks for boards she thinks creak (her marks are moves, saved like any other).
- Three creaks (hers or the cat's in stage 1) wake the household: she is caught.
- Solve button with the in-app "Are you sure? This can't be undone" `Dialog`; it shows a safe route
  and the creaky boards, records `revealed`, and still unlocks the clue.
- Seeded from the case ref through `Rng`; only her moves are saved.

## Generator

A layout is kept only if a solver can finish it **without guessing**:
- Stage 1: from both start boards, the solver may only step onto boards it can prove safe from the
  numbers on its trail, and must make the trails touch.
- Stage 2: the same, from the joined trail to the desk, now allowed up to 3 scout steps on boards it
  cannot prove safe. A layout that needs no scout steps at all is weaker; prefer layouts that need
  1 or 2 so the scout matters (to measure).
- Reject and re-roll otherwise; record re-roll counts per level in a sweep, like the other games.

## Levels (first guess, to tune by sweep)

At 360px wide a row fits at most 7 boards of 44px, so bigger levels grow taller, not wider.

| | Easy | Medium | Hard |
|---|---|---|---|
| Board (wide × tall) | 6×6 | 7×8 | 7×10 |
| Board size at 360px | 52px | 45px | 45px |
| Creaky share | ~15% | ~18% | ~22% |
| Steps | 8 directions | 8 directions | 4 directions (no diagonals) |

Where things sit (chosen from the sweep below): she starts bottom-left by the door, the cat
top-left by the window, so they meet along the left wall; the desk is half way up the right wall,
so stage 2 crosses the room. The starts and the boards around them never creak; the desk never
creaks, but the boards around it can.

## Proof of concept (2026-12-09)

A playable page: https://claude.ai/artifact/LpxmYUyP7LJ8LZJkX4Hfnd (private to the owner), with
the levels and positions above. On hard the buttons end at 777px of a 780px screen. Its checker
only makes safe deductions (single numbers, and one number's boards inside another's), steps every
safe board it can before scouting, and scouts the unknown board nearest the desk. The generator
keeps the first floor that needs 1 or 2 scout steps.

Four layouts compared, 500 random floors per level (before the generator throws any away). Cells
are: solvable without guessing, then how many of the 500 needed 1, 2 or 3 scout steps.

| Layout | Easy | Medium | Hard |
|---|---|---|---|
| Starts at opposite corners, desk by the cat (first version, 6×6/7×7/8×8) | 96%; 5/0/0 | 82%; 36/0/0 | 37%; 21/5/2 |
| Opposite corners, desk mid-right, safe ring round the desk | 100%; 0/0/0 | 83%; 2/0/0 | 45%; 2/0/0 |
| Both on the left wall, desk mid-right, no safe ring (chosen) | 97%; 18/0/0 | 85%; 29/8/3 | 45%; 21/16/5 |
| Both mid-wall top and bottom, desk mid-right, no safe ring | 99%; 0/0/0 | 94%; 5/0/0 | 53%; 10/2/0 |

What it shows: the scout only matters when the floor would otherwise need a guess, and most
random floors don't. The chosen layout makes that happen most often, so the generator finds a
floor that needs scouting in about 10 to 20 tries. Easy almost never needs 2 scout steps, so the
3 are generous there. Careless scouting can still leave her without a safe step (she then risks a
creak, or uses Solve).

## Open questions

1. When she is caught: start the same floor again with her marks kept, or count a loss and offer
   a fresh floor? ("She can never get stuck" is covered by Solve either way.)
2. Do the cat's steps in stage 1 creak like hers (they do in this draft), or is the cat always
   light and only limited by scout steps in stage 2?
3. Does stage 2 start from the whole joined trail, or from where they met?
4. Is the desk shown from the start, or revealed when they meet?
5. Touch control: tap a board to step, long-press to mark, or the Step / Pencil switch the
   proof of concept uses?
6. Clue game in a Play case (its letter and roll), a Shelf game on its own, or both.
7. Art: parquet boards, the cat standee, the desk prop, a creak mark; follow `docs/art-guide.md`.
