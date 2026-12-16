import { PrismaClient } from "@prisma/client";
const p = new PrismaClient({ datasources: { db: { url: "postgresql://nyansapo@127.0.0.1:5433/nyansapo?schema=public" } } });
const rows = await p.$queryRawUnsafe(`SELECT migration_name, finished_at IS NOT NULL AS done, rolled_back_at IS NOT NULL AS rolled FROM _prisma_migrations ORDER BY migration_name`);
console.log(JSON.stringify(rows));
await p.$disconnect();
