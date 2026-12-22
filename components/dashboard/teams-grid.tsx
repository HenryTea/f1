import { Trophy } from "lucide-react";
import teamsMetadata from "@/public/data/teams-metadata.json";
import { TeamLogo } from "@/components/dashboard/team-logo";
import type { TeamAnalyticsRow } from "@/lib/analytics-data";

type TeamMetadata = {
  constructorId: string;
  teamPrincipal: string;
  base: string;
  powerUnit: string;
  chassis: string;
};

const metadata = teamsMetadata.teams as TeamMetadata[];

export function TeamsGrid({ teams }: { teams: TeamAnalyticsRow[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {teams.map((team, index) => {
        const details = metadata.find(
          (item) => item.constructorId === team.constructor_id,
        );
        return (
          <article
            className="relative overflow-hidden rounded-xl border border-white/[0.07] bg-[#101318] p-5"
            key={team.constructor_id}
          >
            <span
              aria-hidden="true"
              className="absolute inset-y-0 left-0 w-[3px]"
              style={
                team.team_color
                  ? { backgroundColor: team.team_color }
                  : undefined
              }
            />
            <div className="flex items-start justify-between gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <TeamLogo
                  color={team.team_color}
                  name={team.name}
                  src={team.logo_url}
                />
                <div className="min-w-0">
                  <p className="truncate text-[14px] font-semibold text-zinc-100">
                    {team.name}
                  </p>
                  <p className="mt-1 truncate text-[10px] text-zinc-500">
                    {team.nationality ?? "Nationality unavailable"}
                  </p>
                </div>
              </div>
              <span className="font-mono text-[10px] text-zinc-600">
                P{team.position_number ?? index + 1}
              </span>
            </div>

            <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-white/[0.06] pt-4">
              {[
                ["Team principal", details?.teamPrincipal],
                ["Base", details?.base],
                ["Power unit", details?.powerUnit],
                ["Chassis", details?.chassis],
              ].map(([label, value]) => (
                <div className="min-w-0" key={label}>
                  <dt className="text-[8px] font-semibold uppercase tracking-[0.12em] text-zinc-600">
                    {label}
                  </dt>
                  <dd className="mt-1 truncate text-[10px] text-zinc-300">
                    {value ?? "Not listed"}
                  </dd>
                </div>
              ))}
            </dl>

            <div className="mt-5 flex items-end justify-between">
              <div>
                <p className="font-mono text-[24px] font-semibold leading-none text-zinc-100">
                  {team.points.toLocaleString()}
                </p>
                <p className="mt-1 text-[8px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
                  Championship points
                </p>
              </div>
              <span className="flex items-center gap-1.5 text-[10px] text-amber-300/80">
                <Trophy aria-hidden="true" size={13} />
                {team.wins} wins
              </span>
            </div>
          </article>
        );
      })}
    </div>
  );
}
