import { h } from '../dom'
import { clearResults, loadResults } from '../storage'

export interface HistoryCtx {
  root: HTMLElement
  back(): void
}

const when = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})

export function renderHistory(ctx: HistoryCtx): void {
  const draw = () => {
    const results = loadResults()

    const view = h(
      'div',
      { class: 'history stagger' },
      h('p', { class: 'eyebrow' }, 'Saved on this device'),
      h('h1', {}, 'Results'),
      h('div', { class: 'rule' }),

      results.length === 0
        ? h(
            'p',
            { class: 'empty eyebrow' },
            'Nothing here yet.',
            h('br'),
            'Finished matches land on this page.',
          )
        : h(
            'div',
            { class: 'lines', style: 'display:flex;flex-direction:column;gap:0.5rem' },
            ...results.map((result, index) =>
              h(
                'article',
                { class: 'result', style: `animation-delay:${index * 0.04}s` },
                h(
                  'div',
                  { class: 'meta' },
                  h('span', { class: 'eyebrow' }, when.format(result.endedAt)),
                  h(
                    'span',
                    { class: 'eyebrow' },
                    `${result.startScore} · ${result.doubleOut ? 'double out' : 'straight out'}`,
                  ),
                ),
                h(
                  'div',
                  { class: 'lines' },
                  ...[...result.players]
                    .sort((a, b) => b.legsWon - a.legsWon)
                    .map((player) =>
                      h(
                        'div',
                        { class: 'line', 'data-win': String(player.name === result.winner) },
                        h('span', {}, player.name),
                        h('span', { class: 'avg' }, `${player.stats.average.toFixed(1)} avg`),
                        h('span', { class: 'legs' }, String(player.legsWon)),
                      ),
                    ),
                ),
              ),
            ),
          ),

      h(
        'div',
        { class: 'actions', style: 'display:flex;flex-direction:column;gap:0.5rem;margin-top:auto' },
        h('button', { class: 'btn btn--go', type: 'button', onclick: () => ctx.back() }, 'Back'),
        results.length > 0 &&
          h(
            'button',
            {
              class: 'btn btn--quiet',
              type: 'button',
              onclick: () => {
                if (confirm('Delete all saved results?')) {
                  clearResults()
                  draw()
                }
              },
            },
            'Clear results',
          ),
      ),
    )

    ctx.root.replaceChildren(view)
  }

  draw()
}
