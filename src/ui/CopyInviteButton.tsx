import { useState } from 'preact/hooks'
import { Check, Copy, TextSelect } from 'lucide-preact'
import { useTranslation } from '../i18n'

export function CopyInviteButton({
  inviteUrl,
  label = 'room.copy',
  onSelectInvite,
}: {
  inviteUrl: string
  label?: 'room.copy' | 'room.copyInvite'
  onSelectInvite: () => void
}) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)
  const [clipboardFailed, setClipboardFailed] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      setClipboardFailed(true)
    }
  }

  const text = t(clipboardFailed ? 'room.selectInvite' : copied ? 'room.copied' : label)
  const Icon = clipboardFailed ? TextSelect : copied ? Check : Copy
  return (
    <button type="button" class="btn btn-ghost btn-icon-text" onClick={clipboardFailed ? onSelectInvite : copy} aria-label={text}>
      <Icon size={16} aria-hidden="true" />
      <span class={label === 'room.copy' && !clipboardFailed ? 'btn-text-collapse' : undefined}>{text}</span>
    </button>
  )
}
