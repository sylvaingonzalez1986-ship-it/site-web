"use client";

import { createContext } from "react";
import type { VillageCalendar } from "./village-calendar";

/** The same saved-game phase governs the village and its open service counters. */
export const VillageNightContext = createContext(false);
export const VillageOutdoorContext = createContext<VillageCalendar | null>(null);
