import { registrationClosesAt } from './event.rules'

describe('registrationClosesAt', () => {
  const startAt = new Date('2026-12-05T08:30:00+07:00')

  it('closes when the event starts if there is no deadline', () => {
    expect(registrationClosesAt(startAt)).toEqual(startAt)
    expect(registrationClosesAt(startAt, '')).toEqual(startAt)
  })

  it('keeps the whole deadline day open, in Vietnam time', () => {
    expect(registrationClosesAt(startAt, '2026-12-01')).toEqual(new Date('2026-12-01T16:59:59.999Z'))
  })

  it('never stays open after the start', () => {
    expect(registrationClosesAt(startAt, '2026-12-05')).toEqual(startAt)
    expect(registrationClosesAt(startAt, '2026-12-31')).toEqual(startAt)
  })
})
