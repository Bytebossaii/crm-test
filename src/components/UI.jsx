import { useState, useEffect, useRef } from 'react'

// ── CONSTANTS ─────────────────────────────────────────────────────────────────
export const C  = {green:'#16A34A',red:'#DC2626',amber:'#D97706',blue:'#185FA5',purple:'#7C3AED',teal:'#0891B2',navy:'#0D1B2A',gold:'#C9A84C',pink:'#DB2777'}
export const BG = {green:'#DCFCE7',red:'#FEE2E2',amber:'#FEF3C7',blue:'#EBF4FF',purple:'#EDE9FE',teal:'#CFFAFE',navy:'rgba(13,27,42,0.08)',gold:'#FEF9EE',pink:'#FCE7F3'}

export const COLORS_LIST = [
  {bg:'#EBF4FF',fg:'#185FA5'},{bg:'#DCFCE7',fg:'#166534'},{bg:'#FEF3C7',fg:'#92400E'},
  {bg:'#EDE9FE',fg:'#5B21B6'},{bg:'#FCE7F3',fg:'#9D174D'},{bg:'#CFFAFE',fg:'#155E75'},
]

export const getColor   = e => COLORS_LIST[(e?.color||0) % COLORS_LIST.length]
export const initials   = e => ((e?.first?.[0]||'')+(e?.last?.[0]||'')).toUpperCase()||'??'
export const todayStr   = () => new Date().toISOString().split('T')[0]
export const fmtDate    = d => d ? new Date(d+'T00:00:00').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}) : '—'
export const fmtDateTime= (d,t) => d ? `${fmtDate(d)}${t?' at '+t:''}` : '—'
export const nextId     = arr => arr.length ? Math.max(...arr.map(x=>x.id||0))+1 : 1
export const nextEmpId  = arr => `MFS-${String(arr.length+1).padStart(3,'0')}`
export const isOverdue  = (d,t) => { if(!d) return false; return new Date(`${d}T${t||'23:59'}`) < new Date() }
export const isDueToday = d => d === todayStr()
export const MaskedBank = acc => acc ? acc.slice(0,4)+' **** **** **** '+acc.slice(-4) : '—'
export const maskBank   = acc => acc ? acc.slice(0,4)+' **** **** **** '+acc.slice(-4) : '—'
export const daysUntil  = d => { if(!d) return null; return Math.ceil((new Date(d)-new Date())/(1000*60*60*24)) }

// ── TOAST SYSTEM ──────────────────────────────────────────────────────────────
let _addToast = null
export const toast = {
  success: (msg,title) => _addToast?.({type:'success',msg,title}),
  error:   (msg,title) => _addToast?.({type:'error',  msg,title}),
  info:    (msg,title) => _addToast?.({type:'info',   msg,title}),
  warn:    (msg,title) => _addToast?.({type:'warn',   msg,title}),
}
export function ToastProvider() {
  const [toasts,setToasts] = useState([])
  useEffect(() => { _addToast = t => { const id=Date.now(); setToasts(p=>[...p,{...t,id}]); setTimeout(()=>setToasts(p=>p.filter(x=>x.id!==id)),3800) }; return()=>{_addToast=null} },[])
  const icons = {success:'ti-check-circle',error:'ti-alert-circle',info:'ti-info-circle',warn:'ti-alert-triangle'}
  const colors = {success:C.green,error:C.red,info:C.blue,warn:C.amber}
  if(!toasts.length) return null
  return (
    <div className="toast">
      {toasts.map(t=>(
        <div key={t.id} className="toast-item" style={{borderLeftColor:colors[t.type]}}>
          <div style={{width:32,height:32,borderRadius:'50%',background:`${colors[t.type]}20`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
            <i className={`ti ${icons[t.type]}`} style={{fontSize:16,color:colors[t.type]}}/>
          </div>
          <div style={{flex:1,minWidth:0}}>
            {t.title&&<div style={{fontSize:12,fontWeight:700,color:'#fff',marginBottom:2}}>{t.title}</div>}
            <div style={{fontSize:12,color:'rgba(255,255,255,0.75)',lineHeight:1.4}}>{t.msg}</div>
          </div>
        </div>
      ))}
    </div>
  )
}

// ── BADGE ─────────────────────────────────────────────────────────────────────
export function Badge({color='blue',children,icon,dot}){
  const cls = {green:'badge-green',red:'badge-red',amber:'badge-amber',blue:'badge-blue',purple:'badge-purple',teal:'badge-teal',gray:'badge-gray',navy:'badge-navy',gold:'badge-gold',pink:'badge badge-pink'}
  return (
    <span className={`badge ${cls[color]||'badge-blue'}`}>
      {dot&&<span className="status-dot" style={{width:6,height:6,background:'currentColor'}}/>}
      {icon&&<i className={`ti ${icon}`} style={{fontSize:10}}/>}
      {children}
    </span>
  )
}

// ── AVATAR ────────────────────────────────────────────────────────────────────
export function Avatar({e,size=38,style={}}){
  const c=getColor(e)
  return (
    <div style={{width:size,height:size,borderRadius:'50%',background:`linear-gradient(135deg,${c.bg},${c.fg}20)`,border:`2px solid ${c.fg}30`,color:c.fg,display:'flex',alignItems:'center',justifyContent:'center',fontWeight:700,fontSize:size*.32,flexShrink:0,letterSpacing:'.02em',...style}}>
      {initials(e)}
    </div>
  )
}

// ── CARD ──────────────────────────────────────────────────────────────────────
export function Card({children,style={},p='1.25rem',hover=false,onClick}){
  return (
    <div className={`card ${hover?'card-hover':''}`} style={{padding:p,cursor:onClick?'pointer':'default',...style}} onClick={onClick}>
      {children}
    </div>
  )
}

// ── STAT CARD ─────────────────────────────────────────────────────────────────
export function StatCard({icon,label,value,color='var(--blue)',sub,trend,onClick}){
  return (
    <div className="card card-hover" style={{padding:'1rem 1.25rem',cursor:onClick?'pointer':'default',position:'relative',overflow:'hidden'}} onClick={onClick}>
      <div style={{position:'absolute',top:0,left:0,width:3,bottom:0,background:color,borderRadius:'14px 0 0 14px'}}/>
      <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',gap:10}}>
        <div>
          <div style={{fontSize:22,fontWeight:800,color,lineHeight:1.1,letterSpacing:'-.02em'}}>{value}</div>
          <div style={{fontSize:11,color:'var(--text2)',marginTop:4,fontWeight:500}}>{label}</div>
          {sub&&<div style={{fontSize:10,color:'var(--text3)',marginTop:2}}>{sub}</div>}
          {trend!=null&&<div style={{fontSize:10,fontWeight:600,marginTop:3,color:trend>=0?C.green:C.red}}>
            <i className={`ti ti-trending-${trend>=0?'up':'down'}`}/> {Math.abs(trend)}% vs last month
          </div>}
        </div>
        <div style={{width:40,height:40,borderRadius:'var(--r-md)',background:`${color}15`,display:'flex',alignItems:'center',justifyContent:'center',flexShrink:0}}>
          <i className={`ti ${icon}`} style={{fontSize:20,color}}/>
        </div>
      </div>
    </div>
  )
}

// ── PAGE HEADER ───────────────────────────────────────────────────────────────
export function PageHeader({title,sub,action}){
  return (
    <div style={{display:'flex',alignItems:'flex-start',justifyContent:'space-between',marginBottom:'1.5rem',gap:12}}>
      <div className="page-header" style={{margin:0}}>
        <h2>{title}</h2>
        {sub&&<p>{sub}</p>}
      </div>
      {action}
    </div>
  )
}

// ── SECTION LABEL ─────────────────────────────────────────────────────────────
export function SL({children}){
  return <span className="section-label">{children}</span>
}

// ── LABEL ─────────────────────────────────────────────────────────────────────
export function Lbl({children,required,hint}){
  return (
    <div style={{marginBottom:5}}>
      <label style={{fontSize:11,fontWeight:600,color:'var(--text2)',letterSpacing:'.04em',display:'block'}}>
        {children}{required&&<span style={{color:'var(--red)',marginLeft:2}}>*</span>}
      </label>
      {hint&&<div style={{fontSize:10,color:'var(--text3)',marginTop:1}}>{hint}</div>}
    </div>
  )
}

// ── MODAL ─────────────────────────────────────────────────────────────────────
export function Modal({open,onClose,title,children,width=520,footer}){
  useEffect(()=>{ if(open){document.body.style.overflow='hidden'} return()=>{document.body.style.overflow=''} },[open])
  if(!open) return null
  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose?.()}>
      <div className="modal-box" style={{maxWidth:width}}>
        <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',padding:'1.25rem 1.5rem',borderBottom:'1px solid var(--border)'}}>
          <h3 style={{margin:0,fontSize:15,fontWeight:700}}>{title}</h3>
          <button className="ghost" onClick={onClose} style={{padding:'4px 8px',fontSize:18,color:'var(--text3)'}}><i className="ti ti-x"/></button>
        </div>
        <div style={{padding:'1.5rem'}}>{children}</div>
        {footer&&<div style={{padding:'1rem 1.5rem',borderTop:'1px solid var(--border)',background:'var(--bg)',borderRadius:'0 0 var(--r-xl) var(--r-xl)',display:'flex',justifyContent:'flex-end',gap:10}}>{footer}</div>}
      </div>
    </div>
  )
}

// ── CONFIRM DIALOG ────────────────────────────────────────────────────────────
export function ConfirmDialog({open,title,message,onConfirm,onCancel,danger=false,confirmText='Confirm'}){
  if(!open) return null
  return (
    <div className="modal-overlay">
      <div className="modal-box" style={{maxWidth:400}}>
        <div style={{padding:'1.5rem',textAlign:'center'}}>
          <div style={{width:52,height:52,borderRadius:'50%',background:danger?'var(--red-l)':'var(--blue-l)',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 16px'}}>
            <i className={`ti ${danger?'ti-trash':'ti-help'}`} style={{fontSize:24,color:danger?'var(--red)':'var(--blue)'}}/>
          </div>
          <h3 style={{margin:'0 0 8px',fontSize:16}}>{title}</h3>
          <p style={{color:'var(--text2)',fontSize:13,margin:'0 0 24px',lineHeight:1.5}}>{message}</p>
          <div style={{display:'flex',gap:10,justifyContent:'center'}}>
            <button onClick={onCancel} style={{flex:1}}>Cancel</button>
            <button onClick={onConfirm} className={danger?'danger':'primary'} style={{flex:1}}>{confirmText}</button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ── EMPTY STATE ───────────────────────────────────────────────────────────────
export function EmptyState({icon='ti-inbox',title='Nothing here yet',description,action,onAction}){
  return (
    <div style={{textAlign:'center',padding:'3rem 1.5rem'}}>
      <div style={{width:60,height:60,borderRadius:'50%',background:'var(--bg2)',display:'flex',alignItems:'center',justifyContent:'center',margin:'0 auto 16px'}}>
        <i className={`ti ${icon}`} style={{fontSize:28,color:'var(--text3)'}}/>
      </div>
      <div style={{fontSize:14,fontWeight:600,color:'var(--text2)',marginBottom:6}}>{title}</div>
      {description&&<div style={{fontSize:12,color:'var(--text3)',marginBottom:16,maxWidth:300,margin:'0 auto 16px'}}>{description}</div>}
      {action&&<button className="primary" onClick={onAction}>{action}</button>}
    </div>
  )
}

// ── EXISTING COMPONENTS (unchanged signatures) ─────────────────────────────────
export function LogIcon({type}){
  const map={achievement:{bg:BG.green,fg:C.green,icon:'ti-star'},incident:{bg:BG.red,fg:C.red,icon:'ti-alert-triangle'},warning:{bg:BG.amber,fg:C.amber,icon:'ti-alert-circle'},note:{bg:BG.blue,fg:C.blue,icon:'ti-notes'},performance:{bg:BG.purple,fg:C.purple,icon:'ti-chart-bar'},promotion:{bg:BG.teal,fg:C.teal,icon:'ti-arrow-up'}}
  const t=map[type]||map.note
  return <div style={{width:32,height:32,borderRadius:'50%',flexShrink:0,display:'flex',alignItems:'center',justifyContent:'center',background:t.bg,color:t.fg}}><i className={`ti ${t.icon}`} style={{fontSize:15}}/></div>
}
export function StatusBadge({s}){
  const m={Active:'green','On probation':'amber',Inactive:'blue',Terminated:'red'}
  return <Badge color={m[s]||'blue'}>{s}</Badge>
}
export function PriorityBadge({p}){
  return <Badge color={{High:'red',Medium:'amber',Low:'green'}[p]||'blue'}>{p}</Badge>
}
export function TaskStatusBadge({s}){
  const m={'Not started':'blue','In progress':'amber','Blocked':'red','Done':'green'}
  return <Badge color={m[s]||'blue'}>{s}</Badge>
}

// ── SEARCH INPUT ──────────────────────────────────────────────────────────────
export function SearchInput({value,onChange,placeholder='Search...'}){
  return (
    <div style={{position:'relative'}}>
      <i className="ti ti-search" style={{position:'absolute',left:10,top:'50%',transform:'translateY(-50%)',color:'var(--text3)',fontSize:14,pointerEvents:'none'}}/>
      <input value={value} onChange={onChange} placeholder={placeholder} style={{paddingLeft:32,background:'var(--surface)'}}/>
    </div>
  )
}

// ── TABS ──────────────────────────────────────────────────────────────────────
export function Tabs({tabs,active,onChange}){
  return (
    <div style={{display:'flex',gap:2,background:'var(--bg2)',padding:3,borderRadius:'var(--r-md)',width:'fit-content'}}>
      {tabs.map(t=>(
        <button key={t.value||t} onClick={()=>onChange(t.value||t)} style={{
          padding:'6px 14px',borderRadius:'var(--r)',border:'none',fontSize:12,fontWeight:500,
          background:(t.value||t)===active?'var(--surface)':'transparent',
          color:(t.value||t)===active?'var(--navy)':'var(--text2)',
          boxShadow:(t.value||t)===active?'var(--sh)':'none',
          transform:'none',
        }}>
          {t.label||t}
          {t.count!=null&&<span style={{marginLeft:4,fontSize:10,fontWeight:700,background:(t.value||t)===active?'var(--navy)':'var(--border2)',color:(t.value||t)===active?'#fff':'var(--text2)',borderRadius:'var(--r-full)',padding:'1px 5px'}}>{t.count}</span>}
        </button>
      ))}
    </div>
  )
}

// ── FILTER BAR ────────────────────────────────────────────────────────────────
export function FilterBar({children}){
  return <div style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',marginBottom:14}}>{children}</div>
}
