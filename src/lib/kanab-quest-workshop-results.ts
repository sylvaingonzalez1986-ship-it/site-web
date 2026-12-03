import { getKqEquipmentAtLevel, KQ_EQUIPMENT_CATALOG } from "./kanab-quest-equipment";
import { KQ_MARKET_ROUTES } from "./kanab-quest-market";
import { getKqWorkshopMachineSpecification } from "./kanab-quest-workshop-machines";
import { isKqProcessingJob } from "./kanab-quest-processing-work";

export function getKqWorkshopProducts(code: string, level = 1) {
  const equipment = getKqEquipmentAtLevel(code, level);
  if (!equipment || !getKqWorkshopMachineSpecification(code, level)) return [];
  return KQ_MARKET_ROUTES.filter(route => (route.family === "hash" || route.family === "rosin")
    && route.requiredUnlocks.some(unlock => equipment.unlocks.includes(unlock))).map(route => {
    const partners = KQ_EQUIPMENT_CATALOG.filter(item => item.code !== code
      && getKqWorkshopMachineSpecification(item.code)
      && item.unlocks.some(unlock => route.requiredUnlocks.includes(unlock) && !equipment.unlocks.includes(unlock)));
    return {
      route: route.code, name: route.name, nominalOutput: route.extractionYieldPercent, jury: route.minimumJuryScore,
      level: route.minimumProcessingLevel ?? 1, partners: partners.map(item => item.name),
    };
  });
}

const record = (value: unknown) => value && typeof value === "object" ? value as Record<string, unknown> : null;

/** Completed jobs provide machine participation. Finished product mass comes only from the matching stock row. */
export function getKqWorkshopJobResults(payload: unknown, code: string) {
  const body = record(payload);
  if (!body || !Array.isArray(body.processingJobs) || !body.processingJobs.every(isKqProcessingJob) || !Array.isArray(body.stocks)) return null;
  const stocks: unknown[] = body.stocks;
  const byLot = body.processingJobs.filter(job => job.status === "completed" && job.plan.machines.some(machine => machine.code === code));
  return [...byLot].sort((a, b) => Date.parse(b.finalReadyAt ?? b.readyAt ?? b.startedAt ?? "1970-01-01")
    - Date.parse(a.finalReadyAt ?? a.readyAt ?? a.startedAt ?? "1970-01-01")).slice(0, 3).map(job => {
    const matches = stocks.map(record).filter(stock => stock?.flowerId === job.flowerId && stock.route === job.route);
    const stock = matches.length === 1 ? matches[0] : null;
    const units = stock?.initialUnits;
    const productGrams = typeof units === "number" && Number.isSafeInteger(units) && units >= 0 ? units / 10 : null;
    const name = KQ_MARKET_ROUTES.find(route => route.code === job.route)?.name ?? "Transformation";
    return {
      key: `${job.flowerId}/${job.route}`, name, inputGrams: job.inputGrams,
      productGrams, lotName: typeof stock?.name === "string" && stock.name.trim() ? stock.name : null,
    };
  });
}
