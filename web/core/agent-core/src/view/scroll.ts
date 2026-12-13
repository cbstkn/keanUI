// Whether the list of messages follows the end of the answer. It follows until the reader scrolls away, then stays
// where the reader put it and only notes that something new arrived; it follows again when the reader comes back to
// the end, asks for it, or sends a message. Framework-free: the component measures and scrolls, this decides.

export interface ScrollState {
  /** The list keeps the end in view as the answer grows. */
  readonly following: boolean;
  /** Something arrived while the reader was elsewhere. */
  readonly unseen: boolean;
}

export type ScrollEvent =
  /** The reader, or the list itself, scrolled: `fromEnd` is how far the end is below the view, in pixels. */
  | { readonly type: 'scrolled'; readonly fromEnd: number }
  /** The content got taller. */
  | { readonly type: 'grew' }
  /** The reader asked for the latest. */
  | { readonly type: 'jump' }
  /** The reader sent a message, which is always shown. */
  | { readonly type: 'sent' };

/** How close to the end still counts as being at the end. */
export const FOLLOW_WITHIN = 48;

export const FOLLOWING: ScrollState = { following: true, unseen: false };

export function scrollPolicy(state: ScrollState, event: ScrollEvent): { readonly state: ScrollState; readonly scrollToEnd: boolean } {
  switch (event.type) {
    case 'scrolled': {
      const following = event.fromEnd <= FOLLOW_WITHIN;
      return { state: { following, unseen: following ? false : state.unseen }, scrollToEnd: false };
    }
    case 'grew':
      return state.following ? { state, scrollToEnd: true } : { state: { following: false, unseen: true }, scrollToEnd: false };
    default:
      return { state: FOLLOWING, scrollToEnd: true };
  }
}
