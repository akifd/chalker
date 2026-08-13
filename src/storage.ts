import type { Match, MatchConfig, MatchResult } from './types'

// Bump the suffix whenever the stored shape changes. Old entries are simply
// ignored rather than migrated — nobody's darts history is worth a migration.
const KEY_MATCH = 'chalker.match.v1'
const KEY_RESULTS = 'chalker.results.v1'
const KEY_SETUP = 'chalker.setup.v1'
const MAX_RESULTS = 50

function read<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : null
  } catch {
    return null
  }
}

function write(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private browsing or a full quota. Counting still works, it just won't
    // survive a reload.
  }
}

/** The match in progress, so a dropped phone doesn't lose the leg. */
export function loadMatch(): Match | null {
  const match = read<Match>(KEY_MATCH)
  if (!match || !Array.isArray(match.players) || match.players.length === 0) return null
  if (!Array.isArray(match.history)) return null
  // Every visit must carry its darts, or averages and undo go wrong.
  if (match.history.some((visit) => !Array.isArray(visit.darts))) return null
  return match
}

export function saveMatch(match: Match | null): void {
  if (match === null) localStorage.removeItem(KEY_MATCH)
  else write(KEY_MATCH, match)
}

export function loadResults(): MatchResult[] {
  return read<MatchResult[]>(KEY_RESULTS) ?? []
}

export function saveResult(result: MatchResult): MatchResult[] {
  const results = [result, ...loadResults().filter((r) => r.id !== result.id)].slice(0, MAX_RESULTS)
  write(KEY_RESULTS, results)
  return results
}

export function clearResults(): void {
  localStorage.removeItem(KEY_RESULTS)
}

export interface SavedSetup {
  names: string[]
  config: MatchConfig
}

/** Last used players and rules, so a rematch is two taps. */
export function loadSetup(): SavedSetup | null {
  return read<SavedSetup>(KEY_SETUP)
}

export function saveSetup(setup: SavedSetup): void {
  write(KEY_SETUP, setup)
}
