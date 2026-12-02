/**
 * Interface tests for this round's features, through the real components:
 * journal pages and streak, subtasks, sticky-note editing and tasks, the
 * calendar week and "+ task", focus mode, duplicating, row limits, page
 * templates, spacing, and the Night palette.
 */
import type { Editor } from '@tiptap/react'
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { addDays } from 'date-fns'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import App from './App'
import { UndoControls } from './layout/UndoControls'
import { addCalendarSource, replaceCalendarEvents } from './storage/calendars'
import { db } from './storage/db'
import { getJournalEntry, saveJournalEntry } from './storage/journal'
import { listPages } from './storage/pages'
import { listStickyNotes, saveStickyBoard, stickDraftAside } from './storage/stickies'
import { addTask, listTasks } from './storage/tasks'
import { CalendarWidget } from './widgets/calendar/CalendarWidget'
import { localDate } from './widgets/calendar/syncWindow'
import { JournalWidget } from './widgets/journal/JournalWidget'
import { StickyNotesWidget } from './widgets/sticky/StickyNotesWidget'

/** Any widget, with its settings in React state standing in for the page layout. */
function Standalone({
  Widget,
  type,
  start = {},
}: {
  Widget: typeof JournalWidget
  type: string
  start?: Record<string, unknown>
}) {
  const [config, setConfig] = useState<Record<string, unknown>>(start)
  return (
    <>
      <UndoControls />
      <Widget
        widget={{ id: 'w1', type, config }}
        onConfigChange={(_label, next) => setConfig(next)}
        onAddBelow={() => {}}
      />
    </>
  )
}

const editorIn = async (name: RegExp) =>
  ((await screen.findByRole('textbox', { name })) as HTMLElement & { editor: Editor }).editor

async function renderApp() {
  render(<App />)
  await screen.findByRole('heading', { name: 'To-do' })
}

const today = localDate(new Date())

describe('journal: two pages, streak, moods', () => {
  it('saves the free write separately from the prompt answer', async () => {
    render(<Standalone Widget={JournalWidget} type="journal" />)
    const answer = await editorIn(/prompt answer for/)
    const free = await editorIn(/free write for/)

    act(() => {
      answer.commands.insertContent('Answering the prompt.')
      free.commands.insertContent('Random thoughts about soup.')
    })

    await waitFor(async () => {
      const entry = await getJournalEntry(today)
      expect(JSON.stringify(entry?.doc)).toContain('Answering the prompt.')
      expect(JSON.stringify(entry?.freeDoc)).toContain('Random thoughts about soup.')
    })
  })

  it('can show just one page', async () => {
    render(<Standalone Widget={JournalWidget} type="journal" />)
    await editorIn(/free write for/)
    fireEvent.click(screen.getByRole('button', { name: 'Journal options' }))

    fireEvent.click(screen.getByRole('button', { name: 'Free write only' }))
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Prompt' })).toBeNull())
    expect(screen.getByRole('region', { name: 'Free write' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Prompt only' }))
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Free write' })).toBeNull())
  })

  it('shows a streak and the month’s moods', async () => {
    for (let i = 1; i <= 3; i++) {
      await saveJournalEntry(localDate(addDays(new Date(), -i)), { mood: 'good' }, 'P')
    }
    render(<Standalone Widget={JournalWidget} type="journal" />)
    expect(await screen.findByText('3-day streak')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Past entries' }))
    const chart = await screen.findByRole('list', { name: 'Moods this month' })
    // At least the days of this month among the three are counted as Good.
    expect(within(chart).getByText(/Good/).closest('li')).toHaveTextContent(/[1-3] days?/)
  })
})

describe('subtasks', () => {
  it('adds and checks off steps, with progress on the task', async () => {
    await renderApp()
    const input = screen.getByRole('textbox', { name: 'New task' })
    fireEvent.change(input, { target: { value: 'Essay' } })
    fireEvent.submit(input)
    await screen.findByRole('checkbox', { name: 'Essay' })

    fireEvent.click(screen.getByRole('button', { name: 'Steps for "Essay"' }))
    const stepBox = screen.getByRole('textbox', { name: 'Add a step to "Essay"' })
    for (const step of ['Outline', 'Draft']) {
      fireEvent.change(stepBox, { target: { value: step } })
      fireEvent.keyDown(stepBox, { key: 'Enter' })
      await screen.findByRole('checkbox', { name: step })
    }
    fireEvent.click(screen.getByRole('checkbox', { name: 'Outline' }))

    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Essay' })).toHaveAccessibleDescription(
        '1 of 2 steps done',
      ),
    )
    expect((await listTasks())[0].subtasks.map((s) => [s.title, s.done])).toEqual([
      ['Outline', true],
      ['Draft', false],
    ])
  })
})

describe('sticky notes: edit and make a task', () => {
  async function renderPile() {
    await saveStickyBoard('b1', { draft: 'Call the dentist\nbefore Friday' })
    await stickDraftAside('b1')
    render(<Standalone Widget={StickyNotesWidget} type="stickies" start={{ boardId: 'b1' }} />)
    fireEvent.click(await screen.findByRole('button', { name: /show all 1 note/i }))
  }

  it('edits a stuck note', async () => {
    await renderPile()
    fireEvent.click(screen.getByRole('button', { name: /^Edit note/ }))
    const box = screen.getByRole('textbox', { name: 'Edit sticky note' })
    fireEvent.change(box, { target: { value: 'Call the dentist today' } })
    fireEvent.blur(box)
    await waitFor(async () =>
      expect((await listStickyNotes('b1'))[0].text).toBe('Call the dentist today'),
    )
  })

  it('turns a note into a task (first line as the title), undoably', async () => {
    await renderPile()
    fireEvent.click(screen.getByRole('button', { name: /^Make "Call the dentist/ }))

    await waitFor(async () =>
      expect((await listTasks()).map((t) => t.title)).toEqual(['Call the dentist']),
    )
    expect(await listStickyNotes('b1')).toEqual([])

    fireEvent.click(await screen.findByRole('button', { name: /undo/i }))
    await waitFor(async () => expect(await listStickyNotes('b1')).toHaveLength(1))
    expect(await listTasks()).toEqual([])
  })
})

describe('calendar: week view and "+ task"', () => {
  async function seed() {
    const source = await addCalendarSource({
      kind: 'canvas',
      name: 'Classes',
      color: 'peach',
      feedUrl: 'https://x.instructure.com/feeds/calendars/user_a.ics',
    })
    await replaceCalendarEvents(source.id, [
      { title: 'Lab report', start: today, end: null, allDay: true, location: null, url: null },
    ])
  }

  it('adds an event to the to-do list, due that day, once', async () => {
    await seed()
    render(<Standalone Widget={CalendarWidget} type="calendar" />)
    fireEvent.click(
      await screen.findByRole('button', { name: 'Add "Lab report" to your to-do list' }),
    )

    await waitFor(async () =>
      expect((await listTasks()).map((t) => [t.title, t.dueDate])).toEqual([['Lab report', today]]),
    )
    expect(
      await screen.findByRole('button', { name: '"Lab report" is in your to-do list' }),
    ).toBeDisabled()
  })

  it('switches to a week of seven days, with today marked', async () => {
    await seed()
    render(<Standalone Widget={CalendarWidget} type="calendar" />)
    await screen.findByText('Lab report')
    fireEvent.click(screen.getByRole('button', { name: 'Calendars' }))
    fireEvent.click(screen.getByRole('button', { name: 'Week' }))

    expect(await screen.findByRole('button', { name: 'Next week' })).toBeInTheDocument()
    const days = document.querySelectorAll('ol > li')
    expect(days).toHaveLength(7)
    const todayCell = document.querySelector('[aria-current="date"]')!
    expect(todayCell).toHaveTextContent('Lab report')

    fireEvent.click(screen.getByRole('button', { name: 'Next week' }))
    await waitFor(() => expect(screen.queryByText('Lab report')).toBeNull())
    fireEvent.click(screen.getByRole('button', { name: 'This week' }))
    expect(await screen.findByText('Lab report')).toBeInTheDocument()
  })
})

describe('focus mode', () => {
  it('shows one task at a time; Done moves on; Escape closes and returns focus', async () => {
    await addTask('Later thing', { priority: 4 })
    await addTask('Most urgent', { priority: 1 })
    await renderApp()

    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))
    const dialog = await screen.findByRole('dialog', { name: 'Focus' })
    expect(within(dialog).getByText('Most urgent')).toBeInTheDocument()
    // The hub behind is out of reach while focusing.
    expect(document.querySelector('main')).toHaveAttribute('inert')

    fireEvent.click(within(dialog).getByRole('button', { name: '✓ Done' }))
    expect(await within(dialog).findByText('Later thing')).toBeInTheDocument()
    await waitFor(async () =>
      expect((await listTasks()).find((t) => t.title === 'Most urgent')?.done).toBe(true),
    )

    fireEvent.keyDown(dialog, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    await waitFor(() => expect(screen.getByRole('button', { name: 'Focus' })).toHaveFocus())
  })

  it('skips a task for now, and has a timer', async () => {
    await addTask('First', { priority: 1 })
    await addTask('Second', { priority: 2 })
    await renderApp()
    fireEvent.click(screen.getByRole('button', { name: 'Focus' }))
    const dialog = await screen.findByRole('dialog', { name: 'Focus' })
    await within(dialog).findByText('First')

    fireEvent.click(within(dialog).getByRole('button', { name: 'Skip for now →' }))
    expect(await within(dialog).findByText('Second')).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('button', { name: '5 min' }))
    expect(within(dialog).getByRole('timer')).toHaveTextContent('5:00')
    fireEvent.click(within(dialog).getByRole('button', { name: 'Start timer' }))
    expect(within(dialog).getByRole('button', { name: 'Pause' })).toBeInTheDocument()
  })
})

describe('layout: duplicate, limits, templates', () => {
  it('duplicates a widget right below itself', async () => {
    await renderApp()
    fireEvent.click(screen.getByRole('button', { name: 'Edit layout' }))
    fireEvent.click(screen.getByRole('button', { name: 'Duplicate To-do list widget' }))
    await waitFor(() => expect(screen.getAllByRole('heading', { name: 'To-do' })).toHaveLength(2))
    const [page] = await listPages()
    expect(page.rows[0].columns[0].widgets.map((w) => w.type)).toEqual(['todo', 'todo'])
  })

  it('a row’s widget limit closes its full columns to new widgets', async () => {
    await renderApp()
    fireEvent.click(screen.getByRole('button', { name: 'Edit layout' }))
    const row = screen.getByRole('group', { name: 'Row 1' })
    fireEvent.change(within(row).getByRole('combobox', { name: 'Per column' }), {
      target: { value: '1' },
    })

    expect(await within(row).findByText(/Full \(1 per column/)).toBeInTheDocument()
    expect(within(row).queryByRole('button', { name: /Add widget to/ })).toBeNull()
    await waitFor(async () => expect((await listPages())[0].rows[0].maxPerColumn).toBe(1))
  })

  it('a row can have its own spacing', async () => {
    await renderApp()
    fireEvent.click(screen.getByRole('button', { name: 'Edit layout' }))
    const row = screen.getByRole('group', { name: 'Row 1' })
    fireEvent.change(within(row).getByRole('combobox', { name: 'Spacing' }), {
      target: { value: 'roomy' },
    })
    await waitFor(() =>
      expect(screen.getByRole('group', { name: 'Row 1' })).toHaveAttribute('data-spacing', 'roomy'),
    )
  })

  it('makes a new page from a template, ready to use', async () => {
    await renderApp()
    fireEvent.click(screen.getByRole('button', { name: '+ New page' }))
    fireEvent.change(screen.getByRole('textbox', { name: 'New page name' }), {
      target: { value: 'School' },
    })
    fireEvent.click(screen.getByRole('radio', { name: /Student/ }))
    fireEvent.click(screen.getByRole('button', { name: 'Create page' }))

    expect(await screen.findByRole('heading', { name: 'This week' })).toBeInTheDocument()
    expect(await screen.findByRole('heading', { name: 'Class notes' })).toBeInTheDocument()
    // A template opens ready to use, not in edit mode.
    expect(screen.getByRole('button', { name: 'Edit layout' })).toBeInTheDocument()
    expect((await listPages()).map((p) => p.name)).toEqual(['Home', 'School'])
  })
})

describe('Customize: Night and spacing', () => {
  it('switches to the Night palette and roomy spacing', async () => {
    await renderApp()
    fireEvent.click(screen.getByRole('button', { name: /Customize/ }))
    const panel = screen.getByRole('group', { name: 'Customize' })
    fireEvent.click(within(panel).getByRole('button', { name: /Night/ }))
    fireEvent.click(
      within(within(panel).getByRole('group', { name: 'Spacing' })).getByRole('button', {
        name: 'Roomy',
      }),
    )

    await waitFor(() => expect(document.documentElement.dataset.palette).toBe('night'))
    await waitFor(() => expect(document.documentElement.dataset.spacing).toBe('roomy'))
    expect(await db.settings.count()).toBe(1)
  })
})
