import { randomUUID } from 'node:crypto';

import {
    type CreateProduct,
    createProductSchema,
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
    isActive: boolean;
};
/** Cuánto cambia, con signo. */
export type StockChange = { quantity: number; openQuantity: number };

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
        const product = new Product(randomUUID(), { name, tracking, unit, stock: 0, openCount: 0, stockMin, isActive: true });
        return { product, initial: { quantity, openQuantity } };
    }

    edit(changes: Partial<UpdateProduct>) {
        const values = updateProductSchema(this.values.tracking).parse({ ...this.values, ...changes });
        return new Product(this.id, { ...this.values, ...values });
    }

    /** Puede quedar en negativo: no se traba la atención porque faltó anotar una compra. */
    move({ quantity, openQuantity }: StockChange) {
        const { stock, openCount } = this.values;
        return new Product(this.id, {
            ...this.values,
            // En centésimos: sumar decimales arrastra errores.
            stock: Math.round((stock + quantity) * 100) / 100,
            openCount: openCount + openQuantity,
        });
    }
}
