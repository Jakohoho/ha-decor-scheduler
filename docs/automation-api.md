# Decor Scheduler – automation API (WebSocket)

The Deko panel and any AI agent or script use **the same documented WebSocket commands**. There is no second,
hidden path: every panel action is one of the commands below, and every field of the configuration schema either
has a control in the panel or is explicitly system-managed.

* Transport: the Home Assistant WebSocket API (`/api/websocket`, long-lived access token).
* Domain: `decor_scheduler`. Every command type is `decor_scheduler/<name>`.
* **Admin only.** Every command carries `require_admin` on the server, including reads and subscriptions. A
  non-admin user gets the error `unauthorized`, no matter whether the panel is visible to them.
* Schema: [`schema/decor_scheduler-config.v1.json`](../schema/decor_scheduler-config.v1.json) (JSON Schema 2020-12)
  describes the configuration document used by `config/get`, `config/validate` and `config/apply`.
* Machine-readable entry point: [`llms.txt`](../llms.txt).

## Required workflow for AI agents

1. **Read** – `decor_scheduler/config/get` (note `revision`).
2. **Change** the document (only the parts you need).
3. **Validate** – `decor_scheduler/config/validate` with the changed document and the revision. It changes nothing and
   returns errors with paths, a diff, today's and tomorrow's switching times and the devices that would switch
   immediately.
4. **Show the diff to the human** and wait for approval.
5. **Apply** – `decor_scheduler/config/apply` with the same document and the revision from step 1.
6. **Check** – `decor_scheduler/state`, `device/explain` (decision chain) or `history/list`.

Everything changed through the API shows up immediately in the panel and in the history, with the author.

## Configuration versus runtime state

The configuration document contains only **configuration**: global settings and the active groups (name, occasion,
windows, season, pattern, presence, subgroups, devices with decoration names). It never contains runtime state:
automation on/off, pauses, manual override, "temporarily" commands, registry ids, per-user tour state. Runtime state
is changed with the `command/*` commands, is never part of the configuration history and is never restored by
`config/restore`.

`config/get` returns:

```json
{
  "version": 1,
  "revision": 7,
  "settings": {"dawn_rule": true, "history_days": 14, "echo_s": 45, "settle_s": 60},
  "groups": [ { "id": "…", "name": "…", "occasion": "weihnachten", "windows": [], "season": null,
                "pattern": {"on": {}, "off": {}}, "presence": {"mode": "none"}, "subgroups": [], "members": [] } ],
  "archived": [ ]
}
```

`archived` is read-only information and ignored on input. Archive and restore archived groups with
`group/archive` and `group/restore`.

A subgroup with `"rules_enabled": false` keeps its own rules (`excluded_windows`, `early_end`, `presence`) but ignores
them: its devices follow the main group. The key is omitted when the rules apply. It is part of the configuration and
independent of the automation of the subgroup (`command/automation` with `subgroup_id`), which is runtime state and
stops all automatic commands for its devices.

### Revision and optimistic locking

* The installation has one `revision`. Every change of the configuration increases it by one (changes that do not
  alter the configuration, such as pausing, do not).
* `config/apply`, `config/restore` and (per group) `group/update` need the revision they were based on. A mismatch is
  answered with `stale_revision`; read again and redo the change.
* Group revisions (`state` → `groups.<id>.revision`) protect `group/update`.

### `config/apply` semantics

* **Atomic**: the whole document is validated first (schema, planner rules, device conflicts of the final state);
  nothing is changed unless everything is valid.
* Groups listed in the document are created (unknown id) or replaced (known id). Groups not listed stay untouched
  unless `delete_missing` is `true`. Devices may move between groups inside one document.
* A device may only be in one active group. HA group entities (`light.deko_alle`) are resolved to their members
  (recursively); a **new** overlap blocks the change (`member_conflict`). Overlaps that already exist, for example
  because a Home Assistant group was changed later, do not block unrelated changes.
* Runtime state of existing groups (automation, pause, manual override, temporary commands) is kept. Settings given
  in the document are applied.
* Saving only starts a comparison for devices whose schedule, presence or device settings changed (the preview shows
  which); changes to names, occasion and decoration names switch nothing.

### Configuration history (undo)

The history keeps up to **20** restore points, each with time, author (`user_id`), action and a short summary.
Each change increments the configuration revision. Consecutive `settings/set` changes by the same user share
one restore point if each change follows the previous one within 10 minutes. Only the latest state of that
sequence can be restored; the intermediate revisions are not separate restore points.

The first change also stores the starting state (`baseline`). `config/restore` applies a stored state as a **new
change** with the same validation, conflict check and preview as saving; it is itself part of the history, so an
undo can be undone. Restore replaces the active groups with the stored ones (groups created later are removed,
groups deleted later are recreated). Archived groups are skipped (`skipped` in the report, restore them with
`group/restore`). Runtime state is never restored.

## Conventions

* Times are ISO 8601 (`2026-12-11T18:30:00+01:00`); naive values are read in the Home Assistant time zone.
* Durations are seconds (`duration_s`).
* Success: `{"id": n, "type": "result", "success": true, "result": …}`.
* Errors: `success: false`, `error.code` is the stable code (see the table at the end), `error.message` a
  readable text, `error.translation_key` / `translation_placeholders` allow translation.
* Invalid messages are answered with `invalid_format` (schema violation).

## Commands

### Reading

| Command | Parameters | Result |
|---|---|---|
| `decor_scheduler/state` | – | Full state once: `revision`, `master`, `settings`, `occasions` (with season suggestions), `templates`, `group_order`, `groups` (by id: status, automation (`hold`: why the automation controls none of the devices right now – `master_off`, `paused`, `paused_until`, `subgroup_paused`, `off_season` – or `null`), next/last switch, per device decision, override, temporary, execution state, plan today/tomorrow, config), `archived`, `problems`, `conflicts`. |
| `decor_scheduler/subscribe` | – | Result `null`, then an event `{"type": "snapshot", "state": …}` and afterwards `{"type": "delta", …}` with `groups` (changed groups, complete), `removed_groups`, and every changed top-level key. Unsubscribe with the standard `unsubscribe_events`. |
| `decor_scheduler/device/search` | `query`, `limit` | Devices (switch/light) matching name, entity id, decoration name, area or group; each with assignments (active and archived), `blocked_by_groups` for HA groups and the current decision line. |
| `decor_scheduler/device/explain` | `entity_id`, `group_id?` | The decision chain now (5.2): decision (`stage`, `code`, `until`, `notes`), chain with `passed`/`applies`/`not_reached`, control state, presence. |
| `decor_scheduler/device/history` | `entity_id`, `days?`, `limit?` | History entries of the device. |
| `decor_scheduler/history/list` | `days?`, `group_id?`, `only_deviations?`, `config_only?`, `limit?` | History, newest first. Configuration changes (`kind: "config"`, detail `action:user_id`) are separate from device events. `only_deviations` keeps manual operation, offline, failed, skipped, conflicts. |
| `decor_scheduler/preview` | `group_id` **or** `config` (draft group), `date?`, `days?` (1–7) | Resolved windows and switching commands per day, without saving. |
| `decor_scheduler/group/text` | `group_id` | Read-only text rendering of a group. |
| `decor_scheduler/template/list` | – | Built-in (`evening`, `morning_evening`, `all_night`, `custom`) and saved templates. |
| `decor_scheduler/settings/get` | – | Global settings and revision. |
| `decor_scheduler/repairs/list` | – | Repair issues of the integration with group and device ids. |

### Configuration document

| Command | Parameters | Result |
|---|---|---|
| `decor_scheduler/config/get` | – | The configuration document (see above). |
| `decor_scheduler/config/validate` | `config`, `revision?`, `delete_missing?` | Dry run: `valid`, `errors` (`path`, `code`, `message`), `warnings`, `diff` (`path`, `change`, `before`, `after`), `schedule` (per group `today`/`tomorrow`), `affected` (devices that would switch now), `removed_groups`, `skipped`. Changes nothing. |
| `decor_scheduler/config/apply` | `config`, `revision`, `delete_missing?`, `turn_off?` | Atomic apply with the same report plus `applied`, `changed`, new `revision`, `release_results` (for `turn_off` of removed groups). Errors: `invalid_config` (a new device overlap appears as entry `member_conflict` in `errors`), `stale_revision`. |
| `decor_scheduler/config/history` | `include_config?` | Last 20 states (newest first): `id`, `time`, `user_id`, `action`, `summary`, `groups`. |
| `decor_scheduler/config/restore` | `history_id`, `revision` (not for `dry_run`), `dry_run?`, `turn_off?` | Restore a state as a new change; `dry_run` returns the validation report only. |

### Groups

| Command | Parameters | Result |
|---|---|---|
| `decor_scheduler/group/create` | `name`, `occasion`, `template?` (default `morning_evening`), `config?` (partial group fields), `members?` | `group_id`, `revision`. |
| `decor_scheduler/group/update` | `group` (full group entry), `revision` (group revision) | New group revision. `stale_revision` on mismatch. |
| `decor_scheduler/group/delete` | `group_id`, `turn_off?` | Release results per device (single command, nothing is retried later). |
| `decor_scheduler/group/duplicate` | `group_id`, `name?` | New group with the settings only (no devices, no runtime state). |
| `decor_scheduler/group/archive` | `group_id`, `with_devices?`, `turn_off?` | Archives; entities are disabled, ids stay. |
| `decor_scheduler/group/restore` | `group_id`, `dry_run?`, `automation_on?`, `move?`, `drop?` | Pre-check (`blocked`, `conflicts`, `missing`, `would_switch`); without `dry_run` restores unless blocked (`device_conflict`). `move`: member ids of this group whose conflicting devices are taken over from other active groups (no intermediate off); `drop`: member ids this group leaves behind (e.g. missing devices). Checked on the final state first; on a remaining conflict nothing changes. |
| `decor_scheduler/group/save_template` | `group_id`, `name` | `template_id` (settings only). |
| `decor_scheduler/template/delete` | `template_id` | – |

### Devices (members)

| Command | Parameters | Result |
|---|---|---|
| `decor_scheduler/member/add` | `group_id`, `entity_id`, `subgroup_id?`, `decor_name?`, `move?` | `member_id`. If the device is in another active group: `device_conflict`, or with `move: true` it moves there ("move here", name kept, no intermediate off). |
| `decor_scheduler/member/remove` | `group_id`, `member_id`, `turn_off?` | Release results. `unknown_member` if the member does not exist. |
| `decor_scheduler/member/move` | `group_id`, `member_id`, `target_group_id`, `subgroup_id?` | New `member_id`. |
| `decor_scheduler/member/replace` | `group_id`, `member_id`, `entity_id` | Takes over name, subgroup and position. The new device must not already be in this or another active group. |
| `decor_scheduler/member/set` | `group_id`, `member_id`, `decor_name?`, `subgroup_id?` (`null` = main group), `order?` | – |
| `decor_scheduler/member/reorder` | `group_id`, `member_ids` (all ids, new order) | – |
| `decor_scheduler/names/reset` | `group_id?` (omit = all active groups), `subgroup_id?`, `only_main?`, `member_id?`, `include_archived?`, `dry_run?` | Affected names; `dry_run` only lists them. Only names are deleted. |
| `decor_scheduler/repairs/resolve` | `group_id`, `member_id`, `action` (`remove`/`replace`), `entity_id?` | Same as the repair dialog for a missing device. |

### Season

| Command | Parameters | Result |
|---|---|---|
| `decor_scheduler/season/end` | `occasion`, `group_ids?` (default all candidates), `turn_off?`, `dry_run?` | Automation off permanently (replaces a timed pause), decoration names deleted, temporary commands dropped. `dry_run` lists candidate groups with hints. |
| `decor_scheduler/season/start` | `occasion`, `group_ids?`, `dry_run?` | Paused groups of the occasion: automation on, reconcile. |

### Commands (runtime, not configuration)

Direct commands always work, even for paused groups, out of season or with the master switch off (not for
archived groups). Scope: a whole group, a subgroup (`subgroup_id`) or single devices (`member_ids`).

| Command | Parameters | Effect |
|---|---|---|
| `decor_scheduler/command/switch` | `group_id`, `state`, `subgroup_id?`, `member_ids?` | Switch now; for a controlled group this creates manual operation for the calling user. |
| `decor_scheduler/command/temporary` | `group_id`, `state`, `duration_s` **or** `until`, `subgroup_id?`, `member_ids?` | "Temporarily on/off" with an absolute end. |
| `decor_scheduler/command/pause` | `group_id`, one of `duration_s`, `until`, `until_dawn` | Timed pause; returns `paused_until`. |
| `decor_scheduler/command/clear_override` | `group_id`, `subgroup_id?`, `member_ids?` | End manual operation and temporary commands for the selected devices. Resume the plan or, if not controlled, restore the pre-command state. |
| `decor_scheduler/command/automation` | `group_id`, `enabled`, `subgroup_id?` | Automation on (reconcile) or off (permanent pause). |
| `decor_scheduler/command/master` | `enabled` | Master switch. |

### Settings

| Command | Parameters | Result |
|---|---|---|
| `decor_scheduler/settings/set` | any of `dawn_rule`, `history_days` (1–90), `echo_s` (5–300), `settle_s` (0–600) | New settings; part of the configuration history. |
| `decor_scheduler/settings/tour` | `seen?` | Tour state of the **calling** user (not part of the configuration). |

## Error codes

Devices: only `switch.*` and `light.*` entities that do not belong to this integration. In `config/validate`/`config/apply` such members are reported with code `invalid_entity` or `own_entity`. Names (group, subgroup, decoration) are limited to 80 characters; group names must not be empty.

Times are local wall times without a time zone. Fixed dates must exist every year (no February 29). Sun offsets: ±1440 minutes; movable dates: ±366 days. Jitter and early-end lead: 0–1440 minutes; fixed or random step intervals: 0–86400 seconds (minimum ≤ maximum); absence delay: 0–527040 minutes. Excessive values yield `out_of_range` with a path. Invalid groups have no daily schedule in validation or preview.

| Code | Meaning |
|---|---|
| `unauthorized` | The user is not an administrator. |
| `invalid_format` | The message does not match the command schema. |
| `invalid_config` | The configuration document or group is invalid (`message` lists paths). |
| `stale_revision` | Revision mismatch; read again. |
| `device_conflict` | A device (or an HA group member) is already in another active group. |
| `invalid_group` | The group was rejected (for example unknown window or subgroup, or a device that is not `switch.*`/`light.*` or belongs to this integration). |
| `group_archived` | The group is archived; restore it first. |
| `unknown_group`, `unknown_member`, `unknown_subgroup`, `unknown_template`, `unknown_history` | The referenced object does not exist. |
| `duration_or_until` | Exactly one of duration and end time is required. |
| `until_in_past` | The end time must be in the future. |
| `same_group`, `no_dawn`, `group_or_config`, `entity_required`, `revision_required` | Parameter combination not allowed. |
| `not_loaded` | The integration is not loaded. |

## Problem reporting

The `binary_sensor` "Problems" reports, among others, `member_conflict`: two active groups share devices after a
Home Assistant group was changed later (for example a light group got a new member that sits in another group).
The conflict is listed in `state.conflicts`, appears as a repair hint and in the history; the schedule is not
changed. Fix it by removing the device from one group.
