import { TERMS_VERSION } from '@kala_app/shared';
import { and, eq } from 'drizzle-orm';

import { db } from '../db/client.js';
import { termsAcceptances } from '../db/schema/terms.js';

export async function hasAcceptedTerms(userId: string) {
    const rows = await db
        .select({ version: termsAcceptances.version })
        .from(termsAcceptances)
        .where(and(eq(termsAcceptances.userId, userId), eq(termsAcceptances.version, TERMS_VERSION)));
    return rows.length > 0;
}

/** `version` es la que vio la persona. Si no es la vigente no se guarda y devuelve false. */
export async function acceptTerms(userId: string, version: unknown) {
    if (version !== TERMS_VERSION) return false;
    // Repetirlo conserva la fecha de la primera vez.
    await db.insert(termsAcceptances).values({ userId, version }).onConflictDoNothing();
    return true;
}
