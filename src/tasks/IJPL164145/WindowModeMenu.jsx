import { useEffect, useRef, useState } from 'react'
import { Popup, PopupCell, ToolbarDropdown } from '@jetbrains/int-ui-kit'
import { WINDOW_MODE_LABELS, WINDOW_MODE_OPTIONS } from './windowModeOptions'

export default function WindowModeMenu({
  currentMode = 'docked',
  onSelect,
  label,
  triggerText,
  theme = 'dark',
  className = '',
}) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined

    const handleMouseDown = (event) => {
      if (rootRef.current && !rootRef.current.contains(event.target)) {
        setOpen(false)
      }
    }

    document.addEventListener('mousedown', handleMouseDown)
    return () => document.removeEventListener('mousedown', handleMouseDown)
  }, [open])

  const resolvedText = triggerText ?? (
    currentMode && currentMode !== 'docked'
      ? WINDOW_MODE_LABELS[currentMode]
      : 'Show as'
  )

  const handleSelect = (mode) => {
    onSelect?.(mode)
    setOpen(false)
  }

  return (
    <div ref={rootRef} className={`ijpl164145-window-mode-menu ${className}`.trim()}>
      <ToolbarDropdown
        label={label}
        text={resolvedText}
        theme={theme}
        onClick={() => setOpen((value) => !value)}
      />
      {open && (
        <div className="ijpl164145-window-mode-menu-popup">
          <Popup visible>
            {WINDOW_MODE_OPTIONS.map((option) => (
              <PopupCell
                key={option.id}
                icon={option.icon}
                selected={currentMode === option.id}
                onClick={() => handleSelect(option.id)}
              >
                {option.label}
              </PopupCell>
            ))}
          </Popup>
        </div>
      )}
    </div>
  )
}
