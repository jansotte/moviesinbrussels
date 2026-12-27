import { expect, it } from "vitest";
import { cinemas } from "../src/cinemas";
import en from "../messages/en.json";
import fr from "../messages/fr.json";
import nl from "../messages/nl.json";

const keys = (o: object, prefix = ""): string[] =>
  Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${prefix}${k}.`) : [prefix + k]));

it("has every string in the three languages", () => {
  expect(keys(fr)).toEqual(keys(en));
  expect(keys(nl)).toEqual(keys(en));
  expect(JSON.stringify([en, fr, nl])).not.toContain('""');
});

it("explains every pass condition", () => {
  const used = cinemas.flatMap((c) => Object.values(c.passes).flatMap((p) => p.conditions));
  expect(Object.keys(en.passConditions).sort()).toEqual([...new Set(used)].sort());
});
