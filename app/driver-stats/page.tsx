import { AnalyticsPage } from "@/components/dashboard/analytics-page";
import { DriverStatsExplorer } from "@/components/dashboard/driver-stats-explorer";
import {
  getAnalyticsRaceResults,
  getDriverAnalytics,
} from "@/lib/analytics-data";
import { combineSeasonLoads } from "@/lib/season-data";
import { resolveSeason, type SeasonSearchParams } from "@/lib/season-page";

export const dynamic = "force-dynamic";

export default async function DriverStatsPage({
  searchParams,
}: {
  searchParams: SeasonSearchParams;
}) {
  const params = await searchParams;
  const season = await resolveSeason(Promise.resolve(params));
  const selectedDriverId =
    typeof params.driver === "string" ? params.driver : params.driver?.[0];
  const [drivers, raceResults, previousResults] = await Promise.all([
    getDriverAnalytics(season),
    getAnalyticsRaceResults(season),
    Number(season) > 2023
      ? getAnalyticsRaceResults(String(Number(season) - 1))
      : Promise.resolve({ status: "empty" as const, rows: [] }),
  ]);
  const data = combineSeasonLoads(drivers, raceResults);
  return (
    <AnalyticsPage
      data={data}
      emptyMessage="Driver season statistics will appear after race data is synced."
      season={season}
      subtitle="Wins, podiums, poles, reliability, and points trajectory."
      title="Driver Stats"
    >
      <DriverStatsExplorer
        drivers={drivers.rows}
        initialDriverId={selectedDriverId ?? null}
        previousResults={previousResults.rows}
        raceResults={raceResults.rows}
        season={season}
      />
    </AnalyticsPage>
  );
}
