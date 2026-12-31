import { z } from 'zod';

import { pageSchema } from './pagination.js';

/** `container`: un envase alcanza para varios trabajos, y se cuentan los nuevos y los empezados. `amount`: un solo número. */
export const PRODUCT_TRACKINGS = ['container', 'amount'] as const;
export type ProductTracking = (typeof PRODUCT_TRACKINGS)[number];

/** Las que se ofrecen. El negocio puede escribir otra. */
export const UNITS = ['unidades', 'g', 'kg', 'ml', 'l'] as const;

export const LOSS_REASONS = ['broken', 'expired', 'lost', 'other'] as const;
export type LossReason = (typeof LOSS_REASONS)[number];

const countSchema = z.int().nonnegative().max(999_999);
const measureSchema = z.number().nonnegative().multipleOf(0.01).max(999_999_999);
/** Los envases van enteros. */
export const quantitySchema = (tracking: ProductTracking) => (tracking === 'container' ? countSchema : measureSchema);

const nameSchema = z.string().trim().min(1).max(80);

/** Con lo que ya hay. No genera un gasto. */
export const createProductSchema = z.discriminatedUnion('tracking', [
    z.object({
        tracking: z.literal('container'),
        name: nameSchema,
        quantity: countSchema,
        openQuantity: countSchema,
        stockMin: countSchema.nullable(),
    }),
    z.object({
        tracking: z.literal('amount'),
        name: nameSchema,
        unit: z.string().trim().min(1).max(20),
        quantity: measureSchema,
        stockMin: measureSchema.nullable(),
    }),
]);
export type CreateProduct = z.infer<typeof createProductSchema>;

/** Cómo se cuenta no se edita: lo ya anotado cambiaría de sentido. */
export const updateProductSchema = (tracking: ProductTracking) =>
    z.object({ name: nameSchema, stockMin: quantitySchema(tracking).nullable(), isActive: z.boolean() });
export type UpdateProduct = z.infer<ReturnType<typeof updateProductSchema>>;

export const PRODUCT_STATUSES = ['active', 'low', 'inactive'] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const productsQuerySchema = pageSchema.extend({
    search: z.string().trim().max(100).default(''),
    /** `low` son los activos que hay que reponer. */
    status: z.enum(PRODUCT_STATUSES).default('active'),
});
export type ProductsQuery = z.infer<typeof productsQuerySchema>;

export type ProductView = {
    id: string;
    name: string;
    tracking: ProductTracking;
    /** null si se cuenta por envase. */
    unit: string | null;
    /** Por envase, los nuevos. Puede ser negativo, si faltó anotar una compra. */
    stock: number;
    openCount: number;
    stockMin: number | null;
    isActive: boolean;
    isLow: boolean;
    /** null si nunca se compró o si no administra el negocio. */
    lastUnitCost: number | null;
    /** Mientras tenga solo la carga inicial. */
    canDelete: boolean;
};
