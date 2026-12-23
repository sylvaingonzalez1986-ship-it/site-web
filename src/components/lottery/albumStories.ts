import { getKqBuddieVariety } from "@/lib/kanab-quest-buddie-varieties";
import type { LotteryCollectionCardSlot } from "@/types/lottery";

type Entry = Pick<LotteryCollectionCardSlot, "code" | "name">;

function words(text: string) {
  return text.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replace(/[^a-z0-9]+/g, " ").trim();
}

/** Resolve mentions against the active collection, without inferring family ties.
 * Match the longest names first so Super Lemon Haze CBD does not link to Lemon Haze CBD. */
export function albumStoryMentions<T extends Entry>(code: string, slots: readonly T[]): T[] {
  const variety = getKqBuddieVariety(code);
  if (!variety) return [];
  let text = ` ${words(variety.history)} / ${words(variety.lineage)} `;
  const names = slots.map(slot => ({ slot, name: words(slot.name) }))
    .filter(({ slot, name }) => name && getKqBuddieVariety(slot.code))
    .sort((a, b) => b.name.length - a.name.length);
  const mentioned = new Set<string>();
  for (const { slot, name } of names) {
    const phrase = ` ${name} `;
    if (!text.includes(phrase)) continue;
    text = text.replaceAll(phrase, " / ");
    if (slot.code !== code) mentioned.add(slot.code);
  }
  return slots.filter(slot => mentioned.has(slot.code));
}

export function albumStoryNeighbors<T extends Entry>(code: string, sequence: readonly T[]) {
  const stories = sequence.filter(slot => getKqBuddieVariety(slot.code));
  const index = stories.findIndex(slot => slot.code === code);
  if (index < 0 || stories.length < 2) return null;
  return { previous: stories.at(index - 1)!, next: stories[(index + 1) % stories.length] };
}
