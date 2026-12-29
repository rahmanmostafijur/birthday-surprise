/**
 * Picking a love note out of the orbit. Like the key hunt, each 3D card has an
 * invisible DOM button pinned over it, so touch and keyboard both work.
 */

/** Scroll window during which notes can be picked: while they circle the heart. */
export const PICK_WINDOW = [0.632, 0.738] as const;

export interface ReasonDeck {
  /** The note held up to the reader, or null. */
  picked: number | null;
  hover: number | null;
  buttons: Map<number, HTMLButtonElement>;
}

export const reasonDeck: ReasonDeck = { picked: null, hover: null, buttons: new Map() };

/** What picking note `index` does: takes it, swaps to it, or puts it back. */
export const nextPick = (picked: number | null, index: number): number | null => (picked === index ? null : index);

export const canPick = (progress: number): boolean => progress >= PICK_WINDOW[0] && progress <= PICK_WINDOW[1];
