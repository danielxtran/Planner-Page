import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { UndoControls } from '../../layout/UndoControls'
import { db } from '../../storage/db'
import { listTags } from '../../storage/tags'
import { TodoWidget } from './TodoWidget'

function StandaloneTodo() {
  const [config, setConfig] = useState<Record<string, unknown>>({})
  return (
    <>
      <UndoControls />
      <TodoWidget
        widget={{ id: 'w1', type: 'todo', config }}
        onConfigChange={(_label, next) => setConfig(next)}
        onAddBelow={() => {}}
      />
    </>
  )
}

async function quickAdd(text: string, title: string) {
  const input = await screen.findByRole('textbox', { name: 'New task' })
  fireEvent.change(input, { target: { value: text } })
  fireEvent.submit(input)
  return screen.findByRole('checkbox', { name: title })
}

describe('tags in the to-do list', () => {
  it('quick-add shorthand makes tags and sets priority, as one undo step', async () => {
    render(<StandaloneTodo />)
    const box = await quickAdd('Read ch. 4 #school #reading !top', 'Read ch. 4')

    expect(box).toHaveAccessibleDescription(/Top priority.*tagged school, reading/)
    expect((await listTags()).map((t) => t.name)).toEqual(['school', 'reading'])

    fireEvent.click(screen.getByRole('button', { name: /undo/i }))
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Read ch. 4' })).toBeNull())
    // The tags it created went away with it.
    expect(await listTags()).toEqual([])
  })

  it('reuses an existing tag whatever its case', async () => {
    render(<StandaloneTodo />)
    await quickAdd('One #School', 'One')
    await quickAdd('Two #school', 'Two')
    expect((await listTags()).map((t) => t.name)).toEqual(['School'])
  })

  it('adds and removes tags while editing a task', async () => {
    render(<StandaloneTodo />)
    await quickAdd('Essay', 'Essay')
    fireEvent.click(screen.getByRole('button', { name: 'Edit "Essay"' }))
    const form = screen.getByRole('form', { name: 'Edit "Essay"' })

    const tagBox = within(form).getByRole('combobox', { name: 'Add a tag' })
    fireEvent.change(tagBox, { target: { value: 'writing' } })
    fireEvent.keyDown(tagBox, { key: 'Enter' })
    await within(form).findByRole('button', { name: 'Remove tag writing' })
    fireEvent.submit(form)

    await waitFor(async () => expect((await db.tasks.toArray())[0].tagIds).toHaveLength(1))
    expect(screen.getByRole('checkbox', { name: 'Essay' })).toHaveAccessibleDescription(
      'tagged writing',
    )
  })

  it('filters by tag, and flags and deletes unused tags', async () => {
    render(<StandaloneTodo />)
    await quickAdd('Lab report #lab', 'Lab report')
    await quickAdd('Groceries #errand', 'Groceries')

    fireEvent.click(screen.getByRole('button', { name: /^Filters/ }))
    const tagsGroup = screen.getByRole('group', { name: 'Tags' })
    fireEvent.click(within(tagsGroup).getByRole('button', { name: '#lab' }))
    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Groceries' })).toBeNull())
    expect(screen.getByRole('checkbox', { name: 'Lab report' })).toBeInTheDocument()

    // Delete the task with #errand, so that tag is now unused.
    fireEvent.click(within(tagsGroup).getByRole('button', { name: '#lab' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Delete "Groceries"' }))
    fireEvent.click(
      await within(tagsGroup).findByRole('button', { name: /Manage tags \(1 unused\)/ }),
    )
    fireEvent.click(screen.getByRole('button', { name: 'Delete tag errand' }))

    await waitFor(async () => expect((await listTags()).map((t) => t.name)).toEqual(['lab']))
  })
})
