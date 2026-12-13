'use client';
import type { Interrupt, JsonObject } from '@keanui/agent-core';
import { approvalView, decisionsComplete, flatFields, formAnswer, readJson, toResumeEntry, type ApprovalView, type Decision, type FormValues } from '@keanui/agent-core/view';
import { agentMessage, type AgentMessageId } from '@keanui/agent-css';
import { Button, Card, useLocale } from '@keanui/ui-react';
import { useEffect, useState } from 'react';

import type { AssistantController } from './use-assistant.ts';

function useWords() {
  const locale = useLocale();
  return (key: AgentMessageId, values?: Record<string, string | number>) => agentMessage(key, values, locale);
}

type Decide = (decision: Decision) => void;

function Question({ interrupt, decide }: { interrupt: Interrupt; decide: Decide }) {
  const t = useWords();
  const [values, set] = useState<FormValues>({});
  const [json, edit] = useState('');
  const fields = flatFields(interrupt.responseSchema);
  const answer = fields ? formAnswer(fields, values) : { payload: interrupt.responseSchema ? readJson(json) : json.trim() || undefined };
  const payload = 'payload' in answer ? answer.payload : undefined;
  return (
    <div className="keanu-agent-approval-form">
      {fields ? fields.map(field => {
        const change = (value: string | boolean) => set({ ...values, [field.name]: value });
        return (
          <label className="keanu-field" key={field.name}>{field.label}
            {field.kind === 'enum' ? (
              <select className="keanu-select" required={field.required} onChange={event => change(event.target.value)}>
                <option value="" />
                {field.options.map((option, i) => <option key={i}>{String(option)}</option>)}
              </select>
            ) : field.kind === 'boolean' ? (
              <input type="checkbox" onChange={event => change(event.target.checked)} />
            ) : (
              <input className="keanu-input" type={field.kind === 'string' ? 'text' : 'number'} required={field.required} onChange={event => change(event.target.value)} />
            )}
          </label>
        );
      }) : (
        <label className="keanu-field">{t(interrupt.responseSchema ? 'keanu.agentApproval.formJson' : 'keanu.agentApproval.formAnswer')}<textarea className="keanu-textarea" value={json} onChange={event => edit(event.target.value)} /></label>
      )}
      <Button type="button" className="keanu-button-primary" disabled={payload === undefined} onClick={() => payload !== undefined && decide({kind: 'answer', payload})}>
        {t('keanu.agentApproval.formSend')}
      </Button>
    </div>
  );
}

function DecisionCard({ view, decide, selected, clear }: { clear: () => void; view: ApprovalView; decide: Decide; selected: Decision | undefined }) {
  const t = useWords();
  const { interrupt, confirmation: guard, tool } = view;
  const [proposal, change] = useState<string | null>(null);
  const args = proposal === null ? undefined : readJson(proposal);
  const valid = args !== null && typeof args === 'object' && !Array.isArray(args);
  const approve = view.canApprove && !view.needsStepUp && tool?.state === 'awaiting-approval' && tool.name === guard?.tool;
  return (
    <Card render={<section />} onChange={clear} className="keanu-agent-approval" data-keanu-level={guard?.level} data-keanu-effect={guard?.effect} data-keanu-tainted={guard?.tainted}
      data-keanu-state={view.expired ? 'expired' : 'open'}>
      <h3 className="keanu-agent-approval-title">{t(view.kind === 'approval' ? 'keanu.agentApproval.title' : 'keanu.agentApproval.titleQuestion')}</h3>
      {interrupt.message ? <p className="keanu-agent-approval-message">{interrupt.message}</p> : null}
      {guard ? <>
        <strong>{guard.tool}</strong>
        <span>{t(guard.effect === 'external' ? 'keanu.agentApproval.effectExternal' : guard.effect === 'write' ? 'keanu.agentApproval.effectWrite' : 'keanu.agentApproval.effectRead')}</span>
        {guard.summary.map(({label, value}, i) => <div key={i}>{label} — {value}</div>)}
        {guard.tainted ? <strong className="keanu-agent-approval-tainted">{t('keanu.agentApproval.tainted')}</strong> : null}
        {guard.sources.map(({kind, ref}, i) => <div key={i}>{kind} — {ref}</div>)}
        <small className="keanu-agent-approval-reference">{t('keanu.agentApproval.reference', { HASH: guard.argumentsHash })} · {guard.policyVersion}</small>
      </> : null}
      {tool ? <>
        <strong>{t('keanu.agentApproval.argumentsHeading')}</strong>
        <pre className="keanu-agent-approval-arguments">{view.argumentsText}</pre>
      </> : null}
      {view.needsStepUp ? <p>{t('keanu.agentApproval.stepUpMissing')}</p> : null}
      {view.needsSecondPerson ? <p>{t('keanu.agentApproval.dualHelp')}</p> : null}
      <small className="keanu-agent-approval-help">{t('keanu.agentApproval.serverChecks')}</small>
      {view.expired ? <p role="status">{t('keanu.agentApproval.expired')}</p> : null}
      {!view.expired && view.kind === 'question' ? <Question interrupt={interrupt} decide={decide} /> : null}
      <div className="keanu-agent-approval-actions">
        <Button type="button" aria-pressed={selected?.kind === 'reject' || selected?.kind === 'abandon'}
          onClick={() => decide({ kind: view.expired || view.kind === 'question' ? 'abandon' : 'reject' })}>
          {t(view.expired || view.kind === 'question' ? 'keanu.agentApproval.expiredContinue' : 'keanu.agentApproval.reject')}
        </Button>
        {approve && proposal === null ? <>
          <Button type="button" className="keanu-button-primary" aria-pressed={selected?.kind === 'approve'} onClick={() => decide({ kind: 'approve' })}>{t('keanu.agentApproval.approve')}</Button>
          <Button type="button" onClick={() => { clear(); change(view.argumentsText); }}>{t('keanu.agentApproval.edit')}</Button>
        </> : null}
      </div>
      {approve && proposal !== null ? (
        <div className="keanu-agent-approval-form">
          <label className="keanu-field">{t('keanu.agentApproval.edit')}<textarea className="keanu-textarea" value={proposal} onChange={event => change(event.target.value)} /></label>
          <p className="keanu-field-hint">{t('keanu.agentApproval.editHelp')}</p>
          <Button type="button" className="keanu-button-primary" disabled={!valid} onClick={() => {
            if (valid) decide({ kind: 'propose', proposedArgs: args as JsonObject });
          }}>{t('keanu.agentApproval.editSend')}</Button>
          <Button type="button" onClick={() => { clear(); change(null); }}>{t('keanu.agentApproval.editCancel')}</Button>
        </div>
      ) : null}
    </Card>
  );
}

export function Decisions({ controller, run }: { controller: AssistantController; run: (work: Promise<void>) => void }) {
  const t = useWords();
  const { clock, thread } = controller;
  const { interrupts } = thread.run;
  const [now, update] = useState(() => clock.now());
  const [choices, set] = useState<ReadonlyMap<string, Decision>>(new Map());
  const views = interrupts.map(item => approvalView(thread, item, now));
  const current = new Map(choices);
  for (const view of views) {
    if (view.expired && current.get(view.interrupt.id)?.kind !== 'abandon') current.delete(view.interrupt.id);
  }
  const until = Math.min(...views.map(v => v.expired ? Infinity : v.expiresAt ?? Infinity));
  useEffect(() => {
    if (!Number.isFinite(until)) return;
    const abort = new AbortController();
    void clock.sleep(Math.min(2147483647, Math.max(0, until - clock.now())), abort.signal).then(
      () => update(clock.now()), () => undefined,
    );
    return () => abort.abort();
  }, [until, now, clock]);

  async function send(answers: ReadonlyMap<string, Decision>) {
    if (thread !== controller.core.getSnapshot()) return;
    const entries = interrupts.map(item => {
      const decision = answers.get(item.id);
      if (!decision) throw new RangeError('Missing decision');
      return toResumeEntry(approvalView(thread, item, clock.now()), decision);
    });
    await controller.respond(entries);
  }
  return <>
    {views.map(view => <DecisionCard key={view.interrupt.id} view={view} selected={current.get(view.interrupt.id)}
      clear={() => {
        if (current.delete(view.interrupt.id)) set(new Map(current));
      }} decide={decision => {
      const next = new Map(current).set(view.interrupt.id, decision);
      if (interrupts.length === 1) run(send(next));
      else set(next);
    }} />)}
    {views.length > 1 ? <div className="keanu-agent-thread-decisions">
      <span>{t('keanu.agentThread.decisionsHelp')}</span>
      <Button type="button" className="keanu-button-primary" disabled={!decisionsComplete(interrupts, current)} onClick={() => run(send(current))}>{t('keanu.agentThread.decisionsSend')}</Button>
    </div> : null}
  </>;
}
