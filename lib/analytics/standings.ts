import "server-only";

import type { RowDataPacket } from "mysql2/promise";
import { getDbPool } from "@/lib/db";
import { getSeasonRaceStatus } from "@/lib/season-race-status";
import type { SeasonLoad } from "@/lib/season-data";

export type StandingsKind = "driver" | "constructor";

export type StandingsEntity = {
  id: string;
  name: string;
  code: string | null;
  constructorName: string | null;
  color: string | null;
  points: number;
  wins: number;
  podiums: number;
  poles: number;
  pointsFinishes: number;
  dnfs: number;
  position: number;
  previousPosition: number | null;
  gapToLeader: number;
};

export type StandingsRound = {
  round: number;
  name: string;
  country: string | null;
  pointsByEntity: Record<string, number>;
};

export type StandingsAnalytics = {
  kind: StandingsKind;
  entities: StandingsEntity[];
  rounds: StandingsRound[];
  previousChampionPoints: number | null;
  seasonComplete: boolean;
  scheduledRounds: number;
};

type StandingRecord = RowDataPacket & {
  id: string;
  name: string;
  code: string | null;
  constructor_name: string | null;
  color: string | null;
  points: number;
  wins: number;
  position_number: number | null;
};

type ResultRecord = RowDataPacket & {
  race_id: number;
  round_number: number;
  race_name: string;
  country: string | null;
  driver_id: string;
  driver_name: string;
  code: string | null;
  constructor_id: string;
  constructor_name: string;
  team_color: string | null;
  position_number: number | null;
  points: number;
  status: string | null;
  session_type: "race" | "sprint";
};

type QualifyingRecord = RowDataPacket & {
  race_id: number;
  driver_id: string;
  position_number: number | null;
};

type RaceRecord = RowDataPacket & {
  round_number: number;
  name: string;
  country: string | null;
  race_date: string | null;
  result_count: number;
};

function isRetirement(status: string | null) {
  if (!status) return false;
  return !(
    status.toLowerCase() === "finished" ||
    /^\+\d+\s+lap/i.test(status)
  );
}

function rankedIds(points: Map<string, number>) {
  return [...points.entries()]
    .sort(([leftId, left], [rightId, right]) => right - left || leftId.localeCompare(rightId))
    .map(([id]) => id);
}

export async function getStandingsAnalytics(
  season: string,
  kind: StandingsKind,
): Promise<SeasonLoad<StandingsAnalytics>> {
  const year = Number(season);
  const pool = getDbPool();
  try {
    const standingQuery =
      kind === "driver"
        ? `SELECT ds.driver_id AS id,
             CONCAT(d.given_name, ' ', d.family_name) AS name,
             d.code,
             t.name AS constructor_name,
             COALESCE(d.team_color, t.team_color) AS color,
             ds.points, ds.wins, ds.position_number
           FROM driver_standings ds
           JOIN drivers d ON d.driver_id = ds.driver_id
           LEFT JOIN teams t ON t.constructor_id = ds.constructor_id
           WHERE ds.season_year = ?
           ORDER BY ds.position_number IS NULL, ds.position_number, ds.points DESC`
        : `SELECT cs.constructor_id AS id, t.name, NULL AS code,
             t.name AS constructor_name, t.team_color AS color,
             cs.points, cs.wins, cs.position_number
           FROM constructor_standings cs
           JOIN teams t ON t.constructor_id = cs.constructor_id
           WHERE cs.season_year = ?
           ORDER BY cs.position_number IS NULL, cs.position_number, cs.points DESC`;
    const [standingRows] = await pool.query<StandingRecord[]>(standingQuery, [year]);
    const [resultRows] = await pool.query<ResultRecord[]>(
      `SELECT r.race_id, r.round_number, r.name AS race_name, c.country,
         d.driver_id, CONCAT(d.given_name, ' ', d.family_name) AS driver_name,
         d.code, t.constructor_id, t.name AS constructor_name,
         COALESCE(d.team_color, t.team_color) AS team_color,
         rr.position_number, rr.points, rr.status, 'race' AS session_type
       FROM race_results rr
       JOIN races r ON r.race_id = rr.race_id
       JOIN circuits c ON c.circuit_id = r.circuit_id
       JOIN drivers d ON d.driver_id = rr.driver_id
       JOIN teams t ON t.constructor_id = rr.constructor_id
       WHERE r.season_year = ?
       UNION ALL
       SELECT r.race_id, r.round_number, r.name AS race_name, c.country,
         d.driver_id, CONCAT(d.given_name, ' ', d.family_name) AS driver_name,
         d.code, t.constructor_id, t.name AS constructor_name,
         COALESCE(d.team_color, t.team_color) AS team_color,
         sr.position_number, sr.points, sr.status, 'sprint' AS session_type
       FROM sprint_results sr
       JOIN races r ON r.race_id = sr.race_id
       JOIN circuits c ON c.circuit_id = r.circuit_id
       JOIN drivers d ON d.driver_id = sr.driver_id
       JOIN teams t ON t.constructor_id = sr.constructor_id
       WHERE r.season_year = ?
       ORDER BY round_number, session_type, position_number IS NULL,
         position_number, driver_name`,
      [year, year],
    );
    const [qualifyingRows] = await pool.query<QualifyingRecord[]>(
      `SELECT qr.race_id, qr.driver_id, qr.position_number
       FROM qualifying_results qr
       JOIN races r ON r.race_id = qr.race_id
       WHERE r.season_year = ?`,
      [year],
    );
    const [raceRows] = await pool.query<RaceRecord[]>(
      `SELECT r.round_number, r.name, c.country,
         DATE_FORMAT(r.race_date, '%Y-%m-%d') AS race_date,
         COUNT(rr.driver_id) AS result_count
       FROM races r
       JOIN circuits c ON c.circuit_id = r.circuit_id
       LEFT JOIN race_results rr ON rr.race_id = r.race_id
       WHERE r.season_year = ?
       GROUP BY r.race_id, r.round_number, r.name, c.country, r.race_date
       ORDER BY r.round_number`,
      [year],
    );
    const [championRows] = await pool.query<Array<RowDataPacket & { points: number }>>(
      kind === "driver"
        ? `SELECT points FROM driver_standings
           WHERE season_year = ? ORDER BY position_number IS NULL, position_number LIMIT 1`
        : `SELECT points FROM constructor_standings
           WHERE season_year = ? ORDER BY position_number IS NULL, position_number LIMIT 1`,
      [year - 1],
    );

    const identities = new Map<string, StandingsEntity>();
    for (const row of standingRows) {
      identities.set(row.id, {
        id: row.id,
        name: row.name,
        code: row.code,
        constructorName: row.constructor_name,
        color: row.color,
        points: Number(row.points) || 0,
        wins: Number(row.wins) || 0,
        podiums: 0,
        poles: 0,
        pointsFinishes: 0,
        dnfs: 0,
        position: Number(row.position_number) || identities.size + 1,
        previousPosition: null,
        gapToLeader: 0,
      });
    }

    const entityIdForResult = (result: ResultRecord) =>
      kind === "driver" ? result.driver_id : result.constructor_id;
    const entityNameForResult = (result: ResultRecord) =>
      kind === "driver" ? result.driver_name : result.constructor_name;
    const pointsPerRound = new Map<number, Map<string, number>>();
    const roundsWithResults = new Set<number>();
    const rounds = raceRows.map((race) => ({
      round: Number(race.round_number),
      name: race.name,
      country: race.country,
      pointsByEntity: {} as Record<string, number>,
    }));
    for (const result of resultRows) {
      const id = entityIdForResult(result);
      if (!identities.has(id)) {
        identities.set(id, {
          id,
          name: entityNameForResult(result),
          code: kind === "driver" ? result.code : null,
          constructorName: result.constructor_name,
          color: result.team_color,
          points: 0,
          wins: 0,
          podiums: 0,
          poles: 0,
          pointsFinishes: 0,
          dnfs: 0,
          position: 0,
          previousPosition: null,
          gapToLeader: 0,
        });
      }
      const entity = identities.get(id)!;
      const points = Number(result.points) || 0;
      const perRound = pointsPerRound.get(Number(result.round_number)) ?? new Map();
      perRound.set(id, (perRound.get(id) ?? 0) + points);
      pointsPerRound.set(Number(result.round_number), perRound);
      roundsWithResults.add(Number(result.round_number));
      if (result.session_type === "race") {
        if (result.position_number === 1) entity.wins += 1;
        if (result.position_number !== null && result.position_number <= 3) entity.podiums += 1;
        if (result.position_number !== null && result.position_number <= 10) entity.pointsFinishes += 1;
        if (isRetirement(result.status)) entity.dnfs += 1;
      }
      if (!standingRows.some((row) => row.id === id)) {
        entity.points += points;
      }
    }

    if (kind === "driver") {
      const poles = new Map<string, number>();
      for (const row of qualifyingRows) {
        if (row.position_number === 1) {
          poles.set(row.driver_id, (poles.get(row.driver_id) ?? 0) + 1);
        }
      }
      for (const [id, count] of poles) {
        const entity = identities.get(id);
        if (entity) entity.poles = count;
      }
    }

    const cumulative = new Map<string, number>();
    let previousRank = new Map<string, number>();
    for (const round of rounds) {
      const roundPoints = pointsPerRound.get(round.round) ?? new Map();
      const currentRoundPoints = new Map<string, number>();
      for (const id of identities.keys()) {
        const value = roundPoints.get(id) ?? 0;
        round.pointsByEntity[id] = value;
        const next = (cumulative.get(id) ?? 0) + value;
        cumulative.set(id, next);
        currentRoundPoints.set(id, next);
      }
      if (roundsWithResults.has(round.round)) {
        const currentRank = new Map(
          rankedIds(currentRoundPoints).map((id, index) => [id, index + 1]),
        );
        for (const entity of identities.values()) {
          entity.previousPosition = previousRank.get(entity.id) ?? null;
          entity.position = currentRank.get(entity.id) ?? entity.position;
        }
        previousRank = currentRank;
      }
    }

    const finalEntities = [...identities.values()].sort(
      (left, right) => left.position - right.position || right.points - left.points,
    );
    const leaderPoints = Number(standingRows[0]?.points ?? finalEntities[0]?.points ?? 0);
    for (const [index, entity] of finalEntities.entries()) {
      if (!entity.position) entity.position = index + 1;
      entity.gapToLeader = Math.max(
        0,
        leaderPoints - Number(standingRows.find((row) => row.id === entity.id)?.points ?? entity.points),
      );
    }
    const seasonComplete =
      getSeasonRaceStatus(
        raceRows.map((race) => ({
          round: String(race.round_number),
          date: race.race_date,
          hasResults: Number(race.result_count) > 0,
        })),
      ).seasonComplete;

    const data: StandingsAnalytics = {
      kind,
      entities: finalEntities,
      rounds,
      previousChampionPoints:
        championRows[0]?.points === undefined ? null : Number(championRows[0].points),
      seasonComplete,
      scheduledRounds: raceRows.length,
    };
    return {
      status: data.entities.length ? "ready" : "empty",
      rows: [data],
    };
  } catch (error) {
    console.error(`Could not load ${kind} standings analytics from TiDB.`, error);
    return { status: "unavailable", rows: [] };
  }
}
