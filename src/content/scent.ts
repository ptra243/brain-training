// Words for "Follow the scent": what the dog finds at the end of a side passage, and the bell names.
// The engine (src/games/scent.ts) only knows slots; lengths must match its SCENT_FOODS/TOYS/PLAINS (tested).
// Kept out of `Content`, like the cats, so it can never change a case.

export interface ScentBellWords {
  name: string;
  sym: string;
  /** Colour of the bell's mark on the board and its button. */
  color: string;
}
export interface ScentWords {
  foods: readonly string[];
  toys: readonly string[];
  plains: readonly string[];
  bells: readonly ScentBellWords[];
}

export const scentWords: ScentWords = {
  foods: ['canapé', 'chicken', 'bin'],
  toys: ['ball', 'bone', 'sock'],
  plains: ['slipper', 'cushion', 'scarf', 'basket'],
  bells: [
    { name: 'blue', sym: '●', color: '#3a6ea5' },
    { name: 'green', sym: '▲', color: '#3f8f5a' },
  ],
};
