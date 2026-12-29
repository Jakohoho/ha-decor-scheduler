/** Dünne Hülle um die dokumentierte WebSocket-API (`decor_scheduler/*`). Jede Panel-Aktion ist ein Befehl. */
import type {
  ConfigHistoryItem,
  ConfigReport,
  ConfigRestoreReport,
  DecorState,
  Explain,
  GroupDoc,
  Hass,
  HistoryEntry,
  PreviewDay,
  ReleaseResult,
  SearchResult,
  SeasonCandidate,
  Settings,
  StateEvent,
} from "./types";

export class ApiError extends Error {
  constructor(
    public code: string,
    message: string,
  ) {
    super(message);
  }
}

type Msg = Record<string, unknown>;

export class Api {
  constructor(private hass: Hass) {}

  setHass(hass: Hass): void {
    this.hass = hass;
  }

  async call<T>(name: string, params: Msg = {}): Promise<T> {
    try {
      return await this.hass.callWS<T>({ type: `decor_scheduler/${name}`, ...params });
    } catch (err) {
      const e = err as { code?: string; message?: string };
      throw new ApiError(e.code ?? "error", e.message ?? String(err));
    }
  }

  subscribe(cb: (e: StateEvent) => void): Promise<() => void> {
    return this.hass.connection.subscribeMessage<StateEvent>(cb, { type: "decor_scheduler/subscribe" });
  }

  state = (): Promise<DecorState> => this.call("state");
  search = (query: string, limit = 50): Promise<{ results: SearchResult[] }> => this.call("device/search", { query, limit });
  explain = (entity_id: string, group_id?: string): Promise<Explain> =>
    this.call("device/explain", { entity_id, ...(group_id ? { group_id } : {}) });
  deviceHistory = (entity_id: string, days = 7): Promise<{ entries: HistoryEntry[] }> =>
    this.call("device/history", { entity_id, days });
  history = (p: { days?: number; group_id?: string; only_deviations?: boolean; config_only?: boolean; limit?: number }): Promise<{ entries: HistoryEntry[] }> =>
    this.call("history/list", p);
  preview = (p: { group_id?: string; config?: GroupDoc; date?: string; days?: number }): Promise<{ days: PreviewDay[]; issues: { path: string; code: string; severity: string }[] }> =>
    this.call("preview", p);
  groupText = (group_id: string): Promise<{ text: string } | string> => this.call("group/text", { group_id });

  create = (p: { name: string; occasion: string; template?: string; members?: { entity_id: string; decor_name?: string }[] }): Promise<{ group_id: string; revision: number }> =>
    this.call("group/create", p);
  update = (group: GroupDoc, revision: number): Promise<{ group_revision: number; revision: number }> =>
    this.call("group/update", { group, revision });
  validate = (config: { version: 1; groups: GroupDoc[] }, revision?: number): Promise<ConfigReport> =>
    this.call("config/validate", { config, ...(revision === undefined ? {} : { revision }) });
  duplicate = (group_id: string, name?: string): Promise<{ group_id: string }> => this.call("group/duplicate", { group_id, ...(name ? { name } : {}) });
  saveTemplate = (group_id: string, name: string): Promise<{ template_id: string }> => this.call("group/save_template", { group_id, name });
  archive = (group_id: string, with_devices: boolean, turn_off: boolean): Promise<{ results: ReleaseResult[] }> =>
    this.call("group/archive", { group_id, with_devices, turn_off });
  restore = (group_id: string, dry_run: boolean, automation_on = true, move: string[] = [], drop: string[] = []): Promise<Msg> =>
    this.call("group/restore", { group_id, dry_run, automation_on, ...(dry_run ? {} : { move, drop }) });
  remove = (group_id: string, turn_off: boolean): Promise<{ results: ReleaseResult[] }> => this.call("group/delete", { group_id, turn_off });

  memberAdd = (p: { group_id: string; entity_id: string; subgroup_id?: string | null; decor_name?: string; move?: boolean }): Promise<{ member_id: string }> =>
    this.call("member/add", p);
  memberRemove = (group_id: string, member_id: string, turn_off: boolean): Promise<{ results: ReleaseResult[] }> =>
    this.call("member/remove", { group_id, member_id, turn_off });
  memberReplace = (group_id: string, member_id: string, entity_id: string): Promise<unknown> => this.call("member/replace", { group_id, member_id, entity_id });
  memberSet = (p: { group_id: string; member_id: string; decor_name?: string; subgroup_id?: string | null }): Promise<unknown> => this.call("member/set", p);
  memberReorder = (group_id: string, member_ids: string[]): Promise<unknown> => this.call("member/reorder", { group_id, member_ids });
  namesReset = (p: { group_id?: string; subgroup_id?: string; only_main?: boolean; member_id?: string; dry_run?: boolean }): Promise<{ names: { group_id: string; member_id: string; entity_id: string; decor_name: string }[] }> =>
    this.call("names/reset", p);

  seasonDryRun = (kind: "end" | "start", occasion: string): Promise<{ groups: SeasonCandidate[] }> =>
    this.call(`season/${kind}`, { occasion, dry_run: true });
  seasonEnd = (occasion: string, group_ids: string[], turn_off: boolean): Promise<unknown> =>
    this.call("season/end", { occasion, group_ids, turn_off });
  seasonStart = (occasion: string, group_ids: string[]): Promise<unknown> => this.call("season/start", { occasion, group_ids });

  commandSwitch = (p: { group_id: string; state: boolean; subgroup_id?: string; member_ids?: string[] }): Promise<unknown> => this.call("command/switch", p);
  commandTemporary = (p: { group_id: string; state: boolean; duration_s?: number; until?: string; subgroup_id?: string; member_ids?: string[] }): Promise<unknown> =>
    this.call("command/temporary", p);
  commandPause = (p: { group_id: string; duration_s?: number; until?: string; until_dawn?: boolean }): Promise<unknown> => this.call("command/pause", p);
  commandClear = (p: { group_id: string; subgroup_id?: string; member_ids?: string[] }): Promise<unknown> => this.call("command/clear_override", p);
  commandAutomation = (group_id: string, enabled: boolean, subgroup_id?: string): Promise<unknown> =>
    this.call("command/automation", { group_id, enabled, ...(subgroup_id ? { subgroup_id } : {}) });
  commandMaster = (enabled: boolean): Promise<unknown> => this.call("command/master", { enabled });

  settingsSet = (p: Partial<Settings>): Promise<unknown> => this.call("settings/set", p);
  tour = (seen?: boolean): Promise<{ seen: boolean }> => this.call("settings/tour", seen === undefined ? {} : { seen });
  configHistory = (): Promise<{ entries: ConfigHistoryItem[]; revision: number }> => this.call("config/history");
  configRestore = (history_id: string, revision: number, dry_run: boolean): Promise<ConfigRestoreReport> =>
    this.call("config/restore", { history_id, dry_run, ...(dry_run ? {} : { revision }) });
}
