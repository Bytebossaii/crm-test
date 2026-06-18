import { useState } from 'react'
import { Badge, Card, Lbl, EmptyState, ConfirmDialog, StatCard, Avatar, C, BG, fmtDate, todayStr, nextId } from '../components/UI'
import { EQUIPMENT_TYPES, EQUIPMENT_CONDITIONS, EQUIPMENT_DOC_TYPES, EQUIPMENT_DOC_VISIBILITY } from '../data/initial'

const STATUS_COLOR = { Available:'green', Assigned:'blue', Repair:'amber', Returned:'teal', Lost:'red', Damaged:'red' }

export default function Equipment({ equipment, setEquipment, employees, onAudit, user, isWorker=false, workerEmpId=null }) {
  const users = { enes:{name:'Enes Haziri'}, emanuel:{name:'Emanuel Dushaj'} }
  const uName = users[user]?.name || user
  const [showForm, setShowForm] = useState(false)
  const [filter, setFilter]     = useState('all')
  const [returning, setReturning]= useState(null)
  const [returnCondition, setReturnCondition] = useState('Good')
  const [returnNote, setReturnNote] = useState('')
  const [confirm, setConfirm]   = useState(null)
  const [uploadModal, setUploadModal] = useState(null) // { id, docType }
  const [uploadUrl, setUploadUrl]   = useState('')
  const [uploadNote, setUploadNote] = useState('')

  const initForm = { name:'', type:'Headset', serial:'', emp_id:'', purchase_date:todayStr(), cost:'', currency:'EUR', condition:'New', condition_on_assignment:'New', handover_agreement_url:'', supplier_name:'', warranty_expiry_date:'', internal_cost_notes:'', notes:'' }
  const [form, setForm] = useState(initForm)
  const setF = k => e => setForm(p=>({...p,[k]:e.target.value}))

  // If worker: show only their equipment
  const visible = isWorker
    ? equipment.filter(e => e.emp_id === workerEmpId)
    : (filter==='all' ? equipment : equipment.filter(e=>e.status===filter))

  const add = () => {
    if (!form.name.trim()) return
    const emp_id = form.emp_id ? parseInt(form.emp_id) : null
    const emp = employees.find(e=>e.id===emp_id)
    const item = { ...form, id:nextId(equipment), emp_id, cost:parseFloat(form.cost)||0,
      status:emp_id?'Assigned':'Available', assigned_date:emp_id?todayStr():null,
      returned_date:null, condition_on_return:null, return_note:'',
      acknowledged:false, acknowledged_at:null, documents:[], }
    setEquipment(p=>[...p,item])
    if (emp_id&&emp) onAudit('equipment_assigned',`${uName} assigned ${form.name} to ${emp.first} ${emp.last}`,'equipment',item.id)
    setForm(initForm); setShowForm(false)
  }

  const doReturn = () => {
    const item = equipment.find(e=>e.id===returning)
    setEquipment(p=>p.map(e=>e.id===returning?{...e,emp_id:null,status:'Returned',returned_date:todayStr(),condition_on_return:returnCondition,return_note:returnNote,acknowledged:false}:e))
    onAudit('equipment_returned',`${uName} processed return of ${item?.name}. Condition: ${returnCondition}`,'equipment',returning)
    setReturning(null); setReturnCondition('Good'); setReturnNote('')
  }

  const markLost = id => {
    const item = equipment.find(e=>e.id===id)
    setEquipment(p=>p.map(e=>e.id===id?{...e,status:'Lost',emp_id:null}:e))
    onAudit('equipment_assigned',`${uName} marked ${item?.name} as lost`,'equipment',id)
  }

  const acknowledge = id => {
    setEquipment(p=>p.map(e=>e.id===id?{...e,acknowledged:true,acknowledged_at:new Date().toISOString()}:e))
    onAudit('equipment_acknowledged',`${user} acknowledged receipt of equipment`,'equipment',id)
  }

  const reassign = (id, newEmpId) => {
    const emp = employees.find(e=>e.id===parseInt(newEmpId))
    setEquipment(p=>p.map(item=>item.id===id?{...item,emp_id:emp?parseInt(newEmpId):null,status:emp?'Assigned':'Available',assigned_date:emp?todayStr():null,acknowledged:false,acknowledged_at:null}:item))
    if (emp) onAudit('equipment_assigned',`${uName} reassigned equipment to ${emp.first} ${emp.last}`,'equipment',id)
  }

  const saveDocument = () => {
    if (!uploadUrl.trim() || !uploadModal) return
    const { id, docType } = uploadModal
    const doc = { id:Date.now(), doc_type:docType, file_url:uploadUrl.trim(), uploaded_by:uName, uploaded_at:new Date().toISOString(), visibility:EQUIPMENT_DOC_VISIBILITY[docType]||'admin_only', note:uploadNote.trim() }
    setEquipment(p=>p.map(e=>e.id===id?{...e,documents:[...(e.documents||[]),doc]}:e))
    const actionKey = docType==='Purchase Bill'?'document_uploaded':'document_approved'
    onAudit(actionKey,`${uName} uploaded ${docType} for equipment #${id}`,'equipment',id)
    setUploadModal(null); setUploadUrl(''); setUploadNote('')
  }

  const del = id => { setEquipment(p=>p.filter(e=>e.id!==id)); setConfirm(null) }

  const totalValue = equipment.filter(e=>e.status!=='Lost').reduce((s,e)=>s+e.cost,0)

  if (isWorker) {
    // ── WORKER VIEW — only their equipment, no prices, no purchase bills ──
    return (
      <div>
        {visible.length === 0 ? (
          <Card><div style={{textAlign:'center',padding:'2rem',color:'var(--text2)',fontSize:13}}>No equipment assigned to you.</div></Card>
        ) : visible.map(item => (
          <Card key={item.id} style={{padding:'1rem 1.25rem',marginBottom:10}}>
            <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:12}}>
              <div>
                <div style={{display:'flex',gap:8,alignItems:'center',marginBottom:6}}>
                  <span style={{fontSize:14,fontWeight:700}}>{item.name}</span>
                  <Badge color={STATUS_COLOR[item.status]||'blue'}>{item.status}</Badge>
                  <Badge color="blue">{item.type}</Badge>
                </div>
                {item.serial&&<div style={{fontSize:12,color:'var(--text2)',marginBottom:3}}>Serial: <span style={{fontFamily:'monospace'}}>{item.serial}</span></div>}
                <div style={{fontSize:12,color:'var(--text2)'}}>
                  Condition on assignment: <strong>{item.condition_on_assignment||item.condition}</strong>
                  {item.assigned_date&&<span style={{marginLeft:10}}>Since: {fmtDate(item.assigned_date)}</span>}
                </div>
                {/* Worker-visible documents only */}
                {(item.documents||[]).filter(d=>d.visibility==='assigned_worker').map(d=>(
                  <div key={d.id} style={{marginTop:6}}>
                    <a href={d.file_url} target="_blank" rel="noopener noreferrer" style={{fontSize:11,color:C.blue,display:'flex',alignItems:'center',gap:4}}>
                      <i className="ti ti-paperclip"/>{d.doc_type}
                    </a>
                  </div>
                ))}
              </div>
              <div>
                {item.acknowledged ? (
                  <span style={{fontSize:11,background:BG.green,color:C.green,padding:'4px 10px',borderRadius:6,fontWeight:600}}>
                    <i className="ti ti-check"/> Acknowledged {item.acknowledged_at&&fmtDate(item.acknowledged_at.split('T')[0])}
                  </span>
                ) : (
                  <button onClick={()=>acknowledge(item.id)} style={{fontSize:12,padding:'6px 12px',background:C.blue,color:'#fff',border:'none',borderRadius:6,cursor:'pointer',fontFamily:'inherit'}}>
                    <i className="ti ti-check"/>Acknowledge receipt
                  </button>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>
    )
  }

  // ── ADMIN VIEW ───────────────────────────────────────────────────────────
  return (
    <div className="fade-in">
      {/* Stats */}
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))',gap:10,marginBottom:16}}>
        <StatCard icon="ti-devices" label="Total assets" value={equipment.length} color="var(--blue)"/>
        <StatCard icon="ti-user-check" label="Assigned" value={equipment.filter(e=>e.status==='Assigned').length} color="var(--green)"/>
        <StatCard icon="ti-box" label="Available" value={equipment.filter(e=>e.status==='Available').length} color="var(--teal)"/>
        <StatCard icon="ti-cash" label="Total value" value={`€${totalValue.toFixed(0)}`} color="var(--purple)"/>
      </div>

      <div style={{display:'flex',gap:8,marginBottom:14,flexWrap:'wrap',alignItems:'center'}}>
        {[{v:'all',l:'All'},{v:'Assigned',l:'Assigned'},{v:'Available',l:'Available'},{v:'Returned',l:'Returned'},{v:'Repair',l:'In repair'},{v:'Lost',l:'Lost'}].map(f=>(
          <button key={f.v} onClick={()=>setFilter(f.v)} style={{background:filter===f.v?'var(--navy)':'var(--surface)',color:filter===f.v?'#fff':'var(--text)',borderColor:filter===f.v?'var(--navy)':'var(--border2)',fontSize:12}}>{f.l}</button>
        ))}
        <button className="primary" onClick={()=>setShowForm(s=>!s)} style={{marginLeft:'auto'}}>
          <i className={`ti ti-${showForm?'x':'plus'}`}/>{showForm?'Cancel':'Add equipment'}
        </button>
      </div>

      {/* Return dialog */}
      {returning && (
        <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.5)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:1000}}>
          <Card style={{width:400,padding:'1.5rem'}}>
            <div style={{fontWeight:700,fontSize:15,marginBottom:8}}>Process return — {equipment.find(e=>e.id===returning)?.name}</div>
            <div style={{display:'flex',flexDirection:'column',gap:10,marginBottom:14}}>
              <div><Lbl>Condition on return</Lbl><select value={returnCondition} onChange={e=>setReturnCondition(e.target.value)}>{EQUIPMENT_CONDITIONS.map(c=><option key={c}>{c}</option>)}</select></div>
              <div><Lbl>Return notes</Lbl><textarea value={returnNote} onChange={e=>setReturnNote(e.target.value)} placeholder="Any damage, missing items..." rows={2} style={{resize:'vertical'}}/></div>
            </div>
            <div style={{display:'flex',gap:10,justifyContent:'flex-end'}}>
              <button onClick={()=>setReturning(null)}>Cancel</button>
              <button className="primary" onClick={doReturn}><i className="ti ti-check"/>Confirm return</button>
            </div>
          </Card>
        </div>
      )}

      {/* Upload document modal */}
      {uploadModal && (
        <div style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.5)',display:'flex',alignItems:'center',justifyContent:'center',zIndex:1000}}>
          <Card style={{width:420,padding:'1.5rem'}}>
            <div style={{fontWeight:700,fontSize:15,marginBottom:8}}>Upload {uploadModal.docType}</div>
            {uploadModal.docType==='Purchase Bill'&&(
              <div style={{background:BG.red,border:`1px solid ${C.red}20`,borderRadius:6,padding:'8px 12px',fontSize:12,color:C.red,marginBottom:12}}>
                <i className="ti ti-shield-lock"/> This document is admin-only. Workers will not see it.
              </div>
            )}
            {['Use Contract','Handover Agreement','Return Confirmation'].includes(uploadModal.docType)&&(
              <div style={{background:BG.blue,border:`1px solid ${C.blue}20`,borderRadius:6,padding:'8px 12px',fontSize:12,color:C.blue,marginBottom:12}}>
                <i className="ti ti-eye"/> Visible to the assigned worker and admins.
              </div>
            )}
            <div style={{display:'flex',flexDirection:'column',gap:10,marginBottom:14}}>
              <div><Lbl required>Document URL (Google Drive / Dropbox link)</Lbl><input placeholder="https://drive.google.com/..." value={uploadUrl} onChange={e=>setUploadUrl(e.target.value)}/></div>
              <div><Lbl>Note (optional)</Lbl><input placeholder="Brief description..." value={uploadNote} onChange={e=>setUploadNote(e.target.value)}/></div>
            </div>
            <div style={{display:'flex',gap:10,justifyContent:'flex-end'}}>
              <button onClick={()=>{setUploadModal(null);setUploadUrl('');setUploadNote('')}}>Cancel</button>
              <button className="primary" onClick={saveDocument}><i className="ti ti-upload"/>Upload</button>
            </div>
          </Card>
        </div>
      )}

      {/* Add form */}
      {showForm && (
        <Card style={{marginBottom:14}}>
          <div style={{fontWeight:700,fontSize:13,marginBottom:14}}>Add equipment / asset</div>
          <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:10}}>
            <div><Lbl required>Item name</Lbl><input placeholder="e.g. Jabra Evolve2 30 SE" value={form.name} onChange={setF('name')}/></div>
            <div><Lbl>Type</Lbl><select value={form.type} onChange={setF('type')}>{EQUIPMENT_TYPES.map(t=><option key={t}>{t}</option>)}</select></div>
            <div><Lbl>Serial number</Lbl><input placeholder="e.g. JAB-001" value={form.serial} onChange={setF('serial')}/></div>
            <div><Lbl>Assign to</Lbl><select value={form.emp_id} onChange={setF('emp_id')}><option value="">Unassigned</option>{employees.filter(e=>e.status!=='Terminated').map(e=><option key={e.id} value={e.id}>{e.first} {e.last}</option>)}</select></div>
            <div><Lbl>Condition</Lbl><select value={form.condition} onChange={setF('condition')}>{EQUIPMENT_CONDITIONS.map(c=><option key={c}>{c}</option>)}</select></div>
            <div><Lbl>Condition on assignment</Lbl><select value={form.condition_on_assignment} onChange={setF('condition_on_assignment')}>{EQUIPMENT_CONDITIONS.map(c=><option key={c}>{c}</option>)}</select></div>
            <div><Lbl>Purchase date</Lbl><input type="date" value={form.purchase_date} onChange={setF('purchase_date')}/></div>
            <div><Lbl>Cost (admin only — workers won't see this)</Lbl><input type="number" placeholder="0.00" value={form.cost} onChange={setF('cost')} min="0" step="0.01"/></div>
            <div><Lbl>Currency</Lbl><select value={form.currency} onChange={setF('currency')}><option>EUR</option><option>USD</option></select></div>
            <div><Lbl>Supplier (admin only)</Lbl><input placeholder="Supplier name" value={form.supplier_name} onChange={setF('supplier_name')}/></div>
            <div><Lbl>Warranty expiry (admin only)</Lbl><input type="date" value={form.warranty_expiry_date} onChange={setF('warranty_expiry_date')}/></div>
            <div style={{gridColumn:'1/-1'}}><Lbl>Internal cost notes (admin only)</Lbl><input placeholder="e.g. bulk discount, includes case..." value={form.internal_cost_notes} onChange={setF('internal_cost_notes')}/></div>
            <div style={{gridColumn:'1/-1'}}><Lbl>Notes (general)</Lbl><input placeholder="Optional public notes..." value={form.notes} onChange={setF('notes')}/></div>
          </div>
          <button className="primary" onClick={add}><i className="ti ti-device-floppy"/>Save equipment</button>
        </Card>
      )}

      {equipment.length===0 ? (
        <EmptyState icon="ti-devices" title="No equipment tracked" description="Track company assets." action="Add equipment" onAction={()=>setShowForm(true)}/>
      ) : (
        <div style={{display:'flex',flexDirection:'column',gap:10}}>
          {visible.map(item=>{
            const emp = employees.find(e=>e.id===item.emp_id)
            return (
              <Card key={item.id} style={{padding:'1rem 1.25rem',borderLeft:`4px solid ${C[STATUS_COLOR[item.status]||'blue']}`,opacity:item.status==='Lost'?0.7:1}}>
                <div style={{display:'flex',alignItems:'flex-start',gap:14,flexWrap:'wrap'}}>
                  <div style={{flex:1}}>
                    <div style={{display:'flex',gap:8,alignItems:'center',flexWrap:'wrap',marginBottom:6}}>
                      <span style={{fontSize:14,fontWeight:700}}>{item.name}</span>
                      <Badge color={STATUS_COLOR[item.status]||'blue'}>{item.status}</Badge>
                      <Badge color="blue">{item.type}</Badge>
                      <Badge color="teal">{item.condition}</Badge>
                    </div>
                    {/* Admin-only fields */}
                    <div style={{display:'flex',gap:16,fontSize:12,color:'var(--text2)',flexWrap:'wrap',marginBottom:4}}>
                      {item.serial&&<span style={{fontFamily:'monospace'}}>SN: {item.serial}</span>}
                      {item.cost>0&&<span style={{background:BG.purple,color:C.purple,padding:'1px 6px',borderRadius:4,fontSize:11,fontWeight:600}}>🔒 €{item.cost.toFixed(2)}</span>}
                      {item.purchase_date&&<span>Purchased: {fmtDate(item.purchase_date)}</span>}
                      {item.supplier_name&&<span>Supplier: {item.supplier_name}</span>}
                      {item.warranty_expiry_date&&<span>Warranty: {fmtDate(item.warranty_expiry_date)}</span>}
                    </div>
                    {item.internal_cost_notes&&<div style={{fontSize:11,color:C.purple,background:BG.purple,padding:'3px 8px',borderRadius:4,display:'inline-block',marginBottom:6}}>🔒 {item.internal_cost_notes}</div>}
                    {emp&&(
                      <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:5}}>
                        <Avatar e={emp} size={22}/>
                        <span style={{fontSize:12}}>Assigned to {emp.first} {emp.last}</span>
                        {item.assigned_date&&<span style={{fontSize:11,color:'var(--text3)'}}>since {fmtDate(item.assigned_date)}</span>}
                        {item.acknowledged?<Badge color="green"><i className="ti ti-check" style={{fontSize:10}}/>Acknowledged</Badge>:<Badge color="amber">Pending ack.</Badge>}
                      </div>
                    )}
                    {item.status==='Returned'&&item.condition_on_return&&(
                      <div style={{fontSize:11,color:'var(--text3)',marginBottom:4}}>
                        Assigned condition: <strong>{item.condition_on_assignment}</strong> →
                        Return condition: <strong style={{color:item.condition_on_return==='Damaged'?C.red:C.green}}>{item.condition_on_return}</strong>
                        {item.returned_date&&<span style={{marginLeft:8}}>Returned: {fmtDate(item.returned_date)}</span>}
                      </div>
                    )}

                    {/* Documents */}
                    <div style={{display:'flex',gap:8,flexWrap:'wrap',marginTop:6}}>
                      {(item.documents||[]).map(d=>(
                        <div key={d.id} style={{display:'flex',alignItems:'center',gap:5,fontSize:11,background:d.visibility==='admin_only'?BG.purple:BG.blue,color:d.visibility==='admin_only'?C.purple:C.blue,padding:'3px 8px',borderRadius:5}}>
                          <i className={`ti ${d.visibility==='admin_only'?'ti-lock':'ti-paperclip'}`} style={{fontSize:10}}/>
                          <a href={d.file_url} target="_blank" rel="noopener noreferrer" style={{color:'inherit',textDecoration:'none'}}>{d.doc_type}</a>
                          <span style={{fontSize:9,opacity:.7}}>({d.visibility==='admin_only'?'Admin only':'Worker visible'})</span>
                        </div>
                      ))}
                    </div>
                    {item.notes&&<div style={{fontSize:11,color:'var(--text3)',marginTop:4}}>{item.notes}</div>}
                  </div>

                  {/* Actions */}
                  <div style={{display:'flex',flexDirection:'column',gap:5,flexShrink:0}}>
                    {item.status==='Assigned'&&<button onClick={()=>setReturning(item.id)} style={{fontSize:11,padding:'5px 10px',background:BG.amber,color:C.amber,border:`1px solid ${C.amber}`,borderRadius:6,cursor:'pointer',fontFamily:'inherit'}}><i className="ti ti-device-laptop-off"/>Return</button>}
                    {item.status!=='Assigned'&&item.status!=='Lost'&&(
                      <div>
                        <select onChange={e=>e.target.value&&reassign(item.id,e.target.value)} value="" style={{fontSize:11,padding:'4px 6px'}}>
                          <option value="">Assign to...</option>
                          {employees.filter(e=>e.status!=='Terminated').map(e=><option key={e.id} value={e.id}>{e.first} {e.last}</option>)}
                        </select>
                      </div>
                    )}
                    {/* Upload documents */}
                    {EQUIPMENT_DOC_TYPES.map(dt=>(
                      <button key={dt} onClick={()=>setUploadModal({id:item.id,docType:dt})} style={{fontSize:10,padding:'4px 8px',background:'var(--bg)',color:'var(--text2)',border:'1px solid var(--border)',borderRadius:5,cursor:'pointer',fontFamily:'inherit',display:'flex',alignItems:'center',gap:4}}>
                        <i className="ti ti-upload" style={{fontSize:9}}/>
                        {dt==='Purchase Bill'&&<i className="ti ti-lock" style={{fontSize:9,color:C.purple}}/>}
                        {dt}
                      </button>
                    ))}
                    {item.status!=='Lost'&&<button onClick={()=>markLost(item.id)} style={{fontSize:10,padding:'4px 8px',background:BG.red,color:C.red,border:`1px solid ${C.red}`,borderRadius:5,cursor:'pointer',fontFamily:'inherit'}}><i className="ti ti-alert-triangle"/>Mark lost</button>}
                    <button className="ghost" onClick={()=>setConfirm(item.id)} style={{fontSize:10,color:'var(--text3)',padding:'4px 6px'}}><i className="ti ti-trash"/></button>
                  </div>
                </div>
              </Card>
            )
          })}
        </div>
      )}
      <ConfirmDialog open={!!confirm} title="Delete equipment" message="Remove this asset?" onConfirm={()=>del(confirm)} onCancel={()=>setConfirm(null)} danger/>
    </div>
  )
}
