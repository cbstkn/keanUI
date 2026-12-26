import { afterNextRender, booleanAttribute, ChangeDetectionStrategy, Component, DestroyRef, effect, type ElementRef, inject, input, signal, viewChild } from '@angular/core';
import type { SceneLayout } from '@keanui/ui-core';
import { createSceneLight, type SceneLight } from '@keanui/ui-inputs';

export type { SceneLayout } from '@keanui/ui-core';

/**
 * A field of light behind what matters: `<section kScene layout="opening"><div kHeadline …></div></section>`. Cards and
 * the body of a workspace lie on it as sheets with their own colours; the main action on the light itself is white.
 *
 * `layout`: `well` (a rounded field in a section), `opening` and `closing` (the first and the last field of a page),
 * `screen` (the ground of an application, around a `keanu-workspace`). `seed` picks the folds, so each scene of a
 * page can have its own. `live` lets them drift in, for less than five seconds and never with reduced motion. Set
 * `--keanu-scene-color` for another colour, dark enough for white words.
 */
@Component({
  selector: 'keanu-scene, [kScene]',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'keanu-scene',
    '[attr.data-layout]': 'layout()',
    '[attr.data-live]': "live() ? '' : null",
  },
  templateUrl: './scene.html',
})
export class KeanuScene {
  readonly layout = input<SceneLayout>('well');
  readonly seed = input(4.2);
  readonly live = input(false, { transform: booleanAttribute });

  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');
  private readonly light = signal<SceneLight | undefined>(undefined);

  constructor() {
    afterNextRender(() => this.light.set(createSceneLight(this.canvas().nativeElement, { seed: 0, live: false })));
    effect(() => this.light()?.update({ seed: this.seed(), live: this.live() }));
    inject(DestroyRef).onDestroy(() => this.light()?.destroy());
  }
}
