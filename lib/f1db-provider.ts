import { strFromU8, unzipSync } from "fflate";
import type {
  Constructor,
  Driver,
  QualifyingResult,
  Race,
  RaceResult,
  Standing,
} from "@/lib/f1-sync";
import {
  ProviderHttpError,
  withProviderRetries,
  type F1ApiSeasonData,
} from "@/lib/f1-provider";

type JsonObject = Record<string, unknown>;
type Fetcher = typeof fetch;
type ExistingDriver = Pick<
  Driver,
  "driverId" | "code" | "givenName" | "familyName"
>;
type ExistingConstructor = Pick<Constructor, "constructorId" | "name">;

const GITHUB_RELEASES_URL =
  "https://api.github.com/repos/f1db/f1db/releases/latest";
const REQUIRED_FILES = [
  "f1db-races.json",
  "f1db-races-race-results.json",
  "f1db-races-qualifying-results.json",
  "f1db-races-driver-standings.json",
  "f1db-races-constructor-standings.json",
  "f1db-seasons-driver-standings.json",
  "f1db-seasons-constructor-standings.json",
  "f1db-drivers.json",
  "f1db-constructors.json",
  "f1db-circuits.json",
  "f1db-countries.json",
  "f1db-seasons-entrants-drivers.json",
  "f1db-seasons-entrants-constructors.json",
  "f1db-grands-prix.json",
] as const;

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function asObject(value: unknown, context: string): JsonObject {
  if (!isObject(value)) throw new Error(`Invalid F1DB ${context}.`);
  return value;
}

function asArray(value: unknown, context: string): JsonObject[] {
  if (!Array.isArray(value)) throw new Error(`Invalid F1DB ${context}.`);
  return value.map((item) => asObject(item, context));
}

function text(value: unknown): string | null {
  if (typeof value !== "string" && typeof value !== "number") return null;
  const normalized = String(value).trim();
  return normalized ? normalized : null;
}

function number(value: unknown): number | null {
  if (typeof value !== "number" && typeof value !== "string") return null;
  if (!String(value).trim()) return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

function rowMap(rows: JsonObject[], key: string) {
  return new Map(
    rows.flatMap((row) => {
      const id = text(row[key]);
      return id ? [[id, row] as const] : [];
    }),
  );
}

function decodeArchive(bytes: Uint8Array) {
  let files: Record<string, Uint8Array>;
  try {
    files = unzipSync(bytes, {
      filter: (file) => REQUIRED_FILES.some((name) => file.name.endsWith(name)),
    });
  } catch (error) {
    throw new Error("F1DB release asset is not a readable JSON ZIP archive.", {
      cause: error,
    });
  }

  const fileContent = new Map<string, unknown[]>();
  for (const requiredName of REQUIRED_FILES) {
    const fileName = Object.keys(files).find((name) =>
      name.endsWith(requiredName),
    );
    if (!fileName) {
      throw new Error(`F1DB archive is missing ${requiredName}.`);
    }
    try {
      const parsed: unknown = JSON.parse(strFromU8(files[fileName]));
      fileContent.set(requiredName, asArray(parsed, requiredName));
    } catch (error) {
      if (error instanceof SyntaxError) {
        throw new Error(`F1DB archive contains invalid JSON in ${requiredName}.`, {
          cause: error,
        });
      }
      throw error;
    }
  }
  return fileContent;
}

function countryName(
  countryId: string | null,
  countries: Map<string, JsonObject>,
): string | null {
  if (!countryId) return null;
  return text(countries.get(countryId)?.name) ?? countryId;
}

function parseF1DbSeason(
  year: string,
  files: Map<string, unknown[]>,
): F1ApiSeasonData {
  const seasonYear = Number(year);
  const allRows = (name: (typeof REQUIRED_FILES)[number]) =>
    (files.get(name) ?? []) as JsonObject[];
  const countries = rowMap(allRows("f1db-countries.json"), "id");
  const circuits = rowMap(allRows("f1db-circuits.json"), "id");
  const grandPrix = rowMap(allRows("f1db-grands-prix.json"), "id");
  const allDrivers = rowMap(allRows("f1db-drivers.json"), "id");
  const allConstructors = rowMap(allRows("f1db-constructors.json"), "id");
  const races = allRows("f1db-races.json")
    .filter((race) => Number(race.year) === seasonYear)
    .sort((left, right) => (number(left.round) ?? 0) - (number(right.round) ?? 0));

  if (!races.length) {
    throw new Error(`F1DB has no race schedule for the ${year} season.`);
  }

  const driversById = new Map<string, Driver>();
  const constructorsById = new Map<string, Constructor>();
  const seasonEntrants = allRows("f1db-seasons-entrants-drivers.json").filter(
    (entrant) => Number(entrant.year) === seasonYear,
  );
  const teamForDriver = new Map<string, string>();
  for (const entrant of seasonEntrants) {
    const driverId = text(entrant.driverId);
    const constructorId = text(entrant.constructorId);
    if (driverId && constructorId) teamForDriver.set(driverId, constructorId);
  }

  const getDriver = (driverId: string): Driver => {
    const cached = driversById.get(driverId);
    if (cached) return cached;
    const row = allDrivers.get(driverId);
    if (!row) throw new Error(`F1DB is missing driver metadata for ${driverId}.`);
    const driver: Driver = {
      driverId,
      permanentNumber: text(row.permanentNumber),
      code: text(row.abbreviation),
      givenName: text(row.firstName) ?? text(row.name) ?? driverId,
      familyName: text(row.lastName) ?? "",
      dateOfBirth: text(row.dateOfBirth),
      nationality: countryName(text(row.nationalityCountryId), countries),
      url: null,
      imageUrl: null,
    };
    driversById.set(driverId, driver);
    return driver;
  };

  const getConstructor = (constructorId: string): Constructor => {
    const cached = constructorsById.get(constructorId);
    if (cached) return cached;
    const row = allConstructors.get(constructorId);
    if (!row) {
      throw new Error(
        `F1DB is missing constructor metadata for ${constructorId}.`,
      );
    }
    const constructor: Constructor = {
      constructorId,
      name: text(row.name) ?? text(row.fullName) ?? constructorId,
      nationality: countryName(text(row.countryId), countries),
      url: null,
    };
    constructorsById.set(constructorId, constructor);
    return constructor;
  };

  const schedule: Race[] = races.map((race) => {
    const circuitId = text(race.circuitId);
    const circuitRow = circuitId ? circuits.get(circuitId) : undefined;
    const country = countryName(
      circuitRow ? text(circuitRow.countryId) : null,
      countries,
    );
    const gp = grandPrix.get(text(race.grandPrixId) ?? "");
    const raceDate = text(race.date);
    const raceTime = text(race.time);
    const sprintDate = text(race.sprintRaceDate);
    const sprintTime = text(race.sprintRaceTime);
    return {
      round: String(number(race.round)),
      name:
        (text(gp?.name) && `${text(gp?.name)} Grand Prix`) ||
        (country ? `${country} Grand Prix` : text(race.officialName) ?? `Round ${race.round}`),
      url: null,
      date: raceDate,
      time: raceTime ? `${raceTime}${raceTime.endsWith("Z") ? "" : "Z"}` : null,
      sprint: sprintDate
        ? {
            date: sprintDate,
            time: sprintTime
              ? `${sprintTime}${sprintTime.endsWith("Z") ? "" : "Z"}`
              : null,
          }
        : null,
      circuit: {
        circuitId: circuitId ?? `round-${String(race.round)}`,
        name:
          text(circuitRow?.fullName) ??
          text(circuitRow?.name) ??
          circuitId ??
          "Unknown circuit",
        locality: text(circuitRow?.placeName),
        country,
        latitude: number(circuitRow?.latitude),
        longitude: number(circuitRow?.longitude),
        url: null,
      },
      results: [],
    };
  });

  const raceResultRows = allRows("f1db-races-race-results.json").filter(
    (result) => Number(result.year) === seasonYear,
  );
  const resultRounds = new Map<string, RaceResult[]>();
  const lastConstructorForDriver = new Map<string, string>();
  for (const row of raceResultRows) {
    const round = String(number(row.round));
    const driverId = text(row.driverId);
    const constructorId = text(row.constructorId);
    if (!driverId || !constructorId) continue;
    lastConstructorForDriver.set(driverId, constructorId);
    const position = text(row.positionNumber);
    const positionText = text(row.positionText) ?? position;
    const reasonRetired = text(row.reasonRetired);
    const result: RaceResult = {
      driver: getDriver(driverId),
      constructor: getConstructor(constructorId),
      position,
      positionText,
      points: text(row.points),
      grid: text(row.gridPositionNumber) ?? text(row.gridPositionText),
      laps: text(row.laps),
      status: reasonRetired ?? (position ? "Finished" : positionText),
      fastestLap: null,
    };
    resultRounds.set(round, [...(resultRounds.get(round) ?? []), result]);
  }
  const results = schedule
    .filter((race) => resultRounds.has(race.round))
    .map((race) => ({
      ...race,
      results: resultRounds.get(race.round) ?? [],
    }));

  const qualifyingRows = allRows("f1db-races-qualifying-results.json").filter(
    (result) => Number(result.year) === seasonYear,
  );
  const qualifyingByRound = new Map<string, QualifyingResult[]>();
  for (const row of qualifyingRows) {
    const round = String(number(row.round));
    const driverId = text(row.driverId);
    const constructorId = text(row.constructorId);
    if (!driverId || !constructorId) continue;
    qualifyingByRound.set(round, [
      ...(qualifyingByRound.get(round) ?? []),
      {
        driver: getDriver(driverId),
        constructor: getConstructor(constructorId),
        position: text(row.positionNumber) ?? text(row.positionText),
      },
    ]);
  }
  const qualifyingResults = [...qualifyingByRound].map(([round, values]) => ({
    round,
    results: values,
  }));

  const seasonDriverStandings = allRows(
    "f1db-seasons-driver-standings.json",
  ).filter((standing) => Number(standing.year) === seasonYear);
  const seasonConstructorStandings = allRows(
    "f1db-seasons-constructor-standings.json",
  ).filter((standing) => Number(standing.year) === seasonYear);
  const raceDriverStandings = allRows("f1db-races-driver-standings.json").filter(
    (standing) => Number(standing.year) === seasonYear,
  );
  const raceConstructorStandings = allRows(
    "f1db-races-constructor-standings.json",
  ).filter((standing) => Number(standing.year) === seasonYear);
  const lastRound = Math.max(
    0,
    ...races.map((race) => number(race.round) ?? 0),
  );
  const latestRaceDriverStandings = raceDriverStandings.filter(
    (standing) => Number(standing.round) === lastRound,
  );
  const latestRaceConstructorStandings = raceConstructorStandings.filter(
    (standing) => Number(standing.round) === lastRound,
  );

  const driverWins = new Map<string, number>();
  const constructorWins = new Map<string, number>();
  for (const result of raceResultRows) {
    if (Number(result.positionNumber) !== 1) continue;
    const driverId = text(result.driverId);
    const constructorId = text(result.constructorId);
    if (driverId) driverWins.set(driverId, (driverWins.get(driverId) ?? 0) + 1);
    if (constructorId) {
      constructorWins.set(
        constructorId,
        (constructorWins.get(constructorId) ?? 0) + 1,
      );
    }
  }
  const driverStandingSource = seasonDriverStandings.length
    ? seasonDriverStandings
    : latestRaceDriverStandings;
  const constructorStandingSource = seasonConstructorStandings.length
    ? seasonConstructorStandings
    : latestRaceConstructorStandings;
  const driverStandings: Standing[] = driverStandingSource.flatMap((standing) => {
    const driverId = text(standing.driverId);
    if (!driverId) return [];
    const constructorId = lastConstructorForDriver.get(driverId);
    const team = constructorId ? getConstructor(constructorId) : null;
    return [
      {
        position: text(standing.positionNumber),
        positionText: text(standing.positionText),
        points: text(standing.points),
        wins: String(driverWins.get(driverId) ?? 0),
        driver: getDriver(driverId),
        constructor: team ?? undefined,
        constructors: team ? [team] : [],
      },
    ];
  });
  const constructorStandings: Standing[] = constructorStandingSource.flatMap(
    (standing) => {
      const constructorId = text(standing.constructorId);
      if (!constructorId) return [];
      return [
        {
          position: text(standing.positionNumber),
          positionText: text(standing.positionText),
          points: text(standing.points),
          wins: String(constructorWins.get(constructorId) ?? 0),
          constructor: getConstructor(constructorId),
        },
      ];
    },
  );

  const entrantsForSeason = allRows(
    "f1db-seasons-entrants-constructors.json",
  ).filter((entrant) => Number(entrant.year) === seasonYear);
  for (const entrant of entrantsForSeason) {
    const constructorId = text(entrant.constructorId);
    if (constructorId) getConstructor(constructorId);
  }
  for (const entrant of seasonEntrants) {
    const driverId = text(entrant.driverId);
    if (driverId) getDriver(driverId);
  }

  return {
    schedule,
    results,
    qualifyingResults,
    driverStandings,
    constructorStandings,
    drivers: [...driversById.values()],
    constructors: [...constructorsById.values()],
    warnings: [],
  };
}

async function fetchGithubJson(
  url: string,
  fetcher: Fetcher,
): Promise<JsonObject> {
  return withProviderRetries("F1DB", async () => {
    let response: Response;
    try {
      const headers: Record<string, string> = {
        Accept: "application/vnd.github+json",
        "User-Agent": "F1AnalyticsDashboard/1.0 (+https://github.com/HenryTea)",
      };
      if (process.env.GITHUB_TOKEN) {
        headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
      }
      response = await fetcher(url, {
        cache: "no-store",
        headers,
        signal: AbortSignal.timeout(60_000),
      });
    } catch (error) {
      throw new ProviderHttpError("F1DB could not be reached.", "F1DB", null, {
        cause: error,
      });
    }
    if (!response.ok) {
      throw new ProviderHttpError(
        `F1DB returned HTTP ${response.status}.`,
        "F1DB",
        response.status,
        undefined,
        response.headers.get("retry-after"),
      );
    }
    try {
      return asObject(await response.json(), "GitHub release metadata");
    } catch (error) {
      if (error instanceof ProviderHttpError) throw error;
      throw new ProviderHttpError(
        "F1DB returned invalid release metadata.",
        "F1DB",
        response.status,
        { cause: error },
      );
    }
  });
}

export async function fetchF1DbSeason(
  year: string,
  fetcher: Fetcher = fetch,
): Promise<F1ApiSeasonData> {
  const release = await fetchGithubJson(GITHUB_RELEASES_URL, fetcher);
  if (!Array.isArray(release.assets)) {
    throw new Error("F1DB GitHub release has no downloadable assets.");
  }
  const assets = release.assets.map((value) =>
    asObject(value, "release asset"),
  );
  const asset =
    assets.find((item) => text(item.name) === "f1db-json-splitted.zip") ??
    assets.find((item) => text(item.name) === "f1db-json-single.zip");
  const downloadUrl = asset ? text(asset.browser_download_url) : null;
  if (!downloadUrl) {
    throw new Error(
      "F1DB release does not contain a supported JSON ZIP archive.",
    );
  }

  const archive = await withProviderRetries("F1DB", async () => {
    let response: Response;
    try {
      const headers: Record<string, string> = {
        Accept: "application/octet-stream",
        "User-Agent": "F1AnalyticsDashboard/1.0 (+https://github.com/HenryTea)",
      };
      if (process.env.GITHUB_TOKEN) {
        headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
      }
      response = await fetcher(downloadUrl, {
        cache: "no-store",
        headers,
        signal: AbortSignal.timeout(120_000),
      });
    } catch (error) {
      throw new ProviderHttpError("F1DB archive could not be downloaded.", "F1DB", null, {
        cause: error,
      });
    }
    if (!response.ok) {
      throw new ProviderHttpError(
        `F1DB archive download returned HTTP ${response.status}.`,
        "F1DB",
        response.status,
        undefined,
        response.headers.get("retry-after"),
      );
    }
    return new Uint8Array(await response.arrayBuffer());
  });

  return parseF1DbSeason(year, decodeArchive(archive));
}

function normalized(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, "");
}

function driverName(driver: Driver): string {
  return normalized(`${driver.givenName} ${driver.familyName}`);
}

function collectDrivers(data: F1ApiSeasonData): Driver[] {
  return [
    ...data.drivers,
    ...data.results.flatMap((race) => race.results.map((result) => result.driver)),
    ...data.qualifyingResults.flatMap((race) =>
      race.results.map((result) => result.driver),
    ),
    ...data.driverStandings.flatMap((standing) =>
      standing.driver ? [standing.driver] : [],
    ),
  ];
}

function collectConstructors(data: F1ApiSeasonData): Constructor[] {
  return [
    ...data.constructors,
    ...data.results.flatMap((race) =>
      race.results.map((result) => result.constructor),
    ),
    ...data.qualifyingResults.flatMap((race) =>
      race.results.map((result) => result.constructor),
    ),
    ...data.driverStandings.flatMap((standing) => standing.constructors ?? []),
    ...data.constructorStandings.flatMap((standing) =>
      standing.constructor ? [standing.constructor] : [],
    ),
  ];
}

export function reconcileF1DbSeason(
  supplemental: F1ApiSeasonData,
  preferred: F1ApiSeasonData,
  existingDrivers: ExistingDriver[] = [],
  existingConstructors: ExistingConstructor[] = [],
): F1ApiSeasonData {
  const driversById = new Map<string, Driver>();
  const driversByName = new Map<string, Driver>();
  const driversByCode = new Map<string, Driver>();
  for (const driver of [
    ...existingDrivers.map((driver) => ({
      ...driver,
      permanentNumber: null,
      dateOfBirth: null,
      nationality: null,
      url: null,
      imageUrl: null,
    })),
    ...collectDrivers(preferred),
  ]) {
    if (!driversById.has(normalized(driver.driverId))) {
      driversById.set(normalized(driver.driverId), driver);
    }
    if (!driversByName.has(driverName(driver))) {
      driversByName.set(driverName(driver), driver);
    }
    if (driver.code && !driversByCode.has(driver.code.toUpperCase())) {
      driversByCode.set(driver.code.toUpperCase(), driver);
    }
  }

  const constructorsById = new Map<string, Constructor>();
  const constructorsByName = new Map<string, Constructor>();
  for (const constructor of [
    ...existingConstructors.map((constructor) => ({
      ...constructor,
      nationality: null,
      url: null,
    })),
    ...collectConstructors(preferred),
  ]) {
    if (!constructorsById.has(normalized(constructor.constructorId))) {
      constructorsById.set(normalized(constructor.constructorId), constructor);
    }
    if (!constructorsByName.has(normalized(constructor.name))) {
      constructorsByName.set(normalized(constructor.name), constructor);
    }
  }

  const remapDriver = (driver: Driver): Driver => {
    const match =
      driversByName.get(driverName(driver)) ??
      (driver.code ? driversByCode.get(driver.code.toUpperCase()) : undefined) ??
      driversById.get(normalized(driver.driverId));
    return match
      ? { ...match, imageUrl: match.imageUrl ?? driver.imageUrl }
      : driver;
  };
  const remapConstructor = (constructor: Constructor): Constructor => {
    return (
      constructorsByName.get(normalized(constructor.name)) ??
      constructorsById.get(normalized(constructor.constructorId)) ??
      constructor
    );
  };

  return {
    ...supplemental,
    drivers: supplemental.drivers.map(remapDriver),
    constructors: supplemental.constructors.map(remapConstructor),
    results: supplemental.results.map((race) => ({
      ...race,
      results: race.results.map((result) => ({
        ...result,
        driver: remapDriver(result.driver),
        constructor: remapConstructor(result.constructor),
      })),
    })),
    qualifyingResults: supplemental.qualifyingResults.map((race) => ({
      ...race,
      results: race.results.map((result) => ({
        ...result,
        driver: remapDriver(result.driver),
        constructor: remapConstructor(result.constructor),
      })),
    })),
    driverStandings: supplemental.driverStandings.map((standing) => ({
      ...standing,
      driver: standing.driver ? remapDriver(standing.driver) : undefined,
      constructors: standing.constructors?.map(remapConstructor),
    })),
    constructorStandings: supplemental.constructorStandings.map((standing) => ({
      ...standing,
      constructor: standing.constructor
        ? remapConstructor(standing.constructor)
        : undefined,
    })),
  };
}

function mergeRace(base: Race, preferred: Race): Race {
  const nonNull = <T>(value: T | null | undefined, fallback: T | null | undefined) =>
    value ?? fallback ?? null;
  const baseResults = new Map(
    base.results.map((result) => [result.driver.driverId, result]),
  );
  for (const result of preferred.results) {
    baseResults.set(result.driver.driverId, result);
  }
  return {
    ...base,
    ...preferred,
    name: nonNull(preferred.name, base.name) ?? base.name,
    date: nonNull(preferred.date, base.date),
    time: nonNull(preferred.time, base.time),
    url: nonNull(preferred.url, base.url),
    sprint: preferred.sprint ?? base.sprint,
    circuit: {
      ...base.circuit,
      ...preferred.circuit,
      name: nonNull(preferred.circuit.name, base.circuit.name) ?? base.circuit.name,
      locality: nonNull(preferred.circuit.locality, base.circuit.locality),
      country: nonNull(preferred.circuit.country, base.circuit.country),
      latitude: nonNull(preferred.circuit.latitude, base.circuit.latitude),
      longitude: nonNull(preferred.circuit.longitude, base.circuit.longitude),
      url: nonNull(preferred.circuit.url, base.circuit.url),
    },
    results: [...baseResults.values()],
  };
}

function mergeQualifying(
  base: F1ApiSeasonData["qualifyingResults"],
  preferred: F1ApiSeasonData["qualifyingResults"],
) {
  const byRound = new Map<
    string,
    Map<string, QualifyingResult>
  >();
  for (const race of [...base, ...preferred]) {
    const results = byRound.get(race.round) ?? new Map();
    for (const result of race.results) {
      results.set(result.driver.driverId, result);
    }
    byRound.set(race.round, results);
  }
  return [...byRound].map(([round, results]) => ({
    round,
    results: [...results.values()],
  }));
}

export function mergeSupplementalSeason(
  primary: F1ApiSeasonData,
  supplemental: F1ApiSeasonData,
): F1ApiSeasonData {
  const scheduleByRound = new Map(
    supplemental.schedule.map((race) => [race.round, race]),
  );
  for (const race of primary.schedule) {
    const existing = scheduleByRound.get(race.round);
    scheduleByRound.set(
      race.round,
      existing ? mergeRace(existing, race) : race,
    );
  }
  const resultsByRound = new Map(
    supplemental.results.map((race) => [race.round, race]),
  );
  for (const race of primary.results) {
    const existing = resultsByRound.get(race.round);
    resultsByRound.set(race.round, existing ? mergeRace(existing, race) : race);
  }
  return {
    schedule: [...scheduleByRound.values()].sort(
      (left, right) => Number(left.round) - Number(right.round),
    ),
    results: [...resultsByRound.values()].sort(
      (left, right) => Number(left.round) - Number(right.round),
    ),
    qualifyingResults: mergeQualifying(
      supplemental.qualifyingResults,
      primary.qualifyingResults,
    ),
    driverStandings: primary.driverStandings.length
      ? primary.driverStandings
      : supplemental.driverStandings,
    constructorStandings: primary.constructorStandings.length
      ? primary.constructorStandings
      : supplemental.constructorStandings,
    drivers: [
      ...new Map(
        [...supplemental.drivers, ...primary.drivers].map((driver) => [
          driver.driverId,
          driver,
        ]),
      ).values(),
    ],
    constructors: [
      ...new Map(
        [...supplemental.constructors, ...primary.constructors].map(
          (constructor) => [constructor.constructorId, constructor],
        ),
      ).values(),
    ],
    warnings: [...primary.warnings, ...supplemental.warnings],
  };
}
