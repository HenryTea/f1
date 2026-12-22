import { AnalyticsPage } from "@/components/dashboard/analytics-page";
import { ConsistencyExplorer } from "@/components/dashboard/consistency-explorer";
import {
  getAnalyticsRaceResults,
  getDriverAnalytics,
} from "@/lib/analytics-data";
import { combineSeasonLoads } from "@/lib/season-data";
import { resolveSeason, type SeasonSearchParams } from "@/lib/season-page";

export const dynamic = "force-dynamic";

export default async function ConsistencyPage({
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
      emptyMessage="Consistency metrics need synced driver standings and race results."
      season={season}
      subtitle="Finish spread, scoring streaks, and race completion rate."
      title="Consistency"
    >
      <ConsistencyExplorer
        drivers={drivers.rows}
        raceResults={raceResults.rows}
      />
    </AnalyticsPage>
  );
}
