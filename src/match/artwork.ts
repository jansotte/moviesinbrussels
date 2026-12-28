import sharp from "sharp";

const hex = (rgb: number[]) => `#${rgb.map((v) => Math.round(Math.min(v, 255)).toString(16).padStart(2, "0")).join("")}`;
const brightness = ([r, g, b]: number[]) => (0.3 * r + 0.59 * g + 0.11 * b) / 255;

/** The poster's most striking colour, as "#rrggbb", never close to black or white. */
export async function posterColour(image: Buffer): Promise<string> {
  const data = await sharp(image).resize(60, 90, { fit: "fill" }).removeAlpha().toColourspace("srgb").raw().toBuffer();
  const bins = new Map<number, { n: number; rgb: number[] }>();
  for (let i = 0; i < data.length; i += 3) {
    const rgb = [data[i], data[i + 1], data[i + 2]];
    const key = rgb.reduce((k, v) => k * 8 + (v >> 5), 0);
    const bin = bins.get(key) ?? { n: 0, rgb: [0, 0, 0] };
    bins.set(key, { n: bin.n + 1, rgb: bin.rgb.map((v, j) => v + rgb[j]) });
  }
  const colours = [...bins.values()].map(({ n, rgb }) => {
    const mean = rgb.map((v) => v / n);
    const vivid = (Math.max(...mean) - Math.min(...mean)) / 255;
    // A vivid colour wins over a larger dull area, but not when it is only a few pixels.
    return { mean, score: Math.sqrt(n) * (0.04 + vivid) };
  });
  const { mean } = colours.reduce((a, b) => (b.score > a.score ? b : a));
  const light = brightness(mean);
  if (light < 0.2) return hex(mean.map((v) => v + (0.2 - light) * 255));
  if (light > 0.85) return hex(mean.map((v) => v * (0.85 / light)));
  return hex(mean);
}

/** Whether a title drawn in a single colour stays readable: neither too thin nor a solid badge. */
export async function isReadable(image: Buffer): Promise<boolean> {
  const data = await sharp(image).trim({ background: "#00000000", threshold: 1 }).ensureAlpha().toColourspace("srgb").raw().toBuffer();
  const tones: number[] = [];
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] > 200) tones.push(brightness([data[i], data[i + 1], data[i + 2]]));
  const solid = tones.length / (data.length / 4);
  const mean = tones.reduce((a, b) => a + b, 0) / tones.length;
  const contrast = Math.sqrt(tones.reduce((sum, v) => sum + (v - mean) ** 2, 0) / tones.length);
  return solid > 0.08 && (solid < 0.5 || contrast < 0.15);
}
