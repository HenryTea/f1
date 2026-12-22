import assert from "node:assert/strict";
import test from "node:test";
import {
  fetchF1ApiSeason,
  fetchJolpicaPayloads,
  ProviderHttpError,
} from "./f1-provider";
import { getSeasonRaceStatus } from "./season-race-status";

function jolpicaPayload() {
  return {
    MRData: {
      RaceTable: { Races: [] },
    },
  };
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "content-type": "application/json; charset=utf-8" },
  });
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

  assert.equal(payloads.length, 5);
  assert.equal(urls.length, 5);
  assert.deepEqual(delays, [500, 500, 500, 500]);
  assert.match(urls[0], /\/2024\.json\?limit=1000$/);
  assert.match(urls[2], /\/2024\/qualifying\.json\?limit=1000$/);
});

test("Jolpica HTML challenge responses fail before JSON parsing", async () => {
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
    () =>
      fetchJolpicaPayloads("2024", fetcher, async () => {}),
    (error: unknown) =>
      error instanceof ProviderHttpError &&
      error.provider === "Jolpica" &&
      error.status === 403 &&
      /HTTP 403/.test(error.message),
  );
  assert.equal(parsed, false);
});

test("Jolpica retries transient failures at most twice", async () => {
  let attempts = 0;
  const delays: number[] = [];
  const fetcher: typeof fetch = async () => {
    attempts += 1;
    return new Response("temporarily unavailable", { status: 503 });
  };

  await assert.rejects(
    () =>
      fetchJolpicaPayloads(
        "2024",
        fetcher,
        async (milliseconds) => {
          delays.push(milliseconds);
        },
      ),
    /HTTP 503/,
  );

  assert.equal(attempts, 3);
  assert.deepEqual(delays, [1_000, 2_000]);
});

test("Jolpica retries transient network errors", async () => {
  let attempts = 0;
  const delays: number[] = [];
  const fetcher: typeof fetch = async () => {
    attempts += 1;
    if (attempts === 1) throw new TypeError("network reset");
    return jsonResponse(jolpicaPayload());
  };

  const payloads = await fetchJolpicaPayloads(
    "2024",
    fetcher,
    async (milliseconds) => {
      delays.push(milliseconds);
    },
  );

  assert.equal(payloads.length, 5);
  assert.equal(attempts, 6);
  assert.deepEqual(delays, [1_000, 500, 500, 500, 500]);
});

test("f1api.dev maps race, qualifying, and championship payloads", async () => {
  const driver = {
    driverId: "driver_one",
    name: "Ava",
    surname: "Racer",
    nationality: "British",
    birthday: "02/01/2000",
    number: 7,
    shortName: "RAC",
    url: "https://example.test/driver",
    image: "https://example.test/driver.png",
  };
  const team = {
    teamId: "team_one",
    teamName: "Example GP",
    nationality: "British",
    url: "https://example.test/team",
  };
  const race = {
    round: 1,
    raceName: "Example Grand Prix",
    url: "https://example.test/race",
    schedule: {
      race: { date: "2024-03-02", time: "15:00:00Z" },
      sprintRace: { date: null, time: null },
    },
    circuit: {
      circuitId: "example",
      circuitName: "Example Circuit",
      country: "United Kingdom",
      city: "Silverstone",
    },
  };
  const responses = new Map<string, unknown>([
    ["https://f1api.dev/api/2024?limit=100", { races: [race] }],
    ["https://f1api.dev/api/2024/drivers?limit=100", { drivers: [driver] }],
    ["https://f1api.dev/api/2024/teams?limit=100", { teams: [team] }],
    [
      "https://f1api.dev/api/2024/drivers-championship?limit=100",
      {
        drivers_championship: [
          {
            position: 1,
            points: 25,
            wins: 1,
            driverId: "driver_one",
            teamId: "team_one",
            driver: {
              name: "Ava",
              surname: "Racer",
              nationality: "British",
              birthday: "02/01/2000",
              number: 7,
              shortName: "RAC",
              url: "https://example.test/driver",
            },
            team,
          },
        ],
      },
    ],
    [
      "https://f1api.dev/api/2024/constructors-championship?limit=100",
      {
        constructors_championship: [
          { position: 1, points: 25, wins: 1, teamId: "team_one", team },
        ],
      },
    ],
    [
      "https://f1api.dev/api/2024/1/race?limit=100",
      {
        races: {
          ...race,
          results: [
            {
              driverId: "driver_one",
              teamId: "team_one",
              position: 1,
              gridPosition: 1,
              points: 25,
              retired: false,
              driver,
              team,
            },
          ],
        },
      },
    ],
    [
      "https://f1api.dev/api/2024/1/qualy?limit=100",
      {
        races: {
          ...race,
          results: [
            {
              driverId: "driver_one",
              teamId: "team_one",
              q1: "1:30.000",
              q2: "1:29.500",
              q3: "1:29.000",
              gridPosition: 1,
              driver,
              team,
            },
          ],
        },
      },
    ],
  ]);
  const fetcher: typeof fetch = async (input) => {
    const url = String(input);
    const payload = responses.get(url);
    return payload === undefined
      ? new Response("Not Found", { status: 404 })
      : jsonResponse(payload);
  };

  const data = await fetchF1ApiSeason("2024", fetcher, async () => {});

  assert.equal(data.schedule[0].circuit.circuitId, "example");
  assert.equal(data.results[0].results[0].driver.driverId, "driver_one");
  assert.equal(data.results[0].results[0].status, "Finished");
  assert.equal(data.qualifyingResults[0].results[0].position, "1");
  assert.equal(data.driverStandings[0].driver?.driverId, "driver_one");
  assert.equal(data.driverStandings[0].points, "25");
  assert.equal(data.constructorStandings[0].constructor?.constructorId, "team_one");
  assert.equal(data.drivers[0].dateOfBirth, "2000-01-02");
});

test("f1api.dev requests are sequential and retry rate limits", async () => {
  const urls: string[] = [];
  const delays: number[] = [];
  let driverAttempts = 0;
  let inFlight = 0;
  let maxInFlight = 0;
  const fetcher: typeof fetch = async (input) => {
    const url = String(input);
    urls.push(url);
    inFlight += 1;
    maxInFlight = Math.max(maxInFlight, inFlight);
    await Promise.resolve();
    inFlight -= 1;

    if (url.endsWith("/2024?limit=100")) {
      return jsonResponse({
        races: [
          {
            round: 1,
            schedule: { race: { date: "2024-03-02", time: "15:00:00Z" } },
            circuit: { circuitId: "example", country: "Example" },
          },
        ],
      });
    }
    if (url.endsWith("/drivers?limit=100") && driverAttempts++ === 0) {
      return new Response("rate limited", {
        status: 429,
        headers: { "retry-after": "0" },
      });
    }
    return new Response("Not Found", { status: 404 });
  };

  await fetchF1ApiSeason(
    "2024",
    fetcher,
    async (milliseconds) => {
      delays.push(milliseconds);
    },
  );

  assert.equal(maxInFlight, 1);
  assert.equal(driverAttempts, 2);
  assert.equal(urls[0], "https://f1api.dev/api/2024?limit=100");
  assert.equal(urls[1], "https://f1api.dev/api/2024/drivers?limit=100");
  assert.equal(urls[2], urls[1]);
  assert.ok(delays.every((milliseconds) => milliseconds >= 1_000));
});

test("season status distinguishes missing past results from upcoming races", () => {
  const now = Date.parse("2026-12-22T12:00:00Z");
  const status = getSeasonRaceStatus(
    [
      { round: "1", date: "2026-03-01", hasResults: true },
      { round: "2", date: "2026-03-08", hasResults: false },
      { round: "3", date: "2027-03-07", hasResults: false },
    ],
    now,
  );

  assert.deepEqual(status.missingCompletedRounds, ["2"]);
  assert.equal(status.completedCount, 1);
  assert.equal(status.upcomingRace?.round, "3");
  assert.deepEqual(
    status.roundStatuses.map(({ status: raceStatus }) => raceStatus),
    ["COMPLETED", "RESULTS PENDING", "NEXT"],
  );
  assert.equal(status.seasonComplete, false);
});

test("season status does not call a recently held race stale during the grace period", () => {
  const status = getSeasonRaceStatus(
    [{ round: "1", date: "2026-12-21", hasResults: false }],
    Date.parse("2026-12-22T12:00:00Z"),
  );

  assert.deepEqual(status.missingCompletedRounds, []);
  assert.equal(status.upcomingRace, null);
  assert.equal(status.roundStatuses[0]?.status, "RESULTS PENDING");
});

test("season status labels later future rounds upcoming and completes synced rounds", () => {
  const status = getSeasonRaceStatus(
    [
      { round: "3", date: "2026-08-01", hasResults: false },
      { round: "1", date: "2026-07-01", hasResults: true },
      { round: "2", date: "2026-07-15", hasResults: false },
    ],
    Date.parse("2026-07-20T12:00:00Z"),
  );

  assert.deepEqual(
    status.roundStatuses.map(({ status: raceStatus }) => raceStatus),
    ["COMPLETED", "RESULTS PENDING", "NEXT"],
  );
});
