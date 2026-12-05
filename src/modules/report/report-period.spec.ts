import { lastMonths } from './report-period'

describe('lastMonths', () => {
  it('starts a month at midnight in Vietnam', () => {
    // 31 December, 17:00 UTC is already 1 January in Vietnam.
    expect(lastMonths(new Date('2025-12-31T17:00:00Z'), 2)).toEqual([
      { key: '2025-12', start: new Date('2025-11-30T17:00:00Z') },
      { key: '2026-01', start: new Date('2025-12-31T17:00:00Z') }
    ])
  })

  it('stays in the old month until then', () => {
    expect(lastMonths(new Date('2025-12-31T16:59:59Z'), 1)[0].key).toBe('2025-12')
  })
})
