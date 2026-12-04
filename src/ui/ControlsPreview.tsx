import { useEffect, useRef, useState } from 'preact/hooks'
import { useTranslation } from '../i18n'
import { World } from '../world/World'
import { MobileControls } from './MobileControls'

export function ControlsPreview({ onExit }: { onExit: () => void }) {
  const { t } = useTranslation()
  const canvas = useRef<HTMLCanvasElement>(null)
  const exit = useRef<HTMLButtonElement>(null)
  const world = useRef<World | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    if (!canvas.current) return
    try {
      world.current = new World(canvas.current)
      world.current.start()
      setFailed(false)
      canvas.current.focus()
    } catch {
      world.current?.dispose()
      world.current = null
      exit.current?.focus()
      setFailed(true)
      return
    }
    return () => {
      world.current?.dispose()
      world.current = null
    }
  }, [attempt])

  return (
    <>
      <canvas class="world-canvas" ref={canvas} tabIndex={-1} aria-label={t('preview.open')} />
      <div class="preview-bar">
        <button type="button" class="btn btn-ghost" ref={exit} onClick={onExit}>
          {t('preview.exit')}
        </button>
        {failed ? (
          <>
            <button type="button" class="btn" onClick={() => setAttempt((previous) => previous + 1)}>
              {t('preview.retry')}
            </button>
            <p role="alert">{t('preview.error')}</p>
          </>
        ) : (
          <>
            <p class="preview-desktop">{t('preview.desktop')}</p>
            <p class="preview-touch">{t('preview.touch')}</p>
          </>
        )}
      </div>
      {!failed && (
        <MobileControls
          onMove={(x, y) => world.current?.setMobileMove(x, y)}
          onJump={(pressed) => world.current?.setMobileJump(pressed)}
          onSprint={(pressed) => world.current?.setMobileSprint(pressed)}
          onCrouch={(pressed) => world.current?.setMobileCrouch(pressed)}
          onToggleView={() => world.current?.toggleView()}
        />
      )}
    </>
  )
}
