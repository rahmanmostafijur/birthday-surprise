/**
 * Render layer for objects the floor mirrors leave out. Mirrors redraw the
 * scene with a camera of their own that sees only layer 0; the main camera
 * sees this layer too. Used for small detail that the blurred reflection
 * cannot show, and for glass, which would redraw the scene once more.
 */
export const UNMIRRORED_LAYER = 1;
