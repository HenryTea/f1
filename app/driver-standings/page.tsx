import { AnalyticsPage } from "@/components/dashboard/analytics-page";
import { StandingsExplorer } from "@/components/dashboard/standings-explorer";
import { getStandingsAnalytics } from "@/lib/analytics/standings";
import { resolveSeason, type SeasonSearchParams } from "@/lib/season-page";

export const dynamic = "force-dynamic";

export default async function DriverStandingsPage({
  searchParams,
}: {
  searchParams: SeasonSearchParams;
}) {
  const season = await resolveSeason(searchParams);
  const data = await getStandingsAnalytics(season, "driver");
  const analytics = data.rows[0];
  return (
    <AnalyticsPage
      data={data}
      emptyMessage="Championship analytics will appear after a season sync."
      season={season}
      subtitle="The championship in motion: points, rank, performance, and weekend distribution."
      title="Driver Standings"
    >
      {analytics && <StandingsExplorer analytics={analytics} season={season} />}
    </AnalyticsPage>
  );
}
