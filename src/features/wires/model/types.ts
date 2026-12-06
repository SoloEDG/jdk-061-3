import type { Point } from '../../../shared/lab'

export type WireId = 'A' | 'B'

/** A short discernible stretch of one wire, traced by hand in one photo (that photo's pixels). */
export type Trace = Readonly<{
  id: string
  wire: WireId
  frame: number
  label: string
  points: readonly Point[]
}>

/** Numbers read off the bench, not off the screen. */
export type Settings = Readonly<{
  /** Spacing of neighbouring cameras in the array, in millimetres. */
  baselineMm: number
  /** Repeat length of the score marks along the wire, in pixels of the reference photo. */
  scorePx: number
  /** Sum of the two wire radii, in millimetres; closer than this counts as touching. */
  touchMm: number
  /** Photo whose plane the reported coordinates follow. */
  reference: number
}>

/** Depth of one wire: image shift per array step, in pixels. */
export type Parallax = Readonly<{
  planePx: number | null
  tolerancePx: number
  source: 'entered' | 'none'
}>

/** One invisible advance between two visible stretches of the same wire. */
export type Step = Readonly<{ 
  wire: WireId
  from: string
  to: string
  /** Reference-plane distance between the facing traced ends, in pixels. */
  gapPx: number
  /** Whole score repeats banked in the hidden stretch. */
  repeats: number
  /** How far the break misses a whole repeat, in pixels. */
  residualPx: number
  /** A photo between the two still shows this wire across the break. */
  bridged: boolean
}>

export type Contact = Readonly<{
  a: string
  b: string
  frame: number
  /** The two real photographed sub-segments that come closest, in that photo's pixels. */
  segA: readonly [Point, Point]
  segB: readonly [Point, Point]
  /** The same sub-segments on the reference plane. */
  refSegA: readonly [Point, Point]
  refSegB: readonly [Point, Point]
  atA: Point
  atB: Point
  /** Centreline separation on the reference plane, in pixels. */
  gapPx: number
  mmPerPx: number | null
  /** Physical span of the closest approach, in millimetres. */
  mm: Readonly<{ min: number; max: number }> | null
  /** Which wire the photo draws in front where the strokes cross. */
  inFront: WireId | null
  touching: boolean
}>

export type ReadingKey = 'marks-aligned' | 'marks-half'

export type Reading = Readonly<{
  key: ReadingKey
  label: string
  order: readonly { wire: WireId; stretches: readonly string[] }[]
  steps: readonly Step[]
  /** Only breaks this reading has to cross. */
  contacts: readonly Contact[]
  minimum: Contact | null
  errorPx: number
  /** clean: all breaks on the lattice; borderline: within tracing tolerance; excluded: clear miss. */
  status: 'clean' | 'borderline' | 'excluded'
  note: string
}>

export type HopTest = Readonly<{
  label: string
  fromFrame: number
  toFrame: number
  expected: WireId
  naive: WireId
  naiveGapPx: number
  /** Depth order seen from the earlier photo and from the later one. */
  frontOrder: WireId | null
  sideOrder: WireId | null
  rejected: boolean
  note: string
}>

export type Sensitivity = Readonly<{
  contact: string
  edit: string
  flips: boolean
  beforePx: number
  afterPx: number
}>

export type Plan = Readonly<{
  settings: Settings
  traces: readonly Trace[]
  parallax: Readonly<Record<WireId, Parallax>>
  readings: readonly [Reading, Reading]
  /** Both readings survive: neither may be dropped for looking tidier. */
  ambiguous: boolean
  /** Neither survives: the traces or the score pitch are wrong. */
  contradictory: boolean
  minimum: Contact | null
  sensitivity: readonly Sensitivity[]
  hopTests: readonly HopTest[]
  notices: readonly string[]
}>

export type ProfileSample = Readonly<{
  t: number
  at: Point
  /** 'b' is bare wire; both wires share one tint in this capture. */
  wire: 'b' | 'gap'
}>

export type Profile = Readonly<{
  frame: number
  partner: number
  from: Point
  to: Point
  here: readonly ProfileSample[]
  there: readonly ProfileSample[]
  gapHere: number
  gapThere: number
  startSide: WireId | null
  endSide: WireId | null
}>
