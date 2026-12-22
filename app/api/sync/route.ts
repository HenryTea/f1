import { NextResponse } from "next/server";
import { isValidSyncSecret, syncSeason } from "@/lib/f1-sync";
import { SUPPORTED_SEASONS } from "@/lib/season.mjs";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  const expectedSecret = process.env.SYNC_SECRET?.trim();
  if (!expectedSecret) {
    return NextResponse.json(
      { error: "Season sync is not configured. Set SYNC_SECRET on the server." },
      { status: 503 },
    );
  }

  const authorization = request.headers.get("authorization");
  const providedSecret = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : null;
  if (!isValidSyncSecret(providedSecret, expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Request body must be JSON, for example {"season":"2026"}.' },
      { status: 400 },
    );
  }

  const season =
    typeof body === "object" && body !== null && "season" in body
      ? body.season
      : undefined;
  if (
    typeof season !== "string" ||
    !SUPPORTED_SEASONS.includes(season)
  ) {
    return NextResponse.json(
      { error: `season must be one of: ${SUPPORTED_SEASONS.join(", ")}.` },
      { status: 400 },
    );
  }

  try {
    const result = await syncSeason(season);
    return NextResponse.json(result);
  } catch (error) {
    console.error(`Season ${season} sync failed.`, error);
    const message =
      error instanceof Error ? error.message : "Season synchronization failed.";
    const status = message.includes("Missing required database configuration")
      ? 503
      : message.includes("Jolpica") || message.includes("f1api.dev")
        ? 502
        : 500;
    return NextResponse.json({ error: message }, { status });
  }
}
