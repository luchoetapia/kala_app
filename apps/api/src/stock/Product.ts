import { randomUUID } from 'node:crypto';

import {
    countProductSchema,
    type CreateProduct,
    createProductSchema,
    type Loss,
    lossSchema,
    type ProductCount,
    type ProductTracking,
    type UpdateProduct,
    updateProductSchema,
} from '@kala_app/shared';

export type ProductValues = {
    name: string;
    tracking: ProductTracking;
    unit: string | null;
    stock: number;
    openCount: number;
    stockMin: number | null;
    lastUnitCost: number | null;
    isActive: boolean;
};
/** Cuánto cambia, con signo. */
export type StockChange = { quantity: number; openQuantity: number };

/** Sumar decimales arrastra errores. */
const round = (value: number) => Math.round(value * 100) / 100;

/** Un insumo y lo que queda. */
export class Product {
    /** No valida: es para lo que ya está guardado. Lo nuevo entra por `create` y `edit`. */
    constructor(
        readonly id: string,
        readonly values: ProductValues,
    ) {}

    /** Nace sin stock: lo que ya hay entra como el primer movimiento. */
    static create(input: CreateProduct) {
        const values = createProductSchema.parse(input);
        const { name, tracking, stockMin, quantity } = values;
        const [unit, openQuantity] = values.tracking === 'amount' ? [values.unit, 0] : [null, values.openQuantity];
        const empty = { stock: 0, openCount: 0, lastUnitCost: null, isActive: true };
        return { product: new Product(randomUUID(), { name, tracking, unit, stockMin, ...empty }), initial: { quantity, openQuantity } };
    }

    edit(changes: Partial<UpdateProduct>) {
        const values = updateProductSchema(this.values.tracking).parse({ ...this.values, ...changes });
        return new Product(this.id, { ...this.values, ...values });
    }

    /** La de un envase empezado no lleva costo: no se sabe cuánto quedaba. */
    lose(input: Loss) {
        const { quantity, isOpen, reason, note } = lossSchema(this.values.tracking).parse(input);
        const change = isOpen ? { quantity: 0, openQuantity: -quantity } : { quantity: -quantity, openQuantity: 0 };
        return { ...change, reason, note, unitCost: isOpen ? null : this.values.lastUnitCost };
    }

    /** La diferencia con lo que hay de verdad. null si ya estaba bien. */
    count(input: ProductCount): StockChange | null {
        const real = countProductSchema(this.values.tracking).parse(input);
        const change = {
            quantity: round(real.quantity - this.values.stock),
            openQuantity: real.openQuantity - this.values.openCount,
        };
        return change.quantity || change.openQuantity ? change : null;
    }

    /** Puede quedar en negativo: no se traba la atención porque faltó anotar una compra. */
    move({ quantity, openQuantity }: StockChange) {
        const { stock, openCount } = this.values;
        return new Product(this.id, {
            ...this.values,
            stock: round(stock + quantity),
            openCount: openCount + openQuantity,
        });
    }
}
