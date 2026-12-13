'use client';
import type { ConsentController, ConsentDecision, ConsentLabels, ConsentPurpose } from '@keanui/ui-core';
import { useEffect, useRef, useState } from 'react';

import { useStore } from '../bindings/store.ts';
import { Button } from '../button/button.tsx';
import { Card } from '../card/card.tsx';
import { host } from '../host.ts';

export { createConsent, type ConsentController, type ConsentDecision, type ConsentLabels, type ConsentOptions, type ConsentPurpose, type ConsentStorage } from '@keanui/ui-core';

export interface ConsentProps {
  readonly controller: ConsentController;
  readonly labels: ConsentLabels;
}

interface Draft {
  readonly owner: ConsentController;
  readonly previous: ConsentDecision | null;
  readonly keys: readonly ConsentPurpose[];
}

/** Render a choice only for configured optional services. Gates live with the application. */
export function Consent({ controller, labels }: ConsentProps) {
  const decision = useStore(controller);
  const [draft, setDraft] = useState<Draft | null>(null);
  const target = useRef<HTMLElement>(null);
  const focusRequested = useRef(false);
  // A new controller or a later decision invalidates every unsaved checkbox.
  const current = draft?.owner === controller && draft.previous === decision ? draft : null;
  if (draft && !current) setDraft(null);
  const visible = !decision || !!current;
  const selected = current?.keys ?? decision?.granted ?? [];

  useEffect(() => {
    if (focusRequested.current) target.current?.focus();
    focusRequested.current = false;
  }, [visible]);

  function edit(keys: readonly ConsentPurpose[]) {
    setDraft({ owner: controller, previous: decision, keys });
  }

  function save(granted: readonly ConsentPurpose[]) {
    focusRequested.current = true;
    controller.save(granted);
    setDraft(null);
  }

  if (!controller.purposes.length) return null;
  return host('keanu-consent', { className: 'keanu-consent' }, visible ? (
    <Card render={<section />} ref={target} className="keanu-consent-panel" surface="raised" tabIndex={-1} aria-label={labels.title}>
      <h2 className="keanu-consent-title">{labels.title}</h2>
      <p className="keanu-consent-description">{labels.description}</p>
      <div className="keanu-consent-choices">
        <label className="keanu-choice">
          <input className="keanu-checkbox" type="checkbox" checked disabled />
          <span>{labels.necessary}</span>
        </label>
        {controller.purposes.map(key => (
          <label className="keanu-choice" key={key}>
            <input className="keanu-checkbox" type="checkbox" autoComplete="off" value={key} checked={selected.includes(key)}
              onChange={event => edit(event.target.checked ? [...selected, key] : selected.filter(item => item !== key))} />
            <span>{labels[key]}</span>
          </label>
        ))}
      </div>
      <div className="keanu-consent-actions">
        <Button type="button" onClick={() => save([])}>{labels.reject}</Button>
        <Button type="button" onClick={() => save(controller.purposes)}>{labels.accept}</Button>
        <Button type="button" onClick={() => save(selected)}>{labels.save}</Button>
      </div>
    </Card>
  ) : (
    <Button ref={target} type="button" className="keanu-consent-manage" onClick={() => {
      focusRequested.current = true;
      edit(selected);
    }}>{labels.manage}</Button>
  ));
}
