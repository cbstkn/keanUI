'use client';
/**
 * The seconds left before the reader can try again, from a deadline the server gave (milliseconds since the epoch).
 * The count is not read aloud each second; its end is.
 */
import { type ReactNode, useEffect, useEffectEvent, useState } from 'react';

import { type DataAttributes, host } from '../host.ts';
import { useUi } from '../provider/context.ts';
import { useText } from '../provider/texts.ts';

export interface CountdownProps extends DataAttributes {
  readonly deadline: number;
  /** Called once the deadline has passed. */
  readonly onElapsed?: (() => void) | undefined;
}

export function Countdown({ deadline, onElapsed, ...data }: CountdownProps): ReactNode {
  const { clock } = useUi();
  const t = useText();
  /** The whole seconds left; unknown until the clock has been read. */
  const [seconds, setSeconds] = useState<number | null>(null);
  const elapsed = useEffectEvent(() => onElapsed?.());

  useEffect(() => {
    let cancel = (): void => undefined;
    const update = (): void => {
      const left = Math.max(0, Math.ceil((deadline - clock.now()) / 1000));
      setSeconds(left);
      if (!left) {
        elapsed();
        return;
      }
      cancel = clock.setTimeout(update, 1000);
    };
    update();
    return () => cancel();
  }, [deadline, clock]);

  return host(
    'keanu-countdown',
    data,
    seconds ? (
      <span role="timer" aria-live="off">
        {t('keanu.countdown.wait', { SECONDS: String(seconds) })}
      </span>
    ) : null,
    <span role="status" aria-live="polite">
      {seconds === 0 ? <span>{t('keanu.countdown.now')}</span> : null}
    </span>,
  );
}
