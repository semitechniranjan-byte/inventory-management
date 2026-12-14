/* Run: npm run db:seed   (WARNING: wipes existing data) */
import { PrismaClient } from "@prisma/client";
import { seedDemo } from "./demo-data";

const prisma = new PrismaClient();

seedDemo(prisma)
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
