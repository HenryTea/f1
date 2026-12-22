import { AnalyticsPage } from "@/components/dashboard/analytics-page";
import { TeamsGrid } from "@/components/dashboard/teams-grid";
import { getTeamAnalytics } from "@/lib/analytics-data";
import { resolveSeason, type SeasonSearchParams } from "@/lib/season-page";

export const dynamic = "force-dynamic";

export default async function TeamsPage({
  searchParams,
}: {
  searchParams: SeasonSearchParams;
}) {
  const season = await resolveSeason(searchParams);
  const data = await getTeamAnalytics(season);
  return (
    <AnalyticsPage
      data={data}
      emptyMessage="Constructor standings will be listed after this season is synced."
      season={season}
      subtitle="Constructor profiles, technical details, and championship points."
      title="Teams"
    >
      <TeamsGrid teams={data.rows} />
    </AnalyticsPage>
  );
}
