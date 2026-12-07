# Night mode (Lamplight) and shelf colour tokens

Status: step 1 done (2026-12-02); step 2 next. Mockup: "Night mode, dimmed" row on the Library home canvas
(https://claude.ai/artifact/JwRfscWuZEQGKRbbjx8yb2, artboards `LibLamp` and `TableLamp`), beside the
full dark pages (`LibNight`, `TableNight`) the owner set aside for it.

## The look (owner, 2026-11-28: dimmed, not dark pages)

Lamplight keeps the paper light but dims it to a warm grey-cream, about half the brightness of honey
oak, with dark ink. The room goes dark: near-black felt and wall, dimmed spines, ribbons and brass, and a
stronger lamp glow. Every minigame, portrait and map drawn for light paper keeps working unchanged,
which is why this was picked over dark pages. Values to start from are the `lamp` palettes in the
canvas's `CosyLibrary` and `CosyTable` components (page `#cdbf9f`, ink `#1e1a14`, felt `#1d3a2e`,
brass `#b8923f`, pencil `#9a2a24`).

## Why tokens first

Today the shelf has about 530 colour literals (226 distinct) in `src/shelf/*.css` and its TSX, and
midnight green only covers the dozen variables at the top of `OpenBook.module.css`. A night look, and
any palette tuning, needs every colour to come from one place.

## Build

**Step 1, colour tokens (changes nothing she can see).** Can run before the flip to Shelf.
- One file, `src/shelf/palette.css`, imported by the shelf chunk: about 30 named tokens on
  `body.shelf` (paper, paper-deep, paper-line, card, ink, ink-soft, ink-faint, pencil, felt, felt-deep,
  wood, cover, brass, brass-deep, foil, the three ribbons, sticker, glow, and a shadow colour as
  channels so `rgb(var(--shadow) / .3)` keeps each alpha). Names by role, never by colour.
- Every shelf CSS module and inline SVG colour reads a token. Inline SVG uses `style={{ fill: … }}`
  or `currentColor`, since a `fill="var(…)"` attribute doesn't resolve.
- Shades within a just-visible step of each other (for example `#fffcf3`, `#fffdf6`, `#fbf4e2`) merge
  into one token; anything further apart gets its own token or stays a named one-off in `palette.css`.
- The midnight-green block moves into `palette.css` as `body.shelf.midnight { … }`, overriding tokens.
- The puzzle page's mapping of the classic variables (`--baize`, `--card`, `--ink`…) to paper reads
  the tokens, so a game on the page follows the palette. `src/styles.css` is not touched.
- Proof: screenshots of every `shelf-*` `#dev` preview before and after; any pixel difference beyond
  the merged shades is a bug.

**Step 1 as built (2026-12-02).** `src/shelf/palette.css`, imported from `ShelfPage.tsx` and
`DevPreview.tsx`, holds about 190 `--sh-*` tokens: about 55 role tokens, shadow and sheen as channels
(`rgb(var(--sh-shadow) / .3)`), about 118 one-offs named by where they paint (made by script, e.g.
`--sh-book-verso-bg-4`), the book's `--sh-live-*` roles and the midnight block. The prefix is there
because `--ink`, `--brass`, `--card` and `--pencil` are classic variables the games on the puzzle page
read. The book's own `--felt`, `--paper`… still sit on `.app`/`.leaf` and read `--sh-live-*`; midnight
swaps only the live roles, on a plain `body.shelf.shelf-midnight` class (`OpenBook.tsx`). Four shades
within 3 per channel were merged; screenshots of 40 shelf screens matched at tolerance 0.05. Left
literal on purpose: the doodle art in `Bookcase.tsx`, `PuzzleLabel.tsx`, the game colours and label
papers in `labels.ts`, the tin's back-button art, and `BACKDROP` keyframes in `PuzzlePage.tsx` (Web
Animations, kept in step with `--sh-felt` by a comment; night will need it to read the token).

**Step 2, the tuning page `#dev/palette`.** First give the one-offs role names and fold the ones that
are really a role at another alpha into the role, so the page shows about 40 pickers, not 190 (each
fold is a tiny visible change: screenshot it as step 1 did). One colour picker per token beside live shelf screens (the
bookcase, Case page, a puzzle page with a game, the notebook grid, a campaign room page), with a
palette switch (honey oak, midnight, lamplight, lamplight at midnight) and "Copy CSS", which copies
that palette's block ready to paste into `palette.css`. Dev only; nothing is saved.

**Step 3, the night palette.** `body.shelf.night { … }` with the Lamplight values, and
`body.shelf.night.midnight` for the midnight chapters at night. Tuned on `#dev/palette`, checked with
`browser-check` on the previews. Also the `theme-color` meta at night. A minigame's own hard-coded
whites (in `src/game` and `src/games`) are left as they are; if any glare on the dimmed paper, the
fallback is a slight `filter: brightness()` on the game area at night only.

**Step 4, her setting (after the flip to Shelf).** "Night" in the options sheet: Off, On, or Match my
phone (`prefers-color-scheme`), in its own localStorage key like the look. Shelf only; Classic never
gets a night look.

## Open

- Whether "Match my phone" is the default, or Off.
- The candle and night-replay scenes are already dark; check they still read at night.
