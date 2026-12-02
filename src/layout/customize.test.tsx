import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { db } from '../storage/db'
import { getAppearance, saveAppearance } from '../storage/settings'

const root = () => document.documentElement

async function openCustomize() {
  render(<App />)
  await screen.findByRole('heading', { name: 'To-do' })
  fireEvent.click(screen.getByRole('button', { name: /Customize/ }))
  return screen.getByRole('group', { name: 'Customize' })
}

const section = (panel: HTMLElement, name: string) => within(panel).getByRole('group', { name })

describe('appearance storage', () => {
  it('starts at the defaults, saves changes, and refuses unknown values', async () => {
    expect(await getAppearance()).toEqual({
      textSize: 'md',
      pageWidth: 'cozy',
      palette: 'theme',
      spacing: 'cozy',
    })
    await saveAppearance({ palette: 'sage' })
    await saveAppearance({ textSize: 'lg' })
    expect(await getAppearance()).toMatchObject({
      textSize: 'lg',
      pageWidth: 'cozy',
      palette: 'sage',
    })
    expect(await db.settings.count()).toBe(1)
    await expect(saveAppearance({ palette: 'neon' as never })).rejects.toThrow('Unknown palette')
  })

  it('keeps every change when several are saved at once', async () => {
    await Promise.all([
      saveAppearance({ textSize: 'xl' }),
      saveAppearance({ pageWidth: 'wide' }),
      saveAppearance({ palette: 'ocean' }),
    ])
    expect(await getAppearance()).toMatchObject({
      textSize: 'xl',
      pageWidth: 'wide',
      palette: 'ocean',
    })
  })
})

describe('Customize panel', () => {
  it('changes text size, width, and colors right away, and saves them', async () => {
    const panel = await openCustomize()

    fireEvent.click(within(section(panel, 'Text size')).getByRole('button', { name: 'Large text' }))
    fireEvent.click(within(section(panel, 'Page width')).getByRole('button', { name: /Wide/ }))
    fireEvent.click(within(section(panel, 'Colors')).getByRole('button', { name: /Ocean/ }))

    await waitFor(() => expect(root().dataset.palette).toBe('ocean'))
    expect(root().dataset.textSize).toBe('lg')
    expect(root().dataset.pageWidth).toBe('wide')
    await waitFor(async () =>
      expect(await getAppearance()).toMatchObject({
        textSize: 'lg',
        pageWidth: 'wide',
        palette: 'ocean',
      }),
    )
    expect(within(section(panel, 'Colors')).getByRole('button', { name: /Ocean/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('"Match theme" removes the palette, so the page theme’s colors show', async () => {
    await saveAppearance({ palette: 'berry' })
    const panel = await openCustomize()
    await waitFor(() => expect(root().dataset.palette).toBe('berry'))

    fireEvent.click(within(section(panel, 'Colors')).getByRole('button', { name: /Match theme/ }))
    await waitFor(() => expect(root().dataset.palette).toBeUndefined())
  })

  it('each change is one undo step', async () => {
    const panel = await openCustomize()
    fireEvent.click(
      within(section(panel, 'Text size')).getByRole('button', { name: 'Extra large text' }),
    )
    await waitFor(() => expect(root().dataset.textSize).toBe('xl'))
    expect(await screen.findByText('Last: change text size')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /undo/i }))
    await waitFor(() => expect(root().dataset.textSize).toBe('md'))
    expect((await getAppearance()).textSize).toBe('md')
  })

  it('keeps the page paper choice here, per page', async () => {
    const panel = await openCustomize()
    fireEvent.click(
      within(section(panel, 'Paper for this page')).getByRole('button', { name: 'Bullet journal' }),
    )
    await waitFor(() => expect(root().dataset.theme).toBe('bujo'))
  })

  it('remembers the look for the next load, before the database answers', async () => {
    const panel = await openCustomize()
    fireEvent.click(within(section(panel, 'Colors')).getByRole('button', { name: /Sage/ }))
    await waitFor(() =>
      expect(JSON.parse(localStorage.getItem('planner-hub:appearance') ?? '{}').palette).toBe(
        'sage',
      ),
    )
    // (main.tsx reads this copy before the first paint; here we check it's written.)
  })
})
