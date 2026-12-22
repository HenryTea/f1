import { AnalyticsPage } from "@/components/dashboard/analytics-page";
import { HeadToHeadExplorer } from "@/components/dashboard/head-to-head-explorer";
import {
  getAnalyticsRaceResults,
  getDriverAnalytics,
} from "@/lib/analytics-data";
import { combineSeasonLoads } from "@/lib/season-data";
import { resolveSeason, type SeasonSearchParams } from "@/lib/season-page";

export const dynamic = "force-dynamic";

export default async function HeadToHeadPage({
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
      emptyMessage="Head-to-head comparisons need synced driver standings and race results."
      season={season}
      subtitle="Compare qualifying, race finishes, points, and podiums."
      title="Head To Head"
    >
      <HeadToHeadExplorer
        drivers={drivers.rows}
        raceResults={raceResults.rows}
      />
    </AnalyticsPage>
  );
}
