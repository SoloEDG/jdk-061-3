import type { CaptureSet } from '../../../shared/lab'
import type { Trace } from '../model/types'

/** Small previews of the nine photos, marking which ones carry each wire and which are current. */
export function FrameStrip({ set, traces, current, choose }: {
  set: CaptureSet
  traces: readonly Trace[]
  current: number
  choose: (frame: number) => void
}) {
  return <section className="panel filmstrip">
    <div className="film-head"><h2>可辨短轮廓</h2><span>按文件名顺序，左上至右下</span></div>
    <div className="frames">
      {set.views.map((view, index) => {
        const hasA = traces.some(trace => trace.frame === index && trace.wire === 'A')
        const hasB = traces.some(trace => trace.frame === index && trace.wire === 'B')
        return <button key={view.id} type="button" className={index === current ? 'frame current' : 'frame'}
          aria-pressed={index === current} onClick={() => choose(index)}>
          {view.thumbnail ? <img src={view.thumbnail} alt="" /> : <div className="thumb-blank" />}
          <span>{String(index + 1).padStart(2, '0')}</span>
          <i className={hasA || hasB ? 'dots on' : 'dots'}>{hasA ? 'A' : '·'}{hasB ? 'B' : '·'}</i>
        </button>
      })}
    </div>
  </section>
}
