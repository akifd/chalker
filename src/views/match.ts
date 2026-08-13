import { checkoutRoute } from '../checkout'
import { h, replay } from '../dom'
import {
  canUndo,
  commitVisit,
  dartLabel,
  evaluate,
  lastVisit,
  legStats,
  matchStats,
  MISS,
  startNextLeg,
  undo,
  visitScore,
} from '../engine'
import type { Dart, Match, Stats } from '../types'

export interface MatchCtx {
  root: HTMLElement
  match: Match
  /** Called after any state change so the match can be persisted. */
  changed(): void
  /** Called once when the match is decided, before the winner sheet shows. */
  finished(): void
  rematch(): void
  quit(): void
  history(): void
}

const RINGS = [
  { ring: 1 as const, label: 'Single', mult: '×1' },
  { ring: 2 as const, label: 'Double', mult: '×2' },
  { ring: 3 as const, label: 'Treble', mult: '×3' },
]

export function renderMatch(ctx: MatchCtx): void {
  const { match } = ctx
  /** Darts thrown in the visit so far, not yet committed. */
  let visit: Dart[] = []
  let ring: 1 | 2 | 3 = 1
  let note: string | null = null
  let noteTimer = 0

  // ── chrome ────────────────────────────────────────────────────────────
  const legLabel = h('span', { class: 'eyebrow' })
  const undoBtn = h(
    'button',
    { class: 'icon', type: 'button', 'aria-label': 'Undo last visit', onclick: doUndo },
    '↺',
  )
  const topbar = h(
    'header',
    { class: 'topbar' },
    legLabel,
    undoBtn,
    h(
      'button',
      { class: 'icon', type: 'button', 'aria-label': 'Past results', onclick: () => ctx.history() },
      '☰',
    ),
    h(
      'button',
      { class: 'icon', type: 'button', 'aria-label': 'End match', onclick: confirmQuit },
      '✕',
    ),
  )

  const rail = h('div', { class: 'rail' })
  const turnOf = h('p', { class: 'eyebrow turn-of' })
  const scoreEl = h('div', { class: 'score' })
  const checkoutEl = h('div', { class: 'checkout' })
  const stage = h(
    'main',
    { class: 'stage' },
    h('div', { class: 'halo', 'aria-hidden': 'true' }),
    turnOf,
    scoreEl,
    checkoutEl,
  )

  // ── the board pad ─────────────────────────────────────────────────────
  const throwsEl = h('span', { class: 'throws' })
  const afterEl = h('span', { class: 'after' })
  const entry = h(
    'div',
    { class: 'entry' },
    h('span', { class: 'eyebrow' }, 'Visit'),
    throwsEl,
    afterEl,
  )

  const ringBtns = RINGS.map((option) =>
    h(
      'button',
      {
        class: `ring ring--${option.ring}`,
        type: 'button',
        'aria-pressed': 'false',
        onclick: () => {
          ring = ring === option.ring ? 1 : option.ring
          paintRings()
        },
      },
      option.label,
      h('small', {}, option.mult),
    ),
  )
  const rings = h('div', { class: 'rings' }, ...ringBtns)

  const segments = h(
    'div',
    { class: 'segments' },
    ...Array.from({ length: 20 }, (_, i) =>
      h(
        'button',
        { class: 'seg', type: 'button', onclick: () => throwDart({ segment: i + 1, ring }) },
        String(i + 1),
      ),
    ),
  )

  const extras = h(
    'div',
    { class: 'extras' },
    h('button', { class: 'seg seg--alt', type: 'button', onclick: () => throwDart(MISS) }, 'Miss'),
    h(
      'button',
      { class: 'seg seg--alt', type: 'button', onclick: () => throwDart({ segment: 25, ring: 1 }) },
      '25',
    ),
    h(
      'button',
      { class: 'seg seg--bull', type: 'button', onclick: () => throwDart({ segment: 25, ring: 2 }) },
      'Bull',
      h('small', {}, '50'),
    ),
    h(
      'button',
      {
        class: 'seg seg--util',
        type: 'button',
        'aria-label': 'Take back last dart',
        onclick: takeBack,
      },
      '⌫',
    ),
  )

  const pad = h('div', { class: 'pad' }, entry, rings, segments, extras)
  const view = h('div', { class: 'match' }, topbar, rail, stage, pad)
  ctx.root.replaceChildren(view)

  // ── input ─────────────────────────────────────────────────────────────
  function throwDart(dart: Dart): void {
    if (match.legWinner !== null || visit.length >= 3) return
    visit.push(dart)
    ring = 1
    const outcome = evaluate(match, visit)
    if (outcome !== 'open' || visit.length === 3) commit()
    else update()
  }

  function takeBack(): void {
    if (visit.length > 0) {
      visit.pop()
      update()
    } else {
      doUndo()
    }
  }

  function commit(): void {
    const thrown = visit.slice()
    const outcome = commitVisit(match, thrown)
    visit = []
    ctx.changed()
    update()

    if (outcome === 'bust') {
      setNote(`Bust on ${visitScore(thrown)} — score stays put`)
      replay(scoreEl, 'data-state', 'bust')
      return
    }
    replay(scoreEl, 'data-state', 'slam')
    if (match.legWinner !== null) {
      if (match.winner !== null) ctx.finished()
      showLegSheet()
    }
  }

  function setNote(text: string): void {
    note = text
    update()
    clearTimeout(noteTimer)
    noteTimer = window.setTimeout(() => {
      note = null
      update()
    }, 2400)
  }

  function doUndo(): void {
    if (!undo(match)) return
    visit = []
    ring = 1
    ctx.changed()
    update()
  }

  // ── sheets ────────────────────────────────────────────────────────────
  function openSheet(...content: HTMLElement[]): HTMLElement {
    const wrap = h('div', { class: 'sheet-wrap' }, h('div', { class: 'sheet' }, ...content))
    view.appendChild(wrap)
    return wrap
  }

  function tally(pick: (index: number) => Stats, winner: number | null): HTMLElement {
    return h(
      'div',
      { class: 'tally' },
      ...match.players.map((player, index) => {
        const stats = pick(index)
        return h(
          'div',
          { class: 'line', 'data-win': String(index === winner) },
          h('span', { class: 'who-name' }, player.name),
          h('span', { class: 'stat' }, stats.average.toFixed(1), h('small', {}, 'avg')),
          h('span', { class: 'stat' }, String(stats.highest), h('small', {}, 'best')),
          h('span', { class: 'stat' }, String(player.legsWon), h('small', {}, 'legs')),
        )
      }),
    )
  }

  function showLegSheet(): void {
    const winner = match.legWinner!
    const name = match.players[winner]!.name

    if (match.winner !== null) {
      openSheet(
        h('p', { class: 'eyebrow' }, `Best of ${match.config.legsToWin * 2 - 1} · match over`),
        h('h2', {}, h('span', { class: 'who' }, name), ' takes it'),
        tally((i) => matchStats(match, i), winner),
        h(
          'div',
          { class: 'row' },
          h(
            'button',
            { class: 'btn btn--go', type: 'button', onclick: () => ctx.rematch() },
            'Rematch',
          ),
          h('button', { class: 'btn', type: 'button', onclick: () => ctx.quit() }, 'New match'),
        ),
      )
      return
    }

    const wrap = openSheet(
      h('p', { class: 'eyebrow' }, `Leg ${match.legNumber}`),
      h('h2', {}, h('span', { class: 'who' }, name), ' wins the leg'),
      tally((i) => legStats(match, i), winner),
      h(
        'div',
        { class: 'row' },
        h(
          'button',
          {
            class: 'btn btn--quiet',
            type: 'button',
            onclick: () => {
              wrap.remove()
              doUndo()
            },
          },
          'Undo',
        ),
        h(
          'button',
          {
            class: 'btn btn--go',
            type: 'button',
            onclick: () => {
              wrap.remove()
              startNextLeg(match)
              ctx.changed()
              update()
              replay(scoreEl, 'data-state', 'slam')
            },
          },
          'Next leg',
        ),
      ),
    )
  }

  function confirmQuit(): void {
    const wrap = openSheet(
      h('h2', {}, 'End match?'),
      h('p', { class: 'eyebrow' }, 'This match is dropped. Finished matches stay in results.'),
      h(
        'div',
        { class: 'row' },
        h(
          'button',
          { class: 'btn btn--quiet', type: 'button', onclick: () => wrap.remove() },
          'Keep playing',
        ),
        h('button', { class: 'btn', type: 'button', onclick: () => ctx.quit() }, 'End match'),
      ),
    )
  }

  // ── render ────────────────────────────────────────────────────────────
  function paintRings(): void {
    ringBtns.forEach((button, index) =>
      button.setAttribute('aria-pressed', String(RINGS[index]!.ring === ring)),
    )
    segments.dataset.ring = String(ring)
  }

  function update(): void {
    const player = match.players[match.turn]!
    const { startScore, doubleOut, legsToWin } = match.config
    const thrown = visitScore(visit)
    const left = player.remaining - thrown

    legLabel.textContent = `${startScore} · ${doubleOut ? 'double out' : 'straight out'} · leg ${match.legNumber} of ${legsToWin * 2 - 1}`
    undoBtn.disabled = !canUndo(match)

    rail.replaceChildren(
      ...match.players.map((seat, index) => {
        const previous = lastVisit(match, index)
        return h(
          'div',
          { class: 'seat-card', 'data-active': String(index === match.turn) },
          h('span', { class: 'name' }, seat.name),
          h(
            'span',
            { class: 'row' },
            h(
              'span',
              { class: 'left' },
              String(index === match.turn ? Math.max(left, 0) : seat.remaining),
            ),
            previous &&
              h(
                'span',
                {
                  class: 'last',
                  'data-bust': String(previous.bust),
                  title: previous.darts.map(dartLabel).join(' · '),
                },
                previous.bust ? 'bust' : `−${previous.scored}`,
              ),
          ),
          h(
            'span',
            { class: 'legs' },
            ...Array.from({ length: legsToWin }, (_, leg) =>
              h('i', { 'data-won': String(leg < seat.legsWon) }),
            ),
          ),
        )
      }),
    )

    if (note) {
      turnOf.textContent = note
      turnOf.dataset.tone = 'bust'
    } else {
      delete turnOf.dataset.tone
      turnOf.replaceChildren(h('b', {}, player.name), ' to throw')
    }

    scoreEl.textContent = String(Math.max(left, 0))

    const dartsLeft = 3 - visit.length
    const route = left > 1 ? checkoutRoute(left, doubleOut, dartsLeft) : null
    checkoutEl.replaceChildren(
      route
        ? h('span', { class: 'darts' }, ...route.map((dart) => h('span', { class: 'dart' }, dart)))
        : h(
            'span',
            { class: 'none' },
            left > 170 ? 'no finish yet' : `no out in ${dartsLeft} dart${dartsLeft === 1 ? '' : 's'}`,
          ),
    )

    throwsEl.replaceChildren(
      ...Array.from({ length: 3 }, (_, i) => {
        const dart = visit[i]
        return h(
          'span',
          { class: 'throw', 'data-filled': String(dart !== undefined) },
          dart ? dartLabel(dart) : '·',
        )
      }),
    )
    afterEl.textContent = thrown > 0 ? `${thrown} scored` : ''
    paintRings()
  }

  // ── keyboard: enough to count a match from a laptop ──────────────────
  const onKey = (event: KeyboardEvent) => {
    if (!view.isConnected) {
      window.removeEventListener('keydown', onKey)
      return
    }
    if (event.metaKey || event.ctrlKey || event.altKey) return
    const key = event.key.toLowerCase()
    if (key === 's') ring = 1
    else if (key === 'd') ring = 2
    else if (key === 't') ring = 3
    else if (key === 'backspace') takeBack()
    else if (key === 'u') doUndo()
    else return
    event.preventDefault()
    paintRings()
  }
  window.addEventListener('keydown', onKey)

  update()
  if (match.legWinner !== null) showLegSheet()
}
