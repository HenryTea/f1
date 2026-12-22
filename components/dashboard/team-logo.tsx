"use client";

import { useState } from "react";

export function TeamLogo({
  name,
  src,
  color,
}: {
  name: string;
  src: string | null;
  color: string | null;
}) {
  const [failed, setFailed] = useState(false);
  const monogram = name
    .split(/\s+/)
    .filter(Boolean)
    .map((part) => part[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();

  return (
    <span
      className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-xl border border-white/[0.08] bg-[#171a20] text-[13px] font-black italic text-zinc-200"
      style={
        color
          ? {
              color,
              boxShadow: `inset 0 -3px ${color}`,
            }
          : undefined
      }
    >
      {src && !failed ? (
        <img
          alt={`${name} logo`}
          className="h-full w-full object-contain p-2"
          loading="lazy"
          onError={() => setFailed(true)}
          src={src}
        />
      ) : (
        <span aria-label={`${name} monogram`}>{monogram || "F1"}</span>
      )}
    </span>
  );
}
