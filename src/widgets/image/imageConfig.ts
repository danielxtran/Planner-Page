export const FRAMES = [
  { id: 'none', label: 'None' },
  { id: 'rounded', label: 'Rounded' },
  { id: 'taped', label: 'Taped' },
  { id: 'polaroid', label: 'Polaroid' },
] as const

/** How much of its column the picture takes up. */
export const SIZES = [
  { id: 's', label: 'Small', maxWidth: '60%' },
  { id: 'm', label: 'Medium', maxWidth: '80%' },
  { id: 'l', label: 'Large', maxWidth: '100%' },
] as const

/** Crop shapes. `ratio` is width / height; null keeps the photo's own shape. */
export const ASPECTS = [
  { id: 'original', label: 'Original', ratio: null },
  { id: 'square', label: 'Square', ratio: 1 },
  { id: 'landscape', label: '4:3', ratio: 4 / 3 },
  { id: 'portrait', label: '3:4', ratio: 3 / 4 },
  { id: 'wide', label: '16:9', ratio: 16 / 9 },
] as const

export type FrameId = (typeof FRAMES)[number]['id']
export type SizeId = (typeof SIZES)[number]['id']
export type AspectId = (typeof ASPECTS)[number]['id']

/**
 * A crop, stored as settings rather than by cutting the file: the original
 * photo is kept, so a crop can always be changed or undone.
 * `x`/`y` (0-100) is the point of the photo kept in view; `zoom` is 1-3.
 */
export interface Crop {
  aspect: AspectId
  x: number
  y: number
  zoom: number
}

export const DEFAULT_CROP: Crop = { aspect: 'original', x: 50, y: 50, zoom: 1 }
export const MAX_ZOOM = 3

/** One photo in the widget. The picture itself is in the images table. */
export interface Photo {
  imageId: string
  /** Read aloud by screen readers. Empty means the image is decorative. */
  alt: string
  caption: string
  crop: Crop
}

/** An image widget's saved settings: one photo, or a stack of them. */
export interface ImageConfig {
  photos: Photo[]
  frame: FrameId
  size: SizeId
}

const DEFAULTS: ImageConfig = { photos: [], frame: 'rounded', size: 'l' }
export const MAX_PHOTOS = 20

export const IMAGE_STARTERS: {
  label: string
  description: string
  config: Partial<ImageConfig>
}[] = [
  { label: 'Image', description: 'A picture from your computer.', config: { frame: 'rounded' } },
  {
    label: 'Polaroid photo',
    description: 'Instant-film frames with handwritten captions. Add several to make a stack.',
    config: { frame: 'polaroid', size: 'm' },
  },
  {
    label: 'Taped photo',
    description: 'A photo stuck on with washi tape at the corners.',
    config: { frame: 'taped' },
  },
]

const text = (value: unknown, max: number) => (typeof value === 'string' ? value.slice(0, max) : '')
const clamp = (value: unknown, min: number, max: number, fallback: number) =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, value))
    : fallback

export function readCrop(raw: unknown): Crop {
  if (typeof raw !== 'object' || raw === null) return DEFAULT_CROP
  const crop = raw as Record<string, unknown>
  return {
    aspect: ASPECTS.some((a) => a.id === crop.aspect) ? (crop.aspect as AspectId) : 'original',
    x: clamp(crop.x, 0, 100, 50),
    y: clamp(crop.y, 0, 100, 50),
    zoom: clamp(crop.zoom, 1, MAX_ZOOM, 1),
  }
}

function readPhoto(raw: unknown): Photo | null {
  if (typeof raw !== 'object' || raw === null) return null
  const photo = raw as Record<string, unknown>
  if (typeof photo.imageId !== 'string' || !photo.imageId) return null
  return {
    imageId: photo.imageId,
    alt: text(photo.alt, 300),
    caption: text(photo.caption, 200),
    crop: readCrop(photo.crop),
  }
}

/**
 * Reads stored settings. Widgets saved before stacks existed have one
 * `imageId` (with `alt` and `caption`) instead of `photos`; they're read as a
 * one-photo stack, so old layouts keep working without a migration.
 */
export function readImageConfig(config: Record<string, unknown>): ImageConfig {
  let photos = Array.isArray(config.photos)
    ? config.photos.map(readPhoto).filter((p): p is Photo => p !== null)
    : []
  if (photos.length === 0 && typeof config.imageId === 'string' && config.imageId) {
    photos = [
      {
        imageId: config.imageId,
        alt: text(config.alt, 300),
        caption: text(config.caption, 200),
        crop: DEFAULT_CROP,
      },
    ]
  }
  return {
    photos: photos.slice(0, MAX_PHOTOS),
    frame: FRAMES.some((f) => f.id === config.frame) ? (config.frame as FrameId) : DEFAULTS.frame,
    size: SIZES.some((s) => s.id === config.size) ? (config.size as SizeId) : DEFAULTS.size,
  }
}

export function imageStarterConfig(changes: Partial<ImageConfig>): ImageConfig {
  return { ...DEFAULTS, ...changes }
}
