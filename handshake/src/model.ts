export type BlockType =
  | 'header' | 'actions' | 'links' | 'booking' | 'projects' | 'qr' | 'badges' | 'availability'

export type LinkKind = 'linkedin' | 'instagram' | 'github' | 'website' | 'portfolio' | 'custom'
export interface LinkItem { id: string; kind: LinkKind; label: string; url: string }
export interface Project { id: string; title: string; desc: string; url: string }
export interface Badge { id: string; label: string; issuer: string }

export interface HeaderData { name: string; role: string; company: string; bio: string; photo: string }
export interface ActionsData {
  phone: string; email: string; whatsapp: string; telegram: string
  show: { save: boolean; call: boolean; email: boolean; whatsapp: boolean; telegram: boolean }
}
export interface BookingData { title: string; url: string; duration: string }
export interface QrData { mode: 'link' | 'vcard' }
export interface AvailabilityData { status: 'open' | 'busy' | 'away'; note: string }

export type Block =
  | { id: string; type: 'header'; enabled: boolean; data: HeaderData }
  | { id: string; type: 'actions'; enabled: boolean; data: ActionsData }
  | { id: string; type: 'links'; enabled: boolean; data: { items: LinkItem[] } }
  | { id: string; type: 'booking'; enabled: boolean; data: BookingData }
  | { id: string; type: 'projects'; enabled: boolean; data: { items: Project[] } }
  | { id: string; type: 'qr'; enabled: boolean; data: QrData }
  | { id: string; type: 'badges'; enabled: boolean; data: { items: Badge[] } }
  | { id: string; type: 'availability'; enabled: boolean; data: AvailabilityData }

export type PaletteId = 'carta' | 'notte' | 'salvia' | 'oceano' | 'mono'
export type ButtonStyle = 'pill' | 'soft' | 'sharp' | 'outline'
export type HeaderLayout = 'classic' | 'centered' | 'cover'

export interface Theme { palette: PaletteId; buttons: ButtonStyle; header: HeaderLayout }
export interface CardState { slug: string; blocks: Block[]; theme: Theme }

export const uid = () => Math.random().toString(36).slice(2, 9)

/* Palette tokens — 60/30/10: page neutral, surface, single accent */
export const PALETTES: Record<PaletteId, {
  label: string; page: string; surface: string; text: string; muted: string
  line: string; accent: string; onAccent: string; tint: string; dark?: boolean
}> = {
  carta:  { label: 'Carta',  page: '#f4efe6', surface: '#fbf8f2', text: '#1f1b16', muted: '#6f665a', line: '#e5dccd', accent: '#c2410c', onAccent: '#fff7ed', tint: '#fbe6d6' },
  notte:  { label: 'Notte',  page: '#0c0d0b', surface: '#171815', text: '#f2f1ea', muted: '#9a9a8f', line: '#2a2b27', accent: '#bef264', onAccent: '#1a2e05', tint: '#1f2a10', dark: true },
  salvia: { label: 'Salvia', page: '#e8ede6', surface: '#f6f8f4', text: '#18221b', muted: '#5d6b60', line: '#d3ddd1', accent: '#166534', onAccent: '#f0fdf4', tint: '#dcebdc' },
  oceano: { label: 'Oceano', page: '#0f1b2d', surface: '#15243a', text: '#eef3fa', muted: '#93a4bb', line: '#24364f', accent: '#7dd3fc', onAccent: '#082f49', tint: '#16324a', dark: true },
  mono:   { label: 'Mono',   page: '#fafafa', surface: '#ffffff', text: '#111111', muted: '#6b6b6b', line: '#e7e7e7', accent: '#111111', onAccent: '#ffffff', tint: '#f0f0f0' },
}

export const BLOCK_META: Record<BlockType, { label: string; hint: string; group: 'Base' | 'Contatti' | 'Avanzati'; single: boolean }> = {
  header:       { label: 'Intestazione',        hint: 'Foto, nome, ruolo, azienda, bio', group: 'Base', single: true },
  actions:      { label: 'Azioni rapide',       hint: 'Salva contatto, chiama, email, chat', group: 'Contatti', single: true },
  links:        { label: 'Link & Social',       hint: 'LinkedIn, Instagram, GitHub, sito…', group: 'Contatti', single: false },
  booking:      { label: 'Prenota una call',    hint: 'Calendly o link agenda', group: 'Avanzati', single: false },
  projects:     { label: 'Vetrina progetti',    hint: 'Progetti o prodotti in evidenza', group: 'Avanzati', single: false },
  qr:           { label: 'Codice QR',           hint: 'Condivisione rapida faccia a faccia', group: 'Avanzati', single: true },
  badges:       { label: 'Badge & Certificazioni', hint: 'Credenziali verificabili', group: 'Avanzati', single: false },
  availability: { label: 'Disponibilità',       hint: 'Stato e nota breve', group: 'Avanzati', single: true },
}

export function newBlock(type: BlockType): Block {
  const id = uid()
  switch (type) {
    case 'header': return { id, type, enabled: true, data: { name: 'Il tuo nome', role: 'Ruolo', company: '', bio: '', photo: '' } }
    case 'actions': return { id, type, enabled: true, data: { phone: '', email: '', whatsapp: '', telegram: '', show: { save: true, call: true, email: true, whatsapp: false, telegram: false } } }
    case 'links': return { id, type, enabled: true, data: { items: [{ id: uid(), kind: 'website', label: 'Sito web', url: '' }] } }
    case 'booking': return { id, type, enabled: true, data: { title: 'Prenota una call', url: 'https://calendly.com/', duration: '30 min' } }
    case 'projects': return { id, type, enabled: true, data: { items: [{ id: uid(), title: 'Nuovo progetto', desc: '', url: '' }] } }
    case 'qr': return { id, type, enabled: true, data: { mode: 'link' } }
    case 'badges': return { id, type, enabled: true, data: { items: [{ id: uid(), label: 'Certificazione', issuer: '' }] } }
    case 'availability': return { id, type, enabled: true, data: { status: 'open', note: 'Aperto a nuove collaborazioni' } }
  }
}

/* ---------- Presets ---------- */
const P = (blocks: Block[], theme: Theme, slug: string): CardState => ({ blocks, theme, slug })

export const PRESETS: { id: string; label: string; desc: string; make: () => CardState }[] = [
  {
    id: 'designer', label: 'Giulia · Product designer', desc: 'Freelance, portfolio e call',
    make: () => P([
      { id: uid(), type: 'header', enabled: true, data: { name: 'Giulia Ferraro', role: 'Product Designer', company: 'Studio Ferraro', bio: 'Progetto interfacce chiare per startup fintech e health. Base a Milano, lavoro ovunque.', photo: '' } },
      { id: uid(), type: 'availability', enabled: true, data: { status: 'open', note: 'Disponibile da gennaio per nuovi progetti' } },
      { id: uid(), type: 'actions', enabled: true, data: { phone: '+39 347 123 4567', email: 'giulia@studioferraro.it', whatsapp: '+39 347 123 4567', telegram: '', show: { save: true, call: true, email: true, whatsapp: true, telegram: false } } },
      { id: uid(), type: 'links', enabled: true, data: { items: [
        { id: uid(), kind: 'portfolio', label: 'Portfolio', url: 'https://studioferraro.it/lavori' },
        { id: uid(), kind: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/giuliaferraro' },
        { id: uid(), kind: 'instagram', label: 'Instagram', url: 'https://instagram.com/giulia.designs' },
      ] } },
      { id: uid(), type: 'projects', enabled: true, data: { items: [
        { id: uid(), title: 'Fido Bank', desc: 'Redesign app conto, +22% onboarding completati', url: 'https://studioferraro.it/fido' },
        { id: uid(), title: 'Clinica Nova', desc: 'Prenotazioni visite in 3 tap', url: 'https://studioferraro.it/nova' },
      ] } },
      { id: uid(), type: 'booking', enabled: true, data: { title: 'Call conoscitiva gratuita', url: 'https://calendly.com/giulia-ferraro/intro', duration: '20 min' } },
      { id: uid(), type: 'qr', enabled: true, data: { mode: 'link' } },
    ], { palette: 'carta', buttons: 'pill', header: 'classic' }, 'giulia'),
  },
  {
    id: 'dev', label: 'Marco · Full-stack dev', desc: 'Tema scuro, GitHub, certificazioni',
    make: () => P([
      { id: uid(), type: 'header', enabled: true, data: { name: 'Marco Lenzi', role: 'Full-stack Engineer', company: 'Open source · Torino', bio: 'TypeScript, Go, sistemi distribuiti. Maintainer di due librerie con 4k★.', photo: '' } },
      { id: uid(), type: 'actions', enabled: true, data: { phone: '+39 333 987 6543', email: 'marco@lenzi.dev', whatsapp: '', telegram: 'marcolenzi', show: { save: true, call: false, email: true, whatsapp: false, telegram: true } } },
      { id: uid(), type: 'links', enabled: true, data: { items: [
        { id: uid(), kind: 'github', label: 'GitHub', url: 'https://github.com/marcolenzi' },
        { id: uid(), kind: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/marcolenzi' },
        { id: uid(), kind: 'website', label: 'Blog tecnico', url: 'https://lenzi.dev' },
      ] } },
      { id: uid(), type: 'badges', enabled: true, data: { items: [
        { id: uid(), label: 'AWS Solutions Architect', issuer: 'Amazon Web Services' },
        { id: uid(), label: 'CKA Kubernetes', issuer: 'CNCF' },
      ] } },
      { id: uid(), type: 'qr', enabled: true, data: { mode: 'vcard' } },
      { id: uid(), type: 'availability', enabled: false, data: { status: 'busy', note: 'Su un progetto fino a marzo' } },
    ], { palette: 'notte', buttons: 'sharp', header: 'centered' }, 'marco'),
  },
  {
    id: 'consulente', label: 'Elena · Consulente legale', desc: 'Sobria, agenda e contatti diretti',
    make: () => P([
      { id: uid(), type: 'header', enabled: true, data: { name: 'Avv. Elena Russo', role: 'Consulente privacy & GDPR', company: 'Russo Legal', bio: 'Affianco PMI e startup nella conformità dati.', photo: '' } },
      { id: uid(), type: 'actions', enabled: true, data: { phone: '+39 02 1234 5678', email: 'elena@russolegal.it', whatsapp: '', telegram: '', show: { save: true, call: true, email: true, whatsapp: false, telegram: false } } },
      { id: uid(), type: 'booking', enabled: true, data: { title: 'Prima consulenza', url: 'https://calendly.com/russolegal/consulenza', duration: '30 min' } },
      { id: uid(), type: 'links', enabled: true, data: { items: [
        { id: uid(), kind: 'website', label: 'russolegal.it', url: 'https://russolegal.it' },
        { id: uid(), kind: 'linkedin', label: 'LinkedIn', url: 'https://linkedin.com/in/elenarusso' },
      ] } },
      { id: uid(), type: 'badges', enabled: true, data: { items: [{ id: uid(), label: 'DPO certificato UNI 11697', issuer: 'Accredia' }] } },
      { id: uid(), type: 'qr', enabled: true, data: { mode: 'link' } },
    ], { palette: 'oceano', buttons: 'soft', header: 'cover' }, 'elena-russo'),
  },
]

/* ---------- vCard 3.0 — only enabled blocks / enabled actions ---------- */
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/[,;]/g, m => '\\' + m)

export function buildVCard(state: CardState, opts: { photo?: boolean } = {}): string {
  const on = state.blocks.filter(b => b.enabled)
  const L: string[] = ['BEGIN:VCARD', 'VERSION:3.0']
  const notes: string[] = []
  for (const b of on) {
    if (b.type === 'header') {
      const d = b.data
      const parts = d.name.replace(/^(Avv\.|Dott\.|Ing\.)\s*/i, '').trim().split(/\s+/)
      const last = parts.length > 1 ? parts.pop()! : ''
      L.push(`N:${esc(last)};${esc(parts.join(' '))};;;`, `FN:${esc(d.name)}`)
      if (d.role) L.push(`TITLE:${esc(d.role)}`)
      if (d.company) L.push(`ORG:${esc(d.company)}`)
      if (d.bio) notes.push(d.bio)
      if (opts.photo && d.photo.startsWith('data:image/jpeg;base64,'))
        L.push(`PHOTO;ENCODING=b;TYPE=JPEG:${d.photo.split(',')[1]}`)
    }
    if (b.type === 'actions') {
      const d = b.data
      if (d.phone && (d.show.call || d.show.save)) L.push(`TEL;TYPE=CELL,VOICE:${d.phone.replace(/\s/g, '')}`)
      if (d.email && (d.show.email || d.show.save)) L.push(`EMAIL;TYPE=INTERNET:${d.email}`)
      if (d.whatsapp && d.show.whatsapp) L.push(`X-SOCIALPROFILE;TYPE=whatsapp:https://wa.me/${d.whatsapp.replace(/\D/g, '')}`)
      if (d.telegram && d.show.telegram) L.push(`X-SOCIALPROFILE;TYPE=telegram:https://t.me/${d.telegram}`)
    }
    if (b.type === 'links') for (const l of b.data.items) if (l.url)
      L.push(['linkedin', 'instagram', 'github'].includes(l.kind) ? `X-SOCIALPROFILE;TYPE=${l.kind}:${l.url}` : `URL:${l.url}`)
    if (b.type === 'booking' && b.data.url) L.push(`URL;TYPE=booking:${b.data.url}`)
    if (b.type === 'availability' && b.data.note) notes.push(b.data.note)
    if (b.type === 'badges') b.data.items.forEach(x => notes.push(`${x.label}${x.issuer ? ' — ' + x.issuer : ''}`))
  }
  L.push(`URL;TYPE=handshake:${cardUrl(state)}`)
  if (notes.length) L.push(`NOTE:${esc(notes.join(' · '))}`)
  L.push('END:VCARD')
  return L.join('\r\n')
}

export const cardUrl = (s: CardState) => `https://hshk.me/${s.slug || 'me'}`

export function headerOf(s: CardState) {
  const h = s.blocks.find(b => b.type === 'header' && b.enabled)
  return h && h.type === 'header' ? h.data : undefined
}
