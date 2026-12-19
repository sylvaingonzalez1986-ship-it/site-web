/** Version 1 appearance only. These texts never set the real variety, format or weight. */
export type KqShopLabel = {
  name: string;
  noBrand: boolean;
  variety: string | null;
  weight: string | null;
  lineFonts: [number, number];
  tone: number;
  mark: number;
  scene: number;
  cut: number;
  font: number;
  seals: { mark: number; x: number; y: number; r: number; size: number }[];
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  Boolean(value && typeof value === "object" && !Array.isArray(value));

function labelText(value: string, limit: number): string {
  return Array.from(value.normalize("NFC")
    .replace(/[<>\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069\ud800-\udfff]/gu, "").trim().replace(/\s+/gu, " "))
    .slice(0, limit).join("");
}

const index = (value: unknown, maximum: number, fallback = 0): number =>
  typeof value === "number" && Number.isInteger(value) && value >= 0 && value <= maximum ? value : fallback;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function normalizeKqShopLabel(input: unknown): KqShopLabel | null {
  if (!isObject(input) || typeof input.name !== "string") return null;
  const mark = index(input.mark, 11);
  const fonts = Array.isArray(input.lineFonts) ? input.lineFonts : [];
  const seals = (Array.isArray(input.seals)
    ? input.seals.slice(0, 3) : Number.isInteger(input.mark) ? [{ mark }] : []).filter(isObject).map(seal => {
    const size = clamp(index(seal.size, 42, 32), 22, 42);
    return {
      mark: index(seal.mark, 11),
      x: clamp(index(seal.x, 300, 63), 19 + size, 281 - size),
      y: clamp(index(seal.y, 150, 103), 20 + size, 139 - size),
      r: index(seal.r, 359), size,
    };
  });
  return {
    name: labelText(input.name, 24), noBrand: input.noBrand === true,
    variety: typeof input.variety === "string" ? labelText(input.variety, 24) : null,
    weight: typeof input.weight === "string" ? labelText(input.weight, 18) : null,
    lineFonts: [index(fonts[0], 2, 2), index(fonts[1], 2, 2)],
    tone: index(input.tone, 5), mark: seals[0]?.mark ?? mark,
    scene: index(input.scene, 5), cut: index(input.cut, 2), font: index(input.font, 2),
    seals,
  };
}
