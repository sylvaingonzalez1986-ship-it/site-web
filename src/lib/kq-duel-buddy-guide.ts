// Read-only presentation of the current Arena signature. The engine is the
// authority; no eligibility, selection or inventory is changed here.
import engine from "./kq-v8/moteur.mjs";
import profiles from "./kq-v8/profils.json";

export function duelBuddieGuide(code: string): { name: string; detail: string } | null {
  const profile = profiles.find(item => item.buddieCode === code);
  if (!profile) return null;
  const skill = engine.skill[engine.signature(profile.id)];
  return skill && typeof skill[0] === "string" && typeof skill[2] === "string" ? { name: skill[0], detail: skill[2] } : null;
}
