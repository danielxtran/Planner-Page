import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { BACKUP_FORMAT } from '../storage/backup'
import { listTasks } from '../storage/tasks'

async function renderApp() {
  render(<App />)
  await screen.findByRole('heading', { name: 'To-do' })
}

async function addTask(title: string) {
  const input = screen.getByRole('textbox', { name: 'New task' })
  fireEvent.change(input, { target: { value: title } })
  fireEvent.submit(input)
  await screen.findByRole('checkbox', { name: title })
}

const backupFile = () =>
  new File(
    [
      JSON.stringify({
        format: BACKUP_FORMAT,
        version: 1,
        schema: 9,
        exportedAt: '2026-11-20T10:00:00.000Z',
        tables: {
          pages: [
            {
              id: 'p1',
              name: 'Restored',
              theme: 'graph',
              rows: [
                {
                  id: 'r1',
                  columns: [
                    { id: 'c1', width: 12, widgets: [{ id: 'w1', type: 'todo', config: {} }] },
                  ],
                },
              ],
              createdAt: '2026-11-01T00:00:00.000Z',
              updatedAt: '2026-11-01T00:00:00.000Z',
            },
          ],
          tasks: [
            {
              id: 't1',
              title: 'From the backup',
              done: false,
              priority: 4,
              categoryId: null,
              dueDate: null,
              tagIds: [],
              createdAt: '2026-11-01T00:00:00.000Z',
              updatedAt: '2026-11-01T00:00:00.000Z',
            },
          ],
        },
      }),
    ],
    'planner-hub-backup.json',
    { type: 'application/json' },
  )

describe('Backup panel', () => {
  it('nudges when there has been no backup, and stops after one', async () => {
    await renderApp()
    const button = screen.getByRole('button', { name: /^Backup/ })
    expect(button).toHaveAccessibleName('Backup (no backup in the last week)')

    fireEvent.click(button)
    fireEvent.click(screen.getByRole('button', { name: 'Download backup' }))
    expect(await screen.findByText(/Backup downloaded/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Backup/ })).toHaveAccessibleName('Backup')
  })

  it('restores a backup after confirming, and undo brings the old data back', async () => {
    await renderApp()
    await addTask('Already here')

    fireEvent.click(screen.getByRole('button', { name: /^Backup/ }))
    const input = document.querySelector('input[type=file]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [backupFile()] } })

    // Nothing is replaced until you confirm.
    const confirm = await screen.findByRole('button', { name: 'Replace my data' })
    expect(screen.getByRole('alert')).toHaveTextContent('(1 page, 1 task)')
    expect((await listTasks()).map((t) => t.title)).toEqual(['Already here'])

    fireEvent.click(confirm)
    expect(await screen.findByRole('checkbox', { name: 'From the backup' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Restored', current: 'page' })).toBeInTheDocument()

    fireEvent.click(await screen.findByRole('button', { name: /undo/i }))
    expect(await screen.findByRole('checkbox', { name: 'Already here' })).toBeInTheDocument()
    await waitFor(async () =>
      expect((await listTasks()).map((t) => t.title)).toEqual(['Already here']),
    )
  })

  it('explains a file that is not a backup, and changes nothing', async () => {
    await renderApp()
    fireEvent.click(screen.getByRole('button', { name: /^Backup/ }))
    const input = document.querySelector('input[type=file]') as HTMLInputElement
    fireEvent.change(input, {
      target: { files: [new File(['nope'], 'notes.json', { type: 'application/json' })] },
    })
    expect(await screen.findByText(/isn't a Planner Hub backup/)).toBeInTheDocument()
  })
})

describe('the N shortcut', () => {
  it('jumps to quick-add, but not while typing somewhere else', async () => {
    await renderApp()
    const quickAdd = screen.getByRole('textbox', { name: 'New task' })

    fireEvent.keyDown(document.body, { key: 'n' })
    expect(quickAdd).toHaveFocus()

    // Typing an "n" in another box must stay in that box.
    fireEvent.click(screen.getByRole('button', { name: 'Rename "To-do"' }))
    const title = screen.getByRole('textbox', { name: 'Widget title' })
    title.focus()
    fireEvent.keyDown(title, { key: 'n' })
    expect(title).toHaveFocus()
  })

  it('names the open page in the browser tab', async () => {
    await renderApp()
    await waitFor(() => expect(document.title).toBe('Home · Planner Hub'))
  })
})
