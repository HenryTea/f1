import { getSelectedSeason, getSupportedSeasons } from "@/lib/season.mjs";
import { getLatestSeasonWithData } from "@/lib/season-data";

export type SeasonSearchParams = Promise<{
  season?: string | string[];
  driver?: string | string[];
}>;

export async function resolveSeason(searchParams: SeasonSearchParams) {
  const { season } = await searchParams;
  const supported = getSupportedSeasons();
  if (typeof season === "string" && supported.includes(season)) return season;
  if (Array.isArray(season) && supported.includes(season[0])) return season[0];
  const latestSeason = await getLatestSeasonWithData();
  return latestSeason ?? getSelectedSeason(undefined);
}
