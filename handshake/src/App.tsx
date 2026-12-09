import { AnimatePresence, motion } from 'framer-motion'
import { Check, Copy, Download, Eye, Layers, Paintbrush, Send, Share2, Sparkles, RotateCcw } from 'lucide-react'
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { CardView, QrSvg } from './CardView'
import { BlocksPanel, Library, StylePanel } from './Editor'
import { BLOCK_META, PALETTES, PRESETS, buildVCard, cardUrl, headerOf, newBlock, type Block, type BlockType, type CardState } from './model'
import { Segmented, Sheet, Toast, haptic } from './ui'

/* Working brand name — single constant so it can be swapped after name clearance */
const BRAND = 'Handshake'
const KEY = 'handshake.card.v1'

const load = (): CardState => {
  try { const s = localStorage.getItem(KEY); if (s) return JSON.parse(s) } catch { /* ignore */ }
  return PRESETS[0].make()
}

type Mode = 'preview' | 'edit'

export default function App() {
  const [state, setState] = useState<CardState>(load)
  const [mode, setMode] = useState<Mode>('preview')
  const [tab, setTab] = useState<'blocks' | 'style'>('blocks')
  const [openId, setOpenId] = useState<string | null>(null)
  const [sheet, setSheet] = useState<null | 'add' | 'share' | 'presets'>(null)
  const [toast, setToast] = useState<{ id: number; msg: string; undo?: boolean } | null>(null)
  const [saved, setSaved] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [highlight, setHighlight] = useState<{ id: string; n: number } | null>(null)
  const undoRef = useRef<CardState | null>(null)
  const lastEdit = useRef({ id: '', t: 0 })
  const toastTimer = useRef<number>(0)
  const firstRun = useRef(true)

  /* Persist (debounced) + modeless "saved" feedback */
  useEffect(() => {
    if (firstRun.current) { firstRun.current = false; return }
    setSaved('saving')
    const t = window.setTimeout(() => {
      try { localStorage.setItem(KEY, JSON.stringify(state)) } catch { /* quota */ }
      setSaved('saved')
    }, 350)
    return () => clearTimeout(t)
  }, [state])
  useEffect(() => { if (saved === 'saved') { const t = setTimeout(() => setSaved('idle'), 1600); return () => clearTimeout(t) } }, [saved])

  const say = useCallback((msg: string, undo = false) => {
    clearTimeout(toastTimer.current)
    setToast({ id: Date.now(), msg, undo })
    toastTimer.current = window.setTimeout(() => setToast(null), undo ? 5000 : 2200)
  }, [])

  const snapshot = () => { undoRef.current = state }
  const undo = () => { if (undoRef.current) { setState(undoRef.current); undoRef.current = null; setToast(null); haptic(10) } }

  /* Flash the edited block in the live preview — once per editing burst, not per keystroke */
  const markEdited = (id: string) => {
    const now = Date.now()
    if (lastEdit.current.id !== id || now - lastEdit.current.t > 1500) setHighlight(h => ({ id, n: (h?.n ?? 0) + 1 }))
    lastEdit.current = { id, t: now }
  }

  const api = {
    patch: (id: string, fn: (b: Block) => Block) => { setState(s => ({ ...s, blocks: s.blocks.map(b => b.id === id ? fn(b) : b) })); markEdited(id) },
    remove: (id: string) => {
      const b = state.blocks.find(x => x.id === id)!
      snapshot(); haptic(14)
      setState(s => ({ ...s, blocks: s.blocks.filter(x => x.id !== id) })); setOpenId(null)
      say(`${BLOCK_META[b.type].label} rimosso`, true)
    },
    move: (id: string, dir: -1 | 1) => {
      haptic(); setState(s => {
        const i = s.blocks.findIndex(b => b.id === id), j = i + dir
        if (j < 0 || j >= s.blocks.length) return s
        const arr = [...s.blocks];[arr[i], arr[j]] = [arr[j], arr[i]]; return { ...s, blocks: arr }
      }); markEdited(id)
    },
  }

  const addBlock = (t: BlockType) => {
    const b = newBlock(t); haptic(12)
    setState(s => ({ ...s, blocks: t === 'header' ? [b, ...s.blocks] : [...s.blocks, b] }))
    setSheet(null); setOpenId(b.id); markEdited(b.id)
    say(`${BLOCK_META[t].label} aggiunto`)
  }

  const applyPreset = (i: number) => {
    snapshot(); setState(PRESETS[i].make()); setSheet(null); setOpenId(null); haptic(14)
    say(`Preset “${PRESETS[i].label.split(' · ')[0]}” caricato`, true)
  }

  const downloadVcf = () => {
    const vcf = buildVCard(state, { photo: true })
    const name = (headerOf(state)?.name || 'contatto').replace(/[^\w]+/g, '-').toLowerCase()
    try {
      const url = URL.createObjectURL(new Blob([vcf], { type: 'text/vcard;charset=utf-8' }))
      const a = Object.assign(document.createElement('a'), { href: url, download: `${name}.vcf` })
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 2000)
    } catch { /* sandboxed */ }
    haptic(18); say(`${name}.vcf scaricato`)
  }

  const pal = PALETTES[state.theme.palette]
  const enabledCount = state.blocks.filter(b => b.enabled).length

  return (
    <div className="grid min-h-[100dvh] place-items-center bg-stone-200 sm:p-6">
      {/* 390×844 device frame on larger screens, full-bleed on phones */}
      <div className="relative h-[100dvh] w-full overflow-hidden bg-stone-100 sm:h-[844px] sm:w-[390px] sm:rounded-[52px] sm:shadow-2xl sm:shadow-stone-900/25 sm:ring-[10px] sm:ring-stone-900">
        <AnimatePresence mode="wait" initial={false}>
          {mode === 'preview' ? (
            <motion.main key="preview" className="absolute inset-0 overflow-y-auto" style={{ background: pal.page }}
              initial={{ opacity: 0, scale: 0.985 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.985 }} transition={{ duration: 0.18 }}>
              <div className="h-6" />
              <CardView state={state} onSave={downloadVcf} onAct={m => say(`Simulato · ${m}`)} />
            </motion.main>
          ) : (
            <motion.main key="edit" className="absolute inset-0 overflow-y-auto"
              initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 12 }} transition={{ duration: 0.2 }}>
              <EditHeader saved={saved} onPresets={() => setSheet('presets')} />
              <LivePeek state={state} highlight={highlight} onOpen={() => setMode('preview')} enabled={enabledCount} />
              <div className="sticky top-0 z-20 bg-stone-100/90 px-4 pb-3 pt-2 backdrop-blur">
                <Segmented id="tab" value={tab} onChange={setTab}
                  options={[{ v: 'blocks', label: <><Layers className="size-4" />Blocchi</> }, { v: 'style', label: <><Paintbrush className="size-4" />Stile</> }]} />
              </div>
              <div className="px-4 pb-36">
                {tab === 'blocks'
                  ? <BlocksPanel state={state} api={api} openId={openId} setOpenId={setOpenId}
                      onReorder={blocks => setState(s => ({ ...s, blocks }))} onAddOpen={() => setSheet('add')}
                      onDragDone={() => say('Ordine aggiornato')} />
                  : <StylePanel state={state} setTheme={t => setState(s => ({ ...s, theme: { ...s.theme, ...t } }))} setSlug={slug => setState(s => ({ ...s, slug }))} />}
              </div>
            </motion.main>
          )}
        </AnimatePresence>

        {/* Thumb-zone dock: share + mode switch */}
        <div className="absolute inset-x-0 bottom-0 z-30 flex items-center gap-2 bg-gradient-to-t from-stone-950/25 to-transparent px-4 pb-6 pt-8">
          <motion.button whileTap={{ scale: 0.92 }} onClick={() => { haptic(); setSheet('share') }} aria-label="Condividi"
            className="grid size-14 shrink-0 place-items-center rounded-full bg-orange-700 text-white shadow-lg shadow-orange-900/30">
            <Share2 className="size-5" />
          </motion.button>
          <div className="flex-1 rounded-full bg-stone-900 p-1 shadow-xl shadow-stone-900/30">
            <Segmented id="mode" dark value={mode} onChange={m => { setMode(m); setOpenId(null) }}
              options={[{ v: 'preview', label: <><Eye className="size-4" />Anteprima</> }, { v: 'edit', label: <><Paintbrush className="size-4" />Personalizza</> }]} />
          </div>
        </div>

        <Toast toast={toast} onUndo={undo} />

        <Sheet open={sheet === 'add'} onClose={() => setSheet(null)} title="Libreria blocchi">
          <Library state={state} onAdd={addBlock} />
        </Sheet>
        <Sheet open={sheet === 'presets'} onClose={() => setSheet(null)} title="Preset di esempio">
          <PresetList onPick={applyPreset} onReset={() => { snapshot(); localStorage.removeItem(KEY); setState(PRESETS[0].make()); setSheet(null); say('Ripristinato', true) }} />
        </Sheet>
        <Sheet open={sheet === 'share'} onClose={() => setSheet(null)} title="Condividi la card">
          <SharePanel state={state} setState={setState} onDownload={downloadVcf} say={say} />
        </Sheet>
      </div>
    </div>
  )
}

function EditHeader({ saved, onPresets }: { saved: 'idle' | 'saving' | 'saved'; onPresets: () => void }) {
  return (
    <header className="flex items-center justify-between px-5 pb-1 pt-7">
      <div className="flex items-baseline gap-2">
        <span className="font-serif-display text-[26px] tracking-tight text-stone-900">{BRAND.toLowerCase()}</span>
        <AnimatePresence mode="wait">
          {saved !== 'idle' && (
            <motion.span key={saved} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
              className="flex items-center gap-1 text-[12px] font-medium text-stone-500">
              {saved === 'saving' ? 'Salvataggio…' : <><Check className="size-3.5 text-emerald-600" />Salvato</>}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <button onClick={onPresets} className="flex h-11 items-center gap-1.5 rounded-full bg-white px-4 text-[14px] font-semibold text-stone-800 ring-1 ring-stone-200 active:bg-stone-50">
        <Sparkles className="size-4 text-orange-700" /> Preset
      </button>
    </header>
  )
}

/* Live, scaled preview that follows the block being edited */
function LivePeek({ state, highlight, onOpen, enabled }: { state: CardState; highlight: { id: string; n: number } | null; onOpen: () => void; enabled: number }) {
  const S = 0.44, H = 176
  const inner = useRef<HTMLDivElement>(null)
  const [y, setY] = useState(0)
  useLayoutEffect(() => {
    if (!highlight || !inner.current) return
    const el = inner.current.querySelector<HTMLElement>(`[data-bid="${highlight.id}"]`)
    if (!el) return
    const max = Math.max(0, inner.current.scrollHeight * S - H)
    setY(-Math.min(max, Math.max(0, el.offsetTop * S - 24)))
  }, [highlight, state.blocks])
  const pal = PALETTES[state.theme.palette]
  return (
    <div className="mx-4 mt-3 mb-2 flex gap-4 rounded-[26px] bg-white p-3 ring-1 ring-stone-200/80">
      <button onClick={onOpen} aria-label="Apri anteprima completa"
        className="relative shrink-0 overflow-hidden rounded-2xl ring-1 ring-stone-200" style={{ width: 390 * S, height: H, background: pal.page }}>
        <motion.div ref={inner} animate={{ y }} transition={{ type: 'spring', stiffness: 260, damping: 32 }}
          className="pointer-events-none absolute left-0 top-0" style={{ width: 390, scale: S, originX: 0, originY: 0 }}>
          <CardView state={state} highlight={highlight} onSave={() => {}} onAct={() => {}} compact />
        </motion.div>
        <span className="absolute inset-x-0 bottom-0 h-8" style={{ background: `linear-gradient(to top, ${pal.page}, transparent)` }} />
      </button>
      <div className="flex min-w-0 flex-col justify-between py-1">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">Anteprima live</p>
          <p className="mt-1.5 text-[14px] leading-snug text-stone-700">Ogni modifica si riflette qui. Il blocco toccato lampeggia.</p>
        </div>
        <div className="space-y-1 text-[13px] text-stone-500">
          <p><b className="tabular-nums text-stone-900">{enabled}</b> blocchi visibili</p>
          <p className="truncate">{cardUrl(state).replace('https://', '')}</p>
        </div>
      </div>
    </div>
  )
}

function PresetList({ onPick, onReset }: { onPick: (i: number) => void; onReset: () => void }) {
  return (
    <div className="space-y-2">
      {PRESETS.map((p, i) => {
        const s = p.make(); const pal = PALETTES[s.theme.palette]; const h = headerOf(s)!
        return (
          <motion.button key={p.id} whileTap={{ scale: 0.98 }} onClick={() => onPick(i)}
            className="flex w-full items-center gap-3 rounded-2xl bg-white p-3 text-left ring-1 ring-stone-200">
            <span className="grid size-14 shrink-0 place-items-center rounded-2xl font-serif-display text-lg" style={{ background: pal.page, color: pal.accent }}>
              {h.name.replace(/^Avv\.\s*/, '').split(' ').map(w => w[0]).join('')}
            </span>
            <span className="flex-1">
              <span className="block text-[15px] font-semibold">{p.label}</span>
              <span className="block text-[13px] text-stone-500">{p.desc} · {pal.label}</span>
            </span>
          </motion.button>
        )
      })}
      <button onClick={onReset} className="mt-2 flex h-12 w-full items-center justify-center gap-2 rounded-xl text-[15px] font-medium text-stone-600 active:bg-stone-200">
        <RotateCcw className="size-4" /> Cancella dati salvati
      </button>
      <p className="px-1 text-[12px] text-stone-500">Caricare un preset sostituisce la card attuale. Puoi annullare dal messaggio in basso.</p>
    </div>
  )
}

function SharePanel({ state, setState, onDownload, say }: {
  state: CardState; setState: (fn: (s: CardState) => CardState) => void; onDownload: () => void; say: (m: string) => void
}) {
  const qrBlock = state.blocks.find(b => b.type === 'qr')
  const [mode, setMode] = useState<'link' | 'vcard'>(qrBlock?.type === 'qr' ? qrBlock.data.mode : 'link')
  const [raw, setRaw] = useState(false)
  const vcf = buildVCard(state)
  const fields = vcf.split('\r\n').filter(l => !/^(BEGIN|END|VERSION|N):/.test(l)).map(l => {
    const [k, ...v] = l.split(':'); const key = k.split(';')[0]
    const label: Record<string, string> = { FN: 'Nome', TITLE: 'Ruolo', ORG: 'Azienda', TEL: 'Telefono', EMAIL: 'Email', URL: 'Link', NOTE: 'Note', 'X-SOCIALPROFILE': 'Social' }
    return { k: label[key] ?? key, v: v.join(':').replace(/\\([,;n\\])/g, (_, c) => c === 'n' ? ' ' : c) }
  })
  const copy = async () => { try { await navigator.clipboard.writeText(cardUrl(state)) } catch { /* noop */ } haptic(); say('Link copiato') }
  const share = async () => {
    const h = headerOf(state)
    if (navigator.share) { try { await navigator.share({ title: h?.name, url: cardUrl(state) }) } catch { /* cancelled */ } }
    else say('Condivisione nativa non disponibile qui')
  }
  return (
    <div>
      <Segmented id="share-qr" value={mode} onChange={v => { setMode(v); if (qrBlock) setState(s => ({ ...s, blocks: s.blocks.map(b => b.type === 'qr' ? { ...b, data: { mode: v } } : b) })) }}
        options={[{ v: 'link', label: 'Link card' }, { v: 'vcard', label: 'vCard offline' }]} />
      <motion.div key={mode} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }}
        className="mx-auto mt-4 w-full max-w-[260px] rounded-3xl bg-white p-4 ring-1 ring-stone-200">
        <QrSvg text={mode === 'vcard' ? vcf : cardUrl(state)} fg="#1c1917" bg="#ffffff" className="w-full" />
        <p className="mt-2 text-center text-[12px] text-stone-500">{mode === 'vcard' ? `${vcf.length} caratteri · funziona senza rete` : cardUrl(state).replace('https://', '')}</p>
      </motion.div>
      <div className="mt-4 grid grid-cols-[1fr_auto_auto] gap-2">
        <motion.button whileTap={{ scale: 0.97 }} onClick={onDownload} className="flex h-14 items-center justify-center gap-2 rounded-2xl bg-stone-900 text-[16px] font-semibold text-white">
          <Download className="size-5" /> Scarica .vcf
        </motion.button>
        <motion.button whileTap={{ scale: 0.94 }} onClick={copy} aria-label="Copia link" className="grid size-14 place-items-center rounded-2xl bg-white ring-1 ring-stone-200"><Copy className="size-5" /></motion.button>
        <motion.button whileTap={{ scale: 0.94 }} onClick={share} aria-label="Condividi con app" className="grid size-14 place-items-center rounded-2xl bg-white ring-1 ring-stone-200"><Send className="size-5" /></motion.button>
      </div>
      <h3 className="mb-2 mt-6 text-[11px] font-semibold uppercase tracking-[0.14em] text-stone-500">Campi nel file .vcf · solo blocchi attivi</h3>
      <dl className="divide-y divide-stone-200 overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200">
        {fields.map((f, i) => (
          <div key={i} className="grid grid-cols-[5.5rem_1fr] gap-2 px-3.5 py-2.5 text-[13px]">
            <dt className="text-stone-500">{f.k}</dt><dd className="break-words text-stone-900">{f.v}</dd>
          </div>
        ))}
      </dl>
      <button onClick={() => setRaw(r => !r)} className="mt-2 h-11 text-[14px] font-medium text-orange-800">{raw ? 'Nascondi' : 'Mostra'} sorgente vCard</button>
      {raw && <pre className="max-h-48 overflow-auto rounded-xl bg-stone-900 p-3 text-[11px] leading-relaxed text-stone-100">{vcf}</pre>}
    </div>
  )
}
