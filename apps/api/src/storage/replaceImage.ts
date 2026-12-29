import { imageSchema } from './image.js';
import { removeImage, uploadImage } from './storage.js';

/**
 * Sube la imagen, guarda su ruta con `save` y recién después borra la anterior: si algo falla, sigue la que estaba.
 * Con `body` en null la quita. `save` devuelve null si no hay dónde guardarla.
 */
export async function replaceImage<T>(
    folder: string,
    body: unknown,
    save: (path: string | null) => Promise<{ previous: string | null; result: T } | null>,
) {
    const path = body === null ? null : await uploadImage(folder, imageSchema.parse(body));
    let saved;
    try {
        saved = await save(path);
    } catch (error) {
        await removeImage(path);
        throw error;
    }
    await removeImage(saved ? saved.previous : path);
    return saved?.result ?? null;
}
