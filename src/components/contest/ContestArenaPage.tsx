import { isArenaPrelaunch, hasArenaBetaAccess } from "@/lib/arena-opening";
import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import { ContestHubClient } from "@/components/contest/ContestHubClient";
import { ContestArenaHub } from "@/components/contest/ContestArenaHub";
import { ContestTastingBook } from "@/components/contest/ContestTastingBook";
import { ContestSchemaUnavailable } from "@/components/contest/ContestSchemaUnavailable";
import {
  canCustomerAccessContestFeatureServer,
  isContestBetaAccessRestrictedServer,
  isContestFeatureEnabledServer,
} from "@/lib/contest-feature";
import { isCurrentRequestAdminAuthorized } from "@/lib/admin-guard";
import { isContestNotebookEnabledServer } from "@/lib/contest-notebook-access";
import {
  getContestFeed,
  getContestNotebookUnlocks,
  getContestProfile,
  getContestProfileBadges,
  getContestSeasons,
  getContestTesterProgress,
  getPublicContestEntries,
  isContestSchemaMissingError,
} from "@/lib/contest-backend";
import { getCurrentCustomerSessionByBackend } from "@/lib/customer-backend";
import { isKqGameOpen, isKqPlayerApiEnabled } from "@/lib/kanab-quest-player-access";
import { getContestBundleRewards } from "@/lib/supabase/contest-bundle-rewards-backend";
import { isSupabaseAuthCookieName } from "@/lib/supabase-auth-cookies";
import {
  CONTEST_ENTRY_CATEGORIES,
  CONTEST_ENTRY_TRACKS,
  type ContestEntryCategory,
  type ContestEntryTrack,
} from "@/types/contest";
import {
  sanitizePublicContestBadge,
  sanitizePublicContestNotebookUnlock,
  sanitizePublicContestProfile,
  sanitizePublicContestProgress,
  sanitizePublicContestRankingItem,
} from "@/lib/contest-public-api";
import type { PublicCustomer } from "@/types/customer";
import { isKqMaintenanceEnabled } from "@/lib/kq-maintenance";
import { isKqMaintenanceAdminIdentity } from "@/lib/kanab-quest-player-request-access";

export type ContestArenaPageProps = {
  searchParams: Promise<{ season?: string; category?: string; track?: string; vue?: string; mode?: string; ouverture?: string; entry?: string; edit?: string; view?: string; "premiere-culture"?: string }>;
  surface?: "arena" | "notebook" | "notebook-ranking";
};

type ContestArenaView = "jouer" | "carnet" | "classement";

function parseArenaView(value?: string): ContestArenaView {
  return value === "jouer" || value === "classement" ? value : "carnet";
}

type ContestCategoryCounts = Record<ContestEntryCategory, number>;

const EMPTY_CONTEST_CATEGORY_COUNTS: ContestCategoryCounts = {
  outdoor: 0,
  greenhouse: 0,
  indoor: 0,
};

function parseCategory(value?: string): ContestEntryCategory | undefined {
  if (!value) {
    return undefined;
  }

  return CONTEST_ENTRY_CATEGORIES.includes(value as ContestEntryCategory)
    ? (value as ContestEntryCategory)
    : undefined;
}

function parseTrack(value?: string): ContestEntryTrack {
  return CONTEST_ENTRY_TRACKS.includes(value as ContestEntryTrack)
    ? (value as ContestEntryTrack)
    : "regular";
}

function getContestCategoryCounts(entries: Array<{ category: ContestEntryCategory }>): ContestCategoryCounts {
  const counts: ContestCategoryCounts = { ...EMPTY_CONTEST_CATEGORY_COUNTS };

  for (const entry of entries) {
    counts[entry.category] += 1;
  }

  return counts;
}

function resolveActiveContestCategory(
  counts: ContestCategoryCounts,
  requestedCategory?: ContestEntryCategory,
): ContestEntryCategory {
  if (requestedCategory && counts[requestedCategory] > 0) {
    return requestedCategory;
  }

  return CONTEST_ENTRY_CATEGORIES.find((category) => counts[category] > 0) ?? requestedCategory ?? "outdoor";
}

async function getOptionalContestSession(): Promise<{
  customerId: string;
  customer: PublicCustomer;
} | null> {
  const cookieStore = await cookies();
  if (!cookieStore.getAll().some((cookie) => isSupabaseAuthCookieName(cookie.name))) {
    return null;
  }

  try {
    return await getCurrentCustomerSessionByBackend();
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message.includes("[supabase:auth.getUser]")) {
      return null;
    }
    throw error;
  }
}

export async function ContestArenaPage({ searchParams, surface = "arena" }: ContestArenaPageProps) {
  try {
    const params = await searchParams;
    const arenaView = surface === "arena" ? parseArenaView(params.vue) : "carnet";
    const notebookRequested = surface !== "arena" || params.vue === "carnet";
    const notebookOpen = isContestNotebookEnabledServer();
    const requestedCategory = parseCategory(params.category);
    const selectedTrack = parseTrack(params.track);
    const rankingTrack = CONTEST_ENTRY_TRACKS.includes(params.track as ContestEntryTrack)
      ? selectedTrack : undefined;
    const entryTrack = surface === "notebook" ? undefined
      : surface === "notebook-ranking" ? rankingTrack : selectedTrack;
    const [session, adminAuthorized] = await Promise.all([
      getOptionalContestSession(),
      isCurrentRequestAdminAuthorized(),
    ]);
    if (!notebookRequested && isArenaPrelaunch() && !hasArenaBetaAccess(session?.customer, adminAuthorized)) {
      const requested = params.mode ?? params.vue;
      const initialMode = requested === "carnet" || requested === "classement" ? requested : "jouer";
      return <ContestArenaHub activitiesLocked notebookOpen={notebookOpen} initialMode={initialMode} initialNotice={params.ouverture === "1" || !!params.vue} />;
    }
    const contestEnabled = isContestFeatureEnabledServer();
    const seasonPrizesOpen = (!isArenaPrelaunch() && isKqPlayerApiEnabled())
      || (contestEnabled && hasArenaBetaAccess(session?.customer));
    const gameOpen = isKqGameOpen() || seasonPrizesOpen;
    if (surface === "arena" && !params.vue && contestEnabled) {
      const maintenance = isKqMaintenanceEnabled();
      const requested = params.mode;
      const initialMode = requested === "carnet" || requested === "classement" ? requested : "jouer";
      return <ContestArenaHub key={session?.customerId ?? "guest"} notebookOpen={notebookOpen}
        gameOpen={maintenance ? isKqMaintenanceAdminIdentity(session) : gameOpen} guest={!session}
        maintenance={maintenance} publicBeta={!maintenance && isKqGameOpen()} initialMode={initialMode} />;
    }
    if (notebookRequested ? !notebookOpen : !canCustomerAccessContestFeatureServer(session?.customer ?? null, { adminAuthorized })) {
      if (notebookRequested) notFound();
      if (isContestFeatureEnabledServer() && isContestBetaAccessRestrictedServer() && !session && !adminAuthorized) {
        const basePath = surface === "arena"
          ? "/arene"
          : surface === "notebook"
            ? `/arene/carnet/${selectedTrack}`
            : "/arene/carnet/classement";
        const nextPath = `${basePath}${params.season || params.category || params.entry || params.edit || params.view || (surface === "arena" && params.vue) || selectedTrack !== "regular" ? `?${new URLSearchParams(
          Object.entries({
            season: params.season,
            category: params.category,
            entry: params.entry,
            edit: params.edit,
            view: params.view,
            vue: surface === "arena" ? params.vue : undefined,
            track: surface === "arena" && selectedTrack !== "regular" ? selectedTrack : undefined,
          }).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
        ).toString()}` : ""}`;
        redirect(`/compte/connexion?next=${encodeURIComponent(nextPath)}`);
      }
      notFound();
    }

    if (surface === "arena" && arenaView === "carnet") {
      const query = new URLSearchParams(Object.entries({
        season: params.season, category: params.category, entry: params.entry,
        edit: params.edit, view: params.view,
      }).filter((entry): entry is [string, string] => typeof entry[1] === "string"));
      redirect(`/arene/carnet/${selectedTrack}${query.size ? `?${query.toString()}` : ""}`);
    }
    if (surface === "arena" && arenaView === "jouer") {
      redirect("/arene/placard");
    }

    const entryPayload = arenaView === "carnet"
      ? await getPublicContestEntries({ seasonCode: params.season, track: entryTrack })
      : { entries: [], selectedSeason: null };
    const selectedSeasonCode = entryPayload.selectedSeason?.code ?? params.season;
    const categoryCounts = getContestCategoryCounts(surface === "notebook"
      ? entryPayload.entries.filter((entry) => entry.track === selectedTrack)
      : entryPayload.entries);
    const activeCategory = resolveActiveContestCategory(categoryCounts, requestedCategory);
    const visibleEntries = entryPayload.entries.filter((entry) => entry.category === activeCategory);
    const includeCommunityPanels = arenaView === "carnet" && (surface === "arena" || surface === "notebook-ranking");

    const [
      seasons,
      feedPayload,
      notebookUnlocks,
      viewerProfile,
      viewerBadges,
      viewerProgress,
      testerSeasonRankings,
      testerGlobalRankings,
      contestBundleOffer,
    ] = await Promise.all([
      includeCommunityPanels ? getContestSeasons() : Promise.resolve([]),
      includeCommunityPanels ? getContestFeed({
        seasonCode: selectedSeasonCode,
        category: activeCategory,
        track: entryTrack,
        limit: 18,
        viewerCustomerId: session?.customerId,
      }) : Promise.resolve({ items: [] }),
      arenaView === "carnet" ? getContestNotebookUnlocks({
        customerId: session?.customerId,
        customerEmail: session?.customer.email,
        seasonCode: selectedSeasonCode,
      }) : Promise.resolve([]),
      arenaView === "carnet" && session?.customerId ? getContestProfile(session.customerId) : null,
      arenaView === "carnet" && session?.customerId ? getContestProfileBadges(session.customerId, { syncRewards: false }) : [],
      session?.customerId
        ? getContestTesterProgress({ customerId: session.customerId, seasonCode: selectedSeasonCode })
        : null,
      Promise.resolve({ items: [] }),
      Promise.resolve({ items: [] }),
      surface === "notebook" && entryPayload.selectedSeason?.isActive && !entryPayload.selectedSeason.isArchived
        ? getContestBundleRewards(session?.customerId ?? null).then(({ available, startsAt, minGrams, buddiesPacks, bottePacks, flowers, progress }) => (
          { available, startsAt, minGrams, buddiesPacks, bottePacks, flowers, progress }
        )).catch((error: unknown) => {
          console.error("[contest:notebook] Bonus concours indisponible", error);
          return null;
        })
        : Promise.resolve(null),
    ]);

    if (surface === "notebook") {
      return <ContestTastingBook
        key={`${session?.customerId ?? "anonymous"}:${selectedSeasonCode ?? "active"}:${selectedTrack}:${params.entry ?? ""}`}
        entries={entryPayload.entries}
        unlocks={notebookUnlocks.map(sanitizePublicContestNotebookUnlock)}
        viewerProfile={viewerProfile ? sanitizePublicContestProfile(viewerProfile) : null}
        badges={viewerBadges.map(sanitizePublicContestBadge)}
        isAuthenticated={Boolean(session?.customerId)}
        seasonLabel={entryPayload.selectedSeason?.label ?? "Les dégustations de l’Arène"}
        initialTrack={selectedTrack}
        initialCategory={requestedCategory ?? "outdoor"}
        initialEntryId={params.entry}
        initialEditNotes={params.edit === "notes" || params.view === "notes"}
        draftOwnerId={session?.customerId ?? null}
        contestBundleOffer={contestBundleOffer}
      />;
    }

    return (
      <ContestHubClient
        draftOwnerId={session?.customerId ?? null}
        seasons={seasons}
        selectedSeasonCode={entryPayload.selectedSeason?.code}
        selectedTrack={selectedTrack}
        rankingTrack={rankingTrack}
        activeCategory={activeCategory}
        categoryCounts={categoryCounts}
        entries={visibleEntries}
        feed={feedPayload.items}
        notebookUnlocks={notebookUnlocks.map(sanitizePublicContestNotebookUnlock)}
        viewerProfile={viewerProfile ? sanitizePublicContestProfile(viewerProfile) : null}
        viewerBadges={viewerBadges.map(sanitizePublicContestBadge)}
        viewerProgress={viewerProgress ? sanitizePublicContestProgress(viewerProgress) : null}
        testerSeasonRankings={testerSeasonRankings.items.map(sanitizePublicContestRankingItem)}
        testerGlobalRankings={testerGlobalRankings.items.map(sanitizePublicContestRankingItem)}
        isAuthenticated={Boolean(session?.customerId)}
        isAdminAuthorized={adminAuthorized}
        isPlacardPlayerEnabled={gameOpen}
        seasonPrizesOpen={seasonPrizesOpen}
        initialView={arenaView}
        surface={surface}
      />
    );
  } catch (error) {
    if (isContestSchemaMissingError(error)) {
      return <ContestSchemaUnavailable />;
    }
    throw error;
  }
}
