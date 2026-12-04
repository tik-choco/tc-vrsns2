import { isValidElement, toChildArray, type ComponentChildren, type VNode } from 'preact'
import { afterEach, expect, it, vi } from 'vitest'
import { getLocale, setLocale } from '../../i18n'
import { AvatarPanel } from './AvatarPanel'
import { CatalogPanel } from './CatalogPanel'

vi.mock('preact/hooks', () => ({
  useEffect: () => {},
  useRef: (current: unknown) => ({ current }),
  useState: (initial: unknown) => [initial, () => {}],
}))

type ElementProps = { children?: ComponentChildren; class?: string; href?: string; target?: string; rel?: string }

function findElement(
  children: ComponentChildren,
  matches: (element: VNode<ElementProps>) => boolean,
): VNode<ElementProps> | undefined {
  for (const child of toChildArray(children)) {
    if (!isValidElement(child)) continue
    const match = matches(child) ? child : findElement(child.props.children, matches)
    if (match) return match
  }
}

function textOf(children: ComponentChildren): string {
  return toChildArray(children)
    .map((child) => (isValidElement(child) ? textOf((child as VNode<ElementProps>).props.children) : String(child)))
    .join('')
}

const initialLocale = getLocale()
afterEach(() => setLocale(initialLocale))

it.each([
  ['en', 'No avatars available yet.', 'Upload or drag in a VRM file, or add one to tc-storage.'],
  ['ja', '利用できるアバターはまだありません。', 'VRM ファイルをアップロードまたはドラッグ＆ドロップするか、tc-storage に追加してください。'],
  ['zh', '暂无可用的头像。', '上传或拖入 VRM 文件，或将文件添加到 tc-storage。'],
] as const)('renders avatar empty-state guidance in %s', (locale, message, hint) => {
  setLocale(locale)
  const avatarPanel = AvatarPanel({
    avatars: [],
    townCharacters: [],
    currentAvatarCid: null,
    avatarBusy: false,
    avatarError: null,
    onUploadAvatar: vi.fn(),
    onEquipAvatar: vi.fn(),
    onRemoveAvatar: vi.fn(),
    onDismissAvatarError: vi.fn(),
    onEquipTownCharacter: vi.fn(),
    onClose: vi.fn(),
  })
  const catalog = findElement(avatarPanel, (element) => element.type === CatalogPanel)
  expect(catalog).toBeDefined()
  const panel = CatalogPanel(catalog!.props as unknown as Parameters<typeof CatalogPanel>[0])
  const emptyState = findElement(panel, (element) => element.props.class === 'catalog-empty')
  expect(findElement(emptyState, (element) => element.props.children === message)).toBeDefined()
  const hintElement = findElement(emptyState, (element) => element.props.class === 'catalog-hint')
  expect(hintElement).toBeDefined()
  expect(textOf(hintElement!.props.children)).toBe(hint)
  const link = findElement(hintElement!.props.children, (element) => element.type === 'a')
  expect(link).toBeDefined()
  expect(link!.props.href).toBe('../tc-storage/')
  expect(link!.props.target).toBe('_blank')
  expect(link!.props.rel).toContain('noopener')
  expect(textOf(link!.props.children)).toBe('tc-storage')
})
