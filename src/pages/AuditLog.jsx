import { useState } from 'react'
import { Card, Badge, fmtDate, C, BG } from '../components/UI'

export const ACTION_LABELS = {
  login: { label: 'Login', color: 'green', icon: 'ti-login' },
  logout: { label: 'Logout', color: 'blue', icon: 'ti-logout' },
  login_failed: { label: 'Failed login', color: 'red', icon: 'ti-lock' },
  password_changed: { label: 'Password changed', color: 'amber', icon: 'ti-key' },
  worker_created: { label: 'Worker created', color: 'purple', icon: 'ti-user-plus' },
  employee_created: { label: 'Employee created', color: 'green', icon: 'ti-user-plus' },
  employee_updated: { label: 'Employee updated', color: 'blue', icon: 'ti-user-edit' },
  employee_deleted: { label: 'Employee deleted', color: 'red', icon: 'ti-user-minus' },
  bank_viewed: { label: 'Bank details viewed', color: 'amber', icon: 'ti-eye' },
  bank_updated: { label: 'Bank details updated', color: 'red', icon: 'ti-pencil' },
  leave_submitted: { label: 'Leave submitted', color: 'blue', icon: 'ti-calendar-plus' },
  leave_approved: { label: 'Leave approved', color: 'green', icon: 'ti-calendar-check' },
  leave_rejected: { label: 'Leave rejected', color: 'red', icon: 'ti-calendar-x' },
  document_uploaded: { label: 'Document uploaded', color: 'blue', icon: 'ti-upload' },
  document_approved: { label: 'Document approved', color: 'green', icon: 'ti-circle-check' },
  document_rejected: { label: 'Document rejected', color: 'red', icon: 'ti-circle-x' },
  payroll_created: { label: 'Payroll created', color: 'blue', icon: 'ti-file-plus' },
  payroll_approved: { label: 'Payroll approved', color: 'green', icon: 'ti-check' },
  payroll_paid: { label: 'Payroll paid', color: 'teal', icon: 'ti-cash' },
  expense_submitted: { label: 'Expense submitted', color: 'blue', icon: 'ti-receipt' },
  expense_approved: { label: 'Expense approved', color: 'green', icon: 'ti-receipt-check' },
  expense_rejected: { label: 'Expense rejected', color: 'red', icon: 'ti-receipt-off' },
  equipment_assigned: { label: 'Equipment assigned', color: 'purple', icon: 'ti-device-laptop' },
  equipment_returned: { label: 'Equipment returned', color: 'amber', icon: 'ti-device-laptop-off' },
  equipment_acknowledged: { label: 'Equipment acknowledged', color: 'teal', icon: 'ti-check' },
  profile_update_requested: { label: 'Profile update requested', color: 'blue', icon: 'ti-user-edit' },
  profile_update_approved: { label: 'Profile update approved', color: 'green', icon: 'ti-user-check' },
  role_changed: { label: 'Role changed', color: 'red', icon: 'ti-shield' },
  account_suspended: { label: 'Account suspended', color: 'red', icon: 'ti-lock' },
  account_activated: { label: 'Account activated', color: 'green', icon: 'ti-lock-open' },
}

export function createLog(auditLogs, setAuditLogs, { action, user, role, entity_type, entity_id, description, old_val, new_val }) {
  const log = { id: Date.now(), action, user_name: user, user_role: role, entity_type: entity_type || '', entity_id: entity_id || '', description, old_value: old_val || null, new_value: new_val || null, created_at: new Date().toISOString() }
  setAuditLogs(p => [log, ...p])
  return log
}

export default function AuditLog({ auditLogs, employees }) {
  const [filterAction, setFilterAction] = useState('all')
  const [filterRole, setFilterRole]     = useState('all')
  const [filterDate, setFilterDate]     = useState('')
  const [search, setSearch]             = useState('')

  const filtered = auditLogs.filter(l => {
    if (filterAction !== 'all' && l.action !== filterAction) return false
    if (filterRole !== 'all' && l.user_role !== filterRole) return false
    if (filterDate && !l.created_at.startsWith(filterDate)) return false
    if (search && !`${l.user_name} ${l.description} ${l.entity_type}`.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const fmt = iso => new Date(iso).toLocaleString('en-GB', { day:'numeric', month:'short', year:'numeric', hour:'2-digit', minute:'2-digit' })

  return (
    <div className="fade-in">
      {/* Security notice */}
      <div style={{ background: BG.amber, border: `1px solid ${C.amber}30`, borderLeft: `3px solid ${C.amber}`, borderRadius: 'var(--r-md)', padding: '10px 14px', display: 'flex', gap: 10, alignItems: 'center', marginBottom: 18, fontSize: 12, color: C.amber, fontWeight: 500 }}>
        <i className="ti ti-shield-lock" style={{ flexShrink: 0, fontSize: 16 }} />
        Audit logs are read-only. All sensitive actions are automatically recorded here.
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{ position: 'relative', flex: 1, minWidth: 180 }}>
          <i className="ti ti-search" style={{ position: 'absolute', left: 10, top: '50%', transform: 'translateY(-50%)', color: 'var(--text3)', fontSize: 13, pointerEvents: 'none' }} />
          <input placeholder="Search user, action..." value={search} onChange={e => setSearch(e.target.value)} style={{ paddingLeft: 32 }} />
        </div>
        <select value={filterAction} onChange={e => setFilterAction(e.target.value)} style={{ width: 'auto' }}>
          <option value="all">All actions</option>
          {Object.entries(ACTION_LABELS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <select value={filterRole} onChange={e => setFilterRole(e.target.value)} style={{ width: 'auto' }}>
          <option value="all">All roles</option>
          <option value="admin">Admin</option>
          <option value="manager">Manager</option>
          <option value="worker">Worker</option>
        </select>
        <input type="date" value={filterDate} onChange={e => setFilterDate(e.target.value)} style={{ width: 'auto' }} />
        {(search || filterAction !== 'all' || filterRole !== 'all' || filterDate) && (
          <button className="ghost" onClick={() => { setSearch(''); setFilterAction('all'); setFilterRole('all'); setFilterDate('') }}>
            <i className="ti ti-x" />Clear
          </button>
        )}
        <span style={{ marginLeft: 'auto', fontSize: 12, color: 'var(--text3)', fontWeight: 500 }}>{filtered.length} entries</span>
      </div>

      {filtered.length === 0 ? (
        <Card><div style={{ textAlign: 'center', padding: '3.5rem' }}>
          <div style={{ width: 60, height: 60, borderRadius: '50%', background: 'var(--bg2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
            <i className="ti ti-shield" style={{ fontSize: 28, color: 'var(--text3)' }} />
          </div>
          <div style={{ fontSize: 14, fontWeight: 600, color: 'var(--text2)', marginBottom: 6 }}>No audit entries</div>
          <div style={{ fontSize: 12, color: 'var(--text3)' }}>Logged actions will appear here automatically.</div>
        </div></Card>
      ) : (
        <Card p="0" style={{ overflow: 'hidden' }}>
          {filtered.map((log, i) => {
            const def = ACTION_LABELS[log.action] || { label: log.action, color: 'blue', icon: 'ti-activity' }
            return (
              <div key={log.id} style={{ display: 'flex', gap: 14, padding: '13px 18px', borderBottom: i < filtered.length - 1 ? '1px solid var(--border)' : 'none', alignItems: 'flex-start', transition: 'background .1s' }} onMouseOver={e => e.currentTarget.style.background = 'var(--bg)'} onMouseOut={e => e.currentTarget.style.background = ''}>
                <div style={{ width: 34, height: 34, borderRadius: '50%', background: BG[def.color] || BG.blue, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1 }}>
                  <i className={`ti ${def.icon}`} style={{ fontSize: 15, color: C[def.color] || C.blue }} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', gap: 7, alignItems: 'center', flexWrap: 'wrap', marginBottom: 4 }}>
                    <span style={{ fontSize: 13, fontWeight: 700, color: 'var(--navy)' }}>{log.user_name}</span>
                    <Badge color={log.user_role === 'admin' ? 'red' : log.user_role === 'manager' ? 'purple' : 'blue'}>{log.user_role}</Badge>
                    <Badge color={def.color}>{def.label}</Badge>
                    {log.entity_type && <span style={{ fontSize: 10.5, color: 'var(--text3)', fontWeight: 500 }}>{log.entity_type}{log.entity_id ? ` #${log.entity_id}` : ''}</span>}
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text2)', lineHeight: 1.5 }}>{log.description}</div>
                  {log.old_value && log.new_value && (
                    <div style={{ marginTop: 6, display: 'flex', gap: 8, fontSize: 11, flexWrap: 'wrap' }}>
                      <span style={{ background: BG.red, color: C.red, padding: '2px 8px', borderRadius: 4, fontWeight: 500 }}>Before: {JSON.stringify(log.old_value)}</span>
                      <span style={{ background: BG.green, color: C.green, padding: '2px 8px', borderRadius: 4, fontWeight: 500 }}>After: {JSON.stringify(log.new_value)}</span>
                    </div>
                  )}
                </div>
                <div style={{ fontSize: 11, color: 'var(--text3)', whiteSpace: 'nowrap', marginTop: 2, textAlign: 'right' }}>{fmt(log.created_at)}</div>
              </div>
            )
          })}
        </Card>
      )}
    </div>
  )
}
