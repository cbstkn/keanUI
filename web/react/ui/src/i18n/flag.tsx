/**
 * A round flag beside a language's name. Decoration: hidden from assistive technology, so it always sits next to the
 * name. Its colours are the flag's, not the brand's. Drawn from flag-icons (MIT, THIRD_PARTY_NOTICES.md). A pure
 * component: a server component may render it (`useId` is one of the hooks a server renders).
 */
import { type ReactElement, useId } from 'react';

import { host } from '../host.ts';

/** The flags of the languages the package ships. */
export type FlagCode = 'it' | 'gb';

function paths(code: FlagCode): ReactElement {
  return code === 'it' ? (
    <>
      <path fill="#ffffff" d="M0 0h512v512H0z" />
      <path fill="#009246" d="M0 0h170.7v512H0z" />
      <path fill="#ce2b37" d="M341.3 0H512v512H341.3z" />
    </>
  ) : (
    <>
      <path fill="#012169" d="M0 0h512v512H0z" />
      <path fill="#ffffff" d="M512 0v64L322 256l190 187v69h-67L254 324 68 512H0v-68l186-187L0 74V0h62l192 188L440 0z" />
      <path fill="#c8102e" d="m184 324 11 34L42 512H0v-3zm124-12 54 8 150 147v45zM512 0 320 196l-4-44L466 0zM0 1l193 189-59-8L0 49z" />
      <path fill="#ffffff" d="M176 0v512h160V0zM0 176v160h512V176z" />
      <path fill="#c8102e" d="M0 208v96h512v-96zM208 0v512h96V0z" />
    </>
  );
}

export function Flag({ code }: { readonly code: FlagCode }): ReactElement {
  // An id of its own for its clip, valid in url(#…): two flags on a page never share one.
  const clip = `keanu-flag-${useId().replace(/[^\w-]/g, '')}`;
  return host(
    'keanu-flag',
    { className: 'keanu-flag', 'aria-hidden': 'true', 'data-flag': code },
    <svg className="keanu-flag-image" viewBox="0 0 512 512" focusable="false">
      <clipPath id={clip}>
        <circle cx="256" cy="256" r="256" />
      </clipPath>
      <g clipPath={`url(#${clip})`}>{paths(code)}</g>
    </svg>,
  );
}
