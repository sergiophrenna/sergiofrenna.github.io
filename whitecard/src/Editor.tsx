import { AnimatePresence, Reorder, motion, useDragControls } from 'framer-motion'
import {
  GripVertical, ChevronDown, ChevronUp, Trash2, Plus, Upload, UserRound, Zap, Link2, CalendarClock,
  LayoutGrid, QrCode, BadgeCheck, CircleDot, X, Check, UserPlus, Contact, Pipette, Moon, Sun,
} from 'lucide-react'
import { type ReactNode } from 'react'
import {
  BLOCK_META, COMPANY, SWATCHES, brandCover, uid, type Block, type BlockType, type ButtonStyle, type CardState,
  type HeaderLayout, type LinkKind, type Profile, publicBase,
} from './model'
import { Brand } from './CardView'
import { Field, Segmented, Toggle, haptic } from './ui'

export const BLOCK_ICON: Record<BlockType, ReactNode> = {
  header: <UserRound className="size-5" />, actions: <Zap className="size-5" />, save: <UserPlus className="size-5" />,
  contacts: <Contact className="size-5" />, social: <Link2 className="size-5" />, booking: <CalendarClock className="size-5" />,
  projects: <LayoutGrid className="size-5" />, qr: <QrCode className="size-5" />, badges: <BadgeCheck className="size-5" />,
  availability: <CircleDot className="size-5" />,
}

export interface Api {
  patch: (id: string, fn: (b: Block) => Block) => void
  remove: (id: string) => void
  move: (id: string, dir: -1 | 1) => void
}

const H = ({ children }: { children: ReactNode }) =>
  <h3 className="mb-2.5 mt-6 px-1 text-xs font-semibold uppercase tracking-wider text-slate-400 first:mt-0">{children}</h3>

/* ---------- Profilo: the shared contact data (like the original form) ---------- */
export function ProfilePanel({ p, set, onPhoto }: { p: Profile; set: (patch: Partial<Profile>) => void; onPhoto: (f?: File) => void }) {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <label className="flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-slate-100 text-sm font-semibold text-slate-700 active:bg-slate-200">
          <Upload className="size-4" /> {p.avatar ? 'Cambia foto' : 'Carica foto profilo'}
          <input type="file" accept="image/*" className="sr-only" onChange={e => onPhoto(e.target.files?.[0])} />
        </label>
        {p.avatar && <button onClick={() => set({ avatar: '' })} className="h-12 rounded-xl px-4 text-sm text-slate-500 active:bg-slate-100">Usa iniziali</button>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Nome e titolo" value={p.firstName} onChange={v => set({ firstName: v })} />
        <Field label="Cognome" value={p.lastName} onChange={v => set({ lastName: v })} />
      </div>
      <Field label="Ruolo / Qualifica" value={p.role} onChange={v => set({ role: v })} />
      <Field label="Ente / Azienda" value={p.company} onChange={v => set({ company: v })} />
      <Field label={`Breve bio · ${p.bio.length}/180`} multiline value={p.bio} onChange={v => set({ bio: v.slice(0, 180) })} />
      <H>Recapiti</H>
      <Field label="Telefono" type="tel" inputMode="tel" value={p.phone} onChange={v => set({ phone: v })} placeholder="+39 …" />
      <Field label="Email" type="email" inputMode="email" value={p.email} onChange={v => set({ email: v })} />
      <Field label="Sito web" inputMode="url" value={p.website} onChange={v => set({ website: v })} placeholder="www.…" />
      <Field label="Indirizzo / Città" value={p.address} onChange={v => set({ address: v })} />
      <div className="grid grid-cols-2 gap-3">
        <Field label="WhatsApp" inputMode="tel" value={p.whatsapp} onChange={v => set({ whatsapp: v })} placeholder="+39 …" />
        <Field label="Telegram" value={p.telegram} onChange={v => set({ telegram: v })} placeholder="username" />
      </div>
      <p className="px-1 text-xs text-slate-500">Un campo vuoto è nascosto ovunque. Cosa mostrare lo decidi nei Blocchi: il file .vcf include solo i campi visibili.</p>
    </div>
  )
}

function summary(b: Block, p: Profile): string {
  switch (b.type) {
    case 'header': return [p.role, b.data.verified && 'badge verificato'].filter(Boolean).join(' · ')
    case 'actions': return Object.entries(b.data).filter(([, v]) => v).length + ' azioni'
    case 'save': return b.data.label
    case 'contacts': return Object.entries(b.data).filter(([, v]) => v).length + ' righe'
    case 'social': return b.data.items.map(i => i.label).join(', ') || 'Nessun link'
    case 'booking': return `${b.data.title} · ${b.data.duration}`
    case 'projects': return b.data.items.length + ' progetti'
    case 'qr': return b.data.mode === 'vcard' ? 'vCard offline' : 'Link pagina'
    case 'badges': return b.data.items.length + ' badge'
    case 'availability': return b.data.note
  }
}

const Check2 = ({ label, on, onChange, missing }: { label: string; on: boolean; onChange: (v: boolean) => void; missing?: boolean }) => (
  <div className="flex items-center justify-between rounded-xl bg-white px-3 ring-1 ring-slate-200">
    <span className="text-[15px] font-medium">{label}{missing && <span className="ml-1.5 text-xs font-normal text-amber-600">manca nel Profilo</span>}</span>
    <Toggle label={label} on={on} onChange={onChange} />
  </div>
)

function BlockForm({ b, api, p }: { b: Block; api: Api; p: Profile }) {
  const set = <T extends Block>(fn: (d: T['data']) => T['data']) => api.patch(b.id, x => ({ ...x, data: fn(x.data as T['data']) } as Block))
  switch (b.type) {
    case 'header': return (
      <div className="space-y-2">
        <Check2 label="Mostra bio" on={b.data.showBio} onChange={v => set<typeof b>(d => ({ ...d, showBio: v }))} />
        <Check2 label="Badge verificato" on={b.data.verified} onChange={v => set<typeof b>(d => ({ ...d, verified: v }))} />
        <p className="px-1 pt-1 text-xs text-slate-500">Nome, foto e testi si modificano nel tab Profilo; il layout in Stile.</p>
      </div>
    )
    case 'actions': return (
      <div className="space-y-2">
        {([['call', 'Chiama', p.phone], ['email', 'Email', p.email], ['whatsapp', 'WhatsApp', p.whatsapp], ['telegram', 'Telegram', p.telegram], ['website', 'Sito Web', p.website]] as const).map(([k, l, v]) => (
          <Check2 key={k} label={l} on={b.data[k]} missing={b.data[k] && !v} onChange={on => set<typeof b>(d => ({ ...d, [k]: on }))} />
        ))}
      </div>
    )
    case 'save': return <Field label="Testo del pulsante" value={b.data.label} onChange={v => set<typeof b>(() => ({ label: v }))} />
    case 'contacts': return (
      <div className="space-y-2">
        {([['phone', 'Telefono', p.phone], ['email', 'Email', p.email], ['website', 'Sito web', p.website], ['address', 'Sede', p.address]] as const).map(([k, l, v]) => (
          <Check2 key={k} label={l} on={b.data[k]} missing={b.data[k] && !v} onChange={on => set<typeof b>(d => ({ ...d, [k]: on }))} />
        ))}
      </div>
    )
    case 'social': {
      const kinds: { k: LinkKind; l: string }[] = [
        { k: 'linkedin', l: 'LinkedIn' }, { k: 'instagram', l: 'Instagram' }, { k: 'github', l: 'GitHub' },
        { k: 'website', l: 'Sito web' }, { k: 'portfolio', l: 'Portfolio' }, { k: 'custom', l: 'Link custom' },
      ]
      return (
        <div className="space-y-3">
          {b.data.items.map(it => (
            <div key={it.id} className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
              <div className="flex items-center gap-2">
                <span className="text-slate-600"><Brand kind={it.kind} className="size-5" /></span>
                <select value={it.kind} aria-label="Tipo di link"
                  onChange={e => { const k = e.target.value as LinkKind; set<typeof b>(x => ({ items: x.items.map(i => i.id === it.id ? { ...i, kind: k, label: kinds.some(kk => kk.l === i.label) || !i.label ? kinds.find(kk => kk.k === k)!.l : i.label } : i) })) }}
                  className="h-11 flex-1 rounded-xl bg-slate-100 px-3 text-[15px] font-medium">
                  {kinds.map(k => <option key={k.k} value={k.k}>{k.l}</option>)}
                </select>
                <button aria-label="Rimuovi link" onClick={() => set<typeof b>(x => ({ items: x.items.filter(i => i.id !== it.id) }))} className="grid size-11 place-items-center rounded-xl text-slate-400 active:bg-slate-100"><X className="size-5" /></button>
              </div>
              <Field label="Etichetta" value={it.label} onChange={v => set<typeof b>(x => ({ items: x.items.map(i => i.id === it.id ? { ...i, label: v } : i) }))} />
              <Field label="URL (vuoto = nascosto)" inputMode="url" value={it.url} placeholder="https://" onChange={v => set<typeof b>(x => ({ items: x.items.map(i => i.id === it.id ? { ...i, url: v } : i) }))} />
            </div>
          ))}
          <AddRow label="Aggiungi link" onClick={() => set<typeof b>(x => ({ items: [...x.items, { id: uid(), kind: 'custom', label: 'Link custom', url: '' }] }))} />
        </div>
      )
    }
    case 'booking': return (
      <div className="space-y-3">
        <Field label="Titolo" value={b.data.title} onChange={v => set<typeof b>(d => ({ ...d, title: v }))} />
        <div className="grid grid-cols-[1fr_6.5rem] gap-3">
          <Field label="Link Calendly / agenda" inputMode="url" value={b.data.url} onChange={v => set<typeof b>(d => ({ ...d, url: v }))} />
          <Field label="Durata" value={b.data.duration} onChange={v => set<typeof b>(d => ({ ...d, duration: v }))} />
        </div>
      </div>
    )
    case 'projects': return (
      <div className="space-y-3">
        {b.data.items.map(x0 => (
          <div key={x0.id} className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <div className="flex items-end gap-2">
              <div className="flex-1"><Field label="Titolo" value={x0.title} onChange={v => set<typeof b>(x => ({ items: x.items.map(i => i.id === x0.id ? { ...i, title: v } : i) }))} /></div>
              <button aria-label="Rimuovi progetto" onClick={() => set<typeof b>(x => ({ items: x.items.filter(i => i.id !== x0.id) }))} className="grid size-12 place-items-center rounded-xl text-slate-400 active:bg-slate-100"><X className="size-5" /></button>
            </div>
            <Field label="Descrizione" value={x0.desc} onChange={v => set<typeof b>(x => ({ items: x.items.map(i => i.id === x0.id ? { ...i, desc: v } : i) }))} />
            <Field label="URL" inputMode="url" value={x0.url} onChange={v => set<typeof b>(x => ({ items: x.items.map(i => i.id === x0.id ? { ...i, url: v } : i) }))} />
          </div>
        ))}
        <AddRow label="Aggiungi progetto" onClick={() => set<typeof b>(x => ({ items: [...x.items, { id: uid(), title: 'Nuovo progetto', desc: '', url: '' }] }))} />
      </div>
    )
    case 'qr': return (
      <div className="space-y-2">
        <Segmented id={`qr-${b.id}`} value={b.data.mode} onChange={v => set<typeof b>(() => ({ mode: v }))}
          options={[{ v: 'vcard', label: 'Contatto (offline)' }, { v: 'url', label: 'Link pagina' }]} />
        <p className="px-1 text-xs text-slate-500">{b.data.mode === 'vcard' ? 'Il QR contiene la vCard compatta: funziona senza internet.' : 'Il QR apre il tuo sito o l’indirizzo della card.'}</p>
      </div>
    )
    case 'badges': return (
      <div className="space-y-3">
        {b.data.items.map(x0 => (
          <div key={x0.id} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
            <Field label="Badge" value={x0.label} onChange={v => set<typeof b>(x => ({ items: x.items.map(i => i.id === x0.id ? { ...i, label: v } : i) }))} />
            <Field label="Ente" value={x0.issuer} onChange={v => set<typeof b>(x => ({ items: x.items.map(i => i.id === x0.id ? { ...i, issuer: v } : i) }))} />
            <button aria-label="Rimuovi badge" onClick={() => set<typeof b>(x => ({ items: x.items.filter(i => i.id !== x0.id) }))} className="grid size-12 place-items-center rounded-xl text-slate-400 active:bg-slate-100"><X className="size-5" /></button>
          </div>
        ))}
        <AddRow label="Aggiungi badge" onClick={() => set<typeof b>(x => ({ items: [...x.items, { id: uid(), label: '', issuer: '' }] }))} />
      </div>
    )
    case 'availability': return (
      <div className="space-y-3">
        <Segmented id={`av-${b.id}`} value={b.data.status} onChange={v => set<typeof b>(d => ({ ...d, status: v }))}
          options={[{ v: 'open', label: 'Libero' }, { v: 'busy', label: 'Occupato' }, { v: 'away', label: 'Assente' }]} />
        <Field label="Nota" value={b.data.note} onChange={v => set<typeof b>(d => ({ ...d, note: v }))} />
      </div>
    )
  }
}

const AddRow = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button onClick={() => { haptic(); onClick() }} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[15px] font-semibold text-slate-700 active:bg-slate-100">
    <Plus className="size-5" /> {label}
  </button>
)

function BlockItem({ b, p, api, open, setOpen, index, count, onDragEnd }: {
  b: Block; p: Profile; api: Api; open: boolean; setOpen: (v: boolean) => void; index: number; count: number; onDragEnd: () => void
}) {
  const controls = useDragControls()
  const meta = BLOCK_META[b.type]
  return (
    <Reorder.Item value={b} dragListener={false} dragControls={controls} onDragEnd={onDragEnd}
      layout="position"
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -40, transition: { duration: 0.18 } }}
      whileDrag={{ scale: 1.03, boxShadow: '0 18px 40px -12px rgb(15 23 42 / 0.35)', zIndex: 20 }}
      className="relative list-none rounded-[1.4rem] bg-white ring-1 ring-slate-200/80"
    >
      <div className="flex items-center">
        <button aria-label={`Trascina ${meta.label}`} onPointerDown={e => { haptic(12); controls.start(e) }}
          className="grid h-[68px] w-11 shrink-0 cursor-grab touch-none place-items-center text-slate-300 active:cursor-grabbing active:text-slate-600">
          <GripVertical className="size-5" />
        </button>
        <button onClick={() => { haptic(); setOpen(!open) }} aria-expanded={open}
          className={`flex min-w-0 flex-1 items-center gap-3 py-3 text-left transition-opacity ${b.enabled ? '' : 'opacity-45'}`}>
          <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${b.enabled ? 'text-white' : 'bg-slate-100 text-slate-500'}`} style={b.enabled ? { background: 'var(--accent)' } : undefined}>{BLOCK_ICON[b.type]}</span>
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold leading-tight">{meta.label}</span>
            <span className="block truncate text-[13px] text-slate-500">{summary(b, p)}</span>
          </span>
        </button>
        <Toggle label={`Mostra ${meta.label}`} on={b.enabled} onChange={v => api.patch(b.id, x => ({ ...x, enabled: v }))} />
        <span className="w-1" />
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }} className="overflow-hidden">
            <div className="border-t border-slate-100 bg-slate-50/60 px-4 pb-3 pt-4">
              <BlockForm b={b} api={api} p={p} />
              <div className="mt-4 flex items-center gap-1 border-t border-slate-200/70 pt-3">
                <button disabled={index === 0} onClick={() => api.move(b.id, -1)} aria-label="Sposta su" className="grid size-11 place-items-center rounded-xl text-slate-600 active:bg-slate-100 disabled:opacity-30"><ChevronUp className="size-5" /></button>
                <button disabled={index === count - 1} onClick={() => api.move(b.id, 1)} aria-label="Sposta giù" className="grid size-11 place-items-center rounded-xl text-slate-600 active:bg-slate-100 disabled:opacity-30"><ChevronDown className="size-5" /></button>
                <span className="flex-1" />
                <button onClick={() => api.remove(b.id)} className="flex h-11 items-center gap-2 rounded-xl px-3 text-[15px] font-medium text-rose-700 active:bg-rose-50"><Trash2 className="size-4" /> Rimuovi</button>
                <button onClick={() => setOpen(false)} className="flex h-11 items-center gap-1.5 rounded-xl bg-slate-900 px-4 text-[15px] font-semibold text-white active:bg-slate-700"><Check className="size-4" /> Fatto</button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </Reorder.Item>
  )
}

export function BlocksPanel({ state, api, onReorder, onAddOpen, openId, setOpenId, onDragDone }: {
  state: CardState; api: Api; onReorder: (b: Block[]) => void; onAddOpen: () => void
  openId: string | null; setOpenId: (id: string | null) => void; onDragDone: () => void
}) {
  return (
    <div>
      <p className="mb-3 px-1 text-[13px] text-slate-500">Trascina <GripVertical className="inline size-3.5 -translate-y-px" /> per riordinare, l’interruttore mostra o nasconde, tocca un blocco per le opzioni.</p>
      <Reorder.Group axis="y" values={state.blocks} onReorder={b => { haptic(4); onReorder(b) }} className="space-y-2.5">
        <AnimatePresence initial={false}>
          {state.blocks.map((b, i) => (
            <BlockItem key={b.id} b={b} p={state.profile} api={api} index={i} count={state.blocks.length}
              open={openId === b.id} setOpen={v => setOpenId(v ? b.id : null)} onDragEnd={onDragDone} />
          ))}
        </AnimatePresence>
      </Reorder.Group>
      <motion.button whileTap={{ scale: 0.98 }} onClick={() => { haptic(); onAddOpen() }}
        className="mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-[1.4rem] border-2 border-dashed border-slate-300 text-[15px] font-semibold text-slate-700 active:bg-slate-100">
        <Plus className="size-5" /> Aggiungi blocco
      </motion.button>
    </div>
  )
}

export function Library({ state, onAdd }: { state: CardState; onAdd: (t: BlockType) => void }) {
  return (
    <div>
      {(['Identità', 'Contatti', 'Avanzati'] as const).map(g => (
        <div key={g}>
          <H>{g}</H>
          <div className="space-y-2">
            {(Object.keys(BLOCK_META) as BlockType[]).filter(t => BLOCK_META[t].group === g).map(t => {
              const m = BLOCK_META[t], present = state.blocks.some(b => b.type === t), disabled = m.single && present
              return (
                <motion.button key={t} whileTap={disabled ? undefined : { scale: 0.98 }} disabled={disabled} onClick={() => onAdd(t)}
                  className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left ring-1 ring-slate-200 disabled:opacity-50">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-700">{BLOCK_ICON[t]}</span>
                  <span className="flex-1"><span className="block text-[15px] font-semibold">{m.label}</span><span className="block text-[13px] text-slate-500">{m.hint}</span></span>
                  <span className="text-xs font-medium text-slate-400">{disabled ? 'Già presente' : <Plus className="size-5 text-slate-700" />}</span>
                </motion.button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

export function StylePanel({ state, setTheme, setSlug }: {
  state: CardState; setTheme: (t: Partial<CardState['theme']>) => void; setSlug: (s: string) => void
}) {
  const t = state.theme
  const sel = (on: boolean) => on ? 'ring-2 ring-slate-900' : 'ring-1 ring-slate-200'
  const custom = !SWATCHES.some(s => s.hex === t.color)
  return (
    <div>
      <H>Colore principale</H>
      <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
        {SWATCHES.map(s => (
          <button key={s.hex} title={s.name} aria-label={s.name} aria-pressed={t.color === s.hex} onClick={() => { haptic(); setTheme({ color: s.hex }) }}
            className={`grid size-10 place-items-center rounded-full ring-offset-2 transition-transform active:scale-90 ${t.color === s.hex ? 'ring-2 ring-slate-900' : ''}`} style={{ background: s.hex }}>
            {t.color === s.hex && <Check className="size-4 text-white" strokeWidth={3} />}
          </button>
        ))}
        <label title="Colore personalizzato" className={`relative grid size-10 cursor-pointer place-items-center overflow-hidden rounded-full border border-slate-300 ring-offset-2 ${custom ? 'ring-2 ring-slate-900' : ''}`} style={custom ? { background: t.color } : undefined}>
          <input type="color" value={t.color} onChange={e => setTheme({ color: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Colore personalizzato" />
          <Pipette className={`size-4 ${custom ? 'text-white' : 'text-slate-600'}`} />
        </label>
      </div>

      <H>Tema della card</H>
      <Segmented id="dark" value={t.dark ? 'dark' : 'light'} onChange={v => setTheme({ dark: v === 'dark' })}
        options={[{ v: 'light', label: <><Sun className="size-4" />Chiaro</> }, { v: 'dark', label: <><Moon className="size-4" />Scuro</> }]} />

      <H>Stile pulsanti</H>
      <div className="grid grid-cols-3 gap-2">
        {([['soft', 'Morbido', 'rounded-xl'], ['pill', 'Pillola', 'rounded-full'], ['sharp', 'Netto', 'rounded-sm']] as [ButtonStyle, string, string][]).map(([v, l, rr]) => (
          <button key={v} onClick={() => { haptic(); setTheme({ buttons: v }) }} aria-pressed={t.buttons === v}
            className={`flex h-[76px] flex-col items-center justify-center gap-2 rounded-2xl bg-white ${sel(t.buttons === v)}`}>
            <span className={`h-6 w-16 ${rr}`} style={{ background: 'var(--accent)' }} />
            <span className="text-[13px] font-medium text-slate-600">{l}</span>
          </button>
        ))}
      </div>

      <H>Intestazione</H>
      <div className="grid grid-cols-3 gap-2">
        {([['wave', 'Onda'], ['centered', 'Centrata'], ['left', 'Compatta']] as [HeaderLayout, string][]).map(([v, l]) => (
          <button key={v} onClick={() => { haptic(); setTheme({ header: v }) }} aria-pressed={t.header === v}
            className={`flex flex-col items-center gap-2 rounded-2xl bg-white p-2.5 ${sel(t.header === v)}`}>
            <span className="relative h-16 w-full overflow-hidden rounded-lg bg-slate-100">
              {v === 'wave' && <><span className="card-wave absolute inset-x-0 top-0 h-7" style={{ background: 'var(--accent)' }} /><span className="absolute left-1/2 top-4 size-7 -translate-x-1/2 rounded-full bg-slate-400 ring-2 ring-slate-100" /><span className="absolute left-1/2 top-12 h-1.5 w-10 -translate-x-1/2 rounded bg-slate-500" /></>}
              {v === 'centered' && <><span className="absolute left-1/2 top-2 size-7 -translate-x-1/2 rounded-full bg-slate-400" /><span className="absolute left-1/2 top-11 h-1.5 w-10 -translate-x-1/2 rounded bg-slate-500" /></>}
              {v === 'left' && <><span className="absolute left-2 top-4 size-7 rounded-full bg-slate-400" /><span className="absolute left-11 top-5 h-1.5 w-8 rounded bg-slate-500" /><span className="absolute left-11 top-8 h-1 w-6 rounded" style={{ background: 'var(--accent)' }} /></>}
            </span>
            <span className="text-[13px] font-medium text-slate-600">{l}</span>
          </button>
        ))}
      </div>

      {t.header === 'wave' && (() => {
        const cv = t.cover, setCover = (x: Partial<NonNullable<typeof cv>>) => setTheme({ cover: { ...(cv || brandCover()), ...x } })
        const followsAccent = !cv
        return (<>
          <H>Copertina</H>
          <div className="space-y-3 rounded-2xl bg-white p-3 ring-1 ring-slate-200">
            <div className="flex items-center gap-3">
              <button title={`Rosso ${COMPANY.name}`} aria-label={`Copertina rosso ${COMPANY.name}`} aria-pressed={cv?.color === COMPANY.color} onClick={() => { haptic(); setCover({ color: COMPANY.color }) }}
                className={`grid size-10 place-items-center rounded-full ring-offset-2 ${cv?.color === COMPANY.color ? 'ring-2 ring-slate-900' : ''}`} style={{ background: COMPANY.color }}>
                {cv?.color === COMPANY.color && <Check className="size-4 text-white" strokeWidth={3} />}
              </button>
              <button title="Come il colore principale" aria-label="Copertina come il colore principale" aria-pressed={followsAccent} onClick={() => { haptic(); setTheme({ cover: undefined }) }}
                className={`grid size-10 place-items-center rounded-full ring-offset-2 ${followsAccent ? 'ring-2 ring-slate-900' : ''}`} style={{ background: t.color }}>
                {followsAccent && <Check className="size-4 text-white" strokeWidth={3} />}
              </button>
              <label title="Colore personalizzato" className={`relative grid size-10 cursor-pointer place-items-center overflow-hidden rounded-full border border-slate-300 ring-offset-2 ${cv && cv.color !== COMPANY.color ? 'ring-2 ring-slate-900' : ''}`} style={cv && cv.color !== COMPANY.color ? { background: cv.color } : undefined}>
                <input type="color" value={cv?.color || t.color} onChange={e => setCover({ color: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Colore copertina personalizzato" />
                <Pipette className={`size-4 ${cv && cv.color !== COMPANY.color ? 'text-white' : 'text-slate-600'}`} />
              </label>
            </div>
            <div className="flex items-center justify-between gap-3">
              <span className="text-[15px] font-medium text-slate-800">Logotipo {COMPANY.name}</span>
              <Toggle on={!!cv?.logo} onChange={v => setCover({ logo: v })} label={`Logotipo ${COMPANY.name}`} />
            </div>
          </div>
        </>)
      })()}

      <H>Indirizzo della card</H>
      <label className="flex h-12 items-center rounded-xl border border-slate-200 bg-white pl-3.5 text-[16px] focus-within:border-slate-900 focus-within:ring-4 focus-within:ring-slate-900/10">
        <span className="max-w-[55%] truncate text-slate-400">{publicBase().replace(/^https?:\/\//, '')}</span>
        <input value={state.slug} onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24))} className="h-full min-w-0 flex-1 bg-transparent pr-3 outline-none" aria-label="Indirizzo della card" />
      </label>
      <p className="mt-1.5 px-1 text-xs text-slate-500">Il tuo link pubblico (attivalo da Account). Lo usa anche il QR “Link pagina” se non hai un sito.</p>
    </div>
  )
}
