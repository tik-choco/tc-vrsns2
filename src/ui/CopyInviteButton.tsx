import { useState } from 'preact/hooks'
import { Check, Copy } from 'lucide-preact'
import { useTranslation } from '../i18n'

export function CopyInviteButton({
  inviteUrl,
  label = 'room.copy',
}: {
  inviteUrl: string
  label?: 'room.copy' | 'room.copyInvite'
}) {
  const { t } = useTranslation()
  const [copied, setCopied] = useState(false)

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch {
      // Clipboard may be blocked (insecure context / permissions).
    }
  }

  const text = t(copied ? 'room.copied' : label)
  return (
    <button type="button" class="btn btn-ghost btn-icon-text" onClick={copy} aria-label={text}>
      {copied ? <Check size={16} aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}
      <span class={label === 'room.copy' ? 'btn-text-collapse' : undefined}>{text}</span>
    </button>
  )
}
