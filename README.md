# Decor Scheduler (Deko-Zeitplan)

[Deutsch](README.de.md)

Switches your decoration sockets and lamps by schedule, sun and presence – one group per decoration, with its own
admin panel in Home Assistant. Decoration comes and goes, your settings stay: end a season with one tap, start it again
next year, and the groups know their times again.

- **Groups** with occasion (Christmas, Easter, Halloween, …), devices, time windows (fixed time or sunrise/sunset ± minutes,
  limits, weekdays per window), optional season period and switching pattern (all at once, one after another, random).
- **Subgroups** may skip windows, end earlier than the main group and have their own presence rule. Their rules can be
  ignored for a while, or the automation of their devices switched off completely.
- **Presence**: only when someone is home, or switch off early at a set time when someone is home. Sources: persons and
  device trackers, motion sensors, helpers. Missing data never changes the plan – the schedule applies.
- **Never enforced**: if someone switches a device by hand, it stays that way until the next switching point
  (manual operation, at most 48 h).
- **Temporarily on/off** for a group or subgroup with an end time, right from the overview; pause with end time (action),
  master switch, archive, history, configuration history with undo.
- **Panel** (admins only): overview by occasion with the plan of the day, a switch per group and quick switches for its devices, groups,
  search & diagnosis (why is this device on?), history. Works on phone and desktop, light and dark theme, in 11 languages (en, de, fr, nl, es, zh-Hans, it, pl, pt-BR, pt, sv).
- **AI / automation access**: the full configuration and all commands are available over the WebSocket API,
  see [docs/automation-api.md](docs/automation-api.md) and [schema/](schema/).

**Light profiles:** Under When, choose a light for each time window. Set brightness, RGB colour or both. One point stays fixed; up to 12 points form a gradient updated every minute. Without a profile, only on/off commands are sent.

## Requirements

Home Assistant 2026.12.1 or newer. Supported devices: `switch.*` and `light.*` entities. Home Assistant
groups of such entities are resolved to their members.

## Installation

**HACS:** HACS → search for *Decor Scheduler* → download → restart Home Assistant.

If the search does not find it: HACS → ⋮ → Custom repositories → add `https://github.com/Jakohoho/ha-decor-scheduler`
as type *Integration*, then continue as above.

**Manual:** copy `custom_components/decor_scheduler` into your `config/custom_components/` folder and restart.

Then: Settings → Devices & services → Add integration → *Decor Scheduler*. There are no installation parameters;
everything else happens in the **Deko** panel in the sidebar.

## Configuration

All settings live in the panel (Groups → group editor). Global settings (panel → ⋮ → Settings): dawn rule, history days
(1–90), echo window, settle time after start. Changes are saved explicitly; the editor shows beforehand which devices
would switch right away.

## Entities

Per group (one device named like the group): switch *Automation*, switch *Automation {subgroup}* per subgroup, switch *Decoration*
(switches the whole group now), sensors *Status*, *Next switch*, *Last switch*, binary sensor *In time window*.
Central device *Decor Scheduler*: switch *Automation (all groups)* and binary sensor *Problems*. Diagnostic entities are disabled by default.
Archived groups keep their entities disabled. Non-admin users only see these entities, not the panel.

## Actions

| Action | Purpose |
|---|---|
| `decor_scheduler.switch_temporarily` | *Decoration* switch: Switch a group on/off for a duration or until a time; afterwards back to the plan (or to the previous state if the group is not controlled). |
| `decor_scheduler.pause` | Group *Automation* switch: Pause a group for a duration or until a time (not part of the panel; there the automation is switched on or off). |
| `decor_scheduler.clear_override` | *Decoration* switch: End manual operation and temporary commands. Resume the plan or, if not controlled, restore the pre-command state. |
| `decor_scheduler.get_plan` | *Decoration* switch: Return the switching plan of a group for a day (response data). |

When you target a device, area, floor or label, only switches matching the action are used:
the group's *Automation* switch for `pause` and its *Decoration* switch for the other three actions.

Example – doorbell turns the porch decoration on for 5 minutes:

```yaml
action: decor_scheduler.switch_temporarily
target:
  entity_id: switch.porch_decoration   # the group's "Decoration" switch
data:
  state: true
  duration: "00:05:00"
```

## How it works (data updates)

Event driven, no polling: device and presence changes, the planned switching points and a 5-minute safety tick.
Own commands are recognised by their context and an echo window, so slow devices are not mistaken for manual operation.
After a restart, missed switching points are caught up after a short settle time.
Manual operation, *temporarily on/off* and "nobody home since" survive a restart. A device that corrects its state right
after the start (some integrations first report a placeholder) is not mistaken for manual operation.

## Use cases

Christmas lights in the evening and early morning, window stars all night, a tree only while someone is home,
garden lights that go out early when everybody is in, Easter or Halloween decoration with its own season.

## Known limitations

No effects or scenes. No schedules or exceptions per single device. One subgroup
level. A device can only be in one active group. No holiday calendar (use *temporarily on/off*), no lux sensor,
no power measurement, no notifications of its own (use the *Problems* binary sensor).
Whatever is switched by hand while Home Assistant itself is not running cannot be told apart from a power cut; such a
device follows its schedule again after the start.

## Troubleshooting

- Panel → Search: select a device to see the decision chain (why it is on/off right now) and its last 7 days.
- Panel → History, filter *Only deviations and problems*: manual operation, offline devices, failed commands.
- Settings → Devices & services → Decor Scheduler → ⋮ → Download diagnostics (user ids and persons are redacted).
- Repairs: a missing device can be removed from its group or replaced (name, subgroup and position are kept).

## Removal

Settings → Devices & services → Decor Scheduler → ⋮ → Delete. **This deletes all groups, settings and the history**
of the integration (devices themselves stay untouched). Make a backup first if you may want them back. Then remove the
integration in HACS (or delete `custom_components/decor_scheduler`) and restart.

## Development

See [dev/README.md](dev/README.md) for the disposable test instance. Tests: `pytest` (Python 3.14, `pytest-homeassistant`),
`npm run check` in `frontend/`.

## License

MIT – see [LICENSE](LICENSE). Icon: Material Design Icons (`mdi:string-lights`), Apache License 2.0.
