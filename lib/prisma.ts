import { PrismaClient } from "@prisma/client";

// Product photos are large: never load them unless a query asks for them
// (`omit: { photo: false }`). Pages use photoUpdatedAt to know a photo exists.
const create = () => new PrismaClient({ omit: { product: { photo: true } } });

const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof create> };

export const prisma = globalForPrisma.prisma ?? create();

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
