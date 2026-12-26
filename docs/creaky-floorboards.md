# Creaky floorboards

Status: built (2026-12-25). Playable at `#dev/creaky` and as a game she can pick in a Play case (letter
`L`, never drawn at random). Rules settled with the owner the same day. These rules replace the 2026-12-09
draft (two stages, a desk, 3 scout steps, three creaks and she is caught), which is in git history.

A route puzzle on one dark floor, in the family of Minesweeper. She crosses to a red door one
connected board at a time, using the numbers to avoid the creaks.

## Decided with the owner

- **Reach the door, don't clear the floor.**
- **Two starting places, both open from the start.** She starts at the bottom edge; the cat starts
  somewhere else on the floor. She can step on any board joined to either one. If she is stuck on her
  side, she works in from the cat's, and its numbers may unlock hers.
- **Connected steps only:** up, down, left or right, never diagonally. Each number counts all eight
  boards around it. One board opens per step.
- **Meeting the cat is optional.** Joining the two patches earns a coin that makes her next hint free.
  There is no scouting.
- **She can't lose.** A creak adds one to her hints, stays marked and has to be walked around. Asking
  for a hint adds one too. The coin pays for a hint, never for a creak.
- **Three sizes:** 8×8, 12×12 and 17×17. 24×24 was tried and is about the limit for reading the floor
  on a phone.
- **A magnifying glass on the two larger sizes.** The whole floor stays in view at the top, and a fixed
  5×5 panel below shows the boards under the brass frame at 44px, where she taps. Drag on the floor for
  big moves or inside the panel for small ones; the panel follows her steps.
- **A plain room, not the case's floor plan**, so it does not feel like a second Follow the scent.

## Choices made while building, not yet confirmed

- The door only opens from floor joined to where **she** started, so she can't just walk the cat there.
- "Go to cat" / "Go to you" moves the glass between the two starting places.
- Hints pick a board on her side when one can be proved there.

## Other rules

- Marking without changing mode: press and hold on a phone, right-click on a PC (the owner reached for
  right-click first). The Mark button makes every tap a cross. Tapping a blank board, or a number with all its crosses,
  steps on everything around it that she can reach.
- A hint shows a safe board in gold and outlines the numbers that prove it.
- Solve, with the in-app "Are you sure? This can't be undone" `Dialog`, shows the creaks and a safe way
  to the door, records `revealed` and still unlocks the clue.
- The answer is a route, never a room, suspect or weapon name. Seeded from the case ref through `Rng`;
  only her moves are saved.

## The screen (built from this mockup, 2026-12-25)

https://claude.ai/artifact/XNDGkwkExeUEWv7cBQLZWz (private to the owner). Playable, on the shelf's
puzzle page (`src/shelf/PuzzlePage.tsx`), with the real portraits. Where it differs from the proof of
concept:

- **Buttons:** the page's own back ribbon and Solve, the cat's Hint, and the tick and cross switch. No
  "Go to cat" (tap the cat on the floor instead), no New floor or Swap sides. Level comes from the case.
- **A tick and cross switch at the glass's top right corner** (the owner asked for this). Tick: a tap
  steps. Cross: a tap marks, and the glass and its outline on the floor turn red. It sits just above the
  corner, not on the corner square, where it would always hide a board. On 8×8 it is under the floor.
- **Press and hold still marks with the tick on,** and the rule line says so: "Reach the red door. Hold
  to mark." (Kept short: a wider phone font wrapped the longer line and pushed the glass off the screen.)
- **The glass is 7×5**, using the width the side buttons took. Boards stay 44px. 8×8 has no glass and
  runs edge to edge (352px).
- **One message line** beside Hint teaches as she goes: step on a pale board, what a number means, press
  and hold to mark, try the cat's side. Notes and hints use the same line.
- **The coin is the Hint button itself:** it turns brass and says "Free hint".
- Red-pencil crosses; the hint count appears only once there is one; at the end the glass goes away and
  the clues follow the floor.

At 360×780 nothing scrolls while playing. The floor takes whatever height the lines, tools and glass leave
(about 309px, from 230px up to 328px), so a wrapped line shrinks the floor and never pushes the glass off.

## As built (measured 2026-12-25)

`src/games/creaky.ts` (rules, generator, hints), `src/game/games/CreakyGame.tsx` (the board). Desktop times over
500 / 300 / 200 seeds; the generator is now fast enough to need no worker.

| | Easy | Medium | Hard |
|---|---|---|---|
| Time to make a floor, median / worst | 1 / 13ms | 2 / 23ms | 6 / 54ms |
| Floors that fell back past rule 3 | 1 | 1 | 3 |
| Steps to the door alone, median | 16 | 33 | 52 |
| Hints from start to door, median (100 floors) | 15 | 32 | 54 |

A hint's outlined numbers and crosses are its whole proof, and the cat goes for the door as soon as she can reach it.

## Proof of concept (replaced by the build above)

- The current rules: https://claude.ai/artifact/LpxmYUyP7LJ8LZJkX4Hfnd (private to the owner). The
  generator is its `<script id="core">`, plain JavaScript with no page code, so it can be ported.
- The page it was built from, with a still cat and a coin: https://claude.ai/artifact/59iJW8XVhXpjMYTfxwcRyu

About 20% of boards creak. The boards around both starting places never do. The generator moves one
troublesome creak at a time until a floor works. It keeps a floor only if:

1. she can reach the door from her own side, without the cat and without guessing;
2. the two patches can be joined without guessing;
3. reading one number at a time gets her stuck from her side alone, but not when she also works from
   the cat's side (comparing two numbers always gets her through alone).

Measured on 340 seeded floors. Every one met all three, and the same seed always gave the same floor.

| | 8×8 | 12×12 | 17×17 |
|---|---|---|---|
| Floors tested | 200 | 100 | 40 |
| Creaks | 13 | 29 | 58 |
| Usual steps to the door, alone | 17 | 32 | 54 |
| Usual time to make a floor (desktop) | 14ms | 43ms | 268ms |
| Longest | 124ms | 440ms | about 1s |

The third rule falls back to an ordinary floor after 150 tries; that never happened here. A phone will
be slower than these times, so the largest size may need a worker or a cheaper check.

At 360×780 nothing scrolls sideways, tapped boards are 44px and the buttons end at 744px.

## Open questions

1. Is about 20% creaks right, and is 17×17 too long? Needs her playing it.
2. Do coins carry over between games in a campaign? Suggested in the owner's chat, not decided.
3. Should the cat stroll and leave paw prints on safe boards? Raised by the owner; left out for now.
4. A Shelf game on its own as well as the picked Play-case game? (Picked Play-case game: done.)
5. Art: floorboards, the cat, the door, a creak mark; follow `docs/art-guide.md`.
