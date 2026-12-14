import { ChangeDetectionStrategy, Component, effect, input, output, signal } from '@angular/core';

/**
 * The seconds left before the reader can try again, from a deadline the server gave
 * (milliseconds since the epoch). The count is not read aloud each second; its end is.
 */
@Component({
  selector: 'keanu-countdown, span[kCountdown]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './countdown.html',
})
export class KeanuCountdown {
  readonly deadline = input.required<number>();
  /** Emitted once the deadline has passed. */
  readonly elapsed = output();
  protected readonly seconds = signal(0);

  constructor() {
    effect((cleanup) => {
      const deadline = this.deadline();
      const update = () => {
        const seconds = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
        this.seconds.set(seconds);
        if (!seconds) this.elapsed.emit();
        return seconds;
      };
      if (update()) {
        const id = setInterval(() => {
          if (!update()) clearInterval(id);
        }, 1000);
        cleanup(() => clearInterval(id));
      }
    });
  }
}
