/** Kleiner ICU-Formatierer: `{name}`, `{n, plural, one {…} other {…}}`, `{x, select, a {…} other {…}}`, `#`. */

export type Params = Record<string, string | number>;
export type Transform = (literal: string) => string;

interface Node {
  kind: "text" | "arg" | "plural" | "select";
  text?: string;
  name?: string;
  options?: Map<string, Node[]>;
}

/** Index der passenden schließenden Klammer (nach `open`), oder -1. */
function matching(src: string, open: number): number {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === "{") depth++;
    else if (src[i] === "}" && --depth === 0) return i;
  }
  return -1;
}

export function parse(src: string): Node[] {
  const out: Node[] = [];
  let buf = "";
  let i = 0;
  while (i < src.length) {
    const ch = src[i];
    if (ch === "{") {
      const end = matching(src, i);
      if (end < 0) throw new Error(`unbalanced braces in "${src}"`);
      if (buf) out.push({ kind: "text", text: buf });
      buf = "";
      out.push(parseArg(src.slice(i + 1, end)));
      i = end + 1;
    } else {
      buf += ch;
      i++;
    }
  }
  if (buf) out.push({ kind: "text", text: buf });
  return out;
}

function parseArg(body: string): Node {
  const comma = body.indexOf(",");
  if (comma < 0) return { kind: "arg", name: body.trim() };
  const name = body.slice(0, comma).trim();
  const rest = body.slice(comma + 1);
  const comma2 = rest.indexOf(",");
  if (comma2 < 0) throw new Error(`bad argument "{${body}}"`);
  const type = rest.slice(0, comma2).trim();
  if (type !== "plural" && type !== "select") throw new Error(`unsupported type "${type}"`);
  const options = new Map<string, Node[]>();
  const spec = rest.slice(comma2 + 1);
  let i = 0;
  while (i < spec.length) {
    while (i < spec.length && /\s/.test(spec[i] ?? "")) i++;
    if (i >= spec.length) break;
    const brace = spec.indexOf("{", i);
    if (brace < 0) throw new Error(`bad options in "{${body}}"`);
    const key = spec.slice(i, brace).trim();
    const end = matching(spec, brace);
    if (end < 0) throw new Error(`unbalanced options in "{${body}}"`);
    options.set(key, parse(spec.slice(brace + 1, end)));
    i = end + 1;
  }
  if (!options.has("other")) throw new Error(`"other" missing in "{${body}}"`);
  return { kind: type, name, options };
}

/** Namen aller Platzhalter (für die Prüfung „Platzhalter identisch“). */
export function placeholders(src: string): string[] {
  const names = new Set<string>();
  const walk = (nodes: Node[]): void => {
    for (const n of nodes) {
      if (n.name) names.add(n.name);
      n.options?.forEach(walk);
    }
  };
  walk(parse(src));
  return [...names].sort();
}

export function format(src: string, params: Params, lang: string, transform: Transform = (s) => s): string {
  const render = (nodes: Node[], hash?: string): string =>
    nodes
      .map((n) => {
        if (n.kind === "text") return transform((n.text ?? "").replace(/#/g, hash === undefined ? "#" : "\uE000"))
          .replace(/\uE000/g, hash ?? "");
        const value = params[n.name ?? ""];
        if (n.kind === "arg") return value === undefined ? "" : String(value);
        const opts = n.options as Map<string, Node[]>;
        if (n.kind === "select") return render(opts.get(String(value)) ?? (opts.get("other") as Node[]), hash);
        const num = Number(value);
        const exact = opts.get(`=${num}`);
        if (exact) return render(exact, String(num));
        const category = new Intl.PluralRules(lang).select(num);
        return render(opts.get(category) ?? (opts.get("other") as Node[]), String(num));
      })
      .join("");
  return render(parse(src));
}
