"use client";

import "mapbox-gl/dist/mapbox-gl.css";

import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock3,
  Flag,
  Gauge,
  MapPin,
  Mountain,
  Route,
  Ruler,
  Timer,
  Trophy,
  X,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MapboxMap, { Marker, type MapRef } from "react-map-gl/mapbox";
import type { RaceSessionRow, ScheduleRow, SeasonLoad } from "@/lib/season-data";
import {
  getSeasonRaceStatus,
  type RaceDisplayStatus,
} from "@/lib/season-race-status";
import { getCircuitMetadata } from "@/src/data/circuits-metadata";

type SessionType =
  | "fp1"
  | "fp2"
  | "fp3"
  | "qualifying"
  | "sprint"
  | "sprint_qualifying"
  | "race";

const SESSION_LABELS: Record<SessionType, string> = {
  fp1: "Practice 1",
  fp2: "Practice 2",
  fp3: "Practice 3",
  sprint_qualifying: "Sprint qualifying",
  sprint: "Sprint",
  qualifying: "Qualifying",
  race: "Race",
};

const STATUS_STYLES: Record<string, string> = {
  COMPLETED: "border-emerald-400/20 bg-emerald-400/10 text-emerald-300",
  NEXT: "border-red-400/30 bg-red-500/15 text-red-300",
  UPCOMING: "border-white/[0.09] bg-white/[0.04] text-zinc-400",
  "RESULTS PENDING": "border-amber-400/20 bg-amber-400/10 text-amber-200",
};

type RaceSession = {
  type: SessionType;
  timestamp: string | null;
};

type Race = ScheduleRow & {
  latitude: number | string | null;
  longitude: number | string | null;
};

function finiteCoordinate(
  value: number | string | null | undefined,
  fallback: number,
) {
  const parsed = typeof value === "number" ? value : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function countryFlagCode(race: Race) {
  return getCircuitMetadata(race.circuit_id)?.countryCode ?? null;
}

function formatDate(date: string | null) {
  if (!date) return "Date TBC";
  const parsed = new Date(`${date}T12:00:00`);
  return Number.isNaN(parsed.getTime())
    ? "Date TBC"
    : new Intl.DateTimeFormat(undefined, {
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(parsed);
}

function formatWeekend(race: Race) {
  if (!race.race_date) return "Dates TBC";
  const startDate = race.sprint_date ?? race.race_date;
  return startDate === race.race_date
    ? formatDate(race.race_date)
    : `${formatDate(startDate)} – ${formatDate(race.race_date)}`;
}

function parseSessionDate(value: string | null) {
  if (!value) return null;
  const timestamp = new Date(value.endsWith("Z") ? value : `${value.replace(" ", "T")}Z`);
  return Number.isNaN(timestamp.getTime()) ? null : timestamp;
}

function formatSessionTime(value: string | null, timezone: string) {
  const timestamp = parseSessionDate(value);
  if (!timestamp) return "TBC";
  return new Intl.DateTimeFormat(undefined, {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone,
    timeZoneName: "short",
  }).format(timestamp);
}

function FlagImage({ code, country }: { code: string | null; country: string }) {
  const [failed, setFailed] = useState(false);
  if (!code || failed) {
    return (
      <span
        aria-label={`${country} flag unavailable`}
        className="grid h-6 w-8 shrink-0 place-items-center rounded border border-white/10 bg-white/[0.06] text-[9px] font-bold uppercase text-zinc-400"
      >
        {code?.toUpperCase() ?? country.slice(0, 2).toUpperCase()}
      </span>
    );
  }
  return (
    <img
      alt={`${country} flag`}
      className="h-6 w-8 shrink-0 rounded border border-white/10 object-cover"
      height={24}
      onError={() => setFailed(true)}
      src={`https://flagcdn.com/w80/${code}.png`}
      width={32}
    />
  );
}

function Spec({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof CalendarDays;
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0 rounded-lg border border-white/[0.055] bg-black/15 p-2.5">
      <div className="flex items-center gap-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-zinc-500">
        <Icon aria-hidden="true" size={12} />
        {label}
      </div>
      <p className="mt-1 truncate text-[11px] font-medium text-zinc-200">{value}</p>
    </div>
  );
}

function RaceStatusBadge({ status }: { status: string }) {
  return (
    <span
      className={`inline-flex rounded-full border px-2 py-1 text-[8px] font-bold uppercase tracking-[0.12em] ${STATUS_STYLES[status] ?? STATUS_STYLES.UPCOMING}`}
    >
      {status}
    </span>
  );
}

function MarkerPin({
  active,
  label,
  onClick,
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-label={`Select ${label}`}
      className="group flex flex-col items-center"
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      type="button"
    >
      <span
        className={`mb-1 whitespace-nowrap rounded-md border px-2 py-1 text-[9px] font-semibold shadow-xl backdrop-blur-md transition ${
          active
            ? "border-emerald-300/40 bg-[#07100f]/95 text-emerald-100"
            : "border-white/10 bg-[#0b0d11]/90 text-zinc-200 opacity-80 group-hover:opacity-100"
        }`}
      >
        {label}
      </span>
      <span
        className={`grid h-4 w-4 place-items-center rounded-full border-2 border-[#07100f] ${
          active
            ? "bg-emerald-300 shadow-[0_0_0_5px_rgba(52,211,153,0.16),0_0_24px_rgba(52,211,153,0.7)]"
            : "bg-zinc-100 shadow-[0_0_14px_rgba(255,255,255,0.55)]"
        }`}
      >
        <span className="h-1 w-1 rounded-full bg-[#07100f]" />
      </span>
    </button>
  );
}

export function ScheduleExplorer({
  initialNow,
  raceLoad,
  sessions,
  season,
}: {
  initialNow: number;
  raceLoad: SeasonLoad<ScheduleRow>;
  sessions: RaceSessionRow[];
  season: string;
}) {
  const mapRef = useRef<MapRef>(null);
  const carouselRef = useRef<HTMLDivElement>(null);
  const roundRefs = useRef(new Map<number, HTMLButtonElement>());
  const [now, setNow] = useState(initialNow);
  const [timeMode, setTimeMode] = useState<"local" | "track">("local");
  const [panelOpen, setPanelOpen] = useState(true);
  const [selectedRound, setSelectedRound] = useState<number | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapError, setMapError] = useState<string | null>(null);
  const token = process.env.NEXT_PUBLIC_MAPBOX_TOKEN;
  const races = raceLoad.rows as Race[];
  const roundStatus = useMemo(
    () =>
      getSeasonRaceStatus(
        races.map((race) => ({
          round: String(race.round_number),
          date: race.race_date,
          hasResults: race.result_count > 0,
        })),
        now,
      ),
    [now, races],
  );

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!races.length || selectedRound !== null) return;
    const upcomingRound = roundStatus.upcomingRace?.round;
    const defaultRace =
      races.find((race) => String(race.round_number) === upcomingRound) ??
      races.reduce((latest, race) =>
        race.round_number > latest.round_number ? race : latest,
      );
    setSelectedRound(defaultRace.round_number);
  }, [races, roundStatus.upcomingRace, selectedRound]);

  const selectedRace =
    races.find((race) => race.round_number === selectedRound) ?? null;
  const selectedStatus =
    roundStatus.roundStatuses.find(
      (item) => Number(item.round) === selectedRace?.round_number,
    )?.status ?? "UPCOMING";
  const metadata = selectedRace
    ? getCircuitMetadata(selectedRace.circuit_id)
    : undefined;
  const statusByRound = useMemo(
    () =>
      new Map<number, RaceDisplayStatus>(
        roundStatus.roundStatuses.map(({ round, status }) => [
          Number(round),
          status,
        ] as const),
      ),
    [roundStatus.roundStatuses],
  );
  const sessionsByRace = useMemo(() => {
    const grouped = new Map<number, RaceSession[]>();
    for (const session of sessions) {
      const current = grouped.get(Number(session.race_id)) ?? [];
      current.push({
        type: session.session_type as SessionType,
        timestamp: session.session_at,
      });
      grouped.set(Number(session.race_id), current);
    }
    return grouped;
  }, [sessions]);

  const selectRace = useCallback(
    (race: Race) => {
      setSelectedRound(race.round_number);
      setPanelOpen(true);
      const circuit = getCircuitMetadata(race.circuit_id);
      const center: [number, number] = [
        finiteCoordinate(race.longitude, circuit?.longitude ?? 0),
        finiteCoordinate(race.latitude, circuit?.latitude ?? 20),
      ];
      mapRef.current?.flyTo({
        center,
        zoom: 14,
        pitch: 40,
        duration: 1500,
      });
    },
    [],
  );

  useEffect(() => {
    if (!mapReady || !selectedRace) return;
    const target = getCircuitMetadata(selectedRace.circuit_id);
    mapRef.current?.flyTo({
      center: [
        finiteCoordinate(selectedRace.longitude, target?.longitude ?? 0),
        finiteCoordinate(selectedRace.latitude, target?.latitude ?? 20),
      ],
      zoom: 14,
      pitch: 40,
      duration: 1500,
    });
  }, [mapReady, selectedRace]);

  useEffect(() => {
    if (selectedRound === null) return;
    roundRefs.current.get(selectedRound)?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
      inline: "center",
    });
  }, [selectedRound]);

  const weekendSessions = useMemo(() => {
    if (!selectedRace) return [];
    const stored = sessionsByRace.get(selectedRace.race_id) ?? [];
    const storedByType = new Map(stored.map((session) => [session.type, session]));
    const sprintWeekend =
      Boolean(selectedRace.sprint_date) ||
      storedByType.has("sprint") ||
      storedByType.has("sprint_qualifying");
    const types: SessionType[] = sprintWeekend
      ? ["fp1", "sprint_qualifying", "sprint", "qualifying", "race"]
      : ["fp1", "fp2", "fp3", "qualifying", "race"];
    return types.map((type) => {
      const fromDb = storedByType.get(type)?.timestamp ?? null;
      const fallback =
        type === "race" && selectedRace.race_date && selectedRace.race_time
          ? `${selectedRace.race_date} ${selectedRace.race_time}:00`
          : type === "sprint" &&
              selectedRace.sprint_date &&
              selectedRace.sprint_time
            ? `${selectedRace.sprint_date} ${selectedRace.sprint_time}:00`
            : null;
      return { type, timestamp: fromDb ?? fallback };
    });
  }, [selectedRace, sessionsByRace]);

  const scrollCarousel = (direction: -1 | 1) => {
    carouselRef.current?.scrollBy({
      left: direction * Math.max(260, carouselRef.current.clientWidth * 0.75),
      behavior: "smooth",
    });
  };

  if (raceLoad.status === "unavailable") {
    return (
      <div className="grid h-full place-items-center bg-[#07090c] p-6">
        <div className="max-w-md rounded-2xl border border-white/10 bg-[#111419] p-7 text-center">
          <Flag className="mx-auto text-zinc-500" size={24} />
          <h2 className="mt-4 text-lg font-semibold text-zinc-100">
            Schedule unavailable
          </h2>
          <p className="mt-2 text-sm leading-6 text-zinc-500">
            Race data could not be loaded from TiDB. Sync this season or check
            the database connection, then reload the explorer.
          </p>
        </div>
      </div>
    );
  }

  return (
    <section
      aria-label={`${season} Formula 1 schedule map`}
      className="relative h-full w-full overflow-hidden bg-[#07090c]"
    >
      {!token || mapError ? (
        <div className="grid h-full place-items-center bg-[radial-gradient(ellipse_at_50%_45%,rgba(35,48,53,0.5),transparent_55%)] p-6">
          <div className="max-w-md rounded-2xl border border-white/10 bg-[#111419]/95 p-7 text-center shadow-2xl backdrop-blur-xl">
            <MapPin className="mx-auto text-emerald-300" size={25} />
            <h2 className="mt-4 text-lg font-semibold text-zinc-100">
              {token ? "Map could not be loaded" : "Mapbox token required"}
            </h2>
            <p className="mt-2 text-sm leading-6 text-zinc-500">
              {token
                ? "The interactive map is temporarily unavailable. Your race schedule remains below."
                : "Set NEXT_PUBLIC_MAPBOX_TOKEN to enable the interactive circuit map."}
            </p>
            {mapError && (
              <p className="mt-3 text-xs text-zinc-600">{mapError}</p>
            )}
          </div>
        </div>
      ) : (
        <MapboxMap
          ref={mapRef}
          initialViewState={{
            longitude: 8,
            latitude: 25,
            zoom: 1.25,
            pitch: 0,
          }}
          mapboxAccessToken={token}
          mapStyle="mapbox://styles/mapbox/navigation-night-v1"
          onError={(event) => setMapError(event.error.message)}
          onLoad={() => setMapReady(true)}
          reuseMaps
        >
          {races.map((race) => {
            const circuit = getCircuitMetadata(race.circuit_id);
            const longitude = finiteCoordinate(
              race.longitude,
              circuit?.longitude ?? 0,
            );
            const latitude = finiteCoordinate(
              race.latitude,
              circuit?.latitude ?? 20,
            );
            const isActive = selectedRound === race.round_number;
            return (
              <Marker
                anchor="bottom"
                key={race.race_id}
                latitude={latitude}
                longitude={longitude}
              >
                <MarkerPin
                  active={isActive}
                  label={race.country ?? race.circuit_name}
                  onClick={() => selectRace(race)}
                />
              </Marker>
            );
          })}
        </MapboxMap>
      )}

      {!panelOpen && selectedRace && (
        <button
          className="absolute left-4 top-4 z-10 flex items-center gap-2 rounded-xl border border-white/10 bg-[#0b0e12]/90 px-3 py-2.5 text-xs font-semibold text-zinc-100 shadow-xl backdrop-blur-md"
          onClick={() => setPanelOpen(true)}
          type="button"
        >
          <Flag className="text-emerald-300" size={14} />
          R{selectedRace.round_number} · {selectedRace.country ?? selectedRace.circuit_name}
        </button>
      )}

      {panelOpen && selectedRace && (
        <aside className="absolute left-4 top-4 z-10 flex max-h-[calc(100%-160px)] w-[340px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-white/[0.11] bg-[#0b0e12]/95 shadow-[0_18px_70px_rgba(0,0,0,0.55)] backdrop-blur-md">
          <div className="shrink-0 border-b border-white/[0.07] p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-white/10 bg-white/[0.045] font-mono text-xs font-bold text-zinc-200">
                  R{String(selectedRace.round_number).padStart(2, "0")}
                </span>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <RaceStatusBadge status={selectedStatus} />
                    {selectedRace.sprint_date && (
                      <span className="rounded-full border border-violet-300/20 bg-violet-300/10 px-2 py-1 text-[8px] font-bold uppercase tracking-wider text-violet-200">
                        Sprint
                      </span>
                    )}
                  </div>
                  <h2 className="mt-2 truncate text-[17px] font-bold leading-tight text-white">
                    {selectedRace.country ?? selectedRace.circuit_name}
                  </h2>
                  <p className="mt-1 truncate text-[10px] text-zinc-500">
                    {selectedRace.name}
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <FlagImage
                  code={countryFlagCode(selectedRace)}
                  country={selectedRace.country ?? "Race"}
                />
                <button
                  aria-label="Close race details"
                  className="grid h-8 w-8 place-items-center rounded-lg text-zinc-500 hover:bg-white/[0.07] hover:text-white"
                  onClick={() => setPanelOpen(false)}
                  type="button"
                >
                  <X size={15} />
                </button>
              </div>
            </div>
          </div>

          <div className="min-h-0 space-y-4 overflow-y-auto p-4">
            {selectedStatus === "COMPLETED" && selectedRace.winner ? (
              <div className="rounded-xl border border-emerald-400/15 bg-emerald-400/[0.055] p-3">
                <div className="mb-2 flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                  <Trophy size={12} /> Race podium
                </div>
                <div className="flex items-center gap-2 text-[10px] text-zinc-200">
                  <span className="font-mono text-emerald-300">1</span>
                  <span className="truncate font-semibold">{selectedRace.winner}</span>
                  {selectedRace.second_place && (
                    <>
                      <span className="ml-auto font-mono text-zinc-500">2</span>
                      <span className="max-w-[90px] truncate">{selectedRace.second_place}</span>
                    </>
                  )}
                  {selectedRace.third_place && (
                    <>
                      <span className="ml-auto font-mono text-zinc-500">3</span>
                      <span className="max-w-[90px] truncate">{selectedRace.third_place}</span>
                    </>
                  )}
                </div>
                <Link
                  className="mt-2 inline-flex text-[9px] font-semibold text-emerald-300 hover:text-emerald-200"
                  href={`/results?season=${season}`}
                >
                  View race results →
                </Link>
              </div>
            ) : selectedStatus === "RESULTS PENDING" ? (
              <div className="rounded-xl border border-amber-300/15 bg-amber-300/[0.06] p-3 text-[10px] leading-5 text-amber-100/80">
                Results for this past round have not synced yet. Its status will
                update after the next successful data sync.
                <Link
                  className="ml-1 font-semibold text-amber-200 underline decoration-amber-200/30 underline-offset-2"
                  href={`/results?season=${season}`}
                >
                  Check results
                </Link>
              </div>
            ) : null}

            <div className="grid grid-cols-2 gap-2">
              <Spec icon={CalendarDays} label="Weekend" value={formatWeekend(selectedRace)} />
              <Spec
                icon={MapPin}
                label="Location"
                value={`${selectedRace.locality ?? "TBC"}, ${selectedRace.country ?? "TBC"}`}
              />
              <Spec
                icon={Gauge}
                label="Circuit"
                value={metadata?.circuitType ?? "Circuit"}
              />
              <Spec
                icon={Flag}
                label="Laps"
                value={metadata ? String(metadata.laps) : "TBC"}
              />
              <Spec
                icon={Ruler}
                label="Circuit length"
                value={metadata ? `${metadata.circuitLengthKm.toFixed(3)} km` : "TBC"}
              />
              <Spec
                icon={Route}
                label="Race distance"
                value={metadata ? `${metadata.raceDistanceKm.toFixed(3)} km` : "TBC"}
              />
              <Spec
                icon={Timer}
                label="Turns"
                value={metadata ? String(metadata.turns) : "TBC"}
              />
              <Spec
                icon={Mountain}
                label="Elevation"
                value={metadata ? `${metadata.elevationChangeM} m` : "TBC"}
              />
            </div>

            <div>
              <div className="mb-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[10px] font-bold uppercase tracking-[0.15em] text-zinc-300">
                  <Clock3 className="text-zinc-500" size={13} />
                  Weekend schedule
                </div>
                <div
                  aria-label="Session time zone"
                  className="flex rounded-md border border-white/[0.08] bg-black/20 p-0.5"
                >
                  {(["local", "track"] as const).map((mode) => (
                    <button
                      aria-pressed={timeMode === mode}
                      className={`rounded px-2 py-1 text-[8px] font-semibold transition ${
                        timeMode === mode
                          ? "bg-white/[0.11] text-white"
                          : "text-zinc-500 hover:text-zinc-300"
                      }`}
                      key={mode}
                      onClick={() => setTimeMode(mode)}
                      type="button"
                    >
                      {mode === "local" ? "Your time" : "Track time"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="space-y-1">
                {weekendSessions.map((session) => {
                  const isRace = session.type === "race";
                  const timezone =
                    timeMode === "track" && metadata
                      ? metadata.ianaTimezone
                      : undefined;
                  return (
                    <div
                      className={`flex items-center justify-between gap-3 rounded-lg px-2.5 py-2 ${
                        isRace
                          ? "border border-red-400/10 bg-red-500/[0.09]"
                          : "border border-transparent bg-white/[0.025]"
                      }`}
                      key={session.type}
                    >
                      <span
                        className={`text-[10px] font-medium ${isRace ? "text-red-200" : "text-zinc-400"}`}
                      >
                        {SESSION_LABELS[session.type]}
                      </span>
                      <span
                        className={`text-right text-[9px] tabular-nums ${isRace ? "text-zinc-200" : "text-zinc-500"}`}
                      >
                        {formatSessionTime(
                          session.timestamp,
                          timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone,
                        )}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>
      )}

      <div className="absolute bottom-4 left-4 right-4 z-10">
        {races.length ? (
          <div className="rounded-2xl border border-white/[0.1] bg-[#090c10]/90 p-2.5 shadow-[0_14px_50px_rgba(0,0,0,0.45)] backdrop-blur-xl">
            <div className="mb-2 flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <span className="text-[9px] font-bold uppercase tracking-[0.18em] text-zinc-400">
                  {season} race calendar
                </span>
                <span className="text-[9px] text-zinc-600">
                  {races.length} rounds
                </span>
              </div>
              <div className="flex gap-1">
                <button
                  aria-label="Scroll rounds left"
                  className="grid h-7 w-7 place-items-center rounded-lg border border-white/[0.08] text-zinc-400 hover:bg-white/[0.07] hover:text-white"
                  onClick={() => scrollCarousel(-1)}
                  type="button"
                >
                  <ArrowLeft size={13} />
                </button>
                <button
                  aria-label="Scroll rounds right"
                  className="grid h-7 w-7 place-items-center rounded-lg border border-white/[0.08] text-zinc-400 hover:bg-white/[0.07] hover:text-white"
                  onClick={() => scrollCarousel(1)}
                  type="button"
                >
                  <ArrowRight size={13} />
                </button>
              </div>
            </div>
            <div
              className="flex snap-x snap-mandatory gap-2 overflow-x-auto scroll-smooth pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
              ref={carouselRef}
            >
              {races.map((race) => {
                const circuit = getCircuitMetadata(race.circuit_id);
                const status = statusByRound.get(race.round_number) ?? "UPCOMING";
                const active = selectedRound === race.round_number;
                return (
                  <button
                    aria-pressed={active}
                    className={`relative flex h-[94px] w-[222px] shrink-0 snap-start flex-col justify-between overflow-hidden rounded-xl border p-2.5 text-left transition ${
                      active
                        ? "border-white/50 bg-white/[0.09]"
                        : "border-white/[0.07] bg-[#111419]/80 hover:border-white/20 hover:bg-white/[0.055]"
                    }`}
                    data-round={race.round_number}
                    key={race.race_id}
                    onClick={() => selectRace(race)}
                    ref={(node) => {
                      if (node) roundRefs.current.set(race.round_number, node);
                      else roundRefs.current.delete(race.round_number);
                    }}
                    type="button"
                  >
                    <div className="flex items-center gap-1.5">
                      <span className="font-mono text-[9px] font-bold text-zinc-300">
                        R{String(race.round_number).padStart(2, "0")}
                      </span>
                      {race.sprint_date && (
                        <span className="rounded bg-violet-300/10 px-1.5 py-0.5 text-[7px] font-bold uppercase tracking-wide text-violet-200">
                          Sprint
                        </span>
                      )}
                      <span
                        className={`ml-auto h-1.5 w-1.5 rounded-full ${
                          status === "COMPLETED"
                            ? "bg-emerald-300"
                            : status === "NEXT"
                              ? "bg-red-400"
                              : status === "RESULTS PENDING"
                                ? "bg-amber-300"
                                : "bg-zinc-600"
                        }`}
                      />
                    </div>
                    <div className="flex min-w-0 items-center gap-2">
                      <FlagImage
                        code={countryFlagCode(race)}
                        country={race.country ?? "Race"}
                      />
                      <div className="min-w-0">
                        <p className="truncate text-[10px] font-semibold text-zinc-100">
                          {race.country ?? race.circuit_name}
                        </p>
                        <p className="mt-0.5 truncate text-[8px] text-zinc-500">
                          {formatWeekend(race)}
                        </p>
                      </div>
                    </div>
                    {circuit && (
                      <svg
                        aria-hidden="true"
                        className="pointer-events-none absolute bottom-2 right-2 h-8 w-[68px] opacity-75"
                        fill="none"
                        viewBox={circuit.viewBox}
                      >
                        <path
                          d={circuit.svgPath}
                          stroke="white"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2.2"
                        />
                      </svg>
                    )}
                    <span className="sr-only">{status}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-white/10 bg-[#0b0e12]/90 p-4 text-center text-xs text-zinc-500 backdrop-blur">
            No race calendar found for {season}. Sync the season to populate
            the map.
          </div>
        )}
      </div>
    </section>
  );
}
