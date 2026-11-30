export const KQ_WAREHOUSE_CARE_ACCOUNT_HEADER = "X-Kq-Warehouse-Care-Account";
export const KQ_WAREHOUSE_CARE_SETPOINT = { min: 55, max: 90, initial: 75 } as const;

export type KqWarehouseCareKind = "water" | "nutrition";
export type KqWarehouseCareMissionStatus = "queued" | "travel" | "working" | "completed" | "blocked" | "cancelled";
export type KqWarehouseCareNeed = {
  zoneId: string;
  runId: string;
  waterPercent: number;
  targetPercent: number;
  status: "good" | "watch" | "care";
  pending: "queued" | "travel" | "working" | "scheduled" | null;
  nutritionAvailable: number;
};

export type KqWarehouseCareMission = {
  id: string;
  orderId: string;
  zoneId: string;
  runId: string;
  kind: KqWarehouseCareKind;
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
  targets: { zoneId: string; accepted: boolean; reason: string | null; waterLitres: number; inputDoses: number }[];
};

export type KqWarehouseCareSnapshot = {
  serverNow: string;
  needs: KqWarehouseCareNeed[];
  missions: KqWarehouseCareMission[];
  programs: KqWarehouseCareProgram[];
  quote?: KqWarehouseCareQuote;
};

export type KqWarehouseCareCommand =
  | { action: "quote"; kind: KqWarehouseCareKind; zoneIds: string[] }
  | { action: "enqueue"; kind: KqWarehouseCareKind; zoneIds: string[]; expectedQuoteKey: string; requestKey: string }
  | { action: "cancel"; missionId: string; requestKey: string }
  | { action: "reorder"; missionId: string; direction: "up" | "down"; requestKey: string }
  | { action: "setpoint"; zoneId: string; targetPercent: number; requestKey: string }
  | { action: "station"; stationId: string; zoneId: string; enabled: boolean; requestKey: string };
