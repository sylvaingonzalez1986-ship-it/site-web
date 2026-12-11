import { getKqTerralbaEffect } from "./kq-terralba-effects";
// Visible game timings only. Diagnosis matches, protections and strengths are
// deliberately not part of this table.
const delayByAction: Record<string, 1 | 2> = {
  "CARE-ESSAI-LARVES": 2, "CARE-STRATIOLAELAPS": 2,
  "CARE-IRON": 1, "nutrition-supplement": 1, "CARE-VERMICOMPOST": 2, "CARE-TERRALBA-LC1": 2, "CARE-ORGANIC-FEED": 1,
  "CARE-PERLITE": 1, "CARE-COMPOST-TEA": 2, "CARE-SEAWEED": 1, "CARE-SHADE": 1,
  "CARE-APHIDIUS": 2, "CARE-PHYTOSEIULUS": 2, "CARE-SWIRSKII": 2, "CARE-ORIUS": 2,
  "CARE-CHRYSOPERLA": 2, "CARE-COCCINELLA": 1, "CARE-BLUE-TRAPS": 1,
  water: 1, maintain: 1, prune: 1, defoliate: 1, rinse: 1, airflow: 1,
};
export function getKqLivingInterventionDelay(action: string): 1 | 2 | undefined {
  return getKqTerralbaEffect(action)?.delay ?? (Object.hasOwn(delayByAction, action) ? delayByAction[action] : undefined);
}
