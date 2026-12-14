/* Runs during the Vercel build. Loads demo data ONLY when SEED_DEMO_DATA=true
 * and the database has no products yet – it never touches real data. */
import { PrismaClient } from "@prisma/client";
import { DEMO_VERSION, seedDemo } from "./demo-data";

async function run() {
  if (process.env.SEED_DEMO_DATA !== "true") {
    console.log("[seed] SEED_DEMO_DATA is not 'true' – skipping demo data");
    return;
  }
  const prisma = new PrismaClient();
  try {
    // One-time cleanup: the first demo had mobile-shop data. Replace it with the
    // construction & furniture demo data (only the old demo categories trigger this).
    const oldDemo = await prisma.category.count({ where: { name: { in: ["Mobiles", "Tablets", "Laptops", "Accessories"] } } });
    // Older (bigger) demo data still loaded? It is recognised by the demo supplier and a
    // missing/different demoVersion. Real data (demo suppliers deleted) is never touched.
    const demoSupplier = await prisma.supplier.count({ where: { name: "Sri Balaji Steel Traders" } });
    const version = await prisma.setting.findUnique({ where: { key: "demoVersion" } });
    if (demoSupplier > 0 && version?.value !== DEMO_VERSION) {
      console.log("[seed] older demo data found – replacing with the smaller demo data");
      await seedDemo(prisma, (m) => console.log("[seed]", m));
      return;
    }
    if (oldDemo > 0) {
      console.log("[seed] old mobile-shop demo data found – replacing with construction & furniture demo data");
      await seedDemo(prisma, (m) => console.log("[seed]", m));
      return;
    }
    const products = await prisma.product.count();
    if (products > 0) {
      console.log(`[seed] database already has ${products} products – skipping demo data`);
      return;
    }
    console.log("[seed] empty database – loading demo data");
    await seedDemo(prisma, (m) => console.log("[seed]", m));
  } finally {
    await prisma.$disconnect();
  }
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
