import { useState, useEffect, useCallback, useRef } from 'react'
import { Button, IconButton } from '@jetbrains/int-ui-kit'

/**
 * @param {object} props
 * @param {Array} props.phases
 * @param {function} props.renderTerminal (phaseData, phaseIndex, onAdvance) => node — keep **compact** (e.g. terminal preview). Full IDE belongs **outside** the player (see UX-3727 Section 1 flow).
 * @param {number} [props.phase] — controlled step index (use with `onPhaseChange`)
 * @param {function} [props.onPhaseChange] — `(nextIndex: number) => void`
 * @param {React.MutableRefObject<function|null>} [props.playbackStopRef] — assigned `stopPlayback()` so parents can stop Watch when the scenario advances outside the player (e.g. toolbar Settings)
 * @param {boolean} [props.hideTerminalSlot] — omit the top `demo-terminal` panel (e.g. full IDE is above; use optional `phase.caption` in controls instead of duplicating the label)
 */
export default function DemoPlayer({
  phases,
  renderTerminal = () => null,
  height = 280,
  phase: phaseProp,
  onPhaseChange,
  playbackStopRef,
  hideTerminalSlot = false,
}) {
  const [internalPhase, setInternalPhase] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [mode, setMode] = useState('watch') // 'watch' | 'tryit'
  const timerRef = useRef(null)

  const isControlled = typeof phaseProp === 'number' && typeof onPhaseChange === 'function'
  const phase = isControlled ? phaseProp : internalPhase

  const setPhase = useCallback(
    (updater) => {
      const next =
        typeof updater === 'function'
          ? updater(isControlled ? phaseProp : internalPhase)
          : updater
      if (isControlled) {
        onPhaseChange(next)
      } else {
        setInternalPhase(next)
      }
    },
    [isControlled, phaseProp, internalPhase, onPhaseChange],
  )

  useEffect(() => {
    if (!playbackStopRef) return undefined
    playbackStopRef.current = () => setPlaying(false)
    return () => {
      playbackStopRef.current = null
    }
  }, [playbackStopRef])

  const advance = useCallback(() => {
    setPhase((prev) => {
      const next = prev + 1
      if (next >= phases.length) {
        setPlaying(false)
        return 0
      }
      return next
    })
  }, [phases.length, setPhase])

  useEffect(() => {
    if (playing && mode === 'watch' && phases[phase].duration) {
      timerRef.current = setTimeout(advance, phases[phase].duration)
      return () => clearTimeout(timerRef.current)
    }
  }, [playing, phase, advance, phases, mode])

  const play = () => {
    setPhase(0)
    setPlaying(true)
  }
  const stop = () => {
    setPlaying(false)
    setPhase(0)
    clearTimeout(timerRef.current)
  }
  const prev = () => {
    setPlaying(false)
    setPhase((p) => Math.max(0, p - 1))
  }
  const next = () => {
    setPlaying(false)
    setPhase((p) => Math.min(phases.length - 1, p + 1))
  }

  const switchMode = (newMode) => {
    setMode(newMode)
    setPlaying(false)
    setPhase(0)
    clearTimeout(timerRef.current)
  }

  const handleDone = () => {
    if (phase < phases.length - 1) {
      setPhase(phase + 1)
    } else {
      setPhase(0)
    }
  }

  const hasTryItMode = phases.some(p => p.instruction)
  const isFirst = phase === 0
  const isLast = phase === phases.length - 1

  const onAdvance = useCallback(() => {
    setPlaying(false)
    setPhase((p) => (p < phases.length - 1 ? p + 1 : 0))
  }, [phases.length, setPhase])

  return (
    <div className={`demo-container${hideTerminalSlot ? ' demo-container--no-terminal' : ''}`}>
      {!hideTerminalSlot && (
        <div className="demo-terminal">
          {renderTerminal(phases[phase], phase, onAdvance)}
        </div>
      )}
      <div className="demo-controls">
        <div className="demo-phase-indicator">
          <span className="demo-phase-label">{phases[phase].label}</span>
          <span className="demo-phase-step">Step {phase + 1} / {phases.length}</span>
        </div>
        {phases[phase].caption ? (
          <p className="demo-phase-caption">{phases[phase].caption}</p>
        ) : null}
        <div className="demo-timeline">
          {phases.map((p, i) => (
            <div
              key={i}
              className={`demo-dot ${i === phase ? 'active' : ''} ${i < phase ? 'passed' : ''}`}
              title={p.label}
              onClick={() => { setPlaying(false); setPhase(i) }}
            />
          ))}
        </div>
        {mode === 'watch' ? (
          <div className="demo-buttons">
            {!playing ? (
              <Button type="primary" onClick={play}>Play</Button>
            ) : (
              <Button type="secondary" onClick={stop}>Stop</Button>
            )}
            <IconButton icon="general/left" onClick={prev} disabled={isFirst} tooltip="Previous step" />
            <IconButton icon="general/right" onClick={next} disabled={isLast} tooltip="Next step" />
          </div>
        ) : (
          <div className="demo-tryit">
            {phases[phase].instruction && (
              <div className="demo-instruction">
                {phases[phase].instruction}
              </div>
            )}
            <div className="demo-buttons">
            <Button type="primary" onClick={handleDone}>
              {isLast ? 'Restart' : 'Done'}
            </Button>
            <IconButton icon="general/left" onClick={prev} disabled={isFirst} tooltip="Previous step" />
            <IconButton icon="general/right" onClick={next} disabled={isLast} tooltip="Next step" />
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
