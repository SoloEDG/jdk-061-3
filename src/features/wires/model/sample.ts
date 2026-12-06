import type { Point } from '../../../shared/lab'
import type { Settings, Trace, WireId } from './types'
import { resample } from '../lib/geometry'

/** Sample bench numbers: 3 × 3 array on 25 mm spacing; the score repeat is 8 px in the centre photo. */
/** Real spacing is small: the bench array is a 3 × 3 grid of 1.2 mm-pitch cameras. */
export const sampleSettings: Settings = { baselineMm: 1.2, scorePx: 8, touchMm: 2.8, reference: 4 }

/** Sample parallax in pixels per array step: the arch sits farther back, the lower strand nearer. */
/** Measured on the arch's left foot and the strand tip: about 3.5 px (A) and 5.2 px (B) per camera step. */
export const sampleParallax: Record<WireId, number | null> = { A: 3.5, B: 5.2 }

type Row = readonly [frame: number, wire: WireId, label: string, points: readonly [number, number][]]

/**
 * Worked traces of the sample, in the pixel grid of the photo named by `frame` (0-based,
 * reading order). The arch wire (A) is traced in photos 01 and 04; the short lower strand
 * (B) is traced in 02, 04 and 08, so the stretch it hides behind the pale ball has to be
 * carried by a reading. Traces are written in the direction the wire is traversed.
 */
const rows: readonly Row[] = [
  [0, 'A', '拱顶', [[296, 114], [310, 107], [325, 102], [340, 99], [355, 99], [370, 101], [383, 106], [394, 114], [401, 124], [404, 134]]],
  [3, 'A', '拱顶', [[300, 120], [314, 113], [328, 108], [342, 104], [356, 103], [370, 104], [382, 109], [392, 117], [398, 126], [401, 136]]],
  [3, 'A', '拱脚', [[403, 142], [402, 150], [399, 159], [395, 169], [391, 179], [387, 190], [384, 197]]],
  [1, 'B', '下段', [[348, 198], [356, 194], [364, 189], [371, 183], [377, 177]]],
  [3, 'B', '下段', [[350, 197], [358, 193], [366, 188], [373, 182], [379, 176], [385, 169]]],
  [7, 'B', '下段', [[352, 191], [360, 187], [368, 182], [375, 176], [381, 170], [387, 163]]],
]

export function sampleTraces(): Trace[] {
  return rows.map(([frame, wire, label, points], index) => ({
    id: `seg${index + 1} ${label}`,
    wire,
    frame,
    label: `${label} · 照${String(frame + 1).padStart(2, '0')}`,
    points: resample(points.map(([x, y]): Point => ({ x, y })), 1.5),
  }))
}
