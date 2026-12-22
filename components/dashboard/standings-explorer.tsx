"use client";

import { useMemo, useState } from "react";
import { ArrowDownRight, ArrowUpRight, Trophy } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { NationalityFlag } from "@/components/dashboard/nationality-flag";
import { getCountryFlagCode } from "@/lib/nationality";
import type {
  StandingsAnalytics,
  StandingsEntity,
} from "@/lib/analytics/standings";

const fallbackColors = ["#e10600", "#00d2be", "#3671c6", "#ff8700", "#6c98ff"];

function entityColor(entity: StandingsEntity, index: number) {
  return entity.color && /^#[\da-f]{6}$/i.test(entity.color)
    ? entity.color
    : fallbackColors[index % fallbackColors.length];
}

function Card({
  title,
  subtitle,
  children,
  className = "",
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`min-w-0 overflow-hidden rounded-xl border border-white/[0.07] bg-[#101318] ${className}`}>
      <header className="flex min-h-16 items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3 sm:px-5">
        <div>
          <h2 className="text-[12px] font-semibold text-zinc-100">{title}</h2>
          {subtitle && <p className="mt-1 text-[9px] text-zinc-600">{subtitle}</p>}
        </div>
        <span className="text-[8px] font-bold uppercase tracking-[0.16em] text-zinc-600">Season</span>
      </header>
      {children}
    </section>
  );
}

function CustomTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: Array<{ name?: string; value?: number; color?: string }>;
  label?: string | number;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="max-w-56 rounded-lg border border-white/10 bg-[#080a0d] p-3 shadow-xl">
      <p className="mb-2 text-[10px] font-semibold text-zinc-200">{label}</p>
      {payload.slice(0, 8).map((item) => (
        <div className="flex items-center justify-between gap-4 py-0.5" key={item.name}>
          <span className="truncate text-[9px] text-zinc-500">{item.name}</span>
          <span className="font-mono text-[9px] text-zinc-200" style={{ color: item.color }}>
            {Number(item.value ?? 0).toFixed(0)}
          </span>
        </div>
      ))}
    </div>
  );
}

function BumpChart({ analytics }: { analytics: StandingsAnalytics }) {
  const entities = analytics.entities.slice(0, 12);
  const width = 680;
  const height = 280;
  const padding = { left: 26, right: 62, top: 18, bottom: 18 };
  const plotWidth = width - padding.left - padding.right;
  const plotHeight = height - padding.top - padding.bottom;
  const ranks = new Map(entities.map((entity, index) => [entity.id, index + 1]));
  const points = new Map<string, number>();
  const history = analytics.rounds.map((round) => {
    for (const entity of analytics.entities) {
      points.set(entity.id, (points.get(entity.id) ?? 0) + (round.pointsByEntity[entity.id] ?? 0));
    }
    const sorted = [...points.entries()]
      .sort(([idA, pointsA], [idB, pointsB]) => pointsB - pointsA || idA.localeCompare(idB));
    return new Map(sorted.map(([id], rank) => [id, rank + 1]));
  });
  const getY = (rank: number) =>
    padding.top + ((rank - 1) / Math.max(1, analytics.entities.length - 1)) * plotHeight;
  const getX = (index: number) =>
    padding.left + (index / Math.max(1, analytics.rounds.length - 1)) * plotWidth;

  return (
    <div className="overflow-x-auto px-3 py-3">
      {analytics.rounds.length ? (
        <svg aria-label="Championship rank by round" className="min-w-[560px]" role="img" viewBox={`0 0 ${width} ${height}`}>
          {[1, 5, 10, 15, 20].filter((rank) => rank <= analytics.entities.length).map((rank) => (
            <g key={rank}>
              <line x1={padding.left} x2={width - padding.right + 8} y1={getY(rank)} y2={getY(rank)} stroke="rgba(255,255,255,.06)" />
              <text fill="#71717a" fontSize="9" textAnchor="end" x={padding.left - 8} y={getY(rank) + 3}>P{rank}</text>
            </g>
          ))}
          {entities.map((entity, index) => {
            const color = entityColor(entity, index);
            const segmentPoints = history.map((roundRanks, roundIndex) => ({
              x: getX(roundIndex),
              y: getY(roundRanks.get(entity.id) ?? ranks.get(entity.id) ?? index + 1),
            }));
            if (!segmentPoints.length) return null;
            const d = segmentPoints.reduce((path, point, pointIndex) => {
              if (pointIndex === 0) return `M ${point.x} ${point.y}`;
              const prev = segmentPoints[pointIndex - 1];
              const middle = (prev.x + point.x) / 2;
              return `${path} C ${middle} ${prev.y}, ${middle} ${point.y}, ${point.x} ${point.y}`;
            }, "");
            const lastPoint = segmentPoints[segmentPoints.length - 1];
            return (
              <g key={entity.id}>
                <path d={d} fill="none" opacity="0.85" stroke={color} strokeWidth="2" />
                <circle cx={lastPoint.x} cy={lastPoint.y} fill={color} r="3" />
                <text fill={color} fontSize="9" fontWeight="700" x={lastPoint.x + 8} y={lastPoint.y + 3}>
                  {entity.code ?? entity.name.slice(0, 3).toUpperCase()}
                </text>
              </g>
            );
          })}
          {analytics.rounds.map((round, index) => (
            <text fill="#52525b" fontSize="8" textAnchor="middle" x={getX(index)} y={height - 2} key={round.round}>
              R{round.round}
            </text>
          ))}
        </svg>
      ) : (
        <div className="grid h-[280px] place-items-center text-[10px] text-zinc-600">Round history appears after results sync.</div>
      )}
    </div>
  );
}

export function StandingsExplorer({
  analytics,
  season,
}: {
  analytics: StandingsAnalytics;
  season: string;
}) {
  const [showPreviousChampion, setShowPreviousChampion] = useState(false);
  const [activeMetrics, setActiveMetrics] = useState(["wins", "podiums", "pointsFinishes", "poles", "dnfs"]);
  const chartEntities = analytics.entities;
  const chartData = useMemo(() => {
    const totals = new Map<string, number>();
    return analytics.rounds.map((round) => {
      const point: Record<string, string | number> = {
        round: `R${round.round}`,
        race: round.name,
        country: round.country ?? "",
      };
      for (const entity of chartEntities) {
        const next = (totals.get(entity.id) ?? 0) + (round.pointsByEntity[entity.id] ?? 0);
        totals.set(entity.id, next);
        point[entity.id] = next;
      }
      return point;
    });
  }, [analytics.rounds, chartEntities]);
  const leader = chartEntities[0];
  const isChampion = analytics.seasonComplete;
  const metrics = [
    { key: "wins", label: "Wins", color: "#facc15" },
    { key: "podiums", label: "Podiums", color: "#60a5fa" },
    { key: "pointsFinishes", label: "Points", color: "#e4e4e7" },
    { key: "poles", label: "Poles", color: "#c084fc" },
    { key: "dnfs", label: "DNF/DNS", color: "#f87171", negative: true },
  ];
  const statsData = chartEntities.map((entity) => ({
    name: entity.code ?? entity.name.split(" ").slice(-1)[0],
    ...Object.fromEntries(metrics.map((metric) => [
      metric.key,
      metric.negative ? -entity.dnfs : entity[metric.key as keyof StandingsEntity],
    ])),
  }));
  const pointsTotal = chartEntities.reduce((sum, entity) => sum + entity.points, 0);

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[#ff4038]">{season} · Championship data</p>
          <h1 className="mt-1 text-[24px] font-semibold tracking-[-0.04em] text-white">
            {analytics.kind === "driver" ? "Driver Standings" : "Constructor Standings"}
          </h1>
          <p className="mt-1 text-[10px] text-zinc-500">Positions, points trajectory and season performance in one view.</p>
        </div>
        <span className="rounded-full border border-white/[0.08] bg-white/[0.025] px-3 py-1.5 text-[9px] font-semibold text-zinc-400">
          {analytics.kind === "driver" ? "Drivers" : "Constructors"} {chartEntities.length}
        </span>
      </header>

      <div className="grid gap-4 xl:grid-cols-[minmax(290px,0.78fr)_minmax(0,1.85fr)]">
        <div className="space-y-4">
          {leader && (
            <section
              className="relative overflow-hidden rounded-xl border border-white/[0.08] p-5"
              style={{
                background: `radial-gradient(circle at 85% 5%, ${entityColor(leader, 0)}44, transparent 44%), linear-gradient(145deg, #171b22, #0d1015)`,
              }}
            >
              <div className="absolute -right-5 -top-10 text-[128px] font-black italic leading-none opacity-[0.07]" style={{ color: entityColor(leader, 0) }}>
                {leader.code ?? "F1"}
              </div>
              <div className="relative">
                <p className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[0.16em] text-zinc-500">
                  <Trophy size={12} className="text-amber-300" />
                  {isChampion ? `World ${analytics.kind === "driver" ? "Drivers'" : "Constructors'"} Champion` : "Championship Leader"}
                </p>
                <h2 className="mt-6 max-w-[80%] text-[23px] font-semibold leading-tight text-white">{leader.name}</h2>
                {leader.constructorName && <p className="mt-1 text-[10px] text-zinc-400">{leader.constructorName}</p>}
                <div className="mt-5 flex items-end justify-between border-t border-white/[0.08] pt-4">
                  <span className="font-mono text-[30px] font-semibold leading-none text-white">{leader.points.toLocaleString()}<small className="ml-1 text-[10px] text-zinc-500">PTS</small></span>
                  <span className="rounded-md border border-white/10 bg-black/20 px-2 py-1 font-mono text-[10px] text-zinc-300">{leader.wins} WINS</span>
                </div>
              </div>
            </section>
          )}

          <section className="overflow-hidden rounded-xl border border-white/[0.07] bg-[#101318]">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-3.5">
              <div>
                <h2 className="text-[12px] font-semibold text-zinc-100">Standings table</h2>
                <p className="mt-1 text-[9px] text-zinc-600">Gap to P1 · movement vs previous round</p>
              </div>
              <span className="font-mono text-[9px] text-zinc-600">{chartEntities.length} ENTRIES</span>
            </div>
            <div className="max-h-[660px] overflow-auto">
              <table className="w-full text-left">
                <thead className="sticky top-0 bg-[#101318] text-[8px] font-bold uppercase tracking-[0.12em] text-zinc-600">
                  <tr>
                    <th className="px-3 py-2.5">P</th>
                    <th className="px-2 py-2.5">Name</th>
                    <th className="px-2 py-2.5 text-right">Pts</th>
                    <th className="px-2 py-2.5 text-right">Gap</th>
                    <th className="px-3 py-2.5 text-right">Evo.</th>
                  </tr>
                </thead>
                <tbody>
                  {chartEntities.map((entity, index) => {
                    const movement = entity.previousPosition === null ? 0 : entity.previousPosition - entity.position;
                    return (
                      <tr className="border-t border-white/[0.035] hover:bg-white/[0.025]" key={entity.id}>
                        <td className="px-3 py-2.5 font-mono text-[10px] text-zinc-500">{String(entity.position).padStart(2, "0")}</td>
                        <td className="max-w-36 px-2 py-2.5">
                          <div className="flex min-w-0 items-center gap-2">
                            <span className="h-4 w-[3px] shrink-0 rounded-full" style={{ backgroundColor: entityColor(entity, index) }} />
                            <span className="truncate text-[10px] font-semibold text-zinc-200">{entity.name}</span>
                          </div>
                          {entity.constructorName && <span className="ml-5 block truncate text-[8px] text-zinc-600">{entity.constructorName}</span>}
                        </td>
                        <td className="px-2 py-2.5 text-right font-mono text-[10px] font-semibold text-zinc-100">{entity.points.toLocaleString()}</td>
                        <td className="px-2 py-2.5 text-right font-mono text-[9px] text-zinc-500">{entity.gapToLeader ? `-${entity.gapToLeader}` : "—"}</td>
                        <td className="px-3 py-2.5 text-right">
                          {movement > 0 ? <span className="inline-flex items-center text-[9px] text-emerald-400"><ArrowUpRight size={12} />{movement}</span> : movement < 0 ? <span className="inline-flex items-center text-[9px] text-rose-400"><ArrowDownRight size={12} />{Math.abs(movement)}</span> : <span className="text-[9px] text-zinc-600">—</span>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <div className="grid content-start gap-4 lg:grid-cols-2">
          <Card title="Points evolution" subtitle="Cumulative championship points by round">
            <div className="flex items-center gap-2 px-4 pt-3 text-[9px] text-zinc-500">
              <button
                aria-pressed={showPreviousChampion}
                className={`rounded-full border px-2.5 py-1 transition-colors ${showPreviousChampion ? "border-amber-300/30 bg-amber-300/10 text-amber-200" : "border-white/10 text-zinc-500"}`}
                onClick={() => setShowPreviousChampion((value) => !value)}
                type="button"
              >
                Previous season champion
              </button>
            </div>
            <div className="h-[230px] px-2 pb-3 pt-2">
              {chartData.length ? (
                <ResponsiveContainer height="100%" width="100%">
                  <LineChart data={chartData} margin={{ top: 8, right: 8, bottom: 0, left: -22 }}>
                    <CartesianGrid stroke="rgba(255,255,255,.055)" vertical={false} />
                    <XAxis axisLine={false} dataKey="round" tick={{ fill: "#71717a", fontSize: 8 }} tickLine={false} />
                    <YAxis axisLine={false} tick={{ fill: "#71717a", fontSize: 8 }} tickLine={false} />
                    <Tooltip content={<CustomTooltip />} labelFormatter={(_, payload) => payload[0]?.payload?.race ?? ""} />
                    {showPreviousChampion && analytics.previousChampionPoints !== null && <ReferenceLine y={analytics.previousChampionPoints} stroke="#fbbf24" strokeDasharray="4 4" label={{ value: `${analytics.previousChampionPoints} PTS`, fill: "#fbbf24", fontSize: 8 }} />}
                    {chartEntities.map((entity, index) => (
                      <Line connectNulls dataKey={entity.id} dot={false} key={entity.id} name={entity.code ?? entity.name} stroke={entityColor(entity, index)} strokeOpacity={index < 8 ? 0.9 : 0.38} strokeWidth={index < 3 ? 2 : 1.25} type="monotone" />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              ) : <div className="grid h-full place-items-center text-[10px] text-zinc-600">Points trajectory is available after results sync.</div>}
            </div>
          </Card>

          <Card title="Ranking evolution" subtitle="Championship position through the season">
            <BumpChart analytics={analytics} />
          </Card>

          <Card title="Season stats" subtitle="Wins, podiums, points finishes, poles and retirements">
            <div className="flex flex-wrap gap-1.5 px-4 pt-3">
              {metrics.map((metric) => (
                <button
                  aria-pressed={activeMetrics.includes(metric.key)}
                  className={`rounded-md border px-2 py-1 text-[8px] font-semibold transition-opacity ${activeMetrics.includes(metric.key) ? "border-white/10 text-zinc-300" : "border-transparent text-zinc-700 opacity-60"}`}
                  key={metric.key}
                  onClick={() => setActiveMetrics((current) => current.includes(metric.key) ? current.filter((key) => key !== metric.key) : [...current, metric.key])}
                  type="button"
                >
                  <span className="mr-1.5 inline-block h-1.5 w-1.5 rounded-sm" style={{ backgroundColor: metric.color }} />
                  {metric.label}
                </button>
              ))}
            </div>
            <div className="h-[240px] px-2 pb-2 pt-2">
              <ResponsiveContainer height="100%" width="100%">
                <BarChart data={statsData} margin={{ top: 8, right: 4, bottom: 28, left: -24 }}>
                  <CartesianGrid stroke="rgba(255,255,255,.05)" vertical={false} />
                  <XAxis axisLine={false} dataKey="name" interval={0} tick={{ fill: "#71717a", fontSize: 8 }} tickLine={false} angle={-45} textAnchor="end" />
                  <YAxis axisLine={false} tick={{ fill: "#71717a", fontSize: 8 }} tickLine={false} />
                  <ReferenceLine y={0} stroke="rgba(255,255,255,.2)" />
                  <Tooltip content={<CustomTooltip />} />
                  {metrics.filter((metric) => activeMetrics.includes(metric.key)).map((metric) => (
                    <Bar dataKey={metric.key} fill={metric.color} key={metric.key} name={metric.label} radius={metric.negative ? [0, 0, 2, 2] : [2, 2, 0, 0]} />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          </Card>

          <Card title="Points distribution" subtitle={`Season total ${pointsTotal.toLocaleString()} pts · weekend points by round`}>
            <div className="space-y-3 p-4">
              <div>
                <div className="mb-1.5 flex justify-between text-[8px] font-bold uppercase tracking-[0.12em] text-zinc-600"><span>Overall</span><span>{pointsTotal} PTS</span></div>
                <div aria-label="Overall points distribution" className="flex h-3 overflow-hidden rounded-full bg-white/[0.04]">
                  {chartEntities.map((entity, index) => (
                    <span key={entity.id} style={{ width: `${pointsTotal ? (entity.points / pointsTotal) * 100 : 0}%`, background: `repeating-linear-gradient(135deg, ${entityColor(entity, index)}, ${entityColor(entity, index)} 5px, rgba(0,0,0,.2) 5px, rgba(0,0,0,.2) 7px)` }} title={`${entity.name}: ${entity.points}`} />
                  ))}
                </div>
              </div>
              <div className="max-h-[210px] space-y-2 overflow-auto pr-1">
                {analytics.rounds.map((round) => {
                  const total = Object.values(round.pointsByEntity).reduce((sum, value) => sum + value, 0);
                  return (
                    <div className="grid grid-cols-[34px_1fr_30px] items-center gap-2" key={round.round}>
                      <div className="flex items-center gap-1">
                        <NationalityFlag code={getCountryFlagCode(round.country)} nationality={round.country} />
                        <span className="font-mono text-[8px] text-zinc-600">R{round.round}</span>
                      </div>
                      <div aria-label={`${round.name}: ${total} points`} className="flex h-2.5 overflow-hidden rounded-full bg-white/[0.04]">
                        {chartEntities.map((entity, index) => (
                          <span key={entity.id} style={{ width: `${total ? ((round.pointsByEntity[entity.id] ?? 0) / total) * 100 : 0}%`, backgroundColor: entityColor(entity, index) }} title={`${entity.name}: ${round.pointsByEntity[entity.id] ?? 0}`} />
                        ))}
                      </div>
                      <span className="text-right font-mono text-[8px] text-zinc-500">{total}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
