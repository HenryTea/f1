import {
  SeasonDataPage,
  TeamColorMark,
} from "@/components/dashboard/season-data-page";
import { getConstructorStandingRows } from "@/lib/season-data";
import { resolveSeason, type SeasonSearchParams } from "@/lib/season-page";

export const dynamic = "force-dynamic";

export default async function ConstructorStandingsPage({
  searchParams,
}: {
  searchParams: SeasonSearchParams;
}) {
  const season = await resolveSeason(searchParams);
  const data = await getConstructorStandingRows(season);
  return (
    <SeasonDataPage
      columns={[
        {
          label: "Position",
          render: (team) => (
            <span className="font-mono text-zinc-500">
              {team.position_text ??
                (team.position_number
                  ? String(team.position_number).padStart(2, "0")
                  : "—")}
            </span>
          ),
        },
        {
          label: "Constructor",
          render: (team) => (
            <div className="flex items-center gap-2.5">
              <TeamColorMark color={team.team_color} />
              <span className="font-semibold text-zinc-100">
                {team.constructor_name}
              </span>
            </div>
          ),
        },
        {
          label: "Wins",
          className: "text-right",
          render: (team) => team.wins,
        },
        {
          label: "Points",
          className: "text-right",
          render: (team) => (
            <span className="font-mono font-semibold text-zinc-100">
              {Number(team.points).toFixed(0)}
            </span>
          ),
        },
      ]}
      data={data}
      emptyMessage="Constructor championship points will appear here after a season sync."
      season={season}
      subtitle="Constructor championship table, wins, and season points."
      title="Constructor Standings"
    />
  );
}
