import { useEffect, useRef, useState } from 'react'
import { Microphone, SpeakerHigh, Stop } from '@phosphor-icons/react'
import { canDictate, canSpeak, speak, startDictation, stopSpeaking } from './caddieVoice'

/**
 * Reads one reply aloud. Shown only where the browser can speak; pressing it again stops. Starting
 * another reply stops this one, because the browser reads one thing at a time.
 */
export function ReadAloudButton({ text, className }: { text: string; className?: string }) {
  const [available, setAvailable] = useState(false)
  const [speaking, setSpeaking] = useState(false)
  const mine = useRef(false)
  useEffect(() => setAvailable(canSpeak()), [])
  useEffect(() => () => {
    if (mine.current) stopSpeaking()
  }, [])
  if (!available) return null
  const toggle = () => {
    if (speaking) {
      mine.current = false
      stopSpeaking()
      setSpeaking(false)
      return
    }
    const started = speak(text, () => {
      mine.current = false
      setSpeaking(false)
    })
    mine.current = started
    setSpeaking(started)
  }
  const label = speaking ? 'Stop reading' : 'Read aloud'
  return (
    <button type="button" onClick={toggle} className={className} aria-label={label} title={label} aria-pressed={speaking}>
      {speaking ? <Stop size={15} weight="fill" /> : <SpeakerHigh size={15} />}
    </button>
  )
}

/**
 * Dictates into the composer. Shown only where the browser can listen; each finished phrase goes to
 * `onText`, and nothing is sent until the person presses Send.
 */
export function DictateButton({ onText, disabled, className }: {
  onText: (text: string) => void
  disabled?: boolean
  className?: string
}) {
  const [available, setAvailable] = useState(false)
  const [listening, setListening] = useState(false)
  const stop = useRef<(() => void) | null>(null)
  const latest = useRef(onText)
  latest.current = onText
  useEffect(() => setAvailable(canDictate()), [])
  useEffect(() => () => stop.current?.(), [])
  if (!available) return null
  const toggle = () => {
    if (listening) {
      stop.current?.()
      return
    }
    stop.current = startDictation(
      (said) => latest.current(said),
      () => {
        stop.current = null
        setListening(false)
      },
    )
    setListening(stop.current !== null)
  }
  const label = listening ? 'Stop dictating' : 'Dictate'
  return (
    <button
      type="button"
      onClick={toggle}
      disabled={disabled && !listening}
      className={className}
      aria-label={label}
      title={label}
      aria-pressed={listening}
    >
      {listening ? <Stop size={16} weight="fill" /> : <Microphone size={18} />}
    </button>
  )
}
