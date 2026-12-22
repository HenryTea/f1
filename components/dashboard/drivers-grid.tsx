import { Trophy } from "lucide-react";
import { DriverAvatar } from "@/components/dashboard/driver-avatar";
import { NationalityFlag } from "@/components/dashboard/nationality-flag";
import { getNationalityFlagCode } from "@/lib/nationality";
import type { DriverAnalyticsRow } from "@/lib/analytics-data";

export function DriversGrid({ drivers }: { drivers: DriverAnalyticsRow[] }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {drivers.map((driver, index) => (
        <article
          className="relative overflow-hidden rounded-xl border border-white/[0.07] bg-[#101318] p-5"
          key={driver.driver_id}
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-[3px]"
            style={
              driver.team_color
                ? { backgroundColor: driver.team_color }
                : undefined
            }
          />
          <div className="flex items-start justify-between gap-4">
            <div className="flex min-w-0 items-center gap-3">
              <DriverAvatar
                accent={driver.team_color}
                name={driver.driver_name}
                size="small"
                src={driver.headshot_url}
              />
              <div className="min-w-0">
                <p className="truncate text-[14px] font-semibold text-zinc-100">
                  {driver.driver_name}
                </p>
                <p className="mt-1 truncate text-[10px] text-zinc-500">
                  {driver.constructor_name ?? "Team not listed"}
                </p>
              </div>
            </div>
            <span className="font-mono text-[10px] text-zinc-600">
              P{driver.position_number ?? index + 1}
            </span>
          </div>
          <div className="mt-5 flex items-center gap-2 text-[10px] text-zinc-500">
            <NationalityFlag
              code={getNationalityFlagCode(driver.nationality)}
              nationality={driver.nationality}
            />
            <span className="truncate">{driver.nationality ?? "Nationality unavailable"}</span>
          </div>
          <div className="mt-5 flex items-end justify-between border-t border-white/[0.06] pt-4">
            <div>
              <p className="font-mono text-[24px] font-semibold leading-none text-zinc-100">
                {driver.points.toLocaleString()}
              </p>
              <p className="mt-1 text-[8px] font-semibold uppercase tracking-[0.14em] text-zinc-600">
                Championship points
              </p>
            </div>
            <span className="flex items-center gap-1.5 text-[10px] text-amber-300/80">
              <Trophy aria-hidden="true" size={13} />
              {driver.wins} wins
            </span>
          </div>
        </article>
      ))}
    </div>
  );
}
