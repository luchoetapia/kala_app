import type { Paginated, ProductsQuery, ProductView } from '@kala_app/shared';
import { and, asc, eq, type SQL, sql } from 'drizzle-orm';

import { plain } from '../db/plain.js';
import { products } from '../db/schema/stock.js';
import type { Tx } from '../db/withBusiness.js';
import { Product } from './Product.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.

const isLow = sql<boolean>`coalesce(${products.stock} <= ${products.stockMin}, false)`;
// Con el nombre de la tabla escrito: adentro, un `id` suelto sería el del movimiento.
const isInUse = sql<boolean>`exists (
    select from stock_movements m
    where m.business_id = products.business_id and m.product_id = products.id and m.kind <> 'initial'
)`;

/** Con menos terminados, el promedio dice poco. */
const MIN_FINISHED = 3;

// Uno terminado es uno nuevo que no quedó empezado, o uno empezado menos.
const averageUses = sql<number | null>`(
    select case when f.finished >= ${MIN_FINISHED} then round(f.works::numeric / f.finished)::int end
    from (
        select count(distinct m.work_id) as works, count(*) filter (where m.quantity + m.open_quantity < 0) as finished
        from stock_movements m
        where m.business_id = products.business_id and m.product_id = products.id and products.tracking = 'container'
            and m.kind = 'use' and m.reverses_id is null and not exists (
                select from stock_movements r where r.business_id = m.business_id and r.reverses_id = m.id
            )
    ) f
)`;

const STATUS: Record<ProductsQuery['status'], SQL | undefined> = {
    active: eq(products.isActive, true),
    low: and(eq(products.isActive, true), isLow),
    inactive: eq(products.isActive, false),
};

const selectViews = (tx: Tx) =>
    tx
        .select({
            id: products.id,
            name: products.name,
            tracking: products.tracking,
            unit: products.unit,
            stock: products.stock,
            openCount: products.openCount,
            stockMin: products.stockMin,
            isActive: products.isActive,
            isLow,
            lastUnitCost: products.lastUnitCost,
            averageUses,
            canDelete: sql<boolean>`not ${isInUse}`,
        })
        .from(products);

export async function listProducts(
    tx: Tx,
    { page, pageSize, search, status }: ProductsQuery,
): Promise<Paginated<ProductView>> {
    const matches = and(STATUS[status], search ? sql`strpos(${plain(products.name)}, ${plain(search)}) > 0` : undefined);
    const items = await selectViews(tx)
        .where(matches)
        // El id desempata, para que ninguno se repita ni falte entre páginas.
        .orderBy(asc(plain(products.name)), asc(products.id))
        .limit(pageSize)
        .offset((page - 1) * pageSize);
    return { items, total: await tx.$count(products, matches) };
}

export async function findProductView(tx: Tx, id: string): Promise<ProductView | null> {
    const [view] = await selectViews(tx).where(eq(products.id, id));
    return view ?? null;
}

/** Bloquea la fila: dos cambios de stock a la vez se suman, no se pisan. */
export async function findProductForUpdate(tx: Tx, id: string) {
    const [row] = await tx.select().from(products).where(eq(products.id, id)).for('update');
    return row ? new Product(row.id, row) : null;
}

export async function insertProduct(tx: Tx, businessId: string, { id, values }: Product) {
    await tx.insert(products).values({ ...values, businessId, id });
}

/** No guarda el stock: eso va siempre con su movimiento, en `moveStock`. */
export async function updateProduct(tx: Tx, { id, values: { name, stockMin, isActive } }: Product) {
    await tx.update(products).set({ name, stockMin, isActive }).where(eq(products.id, id));
}

/** Si se usó, se compró o se corrigió alguna vez. */
export async function isProductInUse(tx: Tx, id: string) {
    const [row] = await tx.select({ isInUse }).from(products).where(eq(products.id, id));
    return row!.isInUse;
}

export async function deleteProduct(tx: Tx, id: string) {
    await tx.delete(products).where(eq(products.id, id));
}
