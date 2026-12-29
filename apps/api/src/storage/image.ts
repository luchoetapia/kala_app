import { IMAGE_TYPES, type ImageType } from '@kala_app/shared';
import express from 'express';
import { z } from 'zod';

export type Image = { bytes: Buffer; type: ImageType; extension: 'webp' | 'png' | 'jpg' };

const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_SIGNATURE = Buffer.from([0xff, 0xd8, 0xff]);

const startsWith = (bytes: Buffer, signature: Buffer) => bytes.subarray(0, signature.length).equals(signature);

function detect(bytes: Buffer): Omit<Image, 'bytes'> | null {
    if (startsWith(bytes, PNG_SIGNATURE)) return { type: 'image/png', extension: 'png' };
    if (startsWith(bytes, JPEG_SIGNATURE)) return { type: 'image/jpeg', extension: 'jpg' };
    if (bytes.toString('latin1', 0, 4) === 'RIFF' && bytes.toString('latin1', 8, 12) === 'WEBP') {
        return { type: 'image/webp', extension: 'webp' };
    }
    return null;
}

/** Mira el contenido: el tipo que declara el pedido lo elige quien lo manda. */
export const imageSchema = z.instanceof(Buffer).transform((bytes, ctx): Image => {
    const format = detect(bytes);
    if (format) return { bytes, ...format };
    ctx.addIssue('La imagen tiene que ser webp, png o jpeg');
    return z.NEVER;
});

/** Para las rutas que reciben una imagen: deja el archivo en `req.body`. El tope es el del bucket. */
export const imageBody = express.raw({ type: [...IMAGE_TYPES], limit: '2mb' });
