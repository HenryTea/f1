import assert from "node:assert/strict";
import test from "node:test";
import { getSelectedSeason, seasonHref } from "./season.mjs";

test("keeps a supported season from the URL", () => {
  assert.equal(getSelectedSeason("2024"), "2024");
});

test("uses the first season when the URL parameter is repeated", () => {
  assert.equal(getSelectedSeason(["2025", "2024"]), "2025");
});

test("defaults missing and unsupported seasons to 2026", () => {
  assert.equal(getSelectedSeason(undefined), "2026");
  assert.equal(getSelectedSeason("2022"), "2026");
});

test("keeps the selected season in navigation URLs", () => {
  assert.equal(seasonHref("/schedule", "2024"), "/schedule?season=2024");
});
