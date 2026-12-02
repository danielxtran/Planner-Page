import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { db } from '../../storage/db'
import { addImage, getImage } from '../../storage/images'
import { DEFAULT_CROP, imageStarterConfig, readImageConfig } from './imageConfig'
import { ImageWidget } from './ImageWidget'

function StandaloneImage({ start = {} }: { start?: Record<string, unknown> }) {
  const [config, setConfig] = useState<Record<string, unknown>>({
    ...imageStarterConfig({}),
    ...start,
  })
  return (
    <>
      <ImageWidget
        widget={{ id: 'w1', type: 'image', config }}
        onConfigChange={(_label, next) => setConfig(next)}
        onAddBelow={() => {}}
      />
      <output data-testid="config">{JSON.stringify(config)}</output>
    </>
  )
}

const rawConfig = () => JSON.parse(screen.getByTestId('config').textContent!)
const savedConfig = () => readImageConfig(rawConfig())
const png = (name: string, bytes = [137, 80, 78, 71, 1]) =>
  new File([new Uint8Array(bytes)], name, { type: 'image/png' })
/** The last file input on the page (the panel's "Add photos" once it's open). */
const fileInput = () =>
  [...document.querySelectorAll('input[type=file]')].at(-1) as HTMLInputElement

/**
 * The <img> element. Found directly, not by role: with an empty description an
 * image is (correctly) decorative, and decorative images have no "img" role.
 */
const findImg = () =>
  waitFor(() => {
    const img = document.querySelector('img')
    expect(img).not.toBeNull()
    return img!
  })

const stored = (bytes = [1, 2, 3]) =>
  addImage({ type: 'image/png', data: new Uint8Array(bytes).buffer, width: 40, height: 30 })

describe('ImageWidget', () => {
  it('adds a chosen picture, stores it, and shows it', async () => {
    render(<StandaloneImage />)
    fireEvent.change(fileInput(), { target: { files: [png('cat.png')] } })

    const img = await findImg()
    expect(img.getAttribute('src')).toMatch(/^blob:/)
    const [photo] = savedConfig().photos
    expect((await getImage(photo.imageId))?.type).toBe('image/png')
  })

  it('refuses a file that is not an image', async () => {
    render(<StandaloneImage />)
    const notes = new File(['hello'], 'notes.txt', { type: 'text/plain' })
    fireEvent.change(fileInput(), { target: { files: [notes] } })
    expect(await screen.findByRole('alert')).toHaveTextContent('Use a PNG, JPEG, WebP, or GIF')
    expect(await db.images.count()).toBe(0)
  })

  it('reads a widget saved before stacks as a one-photo stack, and saves the new shape', async () => {
    const old = await stored()
    render(<StandaloneImage start={{ imageId: old.id, alt: 'A cat', caption: 'Mochi' }} />)
    expect(await screen.findByRole('img', { name: 'A cat' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Edit Image' }))
    fireEvent.click(screen.getByRole('button', { name: 'Polaroid' }))
    await waitFor(() => expect(rawConfig().frame).toBe('polaroid'))
    expect(rawConfig()).not.toHaveProperty('imageId')
    expect(savedConfig().photos).toEqual([
      { imageId: old.id, alt: 'A cat', caption: 'Mochi', crop: DEFAULT_CROP },
    ])
  })

  it('stacks several photos, and clicking (or arrow keys) flips through them', async () => {
    const [a, b, c] = [await stored([1]), await stored([2]), await stored([3])]
    const photos = [a, b, c].map((s, i) => ({
      imageId: s.id,
      alt: `Photo ${i + 1}`,
      caption: '',
      crop: DEFAULT_CROP,
    }))
    render(<StandaloneImage start={{ frame: 'polaroid', photos }} />)
    expect(await screen.findByRole('img', { name: 'Photo 1' })).toBeInTheDocument()

    const stack = screen.getByRole('button', { name: 'Next photo (showing 1 of 3)' })
    fireEvent.click(stack)
    expect(await screen.findByRole('img', { name: 'Photo 2' })).toBeInTheDocument()
    fireEvent.keyDown(stack, { key: 'ArrowRight' })
    expect(await screen.findByRole('img', { name: 'Photo 3' })).toBeInTheDocument()
    // Past the last photo, it goes round to the first.
    fireEvent.click(stack)
    expect(await screen.findByRole('img', { name: 'Photo 1' })).toBeInTheDocument()
    fireEvent.keyDown(stack, { key: 'ArrowLeft' })
    expect(await screen.findByRole('img', { name: 'Photo 3' })).toBeInTheDocument()
  })

  it('adds several photos at once to the stack', async () => {
    render(<StandaloneImage />)
    fireEvent.change(fileInput(), { target: { files: [png('a.png'), png('b.png')] } })
    await waitFor(() => expect(savedConfig().photos).toHaveLength(2))
    expect(
      await screen.findByRole('button', { name: /Next photo \(showing 1 of 2\)/ }),
    ).toBeInTheDocument()
  })

  it('crops a photo, saved as one change', async () => {
    const s = await stored()
    render(<StandaloneImage start={{ photos: [{ imageId: s.id, alt: 'Cat' }] }} />)
    await screen.findByRole('img', { name: 'Cat' })
    fireEvent.click(screen.getByRole('button', { name: 'Edit Image' }))
    fireEvent.click(screen.getByRole('button', { name: 'Crop' }))

    fireEvent.click(screen.getByRole('button', { name: 'Square' }))
    fireEvent.change(screen.getByRole('slider', { name: 'Zoom' }), { target: { value: '2' } })
    fireEvent.change(screen.getByRole('slider', { name: 'Left / right' }), {
      target: { value: '20' },
    })
    // Nothing saved until "Save crop".
    expect(savedConfig().photos[0].crop).toEqual(DEFAULT_CROP)
    fireEvent.click(screen.getByRole('button', { name: 'Save crop' }))

    expect(savedConfig().photos[0].crop).toEqual({ aspect: 'square', x: 20, y: 50, zoom: 2 })
    const img = screen.getByRole('img', { name: 'Cat' })
    expect(img.style.objectPosition).toBe('20% 50%')
    expect(img.style.transform).toBe('scale(2)')
    expect(img.parentElement!.style.aspectRatio).toMatch(/^1( \/ 1)?$/)
  })

  it('resizes, edits the description, and removes a photo from the stack', async () => {
    const [a, b] = [await stored([1]), await stored([2])]
    render(
      <StandaloneImage
        start={{
          photos: [
            { imageId: a.id, alt: 'First' },
            { imageId: b.id, alt: 'Second' },
          ],
        }}
      />,
    )
    await screen.findByRole('img', { name: 'First' })
    fireEvent.click(screen.getByRole('button', { name: 'Edit Image' }))

    fireEvent.click(screen.getByRole('button', { name: 'Small' }))
    expect(savedConfig().size).toBe('s')

    const description = screen.getByRole('textbox', { name: 'Image description' })
    fireEvent.focus(description)
    fireEvent.change(description, { target: { value: 'A sleepy cat' } })
    fireEvent.blur(description)
    expect(savedConfig().photos[0].alt).toBe('A sleepy cat')

    fireEvent.click(screen.getByRole('button', { name: 'Remove this photo' }))
    expect(savedConfig().photos.map((p) => p.alt)).toEqual(['Second'])
    // The image itself stays stored, so undo can bring the photo back.
    expect(await getImage(a.id)).toBeDefined()
  })

  it('says when a stored image is missing', async () => {
    render(<StandaloneImage start={{ photos: [{ imageId: 'gone' }] }} />)
    expect(await screen.findByText('This image is missing.')).toBeInTheDocument()
  })
})
