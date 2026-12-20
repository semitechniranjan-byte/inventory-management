/* Runs during the Vercel build. It NEVER deletes or replaces data.
 * Demo data is loaded only when SEED_DEMO_DATA=true AND the database is brand new
 * (no products, no sales, never reset, never seeded before). */
import { PrismaClient } from "@prisma/client";
import { seedDemo } from "./demo-data";

async function run() {
  if (process.env.SEED_DEMO_DATA !== "true") {
    console.log("[seed] SEED_DEMO_DATA is not 'true' – skipping demo data");
    return;
  }
  const prisma = new PrismaClient();
  try {
    const [products, sales, marker] = await Promise.all([
      prisma.product.count(),
      prisma.sale.count(),
      prisma.setting.count({ where: { key: { in: ["demoVersion", "dataResetAt"] } } }),
    ]);
    if (products > 0 || sales > 0 || marker > 0) {
      console.log("[seed] database already in use – demo data not loaded (existing data is never touched)");
      return;
    }
    console.log("[seed] brand-new database – loading demo data");
    await seedDemo(prisma, (m) => console.log("[seed]", m));
  } finally {
    await prisma.$disconnect();
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
