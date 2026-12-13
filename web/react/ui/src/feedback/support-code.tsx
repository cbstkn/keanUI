'use client';
/**
 * A support code the reader can give to whoever helps them, with the way to copy it. A long code is shortened on
 * screen (its first and last four characters), and given whole to assistive technology and to the copy. Where it does
 * not fit beside its label it moves to the next line whole; it breaks only where it is wider than a line.
 */
import type { ReactNode } from 'react';

import { classes, type DataAttributes, host } from '../host.ts';
import { useText } from '../provider/texts.ts';
import { CopyFeedback } from './copy-feedback.tsx';

export interface SupportCodeProps extends DataAttributes {
  readonly code: string;
}

export function SupportCode({ code, ...data }: SupportCodeProps): ReactNode {
  const t = useText();
  /** What a long code shows on screen; nothing for a code short enough to show whole. */
  const short = code.length > 20 ? code.slice(0, 4) + '…' + code.slice(-4) : null;
  return host(
    'keanu-support-code',
    { ...data, className: 'keanu-support-code' },
    <span className="keanu-support-code-reference">
      <span className="keanu-support-code-label">{t('keanu.supportCode.label')}</span>{' '}
      <code className={classes('keanu-support-code-value', short && 'keanu-support-code-short')} dir="ltr" aria-hidden={short ? 'true' : undefined}>
        {short ?? code}
      </code>
      {short ? (
        <span className="keanu-visually-hidden" dir="ltr">
          {code}
        </span>
      ) : null}
    </span>,
    <CopyFeedback
      value={code}
      label={t('keanu.supportCode.copy')}
      copiedMessage={t('keanu.supportCode.copied')}
      manualMessage={t('keanu.supportCode.manual')}
      fieldLabel={t('keanu.supportCode.field')}
    />,
  );
}
