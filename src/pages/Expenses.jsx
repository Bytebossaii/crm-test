import { useState } from 'react'
import { Badge, Card, Lbl, EmptyState, ConfirmDialog, StatCard, C, BG, fmtDate, todayStr, nextId } from '../components/UI'
import { EXPENSE_CATEGORIES } from '../data/initial'

const RECEIPT_REQUIRED_ABOVE = 100 // EUR/USD threshold

export default function Expenses({ expenses, setExpenses, user, onAudit }) {
  const users = { enes: { name: 'Enes Haziri' }, emanuel: { name: 'Emanuel Dushaj' } }
  const uName = users[user]?.name || user
  const [showForm, setShowForm] = useState(false)
  const [filter, setFilter] = useState('all')
  const [filterCat, setFilterCat] = useState('all')
  const [confirm, setConfirm] = useState(null)
  const [rejecting, setRejecting] = useState(null)
  const [rejectReason, setRejectReason] = useState('')

  const initForm = { category: 'Equipment', description: '', amount: '', currency: 'EUR', date: todayStr(), paid_by: uName, receipt_url: '', reimbursement_required: false, notes: '' }
  const [form, setForm] = useState(initForm)
  const setF = k => e => setForm(p => ({ ...p, [k]: e.target.value }))

  const needsReceipt = parseFloat(form.amount) > RECEIPT_REQUIRED_ABOVE

  const add = () => {
    if (!form.description.trim() || !form.amount) return
    if (needsReceipt && !form.receipt_url.trim()) {
      alert(`Expenses over ${form.currency} ${RECEIPT_REQUIRED_ABOVE} require a receipt link.`)
      return
    }
    const exp = { ...form, id: nextId(expenses), amount: parseFloat(form.amount), status: 'Pending', approved_by: '', approved_at: '', rejection_reason: '', payment_date: '', created_by: uName }
    setExpenses(p => [...p, exp])
    onAudit('expense_submitted', `${uName} submitted expense: ${form.description} (${form.currency} ${form.amount})`, 'expense', exp.id)
    setForm(initForm); setShowForm(false)
  }

  const approve = id => {
    setExpenses(p => p.map(e => e.id === id ? { ...e, status: 'Approved', approved_by: uName, approved_at: todayStr() } : e))
    const exp = expenses.find(e => e.id === id)
    onAudit('expense_approved', `${uName} approved expense: ${exp?.description}`, 'expense', id)
  }

  const doReject = () => {
    if (!rejectReason.trim()) { alert('A rejection reason is required.'); return }
    setExpenses(p => p.map(e => e.id === rejecting ? { ...e, status: 'Rejected', rejection_reason: rejectReason, approved_by: uName, approved_at: todayStr() } : e))
    const exp = expenses.find(e => e.id === rejecting)
    onAudit('expense_rejected', `${uName} rejected expense: ${exp?.description}. Reason: ${rejectReason}`, 'expense', rejecting)
    setRejecting(null); setRejectReason('')
  }

  const markPaid = id => {
    setExpenses(p => p.map(e => e.id === id ? { ...e, status: 'Paid', payment_date: todayStr() } : e))
  }

  const del = id => { setExpenses(p => p.filter(e => e.id !== id)); setConfirm(null) }

  const filtered = expenses.filter(e => {
    if (filter !== 'all' && e.status !== filter) return false
    if (filterCat !== 'all' && e.category !== filterCat) return false
    return true
  })

  const totalApproved = expenses.filter(e => e.status === 'Approved' || e.status === 'Paid').reduce((s, e) => s + (e.currency === 'EUR' ? e.amount : 0), 0)
  const totalUSD = expenses.filter(e => e.status === 'Approved' || e.status === 'Paid').reduce((s, e) => s + (e.currency === 'USD' ? e.amount : 0), 0)
  const pending = expenses.filter(e => e.status === 'Pending').length
  const pendingReimburse = expenses.filter(e => e.reimbursement_required && e.status !== 'Paid').length

  const STATUS_COLOR = { Pending: 'amber', Approved: 'green', Rejected: 'red', Paid: 'teal' }

  return (
    <div className="fade-in">
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(140px,1fr))', gap: 10, marginBottom: 16 }}>
        <StatCard icon="ti-cash" label="Approved (EUR)" value={`€${totalApproved.toFixed(0)}`} color="var(--green)" />
        <StatCard icon="ti-cash" label="Approved (USD)" value={`$${totalUSD.toFixed(0)}`} color="var(--blue)" />
        <StatCard icon="ti-clock" label="Pending approval" value={pending} color="var(--amber)" />
        <StatCard icon="ti-rotate" label="Reimbursements pending" value={pendingReimburse} color="var(--purple)" />
      </div>

      <div style={{ display: 'flex', gap: 8, marginBottom: 14, flexWrap: 'wrap', alignItems: 'center' }}>
        <div style={{display:'flex',gap:4,background:'var(--bg2)',padding:3,borderRadius:'var(--r-md)'}}>
          {['all','Pending','Approved','Rejected','Paid'].map(f=>(
            <button key={f} onClick={()=>setFilter(f)} style={{padding:'5px 12px',borderRadius:'var(--r)',border:'none',fontSize:11.5,fontWeight:500,background:filter===f?'var(--surface)':'transparent',color:filter===f?'var(--navy)':'var(--text2)',boxShadow:filter===f?'var(--sh)':'none',transform:'none'}}>{f==='all'?'All':f}</button>
          ))}
        </div>
        <select value={filterCat} onChange={e => setFilterCat(e.target.value)} style={{ width: 'auto', fontSize: 12 }}>
          <option value="all">All categories</option>
          {EXPENSE_CATEGORIES.map(c => <option key={c}>{c}</option>)}
        </select>
        <button className="primary" onClick={() => setShowForm(s => !s)} style={{ marginLeft: 'auto' }}>
          <i className={`ti ti-${showForm ? 'x' : 'plus'}`} />{showForm ? 'Cancel' : 'Add expense'}
        </button>
      </div>

      {/* Reject dialog */}
      {rejecting && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000 }}>
          <Card style={{ width: 380, padding: '1.5rem' }}>
            <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 8 }}>Reject expense</div>
            <div style={{ fontSize: 13, color: 'var(--text2)', marginBottom: 14 }}>Provide a reason for rejection. This will be visible to the submitter.</div>
            <Lbl required>Rejection reason</Lbl>
            <textarea value={rejectReason} onChange={e => setRejectReason(e.target.value)} placeholder="Explain why this expense is rejected..." rows={3} style={{ resize: 'vertical', marginBottom: 14 }} />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
              <button onClick={() => { setRejecting(null); setRejectReason('') }}>Cancel</button>
              <button className="danger" onClick={doReject}><i className="ti ti-x" />Reject expense</button>
            </div>
          </Card>
        </div>
      )}

      {showForm && (
        <Card style={{ marginBottom: 14 }}>
          <div style={{ fontWeight: 600, fontSize: 13, marginBottom: 14 }}>New expense</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 10 }}>
            <div style={{ gridColumn: '1/-1' }}><Lbl required>Description</Lbl><input placeholder="e.g. Jabra headsets x4" value={form.description} onChange={setF('description')} /></div>
            <div><Lbl>Category</Lbl><select value={form.category} onChange={setF('category')}>{EXPENSE_CATEGORIES.map(c => <option key={c}>{c}</option>)}</select></div>
            <div><Lbl required>Amount</Lbl><input type="number" placeholder="0.00" value={form.amount} onChange={setF('amount')} min="0" step="0.01" /></div>
            <div><Lbl>Currency</Lbl><select value={form.currency} onChange={setF('currency')}><option>EUR</option><option>USD</option></select></div>
            <div><Lbl>Date</Lbl><input type="date" value={form.date} onChange={setF('date')} /></div>
            <div style={{ gridColumn: '1/-1' }}>
              <Lbl required={needsReceipt}>Receipt link {needsReceipt && <span style={{ color: C.red }}>(required — amount exceeds {form.currency} {RECEIPT_REQUIRED_ABOVE})</span>}</Lbl>
              <input placeholder="https://drive.google.com/... or invoice URL" value={form.receipt_url} onChange={setF('receipt_url')} style={needsReceipt && !form.receipt_url ? { borderColor: C.red } : {}} />
              <div style={{ fontSize: 11, color: 'var(--text3)', marginTop: 4 }}>Paste a Google Drive, Dropbox, or direct link to your receipt/invoice.</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <input type="checkbox" id="reimb" checked={form.reimbursement_required} onChange={e => setForm(p => ({ ...p, reimbursement_required: e.target.checked }))} style={{ width: 'auto' }} />
              <label htmlFor="reimb" style={{ fontSize: 13, cursor: 'pointer' }}>Reimbursement required (paid out of pocket)</label>
            </div>
            <div style={{ gridColumn: '1/-1' }}><Lbl>Notes</Lbl><input placeholder="Optional notes..." value={form.notes} onChange={setF('notes')} /></div>
          </div>
          <button className="primary" onClick={add}><i className="ti ti-check" />Save expense</button>
        </Card>
      )}

      {expenses.length === 0 ? (
        <EmptyState icon="ti-receipt-2" title="No expenses recorded" description="Track company spending by adding expenses." action="Add expense" onAction={() => setShowForm(true)} />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map(e => (
            <Card key={e.id} style={{ padding: '1rem 1.25rem', borderLeft: `3px solid ${C[STATUS_COLOR[e.status]] || C.blue}`, background: e.status==='Pending'?'#fffdf7':e.status==='Rejected'?'#fff9f9':'var(--surface)' }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 10 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap', marginBottom: 5 }}>
                    <span style={{ fontSize: 14, fontWeight: 600 }}>{e.description}</span>
                    <Badge color={STATUS_COLOR[e.status] || 'blue'}>{e.status}</Badge>
                    <Badge color="blue">{e.category}</Badge>
                    {e.reimbursement_required && <Badge color="purple"><i className="ti ti-rotate" style={{ fontSize: 10 }} />Reimbursement</Badge>}
                  </div>
                  <div style={{ display: 'flex', gap: 16, fontSize: 12, color: 'var(--text2)', flexWrap: 'wrap' }}>
                    <span style={{ fontWeight: 700, fontSize: 15, color: 'var(--text)' }}>{e.currency === 'EUR' ? '€' : '$'}{e.amount.toFixed(2)}</span>
                    <span><i className="ti ti-calendar" style={{ fontSize: 11 }} /> {fmtDate(e.date)}</span>
                    <span>Paid by: {e.paid_by}</span>
                    {e.approved_by && <span>Reviewed by: {e.approved_by}</span>}
                  </div>
                  {e.receipt_url && (
                    <div style={{ marginTop: 6 }}>
                      <a href={e.receipt_url} target="_blank" rel="noopener noreferrer" style={{ fontSize: 12, color: C.blue, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                        <i className="ti ti-paperclip" style={{ fontSize: 12 }} />View receipt
                      </a>
                    </div>
                  )}
                  {!e.receipt_url && parseFloat(e.amount) > RECEIPT_REQUIRED_ABOVE && e.status === 'Pending' && (
                    <div style={{ marginTop: 4, fontSize: 11, color: C.red, display: 'flex', gap: 4 }}>
                      <i className="ti ti-alert-circle" />Receipt required for amounts over {e.currency} {RECEIPT_REQUIRED_ABOVE}
                    </div>
                  )}
                  {e.rejection_reason && (
                    <div style={{ marginTop: 6, background: BG.red, borderRadius: 6, padding: '5px 10px', fontSize: 12, color: C.red }}>
                      <strong>Rejection reason:</strong> {e.rejection_reason}
                    </div>
                  )}
                  {e.notes && <div style={{ marginTop: 4, fontSize: 12, color: 'var(--text3)' }}>{e.notes}</div>}
                </div>
                <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                  {e.status === 'Pending' && <>
                    <button onClick={() => approve(e.id)} style={{ fontSize: 11, background: BG.green, color: C.green, border: `1px solid ${C.green}`, borderRadius: 6, padding: '5px 10px', cursor: 'pointer', fontFamily: 'inherit' }}><i className="ti ti-check" />Approve</button>
                    <button onClick={() => { setRejecting(e.id); setRejectReason('') }} style={{ fontSize: 11, background: BG.red, color: C.red, border: `1px solid ${C.red}`, borderRadius: 6, padding: '5px 10px', cursor: 'pointer', fontFamily: 'inherit' }}><i className="ti ti-x" />Reject</button>
                  </>}
                  {e.status === 'Approved' && e.reimbursement_required && (
                    <button onClick={() => markPaid(e.id)} style={{ fontSize: 11, background: BG.teal, color: C.teal, border: `1px solid ${C.teal}`, borderRadius: 6, padding: '5px 10px', cursor: 'pointer', fontFamily: 'inherit' }}><i className="ti ti-cash" />Mark paid</button>
                  )}
                  <button className="ghost" onClick={() => setConfirm(e.id)} style={{ fontSize: 11, color: 'var(--text3)', padding: '5px 8px' }}><i className="ti ti-trash" /></button>
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}
      <ConfirmDialog open={!!confirm} title="Delete expense" message="Remove this expense record?" onConfirm={() => del(confirm)} onCancel={() => setConfirm(null)} danger />
    </div>
  )
}
