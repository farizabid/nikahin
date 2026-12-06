import { authSchema, getDb } from "@repo/db";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { bearer } from "better-auth/plugins";

export function isGoogleAuthConfigured(): boolean {
  return Boolean(
    process.env.GOOGLE_CLIENT_ID?.trim() && process.env.GOOGLE_CLIENT_SECRET?.trim(),
  );
}

function resolveTrustedOrigins(): string[] {
  const origins = new Set<string>();
  const addOrigin = (raw: string | undefined) => {
    const trimmed = raw?.trim();
    if (!trimmed) return;
    try {
      origins.add(new URL(trimmed).origin);
    } catch {
      // Ignore malformed env values
    }
  };

  addOrigin(process.env.BETTER_AUTH_URL ?? "http://localhost:3000");
  addOrigin(process.env.NEXT_PUBLIC_APP_URL);

  const extra = process.env.EXTRA_TRUSTED_ORIGINS?.split(",") ?? [];
  for (const item of extra) {
    addOrigin(item);
  }

  if (process.env.NODE_ENV !== "production" || !(process.env.BETTER_AUTH_URL ?? "").startsWith("https://")) {
    origins.add("http://localhost:3000");
    origins.add("http://127.0.0.1:3000");
  }

  return Array.from(origins);
}

function createAuthInstance() {
  const googleClientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET?.trim();
  const baseURL = process.env.BETTER_AUTH_URL?.trim() || "http://localhost:3000";
  const secret = process.env.BETTER_AUTH_SECRET?.trim();

  if (
    process.env.NODE_ENV === "production" &&
    baseURL.startsWith("https://") &&
    (!secret || secret.length < 32 || secret.includes("replace-with-32-byte"))
  ) {
    throw new Error("BETTER_AUTH_SECRET produksi harus minimal 32 karakter acak");
  }

  return betterAuth({
    database: drizzleAdapter(getDb(), {
      provider: "pg",
      schema: authSchema,
    }),
    baseURL,
    secret,
    trustedOrigins: resolveTrustedOrigins(),
    advanced: {
      useSecureCookies:
        process.env.NODE_ENV === "production" && baseURL.startsWith("https://"),
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
    },
    ...(googleClientId && googleClientSecret
      ? {
          socialProviders: {
            google: {
              clientId: googleClientId,
              clientSecret: googleClientSecret,
            },
          },
        }
      : {}),
    plugins: [bearer()],
  });
}

export type AuthInstance = ReturnType<typeof createAuthInstance>;

declare global {
  // eslint-disable-next-line no-var
  var __nikahinAuth: AuthInstance | undefined;
}

export function getAuth(): AuthInstance {
  if (!globalThis.__nikahinAuth) {
    globalThis.__nikahinAuth = createAuthInstance();
  }
  return globalThis.__nikahinAuth;
}
