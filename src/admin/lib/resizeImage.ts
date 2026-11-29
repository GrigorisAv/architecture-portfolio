import { uploadPlan } from '../../content/imagePaths'

export interface ResizedImage {
  width: number
  height: number
  /** True when the original was narrower than the largest size and had to be enlarged. */
  upscaled: boolean
  variants: { width: number; blob: Blob }[]
}

const MAX_BYTES = 30 * 1024 * 1024
const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif']

function encode(canvas: HTMLCanvasElement, type: string, quality: number) {
  return new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error('Η μετατροπή της εικόνας απέτυχε.'))), type, quality))
}

/**
 * Validates and converts an upload, in the browser, to 800/1600/2400 px wide variants with the photo's
 * own proportions. Every size is always produced (small photos are enlarged), so the site never asks for
 * a file that does not exist. WebP where the browser can encode it; otherwise JPEG (Safari returns PNG
 * for an unsupported type, which would be huge).
 */
export async function resizeImage(file: File): Promise<ResizedImage> {
  if (!TYPES.includes(file.type)) throw new Error('Υποστηρίζονται μόνο εικόνες JPEG, PNG, WebP ή AVIF.')
  if (file.size > MAX_BYTES) throw new Error('Η εικόνα είναι μεγαλύτερη από 30 MB.')
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Δεν ήταν δυνατή η ανάγνωση της εικόνας.')
  })
  const plan = uploadPlan(bitmap.width, bitmap.height)
  const variants: ResizedImage['variants'] = []
  for (const v of plan.variants) {
    const canvas = document.createElement('canvas')
    canvas.width = v.width
    canvas.height = v.height
    const ctx = canvas.getContext('2d')!
    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(bitmap, 0, 0, v.width, v.height)
    let blob = await encode(canvas, 'image/webp', 0.82)
    if (blob.type !== 'image/webp') {
      // JPEG has no transparency: put transparent areas (e.g. PNG drawings) on white, not black.
      ctx.globalCompositeOperation = 'destination-over'
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, v.width, v.height)
      ctx.globalCompositeOperation = 'source-over'
      blob = await encode(canvas, 'image/jpeg', 0.86)
    }
    variants.push({ width: v.width, blob })
  }
  bitmap.close()
  return { width: plan.width, height: plan.height, upscaled: plan.upscaled, variants }
}
