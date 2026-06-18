// ── BRAND ─────────────────────────────────────────────────────────────────────
export const BRAND = {
  name: 'MEI Financial Services',
  short: 'MEI Financial',
  tagline: 'Internal Operations Hub',
  version: 'v5.1',
}

// ── AUTH ──────────────────────────────────────────────────────────────────────
export const ADMIN_USERS = {
  enes: { password: 'enes2026', name: 'Enes Haziri', role: 'admin', avatar: 'EH', emp_id: 3 },
  emanuel: { password: 'emanuel2026', name: 'Emanuel Dushaj', role: 'admin', avatar: 'ED', emp_id: null },
}

export function checkAdminPassword(username, password) {
  const u = ADMIN_USERS[username.toLowerCase()]
  return u && u.password === password
}

export const ROLES = ['admin', 'manager', 'worker']
export const ROLE_LABELS = { admin: 'Admin', manager: 'Manager', worker: 'Worker' }
export const ROLE_COLORS = { admin: 'red', manager: 'purple', worker: 'blue' }

// Worker accounts — stored in localStorage
// Schema: { id, username, password, emp_id, role, must_change_password, status, created_by, created_at }
export const INITIAL_WORKER_ACCOUNTS = [
  { id: 1, username: 'dijon.baftiu', password: 'Welcome1', emp_id: 1, role: 'worker', must_change_password: true, status: 'active', created_by: 'Enes Haziri', created_at: '2026-06-01' },
  { id: 2, username: 'mehreme.gashi', password: 'Welcome1', emp_id: 2, role: 'worker', must_change_password: true, status: 'active', created_by: 'Enes Haziri', created_at: '2026-06-01' },
]

// Company documents visible to workers
export const INITIAL_COMPANY_DOCS = [
  { id: 1, title: 'Employee Handbook', description: 'Company policies, code of conduct, and work guidelines.', file_url: '', visibility: 'all', created_at: '2026-06-01' },
  { id: 2, title: 'Compensation Agreement Template', description: 'Standard compensation structure for appointment setters.', file_url: '', visibility: 'all', created_at: '2026-06-01' },
  { id: 3, title: 'Vacation & Leave Policy', description: '20 days annual leave, sick leave guidelines, and approval process.', file_url: '', visibility: 'all', created_at: '2026-06-01' },
  { id: 4, title: 'Code of Conduct', description: 'Professional standards, call compliance, and HIPAA guidelines for Medicare calls.', file_url: '', visibility: 'all', created_at: '2026-06-01' },
]

export const INITIAL_WORKER_LEAVE_REQUESTS = []

// ── CONSTANTS ─────────────────────────────────────────────────────────────────
export const VERTICALS = ['Life Insurance', 'Mortgage Protection', 'Solar', 'All verticals']
export const SHIFTS = ['12:00 – 20:00', '15:00 – 23:00', 'Salaried – flexible', 'Part-time']
export const STATUSES = ['Active', 'On probation', 'Inactive', 'Terminated']
export const EMPLOYMENT_TYPES = ['Full-time Employee', 'Part-time Employee', 'Contractor', 'Intern']
export const WORK_LOCATIONS = ['Remote – Kosovo', 'Office – Pristina', 'Hybrid', 'Remote – Other']
export const PAYMENT_METHODS = ['Paysera', 'Kosovo bank transfer', 'Payoneer', 'Wise']
export const DEPARTMENTS = ['Sales', 'Marketing', 'Operations', 'Admin', 'Solar']
export const JOB_TITLES = ['Appointment Setter', 'Senior Appointment Setter', 'Team Lead', 'Director of Operations', 'Marketing Manager', 'Solar Specialist', 'Admin Assistant', 'CEO']
export const VACATION_TYPES = ['Annual leave', 'Sick leave', 'Unpaid leave', 'Public holiday', 'Maternity/Paternity', 'Other']
export const TASK_PRIORITIES = ['High', 'Medium', 'Low']
export const TASK_STATUSES = ['Not started', 'In progress', 'Blocked', 'Done']
export const POSITIONS = ['Life Insurance Appointment Setter', 'Mortgage Protection Setter', 'Solar Appointment Setter', 'Marketing / Social Media', 'Admin', 'Other']
export const CANDIDATE_STAGES = ['Applied', 'Screening', 'Interview', 'Scored', 'Offer sent', 'Hired', 'Rejected']
export const EXPENSE_CATEGORIES = ['Equipment', 'Software & Subscriptions', 'Office Supplies', 'Marketing & Ads', 'Travel', 'Training', 'Leads', 'Telecom & Internet', 'Other']
export const EQUIPMENT_TYPES = ['Laptop', 'Monitor', 'Headset', 'Phone', 'Keyboard & Mouse', 'Office Furniture', 'Other']
export const EQUIPMENT_CONDITIONS = ['New', 'Good', 'Fair', 'Damaged', 'Lost']
export const WARNING_LEVELS = ['Verbal warning', 'Written warning', 'Final written warning']
export const PERF_MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
export const LEAVE_ANNUAL_ENTITLEMENT = 20 // days per year

export const DOC_TYPES = [
  { key: 'id_copy', label: 'ID copy (passport or national ID)', required: true },
  { key: 'police_clearance', label: 'Police clearance letter', required: true },
  { key: 'employment_contract', label: 'Employment contract signed', required: true },
  { key: 'compensation_agreement', label: 'Compensation agreement signed', required: true },
  { key: 'nda', label: 'NDA signed', required: true },
  { key: 'bank_details_confirmed', label: 'Bank details verified', required: true },
  { key: 'equipment_agreement', label: 'Equipment agreement signed', required: false },
  { key: 'hipaa_acknowledgment', label: 'HIPAA acknowledgment (Medicare calls)', required: false },
  { key: 'recording_consent', label: 'Call recording consent signed', required: false },
]

export const LOG_TYPES = [
  { value: 'achievement', label: 'Achievement', color: 'green', icon: 'ti-star' },
  { value: 'incident', label: 'Incident', color: 'red', icon: 'ti-alert-triangle' },
  { value: 'warning', label: 'Warning', color: 'amber', icon: 'ti-alert-circle' },
  { value: 'note', label: 'Note', color: 'blue', icon: 'ti-notes' },
  { value: 'performance', label: 'Performance', color: 'purple', icon: 'ti-chart-bar' },
  { value: 'promotion', label: 'Promotion', color: 'teal', icon: 'ti-arrow-up' },
]

export const COLORS = [
  { bg: '#E6F1FB', fg: '#185FA5' },
  { bg: '#E8F5EE', fg: '#2D7D46' },
  { bg: '#FAEEDA', fg: '#854F0B' },
  { bg: '#EEEDFE', fg: '#534AB7' },
  { bg: '#FAECE7', fg: '#993C1D' },
  { bg: '#E1F5EE', fg: '#0F6E56' },
]

// ── INTERVIEW SCORING ─────────────────────────────────────────────────────────
export const INTERVIEW_CRITERIA = [
  { key: 'english_score', label: 'English Level', max: 30, description: 'Spoken English fluency, accent clarity, comprehension',
    levels: [{score:0,label:'Cannot hold a basic conversation'},{score:8,label:'Basic — understands but struggles'},{score:15,label:'Intermediate — can hold a conversation'},{score:22,label:'Good — fluent with minor accent'},{score:30,label:'Excellent — native-like, clear and confident'}]},
  { key: 'sales_exp_score', label: 'Sales Experience', max: 25, description: 'Previous sales roles, results achieved',
    levels: [{score:0,label:'No sales experience'},{score:8,label:'Basic — retail or customer service'},{score:14,label:'Moderate — 1 year in direct sales'},{score:20,label:'Good — 2+ years with results'},{score:25,label:'Strong — insurance or high-volume phone sales'}]},
  { key: 'cold_call_score', label: 'Cold Calling Experience', max: 20, description: 'Phone outreach, daily call volume, rejection handling',
    levels: [{score:0,label:'Never done cold calling'},{score:6,label:'Minimal — a few calls here and there'},{score:12,label:'Some — regular calling but low volume'},{score:16,label:'Good — 100+ calls/day experience'},{score:20,label:'Excellent — high volume, US market preferred'}]},
  { key: 'availability_score', label: 'Availability', max: 15, description: 'Shift commitment, reliability signals',
    levels: [{score:0,label:'Cannot commit to required hours'},{score:5,label:'Partial — has conflicts'},{score:10,label:'Good — minor flexibility needed'},{score:15,label:'Perfect — full availability, committed long term'}]},
  { key: 'motivation_score', label: 'Motivation & Hunger', max: 10, description: 'Drive for income, ambition, commission mindset',
    levels: [{score:0,label:'Passive — just looking for any job'},{score:4,label:'Low — motivated but no drive'},{score:7,label:'Good — wants to earn'},{score:10,label:'Excellent — hungry, commission focused'}]},
]

export const getVerdict = score => {
  if(score>=80) return {label:'Hire immediately',color:'green',icon:'ti-circle-check',desc:'Strong candidate. Move to onboarding.'}
  if(score>=60) return {label:'Consider — second interview',color:'blue',icon:'ti-help-circle',desc:'Promising with some gaps. Schedule follow-up.'}
  if(score>=40) return {label:'Borderline',color:'amber',icon:'ti-alert-circle',desc:'Some potential but missing critical skills.'}
  return {label:'Do not hire',color:'red',icon:'ti-circle-x',desc:'Does not meet minimum requirements.'}
}

// ── INITIAL DATA ──────────────────────────────────────────────────────────────
export const INITIAL_EMPLOYEES = [
  { id:1, first:'Dijon', last:'Baftiu', employee_id:'MFS-001', job_title:'Appointment Setter', department:'Sales', employment_type:'Full-time Employee', work_location:'Remote – Kosovo', id_number:'XK000001', birthday:'2000-01-15', phone:'+383 44 000 001', email:'dijon@gmail.com', address:'Pristina, Kosovo', emergency_contact:'N/A', emergency_phone:'N/A', vertical:'Life Insurance', shift:'15:00 – 23:00', salary:'€500/month', payment_method:'Paysera', bank_name:'ProCredit Bank Kosovo', bank_account:'XK05 0000 0000 0000 0000', start_date:'2026-05-25', trial_end_date:'2026-06-25', status:'On probation', color:0, docs:{id_copy:false,police_clearance:false,employment_contract:false,compensation_agreement:false,nda:false,bank_details_confirmed:false,equipment_agreement:false,hipaa_acknowledgment:false,recording_consent:false}, notes:'First hire. Strong English. Improving daily. Day 2 booked first appointment.', created_at:'2026-05-25' },
  { id:2, first:'Mehreme', last:'Gashi', employee_id:'MFS-002', job_title:'Appointment Setter', department:'Sales', employment_type:'Full-time Employee', work_location:'Remote – Kosovo', id_number:'XK000002', birthday:'2001-03-15', phone:'+383 44 966 503', email:'mehremegashi21@gmail.com', address:'Fushe Kosove, Kosovo', emergency_contact:'N/A', emergency_phone:'N/A', vertical:'Life Insurance', shift:'12:00 – 20:00', salary:'€500/month', payment_method:'Paysera', bank_name:'Raiffeisen Bank Kosovo', bank_account:'XK05 0000 0000 0000 0001', start_date:'2026-06-01', trial_end_date:'2026-07-01', status:'On probation', color:1, docs:{id_copy:false,police_clearance:false,employment_contract:false,compensation_agreement:true,nda:false,bank_details_confirmed:false,equipment_agreement:false,hipaa_acknowledgment:false,recording_consent:false}, notes:'CS graduate. Certified English. German speaker. Also supporting LinkedIn outreach for Tech-Ora.', created_at:'2026-05-29' },
  { id:3, first:'Enes', last:'Haziri', employee_id:'MFS-000', job_title:'Director of Operations', department:'Operations', employment_type:'Full-time Employee', work_location:'Remote – Kosovo', id_number:'XK000003', birthday:'1995-01-01', phone:'+383 44 000 003', email:'enes@aeconsultingllc.de', address:'Pristina, Kosovo', emergency_contact:'N/A', emergency_phone:'N/A', vertical:'All verticals', shift:'Salaried – flexible', salary:'€500 + commissions + 1% override', payment_method:'Paysera', bank_name:'ProCredit Bank Kosovo', bank_account:'XK05 0000 0000 0000 0002', start_date:'2026-05-25', trial_end_date:null, status:'Active', color:2, docs:{id_copy:true,police_clearance:false,employment_contract:false,compensation_agreement:true,nda:false,bank_details_confirmed:true,equipment_agreement:false,hipaa_acknowledgment:false,recording_consent:false}, notes:'Director of Operations. 5% equity stake to be formalised. Reports to CEO.', created_at:'2026-05-25' },
]

export const INITIAL_LOGS = [
  { id:1, emp_id:1, type:'achievement', title:'First appointment booked', note:'Day 2 — first qualified Zoom appointment set for Emanuel.', date:'2026-05-26', created_by:'Enes Haziri' },
  { id:2, emp_id:1, type:'incident', title:'Inconsistent company name on calls', note:'Used 4 different names in one session. Corrected with coaching.', date:'2026-05-25', created_by:'Enes Haziri' },
  { id:3, emp_id:3, type:'achievement', title:'Full operation infrastructure delivered', note:'Compensation, KPI tracker, scripts, research guide and HR system built before launch.', date:'2026-05-31', created_by:'Enes Haziri' },
]

export const INITIAL_TASKS = [
  { id:1, title:'Send training materials to Dijon', note:'Scripts, objection handling guide and KPI tracker', due_date:'2026-06-02', due_time:'09:00', priority:'High', status:'Done', emp_id:1, created_by:'Enes Haziri', created_at:'2026-06-01' },
  { id:2, title:'Mehreme — English call test', note:'Assess spoken English before first live dial', due_date:'2026-06-02', due_time:'15:00', priority:'High', status:'In progress', emp_id:2, created_by:'Enes Haziri', created_at:'2026-06-01' },
  { id:3, title:'Confirm dialer with Emanuel (Mojo or CallTools)', note:'Decision needed before July 1', due_date:'2026-06-06', due_time:'10:00', priority:'Medium', status:'Not started', emp_id:null, created_by:'Enes Haziri', created_at:'2026-06-01' },
  { id:4, title:'Collect signed compensation agreements from all employees', note:'Must be signed before first payroll', due_date:'2026-06-30', due_time:'23:59', priority:'High', status:'Not started', emp_id:null, created_by:'Enes Haziri', created_at:'2026-06-01' },
  { id:5, title:'Register Kosovo LLC', note:'Deferred to Month 3 per attorney advice — confirm timing', due_date:'2026-09-30', due_time:'23:59', priority:'Medium', status:'Not started', emp_id:null, created_by:'Enes Haziri', created_at:'2026-06-01' },
]

export const INITIAL_VACATIONS = []
export const INITIAL_INTERVIEWS = []
export const INITIAL_EXPENSES = [
  { id:1, category:'Equipment', description:'Jabra Evolve2 30 SE headsets x4', amount:335.96, currency:'EUR', date:'2026-06-01', paid_by:'Emanuel Dushaj', receipt_url:'', status:'Approved', approved_by:'Emanuel Dushaj', notes:'4 headsets for remote team' },
  { id:2, category:'Equipment', description:'24" monitors x4', amount:598.00, currency:'EUR', date:'2026-06-01', paid_by:'Emanuel Dushaj', receipt_url:'', status:'Approved', approved_by:'Emanuel Dushaj', notes:'Second monitors for callers' },
  { id:3, category:'Software & Subscriptions', description:'GoHighLevel CRM — monthly', amount:297, currency:'USD', date:'2026-06-01', paid_by:'Emanuel Dushaj', receipt_url:'', status:'Approved', approved_by:'Emanuel Dushaj', notes:'' },
]
export const INITIAL_EQUIPMENT = [
  { id:1, name:'Jabra Evolve2 30 SE', type:'Headset', serial:'JAB-001', emp_id:1, purchase_date:'2026-06-01', cost:83.99, currency:'EUR', condition:'New', returned_at:null, notes:'Assigned to Dijon' },
  { id:2, name:'Jabra Evolve2 30 SE', type:'Headset', serial:'JAB-002', emp_id:2, purchase_date:'2026-06-01', cost:83.99, currency:'EUR', condition:'New', returned_at:null, notes:'Assigned to Mehreme' },
  { id:3, name:'24" Office Monitor', type:'Monitor', serial:'MON-001', emp_id:1, purchase_date:'2026-06-01', cost:149.50, currency:'EUR', condition:'New', returned_at:null, notes:'Second monitor for Dijon' },
  { id:4, name:'24" Office Monitor', type:'Monitor', serial:'MON-002', emp_id:2, purchase_date:'2026-06-01', cost:149.50, currency:'EUR', condition:'New', returned_at:null, notes:'Second monitor for Mehreme' },
]
export const INITIAL_WARNINGS = []
export const INITIAL_PERFORMANCE = []
export const INITIAL_CANDIDATES = [
  { id:1, name:'American from Minnesota', email:'', phone:'', position:'Life Insurance Appointment Setter', stage:'Interview', source:'Personal referral', notes:'Native English speaker. Half-Chilean — speaks Spanish. Peace Corps Kosovo. Very interested — jumped from seat when offered.', applied_date:'2026-05-28', interview_score:null, hired:false },
  { id:2, name:'Granit Haliti', email:'', phone:'', position:'Life Insurance Appointment Setter', stage:'Interview', source:'HR contact Pristina', notes:'6 years sales experience. Regional Sales Manager background. Strong candidate.', applied_date:'2026-05-27', interview_score:null, hired:false },
]
export const INITIAL_PAYROLL_RUNS = []
export const INITIAL_LEAVE_BALANCES = [
  { id:1, emp_id:1, year:2026, annual_entitlement:20, annual_used:0, sick_used:0 },
  { id:2, emp_id:2, year:2026, annual_entitlement:20, annual_used:0, sick_used:0 },
  { id:3, emp_id:3, year:2026, annual_entitlement:20, annual_used:0, sick_used:0 },
]

// ── BONUS TIERS ───────────────────────────────────────────────────────────────
export const BONUS_TIERS = [
  { contracts: 10, bonus: 1500, period: 'month', label: '10 contracts/month' },
  { contracts: 30, bonus: 1500, period: 'month', label: '30 contracts/month' },
]

// Legacy alias for backward compat
export const USERS = {
  enes: { password: 'enes2026', name: 'Enes Haziri', role: 'admin', avatar: 'EH', level: 'admin' },
  emanuel: { password: 'emanuel2026', name: 'Emanuel Dushaj', role: 'admin', avatar: 'ED', level: 'ceo' },
}
export function checkPlainPassword(username, password) {
  return checkAdminPassword(username, password)
}

// ── CONTRACTS ─────────────────────────────────────────────────────────────────
export const CONTRACT_STATUSES = ['Confirmed', 'Commission paid', 'Cancelled']
export const INITIAL_CONTRACTS = []

// ── APPOINTMENTS ──────────────────────────────────────────────────────────────
export const APPOINTMENT_TYPES = [
  'Life Insurance Consultation',
  'Mortgage Protection Consultation',
  'Medicare Guidance Consultation',
  'Solar Consultation',
  'General Consultation',
  'Other',
]
export const APPOINTMENT_STATUSES = ['Scheduled','Confirmed','Completed','No-show','Cancelled','Rescheduled']
export const STATUS_COLORS_APT = {
  Scheduled:'blue', Confirmed:'green', Completed:'teal',
  'No-show':'red', Cancelled:'red', Rescheduled:'amber',
}
export const US_STATES = [
  'Alabama','Alaska','Arizona','Arkansas','California','Colorado','Connecticut','Delaware',
  'Florida','Georgia','Hawaii','Idaho','Illinois','Indiana','Iowa','Kansas','Kentucky',
  'Louisiana','Maine','Maryland','Massachusetts','Michigan','Minnesota','Mississippi',
  'Missouri','Montana','Nebraska','Nevada','New Hampshire','New Jersey','New Mexico',
  'New York','North Carolina','North Dakota','Ohio','Oklahoma','Oregon','Pennsylvania',
  'Rhode Island','South Carolina','South Dakota','Tennessee','Texas','Utah','Vermont',
  'Virginia','Washington','West Virginia','Wisconsin','Wyoming',
]
export const INITIAL_APPOINTMENTS = []

// Emanuel default availability
export const INITIAL_AVAILABILITY = {
  timezone: 'America/New_York',
  meeting_duration: 30,
  buffer_minutes: 10,
  available_days: [1,2,3,4,5], // Mon-Fri
  start_time: '09:00',
  end_time: '18:00',
  blocked_dates: [],
  blocked_slots: [],
  // TODO: Google Calendar integration — sync available_slots with Google Calendar API
}

// ── WORKER STATUS ────────────────────────────────────────────────────────────
export const WORKER_STATUSES = [
  'Available to Call',
  'On Call',
  'Lunch',
  'Break',
  'Meeting',
  'Training',
  'System Problem',
  'Power Outage',
  'No Internet Connection',
  'Sick',
  'Vacation',
  'Offline',
]
export const STATUS_COLORS_WK = {
  'Available to Call': 'green',
  'On Call':           'blue',
  'Lunch':             'amber',
  'Break':             'amber',
  'Meeting':           'purple',
  'Training':          'purple',
  'System Problem':    'red',
  'Power Outage':      'red',
  'No Internet Connection': 'red',
  'Sick':              'red',
  'Vacation':          'teal',
  'Offline':           'gray',
}
export const STATUS_NOTE_REQUIRED = [
  'System Problem','Power Outage','No Internet Connection','Meeting','Training','Sick','Break',
]
export const INITIAL_WORKER_STATUSES = []   // { worker_id, username, current_status, note, updated_at }
export const INITIAL_STATUS_HISTORY  = []   // { id, worker_id, old_status, new_status, note, changed_at }

// ── EQUIPMENT DOCUMENTS ───────────────────────────────────────────────────────
export const EQUIPMENT_DOC_TYPES = [
  'Purchase Bill',
  'Warranty',
  'Use Contract',
  'Handover Agreement',
  'Return Confirmation',
  'Other',
]
export const EQUIPMENT_DOC_VISIBILITY = {
  'Purchase Bill':        'admin_only',
  'Warranty':             'admin_only',
  'Use Contract':         'assigned_worker',
  'Handover Agreement':   'assigned_worker',
  'Return Confirmation':  'assigned_worker',
  'Other':                'admin_only',
}
