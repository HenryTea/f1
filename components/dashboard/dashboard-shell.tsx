"use client";

import {
  Activity,
  ChevronDown,
  Flag,
  Gauge,
  LayoutDashboard,
  Menu,
  Rows3,
  Shield,
  Swords,
  Trophy,
  UsersRound,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { getSupportedSeasons, seasonHref } from "@/lib/season.mjs";

type DashboardShellProps = {
  children: ReactNode;
  dataLabel?: string;
  fullBleed?: boolean;
  lastSyncedAgeSeconds?: number | null;
  pageTitle?: string;
  season: string;
};

type NavigationItem = {
  label: string;
  href: string;
  icon: LucideIcon;
};

const navigationItems: NavigationItem[] = [
  { label: "Home", href: "/", icon: LayoutDashboard },
  { label: "Schedule", href: "/schedule", icon: Flag },
  { label: "Results", href: "/results", icon: Rows3 },
  { label: "Driver Standings", href: "/driver-standings", icon: Trophy },
  {
    label: "Constructor Standings",
    href: "/constructor-standings",
    icon: Shield,
  },
  { label: "Drivers", href: "/drivers", icon: UsersRound },
  { label: "Teams", href: "/teams", icon: Gauge },
  { label: "Driver Stats", href: "/driver-stats", icon: Activity },
  { label: "Head To Head", href: "/head-to-head", icon: Swords },
  { label: "Consistency", href: "/consistency", icon: Rows3 },
];

function formatSyncAge(ageSeconds: number) {
  if (ageSeconds < 60) return "moments ago";
  if (ageSeconds < 3600) return `${Math.floor(ageSeconds / 60)}m ago`;
  if (ageSeconds < 86_400) return `${Math.floor(ageSeconds / 3600)}h ago`;
  return `${Math.floor(ageSeconds / 86_400)}d ago`;
}

export function DashboardShell({
  children,
  dataLabel = "Preview data",
  fullBleed = false,
  lastSyncedAgeSeconds = null,
  pageTitle = "Home",
  season,
}: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [syncAgeOffset, setSyncAgeOffset] = useState(0);
  const seasons = getSupportedSeasons();

  useEffect(() => {
    const timer = window.setInterval(() => {
      setSyncAgeOffset((offset) => offset + 60);
    }, 60_000);
    return () => window.clearInterval(timer);
  }, []);

  function changeSeason(nextSeason: string) {
    const params = new URLSearchParams(window.location.search);
    params.set("season", nextSeason);
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  }

  return (
    <div className="flex min-h-screen bg-[#080a0d]">
      {mobileOpen && (
        <button
          aria-label="Close navigation menu"
          className="fixed inset-0 z-40 bg-black/70 backdrop-blur-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
          type="button"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex h-screen flex-col border-r border-white/[0.07] bg-[#0b0d11] transition-all duration-200 lg:sticky lg:top-0 lg:translate-x-0 ${
          collapsed ? "lg:w-[76px]" : "lg:w-[248px]"
        } ${
          mobileOpen
            ? "visible translate-x-0"
            : "invisible -translate-x-full"
        } w-[248px] lg:visible`}
      >
        <div
          className={`flex h-[72px] shrink-0 items-center border-b border-white/[0.07] ${
            collapsed ? "lg:justify-center lg:px-2" : "justify-between px-5"
          } px-5`}
        >
          <Link
            aria-label="Apex F1 Analytics home"
            className="flex min-w-0 items-center gap-3"
            href={seasonHref("/", season)}
            onClick={() => setMobileOpen(false)}
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#e10600] text-xs font-black italic tracking-tighter text-white shadow-[0_0_22px_rgba(225,6,0,0.25)]">
              F1
            </span>
            <span className={collapsed ? "lg:hidden" : "min-w-0"}>
              <span className="block text-[13px] font-bold uppercase tracking-[0.14em] text-zinc-100">
                Apex
              </span>
              <span className="mt-0.5 block text-[9px] font-semibold uppercase tracking-[0.2em] text-zinc-500">
                Race intelligence
              </span>
            </span>
          </Link>
          <button
            aria-label="Close navigation menu"
            className="grid h-9 w-9 place-items-center rounded-lg text-zinc-400 hover:bg-white/[0.06] hover:text-white lg:hidden"
            onClick={() => setMobileOpen(false)}
            type="button"
          >
            <X size={18} />
          </button>
        </div>

        <nav aria-label="Main navigation" className="flex-1 space-y-1 px-3 py-5">
          {navigationItems.map(({ label, href, icon: Icon }) => {
            const active = pathname === href;
            return (
              <Link
                aria-current={active ? "page" : undefined}
                className={`group flex h-10 items-center gap-3 rounded-lg px-3 text-[12px] font-medium transition-colors ${
                  active
                    ? "bg-[#e10600]/[0.12] text-white"
                    : "text-zinc-500 hover:bg-white/[0.045] hover:text-zinc-200"
                } ${collapsed ? "lg:justify-center lg:px-0" : ""}`}
                href={seasonHref(href, season)}
                key={href}
                onClick={() => setMobileOpen(false)}
                title={collapsed ? label : undefined}
              >
                <Icon
                  aria-hidden="true"
                  className={`shrink-0 ${
                    active
                      ? "text-[#ff4038]"
                      : "text-zinc-500 group-hover:text-zinc-300"
                  }`}
                  size={17}
                  strokeWidth={1.8}
                />
                <span className={collapsed ? "lg:sr-only" : ""}>{label}</span>
                {active && (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-[#e10600] lg:hidden" />
                )}
              </Link>
            );
          })}
        </nav>

        <div
          className={`border-t border-white/[0.07] py-4 ${
            collapsed ? "px-2 text-center" : "px-5"
          }`}
        >
          <span className="text-[9px] font-semibold uppercase tracking-[0.18em] text-zinc-600">
            {collapsed ? "APX" : "Independent F1 analytics"}
          </span>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="sticky top-0 z-30 flex h-[72px] items-center justify-between border-b border-white/[0.07] bg-[#080a0d]/90 px-4 backdrop-blur-xl sm:px-7 lg:px-9">
          <div className="flex min-w-0 items-center gap-3">
            <button
              aria-label="Open navigation menu"
              aria-expanded={mobileOpen}
              className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/[0.08] text-zinc-300 hover:bg-white/[0.06] lg:hidden"
              onClick={() => setMobileOpen(true)}
              type="button"
            >
              <Menu size={17} />
            </button>
            <button
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!collapsed}
              className="hidden h-9 w-9 shrink-0 place-items-center rounded-lg border border-white/[0.08] text-zinc-400 hover:bg-white/[0.06] hover:text-white lg:grid"
              onClick={() => setCollapsed((value) => !value)}
              type="button"
            >
              <Menu size={17} />
            </button>
            <div className="min-w-0">
              <p className="truncate text-[14px] font-semibold text-zinc-100">
                {pageTitle}
              </p>
              <p className="hidden text-[10px] text-zinc-600 sm:block">
                Championship overview
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-2 rounded-full border border-white/[0.08] px-3 py-1.5 text-[9px] font-semibold uppercase tracking-[0.12em] text-zinc-500 sm:flex">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-400" />
              {dataLabel}
            </span>
            {lastSyncedAgeSeconds !== null &&
              lastSyncedAgeSeconds !== undefined && (
                <span
                  className="hidden text-[10px] text-zinc-600 md:block"
                  title="Time since the latest successful TiDB sync"
                >
                  Last synced:{" "}
                  {formatSyncAge(lastSyncedAgeSeconds + syncAgeOffset)}
                </span>
              )}
            <label className="relative flex h-9 items-center rounded-lg border border-white/[0.09] bg-[#101318] pl-3 pr-8 text-[11px] font-semibold text-zinc-200 focus-within:border-white/20">
              <span className="sr-only">Select season</span>
              <select
                aria-label="Select season"
                className="absolute inset-0 h-full w-full cursor-pointer appearance-none bg-transparent pl-3 pr-8 opacity-0"
                onChange={(event) => changeSeason(event.target.value)}
                value={season}
              >
                {seasons.map((year) => (
                  <option className="bg-[#101318] text-white" key={year} value={year}>
                    {year}
                  </option>
                ))}
              </select>
              <span aria-hidden="true">{season} Season</span>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-2.5 text-zinc-500"
                size={14}
              />
            </label>
          </div>
        </header>
        <main
          className={
            fullBleed
              ? "h-[calc(100vh-72px)] w-full overflow-hidden"
              : "mx-auto w-full max-w-[1600px] px-4 pb-10 pt-7 sm:px-7 sm:pt-9 lg:px-9"
          }
        >
          {children}
        </main>
      </div>
    </div>
  );
}
