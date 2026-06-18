import { useState } from 'react'
import { Card, Badge, Avatar, C, BG, fmtDate, todayStr } from '../components/UI'
import { WORKER_STATUSES, STATUS_COLORS_WK } from '../data/initial'

const STATUS_ICONS = {
  'Available to Call':'ti-phone-check',
  'On Call':'ti-phone-calling',
  'Lunch':'ti-coffee',
  'Break':'ti-player-pause',
  'Meeting':'ti-users',
  'Training':'ti-school',
  'System Problem':'ti-device-laptop-off',
  'Power Outage':'ti-bolt-off',
  'No Internet Connection':'ti-wifi-off',
  'Sick':'ti-heart-broken',
  'Vacation':'ti-beach',
  'Offline':'ti-moon',
}

function timeSince(ts) {
  if (!ts) return '—'
  const diff = Math.floor((Date.now() - new Date(ts)) / 1000)
  if (diff < 60) return `${diff}s ago`
  if (diff < 3600) return `${Math.floor(diff/60)}m ago`
  return `${Math.floor(diff/3600)}h ${Math.floor((diff%3600)/60)}m ago`
}

function durationSince(ts) {
  if (!ts) return '—'
  const diff = Math.floor((Date.now() - new Date(ts)) / 1000)
  if (diff < 60) return `${diff}s`
  if (diff < 3600) return `${Math.floor(diff/60)}m`
  return `${Math.floor(diff/3600)}h ${Math.floor((diff%3600)/60)}m`
}

export default function WorkerStatusBoard({ workerStatuses, statusHistory, employees, workerAccounts }) {
  const [filter, setFilter] = useState('all')
  const [selectedWorker, setSelectedWorker] = useState(null)

  // Merge worker accounts with their status
  const workers = (workerAccounts || []).filter(a => a.role === 'worker' && a.status === 'active').map(acc => {
    const emp = employees.find(e => e.first && acc.username.toLowerCase().startsWith(e.first.toLowerCase()))
    const status = (workerStatuses || []).find(s => s.worker_id === acc.id)
    return { acc, emp, status }
  })

  const filtered = workers.filter(w => {
    if (filter === 'all') return true
    if (filter === 'available') return w.status?.current_status === 'Available to Call'
    if (filter === 'oncall')    return w.status?.current_status === 'On Call'
    if (filter === 'break')     return ['Lunch','Break'].includes(w.status?.current_status)
    if (filter === 'problem')   return ['System Problem','Power Outage','No Internet Connection'].includes(w.status?.current_status)
    if (filter === 'offline')   return !w.status || w.status?.current_status === 'Offline'
    return true
  })

  const counts = {
    available: workers.filter(w=>w.status?.current_status==='Available to Call').length,
    oncall:    workers.filter(w=>w.status?.current_status==='On Call').length,
    break:     workers.filter(w=>['Lunch','Break'].includes(w.status?.current_status)).length,
    problem:   workers.filter(w=>['System Problem','Power Outage','No Internet Connection'].includes(w.status?.current_status)).length,
    offline:   workers.filter(w=>!w.status||w.status?.current_status==='Offline').length,
  }

  const todayHistory = (selectedWorker ? statusHistory.filter(h => h.worker_id === selectedWorker && h.changed_at?.startsWith(todayStr())) : [])
    .sort((a,b) => b.changed_at > a.changed_at ? 1 : -1)

  return (
    <div className="fade-in">
      {/* Summary bar */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(110px,1fr))', gap:10, marginBottom:16 }}>
        {[
          { label:'Available', count:counts.available, color:C.green, bg:BG.green, icon:'ti-phone-check', f:'available' },
          { label:'On Call',   count:counts.oncall,    color:C.blue,  bg:BG.blue,  icon:'ti-phone-calling', f:'oncall' },
          { label:'On Break',  count:counts.break,     color:C.amber, bg:BG.amber, icon:'ti-coffee', f:'break' },
          { label:'Problem',   count:counts.problem,   color:C.red,   bg:BG.red,   icon:'ti-alert-triangle', f:'problem' },
          { label:'Offline',   count:counts.offline,   color:'var(--text3)', bg:'var(--bg)', icon:'ti-moon', f:'offline' },
        ].map(s => (
          <div key={s.f} onClick={() => setFilter(filter===s.f?'all':s.f)} style={{ padding:'12px', textAlign:'center', background:filter===s.f?s.bg:'var(--surface)', border:`1px solid ${filter===s.f?s.color:'var(--border)'}`, borderRadius:10, cursor:'pointer', transition:'all .15s' }}>
            <i className={`ti ${s.icon}`} style={{ fontSize:22, color:s.color, display:'block', marginBottom:5 }} />
            <div style={{ fontSize:22, fontWeight:700, color:s.color }}>{s.count}</div>
            <div style={{ fontSize:11, color:'var(--text3)', marginTop:2 }}>{s.label}</div>
          </div>
        ))}
      </div>

      <div style={{ display:'grid', gridTemplateColumns: selectedWorker?'1fr 320px':'1fr', gap:14 }}>
        {/* Worker grid */}
        <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fill,minmax(260px,1fr))', gap:12, alignContent:'start' }}>
          {filtered.length === 0 ? (
            <div style={{ gridColumn:'1/-1', textAlign:'center', padding:'3rem', color:'var(--text2)', fontSize:13 }}>
              <i className="ti ti-users" style={{ fontSize:36, display:'block', marginBottom:10, color:'var(--text3)' }} />
              No workers match this filter.
            </div>
          ) : filtered.map(({ acc, emp, status }) => {
            const cs = status?.current_status || 'Offline'
            const col = STATUS_COLORS_WK[cs] || 'gray'
            const realColor = col === 'gray' ? 'var(--text3)' : C[col] || C.blue
            const realBg    = col === 'gray' ? 'var(--bg)'   : BG[col] || BG.blue
            const isSelected = selectedWorker === acc.id
            return (
              <Card key={acc.id} onClick={() => setSelectedWorker(isSelected ? null : acc.id)} style={{ cursor:'pointer', border:`2px solid ${isSelected?realColor:'var(--border)'}`, transition:'all .15s' }}>
                <div style={{ display:'flex', alignItems:'center', gap:12, marginBottom:10 }}>
                  {emp ? <Avatar e={emp} size={38} /> : (
                    <div style={{ width:38, height:38, borderRadius:'50%', background:'var(--bg)', display:'flex', alignItems:'center', justifyContent:'center', fontWeight:700, fontSize:14, color:'var(--text2)' }}>
                      {acc.username[0].toUpperCase()}
                    </div>
                  )}
                  <div>
                    <div style={{ fontSize:13, fontWeight:700 }}>{emp ? `${emp.first} ${emp.last}` : acc.username}</div>
                    <div style={{ fontSize:11, color:'var(--text3)' }}>{emp?.employee_id || acc.id}</div>
                  </div>
                  {/* Live indicator */}
                  {cs === 'Available to Call' && (
                    <div style={{ marginLeft:'auto', width:10, height:10, borderRadius:'50%', background:C.green, boxShadow:`0 0 0 3px ${BG.green}` }} />
                  )}
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:8, padding:'8px 10px', background:realBg, borderRadius:8, marginBottom:8 }}>
                  <i className={`ti ${STATUS_ICONS[cs] || 'ti-circle'}`} style={{ fontSize:18, color:realColor }} />
                  <div>
                    <div style={{ fontSize:12, fontWeight:700, color:realColor }}>{cs}</div>
                    {status?.note && <div style={{ fontSize:10, color:'var(--text2)', marginTop:1 }}>{status.note}</div>}
                  </div>
                </div>
                <div style={{ display:'flex', justifyContent:'space-between', fontSize:10, color:'var(--text3)' }}>
                  <span>In this status: <strong>{durationSince(status?.updated_at)}</strong></span>
                  <span>{timeSince(status?.updated_at)}</span>
                </div>
              </Card>
            )
          })}
        </div>

        {/* Status history panel */}
        {selectedWorker && (
          <div>
            <Card style={{ padding:'1rem' }}>
              <div style={{ fontWeight:700, fontSize:13, marginBottom:12, display:'flex', justifyContent:'space-between', alignItems:'center' }}>
                Today's history
                <button onClick={() => setSelectedWorker(null)} style={{ background:'transparent', border:'none', cursor:'pointer', color:'var(--text3)', padding:4 }}><i className="ti ti-x" /></button>
              </div>
              {todayHistory.length === 0 ? (
                <div style={{ fontSize:12, color:'var(--text3)', textAlign:'center', padding:'1rem' }}>No status changes today.</div>
              ) : (
                <div style={{ display:'flex', flexDirection:'column', gap:8 }}>
                  {todayHistory.map(h => {
                    const nc = STATUS_COLORS_WK[h.new_status] || 'gray'
                    const oc = STATUS_COLORS_WK[h.old_status] || 'gray'
                    return (
                      <div key={h.id} style={{ borderBottom:'1px solid var(--border)', paddingBottom:8 }}>
                        <div style={{ display:'flex', gap:6, alignItems:'center', marginBottom:3 }}>
                          <span style={{ fontSize:10, fontWeight:600, padding:'1px 6px', borderRadius:3, background:BG[oc]||BG.blue, color:C[oc]||C.blue }}>{h.old_status}</span>
                          <i className="ti ti-arrow-right" style={{ fontSize:10, color:'var(--text3)' }} />
                          <span style={{ fontSize:10, fontWeight:600, padding:'1px 6px', borderRadius:3, background:BG[nc]||BG.blue, color:C[nc]||C.blue }}>{h.new_status}</span>
                        </div>
                        <div style={{ fontSize:10, color:'var(--text3)' }}>{h.changed_at?.split('T')[1]?.slice(0,5)}{h.duration_s ? ` · was in prev for ${Math.floor(h.duration_s/60)}m` : ''}</div>
                        {h.note && <div style={{ fontSize:10, color:'var(--text2)', marginTop:2 }}>Note: {h.note}</div>}
                      </div>
                    )
                  })}
                </div>
              )}
            </Card>
          </div>
        )}
      </div>
    </div>
  )
}
