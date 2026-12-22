import {
  SeasonDataPage,
  TeamColorMark,
} from "@/components/dashboard/season-data-page";
import { getResultRows } from "@/lib/season-data";
import { resolveSeason, type SeasonSearchParams } from "@/lib/season-page";

export const dynamic = "force-dynamic";

export default async function ResultsPage({
  searchParams,
}: {
  searchParams: SeasonSearchParams;
}) {
  const season = await resolveSeason(searchParams);
  const data = await getResultRows(season);
  return (
    <SeasonDataPage
      columns={[
        {
          label: "Round",
          render: (result) => (
            <div>
              <p className="font-mono text-zinc-300">
                {String(result.round_number).padStart(2, "0")}
              </p>
              <p className="mt-0.5 text-[9px] text-zinc-600">
                {result.race_name}
              </p>
            </div>
          ),
        },
        {
          label: "Position",
          render: (result) =>
            result.position_number
              ? String(result.position_number).padStart(2, "0")
              : result.position_text ?? "—",
        },
        {
          label: "Driver",
          render: (result) => (
            <div className="flex items-center gap-2.5">
              <TeamColorMark color={result.team_color} />
              <div>
                <p className="font-semibold text-zinc-100">{result.driver_name}</p>
                <p className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-zinc-600">
                  {result.code ?? result.constructor_name}
                </p>
              </div>
            </div>
          ),
        },
        {
          label: "Constructor",
          render: (result) => result.constructor_name,
        },
        {
          label: "Grid",
          render: (result) => result.grid_position ?? "—",
        },
        {
          label: "Points",
          className: "text-right",
          render: (result) => (
            <span className="font-mono font-semibold text-zinc-100">
              {Number(result.points).toFixed(0)}
            </span>
          ),
        },
        {
          label: "Fastest lap",
          render: (result) => result.fastest_lap_time ?? "—",
        },
      ]}
      data={data}
      emptyMessage="Race results will appear here after a season sync."
      season={season}
      subtitle="Finishing positions, constructor, grid, points, and fastest lap."
      title="Results"
    />
  );
}
