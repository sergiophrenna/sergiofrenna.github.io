import { motion } from 'framer-motion'
import qrcode from 'qrcode-generator'
import {
  Phone, Mail, MessageCircle, Send, Globe, Briefcase, Link2, CalendarClock, BadgeCheck,
  ArrowUpRight, UserPlus, Clock,
} from 'lucide-react'
import { useMemo, type CSSProperties, type ReactNode } from 'react'
import { PALETTES, buildVCard, cardUrl, type Block, type CardState, type LinkKind } from './model'

/* Minimal brand glyphs (lucide dropped brand icons) */
const Brand = ({ kind, className = 'size-5' }: { kind: LinkKind; className?: string }) => {
  const p = { className, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const }
  if (kind === 'linkedin') return <svg {...p}><rect x="3" y="3" width="18" height="18" rx="4" /><path d="M8 10.5V16M8 7.6v.1M11.5 16v-5.5M11.5 13c0-1.6 1-2.6 2.3-2.6s2.2.9 2.2 2.6V16" /></svg>
  if (kind === 'instagram') return <svg {...p}><rect x="3.5" y="3.5" width="17" height="17" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17 7v.1" /></svg>
  if (kind === 'github') return <svg {...p}><path d="M9 19c-4 1.3-4-2-6-2.5M15 21v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12 12 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21" /></svg>
  if (kind === 'portfolio') return <Briefcase className={className} strokeWidth={1.8} />
  if (kind === 'website') return <Globe className={className} strokeWidth={1.8} />
  return <Link2 className={className} strokeWidth={1.8} />
}
export { Brand }

export function QrSvg({ text, fg, bg, className }: { text: string; fg: string; bg: string; className?: string }) {
  const { d, n } = useMemo(() => {
    const qr = qrcode(0, 'M'); qr.addData(text, 'Byte'); qr.make()
    const n = qr.getModuleCount(); let d = ''
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c} ${r}h1v1h-1z`
    return { d, n }
  }, [text])
  return (
    <svg viewBox={`-2 -2 ${n + 4} ${n + 4}`} className={className} shapeRendering="crispEdges" role="img" aria-label="Codice QR">
      <rect x={-2} y={-2} width={n + 4} height={n + 4} fill={bg} />
      <path d={d} fill={fg} />
    </svg>
  )
}

export const initials = (name: string) =>
  name.replace(/^(Avv\.|Dott\.|Ing\.)\s*/i, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase() || '··'

function Section({ hl, radius, pad = true, children }: { hl: boolean; radius: string; pad?: boolean; children: ReactNode }) {
  return (
    <motion.section
      initial={hl ? { boxShadow: '0 0 0 3px var(--accent)', scale: 1.015 } : false}
      animate={{ boxShadow: '0 0 0 0px var(--accent)', scale: 1 }}
      transition={{ duration: 0.9, ease: 'easeOut' }}
      className={`${pad ? 'px-5' : ''} ${radius}`}
    >{children}</motion.section>
  )
}
const Label = ({ children }: { children: ReactNode }) =>
  <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[var(--muted)]">{children}</h3>

type Act = (msg: string) => void

export function CardView({ state, highlight, onSave, onAct, compact }: {
  state: CardState; highlight?: { id: string; n: number } | null; onSave: () => void; onAct: Act; compact?: boolean
}) {
  const pal = PALETTES[state.theme.palette]
  const btn = state.theme.buttons
  const radius = btn === 'pill' ? 'rounded-full' : btn === 'sharp' ? 'rounded-none' : 'rounded-2xl'
  const cardRadius = btn === 'sharp' ? 'rounded-none' : 'rounded-3xl'
  const vars = {
    '--page': pal.page, '--surface': pal.surface, '--ink': pal.text, '--muted': pal.muted,
    '--line': pal.line, '--accent': pal.accent, '--on-accent': pal.onAccent, '--tint': pal.tint,
  } as CSSProperties
  const blocks = state.blocks.filter(b => b.enabled)
  const primary = btn === 'outline'
    ? `border-2 border-[var(--accent)] text-[var(--accent)] bg-transparent`
    : `bg-[var(--accent)] text-[var(--on-accent)]`
  const secondary = btn === 'outline'
    ? 'border border-[var(--line)] bg-transparent'
    : 'bg-[var(--tint)]'

  const render = (b: Block) => {
    switch (b.type) {
      case 'header': {
        const d = b.data, layout = state.theme.header
        const avatar = (size: string) => d.photo
          ? <img src={d.photo} alt="" className={`${size} shrink-0 object-cover ${btn === 'sharp' ? '' : 'rounded-full'} ring-4 ring-[var(--page)]`} />
          : <div className={`${size} shrink-0 grid place-items-center bg-[var(--accent)] text-[var(--on-accent)] font-serif-display text-2xl ${btn === 'sharp' ? '' : 'rounded-full'} ring-4 ring-[var(--page)]`}>{initials(d.name)}</div>
        const text = (center = false) => (
          <div className={center ? 'text-center' : ''}>
            <h1 className="font-serif-display text-[28px] leading-[1.1] tracking-tight">{d.name || 'Senza nome'}</h1>
            <p className="mt-1 text-[15px] text-[var(--ink)]/80">{d.role}{d.role && d.company && <span className="text-[var(--muted)]"> · </span>}<span className="text-[var(--muted)]">{d.company}</span></p>
          </div>
        )
        const bio = d.bio && <p className={`mt-4 text-[15px] leading-relaxed text-[var(--muted)] ${layout === 'centered' ? 'text-center' : ''}`}>{d.bio}</p>
        if (layout === 'cover') return (
          <Section key={b.id + (highlight?.id === b.id ? '-' + highlight.n : '')} hl={highlight?.id === b.id} radius={cardRadius} pad={false}>
            <div className={`h-28 bg-[var(--tint)] relative overflow-hidden ${cardRadius === 'rounded-3xl' ? 'rounded-b-[2rem]' : ''}`}>
              <svg className="absolute inset-0 h-full w-full opacity-60" preserveAspectRatio="none" viewBox="0 0 100 40"><path d="M0 30 Q 25 10 50 24 T 100 14 V40 H0z" fill="var(--accent)" opacity=".18" /><path d="M0 36 Q 30 22 60 32 T 100 26 V40 H0z" fill="var(--accent)" opacity=".28" /></svg>
            </div>
            <div className="relative -mt-11 px-5">{avatar('size-[88px]')}<div className="mt-3">{text()}</div>{bio}</div>
          </Section>
        )
        if (layout === 'centered') return (
          <Section key={b.id + (highlight?.id === b.id ? '-' + highlight.n : '')} hl={highlight?.id === b.id} radius={cardRadius}><div className="flex flex-col items-center gap-4 pt-6">{avatar('size-24')}{text(true)}</div>{bio}</Section>
        )
        return <Section key={b.id + (highlight?.id === b.id ? '-' + highlight.n : '')} hl={highlight?.id === b.id} radius={cardRadius}><div className="flex items-center gap-4 pt-6">{avatar('size-[72px]')}{text()}</div>{bio}</Section>
      }
      case 'actions': {
        const d = b.data
        const items = [
          d.show.call && d.phone && { k: 'call', icon: <Phone className="size-5" />, label: 'Chiama', msg: `Chiamata a ${d.phone}` },
          d.show.email && d.email && { k: 'email', icon: <Mail className="size-5" />, label: 'Email', msg: `Nuova email a ${d.email}` },
          d.show.whatsapp && d.whatsapp && { k: 'wa', icon: <MessageCircle className="size-5" />, label: 'WhatsApp', msg: `Apertura chat WhatsApp` },
          d.show.telegram && d.telegram && { k: 'tg', icon: <Send className="size-5" />, label: 'Telegram', msg: `Apertura t.me/${d.telegram}` },
        ].filter(Boolean) as { k: string; icon: ReactNode; label: string; msg: string }[]
        return (
          <Section key={b.id + (highlight?.id === b.id ? '-' + highlight.n : '')} hl={highlight?.id === b.id} radius={cardRadius}>
            {d.show.save && (
              <motion.button whileTap={{ scale: 0.97 }} onClick={onSave}
                className={`flex h-14 w-full items-center justify-center gap-2 text-[16px] font-semibold ${radius} ${primary}`}>
                <UserPlus className="size-5" /> Salva contatto
              </motion.button>
            )}
            {items.length > 0 && (
              <div className={`mt-3 grid gap-2`} style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0,1fr))` }}>
                {items.map(i => (
                  <motion.button key={i.k} whileTap={{ scale: 0.94 }} onClick={() => onAct(i.msg)}
                    className={`flex h-[60px] flex-col items-center justify-center gap-1 text-[12px] font-medium ${radius === 'rounded-full' ? 'rounded-2xl' : radius} ${secondary}`}>
                    {i.icon}{i.label}
                  </motion.button>
                ))}
              </div>
            )}
          </Section>
        )
      }
      case 'links': return (
        <Section key={b.id + (highlight?.id === b.id ? '-' + highlight.n : '')} hl={highlight?.id === b.id} radius={cardRadius}>
          <Label>Link</Label>
          <div className={`overflow-hidden border border-[var(--line)] ${cardRadius === 'rounded-3xl' ? 'rounded-2xl' : ''} divide-y divide-[var(--line)]`}>
            {b.data.items.map(l => (
              <motion.button key={l.id} whileTap={{ backgroundColor: 'var(--tint)' }} onClick={() => onAct(`Apertura ${l.url || l.label}`)}
                className="flex min-h-14 w-full items-center gap-3 px-4 text-left">
                <span className="text-[var(--accent)]"><Brand kind={l.kind} /></span>
                <span className="flex-1 truncate text-[15px] font-medium">{l.label || 'Link'}</span>
                <ArrowUpRight className="size-4 text-[var(--muted)]" />
              </motion.button>
            ))}
          </div>
        </Section>
      )
      case 'booking': return (
        <Section key={b.id + (highlight?.id === b.id ? '-' + highlight.n : '')} hl={highlight?.id === b.id} radius={cardRadius}>
          <motion.button whileTap={{ scale: 0.98 }} onClick={() => onAct(`Apertura agenda: ${b.data.url}`)}
            className={`flex w-full items-center gap-4 border border-[var(--line)] p-4 text-left ${cardRadius === 'rounded-3xl' ? 'rounded-2xl' : ''}`}>
            <span className={`grid size-12 shrink-0 place-items-center ${primary} ${radius === 'rounded-full' ? 'rounded-full' : radius}`}><CalendarClock className="size-5" /></span>
            <span className="flex-1">
              <span className="block text-[16px] font-semibold">{b.data.title}</span>
              <span className="flex items-center gap-1 text-[13px] text-[var(--muted)]"><Clock className="size-3.5" />{b.data.duration} · scegli uno slot</span>
            </span>
            <ArrowUpRight className="size-5 text-[var(--muted)]" />
          </motion.button>
        </Section>
      )
      case 'projects': return (
        <Section key={b.id + (highlight?.id === b.id ? '-' + highlight.n : '')} hl={highlight?.id === b.id} radius={cardRadius} pad={false}>
          <div className="px-5"><Label>Progetti</Label></div>
          <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
            {b.data.items.map((p, i) => (
              <motion.button key={p.id} whileTap={{ scale: 0.98 }} onClick={() => onAct(`Apertura ${p.title}`)}
                className={`w-[78%] shrink-0 snap-start border border-[var(--line)] p-4 text-left ${cardRadius === 'rounded-3xl' ? 'rounded-2xl' : ''}`}>
                <span className="font-serif-display text-[13px] text-[var(--accent)] tabular-nums">0{i + 1}</span>
                <span className="mt-6 block text-[17px] font-semibold leading-tight">{p.title}</span>
                <span className="mt-1 block text-[13px] leading-snug text-[var(--muted)]">{p.desc}</span>
              </motion.button>
            ))}
          </div>
        </Section>
      )
      case 'qr': {
        const text = b.data.mode === 'vcard' ? buildVCard(state) : cardUrl(state)
        return (
          <Section key={b.id + (highlight?.id === b.id ? '-' + highlight.n : '')} hl={highlight?.id === b.id} radius={cardRadius}>
            <div className={`flex items-center gap-4 bg-[var(--tint)] p-4 ${cardRadius === 'rounded-3xl' ? 'rounded-2xl' : ''}`}>
              <QrSvg text={text} fg={pal.dark ? pal.page : pal.text} bg={pal.dark ? pal.text : '#ffffff'} className={`size-28 shrink-0 ${btn === 'sharp' ? '' : 'rounded-xl'}`} />
              <div>
                <p className="text-[15px] font-semibold">Inquadra per {b.data.mode === 'vcard' ? 'salvare il contatto' : 'aprire la card'}</p>
                <p className="mt-1 text-[13px] leading-snug text-[var(--muted)]">{b.data.mode === 'vcard' ? 'vCard offline, nessuna connessione richiesta' : cardUrl(state).replace('https://', '')}</p>
              </div>
            </div>
          </Section>
        )
      }
      case 'badges': return (
        <Section key={b.id + (highlight?.id === b.id ? '-' + highlight.n : '')} hl={highlight?.id === b.id} radius={cardRadius}>
          <Label>Certificazioni</Label>
          <div className="flex flex-wrap gap-2">
            {b.data.items.map(x => (
              <span key={x.id} className={`inline-flex items-center gap-2 border border-[var(--line)] py-2 pl-2.5 pr-3.5 ${radius === 'rounded-none' ? '' : 'rounded-full'}`}>
                <BadgeCheck className="size-4 text-[var(--accent)]" />
                <span className="text-[13px] leading-tight"><b className="font-semibold">{x.label}</b>{x.issuer && <span className="block text-[11px] text-[var(--muted)]">{x.issuer}</span>}</span>
              </span>
            ))}
          </div>
        </Section>
      )
      case 'availability': {
        const c = { open: '#22c55e', busy: '#f59e0b', away: '#94a3b8' }[b.data.status]
        const l = { open: 'Disponibile', busy: 'Occupato', away: 'Non disponibile' }[b.data.status]
        return (
          <Section key={b.id + (highlight?.id === b.id ? '-' + highlight.n : '')} hl={highlight?.id === b.id} radius={cardRadius}>
            <div className="flex items-center gap-3 text-[14px]">
              <span className="relative flex size-2.5">
                {b.data.status === 'open' && <span className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60" style={{ background: c }} />}
                <span className="relative inline-flex size-2.5 rounded-full" style={{ background: c }} />
              </span>
              <span><b className="font-semibold">{l}</b><span className="text-[var(--muted)]"> — {b.data.note}</span></span>
            </div>
          </Section>
        )
      }
    }
  }

  return (
    <div style={vars} className={`min-h-full bg-[var(--page)] text-[var(--ink)] ${compact ? 'pb-6' : 'pb-32'}`}>
      <div className="flex flex-col gap-6">
        {blocks.length === 0 && (
          <div className="px-8 pt-24 text-center text-[var(--muted)]">
            <p className="font-serif-display text-2xl text-[var(--ink)]">Card vuota</p>
            <p className="mt-2 text-sm">Attiva almeno un blocco in Personalizza.</p>
          </div>
        )}
        {blocks.map(b => <div key={b.id} data-bid={b.id}>{render(b)}</div>)}
        {blocks.length > 0 && (
          <p className="px-5 pt-2 text-center text-[11px] tracking-wide text-[var(--muted)]">
            {cardUrl(state).replace('https://', '')} · creato con Handshake
          </p>
        )}
      </div>
    </div>
  )
}
