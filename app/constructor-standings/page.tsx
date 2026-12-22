import { AnalyticsPage } from "@/components/dashboard/analytics-page";
import { StandingsExplorer } from "@/components/dashboard/standings-explorer";
import { getStandingsAnalytics } from "@/lib/analytics/standings";
import { resolveSeason, type SeasonSearchParams } from "@/lib/season-page";

export const dynamic = "force-dynamic";

export default async function ConstructorStandingsPage({
  searchParams,
}: {
  searchParams: SeasonSearchParams;
}) {
  const season = await resolveSeason(searchParams);
  const data = await getStandingsAnalytics(season, "constructor");
  const analytics = data.rows[0];
  return (
    <AnalyticsPage
      data={data}
      emptyMessage="Constructor championship analytics will appear after a season sync."
      season={season}
      subtitle="The constructors’ championship across points, rank, and weekend performance."
      title="Constructor Standings"
    >
      {analytics && <StandingsExplorer analytics={analytics} season={season} />}
    </AnalyticsPage>
  );
}
