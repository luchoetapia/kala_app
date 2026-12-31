import { beforeEach, describe, expect, it, vi } from 'vitest';

import { imageSchema } from '../src/storage/image.js';
import { publicUrl, removeImage, signedUrls, uploadImage } from '../src/storage/storage.js';

const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG = Buffer.from([0xff, 0xd8, 0xff]);
const WEBP = Buffer.from('RIFF1234WEBP');

const fetchMock = vi.fn<typeof fetch>();
beforeEach(() => {
    fetchMock.mockReset().mockImplementation(async () => new Response('{}'));
    vi.stubGlobal('fetch', fetchMock);
});

describe('imageSchema', () => {
    it('reconoce la imagen por su contenido, no por lo que dice ser', () => {
        expect(imageSchema.parse(PNG)).toEqual({ bytes: PNG, type: 'image/png', extension: 'png' });
        expect(imageSchema.parse(JPEG)).toEqual({ bytes: JPEG, type: 'image/jpeg', extension: 'jpg' });
        expect(imageSchema.parse(WEBP)).toEqual({ bytes: WEBP, type: 'image/webp', extension: 'webp' });
        for (const bad of [Buffer.from('<svg></svg>'), Buffer.from('RIFF1234WAVE'), Buffer.alloc(0), undefined, {}]) {
            expect(imageSchema.safeParse(bad).success).toBe(false);
        }
    });
});

describe('storage', () => {
    it('sube con un nombre nuevo y devuelve la ruta', async () => {
        const path = await uploadImage('negocio/logos', imageSchema.parse(PNG));
        expect(path).toMatch(/^negocio\/logos\/[0-9a-f-]{36}\.png$/);
        const [url, init] = fetchMock.mock.calls[0]!;
        expect(`${url}`).toBe(`https://storage.test/storage/v1/object/bucket-de-prueba/${path}`);
        expect(init).toMatchObject({
            method: 'POST',
            headers: { apikey: 'clave-de-prueba', authorization: 'Bearer clave-de-prueba', 'content-type': 'image/png' },
            body: new Uint8Array(PNG),
        });
        expect(await uploadImage('negocio/logos', imageSchema.parse(PNG))).not.toBe(path);
    });

    it('si Storage rechaza la subida, lanza sin mostrar la clave', async () => {
        fetchMock.mockImplementation(async () => new Response('bucket not found', { status: 400 }));
        const error = await uploadImage('negocio/logos', imageSchema.parse(PNG)).catch((e: Error) => e);
        expect(`${error}`).toMatch(/400.*bucket not found/);
        expect(`${error}`).not.toContain('clave-de-prueba');
    });

    it('borra el archivo; si falla no lanza, y sin ruta no hace nada', async () => {
        await removeImage('negocio/logos/a.png');
        const [url, init] = fetchMock.mock.calls[0]!;
        expect(`${url}`).toBe('https://storage.test/storage/v1/object/bucket-de-prueba/negocio/logos/a.png');
        expect(init).toMatchObject({ method: 'DELETE' });

        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        fetchMock.mockRejectedValue(new Error('sin red'));
        await expect(removeImage('negocio/logos/a.png')).resolves.toBeUndefined();
        expect(log).toHaveBeenCalledOnce();
        log.mockRestore();

        fetchMock.mockClear();
        await removeImage(null);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('arma la URL pública', () => {
        expect(publicUrl('a/b.png')).toBe('https://storage.test/storage/v1/object/public/bucket-de-prueba/a/b.png');
        expect(publicUrl(null)).toBeNull();
    });

    it('las fotos privadas van a su bucket y se ven con un enlace que vence', async () => {
        const path = await uploadImage('negocio/works', imageSchema.parse(PNG), 'private');
        expect(`${fetchMock.mock.calls[0]![0]}`).toBe(`https://storage.test/storage/v1/object/privado-de-prueba/${path}`);

        fetchMock.mockImplementation(async () =>
            Response.json([
                { path: 'a.png', signedURL: '/object/sign/privado-de-prueba/a.png?token=x', error: null },
                { path: 'b.png', signedURL: null, error: 'Object not found' },
            ]),
        );
        expect(await signedUrls(['a.png', 'b.png'])).toEqual(
            new Map([['a.png', 'https://storage.test/storage/v1/object/sign/privado-de-prueba/a.png?token=x']]),
        );
        const [url, init] = fetchMock.mock.lastCall!;
        expect(`${url}`).toBe('https://storage.test/storage/v1/object/sign/privado-de-prueba');
        expect(JSON.parse(init!.body as string)).toEqual({ expiresIn: 3600, paths: ['a.png', 'b.png'] });
    });

    it('sin enlaces no falla', async () => {
        const log = vi.spyOn(console, 'error').mockImplementation(() => {});
        fetchMock.mockRejectedValue(new Error('sin red'));
        expect(await signedUrls(['a.png'])).toEqual(new Map());
        expect(log).toHaveBeenCalledOnce();
        log.mockRestore();
        fetchMock.mockClear();
        expect(await signedUrls([])).toEqual(new Map());
        expect(fetchMock).not.toHaveBeenCalled();
    });
});
