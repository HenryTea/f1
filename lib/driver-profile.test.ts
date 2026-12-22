import assert from "node:assert/strict";
import test from "node:test";
import {
  computeDriverProfileScores,
} from "./analytics/driver-profile";
import type {
  AnalyticsRaceResultRow,
  DriverAnalyticsRow,
} from "./analytics-data";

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

function driver(driverId: string): ProfileDriver {
  return {
    driver_id: driverId,
  };
}

function result(
  driverId: string,
  sessionType: "race" | "sprint",
  position: number,
  points: number,
  qualifyingPosition: number | null = null,
): ProfileResult {
  return {
    race_id: 1,
    driver_id: driverId,
    constructor_id: "team",
    position_number: position,
    qualifying_position: qualifyingPosition,
    points,
    status: "Finished",
    session_type: sessionType,
  };
}

test("driver profile scores include race and sprint performance", () => {
  const scores = computeDriverProfileScores(
    [driver("alpha"), driver("bravo")],
    [
      result("alpha", "race", 1, 25, 1),
      result("bravo", "race", 2, 18, 2),
      result("alpha", "sprint", 1, 8),
      result("bravo", "sprint", 2, 7),
    ],
  );

  assert.deepEqual(scores.alpha, { sps: 85, tms: 100, grade: "B" });
  assert.deepEqual(scores.bravo, { sps: 79, tms: 0, grade: "C" });
});

test("teammate ties count as half a win and missing comparisons stay unavailable", () => {
  const tiedScores = computeDriverProfileScores(
    [driver("alpha"), driver("bravo")],
    [
      result("alpha", "race", 1, 25, 1),
      result("bravo", "race", 1, 25, 1),
    ],
  );
  const noComparisonScores = computeDriverProfileScores(
    [driver("solo")],
    [result("solo", "race", 1, 25, 1)],
  );

  assert.equal(tiedScores.alpha?.tms, 50);
  assert.equal(tiedScores.bravo?.tms, 50);
  assert.equal(noComparisonScores.solo?.tms, null);
});

test("drivers without results receive a zero SPS and no teammate score", () => {
  const scores = computeDriverProfileScores([driver("rookie")], []);

  assert.deepEqual(scores.rookie, { sps: 0, tms: null, grade: "F" });
});
