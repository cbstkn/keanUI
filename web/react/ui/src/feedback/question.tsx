'use client';
/**
 * Shows the question `useFeedback().ask()` holds, where the messages float (`keanu-question`): the words, then its two
 * answers. It has no close button and no time of its own; whoever hosts it decides what Escape answers (`Messages`
 * answers the second, "later"). It is said when it appears, unless its host says it itself (`announce`). Its notice
 * leaves with a short movement.
 */
import { currentQuestion, type FeedbackQuestion } from '@keanui/ui-core';
import type { ReactNode } from 'react';

import { useStore } from '../bindings/store.ts';
import { type DataAttributes, host } from '../host.ts';
import { useUi } from '../provider/context.ts';
import { Leaving, useLeaving } from './leaving.tsx';
import { Notice } from './notice.tsx';

export interface QuestionProps extends DataAttributes {
  /** Whether the question is said when it appears; its host may say it itself. */
  readonly announce?: boolean | undefined;
  /** The answer, once the question has it. */
  readonly onAnswered?: ((accepted: boolean) => void) | undefined;
}

const keys = new WeakMap<object, string>();
let counted = 0;
/** A key for each question, for the one that leaves. */
function keyOf(question: FeedbackQuestion): string {
  let key = keys.get(question);
  if (!key) keys.set(question, (key = `question-${++counted}`));
  return key;
}

export function Question({ announce = true, onAnswered, ...data }: QuestionProps): ReactNode {
  const { feedback } = useUi();
  const state = useStore(feedback);
  const question = currentQuestion(state);
  const { shown, left } = useLeaving(question ? [question] : [], keyOf);

  const reply = (asked: FeedbackQuestion, accepted: boolean): void => {
    feedback.answer(asked, accepted);
    onAnswered?.(accepted);
  };

  return host(
    'keanu-question',
    { ...data, className: 'keanu-question' },
    ...shown.map(({ item, key, leaving }) => (
      <Leaving key={key} leaving={leaving} name="keanu-notice-leaving" onLeft={() => left(key)}>
        {(ref) => (
          <Notice ref={ref} surface="toast" tone="info" message={item.message} announce={announce}>
            <button type="button" className="keanu-button keanu-button-primary" onClick={() => !leaving && reply(item, true)}>
              {item.accept}
            </button>
            <button type="button" className="keanu-button" onClick={() => !leaving && reply(item, false)}>
              {item.decline}
            </button>
          </Notice>
        )}
      </Leaving>
    )),
  );
}
