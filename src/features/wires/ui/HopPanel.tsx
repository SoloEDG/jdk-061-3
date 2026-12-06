import type { HopDemo, HopView } from '../lib/hopSample'

const tone = { A: '#8fb7ff' } as const

const pathOf = (points: readonly { x: number; y: number }[]) =>
  points.map((point, index) => `${index ? 'L' : 'M'}${point.x},${point.y}`).join(' ')

function View({ demo, view }: { demo: HopDemo; view: HopView }) {
  const nearest = view.step === 0 ? demo.front : demo.side
  const other = view.step === 0 ? demo.views[0].other : demo.views[1].other
  const broke = view.breakEnd
  return <div>
    <span className="mini-label">{view.step === 0 ? '正照 · 相机 0' : '侧照 · 相机 +1'}</span>
    <svg viewBox="0 0 220 130" role="img" aria-label={view.step === 0 ? '正面相交样片' : '侧面深度反序样片'}>
      <rect x="0" y="0" width="220" height="130" fill="#211d2c" />
      <path d={pathOf(view.other)} stroke="#ffc48a" strokeWidth="3" fill="none" />
      <path d={pathOf(view.continuation)} stroke={tone.A} strokeWidth="3" fill="none" strokeDasharray="5 3" />
      <path d={pathOf([{ x: broke.x - 46, y: broke.y - 1 }, broke])} stroke={tone.A} strokeWidth="3" fill="none" />
      <rect x={broke.x + 6} y={broke.y - 12} width="34" height="30" rx="9" fill="#3a2c3c" stroke="#5a4a5e" />
      <circle cx={nearest.at.x} cy={nearest.at.y} r="4" fill={nearest.wire === 'B' ? '#ffc48a' : tone.A} stroke="#fff" strokeWidth="1" />
      <circle cx={broke.x} cy={broke.y} r="3" fill={tone.A} />
    </svg>
    <small>断口端点最近：{nearest.wire === 'B' ? 'B 丝' : 'A 续段'} · {nearest.gap.toFixed(1)} px</small>
  </div>
}

export function HopPanel({ demo }: { demo: HopDemo }) {
  const intended = demo.views[0].continuation[0]
  const gapToOwn = Math.hypot(intended.x - demo.views[0].breakEnd.x, intended.y - demo.views[0].breakEnd.y)
  return <section className="panel hop-panel">
    <div className="panel-heading"><h2>单次跳配检验</h2><span className={demo.rejected ? 'badge no' : 'badge ok'}>{demo.rejected ? '判否' : '接受'}</span></div>
    <p className="reading-note">样片：正面照片里两根线在画面上相交，断口端点离另一根线更近；侧面照片隔一格看，深度顺序反过来 —— 只在正照做一次跳配就会接错。</p>
    <div className="minis">
      {demo.views.map(view => <View key={view.step} demo={demo} view={view} />)}
    </div>
    <ul className="hops">
      <li><span>正照最近端点</span><span>{demo.front.wire === 'B' ? 'B 丝（另一根）' : 'A 续段'} · {demo.front.gap.toFixed(1)} px</span><span className={demo.rejected ? 'reject' : 'accept'}>{demo.rejected ? '跳配错' : '对'}</span></li>
      <li><span>侧照最近端点</span><span>{demo.side.wire === 'B' ? 'B 丝（另一根）' : 'A 续段'} · {demo.side.gap.toFixed(1)} px</span><span className="accept">跳配对</span></li>
      <li><span>本丝续段真正距离</span><span>{gapToOwn.toFixed(1)} px（正照）</span><span className="reject">单次跳配不可信</span></li>
    </ul>
    <p className="reading-note">{demo.note}</p>
    <p className="reading-note">深度：A {demo.parallax.A} px/格，B {demo.parallax.B} px/格。B 贴着镜头，一步就走开；A 几乎不动，“最近”因此换人。</p>
  </section>
}
