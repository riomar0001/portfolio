import "server-only";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";
import { dbEnv } from "./env";

// One client per process, kept on globalThis to survive dev hot reloads.
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

function createClient() {
  const adapter = new PrismaPg({ connectionString: dbEnv().DATABASE_URL });
  return new PrismaClient({ adapter });
}

export function db(): PrismaClient {
  const cached = globalForPrisma.prisma;
  // After `prisma generate` the reloaded module exports a new PrismaClient class; a client
  // built from the old class doesn't know about new columns, so replace it.
  if (cached && !(cached instanceof PrismaClient)) {
    void (cached as { $disconnect(): Promise<void> }).$disconnect().catch(() => {});
    globalForPrisma.prisma = undefined;
  }
  globalForPrisma.prisma ??= createClient();
  return globalForPrisma.prisma;
}
