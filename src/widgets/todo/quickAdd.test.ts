import { describe, expect, it } from 'vitest'
import { parseQuickAdd } from './quickAdd'

describe('parseQuickAdd', () => {
  it('pulls out #tags and a !priority, leaving the title', () => {
    expect(parseQuickAdd('Read ch. 4 #school #reading !high')).toEqual({
      title: 'Read ch. 4',
      tagNames: ['school', 'reading'],
      priority: 2,
    })
  })

  it('works anywhere in the line and with numbers', () => {
    expect(parseQuickAdd('!1 call mom #family')).toEqual({
      title: 'call mom',
      tagNames: ['family'],
      priority: 1,
    })
    expect(parseQuickAdd('Plan #café trip !avg')).toMatchObject({ tagNames: ['café'], priority: 3 })
  })

  it('ignores repeats and things that only look like shorthand', () => {
    expect(parseQuickAdd('Email bob@example.com about #Lab #lab')).toEqual({
      title: 'Email bob@example.com about',
      tagNames: ['Lab'],
      priority: undefined,
    })
    expect(parseQuickAdd('Buy milk!high')).toMatchObject({ title: 'Buy milk!high', tagNames: [] })
    expect(parseQuickAdd('Issue #12 is fixed')).toMatchObject({ tagNames: ['12'] })
  })

  it('keeps shorthand as the title when nothing else was typed', () => {
    expect(parseQuickAdd('#idea')).toEqual({ title: '#idea', tagNames: [] })
  })
})
