import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  Flag,
  MapPin,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { LiveRaceCountdown } from "@/components/dashboard/live-race-countdown";
import type {
  ConstructorStandingRow,
  DriverStandingRow,
  ScheduleRow,
  SeasonLoad,
} from "@/lib/season-data";
import { getSeasonRaceStatus } from "@/lib/season-race-status";
import { seasonHref } from "@/lib/season.mjs";

type HomeDashboardProps = {
  season: string;
  schedule: SeasonLoad<ScheduleRow>;
  drivers: SeasonLoad<DriverStandingRow>;
  constructors: SeasonLoad<ConstructorStandingRow>;
};

function CardHeading({
  eyebrow,
  title,
}: {
  eyebrow: string;
  title: string;
}) {
  return (
    <div>
      <p className="text-[9px] font-bold uppercase tracking-[0.17em] text-zinc-600">
        {eyebrow}
      </p>
      <h2 className="mt-1 text-[13px] font-semibold text-zinc-100">{title}</h2>
    </div>
  );
}

function TeamMark({ color, label }: { color: string | null; label: string }) {
  return (
    <span
      aria-label={`${label} team color`}
      className="inline-block h-4 w-[3px] shrink-0 rounded-full bg-zinc-700"
      style={color ? { backgroundColor: color } : undefined}
    />
  );
}

function formatDate(date: string | null) {
  if (!date) return "Date to be confirmed";
  return new Intl.DateTimeFormat("en", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

function StandingsTable({
  season,
  title,
  subtitle,
  href,
  rows,
  kind,
}: {
  season: string;
  title: string;
  subtitle: string;
  href: string;
  rows: Array<DriverStandingRow | ConstructorStandingRow>;
  kind: "driver" | "constructor";
}) {
  const leaderPoints = Number(rows[0]?.points ?? 0);

  return (
    <article className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#101318]">
      <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <span className="grid h-8 w-8 place-items-center rounded-lg bg-[#e10600]/10 text-[#ff4038]">
            {kind === "driver" ? <Trophy size={15} /> : <Flag size={15} />}
          </span>
          <div>
            <p className="text-[13px] font-semibold text-zinc-100">{title}</p>
            <p className="mt-0.5 text-[9px] uppercase tracking-[0.13em] text-zinc-600">
              {season} championship
            </p>
          </div>
        </div>
        <Link
          className="flex items-center gap-1 text-[10px] font-semibold text-zinc-500 transition-colors hover:text-white"
          href={seasonHref(href, season)}
        >
          View all <ChevronRight size={13} />
        </Link>
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[420px] text-left">
          <thead>
            <tr className="border-b border-white/[0.04] text-[8px] font-semibold uppercase tracking-[0.15em] text-zinc-600">
              <th className="w-14 px-5 py-3 font-semibold sm:px-6">Pos</th>
              <th className="py-3 font-semibold">
                {kind === "driver" ? "Driver" : "Constructor"}
              </th>
              <th className="px-4 py-3 text-right font-semibold">Points</th>
              <th className="w-28 px-5 py-3 text-right font-semibold sm:px-6">
                Gap
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 5).map((row) => {
              const name =
                "driver_name" in row ? row.driver_name : row.constructor_name;
              const team =
                "driver_name" in row ? row.constructor_name : row.constructor_name;
              return (
                <tr
                  className="border-b border-white/[0.035] last:border-0 hover:bg-white/[0.018]"
                  key={"driver_id" in row ? row.driver_id : row.constructor_id}
                >
                  <td className="px-5 py-3.5 font-mono text-[10px] text-zinc-600 sm:px-6">
                    {String(row.position_number ?? "—").padStart(2, "0")}
                  </td>
                  <td className="py-3.5">
                    <div className="flex items-center gap-2.5">
                      <TeamMark color={row.team_color} label={team ?? name} />
                      <div>
                        <p className="text-[11px] font-semibold text-zinc-200">
                          {name}
                        </p>
                        {kind === "driver" && (
                          <p className="mt-0.5 text-[8px] uppercase tracking-[0.12em] text-zinc-600">
                            {team ?? "Team not listed"}
                          </p>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3.5 text-right font-mono text-[11px] font-semibold text-zinc-200">
                    {Number(row.points).toLocaleString()}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-[9px] text-zinc-500 sm:px-6">
                    {Number(row.position_number) === 1
                      ? "Leader"
                      : `${(Number(row.points) - leaderPoints).toLocaleString()} pts`}
                  </td>
                </tr>
              );
            })}
            {!rows.length && (
              <tr>
                <td
                  className="px-5 py-8 text-center text-[11px] text-zinc-500"
                  colSpan={4}
                >
                  Standings will appear after this season is synced.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between px-5 py-3 text-[9px] text-zinc-600 sm:px-6">
        <span>{rows.length ? `Top ${Math.min(rows.length, 5)} of ${rows.length}` : "No standings yet"}</span>
        <span>{subtitle}</span>
      </div>
    </article>
  );
}

export function HomeDashboard({
  season,
  schedule,
  drivers,
  constructors,
}: HomeDashboardProps) {
  const races = schedule.rows;
  const completed = races.filter((race) => Number(race.result_count) > 0);
  const raceStatus = getSeasonRaceStatus(
    races.map((race) => ({
      round: String(race.round_number),
      date: race.race_date,
      hasResults: Number(race.result_count) > 0,
    })),
  );
  const seasonComplete = raceStatus.seasonComplete;
  const upcoming = raceStatus.upcomingRace
    ? races.find(
        (race) => String(race.round_number) === raceStatus.upcomingRace?.round,
      )
    : undefined;
  const hasIncompleteResults = raceStatus.missingCompletedRounds.length > 0;
  const current = completed.at(-1);
  const driverLeader = drivers.rows[0];
  const constructorLeader = constructors.rows[0];
  const countdownTarget = upcoming?.race_date
    ? `${upcoming.race_date}T${upcoming.race_time ?? "00:00"}:00Z`
    : null;
  const completedPercent = races.length
    ? Math.round((completed.length / races.length) * 100)
    : 0;
  return (
    <div className="space-y-7 sm:space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#ff4038]">
            Season {season}
          </p>
          <h1 className="mt-1.5 text-[26px] font-semibold tracking-[-0.04em] text-zinc-50 sm:text-[30px]">
            The grid, at a glance.
          </h1>
          <p className="mt-1 text-[12px] text-zinc-500">
            Championship pulse, race by race.
          </p>
        </div>
      </div>

      {hasIncompleteResults && (
        <p
          className="rounded-lg border border-amber-400/15 bg-amber-400/[0.04] px-4 py-3 text-[11px] text-amber-200/80"
          role="status"
        >
          Results are missing for past rounds{" "}
          {raceStatus.missingCompletedRounds.join(", ")}. Season progress and
          standings may be incomplete until the data is synced.
        </p>
      )}

      <section
        aria-label="Season highlights"
        className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4"
      >
        <article className="relative min-h-[178px] overflow-hidden rounded-xl border border-[#ff4038]/25 bg-gradient-to-br from-[#9d0a08] via-[#5d0909] to-[#270b0d] p-5 shadow-[0_18px_55px_rgba(225,6,0,0.08)]">
          <div className="absolute -right-9 -top-10 h-36 w-36 rounded-full border border-white/[0.08]" />
          <div className="absolute -right-2 -top-3 h-24 w-24 rounded-full border border-white/[0.06]" />
          <div className="relative flex h-full flex-col justify-between">
            <div className="flex items-center justify-between">
              <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-red-100/60">
                {seasonComplete
                  ? "Season complete"
                  : hasIncompleteResults && !upcoming
                    ? "Results incomplete"
                  : upcoming
                    ? `Next race · round ${upcoming.round_number}`
                    : "Next race"}
              </p>
              <CalendarDays className="text-red-100/60" size={16} />
            </div>
            <div className="mt-5">
              <h2 className="text-[19px] font-semibold tracking-tight text-white">
                {seasonComplete
                  ? "Season Completed / Off-Season"
                  : hasIncompleteResults && !upcoming
                    ? "Results data incomplete"
                  : upcoming?.name ?? "No upcoming race"}
              </h2>
              <p className="mt-1 flex items-center gap-1.5 text-[11px] text-red-100/65">
                <MapPin size={12} />
                {upcoming && !seasonComplete
                  ? `${upcoming.circuit_name} · ${upcoming.locality ?? upcoming.country ?? "Circuit"}`
                  : seasonComplete
                    ? "All scheduled rounds are complete"
                    : hasIncompleteResults && !upcoming
                      ? `No results for rounds ${raceStatus.missingCompletedRounds.join(", ")}`
                    : "Race calendar data unavailable"}
              </p>
            </div>
            <div className="mt-5 flex items-end justify-between">
              <div>
                <p className="font-mono text-[20px] font-semibold leading-none text-white">
                  <LiveRaceCountdown
                    dataIncomplete={hasIncompleteResults && !upcoming}
                    seasonComplete={seasonComplete}
                    targetDateTime={countdownTarget}
                  />
                </p>
                <p className="mt-1 text-[8px] uppercase tracking-[0.14em] text-red-100/55">
                  {seasonComplete
                    ? "season status"
                    : hasIncompleteResults && !upcoming
                      ? "data status"
                      : "days : hrs : min : sec"}
                </p>
              </div>
              <span className="text-[9px] font-bold uppercase tracking-[0.16em] text-red-100/60">
                {seasonComplete
                  ? "Off-season"
                  : hasIncompleteResults && !upcoming
                    ? "Incomplete"
                    : formatDate(upcoming?.race_date ?? null)}
              </span>
            </div>
          </div>
        </article>

        <article className="min-h-[178px] rounded-xl border border-white/[0.07] bg-[#101318] p-5">
          <div className="flex items-start justify-between">
            <CardHeading eyebrow="Season progress" title="The calendar" />
            <span className="rounded-md bg-white/[0.045] px-2 py-1 font-mono text-[10px] text-zinc-400">
              {races.length ? `${completedPercent}%` : "—"}
            </span>
          </div>
          <div className="mt-5 flex items-baseline gap-1.5">
            <span className="font-mono text-[30px] font-semibold leading-none tracking-tight text-zinc-100">
              {String(completed.length).padStart(2, "0")}
            </span>
            <span className="text-[11px] text-zinc-600">
              / {String(races.length).padStart(2, "0")} rounds
            </span>
          </div>
          {races.length ? (
            <div
              aria-label={`${completed.length} of ${races.length} rounds completed`}
              className="mt-4 grid grid-cols-12 gap-1"
              role="img"
            >
              {races.map((race) => (
                <span
                  className={`h-[5px] rounded-sm ${
                    Number(race.result_count) > 0
                      ? "bg-[#e10600]"
                      : "bg-white/[0.09]"
                  }`}
                  key={race.race_id}
                />
              ))}
            </div>
          ) : (
            <p className="mt-4 text-[10px] text-zinc-600">
              Season calendar will appear after sync.
            </p>
          )}
          <div className="mt-4 flex items-center justify-between gap-3 text-[10px]">
            <span className="shrink-0 text-zinc-600">Last completed</span>
            <span className="truncate text-right font-medium text-zinc-300">
              {current?.name ?? "No completed race"}
            </span>
          </div>
          <div className="mt-1 flex items-center justify-between gap-3 text-[10px]">
            <span className="shrink-0 text-zinc-600">Up next</span>
            <span className="truncate text-right font-medium text-zinc-300">
              {upcoming?.name ?? "No upcoming race"}
            </span>
          </div>
        </article>

        <article className="min-h-[178px] rounded-xl border border-white/[0.07] bg-[#101318] p-5">
          <div className="flex items-start justify-between">
            <CardHeading eyebrow="Drivers' championship" title="Leading the pack" />
            <Trophy className="text-amber-400/80" size={16} />
          </div>
          <div className="mt-6 flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-full border border-white/[0.1] bg-white/[0.04] text-[12px] font-bold tracking-wide text-zinc-300">
              {driverLeader?.code ?? "—"}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold text-zinc-100">
                {driverLeader?.driver_name ?? "No driver standings"}
              </p>
              <p className="mt-0.5 flex items-center gap-1.5 text-[10px] text-zinc-500">
                {driverLeader && (
                  <TeamMark
                    color={driverLeader.team_color}
                    label={driverLeader.constructor_name ?? "Team"}
                  />
                )}
                {driverLeader?.constructor_name ?? "Sync season data"}
              </p>
            </div>
          </div>
          <div className="mt-5 flex items-end justify-between">
            <p className="font-mono text-[23px] font-semibold leading-none text-zinc-100">
              {driverLeader ? Number(driverLeader.points).toLocaleString() : "—"}{" "}
              <span className="font-sans text-[10px] font-medium text-zinc-600">
                PTS
              </span>
            </p>
            <Link
              className="flex items-center gap-1 text-[10px] text-zinc-500 hover:text-zinc-200"
              href={seasonHref("/driver-standings", season)}
            >
              Standings <ArrowRight size={12} />
            </Link>
          </div>
        </article>

        <article className="min-h-[178px] rounded-xl border border-white/[0.07] bg-[#101318] p-5">
          <div className="flex items-start justify-between">
            <CardHeading
              eyebrow="Constructors' championship"
              title="Team on top"
            />
            <Trophy className="text-amber-400/80" size={16} />
          </div>
          <div className="mt-6 flex items-center gap-3">
            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg border border-white/[0.09] bg-white/[0.035] text-[11px] font-black italic text-zinc-300">
              {constructorLeader?.constructor_name?.slice(0, 3).toUpperCase() ?? "—"}
            </span>
            <div className="min-w-0">
              <p className="truncate text-[15px] font-semibold text-zinc-100">
                {constructorLeader?.constructor_name ?? "No constructor standings"}
              </p>
              <p className="mt-0.5 text-[10px] text-zinc-500">
                {constructorLeader ? "Leading constructor" : "Sync season data"}
              </p>
            </div>
          </div>
          <div className="mt-5 flex items-end justify-between">
            <p className="font-mono text-[23px] font-semibold leading-none text-zinc-100">
              {constructorLeader
                ? Number(constructorLeader.points).toLocaleString()
                : "—"}{" "}
              <span className="font-sans text-[10px] font-medium text-zinc-600">
                PTS
              </span>
            </p>
            <Link
              className="flex items-center gap-1 text-[10px] text-zinc-500 hover:text-zinc-200"
              href={seasonHref("/constructor-standings", season)}
            >
              Standings <ArrowRight size={12} />
            </Link>
          </div>
        </article>
      </section>

      <section
        aria-label="Championship standings"
        className="grid grid-cols-1 gap-4 lg:grid-cols-2"
      >
        <StandingsTable
          href="/driver-standings"
          kind="driver"
          rows={drivers.rows}
          season={season}
          subtitle="Driver championship"
          title="Driver standings"
        />
        <StandingsTable
          href="/constructor-standings"
          kind="constructor"
          rows={constructors.rows}
          season={season}
          subtitle="Constructor championship"
          title="Constructor standings"
        />
      </section>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-4 text-[9px] text-zinc-600">
        <span>APEX · Independent motorsport data interface</span>
        <span>Season data provided by synchronized race results</span>
      </div>
    </div>
  );
}
