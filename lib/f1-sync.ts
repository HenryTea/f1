

import { timingSafeEqual } from "node:crypto";
import type {
  PoolConnection,
  ResultSetHeader,
  RowDataPacket,
} from "mysql2/promise";
import { getDbPool } from "@/lib/db";
import {
  fetchF1ApiSeason,
  fetchJolpicaPayloads,
  ProviderHttpError,
  withProviderRetries,
  type F1ApiSeasonData,
} from "@/lib/f1-provider";
import {
  fetchF1DbSeason,
  mergeSupplementalSeason,
  reconcileF1DbSeason,
} from "@/lib/f1db-provider";
import { getSeasonRaceStatus } from "@/lib/season-race-status";
import teamsMetadata from "@/public/data/teams-metadata.json";

type JsonObject = Record<string, unknown>;

export type Circuit = {
  circuitId: string;
  name: string;
  locality: string | null;
  country: string | null;
  latitude: number | null;
  longitude: number | null;
  url: string | null;
};

export type Constructor = {
  constructorId: string;
  name: string;
  nationality: string | null;
  url: string | null;
};

export type Driver = {
  driverId: string;
  permanentNumber: string | null;
  code: string | null;
  givenName: string;
  familyName: string;
  dateOfBirth: string | null;
  nationality: string | null;
  url: string | null;
  imageUrl: string | null;
};

export type RaceResult = {
  driver: Driver;
  constructor: Constructor;
  position: string | null;
  positionText: string | null;
  points: string | null;
  grid: string | null;
  laps: string | null;
  status: string | null;
  fastestLap: {
    rank: string | null;
    lap: string | null;
    time: string | null;
    speed: string | null;
  } | null;
};

export type QualifyingResult = {
  driver: Driver;
  constructor: Constructor;
  position: string | null;
};

export type Race = {
  round: string;
  name: string;
  url: string | null;
  date: string | null;
  time: string | null;
  sprint: { date: string | null; time: string | null } | null;
  circuit: Circuit;
  results: RaceResult[];
  sprintResults?: RaceResult[];
};

export type Standing = {
  position: string | null;
  positionText: string | null;
  points: string | null;
  wins: string | null;
  driver?: Driver;
  constructor?: Constructor;
  constructors?: Constructor[];
};

type OpenF1Driver = {
  fullName: string;
  firstName: string;
  lastName: string;
  acronym: string | null;
  teamName: string | null;
  teamColor: string | null;
  headshotUrl: string | null;
  number: string | null;
};

type OpenF1Session = {
  sessionKey: string;
  dateStart: string;
  sessionName: string;
  meetingName: string | null;
  circuitShortName: string | null;
  location: string | null;
  countryName: string | null;
};

type TeamMetadata = {
  constructorId: string;
  teamPrincipal: string;
  base: string;
  powerUnit: string;
  chassis: string;
};

const metadata = teamsMetadata.teams as TeamMetadata[];

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function object(value: unknown, context: string): JsonObject {
  if (!isObject(value)) {
    throw new Error(`Unexpected ${context} response from Jolpica.`);
  }
  return value;
}

function optionalText(value: unknown): string | null {
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : null;
}

function requiredText(record: JsonObject, key: string, context: string): string {
  const value = optionalText(record[key]);
  if (!value) {
    throw new Error(`Jolpica ${context} is missing ${key}.`);
  }
  return value;
}

function optionalObject(value: unknown): JsonObject | null {
  return isObject(value) ? value : null;
}

function parseCircuit(value: unknown): Circuit {
  const item = object(value, "circuit");
  const location = optionalObject(item.Location);
  return {
    circuitId: requiredText(item, "circuitId", "circuit"),
    name: requiredText(item, "circuitName", "circuit"),
    locality: location ? optionalText(location.locality) : null,
    country: location ? optionalText(location.country) : null,
    latitude: location ? finiteNumber(location.lat) : null,
    longitude: location ? finiteNumber(location.long) : null,
    url: optionalText(item.url),
  };
}

function parseConstructor(value: unknown): Constructor {
  const item = object(value, "constructor");
  return {
    constructorId: requiredText(item, "constructorId", "constructor"),
    name: requiredText(item, "name", "constructor"),
    nationality: optionalText(item.nationality),
    url: optionalText(item.url),
  };
}

function parseDriver(value: unknown): Driver {
  const item = object(value, "driver");
  return {
    driverId: requiredText(item, "driverId", "driver"),
    permanentNumber: optionalText(item.permanentNumber),
    code: optionalText(item.code),
    givenName: requiredText(item, "givenName", "driver"),
    familyName: requiredText(item, "familyName", "driver"),
    dateOfBirth: optionalText(item.dateOfBirth),
    nationality: optionalText(item.nationality),
    url: optionalText(item.url),
    imageUrl: null,
  };
}

function finiteNumber(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (String(value).trim() === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function parseResult(value: unknown): RaceResult {
  const item = object(value, "race result");
  const fastest = optionalObject(item.FastestLap);
  const fastestTime = fastest ? optionalObject(fastest.Time) : null;
  const averageSpeed = fastest ? optionalObject(fastest.AverageSpeed) : null;

  return {
    driver: parseDriver(item.Driver),
    constructor: parseConstructor(item.Constructor),
    position: optionalText(item.position),
    positionText: optionalText(item.positionText),
    points: optionalText(item.points),
    grid: optionalText(item.grid),
    laps: optionalText(item.laps),
    status: optionalText(item.status),
    fastestLap: fastest
      ? {
          rank: optionalText(fastest.rank),
          lap: optionalText(fastest.lap),
          time: fastestTime ? optionalText(fastestTime.time) : null,
          speed: averageSpeed ? optionalText(averageSpeed.speed) : null,
        }
      : null,
  };
}

function parseRace(value: unknown): Race {
  const item = object(value, "race");
  const sprint = optionalObject(item.Sprint);
  const resultValues = item.Results;
  const sprintResultValues = item.SprintResults;
  if (resultValues !== undefined && !Array.isArray(resultValues)) {
    throw new Error("Unexpected race results response from Jolpica.");
  }
  if (sprintResultValues !== undefined && !Array.isArray(sprintResultValues)) {
    throw new Error("Unexpected sprint results response from Jolpica.");
  }

  return {
    round: requiredText(item, "round", "race"),
    name: requiredText(item, "raceName", "race"),
    url: optionalText(item.url),
    date: optionalText(item.date),
    time: optionalText(item.time),
    sprint: sprint
      ? {
          date: optionalText(sprint.date),
          time: optionalText(sprint.time),
        }
      : null,
    circuit: parseCircuit(item.Circuit),
    results: Array.isArray(resultValues) ? resultValues.map(parseResult) : [],
    sprintResults: Array.isArray(sprintResultValues)
      ? sprintResultValues.map(parseResult)
      : [],
  };
}

function parseRaceList(payload: unknown, context: string): Race[] {
  const root = object(payload, context);
  const mrData = object(root.MRData, context);
  const raceTable = object(mrData.RaceTable, context);
  if (!Array.isArray(raceTable.Races)) {
    throw new Error(`Unexpected ${context} response from Jolpica.`);
  }
  return raceTable.Races.map(parseRace);
}

function parseSprintList(payload: unknown): Array<{
  round: string;
  results: RaceResult[];
}> {
  return parseRaceList(payload, "sprint results").map((race) => ({
    round: race.round,
    results: race.sprintResults ?? [],
  }));
}

function parseQualifyingList(payload: unknown): Array<{
  round: string;
  results: QualifyingResult[];
}> {
  const root = object(payload, "qualifying");
  const mrData = object(root.MRData, "qualifying");
  const raceTable = object(mrData.RaceTable, "qualifying");
  if (!Array.isArray(raceTable.Races)) {
    throw new Error("Unexpected qualifying response from Jolpica.");
  }

  return raceTable.Races.map((value) => {
    const race = object(value, "qualifying race");
    if (!Array.isArray(race.QualifyingResults)) {
      throw new Error("Unexpected qualifying results response from Jolpica.");
    }
    return {
      round: requiredText(race, "round", "qualifying race"),
      results: race.QualifyingResults.map((result) => {
        const item = object(result, "qualifying result");
        return {
          driver: parseDriver(item.Driver),
          constructor: parseConstructor(item.Constructor),
          position: optionalText(item.position),
        };
      }),
    };
  });
}

function parseStandings(payload: unknown, kind: "Driver" | "Constructor"): Standing[] {
  const root = object(payload, `${kind.toLowerCase()} standings`);
  const mrData = object(root.MRData, `${kind.toLowerCase()} standings`);
  const table = object(mrData.StandingsTable, `${kind.toLowerCase()} standings`);
  if (!Array.isArray(table.StandingsLists)) {
    throw new Error(`Unexpected ${kind.toLowerCase()} standings from Jolpica.`);
  }
  if (!table.StandingsLists.length) return [];

  const list = object(table.StandingsLists[0], "standings list");
  const values = list[`${kind}Standings`];
  if (!Array.isArray(values)) {
    throw new Error(`Unexpected ${kind.toLowerCase()} standings from Jolpica.`);
  }
  return values.map((value) => {
    const item = object(value, "standing");
    const constructors = Array.isArray(item.Constructors)
      ? item.Constructors.map(parseConstructor)
      : [];
    return {
      position: optionalText(item.position),
      positionText: optionalText(item.positionText),
      points: optionalText(item.points),
      wins: optionalText(item.wins),
      driver: kind === "Driver" ? parseDriver(item.Driver) : undefined,
      constructor:
        kind === "Constructor" ? parseConstructor(item.Constructor) : undefined,
      constructors,
    };
  });
}

function parseOpenF1Drivers(payload: unknown): OpenF1Driver[] {
  if (!Array.isArray(payload)) {
    throw new Error("Unexpected drivers response from OpenF1.");
  }
  return payload.filter(isObject).map((item) => ({
    fullName: optionalText(item.full_name) ?? "",
    firstName: optionalText(item.first_name) ?? "",
    lastName: optionalText(item.last_name) ?? "",
    acronym: optionalText(item.name_acronym),
    teamName: optionalText(item.team_name),
    teamColor: normalizeColor(item.team_colour),
    headshotUrl: optionalText(item.headshot_url),
    number: optionalText(item.driver_number),
  }));
}

function parseOpenF1Sessions(payload: unknown): Array<{
  sessionKey: string;
  dateStart: string;
  sessionName: string;
  meetingName: string | null;
  circuitShortName: string | null;
  location: string | null;
  countryName: string | null;
}> {
  if (!Array.isArray(payload)) {
    throw new Error("Unexpected sessions response from OpenF1.");
  }
  return payload.filter(isObject).flatMap((item) => {
    const sessionKey = optionalText(item.session_key);
    const dateStart = optionalText(item.date_start);
    const sessionName = optionalText(item.session_name);
    return sessionKey && dateStart && sessionName
      ? [{
          sessionKey,
          dateStart,
          sessionName,
          meetingName: optionalText(item.meeting_name),
          circuitShortName: optionalText(item.circuit_short_name),
          location: optionalText(item.location),
          countryName: optionalText(item.country_name),
        }]
      : [];
  });
}

function normalizeColor(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const color = value.trim().replace(/^#/, "");
  return /^[0-9a-fA-F]{6}$/.test(color) ? `#${color.toUpperCase()}` : null;
}

function normalizeName(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function sqlDate(value: string | null): string | null {
  return value && /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function sqlTime(value: string | null): string | null {
  const time = value?.replace(/Z$/, "");
  return time && /^\d{2}:\d{2}:\d{2}$/.test(time) ? time : null;
}

function positiveInteger(value: string | null): number | null {
  const number = finiteNumber(value);
  return number !== null && Number.isInteger(number) && number > 0
    ? number
    : null;
}

function decimal(value: string | null): number {
  return finiteNumber(value) ?? 0;
}

async function fetchJson(url: string, source: "Jolpica" | "OpenF1"): Promise<unknown> {
  return withProviderRetries(source, async () => {
    let response: Response;
    try {
      response = await fetch(url, {
        cache: "no-store",
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(15_000),
      });
    } catch (error) {
      const message =
        error instanceof Error && error.name === "TimeoutError"
          ? "request timed out"
          : "could not be reached";
      throw new ProviderHttpError(`${source} ${message}.`, source, null, {
        cause: error,
      });
    }

    if (!response.ok) {
      throw new ProviderHttpError(
        `${source} returned HTTP ${response.status}.`,
        source,
        response.status,
        undefined,
        response.headers.get("retry-after"),
      );
    }
    try {
      return await response.json();
    } catch (error) {
      throw new ProviderHttpError(
        `${source} returned invalid JSON.`,
        source,
        response.status,
        { cause: error },
      );
    }
  });
}

async function fetchOpenF1Sessions(year: string): Promise<OpenF1Session[]> {
  const sessionsUrl = new URL("https://api.openf1.org/v1/sessions");
  sessionsUrl.searchParams.set("year", year);
  return parseOpenF1Sessions(await fetchJson(sessionsUrl.toString(), "OpenF1"));
}

async function fetchOpenF1Drivers(
  sessions: OpenF1Session[],
): Promise<OpenF1Driver[]> {
  const latestSession = sessions.sort((a, b) =>
    b.dateStart.localeCompare(a.dateStart),
  ).find((session) => normalizeName(session.sessionName) === "race");

  if (!latestSession) return [];
  const driversUrl = new URL("https://api.openf1.org/v1/drivers");
  driversUrl.searchParams.set("session_key", latestSession.sessionKey);
  return parseOpenF1Drivers(await fetchJson(driversUrl.toString(), "OpenF1"));
}

function matchingOpenF1Driver(driver: Driver, profiles: OpenF1Driver[]) {
  const fullName = normalizeName(`${driver.givenName} ${driver.familyName}`);
  return profiles.find(
    (profile) =>
      (driver.code && profile.acronym?.toUpperCase() === driver.code.toUpperCase()) ||
      normalizeName(profile.fullName) === fullName ||
      normalizeName(`${profile.firstName} ${profile.lastName}`) === fullName,
  );
}

function colorForTeam(team: Constructor, profiles: OpenF1Driver[]): string | null {
  const key = normalizeName(team.name);
  const aliases: Record<string, string[]> = {
    red_bull: ["redbull", "redbullracing", "oracleredbullracing"],
    rb: ["rb", "racingbulls", "visaCashAppRb".toLowerCase()],
    mclaren: ["mclaren"],
    aston_martin: ["astonmartin"],
    alpine: ["alpine"],
    williams: ["williams"],
    ferrari: ["ferrari"],
    mercedes: ["mercedes"],
    haas: ["haas"],
    sauber: ["audi", "kicksauber", "stakef1teamkicksauber"],
    audi: ["audi", "kicksauber", "stakef1teamkicksauber"],
    cadillac: ["cadillac"],
  };
  const candidates = new Set([key, ...(aliases[team.constructorId] ?? [])]);
  const profile = profiles.find(
    (item) => item.teamName && candidates.has(normalizeName(item.teamName)),
  );
  return profile?.teamColor ?? null;
}

function metadataFor(constructorId: string): TeamMetadata | undefined {
  return metadata.find((item) => item.constructorId === constructorId);
}

type SyncInput = {
  year: string;
  schedule: Race[];
  results: Race[];
  qualifyingResults: Array<{ round: string; results: QualifyingResult[] }>;
  driverStandings: Standing[];
  constructorStandings: Standing[];
  fallbackDrivers: Driver[];
  fallbackConstructors: Constructor[];
  dataSource: string;
  openF1Drivers: OpenF1Driver[];
  openF1Sessions: OpenF1Session[];
  openF1Warning: string | null;
};

function uniqueBy<T>(items: T[], key: (item: T) => string): T[] {
  return [...new Map(items.map((item) => [key(item), item])).values()];
}

function createTeamRows(input: SyncInput) {
  const constructors = uniqueBy(
    [
      ...input.results.flatMap((race) =>
        race.results.map((result) => result.constructor),
      ),
      ...input.results.flatMap((race) =>
        (race.sprintResults ?? []).map((result) => result.constructor),
      ),
      ...input.qualifyingResults.flatMap((race) =>
        race.results.map((result) => result.constructor),
      ),
      ...input.driverStandings.flatMap((standing) => standing.constructors ?? []),
      ...input.constructorStandings.flatMap((standing) =>
        standing.constructor ? [standing.constructor] : [],
      ),
      ...input.fallbackConstructors,
    ],
    (item) => item.constructorId,
  );

  return constructors.map((team) => {
    const teamMetadata = metadataFor(team.constructorId);
    return [
      team.constructorId,
      team.name,
      team.nationality,
      team.url,
      colorForTeam(team, input.openF1Drivers),
      null,
      teamMetadata?.teamPrincipal ?? null,
      teamMetadata?.base ?? null,
      teamMetadata?.powerUnit ?? null,
      teamMetadata?.chassis ?? null,
      teamMetadata ? new Date() : null,
    ];
  });
}

function createDriverRows(input: SyncInput) {
  const drivers = uniqueBy(
    [
      ...input.results.flatMap((race) =>
        race.results.map((result) => result.driver),
      ),
      ...input.results.flatMap((race) =>
        (race.sprintResults ?? []).map((result) => result.driver),
      ),
      ...input.qualifyingResults.flatMap((race) =>
        race.results.map((result) => result.driver),
      ),
      ...input.driverStandings.flatMap((standing) =>
        standing.driver ? [standing.driver] : [],
      ),
      ...input.fallbackDrivers,
    ],
    (item) => item.driverId,
  );

  const teamByDriverId = new Map<string, Constructor>();
  for (const race of input.results) {
    for (const result of race.results) {
      teamByDriverId.set(result.driver.driverId, result.constructor);
    }
  }
  for (const standing of input.driverStandings) {
    const driverId = standing.driver?.driverId;
    const team = standing.constructors?.[0];
    if (driverId && team && !teamByDriverId.has(driverId)) {
      teamByDriverId.set(driverId, team);
    }
  }

  return drivers.map((driver) => {
    const profile = matchingOpenF1Driver(driver, input.openF1Drivers);
    const team = teamByDriverId.get(driver.driverId);
    return [
      driver.driverId,
      positiveInteger(driver.permanentNumber) ??
        positiveInteger(profile?.number ?? null),
      driver.code ?? profile?.acronym ?? null,
      driver.givenName,
      driver.familyName,
      sqlDate(driver.dateOfBirth),
      driver.nationality,
      driver.url,
      profile?.headshotUrl ?? driver.imageUrl,
      (team && colorForTeam(team, input.openF1Drivers)) ??
        normalizeColor(
          input.openF1Drivers.find(
            (item) => item.acronym?.toUpperCase() === driver.code?.toUpperCase(),
          )?.teamColor,
        ),
    ];
  });
}

function createRaceRows(input: SyncInput) {
  return input.schedule.map((race) => [
    Number(input.year) * 100 + Number(race.round),
    Number(input.year),
    Number(race.round),
    race.name,
    race.circuit.circuitId,
    sqlDate(race.date),
    sqlTime(race.time),
    race.url,
    sqlDate(race.sprint?.date ?? null),
    sqlTime(race.sprint?.time ?? null),
  ]);
}

function sessionTypeFromName(name: string) {
  const normalized = normalizeName(name);
  if (normalized === "practice1" || normalized === "fp1") return "fp1";
  if (normalized === "practice2" || normalized === "fp2") return "fp2";
  if (normalized === "practice3" || normalized === "fp3") return "fp3";
  if (normalized === "qualifying") return "qualifying";
  if (normalized === "sprint") return "sprint";
  if (normalized === "sprintqualifying" || normalized === "sprintshootout") {
    return "sprint_qualifying";
  }
  if (normalized === "race") return "race";
  return null;
}

function createRaceSessionRows(input: SyncInput) {
  const byRaceAndType = new Map<string, unknown[]>();
  const scheduledSessions = input.schedule.flatMap((race) => {
    const raceId = Number(input.year) * 100 + Number(race.round);
    const sessions: Array<[string, string | null, string | null]> = [
      ["race", race.date, race.time],
    ];
    if (race.sprint) sessions.push(["sprint", race.sprint.date, race.sprint.time]);
    return sessions.flatMap(([type, date, time]) => {
      if (!date || !time) return [];
      const timestamp = new Date(`${date}T${time.replace(/Z$/, "")}Z`);
      if (!Number.isFinite(timestamp.getTime())) return [];
      return [[raceId, type, timestamp.toISOString().slice(0, 19).replace("T", " "), input.dataSource]];
    });
  });

  for (const session of input.openF1Sessions) {
    const sessionType = sessionTypeFromName(session.sessionName);
    if (!sessionType || !Number.isFinite(Date.parse(session.dateStart))) continue;
    const matchingRace = input.schedule
      .map((race) => {
        const raceDate = race.date ? Date.parse(`${race.date}T00:00:00Z`) : NaN;
        const sessionDate = Date.parse(session.dateStart);
        if (!Number.isFinite(raceDate) || Math.abs(raceDate - sessionDate) > 8 * 86_400_000) {
          return { race, score: -1 };
        }
        let score = 0;
        if (
          session.meetingName &&
          normalizeName(session.meetingName) === normalizeName(race.name)
        ) score += 5;
        if (
          session.circuitShortName &&
          normalizeName(race.circuit.name).includes(normalizeName(session.circuitShortName))
        ) score += 4;
        if (
          session.location &&
          race.circuit.locality &&
          normalizeName(session.location) === normalizeName(race.circuit.locality)
        ) score += 3;
        if (
          session.countryName &&
          race.circuit.country &&
          normalizeName(session.countryName) === normalizeName(race.circuit.country)
        ) score += 1;
        score += Math.max(0, 1 - Math.abs(raceDate - sessionDate) / (8 * 86_400_000));
        return { race, score };
      })
      .sort((left, right) => right.score - left.score)[0];

    if (!matchingRace || matchingRace.score < 2) continue;
    const raceId = Number(input.year) * 100 + Number(matchingRace.race.round);
    const key = `${raceId}:${sessionType}`;
    const timestamp = new Date(session.dateStart);
    byRaceAndType.set(key, [
      raceId,
      sessionType,
      timestamp.toISOString().slice(0, 19).replace("T", " "),
      "openf1",
    ]);
  }

  for (const row of scheduledSessions) {
    const key = `${row[0]}:${row[1]}`;
    if (!byRaceAndType.has(key)) byRaceAndType.set(key, row);
  }
  return [...byRaceAndType.values()];
}

function createCircuitRows(input: SyncInput) {
  return uniqueBy(
    input.schedule.map((race) => race.circuit),
    (circuit) => circuit.circuitId,
  ).map((circuit) => [
    circuit.circuitId,
    circuit.name,
    circuit.locality,
    circuit.country,
    circuit.latitude,
    circuit.longitude,
    circuit.url,
  ]);
}

function createResultRows(input: SyncInput) {
  return input.results.flatMap((race) =>
    race.results.map((result) => [
      Number(input.year) * 100 + Number(race.round),
      result.driver.driverId,
      result.constructor.constructorId,
      positiveInteger(result.position),
      result.positionText,
      decimal(result.points),
      positiveInteger(result.grid),
      positiveInteger(result.laps),
      result.status,
      positiveInteger(result.fastestLap?.rank ?? null),
      positiveInteger(result.fastestLap?.lap ?? null),
      result.fastestLap?.time ?? null,
      finiteNumber(result.fastestLap?.speed ?? null),
    ]),
  );
}

function createQualifyingResultRows(input: SyncInput) {
  return input.qualifyingResults.flatMap((race) =>
    race.results.map((result) => [
      Number(input.year) * 100 + Number(race.round),
      result.driver.driverId,
      result.constructor.constructorId,
      positiveInteger(result.position),
    ]),
  );
}

function createSprintResultRows(input: SyncInput) {
  return input.results.flatMap((race) =>
    (race.sprintResults ?? []).map((result) => [
      Number(input.year) * 100 + Number(race.round),
      result.driver.driverId,
      result.constructor.constructorId,
      positiveInteger(result.position),
      result.positionText,
      decimal(result.points),
      positiveInteger(result.grid),
      positiveInteger(result.laps),
      result.status,
    ]),
  );
}

function createDriverStandingRows(input: SyncInput) {
  return input.driverStandings.flatMap((standing) =>
    standing.driver
      ? [
          [
            Number(input.year),
            standing.driver.driverId,
            positiveInteger(standing.position ?? null),
            standing.positionText,
            decimal(standing.points ?? null),
            positiveInteger(standing.wins ?? null) ?? 0,
            standing.constructors?.[0]?.constructorId ?? null,
          ],
        ]
      : [],
  );
}

function createConstructorStandingRows(input: SyncInput) {
  return input.constructorStandings.flatMap((standing) =>
    standing.constructor
      ? [
          [
            Number(input.year),
            standing.constructor.constructorId,
            positiveInteger(standing.position ?? null),
            standing.positionText,
            decimal(standing.points ?? null),
            positiveInteger(standing.wins ?? null) ?? 0,
          ],
        ]
      : [],
  );
}

async function upsert(
  connection: PoolConnection,
  table: string,
  columns: string[],
  values: unknown[][],
  updateColumns: string[],
) {
  if (!values.length) return;
  const columnList = columns.map((column) => `\`${column}\``).join(", ");
  const updates = updateColumns
    .map((column) => `\`${column}\` = VALUES(\`${column}\`)`)
    .join(", ");
  await connection.query(
    `INSERT INTO \`${table}\` (${columnList}) VALUES ? ON DUPLICATE KEY UPDATE ${updates}`,
    [values],
  );
}

async function persistSeason(input: SyncInput): Promise<number> {
  const pool = getDbPool();
  const connection = await pool.getConnection();
  const teamRows = createTeamRows(input);
  const driverRows = createDriverRows(input);
  const circuitRows = createCircuitRows(input);
  const raceRows = createRaceRows(input);
  const raceSessionRows = createRaceSessionRows(input);
  const resultRows = createResultRows(input);
  const qualifyingResultRows = createQualifyingResultRows(input);
  const sprintResultRows = createSprintResultRows(input);
  const driverStandingRows = createDriverStandingRows(input);
  const constructorStandingRows = createConstructorStandingRows(input);

  try {
    await connection.beginTransaction();
    await connection.execute(
      "INSERT INTO seasons (season_year) VALUES (?) ON DUPLICATE KEY UPDATE season_year = VALUES(season_year)",
      [Number(input.year)],
    );
    await upsert(
      connection,
      "circuits",
      ["circuit_id", "name", "locality", "country", "latitude", "longitude", "url"],
      circuitRows,
      ["name", "locality", "country", "latitude", "longitude", "url"],
    );
    await upsert(
      connection,
      "teams",
      [
        "constructor_id",
        "name",
        "nationality",
        "url",
        "team_color",
        "logo_url",
        "team_principal",
        "base",
        "power_unit",
        "chassis",
        "metadata_updated_at",
      ],
      teamRows,
      [
        "name",
        "nationality",
        "url",
        "team_color",
        "team_principal",
        "base",
        "power_unit",
        "chassis",
        "metadata_updated_at",
      ],
    );
    await upsert(
      connection,
      "drivers",
      [
        "driver_id",
        "permanent_number",
        "code",
        "given_name",
        "family_name",
        "date_of_birth",
        "nationality",
        "url",
        "headshot_url",
        "team_color",
      ],
      driverRows,
      [
        "permanent_number",
        "code",
        "given_name",
        "family_name",
        "date_of_birth",
        "nationality",
        "url",
        "headshot_url",
        "team_color",
      ],
    );
    await upsert(
      connection,
      "races",
      [
        "race_id",
        "season_year",
        "round_number",
        "name",
        "circuit_id",
        "race_date",
        "race_time",
        "url",
        "sprint_date",
        "sprint_time",
      ],
      raceRows,
      [
        "name",
        "circuit_id",
        "race_date",
        "race_time",
        "url",
        "sprint_date",
        "sprint_time",
      ],
    );
    await upsert(
      connection,
      "race_sessions",
      ["race_id", "session_type", "session_at", "source"],
      raceSessionRows,
      ["session_at", "source"],
    );
    await upsert(
      connection,
      "race_results",
      [
        "race_id",
        "driver_id",
        "constructor_id",
        "position_number",
        "position_text",
        "points",
        "grid_position",
        "laps_completed",
        "status",
        "fastest_lap_rank",
        "fastest_lap_number",
        "fastest_lap_time",
        "fastest_lap_speed",
      ],
      resultRows,
      [
        "constructor_id",
        "position_number",
        "position_text",
        "points",
        "grid_position",
        "laps_completed",
        "status",
        "fastest_lap_rank",
        "fastest_lap_number",
        "fastest_lap_time",
        "fastest_lap_speed",
      ],
    );
    await upsert(
      connection,
      "qualifying_results",
      ["race_id", "driver_id", "constructor_id", "position_number"],
      qualifyingResultRows,
      ["constructor_id", "position_number"],
    );
    await upsert(
      connection,
      "sprint_results",
      [
        "race_id",
        "driver_id",
        "constructor_id",
        "position_number",
        "position_text",
        "points",
        "grid_position",
        "laps_completed",
        "status",
      ],
      sprintResultRows,
      [
        "constructor_id",
        "position_number",
        "position_text",
        "points",
        "grid_position",
        "laps_completed",
        "status",
      ],
    );
    await upsert(
      connection,
      "driver_standings",
      [
        "season_year",
        "driver_id",
        "position_number",
        "position_text",
        "points",
        "wins",
        "constructor_id",
      ],
      driverStandingRows,
      ["position_number", "position_text", "points", "wins", "constructor_id"],
    );
    await upsert(
      connection,
      "constructor_standings",
      [
        "season_year",
        "constructor_id",
        "position_number",
        "position_text",
        "points",
        "wins",
      ],
      constructorStandingRows,
      ["position_number", "position_text", "points", "wins"],
    );
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }

  return (
    teamRows.length +
    driverRows.length +
    circuitRows.length +
    raceRows.length +
    resultRows.length +
    qualifyingResultRows.length +
    driverStandingRows.length +
    constructorStandingRows.length
  );
}

export function isValidSyncSecret(provided: string | null, expected: string) {
  if (!provided) return false;
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  return (
    providedBuffer.length === expectedBuffer.length &&
    timingSafeEqual(providedBuffer, expectedBuffer)
  );
}

export async function syncSeason(year: string) {
  const pool = getDbPool();
  let sourceForLog = "jolpica";
  const [logResult] = await pool.execute<ResultSetHeader>(
    "INSERT INTO sync_logs (season_year, source, status) VALUES (?, ?, ?)",
    [Number(year), sourceForLog, "running"],
  );
  const syncId = logResult.insertId;

  try {
    const emptySeason = (): F1ApiSeasonData => ({
      schedule: [],
      results: [],
      qualifyingResults: [],
      driverStandings: [],
      constructorStandings: [],
      drivers: [],
      constructors: [],
      warnings: [],
    });
    let data = emptySeason();
    const providersUsed: string[] = [];
    const providerWarnings: string[] = [];

    const coverageGaps = (season: F1ApiSeasonData) => {
      const hasDataForRound = (round: string, type: "results" | "qualifying") =>
        type === "results"
          ? season.results.some(
              (race) => race.round === round && race.results.length > 0,
            )
          : season.qualifyingResults.some(
              (race) => race.round === round && race.results.length > 0,
            );
      const missingResults = getSeasonRaceStatus(
        season.schedule.map((race) => ({
          round: race.round,
          date: race.date,
          hasResults: hasDataForRound(race.round, "results"),
        })),
      ).missingCompletedRounds;
      const missingQualifying = getSeasonRaceStatus(
        season.schedule.map((race) => ({
          round: race.round,
          date: race.date,
          hasResults: hasDataForRound(race.round, "qualifying"),
        })),
      ).missingCompletedRounds;
      return {
        missingResults,
        missingQualifying,
        missingDriverStandings: season.schedule.length > 0 &&
          season.driverStandings.length === 0,
        missingConstructorStandings: season.schedule.length > 0 &&
          season.constructorStandings.length === 0,
      };
    };

    const tryF1ApiFallback = async (reason: string) => {
      try {
        const fallback = await fetchF1ApiSeason(year);
        providersUsed.push("f1api.dev");
        data = mergeSupplementalSeason(data, fallback);
        providerWarnings.push(reason, ...fallback.warnings);
        return true;
      } catch (error) {
        providerWarnings.push(
          `f1api.dev fallback failed: ${
            error instanceof Error ? error.message : "unknown provider error"
          }`,
        );
        return false;
      }
    };

    const tryF1DbFallback = async (reason: string) => {
      try {
        const [driverRows] = await pool.query<
          (RowDataPacket & {
            driver_id: string;
            code: string | null;
            given_name: string;
            family_name: string;
          })[]
        >(
          "SELECT driver_id, code, given_name, family_name FROM drivers",
        );
        const [constructorRows] = await pool.query<
          (RowDataPacket & {
            constructor_id: string;
            name: string;
          })[]
        >("SELECT constructor_id, name FROM teams");
        const f1db = await fetchF1DbSeason(year);
        const reconciled = reconcileF1DbSeason(
          f1db,
          data,
          driverRows.map((driver) => ({
            driverId: driver.driver_id,
            code: driver.code,
            givenName: driver.given_name,
            familyName: driver.family_name,
          })),
          constructorRows.map((constructor) => ({
            constructorId: constructor.constructor_id,
            name: constructor.name,
          })),
        );
        data = mergeSupplementalSeason(data, reconciled);
        providersUsed.push("f1db");
        providerWarnings.push(reason);
        return true;
      } catch (error) {
        providerWarnings.push(
          `F1DB fallback failed: ${
            error instanceof Error ? error.message : "unknown provider error"
          }`,
        );
        return false;
      }
    };

    try {
      const jolpicaPayloads = await fetchJolpicaPayloads(
        year,
        fetch,
        undefined,
        (url, error) => {
          providerWarnings.push(
            `Jolpica endpoint ${url} failed: ${
              error instanceof Error ? error.message : "unknown provider error"
            }`,
          );
        },
      );
      const [
        schedulePayload,
        resultsPayload,
        qualifyingPayload,
        driverPayload,
        constructorPayload,
        sprintPayload,
      ] =
        jolpicaPayloads;
      data.schedule = parseRaceList(schedulePayload, "schedule");
      if (!data.schedule.length) {
        throw new Error(`Jolpica returned no schedule data for ${year}.`);
      }
      providersUsed.push("jolpica");
      const parseEndpoint = <T>(
        payload: unknown,
        label: string,
        parse: (value: unknown) => T,
        empty: T,
      ): T => {
        if (payload === null) return empty;
        try {
          return parse(payload);
        } catch (error) {
          providerWarnings.push(
            `Jolpica ${label} could not be parsed: ${
              error instanceof Error ? error.message : "invalid provider data"
            }`,
          );
          return empty;
        }
      };
      data.results = parseEndpoint(
        resultsPayload,
        "race results",
        (payload) => parseRaceList(payload, "results"),
        [],
      );
      data.qualifyingResults = parseEndpoint(
        qualifyingPayload,
        "qualifying",
        parseQualifyingList,
        [],
      );
      data.driverStandings = parseEndpoint(
        driverPayload,
        "driver standings",
        (payload) => parseStandings(payload, "Driver"),
        [],
      );
      data.constructorStandings = parseEndpoint(
        constructorPayload,
        "constructor standings",
        (payload) => parseStandings(payload, "Constructor"),
        [],
      );
      const sprintResults = parseEndpoint(
        sprintPayload,
        "sprint results",
        parseSprintList,
        [],
      );
      const sprintResultsByRound = new Map(
        sprintResults.map((round) => [round.round, round.results]),
      );
      data.results = data.results.map((race) => ({
        ...race,
        sprintResults:
          sprintResultsByRound.get(race.round) ?? race.sprintResults ?? [],
      }));
    } catch (jolpicaError) {
      const jolpicaMessage =
        jolpicaError instanceof Error
          ? jolpicaError.message
          : "Jolpica synchronization failed.";
      providerWarnings.push(
        `Jolpica season sync failed for ${year}: ${jolpicaMessage}`,
      );
    }

    if (!data.schedule.length) {
      await tryF1ApiFallback(
        "Jolpica did not provide a usable schedule; attempted f1api.dev.",
      );
    } else {
      const gaps = coverageGaps(data);
      if (
        gaps.missingResults.length ||
        gaps.missingQualifying.length ||
        gaps.missingDriverStandings ||
        gaps.missingConstructorStandings
      ) {
        await tryF1ApiFallback(
          `Jolpica has incomplete season coverage (race results: ${gaps.missingResults.length} rounds; qualifying: ${gaps.missingQualifying.length} rounds; standings missing: ${gaps.missingDriverStandings || gaps.missingConstructorStandings}); checked f1api.dev.`,
        );
      }
    }

    if (!data.schedule.length) {
      await tryF1DbFallback(
        "Jolpica and f1api.dev did not provide a usable schedule; attempted F1DB.",
      );
    } else {
      const gaps = coverageGaps(data);
      if (
        gaps.missingResults.length ||
        gaps.missingQualifying.length ||
        gaps.missingDriverStandings ||
        gaps.missingConstructorStandings
      ) {
        await tryF1DbFallback(
          `F1DB supplemented remaining season gaps (race results: ${gaps.missingResults.length} rounds; qualifying: ${gaps.missingQualifying.length} rounds; standings missing: ${gaps.missingDriverStandings || gaps.missingConstructorStandings}).`,
        );
      }
    }

    if (!data.schedule.length || providersUsed.length === 0) {
      throw new Error(
        `No provider returned usable season data for ${year}. ${providerWarnings.join(" ")}`,
      );
    }

    let openF1Drivers: OpenF1Driver[] = [];
    let openF1Sessions: OpenF1Session[] = [];
    let openF1Warning: string | null = null;
    try {
      openF1Sessions = await fetchOpenF1Sessions(year);
      openF1Drivers = await fetchOpenF1Drivers(openF1Sessions);
      if (!openF1Drivers.length) {
        openF1Warning = `OpenF1 has no race driver metadata for ${year}; using fallback initials and colors.`;
      }
    } catch (error) {
      openF1Warning =
        error instanceof Error
          ? `${error.message} Driver headshots and official team colors were not refreshed.`
          : "OpenF1 could not be reached. Driver headshots and official team colors were not refreshed.";
    }

    const dataSource = providersUsed.join(",");
    sourceForLog = dataSource;
    const input: SyncInput = {
      year,
      schedule: data.schedule,
      results: data.results,
      qualifyingResults: data.qualifyingResults,
      driverStandings: data.driverStandings,
      constructorStandings: data.constructorStandings,
      fallbackDrivers: data.drivers,
      fallbackConstructors: data.constructors,
      dataSource,
      openF1Drivers,
      openF1Sessions,
      openF1Warning,
    };
    const recordsSynced = await persistSeason(input);
    const finalGaps = coverageGaps(data);
    if (finalGaps.missingResults.length) {
      providerWarnings.push(
        `Completed rounds still missing race results: ${finalGaps.missingResults.join(", ")}.`,
      );
    }
    if (finalGaps.missingQualifying.length) {
      providerWarnings.push(
        `Completed rounds still missing qualifying results: ${finalGaps.missingQualifying.join(", ")}.`,
      );
    }
    const resultRounds = new Set(
      data.results
        .filter((race) => race.results.length > 0)
        .map((race) => race.round),
    );
    const warnings = [...providerWarnings, ...data.warnings, openF1Warning].filter(
      (warning): warning is string => warning !== null,
    );
    const message = [
      `Providers used: ${dataSource}.`,
      `Rounds with race results: ${resultRounds.size}/${data.schedule.length}.`,
      warnings.join(" "),
    ]
      .filter(Boolean)
      .join(" ");
    await pool.execute(
      "UPDATE sync_logs SET source = ?, status = ?, completed_at = CURRENT_TIMESTAMP, records_synced = ?, message = ? WHERE sync_id = ?",
      [
        dataSource,
        "success",
        recordsSynced,
        message,
        syncId,
      ],
    );

    return {
      season: Number(year),
      source: dataSource,
      scheduleCount: data.schedule.length,
      resultCount: data.results.reduce((count, race) => count + race.results.length, 0),
      qualifyingCount: data.qualifyingResults.reduce(
        (count, race) => count + race.results.length,
        0,
      ),
      driverStandingCount: data.driverStandings.length,
      constructorStandingCount: data.constructorStandings.length,
      recordsSynced,
      resultRounds: resultRounds.size,
      warnings,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Season synchronization failed.";
    try {
      await pool.execute(
        "UPDATE sync_logs SET source = ?, status = ?, completed_at = CURRENT_TIMESTAMP, message = ? WHERE sync_id = ?",
        [sourceForLog, "failed", message, syncId],
      );
    } catch (logError) {
      console.error("Could not update F1 synchronization failure log.", logError);
    }
    throw error;
  }
}
