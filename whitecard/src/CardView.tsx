import { motion } from 'framer-motion'
import qrcode from 'qrcode-generator'
import {
  Phone, Mail, MessageCircle, Send, Globe, Briefcase, Link2, CalendarClock, BadgeCheck, ArrowUpRight, Clock,
  Building2, Smartphone, AtSign, MapPin, UserPlus, Share2, QrCode, Check,
} from 'lucide-react'
import { useMemo, type CSSProperties, type MouseEvent, type ReactNode } from 'react'
import {
  COMPANY, activeFields, buildVCard, cardUrl, cleanPhone, fullName, normalizeUrl,
  type Block, type CardState, type LinkKind,
} from './model'

/* Brand glyphs (lucide no longer ships brand icons) */
export const Brand = ({ kind, className = 'size-4' }: { kind: LinkKind; className?: string }) => {
  const p = { className, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 2, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  if (kind === 'linkedin') return <svg {...p}><path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6zM2 9h4v12H2zM4 6a2 2 0 1 0 0-4 2 2 0 0 0 0 4z" /></svg>
  if (kind === 'instagram') return <svg {...p}><rect x="2" y="2" width="20" height="20" rx="5" /><path d="M16 11.4A4 4 0 1 1 12.6 8 4 4 0 0 1 16 11.4zM17.5 6.5h.01" /></svg>
  if (kind === 'github') return <svg {...p}><path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.1-1.3-.3-2.5-1-3.5.3-1.2.3-2.4 0-3.5 0 0-1 0-3 1.5-2.6-.5-5.4-.5-8 0C6 2 5 2 5 2c-.3 1.2-.3 2.4 0 3.5A5.4 5.4 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.4.5-.7 1.1-.8 1.8-.2.6-.2 1.3-.2 1.9V22M9 18c-4.5 2-5-2-7-2" /></svg>
  if (kind === 'portfolio') return <Briefcase className={className} />
  if (kind === 'website') return <Globe className={className} />
  return <Link2 className={className} />
}

export function QrSvg({ text, className }: { text: string; className?: string }) {
  const { d, n } = useMemo(() => {
    const qr = qrcode(0, 'M'); qr.addData(text, 'Byte'); qr.make()
    const n = qr.getModuleCount(); let d = ''
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`
    return { d, n }
  }, [text])
  return (
    <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} className={className} shapeRendering="crispEdges" role="img" aria-label="Codice QR">
      <rect x={-2} y={-2} width={n + 4} height={n + 4} fill="#ffffff" /><path d={d} fill="#0f172a" />
    </svg>
  )
}

export const initials = (first: string, last: string) =>
  [first.replace(/^(Dott\.?(ssa)?|Avv\.|Ing\.|Arch\.)\s*/i, '').trim()[0], last.trim()[0]].filter(Boolean).join('').toUpperCase() || ''

function Section({ hl, children, className = '' }: { hl: boolean; children: ReactNode; className?: string }) {
  return (
    <motion.section
      initial={hl ? { boxShadow: '0 0 0 3px var(--accent)', scale: 1.02 } : false}
      animate={{ boxShadow: '0 0 0 0px var(--accent)', scale: 1 }}
      transition={{ duration: 0.9, ease: 'easeOut' }}
      className={/border-t|rounded-none/.test(className) ? className : `rounded-2xl ${className}`}
    >{children}</motion.section>
  )
}

export interface CardProps {
  state: CardState
  highlight?: { id: string; n: number } | null
  onSave?: () => void
  onShare?: () => void
  onAct?: (msg: string) => void
  exportMode?: boolean
}

/** The business card itself. exportMode renders real links + a data: vCard for the standalone HTML. */
export function CardView({ state, highlight, onSave, onShare, onAct, exportMode }: CardProps) {
  const { profile: p, theme } = state
  const f = activeFields(state)
  const r = theme.buttons === 'pill' ? 'rounded-full' : theme.buttons === 'sharp' ? 'rounded-md' : 'rounded-2xl'
  const name = fullName(p)
  const vcfHref = exportMode ? `data:text/vcard;charset=utf-8,${encodeURIComponent(buildVCard(state))}` : undefined
  const hdr = state.blocks.find(b => b.type === 'header' && b.enabled) as Extract<Block, { type: 'header' }> | undefined

  /* In the app, outbound links are simulated (sandboxed preview); in the export they are real. */
  const link = (href: string, msg: string) => ({
    href, target: href.startsWith('http') ? '_blank' : undefined, rel: 'noopener',
    onClick: exportMode ? undefined : (e: MouseEvent) => { e.preventDefault(); onAct?.(msg) },
  })

  const avatar = (size: string) => (
    <div className="relative shrink-0">
      {p.avatar
        ? <img src={p.avatar} alt="Foto profilo" className={`${size} rounded-full border-4 border-white bg-slate-200 object-cover shadow-lg dark:border-slate-900`} />
        : <div className={`${size} grid place-items-center rounded-full border-4 border-white font-display text-3xl font-bold text-white shadow-lg dark:border-slate-900`} style={{ background: 'var(--accent)' }}>{initials(p.firstName, p.lastName)}</div>}
      {hdr?.data.verified && (
        <span className="absolute bottom-1 right-1 grid size-6 place-items-center rounded-full border-2 border-white text-white shadow-sm dark:border-slate-900" style={{ background: 'var(--accent)' }}>
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      )}
    </div>
  )

  const hl = (b: Block) => highlight?.id === b.id
  const k = (b: Block) => b.id + (hl(b) ? '-' + highlight!.n : '')
  const qrCorner = !exportMode && onShare && (
    <button onClick={onShare} aria-label="Mostra QR Code" className="absolute -right-2 top-0 grid size-11 place-items-center rounded-2xl bg-slate-100 text-slate-600 active:scale-95 dark:bg-slate-800 dark:text-slate-300"><QrCode className="size-5" /></button>
  )

  const render = (b: Block, idx: number) => {
    switch (b.type) {
      case 'header': {
        const cover = theme.cover
        const titles = (center: boolean) => (
          <div className={center ? 'text-center' : 'min-w-0'}>
            <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900 dark:text-white">{name}</h2>
            {f.role && <p className="mt-1 text-sm font-medium" style={{ color: 'var(--accent-ink)' }}>{p.role}</p>}
            {f.company && <p className={`mt-0.5 flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400 ${center ? 'justify-center' : ''}`}><Building2 className="size-3.5 shrink-0" /><span>{p.company}</span></p>}
          </div>
        )
        const bio = f.bio && <p className={`mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-300 ${theme.header === 'left' ? '' : 'px-2 text-center'}`}>{p.bio}</p>
        if (theme.header === 'wave') return (
          <Section key={k(b)} hl={hl(b)} className="-mx-6 rounded-none">
            <div className="relative">
              <div className={`card-wave relative w-full overflow-hidden ${cover?.logo ? 'h-44' : 'h-36'} ${idx === 0 ? '' : 'rounded-t-[2rem]'}`} style={{ background: cover?.color || 'var(--accent)' }}>
                {cover?.logo
                  ? <img src={COMPANY.wordmark} alt={COMPANY.name} className="absolute left-1/2 top-[38px] w-44 -translate-x-1/2 select-none" draggable={false} />
                  : <div className="absolute inset-0 opacity-15" style={{ backgroundImage: 'radial-gradient(circle at 20% 20%, white 1.5px, transparent 1.5px)', backgroundSize: '18px 18px' }} />}
              </div>
              {!exportMode && onShare && (
                <button onClick={onShare} title="Mostra QR Code" aria-label="Mostra QR Code"
                  className="absolute right-4 top-4 grid size-11 place-items-center rounded-2xl bg-white/20 text-white shadow-sm backdrop-blur-md active:scale-95">
                  <QrCode className="size-5" />
                </button>
              )}
              <div className="relative -mt-16 flex justify-center px-6">{avatar('size-28')}</div>
            </div>
            <div className="px-6 pt-4">{titles(true)}{bio}</div>
          </Section>
        )
        if (theme.header === 'centered') return (
          <Section key={k(b)} hl={hl(b)} className="relative">
            {qrCorner}
            <div className="flex flex-col items-center gap-4 pt-4">{avatar('size-28')}{titles(true)}</div>{bio}
          </Section>
        )
        return (
          <Section key={k(b)} hl={hl(b)} className="relative">
            {qrCorner}
            <div className="flex items-center gap-4 pr-10 pt-2">{avatar('size-20')}{titles(false)}</div>{bio}
          </Section>
        )
      }
      case 'actions': {
        const d = b.data, tel = cleanPhone(p.phone)
        const items = [
          d.call && p.phone && { k: 'call', icon: <Phone className="size-5" />, label: 'Chiama', href: `tel:${tel}`, msg: `chiamata a ${p.phone}` },
          d.email && p.email && { k: 'email', icon: <Mail className="size-5" />, label: 'Email', href: `mailto:${p.email}`, msg: `email a ${p.email}` },
          d.whatsapp && p.whatsapp && { k: 'wa', icon: <MessageCircle className="size-5" />, label: 'WhatsApp', href: `https://wa.me/${cleanPhone(p.whatsapp).replace(/^\+/, '')}`, msg: 'chat WhatsApp' },
          d.telegram && p.telegram && { k: 'tg', icon: <Send className="size-5" />, label: 'Telegram', href: `https://t.me/${p.telegram.replace(/^@/, '')}`, msg: `t.me/${p.telegram}` },
          d.website && p.website && { k: 'web', icon: <Globe className="size-5" />, label: 'Sito Web', href: normalizeUrl(p.website), msg: p.website },
        ].filter(Boolean) as { k: string; icon: ReactNode; label: string; href: string; msg: string }[]
        if (!items.length) return null
        return (
          <Section key={k(b)} hl={hl(b)}>
            <div className="flex flex-wrap items-start justify-center gap-3">
              {items.map(i => (
                <a key={i.k} {...link(i.href, i.msg)} className="group flex min-w-[58px] flex-col items-center gap-1.5">
                  <span className={`grid size-12 place-items-center text-white shadow-sm transition-transform group-active:scale-95 ${r}`} style={{ background: 'var(--accent)' }}>{i.icon}</span>
                  <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400">{i.label}</span>
                </a>
              ))}
            </div>
          </Section>
        )
      }
      case 'save': return (
        <Section key={k(b)} hl={hl(b)}>
          <div className="flex gap-2.5">
            {exportMode
              ? <a href={vcfHref} onClick={() => onSave?.()} download={`${name.replace(/[^\w]+/g, '_')}.vcf`} className={`flex min-h-12 flex-1 items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-white shadow-md ${r}`} style={{ background: 'var(--accent)' }}><UserPlus className="size-4" />{b.data.label}</a>
              : <motion.button whileTap={{ scale: 0.98 }} onClick={onSave} className={`flex min-h-12 flex-1 items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-white shadow-md ${r}`} style={{ background: 'var(--accent)' }}><UserPlus className="size-4" />{b.data.label}</motion.button>}
            {!exportMode && onShare && (
              <motion.button whileTap={{ scale: 0.95 }} onClick={onShare} title="Condividi o scansiona QR" aria-label="Condividi o scansiona QR"
                className={`grid min-h-12 place-items-center bg-slate-100 px-4 text-slate-700 dark:bg-slate-800 dark:text-slate-200 ${r}`}><Share2 className="size-4" /></motion.button>
            )}
          </div>
        </Section>
      )
      case 'contacts': {
        const rows = [
          f.phone && b.data.phone && { k: 'p', icon: <Smartphone className="size-4" />, label: 'Telefono', value: p.phone, href: `tel:${cleanPhone(p.phone)}` },
          f.email && b.data.email && { k: 'e', icon: <AtSign className="size-4" />, label: 'Email', value: p.email, href: `mailto:${p.email}` },
          f.website && b.data.website && { k: 'w', icon: <Link2 className="size-4" />, label: 'Sito Web / Portfolio', value: p.website.replace(/^https?:\/\//i, ''), href: normalizeUrl(p.website) },
          f.address && b.data.address && { k: 'a', icon: <MapPin className="size-4" />, label: 'Sede', value: p.address, href: '' },
        ].filter(Boolean) as { k: string; icon: ReactNode; label: string; value: string; href: string }[]
        if (!rows.length) return null
        return (
          <Section key={k(b)} hl={hl(b)} className="border-t border-slate-100 pt-4 dark:border-slate-800/80">
            <div className="space-y-1 text-left">
              {rows.map(x => {
                const inner = <>
                  <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">{x.icon}</span>
                  <span className="min-w-0 flex-1"><span className="block text-[11px] text-slate-400 dark:text-slate-500">{x.label}</span><span className="block truncate text-sm font-medium text-slate-800 dark:text-slate-100">{x.value}</span></span>
                </>
                return x.href
                  ? <a key={x.k} {...link(x.href, x.value)} className="flex min-h-12 items-center gap-3.5 rounded-2xl p-2.5 active:bg-slate-50 dark:active:bg-slate-800/60">{inner}</a>
                  : <div key={x.k} className="flex min-h-12 items-center gap-3.5 p-2.5">{inner}</div>
              })}
            </div>
          </Section>
        )
      }
      case 'social': {
        const items = b.data.items.filter(i => i.url)
        if (!items.length) return null
        return (
          <Section key={k(b)} hl={hl(b)} className="border-t border-slate-100 pt-4 dark:border-slate-800/80">
            <div className="flex flex-wrap items-center justify-center gap-2">
              {items.map(i => (
                <a key={i.id} {...link(normalizeUrl(i.url), i.label)}
                  className={`inline-flex min-h-10 items-center gap-1.5 bg-slate-100 px-3.5 py-2 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200 ${theme.buttons === 'pill' ? 'rounded-full' : theme.buttons === 'sharp' ? 'rounded-md' : 'rounded-xl'}`}>
                  <Brand kind={i.kind} className="size-3.5" />{i.label}
                </a>
              ))}
            </div>
          </Section>
        )
      }
      case 'booking': return (
        <Section key={k(b)} hl={hl(b)}>
          <a {...link(normalizeUrl(b.data.url), `agenda ${b.data.url}`)}
            className="flex items-center gap-3.5 rounded-2xl border border-slate-200/80 p-3 text-left dark:border-slate-800">
            <span className={`grid size-11 shrink-0 place-items-center text-white ${r}`} style={{ background: 'var(--accent)' }}><CalendarClock className="size-5" /></span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-slate-900 dark:text-white">{b.data.title}</span>
              <span className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400"><Clock className="size-3" />{b.data.duration} · scegli uno slot</span>
            </span>
            <ArrowUpRight className="size-4 text-slate-400" />
          </a>
        </Section>
      )
      case 'projects': return (
        <Section key={k(b)} hl={hl(b)} className="-mx-6">
          <p className="mb-2 px-6 text-left text-[11px] font-semibold text-slate-400 dark:text-slate-500">Progetti</p>
          <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-6 pb-1 [scrollbar-width:none]">
            {b.data.items.map(x => (
              <a key={x.id} {...link(normalizeUrl(x.url), x.title)}
                className="w-[75%] shrink-0 snap-start rounded-2xl border border-slate-200/80 p-4 text-left dark:border-slate-800">
                <span className="block h-1 w-8 rounded-full" style={{ background: 'var(--accent)' }} />
                <span className="mt-4 block text-[15px] font-semibold leading-tight text-slate-900 dark:text-white">{x.title}</span>
                <span className="mt-1 block text-xs leading-snug text-slate-500 dark:text-slate-400">{x.desc}</span>
              </a>
            ))}
          </div>
        </Section>
      )
      case 'qr': {
        const text = b.data.mode === 'vcard' ? buildVCard(state, true) : (normalizeUrl(p.website) || cardUrl(state))
        return (
          <Section key={k(b)} hl={hl(b)}>
            <div className="flex items-center gap-4 rounded-2xl bg-slate-50 p-3 text-left dark:bg-slate-800/60">
              <QrSvg text={text} className="size-24 shrink-0 rounded-xl" />
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{b.data.mode === 'vcard' ? 'Inquadra per salvare il contatto' : 'Inquadra per aprire la pagina'}</p>
                <p className="mt-1 text-xs leading-snug text-slate-500 dark:text-slate-400">{b.data.mode === 'vcard' ? 'vCard diretta: funziona anche senza internet.' : text.replace(/^https?:\/\//, '')}</p>
              </div>
            </div>
          </Section>
        )
      }
      case 'badges': return (
        <Section key={k(b)} hl={hl(b)}>
          <div className="flex flex-wrap justify-center gap-2">
            {b.data.items.filter(x => x.label).map(x => (
              <span key={x.id} className="inline-flex items-center gap-2 rounded-xl bg-slate-50 py-2 pl-2.5 pr-3 text-left dark:bg-slate-800/60">
                <BadgeCheck className="size-4 shrink-0" style={{ color: 'var(--accent-ink)' }} />
                <span className="text-xs leading-tight"><b className="font-semibold text-slate-800 dark:text-slate-100">{x.label}</b>{x.issuer && <span className="block text-[11px] text-slate-500 dark:text-slate-400">{x.issuer}</span>}</span>
              </span>
            ))}
          </div>
        </Section>
      )
      case 'availability': {
        const c = { open: '#10b981', busy: '#f59e0b', away: '#94a3b8' }[b.data.status]
        const l = { open: 'Disponibile', busy: 'Occupato', away: 'Non disponibile' }[b.data.status]
        return (
          <Section key={k(b)} hl={hl(b)}>
            <div className="flex items-center justify-center gap-2.5 rounded-2xl bg-slate-50 px-3 py-2.5 text-xs dark:bg-slate-800/60">
              <span className="relative flex size-2.5 shrink-0">
                {b.data.status === 'open' && <span className="absolute inline-flex size-full animate-ping rounded-full opacity-60" style={{ background: c }} />}
                <span className="relative inline-flex size-2.5 rounded-full" style={{ background: c }} />
              </span>
              <span className="text-slate-600 dark:text-slate-300"><b className="font-semibold text-slate-900 dark:text-white">{l}</b>{b.data.note && ` · ${b.data.note}`}</span>
            </div>
          </Section>
        )
      }
    }
  }

  const visible = state.blocks.filter(b => b.enabled)
  const startsWithWave = visible[0]?.type === 'header' && theme.header === 'wave'

  return (
    <div className={theme.dark ? 'dark' : ''} style={{ '--accent': theme.color, '--accent-ink': theme.dark ? `color-mix(in srgb, ${theme.color} 55%, white)` : theme.color } as CSSProperties}>
      <div className="overflow-hidden rounded-[2rem] border border-slate-200/70 bg-white text-slate-800 shadow-[0_20px_50px_-15px_rgba(0,0,0,0.12)] dark:border-slate-800 dark:bg-slate-900 dark:text-slate-100 dark:shadow-[0_20px_50px_-15px_rgba(0,0,0,0.6)]">
        <div className={`flex flex-col gap-6 px-6 pb-7 ${startsWithWave ? '' : 'pt-6'}`}>
          {visible.length === 0 && <p className="py-16 text-center text-sm text-slate-500">Card vuota: attiva almeno un blocco.</p>}
          {visible.map((b, i) => <div key={b.id} data-bid={b.id} className="empty:hidden">{render(b, i)}</div>)}
        </div>
      </div>
      <p className="mt-4 text-center text-[11px] text-slate-400 dark:text-slate-500">Biglietto da visita digitale · creato con whitecard</p>
    </div>
  )
}
