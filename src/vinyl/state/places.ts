/**
 * The few elements the room's code reaches outside React's drawing: the slots
 * Spotify's floating player sits over (the deck's, and the small window's),
 * and the deck's stage, brought into sight when a record is pulled from far
 * down the page.
 */
export const places = {
  deckSlot: null as HTMLElement | null,
  miniSlot: null as HTMLElement | null,
  stage: null as HTMLElement | null,
};
