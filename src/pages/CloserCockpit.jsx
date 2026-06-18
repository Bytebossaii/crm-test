import { useState, useMemo } from 'react'
import { Card, Badge, Lbl, fmtDate, todayStr } from '../components/UI'

// ── CLOSER COCKPIT ──
// Daily briefing for the licensed closer (Emanuel / Adrian).
// Shows today's + upcoming appointments with everything needed to sell,
// so he never hunts for context. Pulls from the shared crm_appointments
// table (booked by setters in MEI Leads / CRM) + matches lead notes.

export default function CloserCockpit({ appointments = [], meiLeads = [], employees = [] }) {
  const [range, setRange] = useState('today')
  const [openId, setOpenId] = useState(null)

  const today = todayStr()
  const inRange = (d) => {
    if (!d) return false
    if (range === 'today') return d === today
    if (range === 'upcoming') return d >= today
    if (range === 'all') return true
    return false
  }

  // Match an appointment to its originating lead (by phone) for richer context
  const leadByPhone = useMemo(() => {
    const map = {}
    for (const l of meiLeads) {
      const key = (l.phone || '').replace(/\D/g, '').slice(-10)
      if (key) map[key] = l
    }
    return map
  }, [meiLeads])

  const appts = useMemo(() => {
    return appointments
      .filter(a => a.status !== 'Cancelled' && inRange(a.appointment_date || a.date))
      .sort((a, b) => {
        const da = `${a.appointment_date || a.date} ${a.start_time || a.time || ''}`
        const db_ = `${b.appointment_date || b.date} ${b.start_time || b.time || ''}`
        return da.localeCompare(db_)
      })
  }, [appointments, range])

  const todayCount = appointments.filter(a => (a.appointment_date || a.date) === today && a.status !== 'Cancelled').length
  const upcomingCount = appointments.filter(a => (a.appointment_date || a.date) > today && a.status !== 'Cancelled').length

  const phoneKey = (p) => (p || '').replace(/\D/g, '').slice(-10)

  return (
    <div className="fade-in">
      <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between', flexWrap:'wrap', gap:12, marginBottom:6 }}>
        <div>
          <h1 style={{ fontFamily:'var(--display, serif)', fontSize:24, fontWeight:700, color:'var(--navy,#0B1826)', margin:0 }}>Closer Cockpit</h1>
          <p style={{ color:'var(--text2,#5A6B7A)', fontSize:14, margin:'2px 0 0' }}>Everything you need to walk into each call ready to sell.</p>
        </div>
        <div style={{ display:'flex', gap:8 }}>
          {[['today',`Today (${todayCount})`],['upcoming',`Upcoming (${upcomingCount})`],['all','All']].map(([k,label])=>(
            <button key={k} onClick={()=>setRange(k)}
              style={{ fontSize:13, fontWeight:600, padding:'8px 14px', borderRadius:9, cursor:'pointer',
                border:`1px solid ${range===k?'var(--gold,#C9A84C)':'var(--border2,#e5e7eb)'}`,
                background: range===k?'var(--navy,#0B1826)':'#fff', color: range===k?'var(--gold,#C9A84C)':'var(--text2,#5A6B7A)' }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      {appts.length === 0 ? (
        <Card><div style={{ textAlign:'center', padding:'40px 20px', color:'var(--text3,#7A8AA0)' }}>
          <i className="ti ti-calendar-off" style={{ fontSize:32, display:'block', marginBottom:10, opacity:.5 }}/>
          No appointments {range==='today'?'today':range==='upcoming'?'coming up':'on record'}.
        </div></Card>
      ) : (
        <div style={{ display:'grid', gap:12, marginTop:14 }}>
          {appts.map(a => {
            const date = a.appointment_date || a.date
            const time = a.start_time || a.time || ''
            const name = a.prospect_name || `${a.first_name||''} ${a.last_name||''}`.trim() || 'Prospect'
            const lead = leadByPhone[phoneKey(a.phone)]
            const isOpen = openId === a.id
            const isToday = date === today
            return (
              <Card key={a.id} style={{ borderLeft:`4px solid ${isToday?'var(--gold,#C9A84C)':'var(--border2,#e5e7eb)'}`, padding:0, overflow:'hidden' }}>
                <div onClick={()=>setOpenId(isOpen?null:a.id)} style={{ display:'flex', alignItems:'center', gap:16, padding:'16px 18px', cursor:'pointer' }}>
                  <div style={{ textAlign:'center', minWidth:64, padding:'8px 10px', borderRadius:10, background:'var(--surface,#f4f6f8)' }}>
                    <div style={{ fontSize:11, fontWeight:700, color:'var(--text3,#7A8AA0)', textTransform:'uppercase' }}>{date ? new Date(date).toLocaleDateString('en-US',{month:'short'}) : '--'}</div>
                    <div style={{ fontSize:20, fontWeight:800, color:'var(--navy,#0B1826)', lineHeight:1 }}>{date ? new Date(date).getDate() : '--'}</div>
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div style={{ fontWeight:700, fontSize:15, color:'var(--navy,#0B1826)' }}>{name}</div>
                    <div style={{ fontSize:13, color:'var(--text2,#5A6B7A)', display:'flex', gap:14, flexWrap:'wrap', marginTop:2 }}>
                      <span><i className="ti ti-clock" style={{ fontSize:13 }}/> {time||'—'}</span>
                      <span><i className="ti ti-phone" style={{ fontSize:13 }}/> {a.phone||'—'}</span>
                      {a.appointment_type||a.type ? <span><i className="ti ti-tag" style={{ fontSize:13 }}/> {a.appointment_type||a.type}</span> : null}
                    </div>
                  </div>
                  <div style={{ display:'flex', alignItems:'center', gap:10 }}>
                    {a.set_by ? <span style={{ fontSize:11, color:'var(--text3,#7A8AA0)' }}>by {a.set_by}</span> : null}
                    <i className={`ti ti-chevron-${isOpen?'up':'down'}`} style={{ color:'var(--text3,#7A8AA0)' }}/>
                  </div>
                </div>

                {isOpen && (
                  <div style={{ padding:'4px 18px 18px', borderTop:'1px solid var(--border,#f0f0f0)' }}>
                    <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:14, marginTop:14 }}>
                      <div>
                        <Lbl>Contact</Lbl>
                        <div style={{ fontSize:14, color:'var(--ink,#1E2C3A)' }}>
                          <div><i className="ti ti-phone" style={{ width:18, color:'var(--text3)' }}/> {a.phone||'—'}</div>
                          {a.email ? <div><i className="ti ti-mail" style={{ width:18, color:'var(--text3)' }}/> {a.email}</div> : null}
                          {(a.state||lead?.state) ? <div><i className="ti ti-map-pin" style={{ width:18, color:'var(--text3)' }}/> {lead?.city?lead.city+', ':''}{a.state||lead?.state}</div> : null}
                        </div>
                      </div>
                      <div>
                        <Lbl>Booking</Lbl>
                        <div style={{ fontSize:14, color:'var(--ink,#1E2C3A)' }}>
                          <div><i className="ti ti-calendar" style={{ width:18, color:'var(--text3)' }}/> {fmtDate(date)} {time}</div>
                          <div><i className="ti ti-user" style={{ width:18, color:'var(--text3)' }}/> Set by {a.set_by||'—'}</div>
                          <div><i className="ti ti-tag" style={{ width:18, color:'var(--text3)' }}/> {a.appointment_type||a.type||'General'}</div>
                        </div>
                      </div>
                    </div>

                    {/* Setter notes — why they want insurance */}
                    <div style={{ marginTop:14 }}>
                      <Lbl>Why they're interested (setter notes)</Lbl>
                      <div style={{ fontSize:14, color:'var(--ink,#1E2C3A)', background:'var(--surface,#f4f6f8)', borderRadius:10, padding:'12px 14px', lineHeight:1.6, whiteSpace:'pre-wrap' }}>
                        {a.notes || lead?.notes || 'No notes recorded. Open the call by asking what prompted them to look into coverage now.'}
                      </div>
                    </div>

                    {/* Quick actions */}
                    <div style={{ display:'flex', gap:10, marginTop:16, flexWrap:'wrap' }}>
                      <a href={`tel:${(a.phone||'').replace(/[^\d+]/g,'')}`} style={{ textDecoration:'none', display:'inline-flex', alignItems:'center', gap:7, fontSize:13, fontWeight:700, padding:'10px 16px', borderRadius:9, background:'var(--navy,#0B1826)', color:'#fff' }}>
                        <i className="ti ti-phone-call"/> Call now
                      </a>
                      {a.email ? <a href={`mailto:${a.email}`} style={{ textDecoration:'none', display:'inline-flex', alignItems:'center', gap:7, fontSize:13, fontWeight:600, padding:'10px 16px', borderRadius:9, border:'1px solid var(--border2,#e5e7eb)', color:'var(--ink,#1E2C3A)' }}>
                        <i className="ti ti-mail"/> Email
                      </a> : null}
                    </div>
                  </div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
