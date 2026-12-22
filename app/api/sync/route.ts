import { NextResponse } from "next/server";
import { isValidSyncSecret, syncSeason } from "@/lib/f1-sync";
import { getSupportedSeasons } from "@/lib/season.mjs";

export const runtime = "nodejs";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

function authorize(request: Request) {
  const expectedSecret = process.env.CRON_SECRET?.trim();
  if (!expectedSecret) {
    return NextResponse.json({ error: "Season sync is not configured." }, { status: 503 });
  }

  const authorization = request.headers.get("authorization");
  const providedSecret = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : null;
  if (!isValidSyncSecret(providedSecret, expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }
  return null;
}

async function performSync(season: string) {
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

export async function GET(request: Request) {
  const authorizationError = authorize(request);
  if (authorizationError) return authorizationError;
  return performSync(String(new Date().getFullYear()));
}

export async function POST(request: Request) {
  const authorizationError = authorize(request);
  if (authorizationError) return authorizationError;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: 'Request body must be JSON, for example {"season":"YYYY"}.' },
      { status: 400 },
    );
  }

  const season =
    typeof body === "object" && body !== null && "season" in body
      ? body.season
      : String(new Date().getFullYear());
  if (
    typeof season !== "string" ||
    !getSupportedSeasons().includes(season)
  ) {
    return NextResponse.json(
      { error: `season must be between 2023 and ${new Date().getFullYear()}.` },
      { status: 400 },
    );
  }

  return performSync(season);
}
