import { randomUUID } from 'node:crypto';

import { env } from '../env.js';
import type { Image } from './image.js';

const TIMEOUT_MS = 10_000;

const objectUrl = (path: string) => new URL(`/storage/v1/object/${env.SUPABASE_BUCKET}/${path}`, env.SUPABASE_URL);

async function send(method: string, path: string, headers: Record<string, string> = {}, body?: BodyInit) {
    const response = await fetch(objectUrl(path), {
        method,
        headers: { apikey: env.SUPABASE_SECRET_KEY, authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`, ...headers },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Storage respondió ${response.status}: ${await response.text()}`);
}

/** Devuelve la ruta, que es lo que se guarda en la base. El nombre es siempre nuevo, para que la anterior no quede en caché. */
export async function uploadImage(folder: string, { bytes, type, extension }: Image) {
    const path = `${folder}/${randomUUID()}.${extension}`;
    await send('POST', path, { 'content-type': type, 'cache-control': 'max-age=31536000' }, new Uint8Array(bytes));
    return path;
}

/** Nunca lanza: que quede un archivo suelto no es motivo para que falle el pedido. */
export async function removeImage(path: string | null) {
    if (!path) return;
    try {
        await send('DELETE', path);
    } catch (error) {
        console.error(`No se borró ${path} del storage:`, error);
    }
}

export const publicUrl = (path: string | null) =>
    path && new URL(`/storage/v1/object/public/${env.SUPABASE_BUCKET}/${path}`, env.SUPABASE_URL).href;
