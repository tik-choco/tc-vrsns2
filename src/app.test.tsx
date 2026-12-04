import { isValidElement, toChildArray, type ComponentChildren, type VNode } from 'preact'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './app'
import { getLocale, setLocale } from './i18n'
import { JoinScreen } from './ui/JoinScreen'

const { resumeJoin } = vi.hoisted(() => ({ resumeJoin: vi.fn() }))

vi.mock('./ui/useSession', () => ({
  useSession: () => ({ phase: 'idle', error: null, errorCode: null, discoveredRooms: [], resumeJoin }),
}))
vi.mock('./ui/GameOverlay', () => ({ GameOverlay: () => null }))

const effects: Array<() => void | (() => void)> = []
vi.mock('preact/hooks', async (importOriginal) => ({
  ...await importOriginal<typeof import('preact/hooks')>(),
  useCallback: (callback: unknown) => callback,
  useEffect: (effect: () => void | (() => void)) => effects.push(effect),
  useMemo: (factory: () => unknown) => factory(),
  useRef: (current: unknown) => ({ current }),
  useState: (initial: unknown) => [typeof initial === 'function' ? initial() : initial, () => {}],
}))

const initialLocale = getLocale()
const resume = { roomId: 'resume-room', updatedAt: 1 }
const profile = { name: 'Ada', color: '#ff0000' }

beforeEach(() => {
  const storage = new Map([
    ['tc-vrsns2:profile-v1', JSON.stringify(profile)],
    ['tc-vrsns2:resume-v1', JSON.stringify(resume)],
    ['tc-vrsns2:room-v1', 'last-room'],
  ])
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
  })
})

afterEach(() => {
  effects.length = 0
  resumeJoin.mockClear()
  setLocale(initialLocale)
  vi.unstubAllGlobals()
})

type Props = Record<string, unknown> & { children?: ComponentChildren }

function walk(children: ComponentChildren): VNode<Props>[] {
  return toChildArray(children)
    .filter(isValidElement)
    .flatMap((element) => {
      const node = element as VNode<Props>
      return [node, ...walk(node.props.children)]
    })
}

function initialize(search: string) {
  vi.stubGlobal('location', { search })
  const join = walk(App()).find((node) => node.type === JoinScreen) as
    VNode<Parameters<typeof JoinScreen>[0]> | undefined
  const form = join ? walk(JoinScreen(join.props)) : []
  for (const effect of effects.splice(0)) effect()?.()
  return form
}

it.each([
  ['en', 'This invite link contains an invalid room ID. Enter a valid room ID to join.'],
  ['ja', '招待リンクのルームIDが無効です。参加するには有効なルームIDを入力してください。'],
  ['zh-CN', '此邀请链接中的房间 ID 无效。请输入有效的房间 ID 以加入。'],
  ['zh-TW', '此邀请链接中的房间 ID 无效。请输入有效的房间 ID 以加入。'],
] as const)('shows the malformed invite warning in %s and leaves the room editable', (locale, warning) => {
  setLocale(locale)
  const form = initialize('?room=bad%20room')
  expect(resumeJoin).not.toHaveBeenCalled()
  expect(form.find((node) => node.props.role === 'alert')?.props.children).toBe(warning)
  expect(form.find((node) => node.props.id === 'join-room')?.props).toMatchObject({
    value: '',
    oninput: expect.any(Function),
  })
  expect(form.find((node) => node.props.type === 'submit')?.props.disabled).toBe(true)
})

it.each(['', '?room=resume-room'])('resumes the saved room with search %j', (search) => {
  expect(initialize(search)).toEqual([])
  expect(resumeJoin).toHaveBeenCalledWith(resume, expect.objectContaining(profile))
})

it('prefills a valid invite to a different room', () => {
  const form = initialize('?room=friend-room')
  expect(resumeJoin).not.toHaveBeenCalled()
  expect(form.find((node) => node.props.id === 'join-room')?.props.value).toBe('friend-room')
  expect(form.some((node) => node.props.role === 'alert')).toBe(false)
})
