CREATE DATABASE IF NOT EXISTS f1_analytics
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE f1_analytics;

CREATE TABLE IF NOT EXISTS seasons (
  season_year SMALLINT UNSIGNED NOT NULL,
  url VARCHAR(512) NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (season_year)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS circuits (
  circuit_id VARCHAR(100) NOT NULL,
  name VARCHAR(160) NOT NULL,
  locality VARCHAR(120) NULL,
  country VARCHAR(120) NULL,
  latitude DECIMAL(10, 7) NULL,
  longitude DECIMAL(10, 7) NULL,
  url VARCHAR(512) NULL,
  PRIMARY KEY (circuit_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS races (
  race_id BIGINT UNSIGNED NOT NULL,
  season_year SMALLINT UNSIGNED NOT NULL,
  round_number SMALLINT UNSIGNED NOT NULL,
  name VARCHAR(160) NOT NULL,
  circuit_id VARCHAR(100) NOT NULL,
  race_date DATE NULL,
  race_time TIME NULL,
  url VARCHAR(512) NULL,
  sprint_date DATE NULL,
  sprint_time TIME NULL,
  PRIMARY KEY (race_id),
  UNIQUE KEY uq_races_season_round (season_year, round_number),
  KEY idx_races_circuit (circuit_id),
  CONSTRAINT fk_races_season
    FOREIGN KEY (season_year) REFERENCES seasons (season_year),
  CONSTRAINT fk_races_circuit
    FOREIGN KEY (circuit_id) REFERENCES circuits (circuit_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS race_sessions (
  race_id BIGINT UNSIGNED NOT NULL,
  session_type VARCHAR(32) NOT NULL,
  session_at DATETIME NOT NULL COMMENT 'Stored in UTC',
  source VARCHAR(32) NOT NULL DEFAULT 'openf1',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (race_id, session_type),
  KEY idx_race_sessions_time (session_at),
  CONSTRAINT fk_race_sessions_race
    FOREIGN KEY (race_id) REFERENCES races (race_id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS teams (
  constructor_id VARCHAR(100) NOT NULL,
  name VARCHAR(160) NOT NULL,
  nationality VARCHAR(100) NULL,
  url VARCHAR(512) NULL,
  team_color CHAR(7) NULL,
  logo_url VARCHAR(512) NULL,
  team_principal VARCHAR(160) NULL,
  base VARCHAR(160) NULL,
  power_unit VARCHAR(120) NULL,
  chassis VARCHAR(80) NULL,
  metadata_updated_at TIMESTAMP NULL,
  PRIMARY KEY (constructor_id),
  UNIQUE KEY uq_teams_name (name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS drivers (
  driver_id VARCHAR(100) NOT NULL,
  permanent_number SMALLINT UNSIGNED NULL,
  code CHAR(3) NULL,
  given_name VARCHAR(100) NOT NULL,
  family_name VARCHAR(100) NOT NULL,
  date_of_birth DATE NULL,
  nationality VARCHAR(100) NULL,
  url VARCHAR(512) NULL,
  headshot_url VARCHAR(512) NULL,
  team_color CHAR(7) NULL,
  PRIMARY KEY (driver_id),
  KEY idx_drivers_family_name (family_name)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS race_results (
  race_id BIGINT UNSIGNED NOT NULL,
  driver_id VARCHAR(100) NOT NULL,
  constructor_id VARCHAR(100) NOT NULL,
  position_number SMALLINT UNSIGNED NULL,
  position_text VARCHAR(24) NULL,
  points DECIMAL(6, 2) NOT NULL DEFAULT 0,
  grid_position SMALLINT UNSIGNED NULL,
  laps_completed SMALLINT UNSIGNED NULL,
  status VARCHAR(120) NULL,
  fastest_lap_rank SMALLINT UNSIGNED NULL,
  fastest_lap_number SMALLINT UNSIGNED NULL,
  fastest_lap_time VARCHAR(24) NULL,
  fastest_lap_speed DECIMAL(8, 3) NULL,
  PRIMARY KEY (race_id, driver_id),
  KEY idx_results_driver_race (driver_id, race_id),
  KEY idx_results_constructor_race (constructor_id, race_id),
  CONSTRAINT fk_results_race
    FOREIGN KEY (race_id) REFERENCES races (race_id) ON DELETE CASCADE,
  CONSTRAINT fk_results_driver
    FOREIGN KEY (driver_id) REFERENCES drivers (driver_id),
  CONSTRAINT fk_results_team
    FOREIGN KEY (constructor_id) REFERENCES teams (constructor_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS qualifying_results (
  race_id BIGINT UNSIGNED NOT NULL,
  driver_id VARCHAR(100) NOT NULL,
  constructor_id VARCHAR(100) NOT NULL,
  position_number SMALLINT UNSIGNED NULL,
  PRIMARY KEY (race_id, driver_id),
  KEY idx_qualifying_driver_race (driver_id, race_id),
  CONSTRAINT fk_qualifying_race
    FOREIGN KEY (race_id) REFERENCES races (race_id) ON DELETE CASCADE,
  CONSTRAINT fk_qualifying_driver
    FOREIGN KEY (driver_id) REFERENCES drivers (driver_id),
  CONSTRAINT fk_qualifying_team
    FOREIGN KEY (constructor_id) REFERENCES teams (constructor_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sprint_results (
  race_id BIGINT UNSIGNED NOT NULL,
  driver_id VARCHAR(100) NOT NULL,
  constructor_id VARCHAR(100) NOT NULL,
  position_number SMALLINT UNSIGNED NULL,
  position_text VARCHAR(24) NULL,
  points DECIMAL(7, 2) NOT NULL DEFAULT 0,
  grid_position SMALLINT UNSIGNED NULL,
  laps_completed SMALLINT UNSIGNED NULL,
  status VARCHAR(64) NULL,
  PRIMARY KEY (race_id, driver_id),
  KEY idx_sprint_driver_race (driver_id, race_id),
  CONSTRAINT fk_sprint_race
    FOREIGN KEY (race_id) REFERENCES races (race_id) ON DELETE CASCADE,
  CONSTRAINT fk_sprint_driver
    FOREIGN KEY (driver_id) REFERENCES drivers (driver_id),
  CONSTRAINT fk_sprint_team
    FOREIGN KEY (constructor_id) REFERENCES teams (constructor_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS driver_standings (
  season_year SMALLINT UNSIGNED NOT NULL,
  driver_id VARCHAR(100) NOT NULL,
  position_number SMALLINT UNSIGNED NULL,
  position_text VARCHAR(24) NULL,
  points DECIMAL(7, 2) NOT NULL DEFAULT 0,
  wins SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  constructor_id VARCHAR(100) NULL,
  PRIMARY KEY (season_year, driver_id),
  KEY idx_driver_standings_rank (season_year, position_number),
  CONSTRAINT fk_driver_standings_season
    FOREIGN KEY (season_year) REFERENCES seasons (season_year),
  CONSTRAINT fk_driver_standings_driver
    FOREIGN KEY (driver_id) REFERENCES drivers (driver_id),
  CONSTRAINT fk_driver_standings_team
    FOREIGN KEY (constructor_id) REFERENCES teams (constructor_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS constructor_standings (
  season_year SMALLINT UNSIGNED NOT NULL,
  constructor_id VARCHAR(100) NOT NULL,
  position_number SMALLINT UNSIGNED NULL,
  position_text VARCHAR(24) NULL,
  points DECIMAL(7, 2) NOT NULL DEFAULT 0,
  wins SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  PRIMARY KEY (season_year, constructor_id),
  KEY idx_constructor_standings_rank (season_year, position_number),
  CONSTRAINT fk_constructor_standings_season
    FOREIGN KEY (season_year) REFERENCES seasons (season_year),
  CONSTRAINT fk_constructor_standings_team
    FOREIGN KEY (constructor_id) REFERENCES teams (constructor_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS sync_logs (
  sync_id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  season_year SMALLINT UNSIGNED NULL,
  source VARCHAR(32) NOT NULL,
  status VARCHAR(16) NOT NULL,
  started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  completed_at TIMESTAMP NULL,
  records_synced INT UNSIGNED NOT NULL DEFAULT 0,
  message TEXT NULL,
  PRIMARY KEY (sync_id),
  KEY idx_sync_logs_season_started (season_year, started_at),
  KEY idx_sync_logs_status_started (status, started_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
