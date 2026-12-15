import { AnimatePresence, motion } from 'framer-motion'
import { Check, Copy, Download, Eye, Layers, Paintbrush, RotateCcw, Share2, Sparkles, UserRound, Contact, Loader2, CalendarDays, UserPlus, HeartHandshake, BarChart3, Users } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { CardView, QrSvg } from './CardView'
import { BlocksPanel, Library, ProfilePanel, StylePanel, type Api } from './Editor'
import {
  BLOCK_META, COMPANY, PRESETS, activeFields, buildVCard, cardUrl, fullName, RIVAL, exclusive, migrate, newBlock,
  type BlockType, type CardState, type Profile,
} from './model'
import { Field, Segmented, Sheet, Toast, haptic } from './ui'
import { SlugTakenError, backend, type User } from './backend'
import { AccountPanel, AuthScreen, NewPasswordForm, PublicView, type AccTab, type Sync } from './Auth'

/* Product name lives here only — swap after trademark clearance. */
const BRAND = 'whitecard'
const KEY = 'whitecard.card.v2'
const PENDING_FRIEND = 'whitecard.pendingFriend'
{ // ?add=slug arriva dalla card pubblica di un'altra persona: la ricordo fino al login (anche dopo il giro su Google)
  const add = new URLSearchParams(location.search).get('add')
  if (add) { try { localStorage.setItem(PENDING_FRIEND, add) } catch { /* noop */ } history.replaceState(null, '', location.pathname) }
}
const OWNER = 'whitecard.card.owner' /* account that owns the local copy */

const load = (): CardState => {
  try { const s = migrate(JSON.parse(localStorage.getItem(KEY) || 'null')); if (s) return s } catch { /* ignore */ }
  return PRESETS[0].make()
}
const safeName = (p: Profile) => `${p.firstName}_${p.lastName}`.trim().replace(/[^a-zA-Z0-9_-]/g, '_') || 'contatto'

function tryDownload(content: string, type: string, filename: string) {
  try {
    const url = URL.createObjectURL(new Blob([content], { type }))
    const a = Object.assign(document.createElement('a'), { href: url, download: filename })
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000)
  } catch { /* sandboxed preview */ }
}
async function copyText(t: string) {
  try { await navigator.clipboard.writeText(t); return true } catch {
    const ta = Object.assign(document.createElement('textarea'), { value: t }); ta.style.cssText = 'position:fixed;opacity:0'
    document.body.appendChild(ta); ta.select(); let ok = false; try { ok = document.execCommand('copy') } catch { /* noop */ } ta.remove(); return ok
  }
}

/** Messaggio d'errore leggibile (codice e testo di Supabase), per capire subito cosa non va. */
const errText = (e: unknown) => {
  const x = e as { message?: string; code?: string }
  const m = x?.message || String(e)
  if (/fetch|network/i.test(m)) return 'connessione assente'
  return (x?.code ? `${x.code} ` : '') + m.slice(0, 120)
}

type Tab = 'profile' | 'blocks' | 'style'

const handleOf = (u: User) => (u.email.split('@')[0] || 'me').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 18) || 'me'
const slugFor = (u: User) => `${handleOf(u)}-${Math.floor(100 + Math.random() * 900)}`

/** First card for a brand-new account: the classic layout, filled with the account identity. */
function starterCard(u: User): CardState {
  const s = PRESETS[0].make()
  const [first = '', ...rest] = (u.name || '').split(' ')
  const handle = handleOf(u)
  s.slug = slugFor(u)
  s.profile = { avatar: COMPANY.logo, firstName: first || handle, lastName: rest.join(' '), role: '', company: COMPANY.name, bio: '', phone: '', email: u.email, website: '', address: '', whatsapp: '', telegram: '' }
  for (const b of s.blocks) if (b.type === 'social') b.data.items = b.data.items.map(i => ({ ...i, url: '' }))
  return s
}

export default function App() {
  const slug = new URLSearchParams(location.search).get('c')
  return slug ? <PublicView slug={slug} /> : <Studio />
}

function Studio() {
  const [state, setState] = useState<CardState>(load)
  const [mode, setMode] = useState<'preview' | 'edit'>('preview')
  const [tab, setTab] = useState<Tab>('blocks')
  const [openId, setOpenId] = useState<string | null>(null)
  const [sheet, setSheet] = useState<null | 'add' | 'share' | 'presets' | 'account'>(null)
  const [toast, setToast] = useState<{ id: number; msg: string; undo?: boolean } | null>(null)
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [highlight, setHighlight] = useState<{ id: string; n: number } | null>(null)
  const undoRef = useRef<CardState | null>(null)
  const lastEdit = useRef({ id: '', t: 0 })
  const toastTimer = useRef(0)
  const firstRun = useRef(true)

  /* ---- account & cloud sync ---- */
  const [user, setUser] = useState<User | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [skipAuth, setSkipAuth] = useState(() => { try { return localStorage.getItem('whitecard.skipAuth') === '1' } catch { return false } })
  const [published, setPublished] = useState(false)
  const [sync, setSync] = useState<Sync>('local')
  const [recovery, setRecovery] = useState(false)
  const [online, setOnline] = useState(navigator.onLine)
  const remoteReady = useRef(false)

  useEffect(() => {
    let alive = true
    const hydrate = async (u: User | null) => {
      if (!alive) return
      setUser(u); remoteReady.current = false
      if (!u) { setSync('local'); return }
      setSync('syncing')
      try {
        const r = await backend.loadCard()
        if (r) { setState(r.card); setPublished(r.published) }
        else {
          let hasLocal = false; try { const owner = localStorage.getItem(OWNER); hasLocal = !!localStorage.getItem(KEY) && (!owner || owner === u.id) } catch { /* noop */ }
          setState(s => hasLocal ? { ...s, slug: s.slug || slugFor(u), profile: { ...s.profile, email: s.profile.email || u.email } } : starterCard(u))
          setPublished(false)
        }
        setSync('synced')
        try { localStorage.setItem(OWNER, u.id) } catch { /* noop */ }
        let pending: string | null = null; try { pending = localStorage.getItem(PENDING_FRIEND) } catch { /* noop */ }
        if (pending) {
          try { localStorage.removeItem(PENDING_FRIEND) } catch { /* noop */ }
          backend.addFriend(pending).then(ok => say(ok ? 'Nuovo amico aggiunto: lo trovi in Account → Amici' : 'Amicizia non aggiunta')).catch(() => say('Amicizia non aggiunta'))
        }
      } catch (e) { setSync('error'); setSyncErr(errText(e)) }
      remoteReady.current = true
    }
    backend.getUser().then(u => { setAuthReady(true); hydrate(u) }).catch(() => setAuthReady(true))
    const off = backend.onAuth((u, ev) => { if (ev === 'password_recovery') setRecovery(true); else hydrate(u) })
    const on = () => setOnline(true), offl = () => setOnline(false)
    window.addEventListener('online', on); window.addEventListener('offline', offl)
    return () => { alive = false; off(); window.removeEventListener('online', on); window.removeEventListener('offline', offl) }
  }, [])

  const [syncErr, setSyncErr] = useState('')
  const [accTab, setAccTab] = useState<AccTab>('card')
  const [isAdmin, setIsAdmin] = useState(false)
  useEffect(() => { setIsAdmin(false); if (user) backend.getMember(user).then(m => setIsAdmin(m.isAdmin)).catch(() => {}) }, [user])
  const saveNow = async (manual: boolean) => {
    if (!user) { say('Salvato su questo dispositivo'); return }
    setSync('syncing')
    try { await backend.saveCard(state, published); setSync('synced'); setSyncErr(''); if (manual) say('Salvato nel cloud') }
    catch (e) {
      setSync('error'); setSyncErr(errText(e))
      if (e instanceof SlugTakenError) say(`L’indirizzo “${state.slug}” è già usato: cambialo in Stile`)
      else if (manual) say(`Salvataggio non riuscito: ${errText(e)}`)
    }
  }
  useEffect(() => {
    if (!user || !remoteReady.current) return
    if (!online) { setSync('offline'); return }
    setSync('syncing')
    const t = window.setTimeout(() => {
      // indirizzo non valido (vuoto, troppo corto…): ne genero uno, il salvataggio riparte da solo
      if (!/^[a-z0-9-]{2,24}$/.test(state.slug)) { setState(s => ({ ...s, slug: slugFor(user) })); return }
      saveNow(false)
    }, 900)
    return () => clearTimeout(t)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state, published, user, online])

  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return }
    setSaved('saving')
    const t = window.setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* quota */ } setSaved('saved') }, 350)
    return () => clearTimeout(t)
  }, [state])
  useEffect(() => { if (saved === 'saved') { const t = setTimeout(() => setSaved('idle'), 1600); return () => clearTimeout(t) } }, [saved])

  const say = useCallback((msg: string, undo = false) => {
    clearTimeout(toastTimer.current); setToast({ id: Date.now(), msg, undo })
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 5000 : 2400)
  }, [])
  const snapshot = () => { undoRef.current = state }
  const undo = () => { if (undoRef.current) { setState(undoRef.current); undoRef.current = null; setToast(null); haptic(10) } }

  /* Flash the touched block in the preview once per editing burst (not every keystroke). */
  const markEdited = (id: string) => {
    const now = Date.now()
    if (lastEdit.current.id !== id || now - lastEdit.current.t > 1500) setHighlight(h => ({ id, n: (h?.n ?? 0) + 1 }))
    lastEdit.current = { id, t: now }
  }
  const setProfile = (patch: Partial<Profile>) => {
    setState(s => ({ ...s, profile: { ...s.profile, ...patch } }))
    const identity = Object.keys(patch).some(k => ['avatar', 'firstName', 'lastName', 'role', 'company', 'bio'].includes(k))
    const target = identity ? state.blocks.find(b => b.type === 'header' && b.enabled)
      : state.blocks.find(b => b.enabled && (b.type === 'contacts' || b.type === 'actions'))
    if (target) markEdited(target.id)
  }

  const onPhoto = (file?: File) => {
    if (!file) return
    const img = new Image(), url = URL.createObjectURL(file)
    img.onload = () => {
      const S = 240, c = document.createElement('canvas'); c.width = c.height = S
      const k = Math.max(S / img.width, S / img.height), w = img.width * k, h = img.height * k
      c.getContext('2d')!.drawImage(img, (S - w) / 2, (S - h) / 2, w, h)
      setProfile({ avatar: c.toDataURL('image/jpeg', 0.82) }); URL.revokeObjectURL(url); say('Foto profilo aggiornata')
    }
    img.src = url
  }

  const api: Api = {
    patch: (id, fn) => {
      const before = state.blocks.find(b => b.id === id)
      setState(s => ({ ...s, blocks: exclusive(s.blocks.map(b => b.id === id ? fn(b) : b), id) })); markEdited(id)
      const after = before && fn(before), r = after && !before!.enabled && after.enabled && RIVAL[after.type]
      if (r && state.blocks.some(b => b.type === r && b.enabled)) say(`${BLOCK_META[r].label} nascosto: mostrano gli stessi contatti`)
    },
    remove: id => {
      const b = state.blocks.find(x => x.id === id)!; snapshot(); haptic(14)
      setState(s => ({ ...s, blocks: s.blocks.filter(x => x.id !== id) })); setOpenId(null)
      say(`${BLOCK_META[b.type].label} rimosso`, true)
    },
    move: (id, dir) => {
      haptic(); setState(s => {
        const i = s.blocks.findIndex(b => b.id === id), j = i + dir
        if (j < 0 || j >= s.blocks.length) return s
        const a = [...s.blocks];[a[i], a[j]] = [a[j], a[i]]; return { ...s, blocks: a }
      }); markEdited(id)
    },
  }
  const addBlock = (t: BlockType) => {
    const b = newBlock(t); haptic(12)
    setState(s => ({ ...s, blocks: exclusive(t === 'header' ? [b, ...s.blocks] : [...s.blocks, b], b.id) }))
    setSheet(null); setTab('blocks'); setOpenId(b.id); markEdited(b.id); say(`${BLOCK_META[t].label} aggiunto`)
  }
  const applyPreset = (i: number) => {
    snapshot(); setState(cur => { const n = PRESETS[i].make(); return { ...n, slug: cur.slug, profile: cur.profile } }); setSheet(null); setOpenId(null); haptic(14)
    say(`Stile “${PRESETS[i].label}” applicato`, true)
  }
  const downloadVcf = () => { tryDownload(buildVCard(state), 'text/vcard;charset=utf-8', `${safeName(state.profile)}.vcf`); haptic(18); say('File contatto (.vcf) scaricato') }

  const actProps = { onSave: downloadVcf, onAct: (m: string) => say(`Anteprima · apertura ${m}`) }
  const enabled = state.blocks.filter(b => b.enabled).length
  const pageBg = state.theme.dark ? 'bg-slate-950' : 'bg-slate-100'
  const accentStyle = { '--accent': state.theme.color } as CSSProperties
  const signOut = async () => { await backend.signOut(); setSheet(null); try { localStorage.removeItem(KEY); localStorage.removeItem(OWNER) } catch { /* noop */ } setState(PRESETS[0].make()); setPublished(false); setSkipAuth(false); try { localStorage.removeItem('whitecard.skipAuth') } catch { /* noop */ } say('Sei uscito') }

  if (!authReady) return <div className="grid min-h-[100dvh] place-items-center bg-slate-100"><Loader2 className="size-6 animate-spin text-slate-400" /></div>
  if (!user && !skipAuth) return (
    <div className="min-h-[100dvh] bg-slate-100 font-sans text-slate-800 antialiased" style={accentStyle}>
      <AuthScreen onSkip={() => { setSkipAuth(true); try { localStorage.setItem('whitecard.skipAuth', '1') } catch { /* noop */ } }} />
      <Toast toast={toast} onUndo={undo} />
    </div>
  )
  const areaItems: { v: AccTab; label: string; icon: ReactNode }[] = [
    { v: 'events', label: 'Eventi', icon: <CalendarDays className="size-4" /> },
    { v: 'friends', label: 'Amici', icon: <HeartHandshake className="size-4" /> },
    { v: 'stats', label: 'Statistiche', icon: <BarChart3 className="size-4" /> },
    ...(isAdmin ? [{ v: 'members' as AccTab, label: 'Rubrica fondatori', icon: <Users className="size-4" /> }] : []),
  ]
  const areaNav = (cls: string) => user ? (
    <nav className={`flex flex-wrap justify-center gap-2 ${cls}`}>
      {areaItems.map(i => (
        i.v === 'events'
          ? <button key={i.v} onClick={() => { setAccTab(i.v); setSheet('account') }}
              className="flex h-12 basis-full items-center justify-center gap-2 rounded-2xl text-[15px] font-semibold text-white shadow-md" style={{ background: 'var(--accent)' }}>
              {i.icon}{i.label}<span className="text-xs font-medium opacity-80">· agenda e inviti</span>
            </button>
          : <button key={i.v} onClick={() => { setAccTab(i.v); setSheet('account') }}
              className="flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-sm font-semibold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50">
              <span style={{ color: 'var(--accent)' }}>{i.icon}</span>{i.label}
            </button>
      ))}
    </nav>
  ) : null
  const accountBtn = (cls: string) => (
    <button onClick={() => { setAccTab('card'); setSheet('account') }} aria-label="Account" className={`grid shrink-0 place-items-center overflow-hidden rounded-full ring-1 ring-slate-200 ${cls}`}>
      {user?.avatar ? <img src={user.avatar} alt="" className="size-full object-cover" referrerPolicy="no-referrer" />
        : user ? <span className="grid size-full place-items-center font-display text-sm font-bold text-white" style={{ background: 'var(--accent)' }}>{(user.name || user.email)[0]?.toUpperCase()}</span>
        : <UserRound className="size-5 text-slate-500" />}
    </button>
  )

  const panel = tab === 'profile'
    ? <ProfilePanel p={state.profile} set={setProfile} onPhoto={onPhoto} />
    : tab === 'blocks'
      ? <BlocksPanel state={state} api={api} openId={openId} setOpenId={setOpenId} onReorder={blocks => setState(s => ({ ...s, blocks }))} onAddOpen={() => setSheet('add')} onDragDone={() => say('Ordine aggiornato')} />
      : <StylePanel state={state} setTheme={t => setState(s => ({ ...s, theme: { ...s.theme, ...t } }))} setSlug={slug => setState(s => ({ ...s, slug }))} />

  const saveBtn = (cls: string) => (
    <button onClick={() => saveNow(true)} disabled={sync === 'syncing'}
      className={`flex items-center gap-1.5 px-3.5 text-sm font-semibold text-white disabled:opacity-60 ${cls}`} style={{ background: 'var(--accent)' }}>
      {sync === 'syncing' ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />}Salva
    </button>
  )
  return (
    <div className={`min-h-[100dvh] font-sans text-slate-800 antialiased transition-colors duration-300 ${pageBg}`} style={{ '--accent': state.theme.color } as CSSProperties}>
      {/* Desktop toolbar (from the original eCard Studio header) */}
      <header className="sticky top-0 z-30 hidden border-b border-slate-200/80 bg-white/80 px-4 py-3 backdrop-blur-md lg:block">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3">
          <Logo saved={saved} sync={sync} err={syncErr} />
          <div className="flex items-center gap-2">
            <button onClick={() => setSheet('presets')} className="flex h-10 items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-200"><Sparkles className="size-4" />Stili</button>
            {saveBtn('h-10 rounded-xl')}
            <button onClick={() => setSheet('share')} className="flex h-10 items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 text-sm font-semibold text-white hover:bg-slate-800"><Share2 className="size-4" />Condividi</button>
            {accountBtn('size-10 bg-white')}
          </div>
        </div>
        {areaNav('mx-auto mt-3 max-w-5xl')}
      </header>

      <main className="mx-auto flex max-w-6xl flex-col items-start justify-center gap-8 lg:flex-row lg:px-4 lg:py-10">
        <section className={`w-full px-4 pb-36 pt-6 lg:sticky lg:top-24 lg:block lg:max-w-[420px] lg:px-0 lg:pb-0 lg:pt-0 ${mode === 'preview' ? 'block' : 'hidden'}`}>
          {areaNav('-mx-4 mb-4 px-4 lg:hidden')}
          <InstallHint />
          <CardView state={state} highlight={highlight} {...actProps} />
        </section>

        <aside className={`w-full bg-slate-100 pb-36 lg:block lg:w-[480px] lg:rounded-[2rem] lg:border lg:border-slate-200/80 lg:bg-white lg:p-6 lg:pb-6 lg:shadow-xl ${mode === 'edit' ? 'block' : 'hidden'}`}>
          <div className="flex items-center justify-between px-5 pb-1 pt-6 lg:hidden">
            <Logo saved={saved} sync={sync} err={syncErr} />
            <div className="flex items-center gap-2">{saveBtn('h-11 rounded-full')}<button onClick={() => setSheet('presets')} aria-label="Stili" className="grid size-11 place-items-center rounded-full bg-white text-slate-800 ring-1 ring-slate-200"><Sparkles className="size-4" style={{ color: 'var(--accent)' }} /></button></div>
            {accountBtn('ml-2 size-11 bg-white')}
          </div>
          {areaNav('px-5 pt-3 lg:hidden')}
          <div className="hidden pb-4 lg:block">
            <h3 className="font-display text-lg font-bold text-slate-900">Personalizza il tuo biglietto</h3>
            <p className="mt-0.5 text-xs text-slate-500">Le modifiche si aggiornano in tempo reale nell’anteprima.</p>
          </div>
          <div className="lg:hidden"><LivePeek state={state} highlight={highlight} enabled={enabled} onOpen={() => setMode('preview')} /></div>
          <div className="sticky top-0 z-20 bg-slate-100/90 px-4 pb-3 pt-2 backdrop-blur lg:static lg:bg-transparent lg:px-0 lg:pt-0">
            <Segmented id="tab" value={tab} onChange={setTab} options={[
              { v: 'profile', label: <><UserRound className="size-4" />Profilo</> },
              { v: 'blocks', label: <><Layers className="size-4" />Blocchi</> },
              { v: 'style', label: <><Paintbrush className="size-4" />Stile</> },
            ]} />
          </div>
          <div className="px-4 lg:px-0">{panel}</div>
        </aside>
      </main>

      {/* Mobile thumb-zone dock */}
      <div className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-2 bg-gradient-to-t from-slate-950/25 to-transparent px-4 pb-6 pt-8 lg:hidden">
        <motion.button whileTap={{ scale: 0.92 }} onClick={() => { haptic(); setSheet('share') }} aria-label="Condividi"
          className="grid size-14 shrink-0 place-items-center rounded-full text-white shadow-lg" style={{ background: 'var(--accent)' }}><Share2 className="size-5" /></motion.button>
        <div className="flex-1 rounded-full bg-slate-900 p-1 shadow-xl shadow-slate-900/30">
          <Segmented id="mode" dark value={mode} onChange={m => { setMode(m); setOpenId(null); window.scrollTo({ top: 0 }) }}
            options={[{ v: 'preview', label: <><Eye className="size-4" />Anteprima</> }, { v: 'edit', label: <><Paintbrush className="size-4" />Personalizza</> }]} />
        </div>
      </div>

      <Toast toast={toast} onUndo={undo} />
      <Sheet open={sheet === 'add'} onClose={() => setSheet(null)} title="Libreria blocchi"><Library state={state} onAdd={addBlock} /></Sheet>
      <Sheet open={sheet === 'presets'} onClose={() => setSheet(null)} title="Stili">
        <PresetList onPick={applyPreset} onReset={() => { snapshot(); try { localStorage.removeItem(KEY) } catch { /* noop */ } setState(PRESETS[0].make()); setSheet(null); say('Dati salvati cancellati', true) }} />
      </Sheet>
      <Sheet open={sheet === 'account'} onClose={() => setSheet(null)} title={user ? 'Il tuo account' : 'Account'}>
        <AccountPanel key={accTab + String(sheet === 'account')} initialTab={accTab} user={user} state={state} published={published} sync={sync}
          setPublished={v => { setPublished(v); say(v ? 'Card pubblicata: il link è attivo' : 'Card non più pubblica') }}
          onSignOut={signOut} onCopy={async t => say(await copyText(t) ? 'Link copiato' : 'Copia non riuscita')} say={say} copy={copyText}
          onLogin={() => { setSheet(null); setSkipAuth(false); try { localStorage.removeItem('whitecard.skipAuth') } catch { /* noop */ } }}
          onDeleteCloud={async () => { try { await backend.deleteCard(); await signOut(); say('Card eliminata dal cloud: resta su questo dispositivo') } catch { say('Eliminazione non riuscita') } }} />
      </Sheet>
      <Sheet open={recovery} onClose={() => setRecovery(false)} title="Imposta una nuova password">
        <NewPasswordForm onDone={m => { setRecovery(false); say(m) }} />
      </Sheet>
      <Sheet open={sheet === 'share'} onClose={() => setSheet(null)} title={fullName(state.profile)}>
        <SharePanel state={state} setState={setState} onDownload={downloadVcf} say={say} online={!!user && published}
          onPublish={user ? () => { setPublished(true); say('Card pubblicata: il link è attivo') } : undefined} />
      </Sheet>
    </div>
  )
}

function Logo({ saved, sync, err }: { saved: 'idle' | 'saving' | 'saved'; sync: Sync; err?: string }) {
  return (
    <div className="flex items-center gap-2.5">
      <div className="grid size-8 place-items-center rounded-xl text-white shadow-sm" style={{ background: 'var(--accent)' }}><Contact className="size-4" /></div>
      <div>
        <h1 className="font-display text-base font-bold leading-none tracking-tight text-slate-900">{BRAND}</h1>
        <p className="mt-0.5 h-4 text-[11px] text-slate-500">
          <AnimatePresence mode="wait" initial={false}>
            <motion.span key={saved + sync} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="inline-flex items-center gap-1">
              {sync === 'syncing' ? 'Sincronizzazione…' : sync === 'synced' ? <><Check className="size-3 text-emerald-600" />Salvato nel cloud</> : sync === 'offline' ? 'Offline · si sincronizza dopo' : sync === 'error' ? <span title={err} className="text-rose-600">Non salvato nel cloud{err ? ` · ${err}` : ''}</span>
                : saved === 'idle' ? 'Biglietto digitale • Zero abbonamenti' : saved === 'saving' ? 'Salvataggio…' : <><Check className="size-3 text-emerald-600" />Salvato su questo dispositivo</>}
            </motion.span>
          </AnimatePresence>
        </p>
      </div>
    </div>
  )
}

function LivePeek({ state, highlight, onOpen, enabled }: { state: CardState; highlight: { id: string; n: number } | null; onOpen: () => void; enabled: number }) {
  const S = 0.42, H = 190
  const inner = useRef<HTMLDivElement>(null)
  const [y, setY] = useState(0)
  useLayoutEffect(() => {
    if (!highlight || !inner.current) return
    const el = inner.current.querySelector<HTMLElement>(`[data-bid="${highlight.id}"]`)
    if (!el) return
    const box = inner.current.getBoundingClientRect()
    const top = el.getBoundingClientRect().top - box.top
    setY(-Math.min(Math.max(0, box.height - H), Math.max(0, top - 20)))
  }, [highlight, state.blocks])
  return (
    <div className="mx-4 mb-2 mt-3 flex gap-4 rounded-[1.6rem] bg-white p-3 ring-1 ring-slate-200/80">
      <button onClick={onOpen} aria-label="Apri anteprima completa" className={`relative shrink-0 overflow-hidden rounded-2xl ring-1 ring-slate-200 ${state.theme.dark ? 'bg-slate-950' : 'bg-slate-100'}`} style={{ width: 390 * S, height: H }}>
        <motion.div animate={{ y }} transition={{ type: 'spring', stiffness: 260, damping: 32 }} className="pointer-events-none absolute left-0 top-0">
          <div ref={inner} inert className="p-4" style={{ width: 390, transform: `scale(${S})`, transformOrigin: '0 0' }}>
            <CardView state={state} highlight={highlight} />
          </div>
        </motion.div>
      </button>
      <div className="flex min-w-0 flex-col justify-between py-1">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Anteprima live</p>
          <p className="mt-1.5 text-sm leading-snug text-slate-700">Il blocco che modifichi si illumina qui.</p>
        </div>
        <div className="space-y-0.5 text-[13px] text-slate-500">
          <p><b className="tabular-nums text-slate-900">{enabled}</b> blocchi visibili</p>
          <p className="truncate">{cardUrl(state).replace('https://', '')}</p>
        </div>
      </div>
    </div>
  )
}

function PresetList({ onPick, onReset }: { onPick: (i: number) => void; onReset: () => void }) {
  return (
    <div className="space-y-2">
      {PRESETS.map((pr, i) => {
        const s = pr.make()
        return (
          <motion.button key={pr.id} whileTap={{ scale: 0.98 }} onClick={() => onPick(i)} className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left ring-1 ring-slate-200">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl font-display text-lg font-bold text-white" style={{ background: s.theme.color }} />
            <span className="flex-1">
              <span className="block text-[15px] font-semibold">{pr.label}</span>
              <span className="block text-[13px] text-slate-500">{pr.desc}{s.theme.dark ? ' · scuro' : ''}</span>
            </span>
          </motion.button>
        )
      })}
      <button onClick={onReset} className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[15px] font-medium text-slate-600 active:bg-slate-100"><RotateCcw className="size-4" />Cancella dati salvati</button>
      <p className="px-1 text-xs text-slate-500">Lo stile cambia blocchi e colori; nome e contatti restano. Puoi annullare dal messaggio in basso.</p>
    </div>
  )
}

function SharePanel({ state, setState, onDownload, say, online, onPublish }: {
  state: CardState; setState: (fn: (s: CardState) => CardState) => void
  onDownload: () => void; say: (m: string) => void; online: boolean; onPublish?: () => void
}) {
  const qrBlock = state.blocks.find(b => b.type === 'qr')
  const [mode, setModeRaw] = useState<ShareMode>(online || onPublish ? 'url' : 'vcard')
  const setMode = (v: ShareMode) => { setModeRaw(v); if (qrBlock && v !== 'add') setState(s => ({ ...s, blocks: s.blocks.map(b => b.type === 'qr' ? { ...b, data: { mode: v } } : b) })) }
  /* swipe orizzontale tra le tre schede: verso sinistra la successiva, verso destra la precedente */
  const swipeFn = useRef<(dx: number) => void>(() => {})
  const swipeRef = useCallback((el: HTMLDivElement | null) => {
    if (!el) return
    let x: number | null = null
    const skip = (t: EventTarget | null) => !!(t as HTMLElement)?.closest?.('input,textarea')
    const down = (e: MouseEvent) => { x = skip(e.target) ? null : e.clientX }
    const up = (e: MouseEvent) => { if (x != null) swipeFn.current(e.clientX - x); x = null }
    const tdown = (e: TouchEvent) => { x = skip(e.target) ? null : e.touches[0].clientX }
    const tup = (e: TouchEvent) => { if (x != null) swipeFn.current(e.changedTouches[0].clientX - x); x = null }
    el.addEventListener('mousedown', down, true); window.addEventListener('mouseup', up, true)
    el.addEventListener('touchstart', tdown, { capture: true, passive: true }); window.addEventListener('touchend', tup, true)
    return () => { el.removeEventListener('mousedown', down, true); window.removeEventListener('mouseup', up, true); el.removeEventListener('touchstart', tdown, true); window.removeEventListener('touchend', tup, true) }
  }, [])
  const swipe = (dx: number) => { const i = SHARE_MODES.indexOf(mode), j = dx < -60 ? i + 1 : dx > 60 ? i - 1 : i; if (j !== i && j >= 0 && j < SHARE_MODES.length) { haptic(); setMode(SHARE_MODES[j]) } }
  swipeFn.current = swipe
  const p = state.profile, f = activeFields(state)
  const payload = mode === 'vcard' ? buildVCard(state, true) : cardUrl(state)
  const rows = ([
    ['Nome', fullName(p)], ['Ruolo', f.role ? p.role : ''], ['Azienda', f.company ? p.company : ''],
    ['Telefono', f.phone ? p.phone : ''], ['Email', f.email ? p.email : ''], ['Sito', f.website ? p.website : ''],
    ['Sede', f.address ? p.address : ''], ['WhatsApp', f.whatsapp ? p.whatsapp : ''], ['Telegram', f.telegram ? '@' + p.telegram : ''],
    ['Social', state.blocks.some(b => b.enabled && b.type === 'social' && b.data.items.some(i => i.url)) ? 'profili e link attivi' : ''],
    ['Foto', f.photo ? 'inclusa' : ''],
  ] as [string, string][]).filter(([, v]) => v)
  const copyContacts = async () => {
    const t = [fullName(p), [f.role && p.role, f.company && p.company].filter(Boolean).join(' - '), f.phone && `Tel: ${p.phone}`, f.email && `Email: ${p.email}`, f.website && `Web: ${p.website}`].filter(Boolean).join('\n')
    say(await copyText(t) ? 'Recapiti copiati negli appunti' : 'Impossibile copiare automaticamente'); haptic()
  }
  return (
    <div className="text-center">
      <p className="-mt-1 text-left text-xs text-slate-500">{mode === 'add' ? 'Inserisci i dati di chi ha ricevuto la tua card e salvali in rubrica' : `Inquadra con la fotocamera per ${mode === 'vcard' ? 'salvare il contatto' : 'aprire la pagina'} · scorri per cambiare`}</p>
      <div className="mt-4">
        <Segmented id="share-qr" value={mode} onChange={setMode}
          options={[{ v: 'url', label: 'Apri la card' }, { v: 'vcard', label: 'Salva in rubrica' }, { v: 'add', label: <span className="inline-flex items-center gap-1"><UserPlus className="size-3.5" />Nuovo</span> }]} />
      </div>
      <div ref={swipeRef} className="touch-pan-y">
      {mode === 'add' ? <AddContact say={say} /> : (<>
      <motion.div key={mode} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
        className="mx-auto my-5 inline-block rounded-2xl border border-slate-200 bg-white p-4 shadow-inner">
        <QrSvg text={payload} className="size-[200px]" />
      </motion.div>
      <p className="mb-4 px-2 text-[11px] text-slate-500">{mode === 'vcard' ? 'Salva subito il contatto, anche senza internet, ma non permette di aggiungervi come amici.' : online ? `Apre la tua card (${payload.replace(/^https?:\/\//, '')}): da lì si salva il contatto e ci si aggiunge agli amici.` : 'Il link funziona solo dopo aver fatto l’accesso e pubblicato la card.'}</p>
      {mode === 'url' && !online && onPublish && (
        <button onClick={onPublish} className="mb-4 h-11 w-full rounded-xl text-sm font-semibold text-white" style={{ background: 'var(--accent)' }}>Pubblica la card e attiva il link</button>
      )}
      <div className="flex gap-2">
        <button onClick={copyContacts} className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-100 text-sm font-semibold text-slate-800 active:bg-slate-200"><Copy className="size-4" />Copia recapiti</button>
        <button onClick={onDownload} className="flex h-12 flex-1 items-center justify-center gap-1.5 rounded-xl text-sm font-semibold text-white" style={{ background: 'var(--accent)' }}><Download className="size-4" />Scarica .vcf</button>
      </div>
      </>)}
      </div>

      {mode !== 'add' && <>
      <h3 className="mb-2 mt-6 text-left text-xs font-semibold uppercase tracking-wider text-slate-400">Nel file .vcf · solo campi visibili</h3>
      <dl className="divide-y divide-slate-100 overflow-hidden rounded-2xl bg-white text-left ring-1 ring-slate-200">
        {rows.map(([k, v]) => <div key={k} className="grid grid-cols-[5.5rem_1fr] gap-2 px-3.5 py-2.5 text-[13px]"><dt className="text-slate-500">{k}</dt><dd className="break-words text-slate-900">{v}</dd></div>)}
      </dl>
      </>}

    </div>
  )
}

type ShareMode = 'url' | 'vcard' | 'add'
const SHARE_MODES: ShareMode[] = ['url', 'vcard', 'add']
const vEsc = (t: string) => t.replace(/\\/g, '\\\\').replace(/[;,]/g, m => '\\' + m).replace(/\r?\n/g, '\\n')

/* Terza scheda di Condividi: contatto inserito a mano → .vcf che il telefono apre in Contatti. */
function AddContact({ say }: { say: (m: string) => void }) {
  const empty = { first: '', last: '', phone: '', email: '', company: '', notes: '' }
  const [c, setC] = useState(empty)
  const set = (k: keyof typeof empty) => (v: string) => setC(x => ({ ...x, [k]: v }))
  const save = async () => {
    if (!c.first.trim() && !c.last.trim()) return say('Scrivi almeno nome o cognome')
    const name = [c.first.trim(), c.last.trim()].filter(Boolean).join(' ')
    const vcf = ['BEGIN:VCARD', 'VERSION:3.0', `N:${vEsc(c.last.trim())};${vEsc(c.first.trim())};;;`, `FN:${vEsc(name)}`,
      c.phone.trim() && `TEL;TYPE=CELL:${c.phone.trim()}`, c.email.trim() && `EMAIL;TYPE=INTERNET:${c.email.trim()}`,
      c.company.trim() && `ORG:${vEsc(c.company.trim())}`, `NOTE:${vEsc(['Conosciuto con whitecard il ' + new Date().toLocaleDateString('it-IT'), c.notes.trim()].filter(Boolean).join('\n'))}`,
      'END:VCARD'].filter(Boolean).join('\r\n')
    const file = `${name.replace(/[^\w\u00C0-\u024F-]+/g, '-') || 'contatto'}.vcf`
    haptic(18)
    try {
      const f = new File([vcf], file, { type: 'text/vcard' })
      if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f], title: name }); setC(empty); return say(`${name}: scegli “Contatti” per salvarlo`) }
    } catch (e) { if ((e as Error)?.name === 'AbortError') return }
    tryDownload(vcf, 'text/vcard;charset=utf-8', file); setC(empty); say(`${name}: aprilo per aggiungerlo alla rubrica`)
  }
  return (
    <div className="mt-4 space-y-3 text-left">
      <div className="grid grid-cols-2 gap-2"><Field label="Nome" value={c.first} onChange={set('first')} /><Field label="Cognome" value={c.last} onChange={set('last')} /></div>
      <Field label="Telefono" value={c.phone} onChange={set('phone')} type="tel" inputMode="tel" />
      <Field label="Email" value={c.email} onChange={set('email')} type="email" inputMode="email" />
      <Field label="Azienda (facoltativa)" value={c.company} onChange={set('company')} />
      <Field label="Note (facoltative)" value={c.notes} onChange={set('notes')} placeholder="Es. conosciuto a Lucca Comics" multiline />
      <button onClick={save} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl font-semibold text-white" style={{ background: 'var(--accent)' }}><UserPlus className="size-4" />Salva in rubrica</button>
    </div>
  )
}

/* "Install the app" hint: native prompt on Android/Chrome, instructions on iOS Safari. Hidden once installed. */
type BIP = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
function InstallHint() {
  const [evt, setEvt] = useState<BIP | null>(null)
  const [hidden, setHidden] = useState(() => {
    try {
      const standalone = matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone
      return !!standalone || window.self !== window.top || localStorage.getItem('whitecard.install.off') === '1'
    } catch { return true }
  })
  useEffect(() => {
    const h = (e: Event) => { e.preventDefault(); setEvt(e as BIP) }
    window.addEventListener('beforeinstallprompt', h)
    const done = () => setHidden(true)
    window.addEventListener('appinstalled', done)
    return () => { window.removeEventListener('beforeinstallprompt', h); window.removeEventListener('appinstalled', done) }
  }, [])
  if (hidden) return null
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const close = () => { try { localStorage.setItem('whitecard.install.off', '1') } catch { /* noop */ } setHidden(true) }
  return (
    <div className="mb-4 flex items-start gap-3 rounded-2xl bg-white p-3.5 text-left shadow-sm ring-1 ring-slate-200 lg:mb-6">
      <span className="grid size-10 shrink-0 place-items-center rounded-xl text-white" style={{ background: 'var(--accent)' }}><Contact className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-slate-900">Installa {BRAND} sul telefono</p>
        <p className="mt-0.5 text-xs leading-snug text-slate-500">
          {evt ? 'Funziona offline e si apre come un’app.'
            : ios ? <>In Safari tocca <Share2 className="inline size-3.5 -translate-y-px" /> Condividi, poi “Aggiungi alla schermata Home”.</>
            : 'Dal menu del browser scegli “Installa app” o “Aggiungi a schermata Home”.'}
        </p>
        {evt && <button onClick={async () => { await evt.prompt(); const r = await evt.userChoice; if (r.outcome === 'accepted') setHidden(true) }} className="mt-2 h-10 rounded-xl px-4 text-sm font-semibold text-white" style={{ background: 'var(--accent)' }}>Installa app</button>}
      </div>
      <button onClick={close} aria-label="Chiudi suggerimento" className="-m-1 grid size-10 shrink-0 place-items-center rounded-xl text-slate-400 active:bg-slate-100">✕</button>
    </div>
  )
}
