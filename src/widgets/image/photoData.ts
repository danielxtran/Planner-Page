import { useEffect, useState } from 'react'
import { messageOf } from '../../state/errorStore'
import { getImage } from '../../storage/images'
import { ASPECTS, type Crop } from './imageConfig'

export type Picture =
  | { id: string; url: string; width: number | null; height: number | null }
  | { id: string; error: string }

/**
 * Loads a stored image and gives back a temporary `blob:` URL for <img>. The URL
 * is released when the image changes or the widget goes away, so memory isn't leaked.
 */
export function useImageUrl(imageId: string | null): Picture | null {
  const [picture, setPicture] = useState<Picture | null>(null)

  useEffect(() => {
    if (!imageId) return
    let current = true
    let url: string | undefined
    getImage(imageId).then(
      (image) => {
        if (!current) return
        if (!image) {
          setPicture({ id: imageId, error: 'This image is missing.' })
          return
        }
        url = URL.createObjectURL(new Blob([image.data], { type: image.type }))
        setPicture({ id: imageId, url, width: image.width, height: image.height })
      },
      (e: unknown) => current && setPicture({ id: imageId, error: messageOf(e) }),
    )
    return () => {
      current = false
      if (url) URL.revokeObjectURL(url)
    }
  }, [imageId])

  return picture?.id === imageId ? picture : null
}

/** The box's shape (width / height) for a crop: the chosen shape, or the photo's own. */
export function cropRatio(crop: Crop, picture: Picture | null): number | null {
  const chosen = ASPECTS.find((a) => a.id === crop.aspect)?.ratio ?? null
  if (chosen) return chosen
  if (picture && 'url' in picture && picture.width && picture.height) {
    return picture.width / picture.height
  }
  return null
}
