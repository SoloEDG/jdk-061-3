import type { Point } from '../../../shared/lab'

export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

export function polylineLength(points: readonly Point[]) {
  let total = 0
  for (let i = 1; i < points.length; i++) total += distance(points[i - 1], points[i])
  return total
}

/** One point every `step` px along a traced polyline. */
export function resample(points: readonly Point[], step: number): Point[] {
  if (points.length < 2) return [...points]
  const out: Point[] = [points[0]]
  let carried = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const b = points[i]
    const run = distance(a, b)
    if (run < 1e-9) continue
    let t = (step - carried) / run
    if (t <= 0) t += 1
    while (t <= 1) {
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
      t += step / run
    }
    carried = (carried + run) % step
  }
  const last = points[points.length - 1]
  if (distance(out[out.length - 1], last) > 1e-6) out.push(last)
  return out
}

export function arcTable(points: readonly Point[]) {
  const stations = [0]
  for (let i = 1; i < points.length; i++) stations.push(stations[i - 1] + distance(points[i - 1], points[i]))
  return stations
}

function bracket(stations: readonly number[], arc: number) {
  let lo = 0
  let hi = stations.length - 1
  while (lo + 1 < hi) {
    const mid = (lo + hi) >> 1
    if (stations[mid] <= arc) lo = mid
    else hi = mid
  }
  return { lo, hi }
}

export function pointAtArc(points: readonly Point[], stations: readonly number[], target: number): Point {
  const arc = Math.max(0, Math.min(stations[stations.length - 1], target))
  const { lo, hi } = bracket(stations, arc)
  const span = stations[hi] - stations[lo]
  const t = span > 1e-9 ? (arc - stations[lo]) / span : 0
  return { x: points[lo].x + (points[hi].x - points[lo].x) * t, y: points[lo].y + (points[hi].y - points[lo].y) * t }
}

export function bearingAt(points: readonly Point[], stations: readonly number[], target: number): Point {
  const { lo, hi } = bracket(stations, Math.max(0, Math.min(stations[stations.length - 1], target)))
  const dx = points[hi].x - points[lo].x
  const dy = points[hi].y - points[lo].y
  const run = Math.hypot(dx, dy) || 1
  return { x: dx / run, y: dy / run }
}

export type Closest = Readonly<{
  atA: Point
  atB: Point
  gap: number
  segmentA: number
  segmentB: number
}>

function closestOnSegments(p: Point, p2: Point, q: Point, q2: Point) {
  const ux = p2.x - p.x
  const uy = p2.y - p.y
  const vx = q2.x - q.x
  const vy = q2.y - q.y
  const wx = p.x - q.x
  const wy = p.y - q.y
  const a = ux * ux + uy * uy
  const b = ux * vx + uy * vy
  const c = vx * vx + vy * vy
  const d = ux * wx + uy * wy
  const e = vx * wx + vy * wy
  const denom = a * c - b * b
  let s = denom > 1e-9 ? Math.max(0, Math.min(1, (b * e - c * d) / denom)) : 0
  let t = c > 1e-9 ? (b * s + e) / c : 0
  if (t < 0) {
    t = 0
    s = a > 1e-9 ? Math.max(0, Math.min(1, -d / a)) : 0
  } else if (t > 1) {
    t = 1
    s = a > 1e-9 ? Math.max(0, Math.min(1, (b - d) / a)) : 0
  }
  return { atA: { x: p.x + ux * s, y: p.y + uy * s }, atB: { x: q.x + vx * t, y: q.y + vy * t } }
}

/** Shortest gap between two polylines, with the real sub-segments that realise it. */
export function closestApproach(a: readonly Point[], b: readonly Point[]): Closest | null {
  if (a.length < 2 || b.length < 2) return null
  let best: Closest | null = null
  for (let i = 1; i < a.length; i++) for (let j = 1; j < b.length; j++) {
    const hit = closestOnSegments(a[i - 1], a[i], b[j - 1], b[j])
    const gap = distance(hit.atA, hit.atB)
    if (!best || gap < best.gap) best = { ...hit, gap, segmentA: i - 1, segmentB: j - 1 }
  }
  return best
}

export function cross(o: Point, a: Point, b: Point) {
  return (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x)
}

/** Where two open polylines cross in the plane, if at all. */
export function crossing(a: readonly Point[], b: readonly Point[]): Point | null {
  for (let i = 1; i < a.length; i++) for (let j = 1; j < b.length; j++) {
    const p = a[i - 1]
    const p2 = a[i]
    const q = b[j - 1]
    const q2 = b[j]
    const d1 = cross(p, p2, q)
    const d2 = cross(p, p2, q2)
    const d3 = cross(q, q2, p)
    const d4 = cross(q, q2, p2)
    if (d1 * d2 < 0 && d3 * d4 < 0) {
      const t = d1 / (d1 - d2)
      return { x: p.x + (p2.x - p.x) * t, y: p.y + (p2.y - p.y) * t }
    }
  }
  return null
}

export const lerp = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })

export function midpoint(a: Point, b: Point): Point {
  return lerp(a, b, 0.5)
}

export function nearestOn(points: readonly Point[], at: Point) {
  let best = { gap: Infinity, index: 0, point: points[0] ?? at }
  points.forEach((point, index) => {
    const gap = distance(point, at)
    if (gap < best.gap) best = { gap, index, point }
  })
  return best
}

/** Perpendicular foot of `at` on segment `from`–`to`, clamped to the segment. */
export function footOn(from: Point, to: Point, at: Point) {
  const dx = to.x - from.x
  const dy = to.y - from.y
  const run = dx * dx + dy * dy
  const t = run > 1e-9 ? Math.max(0, Math.min(1, ((at.x - from.x) * dx + (at.y - from.y) * dy) / run)) : 0
  return { t, point: { x: from.x + dx * t, y: from.y + dy * t } }
}
