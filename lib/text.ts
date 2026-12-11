const TRAILING_HEART = /\s*(❤️|❤|♥️|♥)\s*$/u;

/**
 * Splits a trailing heart emoji off a message so 3D text (whose fonts have
 * no emoji glyphs) can render it as a real heart instead.
 */
export function splitTrailingHeart(text: string): { text: string; hasHeart: boolean } {
  const hasHeart = TRAILING_HEART.test(text);
  return { text: text.replace(TRAILING_HEART, ''), hasHeart };
}
