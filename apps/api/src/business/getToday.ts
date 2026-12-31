import { localMoment } from '@kala_app/shared';
import { eq } from 'drizzle-orm';

import { businesses } from '../db/schema/auth.js';
import type { Tx } from '../db/withBusiness.js';

/** El día que marca el calendario del negocio. */
export async function getToday(tx: Tx, businessId: string) {
    const [business] = await tx.select({ timezone: businesses.timezone }).from(businesses).where(eq(businesses.id, businessId));
    return localMoment(new Date(), business!.timezone).date;
}
