import { supabase, db, isSupabaseConnected } from './lib/supabase'
import { useState, useCallback, useEffect } from 'react'
import { BRAND, ADMIN_USERS, checkAdminPassword, USERS, checkPlainPassword, VERTICALS, SHIFTS, STATUSES, EMPLOYMENT_TYPES, WORK_LOCATIONS, PAYMENT_METHODS, DEPARTMENTS, JOB_TITLES, VACATION_TYPES, TASK_PRIORITIES, TASK_STATUSES, POSITIONS, INTERVIEW_CRITERIA, getVerdict, DOC_TYPES, LOG_TYPES, COLORS, PERF_MONTHS, LEAVE_ANNUAL_ENTITLEMENT, ROLES, ROLE_LABELS, ROLE_COLORS, INITIAL_EMPLOYEES, INITIAL_LOGS, INITIAL_TASKS, INITIAL_VACATIONS, INITIAL_INTERVIEWS, INITIAL_EXPENSES, INITIAL_EQUIPMENT, INITIAL_WARNINGS, INITIAL_PERFORMANCE, INITIAL_CANDIDATES, INITIAL_PAYROLL_RUNS, INITIAL_LEAVE_BALANCES, INITIAL_WORKER_ACCOUNTS, INITIAL_COMPANY_DOCS, INITIAL_WORKER_LEAVE_REQUESTS, INITIAL_CONTRACTS, INITIAL_APPOINTMENTS, INITIAL_AVAILABILITY,
  INITIAL_WORKER_STATUSES, INITIAL_STATUS_HISTORY } from './data/initial'
import { Badge, Avatar, Card, SL, Lbl, LogIcon, StatusBadge, PriorityBadge, TaskStatusBadge, StatCard, EmptyState, ConfirmDialog, PageHeader, C, BG, COLORS_LIST, getColor, initials, todayStr, fmtDate, fmtDateTime, nextId, nextEmpId, isOverdue, isDueToday, daysUntil, maskBank } from './components/UI'
import { useLS, useShared } from './lib/hooks'
import Candidates from './pages/Candidates'
import CloserCockpit from './pages/CloserCockpit'
import LeadQueue from './pages/LeadQueue'
import SourceROI from './pages/SourceROI'
import Expenses from './pages/Expenses'
import Equipment from './pages/Equipment'
import Performance from './pages/Performance'
import PayslipPage from './pages/Payslip'
import WorkerPortal, { ForcePasswordChange } from './pages/WorkerPortal'
import Accounts from './pages/Accounts'
import AuditLog, { createLog } from './pages/AuditLog'
import Contracts from './pages/Contracts'
import Appointments from './pages/Appointments'
import Availability from './pages/Availability'
import TerminationWorkflow, { TerminationSummary } from './pages/Termination'
import WorkerStatusBoard from './pages/WorkerStatusBoard'

// v5.9c
// BUILD-v2-CLEAN
// ── SSO TOKEN — opens MEI Leads without re-login ─────────────────────────────
const MEI_SECRET = 'MEI2026INTERNAL'
const simpleHash = str => str.split('').reduce((a,c)=>a+c.charCodeAt(0),0).toString(36)
const generateMEIToken = (user, role, name) => {
  const exp = Date.now() + 5 * 60 * 1000
  const data = `${user}|${role}|${encodeURIComponent(name)}|${exp}`
  const check = simpleHash(data + MEI_SECRET)
  return btoa(`${data}|${check}`)
}
const openMEILeads = (user, role, name, workers=[]) => {
  const token = generateMEIToken(user, role, name)
  // Include slim worker list for MEI Leads sync
  const workerData = btoa(JSON.stringify(workers.map(w=>({
    id: w.id, username: w.username, password: w.password,
    name: `${w.first||''} ${w.last||''}`.trim() || w.username,
    role: 'worker', status: w.status||'active'
  }))))
  window.open(`https://mei-leads.vercel.app/?auth=${token}&workers=${workerData}`, '_blank')
}

function useForm(init) {
  const [form, setForm] = useState(typeof init === 'function' ? init() : init)
  const setField = useCallback(k => e => setForm(p=>({...p,[k]:e.target.value})),[])
  const setVal = useCallback((k,v) => setForm(p=>({...p,[k]:v})),[])
  const reset = useCallback(() => setForm(typeof init === 'function' ? init() : init),[])
  return { form, setField, setVal, reset, setForm }
}

// ── UNIFIED LOGIN ─────────────────────────────────────────────────────────────
const MAX_ATTEMPTS=5; const LOCKOUT_MS=15*60*1000; const SESSION_MS=8*60*60*1000
function gLS(k,d){try{const s=localStorage.getItem(k);return s?JSON.parse(s):d}catch{return d}}
function sLS(k,v){localStorage.setItem(k,JSON.stringify(v))}

function Login({onLogin, workerAccounts}){
  const {form,setField}=useForm({user:'',pw:''})
  const [err,setErr]=useState('');const [loading,setLoading]=useState(false)
  const [locked,setLocked]=useState(()=>{const s=gLS('crm_lock',{attempts:0,until:null});return s.until&&Date.now()<s.until?s.until:null})
  const [attempts,setAttempts]=useState(()=>gLS('crm_lock',{attempts:0}).attempts)

  const submit=()=>{
    if(locked) return
    setLoading(true)
    setTimeout(()=>{
      const username = form.user.toLowerCase().trim()
      const password = form.pw

      // Check admin users first
      if(checkAdminPassword(username, password)){
        sLS('crm_lock',{attempts:0,until:null})
        sessionStorage.setItem('crm_user', username)
        sessionStorage.setItem('crm_role', 'admin')
        sessionStorage.setItem('crm_expiry', String(Date.now()+SESSION_MS))
        onLogin({ type: 'admin', username, role: 'admin' }); return
      }

      // Check worker accounts
      const workerAcc = workerAccounts.find(a => a.username === username && a.password === password && a.status === 'active')
      if(workerAcc){
        sLS('crm_lock',{attempts:0,until:null})
        sessionStorage.setItem('crm_user', username)
        sessionStorage.setItem('crm_role', workerAcc.role)
        sessionStorage.setItem('crm_worker_id', String(workerAcc.id))
        sessionStorage.setItem('crm_expiry', String(Date.now()+SESSION_MS))
        onLogin({ type: 'worker', username, role: workerAcc.role, account: workerAcc }); return
      }

      // Failed
      const newA=attempts+1
      if(newA>=MAX_ATTEMPTS){
        const until=Date.now()+LOCKOUT_MS
        sLS('crm_lock',{attempts:newA,until})
        setLocked(until);setAttempts(newA)
        setErr(`Account locked for 15 minutes — ${MAX_ATTEMPTS} failed attempts.`)
      } else {
        sLS('crm_lock',{attempts:newA,until:null})
        setAttempts(newA)
        setErr(`Incorrect credentials. ${MAX_ATTEMPTS-newA} attempt${MAX_ATTEMPTS-newA===1?'':'s'} remaining.`)
      }
      setLoading(false)
    },900)
  }

  const [showPw, setShowPw] = useState(false)

  return(
    <div style={{minHeight:'100vh',display:'flex',background:'var(--navy3)',position:'relative',overflow:'hidden'}}>
      {/* Background decoration */}
      <div style={{position:'absolute',top:'-20%',right:'-10%',width:600,height:600,borderRadius:'50%',background:'radial-gradient(circle,rgba(201,168,76,0.06) 0%,transparent 70%)',pointerEvents:'none'}}/>
      <div style={{position:'absolute',bottom:'-20%',left:'-10%',width:500,height:500,borderRadius:'50%',background:'radial-gradient(circle,rgba(24,95,165,0.08) 0%,transparent 70%)',pointerEvents:'none'}}/>
      <div style={{flex:1,display:'flex',alignItems:'center',justifyContent:'center',padding:'2rem',position:'relative'}}>
        <div style={{width:'100%',maxWidth:400}}>
          {/* Logo + Brand */}
          <div style={{textAlign:'center',marginBottom:'2.5rem'}}>
            <div style={{display:'inline-flex',alignItems:'center',justifyContent:'center',width:60,height:60,background:'rgba(201,168,76,0.12)',border:'1.5px solid rgba(201,168,76,0.3)',borderRadius:16,marginBottom:20,boxShadow:'0 0 40px rgba(201,168,76,0.15)'}}>
              <i className="ti ti-shield-check" style={{color:'var(--gold)',fontSize:26}}/>
            </div>
            <div style={{color:'var(--gold)',fontWeight:800,fontSize:11,letterSpacing:'.18em',textTransform:'uppercase',marginBottom:8}}>{BRAND.name}</div>
            <div style={{color:'#fff',fontSize:26,fontWeight:700,letterSpacing:'-.02em',marginBottom:8}}>{BRAND.tagline}</div>
            <div style={{color:'rgba(255,255,255,0.35)',fontSize:12.5,letterSpacing:'.01em'}}>Internal operations portal — authorised access only</div>
            {isSupabaseConnected&&<div style={{marginTop:12,display:'inline-flex',alignItems:'center',gap:5,background:'rgba(22,163,74,0.15)',border:'1px solid rgba(22,163,74,0.25)',borderRadius:20,padding:'4px 12px',fontSize:10,color:'#4ade80',fontWeight:600}}><span style={{width:5,height:5,borderRadius:'50%',background:'#4ade80',animation:'pulse 2s infinite'}}/>Live sync enabled</div>}
          </div>
          {/* Login Card */}
          <div style={{background:'rgba(255,255,255,0.04)',backdropFilter:'blur(20px)',borderRadius:20,border:'1px solid rgba(255,255,255,0.08)',padding:'2rem',boxShadow:'0 24px 64px rgba(0,0,0,0.4)'}}>
            {locked?(
              <div style={{textAlign:'center',padding:'1rem'}}>
                <div style={{width:56,height:56,borderRadius:'50%',background:'rgba(220,38,38,0.15)',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 16px'}}>
                  <i className="ti ti-lock" style={{fontSize:26,color:'var(--red)'}}/>
                </div>
                <div style={{fontSize:15,fontWeight:700,color:'#fff',marginBottom:6}}>Account Locked</div>
                <div style={{fontSize:12.5,color:'rgba(255,255,255,0.4)',marginBottom:12}}>Too many failed attempts</div>
                <div style={{fontSize:20,fontWeight:800,color:'var(--red)'}}>{Math.ceil((locked-Date.now())/60000)} min remaining</div>
              </div>
            ):(
              <div style={{display:'flex',flexDirection:'column',gap:14}}>
                <div>
                  <label style={{fontSize:10.5,fontWeight:600,color:'rgba(255,255,255,0.4)',display:'block',marginBottom:7,letterSpacing:'.07em',textTransform:'uppercase'}}>Username</label>
                  <input placeholder="Enter your username" value={form.user} onChange={setField('user')} onKeyDown={e=>e.key==='Enter'&&!loading&&submit()} autoComplete="username" disabled={loading} style={{background:'rgba(255,255,255,0.06)',border:'1.5px solid rgba(255,255,255,0.1)',borderRadius:12,color:'#fff',padding:'11px 14px',fontSize:14,outline:'none',transition:'all .2s'}} onFocus={e=>{e.target.style.borderColor='rgba(201,168,76,0.5)';e.target.style.boxShadow='0 0 0 3px rgba(201,168,76,0.1)'}} onBlur={e=>{e.target.style.borderColor='rgba(255,255,255,0.1)';e.target.style.boxShadow='none'}}/>
                </div>
                <div>
                  <label style={{fontSize:10.5,fontWeight:600,color:'rgba(255,255,255,0.4)',display:'block',marginBottom:7,letterSpacing:'.07em',textTransform:'uppercase'}}>Password</label>
                  <div style={{position:'relative'}}>
                    <input type={showPw?'text':'password'} placeholder="••••••••" value={form.pw} onChange={setField('pw')} onKeyDown={e=>e.key==='Enter'&&!loading&&submit()} autoComplete="current-password" disabled={loading} style={{background:'rgba(255,255,255,0.06)',border:'1.5px solid rgba(255,255,255,0.1)',borderRadius:12,color:'#fff',padding:'11px 14px',paddingRight:44,fontSize:14,outline:'none',width:'100%',transition:'all .2s'}} onFocus={e=>{e.target.style.borderColor='rgba(201,168,76,0.5)';e.target.style.boxShadow='0 0 0 3px rgba(201,168,76,0.1)'}} onBlur={e=>{e.target.style.borderColor='rgba(255,255,255,0.1)';e.target.style.boxShadow='none'}}/>
                    <button type="button" onClick={()=>setShowPw(s=>!s)} style={{position:'absolute',right:10,top:'50%',transform:'translateY(-50%)',background:'transparent',border:'none',color:'rgba(255,255,255,0.3)',padding:'4px',cursor:'pointer',fontSize:16,display:'flex',alignItems:'center',boxShadow:'none'}}><i className={`ti ti-eye${showPw?'-off':''}`}/></button>
                  </div>
                </div>
                {err&&<div style={{fontSize:12,color:'#fca5a5',background:'rgba(220,38,38,0.12)',border:'1px solid rgba(220,38,38,0.2)',padding:'10px 13px',borderRadius:10,display:'flex',alignItems:'center',gap:7}}><i className="ti ti-alert-circle" style={{flexShrink:0}}/>{err}</div>}
                {attempts>0&&attempts<MAX_ATTEMPTS&&<div style={{fontSize:11,color:'rgba(251,191,36,0.8)',textAlign:'center',fontWeight:500}}><i className="ti ti-alert-triangle"/> {MAX_ATTEMPTS-attempts} attempt{MAX_ATTEMPTS-attempts===1?'':'s'} remaining before lockout</div>}
                <button onClick={submit} disabled={loading||!form.user||!form.pw} style={{width:'100%',justifyContent:'center',padding:'12px',fontSize:14,fontWeight:700,borderRadius:12,background:loading||!form.user||!form.pw?'rgba(201,168,76,0.4)':'var(--gold)',color:'var(--navy)',border:'none',cursor:loading||!form.user||!form.pw?'not-allowed':'pointer',marginTop:4,letterSpacing:'.02em',transition:'all .2s',boxShadow:'0 4px 16px rgba(201,168,76,0.3)'}}>
                  {loading?<><i className="ti ti-loader-2" style={{animation:'spin 1s linear infinite'}}/>Verifying...</>:<>Sign in to MEI Financial</>}
                </button>
              </div>
            )}
          </div>
          <div style={{textAlign:'center',marginTop:20,color:'rgba(255,255,255,0.18)',fontSize:11,letterSpacing:'.03em'}}>{BRAND.version} · Session expires in 8h · Internal use only</div>
        </div>
      </div>
    </div>
  )
}

// ── SIDEBAR ───────────────────────────────────────────────────────────────────
// Grouped nav — daily items always visible, rest collapsible
const NAV_GROUPS = [
  {
    label: null, // No label — always visible daily items
    alwaysOpen: true,
    items: [
      {id:'dashboard',    label:'Dashboard',    icon:'ti-layout-dashboard'},
      {id:'closer-cockpit',label:'Closer Cockpit',icon:'ti-target-arrow'},
      {id:'lead-queue',   label:'Lead Queue',   icon:'ti-inbox'},
      {id:'contracts',    label:'Contracts',    icon:'ti-file-check'},
      {id:'appointments', label:'Appointments', icon:'ti-calendar-event'},
      {id:'tasks',        label:'Tasks',        icon:'ti-checkbox'},
      {id:'status-board', label:'Status Board', icon:'ti-activity'},
    ]
  },
  {
    label: 'Team & HR',
    alwaysOpen: false,
    items: [
      {id:'employees',  label:'Employees',      icon:'ti-users'},
      {id:'register',   label:'Add Employee',   icon:'ti-user-plus'},
      {id:'candidates', label:'Candidates',     icon:'ti-users-group'},
      {id:'interviews', label:'Interviews',     icon:'ti-user-search'},
      {id:'vacation',   label:'Leave & Vacation',icon:'ti-beach'},
      {id:'accounts',   label:'Worker Accounts',icon:'ti-key'},
    ]
  },
  {
    label: 'Performance',
    alwaysOpen: false,
    items: [
      {id:'performance',label:'Performance',    icon:'ti-chart-bar'},
      {id:'source-roi', label:'Source ROI',     icon:'ti-chart-pie'},
      {id:'warnings',   label:'Warnings',       icon:'ti-alert-triangle'},
      {id:'log',        label:'Activity Log',   icon:'ti-activity'},
      {id:'calendar',   label:'Calendar',       icon:'ti-calendar'},
    ]
  },
  {
    label: 'Finance',
    alwaysOpen: false,
    items: [
      {id:'payroll',  label:'Payroll',          icon:'ti-cash'},
      {id:'payslip',  label:'Payslip Generator',icon:'ti-file-invoice'},
      {id:'expenses', label:'Expenses',         icon:'ti-receipt'},
    ]
  },
  {
    label: 'Settings',
    alwaysOpen: false,
    items: [
      {id:'availability',label:'Availability',  icon:'ti-calendar-time'},
      {id:'documents',   label:'Documents',     icon:'ti-file-description'},
      {id:'equipment',   label:'Equipment',     icon:'ti-devices'},
      {id:'audit',       label:'Audit Log',     icon:'ti-shield-check'},
    ]
  },
]
// Flat list for backward compat
const NAV = NAV_GROUPS.flatMap(g => g.items)

function useIsMobile(){
  const [mobile,setMobile]=useState(()=>window.innerWidth<=768)
  useEffect(()=>{
    const h=()=>setMobile(window.innerWidth<=768)
    window.addEventListener('resize',h)
    return()=>window.removeEventListener('resize',h)
  },[])
  return mobile
}

function SidebarContent({page,setPage,user,onLogout,tasks,employees,appointments:apts,workerLeaveRequests:wlr,onClose}){
  const u=USERS[user] || { name: user || 'User', role: 'Admin', avatar: (user || 'U').slice(0,2).toUpperCase() }
  const pending=tasks.filter(t=>t.status!=='Done'&&(isDueToday(t.due_date)||isOverdue(t.due_date,t.due_time))).length
  const trialExpiring=employees.filter(e=>e.trial_end_date&&daysUntil(e.trial_end_date)!==null&&daysUntil(e.trial_end_date)<=7&&daysUntil(e.trial_end_date)>=0).length
  const newAppointments=(apts||[]).filter(a=>a.status==='Scheduled'&&a.booked_by_user&&a.booked_by_user!==user).length
  const pendingLeave=(wlr||[]).filter(r=>r.status==='pending').length
  const [openGroups,setOpenGroups]=useState({})
  const nav=(id)=>{setPage(id);if(onClose)onClose()}
  const toggleGroup=(label)=>setOpenGroups(p=>({...p,[label]:!p[label]}))

  const badges={
    tasks: pending>0?pending:null,
    employees: trialExpiring>0?trialExpiring:null,
    appointments: newAppointments>0?newAppointments:null,
    accounts: pendingLeave>0?pendingLeave:null,
  }

  return(
    <>
      {/* Brand header */}
      <div style={{padding:'1.1rem 1rem 0.9rem',borderBottom:'1px solid rgba(255,255,255,0.06)',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
        <div style={{display:'flex',alignItems:'center',gap:9}}>
          <div style={{width:30,height:30,borderRadius:9,background:'rgba(201,168,76,0.12)',border:'1px solid rgba(201,168,76,0.25)',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
            <i className="ti ti-building-bank" style={{fontSize:14,color:'var(--gold)'}}/>
          </div>
          <div>
            <div style={{color:'var(--gold)',fontWeight:700,fontSize:10.5,letterSpacing:'.1em',textTransform:'uppercase',lineHeight:1}}>{BRAND.short}</div>
            <div style={{color:'rgba(255,255,255,0.28)',fontSize:9,marginTop:2}}>{BRAND.tagline}</div>
          </div>
        </div>
        <div style={{display:'flex',alignItems:'center',gap:4}}>
          {isSupabaseConnected&&<div style={{width:6,height:6,borderRadius:'50%',background:'#4ade80',boxShadow:'0 0 6px #4ade8060',animation:'pulse 3s infinite'}}/>}
          {onClose&&<button onClick={onClose} className="ghost" style={{padding:'4px',fontSize:16}}><i className="ti ti-x"/></button>}
        </div>
      </div>

      {/* Navigation */}
      <nav style={{flex:1,padding:'0.5rem 0.5rem',overflowY:'auto'}}>
        {NAV_GROUPS.map(group=>{
          const isOpen = group.alwaysOpen || openGroups[group.label]
          const hasActive = group.items.some(i=>i.id===page)
          const isExpanded = isOpen || hasActive
          return(
            <div key={group.label||'main'} style={{marginBottom:2}}>
              {group.label&&(
                <button onClick={()=>toggleGroup(group.label)} style={{
                  width:'100%',display:'flex',alignItems:'center',justifyContent:'space-between',
                  background:'transparent',border:'none',padding:'5px 9px',cursor:'pointer',
                  color:'rgba(255,255,255,0.25)',fontSize:9,fontWeight:700,letterSpacing:'.12em',
                  textTransform:'uppercase',borderRadius:6,marginBottom:2,boxShadow:'none',transform:'none',
                }}>
                  <span>{group.label}</span>
                  <i className={`ti ti-chevron-${isExpanded?'down':'right'}`} style={{fontSize:10,transition:'transform .2s'}}/>
                </button>
              )}
              {isExpanded&&group.items.map(n=>(
                <button key={n.id} onClick={()=>nav(n.id)} className={`sidebar-item ${page===n.id?'active':''}`}>
                  <i className={`ti ${n.icon}`} style={{fontSize:15,flexShrink:0,width:18,textAlign:'center'}}/>
                  <span style={{flex:1,overflow:'hidden',textOverflow:'ellipsis'}}>{n.label}</span>
                  {badges[n.id]&&(
                    <span style={{
                      background:n.id==='appointments'?'rgba(59,130,246,0.7)':'rgba(220,38,38,0.7)',
                      color:'#fff',borderRadius:'var(--r-full)',fontSize:9,fontWeight:700,
                      padding:'1px 6px',flexShrink:0,lineHeight:1.6,
                    }}>
                      {n.id==='appointments'&&<span style={{width:4,height:4,borderRadius:'50%',background:'#93c5fd',display:'inline-block',marginRight:3,verticalAlign:'middle'}}/>}
                      {badges[n.id]}
                    </span>
                  )}
                  {n.id==='accounts'&&pendingLeave>0&&(
                    <span style={{background:'rgba(217,119,6,0.7)',color:'#fff',borderRadius:'var(--r-full)',fontSize:9,fontWeight:700,padding:'1px 5px',flexShrink:0}}>{pendingLeave}</span>
                  )}
                </button>
              ))}
            </div>
          )
        })}
      </nav>

      {/* User footer */}
      <div style={{padding:'0.75rem',borderTop:'1px solid rgba(255,255,255,0.06)'}}>
        <div style={{display:'flex',alignItems:'center',gap:9,marginBottom:10,padding:'6px 8px',borderRadius:'var(--r-md)',background:'rgba(255,255,255,0.04)'}}>
          <div style={{width:30,height:30,borderRadius:'50%',background:'linear-gradient(135deg,rgba(201,168,76,0.3),rgba(201,168,76,0.1))',border:'1px solid rgba(201,168,76,0.3)',color:'var(--gold)',display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:10,flexShrink:0}}>{u.avatar}</div>
          <div style={{overflow:'hidden'}}>
            <div style={{color:'#fff',fontSize:11,fontWeight:600,overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{u.name}</div>
            <div style={{color:'rgba(255,255,255,0.3)',fontSize:9,marginTop:1}}>{u.role}</div>
          </div>
        </div>
        <button onClick={()=>openMEILeads(user,'admin',USERS[user]?.name||user,[])} style={{width:'100%',justifyContent:'center',background:'rgba(201,168,76,0.12)',border:'1px solid rgba(201,168,76,0.3)',color:'#C9A84C',fontSize:12,fontWeight:700,padding:'9px',borderRadius:'var(--r-md)',marginBottom:6,display:'flex',alignItems:'center',gap:7,cursor:'pointer'}}>
          <i className="ti ti-phone-call" style={{fontSize:14}}/>MEI Leads<i className="ti ti-external-link" style={{fontSize:10,opacity:.6}}/>
        </button>
        <button onClick={onLogout} style={{width:'100%',justifyContent:'center',background:'transparent',border:'1px solid rgba(255,255,255,0.08)',color:'rgba(255,255,255,0.35)',fontSize:11,padding:'7px',borderRadius:'var(--r-md)',transition:'all .15s'}} onMouseOver={e=>{e.target.style.background='rgba(220,38,38,0.15)';e.target.style.color='#fca5a5';e.target.style.borderColor='rgba(220,38,38,0.2)'}} onMouseOut={e=>{e.target.style.background='transparent';e.target.style.color='rgba(255,255,255,0.35)';e.target.style.borderColor='rgba(255,255,255,0.08)'}}>
          <i className="ti ti-logout" style={{fontSize:13}}/>Sign out
        </button>
      </div>
    </>
  )
}

function Sidebar({page,setPage,user,onLogout,tasks,employees,mobileOpen,onClose}){
  const mobile=useIsMobile()
  if(mobile){
    return(
      <>
        {mobileOpen&&<div onClick={onClose} style={{position:'fixed',inset:0,background:'rgba(0,0,0,0.5)',zIndex:199}}/>}
        <div style={{position:'fixed',top:0,left:0,height:'100vh',width:260,background:'var(--navy)',display:'flex',flexDirection:'column',zIndex:200,transform:mobileOpen?'translateX(0)':'translateX(-100%)',transition:'transform .25s ease',boxShadow:'4px 0 20px rgba(0,0,0,0.3)'}}>
          <SidebarContent page={page} setPage={setPage} user={user} onLogout={onLogout} tasks={tasks} employees={employees} onClose={onClose}/>
        </div>
      </>
    )
  }
  return(
    <div style={{width:'var(--sw)',background:'var(--navy)',display:'flex',flexDirection:'column',height:'100vh',position:'sticky',top:0,flexShrink:0}}>
      <SidebarContent page={page} setPage={setPage} user={user} onLogout={onLogout} tasks={tasks} employees={employees}/>
    </div>
  )
}

// ── DASHBOARD ─────────────────────────────────────────────────────────────────
function Dashboard({employees,logs,tasks,vacations,interviews,expenses,equipment,warnings,contracts,setPage}){
  const active=employees.filter(e=>e.status==='Active'||e.status==='On probation')
  const docsIncomplete=employees.filter(e=>DOC_TYPES.filter(d=>d.required).some(d=>!e.docs[d.key]))
  const pendingTasks=tasks.filter(t=>t.status!=='Done')
  const overdueTasks=pendingTasks.filter(t=>isOverdue(t.due_date,t.due_time))
  const todayTasks=pendingTasks.filter(t=>isDueToday(t.due_date)&&!isOverdue(t.due_date,t.due_time))
  const onVac=vacations.filter(v=>{const n=todayStr();return v.status==='Approved'&&v.start_date<=n&&v.end_date>=n})
  const trialExpiring=employees.filter(e=>e.trial_end_date&&daysUntil(e.trial_end_date)!==null&&daysUntil(e.trial_end_date)<=7&&daysUntil(e.trial_end_date)>=0)
  const pendingExpenses=expenses.filter(e=>e.status==='Pending').length
  // Contracts this month
  const now2=new Date()
  const thisMonthContracts=(contracts||[]).filter(c=>{const d=new Date(c.contract_date);return d.getMonth()===now2.getMonth()&&d.getFullYear()===now2.getFullYear()&&c.status!=='Cancelled'})
  const thisMonthComm=thisMonthContracts.reduce((s,c)=>s+c.commission,0)
  const unpaidComm=(contracts||[]).filter(c=>c.status==='Confirmed').reduce((s,c)=>s+c.commission,0)
  const recentLogs=[...logs].sort((a,b)=>b.id-a.id).slice(0,5)
  const shifts={};active.forEach(e=>{shifts[e.shift]=(shifts[e.shift]||0)+1})
  const verts={};active.forEach(e=>{verts[e.vertical]=(verts[e.vertical]||0)+1})
  const hour=new Date().getHours()

  const AlertBanner = ({icon,title,detail,color,onClick}) => (
    <div onClick={onClick} style={{background:`${color}12`,border:`1px solid ${color}25`,borderLeft:`3px solid ${color}`,borderRadius:'var(--r-md)',padding:'12px 16px',display:'flex',alignItems:'center',gap:12,cursor:'pointer',transition:'all .15s'}} onMouseOver={e=>e.currentTarget.style.background=`${color}18`} onMouseOut={e=>e.currentTarget.style.background=`${color}12`}>
      <i className={`ti ${icon}`} style={{color,fontSize:18,flexShrink:0}}/>
      <div style={{flex:1,fontSize:13}}><strong style={{color}}>{title}</strong>{detail&&<span style={{color:'var(--text2)'}}> — {detail}</span>}</div>
      <i className="ti ti-chevron-right" style={{color,fontSize:13,flexShrink:0}}/>
    </div>
  )

  return(
    <div className="fade-in">
      {/* Greeting */}
      <div style={{marginBottom:'1.5rem',display:'flex',alignItems:'flex-end',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
        <div>
          <div style={{fontSize:22,fontWeight:800,color:'var(--navy)',letterSpacing:'-.02em'}}>{hour<12?'Good morning':hour<17?'Good afternoon':'Good evening'} 👋</div>
          <div style={{fontSize:13,color:'var(--text2)',marginTop:4}}>{new Date().toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</div>
        </div>
        {onVac.length>0&&<div style={{background:'var(--teal-l)',border:'1px solid rgba(8,145,178,0.2)',borderRadius:'var(--r-md)',padding:'7px 13px',fontSize:12,color:'var(--teal-d)',fontWeight:500}}><i className="ti ti-beach" style={{marginRight:6}}/>{onVac.length} on leave today</div>}
      </div>

      {/* Alert banners */}
      {(overdueTasks.length>0||trialExpiring.length>0||todayTasks.length>0||docsIncomplete.length>0||pendingExpenses>0)&&(
        <div style={{display:'flex',flexDirection:'column',gap:7,marginBottom:20}}>
          {overdueTasks.length>0&&<AlertBanner icon="ti-alert-circle" title={`${overdueTasks.length} overdue task${overdueTasks.length>1?'s':''}`} detail={overdueTasks.slice(0,2).map(t=>t.title).join(', ')} color="var(--red)" onClick={()=>setPage('tasks')}/>}
          {trialExpiring.length>0&&<AlertBanner icon="ti-clock" title={`${trialExpiring.length} trial period${trialExpiring.length>1?'s':''} expiring soon`} detail={trialExpiring.map(e=>`${e.first} — ${daysUntil(e.trial_end_date)}d`).join(', ')} color="var(--amber)" onClick={()=>setPage('employees')}/>}
          {todayTasks.length>0&&<AlertBanner icon="ti-bell" title={`${todayTasks.length} task${todayTasks.length>1?'s':''} due today`} color="var(--gold-d)" onClick={()=>setPage('tasks')}/>}
          {docsIncomplete.length>0&&<AlertBanner icon="ti-file-x" title={`${docsIncomplete.length} employee${docsIncomplete.length>1?'s':''} missing required documents`} color="var(--blue)" onClick={()=>setPage('documents')}/>}
          {pendingExpenses>0&&<AlertBanner icon="ti-receipt" title={`${pendingExpenses} expense${pendingExpenses>1?'s':''} pending approval`} color="var(--purple)" onClick={()=>setPage('expenses')}/>}
        </div>
      )}

      {/* Stats */}
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:12,marginBottom:20}}>
        <StatCard icon="ti-users" label="Total employees" value={employees.length} color="var(--blue)" onClick={()=>setPage('employees')}/>
        <StatCard icon="ti-file-check" label="Contracts this month" value={thisMonthContracts.length} color="var(--green)" onClick={()=>setPage('contracts')}/>
        <StatCard icon="ti-cash" label="Commission this month" value={`$${thisMonthComm.toFixed(0)}`} color="var(--purple)" onClick={()=>setPage('contracts')}/>
        <StatCard icon="ti-clock-2" label="Unpaid commission" value={`$${unpaidComm.toFixed(0)}`} color={unpaidComm>0?'var(--amber)':'var(--text3)'} onClick={()=>setPage('contracts')}/>
        <StatCard icon="ti-checkbox" label="Open tasks" value={pendingTasks.length} color="var(--amber)" onClick={()=>setPage('tasks')}/>
        <StatCard icon="ti-receipt" label="Pending expenses" value={pendingExpenses} color="var(--teal)" onClick={()=>setPage('expenses')}/>
      </div>

      <div style={{display:'grid',gridTemplateColumns:'1fr 1fr',gap:14,marginBottom:14}} className="grid-2">
        {/* Active team */}
        <Card p="0" style={{overflow:'hidden'}}>
          <div style={{padding:'14px 18px',borderBottom:'1px solid var(--border)',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
            <div style={{fontWeight:700,fontSize:13,color:'var(--navy)'}}>Active team <span style={{color:'var(--text3)',fontWeight:400,fontSize:11}}>({active.length})</span></div>
            <button className="ghost" onClick={()=>setPage('employees')} style={{fontSize:11,color:'var(--blue)'}}>View all <i className="ti ti-arrow-right"/></button>
          </div>
          {active.length===0&&<div style={{padding:'2rem',textAlign:'center',fontSize:13,color:'var(--text3)'}}><i className="ti ti-users" style={{fontSize:28,display:'block',marginBottom:8,color:'var(--text4)'}}/>No active employees</div>}
          {active.slice(0,6).map((e,i)=>(
            <div key={e.id} style={{display:'flex',alignItems:'center',gap:12,padding:'10px 18px',borderBottom:i<Math.min(active.length,6)-1?'1px solid var(--border)':'none',transition:'background .1s'}} onMouseOver={ev=>ev.currentTarget.style.background='var(--bg)'} onMouseOut={ev=>ev.currentTarget.style.background=''}>
              <Avatar e={e} size={32}/>
              <div style={{flex:1,minWidth:0}}>
                <div style={{fontSize:13,fontWeight:600,color:'var(--navy)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{e.first} {e.last}</div>
                <div style={{fontSize:11,color:'var(--text2)',marginTop:1}}>{e.job_title||e.vertical||'—'}</div>
              </div>
              <div style={{flexShrink:0,textAlign:'right'}}>
                <div style={{fontSize:10,color:'var(--text3)',fontWeight:500}}>{e.shift}</div>
                {e.trial_end_date&&daysUntil(e.trial_end_date)!==null&&daysUntil(e.trial_end_date)<=14&&daysUntil(e.trial_end_date)>=0&&(
                  <div style={{fontSize:9,fontWeight:700,color:'var(--amber)',background:'var(--amber-l)',borderRadius:4,padding:'1px 5px',marginTop:2}}>Trial {daysUntil(e.trial_end_date)}d</div>
                )}
              </div>
            </div>
          ))}
        </Card>

        <div style={{display:'flex',flexDirection:'column',gap:12}}>
          <Card style={{flex:1}}>
            <div style={{fontWeight:700,fontSize:13,color:'var(--navy)',marginBottom:14}}>Shift coverage</div>
            {Object.keys(shifts).length===0&&<div style={{fontSize:12,color:'var(--text3)'}}>No active employees</div>}
            {Object.entries(shifts).map(([s,cnt])=>(
              <div key={s} style={{marginBottom:10}}>
                <div style={{display:'flex',justifyContent:'space-between',fontSize:12,marginBottom:4}}><span style={{color:'var(--text2)',fontWeight:500}}>{s}</span><span style={{fontWeight:700,color:'var(--navy)'}}>{cnt}</span></div>
                <div style={{height:5,background:'var(--bg2)',borderRadius:3,overflow:'hidden'}}><div style={{height:'100%',background:'linear-gradient(90deg,var(--blue),var(--teal))',width:`${active.length?(cnt/active.length)*100:0}%`,borderRadius:3,transition:'width .5s ease'}}/></div>
              </div>
            ))}
          </Card>
          <Card>
            <div style={{fontWeight:700,fontSize:13,color:'var(--navy)',marginBottom:12}}>Vertical split</div>
            {Object.entries(verts).map(([v,cnt])=>(
              <div key={v} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'7px 0',borderBottom:'1px solid var(--border)'}}>
                <span style={{fontSize:12,color:'var(--text2)',fontWeight:500}}>{v}</span>
                <Badge color={v==='Life Insurance'?'green':v==='Solar'?'amber':v==='Mortgage Protection'?'blue':'purple'}>{cnt}</Badge>
              </div>
            ))}
            {Object.keys(verts).length===0&&<div style={{fontSize:12,color:'var(--text3)'}}>No data</div>}
          </Card>
        </div>
      </div>

      {/* Recent activity */}
      <Card p="0" style={{overflow:'hidden'}}>
        <div style={{padding:'14px 18px',borderBottom:'1px solid var(--border)',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
          <div style={{fontWeight:700,fontSize:13,color:'var(--navy)'}}>Recent activity</div>
          <button className="ghost" onClick={()=>setPage('log')} style={{fontSize:11,color:'var(--blue)'}}>View all <i className="ti ti-arrow-right"/></button>
        </div>
        {recentLogs.length===0&&<div style={{padding:'2rem',textAlign:'center',fontSize:13,color:'var(--text3)'}}><i className="ti ti-activity" style={{fontSize:28,display:'block',marginBottom:8,color:'var(--text4)'}}/>No activity logged yet</div>}
        {recentLogs.map((l,i)=>{const emp=employees.find(e=>e.id===l.emp_id);const t=LOG_TYPES.find(x=>x.value===l.type)||LOG_TYPES[3];return(
          <div key={l.id} style={{display:'flex',gap:12,padding:'12px 18px',borderBottom:i<recentLogs.length-1?'1px solid var(--border)':'none',alignItems:'flex-start',transition:'background .1s'}} onMouseOver={ev=>ev.currentTarget.style.background='var(--bg)'} onMouseOut={ev=>ev.currentTarget.style.background=''}>
            <LogIcon type={l.type}/>
            <div style={{flex:1,minWidth:0}}>
              <div style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap',marginBottom:3}}>
                {emp&&<span style={{fontSize:12,fontWeight:600,color:'var(--navy)'}}>{emp.first} {emp.last}</span>}
                <Badge color={t.color}>{t.label}</Badge>
                <span style={{fontSize:10,color:'var(--text3)',marginLeft:'auto'}}>{fmtDate(l.date)}</span>
              </div>
              <div style={{fontSize:12,fontWeight:500,color:'var(--text)',lineHeight:1.4}}>{l.title}</div>
              {l.note&&<div style={{fontSize:11,color:'var(--text2)',marginTop:3,lineHeight:1.5}}>{l.note}</div>}
            </div>
          </div>
        )})}
      </Card>
    </div>
  )
}

// ── EMPLOYEES ─────────────────────────────────────────────────────────────────
function EmployeeList({employees,setPage,setSelected}){
  const tdStyle={padding:'15px 16px',borderBottom:'1px solid rgba(0,0,0,0.06)',verticalAlign:'middle'}
  const {form,setField}=useForm({search:'',fStatus:'All',fDept:'All',fVert:'All'})
  const filtered=employees.filter(e=>{
    const s=`${e.first} ${e.last} ${e.employee_id} ${e.vertical} ${e.job_title||''}`.toLowerCase()
    return s.includes(form.search.toLowerCase())&&(form.fStatus==='All'||e.status===form.fStatus)&&(form.fDept==='All'||e.department===form.fDept)&&(form.fVert==='All'||e.vertical===form.fVert)
  })
  return(
    <div className="fade-in">
      <div style={{display:'flex',gap:10,marginBottom:16,flexWrap:'wrap',alignItems:'center'}}>
        <div style={{position:'relative',flex:1,minWidth:200}}>
          <i className="ti ti-search" style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',color:'var(--text3)',fontSize:14,pointerEvents:'none'}}/>
          <input placeholder="Search by name, ID, role..." value={form.search} onChange={setField('search')} style={{paddingLeft:32}}/>
        </div>
        <select value={form.fStatus} onChange={setField('fStatus')} style={{width:'auto'}}><option value="All">All statuses</option>{STATUSES.map(s=><option key={s}>{s}</option>)}</select>
        <select value={form.fDept} onChange={setField('fDept')} style={{width:'auto'}}><option value="All">All departments</option>{DEPARTMENTS.map(d=><option key={d}>{d}</option>)}</select>
        <button className="primary" onClick={()=>setPage('register')}><i className="ti ti-user-plus"/>Add employee</button>
      </div>
      <div style={{fontSize:12,color:'var(--text3)',marginBottom:10}}>{filtered.length} employee{filtered.length!==1?'s':''} shown</div>
      {filtered.length===0?(
        <Card><div style={{textAlign:'center',padding:'3rem'}}>
          <i className="ti ti-users" style={{fontSize:48,color:'var(--text4)',display:'block',marginBottom:12}}/>
          <div style={{fontSize:14,fontWeight:600,color:'var(--text2)',marginBottom:6}}>No employees found</div>
          <div style={{fontSize:12,color:'var(--text3)',marginBottom:16}}>Try adjusting your filters or add a new employee</div>
          <button className="primary" onClick={()=>setPage('register')}><i className="ti ti-user-plus"/>Add employee</button>
        </div></Card>
      ):(
      <Card p="0" style={{overflow:'hidden'}}>
        <div style={{overflowX:'auto'}}>
        <table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}>
          <thead><tr>
            <th style={{padding:'12px 16px',background:'var(--bg)',fontSize:10.5,fontWeight:700,textTransform:'uppercase',letterSpacing:'.07em',color:'var(--text2)',borderBottom:'1.5px solid var(--border2)',whiteSpace:'nowrap',textAlign:'left'}}>Employee</th>
                  <th style={{padding:'12px 16px',background:'var(--bg)',fontSize:10.5,fontWeight:700,textTransform:'uppercase',letterSpacing:'.07em',color:'var(--text2)',borderBottom:'1.5px solid var(--border2)'}}>Role / Department</th>
                  <th style={{padding:'12px 16px',background:'var(--bg)',fontSize:10.5,fontWeight:700,textTransform:'uppercase',letterSpacing:'.07em',color:'var(--text2)',borderBottom:'1.5px solid var(--border2)'}}>Status</th>
                  <th style={{padding:'12px 16px',background:'var(--bg)',fontSize:10.5,fontWeight:700,textTransform:'uppercase',letterSpacing:'.07em',color:'var(--text2)',borderBottom:'1.5px solid var(--border2)'}}>Start date</th>
                  <th style={{padding:'12px 16px',background:'var(--bg)',fontSize:10.5,fontWeight:700,textTransform:'uppercase',letterSpacing:'.07em',color:'var(--text2)',borderBottom:'1.5px solid var(--border2)'}}>Trial</th>
                  <th style={{padding:'12px 16px',background:'var(--bg)',fontSize:10.5,fontWeight:700,textTransform:'uppercase',letterSpacing:'.07em',color:'var(--text2)',borderBottom:'1.5px solid var(--border2)',textAlign:'right'}}>Action</th>
          </tr></thead>
          <tbody>
          {filtered.map((e)=>{
            const days=daysUntil(e.trial_end_date)
            return(
              <tr key={e.id} style={{cursor:'pointer',transition:'background .1s'}} onMouseOver={ev=>ev.currentTarget.querySelectorAll('td').forEach(td=>td.style.background='var(--bg)')} onMouseOut={ev=>ev.currentTarget.querySelectorAll('td').forEach(td=>td.style.background='')} onClick={()=>{setSelected(e);setPage('profile')}}>
                <td style={tdStyle}>
                  <div style={{display:'flex',alignItems:'center',gap:10}}>
                    <Avatar e={e} size={34}/>
                    <div>
                      <div style={{fontSize:13,fontWeight:600,color:'var(--navy)'}}>{e.first} {e.last}</div>
                      <div style={{fontSize:11,color:'var(--text3)',marginTop:1}}>{e.employee_id} · {e.employment_type||'Full-time'}</div>
                    </div>
                  </div>
                </td>
                <td style={tdStyle}>
                  <div style={{fontSize:13,fontWeight:500,color:'var(--text)'}}>{e.job_title||'—'}</div>
                  <div style={{fontSize:11,color:'var(--text3)',marginTop:1}}>{e.department||e.vertical||'—'}</div>
                </td>
                <td style={tdStyle}><StatusBadge s={e.status}/></td>
                <td style={{...tdStyle,fontSize:12,color:'var(--text2)'}}>{fmtDate(e.start_date)}</td>
                <td style={tdStyle}>{e.trial_end_date&&days!==null&&days>=0?<Badge color={days<=7?'red':days<=14?'amber':'blue'}>{days}d left</Badge>:<span style={{color:'var(--text4)',fontSize:12}}>—</span>}</td>
                <td style={{...tdStyle,textAlign:'right'}}><button className="ghost" style={{fontSize:11,color:'var(--blue)'}} onClick={ev=>{ev.stopPropagation();setSelected(e);setPage('profile')}}>View profile <i className="ti ti-arrow-right"/></button></td>
              </tr>
            )
          })}
          </tbody>
        </table>
        </div>
      </Card>
      )}
    </div>
  )
}

// ── EMPLOYEE PROFILE ──────────────────────────────────────────────────────────
function EmployeeProfile({emp,logs,warnings,setEmployees,employees,setPage,workerStatuses=[],statusHistory=[],appointments=[],workerAccounts=[],auditLogs=[],onTerminate,onReinstate,user}){
  const [terminating,setTerminating]=useState(false)
  if(!emp) return <EmptyState icon="ti-user" title="No employee selected" description="Select an employee from the Employees tab." action="Go to employees" onAction={()=>setPage('employees')}/>
  const current=employees.find(e=>e.id===emp.id)||emp
  const isTerminated = current.status==='Terminated'

  if(terminating) return <TerminationWorkflow emp={current} user={user} onClose={()=>setTerminating(false)} onTerminate={(id,t)=>{ onTerminate?.(id,t); setTerminating(false) }}/>
  const empLogs=logs.filter(l=>l.emp_id===emp.id)
  const empWarnings=warnings.filter(w=>w.emp_id===emp.id)
  const docsOk=DOC_TYPES.filter(d=>current.docs[d.key]).length
  const days=daysUntil(current.trial_end_date)

  // ── Worker activity: link employee → worker account → status/appointments ──
  const wAccount = workerAccounts.find(a => a.emp_id===emp.id)
  const wId = wAccount?.id
  const liveStatus = wId ? workerStatuses.find(s => s.worker_id===wId) : null
  const myHistory = (wId ? statusHistory.filter(h => h.worker_id===wId) : []).slice(0,40)
  const myAppts = wId ? appointments.filter(a => a.booked_by_user===wId || a.set_by_id===wId) : []
  const myAudit = wAccount ? auditLogs.filter(l => l.user_name===wAccount.username).slice(0,30) : []
  // total time per status from history (duration_s)
  const timeByStatus = {}
  myHistory.forEach(h => { if(h.old_status && h.duration_s) timeByStatus[h.old_status]=(timeByStatus[h.old_status]||0)+h.duration_s })
  const fmtDur = s => { if(!s) return '0m'; const h=Math.floor(s/3600), m=Math.floor((s%3600)/60); return h?`${h}h ${m}m`:`${m}m` }
  const STATUS_HEX2 = { Available:'#16a34a', 'On Call':'#3b82f6', Break:'#f59e0b', Lunch:'#f59e0b', Meeting:'#8b5cf6', Offline:'#9ca3af', Training:'#06b6d4' }

  const toggleDoc=k=>setEmployees(p=>p.map(e=>e.id===emp.id?{...e,docs:{...e.docs,[k]:!e.docs[k]}}:e))
  const toggleStatus=()=>{const n={Active:'Inactive',Inactive:'Active','On probation':'Active',Terminated:'Inactive'};setEmployees(p=>p.map(e=>e.id===emp.id?{...e,status:n[e.status]||'Active'}:e))}

  const FR=({label,value,masked})=>(
    <div style={{display:'flex',borderBottom:'1px solid var(--border)',padding:'9px 0',alignItems:'center'}}>
      <div style={{fontSize:12,color:'var(--text2)',width:160,flexShrink:0}}>{label}</div>
      <div style={{fontSize:13,fontWeight:500,flex:1,wordBreak:'break-all'}}>
        {masked?maskBank(String(value||'')):(value||'—')}
      </div>
    </div>
  )

  return(
    <div>
      <Card style={{marginBottom:14,display:'flex',alignItems:'center',justifyContent:'space-between',flexWrap:'wrap',gap:12}}>
        <div style={{display:'flex',alignItems:'center',gap:14}}>
          <Avatar e={current} size={52}/>
          <div>
            <div style={{fontSize:20,fontWeight:700}}>{current.first} {current.last}</div>
            <div style={{fontSize:12,color:'var(--text2)',marginTop:2}}>{current.employee_id} · {current.job_title||current.vertical} · {current.department}</div>
            <div style={{display:'flex',gap:6,marginTop:6,flexWrap:'wrap'}}>
              <StatusBadge s={current.status}/>
              <Badge color="blue"><i className="ti ti-file-check"/>{docsOk}/{DOC_TYPES.length} docs</Badge>
              <Badge color="green"><i className="ti ti-star"/>{empLogs.filter(l=>l.type==='achievement').length} achievements</Badge>
              <Badge color="red"><i className="ti ti-alert-triangle"/>{empWarnings.length} warnings</Badge>
              {current.trial_end_date&&days!==null&&days>=0&&<Badge color={days<=7?'red':'amber'}><i className="ti ti-clock"/>Trial: {days}d left</Badge>}
              {current.trial_end_date&&days!==null&&days<0&&<Badge color="green">Trial completed</Badge>}
            </div>
          </div>
        </div>
        <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
          {!isTerminated&&<button onClick={toggleStatus}>{current.status==='Active'?'Mark inactive':'Mark active'}</button>}
          {!isTerminated
            ? <button className="danger" onClick={()=>setTerminating(true)}><i className="ti ti-user-x"/> Terminate employment</button>
            : <button onClick={()=>onReinstate?.(current.id)}><i className="ti ti-rotate"/> Reinstate</button>}
        </div>
      </Card>

      {isTerminated&&<TerminationSummary termination={current.termination} onReinstate={()=>onReinstate?.(current.id)}/>}

      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:14}}>
        <div>
          <SL>Personal information</SL>
          <Card p="0 1rem">
            <FR label="Full name" value={`${current.first} ${current.last}`}/>
            <FR label="ID number" value={current.id_number}/>
            <FR label="Date of birth" value={fmtDate(current.birthday)}/>
            <FR label="Phone" value={current.phone}/>
            <FR label="Email" value={current.email}/>
            <FR label="Address" value={current.address}/>
            <FR label="Emergency contact" value={current.emergency_contact}/>
            <FR label="Emergency phone" value={current.emergency_phone}/>
          </Card>

          <SL>Work details</SL>
          <Card p="0 1rem">
            <FR label="Employee ID" value={current.employee_id}/>
            <FR label="Job title" value={current.job_title}/>
            <FR label="Department" value={current.department}/>
            <FR label="Employment type" value={current.employment_type}/>
            <FR label="Work location" value={current.work_location}/>
            <FR label="Vertical" value={current.vertical}/>
            <FR label="Shift" value={current.shift}/>
            <FR label="Start date" value={fmtDate(current.start_date)}/>
            <FR label="Trial end date" value={current.trial_end_date?fmtDate(current.trial_end_date):'No trial / permanent'}/>
          </Card>

          <SL>Payment — confidential</SL>
          <Card p="0 1rem">
            <FR label="Base salary" value={current.salary}/>
            <FR label="Payment method" value={current.payment_method}/>
            <FR label="Bank name" value={current.bank_name}/>
            <FR label="Bank account (IBAN)" value={current.bank_account} masked/>
          </Card>
          {current.notes&&<><SL>Notes</SL><Card><div style={{fontSize:13,color:'var(--text2)',lineHeight:1.5}}>{current.notes}</div></Card></>}
        </div>

        <div>
          <SL>Document checklist</SL>
          <Card p="0" style={{overflow:'hidden',marginBottom:14}}>
            {DOC_TYPES.map((d,i)=>(
              <div key={d.key} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'12px 16px',borderBottom:i<DOC_TYPES.length-1?'1px solid var(--border)':'none'}}>
                <div style={{display:'flex',alignItems:'center',gap:8}}>
                  <i className={`ti ${current.docs[d.key]?'ti-circle-check':'ti-circle-x'}`} style={{color:current.docs[d.key]?C.green:'var(--text3)',fontSize:16}}/>
                  <div>
                    <div style={{fontSize:12}}>{d.label}</div>
                    {d.required&&!current.docs[d.key]&&<div style={{fontSize:10,color:'var(--red)'}}>Required</div>}
                  </div>
                </div>
                <button onClick={()=>toggleDoc(d.key)} style={{fontSize:11}}>{current.docs[d.key]?'Undo':'Mark received'}</button>
              </div>
            ))}
          </Card>

          {empWarnings.length>0&&<><SL>Warning history</SL>
          <Card p="0" style={{overflow:'hidden',marginBottom:14}}>
            {empWarnings.map((w,i)=>(
              <div key={w.id} style={{padding:'12px 16px',borderBottom:i<empWarnings.length-1?'1px solid var(--border)':'none'}}>
                <div style={{display:'flex',alignItems:'center',gap:6,marginBottom:3}}>
                  <Badge color={w.level==='Verbal warning'?'amber':w.level==='Written warning'?'red':'red'}>{w.level}</Badge>
                  <span style={{fontSize:10,color:'var(--text3)'}}>{fmtDate(w.date)} · {w.issued_by}</span>
                </div>
                <div style={{fontSize:12,fontWeight:500}}>{w.reason}</div>
              </div>
            ))}
          </Card></>}

          <SL>Activity log</SL>
          <Card p="0" style={{overflow:'hidden',overflowX:'auto'}}>
            {empLogs.length===0?<div style={{padding:'1.5rem',textAlign:'center',fontSize:13,color:'var(--text2)'}}>No entries yet</div>
            :[...empLogs].reverse().map((l,i)=>{const t=LOG_TYPES.find(x=>x.value===l.type)||LOG_TYPES[3];return(
              <div key={l.id} style={{display:'flex',gap:10,padding:'12px 16px',borderBottom:i<empLogs.length-1?'1px solid var(--border)':'none'}}>
                <LogIcon type={l.type}/>
                <div><div style={{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap'}}><Badge color={t.color}>{t.label}</Badge><span style={{fontSize:10,color:'var(--text3)'}}>{fmtDate(l.date)}</span></div><div style={{fontSize:12,fontWeight:500,marginTop:2}}>{l.title}</div>{l.note&&<div style={{fontSize:11,color:'var(--text2)',marginTop:2}}>{l.note}</div>}</div>
              </div>
            )})}
          </Card>
        </div>
      </div>
    </div>
  )
}

// ── REGISTER EMPLOYEE ─────────────────────────────────────────────────────────
function RegisterEmployee({employees,setEmployees,setPage,setSelected}){
  const init={first:'',last:'',id_number:'',birthday:'',phone:'',email:'',address:'',emergency_contact:'',emergency_phone:'',job_title:'Appointment Setter',department:'Sales',employment_type:'Full-time Employee',work_location:'Remote – Kosovo',vertical:'Life Insurance',shift:'15:00 – 23:00',salary:'€500/month',payment_method:'Paysera',bank_name:'',bank_account:'',start_date:todayStr(),trial_end_date:'',status:'On probation',crm_role:'worker',login_username:'',login_password:'',notes:''}
  const {form,setField,setVal,reset}=useForm(init)
  const [errors,setErrors]=useState({});const [saved,setSaved]=useState(false);const [saving,setSaving]=useState(false)

  // Auto-suggest a username from first.last as they type names
  const suggestedUser = `${(form.first||'').toLowerCase().trim()}.${(form.last||'').toLowerCase().trim()}`.replace(/[^a-z.]/g,'')

  const validate=()=>{const e={};if(!form.first.trim())e.first='Required';if(!form.last.trim())e.last='Required';if(!form.id_number.trim())e.id_number='Required';if(!form.birthday)e.birthday='Required';if(!form.bank_account.trim())e.bank_account='Required';
    if(form.crm_role==='worker'){
      if(!(form.login_username||suggestedUser).trim())e.login_username='Required for worker login';
      if(!form.login_password.trim()||form.login_password.length<5)e.login_password='Min 5 characters';
    }
    setErrors(e);return Object.keys(e).length===0}

  const save=async()=>{
    if(!validate()) return
    setSaving(true)
    const username=(form.login_username||suggestedUser).trim()
    const emp={...form,login_username:username,id:nextId(employees),employee_id:nextEmpId(employees),color:employees.length%COLORS_LIST.length,docs:Object.fromEntries(DOC_TYPES.map(d=>[d.key,false])),created_at:todayStr()}

    // ── Create the MEI Leads login in shared Supabase so the worker can log in ──
    if(form.crm_role==='worker'||form.crm_role==='manager'){
      const workerRow=await db.upsert('lead_workers',{
        username,
        password:form.login_password.trim(),
        name:`${form.first} ${form.last}`.trim(),
        role:form.crm_role==='manager'?'admin':'worker',
        status:'active',
      },'username')
      if(!workerRow){
        setSaving(false)
        setErrors({login_username:'Could not save login to MEI Leads — username may already exist. Try a different one.'})
        return
      }
    }

    setEmployees(p=>[...p,emp]);setSelected(emp);setSaved(true);setSaving(false)
    setTimeout(()=>{setSaved(false);reset();setPage('profile')},1200)
  }
  const FI=({k,label,type='text',placeholder,required,full})=>(
    <div style={full?{gridColumn:'1/-1'}:{}}><Lbl required={required}>{label}</Lbl><input type={type} placeholder={placeholder} value={form[k]} onChange={setField(k)} style={errors[k]?{borderColor:'var(--red)'}:{}}/>{errors[k]&&<span style={{fontSize:11,color:'var(--red)',marginTop:3,display:'block'}}>{errors[k]}</span>}</div>
  )
  const FS=({k,label,opts})=>(<div><Lbl>{label}</Lbl><select value={form[k]} onChange={setField(k)}>{opts.map(o=><option key={o}>{o}</option>)}</select></div>)
  return(
    <div style={{maxWidth:720}}>
      <Card style={{marginBottom:14}}>
        <div style={{fontWeight:600,fontSize:14,marginBottom:14,display:'flex',alignItems:'center',gap:8}}><i className="ti ti-user" style={{color:'var(--blue)'}}/>Personal information</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:12}}>
          <FI k="first" label="First name" placeholder="Dijon" required/><FI k="last" label="Last name" placeholder="Baftiu" required/>
          <FI k="id_number" label="ID / Passport number" placeholder="XK000000" required/><FI k="birthday" label="Date of birth" type="date" required/>
          <FI k="phone" label="Phone" placeholder="+383 44 000 000"/><FI k="email" label="Email" type="email" placeholder="employee@gmail.com"/>
          <FI k="address" label="Address" placeholder="Street, City, Kosovo" full/>
        </div>
      </Card>
      <Card style={{marginBottom:14}}>
        <div style={{fontWeight:600,fontSize:14,marginBottom:14,display:'flex',alignItems:'center',gap:8}}><i className="ti ti-heart-rate-monitor" style={{color:'var(--red)'}}/>Emergency contact</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:12}}><FI k="emergency_contact" label="Name" placeholder="Full name"/><FI k="emergency_phone" label="Phone" placeholder="+383 44 000 000"/></div>
      </Card>
      <Card style={{marginBottom:14}}>
        <div style={{fontWeight:600,fontSize:14,marginBottom:14,display:'flex',alignItems:'center',gap:8}}><i className="ti ti-briefcase" style={{color:'var(--purple)'}}/>Work details</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:12}}>
          <FS k="job_title" label="Job title" opts={JOB_TITLES}/>
          <FS k="department" label="Department" opts={DEPARTMENTS}/>
          <FS k="employment_type" label="Employment type" opts={EMPLOYMENT_TYPES}/>
          <FS k="work_location" label="Work location" opts={WORK_LOCATIONS}/>
          <FS k="vertical" label="Vertical" opts={VERTICALS}/>
          <FS k="shift" label="Shift" opts={SHIFTS}/>
          <FI k="start_date" label="Start date" type="date"/>
          <FI k="trial_end_date" label="Trial end date (leave blank if none)" type="date"/>
          <FS k="status" label="Initial status" opts={STATUSES}/><FS k="crm_role" label="CRM access role" opts={['worker','manager','admin']}/>
          <FI k="salary" label="Base salary" placeholder="€500/month"/>
          <FI k="notes" label="Notes (optional)" placeholder="Any notes..." full/>
        </div>
      </Card>
      {(form.crm_role==='worker'||form.crm_role==='manager')&&(
      <Card style={{marginBottom:14}}>
        <div style={{fontWeight:600,fontSize:14,marginBottom:6,display:'flex',alignItems:'center',gap:8}}><i className="ti ti-key" style={{color:'var(--gold,#C9A84C)'}}/>MEI Leads login</div>
        <div style={{fontSize:12,color:'var(--text3)',marginBottom:12}}>This creates the worker's login for the MEI Leads calling app. They use these exact credentials to sign in.</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:12}}>
          <div><Lbl required>Username</Lbl><input placeholder={suggestedUser||'first.last'} value={form.login_username} onChange={setField('login_username')} style={errors.login_username?{borderColor:'var(--red)'}:{}}/>{!form.login_username&&suggestedUser&&<span style={{fontSize:11,color:'var(--text3)',marginTop:3,display:'block'}}>Will use: <b>{suggestedUser}</b></span>}{errors.login_username&&<span style={{fontSize:11,color:'var(--red)',marginTop:3,display:'block'}}>{errors.login_username}</span>}</div>
          <div><Lbl required>Password</Lbl><input placeholder="Min 5 characters" value={form.login_password} onChange={setField('login_password')} style={errors.login_password?{borderColor:'var(--red)'}:{}}/>{errors.login_password&&<span style={{fontSize:11,color:'var(--red)',marginTop:3,display:'block'}}>{errors.login_password}</span>}</div>
        </div>
        <button type="button" onClick={()=>setVal('login_password','Welcome'+Math.floor(100+Math.random()*900))} style={{marginTop:8,fontSize:11,background:'var(--surface)',border:'1px solid var(--border2)',borderRadius:'var(--r)',padding:'5px 10px',cursor:'pointer',color:'var(--text2)'}}><i className="ti ti-wand"/> Generate password</button>
      </Card>
      )}
      <Card style={{marginBottom:20}}>
        <div style={{fontWeight:600,fontSize:14,marginBottom:14,display:'flex',alignItems:'center',gap:8}}><i className="ti ti-cash" style={{color:'var(--green)'}}/>Payment & banking</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:12}}>
          <FS k="payment_method" label="Payment method" opts={PAYMENT_METHODS}/>
          <FI k="bank_name" label="Bank name" placeholder="ProCredit Bank Kosovo"/>
          <FI k="bank_account" label="IBAN / Bank account" placeholder="XK05 0000 0000 0000 0000" required full/>
        </div>
        <div style={{marginTop:10,background:'var(--amber-l)',border:'1px solid rgba(133,79,11,0.15)',borderRadius:'var(--r)',padding:'8px 12px',fontSize:11,color:'var(--amber)',display:'flex',gap:6}}><i className="ti ti-lock" style={{flexShrink:0,marginTop:1}}/>Bank details are masked in the system. Only visible to managers with access.</div>
      </Card>
      <div style={{display:'flex',gap:10}}>
        <button className={saved?'success':'primary'} onClick={save} style={{padding:'10px 24px',fontSize:14}}>{saved?<><i className="ti ti-check"/>Saved!</>:<><i className="ti ti-user-plus"/>Register employee</>}</button>
        <button onClick={()=>setPage('employees')}>Cancel</button>
      </div>
    </div>
  )
}

// ── ACTIVITY LOG ──────────────────────────────────────────────────────────────
function ActivityLog({employees,logs,setLogs,user}){
  const uName={enes:'Enes Haziri',emanuel:'Emanuel Dushaj'}[user]||user
  const {form,setField,setVal}=useForm({filter:'all',empFilter:'all',logEmpId:'',logType:'achievement',title:'',note:''})
  const filtered=[...logs].sort((a,b)=>b.id-a.id).filter(l=>form.filter==='all'||l.type===form.filter).filter(l=>form.empFilter==='all'||l.emp_id===parseInt(form.empFilter))
  const add=()=>{
    if(!form.logEmpId||!form.title.trim()) return
    setLogs(p=>[...p,{id:nextId(p),emp_id:parseInt(form.logEmpId),type:form.logType,title:form.title.trim(),note:form.note.trim(),date:todayStr(),created_by:uName}])
    setVal('title','');setVal('note','')
  }
  return(
    <div>
      <div style={{display:'flex',gap:8,marginBottom:14,flexWrap:'wrap'}}>
        {[{v:'all',l:'All'},...LOG_TYPES.map(t=>({v:t.value,l:t.label+'s'}))].map(f=>(
          <button key={f.v} onClick={()=>setVal('filter',f.v)} style={{background:form.filter===f.v?'var(--navy)':'var(--surface)',color:form.filter===f.v?'#fff':'var(--text)',borderColor:form.filter===f.v?'var(--navy)':'var(--border2)',fontSize:12}}>{f.l}</button>
        ))}
        <select value={form.empFilter} onChange={setField('empFilter')} style={{width:'auto',marginLeft:'auto'}}><option value="all">All employees</option>{employees.map(e=><option key={e.id} value={e.id}>{e.first} {e.last}</option>)}</select>
      </div>
      <Card p="0" style={{overflow:'hidden',marginBottom:14}}>
        {filtered.length===0?<EmptyState icon="ti-activity" title="No log entries" description="Start logging achievements, incidents, and notes."/>
        :filtered.map((l,i)=>{const emp=employees.find(e=>e.id===l.emp_id);const c=emp?getColor(emp):COLORS_LIST[0];const t=LOG_TYPES.find(x=>x.value===l.type)||LOG_TYPES[3];return(
          <div key={l.id} style={{display:'flex',gap:12,padding:'12px 16px',borderBottom:i<filtered.length-1?'1px solid var(--border)':'none',alignItems:'flex-start'}}>
            <LogIcon type={l.type}/>
            <div style={{flex:1}}>
              <div style={{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap',marginBottom:3}}>{emp&&<span style={{fontSize:11,background:c.bg,color:c.fg,fontWeight:700,padding:'2px 7px',borderRadius:4}}>{emp.first} {emp.last}</span>}<Badge color={t.color}>{t.label}</Badge><span style={{fontSize:10,color:'var(--text3)',marginLeft:'auto'}}>{fmtDate(l.date)} · {l.created_by}</span></div>
              <div style={{fontSize:13,fontWeight:500}}>{l.title}</div>
              {l.note&&<div style={{fontSize:11,color:'var(--text2)',marginTop:2,lineHeight:1.4}}>{l.note}</div>}
            </div>
          </div>
        )})}
      </Card>
      <Card>
        <div style={{fontWeight:600,fontSize:13,marginBottom:12}}>Add log entry</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:8,marginBottom:8}}>
          <div><Lbl>Employee</Lbl><select value={form.logEmpId} onChange={setField('logEmpId')}><option value="">Select employee</option>{employees.map(e=><option key={e.id} value={e.id}>{e.first} {e.last}</option>)}</select></div>
          <div><Lbl>Type</Lbl><select value={form.logType} onChange={setField('logType')}>{LOG_TYPES.map(t=><option key={t.value} value={t.value}>{t.label}</option>)}</select></div>
        </div>
        <div style={{display:'flex',flexDirection:'column',gap:8}}>
          <div><Lbl>Title</Lbl><input placeholder="e.g. First appointment booked" value={form.title} onChange={setField('title')}/></div>
          <div><Lbl>Details</Lbl><textarea placeholder="Details..." value={form.note} onChange={setField('note')} rows={2} style={{resize:'vertical'}}/></div>
          <button className="primary" onClick={add} style={{width:'fit-content'}}><i className="ti ti-plus"/>Add entry</button>
        </div>
      </Card>
    </div>
  )
}

// ── WARNINGS ──────────────────────────────────────────────────────────────────
function Warnings({employees,warnings,setWarnings,user}){
  const uName={enes:'Enes Haziri',emanuel:'Emanuel Dushaj'}[user]||user
  const {form,setField,setVal,reset}=useForm({emp_id:'',level:'Verbal warning',reason:'',notes:'',date:todayStr(),showForm:false})
  const [confirm,setConfirm]=useState(null)

  const LEVEL_ORDER=['Verbal warning','Written warning','Final written warning']
  const getEmpWarnings=id=>warnings.filter(w=>w.emp_id===id).sort((a,b)=>a.id-b.id)

  const add=()=>{
    if(!form.emp_id||!form.reason.trim()) return
    setWarnings(p=>[...p,{id:nextId(p),emp_id:parseInt(form.emp_id),level:form.level,reason:form.reason.trim(),notes:form.notes.trim(),date:form.date,issued_by:uName}])
    reset();setVal('showForm',false)
  }

  const activeEmpIds=[...new Set(warnings.map(w=>w.emp_id))]

  return(
    <div>
      <div style={{background:'var(--amber-l)',border:'1px solid rgba(133,79,11,0.15)',borderRadius:'var(--r-md)',padding:'12px 16px',fontSize:13,color:'var(--amber)',marginBottom:16,display:'flex',gap:10,alignItems:'flex-start'}}>
        <i className="ti ti-info-circle" style={{flexShrink:0,marginTop:1,fontSize:16}}/>
        <div><strong>Warning escalation:</strong> Verbal warning → Written warning → Final written warning → Termination. Each step must be documented. Always notify Emanuel before issuing a written warning or above.</div>
      </div>

      <div style={{display:'flex',justifyContent:'flex-end',marginBottom:14}}>
        <button className="primary" onClick={()=>setVal('showForm',!form.showForm)}><i className={`ti ti-${form.showForm?'x':'plus'}`}/>{form.showForm?'Cancel':'Issue warning'}</button>
      </div>

      {form.showForm&&(
        <Card style={{marginBottom:14}}>
          <div style={{fontWeight:600,fontSize:13,marginBottom:12}}>Issue formal warning</div>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:10,marginBottom:10}}>
            <div><Lbl required>Employee</Lbl><select value={form.emp_id} onChange={setField('emp_id')}><option value="">Select employee</option>{employees.filter(e=>e.status!=='Terminated').map(e=><option key={e.id} value={e.id}>{e.first} {e.last}</option>)}</select></div>
            <div><Lbl>Warning level</Lbl><select value={form.level} onChange={setField('level')}>
              {LEVEL_ORDER.map(l=><option key={l}>{l}</option>)}
            </select></div>
            <div><Lbl>Date</Lbl><input type="date" value={form.date} onChange={setField('date')}/></div>
            <div style={{gridColumn:'1/-1'}}><Lbl required>Reason</Lbl><input placeholder="Reason for warning..." value={form.reason} onChange={setField('reason')}/></div>
            <div style={{gridColumn:'1/-1'}}><Lbl>Additional notes</Lbl><textarea placeholder="Context, prior conversations, etc..." value={form.notes} onChange={setField('notes')} rows={2} style={{resize:'vertical'}}/></div>
          </div>
          <button className="primary" onClick={add}><i className="ti ti-alert-triangle"/>Issue warning</button>
        </Card>
      )}

      {warnings.length===0?<EmptyState icon="ti-shield-check" title="No warnings issued" description="Formal warnings will appear here when issued." action="Issue warning" onAction={()=>setVal('showForm',true)}/>:(
        <div style={{display:'flex',flexDirection:'column',gap:12}}>
          {employees.filter(e=>activeEmpIds.includes(e.id)).map(emp=>{
            const empWarns=getEmpWarnings(emp.id)
            const latest=empWarns[empWarns.length-1]
            return(
              <Card key={emp.id}>
                <div style={{display:'flex',alignItems:'center',gap:12,marginBottom:12}}>
                  <Avatar e={emp} size={36}/>
                  <div style={{flex:1}}>
                    <div style={{fontSize:14,fontWeight:600}}>{emp.first} {emp.last}</div>
                    <div style={{fontSize:12,color:'var(--text2)'}}>{empWarns.length} warning{empWarns.length>1?'s':''} total</div>
                  </div>
                  <Badge color={latest.level==='Final written warning'?'red':latest.level==='Written warning'?'red':'amber'}>{latest.level}</Badge>
                </div>
                <div style={{display:'flex',flexDirection:'column',gap:6}}>
                  {empWarns.map((w,i)=>(
                    <div key={w.id} style={{display:'flex',alignItems:'flex-start',gap:10,padding:'8px 12px',background:'var(--bg)',borderRadius:'var(--r)',border:`1px solid ${w.level==='Verbal warning'?'var(--border)':w.level==='Written warning'?'rgba(163,45,45,0.2)':'rgba(163,45,45,0.4)'}`}}>
                      <div style={{width:22,height:22,borderRadius:'50%',background:LEVEL_ORDER.indexOf(w.level)===0?BG.amber:BG.red,color:LEVEL_ORDER.indexOf(w.level)===0?C.amber:C.red,display:'flex',alignItems:'center',justifyContent:'center',fontSize:11,fontWeight:700,flexShrink:0}}>{i+1}</div>
                      <div style={{flex:1}}>
                        <div style={{display:'flex',gap:6,alignItems:'center',flexWrap:'wrap',marginBottom:2}}>
                          <Badge color={LEVEL_ORDER.indexOf(w.level)===0?'amber':'red'}>{w.level}</Badge>
                          <span style={{fontSize:10,color:'var(--text3)'}}>{fmtDate(w.date)} · {w.issued_by}</span>
                        </div>
                        <div style={{fontSize:12,fontWeight:500}}>{w.reason}</div>
                        {w.notes&&<div style={{fontSize:11,color:'var(--text2)',marginTop:2}}>{w.notes}</div>}
                      </div>
                      <button className="ghost" onClick={()=>setConfirm(w.id)} style={{fontSize:11,color:'var(--text3)',padding:'3px 6px'}}><i className="ti ti-trash"/></button>
                    </div>
                  ))}
                </div>
              </Card>
            )
          })}
        </div>
      )}
      <ConfirmDialog open={!!confirm} title="Remove warning" message="Remove this warning from the record?" onConfirm={()=>{setWarnings(p=>p.filter(w=>w.id!==confirm));setConfirm(null)}} onCancel={()=>setConfirm(null)} danger/>
    </div>
  )
}

// ── TASKS ─────────────────────────────────────────────────────────────────────
function Tasks({employees,tasks,setTasks,user}){
  const uName={enes:'Enes Haziri',emanuel:'Emanuel Dushaj'}[user]||user
  const {form,setField,setVal,reset}=useForm({title:'',note:'',due_date:'',due_time:'',priority:'Medium',status_new:'Not started',emp_id:'',filter:'all',showForm:false})
  const filtered=tasks.filter(t=>{
    if(form.filter==='all') return true
    if(form.filter==='pending') return t.status!=='Done'
    if(form.filter==='done') return t.status==='Done'
    if(form.filter==='overdue') return t.status!=='Done'&&isOverdue(t.due_date,t.due_time)
    if(form.filter==='today') return t.status!=='Done'&&isDueToday(t.due_date)
    return true
  }).sort((a,b)=>{if((a.status==='Done')===(b.status==='Done')){return a.due_date&&b.due_date?a.due_date.localeCompare(b.due_date):0}return a.status==='Done'?1:-1})

  const pending=tasks.filter(t=>t.status!=='Done').length
  const overdue=tasks.filter(t=>t.status!=='Done'&&isOverdue(t.due_date,t.due_time)).length

  const add=()=>{
    if(!form.title.trim()) return
    setTasks(p=>[...p,{id:nextId(p),title:form.title.trim(),note:form.note.trim(),due_date:form.due_date,due_time:form.due_time,priority:form.priority,status:form.status_new,emp_id:form.emp_id?parseInt(form.emp_id):null,created_by:uName,created_at:todayStr()}])
    setVal('title','');setVal('note','');setVal('due_date','');setVal('due_time','');setVal('showForm',false)
  }

  const updateStatus=(id,status)=>setTasks(p=>p.map(t=>t.id===id?{...t,status}:t))
  const del=id=>setTasks(p=>p.filter(t=>t.id!==id))

  return(
    <div>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:14,flexWrap:'wrap',gap:10}}>
        <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>
          {[{v:'all',l:'All'},{v:'pending',l:`Pending (${pending})`},{v:'today',l:'Today'},{v:'overdue',l:`Overdue${overdue>0?` (${overdue})`:''}`},{v:'done',l:'Done'}].map(f=>(
            <button key={f.v} onClick={()=>setVal('filter',f.v)} style={{background:form.filter===f.v?'var(--navy)':'var(--surface)',color:form.filter===f.v?'#fff':'var(--text)',borderColor:form.filter===f.v?'var(--navy)':'var(--border2)',fontSize:12}}>{f.l}</button>
          ))}
        </div>
        <button className="primary" onClick={()=>setVal('showForm',!form.showForm)}><i className={`ti ti-${form.showForm?'x':'plus'}`}/>{form.showForm?'Cancel':'Add task'}</button>
      </div>

      {form.showForm&&(
        <Card style={{marginBottom:14}}>
          <div style={{fontWeight:600,fontSize:13,marginBottom:12}}>New task / reminder</div>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:10,marginBottom:10}}>
            <div style={{gridColumn:'1/-1'}}><Lbl required>Title</Lbl><input placeholder="e.g. Meet with Dijon before shift starts" value={form.title} onChange={setField('title')}/></div>
            <div><Lbl>Due date</Lbl><input type="date" value={form.due_date} onChange={setField('due_date')}/></div>
            <div><Lbl>Due time</Lbl><input type="time" value={form.due_time} onChange={setField('due_time')}/></div>
            <div><Lbl>Priority</Lbl><select value={form.priority} onChange={setField('priority')}>{TASK_PRIORITIES.map(p=><option key={p}>{p}</option>)}</select></div>
            <div><Lbl>Initial status</Lbl><select value={form.status_new} onChange={setField('status_new')}>{TASK_STATUSES.map(s=><option key={s}>{s}</option>)}</select></div>
            <div><Lbl>Related to employee</Lbl><select value={form.emp_id} onChange={setField('emp_id')}><option value="">None</option>{employees.map(e=><option key={e.id} value={e.id}>{e.first} {e.last}</option>)}</select></div>
            <div style={{gridColumn:'1/-1'}}><Lbl>Notes</Lbl><textarea placeholder="Details..." value={form.note} onChange={setField('note')} rows={2} style={{resize:'vertical'}}/></div>
          </div>
          <button className="primary" onClick={add}><i className="ti ti-check"/>Save task</button>
        </Card>
      )}

      <div style={{display:'flex',flexDirection:'column',gap:8}}>
        {filtered.length===0&&<EmptyState icon="ti-checkbox" title="No tasks found" description="Add tasks to track deadlines and reminders." action="Add task" onAction={()=>setVal('showForm',true)}/>}
        {filtered.map(t=>{
          const emp=employees.find(e=>e.id===t.emp_id)
          const over=t.status!=='Done'&&isOverdue(t.due_date,t.due_time)
          const tod=t.status!=='Done'&&isDueToday(t.due_date)
          const done=t.status==='Done'
          return(
            <div key={t.id} style={{background:'var(--surface)',border:`1px solid ${over?C.red:tod?C.amber:done?'var(--border)':'var(--border)'}`,borderRadius:'var(--r-lg)',padding:'12px 16px',display:'flex',gap:12,alignItems:'flex-start',opacity:done?0.6:1,boxShadow:'var(--sh)'}}>
              <div style={{paddingTop:2}}>
                <select value={t.status} onChange={e=>updateStatus(t.id,e.target.value)} style={{width:'auto',fontSize:11,padding:'3px 6px',borderColor:t.status==='Done'?C.green:t.status==='In progress'?C.blue:t.status==='Blocked'?C.red:'var(--border2)',background:t.status==='Done'?BG.green:t.status==='In progress'?BG.blue:t.status==='Blocked'?BG.red:'var(--surface)'}}>
                  {TASK_STATUSES.map(s=><option key={s}>{s}</option>)}
                </select>
              </div>
              <div style={{flex:1,minWidth:0}}>
                <div style={{display:'flex',gap:8,alignItems:'flex-start',justifyContent:'space-between',flexWrap:'wrap'}}>
                  <div style={{fontSize:13,fontWeight:done?400:500,textDecoration:done?'line-through':'none',color:done?'var(--text2)':'var(--text)'}}>{t.title}</div>
                  <div style={{display:'flex',gap:5,flexShrink:0,flexWrap:'wrap'}}>
                    <PriorityBadge p={t.priority}/>
                    {over&&<Badge color="red"><i className="ti ti-clock"/>Overdue</Badge>}
                    {tod&&!over&&<Badge color="amber"><i className="ti ti-clock"/>Today</Badge>}
                    {emp&&<span style={{fontSize:10,background:getColor(emp).bg,color:getColor(emp).fg,fontWeight:700,padding:'3px 8px',borderRadius:4}}>{emp.first}</span>}
                  </div>
                </div>
                {t.note&&<div style={{fontSize:12,color:'var(--text2)',marginTop:3,lineHeight:1.4}}>{t.note}</div>}
                <div style={{display:'flex',gap:12,marginTop:5,alignItems:'center'}}>
                  {t.due_date&&<span style={{fontSize:11,color:over?C.red:tod?C.amber:'var(--text3)',display:'flex',alignItems:'center',gap:3}}><i className="ti ti-calendar" style={{fontSize:11}}/>{fmtDateTime(t.due_date,t.due_time)}</span>}
                  <span style={{fontSize:11,color:'var(--text3)'}}>By {t.created_by}</span>
                  <button className="ghost" onClick={()=>del(t.id)} style={{marginLeft:'auto',fontSize:11,color:'var(--text3)',padding:'3px 8px'}}><i className="ti ti-trash"/></button>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

// ── CALENDAR ──────────────────────────────────────────────────────────────────
function Calendar({tasks,vacations,employees}){
  const [cur,setCur]=useState(new Date());const [sel,setSel]=useState(null)
  const y=cur.getFullYear();const m=cur.getMonth()
  const first=new Date(y,m,1).getDay();const dim=new Date(y,m+1,0).getDate()
  const days=[];for(let i=0;i<(first===0?6:first-1);i++)days.push(null);for(let d=1;d<=dim;d++)days.push(d)
  const ds=d=>`${y}-${String(m+1).padStart(2,'0')}-${String(d).padStart(2,'0')}`
  const getEv=d=>{const s=ds(d);return{tasks:tasks.filter(t=>t.due_date===s&&t.status!=='Done'),vacs:vacations.filter(v=>v.status==='Approved'&&s>=v.start_date&&s<=v.end_date)}}
  const today=new Date();const selEv=sel?getEv(sel):null
  return(
    <div style={{display:'grid',gridTemplateColumns:'1fr 280px',gap:16}}>
      <Card>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:16}}>
          <button className="ghost" onClick={()=>setCur(new Date(y,m-1,1))}><i className="ti ti-chevron-left"/></button>
          <div style={{fontWeight:600,fontSize:15}}>{cur.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</div>
          <button className="ghost" onClick={()=>setCur(new Date(y,m+1,1))}><i className="ti ti-chevron-right"/></button>
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:2,marginBottom:4}}>
          {['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d=><div key={d} style={{textAlign:'center',fontSize:10,fontWeight:700,color:'var(--text3)',padding:'4px 0',letterSpacing:'.05em'}}>{d}</div>)}
        </div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(7,1fr)',gap:2}}>
          {days.map((d,i)=>{
            if(!d) return <div key={`e${i}`}/>
            const ev=getEv(d);const isT=today.getDate()===d&&today.getMonth()===m&&today.getFullYear()===y;const isS=sel===d
            return(
              <div key={d} onClick={()=>setSel(d===sel?null:d)} style={{minHeight:52,padding:'5px 3px',borderRadius:'var(--r)',cursor:'pointer',background:isS?'var(--navy)':isT?'var(--blue-l)':'transparent',border:`1px solid ${isS?'var(--navy)':isT?'var(--blue)':'transparent'}`,transition:'all .1s'}}>
                <div style={{fontSize:12,fontWeight:isT?700:400,color:isS?'#fff':isT?'var(--blue)':'var(--text)',textAlign:'center',marginBottom:2}}>{d}</div>
                <div style={{display:'flex',flexDirection:'column',gap:1}}>
                  {ev.tasks.slice(0,2).map(t=><div key={t.id} style={{fontSize:9,background:isOverdue(t.due_date,t.due_time)?BG.red:BG.amber,color:isOverdue(t.due_date,t.due_time)?C.red:C.amber,borderRadius:3,padding:'1px 3px',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{t.title}</div>)}
                  {ev.vacs.slice(0,1).map(v=>{const e=employees.find(x=>x.id===v.emp_id);return<div key={v.id} style={{fontSize:9,background:BG.purple,color:C.purple,borderRadius:3,padding:'1px 3px',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{e?e.first:'Vac'}</div>})}
                </div>
              </div>
            )
          })}
        </div>
      </Card>
      <div>
        <Card style={{marginBottom:12}}>
          <div style={{fontWeight:600,fontSize:13,marginBottom:10}}>Legend</div>
          {[{bg:BG.amber,bc:C.amber,l:'Task due'},{bg:BG.red,bc:C.red,l:'Overdue task'},{bg:BG.purple,bc:C.purple,l:'On vacation'}].map(x=>(
            <div key={x.l} style={{display:'flex',alignItems:'center',gap:8,marginBottom:6}}><div style={{width:12,height:12,borderRadius:3,background:x.bg,border:`1px solid ${x.bc}`}}/><span style={{fontSize:12}}>{x.l}</span></div>
          ))}
        </Card>
        {sel&&selEv&&(
          <Card>
            <div style={{fontWeight:600,fontSize:13,marginBottom:10}}>{fmtDate(ds(sel))}</div>
            {selEv.tasks.length===0&&selEv.vacs.length===0&&<div style={{fontSize:12,color:'var(--text2)'}}>Nothing scheduled</div>}
            {selEv.tasks.map(t=><div key={t.id} style={{padding:'8px 0',borderBottom:'1px solid var(--border)'}}><div style={{fontSize:12,fontWeight:500}}>{t.title}</div>{t.due_time&&<div style={{fontSize:11,color:'var(--text3)',marginTop:2}}><i className="ti ti-clock" style={{fontSize:11}}/> {t.due_time}</div>}<div style={{marginTop:4}}><PriorityBadge p={t.priority}/></div></div>)}
            {selEv.vacs.map(v=>{const e=employees.find(x=>x.id===v.emp_id);return<div key={v.id} style={{padding:'8px 0',borderBottom:'1px solid var(--border)'}}><div style={{fontSize:12,fontWeight:500}}>{e?`${e.first} ${e.last}`:'Employee'} — {v.type}</div><div style={{fontSize:11,color:'var(--text3)',marginTop:2}}>{fmtDate(v.start_date)} → {fmtDate(v.end_date)}</div></div>})}
          </Card>
        )}
      </div>
    </div>
  )
}

// ── VACATION ──────────────────────────────────────────────────────────────────
function Vacation({employees,vacations,setVacations,leaveBalances,setLeaveBalances,user}){
  const uName={enes:'Enes Haziri',emanuel:'Emanuel Dushaj'}[user]||user
  const {form,setField,setVal,reset}=useForm({emp_id:'',type:'Annual leave',start_date:'',end_date:'',note:'',filter:'all',showForm:false})
  const filtered=vacations.filter(v=>form.filter==='all'||v.status===form.filter).sort((a,b)=>b.start_date.localeCompare(a.start_date))
  const onVac=vacations.filter(v=>{const n=todayStr();return v.status==='Approved'&&v.start_date<=n&&v.end_date>=n})

  const add=()=>{
    if(!form.emp_id||!form.start_date||!form.end_date) return
    const days=Math.ceil((new Date(form.end_date)-new Date(form.start_date))/(1000*60*60*24))+1
    setVacations(p=>[...p,{...form,id:nextId(p),emp_id:parseInt(form.emp_id),days,status:'Approved',created_by:uName,created_at:todayStr()}])
    if(form.type==='Annual leave'){
      setLeaveBalances(p=>p.map(b=>b.emp_id===parseInt(form.emp_id)&&b.year===new Date().getFullYear()?{...b,annual_used:b.annual_used+days}:b))
    }
    reset();setVal('showForm',false)
  }

  const getBalance=empId=>{
    const b=leaveBalances.find(x=>x.emp_id===empId&&x.year===new Date().getFullYear())
    return b||{annual_entitlement:LEAVE_ANNUAL_ENTITLEMENT,annual_used:0,sick_used:0}
  }

  return(
    <div>
      {onVac.length>0&&<div style={{background:BG.purple,border:`1px solid rgba(83,74,183,0.2)`,borderRadius:'var(--r-md)',padding:'12px 16px',display:'flex',gap:10,alignItems:'center',marginBottom:14}}><i className="ti ti-beach" style={{color:C.purple,fontSize:18}}/><div style={{fontSize:13}}><strong>{onVac.map(v=>{const e=employees.find(x=>x.id===v.emp_id);return e?e.first:''}).join(', ')}</strong> currently on vacation</div></div>}

      <SL>Leave balances — {new Date().getFullYear()}</SL>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(200px,1fr))',gap:10,marginBottom:16}}>
        {employees.filter(e=>e.status==='Active'||e.status==='On probation').map(e=>{
          const b=getBalance(e.id)
          const remaining=b.annual_entitlement-b.annual_used
          return(
            <Card key={e.id}>
              <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:10}}><Avatar e={e} size={28}/><div style={{fontSize:12,fontWeight:600}}>{e.first} {e.last}</div></div>
              <div style={{display:'flex',justifyContent:'space-between',fontSize:12,marginBottom:4}}><span style={{color:'var(--text2)'}}>Annual leave</span><span style={{fontWeight:600,color:remaining<=5?C.red:remaining<=10?C.amber:C.green}}>{remaining} days left</span></div>
              <div style={{height:4,background:'var(--bg)',borderRadius:2,overflow:'hidden',marginBottom:4}}><div style={{height:'100%',background:remaining<=5?C.red:remaining<=10?C.amber:C.green,width:`${(remaining/b.annual_entitlement)*100}%`,borderRadius:2}}/></div>
              <div style={{fontSize:10,color:'var(--text3)'}}>{b.annual_used} used / {b.annual_entitlement} total · {b.sick_used} sick days</div>
            </Card>
          )
        })}
      </div>

      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:14,flexWrap:'wrap',gap:10}}>
        <div style={{display:'flex',gap:8}}>
          {['all','Approved','Pending','Rejected'].map(f=>(
            <button key={f} onClick={()=>setVal('filter',f)} style={{background:form.filter===f?'var(--navy)':'var(--surface)',color:form.filter===f?'#fff':'var(--text)',borderColor:form.filter===f?'var(--navy)':'var(--border2)',fontSize:12,textTransform:f==='all'?'none':'capitalize'}}>{f==='all'?'All':f}</button>
          ))}
        </div>
        <button className="primary" onClick={()=>setVal('showForm',!form.showForm)}><i className={`ti ti-${form.showForm?'x':'plus'}`}/>{form.showForm?'Cancel':'Add vacation'}</button>
      </div>

      {form.showForm&&(
        <Card style={{marginBottom:14}}>
          <div style={{fontWeight:600,fontSize:13,marginBottom:12}}>Add vacation / leave</div>
          <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:10,marginBottom:10}}>
            <div><Lbl required>Employee</Lbl><select value={form.emp_id} onChange={setField('emp_id')}><option value="">Select employee</option>{employees.map(e=><option key={e.id} value={e.id}>{e.first} {e.last}</option>)}</select></div>
            <div><Lbl>Leave type</Lbl><select value={form.type} onChange={setField('type')}>{VACATION_TYPES.map(t=><option key={t}>{t}</option>)}</select></div>
            <div><Lbl required>Start date</Lbl><input type="date" value={form.start_date} onChange={setField('start_date')}/></div>
            <div><Lbl required>End date</Lbl><input type="date" value={form.end_date} onChange={setField('end_date')}/></div>
            <div style={{gridColumn:'1/-1'}}><Lbl>Note</Lbl><input placeholder="Reason or note..." value={form.note} onChange={setField('note')}/></div>
          </div>
          <button className="primary" onClick={add}><i className="ti ti-check"/>Save</button>
        </Card>
      )}

      <Card p="0" style={{overflow:'hidden',overflowX:'auto'}}>
        <div style={{display:'grid',gridTemplateColumns:'1.5fr 1fr 1.5fr 0.5fr 0.8fr auto',padding:'10px 16px',background:'var(--bg)',borderBottom:'1px solid var(--border)',fontSize:11,fontWeight:700,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'.05em'}}>
          <span>Employee</span><span>Type</span><span>Dates</span><span>Days</span><span>Status</span><span></span>
        </div>
        {filtered.length===0&&<div style={{padding:'3rem',textAlign:'center',fontSize:13,color:'var(--text2)'}}>No vacation records</div>}
        {filtered.map((v,i)=>{const emp=employees.find(e=>e.id===v.emp_id);return(
          <div key={v.id} style={{display:'grid',gridTemplateColumns:'1.5fr 1fr 1.5fr 0.5fr 0.8fr auto',padding:'12px 16px',borderBottom:i<filtered.length-1?'1px solid var(--border)':'none',alignItems:'center',gap:8}}>
            <div style={{display:'flex',alignItems:'center',gap:8}}>{emp&&<Avatar e={emp} size={24}/>}<span style={{fontSize:13,fontWeight:500}}>{emp?`${emp.first} ${emp.last}`:'Unknown'}</span></div>
            <span style={{fontSize:12,color:'var(--text2)'}}>{v.type}</span>
            <span style={{fontSize:12}}>{fmtDate(v.start_date)} → {fmtDate(v.end_date)}</span>
            <span style={{fontSize:12,fontWeight:600}}>{v.days}d</span>
            <Badge color={{Approved:'green',Rejected:'red',Pending:'amber'}[v.status]||'blue'}>{v.status}</Badge>
            <button className="ghost" onClick={()=>setVacations(p=>p.filter(x=>x.id!==v.id))} style={{fontSize:11,color:'var(--text3)',padding:'4px 8px'}}><i className="ti ti-trash"/></button>
          </div>
        )})}
      </Card>
    </div>
  )
}

// ── DOCUMENTS ─────────────────────────────────────────────────────────────────
function Documents({employees,setEmployees}){
  const [empId,setEmpId]=useState('')
  const emp=employees.find(e=>e.id===parseInt(empId))
  const toggle=k=>setEmployees(p=>p.map(e=>e.id===emp.id?{...e,docs:{...e.docs,[k]:!e.docs[k]}}:e))
  const requiredMissing=employees.filter(e=>DOC_TYPES.filter(d=>d.required).some(d=>!e.docs[d.key]))
  return(
    <div>
      {requiredMissing.length>0&&<div style={{background:BG.amber,border:`1px solid rgba(133,79,11,0.2)`,borderRadius:'var(--r-md)',padding:'12px 16px',display:'flex',gap:10,alignItems:'center',marginBottom:16}}>
        <i className="ti ti-alert-circle" style={{color:C.amber,fontSize:18}}/><div style={{fontSize:13}}><strong>{requiredMissing.length} employee{requiredMissing.length>1?'s':''}</strong> missing required documents: {requiredMissing.map(e=>e.first).join(', ')}</div>
      </div>}
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fill,minmax(190px,1fr))',gap:10,marginBottom:14}}>
        {employees.map(e=>{const ok=DOC_TYPES.filter(d=>e.docs[d.key]).length;const req=DOC_TYPES.filter(d=>d.required);const reqOk=req.filter(d=>e.docs[d.key]).length;const pct=Math.round((ok/DOC_TYPES.length)*100);return(
          <Card key={e.id} style={{cursor:'pointer',border:`1px solid ${empId==e.id?'var(--blue)':'var(--border)'}`}} onClick={()=>setEmpId(String(e.id))}>
            <div style={{display:'flex',alignItems:'center',gap:8,marginBottom:10}}><Avatar e={e} size={26}/><div style={{fontSize:12,fontWeight:500}}>{e.first} {e.last}</div></div>
            <div style={{height:4,background:'var(--bg)',borderRadius:2,overflow:'hidden',marginBottom:6}}><div style={{height:'100%',background:pct===100?C.green:reqOk<req.length?C.red:C.blue,width:`${pct}%`,borderRadius:2}}/></div>
            <div style={{fontSize:11,color:'var(--text2)'}}>{ok}/{DOC_TYPES.length} docs · {pct}%</div>
            {reqOk<req.length&&<div style={{fontSize:10,color:C.red,marginTop:3}}>{req.length-reqOk} required missing</div>}
          </Card>
        )})}
      </div>
      {emp&&(
        <Card p="0" style={{overflow:'hidden',maxWidth:640}}>
          <div style={{padding:'12px 16px',background:'var(--bg)',borderBottom:'1px solid var(--border)',display:'flex',alignItems:'center',justifyContent:'space-between'}}>
            <div style={{display:'flex',alignItems:'center',gap:10}}><Avatar e={emp} size={24}/><div style={{fontWeight:600,fontSize:13}}>{emp.first} {emp.last}</div></div>
            <Badge color={DOC_TYPES.filter(d=>emp.docs[d.key]).length===DOC_TYPES.length?'green':'amber'}>{DOC_TYPES.filter(d=>emp.docs[d.key]).length}/{DOC_TYPES.length} received</Badge>
          </div>
          {DOC_TYPES.map((d,i)=>(
            <div key={d.key} style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'12px 16px',borderBottom:i<DOC_TYPES.length-1?'1px solid var(--border)':'none'}}>
              <div style={{display:'flex',alignItems:'center',gap:8}}>
                <i className={`ti ${emp.docs[d.key]?'ti-circle-check':'ti-circle-x'}`} style={{color:emp.docs[d.key]?C.green:d.required?C.red:'var(--text3)',fontSize:17}}/>
                <div><div style={{fontSize:12}}>{d.label}</div>{d.required&&!emp.docs[d.key]&&<div style={{fontSize:10,color:C.red}}>Required document</div>}</div>
              </div>
              <div style={{display:'flex',gap:8,alignItems:'center'}}>
                <Badge color={emp.docs[d.key]?'green':d.required?'red':'blue'}>{emp.docs[d.key]?'Received':'Missing'}</Badge>
                <button onClick={()=>toggle(d.key)} style={{fontSize:11}}>{emp.docs[d.key]?'Undo':'Mark received'}</button>
              </div>
            </div>
          ))}
        </Card>
      )}
    </div>
  )
}

// ── PAYROLL OVERVIEW ──────────────────────────────────────────────────────────
function Payroll({employees}){
  const active=employees.filter(e=>e.status==='Active'||e.status==='On probation')
  return(
    <div>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:14}}>
        <div style={{fontSize:13,color:'var(--text2)'}}>Base paid 1st of month · Commissions paid 5th</div>
        <Badge color="navy"><i className="ti ti-calendar"/>{new Date().toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</Badge>
      </div>
      <Card p="0" style={{overflow:'hidden',marginBottom:14}}>
        <div style={{display:'grid',gridTemplateColumns:'2fr 1.2fr 1fr 1.8fr 0.8fr',padding:'10px 16px',background:'var(--bg)',borderBottom:'1px solid var(--border)',fontSize:11,fontWeight:700,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'.05em'}}>
          <span>Employee</span><span>Method</span><span>Salary</span><span>Bank account</span><span>Verified</span>
        </div>
        {active.map((e,i)=>(
          <div key={e.id} style={{display:'grid',gridTemplateColumns:'2fr 1.2fr 1fr 1.8fr 0.8fr',padding:'12px 16px',borderBottom:i<active.length-1?'1px solid var(--border)':'none',alignItems:'center'}}>
            <div style={{display:'flex',alignItems:'center',gap:10}}><Avatar e={e} size={28}/><div><div style={{fontSize:12,fontWeight:500}}>{e.first} {e.last}</div><div style={{fontSize:10,color:'var(--text3)'}}>{e.employee_id}</div></div></div>
            <div style={{fontSize:12}}>{e.payment_method}</div>
            <div style={{fontSize:12,fontWeight:600}}>{e.salary.split('/')[0]}</div>
            <div style={{fontSize:12}}>{maskBank(e.bank_account||'')}</div>
            <Badge color={e.docs.bank_details_confirmed?'green':'amber'}>{e.docs.bank_details_confirmed?'Yes':'No'}</Badge>
          </div>
        ))}
        {active.length===0&&<div style={{padding:'2rem',textAlign:'center',fontSize:13,color:'var(--text2)'}}>No active employees</div>}
      </Card>
      <div style={{background:BG.blue,border:`1px solid rgba(24,95,165,0.2)`,borderRadius:'var(--r-md)',padding:'12px 16px',fontSize:12,color:C.blue,display:'flex',gap:8}}><i className="ti ti-lock" style={{flexShrink:0,marginTop:1}}/>Bank account numbers are masked. Click Reveal to view. Handled confidentially per data protection policy.</div>
    </div>
  )
}

// ── INTERVIEWS ────────────────────────────────────────────────────────────────
function Interviews({interviews,setInterviews,user}){
  const uName={enes:'Enes Haziri',emanuel:'Emanuel Dushaj'}[user]||user
  const [view,setView]=useState('list')
  const [viewing,setViewing]=useState(null)
  const initForm={candidate_name:'',candidate_email:'',candidate_phone:'',position:'Life Insurance Appointment Setter',interview_date:todayStr()}
  const {form,setField,reset}=useForm(initForm)
  const [scores,setScores]=useState(Object.fromEntries(INTERVIEW_CRITERIA.map(c=>[c.key,0])))
  const [notes,setNotes]=useState(Object.fromEntries(INTERVIEW_CRITERIA.map(c=>[c.key.replace('_score','_notes'),''])))
  const [overall,setOverall]=useState('')
  const total=INTERVIEW_CRITERIA.reduce((s,c)=>s+parseInt(scores[c.key]||0),0)
  const verdict=getVerdict(total)

  const save=()=>{
    if(!form.candidate_name.trim()) return
    const iv={...form,...scores,...notes,id:nextId(interviews),total_score:total,verdict:verdict.label,hired:false,conducted_by:uName,overall_notes:overall,created_at:todayStr()}
    setInterviews(p=>[...p,iv]);setViewing(iv);setView('result');reset()
    setScores(Object.fromEntries(INTERVIEW_CRITERIA.map(c=>[c.key,0])));setNotes(Object.fromEntries(INTERVIEW_CRITERIA.map(c=>[c.key.replace('_score','_notes'),''])));setOverall('')
  }

  const del=id=>{setInterviews(p=>p.filter(i=>i.id!==id));setView('list');setViewing(null)}

  if(view==='result'&&viewing){
    const v=getVerdict(viewing.total_score)
    return(
      <div style={{maxWidth:700}}>
        <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:20}}><button className="ghost" onClick={()=>{setView('list');setViewing(null)}}><i className="ti ti-arrow-left"/>Back</button></div>
        <Card style={{marginBottom:14}}>
          <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:12,flexWrap:'wrap'}}>
            <div><div style={{fontSize:20,fontWeight:700}}>{viewing.candidate_name}</div><div style={{fontSize:12,color:'var(--text2)',marginTop:3}}>{viewing.position} · {fmtDate(viewing.interview_date)} · By {viewing.conducted_by}</div></div>
            <div style={{textAlign:'center'}}><div style={{fontSize:48,fontWeight:700,color:C[v.color],lineHeight:1}}>{viewing.total_score}</div><div style={{fontSize:11,color:'var(--text2)'}}>out of 100</div></div>
          </div>
        </Card>
        <Card style={{marginBottom:14,background:BG[v.color],border:`1px solid ${C[v.color]}30`}}>
          <div style={{display:'flex',alignItems:'center',gap:12}}>
            <div style={{width:44,height:44,borderRadius:'50%',background:C[v.color],display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}><i className={`ti ${v.icon}`} style={{fontSize:22,color:'#fff'}}/></div>
            <div><div style={{fontSize:16,fontWeight:700,color:C[v.color]}}>{v.label}</div><div style={{fontSize:12,color:C[v.color],opacity:.85,marginTop:2}}>{v.desc}</div></div>
          </div>
        </Card>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:10,marginBottom:14}}>
          {INTERVIEW_CRITERIA.map(c=>{const score=parseInt(viewing[c.key]||0);const pct=Math.round((score/c.max)*100);const color=pct>=80?'green':pct>=60?'blue':pct>=40?'amber':'red';return(
            <Card key={c.key}><div style={{display:'flex',justifyContent:'space-between',marginBottom:6}}><div style={{fontSize:12,fontWeight:600}}>{c.label}</div><div style={{fontSize:16,fontWeight:700,color:C[color]}}>{score}<span style={{fontSize:11,color:'var(--text3)',fontWeight:400}}>/{c.max}</span></div></div><div style={{height:6,background:'var(--bg)',borderRadius:3,overflow:'hidden',marginBottom:4}}><div style={{height:'100%',background:C[color],width:`${pct}%`,borderRadius:3}}/></div>{viewing[c.key.replace('_score','_notes')]&&<div style={{fontSize:11,color:'var(--text2)',lineHeight:1.4}}>{viewing[c.key.replace('_score','_notes')]}</div>}</Card>
          )})}
        </div>
        {viewing.overall_notes&&<Card style={{marginBottom:14}}><div style={{fontSize:11,fontWeight:700,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'.06em',marginBottom:6}}>Overall notes</div><div style={{fontSize:13,color:'var(--text2)',lineHeight:1.5}}>{viewing.overall_notes}</div></Card>}
        <div style={{display:'flex',gap:10}}><button onClick={()=>{setView('list');setViewing(null)}}>Back to list</button><button className="danger" onClick={()=>del(viewing.id)}><i className="ti ti-trash"/>Delete</button></div>
      </div>
    )
  }

  if(view==='new') return(
    <div style={{maxWidth:700}}>
      <div style={{display:'flex',alignItems:'center',gap:10,marginBottom:20}}><button className="ghost" onClick={()=>setView('list')}><i className="ti ti-arrow-left"/>Cancel</button><div style={{fontSize:16,fontWeight:600}}>New interview — scoring form</div></div>
      <Card style={{marginBottom:14}}>
        <div style={{fontWeight:600,fontSize:14,marginBottom:14,display:'flex',alignItems:'center',gap:8}}><i className="ti ti-user" style={{color:C.blue}}/>Candidate information</div>
        <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(280px,1fr))',gap:12}}>
          <div><Lbl required>Full name</Lbl><input placeholder="Candidate full name" value={form.candidate_name} onChange={setField('candidate_name')}/></div>
          <div><Lbl>Position</Lbl><select value={form.position} onChange={setField('position')}>{POSITIONS.map(p=><option key={p}>{p}</option>)}</select></div>
          <div><Lbl>Email</Lbl><input type="email" placeholder="candidate@email.com" value={form.candidate_email} onChange={setField('candidate_email')}/></div>
          <div><Lbl>Phone</Lbl><input placeholder="+383 44 000 000" value={form.candidate_phone} onChange={setField('candidate_phone')}/></div>
          <div><Lbl>Interview date</Lbl><input type="date" value={form.interview_date} onChange={setField('interview_date')}/></div>
        </div>
      </Card>
      <>
      {INTERVIEW_CRITERIA.map(c=>{const score=parseInt(scores[c.key]||0);const pct=Math.round((score/c.max)*100);const color=pct>=80?'green':pct>=60?'blue':pct>=40?'amber':'red';const noteKey=c.key.replace('_score','_notes');return(
        <Card key={c.key} style={{marginBottom:14}}>
          <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',marginBottom:4}}><div><div style={{fontWeight:600,fontSize:14}}>{c.label}</div><div style={{fontSize:11,color:'var(--text3)'}}>{c.description}</div></div><div style={{fontSize:20,fontWeight:700,color:C[color]}}>{score}<span style={{fontSize:12,color:'var(--text3)',fontWeight:400}}>/{c.max}</span></div></div>
          <div style={{display:'flex',flexDirection:'column',gap:6,marginBottom:12}}>
            {c.levels.map(l=>(
              <div key={l.score} onClick={()=>setScores(p=>({...p,[c.key]:l.score}))} style={{display:'flex',alignItems:'center',gap:10,padding:'8px 12px',borderRadius:'var(--r)',border:`1px solid ${score===l.score?C[color]:BG.blue}`,background:score===l.score?BG[color]:'transparent',cursor:'pointer',transition:'all .15s'}}>
                <div style={{width:20,height:20,borderRadius:'50%',border:`2px solid ${score===l.score?C[color]:'var(--border2)'}`,background:score===l.score?C[color]:'transparent',display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>{score===l.score&&<i className="ti ti-check" style={{fontSize:11,color:'#fff'}}/>}</div>
                <span style={{fontSize:12,fontWeight:score===l.score?600:400,flex:1,color:score===l.score?C[color]:'var(--text)'}}>{l.label}</span>
                <span style={{fontSize:11,fontWeight:600,color:score===l.score?C[color]:'var(--text3)'}}>{l.score} pts</span>
              </div>
            ))}
          </div>
          <div><Lbl>Notes</Lbl><input placeholder={`Notes on ${c.label.toLowerCase()}...`} value={notes[noteKey]} onChange={e=>setNotes(p=>({...p,[noteKey]:e.target.value}))}/></div>
        </Card>
      )})}
      <Card style={{marginBottom:14,background:BG[verdict.color],border:`1px solid ${C[verdict.color]}30`}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between'}}>
          <div style={{display:'flex',alignItems:'center',gap:12}}><div style={{width:44,height:44,borderRadius:'50%',background:C[verdict.color],display:'flex',alignItems:'center',justifyContent:'center'}}><i className={`ti ${verdict.icon}`} style={{fontSize:22,color:'#fff'}}/></div><div><div style={{fontSize:16,fontWeight:700,color:C[verdict.color]}}>{verdict.label}</div><div style={{fontSize:12,color:C[verdict.color],opacity:.85}}>{verdict.desc}</div></div></div>
          <div style={{textAlign:'center'}}><div style={{fontSize:36,fontWeight:700,color:C[verdict.color],lineHeight:1}}>{total}</div><div style={{fontSize:11,color:'var(--text2)'}}>/ 100</div></div>
        </div>
      </Card>
      <Card style={{marginBottom:20}}><Lbl>Overall notes</Lbl><textarea placeholder="General impressions..." value={overall} onChange={e=>setOverall(e.target.value)} rows={3} style={{resize:'vertical'}}/></Card>
      <div style={{display:'flex',gap:10}}><button className="primary" onClick={save} style={{padding:'10px 24px',fontSize:14}}><i className="ti ti-device-floppy"/>Save interview</button><button onClick={()=>setView('list')}>Cancel</button></div>
      </>
    </div>
  )

  return(
    <div>
      <div style={{display:'grid',gridTemplateColumns:'repeat(auto-fit,minmax(130px,1fr))',gap:10,marginBottom:16}}>
        {[{l:'Total',v:interviews.length,c:'var(--blue)'},{l:'Strong (80+)',v:interviews.filter(i=>i.total_score>=80).length,c:C.green},{l:'Consider (60-79)',v:interviews.filter(i=>i.total_score>=60&&i.total_score<80).length,c:C.blue},{l:'Rejected (<60)',v:interviews.filter(i=>i.total_score<60).length,c:C.red}].map(s=>(
          <Card key={s.l} style={{display:'flex',alignItems:'flex-start',gap:10}}><div><div style={{fontSize:20,fontWeight:700,color:s.c,lineHeight:1.1}}>{s.v}</div><div style={{fontSize:11,color:'var(--text2)',marginTop:3}}>{s.l}</div></div></Card>
        ))}
      </div>
      <div style={{display:'flex',justifyContent:'flex-end',marginBottom:14}}><button className="primary" onClick={()=>setView('new')}><i className="ti ti-plus"/>New interview</button></div>
      {interviews.length===0?<EmptyState icon="ti-user-search" title="No interviews yet" description="Score your first candidate to start building the hiring pipeline." action="New interview" onAction={()=>setView('new')}/>:(
        <Card p="0" style={{overflow:'hidden',overflowX:'auto'}}>
          <div style={{display:'grid',gridTemplateColumns:'2fr 1.5fr 1fr 1fr auto',padding:'10px 16px',background:'var(--bg)',borderBottom:'1px solid var(--border)',fontSize:11,fontWeight:700,color:'var(--text3)',textTransform:'uppercase',letterSpacing:'.05em'}}>
            <span>Candidate</span><span>Position</span><span>Date</span><span>Score</span><span></span>
          </div>
          {[...interviews].sort((a,b)=>b.id-a.id).map((iv,i)=>{const v=getVerdict(iv.total_score);return(
            <div key={iv.id} style={{display:'grid',gridTemplateColumns:'2fr 1.5fr 1fr 1fr auto',padding:'12px 16px',borderBottom:i<interviews.length-1?'1px solid var(--border)':'none',alignItems:'center'}}>
              <div><div style={{fontSize:13,fontWeight:500}}>{iv.candidate_name}</div><div style={{fontSize:11,color:'var(--text3)'}}>{iv.conducted_by}</div></div>
              <div style={{fontSize:12,color:'var(--text2)'}}>{iv.position}</div>
              <div style={{fontSize:12,color:'var(--text2)'}}>{fmtDate(iv.interview_date)}</div>
              <div style={{display:'flex',alignItems:'center',gap:8}}><div style={{fontSize:16,fontWeight:700,color:C[v.color]}}>{iv.total_score}</div><Badge color={v.color}>{v.label}</Badge></div>
              <div style={{display:'flex',gap:4}}>
                <button className="ghost" onClick={()=>{setViewing(iv);setView('result')}} style={{fontSize:11}}>View <i className="ti ti-arrow-right"/></button>
                <button className="ghost" onClick={()=>del(iv.id)} style={{fontSize:11,color:'var(--text3)',padding:'4px 8px'}}><i className="ti ti-trash"/></button>
              </div>
            </div>
          )})}
        </Card>
      )}
    </div>
  )
}


// ── GLOBAL SEARCH ─────────────────────────────────────────────────────────────
function GlobalSearch({ employees, setPage, setSelectedEmp }) {
  const [q, setQ] = useState('')
  const term = q.trim().toLowerCase()
  const results = term
    ? employees.filter(e => `${e.first} ${e.last} ${e.employee_id} ${e.email || ''} ${e.phone || ''} ${e.job_title || ''}`.toLowerCase().includes(term)).slice(0, 6)
    : []

  return (
    <div style={{position:'relative',width:260,maxWidth:'100%'}}>
      <i className="ti ti-search" style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',color:'var(--text3)',fontSize:14,pointerEvents:'none'}}/>
      <input
        placeholder="Search employees..."
        value={q}
        onChange={e=>setQ(e.target.value)}
        style={{paddingLeft:32,fontSize:12,height:36}}
      />
      {results.length > 0 && (
        <Card p="0" style={{position:'absolute',right:0,top:42,width:'100%',zIndex:50,overflow:'hidden',boxShadow:'0 12px 30px rgba(0,0,0,.18)'}}>
          {results.map((e,i)=>(
            <button
              key={e.id}
              onClick={()=>{setSelectedEmp(e);setPage('profile');setQ('')}}
              style={{width:'100%',display:'flex',alignItems:'center',gap:8,padding:'8px 10px',background:'var(--surface)',border:'none',borderBottom:i<results.length-1?'1px solid var(--border)':'none',boxShadow:'none',borderRadius:0,textAlign:'left',cursor:'pointer'}}
            >
              <Avatar e={e} size={26}/>
              <span style={{fontSize:12,fontWeight:600,color:'var(--navy)',overflow:'hidden',textOverflow:'ellipsis',whiteSpace:'nowrap'}}>{e.first} {e.last}</span>
            </button>
          ))}
        </Card>
      )}
    </div>
  )
}

// ── ROOT ──────────────────────────────────────────────────────────────────────
export default function App(){
  const [session,setSession]=useState(()=>{
    const u=sessionStorage.getItem('crm_user')
    const exp=sessionStorage.getItem('crm_expiry')
    const role=sessionStorage.getItem('crm_role')
    const wid=sessionStorage.getItem('crm_worker_id')
    if(u&&exp&&Date.now()<parseInt(exp)) return {username:u,role:role||'admin',worker_id:wid?parseInt(wid):null}
    sessionStorage.removeItem('crm_user');sessionStorage.removeItem('crm_expiry')
    sessionStorage.removeItem('crm_role');sessionStorage.removeItem('crm_worker_id')
    return null
  })
  const [page,setPage]=useState('dashboard')
  const [employees,setEmployees]=useLS('crm_emp_v5',INITIAL_EMPLOYEES)
  const [logs,setLogs]=useLS('crm_logs_v5',INITIAL_LOGS)
  const [tasks,setTasks]=useLS('crm_tasks_v5',INITIAL_TASKS)
  const [vacations,setVacations]=useLS('crm_vac_v5',INITIAL_VACATIONS)
  const [interviews,setInterviews]=useLS('crm_int_v5',INITIAL_INTERVIEWS)
  const [expenses,setExpenses]=useLS('crm_exp_v5',INITIAL_EXPENSES)
  const [equipment,setEquipment]=useLS('crm_equip_v5',INITIAL_EQUIPMENT)
  const [warnings,setWarnings]=useLS('crm_warn_v5',INITIAL_WARNINGS)
  const [performance,setPerformance]=useLS('crm_perf_v5',INITIAL_PERFORMANCE)
  const [candidates,setCandidates]=useLS('crm_cand_v5',INITIAL_CANDIDATES)
  const [payrollRuns,setPayrollRuns]=useShared('crm_payroll',[])
  const [leaveBalances,setLeaveBalances]=useLS('crm_leave_v5',INITIAL_LEAVE_BALANCES)
  const [workerAccounts,setWorkerAccounts]=useLS('crm_waccounts_v5',INITIAL_WORKER_ACCOUNTS)
  const [companyDocs,setCompanyDocs]=useLS('crm_cdocs_v5',INITIAL_COMPANY_DOCS)
  const [workerLeaveRequests,setWorkerLeaveRequests]=useShared('crm_leave_requests',[])
  const [auditLogs,setAuditLogs]=useLS('crm_audit_v5',[])
  const [profileRequests,setProfileRequests]=useLS('crm_profile_req_v5',[])
  const [contracts,setContracts]=useLS('crm_contracts_v5',INITIAL_CONTRACTS)
  const [appointments,setAppointments]=useShared('crm_appointments',[])
  const [availability,setAvailability]=useLS('crm_availability_v5',INITIAL_AVAILABILITY)
  const [meiLeads,setMeiLeads]=useState([])  // read-only mirror of MEI Leads `leads` table for queue + ROI
  const [meiAppointments,setMeiAppointments]=useState([])  // appointments booked by workers in MEI Leads (`appointments` table)
  const [workerStatuses,setWorkerStatuses]=useShared('crm_worker_status',[])
  const [statusHistory,setStatusHistory]=useShared('crm_status_history',[])
  const [selectedEmp,setSelectedEmp]=useState(null)
  const [mobileNav,setMobileNav]=useState(false)

  // One-time migration: rebrand legacy DFS-xxx employee IDs to MFS-xxx (MEI Financial Services)
  useEffect(()=>{
    if (employees.some(e => typeof e.employee_id === 'string' && e.employee_id.startsWith('DFS-'))) {
      setEmployees(p => p.map(e => (typeof e.employee_id === 'string' && e.employee_id.startsWith('DFS-'))
        ? { ...e, employee_id: e.employee_id.replace(/^DFS-/, 'MFS-') } : e))
    }
  }, [])

  // Load MEI Leads (read-only) for the Lead Queue + ROI dashboard, with realtime sync
  useEffect(()=>{
    let active = true
    const loadLeads = async () => {
      try {
        const rows = await db.getAll('leads', { order:'created_at', asc:false })
        if (active && Array.isArray(rows)) setMeiLeads(rows)
      } catch(e){ /* table may not exist yet */ }
    }
    const loadMeiAppts = async () => {
      try {
        const rows = await db.getAll('appointments', { order:'created_at', asc:false })
        if (active && Array.isArray(rows)) setMeiAppointments(rows)
      } catch(e){ /* table may not exist yet */ }
    }
    loadLeads(); loadMeiAppts()
    let channel
    try {
      channel = supabase.channel('crm_leads_sync')
        .on('postgres_changes', { event:'*', schema:'public', table:'leads' }, loadLeads)
        .on('postgres_changes', { event:'*', schema:'public', table:'appointments' }, loadMeiAppts)
        .subscribe()
    } catch(e){}
    const iv = setInterval(()=>{ loadLeads(); loadMeiAppts() }, 60000) // safety refresh every minute
    return ()=>{ active=false; clearInterval(iv); if(channel) supabase.removeChannel(channel) }
  }, [])

  const login=({type,username,role,account})=>{
    setSession({username,role,worker_id:account?.id||null})
    // Log after state set — use a ref-less approach
    const log = { id: Date.now(), action: 'login', user_name: username, user_role: role, entity_type: '', entity_id: '', description: `${username} signed in as ${role}`, created_at: new Date().toISOString() }
    setAuditLogs(p => [log, ...p].slice(0, 500))
  }
  const logout=()=>{
    if(session) onAudit('logout', `${session.username} signed out`, '', '')
    sessionStorage.removeItem('crm_user');sessionStorage.removeItem('crm_expiry')
    sessionStorage.removeItem('crm_role');sessionStorage.removeItem('crm_worker_id')
    setSession(null)
  }

  // Central audit logger
  const onAudit = (action, description, entity_type='', entity_id='') => {
    const log = { id: Date.now() + Math.random(), action, user_name: session?.username || 'system', user_role: session?.role || 'system', entity_type, entity_id: String(entity_id), description, created_at: new Date().toISOString() }
    setAuditLogs(p => [log, ...p].slice(0, 500)) // keep last 500
  }

  // Not logged in
  if(!session) return <Login onLogin={login} workerAccounts={workerAccounts}/>

  // Merge CRM appointments with worker-booked appointments from MEI Leads (normalize field names).
  // Available to both the worker portal and the admin CRM below.
  const normalizedMeiAppts = meiAppointments.map(a => ({
    ...a,
    id: 'mei-' + a.id,                       // prefix to avoid id clashes with crm_appointments
    appointment_date: a.appointment_date || a.date,
    start_time: a.start_time || a.time,
    appointment_type: a.appointment_type || a.type,
    booked_by: a.booked_by || a.set_by,
    booked_by_user: a.booked_by_user || a.set_by_username || a.set_by_id,
    source: a.source || 'MEI Leads',
    status: a.status || 'Scheduled',
    _origin: 'mei-leads',
    _meiId: a.id,                            // real id in the `appointments` table
  }))

  // Worker portal
  if(session.role==='worker'||session.role==='manager'){
    const account=workerAccounts.find(a=>a.id===session.worker_id)||workerAccounts.find(a=>a.username===session.username)
    if(!account){logout();return null}
    const employee=employees.find(e=>e.id===account.emp_id)||null

    // Force password change on first login
    if(account.must_change_password){
      return <ForcePasswordChange account={account} onChanged={(newPw)=>{
        setWorkerAccounts(p=>p.map(a=>a.id===account.id?{...a,password:newPw,must_change_password:false}:a))
        // Persist the new password to the shared lead_workers table so MEI Leads login stays in sync
        if(account.username){
          db.upsert('lead_workers',{ username:account.username, password:newPw, name:account.name||account.username, role:'worker', status:'active' },'username')
        }
        // Update session with fresh account data
        const updated={...account,password:newPw,must_change_password:false}
      }}/>
    }

    return <WorkerPortal
      account={account}
      employee={employee}
      leaveRequests={workerLeaveRequests}
      setLeaveRequests={setWorkerLeaveRequests}
      companyDocs={companyDocs}
      onLogout={logout}
      workerAccounts={workerAccounts}
      setWorkerAccounts={setWorkerAccounts}
      equipment={equipment}
      setEquipment={setEquipment}
      profileRequests={profileRequests}
      setProfileRequests={setProfileRequests}
      onOpenMEILeads={() => openMEILeads(account.username, 'worker', account.name || `${account.first||''} ${account.last||''}`.trim() || account.username, [])}
      workerStatuses={workerStatuses}
      setWorkerStatuses={setWorkerStatuses}
      statusHistory={statusHistory}
      setStatusHistory={setStatusHistory}
      tasks={tasks}
      setTasks={setTasks}
      payrollRuns={payrollRuns}
      appointments={appointments}
      setAppointments={setAppointments}
      meiAppointments={normalizedMeiAppts}
      availability={availability}
      onAudit={(action, desc, et, eid) => {
        const log = { id: Date.now(), action, user_name: account.username, user_role: account.role, entity_type: et||'', entity_id: String(eid||''), description: desc, created_at: new Date().toISOString() }
        setAuditLogs(p => [log, ...p].slice(0, 500))
      }}
    />
  }

  // Admin CRM
  const user = session.username
  const goPage=p=>{if(p==='profile'&&!selectedEmp){setPage('employees');return};setPage(p);setMobileNav(false)}
  const currentEmp=selectedEmp?employees.find(e=>e.id===selectedEmp.id)||selectedEmp:null

  // ── Employee termination (Kosovo Labour Law) — admin only ──
  const terminateEmployee = (empId, termination) => {
    const emp = employees.find(e=>e.id===empId)
    setEmployees(p => p.map(e => e.id===empId ? { ...e, status:'Terminated', termination, end_date: termination.effective_date } : e))
    // Disable the worker's login(s) so they can no longer access the portal or MEI Leads
    const accts = workerAccounts.filter(a => a.emp_id===empId)
    if (accts.length) {
      setWorkerAccounts(p => p.map(a => a.emp_id===empId ? { ...a, status:'inactive' } : a))
      accts.forEach(a => { if(a.username){ try{ supabase.from('lead_workers').update({ status:'inactive' }).eq('username', a.username) }catch(e){} } })
    }
    setLogs(p => [...p, { id: nextId(p), emp_id: empId, type:'incident', title:`Employment terminated — ${termination.type_label}`, note:`${termination.article}, Law No. 03/L-212. Effective ${fmtDate(termination.effective_date)}. ${termination.reason_detail||''}`.trim(), date: todayStr(), created_by: user }])
    onAudit('employee_terminated', `${user} terminated ${emp?.first} ${emp?.last} — ${termination.type_label}, effective ${fmtDate(termination.effective_date)} (settlement €${(termination.total_settlement||0).toLocaleString()})`, 'employee', empId)
  }
  const reinstateEmployee = (empId) => {
    const emp = employees.find(e=>e.id===empId)
    setEmployees(p => p.map(e => e.id===empId ? { ...e, status:'Active', termination:null, end_date:null } : e))
    setWorkerAccounts(p => p.map(a => a.emp_id===empId ? { ...a, status:'active' } : a))
    workerAccounts.filter(a=>a.emp_id===empId).forEach(a => { if(a.username){ try{ supabase.from('lead_workers').update({ status:'active' }).eq('username', a.username) }catch(e){} } })
    onAudit('employee_updated', `${user} reinstated ${emp?.first} ${emp?.last} to Active`, 'employee', empId)
  }

  const allAppointments = [...appointments, ...normalizedMeiAppts]

  // Mutations on MEI-origin appointments write back to the shared `appointments` table.
  const updateMeiAppt = async (prefixedId, changes) => {
    const realId = String(prefixedId).replace(/^mei-/, '')
    const c = { ...changes }
    // Keep both column families (MEI + CRM) in sync on the unified table
    if ('appointment_date' in c) c.date = c.appointment_date
    if ('start_time' in c)       c.time = c.start_time
    if ('appointment_type' in c) c.type = c.appointment_type
    delete c.id; delete c._origin; delete c._meiId
    setMeiAppointments(p => p.map(a => String(a.id) === realId ? { ...a, ...c } : a))
    try { await db.update('appointments', isNaN(Number(realId)) ? realId : Number(realId), c) }
    catch(e){ console.error('updateMeiAppt', e) }
  }
  const deleteMeiAppt = async (prefixedId) => {
    const realId = String(prefixedId).replace(/^mei-/, '')
    setMeiAppointments(p => p.filter(a => String(a.id) !== realId))
    try { await db.remove('appointments', isNaN(Number(realId)) ? realId : Number(realId)) }
    catch(e){ console.error('deleteMeiAppt', e) }
  }

  const TITLES={dashboard:'Dashboard',contracts:'Contracts',appointments:'Appointments',availability:'Emanuel Availability','status-board':'Worker Status Board',employees:'Employees',register:'Add employee',log:'Activity log',tasks:'Tasks & reminders',calendar:'Calendar',vacation:'Vacation & Leave',performance:'Performance reviews',warnings:'Warnings',documents:'Documents',expenses:'Expenses',equipment:'Equipment',payroll:'Payroll',payslip:'Payslip generator',interviews:'Interviews',candidates:'Candidates',accounts:'Worker accounts',audit:'Audit log',profile:currentEmp?`${currentEmp.first} ${currentEmp.last}`:'Employee profile'}

  // handled above for workers

  return(
    <div style={{display:'flex',minHeight:'100vh'}}>
      <Sidebar page={page} setPage={goPage} user={user} onLogout={logout} tasks={tasks} employees={employees} mobileOpen={mobileNav} onClose={()=>setMobileNav(false)}/>
      <div style={{flex:1,display:'flex',flexDirection:'column',minWidth:0,background:'var(--bg)'}}>
        {/* Topbar */}
        <div className="topbar">
          <button onClick={()=>setMobileNav(true)} style={{background:'transparent',border:'none',color:'rgba(255,255,255,0.5)',padding:'4px',fontSize:20,flexShrink:0,display:'none'}} className="hide-desktop mobile-menu-btn"><i className="ti ti-menu-2"/></button>
          <div style={{color:'var(--gold)',fontWeight:700,fontSize:11,letterSpacing:'.12em',textTransform:'uppercase',flex:1}}>{BRAND.short}</div>
          <div style={{color:'rgba(255,255,255,0.4)',fontSize:12,fontWeight:500,display:'flex',alignItems:'center',gap:6}}>
            <i className={`ti ${NAV_GROUPS.flatMap(g=>g.items).find(n=>n.id===page)?.icon||'ti-layout-dashboard'}`} style={{fontSize:13}}/>
            {TITLES[page]}
          </div>

        </div>
        {/* Page content */}
        <div style={{flex:1,overflowY:'auto'}}>
        <div style={{maxWidth:1060,margin:'0 auto',padding:'1.75rem 1.5rem'}} id="main-pad">
          <div style={{marginBottom:'1.5rem',display:'flex',alignItems:'center',justifyContent:'space-between',gap:12}} id="page-header">
            <div>
              <h2 style={{fontSize:18,fontWeight:700,color:'var(--navy)',margin:0,letterSpacing:'-.01em'}}>{TITLES[page]}</h2>
            </div>
            <GlobalSearch employees={employees} setPage={goPage} setSelectedEmp={setSelectedEmp}/>
          </div>
          {page==='contracts'&&<Contracts contracts={contracts} setContracts={setContracts} employees={employees} onAudit={onAudit} user={user}/>}
          {page==='appointments'&&<Appointments appointments={appointments} setAppointments={setAppointments} meiAppointments={normalizedMeiAppts} onMeiUpdate={updateMeiAppt} onMeiDelete={deleteMeiAppt} availability={availability} employees={employees} user={user} onAudit={onAudit}/>}
          {page==='availability'&&<Availability availability={availability} setAvailability={setAvailability} onAudit={onAudit} user={user}/>}
          {page==='status-board'&&<WorkerStatusBoard workerStatuses={workerStatuses} statusHistory={statusHistory} employees={employees} workerAccounts={workerAccounts}/>}
          {page==='dashboard'&&<Dashboard employees={employees} logs={logs} tasks={tasks} vacations={vacations} interviews={interviews} expenses={expenses} equipment={equipment} warnings={warnings} contracts={contracts} setPage={goPage}/>}
          {page==='closer-cockpit'&&<CloserCockpit appointments={allAppointments} meiLeads={meiLeads} employees={employees}/>}
          {page==='lead-queue'&&<LeadQueue meiLeads={meiLeads} workers={workerAccounts} employees={employees}/>}
          {page==='source-roi'&&<SourceROI meiLeads={meiLeads} appointments={allAppointments} contracts={contracts} employees={employees}/>}
          {page==='employees'&&<EmployeeList employees={employees} setPage={goPage} setSelected={setSelectedEmp}/>}
          {page==='profile'&&<EmployeeProfile emp={currentEmp} logs={logs} warnings={warnings} setEmployees={setEmployees} employees={employees} setPage={goPage} workerStatuses={workerStatuses} statusHistory={statusHistory} appointments={allAppointments} workerAccounts={workerAccounts} auditLogs={auditLogs} onTerminate={terminateEmployee} onReinstate={reinstateEmployee} user={user}/>}
          {page==='register'&&<RegisterEmployee employees={employees} setEmployees={setEmployees} setPage={goPage} setSelected={setSelectedEmp}/>}
          {page==='log'&&<ActivityLog employees={employees} logs={logs} setLogs={setLogs} user={user}/>}
          {page==='tasks'&&<Tasks employees={employees} tasks={tasks} setTasks={setTasks} user={user}/>}
          {page==='calendar'&&<Calendar tasks={tasks} vacations={vacations} employees={employees}/>}
          {page==='vacation'&&<Vacation employees={employees} vacations={vacations} setVacations={setVacations} leaveBalances={leaveBalances} setLeaveBalances={setLeaveBalances} user={user}/>}
          {page==='performance'&&<Performance performance={performance} setPerformance={setPerformance} employees={employees} user={user}/>}
          {page==='warnings'&&<Warnings employees={employees} warnings={warnings} setWarnings={setWarnings} user={user}/>}
          {page==='documents'&&<Documents employees={employees} setEmployees={setEmployees}/>}
          {page==='expenses'&&<Expenses expenses={expenses} setExpenses={setExpenses} user={user} onAudit={onAudit}/>}
          {page==='equipment'&&<Equipment equipment={equipment} setEquipment={setEquipment} employees={employees} onAudit={onAudit} user={user} isWorker={false}/>}
          {page==='payroll'&&<Payroll employees={employees}/>}
          {page==='payslip'&&<PayslipPage employees={employees} payrollRuns={payrollRuns} setPayrollRuns={setPayrollRuns} user={user} onAudit={onAudit} contracts={contracts}/>}
          {page==='interviews'&&<Interviews interviews={interviews} setInterviews={setInterviews} user={user}/>}
          {page==='candidates'&&<Candidates candidates={candidates} setCandidates={setCandidates} user={user}/>}
          {page==='accounts'&&<Accounts workerAccounts={workerAccounts} setWorkerAccounts={setWorkerAccounts} employees={employees} leaveRequests={workerLeaveRequests} setLeaveRequests={setWorkerLeaveRequests} user={user} onAudit={onAudit}/>}
          {page==='audit'&&<AuditLog auditLogs={auditLogs} employees={employees}/>}
        </div>
        </div>
      </div>
    </div>
  )
}
