import { loadEnvConfig } from "@next/env";
import { closeDbPool } from "@/lib/db";
import { syncSeason } from "@/lib/f1-sync";
import { getSupportedSeasons } from "@/lib/season.mjs";

function getSeasons(args: string[]): string[] {
  let selected: string | undefined;
  let all = false;
  let current = false;
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--all") {
      all = true;
    } else if (argument === "--current") {
      current = true;
    } else if (argument === "--season") {
      const value = args[index + 1];
      if (!value || value.startsWith("--")) {
        throw new Error("--season requires a year value.");
      }
      selected = value;
      index += 1;
    } else if (argument.startsWith("--season=")) {
      selected = argument.slice("--season=".length);
    } else if (/^20\d{2}$/.test(argument)) {
      selected = argument;
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }

  if (Number(all) + Number(current) + Number(selected !== undefined) > 1) {
    throw new Error("Use only one of --all, --current, or --season.");
  }

  const supported = getSupportedSeasons();
  if (all) return [...supported].reverse();
  if (current) return [String(new Date().getFullYear())];

  const season = selected ?? process.env.F1_SEASON?.trim() ?? String(new Date().getFullYear());
  if (!supported.includes(season)) {
    throw new Error(
      `Season must be between 2023 and ${new Date().getFullYear()}.`,
    );
  }
  return [season];
}

async function main() {
  loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
  try {
    const seasons = getSeasons(process.argv.slice(2));
    const failures: string[] = [];
    for (const season of seasons) {
      try {
        const result = await syncSeason(season);
        console.log(
          `Synced ${result.season} from ${result.source}: ${result.scheduleCount} races, ${result.resultCount} race results, ${result.qualifyingCount} qualifying results, ${result.recordsSynced} records.`,
        );
        for (const warning of result.warnings) {
          console.warn(`Warning (${season}): ${warning}`);
        }
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Season synchronization failed.";
        failures.push(`${season}: ${message}`);
        console.error(`Season ${season} sync failed; continuing.`, message);
      }
    }
    if (failures.length) {
      process.exitCode = 1;
      console.error(`${failures.length} of ${seasons.length} season sync(s) failed.`);
    }
  } finally {
    await closeDbPool();
  }
}

main().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Season synchronization failed.",
  );
  process.exitCode = 1;
});
