import { useState } from 'react'
import { Badge, Card, SL, Lbl, EmptyState, Avatar, C, BG, fmtDate, todayStr, nextId } from '../components/UI'
import { PERF_MONTHS } from '../data/initial'

const SCORE_LABELS = {
  0:'Does not meet expectations', 1:'Below expectations', 2:'Meets expectations', 3:'Exceeds expectations', 4:'Outstanding'
}

function ScoreInput({ label, value, onChange, description }) {
  return (
    <div style={{marginBottom:16}}>
      <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:6}}>
        <div>
          <div style={{fontSize:13,fontWeight:600}}>{label}</div>
          {description&&<div style={{fontSize:11,color:'var(--text3)'}}>{description}</div>}
        </div>
        <div style={{fontSize:16,fontWeight:700,color:value>=3?C.green:value>=2?C.blue:value>=1?C.amber:C.red}}>{value}/4</div>
      </div>
      <div style={{display:'flex',gap:6,marginBottom:4}}>
        {[0,1,2,3,4].map(s=>(
          <button key={s} onClick={()=>onChange(s)} style={{flex:1,padding:'8px 0',border:`2px solid ${value===s?C[value>=3?'green':value>=2?'blue':value>=1?'amber':'red']:BG.blue}`,borderRadius:6,background:value===s?BG[value>=3?'green':value>=2?'blue':value>=1?'amber':'red']:'transparent',cursor:'pointer',fontWeight:value===s?700:400,fontSize:13,color:value===s?C[value>=3?'green':value>=2?'blue':value>=1?'amber':'red']:'var(--text3)'}}>
            {s}
          </button>
        ))}
      </div>
      <div style={{fontSize:11,color:'var(--text3)',textAlign:'center'}}>{SCORE_LABELS[value]}</div>
    </div>
  )
}

export default function Performance({ performance, setPerformance, employees, user }) {
  const users = { enes:{ name:'Enes Haziri' }, emanuel:{ name:'Emanuel Dushaj' } }
  const uName = users[user]?.name || user
  const now = new Date()
  const [view, setView] = useState('list')
  const [selectedEmpId, setSelectedEmpId] = useState('')
  const [viewingId, setViewingId] = useState(null)

  const initScores = { english:2, reliability:2, call_quality:2, attitude:2, results:2 }
  const [scores, setScores] = useState(initScores)
  const [form, setForm] = useState({ month:PERF_MONTHS[now.getMonth()], year:now.getFullYear(), strengths:'', improvements:'', action_plan:'', notes:'' })
  const setF = k => e => setForm(p=>({...p,[k]:e.target.value}))
  const setS = k => v => setScores(p=>({...p,[k]:v}))

  const overallScore = Math.round(Object.values(scores).reduce((a,b)=>a+b,0) / Object.keys(scores).length * 10)

  const save = () => {
    if(!selectedEmpId) return
    const rev = { ...form, ...scores, id:nextId(performance), emp_id:parseInt(selectedEmpId), overall_score:overallScore, reviewed_by:uName, created_at:todayStr() }
    setPerformance(p=>[...p,rev])
    setScores(initScores); setForm({month:PERF_MONTHS[now.getMonth()],year:now.getFullYear(),strengths:'',improvements:'',action_plan:'',notes:''})
    setView('list')
  }

  const latestByEmp = {}
  performance.forEach(r => { if(!latestByEmp[r.emp_id]||r.id>latestByEmp[r.emp_id].id) latestByEmp[r.emp_id]=r })

  if(view==='new') return (
    <div style={{maxWidth:660}}>
      <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:20}}>
        <button className="ghost" onClick={()=>setView('list')}><i className="ti ti-arrow-left"/>Back</button>
        <div style={{fontSize:16,fontWeight:600}}>New performance review</div>
      </div>
      <Card style={{marginBottom:14}}>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr 1fr',gap:10,marginBottom:14}}>
          <div><Lbl required>Employee</Lbl>
            <select value={selectedEmpId} onChange={e=>setSelectedEmpId(e.target.value)}>
              <option value="">Select employee</option>
              {employees.filter(e=>e.status!=='Terminated').map(e=><option key={e.id} value={e.id}>{e.first} {e.last}</option>)}
            </select>
          </div>
          <div><Lbl>Month</Lbl><select value={form.month} onChange={setF('month')}>{PERF_MONTHS.map(m=><option key={m}>{m}</option>)}</select></div>
          <div><Lbl>Year</Lbl><input type="number" value={form.year} onChange={setF('year')} min="2026" max="2030"/></div>
        </div>

        <div style={{height:1,background:'var(--border)',margin:'0 0 16px'}}/>
        <div style={{fontSize:12,fontWeight:700,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'.07em',marginBottom:14}}>Performance scores (0–4)</div>

        <ScoreInput label="English & Communication" description="Call clarity, professionalism, comprehension" value={scores.english} onChange={setS('english')}/>
        <ScoreInput label="Reliability & Attendance" description="Shows up on time, consistent hours, follows through" value={scores.reliability} onChange={setS('reliability')}/>
        <ScoreInput label="Call Quality" description="Script adherence, objection handling, rapport building" value={scores.call_quality} onChange={setS('call_quality')}/>
        <ScoreInput label="Attitude & Teamwork" description="Responsiveness, coachability, positive energy" value={scores.attitude} onChange={setS('attitude')}/>
        <ScoreInput label="Results & Output" description="Dials made, appointments set, contracts closed" value={scores.results} onChange={setS('results')}/>

        <div style={{background:overallScore>=30?BG.green:overallScore>=20?BG.blue:overallScore>=10?BG.amber:BG.red,borderRadius:8,padding:'12px 16px',display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:16}}>
          <span style={{fontWeight:600,color:overallScore>=30?C.green:overallScore>=20?C.blue:overallScore>=10?C.amber:C.red}}>Overall score</span>
          <span style={{fontSize:24,fontWeight:700,color:overallScore>=30?C.green:overallScore>=20?C.blue:overallScore>=10?C.amber:C.red}}>{overallScore}/40</span>
        </div>

        <div style={{display:'flex',flexDirection:'column',gap:10}}>
          <div><Lbl>Key strengths</Lbl><textarea placeholder="What is this person doing well?" value={form.strengths} onChange={setF('strengths')} rows={2} style={{resize:'vertical'}}/></div>
          <div><Lbl>Areas for improvement</Lbl><textarea placeholder="What needs to improve?" value={form.improvements} onChange={setF('improvements')} rows={2} style={{resize:'vertical'}}/></div>
          <div><Lbl>Action plan</Lbl><textarea placeholder="Specific steps to improve performance..." value={form.action_plan} onChange={setF('action_plan')} rows={2} style={{resize:'vertical'}}/></div>
          <div><Lbl>Additional notes</Lbl><textarea placeholder="Anything else to record..." value={form.notes} onChange={setF('notes')} rows={2} style={{resize:'vertical'}}/></div>
        </div>
      </Card>
      <div style={{display:'flex',gap:10}}>
        <button className="primary" onClick={save}><i className="ti ti-device-floppy"/>Save review</button>
        <button onClick={()=>setView('list')}>Cancel</button>
      </div>
    </div>
  )

  if(view==='detail') {
    const rev = performance.find(r=>r.id===viewingId)
    if(!rev) return null
    const emp = employees.find(e=>e.id===rev.emp_id)
    return (
      <div style={{maxWidth:600}}>
        <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:20}}>
          <button className="ghost" onClick={()=>setView('list')}><i className="ti ti-arrow-left"/>Back</button>
        </div>
        <Card style={{marginBottom:14,display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:12}}>
          <div style={{display:'flex',alignItems:'center',gap:12}}>
            {emp&&<Avatar e={emp} size={40}/>}
            <div>
              <div style={{fontSize:16,fontWeight:700}}>{emp?`${emp.first} ${emp.last}`:'Unknown'}</div>
              <div style={{fontSize:12,color:'var(--text2)',marginTop:2}}>{rev.month} {rev.year} · Reviewed by {rev.reviewed_by}</div>
            </div>
          </div>
          <div style={{textAlign:'center'}}>
            <div style={{fontSize:28,fontWeight:700,color:rev.overall_score>=30?C.green:rev.overall_score>=20?C.blue:rev.overall_score>=10?C.amber:C.red}}>{rev.overall_score}</div>
            <div style={{fontSize:11,color:'var(--text3)'}}>/ 40</div>
          </div>
        </Card>
        <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:10,marginBottom:14}}>
          {[['English & Communication',rev.english],['Reliability',rev.reliability],['Call Quality',rev.call_quality],['Attitude',rev.attitude],['Results',rev.results]].map(([label,score])=>(
            <Card key={label}>
              <div style={{display:'flex',justifyContent:'space-between',marginBottom:6}}><span style={{fontSize:12,fontWeight:600}}>{label}</span><span style={{fontSize:16,fontWeight:700,color:score>=3?C.green:score>=2?C.blue:score>=1?C.amber:C.red}}>{score}/4</span></div>
              <div style={{height:6,background:'var(--bg)',borderRadius:3,overflow:'hidden'}}><div style={{height:'100%',background:score>=3?C.green:score>=2?C.blue:score>=1?C.amber:C.red,width:`${(score/4)*100}%`,borderRadius:3}}/></div>
              <div style={{fontSize:10,color:'var(--text3)',marginTop:4}}>{SCORE_LABELS[score]}</div>
            </Card>
          ))}
        </div>
        {rev.strengths&&<><SL>Strengths</SL><Card><div style={{fontSize:13,lineHeight:1.5}}>{rev.strengths}</div></Card></>}
        {rev.improvements&&<><SL>Areas for improvement</SL><Card><div style={{fontSize:13,lineHeight:1.5}}>{rev.improvements}</div></Card></>}
        {rev.action_plan&&<><SL>Action plan</SL><Card><div style={{fontSize:13,lineHeight:1.5}}>{rev.action_plan}</div></Card></>}
        {rev.notes&&<><SL>Notes</SL><Card><div style={{fontSize:13,lineHeight:1.5,color:'var(--text2)'}}>{rev.notes}</div></Card></>}
      </div>
    )
  }

  return (
    <div className="fade-in">
      <div style={{display:'flex',justifyContent:'flex-end',marginBottom:16}}>
        <button className="primary" onClick={()=>setView('new')}><i className="ti ti-plus"/>New review</button>
      </div>
      {employees.filter(e=>e.status!=='Terminated').length===0?(
        <EmptyState icon="ti-chart-bar" title="No employees to review" description="Add employees before creating performance reviews."/>
      ):(
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(260px,1fr))',gap:12}}>
          {employees.filter(e=>e.status==='Active'||e.status==='On probation').map(emp=>{
            const latest = latestByEmp[emp.id]
            const empRevs = performance.filter(r=>r.emp_id===emp.id)
            return (
              <Card key={emp.id} style={{cursor:'pointer'}} onClick={()=>{ if(latest){setViewingId(latest.id);setView('detail')} }}>
                <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:12}}>
                  <Avatar e={emp} size={36}/>
                  <div>
                    <div style={{fontSize:13,fontWeight:600}}>{emp.first} {emp.last}</div>
                    <div style={{fontSize:11,color:'var(--text3)'}}>{emp.job_title}</div>
                  </div>
                </div>
                {latest?(
                  <>
                    <div style={{display:'flex',justifyContent:'space-between',alignItems:'center',marginBottom:8}}>
                      <span style={{fontSize:12,color:'var(--text2)'}}>{latest.month} {latest.year}</span>
                      <span style={{fontSize:18,fontWeight:700,color:latest.overall_score>=30?C.green:latest.overall_score>=20?C.blue:latest.overall_score>=10?C.amber:C.red}}>{latest.overall_score}/40</span>
                    </div>
                    <div style={{height:6,background:'var(--bg)',borderRadius:3,overflow:'hidden'}}>
                      <div style={{height:'100%',background:latest.overall_score>=30?C.green:latest.overall_score>=20?C.blue:latest.overall_score>=10?C.amber:C.red,width:`${(latest.overall_score/40)*100}%`,borderRadius:3}}/>
                    </div>
                    <div style={{fontSize:11,color:'var(--text3)',marginTop:6}}>{empRevs.length} review{empRevs.length!==1?'s':''} total</div>
                  </>
                ):(
                  <div style={{fontSize:12,color:'var(--text3)',textAlign:'center',padding:'8px 0'}}>No reviews yet</div>
                )}
              </Card>
            )
          })}
        </div>
      )}
    </div>
  )
}
