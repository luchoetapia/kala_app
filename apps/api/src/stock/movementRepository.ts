import { randomUUID } from 'node:crypto';

import { eq } from 'drizzle-orm';

import { products, stockMovements } from '../db/schema/stock.js';
import type { Tx } from '../db/withBusiness.js';
import type { Product, StockChange } from './Product.js';

// Reciben la transacción de withBusiness: RLS filtra por negocio.

type Movement = StockChange &
    Pick<typeof stockMovements.$inferInsert, 'kind' | 'occurredOn' | 'createdBy' | 'unitCost' | 'reason' | 'note' | 'purchaseId' | 'reversesId'>;

/** El único camino para cambiar el stock. El insumo tiene que estar bloqueado. */
export async function moveStock(tx: Tx, businessId: string, product: Product, movement: Movement) {
    const { stock, openCount } = product.move(movement).values;
    await tx.insert(stockMovements).values({ ...movement, businessId, id: randomUUID(), productId: product.id, source: 'panel' });
    await tx.update(products).set({ stock, openCount }).where(eq(products.id, product.id));
}
