import type { CaptureSet, Point } from '../../../shared/lab'
import type { Contact, HopTest, Parallax, Plan, Reading, Sensitivity, Settings, Step, Trace, WireId } from '../model/types'
import { closestApproach, crossing, distance } from './geometry'

/** Tracing uncertainty on one end, in pixels; residuals under this are indistinguishable. */
export const endTolerancePx = 1.5

/** The two whole-run registrations of the repeated score marks, in fractions of one repeat. */
export const registrations = [
  { key: 'marks-aligned', label: '整段对应 一 · 刻痕同位对齐', offset: 0 },
  { key: 'marks-half', label: '整段对应 二 · 刻痕错半格对齐', offset: 0.5 },
] as const

export type RegistrationKey = typeof registrations[number]['key']

type Placed = Readonly<{ trace: Trace; points: readonly Point[] }>

/** Traces moved onto the reference photo's plane at each wire's own depth. */
function place(traces: readonly Trace[], set: CaptureSet, settings: Settings, parallax: Record<WireId, Parallax>): Placed[] {
  const anchor = set.views[settings.reference]
  return traces.map(trace => {
    const own = set.views[trace.frame]
    const plane = parallax[trace.wire].planePx ?? 0
    return {
      trace,
      points: trace.points.map(point => ({
        x: point.x - (own.camera.x - anchor.camera.x) * plane,
        y: point.y - (own.camera.y - anchor.camera.y) * plane,
      })),
    }
  })
}

/** Signed distance of an arc from the nearest congruent mark of the periodic ruler. */
function phaseOf(arc: number, pitch: number, offset: number) {
  const shift = arc - offset * pitch
  return shift - Math.round(shift / pitch) * pitch
}

function chain(placed: readonly Placed[], wire: WireId) {
  return [...placed].filter(item => item.trace.wire === wire).sort((a, b) => a.trace.frame - b.trace.frame)
}

/**
 * One break between consecutive visible stretches of one wire. The hidden stretch must bank
 * a whole number of score repeats, plus whatever registration the reading assumes: the
 * repeat is periodic, so both "same mark" and "opposite mark" alignments are thinkable.
 */
function stepOf(wire: WireId, from: Placed, to: Placed, pitch: number, offset: number, bridged: boolean): Step {
  const out = from.points[from.points.length - 1]
  const back = to.points[0]
  const gap = distance(out, back)
  return {
    wire, from: from.trace.id, to: to.trace.id,
    gapPx: gap,
    repeats: Math.max(1, Math.round(gap / pitch)),
    residualPx: Math.abs(phaseOf(gap, pitch, offset)),
    // A break that skips at least one whole photo is hidden behind something and later resurfaces.
    bridged,
  }
}

function stepsOf(placed: readonly Placed[], settings: Settings, offset: number): Step[] {
  const out: Step[] = []
  for (const wire of ['A', 'B'] as const) {
    const run = chain(placed, wire)
    for (let i = 1; i < run.length; i++) {
      out.push(stepOf(wire, run[i - 1], run[i], settings.scorePx, offset, run[i].trace.frame - run[i - 1].trace.frame > 1))
    }
  }
  return out
}

/**
 * Which wire is in front where two strokes cross. The only honest evidence here is the
 * wires' own parallaxes: the wire with the larger image shift per camera step sits nearer
 * the camera, so at any crossing it hides the other. When both parallaxes are unknown,
 * the order is left undetermined rather than guessed from the drawing.
 */
function frontAt(crossed: boolean, depthA: number | null, depthB: number | null): WireId | null {
  if (!crossed || depthA === null || depthB === null) return null
  if (Math.abs(depthA - depthB) < 0.15) return null
  return depthA > depthB ? 'A' : 'B'
}

/**
 * Closest approaches inside one photo. Both traces live in the same view, so the gap is
 * measured directly in that photo's pixels; only the millimetres-per-pixel conversion uses
 * the nearer wire's parallax.
 */
function contactsOf(placed: readonly Placed[], settings: Settings, parallax: Record<WireId, Parallax>): Contact[] {
  const out: Contact[] = []
  const depthA = parallax.A.planePx
  const depthB = parallax.B.planePx
  const nearer: WireId = (depthA ?? 0) >= (depthB ?? 0) ? 'A' : 'B'
  const nearPlane = parallax[nearer].planePx
  const tol = parallax[nearer].tolerancePx
  const mmPerPx = nearPlane !== null && nearPlane > 0.15 ? settings.baselineMm / nearPlane : null
  const mm = (gap: number) => mmPerPx === null ? null : {
    min: Math.max(0, (gap - tol) * mmPerPx),
    max: (gap + tol) * mmPerPx,
  }
  for (const a of placed.filter(item => item.trace.wire === 'A')) for (const b of placed.filter(item => item.trace.wire === 'B')) {
    if (a.trace.frame !== b.trace.frame) continue
    const hit = closestApproach(a.trace.points, b.trace.points)
    if (!hit) continue
    const cross = crossing(a.trace.points, b.trace.points)
    out.push({
      a: a.trace.id, b: b.trace.id, frame: a.trace.frame,
      segA: [a.trace.points[hit.segmentA], a.trace.points[hit.segmentA + 1]],
      segB: [b.trace.points[hit.segmentB], b.trace.points[hit.segmentB + 1]],
      refSegA: [a.points[hit.segmentA], a.points[hit.segmentA + 1]],
      refSegB: [b.points[hit.segmentB], b.points[hit.segmentB + 1]],
      atA: hit.atA, atB: hit.atB,
      gapPx: hit.gap, mmPerPx,
      mm: mm(hit.gap),
      inFront: frontAt(cross !== null, depthA, depthB),
      touching: mmPerPx === null ? hit.gap <= 1 : Math.max(0, hit.gap - tol) * mmPerPx <= settings.touchMm,
    })
  }
  return out
}

function verdictOf(worst: number, settings: Settings) {
  const allowed = Math.max(endTolerancePx, settings.scorePx * 0.22)
  if (worst <= allowed) return { status: 'clean' as const, note: `最大断口偏差 ${worst.toFixed(2)} px，落在刻痕整格上。` }
  if (worst <= allowed * 2) {
    return { status: 'borderline' as const, note: `最大断口偏差 ${worst.toFixed(2)} px，仍在描记误差的软带内，不能据此排除。` }
  }
  return { status: 'excluded' as const, note: `最大断口偏差 ${worst.toFixed(2)} px，已超出描记误差，这一对应接不上。` }
}

function readingOf(
  entry: typeof registrations[number], placed: readonly Placed[], settings: Settings, contacts: readonly Contact[],
): Reading {
  const steps = stepsOf(placed, settings, entry.offset)
  const order = (['A', 'B'] as const).map(wire => ({ wire, stretches: chain(placed, wire).map(item => item.trace.id) }))
  const minimum = contacts.reduce<Contact | null>((best, item) => !best || item.gapPx < best.gapPx ? item : best, null)
  const worst = steps.reduce((worst, step) => Math.max(worst, step.residualPx), 0)
  const verdict = verdictOf(worst, settings)
  return {
    key: entry.key, label: entry.label, order, steps, contacts, minimum,
    errorPx: steps.length ? steps.reduce((sum, step) => sum + step.residualPx, 0) / steps.length : 0,
    status: verdict.status, note: verdict.note,
  }
}

/**
 * Which traced end, nudged by the tracing tolerance, changes the touching verdict.
 * Each of the two stretches' two ends is tested: the end that actually bounds the closest
 * approach moves the gap, the other end does not.
 */
/**
 * Re-run the whole analysis with the traced point that actually bounds the closest
 * approach moved by the tracing tolerance. Ends are not the lever when the contact falls
 * in the middle of a stretch, so each side is tested at its nearest traced point.
 */
function sensitivityOf(
  set: CaptureSet, traces: readonly Trace[], settings: Settings, entered: Record<WireId, number | null>, minimum: Contact | null,
): Sensitivity[] {
  if (!minimum) return []
  const out: Sensitivity[] = []
  const sides = [
    { side: 'A', id: minimum.a, target: minimum.atA, other: minimum.atB },
    { side: 'B', id: minimum.b, target: minimum.atB, other: minimum.atA },
  ] as const
  for (const entry of sides) {
    const trace = traces.find(item => item.id === entry.id)
    if (!trace) continue
    let nearest = 0
    let best = Infinity
    trace.points.forEach((point, index) => {
      const gap = distance(point, entry.target)
      if (gap < best) { best = gap; nearest = index }
    })
    const toOther = { x: entry.other.x - entry.target.x, y: entry.other.y - entry.target.y }
    const run = Math.hypot(toOther.x, toOther.y) || 1
    for (const direction of ['朝另一丝', '离开另一丝'] as const) {
      const sign = direction === '朝另一丝' ? 1 : -1
      const moved = { x: toOther.x / run * endTolerancePx * sign, y: toOther.y / run * endTolerancePx * sign }
      // Shift the whole short window around the contact so the nearest point really moves.
      const edited = traces.map(item => item.id !== entry.id ? item : {
        ...item,
        points: item.points.map((point, index) => Math.abs(index - nearest) <= 6
          ? { x: point.x + moved.x, y: point.y + moved.y }
          : point),
      })
      const after = analyse(set, edited, settings, entered, true)
      const verdict = after.minimum
      out.push({
        contact: `${minimum.a} / ${minimum.b}`,
        edit: `${entry.side} 丝（${trace.label}）离接触点最近的一笔${direction}挪 ${endTolerancePx} px`,
        flips: Boolean(verdict && verdict.touching !== minimum.touching),
        beforePx: minimum.gapPx,
        afterPx: verdict?.gapPx ?? minimum.gapPx,
      })
    }
  }
  return out
}

/**
 * A single-frame nearest-endpoint hop across a hidden stretch. In the earlier photo the
 * broken end is paired with whatever stroke end (of either wire) is nearest; the same rule
 * is applied in the later photo. The hop is rejected when the two views disagree, i.e.
 * when one view pairs the end with the other wire and the other view pairs it with its own
 * continuation. This is exactly the "front crossing, side reversed" situation.
 */
function hopTestsOf(traces: readonly Trace[], parallax: Record<WireId, Parallax>): HopTest[] {
  const out: HopTest[] = []
  const endsIn = (frame: number, exclude: Point) => traces
    .filter(trace => trace.frame === frame)
    .flatMap(trace => [trace.points[0], trace.points[trace.points.length - 1]]
      .filter(point => distance(point, exclude) > 1.5)
      .map(point => ({ point, wire: trace.wire, gap: distance(point, exclude) })))
    .sort((a, b) => a.gap - b.gap)
  for (const wire of ['A', 'B'] as const) {
    const run = chain(traces.map(trace => ({ trace, points: trace.points })), wire)
    for (let i = 1; i < run.length; i++) {
      const here = run[i - 1].trace
      const there = run[i].trace
      if (there.frame === here.frame) continue
      const other: WireId = wire === 'A' ? 'B' : 'A'
      const outEnd = here.points[here.points.length - 1]
      const inEnd = there.points[0]
      const own = distance(outEnd, inEnd)
      const front = endsIn(here.frame, outEnd)[0]
      const side = endsIn(there.frame, inEnd)[0]
      if (!front || !side) continue
      // A view "pairs elsewhere" when its nearest end is neither the own continuation nor within own range.
      const frontElsewhere = front.wire === other && front.gap < own * 0.85
      const sideElsewhere = side.wire === other && side.gap < own * 0.85
      const rejected = frontElsewhere !== sideElsewhere
      const both = parallax.A.planePx !== null && parallax.B.planePx !== null
      const near = (parallax.A.planePx ?? 0) >= (parallax.B.planePx ?? 0) ? 'A' : 'B'
      out.push({
        label: `照片 ${here.frame + 1} → ${there.frame + 1}`,
        fromFrame: here.frame, toFrame: there.frame,
        expected: wire,
        naive: frontElsewhere ? other : wire,
        naiveGapPx: frontElsewhere ? front.gap : own,
        frontOrder: both ? near : null,
        sideOrder: both ? (near === 'A' ? 'B' : 'A') : null,
        rejected,
        note: rejected
          ? '一照把断口端点配到另一根线，另一照又配回本丝续段：单次跳配两面矛盾，判否。'
          : frontElsewhere
            ? '两照都把断口端点配到另一根线：单次跳配不成立，需要等离子续段。'
            : '两照都指到本丝续段，单次跳配成立。',
      })
    }
  }
  return out
}

export function analyse(set: CaptureSet, traces: readonly Trace[], settings: Settings, entered: Record<WireId, number | null>, shallow = false): Plan {
  const parallax: Record<WireId, Parallax> = {
    A: entered.A === null ? { planePx: null, tolerancePx: 0, source: 'none' } : { planePx: entered.A, tolerancePx: 0.3, source: 'entered' },
    B: entered.B === null ? { planePx: null, tolerancePx: 0, source: 'none' } : { planePx: entered.B, tolerancePx: 0.3, source: 'entered' },
  }
  const placed = place(traces, set, settings, parallax)
  const contacts = contactsOf(placed, settings, parallax)
  const readings: [Reading, Reading] = [
    readingOf(registrations[0], placed, settings, contacts),
    readingOf(registrations[1], placed, settings, contacts),
  ]
  const survivors = readings.filter(reading => reading.status !== 'excluded')
  const ambiguous = survivors.length === 2
  const contradictory = survivors.length === 0
  const minimum = contacts.reduce<Contact | null>((best, item) => !best || item.gapPx < best.gapPx ? item : best, null)
  const notices: string[] = []
  for (const wire of ['A', 'B'] as const) {
    notices.push(parallax[wire].source === 'none'
      ? `${wire} 丝未给视差：只能报像素间隔。`
      : `${wire} 丝按视差 ${parallax[wire].planePx?.toFixed(2)} px/格换算毫米。`)
  }
  notices.push(ambiguous
    ? '两种刻痕整段对应都未被排除，均已保留；未按轮廓闭合与否取舍。'
    : contradictory
      ? '两种对应都被排除：描记端点或刻痕间距与实际不符，应先复核描记。'
      : '只有一种对应未被排除，另一种的断口明显偏离整刻痕，已注明数值。')
  return {
    settings, traces, parallax, readings, ambiguous, contradictory, minimum,
    sensitivity: shallow ? [] : sensitivityOf(set, traces, settings, entered, minimum),
    hopTests: hopTestsOf(traces, parallax),
    notices,
  }
}
