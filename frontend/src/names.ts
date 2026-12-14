/** Deko-Namen zurücksetzen (Spezifikation 4.12): Umfang → Parameter für names/reset, für Vorschau und Ausführung gleich. */

export type NamesScope = { kind: "group" } | { kind: "main" } | { kind: "subgroup"; id: string } | { kind: "member"; id: string };

export interface NamesParams {
  group_id: string;
  only_main?: boolean;
  subgroup_id?: string;
  member_id?: string;
}

export function namesParams(groupId: string, scope: NamesScope): NamesParams {
  switch (scope.kind) {
    case "main":
      return { group_id: groupId, only_main: true };
    case "subgroup":
      return { group_id: groupId, subgroup_id: scope.id };
    case "member":
      return { group_id: groupId, member_id: scope.id };
    default:
      return { group_id: groupId };
  }
}

export const scopeKey = (s: NamesScope): string => (s.kind === "subgroup" || s.kind === "member" ? `${s.kind}:${s.id}` : s.kind);

export function parseScopeKey(key: string): NamesScope {
  const [kind, id] = key.split(":");
  if ((kind === "subgroup" || kind === "member") && id) return { kind, id };
  return kind === "main" ? { kind: "main" } : { kind: "group" };
}
