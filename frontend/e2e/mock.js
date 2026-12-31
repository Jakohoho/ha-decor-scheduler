// Mock des hass-Objekts: beantwortet die WebSocket-Befehle aus der Fixture, die das echte Backend erzeugt hat
// (tests/ha/test_panel.py). Aufrufe werden in window.__calls protokolliert.

export function createMock(fixture, opts = {}) {
  const calls = [];
  const subs = [];
  const state = structuredClone(fixture.state);
  const searchAll = fixture.search[""];
  const history = structuredClone(fixture.history);
  if (!history.some((h) => h.kind === "config")) {
    history.push({ time: "2026-12-10T10:00:00+00:00", group_id: "stube", member_id: "", kind: "config", detail: "group_update:u-admin" });
  }
  const DEVIATION_KINDS = ["manual_detected", "unavailable", "offline", "not_reached", "failed", "external_ignored", "member_conflict", "skipped", "back_online"];
  let tourSeen = opts.tourSeen ?? true;

  const edges = (gid, day) => {
    const g = state.groups[gid];
    if (!g) return [];
    return day === 1 ? g.plan.tomorrow : g.plan.today;
  };

  // Soll je Gerät wie die Prüfkette des Backends (planner.decide): fehlt · vorübergehend · ohne Automatik · von Hand · Plan
  const plans = new Map();
  const reachable = (x) => x.state === "on" || x.state === "off";
  const reacts = (x) => reachable(x) && !mock.stuck.has(x.entity_id);
  const sync = () => {
    for (const g of Object.values(state.groups))
      for (const x of g.members) {
        const { code } = x.decision;
        if (!["missing", "temporary", "not_controlled", "manual"].includes(code)) plans.set(x.entity_id, x.decision);
        const set = (target, stage, next, until = null) => {
          if (code !== next || x.decision.target !== target) x.decision = { target, stage, code: next, until, notes: [], extra: {} };
        };
        const reason = g.automation.hold ?? (g.automation.subgroups[x.subgroup_id] === false ? "subgroup_paused" : null);
        if (!x.exists) set(null, 1, "missing");
        else if (x.temporary) set(x.temporary.state, 2, "temporary", x.temporary.until);
        else if (reason) x.decision = { target: null, stage: 3, code: "not_controlled", until: null, notes: [], extra: { reason } };
        else if (x.override) set(x.override.state, 4, "manual", x.override.until);
        else x.decision = plans.get(x.entity_id) ?? { target: g.in_window, stage: g.in_window ? 8 : 5, code: g.in_window ? "on_schedule" : "schedule", until: null, notes: [], extra: {} };
      }
  };

  const handlers = {
    state: () => state,
    "device/search": (m) => {
      const tokens = (m.query || "").toLowerCase().split(/\s+/).filter(Boolean);
      return {
        results: searchAll.filter((r) => {
          const hay = [r.entity_id, r.name || "", r.area || "", ...r.assignments.flatMap((a) => [a.decor_name, a.group_name])].join(" ").toLowerCase();
          return tokens.every((t) => hay.includes(t));
        }),
      };
    },
    "device/explain": (m) => {
      if (m.entity_id === "light.baum") return fixture.explain_manual;
      const ex = structuredClone({ ...fixture.explain, entity_id: m.entity_id });
      // Prüfkette des angefragten Geräts (Zustand aus dem Mock-Stand, z. B. „fehlt“)
      for (const g of Object.values(state.groups)) {
        const mv = g.members.find((x) => x.entity_id === m.entity_id);
        if (mv && ex.chains[0]) {
          ex.chains[0] = { ...ex.chains[0], group_id: g.id, group_name: g.name, member: { ...ex.chains[0].member, ...mv } };
          break;
        }
      }
      return ex;
    },
    "device/history": (m) => ({ entries: fixture.history.filter((h) => searchAll.some(r => r.entity_id === m.entity_id && r.assignments.some(a => a.group_id === h.group_id && a.member_id === h.member_id))) }),
    "history/list": (m) => ({
      entries: history.filter((h) => {
        const isConfig = h.kind === "config";
        if (Boolean(m.config_only) !== isConfig) return false;
        if (m.group_id && h.group_id !== m.group_id) return false;
        if (m.only_deviations && !DEVIATION_KINDS.includes(h.kind)) return false;
        return true;
      }),
    }),
    preview: (m) => {
      const gid = m.group_id || m.config?.id;
      const days = Array.from({ length: m.days || 1 }, (_, i) => ({
        date: m.date || "2026-12-11",
        windows: (m.config?.windows || state.groups[gid]?.config.windows || []).map((w) => ({ window_id: w.id, start: "2026-12-11T15:25:00+01:00", end: "2026-12-12T01:00:00+01:00", skipped: null })),
        commands: edges(gid, i === 1 ? 1 : 0),
      }));
      return { days, issues: [] };
    },
    "config/validate": () => ({ ...fixture.validate, valid: true, errors: [], affected: [{ entity_id: "light.fenster" }, { entity_id: "light.baum" }] }),
    "group/update": async (m) => {
      if (mock.updateMs > 0) await new Promise((r) => setTimeout(r, mock.updateMs));
      const g = state.groups[m.group?.id];
      if (!g) throw { code: "unknown_group", message: "unknown group" };
      if (g.revision !== m.revision) throw { code: "stale_revision", message: "stale" };
      const existing = new Map(g.members.map((x) => [x.id, x]));
      const proto = g.members[0] ?? Object.values(state.groups).flatMap((x) => x.members)[0];
      g.config = structuredClone(m.group);
      g.name = m.group.name;
      g.occasion = m.group.occasion;
      g.members = (m.group.members ?? []).map((doc) => {
        const cur = existing.get(doc.id);
        if (cur) return { ...cur, ...doc };
        return proto ? { ...proto, ...doc, name: doc.entity_id, state: "off", exists: true, override: null, temporary: null, execution: null } : doc;
      });
      g.revision += 1;
      state.revision += 1;
      history.push({ time: state.now, group_id: g.id, member_id: "", kind: "config", detail: "group_update:u-admin" });
      // Wie das Backend: eigene Deltas mit neuer Gruppen-Revision vor dem Ergebnis senden
      const delta = { type: "delta", revision: state.revision, groups: { [g.id]: structuredClone(g) } };
      for (const e of subs) if (e.active) e.cb(structuredClone(delta));
      for (const e of subs) if (e.active) e.cb(structuredClone(delta));
      await new Promise((r) => setTimeout(r, 0));
      return { group_revision: g.revision, revision: state.revision };
    },
    "group/create": () => ({ group_id: "neu", revision: 2 }),
    "group/restore": (m) => {
      // Vorprüfung wie admin.restore_check: Konflikte mit aktiven Gruppen, fehlende Geräte, was sofort schaltet
      const a = state.archived[m.group_id];
      if (!a) throw { code: "unknown_group", message: "unknown group" };
      if (!m.dry_run) {
        // wie das Backend: move = Geräte aus anderen Gruppen übernehmen (ohne Aus), drop = Mitglieder zurücklassen
        const take = new Set(a.members.filter((x) => (m.move ?? []).includes(x.id)).map((x) => x.entity_id));
        for (const g of Object.values(state.groups)) {
          const before = g.members.length;
          g.members = g.members.filter((gm) => !take.has(gm.entity_id));
          if (g.members.length !== before) bump(g);
        }
        a.members = a.members.filter((x) => !(m.drop ?? []).includes(x.id));
      }
      const known = new Set(searchAll.map((r) => r.entity_id));
      const conflicts = [];
      for (const am of a.members)
        for (const g of Object.values(state.groups))
          for (const gm of g.members)
            if (gm.entity_id === am.entity_id) conflicts.push({ entity_id: am.entity_id, member_id: am.id, group_id: g.id, group_name: g.name, other_entity_id: gm.entity_id });
      const missing = a.members.filter((x) => !known.has(x.entity_id)).map((x) => x.entity_id);
      const would_switch = a.members.filter((x) => known.has(x.entity_id)).map((x) => ({ group_id: a.id, member_id: x.id, entity_id: x.entity_id, state: "on", reason: "window" }));
      const report = { ...fixture.restore_check, blocked: conflicts.length > 0, conflicts, missing, would_switch };
      if (m.dry_run) return report;
      if (conflicts.length) throw { code: "device_conflict", message: conflicts[0].entity_id };
      const tpl = structuredClone(Object.values(state.groups)[0]);
      const proto = tpl.members[0];
      state.groups[a.id] = {
        ...tpl,
        id: a.id,
        name: a.name,
        occasion: a.occasion,
        revision: 1,
        config: structuredClone(a.config),
        automation: { enabled: m.automation_on !== false, paused_until: null, subgroups: {}, hold: m.automation_on !== false ? null : "paused" },
        members: a.members.map((x, i) => ({ ...proto, ...x, order: i, name: x.entity_id, exists: known.has(x.entity_id), state: "off", override: null, temporary: null, execution: null })),
      };
      state.group_order.push(a.id);
      delete state.archived[a.id];
      bump(state.groups[a.id]);
      return { ...report, restored: true, revision: state.revision };
    },
    "command/switch": (m) => {
      // wie das Backend: Antwort sofort, das Gerät meldet sich erst danach (opts.echoMs; negativ = nie)
      const g = state.groups[m.group_id];
      const hit = g.members.filter((x) => (m.member_ids ? m.member_ids.includes(x.id) : m.subgroup_id ? x.subgroup_id === m.subgroup_id : true) && x.exists);
      const echo = opts.echoMs ?? 0;
      const since = new Date(Math.max(Date.now(), Date.parse(state.now))).toISOString(); // ein Zeitpunkt je Befehl
      for (const x of hit) {
        x.temporary = null; // neuester Befehl gilt; mit Automatik ist das Handbetrieb
        const free = g.automation.hold || g.automation.subgroups[x.subgroup_id] === false;
        x.override = free ? null : { state: m.state, since, until: null, source: "user:u-admin", user_id: "u-admin" };
      }
      push();
      if (echo >= 0) setTimeout(() => { for (const x of hit) if (reacts(x)) x.state = m.state ? "on" : "off"; push(); }, echo);
      return null;
    },
    "command/temporary": (m) => {
      // wie die Engine: gilt für alle vorhandenen Geräte des Umfangs, auch für gerade nicht erreichbare
      const g = state.groups[m.group_id];
      const until = m.until ?? new Date(Math.max(Date.now(), Date.parse(state.now)) + m.duration_s * 1000).toISOString();
      const hit = g.members.filter((x) => (m.member_ids ? m.member_ids.includes(x.id) : m.subgroup_id ? x.subgroup_id === m.subgroup_id : true) && x.exists);
      for (const x of hit) {
        x.temporary = { state: m.state, until, user_id: "u-admin", restore: x.temporary ? x.temporary.restore : reachable(x) ? x.state === "on" : null };
        x.override = null;
      }
      push();
      const echo = opts.echoMs ?? 0;
      if (echo >= 0) setTimeout(() => { for (const x of hit) if (reacts(x)) x.state = m.state ? "on" : "off"; push(); }, echo);
      return null;
    },
    "command/clear_override": (m) => {
      const g = state.groups[m.group_id];
      for (const x of g.members.filter((y) => (m.member_ids ? m.member_ids.includes(y.id) : m.subgroup_id ? y.subgroup_id === m.subgroup_id : true))) x.temporary = x.override = null;
      push();
      return null;
    },
    "command/automation": (m) => {
      const g = state.groups[m.group_id];
      if (m.subgroup_id) g.automation.subgroups[m.subgroup_id] = m.enabled;
      else g.automation = { ...g.automation, enabled: m.enabled, paused_until: null, hold: m.enabled ? null : "paused" };
      for (const x of g.members) if (!m.subgroup_id || x.subgroup_id === m.subgroup_id) x.override = null; // wie die Engine
      push();
      return null;
    },
    "group/text": () => ({ text: "Weihnachten Stube\n  Abend 15:25–01:00" }),
    "group/archive": () => ({ results: [{ entity_id: "light.fenster", result: "sent" }, { entity_id: "light.kette", result: "not_reached" }], revision: 3 }),
    "group/delete": () => ({ results: [], revision: 3 }),
    "group/duplicate": () => ({ group_id: "kopie" }),
    "member/remove": (m) => {
      const g = state.groups[m.group_id];
      const mv = g?.members.find((x) => x.id === m.member_id);
      if (!g || !mv) throw { code: "unknown_member", message: "unknown member" };
      g.members = g.members.filter((x) => x.id !== m.member_id);
      g.config.members = g.config.members.filter((x) => x.id !== m.member_id);
      bump(g);
      return { results: m.turn_off ? [{ entity_id: mv.entity_id, result: "sent" }] : [], revision: state.revision };
    },
    "member/replace": (m) => {
      const g = state.groups[m.group_id];
      const mv = g?.members.find((x) => x.id === m.member_id);
      if (!g || !mv) throw { code: "unknown_member", message: "unknown member" };
      for (const other of Object.values(state.groups)) if (other.members.some((x) => x.entity_id === m.entity_id)) throw { code: "device_conflict", message: m.entity_id };
      mv.entity_id = m.entity_id;
      mv.exists = true;
      const doc = g.config.members.find((x) => x.id === m.member_id);
      if (doc) doc.entity_id = m.entity_id;
      bump(g);
      return { revision: state.revision };
    },
    "member/add": () => ({ member_id: "m9" }),
    "names/reset": (m) => {
      // Umfang wie admin.names_scope: Gruppe, nur Hauptteil, Untergruppe, Gerät oder alle aktiven Gruppen
      const hits = [];
      for (const g of Object.values(state.groups)) {
        if (m.group_id && g.id !== m.group_id) continue;
        for (const x of g.members) {
          if (!x.decor_name) continue;
          if (m.member_id ? x.id !== m.member_id : m.subgroup_id ? x.subgroup_id !== m.subgroup_id : m.only_main ? x.subgroup_id !== null : false) continue;
          hits.push({ group_id: g.id, member_id: x.id, entity_id: x.entity_id, decor_name: x.decor_name });
        }
      }
      if (m.dry_run) return { names: hits };
      for (const h of hits) {
        const g = state.groups[h.group_id];
        g.members.find((x) => x.id === h.member_id).decor_name = "";
        const doc = g.config.members.find((x) => x.id === h.member_id);
        if (doc) doc.decor_name = "";
        bump(g);
      }
      return { names: hits, revision: state.revision };
    },
    "season/end": (m) => (m.dry_run ? { groups: [{ group_id: "stube", name: "Weihnachten Stube", has_season: !!state.groups.stube?.config.season, devices_on: 2, names: 3 }] } : { group_ids: m.group_ids, revision: 3 }),
    "season/start": (m) => (m.dry_run ? { groups: [{ group_id: "flur", name: "Winter Flur", has_season: false, devices_on: 0, names: 0 }] } : { group_ids: m.group_ids, revision: 3 }),
    "settings/tour": (m) => {
      if (m.seen !== undefined) tourSeen = m.seen;
      return { seen: tourSeen };
    },
    "config/history": () => ({ revision: state.revision, entries: [{ id: "h1", time: "2026-12-10T10:00:00+00:00", user_id: "abcdef123", action: "group_update", summary: ["changed:groups.stube.name"], groups: ["stube"] }] }),
    "config/restore": (m) => {
      if (m.dry_run) {
        if (mock.restoreDryRun) return mock.restoreDryRun(state, m);
        return { valid: true, errors: [], warnings: [], revision: state.revision, affected: [], removed_groups: [], skipped: [] };
      }
      if (m.revision !== state.revision) throw { code: "stale_revision", message: "stale" };
      state.revision += 1;
      return { applied: true, revision: state.revision };
    },
  };

  // Schreibbefehle, die den Stand ändern: Revision hochzählen und den neuen Stand an alle Abos schicken
  const bump = (g) => {
    if (g) g.revision += 1;
    state.revision += 1;
    push();
  };
  // Laufzeit (Schalten, Automatik, Pause) gehört nicht zur Konfiguration: neuer Stand, gleiche Revision
  const push = () => {
    sync();
    setTimeout(() => {
      for (const e of subs) if (e.active) e.cb({ type: "snapshot", state: structuredClone(state) });
    }, 0);
  };

  const hass = {
    language: opts.lang || "en",
    locale: { language: opts.lang || "en", time_format: "24" },
    user: { id: "u-admin", name: "Alex", is_admin: opts.admin ?? true },
    config: { time_zone: "Europe/Berlin" },
    themes: { darkMode: opts.dark ?? false },
    connected: true,
    states: {
      "sun.sun": { entity_id: "sun.sun", state: "below_horizon", attributes: { next_rising: "2026-12-12T07:08:00+00:00", next_setting: "2026-12-12T14:56:00+00:00" } },
      "person.alex": { entity_id: "person.alex", state: "home", attributes: { friendly_name: "Alex" } },
      "binary_sensor.stube_praesenz": { entity_id: "binary_sensor.stube_praesenz", state: "on", attributes: { friendly_name: "Präsenzmelder Stube" } },
      "input_boolean.urlaub": { entity_id: "input_boolean.urlaub", state: "off", attributes: { friendly_name: "Urlaub" } },
    },
    async callWS(msg) {
      const name = msg.type.replace("decor_scheduler/", "");
      calls.push({ name, msg });
      if (opts.admin === false) throw { code: "unauthorized", message: "Unauthorized" };
      if (opts.fail && opts.fail === name) throw { code: "stale_revision", message: "stale" };
      const h = handlers[name];
      if (h) return structuredClone(await h(msg));
      return {};
    },
    connection: {
      async subscribeMessage(cb, msg) {
        calls.push({ name: "subscribe", msg });
        const entry = { cb, active: true };
        subs.push(entry);
        setTimeout(() => entry.active && cb({ type: "snapshot", state: structuredClone(state) }), 0);
        return () => (entry.active = false);
      },
    },
  };
  const mock = { hass, calls, subs, state, sync, stuck: new Set(), restoreDryRun: opts.restoreDryRun ?? null, updateMs: opts.updateMs ?? 0 };
  return mock;
}
