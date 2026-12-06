import type { Contact, Profile, Trace } from '../model/types'
import { photoTag } from '../lib/report'

const tone: Record<string, string> = { b: '#b8b0d8', gap: '#241f2d' }

/** Side-on strip across the two wires at their closest approach, one sample per step. */
function Strip({ strip, side }: { strip: Profile['here']; side: string }) {
  return <div className="strip">
    <span className="strip-side">{side}</span>
    <div className="strip-samples">
      {strip.map(sample => <i key={sample.t} style={{ background: tone[sample.wire], opacity: sample.wire === 'gap' ? 0.35 : 1 }}
        title={`${sample.wire === 'gap' ? '无丝' : '有丝'} · ${sample.at.x.toFixed(1)}, ${sample.at.y.toFixed(1)}`} />)}
    </div>
  </div>
}

export function ProfilePane({ contact, profile, traces, onBack, onDownload, pick }: {
  contact: Contact
  profile: Profile | null
  traces: readonly Trace[]
  onBack: () => void
  onDownload: () => void
  pick: (id: string) => void
}) {
  const label = (id: string) => traces.find(trace => trace.id === id)?.label ?? id
  return <section className="panel profile">
    <div className="panel-heading"><h2>立体剖面</h2>
      <div className="profile-actions">
        <button type="button" onClick={onBack}>回到原照</button>
        <button type="button" onClick={onDownload}>下载解释</button>
      </div>
    </div>
    <p className="profile-note">{label(contact.a)} / {label(contact.b)} 在 {photoTag(contact.frame)} 的最近点连线，按各自视差移到侧片再取样；两侧无丝段的宽度就是间隔的立体证据。</p>
    {profile ? <div className="strips">
      <Strip strip={profile.here} side={photoTag(profile.frame)} />
      <Strip strip={profile.there} side={photoTag(profile.partner)} />
      <div className="strip-scale"><span>0</span><span>最近间隔</span><span>1</span></div>
      <div className="profile-stats">
        <div><span>本照无丝段</span><strong>{(profile.gapHere * 100).toFixed(0)}%</strong></div>
        <div><span>侧照无丝段</span><strong>{(profile.gapThere * 100).toFixed(0)}%</strong></div>
        <div><span>剖面两端有丝</span><strong>{profile.startSide ? '是' : '否'} / {profile.endSide ? '是' : '否'}</strong></div>
      </div>
    </div> : <p className="profile-note">这张照片没有相邻的侧照可用作剖面。</p>}
    <div className="pick-list">
      <span>跳回描记所在的照片：</span>
      <button type="button" onClick={() => pick(contact.a)}>{contact.a} 所在照</button>
      <button type="button" onClick={() => pick(contact.b)}>{contact.b} 所在照</button>
    </div>
  </section>
}
