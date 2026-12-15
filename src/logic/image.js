export const MAX_CHARS = 900_000 // one document may hold 1 MiB
const QUALITIES = [0.75, 0.6, 0.45]

/** Finds the largest version that fits. encode(width, height, quality) returns the picture as text. */
export function fitImage(fullWidth, fullHeight, encode) {
  for (let width = Math.min(1000, fullWidth); width >= 1; width = Math.floor(width * 0.8)) {
    const height = Math.max(1, Math.round((fullHeight * width) / fullWidth))
    for (const quality of QUALITIES) {
      const data = encode(width, height, quality)
      if (data.length <= MAX_CHARS) return { data, width, height }
    }
  }
  throw new Error('Could not read this picture')
}

/** Makes a chosen photo small enough for the database. */
export async function shrinkImage(file) {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Could not read this picture')
  })
  const canvas = document.createElement('canvas')
  return fitImage(bitmap.width, bitmap.height, (width, height, quality) => {
    Object.assign(canvas, { width, height })
    const pen = canvas.getContext('2d')
    pen.fillStyle = '#fff' // JPEG has no transparency
    pen.fillRect(0, 0, width, height)
    pen.drawImage(bitmap, 0, 0, width, height)
    return canvas.toDataURL('image/jpeg', quality)
  })
}
