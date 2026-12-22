import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { ScheduleExplorer } from "@/components/dashboard/schedule-explorer";
import {
  getLatestSyncAgeSeconds,
  getRaceSessionRows,
  getScheduleRows,
} from "@/lib/season-data";
import { resolveSeason, type SeasonSearchParams } from "@/lib/season-page";

export const dynamic = "force-dynamic";

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: SeasonSearchParams;
}) {
  const season = await resolveSeason(searchParams);
  const [raceLoad, sessionLoad, lastSyncedAgeSeconds] = await Promise.all([
    getScheduleRows(season),
    getRaceSessionRows(season),
    getLatestSyncAgeSeconds(),
  ]);
  const dataLabel =
    raceLoad.status === "unavailable"
      ? "Database unavailable"
      : raceLoad.status === "ready"
        ? "Synced data"
        : "Awaiting sync";

  return (
    <DashboardShell
      dataLabel={dataLabel}
      fullBleed
      lastSyncedAgeSeconds={lastSyncedAgeSeconds}
      pageTitle="Schedule Explorer"
      season={season}
    >
      <ScheduleExplorer
        initialNow={Date.now()}
        key={season}
        raceLoad={raceLoad}
        sessions={sessionLoad.rows}
        season={season}
      />
    </DashboardShell>
  );
}
