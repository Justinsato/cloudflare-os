// @vitest-environment jsdom
/* eslint-disable react/react-in-jsx-scope */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import CaddieChoicesCard, { parseCaddieChoices } from './CaddieChoicesCard'
import { ChatQuickReplyContext } from './CaddiePlanCard'
import { appendDictation, speakableText } from './caddieVoice'
import { MarkdownMessage } from '../../ChatInterface'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

let container: HTMLDivElement
let root: Root

afterEach(async () => {
  if (root) await act(async () => root.unmount())
  container?.remove()
})

async function mount(node: React.ReactNode) {
  container = document.createElement('div')
  document.body.append(container)
  root = createRoot(container)
  await act(async () => root.render(node))
}

const buttons = () => [...container.querySelectorAll('button')] as HTMLButtonElement[]
const button = (name: string) => buttons().find((b) => b.textContent === name)

describe('parseCaddieChoices', () => {
  it('reads plain answers and answers with their own reply text', () => {
    expect(parseCaddieChoices('{"choices":["Yes"," ",7,{"label":"Sign-off queue","send":"Start workflow: Sign-off queue","note":"4 waiting"}]}'))
      .toEqual({
        title: null,
        choices: [
          { label: 'Yes', send: 'Yes', note: null },
          { label: 'Sign-off queue', send: 'Start workflow: Sign-off queue', note: '4 waiting' },
        ],
      })
  })

  it('accepts a bare list and keeps the title of an object', () => {
    expect(parseCaddieChoices('["A","B"]')?.choices.map((c) => c.label)).toEqual(['A', 'B'])
    expect(parseCaddieChoices('{"title":"Workflows","choices":["A"]}')?.title).toBe('Workflows')
  })

  it('rejects blocks with no usable choice or that are not JSON', () => {
    expect(parseCaddieChoices('{"choices":[]}')).toBeNull()
    expect(parseCaddieChoices('{"title":"x"}')).toBeNull()
    expect(parseCaddieChoices('not json')).toBeNull()
  })
})

describe('CaddieChoicesCard', () => {
  it('sends the pressed answer once and then goes quiet', async () => {
    const send = vi.fn<(text: string) => void>()
    await mount(
      <ChatQuickReplyContext.Provider value={{ send, busy: false }}>
        <CaddieChoicesCard choices={parseCaddieChoices('["Bill it","Hold it"]')!} />
      </ChatQuickReplyContext.Provider>,
    )
    await act(async () => button('Bill it')!.click())
    await act(async () => button('Hold it')!.click())
    expect(send).toHaveBeenCalledTimes(1)
    expect(send).toHaveBeenCalledWith('Bill it')
    expect(button('Hold it')!.disabled).toBe(true)
  })

  it('shows a workflow list with a Start button that sends the start message', async () => {
    const send = vi.fn<(text: string) => void>()
    await mount(
      <ChatQuickReplyContext.Provider value={{ send, busy: false }}>
        <CaddieChoicesCard
          choices={parseCaddieChoices('{"title":"Workflows","choices":[{"label":"Sign-off queue","send":"Start workflow: Sign-off queue","note":"4 waiting"}]}')!}
        />
      </ChatQuickReplyContext.Provider>,
    )
    expect(container.textContent).toContain('Sign-off queue · 4 waiting')
    await act(async () => button('Start')!.click())
    expect(send).toHaveBeenCalledWith('Start workflow: Sign-off queue')
  })

  it('disables the buttons while the agent is working', async () => {
    await mount(
      <ChatQuickReplyContext.Provider value={{ send: vi.fn<(text: string) => void>(), busy: true }}>
        <CaddieChoicesCard choices={parseCaddieChoices('["Yes","No"]')!} />
      </ChatQuickReplyContext.Provider>,
    )
    expect(buttons().every((b) => b.disabled)).toBe(true)
  })

  it('renders from a caddie-choices code block in a chat message', async () => {
    await mount(<MarkdownMessage message={'Which one?\n\n```caddie-choices\n{"choices":["Bill it","Hold it"]}\n```'} />)
    expect(button('Bill it')).toBeDefined()
    expect(container.querySelector('pre')).toBeNull()
  })
})

describe('caddieVoice', () => {
  it('speaks a reply without its cards, code, marks or links', () => {
    expect(speakableText('## Done\n\n**Invoice 950** is [signed off](https://x.test/950).\n\n```caddie-plan\n{"batch":"b"}\n```\n- next: `82618-1`'))
      .toBe('Done Invoice 950 is signed off. next: 82618-1')
  })

  it('adds a dictated phrase after what is already typed', () => {
    expect(appendDictation('', ' close the job ')).toBe('close the job')
    expect(appendDictation('Close 82618-1', 'and bill it')).toBe('Close 82618-1 and bill it')
    expect(appendDictation('Close it\n', 'now')).toBe('Close it\nnow')
  })
})
