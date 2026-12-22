import assert from "node:assert/strict";
import test from "node:test";
import { strToU8, zipSync } from "fflate";
import {
  fetchF1ApiSeason,
  fetchJolpicaPayloads,
  ProviderHttpError,
} from "./f1-provider";
import {
  fetchF1DbSeason,
  mergeSupplementalSeason,
  reconcileF1DbSeason,
} from "./f1db-provider";
import { getSeasonRaceStatus } from "./season-race-status";

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
}

function jolpicaPayload(total = 0, races: unknown[] = []) {
  return {
    MRData: {
      total: String(total),
      RaceTable: { Races: races },
    },
  };
}

test("Jolpica requests are sequential, delayed, and identify the client", async () => {
  const urls: string[] = [];
  const delays: number[] = [];
  const fetcher: typeof fetch = async (input, init) => {
    urls.push(String(input));
    const headers = new Headers(init?.headers);
    assert.equal(headers.get("accept"), "application/json");
    assert.equal(
      headers.get("user-agent"),
      "F1AnalyticsDashboard/1.0 (+https://github.com/HenryTea)",
    );
    return jsonResponse(jolpicaPayload());
  };

  const payloads = await fetchJolpicaPayloads(
    "2024",
    fetcher,
    async (milliseconds) => {
      delays.push(milliseconds);
    },
  );

  assert.equal(payloads.length, 6);
  assert.equal(urls.length, 6);
  assert.deepEqual(delays, [500, 500, 500, 500, 500]);
  assert.match(urls[0], /\/2024\.json\?limit=100&offset=0$/);
  assert.match(urls[2], /\/2024\/qualifying\.json\?limit=100&offset=0$/);
  assert.match(urls[5], /\/2024\/sprint\.json\?limit=100&offset=0$/);
});

test("Jolpica combines a round split across paginated result pages", async () => {
  const pageDrivers = Array.from({ length: 100 }, (_, index) => ({
    position: String(index + 1),
    Driver: {
      driverId: `driver_${index + 1}`,
      givenName: `Driver ${index + 1}`,
      familyName: "Racer",
    },
  }));
  const racePage = (results: unknown[]) => [
    {
      round: "6",
      raceName: "Example Grand Prix",
      Circuit: { circuitId: "example", circuitName: "Example Circuit", Location: {} },
      Results: results,
    },
  ];
  const requestedOffsets: number[] = [];
  const fetcher: typeof fetch = async (input) => {
    const url = new URL(String(input));
    const offset = Number(url.searchParams.get("offset"));
    if (url.pathname.endsWith("/results.json")) {
      requestedOffsets.push(offset);
      return jsonResponse(
        jolpicaPayload(
          101,
          racePage(
            offset === 0
              ? pageDrivers
              : [
                  {
                    position: "101",
                    Driver: {
                      driverId: "driver_101",
                      givenName: "Driver 101",
                      familyName: "Racer",
                    },
                  },
                ],
          ),
        ),
      );
    }
    return jsonResponse(jolpicaPayload());
  };

  const payloads = await fetchJolpicaPayloads("2024", fetcher, async () => {});
  const resultPayload = payloads[1] as {
    MRData: { RaceTable: { Races: Array<{ Results: unknown[] }> } };
  };

  assert.deepEqual(requestedOffsets, [0, 100]);
  assert.equal(resultPayload.MRData.RaceTable.Races[0]?.Results.length, 101);
});

test("Jolpica rejects Cloudflare HTML before attempting JSON parsing", async () => {
  let parsed = false;
  const fetcher: typeof fetch = async () => {
    const response = new Response("<html>blocked</html>", {
      status: 403,
      headers: { "content-type": "text/html" },
    });
    Object.defineProperty(response, "json", {
      value: async () => {
        parsed = true;
        throw new Error("Unexpected JSON parse");
      },
    });
    return response;
  };

  await assert.rejects(
    () => fetchJolpicaPayloads("2024", fetcher, async () => {}),
    (error: unknown) =>
      error instanceof ProviderHttpError &&
      error.provider === "Jolpica" &&
      error.status === 403,
  );
  assert.equal(parsed, false);
});

test("Jolpica retries transient HTTP and network failures", async () => {
  let attempts = 0;
  const delays: number[] = [];
  const fetcher: typeof fetch = async () => {
    attempts += 1;
    if (attempts === 1) throw new TypeError("network reset");
    if (attempts === 2) return new Response("unavailable", { status: 503 });
    return jsonResponse(jolpicaPayload());
  };

  const payloads = await fetchJolpicaPayloads(
    "2024",
    fetcher,
    async (milliseconds) => {
      delays.push(milliseconds);
    },
  );

  assert.equal(payloads.length, 6);
  assert.equal(attempts, 8);
  assert.deepEqual(delays.slice(0, 2), [1_000, 2_000]);
});

test("f1api.dev fetches sequentially and maps schedule, results, and standings", async () => {
  const calls: string[] = [];
  const delays: number[] = [];
  let activeRequests = 0;
  let maximumActiveRequests = 0;
  const driver = {
    driverId: "example_driver",
    code: "EXA",
    givenName: "Alex",
    familyName: "Example",
    nationality: "British",
  };
  const team = { teamId: "example_team", name: "Example Racing" };
  const race = {
    round: "1",
    raceName: "Example Grand Prix",
    date: "2024-03-03",
    time: "15:00:00Z",
    circuit: {
      circuitId: "example_circuit",
      circuitName: "Example Circuit",
      locality: "Example City",
      country: "Exampleland",
    },
  };
  const payloadFor = (path: string): unknown => {
    if (path === "/api/2024") {
      return { races: [{ ...race, schedule: { race: { date: race.date, time: race.time } } }] };
    }
    if (path.endsWith("/drivers")) return { drivers: [driver] };
    if (path.endsWith("/teams")) return { teams: [team] };
    if (path.endsWith("/drivers-championship")) {
      return {
        drivers_championship: [
          { position: 1, points: 25, wins: 1, driver, team },
        ],
      };
    }
    if (path.endsWith("/constructors-championship")) {
      return {
        constructors_championship: [
          { position: 1, points: 25, wins: 1, team },
        ],
      };
    }
    if (path.endsWith("/race")) {
      return {
        races: {
          ...race,
          results: [
            {
              driver,
              team,
              position: 1,
              points: 25,
              gridPosition: 1,
              laps: 58,
              retired: false,
            },
          ],
        },
      };
    }
    if (path.endsWith("/qualy")) {
      return {
        races: {
          ...race,
          results: [{ driver, team, q3: "1:20.500", gridPosition: 1 }],
        },
      };
    }
    throw new Error(`Unexpected f1api.dev request: ${path}`);
  };
  const fetcher: typeof fetch = async (input) => {
    activeRequests += 1;
    maximumActiveRequests = Math.max(maximumActiveRequests, activeRequests);
    try {
      const url = new URL(String(input));
      calls.push(url.pathname);
      await Promise.resolve();
      return jsonResponse(payloadFor(url.pathname));
    } finally {
      activeRequests -= 1;
    }
  };

  const data = await fetchF1ApiSeason(
    "2024",
    fetcher,
    async (milliseconds) => {
      delays.push(milliseconds);
    },
  );

  assert.equal(maximumActiveRequests, 1);
  assert.equal(calls.length, 7);
  assert.deepEqual(delays, Array(6).fill(1_000));
  assert.equal(data.schedule[0]?.circuit.circuitId, "example_circuit");
  assert.equal(data.results[0]?.results[0]?.driver.driverId, "example_driver");
  assert.equal(data.results[0]?.results[0]?.constructor.constructorId, "example_team");
  assert.equal(data.qualifyingResults[0]?.results[0]?.position, "1");
  assert.equal(data.driverStandings[0]?.points, "25");
  assert.equal(data.constructorStandings[0]?.points, "25");
});

test("F1DB fills missing rounds 6-23 and reconciles driver and team identities", async () => {
  const races = Array.from({ length: 23 }, (_, index) => ({
    id: 1102 + index,
    year: 2024,
    round: index + 1,
    date: `2024-${String(Math.floor(index / 28) + 3).padStart(2, "0")}-${String((index % 28) + 1).padStart(2, "0")}`,
    time: "15:00:00",
    officialName: `Round ${index + 1} Grand Prix`,
    circuitId: "example",
    grandPrixId: "example",
  }));
  const resultRows = races.map((race) => ({
    raceId: race.id,
    year: 2024,
    round: race.round,
    positionNumber: 1,
    positionText: "1",
    driverId: "f1db-driver",
    constructorId: "f1db-team",
    gridPositionNumber: 1,
    laps: 50,
    points: 25,
    reasonRetired: null,
  }));
  const qualifyingRows = races.map((race) => ({
    raceId: race.id,
    year: 2024,
    round: race.round,
    positionNumber: 1,
    driverId: "f1db-driver",
    constructorId: "f1db-team",
  }));
  const jsonFiles: Record<string, unknown[]> = {
    "f1db-races.json": races,
    "f1db-races-race-results.json": resultRows,
    "f1db-races-qualifying-results.json": qualifyingRows,
    "f1db-races-driver-standings.json": [
      {
        year: 2024,
        round: 23,
        positionNumber: 1,
        positionText: "1",
        driverId: "f1db-driver",
        points: 575,
      },
    ],
    "f1db-races-constructor-standings.json": [
      {
        year: 2024,
        round: 23,
        positionNumber: 1,
        positionText: "1",
        constructorId: "f1db-team",
        points: 600,
      },
    ],
    "f1db-seasons-driver-standings.json": [
      {
        year: 2024,
        positionNumber: 1,
        positionText: "1",
        driverId: "f1db-driver",
        points: 575,
      },
    ],
    "f1db-seasons-constructor-standings.json": [
      {
        year: 2024,
        positionNumber: 1,
        positionText: "1",
        constructorId: "f1db-team",
        points: 600,
      },
    ],
    "f1db-drivers.json": [
      {
        id: "f1db-driver",
        firstName: "Ava",
        lastName: "Racer",
        abbreviation: "RAC",
        nationalityCountryId: "britain",
      },
    ],
    "f1db-constructors.json": [
      { id: "f1db-team", name: "Example GP", countryId: "britain" },
    ],
    "f1db-circuits.json": [
      {
        id: "example",
        name: "Example Circuit",
        placeName: "Example City",
        countryId: "britain",
        latitude: 1,
        longitude: 2,
        length: 5,
        turns: 10,
      },
    ],
    "f1db-countries.json": [
      { id: "britain", alpha2Code: "GB", name: "United Kingdom" },
    ],
    "f1db-seasons-entrants-drivers.json": [
      {
        year: 2024,
        driverId: "f1db-driver",
        constructorId: "f1db-team",
      },
    ],
    "f1db-seasons-entrants-constructors.json": [
      { year: 2024, constructorId: "f1db-team" },
    ],
    "f1db-grands-prix.json": [{ id: "example", name: "Example" }],
  };
  const archive = zipSync(
    Object.fromEntries(
      Object.entries(jsonFiles).map(([name, rows]) => [
        name,
        strToU8(JSON.stringify(rows)),
      ]),
    ),
  );
  const fetcher: typeof fetch = async (input) =>
    String(input).includes("/releases/latest")
      ? jsonResponse({
          assets: [
            {
              name: "f1db-json-splitted.zip",
              browser_download_url: "https://downloads.example.test/f1db.zip",
            },
          ],
        })
      : new Response(archive, {
          headers: { "content-type": "application/zip" },
        });

  const f1db = await fetchF1DbSeason("2024", fetcher);
  const preferred = {
    ...f1db,
    schedule: f1db.schedule.slice(0, 5),
    results: f1db.results.slice(0, 5),
    qualifyingResults: f1db.qualifyingResults.slice(0, 5),
    driverStandings: [],
    constructorStandings: [],
    drivers: [
      {
        ...f1db.drivers[0]!,
        driverId: "primary-driver",
      },
    ],
    constructors: [
      {
        ...f1db.constructors[0]!,
        constructorId: "primary-team",
      },
    ],
  };
  const reconciled = reconcileF1DbSeason(f1db, preferred);
  const merged = mergeSupplementalSeason(preferred, reconciled);

  assert.equal(merged.results.length, 23);
  assert.deepEqual(
    merged.results.map((race) => race.round),
    races.map((race) => String(race.round)),
  );
  assert.equal(
    merged.results[5]?.results[0]?.driver.driverId,
    "primary-driver",
  );
  assert.equal(
    merged.results[5]?.results[0]?.constructor.constructorId,
    "primary-team",
  );
  assert.equal(merged.qualifyingResults.length, 23);
  assert.equal(merged.qualifyingResults[5]?.results[0]?.driver.driverId, "primary-driver");
  assert.equal(merged.driverStandings[0]?.points, "575");
  assert.equal(merged.constructorStandings[0]?.points, "600");
  assert.equal(merged.schedule[0]?.circuit.country, "United Kingdom");
});

test("season status identifies missing completed rounds and upcoming rounds", () => {
  const status = getSeasonRaceStatus(
    [
      { round: "1", date: "2026-03-01", hasResults: true },
      { round: "2", date: "2026-03-08", hasResults: false },
      { round: "3", date: "2027-03-07", hasResults: false },
    ],
    Date.parse("2026-12-22T12:00:00Z"),
  );
  assert.deepEqual(status.missingCompletedRounds, ["2"]);
  assert.equal(status.upcomingRace?.round, "3");
  assert.deepEqual(
    status.roundStatuses.map(({ status: raceStatus }) => raceStatus),
    ["COMPLETED", "RESULTS PENDING", "NEXT"],
  );
});
