"use client";

import { useState } from "react";
import { ArrowUpRight, Trophy, X } from "lucide-react";
import { DriverAvatar } from "@/components/dashboard/driver-avatar";
import { TeamLogo } from "@/components/dashboard/team-logo";
import teamsMetadata from "@/public/data/teams-metadata.json";
import type {
  DriverAnalyticsRow,
  TeamAnalyticsRow,
} from "@/lib/analytics-data";

type TeamMetadata = {
  constructorId: string;
  teamPrincipal: string;
  base: string;
  powerUnit: string;
  chassis: string;
};

const metadata = teamsMetadata.teams as TeamMetadata[];

function TeamCard({
  drivers,
  team,
  index,
  hasCarImage,
}: {
  drivers: DriverAnalyticsRow[];
  team: TeamAnalyticsRow;
  index: number;
  hasCarImage: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [carUnavailable, setCarUnavailable] = useState(false);
  const details = metadata.find((item) => item.constructorId === team.constructor_id);
  const teamDrivers = drivers.filter(
    (driver) => driver.constructor_id === team.constructor_id,
  );
  const color =
    team.team_color && /^#[\da-f]{6}$/i.test(team.team_color)
      ? team.team_color
      : "#e10600";
  const carPath = `/images/cars/${team.constructor_id}.png`;

  return (
    <>
      <button
        className="group relative min-h-[250px] overflow-hidden rounded-xl border border-white/[0.08] p-5 text-left transition hover:-translate-y-0.5 hover:border-white/20 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        onClick={() => setOpen(true)}
        style={{
          background: `radial-gradient(ellipse at 100% 0%, ${color}28, transparent 45%), linear-gradient(145deg, #171b22, #0b0d11)`,
        }}
        type="button"
      >
        <span aria-hidden="true" className="absolute inset-y-0 left-0 w-[3px]" style={{ backgroundColor: color }} />
        <div className="absolute right-3 top-3 opacity-[0.08] transition group-hover:opacity-[0.13]">
          <TeamLogo color={color} name={team.name} src={team.logo_url} />
        </div>
        <div className="relative z-[1] flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[9px] font-bold uppercase tracking-[0.15em] text-zinc-500">
              Constructor {team.position_number ?? index + 1}
            </p>
            <h2 className="mt-2 truncate text-lg font-bold text-white">{team.name}</h2>
            <p className="mt-1 font-mono text-[10px] font-semibold tracking-[0.14em]" style={{ color }}>
              {details?.chassis ?? team.constructor_id.toUpperCase()}
            </p>
          </div>
          <div className="flex -space-x-2">
            {teamDrivers.slice(0, 2).map((driver) => (
              <DriverAvatar
                accent={color}
                key={driver.driver_id}
                name={driver.driver_name}
                size="small"
                src={driver.headshot_url}
              />
            ))}
          </div>
        </div>

        <div className="relative mt-5 flex h-20 items-center justify-center overflow-hidden rounded-lg border border-white/[0.05] bg-black/20">
          {hasCarImage && !carUnavailable ? (
            <img
              alt=""
              className="max-h-full max-w-[88%] object-contain"
              onError={() => setCarUnavailable(true)}
              src={carPath}
            />
          ) : (
            <div aria-hidden="true" className="flex w-full items-center px-5">
              <span className="h-2 flex-1 rounded-r-full" style={{ background: `linear-gradient(90deg, transparent, ${color}88)` }} />
              <span className="ml-[-6px] h-3 w-10 -skew-x-12 rounded-sm" style={{ backgroundColor: color }} />
              <span className="ml-2 h-1 w-10 rounded bg-white/20" />
            </div>
          )}
          <span className="absolute bottom-2 right-3 font-mono text-[8px] text-zinc-600">
            {details?.powerUnit ?? "POWER UNIT N/A"}
          </span>
        </div>
        <div className="relative mt-4 flex items-end justify-between border-t border-white/[0.08] pt-3">
          <div>
            <p className="font-mono text-2xl font-semibold leading-none text-white">{Number(team.points).toLocaleString()}</p>
            <p className="mt-1 text-[8px] font-bold uppercase tracking-[0.13em] text-zinc-500">Season points</p>
          </div>
          <div className="flex items-center gap-3 text-[9px] text-zinc-400">
            <span><Trophy aria-hidden="true" className="mr-1 inline text-amber-300" size={12} />{team.wins} wins</span>
            <ArrowUpRight aria-hidden="true" className="text-zinc-600 transition group-hover:text-white" size={15} />
          </div>
        </div>
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(event) => {
            if (event.target === event.currentTarget) setOpen(false);
          }}
        >
          <section
            aria-labelledby={`team-title-${team.constructor_id}`}
            aria-modal="true"
            className="w-full max-w-lg rounded-2xl border border-white/10 bg-[#11151b] p-6 shadow-2xl"
            role="dialog"
          >
            <div className="flex items-start gap-4">
              <TeamLogo color={color} name={team.name} src={team.logo_url} />
              <div className="min-w-0 flex-1">
                <p className="text-[9px] font-bold uppercase tracking-[0.16em]" style={{ color }}>Team profile</p>
                <h2 className="mt-1 truncate text-xl font-semibold text-white" id={`team-title-${team.constructor_id}`}>{team.name}</h2>
              </div>
              <button aria-label="Close team details" className="rounded-lg p-2 text-zinc-500 hover:bg-white/5 hover:text-white" onClick={() => setOpen(false)} type="button">
                <X size={16} />
              </button>
            </div>
            <dl className="mt-6 grid grid-cols-2 gap-4">
              {[
                ["Team principal", details?.teamPrincipal],
                ["Base", details?.base],
                ["Power unit", details?.powerUnit],
                ["Chassis", details?.chassis],
                ["Championship points", Number(team.points).toLocaleString()],
                ["Wins / podiums", `${team.wins} / ${team.podiums}`],
              ].map(([label, value]) => (
                <div className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-3" key={label}>
                  <dt className="text-[8px] font-bold uppercase tracking-[0.13em] text-zinc-600">{label}</dt>
                  <dd className="mt-1 text-xs text-zinc-200">{value ?? "Not listed"}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-5 border-t border-white/[0.07] pt-4">
              <p className="mb-3 text-[9px] font-bold uppercase tracking-[0.14em] text-zinc-500">Season drivers</p>
              <div className="flex flex-wrap gap-3">
                {teamDrivers.length ? teamDrivers.map((driver) => (
                  <span className="flex items-center gap-2 text-[10px] text-zinc-300" key={driver.driver_id}>
                    <DriverAvatar accent={color} name={driver.driver_name} size="small" src={driver.headshot_url} />
                    {driver.driver_name}
                  </span>
                )) : <span className="text-xs text-zinc-500">No synced driver affiliations.</span>}
              </div>
            </div>
          </section>
        </div>
      )}
    </>
  );
}

export function TeamsGrid({
  carImageIds,
  drivers,
  teams,
}: {
  carImageIds: string[];
  drivers: DriverAnalyticsRow[];
  teams: TeamAnalyticsRow[];
}) {
  if (!teams.length) {
    return (
      <p className="rounded-xl border border-dashed border-white/10 p-8 text-center text-xs text-zinc-500">
        Constructor profiles will appear after season data is synced.
      </p>
    );
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {teams.map((team, index) => (
        <TeamCard
          drivers={drivers}
          hasCarImage={carImageIds.includes(team.constructor_id)}
          index={index}
          key={team.constructor_id}
          team={team}
        />
      ))}
    </div>
  );
}
