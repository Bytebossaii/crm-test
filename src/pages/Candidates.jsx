import { useState } from 'react'
import { Badge, Card, SL, Lbl, EmptyState, ConfirmDialog, C, BG, fmtDate, todayStr, nextId } from '../components/UI'
import { CANDIDATE_STAGES, POSITIONS, INTERVIEW_CRITERIA, getVerdict } from '../data/initial'

const STAGE_COLORS = { Applied:'blue', Screening:'purple', Interview:'amber', Scored:'teal', 'Offer sent':'navy', Hired:'green', Rejected:'red' }

export default function Candidates({ candidates, setCandidates, user }) {
  const [view, setView] = useState('pipeline') // pipeline | list | add | detail
  const [selected, setSelected] = useState(null)
  const [filter, setFilter] = useState('All')
  const [confirm, setConfirm] = useState(null)
  const users = { enes: { name: 'Enes Haziri' }, emanuel: { name: 'Emanuel Dushaj' } }
  const uName = users[user]?.name || user

  const initForm = { name:'', email:'', phone:'', position:'Life Insurance Appointment Setter', stage:'Applied', source:'', notes:'', applied_date: todayStr() }
  const [form, setForm] = useState(initForm)

  const setF = k => e => setForm(p => ({...p,[k]:e.target.value}))

  const add = () => {
    if(!form.name.trim()) return
    const c = {...form, id:nextId(candidates), interview_score:null, hired:false, created_by:uName}
    setCandidates(p=>[...p,c])
    setForm(initForm); setView('pipeline')
  }

  const updateStage = (id, stage) => setCandidates(p=>p.map(c=>c.id===id?{...c,stage}:c))
  const del = id => { setCandidates(p=>p.filter(c=>c.id!==id)); setView('pipeline'); setConfirm(null) }
  const hire = id => setCandidates(p=>p.map(c=>c.id===id?{...c,stage:'Hired',hired:true}:c))

  const byStage = stage => candidates.filter(c => stage==='All' ? true : c.stage===stage)

  if(view==='add') return (
    <div style={{maxWidth:600}}>
      <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:20}}>
        <button className="ghost" onClick={()=>setView('pipeline')}><i className="ti ti-arrow-left"/>Back</button>
        <div style={{fontSize:16,fontWeight:600}}>Add candidate</div>
      </div>
      <Card style={{marginBottom:14}}>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:12}}>
          <div style={{gridColumn:'1/-1'}}><Lbl required>Full name</Lbl><input placeholder="Candidate name" value={form.name} onChange={setF('name')}/></div>
          <div><Lbl>Email</Lbl><input type="email" placeholder="candidate@email.com" value={form.email} onChange={setF('email')}/></div>
          <div><Lbl>Phone</Lbl><input placeholder="+383 44 000 000" value={form.phone} onChange={setF('phone')}/></div>
          <div><Lbl>Position</Lbl><select value={form.position} onChange={setF('position')}>{POSITIONS.map(p=><option key={p}>{p}</option>)}</select></div>
          <div><Lbl>Stage</Lbl><select value={form.stage} onChange={setF('stage')}>{CANDIDATE_STAGES.map(s=><option key={s}>{s}</option>)}</select></div>
          <div><Lbl>Source</Lbl><input placeholder="e.g. LinkedIn, referral, job post" value={form.source} onChange={setF('source')}/></div>
          <div><Lbl>Applied date</Lbl><input type="date" value={form.applied_date} onChange={setF('applied_date')}/></div>
          <div style={{gridColumn:'1/-1'}}><Lbl>Notes</Lbl><textarea placeholder="First impressions, background, anything relevant..." value={form.notes} onChange={setF('notes')} rows={3} style={{resize:'vertical'}}/></div>
        </div>
      </Card>
      <div style={{display:'flex',gap:10}}>
        <button className="primary" onClick={add}><i className="ti ti-user-plus"/>Add candidate</button>
        <button onClick={()=>setView('pipeline')}>Cancel</button>
      </div>
    </div>
  )

  if(view==='detail' && selected) {
    const c = candidates.find(x=>x.id===selected.id)||selected
    const verdict = c.interview_score !== null ? getVerdict(c.interview_score) : null
    return (
      <div style={{maxWidth:700}}>
        <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:20}}>
          <button className="ghost" onClick={()=>setView('pipeline')}><i className="ti ti-arrow-left"/>Back</button>
        </div>
        <Card style={{marginBottom:14}}>
          <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',flexWrap:'wrap',gap:12}}>
            <div>
              <div style={{fontSize:20,fontWeight:700}}>{c.name}</div>
              <div style={{fontSize:13,color:'var(--text2)',marginTop:3}}>{c.position} · Applied {fmtDate(c.applied_date)}</div>
              <div style={{display:'flex',gap:6,marginTop:8,flexWrap:'wrap'}}>
                <Badge color={STAGE_COLORS[c.stage]||'blue'}>{c.stage}</Badge>
                {c.source&&<Badge color="blue"><i className="ti ti-link"/>{c.source}</Badge>}
                {verdict&&<Badge color={verdict.color}>{c.interview_score}/100</Badge>}
              </div>
            </div>
            <div style={{display:'flex',gap:8}}>
              {c.stage!=='Hired'&&c.stage!=='Rejected'&&<button className="success" onClick={()=>hire(c.id)}><i className="ti ti-check"/>Mark hired</button>}
              <button className="danger" onClick={()=>setConfirm(c.id)}><i className="ti ti-trash"/></button>
            </div>
          </div>
        </Card>
        <SL>Contact</SL>
        <Card p="0 1rem">
          {[['Email',c.email||'—'],['Phone',c.phone||'—'],['Stage',c.stage],['Source',c.source||'—']].map(([l,v])=>(
            <div key={l} style={{display:'flex',borderBottom:'1px solid var(--border)',padding:'9px 0'}}>
              <div style={{fontSize:12,color:'var(--text2)',width:140,flexShrink:0}}>{l}</div>
              <div style={{fontSize:13,fontWeight:500}}>{v}</div>
            </div>
          ))}
        </Card>
        {c.notes&&<><SL>Notes</SL><Card><div style={{fontSize:13,color:'var(--text2)',lineHeight:1.6}}>{c.notes}</div></Card></>}
        <SL>Move stage</SL>
        <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
          {CANDIDATE_STAGES.map(s=>(
            <button key={s} onClick={()=>updateStage(c.id,s)} style={{background:c.stage===s?'var(--navy)':'var(--surface)',color:c.stage===s?'#fff':'var(--text)',borderColor:c.stage===s?'var(--navy)':'var(--border2)',fontSize:12}}>{s}</button>
          ))}
        </div>
        <ConfirmDialog open={confirm===c.id} title="Delete candidate" message={`Remove ${c.name} from the pipeline? This cannot be undone.`} onConfirm={()=>del(c.id)} onCancel={()=>setConfirm(null)} danger/>
      </div>
    )
  }

  const active = candidates.filter(c=>c.stage!=='Hired'&&c.stage!=='Rejected').length
  const hired = candidates.filter(c=>c.stage==='Hired').length

  return (
    <div>
      <div style={{display:'flex',gap:8,marginBottom:16,flexWrap:'wrap',alignItems:'center'}}>
        <button onClick={()=>setView(view==='pipeline'?'list':'pipeline')} style={{fontSize:12}}>
          <i className={`ti ti-${view==='pipeline'?'list':'layout-columns'}`}/>{view==='pipeline'?'List view':'Pipeline view'}
        </button>
        {['All',...CANDIDATE_STAGES].map(s=>(
          <button key={s} onClick={()=>setFilter(s)} style={{background:filter===s?'var(--navy)':'var(--surface)',color:filter===s?'#fff':'var(--text)',borderColor:filter===s?'var(--navy)':'var(--border2)',fontSize:12}}>
            {s} {s!=='All'?`(${byStage(s).length})`:`(${candidates.length})`}
          </button>
        ))}
        <button className="primary" onClick={()=>setView('add')} style={{marginLeft:'auto'}}><i className="ti ti-plus"/>Add candidate</button>
      </div>

      {candidates.length===0?(
        <EmptyState icon="ti-users-group" title="No candidates yet" description="Start building your hiring pipeline by adding your first candidate." action="Add candidate" onAction={()=>setView('add')}/>
      ) : view==='pipeline' ? (
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(180px,1fr))',gap:12}}>
          {CANDIDATE_STAGES.filter(s=>filter==='All'||filter===s).map(stage=>{
            const stageCandidates=candidates.filter(c=>c.stage===stage)
            return(
              <div key={stage}>
                <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:8}}>
                  <span style={{fontSize:11,fontWeight:700,color:'var(--text2)',textTransform:'uppercase',letterSpacing:'.06em'}}>{stage}</span>
                  <span style={{fontSize:11,background:'var(--bg)',borderRadius:10,padding:'1px 7px',fontWeight:600}}>{stageCandidates.length}</span>
                </div>
                <div style={{display:'flex',flexDirection:'column',gap:8,minHeight:60}}>
                  {stageCandidates.map(c=>(
                    <div key={c.id} onClick={()=>{setSelected(c);setView('detail')}} className="card" style={{padding:'10px 12px',cursor:'pointer',borderLeft:`3px solid ${C[STAGE_COLORS[c.stage]||'blue']}`}}>
                      <div style={{fontSize:12,fontWeight:600,marginBottom:3}}>{c.name}</div>
                      <div style={{fontSize:11,color:'var(--text3)'}}>{c.position.split(' ')[0]}</div>
                      {c.interview_score!==null&&<div style={{fontSize:11,fontWeight:600,color:C[getVerdict(c.interview_score).color],marginTop:4}}>{c.interview_score}/100</div>}
                    </div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      ) : (
        <Card p="0" style={{overflow:'hidden'}}>
          <div style={{display:'grid',gridTemplateColumns:'1.5fr 1.5fr 1fr 1fr auto',padding:'10px 16px',background:'var(--bg)',borderBottom:'1px solid var(--border)',fontSize:11,fontWeight:700,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'.05em'}}>
            <span>Candidate</span><span>Position</span><span>Stage</span><span>Applied</span><span></span>
          </div>
          {(filter==='All'?candidates:candidates.filter(c=>c.stage===filter)).map((c,i,arr)=>(
            <div key={c.id} style={{display:'grid',gridTemplateColumns:'1.5fr 1.5fr 1fr 1fr auto',padding:'12px 16px',borderBottom:i<arr.length-1?'1px solid var(--border)':'none',alignItems:'center'}}>
              <div><div style={{fontSize:13,fontWeight:500}}>{c.name}</div><div style={{fontSize:11,color:'var(--text3)'}}>{c.source}</div></div>
              <div style={{fontSize:12,color:'var(--text2)'}}>{c.position}</div>
              <Badge color={STAGE_COLORS[c.stage]||'blue'}>{c.stage}</Badge>
              <div style={{fontSize:12,color:'var(--text2)'}}>{fmtDate(c.applied_date)}</div>
              <button className="ghost" onClick={()=>{setSelected(c);setView('detail')}} style={{fontSize:11}}>View <i className="ti ti-arrow-right"/></button>
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}
