const sentences=new Intl.Segmenter('fr',{granularity:'sentence'});
const offstage = /\b(jurys?|jure(?:e|s|es)?|jury[- ]?notes?|deliberations?|panel de notation|note(?:s)? (?:du jeu|de la simulation|du concours)|classement(?:s)? (?:du jeu|interne))\b/;
export function isSocialGameMeta(text) {
  return typeof text==='string' && offstage.test(text.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase());
}
export function stayInWorld(text) {
  if (typeof text!=='string') return '';
  return [...sentences.segment(text)].map(part=>part.segment).filter(part=>!isSocialGameMeta(part)).join('').trim();
}
