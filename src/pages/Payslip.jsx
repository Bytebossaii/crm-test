import { useState } from 'react'
import { Card, Lbl, Badge, Avatar, C, BG, fmtDate, todayStr, nextId } from '../components/UI'
import { PERF_MONTHS as MONTHS_LIST } from '../data/initial'

const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
const WORKFLOW = ['Draft','Reviewed','Approved','Paid','Cancelled']
const WORKFLOW_COLORS = { Draft:'blue', Reviewed:'amber', Approved:'green', Paid:'teal', Cancelled:'red' }
const NEXT_STATUS = { Draft:'Reviewed', Reviewed:'Approved', Approved:'Paid' }
const NEXT_LABEL  = { Draft:'Mark reviewed', Reviewed:'Approve', Approved:'Mark paid' }
const NEXT_ICON   = { Draft:'ti-eye', Reviewed:'ti-check', Approved:'ti-cash' }

function calcPay(emp, d) {
  const isDir = emp.vertical === 'All verticals'
  const base = 500
  let comm = 0, override = 0, bonus = 0, bonuses = []
  if (isDir) {
    comm = d.contracts * d.avgComm * 0.08
    override = d.workersProd * 0.01
  } else {
    comm = d.contracts * d.avgComm * 0.07
    if (d.contracts >= 10) { bonuses.push({ label:'10+ contracts/month', amount:1500 }); bonus+=1500 }
    if (d.contracts >= 30) { bonuses.push({ label:'30+ contracts/month', amount:1500 }); bonus+=1500 }
    if (d.biweekly)        { bonuses.push({ label:'20 in 2 weeks', amount:2500 });        bonus+=2500 }
  }
  return { base, comm, override, bonus, bonuses, total:comm+override+bonus, isDir }
}

function PayslipDoc({ emp, month, year, d, calc }) {
  const fmt = n => n.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})
  return (
    <div id="payslip-doc" style={{fontFamily:'Arial,sans-serif',maxWidth:680,margin:'0 auto',padding:'2rem',background:'#fff',color:'#111'}}>
      <div style={{display:'flex',justifyContent:'space-between',borderBottom:'3px solid #0D1B2A',paddingBottom:'1rem',marginBottom:'1.5rem'}}>
        <div>
          <div style={{fontSize:20,fontWeight:700,color:'#0D1B2A'}}>MEI FINANCIAL SERVICES</div>
          <div style={{fontSize:11,color:'#666',marginTop:4}}>Internal Operations Hub</div>
        </div>
        <div style={{textAlign:'right'}}>
          <div style={{fontSize:13,fontWeight:700,color:'#0D1B2A',textTransform:'uppercase'}}>Pay Slip</div>
          <div style={{fontSize:12,color:'#666',marginTop:3}}>{month} {year}</div>
          <div style={{fontSize:10,color:'#999',marginTop:2}}>Ref: {emp.employee_id}-{month.slice(0,3).toUpperCase()}{year}</div>
        </div>
      </div>
      <div style={{background:'#F4F5F7',borderRadius:8,padding:'1rem',marginBottom:'1.5rem',display:'grid',gridTemplateColumns:'1fr 1fr',gap:'1rem'}}>
        <div>
          <div style={{fontSize:10,fontWeight:700,color:'#999',textTransform:'uppercase',marginBottom:4}}>Employee</div>
          <div style={{fontSize:15,fontWeight:700}}>{emp.first} {emp.last}</div>
          <div style={{fontSize:12,color:'#666'}}>{emp.employee_id} · {emp.job_title||'Appointment Setter'}</div>
        </div>
        <div>
          <div style={{fontSize:10,fontWeight:700,color:'#999',textTransform:'uppercase',marginBottom:4}}>Details</div>
          <div style={{fontSize:12}}>Shift: {emp.shift}</div>
          <div style={{fontSize:12}}>Payment: {emp.payment_method}</div>
        </div>
      </div>
      <table style={{width:'100%',borderCollapse:'collapse',marginBottom:'1.5rem'}}>
        <thead>
          <tr style={{background:'#0D1B2A'}}>
            {['Component','Calculation','Amount'].map(h => (
              <th key={h} style={{padding:'9px 12px',textAlign:h==='Amount'?'right':'left',fontSize:10,color:'#C9A84C',fontWeight:600,textTransform:'uppercase'}}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr style={{borderBottom:'1px solid #E5E7EB'}}>
            <td style={{padding:'9px 12px',fontSize:12}}>Base salary</td>
            <td style={{padding:'9px 12px',fontSize:11,color:'#666'}}>Fixed monthly</td>
            <td style={{padding:'9px 12px',fontSize:12,fontWeight:600,textAlign:'right'}}>€{fmt(calc.base)}</td>
          </tr>
          <tr style={{borderBottom:'1px solid #E5E7EB',background:'#F9FAFB'}}>
            <td style={{padding:'9px 12px',fontSize:12}}>Commission ({calc.isDir?'8%':'7%'})</td>
            <td style={{padding:'9px 12px',fontSize:11,color:'#666'}}>{d.contracts} × ${d.avgComm} × {calc.isDir?'8%':'7%'}</td>
            <td style={{padding:'9px 12px',fontSize:12,fontWeight:600,textAlign:'right'}}>${fmt(calc.comm)}</td>
          </tr>
          {calc.isDir && (
            <tr style={{borderBottom:'1px solid #E5E7EB'}}>
              <td style={{padding:'9px 12px',fontSize:12}}>Management override (1%)</td>
              <td style={{padding:'9px 12px',fontSize:11,color:'#666'}}>${(d.workersProd).toLocaleString()} × 1%</td>
              <td style={{padding:'9px 12px',fontSize:12,fontWeight:600,textAlign:'right'}}>${fmt(calc.override)}</td>
            </tr>
          )}
          {calc.bonuses.map((b,i) => (
            <tr key={i} style={{borderBottom:'1px solid #E5E7EB',background:'#F9FAFB'}}>
              <td style={{padding:'9px 12px',fontSize:12}}>
                <span style={{background:'#E8F5EE',color:'#2D7D46',fontSize:9,fontWeight:700,padding:'2px 5px',borderRadius:3,marginRight:6}}>BONUS</span>
                {b.label}
              </td>
              <td style={{padding:'9px 12px',fontSize:11,color:'#666'}}>Milestone reached</td>
              <td style={{padding:'9px 12px',fontSize:12,fontWeight:700,textAlign:'right',color:'#2D7D46'}}>${fmt(b.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div style={{display:'flex',justifyContent:'flex-end',marginBottom:'1.5rem'}}>
        <div style={{background:'#0D1B2A',borderRadius:10,padding:'1rem 1.25rem',minWidth:280}}>
          <div style={{display:'flex',justifyContent:'space-between',marginBottom:6}}>
            <span style={{fontSize:11,color:'rgba(255,255,255,0.5)'}}>Base (EUR)</span>
            <span style={{fontSize:11,color:'#fff',fontWeight:600}}>€{fmt(calc.base)}</span>
          </div>
          <div style={{display:'flex',justifyContent:'space-between',marginBottom:6}}>
            <span style={{fontSize:11,color:'rgba(255,255,255,0.5)'}}>Commissions (USD)</span>
            <span style={{fontSize:11,color:'#fff',fontWeight:600}}>${fmt(calc.comm+calc.override)}</span>
          </div>
          {calc.bonus > 0 && (
            <div style={{display:'flex',justifyContent:'space-between',marginBottom:6}}>
              <span style={{fontSize:11,color:'rgba(255,255,255,0.5)'}}>Bonuses (USD)</span>
              <span style={{fontSize:11,color:'#C9A84C',fontWeight:600}}>${fmt(calc.bonus)}</span>
            </div>
          )}
          <div style={{height:1,background:'rgba(255,255,255,0.15)',margin:'8px 0'}} />
          <div style={{display:'flex',justifyContent:'space-between',alignItems:'center'}}>
            <span style={{fontSize:12,color:'#C9A84C',fontWeight:600}}>Total</span>
            <span style={{fontSize:17,color:'#C9A84C',fontWeight:700}}>€{fmt(calc.base)} + ${fmt(calc.total)}</span>
          </div>
        </div>
      </div>
      <div style={{borderTop:'1px solid #E5E7EB',paddingTop:'1rem',display:'flex',justifyContent:'space-between',fontSize:10,color:'#999'}}>
        <span>Generated: {new Date().toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric'})}</span>
        <span>MEI Financial Services — Confidential</span>
      </div>
      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:'3rem',marginTop:'2rem'}}>
        <div style={{borderTop:'1px solid #111',paddingTop:5}}>
          <div style={{fontSize:10,color:'#666'}}>Employee signature</div>
          <div style={{fontSize:11,marginTop:2}}>{emp.first} {emp.last}</div>
        </div>
        <div style={{borderTop:'1px solid #111',paddingTop:5}}>
          <div style={{fontSize:10,color:'#666'}}>Authorized by</div>
          <div style={{fontSize:11,marginTop:2}}>Emanuel Dushaj — CEO</div>
        </div>
      </div>
    </div>
  )
}

export default function PayslipPage({ employees, payrollRuns, setPayrollRuns, user, onAudit, contracts: contractsData }) {
  const users = { enes:{name:'Enes Haziri'}, emanuel:{name:'Emanuel Dushaj'} }
  const uName = users[user]?.name || user
  const now = new Date()
  const [view, setView]       = useState('runs')
  const [empId, setEmpId]     = useState('')
  const [month, setMonth]     = useState(MONTHS[now.getMonth()])
  const [year, setYear]       = useState(now.getFullYear())
  const [hours, setHours]     = useState('')
  const [numContracts, setNumContracts] = useState('')
  const [avgComm, setAvgComm] = useState('1000')
  const [wProd, setWProd]     = useState('')
  const [biweekly, setBiweekly] = useState(false)
  const [showSlip, setShowSlip] = useState(false)
  const [noteInput, setNoteInput] = useState({})

  const emp   = employees.find(e => e.id === parseInt(empId))
  const isDir = emp?.vertical === 'All verticals'
  const d     = { hours:parseFloat(hours)||0, contracts:parseInt(numContracts)||0, avgComm:parseFloat(avgComm)||0, workersProd:parseFloat(wProd)||0, biweekly }
  const calc  = emp && numContracts !== '' ? calcPay(emp, d) : null

  // Contracts from confirmed deals for this employee+month
  const contractsForEmp = (!emp || !contractsData) ? [] : contractsData.filter(c => {
    if (c.emp_id !== emp.id || c.status === 'Cancelled') return false
    const cd = new Date(c.contract_date)
    return MONTHS[cd.getMonth()] === month && cd.getFullYear() === parseInt(year)
  })

  const autoFill = () => {
    if (!contractsForEmp.length) return
    const count = contractsForEmp.length
    const avg   = Math.round(contractsForEmp.reduce((s,c) => s+c.contract_value,0) / count)
    setNumContracts(String(count))
    setAvgComm(String(avg))
    setShowSlip(false)
  }

  const print = () => {
    const content = document.getElementById('payslip-doc').innerHTML
    const w = window.open('','_blank')
    w.document.write(`<!DOCTYPE html><html><head><title>Payslip</title><style>body{margin:0;padding:20px;font-family:Arial,sans-serif}@media print{@page{margin:1.5cm;size:A4}}</style></head><body>${content}<script>window.onload=()=>window.print()<\/script></body></html>`)
    w.document.close()
  }

  const saveRun = () => {
    if (!emp || !calc) return
    const run = {
      id:nextId(payrollRuns), emp_id:emp.id, emp_name:`${emp.first} ${emp.last}`,
      month, year, hours:d.hours, contracts:d.contracts,
      base_eur:calc.base, comm_usd:calc.comm, override_usd:calc.override, bonus_usd:calc.bonus, total_usd:calc.total,
      status:'Draft', created_by:uName, created_at:todayStr(),
      reviewed_by:'', approved_by:'', paid_at:'', note:''
    }
    setPayrollRuns(p => [...p, run])
    onAudit('payroll_created', `${uName} created payroll draft for ${emp.first} ${emp.last} — ${month} ${year}`, 'payroll', run.id)
    setView('runs')
  }

  const advance = (id, toStatus) => {
    const run = payrollRuns.find(r => r.id===id)
    const updated = {...run, status:toStatus}
    if (toStatus==='Reviewed') updated.reviewed_by = uName
    if (toStatus==='Approved') updated.approved_by = uName
    if (toStatus==='Paid')     updated.paid_at = todayStr()
    setPayrollRuns(p => p.map(r => r.id===id ? updated : r))
    const map = {Reviewed:'payroll_reviewed', Approved:'payroll_approved', Paid:'payroll_paid'}
    if (map[toStatus]) onAudit(map[toStatus], `${uName} moved payroll for ${run.emp_name} to ${toStatus}`, 'payroll', id)
  }

  const cancel = id => setPayrollRuns(p => p.map(r => r.id===id ? {...r, status:'Cancelled'} : r))

  const addNote = id => {
    if (!noteInput[id]?.trim()) return
    setPayrollRuns(p => p.map(r => r.id===id ? {...r, note:(r.note?r.note+'\n':'')+`[${uName}] ${noteInput[id]}`} : r))
    setNoteInput(p => ({...p, [id]:''}))
  }

  return (
    <div className="fade-in">
      {/* Tab switcher */}
      <div style={{display:'flex',gap:8,marginBottom:20}}>
        {[{v:'runs',l:'Payroll runs',i:'ti-history'},{v:'generator',l:'Generate payslip',i:'ti-file-invoice'}].map(t => (
          <button key={t.v} onClick={() => setView(t.v)} style={{background:view===t.v?'var(--navy)':'var(--surface)',color:view===t.v?'#fff':'var(--text)',borderColor:view===t.v?'var(--navy)':'var(--border2)',fontSize:12}}>
            <i className={`ti ${t.i}`} />{t.l} {t.v==='runs'?`(${payrollRuns.length})`:''}
          </button>
        ))}
      </div>

      {/* ── RUNS LIST ── */}
      {view==='runs' && (
        <div>
          <div style={{display:'flex',gap:10,marginBottom:14,flexWrap:'wrap'}}>
            {WORKFLOW.map(s => (
              <span key={s} style={{fontSize:11,fontWeight:600,padding:'3px 10px',borderRadius:4,background:BG[WORKFLOW_COLORS[s]],color:C[WORKFLOW_COLORS[s]]}}>{s}</span>
            ))}
          </div>
          {payrollRuns.length === 0 ? (
            <div style={{textAlign:'center',padding:'3rem',color:'var(--text2)',fontSize:13}}>
              No payroll runs yet. Generate a payslip draft first.
            </div>
          ) : (
            <div style={{display:'flex',flexDirection:'column',gap:12}}>
              {[...payrollRuns].sort((a,b)=>b.id-a.id).map(run => {
                const e = employees.find(x => x.id===run.emp_id)
                const next = NEXT_STATUS[run.status]
                return (
                  <Card key={run.id} style={{padding:'1rem 1.25rem',borderLeft:`4px solid ${C[WORKFLOW_COLORS[run.status]]||C.blue}`}}>
                    <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',flexWrap:'wrap',gap:12}}>
                      <div style={{flex:1}}>
                        <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginBottom:6}}>
                          {e && <Avatar e={e} size={26} />}
                          <span style={{fontSize:14,fontWeight:700}}>{run.emp_name}</span>
                          <span style={{fontSize:12,color:'var(--text2)'}}>{run.month} {run.year}</span>
                          <span style={{fontSize:11,fontWeight:600,padding:'2px 8px',borderRadius:4,background:BG[WORKFLOW_COLORS[run.status]],color:C[WORKFLOW_COLORS[run.status]]}}>{run.status}</span>
                        </div>
                        <div style={{display:'flex',gap:16,fontSize:12,color:'var(--text2)',flexWrap:'wrap',marginBottom:5}}>
                          <span>Base: <strong>€{run.base_eur}</strong></span>
                          <span>Commission: <strong>${run.comm_usd.toFixed(0)}</strong></span>
                          {run.bonus_usd > 0 && <span style={{color:C.green}}>Bonuses: <strong>${run.bonus_usd.toFixed(0)}</strong></span>}
                          <span>Total: <strong>€{run.base_eur} + ${run.total_usd.toFixed(0)}</strong></span>
                        </div>
                        <div style={{fontSize:11,color:'var(--text3)',display:'flex',gap:12,flexWrap:'wrap'}}>
                          <span>Created by {run.created_by} on {fmtDate(run.created_at)}</span>
                          {run.reviewed_by && <span>Reviewed by {run.reviewed_by}</span>}
                          {run.approved_by && <span>Approved by {run.approved_by}</span>}
                          {run.paid_at && <span>Paid {fmtDate(run.paid_at)}</span>}
                        </div>
                        {run.note && (
                          <div style={{marginTop:6,background:'var(--bg)',borderRadius:6,padding:'6px 10px',fontSize:11,color:'var(--text2)',whiteSpace:'pre-line'}}>
                            {run.note}
                          </div>
                        )}
                        {run.status !== 'Paid' && run.status !== 'Cancelled' && (
                          <div style={{display:'flex',gap:8,marginTop:8,alignItems:'center'}}>
                            <input
                              placeholder="Add a note..."
                              value={noteInput[run.id]||''}
                              onChange={e => setNoteInput(p=>({...p,[run.id]:e.target.value}))}
                              onKeyDown={e => e.key==='Enter' && addNote(run.id)}
                              style={{fontSize:11,padding:'5px 8px',maxWidth:240}}
                            />
                            <button onClick={() => addNote(run.id)} style={{fontSize:11,padding:'5px 10px'}}><i className="ti ti-send" />Add</button>
                          </div>
                        )}
                      </div>
                      <div style={{display:'flex',flexDirection:'column',gap:6,flexShrink:0}}>
                        {next && (
                          <button
                            onClick={() => advance(run.id, next)}
                            style={{fontSize:11,padding:'6px 12px',background:BG[WORKFLOW_COLORS[next]],color:C[WORKFLOW_COLORS[next]],border:`1px solid ${C[WORKFLOW_COLORS[next]]}`,borderRadius:6,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:5}}
                          >
                            <i className={`ti ${NEXT_ICON[run.status]}`} />{NEXT_LABEL[run.status]}
                          </button>
                        )}
                        {run.status !== 'Paid' && run.status !== 'Cancelled' && (
                          <button onClick={() => cancel(run.id)} style={{fontSize:11,padding:'5px 10px',background:'transparent',color:'var(--text3)',border:'1px solid var(--border2)',borderRadius:6,cursor:'pointer',fontFamily:'inherit'}}>Cancel</button>
                        )}
                        <button
                          onClick={() => {
                            const alreadySent = run.sent_to_worker
                            setPayrollRuns(p => p.map(r => r.id === run.id ? { ...r, sent_to_worker: !alreadySent, sent_at: !alreadySent ? todayStr() : null } : r))
                            onAudit('document_approved', `${uName} ${!alreadySent ? 'sent' : 'unsent'} payslip to worker: ${run.emp_name}`, 'payroll', run.id)
                          }}
                          style={{fontSize:11,padding:'6px 12px',background:run.sent_to_worker?BG.green:BG.blue,color:run.sent_to_worker?C.green:C.blue,border:`1px solid ${run.sent_to_worker?C.green:C.blue}20`,borderRadius:6,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:5}}
                        >
                          <i className={`ti ${run.sent_to_worker?'ti-eye-off':'ti-send'}`} />
                          {run.sent_to_worker ? 'Unsend from worker' : 'Send to worker'}
                        </button>
                        {run.sent_to_worker && run.sent_at && (
                          <span style={{fontSize:10,color:C.green,display:'flex',alignItems:'center',gap:3}}>
                            <i className="ti ti-check" style={{fontSize:10}}/>Sent {fmtDate(run.sent_at)}
                          </span>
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

      {/* ── GENERATOR ── */}
      {view==='generator' && (
        <div style={{display:'grid',gridTemplateColumns:showSlip&&emp?'380px 1fr':'480px',gap:20}}>
          {/* Left column — form */}
          <div>
            <Card style={{marginBottom:14}}>
              <div style={{fontWeight:700,fontSize:14,marginBottom:14,display:'flex',alignItems:'center',gap:8}}>
                <i className="ti ti-file-invoice" style={{color:'var(--blue)',fontSize:18}} />
                Generate payslip
              </div>

              {/* Employee selector */}
              <div style={{marginBottom:12}}>
                <Lbl>Employee</Lbl>
                <select value={empId} onChange={e=>{setEmpId(e.target.value);setShowSlip(false)}}>
                  <option value="">Select employee</option>
                  {employees.map(e => <option key={e.id} value={e.id}>{e.first} {e.last} — {e.employee_id}</option>)}
                </select>
              </div>

              {/* Month + Year */}
              <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:12}}>
                <div>
                  <Lbl>Month</Lbl>
                  <select value={month} onChange={e=>{setMonth(e.target.value);setShowSlip(false)}}>
                    {MONTHS.map(m => <option key={m}>{m}</option>)}
                  </select>
                </div>
                <div>
                  <Lbl>Year</Lbl>
                  <input type="number" value={year} onChange={e=>{setYear(e.target.value);setShowSlip(false)}} min="2026" max="2030" />
                </div>
              </div>

              {emp && (
                <>
                  <div style={{height:1,background:'var(--border)',margin:'0 0 12px'}} />

                  {/* Auto-fill banner */}
                  {contractsForEmp.length > 0 ? (
                    <div style={{background:BG.green,border:`1px solid ${C.green}30`,borderRadius:8,padding:'10px 12px',marginBottom:12}}>
                      <div style={{fontSize:12,fontWeight:700,color:C.green,marginBottom:4}}>
                        <i className="ti ti-file-check" /> {contractsForEmp.length} confirmed contract{contractsForEmp.length!==1?'s':''} for {month} {year}
                      </div>
                      <div style={{fontSize:11,color:C.green,marginBottom:8}}>
                        Total value: ${contractsForEmp.reduce((s,c)=>s+c.contract_value,0).toLocaleString()} ·
                        Commission: ${contractsForEmp.reduce((s,c)=>s+c.commission,0).toFixed(2)}
                      </div>
                      <button onClick={autoFill} style={{fontSize:12,padding:'6px 12px',background:C.green,color:'#fff',border:'none',borderRadius:6,cursor:'pointer',fontFamily:'inherit',fontWeight:600,display:'flex',alignItems:'center',gap:5}}>
                        <i className="ti ti-bolt" />Auto-fill from contracts
                      </button>
                    </div>
                  ) : (
                    <div style={{fontSize:11,color:'var(--text3)',background:'var(--bg)',borderRadius:6,padding:'7px 10px',marginBottom:12}}>
                      <i className="ti ti-info-circle" /> No confirmed contracts for {emp.first} in {month} {year} — enter manually below.
                    </div>
                  )}

                  {/* Inputs */}
                  <div style={{display:'flex',flexDirection:'column',gap:10}}>
                    <div>
                      <Lbl>Hours worked</Lbl>
                      <input type="number" placeholder="160" value={hours} onChange={e=>{setHours(e.target.value);setShowSlip(false)}} min="0" />
                    </div>
                    <div>
                      <Lbl>Contracts closed</Lbl>
                      <input type="number" placeholder="12" value={numContracts} onChange={e=>{setNumContracts(e.target.value);setShowSlip(false)}} min="0" />
                      {numContracts && avgComm && (
                        <div style={{fontSize:11,color:'var(--text3)',marginTop:4}}>
                          {isDir?'8%':'7%'} commission = ${((parseInt(numContracts)||0)*(parseFloat(avgComm)||0)*(isDir?0.08:0.07)).toFixed(2)}
                        </div>
                      )}
                    </div>
                    <div>
                      <Lbl>Avg commission per contract (USD)</Lbl>
                      <input type="number" placeholder="1000" value={avgComm} onChange={e=>{setAvgComm(e.target.value);setShowSlip(false)}} min="0" />
                    </div>
                    {isDir && (
                      <div>
                        <Lbl>Total team production (USD)</Lbl>
                        <input type="number" placeholder="40000" value={wProd} onChange={e=>setWProd(e.target.value)} min="0" />
                        <div style={{fontSize:11,color:'var(--text3)',marginTop:4}}>Override = ${((parseFloat(wProd)||0)*0.01).toFixed(2)}</div>
                      </div>
                    )}
                    {!isDir && (
                      <>
                        <div style={{height:1,background:'var(--border)',margin:'2px 0'}} />
                        <div style={{fontSize:11,fontWeight:700,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'.07em'}}>Bonus milestones</div>
                        {[{label:'10+ contracts/month',amount:1500,hit:(parseInt(numContracts)||0)>=10},{label:'30+ contracts/month',amount:1500,hit:(parseInt(numContracts)||0)>=30}].map(t => (
                          <div key={t.label} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'8px 10px',borderRadius:7,border:`1px solid ${t.hit?C.green:'var(--border)'}`,background:t.hit?BG.green:'transparent'}}>
                            <div style={{display:'flex',alignItems:'center',gap:8}}>
                              <div style={{width:20,height:20,borderRadius:'50%',background:t.hit?C.green:'var(--border2)',display:'flex',alignItems:'center',justifyContent:'center'}}>
                                {t.hit && <i className="ti ti-check" style={{fontSize:11,color:'#fff'}} />}
                              </div>
                              <span style={{fontSize:11,color:t.hit?C.green:'var(--text)'}}>{t.label}</span>
                            </div>
                            <span style={{fontSize:12,fontWeight:700,color:t.hit?C.green:'var(--text3)'}}>${t.amount.toLocaleString()}</span>
                          </div>
                        ))}
                        <div
                          onClick={() => setBiweekly(b=>!b)}
                          style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'8px 10px',borderRadius:7,border:`1px solid ${biweekly?C.blue:'var(--border)'}`,background:biweekly?BG.blue:'transparent',cursor:'pointer'}}
                        >
                          <div style={{display:'flex',alignItems:'center',gap:8}}>
                            <div style={{width:20,height:20,borderRadius:4,border:`2px solid ${biweekly?C.blue:'var(--border2)'}`,background:biweekly?C.blue:'transparent',display:'flex',alignItems:'center',justifyContent:'center'}}>
                              {biweekly && <i className="ti ti-check" style={{fontSize:11,color:'#fff'}} />}
                            </div>
                            <span style={{fontSize:11,color:biweekly?C.blue:'var(--text)'}}>20 contracts in 2 weeks</span>
                          </div>
                          <span style={{fontSize:12,fontWeight:700,color:biweekly?C.blue:'var(--text3)'}}>$2,500</span>
                        </div>
                      </>
                    )}
                  </div>
                </>
              )}
            </Card>

            {/* Live calc */}
            {calc && (
              <Card style={{marginBottom:14}}>
                <div style={{fontSize:11,fontWeight:700,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'.07em',marginBottom:12}}>Live calculation</div>
                {[
                  ['Base salary','€500.00'],
                  [`Commission (${isDir?'8%':'7%'})`,`$${calc.comm.toFixed(2)}`],
                  ...(calc.isDir?[['Override (1%)',`$${calc.override.toFixed(2)}`]]:[]),
                  ...calc.bonuses.map(b=>[`🏆 ${b.label}`,`$${b.amount.toLocaleString()}`])
                ].map(([l,v],i,arr) => (
                  <div key={l} style={{display:'flex',justifyContent:'space-between',fontSize:13,padding:'6px 0',borderBottom:i<arr.length-1?'1px solid var(--border)':'none'}}>
                    <span style={{color:'var(--text2)'}}>{l}</span>
                    <span style={{fontWeight:600,color:l.includes('🏆')?C.green:'var(--text)'}}>{v}</span>
                  </div>
                ))}
                <div style={{display:'flex',justifyContent:'space-between',fontSize:15,padding:'10px 0 0',fontWeight:700,marginTop:4,borderTop:'1px solid var(--border)'}}>
                  <span>Total</span>
                  <span>€500 + ${calc.total.toFixed(2)}</span>
                </div>
              </Card>
            )}

            {/* Action buttons */}
            {emp && numContracts !== '' && (
              <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
                <button
                  onClick={() => setShowSlip(true)}
                  style={{background:'var(--navy)',color:'#fff',border:'none',padding:'9px 16px',fontSize:12,fontWeight:500,borderRadius:8,cursor:'pointer',display:'flex',alignItems:'center',gap:5}}
                >
                  <i className="ti ti-eye" />Preview
                </button>
                {showSlip && (
                  <button
                    onClick={print}
                    style={{background:C.green,color:'#fff',border:'none',padding:'9px 16px',fontSize:12,fontWeight:500,borderRadius:8,cursor:'pointer',display:'flex',alignItems:'center',gap:5}}
                  >
                    <i className="ti ti-printer" />Print / PDF
                  </button>
                )}
                {showSlip && (
                  <button
                    onClick={saveRun}
                    style={{background:BG.purple,color:C.purple,border:`1px solid ${C.purple}`,padding:'9px 16px',fontSize:12,fontWeight:500,borderRadius:8,cursor:'pointer',display:'flex',alignItems:'center',gap:5,fontFamily:'inherit'}}
                  >
                    <i className="ti ti-device-floppy" />Save draft
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Right column — preview */}
          {showSlip && emp && calc && (
            <div>
              <div style={{fontSize:11,fontWeight:700,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'.07em',marginBottom:10}}>
                Preview — {emp.first} {emp.last} · {month} {year}
              </div>
              <div style={{border:'1px solid var(--border)',borderRadius:12,overflow:'hidden',boxShadow:'0 4px 16px rgba(0,0,0,0.08)'}}>
                <PayslipDoc emp={emp} month={month} year={year} d={d} calc={calc} />
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
