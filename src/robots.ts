export interface Robots {
  allows(path: string): boolean;
  crawlDelayMs: number;
}

/** "*" stands for anything, a final "$" for the end. Not a regular expression: many "*" could freeze one. */
function matches(pattern: string, path: string): boolean {
  const anchored = pattern.endsWith("$");
  const [start, ...parts] = (anchored ? pattern.slice(0, -1) : pattern).split("*");
  if (!path.startsWith(start)) return false;
  let at = start.length;
  if (parts.length === 0) return !anchored || at === path.length;
  const end = anchored ? parts.pop()! : "";
  for (const part of parts) {
    const found = path.indexOf(part, at);
    if (found < 0) return false;
    at = found + part.length;
  }
  return path.length - at >= end.length && path.endsWith(end);
}

/** RFC 9309: the group naming our agent, else "*"; the longest matching rule wins, Allow on ties. */
export function parseRobots(body: string, product: string): Robots {
  const groups: { agents: string[]; rules: { allow: boolean; pattern: string }[]; delay: number }[] = [];
  let open = false;
  for (const line of body.split(/\r?\n/)) {
    const m = /^\s*([a-z-]+)\s*:\s*(.*?)\s*(?:#.*)?$/i.exec(line);
    if (!m) continue;
    const [field, value] = [m[1].toLowerCase(), m[2]];
    if (field === "user-agent") {
      if (!open) groups.push({ agents: [], rules: [], delay: 0 });
      groups.at(-1)!.agents.push(value.toLowerCase());
      open = true;
    } else if (groups.length > 0) {
      const group = groups.at(-1)!;
      if (field === "allow" || field === "disallow") {
        if (value) group.rules.push({ allow: field === "allow", pattern: value });
        open = false;
      } else if (field === "crawl-delay") {
        group.delay = Number(value) || 0;
        open = false;
      }
    }
  }
  const named = groups.filter((g) => g.agents.includes(product));
  const active = named.length ? named : groups.filter((g) => g.agents.includes("*"));
  const rules = active.flatMap((g) => g.rules);
  return {
    crawlDelayMs: Math.max(0, ...active.map((g) => g.delay)) * 1000,
    allows(path) {
      const best = rules
        .filter((r) => matches(r.pattern, path))
        .sort((a, b) => b.pattern.length - a.pattern.length || Number(b.allow) - Number(a.allow))[0];
      return best?.allow ?? true;
    },
  };
}
