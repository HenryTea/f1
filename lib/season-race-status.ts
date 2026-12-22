export type SeasonRaceStatusInput = {
  round: string;
  date: string | null;
  hasResults: boolean;
};

export type RaceDisplayStatus =
  | "COMPLETED"
  | "NEXT"
  | "UPCOMING"
  | "RESULTS PENDING";

export const RACE_RESULTS_GRACE_PERIOD_MS = 48 * 60 * 60 * 1000;

export function getSeasonRaceStatus(
  races: SeasonRaceStatusInput[],
  now = Date.now(),
  gracePeriodMs = RACE_RESULTS_GRACE_PERIOD_MS,
) {
  const today = new Date(now).toISOString().slice(0, 10);
  const completedCount = races.filter((race) => race.hasResults).length;
  const orderedRaces = [...races].sort(
    (left, right) => Number(left.round) - Number(right.round),
  );
  const nextRace = orderedRaces.find(
    (race) => !race.hasResults && race.date !== null && race.date >= today,
  );
  const roundStatuses = orderedRaces.map((race) => {
    let status: RaceDisplayStatus;
    if (race.hasResults) {
      status = "COMPLETED";
    } else if (race.date !== null && race.date < today) {
      status = "RESULTS PENDING";
    } else if (race === nextRace) {
      status = "NEXT";
    } else {
      status = "UPCOMING";
    }
    return { round: race.round, status };
  });
  const missingCompletedRounds = races
    .filter(
      (race) =>
        !race.hasResults &&
        race.date !== null &&
        Date.parse(`${race.date}T00:00:00Z`) + gracePeriodMs < now,
    )
    .map((race) => race.round);
  return {
    completedCount,
    missingCompletedRounds,
    roundStatuses,
    upcomingRace: nextRace ?? null,
    seasonComplete: races.length > 0 && completedCount === races.length,
  };
}
