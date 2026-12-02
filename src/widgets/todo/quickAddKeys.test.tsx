import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it } from 'vitest'
import { TodoWidget } from './TodoWidget'

/**
 * Real key presses, not fireEvent.submit. A form only submits on Enter if it
 * has a submit button or a single text box (the HTML "implicit submission"
 * rule), and fireEvent.submit skips that rule. These tests would have caught
 * the bug where adding the #tag box quietly stopped Enter from adding tasks.
 */
function StandaloneTodo() {
  const [config, setConfig] = useState<Record<string, unknown>>({})
  return (
    <TodoWidget
      widget={{ id: 'w1', type: 'todo', config }}
      onConfigChange={(_label, next) => setConfig(next)}
      onAddBelow={() => {}}
    />
  )
}

describe('quick-add with the keyboard and the button', () => {
  it('adds a task when you type and press Enter', async () => {
    const user = userEvent.setup()
    render(<StandaloneTodo />)
    await user.type(await screen.findByRole('textbox', { name: 'New task' }), 'Buy milk{Enter}')
    expect(await screen.findByRole('checkbox', { name: 'Buy milk' })).toBeInTheDocument()
  })

  it('adds a task with the Add button (handy on phones)', async () => {
    const user = userEvent.setup()
    render(<StandaloneTodo />)
    await user.type(await screen.findByRole('textbox', { name: 'New task' }), 'Call mom')
    await user.click(screen.getByRole('button', { name: 'Add task' }))
    expect(await screen.findByRole('checkbox', { name: 'Call mom' })).toBeInTheDocument()
  })

  it('Enter in the tag box adds the tag, not the task', async () => {
    const user = userEvent.setup()
    render(<StandaloneTodo />)
    await user.type(await screen.findByRole('textbox', { name: 'New task' }), 'Essay')
    await user.type(screen.getByRole('combobox', { name: 'Add a tag' }), 'english{Enter}')
    expect(await screen.findByRole('button', { name: 'Remove tag english' })).toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: 'Essay' })).toBeNull()
  })
})
