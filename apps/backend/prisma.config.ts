import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    seed: "ts-node ./prisma/seed.ts",
  },
  datasource: {
    url: "postgresql://postgres@127.0.0.1:5433/skybook_db?schema=public",
  },
});
