import { loadEnvConfig } from "@next/env";
import { closeDbPool } from "@/lib/db";
import { syncSeason } from "@/lib/f1-sync";
import { SUPPORTED_SEASONS } from "@/lib/season.mjs";

function getSeason(args: string[]): string {
  let selected: string | undefined;
  for (let index = 0; index < args.length; index += 1) {
    const argument = args[index];
    if (argument === "--season") {
      selected = args[index + 1];
      index += 1;
    } else if (argument.startsWith("--season=")) {
      selected = argument.slice("--season=".length);
    } else if (/^20\d{2}$/.test(argument)) {
      selected = argument;
    } else {
      throw new Error(`Unknown argument: ${argument}`);
    }
  }

  const season = selected ?? process.env.F1_SEASON?.trim() ?? "2026";
  if (!SUPPORTED_SEASONS.includes(season)) {
    throw new Error(
      `Season must be one of: ${SUPPORTED_SEASONS.join(", ")}.`,
    );
  }
  return season;
}

async function main() {
  loadEnvConfig(process.cwd(), process.env.NODE_ENV !== "production");
  const season = getSeason(process.argv.slice(2));
  try {
    const result = await syncSeason(season);
    console.log(
      `Synced ${result.season} from ${result.source}: ${result.scheduleCount} races, ${result.resultCount} race results, ${result.qualifyingCount} qualifying results, ${result.recordsSynced} records.`,
    );
    for (const warning of result.warnings) console.warn(`Warning: ${warning}`);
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
