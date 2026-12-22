"use client";

import { useState } from "react";

type DriverAvatarProps = {
  src: string | null;
  name: string;
  accent?: string | null;
  size?: "small" | "large";
};

function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(-2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}

export function DriverAvatar({
  src,
  name,
  accent,
  size = "large",
}: DriverAvatarProps) {
  const [failed, setFailed] = useState(false);
  const dimensions =
    size === "large" ? "h-28 w-28 text-2xl" : "h-12 w-12 text-sm";

  return (
    <span
      className={`relative grid shrink-0 place-items-center overflow-hidden rounded-xl border border-white/[0.08] bg-[#171a20] font-black text-zinc-300 ${dimensions}`}
      style={accent ? { boxShadow: `inset 0 -3px ${accent}` } : undefined}
    >
      {src && !failed ? (
        <img
          alt={name}
          className="h-full w-full object-cover"
          loading="lazy"
          onError={() => setFailed(true)}
          src={src}
        />
      ) : (
        <span aria-label={`${name} initials`}>{initials(name) || "F1"}</span>
      )}
    </span>
  );
}
