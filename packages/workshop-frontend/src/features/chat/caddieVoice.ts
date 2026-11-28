/**
 * Voice for a workspace with a named assistant (Caddie): dictation into the composer and reading a
 * reply aloud. Both use the browser's own speech services, so nothing leaves the page through a new
 * route and a browser without them simply shows no button.
 */

interface RecognitionResult { isFinal: boolean; 0: { transcript: string } }
interface RecognitionEvent { resultIndex: number; results: ArrayLike<RecognitionResult> }
interface Recognition {
  lang: string
  continuous: boolean
  interimResults: boolean
  addEventListener: (type: 'result' | 'end' | 'error', listener: (event: RecognitionEvent) => void) => void
  start: () => void
  stop: () => void
}
type RecognitionCtor = new () => Recognition

function recognitionCtor(): RecognitionCtor | null {
  if (typeof window === 'undefined') return null
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor }
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null
}

/** True when this browser can turn speech into text. */
export function canDictate(): boolean {
  return recognitionCtor() !== null
}

/**
 * Starts listening. Each finished phrase goes to `onText`; `onEnd` runs once when listening stops,
 * whether the person stopped it, went quiet, or the browser refused the microphone. Returns the
 * function that stops it, or null when the browser has no speech recognition.
 */
export function startDictation(onText: (text: string) => void, onEnd: () => void): (() => void) | null {
  const Ctor = recognitionCtor()
  if (!Ctor) return null
  const recognition = new Ctor()
  recognition.lang = typeof navigator !== 'undefined' && navigator.language ? navigator.language : 'en-US'
  recognition.continuous = true
  recognition.interimResults = false
  let ended = false
  const end = () => {
    if (ended) return
    ended = true
    onEnd()
  }
  recognition.addEventListener('result', (event) => {
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const result = event.results[i]
      const said = result.isFinal ? result[0].transcript.trim() : ''
      if (said) onText(said)
    }
  })
  recognition.addEventListener('end', end)
  recognition.addEventListener('error', end)
  try {
    recognition.start()
  } catch {
    end()
    return null
  }
  return () => recognition.stop()
}

/** Adds a dictated phrase to what is already in the composer. */
export function appendDictation(draft: string, said: string): string {
  const phrase = said.trim()
  if (!phrase) return draft
  if (draft.trim() === '') return phrase
  return /\s$/.test(draft) ? draft + phrase : `${draft} ${phrase}`
}

/** True when this browser can read text aloud. */
export function canSpeak(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
}

/** A reply as it should be spoken: no code or card blocks, no Markdown marks, no bare links. */
export function speakableText(markdown: string): string {
  return markdown
    .replace(/```[\s\S]*?(```|$)/g, ' ')
    .replace(/`([^`]*)`/g, '$1')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/https?:\/\/\S+/g, ' ')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d+\.)\s+/gm, '')
    .replace(/[*_~|]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Reads a reply aloud, replacing anything already being read. `onEnd` runs when it stops. */
export function speak(markdown: string, onEnd: () => void): boolean {
  if (!canSpeak()) return false
  const text = speakableText(markdown)
  if (!text) return false
  window.speechSynthesis.cancel()
  const utterance = new SpeechSynthesisUtterance(text)
  utterance.addEventListener('end', onEnd)
  utterance.addEventListener('error', onEnd)
  window.speechSynthesis.speak(utterance)
  return true
}

/** Stops reading aloud. */
export function stopSpeaking(): void {
  if (canSpeak()) window.speechSynthesis.cancel()
}
