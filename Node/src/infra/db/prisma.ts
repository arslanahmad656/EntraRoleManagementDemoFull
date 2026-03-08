import { PrismaClient } from '@prisma/client';
import type pino from 'pino';

export function createPrismaClient(logger: pino.Logger): PrismaClient {
  const prisma = new PrismaClient({
    log: [
      {
        emit: 'event',
        level: 'warn'
      },
      {
        emit: 'event',
        level: 'error'
      }
    ]
  });

  prisma.$on('error', (event) => {
    logger.error({ event }, 'Prisma client error');
  });

  prisma.$on('warn', (event) => {
    logger.warn({ event }, 'Prisma client warning');
  });

  return prisma;
}

export async function checkDatabaseReady(prisma: PrismaClient): Promise<void> {
  await prisma.$queryRaw`SELECT 1`;
}
