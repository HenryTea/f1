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
  const season = await resolveSeason(searchParams);
  const [drivers, raceResults] = await Promise.all([
    getDriverAnalytics(season),
    getAnalyticsRaceResults(season),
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
        raceResults={raceResults.rows}
      />
    </AnalyticsPage>
  );
}
