'use client';
/**
 * A field of light behind what matters: `<Scene layout="opening"><Headline … /></Scene>`. Cards and the body of a
 * workspace lie on it as sheets with their own colours; the main action on the light itself is white.
 *
 * `layout`: `well` (a rounded field in a section), `opening` and `closing` (the first and the last field of a page),
 * `screen` (the ground of an application, around a `keanu-workspace`). `seed` picks the folds, so each scene of a
 * page can have its own. `live` lets them drift in, for less than five seconds and never with reduced motion. Set
 * `--keanu-scene-color` for another colour, dark enough for white words.
 */
import type { SceneLayout } from '@keanui/ui-core';
import { createSceneLight, type SceneLight } from '@keanui/ui-inputs';
import { type ReactNode, useEffect, useRef } from 'react';

import { classes, type DataAttributes, host } from '../host.ts';

export type { SceneLayout } from '@keanui/ui-core';

export interface SceneProps extends DataAttributes {
  readonly layout?: SceneLayout | undefined;
  readonly seed?: number | undefined;
  readonly live?: boolean | undefined;
  readonly className?: string | undefined;
  readonly children?: ReactNode;
}

export function Scene({ layout = 'well', seed = 4.2, live = false, className, children, ...data }: SceneProps): ReactNode {
  const canvas = useRef<HTMLCanvasElement>(null);
  const light = useRef<SceneLight | undefined>(undefined);
  useEffect(() => {
    if (!canvas.current) return undefined;
    const drawn = createSceneLight(canvas.current, { seed: 0, live: false });
    light.current = drawn;
    return () => drawn.destroy();
  }, []);
  useEffect(() => light.current?.update({ seed, live }), [seed, live]);
  return host(
    'keanu-scene',
    { ...data, className: classes('keanu-scene', className), 'data-layout': layout, 'data-live': live ? '' : undefined },
    <canvas ref={canvas} className="keanu-scene-light" aria-hidden="true" />,
    <div className="keanu-scene-content">{children}</div>,
  );
}
