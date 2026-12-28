import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { isReadable, posterColour } from "../src/match/artwork";

const box = (width: number, height: number, background: string) => sharp({ create: { width, height, channels: 4, background } }).png().toBuffer();
const draw = async (background: string, ...boxes: [number, number, string][]) =>
  sharp(await box(100, 100, background))
    .composite(await Promise.all(boxes.map(async ([w, h, colour]) => ({ input: await box(w, h, colour), top: 0, left: 0 }))))
    .png()
    .toBuffer();

describe("poster colour", () => {
  it("prefers a vivid colour to a larger grey area", async () =>
    expect(await posterColour(await draw("#808080", [100, 30, "#d02010"]))).toMatch(/^#[cd]\w[12]\w[01]\w$/));
  it("avoids black and white", async () => {
    expect(await posterColour(await draw("#000000"))).toBe("#333333");
    expect(await posterColour(await draw("#ffffff"))).toBe("#d9d9d9");
    expect(await posterColour(await draw("#0000ff"))).toMatch(/^#[0-9a-f]{6}$/);
  });
});

describe("title artwork", () => {
  const clear = "#00000000";
  it("accepts letters, even thick ones", async () => {
    expect(await isReadable(await draw(clear, [100, 10, "#fff"], [10, 100, "#fff"]))).toBe(true);
    expect(await isReadable(await draw(clear, [100, 60, "#fff"], [1, 100, "#fff"]))).toBe(true);
  });
  it("refuses a badge and a hairline", async () => {
    expect(await isReadable(await draw("#ffffff", [100, 50, "#d00000"]))).toBe(false);
    expect(await isReadable(await draw(clear, [100, 1, "#fff"], [1, 100, "#fff"]))).toBe(false);
  });
});
