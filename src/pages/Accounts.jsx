import { useState, useEffect } from 'react'
import { Card, Lbl, Badge, Avatar, EmptyState, ConfirmDialog, fmtDate, todayStr, nextId } from '../components/UI'
import { ROLES, ROLE_LABELS, ROLE_COLORS } from '../data/initial'
import { db } from '../lib/supabase'

export default function Accounts({ workerAccounts, setWorkerAccounts, employees, leaveRequests, setLeaveRequests, user, onAudit }) {
  const uName = { enes: 'Enes Haziri', emanuel: 'Emanuel Dushaj' }[user] || user
  const [view, setView] = useState('accounts') // accounts | requests | new
  const [form, setForm] = useState({ emp_id: '', username: '', password: 'Welcome1', role: 'worker' })
  const [errors, setErrors] = useState({})
  const [confirm, setConfirm] = useState(null)
  const [filterStatus, setFilterStatus] = useState('all')
  const [managerNote, setManagerNote] = useState({})
  const [saved, setSaved] = useState(false)
  const setF = k => e => setForm(p => ({ ...p, [k]: e.target.value }))

  // ── MEI LEADS SYNC ──────────────────────────────────────────────────────────
  // Worker accounts created here must also exist in the shared `lead_workers`
  // table so the MEI Leads app can authenticate them. Both apps share one
  // Supabase project, so we upsert by username on every change.
  const nameOf = acc => {
    const e = employees.find(x => x.id === acc.emp_id)
    return e ? `${e.first} ${e.last}` : acc.username
  }
  const syncLeadWorker = async acc => {
    try {
      const existing = await db.getAll('lead_workers', { eq: ['username', acc.username] })
      const row = { username: acc.username, password: acc.password, name: nameOf(acc), role: 'worker', status: acc.status }
      if (existing.length) await db.update('lead_workers', existing[0].id, row)
      else await db.insert('lead_workers', row)
    } catch (e) { console.error('lead_workers sync failed:', e) }
  }
  const removeLeadWorker = async username => {
    try {
      const existing = await db.getAll('lead_workers', { eq: ['username', username] })
      if (existing.length) await db.remove('lead_workers', existing[0].id)
    } catch (e) { console.error('lead_workers remove failed:', e) }
  }
  // One-time backfill: ensure existing CRM worker accounts reach lead_workers too
  useEffect(() => { workerAccounts.forEach(acc => syncLeadWorker(acc)) }, []) // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-generate username from employee
  const onEmpChange = e => {
    const empId = parseInt(e.target.value)
    const emp = employees.find(x => x.id === empId)
    const username = emp ? `${emp.first.toLowerCase()}.${emp.last.toLowerCase()}` : ''
    setForm(p => ({ ...p, emp_id: e.target.value, username }))
  }

  const validate = () => {
    const e = {}
    if (!form.emp_id) e.emp_id = 'Select an employee'
    if (!form.username.trim()) e.username = 'Required'
    if (workerAccounts.find(a => a.username === form.username.trim())) e.username = 'Username already exists'
    if (!form.password || form.password.length < 6) e.password = 'Min 6 characters'
    setErrors(e); return Object.keys(e).length === 0
  }

  const createAccount = () => {
    if (!validate()) return
    const acc = { id: nextId(workerAccounts), username: form.username.trim(), password: form.password, emp_id: parseInt(form.emp_id), role: form.role, must_change_password: true, status: 'active', created_by: uName, created_at: todayStr() }
    setWorkerAccounts(p => [...p, acc])
    syncLeadWorker(acc) // mirror into MEI Leads
    setForm({ emp_id: '', username: '', password: 'Welcome1', role: 'worker' })
    setErrors({})
    setSaved(true)
    setTimeout(() => { setSaved(false); setView('accounts') }, 1200)
  }

  const toggleStatus = id => {
    const acc = workerAccounts.find(a => a.id === id)
    if (!acc) return
    const updated = { ...acc, status: acc.status === 'active' ? 'inactive' : 'active' }
    setWorkerAccounts(p => p.map(a => a.id === id ? updated : a))
    syncLeadWorker(updated)
  }
  const resetPassword = id => {
    const acc = workerAccounts.find(a => a.id === id)
    const updated = acc && { ...acc, password: 'Welcome1', must_change_password: true }
    setWorkerAccounts(p => p.map(a => a.id === id ? { ...a, password: 'Welcome1', must_change_password: true } : a))
    if (updated) syncLeadWorker(updated)
    alert('Password reset to Welcome1. Worker must change on next login.')
  }
  const deleteAccount = id => {
    const acc = workerAccounts.find(a => a.id === id)
    setWorkerAccounts(p => p.filter(a => a.id !== id))
    setConfirm(null)
    if (acc) removeLeadWorker(acc.username)
  }

  const pendingRequests = leaveRequests.filter(r => r.status === 'pending')
  const filtered = filterStatus === 'all' ? leaveRequests : leaveRequests.filter(r => r.status === filterStatus)

  const approve = id => {
    const note = managerNote[id] || ''
    setLeaveRequests(p => p.map(r => r.id === id ? { ...r, status: 'approved', manager_note: note, reviewed_by: uName, reviewed_at: todayStr() } : r))
    const r = leaveRequests.find(x => x.id === id)
    if (onAudit) onAudit('leave_approved', `${uName} approved ${r?.request_type?.replace('_',' ')} for ${r?.emp_name} (${r?.days} days)`, 'leave_request', id)
  }
  const reject = id => {
    const note = managerNote[id] || ''
    if (!note.trim()) { alert('Please add a note explaining the rejection before rejecting.'); return }
    setLeaveRequests(p => p.map(r => r.id === id ? { ...r, status: 'rejected', manager_note: note, reviewed_by: uName, reviewed_at: todayStr() } : r))
    const r = leaveRequests.find(x => x.id === id)
    if (onAudit) onAudit('leave_rejected', `${uName} rejected ${r?.request_type?.replace('_',' ')} for ${r?.emp_name}. Reason: ${note}`, 'leave_request', id)
  }

  const TYPE_LABELS = { vacation: 'Vacation', sick_leave: 'Sick leave', unpaid_leave: 'Unpaid leave', other: 'Other' }
  const C = { green: '#2D7D46', red: '#A32D2D', amber: '#854F0B', blue: '#185FA5', purple: '#534AB7' }
  const BG = { green: '#E8F5EE', red: '#FCEBEB', amber: '#FAEEDA', blue: '#E6F1FB', purple: '#EEEDFE' }

  return (
    <div className="fade-in">
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap', alignItems: 'center' }}>
        <button onClick={() => setView('accounts')} style={{ background: view === 'accounts' ? '#0D1B2A' : 'var(--surface)', color: view === 'accounts' ? '#fff' : 'var(--text)', borderColor: view === 'accounts' ? '#0D1B2A' : 'var(--border2)', fontSize: 12 }}>
          <i className="ti ti-users" />Worker accounts ({workerAccounts.length})
        </button>
        <button onClick={() => setView('requests')} style={{ background: view === 'requests' ? '#0D1B2A' : 'var(--surface)', color: view === 'requests' ? '#fff' : 'var(--text)', borderColor: view === 'requests' ? '#0D1B2A' : 'var(--border2)', fontSize: 12, position: 'relative' }}>
          <i className="ti ti-calendar-check" />Leave requests ({leaveRequests.length})
          {pendingRequests.length > 0 && <span style={{ background: '#A32D2D', color: '#fff', borderRadius: 10, fontSize: 9, fontWeight: 700, padding: '1px 5px', marginLeft: 4 }}>{pendingRequests.length}</span>}
        </button>
        {view === 'accounts' && <button className="primary" onClick={() => setView('new')} style={{ marginLeft: 'auto' }}><i className="ti ti-user-plus" />Create worker account</button>}
      </div>

      {/* ── CREATE ACCOUNT ── */}
      {view === 'new' && (
        <div style={{ maxWidth: 500 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
            <button className="ghost" onClick={() => setView('accounts')}><i className="ti ti-arrow-left" />Back</button>
            <div style={{ fontSize: 16, fontWeight: 600 }}>Create worker account</div>
          </div>
          <Card style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              <div>
                <Lbl required>Link to employee</Lbl>
                <select value={form.emp_id} onChange={onEmpChange} style={errors.emp_id ? { borderColor: '#A32D2D' } : {}}>
                  <option value="">Select employee to link account to</option>
                  {employees.filter(e => e.status !== 'Terminated' && !workerAccounts.find(a => a.emp_id === e.id)).map(e => (
                    <option key={e.id} value={e.id}>{e.first} {e.last} — {e.employee_id}</option>
                  ))}
                </select>
                {errors.emp_id && <div style={{ fontSize: 11, color: '#A32D2D', marginTop: 3 }}>{errors.emp_id}</div>}
              </div>
              <div>
                <Lbl required>Username</Lbl>
                <input placeholder="e.g. dijon.baftiu" value={form.username} onChange={setF('username')} style={errors.username ? { borderColor: '#A32D2D' } : {}} />
                {errors.username && <div style={{ fontSize: 11, color: '#A32D2D', marginTop: 3 }}>{errors.username}</div>}
                <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 3 }}>Auto-filled from employee name. Can be edited.</div>
              </div>
              <div>
                <Lbl required>Temporary password</Lbl>
                <input value={form.password} onChange={setF('password')} style={errors.password ? { borderColor: '#A32D2D' } : {}} />
                {errors.password && <div style={{ fontSize: 11, color: '#A32D2D', marginTop: 3 }}>{errors.password}</div>}
                <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 3 }}>Worker must change this on first login.</div>
              </div>
              <div>
                <Lbl>Role</Lbl>
                <select value={form.role} onChange={setF('role')}>
                  <option value="worker">Worker — limited access (own profile + leave requests only)</option>
                  <option value="manager">Manager — can approve leave + view team</option>
                </select>
              </div>
              <div style={{ background: '#E6F1FB', border: '1px solid rgba(24,95,165,0.2)', borderRadius: 8, padding: '10px 14px', fontSize: 12, color: '#185FA5' }}>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>What this worker will be able to do:</div>
                {form.role === 'worker' ? (
                  <ul style={{ paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {['View their own profile','Submit vacation requests','Submit sick leave requests','View their own request history and status','View company documents'].map(i => (
                      <li key={i} style={{ fontSize: 11 }}>{i}</li>
                    ))}
                  </ul>
                ) : (
                  <ul style={{ paddingLeft: 16, display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {['Everything worker can do','View team employee list','Approve/reject leave requests','Add manager notes to requests'].map(i => (
                      <li key={i} style={{ fontSize: 11 }}>{i}</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </Card>
          <div style={{ display: 'flex', gap: 10 }}>
            <button className={saved ? 'success' : 'primary'} onClick={createAccount} style={{ padding: '10px 24px', fontSize: 14 }}>
              {saved ? <><i className="ti ti-check" />Created!</> : <><i className="ti ti-user-plus" />Create account</>}
            </button>
            <button onClick={() => setView('accounts')}>Cancel</button>
          </div>
        </div>
      )}

      {/* ── ACCOUNTS LIST ── */}
      {view === 'accounts' && (
        workerAccounts.length === 0 ? (
          <EmptyState icon="ti-users" title="No worker accounts yet" description="Create login accounts for your employees so they can access the worker portal." action="Create worker account" onAction={() => setView('new')} />
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {workerAccounts.map(acc => {
              const emp = employees.find(e => e.id === acc.emp_id)
              return (
                <Card key={acc.id} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '1rem 1.25rem', flexWrap: 'wrap' }}>
                  {emp ? <Avatar e={emp} size={38} /> : <div style={{ width: 38, height: 38, borderRadius: '50%', background: '#F4F5F7', display: 'flex', alignItems: 'center', justifyContent: 'center' }}><i className="ti ti-user" style={{ color: '#9CA3AF' }} /></div>}
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 600 }}>{emp ? `${emp.first} ${emp.last}` : 'Unknown employee'}</div>
                    <div style={{ fontSize: 12, color: '#6B7280', marginTop: 1 }}>@{acc.username} · Created {fmtDate(acc.created_at)} by {acc.created_by}</div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                      <Badge color={ROLE_COLORS[acc.role] || 'blue'}>{ROLE_LABELS[acc.role] || acc.role}</Badge>
                      <Badge color={acc.status === 'active' ? 'green' : 'red'}>{acc.status}</Badge>
                      {acc.must_change_password && <Badge color="amber"><i className="ti ti-key" />Must change password</Badge>}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button onClick={() => resetPassword(acc.id)} style={{ fontSize: 11 }}><i className="ti ti-key" />Reset password</button>
                    <button onClick={() => toggleStatus(acc.id)} style={{ fontSize: 11 }}>{acc.status === 'active' ? 'Deactivate' : 'Activate'}</button>
                    <button className="danger" onClick={() => setConfirm(acc.id)} style={{ fontSize: 11 }}><i className="ti ti-trash" /></button>
                  </div>
                </Card>
              )
            })}
          </div>
        )
      )}

      {/* ── LEAVE REQUESTS ── */}
      {view === 'requests' && (
        <div>
          <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap' }}>
            {['all', 'pending', 'approved', 'rejected'].map(f => (
              <button key={f} onClick={() => setFilterStatus(f)} style={{ background: filterStatus === f ? '#0D1B2A' : 'var(--surface)', color: filterStatus === f ? '#fff' : 'var(--text)', borderColor: filterStatus === f ? '#0D1B2A' : 'var(--border2)', fontSize: 12, textTransform: 'capitalize' }}>
                {f === 'all' ? 'All' : f.charAt(0).toUpperCase() + f.slice(1)}
                {f === 'pending' && pendingRequests.length > 0 && <span style={{ background: '#A32D2D', color: '#fff', borderRadius: 10, fontSize: 9, fontWeight: 700, padding: '1px 5px', marginLeft: 4 }}>{pendingRequests.length}</span>}
              </button>
            ))}
          </div>
          {filtered.length === 0 ? (
            <EmptyState icon="ti-calendar-check" title="No leave requests" description="Worker leave and vacation requests will appear here." />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {[...filtered].sort((a, b) => b.id - a.id).map(r => {
                const tc = r.request_type === 'vacation' ? 'purple' : r.request_type === 'sick_leave' ? 'red' : 'amber'
                return (
                  <Card key={r.id} style={{ padding: '1rem 1.25rem', borderLeft: `4px solid ${C[tc]}` }}>
                    <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                      <div style={{ flex: 1 }}>
                        <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 6 }}>
                          <span style={{ fontSize: 14, fontWeight: 700 }}>{r.emp_name}</span>
                          <span style={{ fontSize: 11, fontWeight: 600, background: BG[tc], color: C[tc], padding: '2px 8px', borderRadius: 4 }}>{TYPE_LABELS[r.request_type] || r.request_type}</span>
                          <span style={{ fontSize: 11, fontWeight: 600, padding: '2px 8px', borderRadius: 4, background: r.status === 'approved' ? BG.green : r.status === 'rejected' ? BG.red : BG.amber, color: r.status === 'approved' ? C.green : r.status === 'rejected' ? C.red : C.amber }}>{r.status.charAt(0).toUpperCase() + r.status.slice(1)}</span>
                        </div>
                        <div style={{ fontSize: 13 }}>{fmtDate(r.start_date)} → {fmtDate(r.end_date)} · <strong>{r.days} day{r.days !== 1 ? 's' : ''}</strong></div>
                        {r.notes && <div style={{ fontSize: 12, color: '#6B7280', marginTop: 4 }}>Worker note: {r.notes}</div>}
                        <div style={{ fontSize: 11, color: '#9CA3AF', marginTop: 4 }}>Submitted {fmtDate(r.created_at)}</div>
                        {r.manager_note && <div style={{ marginTop: 8, background: r.status === 'approved' ? BG.green : BG.red, borderRadius: 6, padding: '6px 10px', fontSize: 12, color: r.status === 'approved' ? C.green : C.red }}>Your note: {r.manager_note}</div>}
                      </div>
                      {r.status === 'pending' && (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minWidth: 220 }}>
                          <div>
                            <Lbl>Manager note</Lbl>
                            <input placeholder="Add a note (required for rejection)..." value={managerNote[r.id] || ''} onChange={e => setManagerNote(p => ({ ...p, [r.id]: e.target.value }))} style={{ fontSize: 12 }} />
                          </div>
                          <div style={{ display: 'flex', gap: 8 }}>
                            <button onClick={() => approve(r.id)} style={{ flex: 1, justifyContent: 'center', background: BG.green, color: C.green, borderColor: C.green, fontSize: 12 }}><i className="ti ti-check" />Approve</button>
                            <button onClick={() => reject(r.id)} style={{ flex: 1, justifyContent: 'center', background: BG.red, color: C.red, borderColor: C.red, fontSize: 12 }}><i className="ti ti-x" />Reject</button>
                          </div>
                        </div>
                      )}
                    </div>
                  </Card>
                )
              })}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog open={!!confirm} title="Delete worker account" message="This will permanently remove this worker's login access. Their employee profile will remain." onConfirm={() => deleteAccount(confirm)} onCancel={() => setConfirm(null)} danger />
    </div>
  )
}
