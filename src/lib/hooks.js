import { useState, useEffect, useCallback } from 'react'
import { supabase } from './supabase'
const isSupabaseConnected = true

// ── LOCAL STORAGE FALLBACK ────────────────────────────────────────────────────
export function useLS(key, init) {
  const [val, setVal] = useState(() => {
    try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : init } catch { return init }
  })
  useEffect(() => { localStorage.setItem(key, JSON.stringify(val)) }, [key, val])
  return [val, setVal]
}

// ── DROP-IN SUPABASE SYNC (same [data,setData] API as useLS) ──────────────────
// Loads from Supabase on mount, subscribes to realtime, and mirrors every
// setData write back to Supabase. Use for data shared between admin & worker.
export function useShared(table, init = []) {
  const [data, setDataRaw] = useState(init)

  // initial load
  useEffect(() => {
    let alive = true
    supabase.from(table).select('*').then(({ data: rows, error }) => {
      if (alive && !error && rows) setDataRaw(rows)
    })
    return () => { alive = false }
  }, [table])

  // realtime
  useEffect(() => {
    const channel = supabase.channel(`${table}_rt`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, payload => {
        if (payload.eventType === 'INSERT') setDataRaw(p => p.some(r=>r.id===payload.new.id) ? p : [...p, payload.new])
        if (payload.eventType === 'UPDATE') setDataRaw(p => p.map(r => r.id === payload.new.id ? payload.new : r))
        if (payload.eventType === 'DELETE') setDataRaw(p => p.filter(r => r.id !== payload.old.id))
      })
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [table])

  // setData that also persists the diff to Supabase
  const setData = useCallback((updater) => {
    setDataRaw(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater
      try {
        const prevById = Object.fromEntries(prev.filter(r=>r.id!=null).map(r => [r.id, r]))
        const nextIds = new Set(next.filter(r=>r.id!=null).map(r=>r.id))
        // inserts + updates
        for (const row of next) {
          const isTempId = typeof row.id === 'number' && row.id > 1e12 // Date.now()-style temp id
          const before = row.id!=null ? prevById[row.id] : undefined
          if (row.id == null || isTempId || !before) {
            // new row → insert without the temp/missing id, let Supabase assign
            const { id, ...rest } = row
            supabase.from(table).insert(rest).select().single()
              .then(({ data: saved, error }) => {
                if (saved) setDataRaw(p => {
                  // replace the temp/idless row with the saved one (match by reference fields)
                  const idx = p.findIndex(r => r === row || (r.id===row.id))
                  if (idx === -1) return p.some(r=>r.id===saved.id) ? p : [...p, saved]
                  const copy = [...p]; copy[idx] = saved; return copy
                })
              })
          } else if (JSON.stringify(before) !== JSON.stringify(row)) {
            supabase.from(table).update(row).eq('id', row.id)
          }
        }
        // deletes
        for (const row of prev) if (row.id!=null && !nextIds.has(row.id)) supabase.from(table).delete().eq('id', row.id)
      } catch (e) { console.error(`useShared(${table}) sync:`, e) }
      return next
    })
  }, [table])

  return [data, setData]
}

export function useSupabaseTable(table, localKey, localInit, orderBy = 'id') {
  const [data, setData] = useLS(localKey, localInit)
  const [loading, setLoading] = useState(false)
  const [synced, setSynced] = useState(false)

  // Load from Supabase on mount
  useEffect(() => {
    if (!isSupabaseConnected) return
    setLoading(true)
    supabase.from(table).select('*').order(orderBy)
      .then(({ data: rows, error }) => {
        if (!error && rows) { setData(rows); setSynced(true) }
        setLoading(false)
      })
  }, [table])

  // Realtime subscription
  useEffect(() => {
    if (!isSupabaseConnected) return
    const channel = supabase.channel(`${table}_changes`)
      .on('postgres_changes', { event: '*', schema: 'public', table }, payload => {
        if (payload.eventType === 'INSERT') setData(p => [...p, payload.new])
        if (payload.eventType === 'UPDATE') setData(p => p.map(r => r.id === payload.new.id ? payload.new : r))
        if (payload.eventType === 'DELETE') setData(p => p.filter(r => r.id !== payload.old.id))
      })
      .subscribe()
    return () => supabase.removeChannel(channel)
  }, [table])

  const insert = useCallback(async (row) => {
    if (isSupabaseConnected) {
      const { data: newRow, error } = await supabase.from(table).insert(row).select().single()
      if (!error && newRow) return newRow
    }
    // Fallback: local only
    const newRow = { ...row, id: data.length ? Math.max(...data.map(x => x.id)) + 1 : 1, created_at: new Date().toISOString() }
    setData(p => [...p, newRow])
    return newRow
  }, [table, data])

  const update = useCallback(async (id, updates) => {
    setData(p => p.map(r => r.id === id ? { ...r, ...updates } : r))
    if (isSupabaseConnected) {
      await supabase.from(table).update(updates).eq('id', id)
    }
  }, [table])

  const remove = useCallback(async (id) => {
    setData(p => p.filter(r => r.id !== id))
    if (isSupabaseConnected) {
      await supabase.from(table).delete().eq('id', id)
    }
  }, [table])

  return { data, setData, loading, synced, insert, update, remove }
}
