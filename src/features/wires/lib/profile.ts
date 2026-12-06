import type { Capture, CaptureSet, Point } from '../../../shared/lab'
import type { Contact, Profile, ProfileSample, WireId } from '../model/types'

/** Photo one array step from `frame`, used as the stereo partner of a cross-section. */
export function partnerOf(set: CaptureSet, frame: number) {
  const columns = Math.round(Math.sqrt(set.views.length))
  if (frame % columns < columns - 1) return frame + 1
  if (frame % columns > 0) return frame - 1
  if (frame + columns < set.views.length) return frame + columns
  return frame - columns >= 0 ? frame - columns : null
}

/** Bare wire lies within two pixels of a probe. Both wires share one tint in this capture. */
function wireNear(view: Capture, at: Point) {
  for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    const x = Math.round(at.x) + dx
    const y = Math.round(at.y) + dy
    if (x < 0 || y < 0 || x >= view.width || y >= view.height) continue
    const i = (y * view.width + x) * 3
    const r = view.pixels[i]
    const g = view.pixels[i + 1]
    const b = view.pixels[i + 2]
    if (b - r >= 35 && b - g >= 25 && b >= 100) return true
  }
  return false
}

function samples(view: Capture, from: Point, to: Point, count: number): ProfileSample[] {
  const out: ProfileSample[] = []
  for (let index = 0; index < count; index++) {
    const t = index / (count - 1)
    const at = { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t }
    out.push({ t, at, wire: wireNear(view, at) ? 'b' : 'gap' })
  }
  return out
}

function widestGap(strip: readonly ProfileSample[]) {
  // The section runs from one stroke to the other, so its endpoints are wire by construction.
  // Ignore the first and last tenths and report the widest wire-free stretch in between.
  const inner = strip.slice(Math.round(strip.length * 0.1), Math.round(strip.length * 0.9))
  let longest = 0
  let run = 0
  for (const sample of inner) {
    if (sample.wire === 'gap') run++
    else {
      longest = Math.max(longest, run)
      run = 0
    }
  }
  return Math.max(longest, run) / Math.max(1, inner.length)
}

/**
 * The section between the two nearest real points, drawn in the contact's own photo and
 * repeated in its neighbour. In the neighbour each stroke shifts by its own parallax, so
 * the wire-free stretch across the gap should change — that is the stereo evidence for a
 * true separation rather than a coincidence of one view.
 */
export function crossSection(set: CaptureSet, contact: Contact, parallax: Record<WireId, number | null>): Profile | null {
  const partner = partnerOf(set, contact.frame)
  if (partner === null) return null
  const here = set.views[contact.frame]
  const there = set.views[partner]
  const from = contact.segA[0]
  const to = contact.segB[0]
  const hereStrip = samples(here, from, to, 81)
  const stepCount = { x: there.camera.x - here.camera.x, y: there.camera.y - here.camera.y }
  const shiftA = { x: stepCount.x * (parallax.A ?? 0), y: stepCount.y * (parallax.A ?? 0) }
  const shiftB = { x: stepCount.x * (parallax.B ?? 0), y: stepCount.y * (parallax.B ?? 0) }
  // The section is re-anchored so that its two ends follow their own wire's parallax.
  const movedFrom = { x: from.x - shiftA.x, y: from.y - shiftA.y }
  const movedTo = { x: to.x - shiftB.x, y: to.y - shiftB.y }
  const thereStrip = samples(there, movedFrom, movedTo, 81)
  const firstWire = (strip: readonly ProfileSample[]): WireId | null => strip.some(sample => sample.wire === 'b') ? 'A' : null
  return {
    frame: contact.frame,
    partner,
    from,
    to,
    here: hereStrip,
    there: thereStrip,
    gapHere: widestGap(hereStrip),
    gapThere: widestGap(thereStrip),
    startSide: firstWire(hereStrip),
    endSide: firstWire([...hereStrip].reverse()),
  }
}
