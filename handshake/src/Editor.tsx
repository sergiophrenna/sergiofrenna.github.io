import { AnimatePresence, Reorder, motion, useDragControls } from 'framer-motion'
import {
  GripVertical, ChevronDown, ChevronUp, Trash2, Plus, Camera, UserRound, Zap, Link2, CalendarClock,
  LayoutGrid, QrCode, BadgeCheck, CircleDot, X, Check,
} from 'lucide-react'
import { type ReactNode } from 'react'
import {
  BLOCK_META, PALETTES, uid, type Block, type BlockType, type ButtonStyle, type CardState,
  type HeaderLayout, type LinkKind, type PaletteId,
} from './model'
import { Brand } from './CardView'
import { Field, Segmented, Toggle, haptic } from './ui'

export const BLOCK_ICON: Record<BlockType, ReactNode> = {
  header: <UserRound className="size-5" />, actions: <Zap className="size-5" />, links: <Link2 className="size-5" />,
  booking: <CalendarClock className="size-5" />, projects: <LayoutGrid className="size-5" />, qr: <QrCode className="size-5" />,
  badges: <BadgeCheck className="size-5" />, availability: <CircleDot className="size-5" />,
}

type Patch = (b: Block) => Block
interface Api {
  patch: (id: string, fn: Patch) => void
  remove: (id: string) => void
  move: (id: string, dir: -1 | 1) => void
}

function summary(b: Block): string {
  switch (b.type) {
    case 'header': return [b.data.name, b.data.role].filter(Boolean).join(' · ')
    case 'actions': return Object.entries(b.data.show).filter(([, v]) => v).length + ' azioni attive'
    case 'links': return b.data.items.map(i => i.label).join(', ') || 'Nessun link'
    case 'booking': return `${b.data.title} · ${b.data.duration}`
    case 'projects': return b.data.items.length + ' progetti'
    case 'qr': return b.data.mode === 'vcard' ? 'Contiene la vCard (offline)' : 'Apre il link della card'
    case 'badges': return b.data.items.length + ' badge'
    case 'availability': return b.data.note
  }
}

/* ---------- Per-block forms ---------- */
function BlockForm({ b, api }: { b: Block; api: Api }) {
  const set = <T extends Block>(fn: (d: T['data']) => T['data']) => api.patch(b.id, x => ({ ...x, data: fn(x.data as T['data']) } as Block))
  const list = 'space-y-3'
  switch (b.type) {
    case 'header': {
      const d = b.data
      const onPhoto = (f?: File) => {
        if (!f) return
        const img = new Image(); const url = URL.createObjectURL(f)
        img.onload = () => {
          const s = 240, c = document.createElement('canvas'); c.width = c.height = s
          const k = Math.max(s / img.width, s / img.height), w = img.width * k, h = img.height * k
          c.getContext('2d')!.drawImage(img, (s - w) / 2, (s - h) / 2, w, h)
          set<typeof b>(x => ({ ...x, photo: c.toDataURL('image/jpeg', 0.82) })); URL.revokeObjectURL(url)
        }
        img.src = url
      }
      return (
        <div className={list}>
          <div className="flex items-center gap-3">
            <label className="flex h-12 flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-stone-300 text-[15px] font-medium text-stone-700 active:bg-stone-100">
              <Camera className="size-5" /> {d.photo ? 'Cambia foto' : 'Carica foto'}
              <input type="file" accept="image/*" className="sr-only" onChange={e => onPhoto(e.target.files?.[0])} />
            </label>
            {d.photo && <button onClick={() => set<typeof b>(x => ({ ...x, photo: '' }))} className="h-12 rounded-xl px-4 text-[15px] text-stone-500 active:bg-stone-100">Usa iniziali</button>}
          </div>
          <Field label="Nome e cognome" value={d.name} onChange={v => set<typeof b>(x => ({ ...x, name: v }))} />
          <div className="grid grid-cols-2 gap-3">
            <Field label="Ruolo" value={d.role} onChange={v => set<typeof b>(x => ({ ...x, role: v }))} />
            <Field label="Azienda / progetto" value={d.company} onChange={v => set<typeof b>(x => ({ ...x, company: v }))} />
          </div>
          <Field label={`Bio breve · ${d.bio.length}/160`} multiline value={d.bio} onChange={v => set<typeof b>(x => ({ ...x, bio: v.slice(0, 160) }))} placeholder="Una frase su cosa fai e per chi" />
        </div>
      )
    }
    case 'actions': {
      const d = b.data
      const row = (k: keyof typeof d.show, label: string, field?: keyof Omit<typeof d, 'show'>, ph?: string, im?: 'tel' | 'email' | 'text') => (
        <div key={k} className="rounded-2xl bg-white p-3 ring-1 ring-stone-200">
          <div className="flex items-center justify-between">
            <span className="text-[15px] font-medium">{label}</span>
            <Toggle label={label} on={d.show[k]} onChange={v => set<typeof b>(x => ({ ...x, show: { ...x.show, [k]: v } }))} />
          </div>
          <AnimatePresence initial={false}>
            {field && d.show[k] && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="pt-1"><Field label={ph!} inputMode={im} value={d[field] as string} onChange={v => set<typeof b>(x => ({ ...x, [field]: v }))} /></div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      )
      return (
        <div className="space-y-2">
          {row('save', 'Salva contatto (.vcf)')}
          {row('call', 'Chiama', 'phone', 'Telefono', 'tel')}
          {row('email', 'Email', 'email', 'Indirizzo email', 'email')}
          {row('whatsapp', 'WhatsApp', 'whatsapp', 'Numero WhatsApp', 'tel')}
          {row('telegram', 'Telegram', 'telegram', 'Username Telegram (senza @)')}
        </div>
      )
    }
    case 'links': {
      const kinds: { k: LinkKind; l: string }[] = [
        { k: 'linkedin', l: 'LinkedIn' }, { k: 'instagram', l: 'Instagram' }, { k: 'github', l: 'GitHub' },
        { k: 'website', l: 'Sito web' }, { k: 'portfolio', l: 'Portfolio' }, { k: 'custom', l: 'Custom' },
      ]
      return (
        <div className={list}>
          {b.data.items.map(it => (
            <div key={it.id} className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-stone-200">
              <div className="flex items-center gap-2">
                <span className="text-orange-700"><Brand kind={it.kind} /></span>
                <select value={it.kind} aria-label="Tipo di link"
                  onChange={e => { const k = e.target.value as LinkKind; set<typeof b>(x => ({ items: x.items.map(i => i.id === it.id ? { ...i, kind: k, label: i.label && !kinds.some(kk => kk.l === i.label) ? i.label : kinds.find(kk => kk.k === k)!.l } : i) })) }}
                  className="h-11 flex-1 rounded-xl bg-stone-100 px-3 text-[15px] font-medium">
                  {kinds.map(k => <option key={k.k} value={k.k}>{k.l}</option>)}
                </select>
                <button aria-label="Rimuovi link" onClick={() => set<typeof b>(x => ({ items: x.items.filter(i => i.id !== it.id) }))} className="grid size-11 place-items-center rounded-xl text-stone-400 active:bg-stone-100"><X className="size-5" /></button>
              </div>
              <Field label="Etichetta" value={it.label} onChange={v => set<typeof b>(x => ({ items: x.items.map(i => i.id === it.id ? { ...i, label: v } : i) }))} />
              <Field label="URL" inputMode="url" value={it.url} placeholder="https://" onChange={v => set<typeof b>(x => ({ items: x.items.map(i => i.id === it.id ? { ...i, url: v } : i) }))} />
            </div>
          ))}
          <AddRow label="Aggiungi link" onClick={() => set<typeof b>(x => ({ items: [...x.items, { id: uid(), kind: 'custom', label: 'Nuovo link', url: '' }] }))} />
        </div>
      )
    }
    case 'booking': return (
      <div className={list}>
        <Field label="Titolo" value={b.data.title} onChange={v => set<typeof b>(x => ({ ...x, title: v }))} />
        <div className="grid grid-cols-[1fr_7rem] gap-3">
          <Field label="Link Calendly / agenda" inputMode="url" value={b.data.url} onChange={v => set<typeof b>(x => ({ ...x, url: v }))} />
          <Field label="Durata" value={b.data.duration} onChange={v => set<typeof b>(x => ({ ...x, duration: v }))} />
        </div>
      </div>
    )
    case 'projects': return (
      <div className={list}>
        {b.data.items.map(p => (
          <div key={p.id} className="space-y-2 rounded-2xl bg-white p-3 ring-1 ring-stone-200">
            <div className="flex items-end gap-2">
              <div className="flex-1"><Field label="Titolo" value={p.title} onChange={v => set<typeof b>(x => ({ items: x.items.map(i => i.id === p.id ? { ...i, title: v } : i) }))} /></div>
              <button aria-label="Rimuovi progetto" onClick={() => set<typeof b>(x => ({ items: x.items.filter(i => i.id !== p.id) }))} className="grid size-12 place-items-center rounded-xl text-stone-400 active:bg-stone-100"><X className="size-5" /></button>
            </div>
            <Field label="Descrizione" value={p.desc} onChange={v => set<typeof b>(x => ({ items: x.items.map(i => i.id === p.id ? { ...i, desc: v } : i) }))} />
            <Field label="URL" inputMode="url" value={p.url} onChange={v => set<typeof b>(x => ({ items: x.items.map(i => i.id === p.id ? { ...i, url: v } : i) }))} />
          </div>
        ))}
        <AddRow label="Aggiungi progetto" onClick={() => set<typeof b>(x => ({ items: [...x.items, { id: uid(), title: 'Nuovo progetto', desc: '', url: '' }] }))} />
      </div>
    )
    case 'qr': return (
      <div className="space-y-2">
        <p className="text-[13px] text-stone-500">Cosa contiene il codice QR</p>
        <Segmented id={`qr-${b.id}`} value={b.data.mode} onChange={v => set<typeof b>(() => ({ mode: v }))}
          options={[{ v: 'link', label: 'Link card' }, { v: 'vcard', label: 'vCard offline' }]} />
      </div>
    )
    case 'badges': return (
      <div className={list}>
        {b.data.items.map(x0 => (
          <div key={x0.id} className="grid grid-cols-[1fr_1fr_auto] items-end gap-2">
            <Field label="Badge" value={x0.label} onChange={v => set<typeof b>(x => ({ items: x.items.map(i => i.id === x0.id ? { ...i, label: v } : i) }))} />
            <Field label="Ente" value={x0.issuer} onChange={v => set<typeof b>(x => ({ items: x.items.map(i => i.id === x0.id ? { ...i, issuer: v } : i) }))} />
            <button aria-label="Rimuovi badge" onClick={() => set<typeof b>(x => ({ items: x.items.filter(i => i.id !== x0.id) }))} className="grid size-12 place-items-center rounded-xl text-stone-400 active:bg-stone-100"><X className="size-5" /></button>
          </div>
        ))}
        <AddRow label="Aggiungi badge" onClick={() => set<typeof b>(x => ({ items: [...x.items, { id: uid(), label: '', issuer: '' }] }))} />
      </div>
    )
    case 'availability': return (
      <div className={list}>
        <Segmented id={`av-${b.id}`} value={b.data.status} onChange={v => set<typeof b>(x => ({ ...x, status: v }))}
          options={[{ v: 'open', label: 'Libero' }, { v: 'busy', label: 'Occupato' }, { v: 'away', label: 'Assente' }]} />
        <Field label="Nota" value={b.data.note} onChange={v => set<typeof b>(x => ({ ...x, note: v }))} />
      </div>
    )
  }
}

const AddRow = ({ label, onClick }: { label: string; onClick: () => void }) => (
  <button onClick={() => { haptic(); onClick() }} className="flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[15px] font-semibold text-orange-800 active:bg-orange-50">
    <Plus className="size-5" /> {label}
  </button>
)

/* ---------- Reorderable item ---------- */
function BlockItem({ b, api, open, setOpen, index, count, onDragEnd }: {
  b: Block; api: Api; open: boolean; setOpen: (v: boolean) => void; index: number; count: number; onDragEnd: () => void
}) {
  const controls = useDragControls()
  const meta = BLOCK_META[b.type]
  return (
    <Reorder.Item value={b} dragListener={false} dragControls={controls} onDragEnd={onDragEnd}
      layout="position"
      initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, x: -40, transition: { duration: 0.18 } }}
      whileDrag={{ scale: 1.03, boxShadow: '0 18px 40px -12px rgb(28 25 23 / 0.35)', zIndex: 20 }}
      className="relative list-none rounded-[22px] bg-white ring-1 ring-stone-200/80"
    >
      <div className="flex items-center">
        <button aria-label={`Trascina ${meta.label}`}
          onPointerDown={e => { haptic(12); controls.start(e) }}
          className="grid h-[68px] w-11 shrink-0 touch-none cursor-grab place-items-center text-stone-300 active:cursor-grabbing active:text-stone-600">
          <GripVertical className="size-5" />
        </button>
        <button onClick={() => { haptic(); setOpen(!open) }} aria-expanded={open}
          className={`flex min-w-0 flex-1 items-center gap-3 py-3 text-left transition-opacity ${b.enabled ? '' : 'opacity-45'}`}>
          <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${b.enabled ? 'bg-orange-50 text-orange-800' : 'bg-stone-100 text-stone-500'}`}>{BLOCK_ICON[b.type]}</span>
          <span className="min-w-0">
            <span className="block text-[15px] font-semibold leading-tight">{meta.label}</span>
            <span className="block truncate text-[13px] text-stone-500">{summary(b)}</span>
          </span>
        </button>
        <Toggle label={`Mostra ${meta.label}`} on={b.enabled} onChange={v => api.patch(b.id, x => ({ ...x, enabled: v }))} />
        <span className="w-1" />
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: 'auto', opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }} className="overflow-hidden">
            <div className="border-t border-stone-100 px-4 pb-3 pt-4">
              <BlockForm b={b} api={api} />
              <div className="mt-4 flex items-center gap-1 border-t border-stone-100 pt-3">
                <button disabled={index === 0} onClick={() => api.move(b.id, -1)} aria-label="Sposta su" className="grid size-11 place-items-center rounded-xl text-stone-600 active:bg-stone-100 disabled:opacity-30"><ChevronUp className="size-5" /></button>
                <button disabled={index === count - 1} onClick={() => api.move(b.id, 1)} aria-label="Sposta giù" className="grid size-11 place-items-center rounded-xl text-stone-600 active:bg-stone-100 disabled:opacity-30"><ChevronDown className="size-5" /></button>
                <span className="flex-1" />
                <button onClick={() => api.remove(b.id)} className="flex h-11 items-center gap-2 rounded-xl px-3 text-[15px] font-medium text-red-700 active:bg-red-50">
                  <Trash2 className="size-4" /> Rimuovi
                </button>
                <button onClick={() => setOpen(false)} className="flex h-11 items-center gap-1.5 rounded-xl bg-stone-900 px-4 text-[15px] font-semibold text-white active:bg-stone-700">
                  <Check className="size-4" /> Fatto
                </button>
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
      <p className="mb-3 px-1 text-[13px] text-stone-500">Tieni premuto <GripVertical className="inline size-3.5 -translate-y-px" /> e trascina per riordinare. L'interruttore mostra o nasconde il blocco.</p>
      <Reorder.Group axis="y" values={state.blocks} onReorder={b => { haptic(4); onReorder(b) }} className="space-y-2.5">
        <AnimatePresence initial={false}>
          {state.blocks.map((b, i) => (
            <BlockItem key={b.id} b={b} api={api} index={i} count={state.blocks.length}
              open={openId === b.id} setOpen={v => setOpenId(v ? b.id : null)} onDragEnd={onDragDone} />
          ))}
        </AnimatePresence>
      </Reorder.Group>
      <motion.button whileTap={{ scale: 0.98 }} onClick={() => { haptic(); onAddOpen() }}
        className="mt-3 flex h-14 w-full items-center justify-center gap-2 rounded-[22px] border-2 border-dashed border-stone-300 text-[15px] font-semibold text-stone-700 active:bg-stone-100">
        <Plus className="size-5" /> Aggiungi blocco
      </motion.button>
    </div>
  )
}

export function Library({ state, onAdd }: { state: CardState; onAdd: (t: BlockType) => void }) {
  const groups = ['Base', 'Contatti', 'Avanzati'] as const
  return (
    <div className="space-y-5">
      {groups.map(g => (
        <div key={g}>
          <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">{g}</h3>
          <div className="space-y-2">
            {(Object.keys(BLOCK_META) as BlockType[]).filter(t => BLOCK_META[t].group === g).map(t => {
              const m = BLOCK_META[t]; const present = state.blocks.some(b => b.type === t)
              const disabled = m.single && present
              return (
                <motion.button key={t} whileTap={disabled ? undefined : { scale: 0.98 }} disabled={disabled} onClick={() => onAdd(t)}
                  className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left ring-1 ring-stone-200 disabled:opacity-50">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-orange-50 text-orange-800">{BLOCK_ICON[t]}</span>
                  <span className="flex-1">
                    <span className="block text-[15px] font-semibold">{m.label}</span>
                    <span className="block text-[13px] text-stone-500">{m.hint}</span>
                  </span>
                  <span className="text-[12px] font-medium text-stone-400">{disabled ? 'Già presente' : present ? '+ altro' : <Plus className="size-5 text-stone-700" />}</span>
                </motion.button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

/* ---------- Style panel ---------- */
export function StylePanel({ state, setTheme, setSlug }: {
  state: CardState; setTheme: (t: Partial<CardState['theme']>) => void; setSlug: (s: string) => void
}) {
  const t = state.theme
  const H = ({ children }: { children: ReactNode }) => <h3 className="mb-2.5 mt-6 px-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500 first:mt-0">{children}</h3>
  const sel = (on: boolean) => on ? 'ring-2 ring-orange-700 ring-offset-2 ring-offset-stone-100' : 'ring-1 ring-stone-200'
  return (
    <div>
      <H>Palette</H>
      <div className="grid grid-cols-5 gap-2">
        {(Object.keys(PALETTES) as PaletteId[]).map(id => {
          const p = PALETTES[id]
          return (
            <button key={id} onClick={() => { haptic(); setTheme({ palette: id }) }} aria-pressed={t.palette === id} className="flex flex-col items-center gap-1.5">
              <span className={`relative grid aspect-[3/4] w-full place-items-end overflow-hidden rounded-2xl p-1.5 transition-shadow ${sel(t.palette === id)}`} style={{ background: p.page }}>
                <span className="h-2 w-full rounded-full" style={{ background: p.accent }} />
                <span className="absolute left-1.5 top-1.5 size-4 rounded-full" style={{ background: p.text, opacity: .85 }} />
                {t.palette === id && <motion.span layoutId="pal-check" className="absolute right-1 top-1 grid size-5 place-items-center rounded-full bg-orange-700 text-white"><Check className="size-3" /></motion.span>}
              </span>
              <span className="text-[12px] font-medium text-stone-600">{p.label}</span>
            </button>
          )
        })}
      </div>

      <H>Stile pulsanti</H>
      <div className="grid grid-cols-2 gap-2">
        {([['pill', 'Pillola', 'rounded-full'], ['soft', 'Morbido', 'rounded-xl'], ['sharp', 'Netto', 'rounded-none'], ['outline', 'Contorno', 'rounded-xl']] as [ButtonStyle, string, string][]).map(([v, l, r]) => (
          <button key={v} onClick={() => { haptic(); setTheme({ buttons: v }) }} aria-pressed={t.buttons === v}
            className={`flex h-[72px] flex-col items-center justify-center gap-2 rounded-2xl bg-white transition-shadow ${sel(t.buttons === v)}`}>
            <span className={`h-6 w-24 ${r} ${v === 'outline' ? 'border-2 border-stone-800' : 'bg-stone-800'}`} />
            <span className="text-[13px] font-medium text-stone-600">{l}</span>
          </button>
        ))}
      </div>

      <H>Intestazione</H>
      <div className="grid grid-cols-3 gap-2">
        {([['classic', 'Classica'], ['centered', 'Centrata'], ['cover', 'Copertina']] as [HeaderLayout, string][]).map(([v, l]) => (
          <button key={v} onClick={() => { haptic(); setTheme({ header: v }) }} aria-pressed={t.header === v}
            className={`flex flex-col items-center gap-2 rounded-2xl bg-white p-2.5 transition-shadow ${sel(t.header === v)}`}>
            <span className="relative h-16 w-full overflow-hidden rounded-lg bg-stone-100">
              {v === 'cover' && <span className="absolute inset-x-0 top-0 h-6 bg-orange-200" />}
              {v === 'classic' && <><span className="absolute left-2 top-3 size-6 rounded-full bg-stone-400" /><span className="absolute left-10 top-4 h-1.5 w-8 rounded bg-stone-500" /><span className="absolute left-10 top-7 h-1 w-6 rounded bg-stone-300" /></>}
              {v === 'centered' && <><span className="absolute left-1/2 top-2 size-7 -translate-x-1/2 rounded-full bg-stone-400" /><span className="absolute left-1/2 top-11 h-1.5 w-10 -translate-x-1/2 rounded bg-stone-500" /></>}
              {v === 'cover' && <><span className="absolute left-2 top-3 size-7 rounded-full bg-stone-400 ring-2 ring-stone-100" /><span className="absolute left-2 top-11 h-1.5 w-10 rounded bg-stone-500" /></>}
            </span>
            <span className="text-[13px] font-medium text-stone-600">{l}</span>
          </button>
        ))}
      </div>

      <H>Indirizzo della card</H>
      <label className="flex h-12 items-center rounded-xl border border-stone-200 bg-white pl-3.5 text-[16px] focus-within:border-orange-700 focus-within:ring-4 focus-within:ring-orange-700/10">
        <span className="text-stone-400">hshk.me/</span>
        <input value={state.slug} onChange={e => setSlug(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '').slice(0, 24))}
          className="h-full flex-1 bg-transparent pr-3 outline-none" aria-label="Slug" />
      </label>
      <p className="mt-1.5 px-1 text-[12px] text-stone-500">Solo lettere minuscole, numeri e trattini. Il QR si aggiorna subito.</p>
    </div>
  )
}
