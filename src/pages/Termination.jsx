import { useState, useMemo } from 'react'
import { Card, SL, Badge, Avatar, C, BG, fmtDate, todayStr } from '../components/UI'

// ─────────────────────────────────────────────────────────────────────────────
// KOSOVO LABOUR LAW TERMINATION WORKFLOW
// Guided process for ending an employment contract under the Republic of Kosovo
// Law No. 03/L-212 on Labour. This is an operational compliance checklist — it is
// NOT legal advice. Always confirm with a licensed Kosovo labour-law advisor.
// ─────────────────────────────────────────────────────────────────────────────

// Grounds for termination, mapped to the relevant articles of Law No. 03/L-212.
const TERMINATION_TYPES = [
  { value: 'probation',          label: 'Dismissal during probation period',            article: 'Art. 49',     severance: false, priorWarning: false, notice: 'probation' },
  { value: 'notice_economic',    label: 'Dismissal with notice — economic / redundancy', article: 'Art. 70, 76', severance: true,  priorWarning: false, notice: 'tenure'    },
  { value: 'notice_capability',  label: 'Dismissal with notice — performance / capability', article: 'Art. 70, 72', severance: false, priorWarning: true,  notice: 'tenure'  },
  { value: 'notice_conduct',     label: 'Dismissal with notice — misconduct',            article: 'Art. 70',     severance: false, priorWarning: true,  notice: 'tenure'    },
  { value: 'summary_misconduct', label: 'Summary dismissal — serious misconduct (no notice)', article: 'Art. 71', severance: false, priorWarning: false, notice: 'none'    },
  { value: 'mutual',             label: 'Termination by mutual agreement',               article: 'Art. 68',     severance: false, priorWarning: false, notice: 'none'      },
  { value: 'resignation',        label: 'Resignation by employee',                       article: 'Art. 69',     severance: false, priorWarning: false, notice: 'resign'    },
  { value: 'fixed_term_end',     label: 'Expiry of fixed-term contract',                 article: 'Art. 67',     severance: false, priorWarning: false, notice: 'none'      },
]

// ── Helpers ──────────────────────────────────────────────────────────────────
const parseSalary = s => {
  const m = String(s || '').replace(/[, ]/g, '').match(/([\d.]+)/)
  return m ? parseFloat(m[1]) : 0
}
const yearsBetween = (start, end) => {
  if (!start) return 0
  const d = (new Date(end) - new Date(start)) / (1000 * 60 * 60 * 24 * 365.25)
  return d > 0 ? d : 0
}
const addDays = (dateStr, days) => {
  const d = new Date(dateStr + 'T00:00:00')
  d.setDate(d.getDate() + days)
  return d.toISOString().split('T')[0]
}
const fmtTenure = y => {
  const months = Math.round(y * 12)
  if (months < 12) return `${months} month${months === 1 ? '' : 's'}`
  const yr = Math.floor(months / 12), mo = months % 12
  return `${yr}y${mo ? ` ${mo}m` : ''}`
}

// Statutory notice period — Law No. 03/L-212, Art. 70.4 (employer) / Art. 69 (employee).
function noticeDaysFor(type, years, withinProbation) {
  const t = TERMINATION_TYPES.find(x => x.value === type)
  if (!t) return 0
  if (t.notice === 'none') return 0
  if (t.notice === 'probation') return 7
  if (t.notice === 'resign') return 30
  // 'tenure' — employer dismissal with notice
  if (withinProbation) return 7
  if (years < 2) return 30
  if (years < 10) return 45
  return 60
}

// Suggested severance months for economic/redundancy dismissals (guidance only —
// the statutory minimum depends on the contract / collective agreement).
function suggestedSeveranceMonths(type, years) {
  if (type !== 'notice_economic') return 0
  if (years < 2) return 0
  if (years < 5) return 1
  if (years < 10) return 2
  return 3
}

export default function TerminationWorkflow({ emp, user, onClose, onTerminate }) {
  const salaryNum = parseSalary(emp.salary)
  const today = todayStr()

  const [form, setForm] = useState({
    type: emp.status === 'On probation' ? 'probation' : 'notice_economic',
    notice_date: today,
    effective_date: '',
    reason_detail: '',
    severance_months: '',
    unused_leave_days: '',
    pay_in_lieu: false,
    confirmName: '',
  })
  const [checklist, setChecklist] = useState({})
  const [error, setError] = useState('')

  const setF = k => e => {
    const v = e?.target?.type === 'checkbox' ? e.target.checked : e.target.value
    setForm(p => ({ ...p, [k]: v })); setError('')
  }
  const typeMeta = TERMINATION_TYPES.find(t => t.value === form.type)

  // Tenure + probation status as of the notice date
  const years = useMemo(() => yearsBetween(emp.start_date, form.notice_date || today), [emp.start_date, form.notice_date])
  const withinProbation = useMemo(() => {
    if (!emp.trial_end_date) return emp.status === 'On probation'
    return (form.notice_date || today) <= emp.trial_end_date
  }, [emp.trial_end_date, emp.status, form.notice_date])

  const noticeDays = noticeDaysFor(form.type, years, withinProbation)
  const suggestedEffective = noticeDays > 0 ? addDays(form.notice_date || today, noticeDays) : (form.notice_date || today)
  const effectiveDate = form.effective_date || suggestedEffective

  const sevMonthsSuggested = suggestedSeveranceMonths(form.type, years)
  const sevMonths = form.severance_months === '' ? sevMonthsSuggested : parseFloat(form.severance_months) || 0
  const severanceAmount = Math.round(sevMonths * salaryNum)
  const dailyRate = salaryNum / 21.7 // avg working days / month
  const leaveDays = parseFloat(form.unused_leave_days) || 0
  const leaveAmount = Math.round(leaveDays * dailyRate)
  const payInLieuAmount = form.pay_in_lieu ? Math.round((noticeDays / 30) * salaryNum) : 0

  // ── Compliance checklist (Kosovo) ──
  const mandatory = [
    { key: 'written_decision', label: 'Written termination decision prepared — states legal grounds, articles and effective date', ref: 'Art. 70' },
    { key: 'delivered',        label: 'Decision delivered to the employee with signed acknowledgement of receipt', ref: 'Art. 70' },
    { key: 'appeal_rights',    label: 'Employee informed of right to appeal — 8 working days internally, then Labour Inspectorate / Basic Court within 30 days', ref: 'Art. 78–79' },
    { key: 'final_pay',        label: 'Final settlement calculated — outstanding salary + unused annual-leave compensation', ref: 'Art. 52' },
  ]
  if (typeMeta?.priorWarning) mandatory.push({ key: 'prior_warning', label: 'Prior written warning(s) on file — due process given before dismissal', ref: 'Art. 72' })
  if (noticeDays > 0) mandatory.push({ key: 'notice_or_pay', label: `Notice period of ${noticeDays} days respected, or payment in lieu of notice agreed`, ref: 'Art. 70' })

  const recommended = [
    { key: 'atk_notified',      label: 'Tax Administration of Kosovo (ATK) notified — payroll / EDI updated' },
    { key: 'trust_notified',    label: 'Kosovo Pension Savings Trust (Trusti) contributions ceased' },
    { key: 'certificate',       label: 'Employment certificate / work reference issued to the employee' },
    { key: 'equipment_returned',label: 'Company equipment returned and logged' },
    { key: 'accounts_disabled', label: 'System accounts disabled (CRM, MEI Leads, JustCall, email)' },
  ]

  const allMandatoryDone = mandatory.every(m => checklist[m.key])
  const nameOk = form.confirmName.trim().toLowerCase() === `${emp.first} ${emp.last}`.trim().toLowerCase()

  const submit = () => {
    if (!form.reason_detail.trim()) { setError('Describe the reason / grounds for termination.'); return }
    if (!effectiveDate) { setError('Set an effective (last working) date.'); return }
    if (!allMandatoryDone) { setError('Complete all mandatory legal steps before confirming.'); return }
    if (!nameOk) { setError(`Type the employee's full name (“${emp.first} ${emp.last}”) to confirm.`); return }

    const termination = {
      type: form.type,
      type_label: typeMeta?.label || form.type,
      article: typeMeta?.article || '',
      reason_detail: form.reason_detail.trim(),
      notice_date: form.notice_date || today,
      effective_date: effectiveDate,
      notice_days: noticeDays,
      tenure_years: Math.round(years * 100) / 100,
      within_probation: withinProbation,
      severance_months: sevMonths,
      severance_amount: severanceAmount,
      unused_leave_days: leaveDays,
      unused_leave_amount: leaveAmount,
      pay_in_lieu: form.pay_in_lieu,
      pay_in_lieu_amount: payInLieuAmount,
      total_settlement: severanceAmount + leaveAmount + payInLieuAmount,
      checklist: { ...checklist },
      processed_by: user,
      processed_at: new Date().toISOString(),
    }
    onTerminate(emp.id, termination)
  }

  const inp = { width: '100%', padding: '10px 12px', border: '1.5px solid var(--border2)', borderRadius: 9, fontSize: 13, fontFamily: 'inherit', background: 'var(--surface)' }
  const box = { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, padding: '14px 16px' }

  return (
    <div className="fade-in">
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16 }}>
        <button onClick={onClose} className="ghost" style={{ padding: '7px 12px' }}><i className="ti ti-arrow-left" /> Back</button>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <Avatar e={emp} size={40} />
          <div>
            <div style={{ fontSize: 16, fontWeight: 700 }}>Terminate — {emp.first} {emp.last}</div>
            <div style={{ fontSize: 12, color: 'var(--text2)' }}>{emp.employee_id} · {emp.job_title} · joined {fmtDate(emp.start_date)}</div>
          </div>
        </div>
      </div>

      {/* Legal disclaimer */}
      <Card style={{ marginBottom: 14, borderLeft: `3px solid ${C.amber}`, background: BG.amber }}>
        <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
          <i className="ti ti-scale" style={{ fontSize: 18, color: C.amber, marginTop: 1 }} />
          <div style={{ fontSize: 12, color: 'var(--text)', lineHeight: 1.5 }}>
            <strong>Republic of Kosovo — Law No. 03/L-212 on Labour.</strong> This guided process helps you follow the
            statutory steps for ending an employment contract. It is an operational checklist, <strong>not legal advice</strong>.
            Confirm grounds, notice and payments with a licensed Kosovo labour-law advisor before acting.
          </div>
        </div>
      </Card>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(300px,1fr))', gap: 14 }}>
        {/* ── Grounds & dates ── */}
        <div>
          <SL>1 · Grounds & dates</SL>
          <Card style={{ display: 'grid', gap: 12 }}>
            <div>
              <label style={lbl}>Grounds for termination</label>
              <select value={form.type} onChange={setF('type')} style={inp}>
                {TERMINATION_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
              <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 5 }}>
                <i className="ti ti-book" /> Legal basis: <strong>{typeMeta?.article}</strong>, Law No. 03/L-212
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={lbl}>Notice given on</label>
                <input type="date" value={form.notice_date} onChange={setF('notice_date')} style={inp} />
              </div>
              <div>
                <label style={lbl}>Effective (last working) date</label>
                <input type="date" value={effectiveDate} min={form.notice_date} onChange={setF('effective_date')} style={inp} />
              </div>
            </div>

            <div style={{ ...box, background: BG.blue, border: `1px solid ${C.blue}25` }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, marginBottom: 4 }}>
                <span style={{ color: 'var(--text2)' }}>Continuous service</span>
                <strong>{fmtTenure(years)}{withinProbation ? ' · on probation' : ''}</strong>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12 }}>
                <span style={{ color: 'var(--text2)' }}>Required statutory notice</span>
                <strong>{noticeDays} day{noticeDays === 1 ? '' : 's'}</strong>
              </div>
            </div>

            <div>
              <label style={lbl}>Reason / grounds detail <span style={{ color: C.red }}>*</span></label>
              <textarea value={form.reason_detail} onChange={setF('reason_detail')} rows={3}
                placeholder="Factual grounds for the decision — be specific and objective." style={{ ...inp, resize: 'vertical' }} />
            </div>
          </Card>
        </div>

        {/* ── Final settlement ── */}
        <div>
          <SL>2 · Final settlement</SL>
          <Card style={{ display: 'grid', gap: 12 }}>
            <div style={{ fontSize: 12, color: 'var(--text2)' }}>
              Base salary on file: <strong>{emp.salary || '—'}</strong> {salaryNum ? `(€${salaryNum.toLocaleString()}/mo used for calc)` : ''}
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
              <div>
                <label style={lbl}>Severance (months)</label>
                <input type="number" min="0" step="0.5" value={form.severance_months}
                  onChange={setF('severance_months')} placeholder={String(sevMonthsSuggested)} style={inp} />
                {typeMeta?.severance && <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 4 }}>Suggested {sevMonthsSuggested}mo (guidance)</div>}
              </div>
              <div>
                <label style={lbl}>Unused annual leave (days)</label>
                <input type="number" min="0" step="1" value={form.unused_leave_days}
                  onChange={setF('unused_leave_days')} placeholder="0" style={inp} />
              </div>
            </div>

            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, cursor: 'pointer' }}>
              <input type="checkbox" checked={form.pay_in_lieu} onChange={setF('pay_in_lieu')} style={{ width: 16, height: 16 }} />
              Pay in lieu of notice ({noticeDays} days) instead of working it
            </label>

            <div style={{ ...box }}>
              {[
                ['Severance', severanceAmount, `${sevMonths} mo`],
                ['Unused leave', leaveAmount, `${leaveDays} d`],
                form.pay_in_lieu && ['Pay in lieu of notice', payInLieuAmount, `${noticeDays} d`],
              ].filter(Boolean).map(([l, v, sub]) => (
                <div key={l} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '4px 0' }}>
                  <span style={{ color: 'var(--text2)' }}>{l} <span style={{ color: 'var(--text3)' }}>· {sub}</span></span>
                  <strong>€{v.toLocaleString()}</strong>
                </div>
              ))}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, padding: '8px 0 0', marginTop: 4, borderTop: '1px solid var(--border)' }}>
                <span style={{ fontWeight: 700 }}>Estimated total settlement</span>
                <strong style={{ color: C.navy }}>€{(severanceAmount + leaveAmount + payInLieuAmount).toLocaleString()}</strong>
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* ── Legal compliance checklist ── */}
      <div style={{ marginTop: 4 }}>
        <SL>3 · Legal compliance checklist</SL>
        <Card style={{ display: 'grid', gap: 14 }}>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: C.red, textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 8 }}>
              Mandatory — required to proceed
            </div>
            <div style={{ display: 'grid', gap: 8 }}>
              {mandatory.map(m => (
                <label key={m.key} style={checkRow(checklist[m.key], C.red)}>
                  <input type="checkbox" checked={!!checklist[m.key]} onChange={e => setChecklist(p => ({ ...p, [m.key]: e.target.checked }))} style={{ width: 16, height: 16, marginTop: 1, flexShrink: 0 }} />
                  <span style={{ fontSize: 12.5, lineHeight: 1.45 }}>{m.label} <Badge color="gray">{m.ref}</Badge></span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text2)', textTransform: 'uppercase', letterSpacing: '.05em', marginBottom: 8 }}>
              Recommended administrative steps
            </div>
            <div style={{ display: 'grid', gap: 8 }}>
              {recommended.map(m => (
                <label key={m.key} style={checkRow(checklist[m.key], C.blue)}>
                  <input type="checkbox" checked={!!checklist[m.key]} onChange={e => setChecklist(p => ({ ...p, [m.key]: e.target.checked }))} style={{ width: 16, height: 16, marginTop: 1, flexShrink: 0 }} />
                  <span style={{ fontSize: 12.5, lineHeight: 1.45 }}>{m.label}</span>
                </label>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* ── Confirm ── */}
      <Card style={{ marginTop: 14, borderLeft: `3px solid ${C.red}` }}>
        <div style={{ fontSize: 13, fontWeight: 700, marginBottom: 4 }}>Confirm termination</div>
        <div style={{ fontSize: 12, color: 'var(--text2)', marginBottom: 10, lineHeight: 1.5 }}>
          This sets <strong>{emp.first} {emp.last}</strong> to <strong>Terminated</strong> effective <strong>{fmtDate(effectiveDate)}</strong>,
          disables their login, and records the decision in the audit log. Type the employee's full name to confirm.
        </div>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
          <input value={form.confirmName} onChange={setF('confirmName')} placeholder={`${emp.first} ${emp.last}`} style={{ ...inp, maxWidth: 260 }} />
          <button onClick={submit} className="danger" disabled={!allMandatoryDone || !nameOk}
            style={{ opacity: (!allMandatoryDone || !nameOk) ? 0.5 : 1, cursor: (!allMandatoryDone || !nameOk) ? 'not-allowed' : 'pointer' }}>
            <i className="ti ti-user-x" /> Confirm termination
          </button>
          <button onClick={onClose}>Cancel</button>
        </div>
        {error && (
          <div style={{ marginTop: 10, background: BG.red, border: `1px solid ${C.red}30`, borderRadius: 8, padding: '8px 12px', fontSize: 12, color: C.red, display: 'flex', alignItems: 'center', gap: 7 }}>
            <i className="ti ti-alert-circle" />{error}
          </div>
        )}
      </Card>
    </div>
  )
}

const lbl = { fontSize: 11, fontWeight: 600, color: 'var(--text2)', display: 'block', marginBottom: 5, letterSpacing: '.03em' }
const checkRow = (on, color) => ({
  display: 'flex', gap: 9, alignItems: 'flex-start', cursor: 'pointer',
  background: on ? `${color}10` : 'var(--bg)', border: `1px solid ${on ? color + '40' : 'var(--border)'}`,
  borderRadius: 8, padding: '9px 11px', transition: 'all .12s',
})

// ── Read-only summary shown on the profile once an employee is terminated ──────
export function TerminationSummary({ termination, onReinstate }) {
  if (!termination) return null
  const row = (l, v) => (
    <div style={{ display: 'flex', justifyContent: 'space-between', padding: '7px 0', borderBottom: '1px solid var(--border)', fontSize: 12 }}>
      <span style={{ color: 'var(--text2)' }}>{l}</span>
      <strong style={{ textAlign: 'right' }}>{v}</strong>
    </div>
  )
  const doneCount = Object.values(termination.checklist || {}).filter(Boolean).length
  return (
    <Card style={{ marginBottom: 14, borderLeft: `3px solid ${C.red}` }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, marginBottom: 10, flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <i className="ti ti-user-x" style={{ color: C.red, fontSize: 18 }} />
          <span style={{ fontWeight: 700, fontSize: 14 }}>Employment terminated</span>
          <Badge color="red">{termination.type_label}</Badge>
        </div>
        {onReinstate && <button onClick={onReinstate} style={{ fontSize: 12 }}><i className="ti ti-rotate" /> Reinstate</button>}
      </div>
      {row('Legal basis', `${termination.article}, Law No. 03/L-212`)}
      {row('Notice given', fmtDate(termination.notice_date))}
      {row('Effective date', fmtDate(termination.effective_date))}
      {row('Notice period', `${termination.notice_days} days${termination.pay_in_lieu ? ' (paid in lieu)' : ''}`)}
      {row('Continuous service', `${termination.tenure_years} years`)}
      {row('Total settlement', `€${(termination.total_settlement || 0).toLocaleString()}`)}
      {row('Compliance steps done', `${doneCount} completed`)}
      {row('Processed by', `${termination.processed_by} · ${fmtDate((termination.processed_at || '').split('T')[0])}`)}
      {termination.reason_detail && (
        <div style={{ marginTop: 10, background: 'var(--bg)', borderRadius: 8, padding: '9px 12px', fontSize: 12, color: 'var(--text2)', lineHeight: 1.5 }}>
          {termination.reason_detail}
        </div>
      )}
    </Card>
  )
}
