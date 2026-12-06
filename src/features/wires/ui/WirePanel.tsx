import type { Plan, Reading, ReadingKey } from '../model/types'
import { gapText, photoTag } from '../lib/report'

const statusText = { clean: '相容', borderline: '软带 · 保留', excluded: '排除' } as const

function ReadingBlock({ reading, chosen }: { reading: Reading; chosen: boolean }) {
  const minimum = reading.minimum
  return <section className={chosen ? 'reading chosen' : 'reading'}>
    <header>
      <h3>{reading.label}</h3>
      <span className={reading.status === 'excluded' ? 'badge no' : reading.status === 'clean' ? 'badge ok' : 'badge soft'}>{statusText[reading.status]}</span>
    </header>
    <p className="reading-note">{reading.note}</p>
    <ol className="order">
      {reading.order.map(line => <li key={line.wire}><span>{line.wire} 丝</span>{line.stretches.join(' → ')}</li>)}
    </ol>
    {reading.steps.length > 0 && <table className="steps">
      <thead><tr><th>断口</th><th>间距 px</th><th>刻痕</th><th>整格偏差</th></tr></thead>
      <tbody>{reading.steps.map(step => <tr key={`${step.from}-${step.to}`} className={step.residualPx > 1.5 ? 'off' : ''}>
        <td>{step.from} → {step.to}</td>
        <td>{step.gapPx.toFixed(2)}</td>
        <td>{step.repeats}{step.bridged ? ' · 隔照' : ''}</td>
        <td>{step.residualPx.toFixed(2)} px</td>
      </tr>)}</tbody>
    </table>}
    {minimum && <div className="closest">
      <div><span>最近间隔</span><strong>{gapText(minimum)}</strong></div>
      <div><span>所在</span><strong>{photoTag(minimum.frame)}</strong></div>
      <div><span>两段</span><strong>{minimum.a} / {minimum.b}</strong></div>
      <div><span>谁在前</span><strong>{minimum.inFront ? `${minimum.inFront} 丝` : '同照交叉，未定'}</strong></div>
      <div className="segments">
        <span>{minimum.a}：({minimum.segA[0].x.toFixed(1)}, {minimum.segA[0].y.toFixed(1)}) – ({minimum.segA[1].x.toFixed(1)}, {minimum.segA[1].y.toFixed(1)})</span>
        <span>{minimum.b}：({minimum.segB[0].x.toFixed(1)}, {minimum.segB[0].y.toFixed(1)}) – ({minimum.segB[1].x.toFixed(1)}, {minimum.segB[1].y.toFixed(1)})</span>
      </div>
    </div>}
    {!minimum && <p className="reading-note">没有同照交叉的段对，暂不能给最近间隔。</p>}
  </section>
}

export function WirePanel({ plan, chosen, choose }: {
  plan: Plan
  chosen: ReadingKey | 'both'
  choose: (key: ReadingKey | 'both') => void
}) {
  const minimum = plan.minimum
  const survivors = plan.readings.filter(reading => reading.status !== 'excluded').length
  return <section className="panel wires">
    <div className="panel-heading"><h2>弯丝间隔</h2><span className="format">{plan.contradictory ? '需复核' : plan.ambiguous ? '两读共存' : '单一读法'}</span></div>
    <div className="tabs" role="tablist" aria-label="整段对应">
      <button type="button" role="tab" aria-selected={chosen === 'both'} onClick={() => choose('both')}>两组都看</button>
      <button type="button" role="tab" aria-selected={chosen === 'marks-aligned'} onClick={() => choose('marks-aligned')}>对应一</button>
      <button type="button" role="tab" aria-selected={chosen === 'marks-half'} onClick={() => choose('marks-half')}>对应二</button>
    </div>
    {minimum && <div className="headline">
      <span>最近间隔 · 物理长度范围</span>
      <output>{gapText(minimum)}</output>
      <p>{plan.contradictory
        ? '两种对应都被排除，先复核描记与刻痕间距。'
        : survivors === 2
          ? '两种整段对应都未被排除，结论按两者共同保留。'
          : '两种刻痕对应里只有一种未被排除。'}</p>
    </div>}
    {(chosen === 'both' ? plan.readings : plan.readings.filter(reading => reading.key === chosen)).map(reading =>
      <ReadingBlock key={reading.key} reading={reading} chosen={chosen === reading.key} />)}
    <div className="subhead"><h3>换哪处描记会改判</h3><span>接触点 ±1.5 px 重跑</span></div>
    {plan.sensitivity.length === 0 && <p className="reading-note">没有同照接触可供测试。</p>}
    <ul className="edits">

      {plan.sensitivity.map(edit => <li key={edit.edit}>
        <span className={edit.flips ? 'edit flips' : 'edit'}>{edit.edit}</span>
        <span>{edit.beforePx.toFixed(2)} → {edit.afterPx.toFixed(2)} px</span>
        <strong className={edit.flips ? 'flips' : ''}>{edit.flips ? '改判' : '不变'}</strong>
      </li>)}
    </ul>
    <div className="subhead"><h3>单次跳配检验</h3><span>正面相交 · 侧面反序</span></div>
    <ul className="hops">
      {plan.hopTests.length === 0 && <li><span>当前描记没有隔照的同丝断口，暂无单次跳配可检。</span></li>}
      {plan.hopTests.map(hop => <li key={hop.label + hop.naive}>
        <span>{hop.label} · 应接 {hop.expected}</span>
        <span>最近端点 {hop.naive}（{hop.naiveGapPx.toFixed(1)} px）</span>
        <span className={hop.rejected ? 'reject' : 'accept'}>{hop.rejected ? '拒绝跳配' : '接受跳配'}</span>
        <small>正看 {hop.frontOrder ?? '—'} 在前 · 侧看 {hop.sideOrder ?? '—'} 在前 · {hop.note}</small>
      </li>)}
    </ul>
    <div className="subhead"><h3>说明</h3></div>
    <ul className="notices">{plan.notices.map(notice => <li key={notice}>{notice}</li>)}</ul>
  </section>
}
