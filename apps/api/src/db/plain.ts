import { sql, type SQLWrapper } from 'drizzle-orm';

/** Sin mayúsculas ni tildes, para buscar y ordenar. */
export const plain = (text: SQLWrapper | string) =>
    sql`translate(lower(${text}), 'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunaeiouun')`;
