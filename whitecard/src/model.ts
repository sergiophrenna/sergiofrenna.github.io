/* Data model — derived from the "eCard Studio" Blinq-style base (now: whitecard) (flat profile + theme color),
   extended with modular, reorderable display blocks. */

export type BlockType =
  | 'header' | 'actions' | 'save' | 'contacts' | 'social' | 'booking' | 'projects' | 'qr' | 'badges' | 'availability'

export type LinkKind = 'linkedin' | 'instagram' | 'github' | 'website' | 'portfolio' | 'custom'
export interface LinkItem { id: string; kind: LinkKind; label: string; url: string }
export interface Project { id: string; title: string; desc: string; url: string }
export interface Badge { id: string; label: string; issuer: string }

export interface Profile {
  avatar: string; firstName: string; lastName: string; role: string; company: string; bio: string
  phone: string; email: string; website: string; address: string; whatsapp: string; telegram: string
}

export type Block =
  | { id: string; type: 'header'; enabled: boolean; data: { showBio: boolean; verified: boolean } }
  | { id: string; type: 'actions'; enabled: boolean; data: { call: boolean; email: boolean; whatsapp: boolean; telegram: boolean; website: boolean } }
  | { id: string; type: 'save'; enabled: boolean; data: { label: string } }
  | { id: string; type: 'contacts'; enabled: boolean; data: { phone: boolean; email: boolean; website: boolean; address: boolean } }
  | { id: string; type: 'social'; enabled: boolean; data: { items: LinkItem[] } }
  | { id: string; type: 'booking'; enabled: boolean; data: { title: string; url: string; duration: string } }
  | { id: string; type: 'projects'; enabled: boolean; data: { items: Project[] } }
  | { id: string; type: 'qr'; enabled: boolean; data: { mode: 'vcard' | 'url' } }
  | { id: string; type: 'badges'; enabled: boolean; data: { items: Badge[] } }
  | { id: string; type: 'availability'; enabled: boolean; data: { status: 'open' | 'busy' | 'away'; note: string } }

export type ButtonStyle = 'soft' | 'pill' | 'sharp'
export type HeaderLayout = 'wave' | 'centered' | 'left'
export interface Theme { color: string; dark: boolean; buttons: ButtonStyle; header: HeaderLayout }
export interface CardState { v: 2; slug: string; profile: Profile; blocks: Block[]; theme: Theme }

export const uid = () => Math.random().toString(36).slice(2, 9)

export const SWATCHES: { hex: string; name: string }[] = [
  { hex: '#2563eb', name: 'Blu istituzionale' }, { hex: '#0f766e', name: 'Verde ottanio' },
  { hex: '#7c3aed', name: 'Viola creativo' }, { hex: '#be123c', name: 'Bordeaux' },
  { hex: '#d97706', name: 'Ambra' }, { hex: '#1e293b', name: 'Ardesia' },
]

export const BLOCK_META: Record<BlockType, { label: string; hint: string; group: 'Identità' | 'Contatti' | 'Avanzati'; single: boolean }> = {
  header:       { label: 'Intestazione',      hint: 'Foto, nome, ruolo, azienda, bio', group: 'Identità', single: true },
  actions:      { label: 'Azioni rapide',     hint: 'Chiama, Email, WhatsApp, Telegram, Sito', group: 'Contatti', single: true },
  save:         { label: 'Salva in rubrica',  hint: 'Pulsante .vcf + condivisione', group: 'Contatti', single: true },
  contacts:     { label: 'Dettagli contatto', hint: 'Telefono, email, sito, sede', group: 'Contatti', single: true },
  social:       { label: 'Link & Social',     hint: 'LinkedIn, Instagram, GitHub, portfolio…', group: 'Contatti', single: true },
  booking:      { label: 'Prenota una call',  hint: 'Calendly o link agenda', group: 'Avanzati', single: false },
  projects:     { label: 'Vetrina progetti',  hint: 'Progetti o prodotti in evidenza', group: 'Avanzati', single: true },
  qr:           { label: 'Codice QR',         hint: 'Condivisione rapida faccia a faccia', group: 'Avanzati', single: true },
  badges:       { label: 'Badge & Certificazioni', hint: 'Credenziali e qualifiche', group: 'Avanzati', single: true },
  availability: { label: 'Note / Disponibilità', hint: 'Stato e nota breve', group: 'Avanzati', single: true },
}

export function newBlock(type: BlockType): Block {
  const id = uid()
  switch (type) {
    case 'header': return { id, type, enabled: true, data: { showBio: true, verified: true } }
    case 'actions': return { id, type, enabled: true, data: { call: true, email: true, whatsapp: true, telegram: false, website: true } }
    case 'save': return { id, type, enabled: true, data: { label: 'Salva in rubrica' } }
    case 'contacts': return { id, type, enabled: true, data: { phone: true, email: true, website: true, address: true } }
    case 'social': return { id, type, enabled: true, data: { items: [{ id: uid(), kind: 'linkedin', label: 'LinkedIn', url: '' }] } }
    case 'booking': return { id, type, enabled: true, data: { title: 'Prenota una call', url: 'https://calendly.com/', duration: '30 min' } }
    case 'projects': return { id, type, enabled: true, data: { items: [{ id: uid(), title: 'Nuovo progetto', desc: '', url: '' }] } }
    case 'qr': return { id, type, enabled: true, data: { mode: 'vcard' } }
    case 'badges': return { id, type, enabled: true, data: { items: [{ id: uid(), label: 'Certificazione', issuer: '' }] } }
    case 'availability': return { id, type, enabled: true, data: { status: 'open', note: 'Aperta a nuove collaborazioni' } }
  }
}

const blocks = (...types: BlockType[]) => types.map(newBlock)

/* ---------- Presets (first = the original eCard Studio sample) ---------- */
export const PRESETS: { id: string; label: string; desc: string; make: () => CardState }[] = [
  {
    id: 'conti', label: 'Giulia Conti · Consulente', desc: 'Il biglietto originale, stile Blinq',
    make: () => {
      const b = blocks('header', 'actions', 'save', 'contacts', 'social')
      const s = b[4]; if (s.type === 'social') s.data.items = [
        { id: uid(), kind: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com' },
        { id: uid(), kind: 'instagram', label: 'Instagram', url: 'https://instagram.com' },
        { id: uid(), kind: 'github', label: 'GitHub / Orcid', url: 'https://github.com' },
      ]
      return {
        v: 2, slug: 'giulia-conti', blocks: b,
        theme: { color: '#2563eb', dark: false, buttons: 'soft', header: 'wave' },
        profile: {
          avatar: '', firstName: 'Dott.ssa Giulia', lastName: 'Conti', role: 'Ricercatrice & Consulente Strategica',
          company: 'Studio Associato Minerva • Milano',
          bio: 'Supporto organizzazioni, istituzioni e team creativi nella progettazione digitale, comunicazione scientifica e sviluppo sostenibile.',
          phone: '+39 340 123 4567', email: 'giulia.conti@esempio.it', website: 'https://www.giuliaconti.it',
          address: 'Via Brera 28, 20121 Milano (MI)', whatsapp: '+39 340 123 4567', telegram: '',
        },
      }
    },
  },
  {
    id: 'dev', label: 'Marco Lenzi · Developer', desc: 'Scuro, GitHub, progetti e certificazioni',
    make: () => {
      const b = blocks('header', 'availability', 'save', 'actions', 'projects', 'badges', 'social', 'qr')
      for (const x of b) {
        if (x.type === 'actions') x.data = { call: false, email: true, whatsapp: false, telegram: true, website: true }
        if (x.type === 'availability') x.data = { status: 'busy', note: 'Su un progetto fino a marzo, rispondo entro 48h' }
        if (x.type === 'projects') x.data.items = [
          { id: uid(), title: 'queuekit', desc: 'Job queue in Go · 4k★ su GitHub', url: 'https://github.com/marcolenzi/queuekit' },
          { id: uid(), title: 'Fattura Lite', desc: 'App fatturazione per freelance', url: 'https://lenzi.dev/fattura' },
        ]
        if (x.type === 'badges') x.data.items = [
          { id: uid(), label: 'AWS Solutions Architect', issuer: 'Amazon Web Services' },
          { id: uid(), label: 'CKA Kubernetes', issuer: 'CNCF' },
        ]
        if (x.type === 'social') x.data.items = [
          { id: uid(), kind: 'github', label: 'GitHub', url: 'https://github.com/marcolenzi' },
          { id: uid(), kind: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/marcolenzi' },
        ]
      }
      return {
        v: 2, slug: 'marco', blocks: b,
        theme: { color: '#0f766e', dark: true, buttons: 'sharp', header: 'left' },
        profile: {
          avatar: '', firstName: 'Marco', lastName: 'Lenzi', role: 'Full-stack Engineer', company: 'Open source • Torino',
          bio: 'TypeScript, Go, sistemi distribuiti. Maintainer di due librerie open source.',
          phone: '+39 333 987 6543', email: 'marco@lenzi.dev', website: 'https://lenzi.dev', address: '',
          whatsapp: '', telegram: 'marcolenzi',
        },
      }
    },
  },
  {
    id: 'designer', label: 'Sara Ferri · Designer', desc: 'Pillole, portfolio e prenotazione call',
    make: () => {
      const b = blocks('header', 'actions', 'booking', 'social', 'projects', 'save', 'qr')
      for (const x of b) {
        if (x.type === 'actions') x.data = { call: true, email: true, whatsapp: true, telegram: false, website: false }
        if (x.type === 'booking') x.data = { title: 'Call conoscitiva gratuita', url: 'https://calendly.com/saraferri/intro', duration: '20 min' }
        if (x.type === 'social') x.data.items = [
          { id: uid(), kind: 'portfolio', label: 'Portfolio', url: 'https://saraferri.design' },
          { id: uid(), kind: 'instagram', label: 'Instagram', url: 'https://instagram.com/sara.ferri' },
          { id: uid(), kind: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/saraferri' },
        ]
        if (x.type === 'projects') x.data.items = [
          { id: uid(), title: 'Fido Bank', desc: 'Redesign app conto: onboarding più semplice', url: 'https://saraferri.design/fido' },
          { id: uid(), title: 'Clinica Nova', desc: 'Prenotazione visite in 3 tap', url: 'https://saraferri.design/nova' },
        ]
        if (x.type === 'qr') x.data.mode = 'url'
      }
      return {
        v: 2, slug: 'sara', blocks: b,
        theme: { color: '#be123c', dark: false, buttons: 'pill', header: 'centered' },
        profile: {
          avatar: '', firstName: 'Sara', lastName: 'Ferri', role: 'Product Designer', company: 'Freelance • Bologna',
          bio: 'Interfacce chiare per startup fintech e health.',
          phone: '+39 347 555 0101', email: 'ciao@saraferri.design', website: 'https://saraferri.design', address: 'Bologna',
          whatsapp: '+39 347 555 0101', telegram: '',
        },
      }
    },
  },
]

/* ---------- helpers ---------- */
export const normalizeUrl = (u: string) => { const t = (u || '').trim(); return !t ? '' : /^https?:\/\//i.test(t) ? t : 'https://' + t }
export const cleanPhone = (p: string) => (p || '').replace(/[^+\d]/g, '')
export const fullName = (p: Profile) => `${p.firstName} ${p.lastName}`.trim() || 'Nome Cognome'
/** Public page of a card: this same app with ?c=slug (falls back to an example domain inside sandboxed previews). */
export const publicBase = () => (location.protocol === 'https:' || location.hostname === 'localhost') && window.self === window.top
  ? `${location.origin}${location.pathname}?c=` : 'https://whitecard.app/?c='
export const cardUrl = (s: CardState) => publicBase() + (s.slug || 'me')
const on = <T extends BlockType>(s: CardState, t: T) =>
  s.blocks.find(b => b.type === t && b.enabled) as Extract<Block, { type: T }> | undefined

/** Which profile fields are visible on the card — the .vcf/QR include only these. */
export function activeFields(s: CardState) {
  const h = on(s, 'header'), a = on(s, 'actions'), c = on(s, 'contacts'), sv = on(s, 'save'), p = s.profile
  const any = (...v: (boolean | undefined)[]) => v.some(Boolean)
  return {
    name: true,
    role: !!h && !!p.role, company: !!h && !!p.company, bio: !!h?.data.showBio && !!p.bio, photo: !!h && !!p.avatar,
    phone: !!p.phone && any(a?.data.call, c?.data.phone, !!sv && !a && !c),
    email: !!p.email && any(a?.data.email, c?.data.email, !!sv && !a && !c),
    website: !!p.website && any(a?.data.website, c?.data.website),
    address: !!p.address && !!c?.data.address,
    whatsapp: !!p.whatsapp && !!a?.data.whatsapp,
    telegram: !!p.telegram && !!a?.data.telegram,
  }
}

const esc = (v: string) => v.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, m => '\\' + m)

/** vCard 3.0 — compact=true drops photo/notes for a fast-scanning QR. */
export function buildVCard(s: CardState, compact = false): string {
  const p = s.profile, f = activeFields(s)
  const L = ['BEGIN:VCARD', 'VERSION:3.0', `N;CHARSET=UTF-8:${esc(p.lastName)};${esc(p.firstName)};;;`, `FN;CHARSET=UTF-8:${esc(fullName(p))}`]
  if (f.company) L.push(`ORG;CHARSET=UTF-8:${esc(p.company)}`)
  if (f.role) L.push(`TITLE;CHARSET=UTF-8:${esc(p.role)}`)
  if (f.phone) L.push(`TEL;TYPE=CELL,VOICE:${cleanPhone(p.phone)}`)
  if (f.email) L.push(`EMAIL;TYPE=PREF,INTERNET:${p.email}`)
  if (f.website) L.push(`URL:${normalizeUrl(p.website)}`)
  if (f.address) L.push(`ADR;TYPE=WORK;CHARSET=UTF-8:;;${esc(p.address)};;;;`)
  if (!compact) {
    if (f.whatsapp) L.push(`X-SOCIALPROFILE;TYPE=whatsapp:https://wa.me/${cleanPhone(p.whatsapp).replace(/^\+/, '')}`)
    if (f.telegram) L.push(`X-SOCIALPROFILE;TYPE=telegram:https://t.me/${p.telegram.replace(/^@/, '')}`)
    const soc = on(s, 'social')
    soc?.data.items.filter(i => i.url).forEach(i => L.push(['linkedin', 'instagram', 'github'].includes(i.kind)
      ? `X-SOCIALPROFILE;TYPE=${i.kind}:${normalizeUrl(i.url)}` : `URL;TYPE=${i.kind}:${normalizeUrl(i.url)}`))
    s.blocks.filter(b => b.enabled && b.type === 'booking').forEach(b => b.type === 'booking' && b.data.url && L.push(`URL;TYPE=booking:${normalizeUrl(b.data.url)}`))
    const notes: string[] = []
    if (f.bio) notes.push(p.bio)
    const av = on(s, 'availability'); if (av?.data.note) notes.push(av.data.note)
    on(s, 'badges')?.data.items.forEach(x => x.label && notes.push(x.label + (x.issuer ? ' — ' + x.issuer : '')))
    if (notes.length) L.push(`NOTE;CHARSET=UTF-8:${esc(notes.join(' · '))}`)
    if (f.photo && p.avatar.startsWith('data:image/jpeg;base64,')) L.push(`PHOTO;ENCODING=b;TYPE=JPEG:${p.avatar.split(',')[1]}`)
  }
  L.push('END:VCARD')
  return L.join('\r\n')
}

/** Migrate the v1 (palette-based) state saved by the first prototype. */
export function migrate(raw: unknown): CardState | null {
  const r = raw as Partial<CardState> | null
  if (r && r.v === 2 && r.profile && Array.isArray(r.blocks)) return r as CardState
  return null
}
