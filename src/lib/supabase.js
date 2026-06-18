import { createClient } from '@supabase/supabase-js'

const SUPABASE_URL = 'https://qgvedlplntnapttzawwi.supabase.co'
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InFndmVkbHBsbnRuYXB0dHphd3dpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODAyODU2MjAsImV4cCI6MjA5NTg2MTYyMH0.cTkrVaZiR4C7n_EslbLH5sd98DK1SuPOUw--ENzzlFY'

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY)

export const isSupabaseConnected = true

// ── GENERIC HELPERS ───────────────────────────────────────────────────────────
export const db = {
  // Fetch all rows from a table
  async getAll(table, options = {}) {
    let query = supabase.from(table).select(options.select || '*')
    if (options.order) query = query.order(options.order, { ascending: options.asc ?? true })
    if (options.eq) query = query.eq(options.eq[0], options.eq[1])
    const { data, error } = await query
    if (error) { console.error(`getAll ${table}:`, error); return [] }
    return data
  },

  // Insert a row
  async insert(table, row) {
    const { data, error } = await supabase.from(table).insert(row).select().single()
    if (error) { console.error(`insert ${table}:`, error); return null }
    return data
  },

  // Update a row by id
  async update(table, id, changes) {
    const { data, error } = await supabase.from(table).update(changes).eq('id', id).select().single()
    if (error) { console.error(`update ${table}:`, error); return null }
    return data
  },

  // Delete a row by id
  async remove(table, id) {
    const { error } = await supabase.from(table).delete().eq('id', id)
    if (error) { console.error(`remove ${table}:`, error); return false }
    return true
  },

  // Upsert (insert or update based on conflict)
  async upsert(table, row, conflictCol = 'id') {
    const { data, error } = await supabase.from(table).upsert(row, { onConflict: conflictCol }).select().single()
    if (error) { console.error(`upsert ${table}:`, error); return null }
    return data
  },
}

// ── AUTH HELPERS ──────────────────────────────────────────────────────────────
export async function loginUser(username, password) {
  const { data, error } = await supabase
    .from('crm_users')
    .select('*')
    .eq('username', username.toLowerCase())
    .eq('password_hash', password)
    .eq('active', true)
    .single()
  if (error || !data) return null
  return data
}

export async function loginWorker(username, password) {
  const { data, error } = await supabase
    .from('crm_users')
    .select('*')
    .eq('username', username.toLowerCase())
    .eq('password_hash', password)
    .eq('role', 'worker')
    .eq('active', true)
    .single()
  if (error || !data) return null
  return data
}

// ── REALTIME ──────────────────────────────────────────────────────────────────
export function subscribeToTable(table, callback) {
  return supabase
    .channel(`${table}-changes`)
    .on('postgres_changes', { event: '*', schema: 'public', table }, callback)
    .subscribe()
}
