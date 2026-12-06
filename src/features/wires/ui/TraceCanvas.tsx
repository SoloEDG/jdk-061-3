import { useEffect, useRef } from 'react'
import type { PointerEvent } from 'react'
import type { Capture, Point } from '../../../shared/lab'
import type { Contact, Trace } from '../model/types'

const colours: Record<Trace['wire'], string> = { A: '#8fb7ff', B: '#ffc48a' }

/** Draws the current photo with its traced stretches, the running cursor stroke and contact marks. */
export function TraceCanvas({ capture, traces, selected, draft, contact, showMarks, onStroke, onDone }: {
  capture: Capture
  traces: readonly Trace[]
  selected: readonly string[]
  draft: readonly Point[]
  /** A contact to emphasise: its two real sub-segments and nearest points. */
  contact: Contact | null
  showMarks: boolean
  onStroke: (point: Point) => void
  onDone: () => void
}) {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const target = canvas.current
    if (!target) return
    target.width = capture.width
    target.height = capture.height
    const context = target.getContext('2d')
    if (!context) return
    context.putImageData(new ImageData(new Uint8ClampedArray(capture.pixels), capture.width, capture.height), 0, 0)
    for (const trace of traces) {
      const active = selected.includes(trace.id)
      const involved = contact && (trace.id === contact.a || trace.id === contact.b)
      context.strokeStyle = colours[trace.wire]
      context.globalAlpha = active || involved ? 1 : 0.34
      context.lineWidth = active || involved ? 2.2 : 1.1
      context.setLineDash(active || involved ? [] : [4, 3])
      context.beginPath()
      trace.points.forEach((point, index) => index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y))
      context.stroke()
      if (showMarks && (active || involved)) {
        context.fillStyle = colours[trace.wire]
        context.globalAlpha = 0.9
        for (const end of [trace.points[0], trace.points[trace.points.length - 1]]) {
          context.beginPath()
          context.arc(end.x, end.y, 3, 0, Math.PI * 2)
          context.fill()
        }
      }
    }
    context.setLineDash([])
    context.globalAlpha = 1
    if (draft.length > 1) {
      context.strokeStyle = '#fff3ec'
      context.lineWidth = 2
      context.beginPath()
      draft.forEach((point, index) => index ? context.lineTo(point.x, point.y) : context.moveTo(point.x, point.y))
      context.stroke()
    }
    if (contact) {
      context.strokeStyle = '#ff6b52'
      context.lineWidth = 2
      for (const [segA, segB] of [[contact.segA, contact.segB]]) {
        for (const [from, to] of [segA, segB]) {
          context.beginPath()
          context.moveTo(from.x, from.y)
          context.lineTo(to.x, to.y)
          context.stroke()
        }
      }
      context.setLineDash([3, 3])
      context.beginPath()
      context.moveTo(contact.atA.x, contact.atA.y)
      context.lineTo(contact.atB.x, contact.atB.y)
      context.stroke()
    }
  }, [capture, traces, selected, draft, contact, showMarks])

  function locate(event: PointerEvent<HTMLCanvasElement>): Point {
    const rect = event.currentTarget.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(capture.width - 1, (event.clientX - rect.left) * capture.width / rect.width)),
      y: Math.max(0, Math.min(capture.height - 1, (event.clientY - rect.top) * capture.height / rect.height)),
    }
  }

  return <canvas ref={canvas} className="trace-canvas" aria-label="描记弯丝原照"
    onPointerDown={event => {
      event.currentTarget.setPointerCapture(event.pointerId)
      onStroke(locate(event))
    }}
    onPointerMove={event => {
      if (event.currentTarget.hasPointerCapture(event.pointerId)) onStroke(locate(event))
    }}
    onPointerUp={() => onDone()}
    onPointerCancel={() => onDone()} />
}
