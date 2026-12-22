import type {
  Constructor,
  Driver,
  QualifyingResult,
  Race,
  RaceResult,
  Standing,
} from "@/lib/f1-sync";

type JsonObject = Record<string, unknown>;
type Fetcher = typeof fetch;
export type ProviderWaiter = (milliseconds: number) => Promise<void>;

export type F1ApiSeasonData = {
  schedule: Race[];
  results: Race[];
  qualifyingResults: Array<{ round: string; results: QualifyingResult[] }>;
  driverStandings: Standing[];
  constructorStandings: Standing[];
  drivers: Driver[];
  constructors: Constructor[];
  warnings: string[];
};

export class ProviderHttpError extends Error {
  constructor(
    message: string,
    readonly provider: string,
    readonly status: number | null,
    options?: ErrorOptions,
    readonly retryAfter: string | null = null,
  ) {
    super(message, options);
    this.name = "ProviderHttpError";
  }
}

const wait: ProviderWaiter = (milliseconds) =>
  new Promise((resolve) => setTimeout(resolve, milliseconds));

function retryDelay(error: ProviderHttpError, attempt: number): number {
  const retryAfterSeconds = Number(error.retryAfter);
  const retryAfterDate = error.retryAfter
    ? Date.parse(error.retryAfter)
    : Number.NaN;
  const retryAfterMs = Number.isFinite(retryAfterSeconds)
    ? Math.max(0, retryAfterSeconds * 1_000)
    : Number.isFinite(retryAfterDate)
      ? Math.max(0, retryAfterDate - Date.now())
      : 0;
  const backoffMs = 1_000 * 2 ** attempt;
  return Math.min(30_000, Math.max(retryAfterMs, backoffMs));
}

export async function withProviderRetries<T>(
  provider: string,
  request: () => Promise<T>,
  waiter: ProviderWaiter = wait,
): Promise<T> {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await request();
    } catch (error) {
      const retryable =
        error instanceof ProviderHttpError &&
        (error.status === null ||
          error.status === 408 ||
          error.status === 425 ||
          error.status === 429 ||
          (error.status >= 500 && error.status <= 599));
      if (!retryable || attempt >= 2) throw error;

      console.warn(
        `${provider} request failed; retrying (${attempt + 1}/2).`,
      );
      await waiter(retryDelay(error, attempt));
    }
  }
}

function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function object(value: unknown, context: string): JsonObject {
  if (!isObject(value)) {
    throw new Error(`Unexpected ${context} response from f1api.dev.`);
  }
  return value;
}

function optionalText(value: unknown): string | null {
  return typeof value === "string" || typeof value === "number"
    ? String(value)
    : null;
}

function requiredText(
  record: JsonObject,
  keys: string[],
  context: string,
): string {
  for (const key of keys) {
    const value = optionalText(record[key]);
    if (value) return value;
  }
  throw new Error(`f1api.dev ${context} is missing ${keys[0]}.`);
}

function optionalObject(value: unknown): JsonObject | null {
  return isObject(value) ? value : null;
}

function isoDate(value: string | null): string | null {
  if (!value) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : null;
}

function parseDriver(value: unknown): Driver {
  const item = object(value, "driver");
  return {
    driverId: requiredText(item, ["driverId"], "driver"),
    permanentNumber: optionalText(item.permanentNumber ?? item.number),
    code: optionalText(item.code ?? item.shortName),
    givenName: requiredText(item, ["givenName", "name"], "driver"),
    familyName: requiredText(item, ["familyName", "surname"], "driver"),
    dateOfBirth: isoDate(optionalText(item.dateOfBirth ?? item.birthday)),
    nationality: optionalText(item.nationality),
    url: optionalText(item.url),
    imageUrl: optionalText(item.image),
  };
}

function parseConstructor(value: unknown, fallbackId?: unknown): Constructor {
  const item = object(value, "team");
  return {
    constructorId: requiredText(
      { ...item, constructorId: item.constructorId ?? item.teamId ?? fallbackId },
      ["constructorId"],
      "team",
    ),
    name: requiredText(item, ["name", "teamName"], "team"),
    nationality: optionalText(
      item.nationality ?? item.teamNationality ?? item.country,
    ),
    url: optionalText(item.url),
  };
}

function parseCircuit(value: unknown): Race["circuit"] {
  const item = object(value, "circuit");
  const circuitId = requiredText(item, ["circuitId"], "circuit");
  return {
    circuitId,
    name: optionalText(item.circuitName) ?? circuitId.replace(/_/g, " "),
    locality: optionalText(item.locality ?? item.city),
    country: optionalText(item.country),
    latitude: null,
    longitude: null,
    url: optionalText(item.url),
  };
}

function parseScheduleRace(value: unknown): Race {
  const item = object(value, "race");
  const round = requiredText(item, ["round"], "race");
  const circuit = parseCircuit(item.circuit);
  const schedule = optionalObject(item.schedule);
  const raceDate = schedule ? optionalObject(schedule.race) : null;
  const sprint = schedule ? optionalObject(schedule.sprintRace) : null;
  const country = circuit.country;

  return {
    round,
    name:
      optionalText(item.raceName) ??
      (country ? `${country} Grand Prix` : `Round ${round}`),
    url: optionalText(item.url),
    date: raceDate ? optionalText(raceDate.date) : null,
    time: raceDate ? optionalText(raceDate.time) : null,
    sprint:
      sprint && optionalText(sprint.date)
        ? {
            date: optionalText(sprint.date),
            time: optionalText(sprint.time),
          }
        : null,
    circuit,
    results: [],
  };
}

function parseRaceResults(value: unknown): Race {
  const item = object(value, "race results");
  const resultValues = item.results;
  if (!Array.isArray(resultValues)) {
    throw new Error("Unexpected race results response from f1api.dev.");
  }

  const circuit = parseCircuit(item.circuit);
  return {
    round: requiredText(item, ["round"], "race results"),
    name:
      optionalText(item.raceName) ??
      (circuit.country ? `${circuit.country} Grand Prix` : `Round ${String(item.round)}`),
    url: optionalText(item.url),
    date: optionalText(item.date),
    time: optionalText(item.time),
    sprint: null,
    circuit,
    results: resultValues.map(parseRaceResult),
  };
}

function parseRaceResult(value: unknown): RaceResult {
  const item = object(value, "race result");
  const driver = object(item.driver, "driver");
  const team = object(item.team, "team");
  const retired = item.retired;
  return {
    driver: parseDriver({ ...driver, driverId: item.driverId ?? driver.driverId }),
    constructor: parseConstructor(
      { ...team, teamId: item.teamId ?? team.teamId },
      item.teamId,
    ),
    position: optionalText(item.position),
    positionText: optionalText(item.position),
    points: optionalText(item.points),
    grid: optionalText(item.gridPosition),
    laps: optionalText(item.laps ?? item.lapsCompleted),
    status:
      retired === true
        ? "Retired"
        : retired === false
          ? "Finished"
          : optionalText(item.status),
    fastestLap: null,
  };
}

function parseLapTime(value: unknown): number | null {
  if (typeof value !== "string" || !value.trim()) return null;
  const parts = value.split(":");
  const seconds = Number(parts.pop());
  const minutes = parts.length ? Number(parts.pop()) : 0;
  if (!Number.isFinite(seconds) || !Number.isFinite(minutes)) return null;
  return minutes * 60 + seconds;
}

function parseQualifyingResults(value: unknown): QualifyingResult[] {
  const race = object(value, "qualifying results");
  if (!Array.isArray(race.results)) {
    throw new Error("Unexpected qualifying response from f1api.dev.");
  }

  const ranked = race.results.map((value) => {
    const item = object(value, "qualifying result");
    const driver = object(item.driver, "driver");
    const team = object(item.team, "team");
    return {
      driver: parseDriver({
        ...driver,
        driverId: item.driverId ?? driver.driverId,
      }),
      constructor: parseConstructor(
        { ...team, teamId: item.teamId ?? team.teamId },
        item.teamId,
      ),
      lapTime:
        parseLapTime(item.q3) ??
        parseLapTime(item.q2) ??
        parseLapTime(item.q1),
      gridPosition:       Number(optionalText(item.gridPosition)) || Number.MAX_SAFE_INTEGER,
    };
  });

  ranked.sort(
    (left, right) =>
      (left.lapTime ?? Number.MAX_SAFE_INTEGER) -
        (right.lapTime ?? Number.MAX_SAFE_INTEGER) ||
      left.gridPosition - right.gridPosition,
  );

  return ranked.map((item, index) => ({
    driver: item.driver,
    constructor: item.constructor,
    position: String(index + 1),
  }));
}

function parseDriverStandings(payload: unknown): Standing[] {
  const root = object(payload, "driver standings");
  if (!Array.isArray(root.drivers_championship)) {
    throw new Error("Unexpected driver standings response from f1api.dev.");
  }
  return root.drivers_championship.map((value) => {
    const item = object(value, "driver standing");
    const driver = object(item.driver, "driver");
    const team = parseConstructor(item.team, item.teamId);
    return {
      position: optionalText(item.position),
      positionText: optionalText(item.position),
      points: optionalText(item.points),
      wins: optionalText(item.wins),
      driver: parseDriver({ ...driver, driverId: item.driverId ?? driver.driverId }),
      constructor: undefined,
      constructors: [team],
    };
  });
}

function parseConstructorStandings(payload: unknown): Standing[] {
  const root = object(payload, "constructor standings");
  if (!Array.isArray(root.constructors_championship)) {
    throw new Error("Unexpected constructor standings response from f1api.dev.");
  }
  return root.constructors_championship.map((value) => {
    const item = object(value, "constructor standing");
    return {
      position: optionalText(item.position),
      positionText: optionalText(item.position),
      points: optionalText(item.points),
      wins: optionalText(item.wins),
      constructor: parseConstructor(item.team, item.teamId),
      constructors: [],
    };
  });
}

function parseDrivers(payload: unknown): Driver[] {
  const root = object(payload, "drivers");
  if (!Array.isArray(root.drivers)) {
    throw new Error("Unexpected drivers response from f1api.dev.");
  }
  return root.drivers.map(parseDriver);
}

function parseConstructors(payload: unknown): Constructor[] {
  const root = object(payload, "teams");
  if (!Array.isArray(root.teams)) {
    throw new Error("Unexpected teams response from f1api.dev.");
  }
  return root.teams.map((value) => parseConstructor(value));
}

function parsePayloadRace(value: unknown): JsonObject {
  const root = object(value, "race data");
  const race = root.races;
  if (Array.isArray(race)) {
    if (!race.length) throw new Error("f1api.dev returned no race data.");
    return object(race[0], "race data");
  }
  return object(race, "race data");
}

async function fetchJson(
  url: string,
  fetcher: Fetcher,
  provider = "f1api.dev",
  headers: HeadersInit = { Accept: "application/json" },
): Promise<unknown> {
  let response: Response;
  try {
    response = await fetcher(url, {
      cache: "no-store",
      headers,
      signal: AbortSignal.timeout(15_000),
    });
  } catch (error) {
    const detail =
      error instanceof Error && error.name === "TimeoutError"
        ? "request timed out"
        : "could not be reached";
    throw new ProviderHttpError(`${provider} ${detail}.`, provider, null, {
      cause: error,
    });
  }

  const contentType = response.headers.get("content-type")?.toLowerCase() ?? "";
  if (!response.ok) {
    throw new ProviderHttpError(
      `${provider} returned HTTP ${response.status}${response.status === 403 ? " (possible Cloudflare challenge)" : ""}.`,
      provider,
      response.status,
      undefined,
      response.headers.get("retry-after"),
    );
  }
  if (!contentType.includes("application/json")) {
    throw new ProviderHttpError(
      `${provider} returned ${contentType || "an unknown content type"} instead of JSON.`,
      provider,
      response.status,
    );
  }
  try {
    return await response.json();
  } catch (error) {
    throw new ProviderHttpError(
      `${provider} returned invalid JSON.`,
      provider,
      response.status,
      { cause: error },
    );
  }
}

async function optionalRacePayload(
  url: string,
  fetchRequest: (url: string) => Promise<unknown>,
): Promise<unknown | null> {
  try {
    const payload = await fetchRequest(url);
    if (isObject(payload) && (payload.races === null || payload.races === undefined)) {
      return null;
    }
    if (isObject(payload) && Array.isArray(payload.races) && !payload.races.length) {
      return null;
    }
    return payload;
  } catch (error) {
    if (error instanceof ProviderHttpError && error.status === 404) return null;
    throw error;
  }
}

export async function fetchJolpicaPayloads(
  year: string,
  fetcher: Fetcher = fetch,
  waiter: ProviderWaiter = wait,
  onEndpointError?: (url: string, error: unknown) => void,
) {
  const base = `https://api.jolpi.ca/ergast/f1/${year}`;
  const endpoints = [
    `${base}.json`,
    `${base}/results.json`,
    `${base}/qualifying.json`,
    `${base}/driverStandings.json`,
    `${base}/constructorStandings.json`,
    `${base}/sprint.json`,
  ];
  const payloads: unknown[] = [];
  let hasRequested = false;

  const fetchPage = async (url: string) => {
    if (hasRequested) await waiter(500);
    hasRequested = true;
    return withProviderRetries(
      "Jolpica",
      () =>
        fetchJson(url, fetcher, "Jolpica", {
          Accept: "application/json",
          "User-Agent":
            "F1AnalyticsDashboard/1.0 (+https://github.com/HenryTea)",
        }),
      waiter,
    );
  };

  for (const endpoint of endpoints) {
    try {
      const pages: unknown[] = [];
      let offset = 0;
      let total: number | null = null;

      do {
        const url = new URL(endpoint);
        url.searchParams.set("limit", "100");
        url.searchParams.set("offset", String(offset));
        const page = await fetchPage(url.toString());
        pages.push(page);

        const root = optionalObject(page);
        const mrData = root ? optionalObject(root.MRData) : null;
        const reportedTotal = mrData ? Number(mrData.total) : Number.NaN;
        total = Number.isFinite(reportedTotal) ? reportedTotal : null;
        offset += 100;
      } while (total !== null && offset < total);

      payloads.push(mergeJolpicaRacePages(pages));
    } catch (error) {
      const url = `${endpoint}?limit=100&offset=0`;
      if (!onEndpointError) throw error;
      onEndpointError(url, error);
      payloads.push(null);
    }
  }

  return payloads;
}

function mergeJolpicaRacePages(pages: unknown[]): unknown {
  const first = pages[0];
  const root = optionalObject(first);
  const firstMrData = root ? optionalObject(root.MRData) : null;
  const firstRaceTable = firstMrData
    ? optionalObject(firstMrData.RaceTable)
    : null;
  if (!first || !firstMrData || !firstRaceTable) return first;

  const racesByRound = new Map<string, JsonObject>();
  for (const page of pages) {
    const pageRoot = optionalObject(page);
    const mrData = pageRoot ? optionalObject(pageRoot.MRData) : null;
    const raceTable = mrData ? optionalObject(mrData.RaceTable) : null;
    if (!raceTable || !Array.isArray(raceTable.Races)) continue;

    for (const value of raceTable.Races) {
      const race = optionalObject(value);
      const round = race ? optionalText(race.round) : null;
      if (!race || !round) continue;
      const existing = racesByRound.get(round);
      if (!existing) {
        racesByRound.set(round, { ...race });
        continue;
      }

      const merged = { ...existing, ...race };
      for (const resultKey of [
        "Results",
        "QualifyingResults",
        "SprintResults",
      ]) {
        const existingResults = existing[resultKey];
        const pageResults = race[resultKey];
        if (Array.isArray(existingResults) || Array.isArray(pageResults)) {
          merged[resultKey] = [
            ...(Array.isArray(existingResults) ? existingResults : []),
            ...(Array.isArray(pageResults) ? pageResults : []),
          ];
        }
      }
      racesByRound.set(round, merged);
    }
  }

  return {
    ...root,
    MRData: {
      ...firstMrData,
      RaceTable: {
        ...firstRaceTable,
        Races: [...racesByRound.values()],
      },
    },
  };
}

export async function fetchF1ApiSeason(
  year: string,
  fetcher: Fetcher = fetch,
  waiter: ProviderWaiter = wait,
): Promise<F1ApiSeasonData> {
  const base = `https://f1api.dev/api/${year}`;
  const warnings: string[] = [];
  let hasRequested = false;
  const fetchRequest = async (url: string) => {
    if (hasRequested) await waiter(1_000);
    hasRequested = true;
    return withProviderRetries("f1api.dev", () => fetchJson(url, fetcher), waiter);
  };
  const optionalEndpoint = async (url: string, label: string) => {
    try {
      return await fetchRequest(url);
    } catch (error) {
      warnings.push(
        `${label} could not be synced: ${
          error instanceof Error ? error.message : "unknown provider error"
        }`,
      );
      return null;
    }
  };
  const schedulePayload = await optionalEndpoint(
    `${base}?limit=100`,
    "Season schedule",
  );
  const driversPayload = await optionalEndpoint(
    `${base}/drivers?limit=100`,
    "Season drivers",
  );
  const constructorsPayload = await optionalEndpoint(
    `${base}/teams?limit=100`,
    "Season teams",
  );
  const driverStandingsPayload = await optionalEndpoint(
    `${base}/drivers-championship?limit=100`,
    "Driver standings",
  );
  const constructorStandingsPayload = await optionalEndpoint(
    `${base}/constructors-championship?limit=100`,
    "Constructor standings",
  );

  if (schedulePayload === null) {
    throw new Error(`f1api.dev could not provide the ${year} season schedule.`);
  }
  const scheduleRoot = object(schedulePayload, "season schedule");
  if (!Array.isArray(scheduleRoot.races)) {
    throw new Error("Unexpected season schedule response from f1api.dev.");
  }
  const schedule = scheduleRoot.races.map(parseScheduleRace);
  if (!schedule.length) {
    throw new Error(`f1api.dev returned no schedule data for ${year}.`);
  }

  const results: Race[] = [];
  const qualifyingResults: Array<{
    round: string;
    results: QualifyingResult[];
  }> = [];
  for (const race of schedule) {
    const raceUrl = `${base}/${encodeURIComponent(race.round)}/race?limit=100`;
    const qualifyingUrl = `${base}/${encodeURIComponent(race.round)}/qualy?limit=100`;
    try {
      const racePayload = await optionalRacePayload(raceUrl, fetchRequest);
      if (racePayload !== null) {
        results.push(parseRaceResults(parsePayloadRace(racePayload)));
      }
    } catch (error) {
      warnings.push(
        `Round ${race.round} results could not be synced: ${
          error instanceof Error ? error.message : "unknown provider error"
        }`,
      );
    }
    try {
      const qualifyingPayload = await optionalRacePayload(
        qualifyingUrl,
        fetchRequest,
      );
      if (qualifyingPayload !== null) {
        const qualifyingRace = parsePayloadRace(qualifyingPayload);
        qualifyingResults.push({
          round: String(qualifyingRace.round ?? race.round),
          results: parseQualifyingResults(qualifyingRace),
        });
      }
    } catch (error) {
      warnings.push(
        `Round ${race.round} qualifying could not be synced: ${
          error instanceof Error ? error.message : "unknown provider error"
        }`,
      );
    }
  }

  const parseOptional = <T>(
    payload: unknown | null,
    label: string,
    parse: (value: unknown) => T,
    empty: T,
  ): T => {
    if (payload === null) return empty;
    try {
      return parse(payload);
    } catch (error) {
      warnings.push(
        `${label} could not be parsed: ${
          error instanceof Error ? error.message : "invalid provider data"
        }`,
      );
      return empty;
    }
  };

  return {
    schedule,
    results,
    qualifyingResults,
    driverStandings: parseOptional(
      driverStandingsPayload,
      "Driver standings",
      parseDriverStandings,
      [],
    ),
    constructorStandings: parseOptional(
      constructorStandingsPayload,
      "Constructor standings",
      parseConstructorStandings,
      [],
    ),
    drivers: parseOptional(driversPayload, "Season drivers", parseDrivers, []),
    constructors: parseOptional(
      constructorsPayload,
      "Season teams",
      parseConstructors,
      [],
    ),
    warnings,
  };
}
