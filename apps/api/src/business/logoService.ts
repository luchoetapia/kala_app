import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { assertOwner, assertWritable } from '../access/assert.js';
import { db } from '../db/client.js';
import { businesses } from '../db/schema/auth.js';
import { replaceImage } from '../storage/replaceImage.js';
import { publicUrl } from '../storage/storage.js';
import type { Ctx } from './context.js';

const COLUMNS = { full: 'logo', small: 'logoSmall' } as const;
const kindSchema = z.enum(['full', 'small']);

/** `body` es el archivo; null quita ese logo. */
export async function setLogo(ctx: Ctx, kind: string, body: unknown) {
    assertOwner(ctx);
    assertWritable(ctx);
    const column = COLUMNS[kindSchema.parse(kind)];
    // businesses no tiene RLS: el negocio se filtra acá.
    const own = eq(businesses.id, ctx.businessId);
    return replaceImage(`${ctx.businessId}/logos`, body, (path) =>
        db.transaction(async (tx) => {
            const [current] = await tx.select({ previous: businesses[column] }).from(businesses).where(own).for('update');
            const [saved] = await tx.update(businesses).set({ [column]: path }).where(own).returning();
            return {
                previous: current!.previous,
                result: { logo: publicUrl(saved!.logo), logoSmall: publicUrl(saved!.logoSmall) },
            };
        }),
    );
}
