import assert from "node:assert/strict";
import test from "node:test";
import { getSelectedSeason, getSupportedSeasons, seasonHref } from "./season.mjs";

test("keeps a supported season from the URL", () => {
  assert.equal(getSelectedSeason("2024"), "2024");
});

test("uses the first season when the URL parameter is repeated", () => {
  assert.equal(getSelectedSeason(["2025", "2024"]), "2025");
});

test("calculates supported seasons through the current year", () => {
  assert.deepEqual(getSupportedSeasons(2027), ["2027", "2026", "2025", "2024", "2023"]);
  assert.deepEqual(getSupportedSeasons(2022), ["2023"]);
});

test("defaults missing and unsupported seasons to the latest supported season", () => {
  assert.equal(getSelectedSeason(undefined, "2025"), "2025");
  assert.equal(getSelectedSeason("2022", "2025"), "2025");
});

test("keeps the selected season in navigation URLs", () => {
  assert.equal(seasonHref("/schedule", "2024"), "/schedule?season=2024");
});
