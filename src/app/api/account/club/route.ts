import { NextResponse } from "next/server";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqPlayerIdentityEnabled } from "@/lib/kanab-quest-player-request-access";
import { createSupabaseServiceClient } from "@/lib/supabase/admin";
import { getChanvrierProfile } from "@/lib/supabase/arena-chanvrier-backend";
import { getKqPlayerOwnedBuddies } from "@/lib/supabase/kanab-quest-backend";
import { encodeKqSave, parseKqGameSave } from "@/lib/kanab-quest-persistence";
import { getKqPlantView, supportsKqPlantCare } from "@/lib/kq-plant-care";
import { kqBedLeafPattern } from "@/lib/kq-bed-leaf-pattern";
import { KQ_BUDDIES, KQ_STAGES } from "@/lib/kanab-quest-game";
import { getKqZoneIdentity } from "@/lib/kanab-quest-zone-identity";
import { ACHIEVEMENTS, type ChanvrierProgress } from "@/lib/chanvrier-progress";
import type { ClubGameSnapshot, ClubCulture } from "@/lib/account-club";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store, max-age=0", Vary: "Cookie" };
const empty: ClubGameSnapshot = { player: false, culture: null, album: null, title: null, badges: [], notes: null };
export async function GET(request?: Request) {
  try {
    const session = await getCurrentCustomerSessionByBackend("identity");
    if (!session) return NextResponse.json({ error: "Non autorisé." }, { status: 401, headers });
    const expectedOwner = request?.headers.get("X-LCB-Club-Owner");
    if (expectedOwner != null && expectedOwner !== session.customerId) return NextResponse.json({ error: "Le compte connecté a changé." }, {status:409, headers});
    if (!await isKqPlayerIdentityEnabled(session)) return NextResponse.json(empty, { headers });
    const owner = session.customerId;
    const profile = await getChanvrierProfile(owner);
    if (!profile) return NextResponse.json(empty, { headers });
    const db = createSupabaseServiceClient();
    // Never call a game snapshot that settles cycles, staff, incidents or inventory.
    // The preview uses exactly the persisted timestamp, not the current game time.
    const [run, owned, progress, notes] = await Promise.all([
      db.from("kq_runs").select("id,state,warehouse_zone_id,updated_at,campaign_id")
        .eq("user_id", owner).eq("status", "active").eq("beta_reset_archived", false)
        .order("updated_at", { ascending: false }).limit(1).maybeSingle(),
      getKqPlayerOwnedBuddies(owner),
      db.rpc("rpc_chanvrier_progress", { p_user_id: owner }),
      db.from("contest_reviews").select("id", { count: "exact", head: true }).eq("customer_id", owner),
    ]);
    if (run.error) throw run.error;
    let culture: ClubCulture | null = null;
    if (run.data) {
      const row = run.data;
      const state = parseKqGameSave(encodeKqSave(row.state));
      if (state && !state.cultureDead && !state.bedReleasedForDrying && state.phase !== "complete" && state.stageIndex < 5) {
        const zoneId = row.warehouse_zone_id as string | null;
        const cycle = state.cultureCycle;
        const time = Date.parse(row.updated_at);
        const drawing = !row.campaign_id && cycle && supportsKqPlantCare(state)
          && zoneId === state.warehouse?.zoneId && Number.isFinite(time)
          && time >= Date.parse(cycle.events[1]?.opensAt ?? "")
          ? { study: getKqPlantView(cycle, time, state.plantCare, state.powerOutage === true).study,
              pattern: kqBedLeafPattern(cycle, true) } : null;
        culture = { runId: row.id, zoneId, label: zoneId && state.warehouse?.version === 2 ? getKqZoneIdentity(state.warehouse.sourceState, zoneId)?.label ?? "Mon bac" : "Mon bac",
          variety: KQ_BUDDIES.find(b => b.code === state.varietyCode)?.name ?? "Culture", stage: KQ_STAGES[state.stageIndex], updatedAt: row.updated_at, drawing };
      }
    }
    const p = progress.error ? null : progress.data as ChanvrierProgress | null;
    const data: ClubGameSnapshot = { player: true, culture, profile, pinned: p?.showcase.badges ?? [],
      album: { count: owned.length, cards: owned.slice(0, 3).map(({ name, imageUrl }) => ({ name, imageUrl })) },
      title: ACHIEVEMENTS.find(a => a.code === p?.showcase.title)?.title ?? null,
      badges: (p?.badges ?? []).filter(b => b.awardedAt).map(({ id, label, awardedAt }) => ({ id, label, awardedAt })),
      notes: notes.error ? null : notes.count,
    };
    return NextResponse.json(data, { headers });
  } catch {
    return NextResponse.json({ error: "Aperçu du jeu momentanément indisponible." }, { status: 503, headers });
  }
}
