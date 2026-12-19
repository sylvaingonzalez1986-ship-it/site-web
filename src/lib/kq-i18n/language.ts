export type KqLanguage = "fr" | "en";
export const KQ_LANGUAGE_KEY = "kanab-quest.language.v1";

export function preferredLanguage(saved: string | null, languages: readonly string[]): KqLanguage {
  if (saved === "fr" || saved === "en") return saved;
  for (const tag of languages) {
    const code = tag.toLowerCase().split(/[-_]/)[0];
    if (code === "fr" || code === "en") return code;
  }
  return "fr";
}

export type Messages = Readonly<Record<string, string>>;
export type Translate = (source: string) => string;

export const identity: Translate = source => source;
const token = /\{(\d+)\}/g;
const normalize = (text: string) => text.trim().replace(/\s+/gu, " ");
const upper = (text: string) => text.toLocaleUpperCase("en");
const leadingDigits = /^([+−-]?[\d\s.,%€×/]+)([^\s].*)$/u;
const trailingDigits = /^(.+?)((?:\s|[·:])+[+−-]?[\d\s.,%€×/]+)$/u;

// These labels were already formatted by the simulation in Paris time.
// Translate the printed date without parsing or converting the instant.
const months: Record<string, string> = {
  janvier: "January", février: "February", mars: "March", avril: "April", mai: "May", juin: "June",
  juillet: "July", août: "August", septembre: "September", octobre: "October", novembre: "November", décembre: "December",
  "janv.": "Jan", "févr.": "Feb", "avr.": "Apr", "juil.": "Jul", "sept.": "Sep", "oct.": "Oct", "nov.": "Nov", "déc.": "Dec",
};
const weekdays: Record<string, string> = {
  lundi: "Monday", mardi: "Tuesday", mercredi: "Wednesday", jeudi: "Thursday",
  vendredi: "Friday", samedi: "Saturday", dimanche: "Sunday",
};
const dateLabel = /^(\d{1,2}) ([a-zéû]+\.?)( \d{4})?(?: (?:à )?(\d{1,2}:\d{2}(?::\d{2})?))?$/u;
function englishDate(value: string): string | undefined {
  if (!/^\d/.test(value)) {
    const split = value.indexOf(" ");
    if (split < 4 || split > 8 || !/\d/.test(value[split + 1])) return;
    const weekday = value.slice(0, split).toLowerCase();
    if (!Object.hasOwn(weekdays, weekday)) return;
    const date = englishDate(value.slice(split + 1));
    return date && weekdays[weekday] + ", " + date;
  }
  const match = dateLabel.exec(value);
  if (!match || !Object.hasOwn(months, match[2])) return;
  const [, day, month, year, time] = match;
  return day + " " + months[month] + (year ?? "") + (time ? " at " + time : "");
}

type Pattern = { parts: string[]; order: number[]; out: string; weight: number; identity: boolean; names: string[] };

// The social scenarios arrive with their named fields already filled in.
// Keep the original name, even if it is also a French word in the catalogue.
const named = /\{\{(\w+)\}\}/g;
function field(name: string | undefined, value: string, lookup: Translate) {
  switch (name) {
    case "player": case "harvestGrams": return value;
    case "variety": return value === "ta variété" ? "your strain" : value;
    case "playerAtelier": case "playerQuartier": {
      const noun = name === "playerAtelier" ? "workshop" : "neighborhood";
      if (value.startsWith("ton ")) return "your " + noun;
      const owner = value.replace(/^(?:l’atelier|le quartier) (?:de |d’)/, "");
      return owner + "’s " + noun;
    }
    case "playerIntro": return value ? value.replace(/^Moi, c’est /, "I’m ") : "";
    default: return lookup(value);
  }
}

// Match fixed delimiters in order, never build executable code or a regular
// expression from an author string. Values stay data even if they contain $&.
function interpolate(pattern: Pattern, input: string, lookup: Translate) {
  const { parts, order, out } = pattern;
  if (!input.startsWith(parts[0]) || !input.endsWith(parts[parts.length - 1])) return;
  const values: string[] = [];
  let pos = parts[0].length;
  for (let i = 1; i < parts.length; i++) {
    const next = i === parts.length - 1 ? input.length - parts[i].length : input.indexOf(parts[i], pos);
    if (next < pos) return;
    const value = input.slice(pos, next);
    if (!pattern.identity && pattern.weight <= 5 && !/^[+−-]?[\d.,]/.test(input) && order.length > 1) return;
    const index = order[i - 1];
    if (values[index] !== undefined && values[index] !== value) return;
    values[index] = value;
    pos = next + parts[i].length;
  }
  return out.replace(token, (_, i: string) => pattern.identity ? values[Number(i)] : field(pattern.names[Number(i)], values[Number(i)] ?? "", lookup));
}

export function makeTranslator(...sources: Messages[]): Translate {
  const exact = new Map<string, string>();
  const patterns = new Map<string, Pattern[]>();
  const folded = new Map<string, string>();
  const cache = new Map<string, string>();
  for (const dict of sources) {
    for (const [source, target] of Object.entries(dict)) {
      if (!source || typeof target !== "string" || !target) continue;
      exact.set(normalize(source), target);
    }
  }
  for (const [keyText, translation] of exact) {
    const names: string[] = [];
    const source = keyText.replace(named, (_, id: string) => {
      if (!names.includes(id)) names.push(id);
      return "{" + names.indexOf(id) + "}";
    });
    const out = names.length ? translation.replace(named, (_, id: string) => "{" + names.indexOf(id) + "}") : translation;
    if (!/\{\d+\}/.test(source)) {
      if (source.length < 90) folded.set(source.toLowerCase(), out);
      continue;
    }
    const parts = source.split(/\{\d+\}/);
    const order = Array.from(source.matchAll(token), match => Number(match[1]));
    if (parts.slice(1, -1).includes("") || order.length > 10) continue;
    const weight = parts.join("").trim().length;
    if (weight < 2 || !/[\p{L}]/u.test(parts.join(""))) continue;
    const key = parts[0].split(" ")[0];
    const bucket = key && parts[0].includes(" ") ? key : "";
    const list = patterns.get(bucket) ?? [];
    const identity = !names.length && /(?:profil|avis|carnet|avatar|pseudo|joueur|adversaire|défier|surnom|message de|publié par)/iu.test(source);
    list.push({ parts, order, out, weight, identity, names });
    patterns.set(bucket, list);
  }
  for (const group of patterns.values()) group.sort((a, b) => b.weight - a.weight);
  function literal(s: string) {
    const found = exact.get(s) ?? englishDate(s);
    if (found) return found;
    if (s.length < 90) {
      const match = folded.get(s.toLowerCase());
      if (match) return s === upper(s) ? upper(match) : s[0] === s[0]?.toLowerCase() ? match[0].toLowerCase() + match.slice(1) : match;
    }
    return s;
  }

  function translate(s: string, depth: number): string {
    if (!s || depth > 3 || !/\p{L}/u.test(s)) return s;
    const direct = literal(s);
    if (direct !== s || exact.has(s)) return direct;
    if (s.length > 2600) return s;
    const first = s.split(" ", 1)[0];
    const parts = s.split(/( [·•|→] |\s+—\s+)/u);
    for (const bucket of [first, ""]) {
      for (const candidate of patterns.get(bucket) ?? []) {
        // A plural suffix in one label must not capture the next label.
        // Authored full messages (including names) still take precedence.
        if (parts.length > 1 && !candidate.identity && !candidate.names.length &&
          !candidate.parts.some(part => /[·•|→—]/.test(part))) continue;
        const rendered = interpolate(candidate, s, literal);
        if (rendered !== undefined) return rendered;
      }
    }
    if (parts.length > 1) {
      const result = parts.map((p, i) => i % 2 ? p : translate(p, depth + 1)).join("");
      if (result !== s) return result;
    }
    const numbered = leadingDigits.exec(s);
    if (numbered) return numbered[1] + translate(numbered[2], depth + 1);
    const total = trailingDigits.exec(s);
    if (total) return translate(total[1], depth + 1) + total[2];
    const suffix = s.match(/^(.*?)(\s*[:!?….,]+)$/u);
    if (suffix) return translate(suffix[1], depth + 1) + suffix[2].trim();
    return s;
  }
  return raw => {
    const trimmed = raw.trim();
    if (!trimmed) return raw;
    const key = normalize(trimmed);
    let result = cache.get(key);
    if (result === undefined) {
      result = translate(key, 0);
      if (cache.size >= 3000) cache.clear();
      cache.set(key, result);
    }
    return result === key ? raw : raw.replace(trimmed, () => result);
  };
}
