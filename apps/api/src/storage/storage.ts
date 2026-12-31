import { randomUUID } from 'node:crypto';

import { env } from '../env.js';
import type { Image } from './image.js';

const TIMEOUT_MS = 10_000;

/** El privado es para fotos de clientes: se ven solo con un enlace que vence. */
export type Bucket = 'public' | 'private';
const bucketName = (bucket: Bucket) => (bucket === 'private' ? env.SUPABASE_PRIVATE_BUCKET : env.SUPABASE_BUCKET);

const SIGNED_URL_SECONDS = 60 * 60;

async function send(method: string, path: string, headers: Record<string, string> = {}, body?: BodyInit) {
    const response = await fetch(new URL(`/storage/v1/object/${path}`, env.SUPABASE_URL), {
        method,
        headers: { apikey: env.SUPABASE_SECRET_KEY, authorization: `Bearer ${env.SUPABASE_SECRET_KEY}`, ...headers },
        body,
        signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`Storage respondió ${response.status}: ${await response.text()}`);
    return response;
}

/** Devuelve la ruta, que es lo que se guarda en la base. El nombre es siempre nuevo, para que la anterior no quede en caché. */
export async function uploadImage(folder: string, { bytes, type, extension }: Image, bucket: Bucket = 'public') {
    const path = `${folder}/${randomUUID()}.${extension}`;
    await send('POST', `${bucketName(bucket)}/${path}`, { 'content-type': type, 'cache-control': 'max-age=31536000' }, new Uint8Array(bytes));
    return path;
}

/** Nunca lanza: que quede un archivo suelto no es motivo para que falle el pedido. */
export async function removeImage(path: string | null, bucket: Bucket = 'public') {
    if (!path) return;
    try {
        await send('DELETE', `${bucketName(bucket)}/${path}`);
    } catch (error) {
        console.error(`No se borró ${path} del storage:`, error);
    }
}

export const publicUrl = (path: string | null) =>
    path && new URL(`/storage/v1/object/public/${env.SUPABASE_BUCKET}/${path}`, env.SUPABASE_URL).href;

/** Los enlaces para ver esas imágenes privadas, por ruta. Nunca lanza: sin ellos se ve todo lo demás. */
export async function signedUrls(paths: string[]): Promise<Map<string, string>> {
    if (!paths.length) return new Map();
    try {
        const body = JSON.stringify({ expiresIn: SIGNED_URL_SECONDS, paths });
        const response = await send('POST', `sign/${bucketName('private')}`, { 'content-type': 'application/json' }, body);
        const signed = (await response.json()) as { path: string | null; signedURL: string | null }[];
        return new Map(
            signed.flatMap(({ path, signedURL }) =>
                path && signedURL ? [[path, new URL(`/storage/v1${signedURL}`, env.SUPABASE_URL).href] as const] : [],
            ),
        );
    } catch (error) {
        console.error('No se generaron los enlaces de las fotos:', error);
        return new Map();
    }
}
