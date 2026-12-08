const numberLabel = new Intl.NumberFormat("fr-FR");
const burnTitle = /^Burn\b(?:\s+(\w+))?(?:\s+x(\d+))?$/i;
const rarities: Record<string, string> = {
  common: "communes",
  silver: "argent",
  gold: "or",
  rare: "rares",
  epic: "épiques",
  legendary: "légendaires",
};

type RewardLabelInput = {
  title: string;
  discountPercent?: number;
  giftWeightGrams?: number;
  giftLabel?: string;
};

function positive(value: number | undefined): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function formatCartRewardBenefit(input: RewardLabelInput): string {
  if (positive(input.discountPercent)) return `${numberLabel.format(input.discountPercent)} % de réduction`;
  if (positive(input.giftWeightGrams)) return `${numberLabel.format(input.giftWeightGrams)} g offerts`;
  const label = input.giftLabel?.trim();
  if (label && !burnTitle.test(label)) return label;
  const title = input.title.trim();
  return title && !burnTitle.test(title) ? title : "Cadeau offert";
}

export function formatCartRewardOption(input: RewardLabelInput): string {
  const benefit = formatCartRewardBenefit(input);
  const match = input.title.trim().match(burnTitle);
  if (!match) return benefit;
  const rarity = rarities[match[1]?.toLowerCase()];
  const source = match[2] && rarity
    ? `${match[2]} cartes ${rarity} recyclées`
    : "Cartes recyclées";
  return `${benefit} · ${source}`;
}
