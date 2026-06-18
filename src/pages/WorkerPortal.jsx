import { useState } from 'react'
import { BRAND, WORKER_STATUSES, STATUS_COLORS_WK, APPOINTMENT_TYPES, US_STATES } from '../data/initial'
import { Card, Lbl, Badge, fmtDate, todayStr, nextId, C, BG } from '../components/UI'
import { db } from '../lib/supabase'

// ── KOSOVO LABOR LAW — Leave entitlements (Law Nr. 03/L-212) ──────────────────
export const LEAVE_TYPES_KOS = [
  {
    value: 'vacation',
    label: 'Annual Leave (Pushim Vjetor)',
    labelShort: 'Annual Leave',
    icon: 'ti-beach',
    color: '#7c3aed',
    bg: '#ede9fe',
    maxDays: 20,
    paidDays: 20,
    law: 'Art. 32 — 20 working days/year',
    note: 'Requires 6 months employment. Accrues 1.5 days/month.',
    requiresMonths: 6,
  },
  {
    value: 'sick_leave',
    label: 'Sick Leave (Pushim Mjekësor)',
    labelShort: 'Sick Leave',
    icon: 'ti-first-aid-kit',
    color: '#dc2626',
    bg: '#fee2e2',
    maxDays: 20,
    paidDays: 20,
    law: 'Art. 59 — up to 20 working days/year at 100% pay',
    note: 'Medical certificate required after 3 days.',
    requiresMonths: 0,
  },
  {
    value: 'marriage_leave',
    label: 'Marriage Leave (Leje Martese)',
    labelShort: 'Marriage',
    icon: 'ti-heart',
    color: '#db2777',
    bg: '#fce7f3',
    maxDays: 5,
    paidDays: 5,
    law: 'Art. 39.1 — 5 paid working days',
    note: 'Paid leave for employee marriage.',
    requiresMonths: 0,
  },
  {
    value: 'bereavement_leave',
    label: 'Bereavement Leave (Leje Vdekjeje)',
    labelShort: 'Bereavement',
    icon: 'ti-candle',
    color: '#374151',
    bg: '#f3f4f6',
    maxDays: 5,
    paidDays: 5,
    law: 'Art. 39.2 — 5 paid working days for close family',
    note: 'Close family: spouse, children, parents, siblings.',
    requiresMonths: 0,
  },
  {
    value: 'paternity_leave',
    label: 'Paternity Leave (Leje Atësie)',
    labelShort: 'Paternity',
    icon: 'ti-baby-carriage',
    color: '#0891b2',
    bg: '#cffafe',
    maxDays: 2,
    paidDays: 2,
    law: 'Art. 50 — 2 paid days for birth or adoption',
    note: 'For fathers on birth or adoption of child.',
    requiresMonths: 0,
  },
  {
    value: 'maternity_leave',
    label: 'Maternity Leave (Leje Lehonie)',
    labelShort: 'Maternity',
    icon: 'ti-heart-handshake',
    color: '#7c3aed',
    bg: '#ede9fe',
    maxDays: 365,
    paidDays: 270, // 9 months (6 employer + 3 government)
    law: 'Art. 49 — 12 months total',
    note: 'First 6 months: 70% salary (employer). Next 3 months: 50% avg salary (government). Last 3 months: unpaid.',
    requiresMonths: 0,
  },
  {
    value: 'blood_donation',
    label: 'Blood Donation (Dhënie Gjaku)',
    labelShort: 'Blood Donation',
    icon: 'ti-droplet',
    color: '#dc2626',
    bg: '#fee2e2',
    maxDays: 1,
    paidDays: 1,
    law: 'Art. 39.5 — 1 paid day per donation',
    note: '1 paid day per voluntary blood donation.',
    requiresMonths: 0,
  },
  {
    value: 'unpaid_leave',
    label: 'Unpaid Leave (Leje Pa Pagë)',
    labelShort: 'Unpaid',
    icon: 'ti-calendar-off',
    color: '#d97706',
    bg: '#fef3c7',
    maxDays: null,
    paidDays: 0,
    law: 'Art. 40 — at employer discretion',
    note: 'No salary during unpaid leave. Rights suspended.',
    requiresMonths: 0,
  },
  {
    value: 'other',
    label: 'Other Leave',
    labelShort: 'Other',
    icon: 'ti-dots',
    color: '#6b7280',
    bg: '#f3f4f6',
    maxDays: null,
    paidDays: 0,
    law: 'As per employment contract',
    note: '',
    requiresMonths: 0,
  },
]

// Calculate leave entitlement per Kosovo law (Art. 35, 36)
function calcLeaveEntitlement(startDate) {
  if (!startDate) return { canRequestVacation: false, accrued: 0, monthsWorked: 0 }
  const start  = new Date(startDate + 'T00:00:00')
  const now    = new Date()
  const msWorked = now - start
  const monthsWorked = msWorked / (1000 * 60 * 60 * 24 * 30.44)
  const fullMonths   = Math.floor(monthsWorked)
  const canRequest   = fullMonths >= 6                        // Art. 35
  const accrued      = Math.min(Math.floor(fullMonths * 1.5), 20) // Art. 36: 1.5 days/month, max 20
  return { canRequestVacation: canRequest, accrued, monthsWorked: fullMonths }
}

// ── STATUS CONFIG ─────────────────────────────────────────────────────────────
const STATUS_ICONS = {
  'Available to Call':'ti-phone-check','On Call':'ti-phone-calling','Lunch':'ti-coffee',
  'Break':'ti-player-pause','Meeting':'ti-users','Training':'ti-school',
  'System Problem':'ti-device-laptop-off','Power Outage':'ti-bolt-off',
  'No Internet Connection':'ti-wifi-off','Sick':'ti-heart-broken',
  'Vacation':'ti-beach','Offline':'ti-moon',
}
const STATUS_HEX = {
  'Available to Call':'#16a34a','On Call':'#2563eb','Lunch':'#d97706','Break':'#d97706',
  'Meeting':'#7c3aed','Training':'#7c3aed','System Problem':'#dc2626','Power Outage':'#dc2626',
  'No Internet Connection':'#dc2626','Sick':'#dc2626','Vacation':'#0891b2','Offline':'#9ca3af',
}
const STATUS_BG = {
  'Available to Call':'#dcfce7','On Call':'#dbeafe','Lunch':'#fef3c7','Break':'#fef3c7',
  'Meeting':'#ede9fe','Training':'#ede9fe','System Problem':'#fee2e2','Power Outage':'#fee2e2',
  'No Internet Connection':'#fee2e2','Sick':'#fee2e2','Vacation':'#cffafe','Offline':'#f3f4f6',
}


// ── WORKER TUTORIAL ───────────────────────────────────────────────────────────
const TUTORIAL_STEPS = [
  {
    id: 'status',
    icon: 'ti-activity',
    color: '#16a34a',
    bg: '#dcfce7',
    title: 'Set your status',
    desc: "Before you start calling, set your status to Available to Call so the team knows you're working.",
    action: 'Go to My Status',
    page: 'my-status',
  },
  {
    id: 'appointment',
    icon: 'ti-calendar-plus',
    color: '#185FA5',
    bg: '#dbeafe',
    title: 'Book your first appointment',
    desc: "When a prospect agrees to speak with Emanuel, book them here. Pick an available time slot — the system prevents double bookings.",
    action: 'Go to Book Appointment',
    page: 'book-appointment',
  },
  {
    id: 'script',
    icon: 'ti-file-text',
    color: '#7c3aed',
    bg: '#ede9fe',
    title: 'Know your script',
    desc: "You have a script for every situation — opener, objections, callbacks, voicemail. Use it word for word on every call until it is memorised.",
    action: null,
    page: null,
  },
  {
    id: 'leave',
    icon: 'ti-calendar-off',
    color: '#d97706',
    bg: '#fef3c7',
    title: 'Request time off',
    desc: "Need a day off? Submit a leave request through the portal. Your manager will review it — no WhatsApp needed.",
    action: 'Go to Request Leave',
    page: 'request',
  },
  {
    id: 'equipment',
    icon: 'ti-devices',
    color: '#0891b2',
    bg: '#cffafe',
    title: 'Acknowledge your equipment',
    desc: "If company equipment has been assigned to you, acknowledge receipt so it is recorded.",
    action: 'Go to My Equipment',
    page: 'my-equipment',
  },
]

function WorkerTutorial({ completedSteps, onComplete, onDismiss, onMinimize, setPage, startAtStep=0 }) {
  const [step, setStep] = useState(startAtStep)
  const current = TUTORIAL_STEPS[step]
  const total = TUTORIAL_STEPS.length
  const isLast = step === total - 1

  return (
    <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000, padding: '1rem' }}>
      <div style={{ background: '#fff', borderRadius: 20, width: '100%', maxWidth: 480, overflow: 'hidden', boxShadow: '0 24px 64px rgba(0,0,0,0.18)' }}>
        {/* Header */}
        <div style={{ background: '#0D1B2A', padding: '1.5rem', position: 'relative' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#C9A84C', letterSpacing: '.1em', textTransform: 'uppercase', marginBottom: 6 }}>Getting started · Step {step + 1} of {total}</div>
          <div style={{ fontSize: 18, fontWeight: 700, color: '#fff' }}>Welcome to MEI Financial</div>
          <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.4)', marginTop: 4 }}>Follow these steps to get set up before your first call session</div>
          {/* Progress bar */}
          <div style={{ marginTop: 14, height: 4, background: 'rgba(255,255,255,0.1)', borderRadius: 2 }}>
            <div style={{ height: '100%', width: `${((step + 1) / total) * 100}%`, background: '#C9A84C', borderRadius: 2, transition: 'width .3s' }} />
          </div>
        </div>

        {/* Step content */}
        <div style={{ padding: '1.75rem' }}>
          <div style={{ display: 'flex', gap: 14, alignItems: 'flex-start', marginBottom: 20 }}>
            <div style={{ width: 52, height: 52, borderRadius: 14, background: current.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <i className={`ti ${current.icon}`} style={{ fontSize: 26, color: current.color }} />
            </div>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#0D1B2A', marginBottom: 6 }}>{current.title}</div>
              <div style={{ fontSize: 13, color: '#6b7280', lineHeight: 1.6 }}>{current.desc}</div>
            </div>
          </div>

          {/* Step dots */}
          <div style={{ display: 'flex', gap: 6, justifyContent: 'center', marginBottom: 20 }}>
            {TUTORIAL_STEPS.map((_, i) => (
              <div key={i} onClick={() => setStep(i)} style={{ width: i === step ? 20 : 8, height: 8, borderRadius: 4, background: i === step ? '#0D1B2A' : i < step ? '#C9A84C' : '#e5e7eb', cursor: 'pointer', transition: 'all .2s' }} />
            ))}
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            {step > 0 && (
              <button onClick={() => setStep(s => s - 1)} style={{ flex: 1, padding: '11px', borderRadius: 10, border: '1px solid #e5e7eb', background: '#fff', color: '#6b7280', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
                ← Back
              </button>
            )}
            {current.action && current.page && (
              <button onClick={() => { setPage(current.page); onMinimize(step) }} style={{ flex: 1, padding: '11px', borderRadius: 10, border: `2px solid ${current.color}`, background: current.bg, color: current.color, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
                {current.action} →
              </button>
            )}
            <button onClick={() => { if (isLast) { onComplete(); } else { setStep(s => s + 1) } }} style={{ flex: 1, padding: '11px', borderRadius: 10, border: 'none', background: '#0D1B2A', color: '#fff', fontSize: 13, fontWeight: 700, cursor: 'pointer' }}>
              {isLast ? "I'm ready to work ✓" : 'Next →'}
            </button>
          </div>
          <button onClick={onDismiss} style={{ width: '100%', marginTop: 10, padding: '8px', background: 'transparent', border: 'none', color: '#9ca3af', fontSize: 12, cursor: 'pointer' }}>
            Skip tutorial — show me later
          </button>
        </div>
      </div>
    </div>
  )
}

// ── FLOATING TUTORIAL BUBBLE ─────────────────────────────────────────────────
function TutorialBubble({ currentStep, totalSteps, stepData, onResume, onDismiss, onRestart }) {
  const [expanded, setExpanded] = useState(false)
  return (
    <div style={{
      position: 'fixed', bottom: 24, right: 24, zIndex: 999,
      display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 8,
    }}>
      {expanded && (
        <div style={{
          background: '#fff', borderRadius: 16, boxShadow: '0 8px 32px rgba(0,0,0,0.15)',
          border: '1px solid #f0f0f0', padding: '1rem', width: 260,
          animation: 'fadeIn .15s ease',
        }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '.08em', marginBottom: 8 }}>
            Tutorial — Step {currentStep + 1} of {totalSteps}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <div style={{ width: 36, height: 36, borderRadius: 10, background: stepData.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <i className={`ti ${stepData.icon}`} style={{ fontSize: 18, color: stepData.color }} />
            </div>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#0D1B2A' }}>{stepData.title}</div>
          </div>
          <div style={{ height: 4, background: '#f3f4f6', borderRadius: 2, marginBottom: 12, overflow: 'hidden' }}>
            <div style={{ height: '100%', width: `${((currentStep + 1) / totalSteps) * 100}%`, background: '#0D1B2A', borderRadius: 2, transition: 'width .3s' }} />
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button onClick={onResume} style={{ flex: 1, padding: '8px', borderRadius: 8, border: 'none', background: '#0D1B2A', color: '#fff', fontSize: 12, fontWeight: 700, cursor: 'pointer' }}>
              Continue →
            </button>
            <button onClick={() => setExpanded(false)} style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #f0f0f0', background: '#fff', color: '#9ca3af', fontSize: 12, cursor: 'pointer' }}>
              ✕
            </button>
          </div>
          <button onClick={onRestart} style={{ width: '100%', marginTop: 8, padding: '6px', background: 'transparent', border: 'none', color: '#9ca3af', fontSize: 11, cursor: 'pointer' }}>
            ↺ Restart from beginning
          </button>
        </div>
      )}
      {/* Bubble button */}
      <button onClick={() => setExpanded(e => !e)} style={{
        width: 52, height: 52, borderRadius: '50%', background: '#0D1B2A',
        border: '3px solid #C9A84C', color: '#C9A84C', fontSize: 20, cursor: 'pointer',
        display: 'flex', alignItems: 'center', justifyContent: 'center',
        boxShadow: '0 4px 16px rgba(13,27,42,0.3)', flexShrink: 0,
        position: 'relative',
      }}>
        <i className="ti ti-school" />
        <span style={{
          position: 'absolute', top: -4, right: -4, width: 18, height: 18,
          borderRadius: '50%', background: '#C9A84C', color: '#0D1B2A',
          fontSize: 9, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center',
        }}>{currentStep + 1}</span>
      </button>
    </div>
  )
}

// ── DASHBOARD CHECKLIST ────────────────────────────────────────────────────────
function OnboardingChecklist({ completedSteps, onMarkDone, setPage, onOpenTutorial }) {
  const allDone = TUTORIAL_STEPS.every(s => completedSteps.includes(s.id))
  if (allDone) return null
  return (
    <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #f0f0f0', padding: '1.25rem', boxShadow: '0 1px 4px rgba(0,0,0,0.04)', marginBottom: 16 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 700, color: '#0D1B2A' }}>Getting started</div>
          <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>{completedSteps.length} of {TUTORIAL_STEPS.length} steps complete</div>
        </div>
        <button onClick={onOpenTutorial} style={{ fontSize: 11, background: '#0D1B2A', color: '#fff', border: 'none', borderRadius: 8, padding: '6px 12px', cursor: 'pointer', fontWeight: 600 }}>View guide</button>
      </div>
      <div style={{ height: 6, background: '#f3f4f6', borderRadius: 3, marginBottom: 12, overflow: 'hidden' }}>
        <div style={{ height: '100%', width: `${(completedSteps.length / TUTORIAL_STEPS.length) * 100}%`, background: '#0D1B2A', borderRadius: 3, transition: 'width .4s' }} />
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {TUTORIAL_STEPS.map(s => {
          const done = completedSteps.includes(s.id)
          return (
            <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 8, background: done ? '#f0fdf4' : '#fafafa', border: `1px solid ${done ? '#bbf7d0' : '#f0f0f0'}` }}>
              <div style={{ width: 28, height: 28, borderRadius: 8, background: done ? '#16a34a' : s.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <i className={`ti ${done ? 'ti-check' : s.icon}`} style={{ fontSize: 14, color: done ? '#fff' : s.color }} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: done ? '#16a34a' : '#374151', textDecoration: done ? 'line-through' : 'none' }}>{s.title}</div>
              </div>
              {!done && s.page && (
                <button onClick={() => { setPage(s.page); onMarkDone(s.id) }} style={{ fontSize: 10, background: s.bg, color: s.color, border: 'none', borderRadius: 6, padding: '4px 8px', cursor: 'pointer', fontWeight: 600, whiteSpace: 'nowrap' }}>
                  Go →
                </button>
              )}
              {!done && !s.page && (
                <button onClick={() => onMarkDone(s.id)} style={{ fontSize: 10, background: '#f3f4f6', color: '#9ca3af', border: 'none', borderRadius: 6, padding: '4px 8px', cursor: 'pointer' }}>
                  Mark done
                </button>
              )}
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── FORCED PASSWORD CHANGE ────────────────────────────────────────────────────
export function ForcePasswordChange({ account, onChanged }) {
  const [pw, setPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState([])

  const validate = () => {
    const e = []
    if (pw.length < 8) e.push('At least 8 characters')
    if (!/[A-Z]/.test(pw)) e.push('At least one uppercase letter')
    if (!/[a-z]/.test(pw)) e.push('At least one lowercase letter')
    if (!/[0-9]/.test(pw)) e.push('At least one number')
    if (pw !== confirm) e.push('Passwords do not match')
    return e
  }

  const save = () => {
    const e = validate()
    if (e.length > 0) { setErrors(e); return }
    onChanged(pw)
  }

  const checks = [
    ['8+ characters', pw.length >= 8],
    ['Uppercase letter', /[A-Z]/.test(pw)],
    ['Lowercase letter', /[a-z]/.test(pw)],
    ['Number', /[0-9]/.test(pw)],
  ]

  return (
    <div style={{ minHeight: '100vh', background: '#080f17', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem' }}>
      <div style={{ width: '100%', maxWidth: 400 }}>
        <div style={{ textAlign: 'center', marginBottom: '2rem' }}>
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(201,168,76,0.15)', border: '1px solid rgba(201,168,76,0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <i className="ti ti-shield-lock" style={{ fontSize: 20, color: '#C9A84C' }} />
            </div>
          </div>
          <div style={{ color: '#fff', fontSize: 22, fontWeight: 700, marginBottom: 8 }}>Set your password</div>
          <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 13 }}>Your temporary password must be changed before you can continue.</div>
        </div>
        <div style={{ background: '#0f1f2e', borderRadius: 16, padding: '1.75rem', border: '1px solid rgba(255,255,255,0.06)' }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.5)', display: 'block', marginBottom: 6, letterSpacing: '.05em', textTransform: 'uppercase' }}>New password</label>
              <input type="password" placeholder="••••••••" value={pw} onChange={e => setPw(e.target.value)} autoComplete="new-password" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#fff', padding: '11px 14px', fontSize: 14, width: '100%', outline: 'none' }} />
            </div>
            <div>
              <label style={{ fontSize: 12, fontWeight: 600, color: 'rgba(255,255,255,0.5)', display: 'block', marginBottom: 6, letterSpacing: '.05em', textTransform: 'uppercase' }}>Confirm password</label>
              <input type="password" placeholder="••••••••" value={confirm} onChange={e => setConfirm(e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} autoComplete="new-password" style={{ background: 'rgba(255,255,255,0.05)', border: '1px solid rgba(255,255,255,0.1)', borderRadius: 10, color: '#fff', padding: '11px 14px', fontSize: 14, width: '100%', outline: 'none' }} />
            </div>
            {/* Requirements */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
              {checks.map(([label, ok]) => (
                <div key={label} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 11 }}>
                  <div style={{ width: 16, height: 16, borderRadius: '50%', background: ok ? '#16a34a' : 'rgba(255,255,255,0.1)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <i className="ti ti-check" style={{ fontSize: 9, color: '#fff' }} />
                  </div>
                  <span style={{ color: ok ? '#4ade80' : 'rgba(255,255,255,0.35)' }}>{label}</span>
                </div>
              ))}
            </div>
            {errors.length > 0 && (
              <div style={{ background: 'rgba(220,38,38,0.1)', border: '1px solid rgba(220,38,38,0.2)', borderRadius: 8, padding: '10px 12px' }}>
                {errors.map(e => <div key={e} style={{ fontSize: 12, color: '#f87171', marginBottom: 2 }}>{e}</div>)}
              </div>
            )}
            <button onClick={save} style={{ background: '#C9A84C', color: '#0D1B2A', border: 'none', borderRadius: 10, padding: '12px', fontSize: 14, fontWeight: 700, cursor: 'pointer', width: '100%', marginTop: 4 }}>
              Set new password →
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── SIDEBAR NAV ───────────────────────────────────────────────────────────────
function SideNav({ page, setPage, account, employee, currentStatus, onLogout, onRestartTutorial, onOpenMEILeads }) {
  const name = employee ? employee.first : account.username.split('.')[0]
  const initials = employee ? `${employee.first[0]}${employee.last[0]}` : account.username.slice(0,2).toUpperCase()
  const statusColor = STATUS_HEX[currentStatus] || '#9ca3af'
  const statusBg    = STATUS_BG[currentStatus]   || '#f3f4f6'

  const groups = [
    { label: 'Main', items: [
      { id: 'dashboard',    label: 'Dashboard',      icon: 'ti-layout-dashboard' },
      { id: 'my-status',    label: 'My Status',       icon: 'ti-activity' },
    ]},
    { label: 'Appointments', items: [
      { id: 'book-appointment', label: 'Book Appointment', icon: 'ti-calendar-plus' },
      { id: 'my-appointments',  label: 'My Appointments',  icon: 'ti-calendar-event' },
    ]},

    { label: 'Leave', items: [
      { id: 'request',     label: 'Request Leave',   icon: 'ti-calendar-off' },
      { id: 'my-requests', label: 'My Requests',     icon: 'ti-list-check' },
    ]},
    { label: 'Personal', items: [
      { id: 'profile',        label: 'My Profile',     icon: 'ti-user' },
      { id: 'my-payslips',    label: 'My Payslips',    icon: 'ti-file-invoice' },
      { id: 'my-equipment',   label: 'My Equipment',   icon: 'ti-devices' },
      { id: 'documents',      label: 'Documents',      icon: 'ti-files' },
      { id: 'update-profile', label: 'Request Update', icon: 'ti-edit' },
      { id: 'change-password','label': 'Change Password', icon: 'ti-key' },
    ]},
  ]

  return (
    <div className="sidebar" style={{ height: '100vh', position: 'sticky', top: 0 }}>
      {/* Brand */}
      <div style={{ padding: '1rem', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
          <div style={{ width: 30, height: 30, borderRadius: 9, background: 'rgba(201,168,76,0.12)', border: '1px solid rgba(201,168,76,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <i className="ti ti-building-bank" style={{ fontSize: 14, color: 'var(--gold)' }}/>
          </div>
          <div>
            <div style={{ color: 'var(--gold)', fontWeight: 700, fontSize: 10.5, letterSpacing: '.1em', textTransform: 'uppercase', lineHeight: 1 }}>MEI Financial</div>
            <div style={{ color: 'rgba(255,255,255,0.28)', fontSize: 9, marginTop: 2 }}>Worker Portal</div>
          </div>
        </div>
      </div>

      {/* Worker info */}
      <div style={{ padding: '0.85rem 1rem', borderBottom: '1px solid rgba(255,255,255,0.07)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 9, marginBottom: 10 }}>
          <div style={{ width: 34, height: 34, borderRadius: '50%', background: 'linear-gradient(135deg,rgba(24,95,165,0.6),rgba(13,27,42,0.8))', border: '1.5px solid rgba(255,255,255,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 12, flexShrink: 0 }}>{initials}</div>
          <div style={{ overflow: 'hidden' }}>
            <div style={{ fontSize: 12, fontWeight: 600, color: '#fff', textTransform: 'capitalize', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</div>
            <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.3)', marginTop: 1 }}>{account.username}</div>
          </div>
        </div>
        {/* Status pill */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, background: `${statusColor}18`, border: `1px solid ${statusColor}30`, borderRadius: 20, padding: '6px 11px', cursor: 'pointer', transition: 'all .15s' }} onClick={() => setPage('my-status')}>
          <div style={{ width: 7, height: 7, borderRadius: '50%', background: statusColor, flexShrink: 0, boxShadow: `0 0 6px ${statusColor}80` }} />
          <span style={{ fontSize: 11, fontWeight: 600, color: statusColor, flex: 1 }}>{currentStatus || 'Offline'}</span>
          <i className="ti ti-pencil" style={{ fontSize: 9, color: 'rgba(255,255,255,0.3)' }} />
        </div>
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: '0.5rem 0.5rem', overflowY: 'auto' }}>
        {groups.map(g => (
          <div key={g.label} style={{ marginBottom: 2 }}>
            <div className="sidebar-group-label">{g.label}</div>
            {g.items.map(item => (
              <button key={item.id} onClick={() => setPage(item.id)} className={`sidebar-item ${page === item.id ? 'active' : ''}`}>
                <i className={`ti ${item.icon}`} style={{ fontSize: 14, flexShrink: 0, width: 17, textAlign: 'center' }} />
                <span style={{ flex: 1 }}>{item.label}</span>
              </button>
            ))}
          </div>
        ))}
      </nav>

      {/* Bottom actions */}
      <div style={{ padding: '0.75rem', borderTop: '1px solid rgba(255,255,255,0.07)', display: 'flex', flexDirection: 'column', gap: 5 }}>
        {onOpenMEILeads && (
          <button onClick={onOpenMEILeads} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '8px 10px', borderRadius: 'var(--r-md)', border: '1px solid rgba(201,168,76,0.3)', background: 'rgba(201,168,76,0.08)', color: 'var(--gold)', fontSize: 11.5, fontWeight: 700, cursor: 'pointer', transform: 'none', boxShadow: 'none' }}>
            <i className="ti ti-phone-call" style={{ fontSize: 13 }}/>
            <span style={{ flex: 1 }}>MEI Leads</span>
            <i className="ti ti-external-link" style={{ fontSize: 10, opacity: .6 }}/>
          </button>
        )}
        {onRestartTutorial && (
          <button onClick={onRestartTutorial} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px', borderRadius: 'var(--r-md)', border: '1px solid rgba(255,255,255,0.07)', background: 'transparent', color: 'rgba(255,255,255,0.3)', fontSize: 11, cursor: 'pointer', transform: 'none', boxShadow: 'none' }}>
            <i className="ti ti-school" style={{ fontSize: 12, color: 'var(--gold)' }} />
            <span style={{ flex: 1 }}>Tutorial</span>
            <span style={{ fontSize: 9, background: 'rgba(201,168,76,0.2)', color: 'var(--gold)', borderRadius: 4, padding: '1px 5px', fontWeight: 700 }}>?</span>
          </button>
        )}
        <button onClick={onLogout} style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '7px 10px', borderRadius: 'var(--r-md)', border: '1px solid rgba(255,255,255,0.07)', background: 'transparent', color: 'rgba(255,255,255,0.35)', fontSize: 11, cursor: 'pointer', transform: 'none', boxShadow: 'none' }}>
          <i className="ti ti-logout" style={{ fontSize: 13 }} />Sign out
        </button>
      </div>
    </div>
  )
}

// ── MAIN PORTAL ───────────────────────────────────────────────────────────────
export default function WorkerPortal({ account, employee, leaveRequests, setLeaveRequests, companyDocs, onLogout, workerAccounts, setWorkerAccounts, equipment, setEquipment, profileRequests, setProfileRequests, onAudit, workerStatuses, setWorkerStatuses, statusHistory, setStatusHistory, tasks, setTasks, payrollRuns, appointments, setAppointments, meiAppointments = [], availability, onOpenMEILeads }) {
  const [page, setPage] = useState('dashboard')
  // Appointments this worker booked — both in the CRM portal and in MEI Leads
  const myAppointments = [...(appointments || []), ...meiAppointments]
  const tutorialKey = `tutorial_done_${account.id}`
  const [showTutorial, setShowTutorial]   = useState(() => !localStorage.getItem(tutorialKey))
  const [tutorialMinimized, setMinimized] = useState(false)
  const [tutorialStep, setTutorialStep]   = useState(0)
  const [completedSteps, setCompletedSteps] = useState(() => {
    try { return JSON.parse(localStorage.getItem(`tutorial_steps_${account.id}`) || '[]') } catch { return [] }
  })
  const markStepDone = (stepId) => {
    setCompletedSteps(prev => {
      const next = prev.includes(stepId) ? prev : [...prev, stepId]
      localStorage.setItem(`tutorial_steps_${account.id}`, JSON.stringify(next))
      return next
    })
  }
  const completeTutorial = () => {
    localStorage.setItem(tutorialKey, 'true')
    TUTORIAL_STEPS.forEach(s => markStepDone(s.id))
    setShowTutorial(false)
    setMinimized(false)
  }
  const dismissTutorial = () => setShowTutorial(false)
  // Called when user clicks "Go to page" — minimizes to bubble, navigates to page
  const minimizeTutorial = (step) => {
    setTutorialStep(step)
    setShowTutorial(false)
    setMinimized(true)
  }
  // Resume from bubble
  const resumeTutorial = () => {
    setShowTutorial(true)
    setMinimized(false)
  }
  // Restart from scratch
  const restartTutorial = () => {
    setTutorialStep(0)
    setMinimized(false)
    setShowTutorial(true)
    setCompletedSteps([])
    localStorage.removeItem(tutorialKey)
    localStorage.removeItem(`tutorial_steps_${account.id}`)
    setPage('dashboard')
  }
  const tutorialDone = localStorage.getItem(tutorialKey)
  const myRequests   = leaveRequests.filter(r => r.account_id === account.id)
  const myEquipment  = (equipment || []).filter(e => e.emp_id === account.emp_id && !e.returned_date)
  const currentStatus = workerStatuses.find(s => s.worker_id === account.id)?.current_status || 'Offline'

  // Kosovo Law Art. 32, 35, 36 — leave calculation based on start date
  const { canRequestVacation, accrued: annualAccrued, monthsWorked } = calcLeaveEntitlement(employee?.start_date)
  const annualUsed    = myRequests.filter(r => r.request_type === 'vacation' && r.status === 'approved').reduce((s, r) => s + (r.days || 0), 0)
  const annualPending = myRequests.filter(r => r.request_type === 'vacation' && r.status === 'pending').reduce((s, r) => s + (r.days || 0), 0)
  const annualEntitlement = 20 // Art. 32 — 20 working days
  const annualAvailable   = Math.max(0, annualAccrued - annualUsed - annualPending)
  const annualRemaining   = annualAvailable
  const sickUsed = myRequests.filter(r => r.request_type === 'sick_leave' && r.status === 'approved').reduce((s, r) => s + (r.days || 0), 0)

  const myPayslips = (payrollRuns || []).filter(r => r.emp_id && r.sent_to_worker && (r.emp_id === account.emp_id || r.booked_by_user === account.id))

  return (
    <div style={{ display: 'flex', minHeight: '100vh' }}>
      <SideNav page={page} setPage={setPage} account={account} employee={employee} currentStatus={currentStatus} onLogout={onLogout} onRestartTutorial={restartTutorial} onOpenMEILeads={onOpenMEILeads} />
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        {/* Topbar */}
        <div className="topbar">
          <div style={{ color: 'var(--gold)', fontWeight: 700, fontSize: 11, letterSpacing: '.12em', textTransform: 'uppercase', flex: 1 }}>MEI Financial</div>
          <div style={{ color: 'rgba(255,255,255,0.4)', fontSize: 12, fontWeight: 500 }}>Worker Portal</div>
        </div>
        {/* Content */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1.75rem 1.5rem', background: 'var(--bg)', maxWidth: 860 }}>
          {page === 'dashboard'        && <WDashboard account={account} employee={employee} myRequests={myRequests} myEquipment={myEquipment} annualRemaining={annualRemaining} annualUsed={annualUsed} annualPending={annualPending} sickUsed={sickUsed} annualEntitlement={annualEntitlement} annualAccrued={annualAccrued} monthsWorked={monthsWorked} canRequestVacation={canRequestVacation} currentStatus={currentStatus} setPage={setPage} completedSteps={completedSteps} markStepDone={markStepDone} onOpenTutorial={()=>setShowTutorial(true)} />}
          {page === 'my-status'        && <WMyStatus account={account} workerStatuses={workerStatuses} setWorkerStatuses={setWorkerStatuses} statusHistory={statusHistory} setStatusHistory={setStatusHistory} onAudit={onAudit} />}
          {page === 'profile'          && <WProfile account={account} employee={employee} />}
          {page === 'request'          && <WLeaveForm account={account} employee={employee} leaveRequests={leaveRequests} setLeaveRequests={setLeaveRequests} onDone={() => setPage('my-requests')} onAudit={onAudit} annualRemaining={annualRemaining} annualPending={annualPending} annualAccrued={annualAccrued} canRequestVacation={canRequestVacation} monthsWorked={monthsWorked} onCreateTask={setTasks} />}
          {page === 'my-requests'      && <WMyRequests myRequests={myRequests} />}
          {page === 'my-equipment'     && <WMyEquipment myEquipment={myEquipment} equipment={equipment} setEquipment={setEquipment} account={account} onAudit={onAudit} />}
          {page === 'documents'        && <WDocuments companyDocs={companyDocs} />}
          {page === 'update-profile'   && <WProfileUpdateRequest account={account} employee={employee} profileRequests={profileRequests} setProfileRequests={setProfileRequests} onAudit={onAudit} />}
          {page === 'change-password'  && <WChangePassword account={account} workerAccounts={workerAccounts} setWorkerAccounts={setWorkerAccounts} onDone={() => setPage('dashboard')} onAudit={onAudit} />}
          {page === 'my-payslips'      && <WMyPayslips myPayslips={myPayslips} />}
          {page === 'book-appointment' && <WBookAppointment account={account} employee={employee} appointments={myAppointments} availability={availability} onSave={(apt)=>{ setAppointments(p=>[...p,apt]); onAudit('appointment_booked', `${account.username} booked ${apt.prospect_name}`, 'appointment', apt.id) }} onDone={()=>setPage('my-appointments')} />}
          {page === 'my-appointments'  && <WMyAppointments account={account} employee={employee} appointments={myAppointments} />}
        </div>
      </div>
      {!showTutorial && !tutorialDone && tutorialMinimized && (
        <TutorialBubble
          currentStep={tutorialStep}
          totalSteps={TUTORIAL_STEPS.length}
          stepData={TUTORIAL_STEPS[tutorialStep] || TUTORIAL_STEPS[0]}
          onResume={resumeTutorial}
          onDismiss={() => setMinimized(false)}
          onRestart={restartTutorial}
        />
      )}
      {showTutorial && (
        <WorkerTutorial
          completedSteps={completedSteps}
          onComplete={completeTutorial}
          onDismiss={dismissTutorial}
          onMinimize={minimizeTutorial}
          setPage={setPage}
          startAtStep={tutorialStep}
        />
      )}
    </div>
  )
}

// ── SECTION HEADER ────────────────────────────────────────────────────────────
function SH({ title, sub }) {
  return (
    <div style={{ marginBottom: '1.5rem' }}>
      <h2 style={{ fontSize: 20, fontWeight: 700, color: '#0D1B2A', margin: 0, marginBottom: sub ? 4 : 0 }}>{title}</h2>
      {sub && <p style={{ fontSize: 13, color: '#9ca3af', margin: 0 }}>{sub}</p>}
    </div>
  )
}

function WCard({ children, style }) {
  return (
    <div style={{ background: '#fff', borderRadius: 14, border: '1px solid #f0f0f0', padding: '1.25rem', boxShadow: '0 1px 4px rgba(0,0,0,0.04)', ...style }}>
      {children}
    </div>
  )
}

// ── DASHBOARD ─────────────────────────────────────────────────────────────────
function WDashboard({ account, employee, myRequests, myEquipment, annualRemaining, annualUsed, annualPending, sickUsed, annualEntitlement, annualAccrued, monthsWorked, canRequestVacation, currentStatus, setPage, completedSteps, markStepDone, onOpenTutorial }) {
  const hour = new Date().getHours()
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening'
  const name = employee ? employee.first : account.username.split('.')[0]
  const pending  = myRequests.filter(r => r.status === 'pending').length
  const approved = myRequests.filter(r => r.status === 'approved').length
  const statusColor = STATUS_HEX[currentStatus] || '#9ca3af'
  const statusBg    = STATUS_BG[currentStatus]   || '#f3f4f6'
  const leavePct = Math.max(0, Math.round((annualRemaining / annualEntitlement) * 100))

  const quickActions = [
    { label: 'Book appointment', icon: 'ti-calendar-plus', color: '#185FA5', bg: '#dbeafe', page: 'book-appointment' },
    { label: 'Request leave',    icon: 'ti-calendar-off',  color: '#16a34a', bg: '#dcfce7', page: 'request' },
    { label: 'Change status',    icon: 'ti-activity',      color: '#7c3aed', bg: '#ede9fe', page: 'my-status' },
    { label: 'My profile',       icon: 'ti-user',          color: '#d97706', bg: '#fef3c7', page: 'profile' },
  ]

  return (
    <div>
      {/* Greeting */}
      <div style={{ marginBottom: '1.5rem' }}>
        <div style={{ fontSize: 24, fontWeight: 700, color: '#0D1B2A' }}>{greeting}, {name} 👋</div>
        <div style={{ fontSize: 13, color: '#9ca3af', marginTop: 4 }}>{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</div>
      </div>

      {/* Status card */}
      <WCard style={{ marginBottom: 16, background: statusBg, border: `1px solid ${statusColor}25` }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
          <div style={{ width: 44, height: 44, borderRadius: 12, background: statusColor, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <i className={`ti ${STATUS_ICONS[currentStatus] || 'ti-circle'}`} style={{ fontSize: 22, color: '#fff' }} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 11, fontWeight: 600, color: statusColor, textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 2 }}>Current status</div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#0D1B2A' }}>{currentStatus}</div>
          </div>
          <button onClick={() => setPage('my-status')} style={{ background: statusColor, color: '#fff', border: 'none', borderRadius: 8, padding: '8px 14px', fontSize: 12, fontWeight: 600, cursor: 'pointer' }}>
            Change
          </button>
        </div>
      </WCard>

      {/* Stats row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 16 }}>
        {[
          { label: 'Leave remaining', value: annualRemaining, unit: 'days', color: annualRemaining <= 5 ? '#dc2626' : '#0891b2', icon: 'ti-beach' },
          { label: 'Pending requests', value: pending, unit: '', color: pending > 0 ? '#d97706' : '#9ca3af', icon: 'ti-clock' },
          { label: 'Equipment assigned', value: myEquipment.length, unit: '', color: '#7c3aed', icon: 'ti-devices' },
        ].map(s => (
          <WCard key={s.label} style={{ textAlign: 'center', padding: '1rem' }}>
            <i className={`ti ${s.icon}`} style={{ fontSize: 22, color: s.color, display: 'block', marginBottom: 8 }} />
            <div style={{ fontSize: 26, fontWeight: 800, color: s.color, lineHeight: 1 }}>{s.value}</div>
            <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 4 }}>{s.label}</div>
          </WCard>
        ))}
      </div>

      {/* Leave bar — Kosovo Law */}
      <WCard style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#374151' }}>Annual Leave — {new Date().getFullYear()}</div>
            <div style={{ fontSize: 10, color: '#9ca3af', marginTop: 1 }}>Kosovo Law Art. 32 · 20 working days · Accrues 1.5 days/month</div>
          </div>
          <div style={{ textAlign: 'right' }}>
            <div style={{ fontSize: 11, color: '#9ca3af' }}>{monthsWorked} month{monthsWorked!==1?'s':''} worked</div>
          </div>
        </div>
        {!canRequestVacation ? (
          <div style={{ background: '#fef3c7', border: '1px solid #fbbf2420', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: '#d97706', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 6 }}>
            <i className="ti ti-clock" style={{ flexShrink: 0 }} />
            <span>Annual leave available after <strong>6 months</strong> of employment (Art. 35). You are currently accruing <strong>{annualAccrued} days</strong> — eligible in {6 - monthsWorked} more month{(6-monthsWorked)!==1?'s':''}.</span>
          </div>
        ) : null}
        <div style={{ height: 8, background: '#f3f4f6', borderRadius: 4, overflow: 'hidden', marginBottom: 10 }}>
          <div style={{ height: '100%', width: `${Math.round((annualAccrued / 20) * 100)}%`, background: annualAccrued <= 5 ? '#dc2626' : '#7c3aed', borderRadius: 4, transition: 'width .5s' }} />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 8, fontSize: 11 }}>
          {[
            ['Accrued', annualAccrued, '#7c3aed'],
            ['Used', annualUsed, '#374151'],
            ['Pending', annualPending, '#d97706'],
            ['Available', Math.max(0, annualAccrued - annualUsed - annualPending), '#16a34a'],
          ].map(([l,v,col]) => (
            <div key={l} style={{ textAlign: 'center', background: '#fafafa', borderRadius: 6, padding: '6px 4px' }}>
              <div style={{ fontSize: 18, fontWeight: 800, color: col }}>{v}</div>
              <div style={{ color: '#9ca3af', fontSize: 10 }}>{l}</div>
            </div>
          ))}
        </div>
      </WCard>

      {/* Onboarding checklist */}
      {completedSteps && <OnboardingChecklist completedSteps={completedSteps} onMarkDone={markStepDone} setPage={setPage} onOpenTutorial={onOpenTutorial} />}

      {/* Quick actions */}
      <div style={{ fontSize: 11, fontWeight: 700, color: '#c4c4c4', letterSpacing: '.1em', textTransform: 'uppercase', marginBottom: 10 }}>Quick actions</div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 10 }}>
        {quickActions.map(a => (
          <button key={a.label} onClick={() => setPage(a.page)} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '1rem', borderRadius: 12, border: '1px solid #f0f0f0', background: '#fff', cursor: 'pointer', textAlign: 'left', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: a.bg, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <i className={`ti ${a.icon}`} style={{ fontSize: 18, color: a.color }} />
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>{a.label}</div>
          </button>
        ))}
      </div>
    </div>
  )
}

// ── MY STATUS ─────────────────────────────────────────────────────────────────
function WMyStatus({ account, workerStatuses, setWorkerStatuses, statusHistory, setStatusHistory, onAudit }) {
  const current = workerStatuses.find(s => s.worker_id === account.id)
  const [selected, setSelected] = useState(current?.current_status || 'Offline')
  const [saved, setSaved] = useState(false)
  const myHistory = statusHistory.filter(h => h.worker_id === account.id).sort((a, b) => b.changed_at > a.changed_at ? 1 : -1).slice(0, 8)

  const save = () => {
    const now = new Date().toISOString()
    const old_status = current?.current_status || 'Offline'
    const duration_s = current?.updated_at ? Math.floor((Date.now() - new Date(current.updated_at)) / 1000) : null
    setWorkerStatuses(p => {
      const ex = p.find(s => s.worker_id === account.id)
      if (ex) return p.map(s => s.worker_id === account.id ? { ...s, current_status: selected, note: '', updated_at: now } : s)
      return [...p, { worker_id: account.id, username: account.username, current_status: selected, note: '', updated_at: now }]
    })
    setStatusHistory(p => [{ id: Date.now(), worker_id: account.id, old_status, new_status: selected, changed_at: now, duration_s }, ...p])
    onAudit('leave_submitted', `${account.username} changed status to ${selected}`, 'worker_status', account.id)
    setSaved(true); setTimeout(() => setSaved(false), 1500)
  }

  return (
    <div>
      <SH title="My Status" sub="Let your team know what you're doing right now" />
      <WCard style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 14 }}>Select your current status</div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 8, marginBottom: 16 }}>
          {WORKER_STATUSES.map(s => {
            const active = selected === s
            const col = STATUS_HEX[s] || '#9ca3af'
            const bg  = STATUS_BG[s]  || '#f3f4f6'
            return (
              <button key={s} onClick={() => setSelected(s)} style={{
                display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px',
                borderRadius: 10, border: `2px solid ${active ? col : '#f0f0f0'}`,
                background: active ? bg : '#fff', cursor: 'pointer', textAlign: 'left',
                transition: 'all .12s',
              }}>
                <i className={`ti ${STATUS_ICONS[s] || 'ti-circle'}`} style={{ fontSize: 16, color: active ? col : '#d1d5db', flexShrink: 0 }} />
                <span style={{ fontSize: 12, fontWeight: active ? 700 : 400, color: active ? col : '#6b7280' }}>{s}</span>
              </button>
            )
          })}
        </div>
        <button onClick={save} style={{ background: saved ? '#16a34a' : '#0D1B2A', color: '#fff', border: 'none', borderRadius: 10, padding: '11px 24px', fontSize: 13, fontWeight: 600, cursor: 'pointer', transition: 'all .2s' }}>
          {saved ? '✓ Status updated' : 'Update status'}
        </button>
      </WCard>
      {myHistory.length > 0 && (
        <WCard>
          <div style={{ fontSize: 12, fontWeight: 600, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '.06em', marginBottom: 12 }}>Recent history</div>
          {myHistory.map(h => {
            const col = STATUS_HEX[h.new_status] || '#9ca3af'
            const bg  = STATUS_BG[h.new_status]  || '#f3f4f6'
            return (
              <div key={h.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '7px 0', borderBottom: '1px solid #f5f5f5' }}>
                <div style={{ fontSize: 11, color: '#c4c4c4', width: 40, flexShrink: 0 }}>{h.changed_at?.split('T')[1]?.slice(0, 5)}</div>
                <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 20, background: bg, color: col }}>{h.new_status}</span>
                {h.duration_s && <span style={{ fontSize: 10, color: '#c4c4c4' }}>{Math.floor(h.duration_s / 60)}m in prev</span>}
              </div>
            )
          })}
        </WCard>
      )}
    </div>
  )
}

// ── PROFILE ───────────────────────────────────────────────────────────────────
function WProfile({ account, employee }) {
  if (!employee) return <div style={{ textAlign: 'center', padding: '3rem', color: '#9ca3af', fontSize: 13 }}>Profile not linked yet. Contact your manager.</div>
  const rows = [['Full name', `${employee.first} ${employee.last}`], ['Employee ID', employee.employee_id], ['Job title', employee.job_title || '—'], ['Department', employee.department || '—'], ['Shift', employee.shift], ['Start date', fmtDate(employee.start_date)], ['Status', employee.status]]
  return (
    <div>
      <SH title="My Profile" />
      <WCard>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, paddingBottom: 16, borderBottom: '1px solid #f5f5f5', marginBottom: 16 }}>
          <div style={{ width: 56, height: 56, borderRadius: 14, background: 'linear-gradient(135deg, #0D1B2A, #185FA5)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 800, fontSize: 18 }}>{employee.first[0]}{employee.last[0]}</div>
          <div>
            <div style={{ fontSize: 18, fontWeight: 700, color: '#0D1B2A' }}>{employee.first} {employee.last}</div>
            <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 2 }}>{employee.job_title} · {employee.employee_id}</div>
          </div>
        </div>
        {rows.map(([label, value]) => (
          <div key={label} style={{ display: 'flex', padding: '10px 0', borderBottom: '1px solid #f9f9f9' }}>
            <div style={{ fontSize: 12, color: '#9ca3af', width: 140, flexShrink: 0 }}>{label}</div>
            <div style={{ fontSize: 13, fontWeight: 500, color: '#374151' }}>{value || '—'}</div>
          </div>
        ))}
      </WCard>
    </div>
  )
}

// ── LEAVE FORM ────────────────────────────────────────────────────────────────
function WLeaveForm({ account, employee, leaveRequests, setLeaveRequests, onDone, onAudit, annualRemaining, annualPending, annualAccrued, canRequestVacation, monthsWorked, onCreateTask }) {
  const [type, setType] = useState('vacation')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [note, setNote] = useState('')
  const [docUrl, setDocUrl] = useState('')
  const [errors, setErrors] = useState({})
  const [saved, setSaved] = useState(false)
  const days = startDate && endDate ? Math.ceil((new Date(endDate) - new Date(startDate)) / 86400000) + 1 : 0
  const wouldExceed = type === 'vacation' && days > (annualRemaining - annualPending)

  const types = LEAVE_TYPES_KOS

  const selectedType = types.find(t => t.value === type) || types[0]
  const isVacation = type === 'vacation'
  const available  = Math.max(0, annualAccrued - annualPending - (annualAccrued - annualRemaining - annualPending))
  const wouldExceedVacation = isVacation && days > available

  const save = () => {
    const e = {}
    if (!startDate) e.startDate = 'Required'
    if (!endDate) e.endDate = 'Required'
    if (startDate && endDate && new Date(endDate) < new Date(startDate)) e.endDate = 'End must be after start'
    // Kosovo Art. 35 — block vacation before 6 months
    if (isVacation && !canRequestVacation) e.type = `Annual leave requires 6 months employment (Art. 35). You have ${monthsWorked} months.`
    // Check max days per type
    if (selectedType.maxDays && days > selectedType.maxDays && !isVacation) e.days = `Maximum ${selectedType.maxDays} days for ${selectedType.labelShort} (Kosovo Law ${selectedType.law.split('—')[0].trim()})`
    if (wouldExceedVacation) e.days = `Exceeds your available balance (${available} days accrued)`
    setErrors(e)
    if (Object.keys(e).length) return
    const req = { id: nextId(leaveRequests), account_id: account.id, emp_id: account.emp_id, emp_name: employee ? `${employee.first} ${employee.last}` : account.username, request_type: type, start_date: startDate, end_date: endDate, days, notes: note.trim(), document_url: docUrl.trim(), status: 'pending', manager_note: '', reviewed_by: null, reviewed_at: null, created_at: todayStr() }
    setLeaveRequests(p => [...p, req])
    onAudit('leave_submitted', `${req.emp_name} submitted ${type.replace('_', ' ')}: ${fmtDate(startDate)} – ${fmtDate(endDate)} (${days} days)`, 'leave_request', req.id)
    if (onCreateTask) {
      const empName = employee ? `${employee.first} ${employee.last}` : account.username
      onCreateTask(p => [...p, { id: Date.now(), title: `Review ${type.replace('_', ' ')} request — ${empName} (${fmtDate(startDate)} to ${fmtDate(endDate)}, ${days} day${days !== 1 ? 's' : ''})`, note: note.trim() || 'Submitted via worker portal', due_date: startDate, due_time: '09:00', priority: 'High', status: 'Not started', emp_id: account.emp_id || '', created_by: account.username, created_at: todayStr(), type: 'leave_review', ref_id: req.id }])
    }
    setSaved(true); setTimeout(() => { setSaved(false); onDone() }, 1200)
  }

  return (
    <div>
      <SH title="Request Leave" sub="Select the type and dates for your leave request" />
      <WCard style={{ marginBottom: 14 }}>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 8, marginBottom: 16 }}>
          {types.map(t => {
            const blocked = t.value === 'vacation' && !canRequestVacation
            return (
              <button key={t.value} onClick={() => !blocked && setType(t.value)} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, padding: '10px 12px', borderRadius: 10, border: `2px solid ${type === t.value ? t.color : '#f0f0f0'}`, background: type === t.value ? t.bg : '#fff', cursor: blocked ? 'not-allowed' : 'pointer', textAlign: 'left', opacity: blocked ? 0.5 : 1 }}>
                <i className={`ti ${t.icon}`} style={{ fontSize: 16, color: type === t.value ? t.color : '#d1d5db', marginTop: 2, flexShrink: 0 }} />
                <div>
                  <div style={{ fontSize: 12, fontWeight: type === t.value ? 700 : 400, color: type === t.value ? t.color : '#6b7280' }}>{t.labelShort}</div>
                  <div style={{ fontSize: 9, color: '#9ca3af', marginTop: 1 }}>{t.law}</div>
                </div>
              </button>
            )
          })}
        </div>
        {/* Selected type info */}
        {selectedType && (
          <div style={{ background: selectedType.bg, border: `1px solid ${selectedType.color}20`, borderRadius: 8, padding: '8px 12px', fontSize: 11, color: selectedType.color, marginBottom: 14, display: 'flex', alignItems: 'flex-start', gap: 6 }}>
            <i className="ti ti-info-circle" style={{ flexShrink: 0, marginTop: 1 }} />
            <div>
              <strong>{selectedType.law}</strong>
              {selectedType.note && <div style={{ marginTop: 2, color: '#6b7280' }}>{selectedType.note}</div>}
              {type === 'vacation' && <div style={{ marginTop: 2, fontWeight: 600 }}>You have {available} days available ({annualAccrued} accrued, {annualAccrued - available} used/pending).</div>}
              {errors.type && <div style={{ marginTop: 2, color: '#dc2626', fontWeight: 600 }}>{errors.type}</div>}
            </div>
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
          <div>
            <label style={{ fontSize: 11, fontWeight: 600, color: '#9ca3af', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.05em' }}>Start date *</label>
            <input type="date" value={startDate} onChange={e => setStartDate(e.target.value)} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: `1px solid ${errors.startDate ? '#dc2626' : '#e5e7eb'}`, fontSize: 13, outline: 'none' }} />
            {errors.startDate && <div style={{ fontSize: 11, color: '#dc2626', marginTop: 3 }}>{errors.startDate}</div>}
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 600, color: '#9ca3af', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.05em' }}>End date *</label>
            <input type="date" value={endDate} onChange={e => setEndDate(e.target.value)} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: `1px solid ${errors.endDate ? '#dc2626' : '#e5e7eb'}`, fontSize: 13, outline: 'none' }} />
            {errors.endDate && <div style={{ fontSize: 11, color: '#dc2626', marginTop: 3 }}>{errors.endDate}</div>}
          </div>
        </div>
        {days > 0 && (
          <div style={{ background: (wouldExceedVacation || errors.days) ? '#fee2e2' : '#dbeafe', borderRadius: 8, padding: '8px 12px', fontSize: 12, color: (wouldExceedVacation || errors.days) ? '#dc2626' : '#1d4ed8', marginBottom: 12 }}>
            {(wouldExceedVacation || errors.days) ? `⚠ ${errors.days || 'Exceeds your available balance'}` : `✓ ${days} day${days !== 1 ? 's' : ''} — ${fmtDate(startDate)} to ${fmtDate(endDate)}`}
          </div>
        )}
        <div style={{ marginBottom: 12 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: '#9ca3af', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.05em' }}>Notes (optional)</label>
          <textarea placeholder="Any additional context..." value={note} onChange={e => setNote(e.target.value)} rows={2} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 13, outline: 'none', resize: 'vertical' }} />
        </div>
        {type === 'sick_leave' && (
          <div style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: '#9ca3af', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.05em' }}>Document URL (optional)</label>
            <input placeholder="Link to medical certificate if available" value={docUrl} onChange={e => setDocUrl(e.target.value)} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 13, outline: 'none' }} />
          </div>
        )}
        <button onClick={save} style={{ background: saved ? '#16a34a' : '#0D1B2A', color: '#fff', border: 'none', borderRadius: 10, padding: '12px 24px', fontSize: 13, fontWeight: 600, cursor: 'pointer', width: '100%' }}>
          {saved ? '✓ Request submitted!' : 'Submit request'}
        </button>
      </WCard>
    </div>
  )
}

// ── MY REQUESTS ───────────────────────────────────────────────────────────────
function WMyRequests({ myRequests }) {
  const TYPE_LABEL = { vacation: 'Vacation', sick_leave: 'Sick leave', unpaid_leave: 'Unpaid leave', other: 'Other' }
  const STATUS_STYLE = { pending: { color: '#d97706', bg: '#fef3c7' }, approved: { color: '#16a34a', bg: '#dcfce7' }, rejected: { color: '#dc2626', bg: '#fee2e2' } }
  return (
    <div>
      <SH title="My Requests" sub="All your leave and vacation requests" />
      {myRequests.length === 0 ? (
        <WCard style={{ textAlign: 'center', padding: '3rem' }}>
          <i className="ti ti-list-check" style={{ fontSize: 40, color: '#e5e7eb', display: 'block', marginBottom: 12 }} />
          <div style={{ fontSize: 14, fontWeight: 600, color: '#9ca3af' }}>No requests yet</div>
        </WCard>
      ) : [...myRequests].reverse().map(r => {
        const ss = STATUS_STYLE[r.status] || STATUS_STYLE.pending
        return (
          <WCard key={r.id} style={{ marginBottom: 10, borderLeft: `4px solid ${ss.color}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 8 }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20, background: '#f3f4f6', color: '#374151' }}>{TYPE_LABEL[r.request_type] || r.request_type}</span>
                <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20, background: ss.bg, color: ss.color }}>{r.status.charAt(0).toUpperCase() + r.status.slice(1)}</span>
              </div>
              <span style={{ fontSize: 11, color: '#c4c4c4' }}>{fmtDate(r.created_at)}</span>
            </div>
            <div style={{ fontSize: 13, fontWeight: 600, color: '#374151' }}>{fmtDate(r.start_date)} → {fmtDate(r.end_date)} <span style={{ fontWeight: 400, color: '#9ca3af', fontSize: 12 }}>({r.days} day{r.days !== 1 ? 's' : ''})</span></div>
            {r.notes && <div style={{ fontSize: 12, color: '#9ca3af', marginTop: 4 }}>{r.notes}</div>}
            {r.manager_note && <div style={{ marginTop: 8, background: r.status === 'approved' ? '#dcfce7' : '#fee2e2', borderRadius: 8, padding: '6px 10px', fontSize: 12, color: r.status === 'approved' ? '#16a34a' : '#dc2626' }}>Manager: {r.manager_note}</div>}
          </WCard>
        )
      })}
    </div>
  )
}

// ── MY EQUIPMENT ──────────────────────────────────────────────────────────────
function WMyEquipment({ myEquipment, equipment, setEquipment, account, onAudit }) {
  const acknowledge = id => {
    setEquipment(p => p.map(e => e.id === id ? { ...e, acknowledged: true, acknowledged_at: new Date().toISOString() } : e))
    onAudit('equipment_acknowledged', `${account.username} acknowledged equipment`, 'equipment', id)
  }
  return (
    <div>
      <SH title="My Equipment" sub="Company assets assigned to you" />
      {myEquipment.length === 0 ? (
        <WCard style={{ textAlign: 'center', padding: '3rem' }}>
          <i className="ti ti-devices" style={{ fontSize: 40, color: '#e5e7eb', display: 'block', marginBottom: 12 }} />
          <div style={{ fontSize: 14, fontWeight: 600, color: '#9ca3af' }}>No equipment assigned</div>
        </WCard>
      ) : myEquipment.map(item => (
        <WCard key={item.id} style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#0D1B2A', marginBottom: 4 }}>{item.name}</div>
              <div style={{ fontSize: 11, color: '#9ca3af', marginBottom: 2 }}>{item.type}{item.serial ? ` · ${item.serial}` : ''}</div>
              <div style={{ fontSize: 12, color: '#6b7280' }}>Condition: <strong>{item.condition_on_assignment || item.condition}</strong>{item.assigned_date ? ` · Since ${fmtDate(item.assigned_date)}` : ''}</div>
              {(item.documents || []).filter(d => d.visibility === 'assigned_worker').map(d => (
                <a key={d.id} href={d.file_url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 11, color: '#185FA5', display: 'flex', alignItems: 'center', gap: 4, marginTop: 6 }}>
                  <i className="ti ti-paperclip" style={{ fontSize: 11 }} />{d.doc_type}
                </a>
              ))}
            </div>
            {item.acknowledged ? (
              <span style={{ fontSize: 11, fontWeight: 600, background: '#dcfce7', color: '#16a34a', padding: '5px 12px', borderRadius: 20, whiteSpace: 'nowrap' }}>✓ Acknowledged</span>
            ) : (
              <button onClick={() => acknowledge(item.id)} style={{ fontSize: 12, fontWeight: 600, background: '#0D1B2A', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 14px', cursor: 'pointer', whiteSpace: 'nowrap' }}>Acknowledge</button>
            )}
          </div>
        </WCard>
      ))}
    </div>
  )
}

// ── DOCUMENTS ─────────────────────────────────────────────────────────────────
function WDocuments({ companyDocs }) {
  return (
    <div>
      <SH title="Documents" sub="Company policies and guidelines" />
      {companyDocs.length === 0 ? (
        <WCard style={{ textAlign: 'center', padding: '3rem' }}>
          <i className="ti ti-files" style={{ fontSize: 40, color: '#e5e7eb', display: 'block', marginBottom: 12 }} />
          <div style={{ fontSize: 14, fontWeight: 600, color: '#9ca3af' }}>No documents published yet</div>
        </WCard>
      ) : companyDocs.map(doc => (
        <WCard key={doc.id} style={{ marginBottom: 10, display: 'flex', alignItems: 'flex-start', gap: 14 }}>
          <div style={{ width: 40, height: 40, borderRadius: 10, background: '#dbeafe', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
            <i className="ti ti-file-description" style={{ fontSize: 20, color: '#185FA5' }} />
          </div>
          <div style={{ flex: 1 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#374151', marginBottom: 4 }}>{doc.title}</div>
            <div style={{ fontSize: 12, color: '#9ca3af', lineHeight: 1.5 }}>{doc.description}</div>
            {doc.file_url && <a href={doc.file_url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: '#185FA5', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 4, marginTop: 8 }}><i className="ti ti-download" />Download</a>}
          </div>
        </WCard>
      ))}
    </div>
  )
}

// ── PROFILE UPDATE REQUEST ────────────────────────────────────────────────────
function WProfileUpdateRequest({ account, employee, profileRequests, setProfileRequests, onAudit }) {
  const [form, setForm] = useState({ phone: '', address: '', emergency_contact: '', emergency_phone: '', personal_email: '', note: '' })
  const [saved, setSaved] = useState(false)
  const setF = k => e => setForm(p => ({ ...p, [k]: e.target.value }))
  const myReqs = (profileRequests || []).filter(r => r.account_id === account.id)
  const submit = () => {
    const hasChanges = Object.entries(form).some(([k, v]) => k !== 'note' && v.trim())
    if (!hasChanges) { alert('Fill at least one field.'); return }
    const req = { id: nextId(profileRequests || []), account_id: account.id, emp_id: account.emp_id, emp_name: employee ? `${employee.first} ${employee.last}` : account.username, ...form, status: 'pending', created_at: todayStr() }
    setProfileRequests(p => [...(p || []), req])
    onAudit('profile_update_requested', `${req.emp_name} requested profile update`, 'profile_request', req.id)
    setForm({ phone: '', address: '', emergency_contact: '', emergency_phone: '', personal_email: '', note: '' })
    setSaved(true); setTimeout(() => setSaved(false), 2000)
  }
  const fields = [['Phone number', 'phone', 'text', '+383 44 ...'], ['Personal email', 'personal_email', 'email', 'new@email.com'], ['Address', 'address', 'text', 'Street, City, Country'], ['Emergency contact', 'emergency_contact', 'text', 'Full name'], ['Emergency phone', 'emergency_phone', 'text', '+383 44 ...']]
  return (
    <div>
      <SH title="Request Profile Update" sub="Submit changes for manager review" />
      <WCard style={{ marginBottom: 14 }}>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
          {fields.map(([label, key, type, placeholder]) => (
            <div key={key} style={{ gridColumn: key === 'address' ? '1/-1' : undefined }}>
              <label style={{ fontSize: 11, fontWeight: 600, color: '#9ca3af', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.05em' }}>{label}</label>
              <input type={type} placeholder={placeholder} value={form[key]} onChange={setF(key)} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 13, outline: 'none' }} />
            </div>
          ))}
          <div style={{ gridColumn: '1/-1' }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: '#9ca3af', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.05em' }}>Note to manager</label>
            <textarea placeholder="Why you're requesting this change..." value={form.note} onChange={setF('note')} rows={2} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 13, outline: 'none', resize: 'vertical' }} />
          </div>
        </div>
        <button onClick={submit} style={{ background: saved ? '#16a34a' : '#0D1B2A', color: '#fff', border: 'none', borderRadius: 10, padding: '12px 24px', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
          {saved ? '✓ Request submitted!' : 'Submit request'}
        </button>
      </WCard>
    </div>
  )
}

// ── CHANGE PASSWORD ───────────────────────────────────────────────────────────
function WChangePassword({ account, workerAccounts, setWorkerAccounts, onDone, onAudit }) {
  const [current, setCurrent] = useState('')
  const [pw, setPw] = useState('')
  const [confirm, setConfirm] = useState('')
  const [errors, setErrors] = useState([])
  const [saved, setSaved] = useState(false)
  const save = () => {
    const e = []
    const acc = workerAccounts.find(a => a.id === account.id)
    if (acc?.password !== current) e.push('Current password incorrect')
    if (pw.length < 8) e.push('At least 8 characters')
    if (!/[A-Z]/.test(pw)) e.push('Uppercase letter required')
    if (!/[a-z]/.test(pw)) e.push('Lowercase letter required')
    if (!/[0-9]/.test(pw)) e.push('Number required')
    if (pw !== confirm) e.push('Passwords do not match')
    setErrors(e)
    if (e.length) return
    setWorkerAccounts(p => p.map(a => a.id === account.id ? { ...a, password: pw, must_change_password: false } : a))
    // Sync to shared lead_workers so MEI Leads login matches
    if (account.username) {
      db.getAll('lead_workers', { eq: ['username', account.username] }).then(existing => {
        if (existing.length) db.update('lead_workers', existing[0].id, { password: pw })
      }).catch(()=>{})
    }
    onAudit('password_changed', `${account.username} changed password`, 'worker_account', account.id)
    setSaved(true); setTimeout(() => { setSaved(false); onDone() }, 1200)
  }
  return (
    <div>
      <SH title="Change Password" />
      <WCard style={{ maxWidth: 420 }}>
        {[['Current password', current, setCurrent], ['New password', pw, setPw], ['Confirm new password', confirm, setConfirm]].map(([label, val, setter]) => (
          <div key={label} style={{ marginBottom: 12 }}>
            <label style={{ fontSize: 11, fontWeight: 600, color: '#9ca3af', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.05em' }}>{label}</label>
            <input type="password" placeholder="••••••••" value={val} onChange={e => setter(e.target.value)} onKeyDown={e => e.key === 'Enter' && save()} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 13, outline: 'none' }} />
          </div>
        ))}
        {errors.length > 0 && <div style={{ background: '#fee2e2', borderRadius: 8, padding: '10px 12px', marginBottom: 12 }}>{errors.map(e => <div key={e} style={{ fontSize: 12, color: '#dc2626' }}>{e}</div>)}</div>}
        <button onClick={save} style={{ background: saved ? '#16a34a' : '#0D1B2A', color: '#fff', border: 'none', borderRadius: 10, padding: '12px 24px', fontSize: 13, fontWeight: 600, cursor: 'pointer', width: '100%' }}>
          {saved ? '✓ Password updated!' : 'Update password'}
        </button>
      </WCard>
    </div>
  )
}

// ── BOOK APPOINTMENT ──────────────────────────────────────────────────────────
function getSlots(availability, dateStr) {
  const date = new Date(dateStr + 'T00:00:00')
  const dayOfWeek = date.getDay()
  if (!availability?.available_days?.includes(dayOfWeek)) return []
  if ((availability.blocked_dates || []).includes(dateStr)) return []
  const dur = availability.meeting_duration || 30
  const buf = availability.buffer_minutes || 10
  const [sh, sm] = (availability.start_time || '09:00').split(':').map(Number)
  const [eh, em] = (availability.end_time   || '18:00').split(':').map(Number)
  const slots = []
  let cur = sh * 60 + sm
  while (cur + dur <= eh * 60 + em) {
    const s = `${String(Math.floor(cur/60)).padStart(2,'0')}:${String(cur%60).padStart(2,'0')}`
    const e = `${String(Math.floor((cur+dur)/60)).padStart(2,'0')}:${String((cur+dur)%60).padStart(2,'0')}`
    const blocked = (availability.blocked_slots || []).some(b => b.date === dateStr && b.start <= s && b.end > s)
    if (!blocked) slots.push({ start: s, end: e })
    cur += dur + buf
  }
  return slots
}

function WBookAppointment({ account, employee, appointments, availability, onSave, onDone }) {
  const today = todayStr()
  const [form, setForm] = useState({ prospect_name: '', phone: '', email: '', state: 'Florida', appointment_type: APPOINTMENT_TYPES[0], appointment_date: today, start_time: '', notes: '', source: 'JustCall' })
  const [errors, setErrors] = useState({})
  const [saved, setSaved] = useState(false)
  const setF = k => e => { setForm(p => ({ ...p, [k]: e.target.value })); setErrors(p => ({ ...p, [k]: '' })) }
  const slots = getSlots(availability || {}, form.appointment_date)
  const taken = a => a.appointment_date === form.appointment_date && a.status !== 'Cancelled'
  const available = slots.filter(s => !appointments.some(a => taken(a) && a.start_time === s.start))
  const submit = () => {
    const e = {}
    if (!form.prospect_name.trim()) e.prospect_name = 'Required'
    if (!form.phone.trim()) e.phone = 'Required'
    if (!form.appointment_date || form.appointment_date < today) e.appointment_date = 'Cannot book in the past'
    if (!form.start_time) e.start_time = 'Select a time slot'
    if (appointments.some(a => taken(a) && a.start_time === form.start_time)) e.start_time = 'Slot just taken — pick another'
    setErrors(e)
    if (Object.keys(e).length) return
    const slot = slots.find(s => s.start === form.start_time)
    const apt = { ...form, id: Date.now(), end_time: slot?.end || '', status: 'Scheduled', booked_by: `${employee?.first || ''} ${employee?.last || ''}`.trim() || account.username, booked_by_user: account.id, timezone: availability?.timezone || 'America/New_York', created_at: today, updated_at: today }
    onSave(apt); setSaved(true); setTimeout(() => { setSaved(false); onDone() }, 1500)
  }
  return (
    <div>
      <SH title="Book Appointment" sub="Schedule a prospect with Emanuel" />
      <WCard>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
          {[['Prospect name *', 'prospect_name', 'text', 'Full name'], ['Phone number *', 'phone', 'text', '+1 305 ...'], ['Email', 'email', 'email', 'prospect@email.com']].map(([label, key, type, ph]) => (
            <div key={key}>
              <label style={{ fontSize: 11, fontWeight: 600, color: '#9ca3af', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.05em' }}>{label}</label>
              <input type={type} placeholder={ph} value={form[key]} onChange={setF(key)} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: `1px solid ${errors[key] ? '#dc2626' : '#e5e7eb'}`, fontSize: 13, outline: 'none' }} />
              {errors[key] && <div style={{ fontSize: 11, color: '#dc2626', marginTop: 3 }}>{errors[key]}</div>}
            </div>
          ))}
          <div>
            <label style={{ fontSize: 11, fontWeight: 600, color: '#9ca3af', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.05em' }}>State</label>
            <select value={form.state} onChange={setF('state')} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 13, outline: 'none' }}>
              {US_STATES.map(s => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 600, color: '#9ca3af', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.05em' }}>Type</label>
            <select value={form.appointment_type} onChange={setF('appointment_type')} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 13, outline: 'none' }}>
              {APPOINTMENT_TYPES.map(t => <option key={t}>{t}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: 11, fontWeight: 600, color: '#9ca3af', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.05em' }}>Date *</label>
            <input type="date" value={form.appointment_date} onChange={setF('appointment_date')} min={today} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: `1px solid ${errors.appointment_date ? '#dc2626' : '#e5e7eb'}`, fontSize: 13, outline: 'none' }} />
            {errors.appointment_date && <div style={{ fontSize: 11, color: '#dc2626', marginTop: 3 }}>{errors.appointment_date}</div>}
          </div>
        </div>
        <div style={{ marginBottom: 12 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: '#9ca3af', display: 'block', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '.05em' }}>Available time slots ({availability?.timezone || 'EST'}) *</label>
          {available.length === 0 ? (
            <div style={{ background: '#fee2e2', borderRadius: 8, padding: '10px 14px', fontSize: 12, color: '#dc2626' }}>No available slots on this date — choose another day.</div>
          ) : (
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {available.map(s => (
                <button key={s.start} onClick={() => { setForm(p => ({ ...p, start_time: s.start })); setErrors(p => ({ ...p, start_time: '' })) }} style={{ padding: '8px 16px', borderRadius: 8, border: `2px solid ${form.start_time === s.start ? '#185FA5' : '#e5e7eb'}`, background: form.start_time === s.start ? '#dbeafe' : '#fff', color: form.start_time === s.start ? '#185FA5' : '#6b7280', fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>{s.start}</button>
              ))}
            </div>
          )}
          {errors.start_time && <div style={{ fontSize: 11, color: '#dc2626', marginTop: 5 }}>{errors.start_time}</div>}
        </div>
        <div style={{ marginBottom: 16 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: '#9ca3af', display: 'block', marginBottom: 6, textTransform: 'uppercase', letterSpacing: '.05em' }}>Notes for Emanuel</label>
          <textarea placeholder="Any context about this prospect..." value={form.notes} onChange={setF('notes')} rows={2} style={{ width: '100%', padding: '10px 12px', borderRadius: 8, border: '1px solid #e5e7eb', fontSize: 13, outline: 'none', resize: 'vertical' }} />
        </div>
        <button onClick={submit} style={{ background: saved ? '#16a34a' : '#0D1B2A', color: '#fff', border: 'none', borderRadius: 10, padding: '12px 24px', fontSize: 13, fontWeight: 600, cursor: 'pointer', width: '100%' }}>
          {saved ? '✓ Appointment booked!' : 'Book appointment'}
        </button>
      </WCard>
    </div>
  )
}

// ── MY APPOINTMENTS ───────────────────────────────────────────────────────────
function WMyAppointments({ account, employee, appointments }) {
  // Match appointments this worker booked across both apps: by account id, by
  // username (MEI Leads writes the username into booked_by_user), and by full name.
  const uname  = (account.username || '').toLowerCase()
  const myName = `${employee?.first || ''} ${employee?.last || ''}`.trim().toLowerCase()
  const mine = appointments.filter(a => {
    const bu = String(a.booked_by_user ?? '').toLowerCase()
    const su = String(a.set_by_username ?? '').toLowerCase()
    const sb = String(a.set_by ?? a.booked_by ?? '').toLowerCase()
    return bu === String(account.id) || bu === uname || su === uname || (myName && sb === myName)
  }).sort((a, b) => ((a.appointment_date || '') + (a.start_time || '')) > ((b.appointment_date || '') + (b.start_time || '')) ? 1 : -1)
  const STATUS_STYLE = { Scheduled: { color: '#185FA5', bg: '#dbeafe' }, Confirmed: { color: '#16a34a', bg: '#dcfce7' }, Completed: { color: '#0891b2', bg: '#cffafe' }, 'No-show': { color: '#dc2626', bg: '#fee2e2' }, Cancelled: { color: '#dc2626', bg: '#fee2e2' } }
  return (
    <div>
      <SH title="My Appointments" sub="Appointments you have booked for Emanuel" />
      {mine.length === 0 ? (
        <WCard style={{ textAlign: 'center', padding: '3rem' }}>
          <i className="ti ti-calendar" style={{ fontSize: 40, color: '#e5e7eb', display: 'block', marginBottom: 12 }} />
          <div style={{ fontSize: 14, fontWeight: 600, color: '#9ca3af' }}>No appointments booked yet</div>
        </WCard>
      ) : mine.map(a => {
        const ss = STATUS_STYLE[a.status] || STATUS_STYLE.Scheduled
        return (
          <WCard key={a.id} style={{ marginBottom: 10, borderLeft: `4px solid ${ss.color}` }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
              <div style={{ fontSize: 14, fontWeight: 700, color: '#0D1B2A' }}>{a.prospect_name}</div>
              <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20, background: ss.bg, color: ss.color }}>{a.status}</span>
            </div>
            <div style={{ display: 'flex', gap: 16, fontSize: 12, color: '#6b7280', flexWrap: 'wrap' }}>
              <span>📅 {fmtDate(a.appointment_date)}</span>
              <span>🕐 {a.start_time} – {a.end_time}</span>
              <span>📞 {a.phone}</span>
            </div>
            <div style={{ fontSize: 11, color: '#9ca3af', marginTop: 4 }}>{a.appointment_type}</div>
          </WCard>
        )
      })}
    </div>
  )
}

// ── MY PAYSLIPS ───────────────────────────────────────────────────────────────
function WMyPayslips({ myPayslips }) {
  return (
    <div>
      <SH title="My Payslips" sub="Payslips shared with you by management" />
      {myPayslips.length === 0 ? (
        <WCard style={{ textAlign: 'center', padding: '3rem' }}>
          <i className="ti ti-file-invoice" style={{ fontSize: 40, color: '#e5e7eb', display: 'block', marginBottom: 12 }} />
          <div style={{ fontSize: 14, fontWeight: 600, color: '#9ca3af' }}>No payslips yet</div>
          <div style={{ fontSize: 12, color: '#c4c4c4', marginTop: 4 }}>Your payslips will appear here once management sends them</div>
        </WCard>
      ) : myPayslips.map(r => (
        <WCard key={r.id} style={{ marginBottom: 10 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: '#0D1B2A' }}>{r.month} {r.year}</div>
            <span style={{ fontSize: 11, fontWeight: 700, padding: '3px 10px', borderRadius: 20, background: r.status === 'Paid' ? '#dcfce7' : '#fef3c7', color: r.status === 'Paid' ? '#16a34a' : '#d97706' }}>{r.status}</span>
          </div>
          <div style={{ display: 'flex', gap: 20, fontSize: 13, color: '#6b7280' }}>
            <div>Base <strong style={{ color: '#0D1B2A' }}>€{r.base_eur}</strong></div>
            <div>Commission <strong style={{ color: '#0D1B2A' }}>${r.comm_usd?.toFixed(0)}</strong></div>
            {r.bonus_usd > 0 && <div>Bonuses <strong style={{ color: '#16a34a' }}>${r.bonus_usd?.toFixed(0)}</strong></div>}
          </div>
          {r.sent_at && <div style={{ fontSize: 11, color: '#c4c4c4', marginTop: 6 }}>Sent {fmtDate(r.sent_at)}</div>}
        </WCard>
      ))}
    </div>
  )
}
