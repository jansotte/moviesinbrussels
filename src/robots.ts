export interface Robots {
  allows(path: string): boolean;
  crawlDelayMs: number;
}

const toRegExp = (pattern: string) =>
  new RegExp("^" + pattern.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\$(?!$)/g, "\\$"));

/** RFC 9309: the group naming our agent, else "*"; the longest matching rule wins, Allow on ties. */
export function parseRobots(body: string, userAgent: string): Robots {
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
  const ua = userAgent.toLowerCase();
  const named = groups.filter((g) => g.agents.some((a) => a !== "*" && a && ua.includes(a)));
  const active = named.length ? named : groups.filter((g) => g.agents.includes("*"));
  const rules = active.flatMap((g) => g.rules).map((r) => ({ ...r, regexp: toRegExp(r.pattern) }));
  return {
    crawlDelayMs: Math.max(0, ...active.map((g) => g.delay)) * 1000,
    allows(path) {
      const best = rules
        .filter((r) => r.regexp.test(path))
        .sort((a, b) => b.pattern.length - a.pattern.length || Number(b.allow) - Number(a.allow))[0];
      return best?.allow ?? true;
    },
  };
}
