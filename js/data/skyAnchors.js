/*
 * The 14 atmospheres are fixed stars on the result sky map.
 *
 * Coordinates live in a unit square with the origin at the bottom-left, so a
 * renderer converts them with `y_css = 1 - y`. The side is the hand-set side
 * the label sits on; there is no runtime collision pass on purpose.
 *
 * Keys must stay exactly the ids from `vibeThemes`.
 */
export const SKY_ANCHORS = Object.freeze({
  cosmos: Object.freeze({ x: 0.12, y: 0.80, side: 'right' }),
  zen: Object.freeze({ x: 0.28, y: 0.90, side: 'right' }),
  mysterious: Object.freeze({ x: 0.50, y: 0.80, side: 'top' }),
  solar: Object.freeze({ x: 0.90, y: 0.88, side: 'left' }),
  happy: Object.freeze({ x: 0.70, y: 0.76, side: 'top' }),
  chaotic: Object.freeze({ x: 0.92, y: 0.56, side: 'left' }),
  night: Object.freeze({ x: 0.58, y: 0.48, side: 'right' }),
  neon: Object.freeze({ x: 0.84, y: 0.32, side: 'left' }),
  retro: Object.freeze({ x: 0.66, y: 0.18, side: 'right' }),
  cozy: Object.freeze({ x: 0.44, y: 0.12, side: 'top' }),
  forest: Object.freeze({ x: 0.30, y: 0.30, side: 'left' }),
  nature: Object.freeze({ x: 0.14, y: 0.16, side: 'right' }),
  melancholic: Object.freeze({ x: 0.24, y: 0.56, side: 'bottom' }),
  creative: Object.freeze({ x: 0.42, y: 0.58, side: 'bottom' }),
});

export const SKY_ANCHOR_IDS = Object.freeze(Object.keys(SKY_ANCHORS));

export const SKY_CENTROID = Object.freeze(
  SKY_ANCHOR_IDS.reduce((center, id) => {
    const anchor = SKY_ANCHORS[id];
    return { x: center.x + anchor.x / SKY_ANCHOR_IDS.length, y: center.y + anchor.y / SKY_ANCHOR_IDS.length };
  }, { x: 0, y: 0 }),
);
