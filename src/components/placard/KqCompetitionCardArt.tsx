import { KQ_COMPETITION_CARD_CATALOG } from "@/lib/kq-competition-cards";

// Compact relief-print illustrations. No external resources or element IDs.
const motifs = {
  substrate: "M20 33h35l-5 17H25z M37 33V14m0 12c-8 0-13-5-14-12 9 0 14 4 14 10m0-4c0-6 6-10 14-10-1 7-5 11-14 11",
  pbi: "M37 20v28m-8-29-6-5m22 5 6-5M29 26l-8-3m8 10-10 1m11 5-7 6m22-19 8-3m-8 10 10 1m-11 5 7 6M28 34a9 13 0 1 1 18 0 9 13 0 1 1-18 0",
  equipment: "M26 44 43 27m-20 13a5 5 0 1 0 7 7l16-16c8 2 14-5 12-12l-6 6-6-1-1-6 6-6c-8-1-14 6-11 13z",
  "know-how": "M22 39V30a3 3 0 0 1 6 0v-8a3 3 0 0 1 6 0v5-12a3 3 0 0 1 6 0v11-7a3 3 0 0 1 6 0v11-3a3 3 0 0 1 6 0v10c0 5-3 8-6 12H31z",
  luck: "M19 24 31 16 46 21v19l-12 8-15-6z M19 24l15 5 12-8m-12 8v19 M48 22l6-5 9 5v15l-9 5-5-2m5-13 9-5m-9 5v15 M24 31h1m4 8h1m9-7h1m-1 6h1m11-6h1",
} as const;
const topic = {
  water: "M38 12c-4 9-14 20-14 27a14 14 0 0 0 28 0c0-7-10-18-14-27z M30 38c0 5 3 8 7 9",
  climate: "M38 30c-16-3-18-18-7-17 8 0 8 9 7 17m0 0c5-15 20-14 17-4-2 7-10 8-17 4m0 0c10 12 4 25-4 20-7-4-3-13 4-20m0 0c-14 8-25 0-19-7 5-6 13-1 19 7z",
  inspect: "M42 35l12 12m-9-15 12 12a3 3 0 0 1-4 4L41 36m6-11a12 12 0 1 1-24 0 12 12 0 0 1 24 0z m-19 3a7 7 0 0 1 7-10",
  drying: "M18 19h40m-33 0v9m26-9v9m-29 1h32l-4 14H26z m3 5h20m-17-4 2 10m7-10v10m8-10-2 10",
};

export function KqCompetitionCardArt({ code }: { code: string }) {
  const card = KQ_COMPETITION_CARD_CATALOG.find(item => item.code === code);
  const number = Number(code.slice(-3)) || 0;
  let icon: string = card ? motifs[card.category] : motifs.luck;
  if ([5, 15, 17, 26].includes(number)) icon = topic.water;
  else if ([3, 21, 23].includes(number)) icon = topic.climate;
  else if ([4, 12, 38].includes(number)) icon = topic.inspect;
  else if (card?.stages.length === 1 && card.stages[0] === "Séchage & affinage") icon = topic.drying;
  const shade = card?.rarity === "epic" ? "#bfa46c" : card?.rarity === "rare" ? "#87aeb2" : "#acc19f";
  return (
    <svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 76 60"
      width="76" height="60" style={{ display: "block", maxWidth: "100%", height: "auto" }}>
      <path d="M7 1h62l6 6v46l-6 6H7l-6-6V7z" fill="#efe4bf" stroke="#203736" strokeWidth="2" />
      <path d="M9 5h58l4 4v42l-4 4H9l-4-4V9z" fill={shade} stroke="#715e3e" />
      <path d="M8 45q30-11 60 0v7H8zm0-27q30-12 60 0V8H8z" fill="#f3e7c9" opacity=".8" />
      <g stroke="#203736" opacity=".35" strokeWidth=".7">
        {Array.from({ length: 10 }, (_, i) => <path key={i} d={`M${8+i*6} 51l4-4 M${8+i*6} 11l4-3`} />)}
      </g>
      <path d={icon} fill="none" stroke="#f3e7c9" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d={icon} fill="none" stroke="#203736" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 30l3-3 3 3-3 3zm50 0 3-3 3 3-3 3z" fill="#715e3e" />
    </svg>
  );
}
