export type Risk = 'read' | 'low' | 'medium' | 'high' | 'admin';
export interface SummaryLine {
  readonly label: string;
  readonly value: string;
}

export interface ConfirmationRequest {
  readonly id: string;
  readonly tool: string;
  readonly effect: 'physical' | 'write_shared' | 'communicate';
  readonly level: 'confirm' | 'step_up';
  readonly summary: readonly SummaryLine[];
  readonly tainted: boolean;
  readonly sources: readonly { kind: string; ref: string }[];
  readonly argumentsHash: string;
  readonly policyVersion: string;
  readonly expiresAt: string;
}

export interface AreaSummary {
  readonly areaId: string;
  readonly name: string;
  readonly floorId: string | null;
  readonly lights: { on: number; total: number };
  readonly covers: { open: number; total: number };
  readonly temperature: number | null;
  readonly humidity: number | null;
  readonly co2: number | null;
}

export interface HomeOverview {
  readonly generatedAt: string;
  readonly floors: readonly { floorId: string; name: string; level: number | null }[];
  readonly areas: readonly AreaSummary[];
  readonly attention: readonly {
    kind: 'alarm' | 'smoke' | 'leak' | 'unlocked' | 'open';
    name: string;
    nameTrust: 'internal' | 'untrusted';
    entityId: string;
    areaId: string | null;
    state: string;
  }[];
  readonly peopleHome: number | null;
}

export interface ActivityItem {
  readonly at: string;
  readonly kind: 'tool_proposed' | 'guard_decision' | 'confirmation' | 'tool_committed';
  readonly actorId: string;
  readonly service: string | null;
  readonly entities: readonly { entityId: string; name: string | null }[];
  readonly entityCount: number;
  readonly reasons: readonly string[];
  readonly outcome?: 'allow' | 'confirm' | 'deny' | 'failed';
  readonly confirmationState?: 'pending' | 'approved' | 'declined' | 'expired' | 'used' | 'invalidated';
  readonly dryRun?: boolean;
}

export interface ActivityPage {
  readonly items: readonly ActivityItem[];
  readonly nextCursor: string | null;
}

export type HomeAction =
  | { readonly domain: 'light'; readonly action: 'turn_on' | 'turn_off';
      readonly target: { readonly areaIds: readonly string[] } }
  | { readonly domain: 'cover'; readonly action: 'set_cover_position';
      readonly target: { readonly entityIds: readonly string[] }; readonly data: { readonly position: number } };

export type ActionOutcome =
  | { readonly status: 'needs_confirmation'; readonly confirmation: ConfirmationRequest }
  | { readonly status: 'executed' | 'dry_run' | 'approved' | 'denied' | 'failed' | 'declined' };
export type Decision = 'approve' | 'decline';

/** Optional readings assembled by the application from exposed entities and its energy history. */
export interface HomeReadings {
  readonly indoorTemperature?: number;
  readonly outdoorTemperature?: number;
  readonly powerWatts?: number;
  readonly todayKwh?: number;
  readonly averageKwh?: number;
  readonly consumers?: readonly { name: string; kwh: number }[];
  readonly rooms?: Readonly<Record<string, {
    readonly occupied?: boolean;
    readonly blind?: { readonly entityId: string; readonly position: number };
    readonly co2Band?: 'normal' | 'raised' | 'high';
  }>>;
}

export interface HomeDataSource {
  overview(): Promise<HomeOverview>;
  activity(cursor: string | null): Promise<ActivityPage>;
  act(action: HomeAction): Promise<ActionOutcome>;
  /** Approval at step_up must use a freshly authenticated session. */
  decide(id: string, decision: Decision): Promise<ActionOutcome>;
  /** The signed-in person's still-open requests, from GET /home/confirmations. */
  pendingConfirmations?(): Promise<readonly ConfirmationRequest[]>;
  stepUp?(request: ConfirmationRequest): Promise<boolean>;
  readings?(): Promise<HomeReadings>;
}

export function riskLabel(summary: readonly SummaryLine[]): Risk | 'unknown' {
  const value = summary.find((line) => line.label === 'risk')?.value;
  switch (value) {
    case 'read': case 'low': case 'medium': case 'high': case 'admin':
      return value;
    default:
      return 'unknown';
  }
}

export function lightAction(areaId: string, lights: AreaSummary['lights']): HomeAction | null {
  if (!lights.total) return null;
  return { domain: 'light', action: lights.on === lights.total ? 'turn_off' : 'turn_on', target: { areaIds: [areaId] } };
}

export function blindAction(entityId: string, position: number): HomeAction | null {
  if (!/^cover\.[a-z0-9_]+$/.test(entityId) || !Number.isInteger(position) || position < 0 || position > 100) return null;
  return { domain: 'cover', action: 'set_cover_position', target: { entityIds: [entityId] }, data: { position } };
}
