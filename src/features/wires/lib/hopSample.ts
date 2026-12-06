import type { Point } from '../../../shared/lab'

export type HopWire = 'A' | 'B' | 'A2'

/** Snapshot of one camera view used by the hop test. */
export type HopView = Readonly<{
  step: number
  breakEnd: Point
  /** A's continuation after the occluder. */
  continuation: readonly Point[]
  other: readonly Point[]
}>

export type HopDemo = Readonly<{
  views: readonly [HopView, HopView]
  /** Parallax of each wire, in pixels per camera step. */
  parallax: Readonly<{ A: number; B: number }>
  expected: 'A2'
  front: { wire: HopWire; at: Point; gap: number }
  side: { wire: HopWire; at: Point; gap: number }
  frontHop: HopWire
  rejected: boolean
  note: string
}>

/**
 * Two wires at sharply different depths: B is close to the camera and slides fast between
 * views, A sits far back and barely moves. In the front view B's visible end is the nearest
 * stroke end to A's break, so a single hop from the front photo pairs A's break with B. One
 * camera step aside, B's end has slid far away while A's break and continuation have hardly
 * moved, so the nearest end becomes A's own continuation. The side view's depth order
 * reverses the front view's pairing: that single hop must be rejected.
 */
const depth = { A: 1.2, B: 14 } as const

const frontBreak: Point = { x: 112, y: 60 }
const frontContinuation: readonly Point[] = [{ x: 124, y: 62 }, { x: 146, y: 66 }, { x: 168, y: 69 }, { x: 190, y: 72 }]
const frontOther: readonly Point[] = [{ x: 78, y: 74 }, { x: 92, y: 70 }, { x: 104, y: 66 }]

function rideA(point: Point): Point {
  return { x: point.x - depth.A, y: point.y + depth.A * 0.2 }
}
function rideB(point: Point): Point {
  return { x: point.x - depth.B, y: point.y + depth.B * 0.2 }
}

export function buildHopDemo(): HopDemo {
  const sideBreak = rideA(frontBreak)
  const sideContinuation = frontContinuation.map(rideA)
  const sideOther = frontOther.map(rideB)
  const nearest = (from: Point, candidates: readonly { wire: HopWire; at: Point }[]) =>
    candidates.map(item => ({ wire: item.wire, at: item.at, gap: Math.hypot(item.at.x - from.x, item.at.y - from.y) }))
      .sort((x, y) => x.gap - y.gap)[0]
  // In the front view, measure from the broken A end to the *other* wire's visible end and to A's continuation.
  const front = nearest(frontBreak, [
    { wire: 'A2', at: frontContinuation[0] },
    { wire: 'B', at: frontOther[frontOther.length - 1] },
  ])
  // In the side view, both moves follow their own depth.
  const side = nearest(sideBreak, [
    { wire: 'A2', at: sideContinuation[0] },
    { wire: 'B', at: sideOther[sideOther.length - 1] },
  ])
  const rejected = front.wire !== side.wire
  return {
    views: [
      { step: 0, breakEnd: frontBreak, continuation: frontContinuation, other: frontOther },
      { step: 1, breakEnd: sideBreak, continuation: sideContinuation, other: sideOther },
    ],
    parallax: depth, expected: 'A2', front, side,
    frontHop: front.wire, rejected,
    note: rejected
      ? `正照里断口端点离 B 丝只 ${front.gap.toFixed(1)} px，离自己续段 ${Math.hypot(frontContinuation[0].x - frontBreak.x, frontContinuation[0].y - frontBreak.y).toFixed(1)} px；侧照一格后 B 丝随视差滑开、本丝几乎不动，最近端点换回 A 的续段（${side.gap.toFixed(1)} px）。正照单次跳配会接错线，判否。`
      : '两面都指向同一续段，单次跳配成立。',
  }
}
