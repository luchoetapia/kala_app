import { env } from '../env.js';

type Email = { to: string; subject: string; text: string };

if (env.NODE_ENV === 'production') {
    throw new Error('Falta configurar un proveedor de emails: sin él nadie puede verificar su cuenta');
}

export async function sendEmail({ to, subject, text }: Email): Promise<void> {
    console.log(`\n--- Email para ${to}\n${subject}\n\n${text}\n---\n`);
}
