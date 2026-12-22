const flagCodes: Record<string, string> = {
  American: "us",
  Argentine: "ar",
  Australian: "au",
  Austrian: "at",
  Belgian: "be",
  Brazilian: "br",
  British: "gb",
  Canadian: "ca",
  Chinese: "cn",
  Colombian: "co",
  Danish: "dk",
  Dutch: "nl",
  Finnish: "fi",
  French: "fr",
  German: "de",
  Japanese: "jp",
  Mexican: "mx",
  Monegasque: "mc",
  NewZealander: "nz",
  Polish: "pl",
  Russian: "ru",
  Singaporean: "sg",
  Spanish: "es",
  Swedish: "se",
  Swiss: "ch",
  Thai: "th",
  Venezuelan: "ve",
};

const countryFlagCodes: Record<string, string> = {
  Australia: "au",
  Austria: "at",
  Azerbaijan: "az",
  Bahrain: "bh",
  Belgium: "be",
  Brazil: "br",
  Canada: "ca",
  China: "cn",
  France: "fr",
  Germany: "de",
  Hungary: "hu",
  Italy: "it",
  Japan: "jp",
  Mexico: "mx",
  Monaco: "mc",
  Netherlands: "nl",
  Qatar: "qa",
  Singapore: "sg",
  Spain: "es",
  "Saudi Arabia": "sa",
  "United Arab Emirates": "ae",
  "United Kingdom": "gb",
  "United States": "us",
};

export function getNationalityFlagCode(nationality: string | null) {
  if (!nationality) return null;
  return flagCodes[nationality.replace(/\s+/g, "")] ?? null;
}

export function getCountryFlagCode(country: string | null) {
  if (!country) return null;
  return countryFlagCodes[country] ?? null;
}
