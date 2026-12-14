import { InputModalityDetector } from '@angular/cdk/a11y';
import {
  createFlexibleConnectedPositionStrategy,
  createOverlayRef,
  createRepositionScrollStrategy,
  type OverlayRef,
} from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  computed,
  type ComponentRef,
  DestroyRef,
  Directive,
  effect,
  ElementRef,
  inject,
  Injectable,
  Injector,
  input,
  PLATFORM_ID,
  signal,
  untracked,
} from '@angular/core';
import { TOOLTIP_TIMES, tooltipGroup } from '@keanui/ui-core';

/** How long a tooltip stays after the pointer leaves its control, and how long a mouse pointer rests before it shows. */
const { linger: LINGER, delay: DELAY } = TOOLTIP_TIMES;

/**
 * What the tooltips of a page share (`tooltipGroup` of `@keanui/ui-core`): which of them show, and whether the reader's
 * last act moved the focus, fed with the keys and presses of the document.
 */
@Injectable({ providedIn: 'root' })
class TooltipCues {
  private readonly group = tooltipGroup();

  constructor() {
    if (!isPlatformBrowser(inject(PLATFORM_ID))) return;
    const document = inject(DOCUMENT);
    const options = { capture: true, passive: true };
    const key = (event: KeyboardEvent) => this.group.key(event.key);
    const press = () => this.group.press();
    const presses = ['mousedown', 'pointerdown', 'touchstart'];
    document.addEventListener('keydown', key, options);
    for (const type of presses) document.addEventListener(type, press, options);
    inject(DestroyRef).onDestroy(() => {
      document.removeEventListener('keydown', key, options);
      for (const type of presses) document.removeEventListener(type, press, options);
    });
  }

  /** Whether the last key pressed moved the focus, and no pointer was pressed since. */
  focusMoved(): boolean {
    return this.group.focusMoved();
  }

  /** Whether a tooltip shows, or went a moment ago: the next one needs no wait. */
  warm(): boolean {
    return this.group.warm();
  }

  /** A tooltip shows: the others leave the pointer to it, so one shows at a time. */
  shows(release: () => void): void {
    this.group.shows(release);
  }

  gone(release: () => void): void {
    this.group.gone(release);
  }
}

/** The words of a tooltip, in the overlay; the control is named already, so they are not read a second time. */
@Component({
  selector: 'keanu-tooltip',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'keanu-tooltip', 'aria-hidden': 'true' },
  templateUrl: './tooltip-pane.html',
})
export class KeanuTooltipPane {
  readonly words = input('');
}

/**
 * The name of an icon-only control, shown under it while a mouse pointer rests on it or the keyboard focuses it
 * (WCAG 1.4.13: it stays while the pointer moves onto it, and Escape dismisses it without moving the focus). A
 * pointer rests 300 ms before it shows, so one passing over the control shows nothing; while a tooltip shows (or
 * a moment after) the next one shows at once, and the keyboard's focus shows it at once. Only a key that moves the
 * focus (Tab, the arrows) counts as the keyboard's: a focus a script gives back after Escape or Enter, as a
 * closing menu or dialog does, shows nothing. It
 * shows the words the control already has as its name (`aria-label`, or the words it hides for assistive
 * technology), so it is hidden from assistive technology itself: they are never read twice. A tap on a touch
 * screen shows nothing. `[kTooltip]="text"` shows other words; `null` turns it off.
 *
 * It opens in the overlay of the CDK, above everything and inside the window, so no container clips it and it
 * never widens the page.
 */
@Directive({
  selector: '[kTooltip], [keanuTooltip]',
  host: {
    '(focus)': 'focus()',
    '(blur)': 'blur()',
    '(pointerenter)': 'enter($event)',
    '(pointerleave)': 'leave()',
    '(document:keydown.escape)': 'dismiss()',
  },
})
export class KeanuTooltip {
  /** The words to show; empty for the control's own name, `null` for no tooltip. */
  readonly kTooltip = input<string | null>();
  readonly keanuTooltip = input<string | null | undefined>('');
  readonly text = computed(() => this.kTooltip() === undefined ? this.keanuTooltip() : this.kTooltip());
  /** Whether it may show: a component whose words are shown only some of the time turns it off meanwhile. */
  readonly enabled = signal(true);

  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  private readonly injector = inject(Injector);
  private overlay: OverlayRef | null = null;
  private pane: ComponentRef<KeanuTooltipPane> | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** The wait of a resting pointer. */
  private opening: ReturnType<typeof setTimeout> | undefined;
  private readonly cues = inject(TooltipCues);
  /** Whether the keyboard focus is on the control, and the pointer on it or on the tooltip. */
  private focused = false;
  private hovered = false;

  constructor() {
    // Turned off, or given other words, while it shows: it follows at once.
    effect(() => {
      this.enabled();
      this.text();
      untracked(() => this.update());
    });
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.timer);
      clearTimeout(this.opening);
      this.cues.gone(this.release);
      this.overlay?.dispose();
    });
  }

  private readonly modality = inject(InputModalityDetector);

  /** The keyboard's focus shows it; a click or a tap focuses too, and shows nothing, as does a focus given back. */
  protected focus(): void {
    this.focused = this.modality.mostRecentModality === 'keyboard' && this.cues.focusMoved();
    this.update();
  }

  protected blur(): void {
    this.focused = false;
    this.update();
  }

  protected enter(event: Event): void {
    if ((event as PointerEvent).pointerType !== 'mouse') return;
    clearTimeout(this.timer);
    if (this.hovered) return;
    clearTimeout(this.opening);
    if (this.cues.warm()) this.rest();
    else this.opening = setTimeout(() => this.rest(), DELAY);
  }

  /** The pointer rests on the control. */
  private rest(): void {
    this.hovered = true;
    this.update();
  }

  protected leave(): void {
    clearTimeout(this.opening);
    clearTimeout(this.timer);
    this.timer = setTimeout(() => {
      this.hovered = false;
      this.update();
    }, LINGER);
  }

  /** Escape takes it away, wherever the focus is; it comes back on the next focus or pointer. */
  protected dismiss(): void {
    if (!this.overlay?.hasAttached()) return;
    this.focused = false;
    this.hovered = false;
    this.update();
  }

  /** Another tooltip shows: this one leaves the pointer to it, and stays only for the keyboard's focus. */
  private readonly release = (): void => {
    clearTimeout(this.opening);
    clearTimeout(this.timer);
    this.hovered = false;
    this.update();
  };

  /** The words: those given, or the control's name. */
  private words(): string {
    const given = this.text();
    if (given) return given;
    return (this.element.getAttribute('aria-label') || this.element.textContent || '').replace(/\s+/g, ' ').trim();
  }

  private update(): void {
    const words = this.text() === null || !this.enabled() ? '' : this.words();
    if ((this.focused || this.hovered) && words) this.show(words);
    else if (this.pane) {
      this.overlay?.detach();
      this.pane = null;
      this.cues.gone(this.release);
    }
  }

  private show(words: string): void {
    if (!this.overlay) {
      const position = createFlexibleConnectedPositionStrategy(this.injector, this.element)
        .withPositions([
          { originX: 'center', originY: 'bottom', overlayX: 'center', overlayY: 'top', offsetY: 4 },
          { originX: 'center', originY: 'top', overlayX: 'center', overlayY: 'bottom', offsetY: -4 },
        ])
        .withViewportMargin(8)
        .withPush(true);
      this.overlay = createOverlayRef(this.injector, {
        positionStrategy: position,
        scrollStrategy: createRepositionScrollStrategy(this.injector),
        panelClass: 'keanu-tooltip-pane',
      });
    }
    if (!this.pane) {
      this.cues.shows(this.release);
      this.pane = this.overlay.attach(new ComponentPortal(KeanuTooltipPane, null, this.injector));
      const tip = this.pane.location.nativeElement as HTMLElement;
      // The pointer may rest on the tooltip itself, to read it.
      tip.addEventListener('pointerenter', () => {
        clearTimeout(this.timer);
        this.hovered = true;
      });
      tip.addEventListener('pointerleave', () => this.leave());
    }
    this.pane.setInput('words', words);
    this.pane.changeDetectorRef.detectChanges();
    this.overlay.updatePosition();
  }
}
