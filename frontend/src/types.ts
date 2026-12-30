/** Typen der WebSocket-API (siehe docs/automation-api.md) und des hass-Objekts (nur der stabil nutzbare Teil). */

export interface HassUser {
  id: string;
  name: string;
  is_admin: boolean;
}

export interface HassState {
  entity_id: string;
  state: string;
  attributes: Record<string, unknown>;
}

export interface Hass {
  language: string;
  locale?: { language?: string; time_format?: string };
  user?: HassUser;
  states: Record<string, HassState>;
  themes?: { darkMode?: boolean };
  connected?: boolean;
  config?: { time_zone?: string };
  callWS<T>(msg: { type: string; [key: string]: unknown }): Promise<T>;
  connection: {
    subscribeMessage<T>(cb: (msg: T) => void, msg: { type: string; [key: string]: unknown }): Promise<() => void>;
  };
}

export interface PanelRoute {
  prefix: string;
  path: string;
}

export interface Decision {
  target: boolean | null;
  stage: number;
  code: string;
  until: string | null;
  notes: string[];
  extra: [string, string][] | Record<string, string>;
}

export interface Override {
  state: boolean;
  since: string;
  until: string | null;
  source: string;
  user_id: string | null;
}

export interface TemporaryView {
  state: boolean;
  until: string;
  user_id: string | null;
  restore: boolean | null;
}

export interface MemberView {
  id: string;
  entity_id: string;
  decor_name: string;
  subgroup_id: string | null;
  order: number;
  name: string | null;
  state: string | null;
  exists: boolean;
  decision: Decision;
  override: Override | null;
  temporary: TemporaryView | null;
  execution: "failed" | "pending" | null;
}

export interface PlanEdge {
  time: string;
  entity_id: string;
  decor_name: string;
  state: "on" | "off";
  window: string;
}

export type GroupStatus =
  | "problem"
  | "paused"
  | "off_season"
  | "temporary"
  | "away"
  | "early_off"
  | "manual_on"
  | "manual_off"
  | "partly_manual"
  | "switching"
  | "on_schedule"
  | "off_schedule"
  | "not_today"
  | "no_devices";

export interface Edge {
  type: "time" | "sun";
  time?: string;
  event?: "sunrise" | "sunset";
  offset_min?: number;
  not_before?: string | null;
  not_after?: string | null;
}

export interface EarlyEnd {
  type: "before_end" | "time" | "sun";
  minutes?: number;
  time?: string;
  event?: "sunrise" | "sunset";
  offset_min?: number;
}

export interface LightPoint {
  brightness?: number;
  rgb?: [number, number, number];
}

export type LightProfiles = Record<string, LightPoint[]>;

export interface WindowDoc {
  id: string;
  label: string;
  start: Edge;
  end: Edge;
  end_next_day: boolean;
  weekdays: number[] | null;
  light_profiles?: LightProfiles;
}

export type DateSpec =
  | { type: "fixed"; month: number; day: number }
  | { type: "movable"; anchor: "advent_1" | "easter_sunday"; offset_days: number };

export interface SeasonDoc {
  start: DateSpec;
  end: DateSpec;
}

export interface IntervalDoc {
  type: "fixed" | "random";
  seconds?: number;
  min_s?: number;
  max_s?: number;
}

export interface StepDoc {
  mode: "simultaneous" | "sequential" | "random";
  interval: IntervalDoc | null;
  jitter_min: number;
  like_on?: boolean;
  reverse?: boolean;
}

export interface SourceDoc {
  entity_id: string;
  kind: "tracker" | "motion" | "helper";
  absent_after_min?: number | null;
  present_when_on?: boolean;
}

export interface PresenceDoc {
  mode: "none" | "only_when_present" | "early_off_when_present";
  early_off_at: Edge | null;
  sources: SourceDoc[];
}

export interface SubgroupDoc {
  id: string;
  name: string;
  excluded_windows: string[];
  early_end: Record<string, EarlyEnd>;
  presence: "inherit" | "own" | "none";
  presence_config?: PresenceDoc | null;
  /** `false`: eigene Regeln ruhen, die Geräte laufen wie die Hauptgruppe. Fehlt sonst. */
  rules_enabled?: boolean;
}

export interface MemberDoc {
  id: string;
  entity_id: string;
  decor_name: string;
  subgroup_id: string | null;
  order: number;
}

export interface GroupDoc {
  id: string;
  name: string;
  occasion: string;
  windows: WindowDoc[];
  season: SeasonDoc | null;
  pattern: { on: StepDoc; off: StepDoc };
  presence: PresenceDoc;
  subgroups: SubgroupDoc[];
  members: MemberDoc[];
}

export interface GroupView {
  id: string;
  name: string;
  occasion: string;
  revision: number;
  status: GroupStatus;
  automation: {
    enabled: boolean;
    paused_until: string | null;
    subgroups: Record<string, boolean>;
    /** Warum die Automatik gerade kein Gerät steuert: master_off, paused, paused_until, subgroup_paused, off_season; sonst null. */
    hold: string | null;
  };
  next_switch: string | null;
  last_switch: string | null;
  in_window: boolean;
  deko_on: boolean;
  members: MemberView[];
  config: GroupDoc;
  plan: { today: PlanEdge[]; tomorrow: PlanEdge[] };
}

export interface ArchivedView {
  id: string;
  name: string;
  occasion: string;
  archived_at: string | null;
  with_devices: boolean;
  members: { id: string; entity_id: string; decor_name: string; subgroup_id: string | null }[];
  config: GroupDoc;
}

export interface Settings {
  dawn_rule: boolean;
  history_days: number;
  echo_s: number;
  settle_s: number;
}

export interface OccasionInfo {
  id: string;
  season: SeasonDoc | null;
}

export interface TemplateInfo {
  id: string;
  name: string;
  builtin: boolean;
  windows?: WindowDoc[];
  config?: {
    windows?: WindowDoc[];
    season?: SeasonDoc | null;
    pattern?: { on: StepDoc; off: StepDoc };
    presence?: PresenceDoc;
    subgroups?: SubgroupDoc[];
  };
}

export type ProblemKind = "failed" | "missing" | "offline" | "member_conflict" | "source";

export interface Problem {
  kind: ProblemKind;
  entity_id: string;
}

export interface Conflict {
  group_id: string;
  member_id: string;
  entity_id: string;
  other_group_id: string;
  other_member_id: string;
  other_entity_id: string;
}

export interface DecorState {
  now: string;
  revision: number;
  master: boolean;
  settings: Settings;
  occasions: OccasionInfo[];
  templates: TemplateInfo[];
  group_order: string[];
  groups: Record<string, GroupView>;
  archived: Record<string, ArchivedView>;
  problems: Problem[];
  conflicts: Conflict[];
}

export type StateEvent =
  | { type: "snapshot"; state: DecorState }
  | ({ type: "delta"; removed_groups?: string[]; groups?: Record<string, GroupView> } & Partial<DecorState>)
  | { type: "closed" };

export interface HistoryEntry {
  time: string;
  group_id: string;
  member_id: string;
  kind: string;
  detail: string;
}

export interface Assignment {
  group_id: string;
  group_name: string;
  member_id: string;
  decor_name: string;
  subgroup_id?: string | null;
  archived: boolean;
}

export interface SearchResult {
  entity_id: string;
  name: string | null;
  area: string | null;
  domain: string;
  state: string | null;
  exists: boolean;
  assignments: Assignment[];
  ha_group_members: string[] | null;
  blocked_by_groups: string[];
  line: Decision | null;
}

export interface ChainStep {
  stage: number;
  name: string;
  result: "applies" | "passed" | "not_reached";
}

export interface ExplainChain {
  group_id: string;
  group_name: string;
  member: MemberView;
  decision: Decision;
  chain: ChainStep[];
  control: { controlled: boolean; reason: string | null; until: string | null };
  presence: string | null;
  next_edges: PlanEdge[];
}

export interface Explain {
  entity_id: string;
  evaluated_at: string;
  assignments: Assignment[];
  chains: ExplainChain[];
}

export interface ConfigReport {
  valid: boolean;
  errors: { path: string; code: string; message: string }[];
  warnings: { path?: string; code: string; message: string }[];
  diff: { path: string; change: string; before: unknown; after: unknown }[];
  schedule: Record<string, { today: PlanEdge[]; tomorrow: PlanEdge[] }>;
  affected: { entity_id: string; group_id?: string; target?: string | boolean }[];
}

export interface PreviewDay {
  date: string;
  windows: { window_id: string; start: string | null; end: string | null; skipped: string | null }[];
  commands: PlanEdge[];
}

export interface ConfigRestoreReport {
  valid: boolean;
  errors: { path: string; code: string; message: string }[];
  warnings: { path?: string; code: string; message: string }[];
  revision: number | null;
  affected: { entity_id: string; group_id?: string; state?: string; reason?: string }[];
  removed_groups: string[];
  skipped: { group_id: string; reason: string }[];
}

export interface ConfigHistoryItem {
  id: string;
  time: string;
  user_id: string | null;
  action: string;
  /** Diff-Kurzfassung „<change>:<pfad>“ (nur intern auswerten, nie roh anzeigen). */
  summary: string[];
  groups: string[];
}

export interface SeasonCandidate {
  group_id: string;
  name: string;
  hint?: string | null;
  devices_on?: number;
  [key: string]: unknown;
}

export interface ReleaseResult {
  entity_id: string;
  result: string;
}
