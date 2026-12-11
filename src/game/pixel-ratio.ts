/**
 * Multiplier for the canvas backing store over CSS pixels.
 *
 * Phaser 4's ScaleManager has no `resolution` option: in RESIZE mode the
 * drawing buffer is exactly the CSS size, so on a high-density phone every
 * rendered pixel is stretched by the browser and the park looks blurry
 * next to the crisp HTML HUD. When this is > 1, createPark therefore runs
 * the game at a logical size of CSS × PIXEL_RATIO device pixels
 * (Scale.NONE + zoom 1/PIXEL_RATIO for the canvas style), and camera zooms
 * are multiplied by the same factor (park handleResize, the room shell) so
 * the framing on screen is unchanged — only sharper.
 *
 * Capped at 2: beyond that the extra fill cost buys little on the cheap
 * phones that need the sharpness most. Append `?dpr=2` to the URL to
 * preview the effect on a desktop (values clamp to 1..2).
 */
export const PIXEL_RATIO: number = ((): number => {
  if (typeof window === 'undefined') return 1;
  const fromUrl = Number(new URLSearchParams(window.location.search).get('dpr'));
  const raw = Number.isFinite(fromUrl) && fromUrl > 0 ? fromUrl : window.devicePixelRatio || 1;
  return Math.min(2, Math.max(1, raw));
})();
