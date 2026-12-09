/* Accounts + cloud sync.
   - "supabase": real accounts (Google or email/password) when window.WHITECARD_CONFIG has url + anon key (see config.js).
   - "demo": no config (or sandboxed preview) → accounts simulated in this browser's localStorage, same UI and flows. */
import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import type { CardState } from './model'

export interface User { id: string; email: string; name: string; avatar: string; provider: string }
export interface Remote { card: CardState; published: boolean }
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
}

export class SlugTakenError extends Error { constructor() { super('slug_taken') } }

/** Italian, human messages for the errors users can actually hit. */
export function authMessage(e: unknown): string {
  const m = String((e as { message?: string })?.message || e).toLowerCase()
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
  }
}

/* ---------------- Demo (local simulation) ---------------- */
interface DemoDB { users: Record<string, { id: string; email: string; password: string; name: string; provider: string }>; cards: Record<string, Remote>; session: string | null }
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
      const db = read(); const email = 'socio.demo@gmail.com'
      let u = Object.values(db.users).find(x => x.email === email)
      if (!u) { u = { id: 'g-' + Math.random().toString(36).slice(2, 8), email, password: '', name: 'Socio Demo', provider: 'google' }; db.users[u.id] = u; write(db) }
      login(u.id)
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
      db.users[id] = { id, email, password, name: '', provider: 'email' }; write(db); login(id)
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
  }
}

declare global { interface Window { WHITECARD_CONFIG?: { supabaseUrl?: string; supabaseAnonKey?: string } } }

export const backend: Backend = (() => {
  const c = window.WHITECARD_CONFIG
  const sandboxed = window.self !== window.top
  return c?.supabaseUrl && c.supabaseAnonKey && !sandboxed ? supabaseBackend(c.supabaseUrl, c.supabaseAnonKey) : demoBackend()
})()
