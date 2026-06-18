import { useState, useMemo } from 'react'
import { Card, Lbl, Badge, Avatar, EmptyState, ConfirmDialog, StatCard, fmtDate, todayStr, nextId, C, BG } from '../components/UI'
import { VERTICALS, PERF_MONTHS, CONTRACT_STATUSES } from '../data/initial'

const COMM_RATE = { setter: 0.07, director: 0.08 }
const BONUS_TIERS = [
  { min: 30, bonus: 3000, label: '30+ contracts: $1,500 + $1,500' },
  { min: 10, bonus: 1500, label: '10+ contracts: $1,500' },
]

function getBonus(count) {
  for (const t of BONUS_TIERS) if (count >= t.min) return t
  return null
}

export default function Contracts({ contracts, setContracts, employees, onAudit, user }) {
  const users = { enes: { name: 'Enes Haziri' }, emanuel: { name: 'Emanuel Dushaj' } }
  const uName = users[user]?.name || user
  const now = new Date()

  // Filters
  const [filterWorker, setFilterWorker] = useState('all')
  const [filterMonth, setFilterMonth] = useState(PERF_MONTHS[now.getMonth()])
  const [filterYear, setFilterYear] = useState(now.getFullYear())
  const [filterStatus, setFilterStatus] = useState('all')
  const [showForm, setShowForm] = useState(false)
  const [confirm, setConfirm] = useState(null)
  const [editId, setEditId] = useState(null)

  const initForm = {
    emp_id: '',
    contract_date: todayStr(),
    vertical: 'Life Insurance',
    client_note: '',
    contract_value: '',
    notes: '',
    status: 'Confirmed',
  }
  const [form, setForm] = useState(initForm)
  const setF = k => e => setForm(p => ({ ...p, [k]: e.target.value }))

  // Derived: commission for selected employee
  const selectedEmp = employees.find(e => e.id === parseInt(form.emp_id))
  const isDirector = selectedEmp?.vertical === 'All verticals'
  const rate = isDirector ? COMM_RATE.director : COMM_RATE.setter
  const contractVal = parseFloat(form.contract_value) || 0
  const commissionPreview = contractVal * rate

  // Filtered list
  const filtered = useMemo(() => {
    return contracts.filter(c => {
      if (filterWorker !== 'all' && String(c.emp_id) !== filterWorker) return false
      if (filterStatus !== 'all' && c.status !== filterStatus) return false
      const d = new Date(c.contract_date)
      if (PERF_MONTHS[d.getMonth()] !== filterMonth) return false
      if (d.getFullYear() !== parseInt(filterYear)) return false
      return true
    }).sort((a, b) => new Date(b.contract_date) - new Date(a.contract_date))
  }, [contracts, filterWorker, filterMonth, filterYear, filterStatus])

  // Stats for filtered period
  const statsByWorker = useMemo(() => {
    const active = employees.filter(e => e.status === 'Active' || e.status === 'On probation')
    return active.map(emp => {
      const empContracts = filtered.filter(c => c.emp_id === emp.id && c.status !== 'Cancelled')
      const totalValue = empContracts.reduce((s, c) => s + c.contract_value, 0)
      const totalComm = empContracts.reduce((s, c) => s + c.commission, 0)
      const count = empContracts.length
      const bonus = getBonus(count)
      const totalOwed = totalComm + (bonus?.bonus || 0)
      return { emp, count, totalValue, totalComm, bonus, totalOwed, contracts: empContracts }
    }).filter(s => s.count > 0 || filterWorker === String(s.emp.id))
  }, [filtered, employees, filterWorker])

  const grandTotalContracts = filtered.filter(c => c.status !== 'Cancelled').length
  const grandTotalValue = filtered.filter(c => c.status !== 'Cancelled').reduce((s, c) => s + c.contract_value, 0)
  const grandTotalComm = filtered.filter(c => c.status !== 'Cancelled').reduce((s, c) => s + c.commission, 0)

  const save = () => {
    if (!form.emp_id || !form.contract_value || !form.contract_date) {
      alert('Please fill in worker, date, and contract value.')
      return
    }
    const emp = employees.find(e => e.id === parseInt(form.emp_id))
    const isDir = emp?.vertical === 'All verticals'
    const r = isDir ? COMM_RATE.director : COMM_RATE.setter
    const val = parseFloat(form.contract_value)
    const comm = val * r

    if (editId) {
      setContracts(p => p.map(c => c.id === editId ? {
        ...c, emp_id: parseInt(form.emp_id), emp_name: emp ? `${emp.first} ${emp.last}` : '',
        contract_date: form.contract_date, vertical: form.vertical,
        client_note: form.client_note.trim(), contract_value: val, commission: comm,
        commission_rate: r, notes: form.notes.trim(), status: form.status,
        updated_by: uName, updated_at: todayStr(),
      } : c))
      onAudit('employee_updated', `${uName} edited contract for ${emp?.first} ${emp?.last} — $${val.toFixed(0)} / comm $${comm.toFixed(2)}`, 'contract', editId)
      setEditId(null)
    } else {
      const c = {
        id: nextId(contracts),
        emp_id: parseInt(form.emp_id),
        emp_name: emp ? `${emp.first} ${emp.last}` : '',
        contract_date: form.contract_date,
        vertical: form.vertical,
        client_note: form.client_note.trim(),
        contract_value: val,
        commission: comm,
        commission_rate: r,
        notes: form.notes.trim(),
        status: form.status,
        confirmed_by: uName,
        confirmed_at: todayStr(),
      }
      setContracts(p => [...p, c])
      onAudit('employee_created', `${uName} confirmed contract for ${emp?.first} ${emp?.last} — $${val.toFixed(0)} — commission $${comm.toFixed(2)}`, 'contract', c.id)
    }
    setForm(initForm)
    setShowForm(false)
  }

  const openEdit = c => {
    setForm({
      emp_id: String(c.emp_id), contract_date: c.contract_date, vertical: c.vertical,
      client_note: c.client_note || '', contract_value: String(c.contract_value),
      notes: c.notes || '', status: c.status,
    })
    setEditId(c.id)
    setShowForm(true)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const cancelEdit = () => { setForm(initForm); setEditId(null); setShowForm(false) }

  const markPaid = id => {
    setContracts(p => p.map(c => c.id === id ? { ...c, status: 'Commission paid', paid_by: uName, paid_at: todayStr() } : c))
    const c = contracts.find(x => x.id === id)
    onAudit('payroll_paid', `${uName} marked commission paid for ${c?.emp_name} — $${c?.commission?.toFixed(2)}`, 'contract', id)
  }

  const cancelContract = id => {
    setContracts(p => p.map(c => c.id === id ? { ...c, status: 'Cancelled' } : c))
    setConfirm(null)
  }

  const deleteContract = id => {
    setContracts(p => p.filter(c => c.id !== id))
    setConfirm(null)
  }

  const STATUS_COLOR = { Confirmed: 'blue', 'Commission paid': 'teal', Cancelled: 'red' }

  return (
    <div className="fade-in">
      {/* Month/Year selector */}
      <div style={{ display: 'flex', gap: 10, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        <select value={filterMonth} onChange={e => setFilterMonth(e.target.value)} style={{ width: 'auto', fontWeight: 600 }}>
          {PERF_MONTHS.map(m => <option key={m}>{m}</option>)}
        </select>
        <input type="number" value={filterYear} onChange={e => setFilterYear(parseInt(e.target.value))} min="2026" max="2030" style={{ width: 80, fontWeight: 600 }} />
        <select value={filterWorker} onChange={e => setFilterWorker(e.target.value)} style={{ width: 'auto' }}>
          <option value="all">All workers</option>
          {employees.filter(e => e.status !== 'Terminated').map(e => <option key={e.id} value={e.id}>{e.first} {e.last}</option>)}
        </select>
        <select value={filterStatus} onChange={e => setFilterStatus(e.target.value)} style={{ width: 'auto' }}>
          <option value="all">All statuses</option>
          {CONTRACT_STATUSES.map(s => <option key={s}>{s}</option>)}
        </select>
        <button className="primary" onClick={() => { setShowForm(s => !s); setEditId(null); setForm(initForm) }} style={{ marginLeft: 'auto' }}>
          <i className={`ti ti-${showForm && !editId ? 'x' : 'plus'}`} />
          {showForm && !editId ? 'Cancel' : 'Confirm contract'}
        </button>
      </div>

      {/* Top stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 10, marginBottom: 16 }}>
        <StatCard icon="ti-file-check" label="Contracts this period" value={grandTotalContracts} color="var(--blue)" />
        <StatCard icon="ti-cash" label="Total contract value" value={`$${grandTotalValue.toLocaleString()}`} color="var(--green)" />
        <StatCard icon="ti-percentage" label="Total commissions owed" value={`$${grandTotalComm.toFixed(0)}`} color="var(--purple)" />
        <StatCard icon="ti-users" label="Workers active" value={statsByWorker.length} color="var(--teal)" />
      </div>

      {/* Add / Edit form */}
      {showForm && (
        <Card style={{ marginBottom: 16, borderLeft: `4px solid ${C.gold || C.amber}` }}>
          <div style={{ fontWeight: 700, fontSize: 14, marginBottom: 14, display: 'flex', alignItems: 'center', gap: 8 }}>
            <i className="ti ti-file-check" style={{ color: 'var(--blue)', fontSize: 18 }} />
            {editId ? 'Edit contract' : 'Confirm closed contract'}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
            {/* Worker */}
            <div>
              <Lbl required>Appointment setter (worker)</Lbl>
              <select value={form.emp_id} onChange={setF('emp_id')}>
                <option value="">Select worker who set the appointment</option>
                {employees.filter(e => e.status !== 'Terminated').map(e => (
                  <option key={e.id} value={e.id}>{e.first} {e.last} — {e.employee_id}</option>
                ))}
              </select>
              {selectedEmp && (
                <div style={{ fontSize: 11, marginTop: 5, background: BG.blue, color: C.blue, borderRadius: 5, padding: '4px 8px', display: 'flex', alignItems: 'center', gap: 6 }}>
                  <i className="ti ti-percentage" style={{ fontSize: 11 }} />
                  Commission rate: <strong>{(rate * 100).toFixed(0)}%</strong> ({isDirector ? 'Director' : 'Setter'})
                </div>
              )}
            </div>

            {/* Date */}
            <div>
              <Lbl required>Date contract closed</Lbl>
              <input type="date" value={form.contract_date} onChange={setF('contract_date')} />
            </div>

            {/* Vertical */}
            <div>
              <Lbl>Vertical / Product</Lbl>
              <select value={form.vertical} onChange={setF('vertical')}>
                {VERTICALS.filter(v => v !== 'All verticals').map(v => <option key={v}>{v}</option>)}
              </select>
            </div>

            {/* Contract value */}
            <div>
              <Lbl required>Contract value / Commission (USD)</Lbl>
              <input
                type="number"
                placeholder="e.g. 1200"
                value={form.contract_value}
                onChange={setF('contract_value')}
                min="0"
                step="0.01"
              />
              {contractVal > 0 && selectedEmp && (
                <div style={{ marginTop: 6, background: BG.green, borderRadius: 5, padding: '6px 10px', fontSize: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span style={{ color: 'var(--text2)' }}>Contract value</span>
                    <strong>${contractVal.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 2 }}>
                    <span style={{ color: C.green, fontWeight: 600 }}>Worker commission ({(rate * 100).toFixed(0)}%)</span>
                    <strong style={{ color: C.green, fontSize: 14 }}>${commissionPreview.toFixed(2)}</strong>
                  </div>
                </div>
              )}
            </div>

            {/* Client note */}
            <div>
              <Lbl>Client / Policy note</Lbl>
              <input placeholder="e.g. Ohio Life — term 20yr, or policy number" value={form.client_note} onChange={setF('client_note')} />
            </div>

            {/* Status */}
            <div>
              <Lbl>Status</Lbl>
              <select value={form.status} onChange={setF('status')}>
                {CONTRACT_STATUSES.map(s => <option key={s}>{s}</option>)}
              </select>
            </div>

            {/* Notes */}
            <div style={{ gridColumn: '1/-1' }}>
              <Lbl>Internal notes</Lbl>
              <input placeholder="Optional notes for this contract" value={form.notes} onChange={setF('notes')} />
            </div>
          </div>

          <div style={{ display: 'flex', gap: 10 }}>
            <button className="primary" onClick={save} style={{ fontSize: 14, padding: '9px 24px' }}>
              <i className={`ti ti-${editId ? 'device-floppy' : 'check'}`} />
              {editId ? 'Save changes' : 'Confirm contract'}
            </button>
            <button onClick={cancelEdit}>Cancel</button>
          </div>
        </Card>
      )}

      {/* Per-worker summary cards */}
      {statsByWorker.length > 0 && (
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 10 }}>
            Worker summary — {filterMonth} {filterYear}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 12 }}>
            {statsByWorker.map(({ emp, count, totalValue, totalComm, bonus, totalOwed }) => (
              <Card key={emp.id} style={{ padding: '1rem 1.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
                  <Avatar e={emp} size={36} />
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700 }}>{emp.first} {emp.last}</div>
                    <div style={{ fontSize: 11, color: 'var(--text3)' }}>{emp.employee_id} · {emp.job_title || 'Appointment Setter'}</div>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 10 }}>
                  <div style={{ background: 'var(--bg)', borderRadius: 7, padding: '8px 10px', textAlign: 'center' }}>
                    <div style={{ fontSize: 22, fontWeight: 700, color: C.blue }}>{count}</div>
                    <div style={{ fontSize: 10, color: 'var(--text3)' }}>contracts</div>
                  </div>
                  <div style={{ background: 'var(--bg)', borderRadius: 7, padding: '8px 10px', textAlign: 'center' }}>
                    <div style={{ fontSize: 16, fontWeight: 700, color: C.green }}>${totalComm.toFixed(0)}</div>
                    <div style={{ fontSize: 10, color: 'var(--text3)' }}>commission earned</div>
                  </div>
                </div>
                {bonus && (
                  <div style={{ background: BG.amber, border: `1px solid ${C.amber}30`, borderRadius: 7, padding: '7px 10px', marginBottom: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <i className="ti ti-trophy" style={{ color: C.amber, fontSize: 15 }} />
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: C.amber }}>Bonus milestone reached!</div>
                      <div style={{ fontSize: 11, color: C.amber }}>{bonus.label} = ${bonus.bonus.toLocaleString()}</div>
                    </div>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', padding: '8px 10px', background: bonus ? BG.purple : 'var(--bg)', borderRadius: 7 }}>
                  <span style={{ fontSize: 12, color: bonus ? C.purple : 'var(--text2)', fontWeight: 600 }}>Total owed this period</span>
                  <span style={{ fontSize: 16, fontWeight: 700, color: bonus ? C.purple : 'var(--text)' }}>${totalOwed.toFixed(2)}</span>
                </div>
                {bonus && (
                  <div style={{ fontSize: 10, color: 'var(--text3)', marginTop: 4, textAlign: 'right' }}>${totalComm.toFixed(2)} comm + ${bonus.bonus.toLocaleString()} bonus</div>
                )}
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Contract list */}
      {filtered.length === 0 ? (
        <EmptyState
          icon="ti-file-check"
          title={contracts.length === 0 ? 'No contracts yet' : 'No contracts match your filters'}
          description={contracts.length === 0 ? 'When Emanuel confirms a closed deal, it appears here.' : 'Try changing the month or worker filter.'}
          action={contracts.length === 0 ? 'Confirm first contract' : undefined}
          onAction={() => setShowForm(true)}
        />
      ) : (
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.07em', marginBottom: 10 }}>
            Contract log — {filtered.length} {filtered.length === 1 ? 'entry' : 'entries'}
          </div>
          <Card p="0" style={{ overflow: 'hidden' }}>
            {/* Header */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 0.8fr 1fr 1fr 1fr auto', padding: '10px 16px', background: 'var(--bg)', borderBottom: '1px solid var(--border)', fontSize: 11, fontWeight: 700, color: 'var(--text3)', textTransform: 'uppercase', letterSpacing: '.05em', gap: 8 }}>
              <span>Worker</span><span>Date / Vertical</span><span>Client note</span><span>Contract value</span><span>Commission</span><span>Status</span><span></span>
            </div>
            {filtered.map((c, i) => {
              const emp = employees.find(e => e.id === c.emp_id)
              return (
                <div key={c.id} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 0.8fr 1fr 1fr 1fr auto', padding: '12px 16px', borderBottom: i < filtered.length - 1 ? '1px solid var(--border)' : 'none', alignItems: 'center', gap: 8, opacity: c.status === 'Cancelled' ? 0.5 : 1 }}>

                  {/* Worker */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    {emp && <Avatar e={emp} size={26} />}
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 600 }}>{c.emp_name}</div>
                      <div style={{ fontSize: 10, color: 'var(--text3)' }}>by {c.confirmed_by}</div>
                    </div>
                  </div>

                  {/* Date + vertical */}
                  <div>
                    <div style={{ fontSize: 12, fontWeight: 500 }}>{fmtDate(c.contract_date)}</div>
                    <div style={{ fontSize: 10, color: 'var(--text3)' }}>{c.vertical}</div>
                  </div>

                  {/* Client note */}
                  <div style={{ fontSize: 11, color: 'var(--text2)' }}>{c.client_note || '—'}</div>

                  {/* Contract value */}
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700 }}>${c.contract_value.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
                    <div style={{ fontSize: 10, color: 'var(--text3)' }}>full value</div>
                  </div>

                  {/* Commission */}
                  <div>
                    <div style={{ fontSize: 13, fontWeight: 700, color: C.green }}>${c.commission.toFixed(2)}</div>
                    <div style={{ fontSize: 10, color: 'var(--text3)' }}>{(c.commission_rate * 100).toFixed(0)}% rate</div>
                  </div>

                  {/* Status */}
                  <Badge color={STATUS_COLOR[c.status] || 'blue'}>{c.status}</Badge>

                  {/* Actions */}
                  <div style={{ display: 'flex', gap: 5, flexShrink: 0 }}>
                    {c.status === 'Confirmed' && (
                      <>
                        <button
                          onClick={() => openEdit(c)}
                          style={{ fontSize: 11, padding: '4px 8px', background: BG.blue, color: C.blue, border: `1px solid ${C.blue}20`, borderRadius: 5, cursor: 'pointer', fontFamily: 'inherit' }}
                          title="Edit contract"
                        >
                          <i className="ti ti-pencil" />
                        </button>
                        <button
                          onClick={() => markPaid(c.id)}
                          style={{ fontSize: 11, padding: '4px 8px', background: BG.teal, color: C.teal, border: `1px solid ${C.teal}20`, borderRadius: 5, cursor: 'pointer', fontFamily: 'inherit' }}
                          title="Mark commission paid"
                        >
                          <i className="ti ti-cash" />Pay
                        </button>
                        <button
                          onClick={() => setConfirm({ type: 'cancel', id: c.id })}
                          style={{ fontSize: 11, padding: '4px 8px', background: BG.amber, color: C.amber, border: `1px solid ${C.amber}20`, borderRadius: 5, cursor: 'pointer', fontFamily: 'inherit' }}
                          title="Cancel contract"
                        >
                          <i className="ti ti-x" />
                        </button>
                      </>
                    )}
                    {c.status === 'Commission paid' && (
                      <span style={{ fontSize: 10, color: C.teal, display: 'flex', alignItems: 'center', gap: 3 }}>
                        <i className="ti ti-check" />Paid {c.paid_at && fmtDate(c.paid_at)}
                      </span>
                    )}
                    <button
                      onClick={() => setConfirm({ type: 'delete', id: c.id })}
                      style={{ fontSize: 11, padding: '4px 6px', background: 'transparent', border: 'none', color: 'var(--text3)', cursor: 'pointer' }}
                      title="Delete record"
                    >
                      <i className="ti ti-trash" />
                    </button>
                  </div>
                </div>
              )
            })}
          </Card>
        </div>
      )}

      {/* Confirm dialogs */}
      <ConfirmDialog
        open={confirm?.type === 'cancel'}
        title="Cancel contract"
        message="Mark this contract as cancelled? Commission will not be paid. The record will remain for audit purposes."
        onConfirm={() => cancelContract(confirm.id)}
        onCancel={() => setConfirm(null)}
        danger
      />
      <ConfirmDialog
        open={confirm?.type === 'delete'}
        title="Delete contract record"
        message="Permanently delete this contract entry? This cannot be undone."
        onConfirm={() => deleteContract(confirm.id)}
        onCancel={() => setConfirm(null)}
        danger
      />
    </div>
  )
}
