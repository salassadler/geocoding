import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z
    .string()
    .url()
    .default("postgresql://geocoding:geocoding@localhost:5432/geocoding"),
  PORT: z.coerce.number().int().positive().default(3001),
  NODE_ENV: z
    .enum(["development", "production", "test"])
    .default("development"),
});

/**
 * Parsed and validated environment configuration.
 * Throws at startup (before any connections are made) if a required variable
 * is missing or malformed — fail-fast rather than surfacing misconfig at runtime.
 */
const result = envSchema.safeParse(process.env);

if (!result.success) {
  console.error("❌  Invalid environment configuration:");
  result.error.issues.forEach((issue) => {
    console.error(`   ${issue.path.join(".")}: ${issue.message}`);
  });
  process.exit(1);
}

export const config = result.data;
