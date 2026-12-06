import { getAuth } from "@repo/api/auth";
import { isDatabaseConfigured } from "@repo/db";
import { toNextJsHandler } from "better-auth/next-js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function dbUnconfiguredResponse(): Response {
  return Response.json(
    { error: "Database belum dikonfigurasi (.env)" },
    { status: 503 },
  );
}

export async function GET(request: Request): Promise<Response> {
  if (!isDatabaseConfigured()) {
    return dbUnconfiguredResponse();
  }
  return toNextJsHandler(getAuth()).GET(request);
}

export async function POST(request: Request): Promise<Response> {
  if (!isDatabaseConfigured()) {
    return dbUnconfiguredResponse();
  }
  return toNextJsHandler(getAuth()).POST(request);
}
