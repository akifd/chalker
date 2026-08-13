/**
 * Checkout routes.
 *
 * Every route returned is arithmetically valid and, when double-out is on,
 * ends on a double. Between the valid routes we pick the one a player would
 * actually call: fewest darts, then the friendliest finishing double, then
 * the highest treble to set it up.
 */

interface Dart {
  label: string
  value: number
  isDouble: boolean
}

const ALL_DARTS: Dart[] = (() => {
  const darts: Dart[] = []
  for (let n = 1; n <= 20; n++) {
    darts.push({ label: `T${n}`, value: n * 3, isDouble: false })
    darts.push({ label: `D${n}`, value: n * 2, isDouble: true })
    darts.push({ label: `${n}`, value: n, isDouble: false })
  }
  darts.push({ label: '25', value: 25, isDouble: false })
  darts.push({ label: 'BULL', value: 50, isDouble: true })
  return darts
})()

/** Finishing doubles, best first. Even, halvable numbers sit at the top. */
const DOUBLE_ORDER = [16, 20, 12, 8, 10, 18, 4, 14, 6, 2, 5, 15, 11, 19, 3, 7, 9, 13, 17, 1]

function finisherRank(dart: Dart): number {
  if (dart.label === 'BULL') return 25
  if (dart.isDouble) {
    const idx = DOUBLE_ORDER.indexOf(dart.value / 2)
    return idx === -1 ? 24 : idx
  }
  // Only reachable with double-out off: prefer the fat single, then treble.
  return dart.label.startsWith('T') ? 40 : 30
}

/**
 * Cost of a setup dart, roughly "how hard is that to hit". Fat singles are
 * the cheapest target, trebles cost more but pay more, and setting up on a
 * double or the bull is a last resort. The `20 - n` tail keeps the darts on
 * the scoring side of the board.
 */
function setupCost(dart: Dart): number {
  if (dart.label === 'BULL') return 40
  if (dart.label === '25') return 20
  const n = Number(dart.label.replace(/^[TD]/, ''))
  if (dart.label.startsWith('T')) return 26 + (20 - n)
  if (dart.label.startsWith('D')) return 45 + (20 - n)
  return 10 + (20 - n)
}

function buildFinishers(doubleOut: boolean): Map<number, Dart> {
  const best = new Map<number, Dart>()
  for (const dart of ALL_DARTS) {
    if (doubleOut && !dart.isDouble) continue
    const current = best.get(dart.value)
    if (!current || finisherRank(dart) < finisherRank(current)) best.set(dart.value, dart)
  }
  return best
}

const SETUPS = [...ALL_DARTS].sort((a, b) => setupCost(a) - setupCost(b))

function solve(score: number, doubleOut: boolean, maxDarts: number): string[] | null {
  const finishers = buildFinishers(doubleOut)

  const one = finishers.get(score)
  if (one) return [one.label]
  if (maxDarts < 2) return null

  let best: { route: string[]; cost: number } | null = null
  const consider = (route: Dart[], setups: Dart[], finisher: Dart) => {
    const cost =
      route.length * 10_000 +
      finisherRank(finisher) * 3 +
      setups.reduce((sum, d) => sum + setupCost(d), 0)
    if (!best || cost < best.cost) best = { route: route.map((d) => d.label), cost }
  }

  for (const d1 of SETUPS) {
    const after1 = score - d1.value
    if (after1 <= 0) continue
    const f2 = finishers.get(after1)
    if (f2) consider([d1, f2], [d1], f2)
  }
  if (best) return (best as { route: string[] }).route
  if (maxDarts < 3) return null

  for (const d1 of SETUPS) {
    const after1 = score - d1.value
    if (after1 <= 1) continue
    for (const d2 of SETUPS) {
      const after2 = after1 - d2.value
      if (after2 <= 0) continue
      const f3 = finishers.get(after2)
      if (f3) consider([d1, d2, f3], [d1, d2], f3)
    }
  }

  return best ? (best as { route: string[] }).route : null
}

const cache = new Map<string, string[] | null>()

/**
 * The route to call from `score`, or null when there is no out in the darts
 * left. `maxDarts` shrinks as the visit goes on, so the call stays honest
 * after one or two darts have already gone in.
 */
export function checkoutRoute(score: number, doubleOut: boolean, maxDarts = 3): string[] | null {
  if (score < 2 || score > 180 || maxDarts < 1) return null
  const key = `${score}:${doubleOut}:${maxDarts}`
  const hit = cache.get(key)
  if (hit !== undefined) return hit
  const route = solve(score, doubleOut, maxDarts)
  cache.set(key, route)
  return route
}
