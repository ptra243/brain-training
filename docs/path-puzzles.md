# Path puzzles: Mirrors and Railroad — game design

Draft, 2026-10-28. Copied from the Claude Doc
https://claude.ai/artifact/QX9dBYx6qDJoXeMEnb2VfY; this file is the working copy from here on.

## Decided 2026-12-07: Follow the scent, with the lantern

The first path game is **Follow the scent**, not Mirrors on its own. It grew from the prototype
artifact "Follow the Scent" (https://claude.ai/artifact/JPsVkkvDBahamknrjAiEsT, 2026-11-11), which
is Railroad's turn-the-pieces idea with the house dog. Mirrors comes back as a lantern layer over the
same house. The sections after this one are the earlier draft; where they disagree, this wins.

**The dog.** The house is a grid of corridor pieces. The dog starts at the scene and at every step
takes the open way that smells strongest: food (or a lit toy) first, then the trail, then anything
else. She turns pieces so the trail joins up to the hiding place, then sends him ("Off you go").

**What the owner's first play showed, and the fixes:**
- *She couldn't see where he'd go.* A live paw trail now runs from the scene along the way he would
  go right now and stops where he'd stop. It updates after every move. No tries or stars.
- *Bell pulls felt like a Rubik's cube* (pieces on two bells, so fixing one bell broke the other).
  Each piece now turns with one bell only, a bell turns 2–3 pieces, and pressing a bell first lights
  up every piece it turns.
- *Counting turns* ("turn it 3 times") is a hint, not a standing clue: the cat's ladder below.

**The lantern.** Some squares on his route are dark: she can't see the piece, its bell or the scent,
can't turn it, and the paw trail stops at its edge with a "?". A lantern in a doorway on the board's
edge shines a beam straight across the house; mirrors (/ or \) stand only on squares the dog never
walks on, so the two layers never share a square. The beam lights every square it crosses.
- **Toys** (ball, bone, sock) sit at dead ends off the trail. He ignores a toy in the dark; a lit toy
  pulls him like food. So the beam must light the dark squares and keep every toy dark.
- **Two modes, Lantern and Dog**, switchable any time; a tap means only one thing in each. The paw
  trail always follows the light as it is now. The lantern shows a counter ("2 of 3 dark squares
  lit · a toy is lit") as a guide; the only win is the dog reaching the hiding place.

| Level | Grid | Lantern | Dog |
|---|---|---|---|
| Easy | 5×5 | none | plain pieces only |
| Medium | 6×6 | mirrors standing, flip only; 1–2 dark squares, 1 toy | doors on food, 1 bell |
| Hard | 7×7 | 2–3 mirrors placed from a tray (tap a square: /, \, back to the tray); 2–3 dark squares, 2 toys | doors on food, 2 bells |

Flip-only mirrors with a live beam are too easy on their own (flip whichever one goes wrong); the
toy to avoid is what makes Medium's lantern a puzzle, and placing mirrors makes Hard's.

**Generation, answer first:** build the dog's house as the prototype does (trail, turning pieces,
food doors, side passages, filler corridors); run a random beam from an edge that turns only on
squares the dog never walks on; make dark the trail squares it crosses, turning pieces and doors
first; add toy dead ends off the trail on squares the beam misses, at least one where a wrong flip
would send the beam; put mirrors on the beam's turns, then scramble the flips (Medium) or move them
to the tray (Hard); scramble the pieces and bells by playing moves backwards.

**Hints (the cat):** Lantern: sits on the first mirror the beam goes wrong at; then says which way it
should lean; then sets it. Dog: sits on the piece where the paws go wrong; then says how many more
turns or pulls it needs ("the green bell needs two more pulls"); then turns it.
**Solve** sets both layers to the answer and records the game as revealed. Winning unlocks the
case's clue; the hiding place is never a room or weapon answer.

**Second prototype** (2026-12-07, all of the above): "Scent and lantern",
https://claude.ai/artifact/GKPSeM8y2xL195D6rSxLdF. 300 seeds per level pass its check (answer
wins, scramble doesn't, toys dark, dark squares lit by the answer beam, following hints wins).
Owner's first play: fine to play; the lantern wasn't obvious the first time.

**First-time tutorial** (decided after that play): the first time she opens a Medium or Hard house,
a small hand-built 4×4 house in three cat-led steps, the square in question pulsing: (1) "This
square is too dark to see. Point the lantern at it." — she flips one mirror and watches the beam
swing; (2) "The beam lights whatever it crosses, toys included, and he'll chase a toy he can see." —
one more flip puts the ball in the dark; (3) "Now turn the pieces for the dog." Under a minute,
skippable, seen-once flag in storage, and a small "How to play" link to see it again.

**The case's map:** in the app the board uses the case's floor plan, not four made-up rooms. The
house's cell grid is sampled onto the level's grid (each square takes the room under its centre),
with the case's room names and colours, listed in a key under the board (done 2026-12-07).

**Walls and doorways** (decided 2026-12-08; colour alone did nothing for play). A wall stands
between squares of different rooms; each pair of rooms the case joins by a door gets one doorway on
the board, the middle of the edges where they meet (the manor has no doors: rooms that share a wall
get one). A door can vanish when two rooms don't meet on the small board; that's fine. Every corridor
obeys the walls (trail, side passages, food, toys, filler); a piece may be turned to face a wall, and
the dog and the paw trail stop there. **The lantern's beam ignores walls.** The engine knows only
blocked edges, never rooms; without walls it builds exactly the houses it built before.
Measured with the engine's trail search (50 seeds × 8 orientations × 6 houses): a trail exists at
every level for every house except the T Lodge on Easy (2 of 8 orientations: its start side reaches
only the bedroom), which falls back to a doorway in every wall two rooms share. Fallbacks in order: 1
doorway per pair, 2, every shared wall, no walls (no house in the full sweep needs the last); the trail passes through 4–6 rooms and 3–5 doorways. The old "doors on
food" pieces may want another name (gates) so they aren't confused with room doors.

**Later:** Mirrors on its own as a second game on the same engine; Railroad's sliding stays out.

## Summary

Mirrors and Railroad are the same puzzle underneath: arrange tiles on a grid so a path runs from a
start to a goal. We build one grid-and-path engine and give it two skins. Mirrors bounces a light
beam in straight lines; Railroad carries a train through curves and junctions. Both are short
spatial-reasoning puzzles, a different brain skill from the word, number and logic games already on
the site.

## The shared engine

A tile grid, a tracer that follows the path from the start, and a generator that builds the answer
first so every seeded puzzle is solvable.

- **Grid:** a small rectangle (5×5 to 7×7 fits 360px with 44px touch targets). Each cell is empty,
  a fixed tile, or a movable tile.
- **Tiles:** each tile maps an entry side to an exit side (or several, for splitters and junctions).
  A mirror maps north to east; a curved rail does the same. Rotation turns the mapping.
- **Tracer:** start at the source, step cell to cell following each tile's mapping, and stop at the
  goal, a wall, an empty cell (mirrors: the beam keeps going straight) or a loop. The tracer also
  draws the partial path live, so she sees how far it gets.
- **Generation:** lay down a valid route first, place the tiles it needs, add decoy tiles, then
  scramble (rotate and, on harder levels, move). The puzzle is solvable by construction; no solver
  is needed.
- **Uniqueness:** optional. Several solutions are fine for a casual puzzle. For a clue game, check
  with a small search that the intended route is the only one, or just accept any route that
  reaches the goal.
- **Difficulty levers:** grid size, number of movable tiles, scramble depth, decoys, and whether
  pieces move or only rotate.
- **Seeds:** same code, same puzzle, like every other game. Her moves are the only saved state.

## Mirrors

Move and rotate mirrors so a lantern's beam lands on a target.

| Piece | What it does | From level |
| --- | --- | --- |
| Mirror | Turns the beam 90°; tap to flip between / and \ | Easy |
| Block | Stops the beam; fixed | Easy |
| Target | Lights up when the beam hits it; all must light | Easy |
| Splitter | Half-silvered: the beam goes both straight and turned | Medium |
| Coloured filter | Lets only one colour through | Hard |
| Second lantern | A second beam in another colour, each to its own target | Hard |

- **Easy:** rotate only, one beam, one target, 3–4 mirrors.
- **Medium:** some mirrors move as well; a splitter and two targets.
- **Hard:** filters and two coloured beams ("the red beam must hit the red gem").
- **Mystery tie-in:** the lantern beam lands on a portrait, a safe or a loose floorboard, revealing
  where something was hidden. The room it points to comes from the clue, never from the puzzle's
  answer, following the rule that answers are never a room name.

## Railroad

Rotate and move track pieces until the train can run from the start station to the end.

| Piece | What it does | From level |
| --- | --- | --- |
| Straight | Connects opposite sides | Easy |
| Curve | Connects two adjacent sides | Easy |
| Fixed station | Start or end; can't move | Easy |
| Crossing | Two straights crossing; the train goes straight through | Medium |
| Points (junction) | One side splits to two; tap to switch | Hard |
| Must-visit stop | A station the route has to pass through | Hard |

- **Easy:** rotate only. A quick 2-minute puzzle.
- **Medium:** rotate plus a few must-visit stops.
- **Hard:** pieces also slide into an empty square, 15-puzzle style. Kept as its own level because
  sliding adds a lot of planning on a phone.
- **Win:** tap "Run the train" and watch it travel; it stops where the track breaks, showing her
  where to look.
- **Mystery tie-in:** an alibi check. The route proves whether a suspect's train could have reached
  that station in time, so the reward is a timing clue.

## UI on the phone

One square grid filling the width, with the path drawn live as she works.

- **Tap to rotate**, drag to move. A movable tile has a small handle; a fixed one looks bolted down.
- **Live path:** the beam or track lights up as far as it currently reaches, so every move shows
  its effect.
- **Undo** steps back through moves; unlimited, since there's no hidden information.
- **Look:** Mirrors in the manor at night, brass mirrors and a warm lantern beam on dark wood.
  Railroad as a toy train set on the card table's baize.
- **Solve button:** shows the generated route and records the game as revealed.
- **Hints:** the house cat nudges one tile into place.

## Open questions

Answered 2026-12-07 by the section at the top: Follow the scent first (Mirrors as its lantern
layer, then on its own); any route that reaches the goal wins; 5×5, 6×6, 7×7; standalone
prototype first, then a clue game she can pick (not in Play's random rotation at first); sliding
stays out. The list below is the original draft.

- [ ] Build Mirrors first, then Railroad on the same engine?
- [ ] Any route that reaches the goal wins, or only the intended one?
- [ ] Grid size per level (5×5, 6×6, 7×7)?
- [ ] Standalone only at first, or clue games in the mystery from the start?
- [ ] Is sliding in Railroad fun on a phone, or should it stay rotate-only?
