import 'dotenv/config';
import { prisma } from '../src/lib/prisma.js';
import { STANDARD_SERVICE_CATEGORIES } from '../src/modules/research/service-categories.js';

/**
 * Idempotent seed for the four standard service categories.
 * Safe to run many times: existing rows are updated, never duplicated.
 */
async function main() {
  for (const category of STANDARD_SERVICE_CATEGORIES) {
    await prisma.serviceCategory.upsert({
      where: { slug: category.slug },
      update: {
        name: category.name,
        description: category.description,
        isActive: true,
      },
      create: {
        name: category.name,
        slug: category.slug,
        description: category.description,
        isActive: true,
      },
    });
  }

  console.log(`[LeadScope seed] Service categories ready: ${STANDARD_SERVICE_CATEGORIES.length}`);
}

main()
  .catch((error: unknown) => {
    console.error('[LeadScope seed] Failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
