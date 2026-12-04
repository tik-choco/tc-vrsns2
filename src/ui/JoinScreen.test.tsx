import { isValidElement, toChildArray, type ComponentChildren, type VNode } from 'preact'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { getLocale, setLocale, type Locale } from '../i18n'
import { JoinScreen } from './JoinScreen'

vi.mock('preact/hooks', async (importOriginal) => ({
  ...await importOriginal<typeof import('preact/hooks')>(),
  useEffect: () => {},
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

function render() {
  return walk(
    JoinScreen({
      busy: false,
      error: null,
      errorCode: null,
      initialProfile: { name: 'Ada', color: '#ff0000' } as never,
      initialRoomId: 'plaza',
      discoveredRooms: [],
      onJoin: () => {},
    }),
  )
}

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
