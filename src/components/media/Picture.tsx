import { useEffect, useRef, type CSSProperties, type SyntheticEvent } from 'react'
import type { ImageAsset } from '../../content/types'
import { fallbackSrc, getManifestEntry, srcSet } from '../../content/images'

interface PictureProps {
  image: ImageAsset
  /** Real rendered width hint, e.g. "(min-width: 1024px) 50vw, 100vw". */
  sizes: string
  /** Above-the-fold LCP image: eager + high priority. */
  priority?: boolean
  className?: string
  imgClassName?: string
  style?: CSSProperties
  /** Blur-up placeholder behind the image (off for letterboxed/contain images). */
  blur?: boolean
}

/**
 * Responsive <picture>: AVIF → WebP → JPEG, intrinsic width/height (no CLS),
 * lazy by default, blur-up LQIP behind the image. Works with manifest keys or absolute URLs (CMS).
 */
/**
 * CMS uploads made before every size was generated can lack the larger variants. When the chosen file
 * fails, step down to the next smaller one instead of showing a broken image.
 */
function fallBackToSmaller(img: HTMLImageElement, srcset: { width: number; url: string }[] | undefined) {
  if (!srcset?.length) return
  const sorted = [...srcset].sort((a, b) => a.width - b.width)
  const current = img.currentSrc || img.src
  const i = sorted.findIndex((v) => v.url === current)
  const next = i > 0 ? sorted[i - 1] : i === -1 ? sorted[sorted.length - 1] : null
  if (!next || next.url === current) return
  img.removeAttribute('srcset')
  img.removeAttribute('sizes')
  img.src = next.url
}

export function Picture({ image, sizes, priority = false, className, imgClassName = '', style, blur = true }: PictureProps) {
  const imgRef = useRef<HTMLImageElement>(null)
  const entry = getManifestEntry(image.src)
  const cmsSrcset = entry ? undefined : image.srcset
  const onError = (e: SyntheticEvent<HTMLImageElement>) => fallBackToSmaller(e.currentTarget, cmsSrcset)
  // A prerendered image can fail before React attaches onError: check once after hydration.
  useEffect(() => {
    const img = imgRef.current
    if (img && img.complete && img.naturalWidth === 0 && (img.currentSrc || img.src)) fallBackToSmaller(img, cmsSrcset)
  }, [cmsSrcset])
  const width = image.width ?? entry?.width
  const height = image.height ?? entry?.height
  const imgStyle: CSSProperties = {
    objectPosition: image.focal,
    backgroundImage: entry && blur ? `url("${entry.lqip}")` : undefined,
  }

  return (
    <picture className={className} style={style}>
      {entry && <source type="image/avif" srcSet={srcSet(image.src, 'avif')} sizes={sizes} />}
      {entry && <source type="image/webp" srcSet={srcSet(image.src, 'webp')} sizes={sizes} />}
      <img
        ref={imgRef}
        onError={onError}
        src={entry ? fallbackSrc(image.src) : (image.srcset?.find((v) => v.width >= 1600)?.url ?? image.src)}
        srcSet={entry ? srcSet(image.src, 'jpg') : image.srcset?.map((v) => `${v.url} ${v.width}w`).join(', ')}
        sizes={entry || image.srcset ? sizes : undefined}
        alt={image.alt}
        width={width}
        height={height}
        loading={priority ? 'eager' : 'lazy'}
        decoding={priority ? 'sync' : 'async'}
        fetchPriority={priority ? 'high' : 'auto'}
        className={imgClassName}
        style={imgStyle}
        draggable={false}
      />
    </picture>
  )
}
