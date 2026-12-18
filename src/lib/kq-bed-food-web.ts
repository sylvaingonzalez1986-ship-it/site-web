/** C units per square metre. Inputs include the opening balance. Grazing,
 * deaths and droppings are cumulative transfers, never additional pools.
 * accessP is the current run's earned access ceiling, not delivered P. */
export type KqBedFoodWeb = {
  version: 1;
  inputs: number;
  organic: number;
  soil: number;
  fungi: [number, number, number];
  dormant: number;
  fauna: number;
  residues: number;
  respired: number;
  host: number;
  symbiosis: number;
  exports: number;
  accessP: number;
  grazed: number;
  deaths: number;
  droppings: number;
};

export function isKqBedFoodWeb(value: unknown): value is KqBedFoodWeb {
  if (!value || typeof value !== "object") return false;
  const web = value as KqBedFoodWeb;
  if (web.version !== 1 || !Array.isArray(web.fungi) || web.fungi.length !== 3) return false;
  const pools = [web.organic, web.soil, ...web.fungi, web.dormant, web.fauna,
    web.residues, web.respired, web.host, web.symbiosis, web.exports];
  return [...pools, web.inputs, web.accessP, web.grazed, web.deaths, web.droppings]
    .every(n => Number.isSafeInteger(n) && n >= 0)
    && pools.reduce((sum, n) => sum + n, 0) === web.inputs;
}
