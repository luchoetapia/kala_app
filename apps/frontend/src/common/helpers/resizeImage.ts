export type ResizeOptions = {
  /** El lado más largo, en píxeles. */
  max: number
  /** JPEG para fotos; WebP conserva la transparencia (Safari no lo genera y devuelve PNG, que también sirve). */
  type: 'image/jpeg' | 'image/webp'
}

/** Nunca agranda. */
export function fitWithin(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

/** Achica la imagen antes de subirla; de paso le saca los metadatos, como la ubicación. Lanza si no la puede leer. */
export async function resizeImage(file: File, { max, type }: ResizeOptions): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const canvas = document.createElement('canvas')
  Object.assign(canvas, fitWithin(bitmap.width, bitmap.height, max))
  const context = canvas.getContext('2d')!
  // JPEG no tiene transparencia: sin esto, el fondo quedaría negro.
  if (type === 'image/jpeg') {
    context.fillStyle = '#fff'
    context.fillRect(0, 0, canvas.width, canvas.height)
  }
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('No se pudo generar la imagen'))), type, 0.85),
  )
}
