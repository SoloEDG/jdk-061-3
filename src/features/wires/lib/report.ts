import type { Contact, Plan, Reading } from '../model/types'

/** Photos in reading order, for labelling a report. */
export function photoTag(index: number) {
  return `照片 ${String(index + 1).padStart(2, '0')}`
}

export function gapText(contact: Contact) {
  if (!contact.mm) return `${contact.gapPx.toFixed(2)} px`
  return `${contact.mm.min.toFixed(1)}–${contact.mm.max.toFixed(1)} mm`
}

export function verdictText(reading: Reading) {
  return reading.status === 'clean' ? '相容' : reading.status === 'borderline' ? '软带内（保留）' : '排除'
}

/** Everything needed to reproduce the verdict, as a downloadable text file. */
export function planText(plan: Plan, name: string) {
  const lines: string[] = []
  lines.push(`光场暗房 · 弯丝间隔量测 · ${name}`)
  lines.push(`阵列间距 ${plan.settings.baselineMm} mm · 刻痕间距 ${plan.settings.scorePx} px · 相接阈值 ${plan.settings.touchMm} mm`)
  lines.push('')
  lines.push('描记（每段短轮廓，坐标为该照片像素）')
  for (const trace of plan.traces) {
    lines.push(`  ${trace.id} · ${photoTag(trace.frame)} · ${trace.points.length} 点 · 首点 ${trace.points[0].x.toFixed(1)},${trace.points[0].y.toFixed(1)} 末点 ${trace.points[trace.points.length - 1].x.toFixed(1)},${trace.points[trace.points.length - 1].y.toFixed(1)}`)
  }
  lines.push('')
  for (const reading of plan.readings) {
    lines.push(`【${reading.label}】${verdictText(reading)} · ${reading.note}`)
    for (const wire of reading.order) lines.push(`  ${wire.wire} 丝顺序：${wire.stretches.join(' → ')}`)
    for (const step of reading.steps) {
      lines.push(`  断口 ${step.from} → ${step.to}：${step.gapPx.toFixed(2)} px，藏 ${step.repeats} 个刻痕，偏差 ${step.residualPx.toFixed(2)} px`)
    }
    if (reading.minimum) {
      const c = reading.minimum
      lines.push(`  最近间隔 ${gapText(c)}（${c.a} / ${c.b}，${photoTag(c.frame)}）`)
      lines.push(`    真实线段 A：(${c.segA[0].x.toFixed(1)},${c.segA[0].y.toFixed(1)})–(${c.segA[1].x.toFixed(1)},${c.segA[1].y.toFixed(1)})`)
      lines.push(`    真实线段 B：(${c.segB[0].x.toFixed(1)},${c.segB[0].y.toFixed(1)})–(${c.segB[1].x.toFixed(1)},${c.segB[1].y.toFixed(1)})`)
    }
    lines.push('')
  }
  lines.push('敏感度：换掉这一处描记会改变相接结论')
  for (const edit of plan.sensitivity) {
    lines.push(`  ${edit.edit}（${edit.contact}）${edit.flips ? '→ 会翻转' : '→ 不翻转'}，${edit.beforePx.toFixed(2)} → ${edit.afterPx.toFixed(2)} px`)
  }
  lines.push('')
  lines.push('单次跳配检验')
  for (const hop of plan.hopTests) {
    lines.push(`  ${hop.label}：期望 ${hop.expected}，最近端点却是 ${hop.naive}（${hop.naiveGapPx.toFixed(1)} px）；正看 ${hop.frontOrder ?? '—'} 在前，侧看 ${hop.sideOrder ?? '—'} 在前 → ${hop.rejected ? '拒绝' : '接受'}`)
  }
  lines.push('')
  for (const notice of plan.notices) lines.push(`  · ${notice}`)
  return lines.join('\n')
}
