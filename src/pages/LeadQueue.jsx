import { useState, useMemo } from 'react'
import { Card, Badge, fmtDate } from '../components/UI'
import { db } from '../lib/supabase'

// ── SMART LEAD QUEUE ──
// Admin view of all MEI leads, scored + prioritized so the best ones
// surface first. "Assign next" hands the top unassigned lead to a worker.
// Reads/writes the shared `leads` table (same one MEI Leads app uses).

function scoreLead(l) {
  let s = 0
  const notes = (l.notes || '').toLowerCase()
  // Warm web leads first — they asked to be contacted
  if (notes.includes('website warm') || l.source === 'website') s += 40
  // Never called yet = freshest
  if (!l.call_count || l.call_count === 0) s += 25
  else if (l.call_count === 1) s += 12
  // Status signals
  if (l.status === 'new') s += 20
  if (l.status === 'call_again') s += 15
  if (l.status === 'interested') s += 30
  if (l.status === 'do_not_call') s -= 100
  // Has a phone we can actually dial
  if (l.phone && l.phone !== 'FIND ON FB/IG') s += 10
  return s
}

export default function LeadQueue({ meiLeads = [], workers = [], employees = [] }) {
  const [assignTo, setAssignTo] = useState('')
  const [busy, setBusy] = useState(false)
  const [flash, setFlash] = useState('')

  const activeWorkers = useMemo(() => {
    // workers from lead_workers table; fall back to employee setters
    if (workers && workers.length) return workers.filter(w => (w.status||'active') === 'active')
    return employees.filter(e => e.job_title && /setter|appointment/i.test(e.job_title))
      .map(e => ({ id:e.id, name:`${e.first} ${e.last}`, username:e.email }))
  }, [workers, employees])

  const scored = useMemo(() => {
    return meiLeads
      .map(l => ({ ...l, _score: scoreLead(l) }))
      .filter(l => l.status !== 'do_not_call')
      .sort((a,b) => b._score - a._score)
  }, [meiLeads])

  const unassigned = scored.filter(l => !l.assigned_to)
  const stats = {
    total: meiLeads.length,
    unassigned: unassigned.length,
    warm: meiLeads.filter(l => (l.notes||'').toLowerCase().includes('website warm')).length,
    uncalled: meiLeads.filter(l => !l.call_count).length,
  }

  const assignNext = async () => {
    if (!assignTo) { setFlash('Pick a worker first.'); return }
    const next = unassigned[0]
    if (!next) { setFlash('No unassigned leads in the queue.'); return }
    setBusy(true)
    const ok = await db.update('leads', next.id, { assigned_to: assignTo, status: next.status==='new'?'assigned':next.status })
    setBusy(false)
    setFlash(ok ? `Assigned ${next.first_name||'lead'} ${next.last_name||''} to ${activeWorkers.find(w=>String(w.id)===String(assignTo))?.name||'worker'}.` : 'Assign failed — try again.')
  }

  const tierBadge = (score) => {
    if (score >= 60) return <Badge color="green">Hot</Badge>
    if (score >= 35) return <Badge color="blue">Warm</Badge>
    if (score >= 15) return <Badge color="amber">Cool</Badge>
    return <Badge color="gray">Cold</Badge>
  }

  return (
    <div className="fade-in">
      <div style={{ marginBottom:14 }}>
        <h1 style={{ fontFamily:'var(--display, serif)', fontSize:24, fontWeight:700, color:'var(--navy,#0B1826)', margin:0 }}>Lead Queue</h1>
        <p style={{ color:'var(--text2,#5A6B7A)', fontSize:14, margin:'2px 0 0' }}>Best leads surface first. Assign the top lead to a worker with one click.</p>
      </div>

      {/* Stats */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))', gap:12, marginBottom:16 }}>
        {[['Total leads',stats.total,'ti-database'],['Unassigned',stats.unassigned,'ti-inbox'],['Warm (web)',stats.warm,'ti-flame'],['Never called',stats.uncalled,'ti-phone-off']].map(([label,val,icon])=>(
          <Card key={label} style={{ padding:'14px 16px' }}>
            <div style={{ display:'flex', alignItems:'center', gap:8 }}>
              <i className={`ti ${icon}`} style={{ fontSize:18, color:'var(--gold,#C9A84C)' }}/>
              <div>
                <div style={{ fontSize:22, fontWeight:800, color:'var(--navy,#0B1826)', lineHeight:1 }}>{val}</div>
                <div style={{ fontSize:11, color:'var(--text3,#7A8AA0)', textTransform:'uppercase', letterSpacing:'.04em', marginTop:3 }}>{label}</div>
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Assign next bar */}
      <Card style={{ marginBottom:16, background:'var(--navy,#0B1826)' }}>
        <div style={{ display:'flex', alignItems:'center', gap:12, flexWrap:'wrap' }}>
          <div style={{ color:'#fff', fontWeight:600, fontSize:14, flex:1, minWidth:180 }}>
            <i className="ti ti-bolt" style={{ color:'var(--gold,#C9A84C)' }}/> Assign the next best lead to:
          </div>
          <select value={assignTo} onChange={e=>setAssignTo(e.target.value)}
            style={{ padding:'10px 12px', borderRadius:9, border:'none', fontSize:14, minWidth:180 }}>
            <option value="">Choose worker…</option>
            {activeWorkers.map(w => <option key={w.id} value={w.id}>{w.name||w.username}</option>)}
          </select>
          <button onClick={assignNext} disabled={busy}
            style={{ padding:'10px 18px', borderRadius:9, border:'none', background:'var(--gold,#C9A84C)', color:'var(--navy,#0B1826)', fontWeight:800, fontSize:14, cursor:'pointer' }}>
            {busy ? 'Assigning…' : 'Assign next →'}
          </button>
        </div>
        {flash && <div style={{ color:'#fff', fontSize:13, marginTop:10, opacity:.9 }}>{flash}</div>}
      </Card>

      {/* Queue table */}
      {scored.length === 0 ? (
        <Card><div style={{ textAlign:'center', padding:'40px', color:'var(--text3,#7A8AA0)' }}>
          <i className="ti ti-inbox" style={{ fontSize:32, display:'block', marginBottom:10, opacity:.5 }}/>
          No leads yet. They'll appear here as they come in from MEI Leads and the website.
        </div></Card>
      ) : (
        <Card style={{ padding:0, overflow:'hidden' }}>
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13.5 }}>
              <thead><tr style={{ background:'var(--surface,#f4f6f8)', textAlign:'left' }}>
                <th style={{ padding:'11px 14px' }}>Priority</th>
                <th style={{ padding:'11px 14px' }}>Lead</th>
                <th style={{ padding:'11px 14px' }}>Status</th>
                <th style={{ padding:'11px 14px' }}>Calls</th>
                <th style={{ padding:'11px 14px' }}>Assigned</th>
                <th style={{ padding:'11px 14px' }}>Added</th>
              </tr></thead>
              <tbody>
                {scored.slice(0, 100).map((l,i) => (
                  <tr key={l.id} style={{ borderTop:'1px solid var(--border,#f0f0f0)', background: !l.assigned_to && i<3 ? 'rgba(201,168,76,.06)' : '#fff' }}>
                    <td style={{ padding:'11px 14px' }}>{tierBadge(l._score)}</td>
                    <td style={{ padding:'11px 14px' }}>
                      <div style={{ fontWeight:600, color:'var(--navy,#0B1826)' }}>{l.first_name||''} {l.last_name||''}</div>
                      <div style={{ fontSize:12, color:'var(--text3,#7A8AA0)' }}>{l.phone||'—'}{l.city?` · ${l.city}`:''}</div>
                    </td>
                    <td style={{ padding:'11px 14px' }}><span style={{ fontSize:12, color:'var(--text2,#5A6B7A)', textTransform:'capitalize' }}>{(l.status||'new').replace(/_/g,' ')}</span></td>
                    <td style={{ padding:'11px 14px' }}>{l.call_count||0}</td>
                    <td style={{ padding:'11px 14px' }}>{l.assigned_to ? (activeWorkers.find(w=>String(w.id)===String(l.assigned_to))?.name || 'Assigned') : <span style={{ color:'var(--text3,#7A8AA0)' }}>—</span>}</td>
                    <td style={{ padding:'11px 14px', color:'var(--text3,#7A8AA0)', fontSize:12 }}>{l.created_at?fmtDate(l.created_at.slice(0,10)):'—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {scored.length > 100 && <div style={{ padding:'12px', textAlign:'center', fontSize:12, color:'var(--text3,#7A8AA0)' }}>Showing top 100 of {scored.length} leads by priority.</div>}
        </Card>
      )}
    </div>
  )
}
