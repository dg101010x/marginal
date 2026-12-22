import { describe, expect, it } from 'vitest'
import { buttonWidth, makeNonce, sha256Hex } from './google-id'

describe('sha256Hex', () => {
  it('matches the FIPS 180-2 "abc" test vector as lowercase hex', async () => {
    expect(await sha256Hex('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})

describe('makeNonce', () => {
  it('hashes the raw nonce string, which is what Supabase recomputes', async () => {
    const { raw, hashed } = await makeNonce()
    expect(raw).toMatch(/^[A-Za-z0-9+/]{43}=$/) // 32 random bytes, base64
    expect(hashed).toMatch(/^[0-9a-f]{64}$/)
    expect(hashed).toBe(await sha256Hex(raw))
  })

  it('is fresh every time', async () => {
    const [a, b] = await Promise.all([makeNonce(), makeNonce()])
    expect(a.raw).not.toBe(b.raw)
  })
})

describe('buttonWidth', () => {
  it('clamps to the 200 to 400 px range GIS accepts', () => {
    expect(buttonWidth(120)).toBe(200)
    expect(buttonWidth(368.7)).toBe(368)
    expect(buttonWidth(900)).toBe(400)
  })
})
