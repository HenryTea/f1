import { AnalyticsPage } from "@/components/dashboard/analytics-page";
import { DriversGrid } from "@/components/dashboard/drivers-grid";
import {
  getAnalyticsRaceResults,
  getDriverAnalytics,
} from "@/lib/analytics-data";
import { computeDriverProfileScores } from "@/lib/analytics/driver-profile";
import { resolveSeason, type SeasonSearchParams } from "@/lib/season-page";

export const dynamic = "force-dynamic";

export default async function DriversPage({
  searchParams,
}: {
  searchParams: SeasonSearchParams;
}) {
  const season = await resolveSeason(searchParams);
  const [data, raceResults] = await Promise.all([
    getDriverAnalytics(season),
    getAnalyticsRaceResults(season),
  ]);
  const scores = computeDriverProfileScores(data.rows, raceResults.rows);
  return (
    <AnalyticsPage
      data={data}
      emptyMessage="Driver profiles and championship points are not available yet."
      season={season}
      subtitle="The current grid, team affiliations, and championship form."
      title="Drivers"
    >
      <DriversGrid drivers={data.rows} scores={scores} season={season} />
    </AnalyticsPage>
  );
}
