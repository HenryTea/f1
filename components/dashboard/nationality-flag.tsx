"use client";

import { useState } from "react";

export function NationalityFlag({
  code,
  nationality,
}: {
  code: string | null;
  nationality: string | null;
}) {
  const [failed, setFailed] = useState(false);

  if (!code || failed) {
    return (
      <span className="rounded border border-white/[0.08] bg-white/[0.04] px-1.5 py-0.5 text-[8px] font-semibold uppercase tracking-wide text-zinc-500">
        {nationality ?? "N/A"}
      </span>
    );
  }

  return (
    <img
      alt={`${nationality ?? "Driver"} flag`}
      className="h-3 w-5 rounded-[2px] object-cover"
      height={12}
      loading="lazy"
      onError={() => setFailed(true)}
      src={`https://flagcdn.com/w40/${code}.png`}
      width={20}
    />
  );
}
