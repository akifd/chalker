import './style.css'
import { createMatch, toResult } from './engine'
import { loadMatch, saveMatch, saveResult } from './storage'
import type { Match } from './types'
import { renderHistory } from './views/history'
import { renderMatch } from './views/match'
import { renderSetup } from './views/setup'

const root = document.getElementById('app')!

let current: Match | null = null

function persist(): void {
  saveMatch(current)
}

function bank(match: Match): void {
  if (match.winner !== null) saveResult(toResult(match))
}

function showSetup(): void {
  current = null
  saveMatch(null)
  renderSetup({
    root,
    start: (config, names) => showMatch(createMatch(config, names)),
    resume: () => {
      const saved = loadMatch()
      if (saved) showMatch(saved)
      else showSetup()
    },
    history: () => showHistory(showSetup),
  })
}

function showMatch(match: Match): void {
  current = match
  persist()
  renderMatch({
    root,
    match,
    changed: persist,
    finished: () => bank(match),
    rematch: () =>
      showMatch(createMatch(match.config, match.players.map((player) => player.name))),
    quit: showSetup,
    history: () => showHistory(() => showMatch(match)),
  })
}

function showHistory(back: () => void): void {
  renderHistory({ root, back })
}

const resumed = loadMatch()
if (resumed) {
  // A finished match left open in a closed tab still counts.
  bank(resumed)
  showMatch(resumed)
} else {
  showSetup()
}
