import { z } from "zod";

// Environment variables are validated once, at startup, so a missing or
// mistyped key fails with a clear message instead of a confusing error later.

const ServerEnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
});

const ServicesEnvSchema = z.object({
  GEMINI_API_KEY: z.string().min(1, "missing: get one at https://aistudio.google.com/apikey"),
  SUPABASE_URL: z.url().refine((url) => !url.includes("YOUR-PROJECT-REF"), "still the placeholder from .env.example"),
  SUPABASE_SECRET_KEY: z
    .string()
    .startsWith("sb_secret_", "use the *secret* key (sb_secret_…), not the publishable one"),
  GROQ_API_KEY: z.string().optional().transform((key) => key || undefined),
});

export type ServicesConfig = z.infer<typeof ServicesEnvSchema>;

function parseEnv<T extends z.ZodType>(schema: T, what: string): z.infer<T> {
  const result = schema.safeParse(process.env);
  if (!result.success) {
    const problems = result.error.issues.map((issue) => `  - ${issue.path.join(".")}: ${issue.message}`);
    throw new Error(`Invalid ${what} in server/.env:\n${problems.join("\n")}`);
  }
  return result.data;
}

export const serverConfig = parseEnv(ServerEnvSchema, "server settings");

// Only needed by code that calls Gemini, Supabase or Groq. Phase 1's /health
// endpoint works before you have created any accounts.
export function getServicesConfig(): ServicesConfig {
  return parseEnv(ServicesEnvSchema, "service keys");
}
