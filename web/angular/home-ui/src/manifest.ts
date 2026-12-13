import type { HomeMessageId } from './labels.js';

/** The gallery and framework adapters use these names as their shared contract. */
export const PANEL_STATES = ['loading', 'ready', 'empty', 'error', 'busy'] as const;
export const CONFIRMATION_STATES = ['absent', 'pending', 'step-up', 'tainted', 'expired', 'busy', 'error'] as const;

export interface ComponentManifest {
  readonly name: string;
  readonly parts: readonly string[];
  readonly options: Readonly<Record<string, { values: readonly string[]; default: string }>>;
  readonly states: readonly string[];
  readonly tokens: readonly string[];
  readonly messages: readonly HomeMessageId[];
  readonly status: Readonly<Record<'angular' | 'react', 'stable' | 'preview' | 'missing'>>;
  readonly apg?: string;
}

const tokens = ['--keanu-color-surface', '--keanu-color-text', '--keanu-color-border', '--keanu-space-2', '--keanu-space-3'];
const status = { angular: 'preview', react: 'missing' } as const;

export const MANIFEST = [
  {
    name: 'home-panel',
    parts: ['root', 'now', 'rooms', 'energy', 'activity', 'assistant'],
    options: {},
    states: PANEL_STATES,
    tokens: [
      ...tokens, '--keanu-space-1', '--keanu-radius-medium', '--keanu-radius-small', '--keanu-font-weight-medium',
      '--keanu-target-size', '--keanu-color-border-control', '--keanu-color-focus',
      '--keanu-color-success', '--keanu-color-warning', '--keanu-color-danger',
    ],
    messages: [
      'keanu.home.now', 'keanu.home.rooms', 'keanu.home.energy',
      'keanu.home.activity', 'keanu.home.confirmation', 'keanu.home.working',
      'keanu.home.error', 'keanu.home.retry', 'keanu.home.unknown',
      'keanu.home.people', 'keanu.home.indoors', 'keanu.home.outdoors',
      'keanu.home.power', 'keanu.home.lights', 'keanu.home.covers',
      'keanu.home.lightsOn', 'keanu.home.lightsOff', 'keanu.home.blind', 'keanu.home.blindHint',
      'keanu.home.temperature', 'keanu.home.occupied', 'keanu.home.vacant',
      'keanu.home.presence', 'keanu.home.co2', 'keanu.home.normal',
      'keanu.home.raised', 'keanu.home.high', 'keanu.home.today',
      'keanu.home.average', 'keanu.home.consumers', 'keanu.home.actor',
      'keanu.home.allActors', 'keanu.home.more', 'keanu.home.emptyActivity',
      'keanu.home.emptyRooms', 'keanu.home.noAttention', 'keanu.home.alarm',
      'keanu.home.smoke', 'keanu.home.leak', 'keanu.home.unlocked',
      'keanu.home.open', 'keanu.home.tool_proposed', 'keanu.home.guard_decision',
      'keanu.home.tool_committed', 'keanu.home.allow', 'keanu.home.deny',
      'keanu.home.failed', 'keanu.home.pending', 'keanu.home.approved',
      'keanu.home.declined', 'keanu.home.expiredState', 'keanu.home.used',
      'keanu.home.invalidated', 'keanu.home.executed', 'keanu.home.dry_run',
      'keanu.home.denied', 'keanu.home.decisionUnknown',
    ],
    status,
  },
  {
    name: 'home-confirmation',
    parts: ['root', 'title', 'risk', 'summary', 'countdown', 'cancel', 'confirm'],
    options: {},
    states: CONFIRMATION_STATES,
    tokens,
    messages: [
      'keanu.home.confirmation', 'keanu.home.confirm', 'keanu.home.cancel',
      'keanu.home.expired', 'keanu.home.working', 'keanu.home.error',
      'keanu.home.unknown', 'keanu.home.high', 'keanu.home.medium',
      'keanu.home.low', 'keanu.home.admin', 'keanu.home.read',
      'keanu.home.risk', 'keanu.home.remaining', 'keanu.home.stepUp',
      'keanu.home.tainted', 'keanu.home.action', 'keanu.home.target',
      'keanu.home.member', 'keanu.home.data', 'keanu.home.policy', 'keanu.home.reference',
      'keanu.home.physical', 'keanu.home.write_shared', 'keanu.home.communicate',
    ],
    status,
    apg: 'https://www.w3.org/WAI/ARIA/apg/patterns/dialog-modal/',
  },
] as const satisfies readonly ComponentManifest[];
