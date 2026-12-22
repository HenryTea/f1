import "server-only";

import type { RowDataPacket } from "mysql2/promise";
import { loadRows, type SeasonLoad } from "@/lib/season-data";

export type DriverAnalyticsRow = RowDataPacket & {
  driver_id: string;
  driver_name: string;
  code: string | null;
  nationality: string | null;
  headshot_url: string | null;
  position_number: number | null;
  points: number;
  wins: number;
  podiums: number;
  poles: number;
  dnfs: number;
  starts: number;
  completed: number;
  average_finish: number | null;
  finish_stddev: number | null;
  constructor_id: string | null;
  constructor_name: string | null;
  team_color: string | null;
};

export type TeamAnalyticsRow = RowDataPacket & {
  constructor_id: string;
  name: string;
  nationality: string | null;
  team_color: string | null;
  logo_url: string | null;
  position_number: number | null;
  points: number;
  wins: number;
  podiums: number;
};

export type AnalyticsRaceResultRow = RowDataPacket & {
  race_id: number;
  round_number: number;
  race_name: string;
  race_date: string | null;
  driver_id: string;
  driver_name: string;
  code: string | null;
  position_number: number | null;
  qualifying_position: number | null;
  points: number;
  status: string | null;
};

export function getDriverAnalytics(
  season: string,
): Promise<SeasonLoad<DriverAnalyticsRow>> {
  return loadRows<DriverAnalyticsRow>(
    "driver analytics",
    `SELECT
       d.driver_id,
       CONCAT(d.given_name, ' ', d.family_name) AS driver_name,
       d.code,
       d.nationality,
       d.headshot_url,
       ds.position_number,
       COALESCE(ds.points, SUM(rr.points), 0) AS points,
       COUNT(DISTINCT CASE WHEN rr.position_number = 1 THEN rr.race_id END) AS wins,
       COUNT(DISTINCT CASE WHEN rr.position_number BETWEEN 1 AND 3 THEN rr.race_id END) AS podiums,
       COUNT(DISTINCT CASE WHEN qr.position_number = 1 THEN qr.race_id END) AS poles,
       SUM(CASE
         WHEN rr.race_id IS NOT NULL
          AND rr.status <> 'Finished'
          AND rr.status NOT LIKE '+% Lap%'
         THEN 1 ELSE 0
       END) AS dnfs,
       COUNT(DISTINCT rr.race_id) AS starts,
       COUNT(DISTINCT CASE
         WHEN rr.status = 'Finished'
           OR rr.status LIKE '+% Lap%'
         THEN rr.race_id
       END) AS completed,
       AVG(rr.position_number) AS average_finish,
       STDDEV_POP(rr.position_number) AS finish_stddev,
       COALESCE(ds.constructor_id, MAX(rr.constructor_id)) AS constructor_id,
       MAX(t.name) AS constructor_name,
       MAX(COALESCE(d.team_color, t.team_color)) AS team_color
     FROM drivers d
     LEFT JOIN driver_standings ds
       ON ds.driver_id = d.driver_id AND ds.season_year = ?
     LEFT JOIN races r ON r.season_year = ?
     LEFT JOIN race_results rr
       ON rr.driver_id = d.driver_id AND rr.race_id = r.race_id
     LEFT JOIN qualifying_results qr
       ON qr.driver_id = d.driver_id AND qr.race_id = r.race_id
     LEFT JOIN teams t
       ON t.constructor_id = COALESCE(ds.constructor_id, rr.constructor_id)
     WHERE ds.season_year = ? OR rr.race_id IS NOT NULL
     GROUP BY d.driver_id, d.given_name, d.family_name, d.code,
       d.nationality, d.headshot_url, ds.position_number, ds.points,
       ds.constructor_id
     ORDER BY ds.position_number IS NULL, ds.position_number,
       points DESC, d.family_name`,
    [Number(season), Number(season), Number(season)],
  );
}

export function getTeamAnalytics(
  season: string,
): Promise<SeasonLoad<TeamAnalyticsRow>> {
  return loadRows<TeamAnalyticsRow>(
    "team analytics",
    `SELECT
       t.constructor_id,
       t.name,
       t.nationality,
       t.team_color,
       t.logo_url,
       cs.position_number,
       COALESCE(cs.points, SUM(rr.points), 0) AS points,
       COALESCE(cs.wins, COUNT(DISTINCT CASE
         WHEN rr.position_number = 1 THEN rr.race_id
       END), 0) AS wins,
       COUNT(DISTINCT CASE
         WHEN rr.position_number BETWEEN 1 AND 3 THEN rr.race_id
       END) AS podiums
     FROM teams t
     LEFT JOIN constructor_standings cs
       ON cs.constructor_id = t.constructor_id AND cs.season_year = ?
     LEFT JOIN races r ON r.season_year = ?
     LEFT JOIN race_results rr
       ON rr.constructor_id = t.constructor_id AND rr.race_id = r.race_id
     WHERE cs.season_year = ? OR rr.race_id IS NOT NULL
     GROUP BY t.constructor_id, t.name, t.nationality, t.team_color,
       t.logo_url, cs.position_number, cs.points, cs.wins
     ORDER BY cs.position_number IS NULL, cs.position_number,
       points DESC, t.name`,
    [Number(season), Number(season), Number(season)],
  );
}

export function getAnalyticsRaceResults(
  season: string,
): Promise<SeasonLoad<AnalyticsRaceResultRow>> {
  return loadRows<AnalyticsRaceResultRow>(
    "race-by-race analytics",
    `SELECT
       r.race_id,
       r.round_number,
       r.name AS race_name,
       DATE_FORMAT(r.race_date, '%Y-%m-%d') AS race_date,
       d.driver_id,
       CONCAT(d.given_name, ' ', d.family_name) AS driver_name,
       d.code,
       rr.position_number,
       qr.position_number AS qualifying_position,
       rr.points,
       rr.status
     FROM race_results rr
     JOIN races r ON r.race_id = rr.race_id
     JOIN drivers d ON d.driver_id = rr.driver_id
     LEFT JOIN qualifying_results qr
       ON qr.race_id = rr.race_id AND qr.driver_id = rr.driver_id
     WHERE r.season_year = ?
     ORDER BY r.round_number, rr.position_number IS NULL,
       rr.position_number, d.family_name`,
    [Number(season)],
  );
}
