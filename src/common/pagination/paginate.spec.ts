import { searchPattern, withSearch } from './paginate'

describe('withSearch', () => {
  const filter = { status: 'published', $or: [{ a: 1 }] }

  it('leaves the filter alone without a search', () => {
    expect(withSearch(filter, undefined, ['name'])).toBe(filter)
  })

  it('keeps the filter, including its own $or, beside the search', () => {
    const pattern = searchPattern('ann')
    expect(withSearch(filter, 'ann', ['name', 'email'])).toEqual({
      $and: [filter, { $or: [{ name: pattern }, { email: pattern }] }]
    })
  })
})

describe('searchPattern', () => {
  const finds = (search: string, text: string) => searchPattern(search).test(text)

  it('matches typed text as it is, never as a pattern', () => {
    const text = 'a.*+?^${}()|[]\\b'
    expect(finds(text, `x ${text} y`)).toBe(true)
    expect(finds('.*', 'anything')).toBe(false)
  })

  it('ignores letter case and Vietnamese accents, both ways', () => {
    expect(finds('lua', 'Giống LÚA mới')).toBe(true)
    expect(finds('lúa', 'giong lua moi')).toBe(true)
    expect(finds('lụa', 'Lúa')).toBe(true)
    expect(finds('dau xanh', 'Đậu Xanh')).toBe(true)
    expect(finds('ĐẬU', 'dau')).toBe(true)
    expect(finds('nguyen', 'NGUYỄN')).toBe(true)
    expect(finds('ưu', 'uu')).toBe(true)
  })

  it('finds text stored with decomposed accents', () => {
    expect(finds('lúa', 'Lúa'.normalize('NFD'))).toBe(true)
    expect(finds('Nguyễn', 'nguyễn'.normalize('NFD'))).toBe(true)
  })

  it('still tells other letters apart', () => {
    expect(finds('lua', 'lia')).toBe(false)
    expect(finds('do', 'to')).toBe(false)
  })
})
