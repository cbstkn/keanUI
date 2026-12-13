/**
 * Who answers a page-wide shortcut when more than one control offers it (two triggers of the command palette): the
 * one claimed last, while it stays; a release hands the shortcut back to the claim before it. Both frameworks share
 * `commandShortcut`, so a page answers Ctrl+K (⌘K) once.
 */

/** A control's claim on the shortcut. */
export interface ShortcutClaim {
  /** Whether this claim answers the shortcut now. */
  owns(): boolean;
  /** Gives the claim up; a second release changes nothing. */
  release(): void;
}

export interface ShortcutOwner {
  claim(): ShortcutClaim;
}

export function createShortcutOwner(): ShortcutOwner {
  const claims: symbol[] = [];
  return {
    claim() {
      const token = Symbol('claim');
      claims.push(token);
      return {
        owns: () => claims.at(-1) === token,
        release() {
          const at = claims.indexOf(token);
          if (at >= 0) claims.splice(at, 1);
        },
      };
    },
  };
}

/** The owner of the command palette's shortcut, for every trigger on the page. */
export const commandShortcut: ShortcutOwner = createShortcutOwner();
