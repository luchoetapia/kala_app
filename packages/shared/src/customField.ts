import { z } from 'zod';

export const FIELD_TYPES = ['text', 'number', 'date', 'time', 'boolean', 'single_choice', 'multiple_choice'] as const;
export type FieldType = (typeof FIELD_TYPES)[number];

export const hasOptions = (type: FieldType) => type === 'single_choice' || type === 'multiple_choice';

/** Los valores guardan el id de la opción, para poder cambiarle el nombre. */
const fieldOptionSchema = z.object({ id: z.uuid(), label: z.string().trim().min(1).max(60) });
export type FieldOption = z.infer<typeof fieldOptionSchema>;

export const customFieldSchema = z
    .object({
        label: z.string().trim().min(1).max(60),
        type: z.enum(FIELD_TYPES),
        /** Vacío si el tipo no es de elegir. */
        options: z.array(fieldOptionSchema).max(30),
        /** Solo para números, como mm. */
        unit: z.string().trim().min(1).max(10).nullable(),
        /** No se comparte con la IA. */
        isSensitive: z.boolean(),
        isActive: z.boolean(),
    })
    .refine(({ type, options }) => (hasOptions(type) ? options.length >= 2 : !options.length), { path: ['options'] })
    .refine(({ options }) => new Set(options.map(({ id }) => id)).size === options.length, { path: ['options'] })
    .refine(({ type, unit }) => type === 'number' || unit === null, { path: ['unit'] });
export type CustomFieldValues = z.infer<typeof customFieldSchema>;

export const fieldOrderSchema = z.object({ ids: z.array(z.uuid()).max(200) });

/** Qué guarda cada cliente en un campo. Sin responder no está: es distinto de un "no". */
export type CustomValue = string | number | boolean | string[];
/** Por id de campo. */
export type CustomValues = Record<string, CustomValue>;
/** null borra el valor; un campo ausente no cambia. */
export type CustomValuesChange = Record<string, CustomValue | null | undefined>;

type FieldRule = Pick<CustomFieldValues, 'type' | 'options' | 'isActive'> & { id: string };

function valueSchema({ type, options }: FieldRule): z.ZodType<CustomValue> {
    const option = z.enum(options.map(({ id }) => id));
    switch (type) {
        case 'text':
            return z.string().trim().min(1).max(1000);
        case 'number':
            return z.number();
        case 'date':
            return z.iso.date();
        case 'time':
            return z.iso.time({ precision: -1 });
        case 'boolean':
            return z.boolean();
        case 'single_choice':
            return option;
        case 'multiple_choice':
            return z.array(option).min(1).refine((ids) => new Set(ids).size === ids.length);
    }
}

/** Valida lo cargado contra los campos activos del negocio. */
export const customValuesSchema = (fields: FieldRule[]) =>
    z.strictObject(
        Object.fromEntries(fields.filter(({ isActive }) => isActive).map((field) => [field.id, valueSchema(field).nullish()])),
    );
