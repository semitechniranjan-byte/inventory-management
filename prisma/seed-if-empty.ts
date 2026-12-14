/* Runs during the Vercel build. Loads demo data ONLY when SEED_DEMO_DATA=true
 * and the database has no products yet – it never touches real data. */
import { PrismaClient } from "@prisma/client";
import { seedDemo } from "./demo-data";

async function run() {
  if (process.env.SEED_DEMO_DATA !== "true") {
    console.log("[seed] SEED_DEMO_DATA is not 'true' – skipping demo data");
    return;
  }
  const prisma = new PrismaClient();
  try {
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
