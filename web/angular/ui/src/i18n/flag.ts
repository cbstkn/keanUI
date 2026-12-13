import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** The flags of the languages the package ships. */
export type FlagCode = 'it' | 'gb';

let drawn = 0;

/**
 * A round flag beside a language's name. Decoration: hidden from assistive technology,
 * so it always sits next to the name. Its colours are the flag's, not the brand's;
 * the ring keeps a white edge visible on any surface. Drawn from flag-icons
 * (MIT, THIRD_PARTY_NOTICES.md).
 */
@Component({
  selector: 'keanu-flag',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-flag', 'aria-hidden': 'true', '[attr.data-flag]': 'code()' },
  template: `<svg class="keanu-flag-image" viewBox="0 0 512 512" focusable="false">
    <clipPath [attr.id]="clip"><circle cx="256" cy="256" r="256" /></clipPath>
    <g [attr.clip-path]="'url(#' + clip + ')'">
      @switch (code()) {
        @case ('it') {
          <path fill="#ffffff" d="M0 0h512v512H0z" />
          <path fill="#009246" d="M0 0h170.7v512H0z" />
          <path fill="#ce2b37" d="M341.3 0H512v512H341.3z" />
        }
        @case ('gb') {
          <path fill="#012169" d="M0 0h512v512H0z" />
          <path fill="#ffffff" d="M512 0v64L322 256l190 187v69h-67L254 324 68 512H0v-68l186-187L0 74V0h62l192 188L440 0z" />
          <path fill="#c8102e" d="m184 324 11 34L42 512H0v-3zm124-12 54 8 150 147v45zM512 0 320 196l-4-44L466 0zM0 1l193 189-59-8L0 49z" />
          <path fill="#ffffff" d="M176 0v512h160V0zM0 176v160h512V176z" />
          <path fill="#c8102e" d="M0 208v96h512v-96zM208 0v512h96V0z" />
        }
      }
    </g>
  </svg>`,
})
export class KeanuFlag {
  readonly code = input.required<FlagCode>();
  protected readonly clip = `keanu-flag-${++drawn}`;
}
