"use client";

import { useEffect, useState } from "react";

type LiveRaceCountdownProps = {
  targetDateTime: string | null;
  seasonComplete: boolean;
  dataIncomplete?: boolean;
};

function formatCountdown(milliseconds: number) {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const days = Math.floor(seconds / 86_400);
  const hours = Math.floor((seconds % 86_400) / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  return [days, hours, minutes, remainingSeconds]
    .map((part) => String(part).padStart(2, "0"))
    .join(" : ");
}

export function LiveRaceCountdown({
  targetDateTime,
  seasonComplete,
  dataIncomplete = false,
}: LiveRaceCountdownProps) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, []);

  if (seasonComplete) {
    return <span>Season completed / Off-season</span>;
  }
  if (dataIncomplete) {
    return <span>Results data incomplete</span>;
  }
  if (!targetDateTime) {
    return <span>Date to be confirmed</span>;
  }
  if (now === null) {
    return <span aria-label="Countdown loading">—</span>;
  }

  const remaining = Date.parse(targetDateTime) - now;
  if (!Number.isFinite(remaining)) {
    return <span>Date to be confirmed</span>;
  }
  if (remaining <= 0) {
    return <span>Race weekend underway</span>;
  }

  return (
    <span aria-label="Time until race">
      {formatCountdown(remaining)}
    </span>
  );
}
