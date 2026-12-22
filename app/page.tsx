import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { HomeDashboard } from "@/components/dashboard/home-dashboard";
import { resolveSeason, type SeasonSearchParams } from "@/lib/season-page";
import {
  getLatestSyncAgeSeconds,
  getConstructorStandingRows,
  getDriverStandingRows,
  getScheduleRows,
} from "@/lib/season-data";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: SeasonSearchParams;
}) {
  const selectedSeason = await resolveSeason(searchParams);
  const [schedule, drivers, constructors, lastSyncedAgeSeconds] = await Promise.all([
    getScheduleRows(selectedSeason),
    getDriverStandingRows(selectedSeason),
    getConstructorStandingRows(selectedSeason),
    getLatestSyncAgeSeconds(),
  ]);
  const loads = [schedule, drivers, constructors];
  const dataLabel = loads.some((load) => load.status === "unavailable")
    ? "Database unavailable"
    : loads.every((load) => load.status === "ready")
      ? "Synced data"
      : "Awaiting sync";

  return (
    <DashboardShell
      dataLabel={dataLabel}
      lastSyncedAgeSeconds={lastSyncedAgeSeconds}
      season={selectedSeason}
    >
      <HomeDashboard
        constructors={constructors}
        drivers={drivers}
        schedule={schedule}
        season={selectedSeason}
      />
    </DashboardShell>
  );
}
