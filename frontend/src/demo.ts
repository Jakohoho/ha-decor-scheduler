import type { Route } from "./nav";
/** Beispielgruppe für den Vorführmodus des Rundgangs: nur im Speicher, schaltet nichts, wird nie gespeichert. */
import type { DecorState, GroupDoc, GroupView, MemberView } from "./types";

export const DEMO_GROUP_ID = "demo-group";

function member(i: number, name: string, entity: string, over: Partial<MemberView> = {}): MemberView {
  return {
    id: `m${i}`,
    entity_id: entity,
    decor_name: name,
    subgroup_id: null,
    order: i,
    name: `Steckdose ${i}`,
    state: "on",
    exists: true,
    decision: { target: true, stage: 8, code: "on_schedule", until: null, notes: [], extra: [] },
    override: null,
    temporary: null,
    execution: null,
    ...over,
  };
}

export function demoState(base: DecorState | null, nowIso: string): DecorState {
  const doc: GroupDoc = {
    id: DEMO_GROUP_ID,
    name: "Demo",
    occasion: "weihnachten",
    windows: [
      { id: "abend", label: "Abend", start: { type: "sun", event: "sunset", offset_min: -30, not_before: null, not_after: null }, end: { type: "time", time: "01:00", not_before: null, not_after: null }, end_next_day: true, weekdays: null },
    ],
    season: null,
    pattern: {
      on: { mode: "simultaneous", interval: null, jitter_min: 0 },
      off: { mode: "simultaneous", interval: null, jitter_min: 0, like_on: true, reverse: false },
    },
    presence: { mode: "none", early_off_at: null, sources: [] },
    subgroups: [],
    members: [],
  };
  const until = new Date(Date.parse(nowIso) + 4 * 3600_000).toISOString();
  const members: MemberView[] = [
    member(1, "Fenstersterne", "switch.demo_1", { decision: { target: true, stage: 8, code: "on_schedule", until, notes: [], extra: [] } }),
    member(2, "Lichterkette Tür", "switch.demo_2", {
      state: "off",
      decision: { target: false, stage: 7, code: "away", until, notes: [], extra: [] },
    }),
    member(3, "Baum", "switch.demo_3", {
      override: { state: true, since: nowIso, until, source: "user", user_id: null },
      decision: { target: true, stage: 4, code: "manual", until, notes: [], extra: [["source", "user"]] },
    }),
  ];
  doc.members = members.map((m) => ({ id: m.id, entity_id: m.entity_id, decor_name: m.decor_name, subgroup_id: null, order: m.order }));
  const group: GroupView = {
    id: DEMO_GROUP_ID,
    name: "Demo",
    occasion: "weihnachten",
    revision: 1,
    status: "partly_manual",
    automation: { enabled: true, paused_until: null, subgroups: {}, hold: null },
    next_switch: until,
    last_switch: null,
    in_window: true,
    deko_on: true,
    members,
    config: doc,
    plan: { today: [], tomorrow: [] },
  };
  return {
    now: nowIso,
    revision: 1,
    master: true,
    settings: base?.settings ?? { dawn_rule: true, history_days: 14, echo_s: 45, settle_s: 60 },
    occasions: base?.occasions ?? [],
    templates: base?.templates ?? [],
    group_order: [DEMO_GROUP_ID],
    groups: { [DEMO_GROUP_ID]: group },
    archived: {},
    problems: [],
    conflicts: [],
  };
}

/**
 * Ziel einer Rundgang-Station: Editor-Stationen zeigen im Vorführmodus die Beispielgruppe, sonst den Editor der
 * ersten echten Gruppe (nur ansehen – der Rundgang speichert nichts).
 */
export function tourRoute(r: Route, demo: boolean, state: { group_order?: string[]; groups: Record<string, unknown> } | null | undefined): Route {
  if (r.view !== "group") return r;
  if (demo) return { ...r, id: DEMO_GROUP_ID };
  const ids = state ? [...(state.group_order ?? []).filter((id) => id in state.groups), ...Object.keys(state.groups)] : [];
  return ids[0] ? { view: "group", id: ids[0] } : { view: "groups" };
}
