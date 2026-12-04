import { isValidElement, toChildArray, type ComponentChildren, type VNode } from 'preact'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { getLocale, setLocale, t, type Locale } from '../i18n'
import { JoinScreen } from './JoinScreen'

vi.mock('preact/hooks', async (importOriginal) => ({
  ...await importOriginal<typeof import('preact/hooks')>(),
  useEffect: () => {},
  useRef: (current: unknown) => ({ current }),
  useState: (initial: unknown) => [typeof initial === 'function' ? initial() : initial, () => {}],
}))

const initialLocale = getLocale()

beforeEach(() => setLocale('en'))
afterEach(() => setLocale(initialLocale))

type Props = Record<string, unknown> & { children?: ComponentChildren }

function walk(node: ComponentChildren): VNode<Props>[] {
  return toChildArray(node)
    .filter(isValidElement)
    .flatMap((element) => {
      const vnode = element as VNode<Props>
      return [vnode, ...walk(vnode.props.children)]
    })
}

function render(initialRoomId = 'plaza') {
  return walk(
    JoinScreen({
      busy: false,
      error: null,
      errorCode: null,
      initialProfile: { name: 'Ada', color: '#ff0000' } as never,
      initialRoomId,
      discoveredRooms: [],
      onJoin: () => {},
    }),
  )
}

it.each(['en', 'ja', 'zh-CN'] as const)('describes the room input in %s', (locale) => {
  setLocale(locale)
  for (const roomId of ['friend-room', 'bad room!']) {
    const invalid = roomId === 'bad room!'
    const nodes = render(roomId)
    const input = nodes.find((node) => node.type === 'input' && node.props.value === roomId)!
    const descriptions = (input.props['aria-describedby'] as string)
      .split(' ')
      .map((id) => nodes.find((node) => node.props.id === id)?.props.children)

    expect(input.props['aria-invalid']).toBe(invalid)
    expect(descriptions).toEqual([
      t('join.roomChoice'),
      t(invalid ? 'join.roomInvalid' : 'join.roomHint'),
    ])
  }
})

const expected: Partial<Record<Locale, string>> = {
  en: 'On: the room is listed under Public rooms so anyone can find and join it. Off: only people with the room ID or invite link can join.',
  ja: 'オン：「公開ルーム」一覧に表示され、だれでも見つけて参加できます。オフ：ルームIDか招待リンクを知っている人だけが参加できます。',
  zh: '开启：房间会显示在“公开房间”列表中，任何人都能找到并加入。关闭：只有知道房间 ID 或邀请链接的人才能加入。',
}

for (const [locale, text] of Object.entries(expected) as [Locale, string][]) {
  it(`explains the public-room switch and links the explanation (${locale})`, () => {
    setLocale(locale)
    const nodes = render()
    const group = nodes.find((node) => node.props.role === 'group' && 'aria-describedby' in node.props)
    expect(group).toBeDefined()

    const describedBy = group!.props['aria-describedby'] as string
    const hint = nodes.find((node) => node.props.id === describedBy)
    expect(hint?.props.children).toBe(text)
    expect(hint?.props.class).toBe('field-hint')

    const label = nodes.find((node) => node.props.id === group!.props['aria-labelledby'])
    expect(walk(group!.props.children)).toContain(hint)
    expect(walk(group!.props.children)).toContain(label)
  })
}
