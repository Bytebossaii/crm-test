import { useState, useMemo } from 'react'
import { Card, Lbl, Badge, Avatar, EmptyState, ConfirmDialog, StatCard, fmtDate, todayStr, nextId, C, BG } from '../components/UI'
import { APPOINTMENT_TYPES, APPOINTMENT_STATUSES, STATUS_COLORS_APT, US_STATES } from '../data/initial'

const PERF_MONTHS_S = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec']

function getSlots(availability, dateStr) {
  // Returns available 30-min slots for a given date
  const date = new Date(dateStr)
  const dayOfWeek = date.getDay()
  if (!availability.available_days.includes(dayOfWeek)) return []
  if ((availability.blocked_dates || []).includes(dateStr)) return []

  const dur = availability.meeting_duration || 30
  const buf = availability.buffer_minutes || 10
  const [sh, sm] = availability.start_time.split(':').map(Number)
  const [eh, em] = availability.end_time.split(':').map(Number)
  const startMin = sh * 60 + sm
  const endMin   = eh * 60 + em

  const slots = []
  let cur = startMin
  while (cur + dur <= endMin) {
    const startT = `${String(Math.floor(cur/60)).padStart(2,'0')}:${String(cur%60).padStart(2,'0')}`
    const endT   = `${String(Math.floor((cur+dur)/60)).padStart(2,'0')}:${String((cur+dur)%60).padStart(2,'0')}`

    // Check if blocked
    const blocked = (availability.blocked_slots || []).some(s =>
      s.date === dateStr && s.start <= startT && s.end > startT
    )
    if (!blocked) slots.push({ start: startT, end: endT })
    cur += dur + buf
  }
  return slots
}

function isSlotTaken(appointments, dateStr, startT, excludeId=null) {
  return appointments.some(a =>
    a.appointment_date === dateStr &&
    a.start_time === startT &&
    a.status !== 'Cancelled' &&
    a.id !== excludeId
  )
}

// ── APPOINTMENT FORM ─────────────────────────────────────────────────────────
function AppointmentForm({ availability, appointments, employees, user, onSave, onCancel, editing=null }) {
  const uName = { enes:'Enes Haziri', emanuel:'Emanuel Dushaj' }[user] || user
  const now = new Date()
  const initForm = editing ? { ...editing } : {
    title: '', prospect_name: '', phone: '', email: '', state: 'Florida',
    appointment_type: APPOINTMENT_TYPES[0], appointment_date: todayStr(),
    start_time: '', notes: '', source: 'JustCall',
  }
  const [form, setForm] = useState(initForm)
  const [errors, setErrors] = useState({})
  const setF = k => e => { setForm(p => ({ ...p, [k]: e.target.value })); setErrors(p => ({ ...p, [k]: '' })) }

  const slots = useMemo(() => getSlots(availability, form.appointment_date), [availability, form.appointment_date])
  const availableSlots = slots.filter(s => !isSlotTaken(appointments, form.appointment_date, s.start, editing?.id))

  const validate = () => {
    const e = {}
    if (!form.prospect_name.trim()) e.prospect_name = 'Required'
    if (!form.phone.trim()) e.phone = 'Required'
    if (!form.appointment_type) e.appointment_type = 'Required'
    if (!form.appointment_date) e.appointment_date = 'Required'
    if (!form.start_time) e.start_time = 'Select a time slot'
    if (form.appointment_date < todayStr()) e.appointment_date = 'Cannot book in the past'
    const slot = slots.find(s => s.start === form.start_time)
    if (!slot && form.start_time) e.start_time = 'This slot is no longer available'
    if (isSlotTaken(appointments, form.appointment_date, form.start_time, editing?.id)) e.start_time = 'This slot is already booked'
    return e
  }

  const save = () => {
    const e = validate()
    if (Object.keys(e).length) { setErrors(e); return }
    const slot = slots.find(s => s.start === form.start_time)
    const apt = {
      ...form,
      id: editing?.id || nextId(appointments),
      end_time: slot?.end || '',
      status: editing?.status || 'Scheduled',
      booked_by: uName,
      booked_by_user: user,
      timezone: availability.timezone,
      created_at: editing?.created_at || todayStr(),
      updated_at: todayStr(),
    }
    onSave(apt)
  }

  return (
    <Card style={{ padding: '1.25rem' }}>
      <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
        <i className="ti ti-calendar-plus" style={{ color: C.blue, fontSize: 18 }} />
        {editing ? 'Edit appointment' : 'Book appointment for Emanuel'}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
        <div>
          <Lbl required>Prospect / Client name</Lbl>
          <input placeholder="Full name" value={form.prospect_name} onChange={setF('prospect_name')} style={errors.prospect_name ? { borderColor: C.red } : {}} />
          {errors.prospect_name && <div style={{ fontSize: 11, color: C.red, marginTop: 3 }}>{errors.prospect_name}</div>}
        </div>
        <div>
          <Lbl required>Phone number</Lbl>
          <input placeholder="+1 305 ..." value={form.phone} onChange={setF('phone')} style={errors.phone ? { borderColor: C.red } : {}} />
          {errors.phone && <div style={{ fontSize: 11, color: C.red, marginTop: 3 }}>{errors.phone}</div>}
        </div>
        <div>
          <Lbl>Email (optional)</Lbl>
          <input type="email" placeholder="prospect@email.com" value={form.email} onChange={setF('email')} />
        </div>
        <div>
          <Lbl>State</Lbl>
          <select value={form.state} onChange={setF('state')}>
            {US_STATES.map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <Lbl required>Appointment type</Lbl>
          <select value={form.appointment_type} onChange={setF('appointment_type')}>
            {APPOINTMENT_TYPES.map(t => <option key={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <Lbl>Source</Lbl>
          <select value={form.source} onChange={setF('source')}>
            {['JustCall','Cold Call','Referral','Website','Social Media','Other'].map(s => <option key={s}>{s}</option>)}
          </select>
        </div>
        <div>
          <Lbl required>Appointment date</Lbl>
          <input type="date" value={form.appointment_date} onChange={setF('appointment_date')} min={todayStr()} style={errors.appointment_date ? { borderColor: C.red } : {}} />
          {errors.appointment_date && <div style={{ fontSize: 11, color: C.red, marginTop: 3 }}>{errors.appointment_date}</div>}
        </div>
        <div>
          <Lbl required>Time slot ({availability.timezone})</Lbl>
          {availableSlots.length === 0 ? (
            <div style={{ background: BG.red, border: `1px solid ${C.red}30`, borderRadius: 7, padding: '8px 12px', fontSize: 12, color: C.red }}>
              <i className="ti ti-calendar-x" /> No available slots on this date. Choose another day.
            </div>
          ) : (
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
              {availableSlots.map(s => (
                <div key={s.start} onClick={() => { setForm(p => ({ ...p, start_time: s.start })); setErrors(p => ({ ...p, start_time: '' })) }}
                  style={{
                    padding: '6px 12px', borderRadius: 7, cursor: 'pointer', fontSize: 12, fontWeight: 600,
                    border: `2px solid ${form.start_time === s.start ? C.blue : 'var(--border2)'}`,
                    background: form.start_time === s.start ? BG.blue : 'transparent',
                    color: form.start_time === s.start ? C.blue : 'var(--text)',
                    transition: 'all .12s',
                  }}>
                  {s.start}
                </div>
              ))}
            </div>
          )}
          {errors.start_time && <div style={{ fontSize: 11, color: C.red, marginTop: 5 }}>{errors.start_time}</div>}
        </div>
        <div style={{ gridColumn: '1/-1' }}>
          <Lbl>Notes</Lbl>
          <textarea placeholder="Any context about this prospect..." value={form.notes} onChange={setF('notes')} rows={2} style={{ resize: 'vertical' }} />
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10 }}>
        <button className="primary" onClick={save} style={{ padding: '9px 22px', fontSize: 13 }}>
          <i className={`ti ti-${editing ? 'device-floppy' : 'calendar-plus'}`} />
          {editing ? 'Save changes' : 'Book appointment'}
        </button>
        <button onClick={onCancel}>Cancel</button>
      </div>
    </Card>
  )
}

// ── MAIN APPOINTMENTS PAGE ───────────────────────────────────────────────────
export default function Appointments({ appointments, setAppointments, meiAppointments = [], onMeiUpdate, onMeiDelete, availability, employees, user, onAudit }) {
  const users = { enes: { name: 'Enes Haziri' }, emanuel: { name: 'Emanuel Dushaj' } }
  const uName = users[user]?.name || user
  const [view, setView]         = useState('list')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing]   = useState(null)
  const [confirm, setConfirm]   = useState(null)
  const [filters, setFilters]   = useState({ status: 'all', type: 'all', worker: 'all', date: '' })
  const [noteEdit, setNoteEdit] = useState({})

  // CRM-booked + MEI Leads-booked appointments, shown together
  const allAppts = useMemo(() => [...appointments, ...meiAppointments], [appointments, meiAppointments])
  const isMei = a => a?._origin === 'mei-leads'

  const today = todayStr()
  const todayApts = allAppts.filter(a => a.appointment_date === today && a.status !== 'Cancelled')
  const upcomingApts = allAppts.filter(a => a.appointment_date > today && a.status !== 'Cancelled').slice(0, 5)

  const filtered = allAppts.filter(a => {
    if (filters.status !== 'all' && a.status !== filters.status) return false
    if (filters.type !== 'all' && a.appointment_type !== filters.type) return false
    if (filters.worker !== 'all' && a.booked_by_user !== filters.worker) return false
    if (filters.date && a.appointment_date !== filters.date) return false
    return true
  }).sort((a, b) => (a.appointment_date + a.start_time) > (b.appointment_date + b.start_time) ? 1 : -1)

  const saveApt = apt => {
    if (editing) {
      setAppointments(p => p.map(a => a.id === apt.id ? apt : a))
      onAudit('employee_updated', `${uName} edited appointment for ${apt.prospect_name} on ${fmtDate(apt.appointment_date)}`, 'appointment', apt.id)
    } else {
      setAppointments(p => [...p, apt])
      onAudit('employee_created', `${uName} booked appointment for ${apt.prospect_name} on ${fmtDate(apt.appointment_date)} at ${apt.start_time}`, 'appointment', apt.id)
    }
    setShowForm(false); setEditing(null)
  }

  const updateStatus = (id, status) => {
    const apt = allAppts.find(a => a.id === id)
    if (isMei(apt)) { onMeiUpdate?.(id, { status, updated_at: todayStr() }) }
    else { setAppointments(p => p.map(a => a.id === id ? { ...a, status, updated_at: todayStr() } : a)) }
    onAudit('leave_approved', `${uName} marked appointment for ${apt?.prospect_name} as ${status}`, 'appointment', id)
  }

  const cancel = id => {
    updateStatus(id, 'Cancelled'); setConfirm(null)
  }

  const saveNote = id => {
    if (!noteEdit[id]?.trim()) return
    const apt = allAppts.find(a => a.id === id)
    const newNotes = (apt?.notes ? apt.notes + '\n' : '') + `[${uName}] ${noteEdit[id]}`
    if (isMei(apt)) { onMeiUpdate?.(id, { notes: newNotes, updated_at: todayStr() }) }
    else { setAppointments(p => p.map(a => a.id === id ? { ...a, notes: newNotes, updated_at: todayStr() } : a)) }
    setNoteEdit(p => ({ ...p, [id]: '' }))
  }

  const STATUS_NEXT = { Scheduled:'Confirmed', Confirmed:'Completed' }

  return (
    <div className="fade-in">
      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))', gap: 10, marginBottom: 16 }}>
        <StatCard icon="ti-calendar-event" label="Today's appointments" value={todayApts.length} color="var(--blue)" />
        <StatCard icon="ti-calendar-check" label="Confirmed today" value={todayApts.filter(a=>a.status==='Confirmed').length} color="var(--green)" />
        <StatCard icon="ti-calendar-x" label="No-shows this month" value={allAppts.filter(a=>a.status==='No-show').length} color="var(--red)" />
        <StatCard icon="ti-calendar" label="Total scheduled" value={allAppts.filter(a=>a.status==='Scheduled').length} color="var(--amber)" />
      </div>

      {/* Tab + Add button */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        {[{v:'list',l:'List view',i:'ti-list'},{v:'calendar',l:'Calendar view',i:'ti-calendar'}].map(t => (
          <button key={t.v} onClick={() => setView(t.v)} style={{ background: view===t.v?'var(--navy)':'var(--surface)', color: view===t.v?'#fff':'var(--text)', borderColor: view===t.v?'var(--navy)':'var(--border2)', fontSize:12 }}>
            <i className={`ti ${t.i}`} />{t.l}
          </button>
        ))}
        <button className="primary" onClick={() => { setShowForm(s=>!s); setEditing(null) }} style={{ marginLeft: 'auto' }}>
          <i className={`ti ti-${showForm&&!editing?'x':'calendar-plus'}`} />{showForm&&!editing?'Cancel':'New appointment'}
        </button>
      </div>

      {/* Form */}
      {(showForm || editing) && (
        <div style={{ marginBottom: 16 }}>
          <AppointmentForm availability={availability} appointments={allAppts} employees={employees}
            user={user} onSave={saveApt} onCancel={() => { setShowForm(false); setEditing(null) }} editing={editing} />
        </div>
      )}

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={filters.status} onChange={e => setFilters(p=>({...p,status:e.target.value}))} style={{ width:'auto',fontSize:12 }}>
          <option value="all">All statuses</option>
          {APPOINTMENT_STATUSES.map(s => <option key={s}>{s}</option>)}
        </select>
        <select value={filters.type} onChange={e => setFilters(p=>({...p,type:e.target.value}))} style={{ width:'auto',fontSize:12 }}>
          <option value="all">All types</option>
          {APPOINTMENT_TYPES.map(t => <option key={t}>{t}</option>)}
        </select>
        <input type="date" value={filters.date} onChange={e => setFilters(p=>({...p,date:e.target.value}))} style={{ width:'auto',fontSize:12 }} />
        {Object.values(filters).some(v=>v!=='all'&&v!=='') && (
          <button className="ghost" onClick={() => setFilters({status:'all',type:'all',worker:'all',date:''})}>
            <i className="ti ti-x" />Clear
          </button>
        )}
        <span style={{ marginLeft:'auto', fontSize:12, color:'var(--text3)' }}>{filtered.length} appointments</span>
      </div>

      {/* Calendar view */}
      {view === 'calendar' && (
        <CalendarView appointments={filtered} onEdit={a => { if (isMei(a)) return; setEditing(a); setShowForm(false) }} onStatusChange={updateStatus} />
      )}

      {/* List view */}
      {view === 'list' && (
        <div>
          {filtered.length === 0 ? (
            <EmptyState icon="ti-calendar" title="No appointments" description="Book your first appointment for Emanuel." action="New appointment" onAction={() => setShowForm(true)} />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {filtered.map(apt => {
                const sc = STATUS_COLORS_APT[apt.status] || 'blue'
                return (
                  <Card key={apt.id} style={{ padding:'1rem 1.25rem', borderLeft:`4px solid ${C[sc]}` }}>
                    <div style={{ display:'flex', alignItems:'flex-start', justifyContent:'space-between', flexWrap:'wrap', gap:12 }}>
                      <div style={{ flex:1 }}>
                        <div style={{ display:'flex', gap:8, alignItems:'center', flexWrap:'wrap', marginBottom:6 }}>
                          <span style={{ fontSize:14, fontWeight:700 }}>{apt.prospect_name}</span>
                          <Badge color={sc}>{apt.status}</Badge>
                          <Badge color="blue">{(apt.appointment_type||'').replace(' Consultation','')}</Badge>
                          {apt.state && <Badge color="teal">{apt.state}</Badge>}
                          {isMei(apt) && <Badge color="amber">MEI Leads</Badge>}
                        </div>
                        <div style={{ display:'flex', gap:16, fontSize:12, color:'var(--text2)', flexWrap:'wrap', marginBottom:5 }}>
                          <span><i className="ti ti-calendar" style={{fontSize:11}}/> {fmtDate(apt.appointment_date)}</span>
                          <span><i className="ti ti-clock" style={{fontSize:11}}/> {apt.start_time} – {apt.end_time} ({apt.timezone?.split('/')[1]?.replace('_',' ')})</span>
                          <span><i className="ti ti-phone" style={{fontSize:11}}/> {apt.phone}</span>
                          {apt.email && <span><i className="ti ti-mail" style={{fontSize:11}}/> {apt.email}</span>}
                        </div>
                        <div style={{ fontSize:11, color:'var(--text3)', display:'flex', gap:12 }}>
                          <span>Booked by {apt.booked_by}</span>
                          {apt.source && <span>Source: {apt.source}</span>}
                        </div>
                        {apt.notes && <div style={{ marginTop:6, background:'var(--bg)', borderRadius:6, padding:'5px 10px', fontSize:11, color:'var(--text2)', whiteSpace:'pre-line' }}>{apt.notes}</div>}
                        {apt.status !== 'Cancelled' && apt.status !== 'Completed' && (
                          <div style={{ display:'flex', gap:8, marginTop:8, alignItems:'center' }}>
                            <input placeholder="Add internal note..." value={noteEdit[apt.id]||''} onChange={e => setNoteEdit(p=>({...p,[apt.id]:e.target.value}))} onKeyDown={e => e.key==='Enter' && saveNote(apt.id)} style={{ fontSize:11, padding:'5px 8px', maxWidth:240 }} />
                            <button onClick={() => saveNote(apt.id)} style={{ fontSize:11, padding:'5px 10px' }}><i className="ti ti-send" /></button>
                          </div>
                        )}
                      </div>
                      <div style={{ display:'flex', flexDirection:'column', gap:6, flexShrink:0 }}>
                        {STATUS_NEXT[apt.status] && (
                          <button onClick={() => updateStatus(apt.id, STATUS_NEXT[apt.status])}
                            style={{ fontSize:11, padding:'5px 10px', background:BG[STATUS_COLORS_APT[STATUS_NEXT[apt.status]]], color:C[STATUS_COLORS_APT[STATUS_NEXT[apt.status]]], border:`1px solid ${C[STATUS_COLORS_APT[STATUS_NEXT[apt.status]]]}20`, borderRadius:6, cursor:'pointer', fontFamily:'inherit' }}>
                            <i className="ti ti-check" />Mark {STATUS_NEXT[apt.status]}
                          </button>
                        )}
                        {apt.status !== 'No-show' && apt.status !== 'Cancelled' && apt.status !== 'Completed' && (
                          <button onClick={() => updateStatus(apt.id, 'No-show')} style={{ fontSize:11, padding:'5px 10px', background:BG.amber, color:C.amber, border:`1px solid ${C.amber}20`, borderRadius:6, cursor:'pointer', fontFamily:'inherit' }}>
                            <i className="ti ti-user-x" />No-show
                          </button>
                        )}
                        {apt.status !== 'Cancelled' && apt.status !== 'Completed' && !isMei(apt) && (
                          <button onClick={() => { setEditing(apt); setShowForm(false) }} style={{ fontSize:11, padding:'5px 10px', background:BG.blue, color:C.blue, border:`1px solid ${C.blue}20`, borderRadius:6, cursor:'pointer', fontFamily:'inherit' }}>
                            <i className="ti ti-pencil" />Edit
                          </button>
                        )}
                        {apt.status !== 'Cancelled' && (
                          <button onClick={() => setConfirm(apt.id)} style={{ fontSize:11, padding:'5px 10px', background:'transparent', color:'var(--text3)', border:'1px solid var(--border2)', borderRadius:6, cursor:'pointer', fontFamily:'inherit' }}>
                            <i className="ti ti-x" />Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog open={!!confirm} title="Cancel appointment" message="Mark this appointment as cancelled?" onConfirm={() => cancel(confirm)} onCancel={() => setConfirm(null)} danger />
    </div>
  )
}

// ── CALENDAR VIEW ────────────────────────────────────────────────────────────
function CalendarView({ appointments, onEdit, onStatusChange }) {
  const [weekOffset, setWeekOffset] = useState(0)

  const getWeekDates = offset => {
    const today = new Date()
    const monday = new Date(today)
    monday.setDate(today.getDate() - today.getDay() + 1 + offset * 7)
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday)
      d.setDate(monday.getDate() + i)
      return d.toISOString().split('T')[0]
    })
  }

  const weekDates = getWeekDates(weekOffset)
  const DAYNAMES = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun']

  const fmtShort = d => { const [,m,day] = d.split('-'); return `${DAYNAMES[new Date(d).getDay()===0?6:new Date(d).getDay()-1]} ${day}/${m}` }

  return (
    <div>
      <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:12 }}>
        <button onClick={() => setWeekOffset(p=>p-1)} style={{ padding:'6px 12px' }}><i className="ti ti-chevron-left" /></button>
        <span style={{ fontSize:13, fontWeight:600 }}>{fmtDate(weekDates[0])} – {fmtDate(weekDates[6])}</span>
        <button onClick={() => setWeekOffset(p=>p+1)} style={{ padding:'6px 12px' }}><i className="ti ti-chevron-right" /></button>
        <button onClick={() => setWeekOffset(0)} style={{ padding:'6px 12px', fontSize:11 }}>Today</button>
      </div>

      <div style={{ display:'grid', gridTemplateColumns:'repeat(7,1fr)', gap:6 }}>
        {weekDates.map(date => {
          const dayApts = appointments.filter(a => a.appointment_date === date)
          const isToday = date === todayStr()
          return (
            <div key={date} style={{ minHeight:120, background: isToday?BG.blue:'var(--surface)', border:`1px solid ${isToday?C.blue:BG.blue}`, borderRadius:8, padding:'8px', overflow:'hidden' }}>
              <div style={{ fontSize:11, fontWeight:700, color: isToday?C.blue:'var(--text2)', marginBottom:6 }}>{fmtShort(date)}</div>
              {dayApts.length === 0 ? (
                <div style={{ fontSize:10, color:'var(--text3)' }}>–</div>
              ) : dayApts.map(a => {
                const sc = STATUS_COLORS_APT[a.status] || 'blue'
                return (
                  <div key={a.id} onClick={() => onEdit(a)} style={{ background:BG[sc], border:`1px solid ${C[sc]}30`, borderRadius:5, padding:'4px 6px', marginBottom:4, cursor:'pointer' }}>
                    <div style={{ fontSize:10, fontWeight:700, color:C[sc] }}>{a.start_time}</div>
                    <div style={{ fontSize:10, color:'var(--text)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{a.prospect_name}</div>
                    <div style={{ fontSize:9, color:'var(--text3)', overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{a.appointment_type.replace(' Consultation','')}</div>
                  </div>
                )
              })}
            </div>
          )
        })}
      </div>
    </div>
  )
}
