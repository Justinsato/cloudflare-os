import { useContext, useState } from 'react'
import { ChatQuickReplyContext } from './CaddiePlanCard'

/** One button: what it says, what pressing it sends, and an optional line of detail beside it. */
export interface CaddieChoice {
  label: string
  send: string
  note: string | null
}

/**
 * Answers Caddie offers, as the agent writes them in a ```caddie-choices block: the answers to the
 * question she just asked, or her workflows with a Start button each.
 */
export interface CaddieChoices {
  title: string | null
  choices: CaddieChoice[]
}

const MAX_CHOICES = 20

const text = (v: unknown): string | null => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null)

function choice(raw: unknown): CaddieChoice | null {
  if (typeof raw === 'string') {
    const label = text(raw)
    return label ? { label, send: label, note: null } : null
  }
  if (!raw || typeof raw !== 'object') return null
  const item = raw as Record<string, unknown>
  const label = text(item.label)
  if (!label) return null
  return { label, send: text(item.send) ?? label, note: text(item.note) }
}

/** Parses a caddie-choices block's JSON; null when it holds no usable choice. */
export function parseCaddieChoices(source: string): CaddieChoices | null {
  try {
    const raw = JSON.parse(source) as unknown
    const list = Array.isArray(raw) ? raw : (raw as { choices?: unknown } | null)?.choices
    if (!Array.isArray(list)) return null
    const choices = list.map(choice).filter((c): c is CaddieChoice => c !== null).slice(0, MAX_CHOICES)
    if (choices.length === 0) return null
    const title = Array.isArray(raw) ? null : text((raw as { title?: unknown }).title)
    return { title, choices }
  } catch {
    return null
  }
}

/**
 * Caddie's offered answers as buttons. A press sends that answer into the conversation exactly as
 * if the person typed it, once; the rest of the card then goes quiet so an old card cannot answer
 * a newer question twice.
 */
export default function CaddieChoicesCard({ choices }: { choices: CaddieChoices }) {
  const reply = useContext(ChatQuickReplyContext)
  const [picked, setPicked] = useState<string | null>(null)
  const pick = (c: CaddieChoice) => {
    if (!reply || picked !== null) return
    setPicked(c.label)
    reply.send(c.send)
  }
  const disabled = !reply || reply.busy || picked !== null
  const detailed = choices.choices.some((c) => c.note !== null)

  return (
    <div className="not-prose my-2 rounded-xl border border-kumo-line bg-kumo-elevated p-3">
      {choices.title && (
        <p className="mb-2 text-[11px] font-medium uppercase tracking-[0.06em] text-kumo-subtle">{choices.title}</p>
      )}
      <div className={detailed ? 'flex flex-col gap-1.5' : 'flex flex-wrap gap-1.5'}>
        {choices.choices.map((c, i) => (
          <div key={i} className={detailed ? 'flex items-center justify-between gap-3' : undefined}>
            {detailed && (
              <span className="min-w-0 text-[13px] leading-[18px] text-kumo-default">
                {c.label}
                {c.note && <span className="text-kumo-subtle"> · {c.note}</span>}
              </span>
            )}
            <button
              type="button"
              disabled={disabled}
              aria-pressed={picked === c.label}
              aria-label={detailed ? `Start ${c.label}` : undefined}
              onClick={() => pick(c)}
              className={`inline-flex min-h-8 flex-shrink-0 cursor-pointer items-center rounded-lg border px-3 py-1 text-left text-[13px] font-medium transition-colors disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-kumo-ring/40 ${
                picked === c.label
                  ? 'border-kumo-contrast bg-kumo-contrast text-kumo-inverse'
                  : 'border-kumo-line bg-kumo-base text-kumo-default hover:bg-kumo-tint disabled:opacity-50'
              }`}
            >
              {detailed ? 'Start' : c.label}
            </button>
          </div>
        ))}
      </div>
      {reply?.busy && picked === null && (
        <p className="mt-2 text-[12px] text-kumo-subtle">Available when Caddie finishes.</p>
      )}
    </div>
  )
}
