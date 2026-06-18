import { useMemo, useState } from 'react'
import { Card, Badge } from '../components/UI'

// ── SOURCE ROI DASHBOARD ──
// Tracks the funnel by lead source: Leads → Called → Appointments → Contracts → Commission.
// Pulls from MEI leads (source), shared appointments, and CRM contracts.
// Designed to degrade gracefully while data is still thin early on.

function sourceOf(lead) {
  const n = (lead.notes || '').toLowerCase()
  if (lead.source) {
    const s = lead.source.toLowerCase()
    if (s.includes('website') || s.includes('web')) return 'Website (warm)'
    if (s.includes('scrape') || s.includes('osm') || s.includes('serp')) return 'Scraped'
    if (s.includes('bought') || s.includes('purchas')) return 'Bought leads'
    if (s.includes('referr')) return 'Referral'
    return lead.source
  }
  if (n.includes('website warm')) return 'Website (warm)'
  if (n.includes('scrape')) return 'Scraped'
  if (n.includes('bought') || n.includes('purchased')) return 'Bought leads'
  if (n.includes('referral')) return 'Referral'
  return 'Manual / other'
}

const money = (n) => '$' + (Math.round(n)||0).toLocaleString()

export default function SourceROI({ meiLeads = [], appointments = [], contracts = [], employees = [] }) {
  const [period, setPeriod] = useState('all')

  const cutoff = useMemo(() => {
    const d = new Date()
    if (period === '7') d.setDate(d.getDate()-7)
    else if (period === '30') d.setDate(d.getDate()-30)
    else return null
    return d.toISOString().slice(0,10)
  }, [period])

  const within = (dateStr) => !cutoff || (dateStr && dateStr.slice(0,10) >= cutoff)

  // Build per-source funnel
  const rows = useMemo(() => {
    const map = {}
    const ensure = (k) => (map[k] = map[k] || { source:k, leads:0, called:0, appts:0, contracts:0, commission:0, value:0 })

    for (const l of meiLeads) {
      if (!within(l.created_at)) continue
      const r = ensure(sourceOf(l))
      r.leads++
      if (l.call_count > 0) r.called++
      if (l.status === 'appointment') r.appts++
    }

    // Appointments not always linked to a lead source — attribute by matching phone, else "Manual / other"
    const leadByPhone = {}
    for (const l of meiLeads) { const k=(l.phone||'').replace(/\D/g,'').slice(-10); if(k) leadByPhone[k]=l }
    for (const a of appointments) {
      if (a.status === 'Cancelled') continue
      if (!within(a.appointment_date || a.date || a.created_at)) continue
      const lead = leadByPhone[(a.phone||'').replace(/\D/g,'').slice(-10)]
      const k = lead ? sourceOf(lead) : 'Manual / other'
      // Only count here if we didn't already count via lead.status==='appointment'
      if (!lead) ensure(k).appts++
    }

    // Contracts → commission. Contracts may carry a source field; else attribute to "Manual / other"
    for (const c of contracts) {
      if (c.status === 'Cancelled') continue
      if (!within(c.created_at)) continue
      const k = c.source ? sourceOf(c) : 'Manual / other'
      const r = ensure(k)
      r.contracts++
      r.commission += (c.commission || 0)
      r.value += (c.contract_value || 0)
    }

    return Object.values(map).sort((a,b)=> b.commission - a.commission || b.leads - a.leads)
  }, [meiLeads, appointments, contracts, period])

  const totals = rows.reduce((t,r)=>({
    leads:t.leads+r.leads, called:t.called+r.called, appts:t.appts+r.appts,
    contracts:t.contracts+r.contracts, commission:t.commission+r.commission, value:t.value+r.value
  }), {leads:0,called:0,appts:0,contracts:0,commission:0,value:0})

  const pct = (a,b) => b>0 ? Math.round(a/b*100) : 0
  const maxComm = Math.max(1, ...rows.map(r=>r.commission))

  return (
    <div className="fade-in">
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12, marginBottom:14 }}>
        <div>
          <h1 style={{ fontFamily:'var(--display, serif)', fontSize:24, fontWeight:700, color:'var(--navy,#0B1826)', margin:0 }}>Source ROI Dashboard</h1>
          <p style={{ color:'var(--text2,#5A6B7A)', fontSize:14, margin:'2px 0 0' }}>Which lead sources actually turn into commission.</p>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          {[['all','All time'],['30','Last 30d'],['7','Last 7d']].map(([k,label])=>(
            <button key={k} onClick={()=>setPeriod(k)}
              style={{ fontSize:13, fontWeight:600, padding:'8px 14px', borderRadius:9, cursor:'pointer',
                border:`1px solid ${period===k?'var(--gold,#C9A84C)':'var(--border2,#e5e7eb)'}`,
                background: period===k?'var(--navy,#0B1826)':'#fff', color: period===k?'var(--gold,#C9A84C)':'var(--text2,#5A6B7A)' }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {/* Top-line funnel */}
      <div style={{ display:'grid', gridTemplateColumns:'repeat(auto-fit,minmax(120px,1fr))', gap:12, marginBottom:16 }}>
        {[
          ['Leads', totals.leads, 'ti-users', null],
          ['Called', totals.called, 'ti-phone', pct(totals.called,totals.leads)+'% of leads'],
          ['Appointments', totals.appts, 'ti-calendar-check', pct(totals.appts,totals.called)+'% of called'],
          ['Contracts', totals.contracts, 'ti-file-check', pct(totals.contracts,totals.appts)+'% of appts'],
          ['Commission', money(totals.commission), 'ti-cash', null],
        ].map(([label,val,icon,sub])=>(
          <Card key={label} style={{ padding:'14px 16px' }}>
            <i className={`ti ${icon}`} style={{ fontSize:17, color:'var(--gold,#C9A84C)' }}/>
            <div style={{ fontSize:21, fontWeight:800, color:'var(--navy,#0B1826)', lineHeight:1.1, marginTop:6 }}>{val}</div>
            <div style={{ fontSize:11, color:'var(--text3,#7A8AA0)', textTransform:'uppercase', letterSpacing:'.04em', marginTop:3 }}>{label}</div>
            {sub && <div style={{ fontSize:11, color:'var(--text2,#5A6B7A)', marginTop:2 }}>{sub}</div>}
          </Card>
        ))}
      </div>

      {/* Per-source breakdown */}
      {rows.length === 0 ? (
        <Card><div style={{ textAlign:'center', padding:'40px', color:'var(--text3,#7A8AA0)' }}>
          <i className="ti ti-chart-pie" style={{ fontSize:32, display:'block', marginBottom:10, opacity:.5 }}/>
          No data for this period yet. As leads, appointments and contracts come in, the ROI by source appears here.
        </div></Card>
      ) : (
        <Card style={{ padding:0, overflow:'hidden' }}>
          <div style={{ overflowX:'auto' }}>
            <table style={{ width:'100%', borderCollapse:'collapse', fontSize:13.5 }}>
              <thead><tr style={{ background:'var(--surface,#f4f6f8)', textAlign:'left' }}>
                <th style={{ padding:'11px 14px' }}>Source</th>
                <th style={{ padding:'11px 14px' }}>Leads</th>
                <th style={{ padding:'11px 14px' }}>Appts</th>
                <th style={{ padding:'11px 14px' }}>Contracts</th>
                <th style={{ padding:'11px 14px' }}>Lead→Contract</th>
                <th style={{ padding:'11px 14px' }}>Commission</th>
                <th style={{ padding:'11px 14px', minWidth:120 }}></th>
              </tr></thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.source} style={{ borderTop:'1px solid var(--border,#f0f0f0)' }}>
                    <td style={{ padding:'11px 14px', fontWeight:600, color:'var(--navy,#0B1826)' }}>{r.source}</td>
                    <td style={{ padding:'11px 14px' }}>{r.leads}</td>
                    <td style={{ padding:'11px 14px' }}>{r.appts}</td>
                    <td style={{ padding:'11px 14px' }}>{r.contracts}</td>
                    <td style={{ padding:'11px 14px' }}>
                      <span style={{ fontWeight:700, color: pct(r.contracts,r.leads)>=10?'var(--green-d,#1E7F4F)':'var(--text2,#5A6B7A)' }}>{pct(r.contracts,r.leads)}%</span>
                    </td>
                    <td style={{ padding:'11px 14px', fontWeight:700, color:'var(--navy,#0B1826)' }}>{money(r.commission)}</td>
                    <td style={{ padding:'11px 14px' }}>
                      <div style={{ height:8, background:'var(--surface,#eef0f2)', borderRadius:4, overflow:'hidden' }}>
                        <div style={{ height:'100%', width:`${Math.round(r.commission/maxComm*100)}%`, background:'var(--gold,#C9A84C)', borderRadius:4 }}/>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ padding:'12px 14px', fontSize:12, color:'var(--text3,#7A8AA0)', borderTop:'1px solid var(--border,#f0f0f0)' }}>
            <i className="ti ti-info-circle"/> Tip: tag contracts with their lead source to make this even sharper. Until then, contracts without a source show under "Manual / other."
          </div>
        </Card>
      )}
    </div>
  )
}
