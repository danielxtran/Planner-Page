import type { CSSProperties } from 'react'
import type { Crop } from './imageConfig'
import { cropRatio, type Picture } from './photoData'

/**
 * A photo drawn with its crop. Nothing is cut: the box has the crop's shape,
 * the image covers it (object-fit: cover), `object-position` picks which part
 * shows, and a scale zooms in around that same point.
 */
export function CroppedPhoto({
  picture,
  crop,
  alt,
}: {
  picture: Picture | null
  crop: Crop
  alt: string
}) {
  if (!picture || 'error' in picture) {
    return (
      <div className="grid aspect-[4/3] place-items-center bg-paper text-sm text-ink-soft">
        {picture && 'error' in picture ? picture.error : 'Loading…'}
      </div>
    )
  }
  const ratio = cropRatio(crop, picture)
  const position = `${crop.x}% ${crop.y}%`
  const style: CSSProperties = {
    objectPosition: position,
    transform: crop.zoom > 1 ? `scale(${crop.zoom})` : undefined,
    transformOrigin: position,
  }
  return (
    <div className="overflow-hidden" style={ratio ? { aspectRatio: String(ratio) } : undefined}>
      <img
        src={picture.url}
        alt={alt}
        width={picture.width ?? undefined}
        height={picture.height ?? undefined}
        draggable={false}
        style={style}
        // Without a known shape (an old GIF), the image sets its own height.
        className={`block w-full ${ratio ? 'h-full object-cover' : 'h-auto'}`}
      />
    </div>
  )
}
