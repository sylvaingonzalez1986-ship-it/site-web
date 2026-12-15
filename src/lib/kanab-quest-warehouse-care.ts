export const KQ_WAREHOUSE_CARE_ACCOUNT_HEADER = "X-Kq-Warehouse-Care-Account";
export const KQ_WAREHOUSE_CARE_SETPOINT = { min: 55, max: 90, initial: 75 } as const;
export const KQ_WAREHOUSE_MANUAL_DOSE_LIMIT = 3;
export const KQ_MANUAL_WATER_PLAN = { maxVisits: 7, maxIntervalDays: 3, minutesPerVisit: 30 } as const;

export type KqWarehouseCareKind = "water" | "nutrition";
export type KqWarehouseNutritionCode = "WAREHOUSE-NUTRITION-BASE" | "WAREHOUSE-NUTRITION-SUPPLEMENT";
export type KqWarehouseCareMissionStatus = "queued" | "travel" | "working" | "completed" | "blocked" | "cancelled";
export type KqWarehouseCareNeed = {
  zoneId: string;
  runId: string;
  waterPercent: number;
  activeAreaM2?: number; // Server care area; absent on legacy snapshots.
  targetPercent: number;
  status: "good" | "watch" | "care" | "excess";
  stageIndex?: number;
  nutritionStatus?: "due" | "recent" | "unavailable";
  pending: "queued" | "travel" | "working" | "scheduled" | null;
  nutritionAvailable: number;
};

export type KqWarehouseCareMission = {
  id: string;
  orderId: string;
  zoneId: string;
  runId: string;
  kind: KqWarehouseCareKind;
  actorId?: string;
  plannedAt?: string | null;
  status: KqWarehouseCareMissionStatus;
  reason: string | null;
  startsAt: string | null;
  worksAt: string | null;
  endsAt: string | null;
};

export type KqWarehouseCareProgram = {
  stationId: string;
  zoneId: string;
  status: "scheduled" | "blocked";
  reason: string | null;
};

export type KqWarehouseCareQuote = {
  kind: KqWarehouseCareKind;
  quoteKey: string;
  durationSeconds: number;
  workHours: number;
  inputDoses: number;
  preparedInputDoses?: number;
  targets: { zoneId: string; accepted: boolean; reason: string | null; waterLitres: number; inputDoses: number; maxInputDoses?: number }[];
};

export type KqWarehouseIrrigationNetwork = {
  cashCents: number | null;
  lineUnitsOwned: number;
  lineUnitsAvailable: number;
  linePriceCents: number;
  spareInjectors: number;
  nutritionDosesAvailable: number;
  nutritionStock: Record<KqWarehouseNutritionCode, number>;
  nutritionReserved: Record<KqWarehouseNutritionCode, number>;
  stations: {
    stationId: string;
    capacityLitres: number;
    /** Central motor on-time in normalized game-clock seconds, when instrumented. */
    runtimeSeconds?: number | null;
    remainingLitres: number;
    recipe: KqWarehouseCareKind | null;
    productCode: KqWarehouseNutritionCode | null;
    inputDoses: number;
    injectorInstalled: boolean;
    preparationWorkHours: number;
    status: "empty" | "ready" | "cleaning" | "unpowered" | "broken";
    x: number;
    y: number;
    nextAt: string | null;
  }[];
  zones: {
    zoneId: string;
    stationId: string | null;
    route: { x: number; y: number }[] | null;
    lineUnits: number;
    requiredLineUnits: number;
    status: "manual" | "incomplete" | "laid" | "connected" | "invalid";
    nextAt: string | null;
    programEnabled: boolean;
    powerBlocked?: boolean;
    programKind: KqWarehouseCareKind | null;
    reason: string | null;
    lastNutritionAt: string | null;
    lastNutritionProduct: KqWarehouseNutritionCode | null;
  }[];
  cycles: {
    id: string;
    stationId: string;
    zoneId: string;
    startsAt: string;
    endsAt: string;
    kind?: KqWarehouseCareKind; // Absent on legacy snapshots.
    status: "queued" | "running" | "completed" | "blocked";
    reason: string | null;
  }[];
  history: {
    id: string;
    at: string;
    stationId: string | null;
    zoneId: string | null;
    kind: "prepared" | "distributed" | "discarded" | "blocked" | "migrated";
    waterLitres: number;
    inputDoses: number;
    reason: string | null;
  }[];
};

export type KqWarehouseCareSnapshot = {
  serverNow: string;
  operators?: { actorId: string; name: string }[];
  needs: KqWarehouseCareNeed[];
  missions: KqWarehouseCareMission[];
  programs: KqWarehouseCareProgram[];
  network: KqWarehouseIrrigationNetwork;
  quote?: KqWarehouseCareQuote;
};

export type KqWarehouseCareCommand =
  | { action: "schedule-water"; zoneId: string; actorId: string; intervalDays: number; count: number; requestKey: string; replacesOrderId?: string }
  | { action: "cancel-water-plan"; zoneId: string; orderId: string; requestKey: string }
  | { action: "quote"; kind: KqWarehouseCareKind; zoneIds: readonly string[]; productCode?: KqWarehouseNutritionCode; actorId?: string; inputDoses?: number; stationId?: string }
  | { action: "enqueue"; kind: KqWarehouseCareKind; zoneIds: readonly string[]; productCode?: KqWarehouseNutritionCode; actorId?: string; inputDoses?: number; stationId?: string; expectedQuoteKey: string; requestKey: string }
  | { action: "cancel"; missionId: string; requestKey: string }
  | { action: "reorder"; missionId: string; direction: "up" | "down"; requestKey: string }
  | { action: "setpoint"; zoneId: string; targetPercent: number; requestKey: string }
  | { action: "station"; stationId: string; zoneId: string; enabled: boolean; requestKey: string }
  | { action: "buy-lines"; quantity: number; expectedCents: number; expectedLineUnitsOwned: number; requestKey: string }
  | { action: "lay-lines" | "release-lines" | "connect" | "disconnect"; stationId: string; zoneId: string; requestKey: string }
  | { action: "fill"; stationId: string; kind: KqWarehouseCareKind; zoneIds: readonly string[]; productCode?: KqWarehouseNutritionCode; requestKey: string }
  | { action: "flush"; stationId: string; requestKey: string }
  | { action: "cycle"; stationId: string; zoneIds: readonly string[]; requestKey: string }
  | { action: "program"; stationId: string; zoneId: string; enabled: boolean; kind?: KqWarehouseCareKind; requestKey: string };
