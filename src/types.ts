/** One dart: the number it landed in, and which ring. */
export interface Dart {
  /** Board segment. 0 for a miss, 1-20, or 25 for the bull. */
  segment: number
  /** 1 single, 2 double, 3 treble. The bull is segment 25, ring 2. */
  ring: 1 | 2 | 3
}

/** One visit to the oche: up to three darts. */
export interface Visit {
  player: number
  leg: number
  darts: Dart[]
  /** Points that counted. Zero on a bust. */
  scored: number
  /** The player's remaining score before the visit. */
  before: number
  bust: boolean
}

export interface Player {
  name: string
  remaining: number
  legsWon: number
}

export interface MatchConfig {
  startScore: number
  /** Finish exactly on a double. */
  doubleOut: boolean
  /** First to this many legs takes the match. */
  legsToWin: number
}

export interface Match {
  id: string
  startedAt: number
  config: MatchConfig
  players: Player[]
  /** Every visit of the match, in order. All stats derive from this. */
  history: Visit[]
  /** Index of the player at the oche. */
  turn: number
  /** Index of the player who threw first this leg. */
  legStarter: number
  legNumber: number
  /** Set when someone reaches legsToWin. */
  winner: number | null
  /** Set the moment a leg is won, cleared when the next leg starts. */
  legWinner: number | null
}

export interface Stats {
  /** Three-dart average. */
  average: number
  highest: number
  /** Visits of 100 or more. */
  tons: number
  /** Visits of exactly 180. */
  maxScores: number
  darts: number
  points: number
}

/** A finished match, kept in localStorage. */
export interface MatchResult {
  id: string
  endedAt: number
  startScore: number
  doubleOut: boolean
  winner: string
  players: { name: string; legsWon: number; stats: Stats }[]
}
