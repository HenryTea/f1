import {
  RaceDate,
  SeasonDataPage,
  TeamColorMark,
} from "@/components/dashboard/season-data-page";
import { getScheduleRows } from "@/lib/season-data";
import { resolveSeason, type SeasonSearchParams } from "@/lib/season-page";

export const revalidate = 300;

export default async function SchedulePage({
  searchParams,
}: {
  searchParams: SeasonSearchParams;
}) {
  const season = await resolveSeason(searchParams);
  const data = await getScheduleRows(season);
  return (
    <SeasonDataPage
      columns={[
        {
          label: "Round",
          render: (race) => (
            <span className="font-mono text-zinc-500">
              {String(race.round_number).padStart(2, "0")}
            </span>
          ),
        },
        {
          label: "Grand Prix",
          render: (race) => (
            <div className="flex items-center gap-2.5">
              <TeamColorMark color={null} />
              <div>
                <p className="font-semibold text-zinc-100">{race.name}</p>
                <p className="mt-0.5 text-[10px] text-zinc-500">
                  {race.circuit_name} · {race.locality ?? race.country ?? "Circuit"}
                </p>
              </div>
            </div>
          ),
        },
        {
          label: "Date",
          render: (race) => <RaceDate date={race.race_date} />,
        },
        {
          label: "Time",
          render: (race) =>
            race.race_time ? `${race.race_time} UTC` : "TBC",
        },
        {
          label: "Winner",
          render: (race) => race.winner ?? "—",
        },
        {
          label: "Status",
          render: (race) =>
            race.result_count > 0 ? (
              <span className="text-emerald-300/80">Complete</span>
            ) : race.sprint_date ? (
              <span className="text-amber-300/80">Sprint weekend</span>
            ) : (
              <span className="text-zinc-500">Upcoming</span>
            ),
        },
      ]}
      data={data}
      emptyMessage="The schedule and race status will appear here after a season sync."
      season={season}
      subtitle="Race calendar, circuit details, and completed-race winners."
      title="Schedule"
    />
  );
}
