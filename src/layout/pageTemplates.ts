import type { Row, WidgetInstance } from '../storage/pages'
import { createWidget } from '../widgets/registry'
import { textStarterConfig } from '../widgets/text/textConfig'
import { DEFAULT_FILTER, type TaskFilter } from '../widgets/todo/taskFilter'
import { createRow } from './operations'

/**
 * Starting layouts for a new page. Each builds fresh widgets through the
 * registry, so a template can never drift out of step with what widgets
 * expect, and two pages from one template never share anything.
 */
export const PAGE_TEMPLATES = [
  { id: 'blank', label: 'Blank', description: 'An empty row to fill yourself.' },
  {
    id: 'student',
    label: 'Student',
    description: "This week's tasks, your calendar, class notes, sticky notes, and a journal.",
  },
  {
    id: 'work',
    label: 'Work',
    description: "Today's tasks, your calendar, meeting notes, and quick sticky notes.",
  },
  {
    id: 'daily',
    label: 'Daily',
    description: "A journal beside today's tasks, with a sticky pad for stray thoughts.",
  },
] as const

export type TemplateId = (typeof PAGE_TEMPLATES)[number]['id']

const todo = (title: string, filter: Partial<TaskFilter>) =>
  createWidget('todo', { title, filter: { ...DEFAULT_FILTER, ...filter } })

/** A row with these column widths, each column holding the given widgets. */
function row(columns: [number, WidgetInstance[]][]): Row {
  const base = createRow(columns.map(([width]) => width))
  return {
    ...base,
    columns: base.columns.map((column, i) => ({ ...column, widgets: columns[i][1] })),
  }
}

export function templateRows(id: TemplateId): Row[] {
  switch (id) {
    case 'blank':
      return [createRow([12])]
    case 'student':
      return [
        row([
          [8, [todo('This week', { status: 'open', due: 'next7', sort: 'due' })]],
          [4, [createWidget('calendar')]],
        ]),
        row([
          [4, [createWidget('notes', { title: 'Class notes', noteId: crypto.randomUUID() })]],
          [4, [createWidget('stickies')]],
          [4, [createWidget('journal')]],
        ]),
      ]
    case 'work':
      return [
        row([
          [8, [todo('Today', { status: 'open', due: 'today', sort: 'priority' })]],
          [4, [createWidget('calendar', { view: 'agenda', days: 3 })]],
        ]),
        row([
          [8, [createWidget('notes', { title: 'Meeting notes', noteId: crypto.randomUUID() })]],
          [4, [createWidget('stickies')]],
        ]),
      ]
    case 'daily':
      return [
        row([
          [
            12,
            [
              createWidget('text', {
                ...textStarterConfig({
                  variant: 'callout',
                  text: 'Pick one small thing to start with. That counts.',
                  icon: '🌱',
                  font: 'sans',
                  size: 'md',
                  background: 'mint',
                }),
              }),
            ],
          ],
        ]),
        row([
          [7, [createWidget('journal')]],
          [5, [todo('Today', { status: 'open', due: 'today' }), createWidget('stickies')]],
        ]),
      ]
  }
}
