import { apiApp } from "@repo/api";
import { handle } from "hono/vercel";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const GET = handle(apiApp);
export const POST = handle(apiApp);
export const PATCH = handle(apiApp);
export const PUT = handle(apiApp);
export const DELETE = handle(apiApp);
