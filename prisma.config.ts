import "dotenv/config";
import { defineConfig } from "prisma/config";

// The fallback lets `npm install` (postinstall: prisma generate) work on a fresh clone
// before .env exists. Real commands (migrate, seed, the app) use the value from .env.
const databaseUrl =
  process.env.DIRECT_URL ??
  process.env.DATABASE_URL ??
  "postgresql://postgres:postgres@localhost:5432/teamflow";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: databaseUrl,
  },
});
