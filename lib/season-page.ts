import { getSelectedSeason } from "@/lib/season.mjs";

export type SeasonSearchParams = Promise<{
  season?: string | string[];
}>;

export async function resolveSeason(searchParams: SeasonSearchParams) {
  const { season } = await searchParams;
  return getSelectedSeason(season);
}
