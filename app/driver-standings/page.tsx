import {
  SeasonDataPage,
  TeamColorMark,
} from "@/components/dashboard/season-data-page";
import { getDriverStandingRows } from "@/lib/season-data";
import { resolveSeason, type SeasonSearchParams } from "@/lib/season-page";

export const dynamic = "force-dynamic";

export default async function DriverStandingsPage({
  searchParams,
}: {
  searchParams: SeasonSearchParams;
}) {
  const season = await resolveSeason(searchParams);
  const data = await getDriverStandingRows(season);
  return (
    <SeasonDataPage
      columns={[
        {
          label: "Position",
          render: (driver) => (
            <span className="font-mono text-zinc-500">
              {driver.position_text ??
                (driver.position_number
                  ? String(driver.position_number).padStart(2, "0")
                  : "—")}
            </span>
          ),
        },
        {
          label: "Driver",
          render: (driver) => (
            <div className="flex items-center gap-2.5">
              <TeamColorMark color={driver.team_color} />
              <div>
                <p className="font-semibold text-zinc-100">{driver.driver_name}</p>
                <p className="mt-0.5 text-[9px] uppercase tracking-[0.12em] text-zinc-600">
                  {driver.code ?? "—"}
                </p>
              </div>
            </div>
          ),
        },
        {
          label: "Constructor",
          render: (driver) => driver.constructor_name ?? "—",
        },
        {
          label: "Wins",
          className: "text-right",
          render: (driver) => driver.wins,
        },
        {
          label: "Points",
          className: "text-right",
          render: (driver) => (
            <span className="font-mono font-semibold text-zinc-100">
              {Number(driver.points).toFixed(0)}
            </span>
          ),
        },
      ]}
      data={data}
      emptyMessage="Championship points will appear here after a season sync."
      season={season}
      subtitle="Driver championship table, wins, and season points."
      title="Driver Standings"
    />
  );
}
