import { open, seal } from './secret-box'

describe('secret box', () => {
  const secret = 'x'.repeat(32)

  it('reads back what it sealed, which does not contain the value', () => {
    const sealed = seal('mật khẩu', secret)
    expect(sealed).not.toContain('mật khẩu')
    expect(open(sealed, secret)).toBe('mật khẩu')
  })

  it('gives nothing for another secret or an altered value', () => {
    const sealed = seal('value', secret)
    expect(open(sealed, 'y'.repeat(32))).toBeNull()
    expect(open(sealed.slice(0, -4), secret)).toBeNull()
    expect(open('nonsense', secret)).toBeNull()
  })
})
