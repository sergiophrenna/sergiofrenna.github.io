/* Accounts + cloud sync.
   - "supabase": real accounts (Google or email/password) when window.WHITECARD_CONFIG has url + anon key (see config.js).
   - "demo": no config (or sandboxed preview) → accounts simulated in this browser's localStorage, same UI and flows. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { CardState } from './model'

export interface User { id: string; email: string; name: string; avatar: string; provider: string }
export interface Remote { card: CardState; published: boolean }
/** Evento personale: visibile solo al suo proprietario. */
export interface WEvent { id: string; title: string; starts_at: string; ends_at: string | null; all_day: boolean; location: string; notes: string; assigned_by_name?: string }
export type NewEvent = Omit<WEvent, 'id' | 'assigned_by_name'>
/** Amico: persona con whitecard con cui ci si è scambiati i contatti. */
export interface Friend { user_id: string; since: string; slug: string; published: boolean; card: CardState | null }
export interface Stats { views_total: number; views_30: number; saves_total: number; saves_30: number; friends: number }
export type Role = 'founder' | 'staff' | 'user'
export interface MemberInfo { newsletter: boolean; isAdmin: boolean; role: Role }
/** Riga dell'elenco iscritti (solo amministratori): account + dati della card. */
export interface Member { user_id: string; email: string; name: string; provider: string; newsletter: boolean; role: Role; created_at: string; last_seen?: string | null; tags?: string[]; card: CardState | null; slug: string; published: boolean }
export type AuthEvent = 'signed_in' | 'signed_out' | 'password_recovery'

export interface Backend {
  mode: 'supabase' | 'demo'
  getUser(): Promise<User | null>
  onAuth(cb: (u: User | null, ev: AuthEvent) => void): () => void
  signInGoogle(): Promise<void>
  signInEmail(email: string, password: string): Promise<void>
  signUpEmail(email: string, password: string): Promise<{ needsConfirm: boolean }>
  resetPassword(email: string): Promise<void>
  updatePassword(password: string): Promise<void>
  signOut(): Promise<void>
  loadCard(): Promise<Remote | null>
  saveCard(card: CardState, published: boolean): Promise<void>
  deleteCard(): Promise<void>
  loadPublic(slug: string): Promise<CardState | null>
  getMember(u: User): Promise<MemberInfo>
  setNewsletter(v: boolean): Promise<void>
  listEvents(): Promise<WEvent[]>
  addEvent(e: NewEvent): Promise<WEvent>
  deleteEvent(id: string): Promise<void>
  listMembers(): Promise<Member[]>
  assignEvent(userId: string, e: NewEvent, byName: string): Promise<void>
  setRole(email: string, role: Role): Promise<void>
  setTags(userId: string, tags: string[]): Promise<void>
  addFriend(slug: string): Promise<boolean>
  isFriend(slug: string): Promise<boolean>
  listFriends(): Promise<Friend[]>
  removeFriend(userId: string): Promise<void>
  track(slug: string, kind: 'view' | 'save'): Promise<void>
  myStats(): Promise<Stats>
}

export class SlugTakenError extends Error { constructor() { super('slug_taken') } }

/** Italian, human messages for the errors users can actually hit. */
export function authMessage(e: unknown): string {
  const m = String((e as { message?: string })?.message || e).toLowerCase()
  if (m.includes('google_not_configured')) return 'L’accesso con Google non è ancora collegato. Per ora usa email e password.'
  if (m.includes('invalid login')) return 'Email o password non corretti.'
  if (m.includes('already registered') || m.includes('already exists')) return 'Esiste già un account con questa email: accedi.'
  if (m.includes('email not confirmed')) return 'Conferma prima l’email: controlla la posta (anche lo spam).'
  if (m.includes('password should be') || m.includes('at least')) return 'La password deve avere almeno 8 caratteri.'
  if (m.includes('rate limit')) return 'Troppi tentativi, riprova tra qualche minuto.'
  if (m.includes('provider is not enabled')) return 'Accesso con Google non ancora attivato nel progetto Supabase.'
  if (m.includes('fetch') || m.includes('network')) return 'Connessione assente: riprova quando sei online.'
  return 'Qualcosa non ha funzionato. Riprova.'
}

const here = () => location.origin + location.pathname

/* ---------------- Supabase ---------------- */
function supabaseBackend(url: string, key: string): Backend {
  const sb: SupabaseClient = createClient(url, key, { auth: { persistSession: true, detectSessionInUrl: true, flowType: 'pkce' } })
  const toUser = (u: { id: string; email?: string; user_metadata?: Record<string, string>; app_metadata?: Record<string, string> } | null | undefined): User | null =>
    u ? { id: u.id, email: u.email ?? '', name: u.user_metadata?.full_name ?? u.user_metadata?.name ?? '', avatar: u.user_metadata?.avatar_url ?? '', provider: u.app_metadata?.provider ?? 'email' } : null
  const uid = async () => { const { data } = await sb.auth.getUser(); if (!data.user) throw new Error('not signed in'); return data.user.id }
  return {
    mode: 'supabase',
    async getUser() { const { data } = await sb.auth.getSession(); return toUser(data.session?.user) },
    onAuth(cb) {
      const { data } = sb.auth.onAuthStateChange((ev, session) => {
        if (ev === 'PASSWORD_RECOVERY') cb(toUser(session?.user), 'password_recovery')
        else if (ev === 'SIGNED_OUT') cb(null, 'signed_out')
        else if (ev === 'SIGNED_IN') cb(toUser(session?.user), 'signed_in')
      })
      return () => data.subscription.unsubscribe()
    },
    async signInGoogle() {
      const { error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: here(), queryParams: { prompt: 'select_account' } } })
      if (error) throw error
    },
    async signInEmail(email, password) { const { error } = await sb.auth.signInWithPassword({ email, password }); if (error) throw error },
    async signUpEmail(email, password) {
      const { data, error } = await sb.auth.signUp({ email, password, options: { emailRedirectTo: here() } })
      if (error) throw error
      return { needsConfirm: !data.session }
    },
    async resetPassword(email) { const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: here() }); if (error) throw error },
    async updatePassword(password) { const { error } = await sb.auth.updateUser({ password }); if (error) throw error },
    async signOut() { await sb.auth.signOut() },
    async loadCard() {
      const { data, error } = await sb.from('cards').select('data, published').eq('user_id', await uid()).maybeSingle()
      if (error) throw error
      return data ? { card: data.data as CardState, published: data.published } : null
    },
    async saveCard(card, published) {
      const { error } = await sb.from('cards').upsert({ user_id: await uid(), slug: card.slug, data: card, published, updated_at: new Date().toISOString() })
      if (error) { if (error.code === '23505') throw new SlugTakenError(); throw error }
    },
    async deleteCard() { const { error } = await sb.from('cards').delete().eq('user_id', await uid()); if (error) throw error },
    async loadPublic(slug) {
      const { data, error } = await sb.from('cards').select('data').eq('slug', slug).eq('published', true).maybeSingle()
      if (error) throw error
      return (data?.data as CardState) ?? null
    },
    async getMember(u) {
      // la riga viene creata dal trigger alla registrazione; l'upsert copre gli account nati prima
      await sb.from('members').upsert({ user_id: u.id, email: u.email, name: u.name, provider: u.provider, last_seen: new Date().toISOString() }, { onConflict: 'user_id', ignoreDuplicates: false })
      const [{ data }, { data: admin }] = await Promise.all([
        sb.from('members').select('*').eq('user_id', u.id).maybeSingle(),
        sb.rpc('is_admin'),
      ])
      return { newsletter: !!data?.newsletter, isAdmin: admin === true, role: (data?.role as Role) || (admin === true ? 'founder' : 'user') }
    },
    async setNewsletter(v) { const { error } = await sb.from('members').update({ newsletter: v }).eq('user_id', await uid()); if (error) throw error },
    async listEvents() {
      const { data, error } = await sb.from('events').select('id,title,starts_at,ends_at,all_day,location,notes,assigned_by_name').eq('user_id', await uid()).order('starts_at')
      if (error) throw error
      return (data ?? []) as WEvent[]
    },
    async addEvent(e) {
      const { data, error } = await sb.from('events').insert({ ...e, user_id: await uid() }).select('id,title,starts_at,ends_at,all_day,location,notes').single()
      if (error) throw error
      return data as WEvent
    },
    async deleteEvent(id) { const { error } = await sb.from('events').delete().eq('id', id); if (error) throw error },
    async listMembers() {
      const [m, c] = await Promise.all([
        sb.from('members').select('*').order('created_at', { ascending: false }),
        sb.from('cards').select('user_id,slug,published,data'),
      ])
      if (m.error) throw m.error
      if (c.error) throw c.error
      const cards = new Map((c.data ?? []).map(r => [r.user_id as string, r]))
      return (m.data ?? []).map(r => { const k = cards.get(r.user_id); return { ...r, card: (k?.data as CardState) ?? null, slug: k?.slug ?? '', published: !!k?.published } as Member })
    },
    async assignEvent(userId, e, byName) {
      const { error } = await sb.from('events').insert({ ...e, user_id: userId, assigned_by: await uid(), assigned_by_name: byName })
      if (error) throw error
    },
    async setRole(email, role) { const { error } = await sb.rpc('invite_role', { target_email: email, new_role: role }); if (error) throw error },
    async setTags(userId, tags) { const { error } = await sb.rpc('set_tags', { target: userId, new_tags: tags }); if (error) throw error },
    async addFriend(slug) { const { data, error } = await sb.rpc('add_friend', { card_slug: slug }); if (error) throw error; return data === true },
    async isFriend(slug) { const { data } = await sb.rpc('is_friend', { card_slug: slug }); return data === true },
    async listFriends() {
      const { data, error } = await sb.rpc('my_friends')
      if (error) throw error
      return ((data ?? []) as { user_id: string; since: string; slug: string | null; published: boolean; data: CardState | null }[])
        .map(r => ({ user_id: r.user_id, since: r.since, slug: r.slug ?? '', published: r.published, card: r.data }))
    },
    async removeFriend(other) {
      const me = await uid()
      const { error } = await sb.from('friendships').delete().or(`and(a.eq.${me},b.eq.${other}),and(a.eq.${other},b.eq.${me})`)
      if (error) throw error
    },
    async track(slug, kind) { await sb.rpc('track_card', { card_slug: slug, hit: kind }) },
    async myStats() {
      const { data, error } = await sb.rpc('my_stats')
      if (error) throw error
      const r = (Array.isArray(data) ? data[0] : data) ?? {}
      return { views_total: Number(r.views_total) || 0, views_30: Number(r.views_30) || 0, saves_total: Number(r.saves_total) || 0, saves_30: Number(r.saves_30) || 0, friends: Number(r.friends) || 0 }
    },
  }
}

/* ---------------- Demo (local simulation) ---------------- */
interface DemoDB { users: Record<string, { id: string; email: string; password: string; name: string; provider: string; newsletter?: boolean; created_at?: string; role?: Role; tags?: string[] }>; cards: Record<string, Remote>; events?: Record<string, (WEvent & { user_id: string })>; friends?: { a: string; b: string; since: string }[]; hits?: { user_id: string; kind: string; at: string }[]; session: string | null }
const DB_KEY = 'whitecard.demo.db'
function demoBackend(): Backend {
  const read = (): DemoDB => { try { return JSON.parse(localStorage.getItem(DB_KEY) || '') } catch { return { users: {}, cards: {}, session: null } } }
  const write = (db: DemoDB) => { try { localStorage.setItem(DB_KEY, JSON.stringify(db)) } catch { /* noop */ } }
  const listeners = new Set<(u: User | null, ev: AuthEvent) => void>()
  const userOf = (db: DemoDB, id: string | null): User | null => { const u = id ? db.users[id] : null; return u ? { id: u.id, email: u.email, name: u.name, avatar: '', provider: u.provider } : null }
  const emit = (ev: AuthEvent) => { const db = read(); listeners.forEach(l => l(userOf(db, db.session), ev)) }
  const wait = () => new Promise(r => setTimeout(r, 450))
  const login = (id: string) => { const db = read(); db.session = id; write(db); emit('signed_in') }
  const me = () => { const db = read(); if (!db.session) throw new Error('not signed in'); return { db, id: db.session } }
  return {
    mode: 'demo',
    async getUser() { const db = read(); return userOf(db, db.session) },
    onAuth(cb) { listeners.add(cb); return () => { listeners.delete(cb) } },
    async signInGoogle() {
      await wait()
      throw new Error('google_not_configured')
    },
    async signInEmail(email, password) {
      await wait(); const u = Object.values(read().users).find(x => x.email === email.toLowerCase())
      if (!u || u.password !== password) throw new Error('Invalid login credentials')
      login(u.id)
    },
    async signUpEmail(email, password) {
      await wait(); const db = read(); email = email.toLowerCase()
      if (password.length < 8) throw new Error('Password should be at least 8 characters')
      if (Object.values(db.users).some(x => x.email === email)) throw new Error('User already registered')
      const id = 'e-' + Math.random().toString(36).slice(2, 8)
      db.users[id] = { id, email, password, name: '', provider: 'email', created_at: new Date().toISOString() }; write(db); login(id)
      return { needsConfirm: false }
    },
    async resetPassword() { await wait() },
    async updatePassword(password) { const { db, id } = me(); db.users[id].password = password; write(db) },
    async signOut() { const db = read(); db.session = null; write(db); emit('signed_out') },
    async loadCard() { await wait(); const { db, id } = me(); return db.cards[id] ?? null },
    async saveCard(card, published) {
      const { db, id } = me()
      if (Object.entries(db.cards).some(([k, v]) => k !== id && v.card.slug === card.slug)) throw new SlugTakenError()
      db.cards[id] = { card, published }; write(db)
    },
    async deleteCard() { const { db, id } = me(); delete db.cards[id]; write(db) },
    async loadPublic(slug) { const c = Object.values(read().cards).find(v => v.card.slug === slug && v.published); return c?.card ?? null },
    // in locale l'utente è amministratore di se stesso, così l'elenco iscritti si può provare
    async getMember() { const { db, id } = me(); return { newsletter: !!db.users[id]?.newsletter, isAdmin: true, role: 'founder' } },
    async setRole(email, role) { const db = read(); const u = Object.values(db.users).find(x => x.email === email.toLowerCase()); if (u) { u.role = role; write(db) } },
    async setTags(userId, tags) { const db = read(); if (db.users[userId]) { db.users[userId].tags = tags; write(db) } },
    async setNewsletter(v) { const { db, id } = me(); db.users[id].newsletter = v; write(db) },
    async listEvents() { const { db, id } = me(); return Object.values(db.events ?? {}).filter(e => e.user_id === id).sort((a, b) => a.starts_at.localeCompare(b.starts_at)) },
    async addEvent(e) { const { db, id } = me(); const ev = { ...e, id: 'ev-' + Math.random().toString(36).slice(2, 9), user_id: id }; db.events = { ...(db.events ?? {}), [ev.id]: ev }; write(db); return ev },
    async deleteEvent(eid) { const { db } = me(); if (db.events) delete db.events[eid]; write(db) },
    async listMembers() {
      const db = read()
      return Object.values(db.users).map(u => ({ user_id: u.id, email: u.email, name: u.name, provider: u.provider, newsletter: !!u.newsletter, role: u.role ?? 'user', created_at: u.created_at ?? '', tags: u.tags ?? [], card: db.cards[u.id]?.card ?? null, slug: db.cards[u.id]?.card.slug ?? '', published: !!db.cards[u.id]?.published }))
    },
    async assignEvent(userId, e, byName) { const { db } = me(); const ev = { ...e, id: 'ev-' + Math.random().toString(36).slice(2, 9), user_id: userId, assigned_by_name: byName }; db.events = { ...(db.events ?? {}), [ev.id]: ev }; write(db) },
    async addFriend(slug) {
      const { db, id } = me(); const other = Object.entries(db.cards).find(([, v]) => v.card.slug === slug && v.published)?.[0]
      if (!other || other === id) return false
      const pair = (db.friends ??= []); if (!pair.some(f => (f.a === id && f.b === other) || (f.a === other && f.b === id))) pair.push({ a: id, b: other, since: new Date().toISOString() })
      write(db); return true
    },
    async isFriend(slug) {
      const db = read(); const id = db.session; const other = Object.entries(db.cards).find(([, v]) => v.card.slug === slug)?.[0]
      return !!id && !!other && (db.friends ?? []).some(f => (f.a === id && f.b === other) || (f.a === other && f.b === id))
    },
    async listFriends() {
      const { db, id } = me()
      return (db.friends ?? []).filter(f => f.a === id || f.b === id).map(f => { const o = f.a === id ? f.b : f.a; const c = db.cards[o]; return { user_id: o, since: f.since, slug: c?.card.slug ?? '', published: !!c?.published, card: c?.card ?? null } })
    },
    async removeFriend(other) { const { db, id } = me(); db.friends = (db.friends ?? []).filter(f => !((f.a === id && f.b === other) || (f.a === other && f.b === id))); write(db) },
    async track(slug, kind) {
      const db = read(); const owner = Object.entries(db.cards).find(([, v]) => v.card.slug === slug && v.published)?.[0]
      if (!owner || owner === db.session) return
      (db.hits ??= []).push({ user_id: owner, kind, at: new Date().toISOString() }); write(db)
    },
    async myStats() {
      const { db, id } = me(); const h = (db.hits ?? []).filter(x => x.user_id === id), ago = Date.now() - 30 * 864e5
      const n = (k: string, recent?: boolean) => h.filter(x => x.kind === k && (!recent || Date.parse(x.at) > ago)).length
      return { views_total: n('view'), views_30: n('view', true), saves_total: n('save'), saves_30: n('save', true), friends: (db.friends ?? []).filter(f => f.a === id || f.b === id).length }
    },
  }
}

declare global { interface Window { WHITECARD_CONFIG?: { supabaseUrl?: string; supabaseAnonKey?: string } } }

export const backend: Backend = (() => {
  const c = window.WHITECARD_CONFIG
  const sandboxed = window.self !== window.top
  return c?.supabaseUrl && c.supabaseAnonKey && !sandboxed ? supabaseBackend(c.supabaseUrl, c.supabaseAnonKey) : demoBackend()
})()
