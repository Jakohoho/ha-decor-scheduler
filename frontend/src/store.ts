/** Hält den Stand der Integration: ein Abo (`subscribe`), Deltas einarbeiten, nach Reconnect neu aufbauen. */
import { Api } from "./api";
import type { DecorState, Hass, StateEvent } from "./types";

export type Status = "loading" | "ready" | "error";

export function applyEvent(state: DecorState | null, ev: StateEvent): DecorState | null {
  if (ev.type === "snapshot") return ev.state;
  if (ev.type === "closed" || !state) return state;
  const { groups, removed_groups, ...rest } = ev;
  delete (rest as { type?: string }).type;
  const merged: DecorState = { ...state, ...(rest as Partial<DecorState>) };
  merged.groups = { ...state.groups, ...(groups ?? {}) };
  for (const gid of removed_groups ?? []) delete merged.groups[gid];
  return merged;
}

export class DecorStore {
  state: DecorState | null = null;
  status: Status = "loading";
  error = "";
  private unsub: (() => void) | null = null;
  private generation = 0;
  private listeners = new Set<() => void>();
  readonly api: Api;

  constructor(hass: Hass) {
    this.api = new Api(hass);
  }

  onChange(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  private emit(): void {
    for (const l of this.listeners) l();
  }

  setHass(hass: Hass): void {
    this.api.setHass(hass);
  }

  /** (Neu) verbinden: altes Abo beenden, Stand laden. */
  async connect(): Promise<void> {
    const gen = ++this.generation;
    this.disconnect(false);
    try {
      const unsub = await this.api.subscribe((ev) => {
        if (gen !== this.generation) return;
        if (ev.type === "closed") {
          void this.connect();
          return;
        }
        this.state = applyEvent(this.state, ev);
        this.status = "ready";
        this.emit();
      });
      if (gen !== this.generation) unsub();
      else this.unsub = unsub;
    } catch (err) {
      if (gen !== this.generation) return;
      this.status = "error";
      this.error = (err as Error).message;
      this.emit();
    }
  }

  disconnect(final = true): void {
    if (final) this.generation++;
    this.unsub?.();
    this.unsub = null;
  }
}
