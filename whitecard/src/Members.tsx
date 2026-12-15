/* Area personale: eventi (con invio al calendario) ed elenco iscritti per gli amministratori. */
import { AnimatePresence, motion } from 'framer-motion'
import { BookUser, CalendarPlus, ChevronLeft, ChevronRight, Copy, Download, Eye, Loader2, Mail, MapPin, Phone, Plus, Search, Trash2, UserCheck, Users } from 'lucide-react'
import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { backend, type Friend, type Member, type NewEvent, type Role, type Stats, type User, type WEvent } from './backend'

export const ROLE_LABEL: Record<Role, string> = { founder: 'Socio fondatore', staff: 'Staff', user: 'Utente' }
const ROLE_CLS: Record<Role, string> = { founder: 'bg-rose-50 text-rose-700', staff: 'bg-violet-50 text-violet-700', user: 'bg-slate-100 text-slate-600' }
import { initials } from './CardView'
import { buildIcs, downloadFile, googleCalendarUrl, whenLabel } from './calendar'
import { cleanPhone, fullName } from './model'
import { Field, Toggle, haptic } from './ui'

const today = () => { const d = new Date(); d.setMinutes(d.getMinutes() - d.getTimezoneOffset()); return d.toISOString().slice(0, 10) }
const H3 = ({ children }: { children: string }) => <h3 className="px-1 pt-2 text-xs font-semibold uppercase tracking-wider text-slate-400">{children}</h3>

/* ---------------- Eventi ---------------- */
export function EventsPanel({ user, say }: { user: User; say: (m: string) => void }) {
  const [events, setEvents] = useState<WEvent[] | null>(null)
  const [error, setError] = useState(false)
  const [adding, setAdding] = useState(false)
  const [day, setDay] = useState<string | null>(null)
  useEffect(() => { backend.listEvents().then(setEvents).catch(() => { setError(true); setEvents([]) }) }, [])

  const now = Date.now() - 12 * 3600e3
  const upcoming = (events ?? []).filter(e => new Date(e.ends_at || e.starts_at).getTime() >= now)
  const past = (events ?? []).filter(e => new Date(e.ends_at || e.starts_at).getTime() < now)
  const shown = day ? (events ?? []).filter(e => dayKey(e.starts_at) === day) : upcoming
  const google = user.provider === 'google' || /@(gmail|googlemail)\.com$/i.test(user.email)

  const remove = async (e: WEvent) => {
    haptic(10); setEvents(v => v?.filter(x => x.id !== e.id) ?? v)
    try { await backend.deleteEvent(e.id); say('Evento eliminato') } catch { setEvents(v => v ? [...v, e].sort((a, b) => a.starts_at.localeCompare(b.starts_at)) : v); say('Eliminazione non riuscita') }
  }

  if (!events) return <div className="grid h-32 place-items-center"><Loader2 className="size-5 animate-spin text-slate-400" /></div>
  return (
    <div className="space-y-3">
      {error && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">Eventi non disponibili: l’amministratore deve aggiornare il database (supabase/schema.sql).</p>}

      <AnimatePresence initial={false}>
        {adding
          ? <EventForm key="form" invite defaultDate={day ?? undefined} onCancel={() => setAdding(false)} onSubmit={async (e, guests) => {
              const ev = await backend.addEvent(e); setEvents(v => [...(v ?? []), ev].sort((a, b) => a.starts_at.localeCompare(b.starts_at))); setAdding(false)
              if (guests.length) { location.href = inviteMailto(ev, guests); say(`Evento salvato: invia l’email a ${guests.length} invitat${guests.length > 1 ? 'i' : 'o'}`) } else say('Evento salvato')
            }} />
          : <motion.button key="add" initial={{ opacity: 0 }} animate={{ opacity: 1 }} whileTap={{ scale: 0.98 }} onClick={() => setAdding(true)} disabled={error}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl font-semibold text-white disabled:opacity-40" style={{ background: 'var(--accent)' }}>
              <Plus className="size-4" />Nuovo evento
            </motion.button>}
      </AnimatePresence>

      <MiniCalendar events={events} day={day} onDay={setDay} />
      {day && <button onClick={() => setDay(null)} className="w-full text-center text-xs font-medium text-slate-500 underline-offset-2 hover:underline">Mostra tutti gli eventi</button>}
      {shown.length === 0 && !adding && <p className="px-1 py-4 text-center text-sm text-slate-500">{day ? 'Nessun evento in questo giorno.' : 'Nessun evento in programma.'}</p>}
      {shown.map(e => <EventRow key={e.id} e={e} past={new Date(e.ends_at || e.starts_at).getTime() < now} email={google ? user.email : undefined} onDelete={() => remove(e)} />)}

      {upcoming.length > 1 && (
        <button onClick={() => downloadFile(buildIcs(upcoming), 'text/calendar;charset=utf-8', 'eventi-whitecard.ics')}
          className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-medium text-slate-600 active:bg-slate-100">
          <Download className="size-4" />Scarica tutti per Calendario Apple / Outlook (.ics)
        </button>
      )}
      {past.length > 0 && !day && (<><H3>Passati</H3>{past.slice(-5).reverse().map(e => <EventRow key={e.id} e={e} past onDelete={() => remove(e)} />)}</>)}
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
          {e.assigned_by_name && <span className="mt-1 inline-block rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">Assegnato da {e.assigned_by_name}</span>}
          {e.notes && <span className="mt-1 block whitespace-pre-line text-xs text-slate-500">{e.notes}</span>}
        </span>
        <button onClick={onDelete} aria-label={`Elimina ${e.title}`} className="grid size-10 shrink-0 place-items-center rounded-xl text-slate-400 active:bg-rose-50 active:text-rose-600"><Trash2 className="size-4" /></button>
      </div>
      {!past && (
        <div className="mt-2 grid grid-cols-2 gap-2">
          <a href={googleCalendarUrl(e, email)} target="_blank" rel="noopener" className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-[13px] font-semibold text-slate-700 active:bg-slate-200">
            <CalendarPlus className="size-4" />Google Calendar
          </a>
          <button onClick={() => downloadFile(buildIcs([e]), 'text/calendar;charset=utf-8', `${e.title.replace(/[^\w-]+/g, '-').slice(0, 40) || 'evento'}.ics`)}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-[13px] font-semibold text-slate-700 active:bg-slate-200">
            <Download className="size-4" />Apple / Outlook
          </button>
        </div>
      )}
    </motion.div>
  )
}

/* ---- Agenda: mini calendario del mese, con un punto nei giorni che hanno eventi ---- */
const dayKey = (iso: string) => { const d = new Date(iso); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}` }
function MiniCalendar({ events, day, onDay }: { events: WEvent[]; day: string | null; onDay: (d: string | null) => void }) {
  const [m, setM] = useState(() => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), 1) })
  const busy = useMemo(() => { const c: Record<string, number> = {}; events.forEach(e => { const k = dayKey(e.starts_at); c[k] = (c[k] ?? 0) + 1 }); return c }, [events])
  const lead = (m.getDay() + 6) % 7, days = new Date(m.getFullYear(), m.getMonth() + 1, 0).getDate(), todayK = dayKey(new Date().toISOString())
  const shift = (n: number) => setM(new Date(m.getFullYear(), m.getMonth() + n, 1))
  return (
    <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
      <div className="mb-2 flex items-center justify-between">
        <button onClick={() => shift(-1)} aria-label="Mese precedente" className="grid size-9 place-items-center rounded-lg text-slate-500 active:bg-slate-100"><ChevronLeft className="size-4" /></button>
        <span className="text-sm font-semibold capitalize text-slate-800">{m.toLocaleDateString('it-IT', { month: 'long', year: 'numeric' })}</span>
        <button onClick={() => shift(1)} aria-label="Mese successivo" className="grid size-9 place-items-center rounded-lg text-slate-500 active:bg-slate-100"><ChevronRight className="size-4" /></button>
      </div>
      <div className="grid grid-cols-7 gap-y-1 text-center text-[11px]">
        {['L', 'M', 'M', 'G', 'V', 'S', 'D'].map((d, i) => <span key={i} className="pb-1 font-medium text-slate-400">{d}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={'x' + i} />)}
        {Array.from({ length: days }, (_, i) => {
          const k = `${m.getFullYear()}-${String(m.getMonth() + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`, n = busy[k], sel = day === k
          return (
            <button key={k} onClick={() => onDay(sel ? null : k)} aria-label={`${i + 1}${n ? `, ${n} eventi` : ''}`}
              className={`relative mx-auto grid size-9 place-items-center rounded-full text-[13px] ${sel ? 'font-semibold text-white' : k === todayK ? 'font-semibold text-slate-900 ring-1 ring-slate-300' : 'text-slate-700'}`}
              style={sel ? { background: 'var(--accent)' } : undefined}>
              {i + 1}
              {n && !sel ? <span className="absolute bottom-1 size-1.5 rounded-full" style={{ background: 'var(--accent)' }} /> : null}
            </button>
          )
        })}
      </div>
    </div>
  )
}

/* Invito via email: si apre l'app di posta con gli amici in Ccn e il link per aggiungere l'evento a Google Calendar. */
function inviteMailto(e: WEvent, guests: string[]) {
  const body = [`Ciao! Ti invito a: ${e.title}`, `Quando: ${whenLabel(e)}`, e.location && `Dove: ${e.location}`, e.notes && `\n${e.notes}`, `\nAggiungilo al calendario: ${googleCalendarUrl(e)}`].filter(Boolean).join('\n')
  return `mailto:?bcc=${guests.map(encodeURIComponent).join(',')}&subject=${encodeURIComponent('Invito: ' + e.title)}&body=${encodeURIComponent(body)}`
}

function EventForm({ onSubmit, onCancel, submitLabel = 'Salva', invite, defaultDate }: { onSubmit: (e: NewEvent, guests: string[]) => Promise<void>; onCancel: () => void; submitLabel?: string; invite?: boolean; defaultDate?: string }) {
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(defaultDate ?? today())
  const [friends, setFriends] = useState<{ name: string; email: string }[]>([])
  const [guests, setGuests] = useState<string[]>([])
  const [extra, setExtra] = useState('')
  useEffect(() => {
    if (invite) backend.listFriends().then(r => setFriends(r.flatMap(f => f.card?.profile.email ? [{ name: fullName(f.card.profile), email: f.card.profile.email }] : []))).catch(() => {})
  }, [invite])
  const toggleGuest = (m: string) => setGuests(g => g.includes(m) ? g.filter(x => x !== m) : [...g, m])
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
    const all = [...new Set([...guests, ...extra.split(/[\s,;]+/).filter(m => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(m))])]
    const note = [notes.trim(), all.length ? `Invitati: ${all.join(', ')}` : ''].filter(Boolean).join('\n')
    try { await onSubmit({ title: title.trim(), starts_at: start.toISOString(), ends_at: end?.toISOString() ?? null, all_day: allDay, location: location.trim(), notes: note }, all) }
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
      {invite && (
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-slate-600">Invita amici via email</span>
          {friends.length > 0
            ? <div className="flex flex-wrap gap-1.5">{friends.map(f => (
                <button type="button" key={f.email} onClick={() => toggleGuest(f.email)} aria-pressed={guests.includes(f.email)}
                  className={`h-9 rounded-full px-3 text-[13px] font-medium ${guests.includes(f.email) ? 'text-white' : 'bg-slate-100 text-slate-700'}`}
                  style={guests.includes(f.email) ? { background: 'var(--accent)' } : undefined}>{f.name}</button>))}</div>
            : <p className="text-xs text-slate-500">Nessun amico con email in card: puoi scriverle qui sotto.</p>}
          <div className="mt-2"><Field label="Altre email (separate da virgola)" value={extra} onChange={setExtra} type="email" inputMode="email" placeholder="nome@esempio.it" /></div>
        </div>
      )}
      {err && <p className="text-sm text-rose-700">{err}</p>}
      <div className="grid grid-cols-2 gap-2">
        <button type="button" onClick={onCancel} className="h-12 rounded-xl bg-slate-100 font-semibold text-slate-700">Annulla</button>
        <button disabled={busy} className="flex h-12 items-center justify-center gap-2 rounded-xl font-semibold text-white disabled:opacity-60" style={{ background: 'var(--accent)' }}>
          {busy && <Loader2 className="size-4 animate-spin" />}{submitLabel}
        </button>
      </div>
    </motion.form>
  )
}

/* ---------------- Iscritti (solo amministratori) ---------------- */
const TAGS = ['editor', 'localizzazione', 'comunicazione', 'marketing'] as const
const ROLE_ORDER: Record<Role, number> = { founder: 0, staff: 1, user: 2 }
const fmtDate = (d?: string | null) => d ? new Date(d).toLocaleDateString('it-IT') : ''
const csvCell = (v: string) => /[";\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v

export function MembersPanel({ user, say, copy }: { user: User; say: (m: string) => void; copy: (t: string) => Promise<boolean> }) {
  const [assignTo, setAssignTo] = useState<string | null>(null)
  const [rows, setRows] = useState<Member[] | null>(null)
  const [error, setError] = useState(false)
  const [q, setQ] = useState('')
  const [onlyNews, setOnlyNews] = useState(false)
  const [roleF, setRoleF] = useState<Role | 'all'>('all')
  const [invite, setInvite] = useState('')
  const [tagF, setTagF] = useState<string | null>(null)
  const toggleTag = async (r: Member, t: string) => {
    const cur = r.tags ?? [], next = cur.includes(t) ? cur.filter(x => x !== t) : [...cur, t]
    try { await backend.setTags(r.user_id, next); setRows(rs => (rs ?? []).map(x => x.user_id === r.user_id ? { ...x, tags: next } : x)) }
    catch { say('Operazione non riuscita: aggiorna il database (aggiornamento-rubrica-tag.sql)') }
  }
  const reload = () => backend.listMembers().then(setRows)
  const setRole = async (email: string, role: Role, label: string) => {
    try { await backend.setRole(email, role); await reload(); say(label) } catch { say('Operazione non riuscita: aggiorna il database (aggiornamento-ruoli.sql)') }
  }
  useEffect(() => { backend.listMembers().then(setRows).catch(() => { setError(true); setRows([]) }) }, [])

  const list = useMemo(() => (rows ?? []).filter(r => (!onlyNews || r.newsletter) && (roleF === 'all' || (r.role ?? 'user') === roleF) && (!tagF || (r.tags ?? []).includes(tagF)) &&
    `${r.email} ${r.name} ${r.card ? fullName(r.card.profile) + ' ' + r.card.profile.role + ' ' + r.card.profile.company : ''}`.toLowerCase().includes(q.trim().toLowerCase())).sort((a, b) => ROLE_ORDER[a.role ?? 'user'] - ROLE_ORDER[b.role ?? 'user']), [rows, q, onlyNews, roleF, tagF])
  const subscribers = (rows ?? []).filter(r => r.newsletter)

  const exportCsv = () => {
    const head = ['Nome', 'Email', 'Ruolo', 'Tag', 'Mailing list', 'Qualifica', 'Azienda', 'Telefono', 'Email card', 'Sito', 'Link card', 'Accesso con', 'Registrato il', 'Ultimo accesso']
    const base = location.origin + location.pathname + '?c='
    const lines = list.map(r => {
      const p = r.card?.profile
      return [p ? fullName(p) : r.name, r.email, ROLE_LABEL[r.role ?? 'user'], (r.tags ?? []).join(', '), r.newsletter ? 'sì' : 'no', p?.role ?? '', p?.company ?? '', p?.phone ?? '', p?.email ?? '', p?.website ?? '',
        r.published && r.slug ? base + r.slug : '', r.provider === 'google' ? 'Google' : 'Email', fmtDate(r.created_at), fmtDate(r.last_seen)]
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
      <form onSubmit={e => { e.preventDefault(); const m = invite.trim().toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(m)) return say('Email non valida'); setInvite(''); setRole(m, 'staff', `${m} è staff (anche se si registra dopo)`) }}
        className="flex gap-2">
        <input value={invite} onChange={e => setInvite(e.target.value)} type="email" placeholder="Email dipendente da abilitare" className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-[16px] outline-none focus:border-slate-900" />
        <button className="h-11 shrink-0 rounded-xl bg-slate-900 px-4 text-sm font-semibold text-white">Abilita staff</button>
      </form>
      <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
        {(['all', 'founder', 'staff', 'user'] as const).map(v => (
          <button key={v} onClick={() => setRoleF(v)} className={`h-9 shrink-0 rounded-full px-3 text-[13px] font-semibold ${roleF === v ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>
            {v === 'all' ? 'Tutti' : v === 'founder' ? 'Fondatori' : v === 'staff' ? 'Staff' : 'Utenti'} {(rows ?? []).filter(r => v === 'all' || (r.role ?? 'user') === v).length}
          </button>
        ))}
      </div>
      {roleF !== 'user' && <div className="flex gap-1.5 overflow-x-auto [scrollbar-width:none]">
        {TAGS.map(t => (
          <button key={t} onClick={() => setTagF(tagF === t ? null : t)} className={`h-8 shrink-0 rounded-full px-3 text-xs font-semibold capitalize ${tagF === t ? 'text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`} style={tagF === t ? { background: 'var(--accent)' } : undefined}>
            #{t} {(rows ?? []).filter(r => (r.tags ?? []).includes(t)).length}
          </button>
        ))}
      </div>}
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
              <span className={`rounded-full px-2 py-0.5 ${ROLE_CLS[r.role ?? 'user']}`}>{ROLE_LABEL[r.role ?? 'user']}</span>
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-600">{r.provider === 'google' ? 'Google' : 'Email'}</span>
              {r.newsletter && <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-emerald-700">Mailing list</span>}
              {r.published && r.slug && <a href={`?c=${r.slug}`} target="_blank" rel="noopener" className="rounded-full bg-sky-50 px-2 py-0.5 text-sky-700">Card pubblica ↗</a>}
              {r.created_at && <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-500">dal {fmtDate(r.created_at)}</span>}
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-slate-500">{r.last_seen ? `ultimo accesso ${fmtDate(r.last_seen)}` : 'mai entrato'}</span>
            </div>
            {r.role === 'staff' && <div className="mt-2 flex flex-wrap gap-1.5">
              {TAGS.map(t => { const on = (r.tags ?? []).includes(t); return (
                <button key={t} onClick={() => toggleTag(r, t)} aria-pressed={on} className={`h-7 rounded-full px-2.5 text-xs font-semibold capitalize ${on ? 'text-white' : 'bg-slate-50 text-slate-500 ring-1 ring-slate-200'}`} style={on ? { background: 'var(--accent)' } : undefined}>{t}</button>
              ) })}
            </div>}
            {r.role !== 'founder' && (
              <button onClick={() => setRole(r.email, r.role === 'staff' ? 'user' : 'staff', r.role === 'staff' ? `${name} non è più staff` : `${name} ora è staff`)}
                className="mt-2 h-9 w-full rounded-xl text-[13px] font-semibold text-slate-600 ring-1 ring-slate-200 active:bg-slate-50">
                {r.role === 'staff' ? 'Rimuovi da staff' : 'Rendi staff'}
              </button>
            )}
            {assignTo === r.user_id
              ? <div className="mt-3"><EventForm submitLabel="Assegna" onCancel={() => setAssignTo(null)} onSubmit={async e => { await backend.assignEvent(r.user_id, e, user.name || user.email); setAssignTo(null); say(`Evento assegnato a ${name}`) }} /></div>
              : <button onClick={() => setAssignTo(r.user_id)} className="mt-2 flex h-10 w-full items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-[13px] font-semibold text-slate-700 active:bg-slate-200"><CalendarPlus className="size-4" />Assegna evento</button>}
          </div>
        )
      })}
    </div>
  )
}

/* ---------------- Amici ---------------- */
export function FriendsPanel({ say }: { say: (m: string) => void }) {
  const [rows, setRows] = useState<Friend[] | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => { backend.listFriends().then(setRows).catch(() => { setError(true); setRows([]) }) }, [])
  const remove = async (f: Friend, name: string) => {
    setRows(v => v?.filter(x => x.user_id !== f.user_id) ?? v)
    try { await backend.removeFriend(f.user_id); say(`${name} rimosso dagli amici`) } catch { setRows(v => v ? [f, ...v] : v); say('Non è stato possibile rimuoverlo') }
  }
  if (!rows) return <div className="grid h-32 place-items-center"><Loader2 className="size-5 animate-spin text-slate-400" /></div>
  if (error) return <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">Amici non disponibili: l’amministratore deve aggiornare il database (supabase/aggiornamento-amici-statistiche.sql).</p>
  return (
    <div className="space-y-3">
      {rows.length === 0 && (
        <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
          <span className="grid size-12 place-items-center rounded-2xl bg-slate-100 text-slate-500"><UserCheck className="size-5" /></span>
          <p className="text-[15px] font-semibold text-slate-800">Ancora nessun amico</p>
          <p className="text-sm text-slate-500">Quando apri la card di qualcuno che usa whitecard (QR, NFC o link), premi “Aggiungi agli amici”: comparirete qui a vicenda.</p>
        </div>
      )}
      {rows.map(f => {
        const p = f.card?.profile, name = p ? fullName(p) : 'Utente whitecard', tel = p ? cleanPhone(p.phone) : ''
        return (
          <motion.div layout key={f.user_id} className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <div className="flex items-center gap-3">
              {p?.avatar ? <img src={p.avatar} alt="" className="size-12 shrink-0 rounded-full object-cover" referrerPolicy="no-referrer" />
                : <span className="grid size-12 shrink-0 place-items-center rounded-full font-display font-bold text-white" style={{ background: f.card?.theme.color || '#64748b' }}>{p ? initials(p.firstName, p.lastName) : '?'}</span>}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[15px] font-semibold text-slate-900">{name}</span>
                <span className="block truncate text-xs text-slate-500">{[p?.role, p?.company].filter(Boolean).join(' · ') || 'Amici dal ' + new Date(f.since).toLocaleDateString('it-IT')}</span>
              </span>
              <button onClick={() => remove(f, name)} aria-label={`Rimuovi ${name} dagli amici`} className="grid size-10 shrink-0 place-items-center rounded-xl text-slate-400 active:bg-rose-50 active:text-rose-600"><Trash2 className="size-4" /></button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {tel ? <a href={`tel:${tel}`} className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-[13px] font-semibold text-slate-700 active:bg-slate-200"><Phone className="size-4" />Chiama</a> : <span />}
              {p?.email ? <a href={`mailto:${p.email}`} className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-[13px] font-semibold text-slate-700 active:bg-slate-200"><Mail className="size-4" />Email</a> : <span />}
              {f.slug && f.published ? <a href={`?c=${f.slug}`} target="_blank" rel="noopener" className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-[13px] font-semibold text-slate-700 active:bg-slate-200"><BookUser className="size-4" />Card</a> : <span />}
            </div>
          </motion.div>
        )
      })}
    </div>
  )
}

/* ---------------- Statistiche ---------------- */
export function StatsPanel({ published }: { published: boolean }) {
  const [st, setSt] = useState<Stats | null>(null)
  const [error, setError] = useState(false)
  useEffect(() => { backend.myStats().then(setSt).catch(() => { setError(true); setSt({ views_total: 0, views_30: 0, saves_total: 0, saves_30: 0, friends: 0 }) }) }, [])
  if (!st) return <div className="grid h-32 place-items-center"><Loader2 className="size-5 animate-spin text-slate-400" /></div>
  const Tile = ({ icon, n, label, sub }: { icon: React.ReactNode; n: number; label: string; sub?: string }) => (
    <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
      <span className="flex items-center gap-1.5 text-xs font-medium text-slate-500">{icon}{label}</span>
      <p className="mt-1 font-display text-3xl font-bold tabular-nums text-slate-900">{n}</p>
      {sub && <p className="text-xs text-slate-500">{sub}</p>}
    </div>
  )
  return (
    <div className="space-y-3">
      {error && <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-amber-200">Statistiche non disponibili: l’amministratore deve aggiornare il database (supabase/aggiornamento-amici-statistiche.sql).</p>}
      {!published && <p className="rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-600">La card non è pubblica: attiva “Pubblica” nella scheda Account per iniziare a contare visite e salvataggi.</p>}
      <div className="grid grid-cols-2 gap-2">
        <Tile icon={<Eye className="size-3.5" />} n={st.views_30} label="Visite (30 giorni)" sub={`${st.views_total} in totale`} />
        <Tile icon={<Download className="size-3.5" />} n={st.saves_30} label="Salvata in rubrica" sub={`${st.saves_total} in totale`} />
        <Tile icon={<UserCheck className="size-3.5" />} n={st.friends} label="Amici" />
        <Tile icon={<Users className="size-3.5" />} n={st.views_total ? Math.round((st.saves_total / st.views_total) * 100) : 0} label="% che ti salva" sub="salvataggi su visite" />
      </div>
      <p className="px-1 text-xs text-slate-500">Contano le aperture del tuo link pubblico (anche da QR e NFC), escluse le tue. Non registriamo chi ti visita.</p>
    </div>
  )
}
