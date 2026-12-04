import { expect, expectTypeOf, it } from 'vitest'
import { mistSignalingConfig } from './mistSignaling'

it('configures local-first Nostr signaling', () => {
  const { mode } = mistSignalingConfig().signaling

  expectTypeOf(mode).toEqualTypeOf<'nostr_auto'>()
  expect(mode).toBe('nostr_auto')
})
