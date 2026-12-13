import type { ConfirmationRequest, HomeDataSource, HomeOverview, MANIFEST } from '@keanui/home-ui';

export type PanelState = typeof MANIFEST[0]['states'][number];
export type ConfirmationState = typeof MANIFEST[1]['states'][number];

const now = Date.parse('2026-12-09T08:00:00Z');
export const demoClock = () => now;

// The kitchen, living room and window are the entities shown by the synthetic house's overview.
const overview: HomeOverview = {
  generatedAt: '2026-12-09T08:00:00Z',
  floors: [{ floorId: 'ground', name: 'Ground floor', level: 0 }],
  areas: [
    { areaId: 'kitchen', name: 'Kitchen', floorId: 'ground', lights: { on: 1, total: 2 },
      covers: { open: 1, total: 1 }, temperature: 21, humidity: null, co2: null },
    { areaId: 'living_room', name: 'Living room', floorId: 'ground', lights: { on: 0, total: 2 },
      covers: { open: 1, total: 1 }, temperature: 19.8, humidity: 46, co2: 640 },
  ],
  attention: [{ kind: 'open', entityId: 'binary_sensor.kitchen_window', name: 'Kitchen window',
    nameTrust: 'internal', areaId: 'kitchen', state: 'on' }],
  peopleHome: null,
};

export function demoConfirmation(state: ConfirmationState): ConfirmationRequest | null {
  if (state === 'absent') return null;
  const stepUp = state === 'step-up';
  const tool = stepUp ? 'cover.open_cover' : 'cover.set_cover_position';
  return {
    id: 'demo-confirmation',
    tool,
    effect: 'physical',
    level: stepUp ? 'step_up' : 'confirm',
    summary: [
      { label: 'action', value: tool },
      { label: 'target', value: stepUp ? '"Garage door" (cover.garage_door)' : '"Kitchen blind" (cover.kitchen_blind)' },
      { label: 'data', value: stepUp ? '{}' : '{"position": 50}' },
      { label: 'risk', value: stepUp ? 'high' : 'medium' },
    ],
    tainted: state === 'tainted',
    sources: state === 'tainted' ? [{ kind: 'tool_result', ref: 'calendar.family' }] : [],
    argumentsHash: 'a'.repeat(64),
    policyVersion: 'demo',
    expiresAt: state === 'expired' ? '2026-12-09T07:59:00Z' : '2026-12-09T08:02:00Z',
  };
}

function hold<T>(): Promise<T> {
  return new Promise<T>(() => undefined);
}

export function demoSource(state: PanelState, italian: boolean): HomeDataSource {
  const localized: HomeOverview = italian ? {
    ...overview,
    areas: overview.areas.map((area) => ({ ...area, name: area.areaId === 'kitchen' ? 'Cucina' : 'Soggiorno' })),
    attention: overview.attention.map((item) => ({ ...item, name: 'Finestra cucina' })),
  } : overview;
  return {
    overview: async () => {
      if (state === 'loading') return hold();
      if (state === 'error') throw new Error('demo');
      return state === 'empty' ? { ...localized, areas: [], attention: [] } : localized;
    },
    readings: async () => state === 'empty' ? {} : ({
      indoorTemperature: 20.4, outdoorTemperature: 7.5, powerWatts: 412,
      todayKwh: 8.2, averageKwh: 9.1,
      consumers: [
        { name: italian ? 'Lavatrice' : 'Washing machine', kwh: 1.4 },
        { name: italian ? 'Lavastoviglie' : 'Dishwasher', kwh: 1.2 },
        { name: italian ? 'Stufetta' : 'Heater', kwh: .6 },
      ],
      rooms: { kitchen: { blind: { entityId: 'cover.kitchen_blind', position: 45 }, occupied: false }, living_room: { blind: { entityId: 'cover.living_blind', position: 70 }, occupied: true, co2Band: 'normal' } },
    }),
    activity: async () => ({
      items: state === 'empty' ? [] : [
        { at: '2026-12-09T07:59:00Z', kind: 'tool_committed', actorId: 'automation',
          service: 'light.turn_on', entities: [], entityCount: 2, reasons: [], dryRun: true },
        { at: '2026-12-09T07:58:00Z', kind: 'guard_decision', actorId: 'agent',
          service: 'cover.open_cover', entities: [], entityCount: 1, reasons: ['risk_high'], outcome: 'confirm' },
      ],
      nextCursor: null,
    }),
    act: async () => state === 'busy' ? hold() : { status: 'dry_run' },
    decide: async (_id, decision) => ({ status: decision === 'approve' ? 'dry_run' : 'declined' }),
    stepUp: async () => true,
  };
}
