import { motion } from 'framer-motion'
import { BarChart3, CalendarDays, Check, Contact, HeartHandshake, Copy, ExternalLink, Globe, IdCard, Loader2, LogOut, Mail, Megaphone, Trash2, UserPlus, Users } from 'lucide-react'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { authMessage, backend, type MemberInfo, type User } from './backend'
import { EventsPanel, FriendsPanel, MembersPanel, ROLE_LABEL, StatsPanel } from './Members'
import { CardView } from './CardView'
import { cardUrl, fullName, type CardState } from './model'
import { Field, Segmented, Toggle } from './ui'

const GoogleG = () => (
  <svg viewBox="0 0 48 48" className="size-5" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
)


/** First screen: Google first (one tap for partners), email as alternative, local use as escape hatch. */
export function AuthScreen({ onSkip }: { onSkip: () => void }) {
  const [tab, setTab] = useState<'login' | 'signup'>('signup')
  const [email, setEmail] = useState('')
  const [pw, setPw] = useState('')
  const [busy, setBusy] = useState<null | 'google' | 'email' | 'reset'>(null)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const run = async (k: 'google' | 'email' | 'reset', fn: () => Promise<void | string>) => {
    setBusy(k); setMsg(null)
    try { const ok = await fn(); if (typeof ok === 'string') setMsg({ ok: true, text: ok }) } catch (e) { setMsg({ ok: false, text: authMessage(e) }) }
    setBusy(null)
  }
  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (!/^\S+@\S+\.\S+$/.test(email)) return setMsg({ ok: false, text: 'Inserisci un indirizzo email valido.' })
    if (pw.length < 8) return setMsg({ ok: false, text: 'La password deve avere almeno 8 caratteri.' })
    run('email', async () => {
      if (tab === 'login') return backend.signInEmail(email, pw)
      const r = await backend.signUpEmail(email, pw)
      if (r.needsConfirm) return `Ti abbiamo inviato un’email a ${email}: apri il link per attivare l’account.`
    })
  }
  return (
    <div className="mx-auto flex min-h-[100dvh] max-w-md flex-col justify-center px-5 py-10">
      <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} className="rounded-[2rem] bg-white p-6 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.12)] ring-1 ring-slate-200/70">
        <div className="card-wave -mx-6 -mt-6 mb-6 h-24 rounded-t-[2rem]" style={{ background: 'var(--accent)' }} />
        <div className="-mt-16 mb-4 grid size-16 place-items-center rounded-2xl border-4 border-white text-white shadow-lg" style={{ background: 'var(--accent)' }}><Contact className="size-7" /></div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">{tab === 'signup' ? 'Crea il tuo account' : 'Bentornato'}</h1>
        <p className="mt-1 text-sm text-slate-500">Il tuo biglietto da visita salvato nel cloud, con un link pubblico da condividere.</p>

        <motion.button whileTap={{ scale: 0.98 }} disabled={!!busy} onClick={() => run('google', () => backend.signInGoogle())}
          className="mt-6 flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white text-[15px] font-semibold text-slate-800 shadow-sm active:bg-slate-50 disabled:opacity-60">
          {busy === 'google' ? <Loader2 className="size-5 animate-spin" /> : <GoogleG />} Continua con Google
        </motion.button>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400"><span className="h-px flex-1 bg-slate-200" />oppure con email<span className="h-px flex-1 bg-slate-200" /></div>

        <Segmented id="auth-tab" value={tab} onChange={v => { setTab(v); setMsg(null) }} options={[{ v: 'signup', label: 'Crea account' }, { v: 'login', label: 'Accedi' }]} />
        <form onSubmit={submit} className="mt-4 space-y-3" noValidate>
          <Field label="Email" type="email" inputMode="email" value={email} onChange={setEmail} placeholder="nome@azienda.it" />
          <Field label={tab === 'signup' ? 'Password (min. 8 caratteri)' : 'Password'} type="password" value={pw} onChange={setPw} />
          <button type="submit" disabled={!!busy} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 text-[15px] font-semibold text-white active:bg-slate-700 disabled:opacity-60">
            {busy === 'email' ? <Loader2 className="size-5 animate-spin" /> : tab === 'signup' ? <UserPlus className="size-4" /> : <Mail className="size-4" />}
            {tab === 'signup' ? 'Crea account' : 'Accedi'}
          </button>
        </form>
        {tab === 'login' && (
          <button disabled={!!busy} onClick={() => /^\S+@\S+\.\S+$/.test(email)
            ? run('reset', async () => { await backend.resetPassword(email); return `Se esiste un account per ${email}, riceverai un link per reimpostare la password.` })
            : setMsg({ ok: false, text: 'Scrivi la tua email qui sopra, poi tocca di nuovo.' })}
            className="mt-2 h-10 text-sm font-medium text-slate-600">Password dimenticata?</button>
        )}
        {msg && <p role="status" className={`mt-3 rounded-xl px-3 py-2 text-sm ${msg.ok ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-700'}`}>{msg.text}</p>}
      </motion.div>
      <button onClick={onSkip} className="mx-auto mt-5 h-11 px-4 text-sm font-medium text-slate-500">Continua senza account (solo su questo dispositivo)</button>
    </div>
  )
}

export function NewPasswordForm({ onDone }: { onDone: (msg: string) => void }) {
  const [pw, setPw] = useState('')
  const [err, setErr] = useState('')
  return (
    <form className="space-y-3" onSubmit={async e => {
      e.preventDefault(); if (pw.length < 8) return setErr('Almeno 8 caratteri.')
      try { await backend.updatePassword(pw); onDone('Password aggiornata') } catch (x) { setErr(authMessage(x)) }
    }}>
      <Field label="Nuova password" type="password" value={pw} onChange={setPw} />
      {err && <p className="text-sm text-rose-700">{err}</p>}
      <button className="h-12 w-full rounded-xl bg-slate-900 font-semibold text-white">Salva password</button>
    </form>
  )
}

export type Sync = 'local' | 'syncing' | 'synced' | 'offline' | 'error'

export type AccTab = 'card' | 'events' | 'friends' | 'stats' | 'members'
export function AccountPanel({ initialTab = 'card', user, state, published, setPublished, sync, onSignOut, onDeleteCloud, onCopy, onLogin, say, copy }: {
  initialTab?: AccTab; user: User | null; state: CardState; published: boolean; setPublished: (v: boolean) => void; sync: Sync
  onSignOut: () => void; onDeleteCloud: () => void; onCopy: (t: string) => void; onLogin: () => void
  say: (m: string) => void; copy: (t: string) => Promise<boolean>
}) {
  const [tab, setTab] = useState<AccTab>(initialTab)
  const [member, setMember] = useState<MemberInfo | null>(null)
  useEffect(() => { if (user) backend.getMember(user).then(setMember).catch(() => setMember({ newsletter: false, isAdmin: false, role: 'user' })) }, [user])
  const setNewsletter = async (v: boolean) => {
    setMember(m => m && { ...m, newsletter: v })
    try { await backend.setNewsletter(v); say(v ? 'Iscritto alla mailing list' : 'Disiscritto dalla mailing list') }
    catch { setMember(m => m && { ...m, newsletter: !v }); say('Non è stato possibile salvare la scelta') }
  }
  if (!user) return (
    <div className="space-y-4 text-left">
      <p className="text-sm text-slate-600">Stai usando whitecard senza account: la card è salvata solo su questo dispositivo e non ha un link pubblico.</p>
      <button onClick={onLogin} className="flex h-12 w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white font-semibold text-slate-800"><GoogleG />Accedi o crea un account</button>
    </div>
  )
  const url = cardUrl(state)
  const Row = ({ children }: { children: ReactNode }) => <div className="flex items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200">{children}</div>
  type T = typeof tab
  const tabs: { v: T; label: string; icon: ReactNode }[] = [
    { v: 'card', label: 'Account', icon: <IdCard className="size-4" /> },
    { v: 'events', label: 'Impegni', icon: <CalendarDays className="size-4" /> },
    { v: 'friends', label: 'Amici', icon: <HeartHandshake className="size-4" /> },
    { v: 'stats', label: 'Statistiche', icon: <BarChart3 className="size-4" /> },
  ]
  if (member?.isAdmin) tabs.push({ v: 'members', label: 'Team e iscritti', icon: <Users className="size-4" /> })
  return (
    <div className="space-y-3 text-left">
      <div role="tablist" className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
        {tabs.map(t => (
          <button key={t.v} role="tab" aria-selected={tab === t.v} onClick={() => setTab(t.v)}
            className={`flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-sm font-semibold transition-colors ${tab === t.v ? 'bg-slate-900 text-white' : 'bg-white text-slate-600 ring-1 ring-slate-200'}`}>
            {t.icon}{t.label}
          </button>
        ))}
      </div>
      {tab === 'events' && <EventsPanel user={user} say={say} />}
      {tab === 'friends' && <FriendsPanel say={say} />}
      {tab === 'stats' && <StatsPanel published={published} />}
      {tab === 'members' && <MembersPanel user={user} say={say} copy={copy} />}
      {tab === 'card' && <>
      <Row>
        {user.avatar ? <img src={user.avatar} alt="" className="size-11 rounded-full object-cover" referrerPolicy="no-referrer" />
          : <span className="grid size-11 place-items-center rounded-full font-display font-bold text-white" style={{ background: 'var(--accent)' }}>{(user.name || user.email)[0]?.toUpperCase()}</span>}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold text-slate-900">{user.name || user.email}</span>
          <span className="block truncate text-xs text-slate-500">{user.provider === 'google' ? 'Account Google' : 'Email e password'} · {user.email}</span>
          {member && member.role !== 'user' && <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold ${member.role === 'founder' ? 'bg-rose-50 text-rose-700' : 'bg-violet-50 text-violet-700'}`}>{ROLE_LABEL[member.role]}</span>}
        </span>
      </Row>
      <p className="px-1 text-xs text-slate-500">
        {sync === 'synced' ? 'Card salvata nel cloud: la ritrovi su ogni dispositivo dove accedi.' : sync === 'syncing' ? 'Sincronizzazione in corso…' : sync === 'offline' ? 'Sei offline: le modifiche si sincronizzano appena torni online.' : sync === 'error' ? 'Ultimo salvataggio non riuscito: riproverò alla prossima modifica.' : ''}
      </p>

      <h3 className="px-1 pt-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Pagina pubblica</h3>
      <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
        <div className="flex items-center gap-3">
          <Globe className="size-5 shrink-0 text-slate-500" />
          <span className="flex-1 text-[15px] font-medium">Card visibile a chi ha il link</span>
          <Toggle label="Pubblica la card" on={published} onChange={setPublished} />
        </div>
        {published && (
          <div className="mt-2 flex items-center gap-2">
            <code className="min-w-0 flex-1 truncate rounded-lg bg-slate-100 px-2.5 py-2 text-xs text-slate-700">{url}</code>
            <button onClick={() => onCopy(url)} aria-label="Copia link" className="grid size-11 place-items-center rounded-xl bg-slate-100 active:bg-slate-200"><Copy className="size-4" /></button>
            <a href={url} target="_blank" rel="noopener" aria-label="Apri pagina pubblica" className="grid size-11 place-items-center rounded-xl bg-slate-100 active:bg-slate-200"><ExternalLink className="size-4" /></a>
          </div>
        )}
        <p className="mt-2 text-xs text-slate-500">L’indirizzo si cambia in Stile → Indirizzo della card. Il QR “Link pagina” punta qui.</p>
      </div>

      <button onClick={onSignOut} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-slate-900 font-semibold text-white"><LogOut className="size-4" />Esci</button>
      <h3 className="px-1 pt-2 text-xs font-semibold uppercase tracking-wider text-slate-400">Mailing list</h3>
      <div className="rounded-2xl bg-white p-3 ring-1 ring-slate-200">
        <div className="flex items-center gap-3">
          <Megaphone className="size-5 shrink-0 text-slate-500" />
          <span className="flex-1 text-[15px] font-medium">Ricevi novità da Mulciber Press</span>
          <Toggle label="Iscriviti alla mailing list" on={!!member?.newsletter} onChange={setNewsletter} />
        </div>
        <p className="mt-2 text-xs text-slate-500">Email su uscite, fiere ed eventi. Puoi disiscriverti qui in ogni momento.</p>
      </div>

      <button onClick={onDeleteCloud} className="flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-medium text-rose-700 active:bg-rose-50"><Trash2 className="size-4" />Elimina la card dal cloud</button>
      </>}
    </div>
  )
}

/** Read-only public page served at ?c=slug — real links, direct .vcf, no editor. */
export function PublicView({ slug }: { slug: string }) {
  const [card, setCard] = useState<CardState | null | undefined>(undefined)
  const [me, setMe] = useState<User | null>(null)
  const [friend, setFriend] = useState<'no' | 'busy' | 'yes' | 'own'>('no')
  useEffect(() => {
    backend.loadPublic(slug).then(c => { setCard(c); if (c) backend.track(slug, 'view').catch(() => {}) }).catch(() => setCard(null))
    backend.getUser().then(async u => {
      setMe(u); if (!u) return
      const own = await backend.loadCard().then(r => r?.card.slug === slug).catch(() => false)
      setFriend(own ? 'own' : await backend.isFriend(slug).catch(() => false) ? 'yes' : 'no')
    }).catch(() => {})
  }, [slug])
  const addFriend = async () => {
    setFriend('busy')
    try { setFriend(await backend.addFriend(slug) ? 'yes' : 'no') } catch { setFriend('no') }
  }
  useEffect(() => { if (card) document.title = `${fullName(card.profile)} — Biglietto da Visita Digitale` }, [card])
  const base = location.origin + location.pathname
  if (card === undefined) return <div className="grid min-h-[100dvh] place-items-center"><Loader2 className="size-6 animate-spin text-slate-400" /></div>
  if (!card) return (
    <div className="mx-auto flex min-h-[100dvh] max-w-sm flex-col items-center justify-center px-6 text-center">
      <p className="font-display text-xl font-bold text-slate-900">Card non trovata</p>
      <p className="mt-2 text-sm text-slate-500">Il link non è corretto oppure la card non è più pubblica.</p>
      <a href={base} className="mt-6 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white">Crea la tua card</a>
    </div>
  )
  return (
    <div className={`min-h-[100dvh] ${card.theme.dark ? 'bg-slate-950' : 'bg-slate-100'}`} style={{ '--accent': card.theme.color } as React.CSSProperties}>
      <main className="mx-auto flex min-h-[100dvh] max-w-[420px] flex-col justify-center px-4 py-8">
        <CardView state={card} exportMode onSave={() => backend.track(slug, 'save').catch(() => {})} />
        {friend !== 'own' && (me
          ? <button onClick={addFriend} disabled={friend !== 'no'}
              className={`mx-auto mt-4 flex h-12 items-center justify-center gap-2 rounded-full px-6 text-sm font-semibold ${friend === 'yes' ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200' : 'bg-slate-900 text-white'}`}>
              {friend === 'busy' ? <Loader2 className="size-4 animate-spin" /> : friend === 'yes' ? <Check className="size-4" /> : <HeartHandshake className="size-4" />}
              {friend === 'yes' ? 'Siete amici su whitecard' : 'Aggiungi agli amici'}
            </button>
          : <a href={`${base}?add=${encodeURIComponent(slug)}`} className="mx-auto mt-4 flex h-11 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200">
              <HeartHandshake className="size-4" />Hai whitecard? Accedi e aggiungi agli amici
            </a>)}
        <a href={base} className="mx-auto mt-3 text-[11px] font-medium text-slate-400 underline-offset-2 hover:underline">Crea anche tu la tua card</a>
      </main>
    </div>
  )
}
