/**
 * The floating messages, measured where the other guards only picture them:
 *
 * - the stack never leaves the viewport: on a small phone and a short window, with the
 *   text at its size and at twice it (the root's size, as a phone's text setting gives
 *   it), it scrolls inside itself and every close button can be reached;
 * - on a phone two messages at most are open, the others behind a button that opens them;
 * - in a narrow column the icon of the tone sits above the words, no word is broken in
 *   the middle, and a support code moves to the next line whole;
 * - closing a message from the keyboard sends the focus to the next message, or back
 *   to where it was before the messages; never to the page's body;
 * - a message leaves with a short movement, and at once with reduced motion;
 * - what floats, and a notice that appears in a page, is said by a live region that was
 *   in the accessibility tree before it (Chromium's own tree, read through its protocol).
 */
import { messages } from '@keanui/ui-guards';

import gallery from './gallery.config.mjs';

messages(gallery);
