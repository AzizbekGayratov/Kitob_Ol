// Switches prisma/schema.prisma from SQLite to PostgreSQL.
// Runs only during the server build on Render (see render.yaml); local development keeps SQLite.
import { readFileSync, writeFileSync } from "node:fs";

const file = new URL("../prisma/schema.prisma", import.meta.url);
const schema = readFileSync(file, "utf8");
writeFileSync(file, schema.replace('provider = "sqlite"', 'provider = "postgresql"'));
console.log("Prisma schema now uses PostgreSQL.");
