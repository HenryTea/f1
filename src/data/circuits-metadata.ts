export type CircuitMetadata = {
  circuitType: "Street circuit" | "Permanent circuit";
  laps: number;
  circuitLengthKm: number;
  raceDistanceKm: number;
  turns: number;
  elevationChangeM: number;
  ianaTimezone: string;
  countryCode: string;
  latitude: number;
  longitude: number;
  svgPath: string;
  viewBox: string;
};

const outline = (svgPath: string): Pick<CircuitMetadata, "svgPath" | "viewBox"> => ({
  svgPath,
  viewBox: "0 0 120 64",
});

export const CIRCUITS_METADATA: Record<string, CircuitMetadata> = {
  bahrain: {
    circuitType: "Permanent circuit", laps: 57, circuitLengthKm: 5.412, raceDistanceKm: 308.238,
    turns: 15, elevationChangeM: 15, ianaTimezone: "Asia/Bahrain", countryCode: "bh",
    latitude: 26.0325, longitude: 50.5106,
    ...outline("M18 36 24 19 47 15 57 23 77 19 93 27 101 41 87 48 66 43 54 53 36 48 25 54 16 46 29 39 47 40 54 31 42 26 31 33Z"),
  },
  jeddah: {
    circuitType: "Street circuit", laps: 50, circuitLengthKm: 6.174, raceDistanceKm: 308.45,
    turns: 27, elevationChangeM: 10, ianaTimezone: "Asia/Riyadh", countryCode: "sa",
    latitude: 21.6319, longitude: 39.1044,
    ...outline("M20 48 18 35 25 31 23 19 34 17 37 26 48 24 47 15 60 13 63 25 76 25 79 17 90 20 88 31 101 36 96 46 84 43 77 51 64 49 59 40 47 43 39 52 28 49Z"),
  },
  albert_park: {
    circuitType: "Street circuit", laps: 58, circuitLengthKm: 5.278, raceDistanceKm: 306.124,
    turns: 14, elevationChangeM: 7, ianaTimezone: "Australia/Melbourne", countryCode: "au",
    latitude: -37.8497, longitude: 144.968,
    ...outline("M24 17 43 14 57 20 78 17 94 26 100 39 91 49 69 50 53 45 37 51 22 43 18 31Z"),
  },
  baku: {
    circuitType: "Street circuit", laps: 51, circuitLengthKm: 6.003, raceDistanceKm: 306.049,
    turns: 20, elevationChangeM: 25, ianaTimezone: "Asia/Baku", countryCode: "az",
    latitude: 40.3725, longitude: 49.8533,
    ...outline("M17 44 24 31 34 33 39 18 51 16 58 25 72 22 77 14 88 18 87 31 102 35 96 46 82 44 72 51 61 43 49 48 40 41 28 50Z"),
  },
  miami: {
    circuitType: "Street circuit", laps: 57, circuitLengthKm: 5.412, raceDistanceKm: 308.326,
    turns: 19, elevationChangeM: 5, ianaTimezone: "America/New_York", countryCode: "us",
    latitude: 25.9581, longitude: -80.2389,
    ...outline("M20 46 17 34 27 26 43 27 50 17 69 18 74 25 93 25 102 36 94 47 77 45 68 52 50 47 36 52Z"),
  },
  monaco: {
    circuitType: "Street circuit", laps: 78, circuitLengthKm: 3.337, raceDistanceKm: 260.286,
    turns: 19, elevationChangeM: 42, ianaTimezone: "Europe/Monaco", countryCode: "mc",
    latitude: 43.7347, longitude: 7.4206,
    ...outline("M16 40 21 28 35 27 38 17 51 16 59 25 73 24 79 17 91 20 96 31 88 38 98 46 85 51 72 44 59 49 47 43 35 50 23 47Z"),
  },
  catalunya: {
    circuitType: "Permanent circuit", laps: 66, circuitLengthKm: 4.657, raceDistanceKm: 307.236,
    turns: 14, elevationChangeM: 30, ianaTimezone: "Europe/Madrid", countryCode: "es",
    latitude: 41.57, longitude: 2.2611,
    ...outline("M23 19 44 16 59 22 73 19 91 25 99 37 91 47 74 44 62 52 49 45 36 51 22 43 18 31Z"),
  },
  villeneuve: {
    circuitType: "Street circuit", laps: 70, circuitLengthKm: 4.361, raceDistanceKm: 305.27,
    turns: 14, elevationChangeM: 5, ianaTimezone: "America/Toronto", countryCode: "ca",
    latitude: 45.5, longitude: -73.5228,
    ...outline("M17 39 27 26 43 24 52 17 67 20 75 29 92 27 101 37 94 47 78 45 65 51 51 44 37 50 22 47Z"),
  },
  red_bull_ring: {
    circuitType: "Permanent circuit", laps: 71, circuitLengthKm: 4.318, raceDistanceKm: 306.452,
    turns: 10, elevationChangeM: 65, ianaTimezone: "Europe/Vienna", countryCode: "at",
    latitude: 47.2197, longitude: 14.7647,
    ...outline("M21 44 24 30 34 24 45 27 54 16 65 19 69 28 81 25 94 31 97 42 83 46 71 39 62 49 49 42 38 50 27 49Z"),
  },
  silverstone: {
    circuitType: "Permanent circuit", laps: 52, circuitLengthKm: 5.891, raceDistanceKm: 306.198,
    turns: 18, elevationChangeM: 11, ianaTimezone: "Europe/London", countryCode: "gb",
    latitude: 52.0786, longitude: -1.0169,
    ...outline("M19 40 25 27 39 22 48 15 60 19 64 27 78 23 92 29 100 40 91 49 75 46 65 52 52 45 39 51 25 47Z"),
  },
  hungaroring: {
    circuitType: "Permanent circuit", laps: 70, circuitLengthKm: 4.381, raceDistanceKm: 306.63,
    turns: 14, elevationChangeM: 27, ianaTimezone: "Europe/Budapest", countryCode: "hu",
    latitude: 47.5789, longitude: 19.2486,
    ...outline("M23 20 41 17 51 24 67 18 84 24 98 34 94 46 78 49 68 42 54 51 42 44 29 49 20 39Z"),
  },
  spa: {
    circuitType: "Permanent circuit", laps: 44, circuitLengthKm: 7.004, raceDistanceKm: 308.052,
    turns: 19, elevationChangeM: 102, ianaTimezone: "Europe/Brussels", countryCode: "be",
    latitude: 50.4372, longitude: 5.9714,
    ...outline("M20 48 16 34 23 24 37 21 43 14 55 17 62 29 77 25 83 16 96 21 101 35 93 47 77 45 66 52 52 44 40 51 30 45Z"),
  },
  zandvoort: {
    circuitType: "Permanent circuit", laps: 72, circuitLengthKm: 4.259, raceDistanceKm: 306.587,
    turns: 14, elevationChangeM: 8, ianaTimezone: "Europe/Amsterdam", countryCode: "nl",
    latitude: 52.3888, longitude: 4.5409,
    ...outline("M20 42 24 29 36 22 48 25 56 16 69 20 72 29 87 25 98 33 95 45 84 51 69 45 56 52 43 45 31 50Z"),
  },
  monza: {
    circuitType: "Permanent circuit", laps: 53, circuitLengthKm: 5.793, raceDistanceKm: 306.72,
    turns: 11, elevationChangeM: 12, ianaTimezone: "Europe/Rome", countryCode: "it",
    latitude: 45.6156, longitude: 9.2811,
    ...outline("M22 21 36 16 47 22 59 17 72 21 77 30 94 28 100 38 91 47 76 45 68 52 55 44 43 50 29 46 20 37Z"),
  },
  marina_bay: {
    circuitType: "Street circuit", laps: 62, circuitLengthKm: 4.94, raceDistanceKm: 306.143,
    turns: 19, elevationChangeM: 5, ianaTimezone: "Asia/Singapore", countryCode: "sg",
    latitude: 1.2914, longitude: 103.864,
    ...outline("M18 42 23 29 37 25 45 17 61 21 65 28 79 25 94 31 101 41 91 49 76 45 66 52 54 45 41 51 29 45Z"),
  },
  suzuka: {
    circuitType: "Permanent circuit", laps: 53, circuitLengthKm: 5.807, raceDistanceKm: 307.471,
    turns: 18, elevationChangeM: 40, ianaTimezone: "Asia/Tokyo", countryCode: "jp",
    latitude: 34.8431, longitude: 136.541,
    ...outline("M19 42 24 30 38 25 47 16 61 19 67 28 82 25 97 33 98 44 84 49 70 44 60 51 49 43 37 50 24 47Z"),
  },
  losail: {
    circuitType: "Permanent circuit", laps: 57, circuitLengthKm: 5.419, raceDistanceKm: 308.611,
    turns: 16, elevationChangeM: 6, ianaTimezone: "Asia/Qatar", countryCode: "qa",
    latitude: 25.49, longitude: 51.4542,
    ...outline("M20 40 26 26 40 22 52 16 65 21 73 28 89 25 98 35 93 47 78 50 67 43 52 51 39 45 27 49Z"),
  },
  americas: {
    circuitType: "Permanent circuit", laps: 56, circuitLengthKm: 5.513, raceDistanceKm: 308.405,
    turns: 20, elevationChangeM: 41, ianaTimezone: "America/Chicago", countryCode: "us",
    latitude: 30.1328, longitude: -97.6411,
    ...outline("M19 45 17 33 26 25 39 28 45 17 60 15 67 24 83 21 96 29 102 41 91 49 76 44 64 52 51 45 38 51 26 48Z"),
  },
  rodriguez: {
    circuitType: "Permanent circuit", laps: 71, circuitLengthKm: 4.304, raceDistanceKm: 305.354,
    turns: 17, elevationChangeM: 2, ianaTimezone: "America/Mexico_City", countryCode: "mx",
    latitude: 19.4042, longitude: -99.0907,
    ...outline("M19 42 24 29 37 24 51 18 64 23 71 30 84 25 98 33 95 45 82 49 69 43 56 51 44 44 32 50Z"),
  },
  interlagos: {
    circuitType: "Permanent circuit", laps: 71, circuitLengthKm: 4.309, raceDistanceKm: 305.879,
    turns: 15, elevationChangeM: 43, ianaTimezone: "America/Sao_Paulo", countryCode: "br",
    latitude: -23.7036, longitude: -46.6997,
    ...outline("M21 46 16 35 22 25 36 21 48 16 60 21 66 29 82 24 97 33 100 43 88 50 73 44 61 52 47 46 35 51Z"),
  },
  vegas: {
    circuitType: "Street circuit", laps: 50, circuitLengthKm: 6.201, raceDistanceKm: 309.958,
    turns: 17, elevationChangeM: 2, ianaTimezone: "America/Los_Angeles", countryCode: "us",
    latitude: 36.1147, longitude: -115.1728,
    ...outline("M19 42 20 30 31 25 43 29 50 18 65 17 72 26 88 23 100 33 96 45 82 49 69 42 57 51 43 45 31 50Z"),
  },
  yas_marina: {
    circuitType: "Permanent circuit", laps: 58, circuitLengthKm: 5.281, raceDistanceKm: 306.183,
    turns: 16, elevationChangeM: 10, ianaTimezone: "Asia/Dubai", countryCode: "ae",
    latitude: 24.4672, longitude: 54.6031,
    ...outline("M19 41 24 28 37 23 49 18 63 22 70 29 85 25 98 34 96 46 82 50 68 44 54 52 41 45 29 50Z"),
  },
  shanghai: {
    circuitType: "Permanent circuit", laps: 56, circuitLengthKm: 5.451, raceDistanceKm: 305.066,
    turns: 16, elevationChangeM: 8, ianaTimezone: "Asia/Shanghai", countryCode: "cn",
    latitude: 31.3389, longitude: 121.22,
    ...outline("M22 44 18 33 25 25 39 22 49 16 63 20 70 28 85 25 98 34 94 46 80 49 68 42 55 52 42 45 31 50Z"),
  },
  imola: {
    circuitType: "Permanent circuit", laps: 63, circuitLengthKm: 4.909, raceDistanceKm: 309.049,
    turns: 19, elevationChangeM: 30, ianaTimezone: "Europe/Rome", countryCode: "it",
    latitude: 44.3439, longitude: 11.7167,
    ...outline("M19 43 23 30 34 25 45 17 59 19 67 27 83 23 98 33 96 45 82 50 68 44 57 52 44 45 31 50Z"),
  },
  madring: {
    circuitType: "Street circuit", laps: 57, circuitLengthKm: 5.474, raceDistanceKm: 312.018,
    turns: 22, elevationChangeM: 30, ianaTimezone: "Europe/Madrid", countryCode: "es",
    latitude: 40.4637, longitude: -3.7492,
    ...outline("M18 41 23 28 37 22 49 17 62 21 68 29 82 25 97 33 101 42 90 49 76 44 65 52 52 45 39 51 26 47Z"),
  },
};

export function getCircuitMetadata(circuitId: string): CircuitMetadata | undefined {
  const normalized = circuitId.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (normalized === "madrid" || normalized === "madring") {
    return CIRCUITS_METADATA.madring;
  }
  return CIRCUITS_METADATA[circuitId];
}
