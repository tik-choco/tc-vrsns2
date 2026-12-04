import { isValidElement, toChildArray, type ComponentChildren, type VNode } from 'preact'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { App } from './app'
import { getLocale, setLocale, t } from './i18n'
import { ControlsPreview } from './ui/ControlsPreview'
import { GameOverlay } from './ui/GameOverlay'
import { JoinScreen } from './ui/JoinScreen'

const { session, resumeJoin } = vi.hoisted(() => {
  const resumeJoin = vi.fn()
  return {
    resumeJoin,
    session: {
      phase: 'idle', error: null as string | null, errorCode: null, discoveredRooms: [],
      resumeJoin, cancelResumeJoin: vi.fn(), join: vi.fn(), setInputEnabled: vi.fn(),
    },
  }
})

vi.mock('./ui/useSession', () => ({ useSession: () => session }))
vi.mock('./ui/GameOverlay', () => ({ GameOverlay: () => null }))

const effects: Array<() => void | (() => void)> = []
const appHooks: unknown[] = []
const formHooks: unknown[] = []
let hooks = appHooks
let hookIndex = 0

function useSlot<T>(initialize: () => T) {
  const slots = hooks
  const index = hookIndex++
  if (!(index in slots)) slots[index] = initialize()
  return { value: slots[index] as T, set: (value: T) => { slots[index] = value } }
}

vi.mock('preact/hooks', async (importOriginal) => ({
  ...await importOriginal<typeof import('preact/hooks')>(),
  useCallback: (callback: unknown) => callback,
  useEffect: (effect: () => void | (() => void)) => effects.push(effect),
  useMemo: (factory: () => unknown) => useSlot(factory).value,
  useRef: (current: unknown) => useSlot(() => ({ current })).value,
  useState: (initial: unknown) => {
    const { value, set } = useSlot(() => typeof initial === 'function' ? initial() : initial)
    return [value, set]
  },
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
  appHooks.length = 0
  formHooks.length = 0
  session.phase = 'idle'
  session.error = null
  vi.resetAllMocks()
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

function renderApp() {
  hooks = appHooks
  hookIndex = 0
  const app = walk(App())
  const join = app.find((node) => node.type === JoinScreen) as
    VNode<Parameters<typeof JoinScreen>[0]> | undefined
  hooks = formHooks
  hookIndex = 0
  const form = join ? walk(JoinScreen(join.props)) : []
  for (const effect of effects.splice(0)) effect()?.()
  return { app, form }
}

function initialize(search: string) {
  vi.stubGlobal('location', { search })
  return renderApp().form
}

const retryButton = (form: VNode<Props>[], label = t('resume.retry')) =>
  form.find((node) => node.type === 'button' && node.props.children === label)

it.each([
  ['en', 'This invite link contains an invalid room ID. Enter a valid room ID to join.'],
  ['ja', '招待リンクのルームIDが無効です。参加するには有効なルームIDを入力してください。'],
  ['zh-CN', '此邀请链接中的房间 ID 无效。请输入有效的房间 ID 以加入。'],
  ['zh-TW', '此邀请链接中的房间 ID 无效。请输入有效的房间 ID 以加入。'],
] as const)('shows the malformed invite warning in %s and leaves the room editable', (locale, warning) => {
  setLocale(locale)
  const form = initialize('?room=bad%20room')
  expect(resumeJoin).not.toHaveBeenCalled()
  expect(retryButton(form)).toBeUndefined()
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
  expect(retryButton(form)).toBeUndefined()
})

it.each([
  ['en', 'Retry saved room'],
  ['ja', '保存したルームへの参加を再試行'],
  ['zh-CN', '重试加入已保存的房间'],
  ['zh-TW', '重试加入已保存的房间'],
] as const)('retries a failed resume with the saved room and profile in %s', async (locale, label) => {
  setLocale(locale)
  let finishRetry!: () => void
  const pending = new Promise<void>((resolve) => { finishRetry = resolve })
  resumeJoin.mockImplementationOnce(() => {
    session.phase = 'error'
    session.error = 'Connection failed'
  }).mockImplementationOnce(async () => {
    session.phase = 'joining'
    session.error = null
    await pending
    session.phase = 'joined'
  })
  initialize('')
  renderApp()
  const { form } = renderApp()
  expect(form.find((node) => node.props.role === 'alert')?.props.children).toBe('Connection failed')
  const editRoom = form.find((node) => node.props.id === 'join-room')?.props.oninput as (event: unknown) => void
  editRoom({ target: { value: 'edited-room' } })
  const retry = retryButton(renderApp().form, label)
  expect(retry?.props).toMatchObject({ type: 'button', disabled: false })
  const click = retry?.props.onClick as () => Promise<void>
  const attempt = click()
  await click()
  expect(resumeJoin.mock.calls).toEqual([[resume, profile], [resume, profile]])
  const pendingForm = renderApp().form
  expect(retryButton(pendingForm, label)?.props.disabled).toBe(true)
  expect(pendingForm.find((node) => node.props.id === 'join-room')?.props.value).toBe('edited-room')
  finishRetry()
  await attempt
  const joined = renderApp()
  expect(joined.app.some((node) => node.type === GameOverlay)).toBe(true)
  expect(joined.form).toEqual([])
})

it('keeps the retry hidden after canceling an automatic resume', () => {
  setLocale('en')
  initialize('')
  const cancel = renderApp().app.find((node) => node.type === 'button' && node.props.children === 'Cancel')
  const click = cancel?.props.onClick as () => void
  click()
  expect(session.cancelResumeJoin).toHaveBeenCalledOnce()
  session.phase = 'error'
  session.error = 'Connection failed'
  expect(retryButton(renderApp().form)).toBeUndefined()
})

it('clears the retry when a manual join fails after a failed resume', () => {
  setLocale('en')
  initialize('')
  session.phase = 'error'
  session.error = 'Resume failed'
  renderApp()
  const { form } = renderApp()
  expect(retryButton(form)).toBeDefined()
  session.join.mockImplementationOnce(() => {
    session.phase = 'error'
    session.error = 'Connection failed'
  })
  const submit = form.find((node) => node.type === 'form')?.props.onSubmit as (event: unknown) => void
  submit({ preventDefault() {} })
  expect(session.join).toHaveBeenCalledOnce()
  const failedForm = renderApp().form
  expect(failedForm.find((node) => node.props.role === 'alert')?.props.children).toBe('Connection failed')
  expect(retryButton(failedForm)).toBeUndefined()
})


it('opens the controls preview without joining and preserves the join draft on return', () => {
  const form = initialize('?room=friend-room')
  const room = form.find((node) => node.props.id === 'join-room')
  const name = form.find((node) => node.type === 'input' && node.props.maxLength === 40)
  const edit = (field: VNode<Props> | undefined, value: string) => {
    const onInput = field?.props.oninput as (event: { target: { value: string } }) => void
    onInput({ target: { value } })
  }
  edit(room, 'draft-room')
  edit(name, 'Draft Visitor')

  const action = form.find((node) => node.props.children === t('preview.open'))
  expect(action?.props.type).toBe('button')
  const open = action?.props.onClick as () => void
  open()
  const opened = renderApp()
  expect(opened.form[0].props.hidden).toBe(true)
  expect(session.join).not.toHaveBeenCalled()
  expect(resumeJoin).not.toHaveBeenCalled()

  const preview = opened.app.find((node) => node.type === ControlsPreview)
  const exit = preview?.props.onExit as () => void
  exit()
  const returned = renderApp()
  expect(returned.form[0].props.hidden).toBe(false)
  expect(returned.form.find((node) => node.props.id === 'join-room')?.props.value).toBe('draft-room')
  expect(returned.form.find((node) => node.type === 'input' && node.props.maxLength === 40)?.props.value).toBe('Draft Visitor')
})
