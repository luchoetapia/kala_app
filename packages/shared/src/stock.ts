import { z } from 'zod';

import { amountSchema, PAYMENT_METHODS } from './expense.js';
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
    /** En cuántos trabajos se usa cada envase, en promedio. null por cantidad, o si se terminaron menos de 3. */
    averageUses: number | null;
    /** Mientras tenga solo la carga inicial. */
    canDelete: boolean;
};

/** `isOpen`: de un envase empezado. */
export const lossSchema = (tracking: ProductTracking) =>
    z.object({
        reason: z.enum(LOSS_REASONS),
        quantity: quantitySchema(tracking).positive(),
        isOpen: tracking === 'container' ? z.boolean() : z.literal(false),
        note: z.string().trim().min(1).max(200).nullable(),
    });
export type Loss = z.infer<ReturnType<typeof lossSchema>>;

/** Lo que hay de verdad. */
export const countProductSchema = (tracking: ProductTracking) =>
    z.object({ quantity: quantitySchema(tracking), openQuantity: tracking === 'container' ? countSchema : z.literal(0) });
export type ProductCount = z.infer<ReturnType<typeof countProductSchema>>;

/** Un insumo usado en un trabajo. `id` es el que ya estaba anotado; sin esto, uno nuevo. */
export const supplySchema = z.union([
    z.object({
        id: z.uuid().optional(),
        productId: z.uuid(),
        /** De un envase nuevo o de uno que ya estaba empezado. */
        used: z.enum(['new', 'open']),
        isFinished: z.boolean(),
    }),
    z.object({ id: z.uuid().optional(), productId: z.uuid(), quantity: measureSchema.positive() }),
]);
export type SupplyInput = z.infer<typeof supplySchema>;

/** Cuánto cambia el stock, con signo. Uno empezado que no se terminó no lo cambia, pero queda anotado. */
export function supplyChange(supply: SupplyInput) {
    if ('quantity' in supply) return { quantity: -supply.quantity, openQuantity: 0 };
    return supply.used === 'new'
        ? { quantity: -1, openQuantity: supply.isFinished ? 0 : 1 }
        : { quantity: 0, openQuantity: supply.isFinished ? -1 : 0 };
}

export type SupplyView = {
    id: string;
    /** Con lo que queda ahora. */
    product: Pick<ProductView, 'id' | 'name' | 'tracking' | 'unit' | 'stock' | 'openCount'>;
    /** null si se cuenta por cantidad. */
    used: 'new' | 'open' | null;
    isFinished: boolean;
    /** null si se cuenta por envase. */
    quantity: number | null;
};

/** Lo guardado, como para mandarlo de nuevo sin cambios. */
export const toSupplyInput = ({ id, product, used, isFinished, quantity }: SupplyView): SupplyInput =>
    used ? { id, productId: product.id, used, isFinished } : { id, productId: product.id, quantity: quantity! };

/** Lo que va a quedar de un insumo al guardar un turno. Lo que ya estaba anotado en él no se descuenta de nuevo. */
export function stockAfter(product: SupplyView['product'], saved: SupplyView[], next: SupplyInput[]) {
    const total = (supplies: SupplyInput[]) =>
        supplies
            .filter(({ productId }) => productId === product.id)
            .map(supplyChange)
            .reduce((sum, change) => ({ quantity: sum.quantity + change.quantity, openQuantity: sum.openQuantity + change.openQuantity }), {
                quantity: 0,
                openQuantity: 0,
            });
    const before = total(saved.map(toSupplyInput));
    const after = total(next);
    return {
        stock: Math.round((product.stock - before.quantity + after.quantity) * 100) / 100,
        openCount: product.openCount - before.openQuantity + after.openQuantity,
    };
}

export const MOVEMENT_KINDS = ['initial', 'purchase', 'use', 'loss', 'adjustment'] as const;
export type MovementKind = (typeof MOVEMENT_KINDS)[number];

export type MovementView = {
    id: string;
    kind: MovementKind;
    /** Cuánto cambió, con signo: el stock (por envase, los nuevos) y los empezados. */
    quantity: number;
    openQuantity: number;
    reason: LossReason | null;
    note: string | null;
    supplier: string | null;
    /** En quién se usó. */
    client: string | null;
    /** El día, como 2027-01-05. */
    occurredOn: string;
    /** Revierte a otro: una compra o una pérdida anulada. */
    isReversal: boolean;
    /** Solo las pérdidas: una compra se anula desde su gasto. */
    canVoid: boolean;
};
/** Los últimos. */
export type RecentMovements = { items: MovementView[]; hasMore: boolean };
/** Los de un día, y el anterior que tenga alguno. */
export type DayMovements = { items: MovementView[]; previousDate: string | null };

export const createPurchaseSchema = (tracking: ProductTracking) =>
    z.object({
        productId: z.uuid(),
        /** Por envase, entran como nuevos. */
        quantity: quantitySchema(tracking).positive(),
        totalCost: amountSchema,
        purchasedOn: z.iso.date(),
        /** El nombre. Si es nuevo, se crea. */
        supplier: z.string().trim().min(1).max(80).nullable(),
        payment: z.discriminatedUnion('status', [
            z.object({ status: z.literal('paid'), method: z.enum(PAYMENT_METHODS) }),
            z.object({ status: z.literal('pending'), dueOn: z.iso.date() }),
        ]),
    });
export type CreatePurchase = z.infer<ReturnType<typeof createPurchaseSchema>>;
