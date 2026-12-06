import { existsSync } from "node:fs";
import path from "node:path";
import { defineConfig } from "drizzle-kit";

const rootEnvPath = path.resolve(process.cwd(), "../../.env");
if (!process.env.DATABASE_URL && existsSync(rootEnvPath)) {
  process.loadEnvFile?.(rootEnvPath);
}

export default defineConfig({
  schema: ["./src/schema.ts", "./src/auth-schema.ts"],
  out: "./drizzle",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL ?? "",
  },
});
