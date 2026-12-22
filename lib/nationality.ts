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

export function getNationalityFlagCode(nationality: string | null) {
  if (!nationality) return null;
  return flagCodes[nationality.replace(/\s+/g, "")] ?? null;
}
