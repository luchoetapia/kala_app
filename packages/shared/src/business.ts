import { z } from 'zod';

// Solo eligen qué plantilla se copia al crear el negocio: el código no pregunta por el rubro.
export const INDUSTRIES = ['nails', 'hairdressing', 'tattoos', 'hair_removal', 'spa', 'other'] as const;
export type Industry = (typeof INDUSTRIES)[number];

export const hexColorSchema = z.string().regex(/^#[0-9a-f]{6}$/i, 'El color va como #RRGGBB');
