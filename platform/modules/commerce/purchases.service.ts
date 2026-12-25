import { PaymentStatus } from '@prisma/client';
import { prisma } from '@/lib/prisma';
import { getCatalog, type CatalogProduct } from './catalog';

// Read-only history of past Reset Program purchases. Programs are not sold
// through the website and Stripe is used for voluntary donations only, so
// nothing here (or in the Stripe webhook) settles, refunds or closes a
// purchase, or grants or ends program access.
// `Purchase.courseId` holds the catalog product slug (e.g. "reset-28-days").

function programProducts(): CatalogProduct[] {
  return getCatalog().filter((p) => p.kind === 'PROGRAM');
}

export function getProgramProductBySlug(productSlug: string): CatalogProduct | undefined {
  return programProducts().find((p) => p.slug === productSlug);
}

// Account → "Your programs": the user's Reset Program purchases, newest first.
export async function listProgramPurchases(userId: string) {
  const slugs = programProducts().map((p) => p.slug);
  return prisma.purchase.findMany({
    where: { userId, courseId: { in: slugs }, NOT: { status: PaymentStatus.CANCELED } },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });
}
