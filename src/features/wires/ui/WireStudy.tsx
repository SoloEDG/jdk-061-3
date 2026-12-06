import { useMemo, useState } from 'react'
import type { CaptureSet, Point } from '../../../shared/lab'
import { saveBlob } from '../../delivery/lib/save'
import { analyse } from '../lib/analyse'
import { crossSection } from '../lib/profile'
import { planText } from '../lib/report'
import { sampleParallax, sampleSettings, sampleTraces } from '../model/sample'
import type { ReadingKey, Settings, Trace, WireId } from '../model/types'
import { FrameStrip } from './FrameStrip'
import { HopPanel } from './HopPanel'
import { buildHopDemo } from '../lib/hopSample'
import { ProfilePane } from './ProfilePane'
import { TraceCanvas } from './TraceCanvas'
import { WirePanel } from './WirePanel'

export function WireStudy({ set }: { set: CaptureSet }) {
  const isStudy = set.id === 'study'
  const [settings, setSettings] = useState<Settings>(sampleSettings)
  const [parallax, setParallax] = useState<Record<WireId, number | null>>(sampleParallax)
  const [traces, setTraces] = useState<readonly Trace[]>(() => isStudy ? sampleTraces() : [])
  const [frame, setFrame] = useState(4)
  const [wire, setWire] = useState<WireId>('A')
  const [draft, setDraft] = useState<Point[]>([])
  const [chosen, setChosen] = useState<ReadingKey | 'both'>('both')
  const [selected, setSelected] = useState<readonly string[]>([])
  const [profileOpen, setProfileOpen] = useState(false)

  const plan = useMemo(() => analyse(set, traces, settings, parallax), [set, traces, settings, parallax])
  const capture = set.views[frame]
  const focus = plan.minimum
  const profile = useMemo(() => focus ? crossSection(set, focus, parallax) : null, [set, focus, parallax])
  const frameTraces = traces.filter(trace => trace.frame === frame)
  const hopDemo = useMemo(() => buildHopDemo(), [])

  function addTrace() {
    if (draft.length < 2) {
      setDraft([])
      return
    }
    const next: Trace = {
      id: `${wire}${traces.length + 1} 手动`,
      wire,
      frame,
      label: `手动 · 照${String(frame + 1).padStart(2, '0')}`,
      points: [...draft],
    }
    setTraces(previous => [...previous, next])
    setSelected([next.id])
    setDraft([])
  }

  function download() {
    saveBlob(new Blob([planText(plan, set.name)], { type: 'text/plain;charset=utf-8' }), '弯丝间隔-两组解释.txt')
  }

  function loadSample() {
    setTraces(sampleTraces())
    setSettings(sampleSettings)
    setParallax(sampleParallax)
    setFrame(4)
  }

  function clear() {
    setTraces([])
    setSelected([])
    setDraft([])
  }

  function pickContact(id: string) {
    const trace = traces.find(item => item.id === id)
    if (!trace) return
    setFrame(trace.frame)
    setSelected([id])
    setProfileOpen(true)
  }

  return <main className="wire-study">
    <div className="study-title">
      <div><span>弯丝量测</span><h2>{set.name}</h2></div>
      <p>逐段描记<span> / </span>两组整段对应<span> / </span>最近间隔</p>
    </div>
    <div className="wire-grid">
      <div className="canvas-column">
        <section className="panel preview">
          <div className="preview-heading">
            <div className="preview-name"><span className="signal" aria-hidden="true" /><h2>原照 {String(frame + 1).padStart(2, '0')}</h2></div>
            <div className="mode-switch">
              <button type="button" aria-pressed={wire === 'A'} onClick={() => setWire('A')}>A 丝</button>
              <button type="button" aria-pressed={wire === 'B'} onClick={() => setWire('B')}>B 丝</button>
              <button type="button" aria-pressed={profileOpen} onClick={() => setProfileOpen(value => !value)} disabled={!focus}>立体剖面</button>
            </div>
          </div>
          <div className="picture" style={{ aspectRatio: capture.width + '/' + capture.height }}>
            <TraceCanvas capture={capture} traces={frameTraces} selected={selected} draft={draft}
              contact={profileOpen && focus && focus.frame === frame ? focus : null} showMarks
              onStroke={point => setDraft(previous => [...previous, point])} onDone={addTrace} />
          </div>
          <div className="preview-foot">
            <span>指针沿一段可辨轮廓拖描，松开即记入 {wire} 丝；看不清的段不要补。</span>
            <span>本照 {frameTraces.length} 段 · 全组 {traces.length} 段</span>
          </div>
        </section>
        <FrameStrip set={set} traces={traces} current={frame} choose={setFrame} />
        {profileOpen && focus && <ProfilePane contact={focus} profile={profile} traces={traces}
          onBack={() => setProfileOpen(false)} onDownload={download} pick={pickContact} />}
      </div>
      <aside className="controls" aria-label="量测与对应">
        <section className="panel control">
          <div className="panel-heading"><h2>阵列与刻痕</h2><span className="format">录入实际间距</span></div>
          <label className="field"><span>相邻相机间距 (mm)<output>{settings.baselineMm}</output></span>
            <input type="range" min="0.4" max="120" step="0.2" value={settings.baselineMm}
              onChange={event => setSettings({ ...settings, baselineMm: event.currentTarget.valueAsNumber })} /></label>
          <label className="field"><span>刻痕整段间距 (px)<output>{settings.scorePx}</output></span>
            <input type="range" min="3" max="30" step="0.5" value={settings.scorePx}
              onChange={event => setSettings({ ...settings, scorePx: event.currentTarget.valueAsNumber })} /></label>
          <label className="field"><span>相接判定 (mm)<output>{settings.touchMm}</output></span>
            <input type="range" min="0.2" max="20" step="0.2" value={settings.touchMm}
              onChange={event => setSettings({ ...settings, touchMm: event.currentTarget.valueAsNumber })} /></label>
          <div className="parallax">
            <label><span>A 视差 px/格</span><input type="number" step="0.1" value={parallax.A ?? ''}
              onChange={event => setParallax({ ...parallax, A: event.currentTarget.value === '' ? null : event.currentTarget.valueAsNumber })} /></label>
            <label><span>B 视差 px/格</span><input type="number" step="0.1" value={parallax.B ?? ''}
              onChange={event => setParallax({ ...parallax, B: event.currentTarget.value === '' ? null : event.currentTarget.valueAsNumber })} /></label>
          </div>
          <div className="trace-actions">
            <button type="button" onClick={loadSample}>示例描记</button>
            <button type="button" onClick={clear}>清空描记</button>
            <button type="button" onClick={download}>下载解释</button>
          </div>
        </section>
        <WirePanel plan={plan} chosen={chosen} choose={setChosen} />
        <HopPanel demo={hopDemo} />
      </aside>
    </div>
  </main>
}
