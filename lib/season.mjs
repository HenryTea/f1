export const FIRST_SUPPORTED_SEASON = 2023;

/**
 * @param {number} currentYear
 */
export function getSupportedSeasons(currentYear = new Date().getFullYear()) {
  const lastYear = Math.max(FIRST_SUPPORTED_SEASON, currentYear);
  return Array.from(
    { length: lastYear - FIRST_SUPPORTED_SEASON + 1 },
    (_, index) => String(lastYear - index),
  );
}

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
export function getSelectedSeason(value, defaultSeason = String(new Date().getFullYear())) {
  const candidate = Array.isArray(value) ? value[0] : value;
  return typeof candidate === "string" && getSupportedSeasons().includes(candidate)
    ? candidate
    : defaultSeason;
}
