import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations"
  },
  datasource: {
    url: process.env.DATABASE_URL ??
      "postgresql://shiny:shiny@localhost:5432/shiny_hunt?schema=public"
  }
});
