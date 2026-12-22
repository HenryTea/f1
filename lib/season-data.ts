import "server-only";

import type { RowDataPacket } from "mysql2/promise";
import { getDbPool } from "@/lib/db";
import { getSupportedSeasons } from "@/lib/season.mjs";

type LatestSeasonRow = RowDataPacket & { season_year: number | null };
type SyncAgeRow = RowDataPacket & { age_seconds: number | null };

export async function getLatestSeasonWithData(): Promise<string | null> {
  try {
    const [rows] = await getDbPool().query<LatestSeasonRow[]>(
      `SELECT MAX(s.season_year) AS season_year
       FROM seasons s
       WHERE s.season_year >= 2023
         AND EXISTS (SELECT 1 FROM races r WHERE r.season_year = s.season_year)`,
    );
    const season = rows[0]?.season_year;
    return season !== null &&
      season !== undefined &&
      getSupportedSeasons().includes(String(season))
      ? String(season)
      : null;
  } catch (error) {
    console.error("Could not determine the latest synced F1 season.", error);
    return null;
  }
}

export async function getLatestSyncAgeSeconds(): Promise<number | null> {
  const load = await loadRows<SyncAgeRow>(
    "latest sync time",
    `SELECT TIMESTAMPDIFF(SECOND, completed_at, CURRENT_TIMESTAMP) AS age_seconds
     FROM sync_logs
     WHERE status = 'success' AND completed_at IS NOT NULL
     ORDER BY completed_at DESC
     LIMIT 1`,
    [],
  );
  const age = load.rows[0]?.age_seconds;
  return typeof age === "number" && Number.isFinite(age)
    ? Math.max(0, age)
    : null;
}

export type ScheduleRow = RowDataPacket & {
  circuit_id: string;
  race_id: number;
  round_number: number;
  name: string;
  circuit_name: string;
  locality: string | null;
  country: string | null;
  latitude: number | string | null;
  longitude: number | string | null;
  race_date: string | null;
  race_time: string | null;
  sprint_date: string | null;
  sprint_time: string | null;
  result_count: number;
  winner: string | null;
  second_place: string | null;
  third_place: string | null;
};

export type RaceSessionRow = RowDataPacket & {
  race_id: number;
  session_type: string;
  session_at: string;
};

export type ResultRow = RowDataPacket & {
  race_id: number;
  round_number: number;
  race_name: string;
  race_date: string | null;
  position_number: number | null;
  position_text: string | null;
  driver_name: string;
  driver_code: string | null;
  constructor_name: string;
  team_color: string | null;
  grid_position: number | null;
  points: number;
  laps_completed: number | null;
  status: string | null;
  fastest_lap_time: string | null;
};

export type DriverStandingRow = RowDataPacket & {
  driver_id: string;
  position_number: number | null;
  position_text: string | null;
  driver_name: string;
  code: string | null;
  constructor_name: string | null;
  team_color: string | null;
  points: number;
  wins: number;
};

export type ConstructorStandingRow = RowDataPacket & {
  constructor_id: string;
  position_number: number | null;
  position_text: string | null;
  constructor_name: string;
  team_color: string | null;
  points: number;
  wins: number;
};

export type SeasonLoad<T> =
  | { status: "ready"; rows: T[] }
  | { status: "empty"; rows: T[] }
  | { status: "unavailable"; rows: T[] };

export function combineSeasonLoads(
  ...sources: Array<{ status: SeasonLoad<never>["status"] }>
): SeasonLoad<never> {
  const status = sources.some((source) => source.status === "unavailable")
    ? "unavailable"
    : sources.some((source) => source.status === "ready")
      ? "ready"
      : "empty";
  return { status, rows: [] };
}

export async function loadRows<T extends RowDataPacket>(
  label: string,
  query: string,
  values: unknown[],
): Promise<SeasonLoad<T>> {
  try {
    const [rows] = await getDbPool().query<T[]>(query, values);
    return { status: rows.length ? "ready" : "empty", rows };
  } catch (error) {
    console.error(`Could not load ${label} from TiDB.`, error);
    return { status: "unavailable", rows: [] };
  }
}

export function getScheduleRows(season: string) {
  return loadRows<ScheduleRow>(
    "schedule",
    `SELECT
       r.race_id,
       r.round_number,
       r.name,
       c.circuit_id,
       c.name AS circuit_name,
       c.locality,
       c.country,
       c.latitude,
       c.longitude,
       DATE_FORMAT(r.race_date, '%Y-%m-%d') AS race_date,
       TIME_FORMAT(r.race_time, '%H:%i') AS race_time,
       DATE_FORMAT(r.sprint_date, '%Y-%m-%d') AS sprint_date,
       TIME_FORMAT(r.sprint_time, '%H:%i') AS sprint_time,
       COUNT(rr.driver_id) AS result_count,
       MAX(CASE WHEN rr.position_number = 1
         THEN CONCAT(d.given_name, ' ', d.family_name) END) AS winner,
       MAX(CASE WHEN rr.position_number = 2
         THEN CONCAT(d.given_name, ' ', d.family_name) END) AS second_place,
       MAX(CASE WHEN rr.position_number = 3
         THEN CONCAT(d.given_name, ' ', d.family_name) END) AS third_place
     FROM races r
     JOIN circuits c ON c.circuit_id = r.circuit_id
     LEFT JOIN race_results rr ON rr.race_id = r.race_id
     LEFT JOIN drivers d ON d.driver_id = rr.driver_id
     WHERE r.season_year = ?
     GROUP BY r.race_id, r.round_number, r.name, c.circuit_id, c.name,
       c.locality, c.country, c.latitude, c.longitude, r.race_date,
       r.race_time, r.sprint_date, r.sprint_time
     ORDER BY r.round_number`,
    [Number(season)],
  );
}

export function getRaceSessionRows(season: string) {
  return loadRows<RaceSessionRow>(
    "race weekend sessions",
    `SELECT
       rs.race_id,
       rs.session_type,
       DATE_FORMAT(rs.session_at, '%Y-%m-%d %H:%i:%s') AS session_at
     FROM race_sessions rs
     JOIN races r ON r.race_id = rs.race_id
     WHERE r.season_year = ?
     ORDER BY r.round_number, rs.session_at`,
    [Number(season)],
  );
}

export function getResultRows(season: string) {
  return loadRows<ResultRow>(
    "race results",
    `SELECT
       r.race_id,
       r.round_number,
       r.name AS race_name,
       DATE_FORMAT(r.race_date, '%Y-%m-%d') AS race_date,
       rr.position_number,
       rr.position_text,
       CONCAT(d.given_name, ' ', d.family_name) AS driver_name,
       d.code,
       t.name AS constructor_name,
       t.team_color,
       rr.grid_position,
       rr.points,
       rr.laps_completed,
       rr.status,
       rr.fastest_lap_time
     FROM race_results rr
     JOIN races r ON r.race_id = rr.race_id
     JOIN drivers d ON d.driver_id = rr.driver_id
     JOIN teams t ON t.constructor_id = rr.constructor_id
     WHERE r.season_year = ?
     ORDER BY r.round_number, rr.position_number IS NULL, rr.position_number,
       rr.points DESC, d.family_name`,
    [Number(season)],
  );
}

export function getDriverStandingRows(season: string) {
  return loadRows<DriverStandingRow>(
    "driver standings",
    `SELECT
       ds.driver_id,
       ds.position_number,
       ds.position_text,
       CONCAT(d.given_name, ' ', d.family_name) AS driver_name,
       d.code,
       t.name AS constructor_name,
       COALESCE(d.team_color, t.team_color) AS team_color,
       ds.points,
       ds.wins
     FROM driver_standings ds
     JOIN drivers d ON d.driver_id = ds.driver_id
     LEFT JOIN teams t ON t.constructor_id = ds.constructor_id
     WHERE ds.season_year = ?
     ORDER BY ds.position_number IS NULL, ds.position_number, ds.points DESC,
       d.family_name`,
    [Number(season)],
  );
}

export function getConstructorStandingRows(season: string) {
  return loadRows<ConstructorStandingRow>(
    "constructor standings",
    `SELECT
       cs.constructor_id,
       cs.position_number,
       cs.position_text,
       t.name AS constructor_name,
       t.team_color,
       cs.points,
       cs.wins
     FROM constructor_standings cs
     JOIN teams t ON t.constructor_id = cs.constructor_id
     WHERE cs.season_year = ?
     ORDER BY cs.position_number IS NULL, cs.position_number, cs.points DESC,
       t.name`,
    [Number(season)],
  );
}
