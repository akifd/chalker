import { append, h } from '../dom'
import { loadMatch, loadResults, loadSetup, saveSetup } from '../storage'
import type { MatchConfig } from '../types'

export interface SetupCtx {
  root: HTMLElement
  start(config: MatchConfig, names: string[]): void
  resume(): void
  history(): void
}

const START_SCORES = [301, 501, 701]
const BEST_OF = [1, 3, 5, 7]
const MAX_PLAYERS = 6
/** A leg has to be finishable and has to fit on the scoreboard. */
const MIN_CUSTOM = 2
const MAX_CUSTOM = 3001

export function renderSetup(ctx: SetupCtx): void {
  const saved = loadSetup()
  const names = saved?.names.slice() ?? ['Player 1', 'Player 2']
  const savedScore = saved?.config.startScore ?? 501
  let custom = !START_SCORES.includes(savedScore)
  let startScore = custom ? 501 : savedScore
  let doubleOut = saved?.config.doubleOut ?? true
  let bestOf = saved ? saved.config.legsToWin * 2 - 1 : 3

  const inProgress = loadMatch()
  const played = loadResults().length

  // Everything below is built once. Changing a setting only repaints the
  // pressed states and the two hint lines, so nothing flickers.
  const gameHint = h('p', { class: 'hint' })
  const lengthHint = h('p', { class: 'hint' })
  const players = h('div', { class: 'players' })

  const scoreChips = START_SCORES.map((score) =>
    h(
      'button',
      {
        class: 'chip',
        type: 'button',
        onclick: () => {
          startScore = score
          custom = false
          sync()
        },
      },
      String(score),
    ),
  )

  const customInput = h('input', {
    type: 'text',
    inputmode: 'numeric',
    maxlength: '4',
    value: custom ? String(savedScore) : '',
    placeholder: '901',
    'aria-label': 'Custom start score',
    autocomplete: 'off',
    oninput: (event: Event) => {
      const field = event.target as HTMLInputElement
      const digits = field.value.replace(/\D/g, '')
      if (digits !== field.value) field.value = digits
      sync()
    },
  })

  const customRow = h(
    'div',
    { class: 'custom-score', hidden: true },
    customInput,
    h('span', { class: 'unit' }, 'points'),
  )

  const customChip = h(
    'button',
    {
      class: 'chip chip--custom',
      type: 'button',
      onclick: () => {
        custom = true
        sync()
        customInput.focus()
        customInput.select()
      },
    },
    'Custom',
  )

  /** The chosen start score, or null while the custom field is empty or silly. */
  function chosenScore(): number | null {
    if (!custom) return startScore
    const value = Number(customInput.value)
    if (!customInput.value || !Number.isInteger(value)) return null
    return value >= MIN_CUSTOM && value <= MAX_CUSTOM ? value : null
  }

  const lengthChips = BEST_OF.map((count) =>
    h(
      'button',
      {
        class: 'chip',
        type: 'button',
        onclick: () => {
          bestOf = count
          sync()
        },
      },
      String(count),
      h('small', {}, count === 1 ? 'one leg' : 'legs'),
    ),
  )

  const doubleOutToggle = h(
    'button',
    {
      class: 'toggle',
      type: 'button',
      onclick: () => {
        doubleOut = !doubleOut
        sync()
      },
    },
    h(
      'span',
      {},
      h('span', { class: 'label' }, 'Double out'),
      h('span', { class: 'hint' }, 'The winning dart has to land in a double. Standard rules.'),
    ),
    h('span', { class: 'switch' }),
  )

  function sync(): void {
    const score = chosenScore()
    scoreChips.forEach((chip, i) =>
      chip.setAttribute('aria-pressed', String(!custom && START_SCORES[i] === startScore)),
    )
    customChip.setAttribute('aria-pressed', String(custom))
    customRow.hidden = !custom
    lengthChips.forEach((chip, i) =>
      chip.setAttribute('aria-pressed', String(BEST_OF[i] === bestOf)),
    )
    doubleOutToggle.setAttribute('aria-pressed', String(doubleOut))
    startButton.disabled = score === null

    if (score === null) {
      gameHint.textContent = `Pick a start score between ${MIN_CUSTOM} and ${MAX_CUSTOM}.`
      lengthHint.textContent = ''
      return
    }
    gameHint.textContent = `Everyone starts on ${score} and counts down to exactly zero.`
    lengthHint.textContent =
      bestOf === 1
        ? `One leg: ${score} down to zero and it's over.`
        : `A leg is one game of ${score} down to zero. First to win ${Math.ceil(bestOf / 2)} legs takes the match.`
  }

  function drawPlayers(focusLast = false): void {
    players.replaceChildren()
    append(players, [
      ...names.map((name, index) =>
        h(
          'div',
          { class: 'player-row' },
          h('span', { class: 'seat' }, String(index + 1)),
          h('input', {
            type: 'text',
            value: name,
            maxlength: '14',
            placeholder: `Player ${index + 1}`,
            'aria-label': `Player ${index + 1} name`,
            autocomplete: 'off',
            oninput: (event: Event) => {
              names[index] = (event.target as HTMLInputElement).value
            },
          }),
          names.length > 1 &&
            h(
              'button',
              {
                class: 'drop',
                type: 'button',
                'aria-label': `Remove player ${index + 1}`,
                onclick: () => {
                  names.splice(index, 1)
                  drawPlayers()
                },
              },
              '×',
            ),
        ),
      ),
      names.length < MAX_PLAYERS &&
        h(
          'button',
          {
            class: 'btn btn--quiet',
            type: 'button',
            onclick: () => {
              names.push(`Player ${names.length + 1}`)
              drawPlayers(true)
            },
          },
          '+ Add player',
        ),
    ])
    if (focusLast) {
      const inputs = players.querySelectorAll('input')
      const last = inputs[inputs.length - 1]
      last?.focus()
      last?.select()
    }
  }

  const startButton = h(
    'button',
    {
      class: 'btn btn--go',
      type: 'button',
      onclick: () => {
        const score = chosenScore()
        if (score === null) return
        const cleaned = names.map((name, i) => name.trim() || `Player ${i + 1}`)
        const config: MatchConfig = {
          startScore: score,
          doubleOut,
          legsToWin: Math.ceil(bestOf / 2),
        }
        saveSetup({ names: cleaned, config })
        ctx.start(config, cleaned)
      },
    },
    'Start match',
  )

  const view = h(
    'div',
    { class: 'setup stagger' },

    h('header', { class: 'brand' }, h('h1', {}, 'Chalker')),

    h('div', { class: 'rule' }),

    h(
      'section',
      { class: 'field' },
      h('span', { class: 'eyebrow' }, 'Game'),
      h('div', { class: 'chips' }, ...scoreChips, customChip),
      customRow,
      gameHint,
    ),

    h(
      'section',
      { class: 'field' },
      h('span', { class: 'eyebrow' }, 'Match length · best of'),
      h('div', { class: 'chips' }, ...lengthChips),
      lengthHint,
    ),

    doubleOutToggle,

    h('section', { class: 'field' }, h('span', { class: 'eyebrow' }, 'Players'), players),

    h(
      'div',
      { class: 'actions' },
      inProgress &&
        h(
          'button',
          { class: 'btn', type: 'button', onclick: () => ctx.resume() },
          `Resume ${inProgress.config.startScore} · leg ${inProgress.legNumber}`,
        ),
      startButton,
      h(
        'button',
        { class: 'btn btn--quiet', type: 'button', onclick: () => ctx.history() },
        played > 0 ? `Past results (${played})` : 'Past results',
      ),
    ),
  )

  sync()
  drawPlayers()
  ctx.root.replaceChildren(view)
}
