import type {
  AnalyticsRaceResultRow,
  DriverAnalyticsRow,
} from "@/lib/analytics-data";

export type DriverProfileScore = {
  sps: number;
  tms: number | null;
  grade: "A" | "B" | "C" | "D" | "F";
};

type ProfileDriver = Pick<DriverAnalyticsRow, "driver_id">;
type ProfileResult = Pick<
  AnalyticsRaceResultRow,
  | "driver_id"
  | "points"
  | "status"
  | "position_number"
  | "race_id"
  | "session_type"
  | "constructor_id"
  | "qualifying_position"
>;

function numeric(value: number | string | null | undefined) {
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : 0;
}

function grade(score: number): DriverProfileScore["grade"] {
  if (score >= 90) return "A";
  if (score >= 80) return "B";
  if (score >= 70) return "C";
  if (score >= 60) return "D";
  return "F";
}

function isClassified(status: string | null) {
  return status === "Finished" || /^\+\d+\s+Lap/i.test(status ?? "");
}

function resultPoints(row: ProfileResult) {
  return numeric(row.points);
}

export function computeDriverProfileScores(
  drivers: ProfileDriver[],
  results: ProfileResult[],
): Record<string, DriverProfileScore> {
  const pointsByDriver = new Map<string, number>();
  const startsByDriver = new Map<string, number>();
  const podiumsByDriver = new Map<string, number>();
  const pointsFinishesByDriver = new Map<string, number>();
  const finishPositionsByDriver = new Map<string, number[]>();

  const totalPoints = results.reduce((sum, row) => {
    pointsByDriver.set(
      row.driver_id,
      (pointsByDriver.get(row.driver_id) ?? 0) + resultPoints(row),
    );
    return sum + resultPoints(row);
  }, 0);

  for (const result of results) {
    startsByDriver.set(
      result.driver_id,
      (startsByDriver.get(result.driver_id) ?? 0) + 1,
    );
    if (isClassified(result.status) && result.position_number !== null) {
      const positions = finishPositionsByDriver.get(result.driver_id) ?? [];
      positions.push(Number(result.position_number));
      finishPositionsByDriver.set(result.driver_id, positions);
    }
    if (result.position_number !== null && result.position_number <= 10) {
      pointsFinishesByDriver.set(
        result.driver_id,
        (pointsFinishesByDriver.get(result.driver_id) ?? 0) + 1,
      );
    }
    if (result.position_number !== null && result.position_number <= 3) {
      podiumsByDriver.set(
        result.driver_id,
        (podiumsByDriver.get(result.driver_id) ?? 0) + 1,
      );
    }
  }

  const headToHead = new Map<string, { wins: number; comparisons: number }>();
  const eventRowsByRace = new Map<number, ProfileResult[]>();
  for (const row of results) {
    const eventRows = eventRowsByRace.get(row.race_id) ?? [];
    eventRows.push(row);
    eventRowsByRace.set(row.race_id, eventRows);
  }
  const recordHeadToHead = (
    leftId: string,
    rightId: string,
    leftWon: boolean,
    tied: boolean,
  ) => {
    for (const [id, wins] of [
      [leftId, tied ? 0.5 : leftWon ? 1 : 0],
      [rightId, tied ? 0.5 : leftWon ? 0 : 1],
    ] as const) {
      const current = headToHead.get(id) ?? { wins: 0, comparisons: 0 };
      current.wins += wins;
      current.comparisons += 1;
      headToHead.set(id, current);
    }
  };

  for (const eventRows of eventRowsByRace.values()) {
    for (const sessionType of ["race", "sprint"] as const) {
      const rowsByConstructor = new Map<string, ProfileResult[]>();
      for (const row of eventRows) {
        if (row.session_type !== sessionType) continue;
        const teammates = rowsByConstructor.get(row.constructor_id) ?? [];
        teammates.push(row);
        rowsByConstructor.set(row.constructor_id, teammates);
      }
      for (const teammates of rowsByConstructor.values()) {
        for (let left = 0; left < teammates.length; left += 1) {
          for (let right = left + 1; right < teammates.length; right += 1) {
            const a = teammates[left];
            const b = teammates[right];
            if (a.position_number !== null && b.position_number !== null) {
              recordHeadToHead(
                a.driver_id,
                b.driver_id,
                a.position_number < b.position_number,
                a.position_number === b.position_number,
              );
            }
            if (
              sessionType === "race" &&
              a.qualifying_position !== null &&
              b.qualifying_position !== null
            ) {
              recordHeadToHead(
                a.driver_id,
                b.driver_id,
                a.qualifying_position < b.qualifying_position,
                a.qualifying_position === b.qualifying_position,
              );
            }
          }
        }
      }
    }
  }

  return Object.fromEntries(
    drivers.map((driver) => {
      const id = driver.driver_id;
      const starts = startsByDriver.get(id) ?? 0;
      const positions = finishPositionsByDriver.get(id) ?? [];
      const averageFinish = positions.length
        ? positions.reduce((sum, value) => sum + value, 0) / positions.length
        : null;
      const pointsShare = totalPoints
        ? (pointsByDriver.get(id) ?? 0) / totalPoints
        : 0;
      const podiumRate = starts
        ? (podiumsByDriver.get(id) ?? 0) / starts
        : 0;
      const pointsFinishRate = starts
        ? (pointsFinishesByDriver.get(id) ?? 0) / starts
        : 0;
      const finishQuality =
        averageFinish === null ? 0 : Math.max(0, (21 - averageFinish) / 20);
      const sps = Math.round(
        35 * pointsShare +
          30 * podiumRate +
          20 * pointsFinishRate +
          15 * finishQuality,
      );
      const comparison = headToHead.get(id);
      const tms =
        comparison && comparison.comparisons
          ? Math.round((comparison.wins / comparison.comparisons) * 100)
          : null;
      return [id, { sps, tms, grade: grade(sps) }];
    }),
  );
}
