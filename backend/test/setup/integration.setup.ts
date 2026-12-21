import './unit.setup.js';
import { afterAll } from 'vitest';

afterAll(async () => {
  const { prisma } = await import('../../src/db/prisma.js');
  await prisma.$disconnect();
});
