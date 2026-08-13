import type { Dart, Match, MatchConfig, MatchResult, Stats, Visit } from './types'

export const MISS: Dart = { segment: 0, ring: 1 }

export function dartScore(dart: Dart): number {
  return dart.segment * dart.ring
}

export function dartLabel(dart: Dart): string {
  if (dart.segment === 0) return 'miss'
  if (dart.segment === 25) return dart.ring === 2 ? 'BULL' : '25'
  return (dart.ring === 3 ? 'T' : dart.ring === 2 ? 'D' : '') + dart.segment
}

/** A double, in the sense double-out cares about. The bull counts. */
export function isDouble(dart: Dart): boolean {
  return dart.ring === 2 && dart.segment > 0
}

export function visitScore(darts: Dart[]): number {
  return darts.reduce((sum, dart) => sum + dartScore(dart), 0)
}

export function createMatch(config: MatchConfig, names: string[]): Match {
  return {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    startedAt: Date.now(),
    config,
    players: names.map((name) => ({ name, remaining: config.startScore, legsWon: 0 })),
    history: [],
    turn: 0,
    legStarter: 0,
    legNumber: 1,
    winner: null,
    legWinner: null,
  }
}

/**
 * `open` means the player can keep throwing. Everything else ends the visit
 * on the spot, which is why darts thrown is always exactly what was entered.
 */
export type Outcome = 'open' | 'bust' | 'checkout'

export function evaluate(match: Match, darts: Dart[]): Outcome {
  const left = match.players[match.turn]!.remaining - visitScore(darts)
  const last = darts.at(-1)
  if (left < 0) return 'bust'
  if (left === 0) {
    if (!match.config.doubleOut) return 'checkout'
    return last && isDouble(last) ? 'checkout' : 'bust'
  }
  if (left === 1 && match.config.doubleOut) return 'bust'
  return 'open'
}

/** Commits the visit and advances the turn. */
export function commitVisit(match: Match, darts: Dart[]): Exclude<Outcome, 'open'> | 'scored' {
  const player = match.players[match.turn]!
  const evaluated = evaluate(match, darts)
  const outcome = evaluated === 'open' ? 'scored' : evaluated
  const bust = outcome === 'bust'

  match.history.push({
    player: match.turn,
    leg: match.legNumber,
    darts: darts.slice(),
    scored: bust ? 0 : visitScore(darts),
    before: player.remaining,
    bust,
  })
  if (!bust) player.remaining -= visitScore(darts)

  if (outcome === 'checkout') {
    player.legsWon += 1
    match.legWinner = match.turn
    if (player.legsWon >= match.config.legsToWin) match.winner = match.turn
  } else {
    match.turn = (match.turn + 1) % match.players.length
  }
  return outcome
}

/** Resets scores and hands the first throw to the next player in rotation. */
export function startNextLeg(match: Match): void {
  match.legNumber += 1
  match.legStarter = (match.legStarter + 1) % match.players.length
  match.turn = match.legStarter
  match.legWinner = null
  for (const player of match.players) player.remaining = match.config.startScore
}

/** True while the last visit can still be taken back (same leg only). */
export function canUndo(match: Match): boolean {
  const last = match.history.at(-1)
  return last !== undefined && last.leg === match.legNumber
}

export function undo(match: Match): boolean {
  if (!canUndo(match)) return false
  const visit = match.history.pop()!
  const player = match.players[visit.player]!
  player.remaining = visit.before
  if (match.legWinner === visit.player) {
    player.legsWon -= 1
    match.legWinner = null
    match.winner = null
  }
  match.turn = visit.player
  return true
}

/** A player's most recent visit this leg, for the scoreboard readout. */
export function lastVisit(match: Match, player: number): Visit | undefined {
  for (let i = match.history.length - 1; i >= 0; i--) {
    const visit = match.history[i]!
    if (visit.leg !== match.legNumber) break
    if (visit.player === player) return visit
  }
  return undefined
}

export function statsFor(visits: Visit[]): Stats {
  let points = 0
  let darts = 0
  let highest = 0
  let tons = 0
  let maxScores = 0
  for (const visit of visits) {
    points += visit.scored
    darts += visit.darts.length
    if (visit.scored > highest) highest = visit.scored
    if (visit.scored >= 100) tons += 1
    if (visit.scored === 180) maxScores += 1
  }
  return { average: darts > 0 ? (points / darts) * 3 : 0, highest, tons, maxScores, darts, points }
}

export function matchStats(match: Match, player: number): Stats {
  return statsFor(match.history.filter((visit) => visit.player === player))
}

export function legStats(match: Match, player: number): Stats {
  return statsFor(
    match.history.filter((visit) => visit.player === player && visit.leg === match.legNumber),
  )
}

export function toResult(match: Match): MatchResult {
  return {
    id: match.id,
    endedAt: Date.now(),
    startScore: match.config.startScore,
    doubleOut: match.config.doubleOut,
    winner: match.winner !== null ? match.players[match.winner]!.name : '',
    players: match.players.map((player, index) => ({
      name: player.name,
      legsWon: player.legsWon,
      stats: matchStats(match, index),
    })),
  }
}
