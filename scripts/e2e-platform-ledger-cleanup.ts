// ── E2E cleanup: platform money ledger (wave 115) ──────────────────────────
// Removes everything scripts/e2e-platform-ledger.ts creates: the throwaway
// tenant's control-plane rows (invoices, payments, login index, tenant) and
// the tenant database itself. Idempotent — safe to run repeatedly.
// usage: bun scripts/e2e-platform-ledger-cleanup.ts
import { PrismaClient as ControlClient } from "../src/generated/control";
import { PrismaClient } from "@prisma/client";

const control = new ControlClient({
  datasources: { db: { url: process.env.CONTROL_DATABASE_URL ?? "postgresql://nyansapo@127.0.0.1:5433/nyansapo_control?schema=public" } },
});
const pg = new PrismaClient({ datasources: { db: { url: "postgresql://nyansapo@127.0.0.1:5433/postgres" } } });

async function main() {
  const tenants = await control.tenant.findMany({
    where: { slug: { startsWith: "ledgere2eacademy" } },
    include: { invoices: true, indexEntries: true },
  });
  if (!tenants.length) { console.log("nothing to clean"); return; }

  for (const t of tenants) {
    await control.tenantPayment.deleteMany({ where: { invoice: { tenantId: t.id } } });
    await control.tenantInvoice.deleteMany({ where: { tenantId: t.id } });
    await control.userIndex.deleteMany({ where: { tenantId: t.id } });
    await control.tenant.delete({ where: { id: t.id } });
    // drop the tenant database (dev server holds LRU client sessions — kill them first)
    await pg.$executeRawUnsafe(
      `SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '${t.dbName}' AND pid <> pg_backend_pid()`,
    );
    await pg.$executeRawUnsafe(`DROP DATABASE IF EXISTS "${t.dbName}"`);
    console.log(`removed ${t.slug} (${t.dbName}) — invoices: ${t.invoices.length}`);
  }
  console.log("cleanup done");
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => Promise.all([control.$disconnect(), pg.$disconnect()]));
