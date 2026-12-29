/** Los mismos que acepta el bucket. Sin SVG: puede llevar scripts. */
export const IMAGE_TYPES = ['image/webp', 'image/png', 'image/jpeg'] as const;
export type ImageType = (typeof IMAGE_TYPES)[number];
