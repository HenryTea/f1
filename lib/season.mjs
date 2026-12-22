export const SUPPORTED_SEASONS = Object.freeze(["2026", "2025", "2024", "2023"]);

/**
 * @param {string} pathname
 * @param {string} season
 */
export function seasonHref(pathname, season) {
  return `${pathname}?season=${encodeURIComponent(season)}`;
}

/**
 * @param {string | string[] | undefined} value
 */
export function getSelectedSeason(value) {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === "string" && SUPPORTED_SEASONS.includes(candidate)
    ? candidate
    : "2026";
}
