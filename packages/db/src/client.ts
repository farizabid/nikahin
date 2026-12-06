import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { authSchema } from "./auth-schema";
import * as appSchema from "./schema";

const fullSchema = {
  ...appSchema,
  ...authSchema,
};

export type Database = NodePgDatabase<typeof fullSchema>;

declare global {
  // eslint-disable-next-line no-var
  var __nikahinPool: Pool | undefined;
  // eslint-disable-next-line no-var
  var __nikahinDb: Database | undefined;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

function createOrGetPool(): Pool | null {
  const connectionString = process.env.DATABASE_URL?.trim();
  if (!connectionString) {
    return null;
  }
  if (!globalThis.__nikahinPool) {
    globalThis.__nikahinPool = new Pool({
      connectionString,
      max: 10,
    });
  }
  return globalThis.__nikahinPool;
}

export const pool: Pool | null = createOrGetPool();

export function getDb(): Database {
  const activePool = createOrGetPool();
  if (!activePool) {
    throw new Error("DATABASE_URL belum dikonfigurasi");
  }
  if (!globalThis.__nikahinDb) {
    globalThis.__nikahinDb = drizzle(activePool, { schema: fullSchema });
  }
  return globalThis.__nikahinDb;
}
