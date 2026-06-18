import { useState } from 'react'
import { Card, Lbl, Badge, C, BG, fmtDate, todayStr } from '../components/UI'

const DAYS = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat']
const DURATIONS = [15, 30, 45, 60]
const BUFFERS   = [0, 5, 10, 15, 20, 30]
const TIMEZONES = ['America/New_York','America/Chicago','America/Denver','America/Los_Angeles']

export default function Availability({ availability, setAvailability, onAudit, user }) {
  const [blockDate, setBlockDate]   = useState('')
  const [blockStart, setBlockStart] = useState('09:00')
  const [blockEnd, setBlockEnd]     = useState('10:00')
  const [blockReason, setBlockReason] = useState('')
  const [saved, setSaved]           = useState(false)

  const upd = (key, val) => setAvailability(p => ({ ...p, [key]: val }))

  const toggleDay = d => {
    const days = availability.available_days.includes(d)
      ? availability.available_days.filter(x => x !== d)
      : [...availability.available_days, d].sort()
    upd('available_days', days)
  }

  const addBlockedDate = () => {
    if (!blockDate) return
    const blocked = [...(availability.blocked_dates || []), blockDate]
    upd('blocked_dates', [...new Set(blocked)].sort())
    setBlockDate('')
  }

  const removeBlockedDate = d => upd('blocked_dates', availability.blocked_dates.filter(x => x !== d))

  const addBlockedSlot = () => {
    if (!blockDate || !blockStart || !blockEnd) return
    const slot = { id: Date.now(), date: blockDate, start: blockStart, end: blockEnd, reason: blockReason }
    upd('blocked_slots', [...(availability.blocked_slots || []), slot])
    setBlockDate(''); setBlockStart('09:00'); setBlockEnd('10:00'); setBlockReason('')
  }

  const removeSlot = id => upd('blocked_slots', availability.blocked_slots.filter(s => s.id !== id))

  const save = () => {
    onAudit('leave_approved', `${user} updated Emanuel's availability settings`, 'availability', '')
    setSaved(true); setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div>
      <div style={{ background: BG.amber, border: `1px solid ${C.amber}30`, borderRadius: 8, padding: '10px 14px', fontSize: 12, color: C.amber, marginBottom: 14, display: 'flex', gap: 8 }}>
        <i className="ti ti-shield-lock" style={{ flexShrink: 0 }} />
        Only admins can change Emanuel's availability. Workers can only view open slots when booking.
        {/* TODO: Google Calendar integration — sync availability with Emanuel's Google Calendar */}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
        {/* General settings */}
        <Card>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>General settings</div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div>
              <Lbl>Timezone</Lbl>
              <select value={availability.timezone} onChange={e => upd('timezone', e.target.value)}>
                {TIMEZONES.map(tz => <option key={tz}>{tz}</option>)}
              </select>
            </div>
            <div>
              <Lbl>Default meeting duration</Lbl>
              <select value={availability.meeting_duration} onChange={e => upd('meeting_duration', parseInt(e.target.value))}>
                {DURATIONS.map(d => <option key={d} value={d}>{d} minutes</option>)}
              </select>
            </div>
            <div>
              <Lbl>Buffer time between appointments</Lbl>
              <select value={availability.buffer_minutes} onChange={e => upd('buffer_minutes', parseInt(e.target.value))}>
                {BUFFERS.map(b => <option key={b} value={b}>{b === 0 ? 'No buffer' : `${b} minutes`}</option>)}
              </select>
            </div>
            <div>
              <Lbl>Available start time</Lbl>
              <input type="time" value={availability.start_time} onChange={e => upd('start_time', e.target.value)} />
            </div>
            <div>
              <Lbl>Available end time</Lbl>
              <input type="time" value={availability.end_time} onChange={e => upd('end_time', e.target.value)} />
            </div>
          </div>
        </Card>

        {/* Available days */}
        <Card>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>Available days</div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 16 }}>
            {DAYS.map((d, i) => {
              const on = availability.available_days.includes(i)
              return (
                <div key={d} onClick={() => toggleDay(i)} style={{
                  width: 44, height: 44, borderRadius: '50%', display: 'flex', alignItems: 'center',
                  justifyContent: 'center', cursor: 'pointer', fontWeight: 700, fontSize: 12,
                  background: on ? 'var(--navy)' : 'var(--bg)',
                  color: on ? '#fff' : 'var(--text2)',
                  border: `2px solid ${on ? 'var(--navy)' : 'var(--border2)'}`,
                  transition: 'all .15s',
                }}>{d}</div>
              )
            })}
          </div>
          <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 16 }}>
            Active: {availability.available_days.map(d => DAYS[d]).join(', ') || 'None'}
          </div>

          <div style={{ height: 1, background: 'var(--border)', margin: '0 0 12px' }} />
          <div style={{ fontWeight: 600, fontSize: 12, marginBottom: 10 }}>Block entire dates</div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 8 }}>
            <input type="date" value={blockDate} onChange={e => setBlockDate(e.target.value)} style={{ flex: 1 }} />
            <button onClick={addBlockedDate} style={{ padding: '6px 12px' }}><i className="ti ti-plus" /></button>
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
            {(availability.blocked_dates || []).map(d => (
              <div key={d} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: BG.red, borderRadius: 6, padding: '5px 10px', fontSize: 12 }}>
                <span style={{ color: C.red, fontWeight: 600 }}>{fmtDate(d)}</span>
                <button onClick={() => removeBlockedDate(d)} style={{ background: 'transparent', border: 'none', color: C.red, cursor: 'pointer', padding: '0 4px' }}><i className="ti ti-x" /></button>
              </div>
            ))}
          </div>
        </Card>

        {/* Blocked time slots */}
        <Card style={{ gridColumn: '1/-1' }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>Block specific time slots</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr 2fr auto', gap: 8, marginBottom: 14 }}>
            <div><Lbl>Date</Lbl><input type="date" value={blockDate} onChange={e => setBlockDate(e.target.value)} /></div>
            <div><Lbl>Start time</Lbl><input type="time" value={blockStart} onChange={e => setBlockStart(e.target.value)} /></div>
            <div><Lbl>End time</Lbl><input type="time" value={blockEnd} onChange={e => setBlockEnd(e.target.value)} /></div>
            <div><Lbl>Reason (optional)</Lbl><input placeholder="e.g. Doctor appointment" value={blockReason} onChange={e => setBlockReason(e.target.value)} /></div>
            <div style={{ display: 'flex', alignItems: 'flex-end' }}>
              <button onClick={addBlockedSlot} style={{ padding: '7px 14px' }}><i className="ti ti-plus" />Block slot</button>
            </div>
          </div>

          {(availability.blocked_slots || []).length > 0 ? (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 8 }}>
              {availability.blocked_slots.map(s => (
                <div key={s.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: BG.amber, borderRadius: 7, padding: '8px 12px', fontSize: 12 }}>
                  <div>
                    <div style={{ fontWeight: 700, color: C.amber }}>{fmtDate(s.date)}</div>
                    <div style={{ color: 'var(--text2)' }}>{s.start} – {s.end}{s.reason ? ` · ${s.reason}` : ''}</div>
                  </div>
                  <button onClick={() => removeSlot(s.id)} style={{ background: 'transparent', border: 'none', color: C.amber, cursor: 'pointer' }}><i className="ti ti-x" /></button>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ fontSize: 12, color: 'var(--text3)' }}>No blocked time slots.</div>
          )}
        </Card>
      </div>

      <div style={{ marginTop: 16, display: 'flex', gap: 10 }}>
        <button className={saved ? 'success' : 'primary'} onClick={save} style={{ fontSize: 14, padding: '10px 24px' }}>
          {saved ? <><i className="ti ti-check" />Saved!</> : <><i className="ti ti-device-floppy" />Save availability</>}
        </button>
      </div>
    </div>
  )
}
