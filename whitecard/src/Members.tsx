/* Area personale: impegni (con invio al calendario) ed elenco iscritti per gli amministratori. */
import { AnimatePresence, motion } from 'framer-motion'
import { CalendarPlus, Copy, Download, Loader2, MapPin, Plus, Search, Trash2, Users } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { backend, type Member, type User, type WEvent } from './backend'
import { buildIcs, downloadFile, googleCalendarUrl, whenLabel } from './calendar'
import { fullName } from './model'
import { Field, Toggle, haptic } from './ui'

const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10) }
const H3 = ({ children }: { children: string }) => <h3 className="px-1 pt-2 text-xs font-semibold uppercase tracking-wider text-slate-400">{children}</h3>

/* ---------------- Impegni ---------------- */
export function EventsPanel({ user, say }: { user: User; say: (m: string) => void }) {
  const [events, setEvents] = useState<WEvent[] | null>(null)
  const [error, setError] = useState(false)
  const [adding, setAdding] = useState(false)
  useEffect(() => { backend.listEvents().then(setEvents).catch(() => { setError(true); setEvents([]) }) }, [])

  const now = Date.now() - 12 * 3600e3
  const upcoming = (events ?? []).filter(e => new Date(e.ends_at || e.starts_at).getTime() >= now)
  const past = (events ?? []).filter(e => new Date(e.ends_at || e.starts_at).getTime() < now)
  const google = user.provider === 'google' || /@(gmail|googlemail)\.com$/i.test(user.email)

  const remove = async (e: WEvent) => {
    haptic(10); setEvents(v => v?.filter(x => x.id !== e.id) ?? v)
    try { await backend.deleteEvent(e.id); say('Impegno eliminato') } catch { setEvents(v => v ? [...v, e].sort((a, b) => a.starts_at.localeCompare(b.starts_at)) : v); say('Eliminazione non riuscita') }
  }

  if (!events) return <div className="grid h-32 place-items-center"><Loader2 className="size-5 animate-spin text-slate-400" /></div>
  return (
    <div className="space-y-3">
      {error && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">Impegni non disponibili: l’amministratore deve aggiornare il database (supabase/schema.sql).</p>}

      <AnimatePresence initial={false}>
        {adding
          ? <EventForm key="form" onCancel={() => setAdding(false)} onSaved={ev => { setEvents(v => [...(v ?? []), ev].sort((a, b) => a.starts_at.localeCompare(b.starts_at))); setAdding(false); say('Impegno salvato') }} />
          : <motion.button key="add" initial={{ opacity: 0 }} animate={{ opacity: 1 }} whileTap={{ scale: 0.98 }} onClick={() => setAdding(true)} disabled={error}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl font-semibold text-white disabled:opacity-40" style={{ background: 'var(--accent)' }}>
              <Plus className="size-4" />Nuovo impegno
            </motion.button>}
      </AnimatePresence>

      {upcoming.length === 0 && !adding && <p className="px-1 py-4 text-center text-sm text-slate-500">Nessun impegno in programma.</p>}
      {upcoming.map(e => <EventRow key={e.id} e={e} email={google ? user.email : undefined} onDelete={() => remove(e)} />)}

      {upcoming.length > 1 && (
        <button onClick={() => downloadFile(buildIcs(upcoming), 'text/calendar;charset=utf-8', 'impegni-whitecard.ics')}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-medium text-slate-600 active:bg-slate-100">
          <Download className="size-4" />Scarica tutti per Calendario Apple / Outlook (.ics)
        </button>
      )}
      {past.length > 0 && (<><H3>Passati</H3>{past.slice(-5).reverse().map(e => <EventRow key={e.id} e={e} past onDelete={() => remove(e)} />)}</>)}
      <p className="px-1 text-xs text-slate-500">
        {google ? `“Google Calendar” apre l’evento già compilato nel calendario di ${user.email}: conferma con Salva.` : 'Usa “.ics” per aggiungerlo al calendario del telefono (Apple, Outlook, Google).'}
      </p>
    </div>
  )
}

function EventRow({ e, email, past, onDelete }: { e: WEvent; email?: string; past?: boolean; onDelete: () => void }) {
  return (
    <motion.div layout initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`rounded-2xl bg-white p-3 ring-1 ring-slate-200 ${past ? 'opacity-60' : ''}`}>
      <div className="flex items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] font-semibold text-slate-900">{e.title}</span>
          <span className="block text-xs font-medium" style={{ color: 'var(--accent-ink)' }}>{whenLabel(e)}</span>
          {e.location && <span className="mt-0.5 flex items-center gap-1 text-xs text-slate-500"><MapPin className="size-3" />{e.location}</span>}
          {e.notes && <span className="mt-1 block whitespace-pre-line text-xs text-slate-500">{e.notes}</span>}
        </span>
        <button onClick={onDelete} aria-label={`Elimina ${e.title}`} className="grid size-10 shrink-0 place-items-center rounded-xl text-slate-400 active:bg-rose-50 active:text-rose-600"><Trash2 className="size-4" /></button>
      </div>
      {!past && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <a href={googleCalendarUrl(e, email)} target="_blank" rel="noopener" className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-[13px] font-semibold text-slate-700 active:bg-slate-200">
            <CalendarPlus className="size-4" />Google Calendar
          </a>
          <button onClick={() => downloadFile(buildIcs([e]), 'text/calendar;charset=utf-8', `${e.title.replace(/[^\w-]+/g, '-').slice(0, 40) || 'impegno'}.ics`)}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-[13px] font-semibold text-slate-700 active:bg-slate-200">
            <Download className="size-4" />Apple / Outlook
          </button>
        </div>
      )}
    </motion.div>
  )
}

function EventForm({ onSaved, onCancel }: { onSaved: (e: WEvent) => void; onCancel: () => void }) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(today())
  const [allDay, setAllDay] = useState(false)
  const [from, setFrom] = useState('10:00')
  const [to, setTo] = useState('11:00')
  const [location, setLocation] = useState('')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const submit = async (ev: FormEvent) => {
    ev.preventDefault(); setErr('')
    if (!title.trim()) return setErr('Scrivi un titolo.')
    if (!date) return setErr('Scegli una data.')
    const start = new Date(allDay ? `${date}T00:00` : `${date}T${from}`)
    const end = allDay ? null : to ? new Date(`${date}T${to}`) : null
    if (end && end <= start) return setErr('L’ora di fine deve essere dopo l’inizio.')
    setBusy(true)
    try { onSaved(await backend.addEvent({ title: title.trim(), starts_at: start.toISOString(), ends_at: end?.toISOString() ?? null, all_day: allDay, location: location.trim(), notes: notes.trim() })) }
    catch { setErr('Salvataggio non riuscito. Riprova.') } finally { setBusy(false) }
  }
  const timeCls = 'h-12 w-full rounded-xl border border-slate-200 bg-white px-3 text-[16px] outline-none focus:border-slate-900 focus:ring-4 focus:ring-slate-900/10'
  return (
    <motion.form onSubmit={submit} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="space-y-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
      <Field label="Titolo" value={title} onChange={setTitle} placeholder="Es. Incontro con distributore" />
      <label className="block"><span className="mb-1.5 block text-[13px] font-medium text-slate-600">Data</span>
        <input type="date" value={date} onChange={e => setDate(e.target.value)} className={timeCls} /></label>
      <div className="flex items-center justify-between px-1"><span className="text-[15px] font-medium text-slate-800">Tutto il giorno</span><Toggle on={allDay} onChange={setAllDay} label="Tutto il giorno" /></div>
      {!allDay && (
        <div className="grid grid-cols-2 gap-2">
          <label className="block"><span className="mb-1.5 block text-[13px] font-medium text-slate-600">Dalle</span><input type="time" value={from} onChange={e => setFrom(e.target.value)} className={timeCls} /></label>
          <label className="block"><span className="mb-1.5 block text-[13px] font-medium text-slate-600">Alle</span><input type="time" value={to} onChange={e => setTo(e.target.value)} className={timeCls} /></label>
        </div>
      )}
      <Field label="Luogo (facoltativo)" value={location} onChange={setLocation} placeholder="Es. Etna Comics, Catania" />
      <Field label="Note (facoltative)" value={notes} onChange={setNotes} multiline />
      {err && <p className="text-sm text-rose-700">{err}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancel} className="h-12 rounded-xl bg-slate-100 font-semibold text-slate-700">Annulla</button>
        <button disabled={busy} className="flex h-12 items-center justify-center gap-2 rounded-xl font-semibold text-white disabled:opacity-60" style={{ background: 'var(--accent)' }}>
          {busy && <Loader2 className="size-4 animate-spin" />}Salva
        </button>
      </div>
    </motion.form>
  )
}

/* ---------------- Iscritti (solo amministratori) ---------------- */
const csvCell = (v: string) => /[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v

export function MembersPanel({ say, copy }: { say: (m: string) => void; copy: (t: string) => Promise<boolean> }) {
  const [rows, setRows] = useState<Member[] | null>(null)
  const [error, setError] = useState(false)
  const [q, setQ] = useState('')
  const [onlyNews, setOnlyNews] = useState(false)
  useEffect(() => { backend.listMembers().then(setRows).catch(() => { setError(true); setRows([]) }) }, [])

  const list = useMemo(() => (rows ?? []).filter(r => (!onlyNews || r.newsletter) &&
    `${r.email} ${r.name} ${r.card ? fullName(r.card.profile) + ' ' + r.card.profile.role + ' ' + r.card.profile.company : ''}`.toLowerCase().includes(q.trim().toLowerCase())), [rows, q, onlyNews])
  const subscribers = (rows ?? []).filter(r => r.newsletter)

  const exportCsv = () => {
    const head = ['Nome', 'Email', 'Mailing list', 'Ruolo', 'Azienda', 'Telefono', 'Email card', 'Sito', 'Link card', 'Accesso', 'Registrato il']
    const base = location.origin + location.pathname + '?c='
    const lines = list.map(r => {
      const p = r.card?.profile
      return [p ? fullName(p) : r.name, r.email, r.newsletter ? 'sì' : 'no', p?.role ?? '', p?.company ?? '', p?.phone ?? '', p?.email ?? '', p?.website ?? '',
        r.published && r.slug ? base + r.slug : '', r.provider === 'google' ? 'Google' : 'Email', r.created_at ? new Date(r.created_at).toLocaleDateString('it-IT') : '']
        .map(v => csvCell(String(v))).join(';')
    })
    downloadFile('﻿' + [head.join(';'), ...lines].join('\r\n'), 'text/csv;charset=utf-8', `iscritti-whitecard-${today()}.csv`)
    say('Elenco scaricato')
  }

  if (!rows) return <div className="grid h-32 place-items-center"><Loader2 className="size-5 animate-spin text-slate-400" /></div>
  if (error) return <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">Elenco non disponibile: aggiorna il database con supabase/schema.sql.</p>
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200"><p className="font-display text-2xl font-bold">{rows.length}</p><p className="text-xs text-slate-500">account</p></div>
        <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200"><p className="font-display text-2xl font-bold">{subscribers.length}</p><p className="text-xs text-slate-500">iscritti alla mailing list</p></div>
      </div>
      <div className="grid grid-cols-2 gap-2">
        <button onClick={async () => { say(subscribers.length ? (await copy(subscribers.map(r => r.email).join(', ')) ? `${subscribers.length} email copiate` : 'Copia non riuscita') : 'Nessun iscritto alla mailing list') }}
          className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-[13px] font-semibold text-slate-700 active:bg-slate-200"><Copy className="size-4" />Copia email iscritti</button>
        <button onClick={exportCsv} className="flex h-11 items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-[13px] font-semibold text-slate-700 active:bg-slate-200"><Download className="size-4" />Scarica CSV</button>
      </div>
      <label className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 focus-within:border-slate-900">
        <Search className="size-4 text-slate-400" /><input value={q} onChange={e => setQ(e.target.value)} placeholder="Cerca nome, email, ruolo…" className="h-full min-w-0 flex-1 bg-transparent text-[16px] outline-none" />
      </label>
      <div className="flex items-center justify-between px-1"><span className="text-sm text-slate-700">Solo iscritti alla mailing list</span><Toggle on={onlyNews} onChange={setOnlyNews} label="Solo iscritti alla mailing list" /></div>
      {list.length === 0 && <p className="flex flex-col items-center gap-2 py-6 text-sm text-slate-500"><Users className="size-5" />Nessun risultato</p>}
      {list.map(r => {
        const p = r.card?.profile, name = p && fullName(p) !== 'Nome Cognome' ? fullName(p) : r.name || r.email
        return (
          <div key={r.user_id} className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <p className="truncate text-[15px] font-semibold text-slate-900">{name}</p>
            <p className="truncate text-xs text-slate-500">{r.email}{p?.role ? ` · ${p.role}` : ''}{p?.phone ? ` · ${p.phone}` : ''}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5 text-[11px] font-medium">
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{r.provider === 'google' ? 'Google' : 'Email'}</span>
              {r.newsletter && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">Mailing list</span>}
              {r.published && r.slug && <a href={`?c=${r.slug}`} target="_blank" rel="noopener" className="rounded-full bg-sky-50 px-2 py-0.5 text-sky-700">Card pubblica ↗</a>}
              {r.created_at && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-500">dal {new Date(r.created_at).toLocaleDateString('it-IT')}</span>}
            </div>
          </div>
        )
      })}
    </div>
  )
}
