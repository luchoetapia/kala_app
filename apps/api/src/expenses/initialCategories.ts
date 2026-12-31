import { randomUUID } from 'node:crypto';

import { expenseCategories } from '../db/schema/expenses.js';
import type { Tx } from '../db/withBusiness.js';

const SUPPLIES = 'Insumos';
const NAMES = ['Alquiler', 'Servicios (luz, gas, internet)', 'Sueldos', SUPPLIES, 'Herramientas', 'Otros'];

/** Las de un negocio nuevo. Los que ya existían las recibieron en la migración 0017. */
export async function createInitialCategories(tx: Pick<Tx, 'insert'>, businessId: string) {
    await tx.insert(expenseCategories).values(
        NAMES.map((name, i) => ({
            businessId,
            id: randomUUID(),
            name,
            position: i + 1,
            isSystem: name === SUPPLIES,
            isActive: true,
        })),
    );
}
