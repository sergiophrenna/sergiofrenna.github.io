/* Impegni → calendario: link "aggiungi" per Google Calendar (sull'account connesso) e file .ics per Apple/Outlook. */
import type { WEvent } from './backend'

const HOUR = 3600e3, DAY = 24 * HOUR
const utc = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
const pad = (n: number) => String(n).padStart(2, '0')
const ymd = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`

function span(e: WEvent) {
  const s = new Date(e.starts_at)
  const end = e.ends_at ? new Date(e.ends_at) : new Date(s.getTime() + (e.all_day ? DAY : HOUR))
  return { s, end: e.all_day && end.getTime() <= s.getTime() ? new Date(s.getTime() + DAY) : end }
}

/** Apre il modulo "nuovo evento" di Google Calendar; con authuser sceglie l'account Google connesso. */
export function googleCalendarUrl(e: WEvent, accountEmail?: string) {
  const { s, end } = span(e)
  const q = new URLSearchParams({
    action: 'TEMPLATE', text: e.title,
    dates: e.all_day ? `${ymd(s)}/${ymd(end)}` : `${utc(s)}/${utc(end)}`,
  })
  if (e.notes) q.set('details', e.notes)
  if (e.location) q.set('location', e.location)
  if (accountEmail) q.set('authuser', accountEmail)
  return `https://calendar.google.com/calendar/render?${q}`
}

const esc = (t: string) => t.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n')

export function buildIcs(events: WEvent[]) {
  const now = utc(new Date())
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mulciber Press//whitecard//IT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH']
  for (const e of events) {
    const { s, end } = span(e)
    L.push('BEGIN:VEVENT', `UID:${e.id}@whitecard`, `DTSTAMP:${now}`)
    if (e.all_day) L.push(`DTSTART;VALUE=DATE:${ymd(s)}`, `DTEND;VALUE=DATE:${ymd(end)}`)
    else L.push(`DTSTART:${utc(s)}`, `DTEND:${utc(end)}`)
    L.push(`SUMMARY:${esc(e.title)}`)
    if (e.location) L.push(`LOCATION:${esc(e.location)}`)
    if (e.notes) L.push(`DESCRIPTION:${esc(e.notes)}`)
    L.push('END:VEVENT')
  }
  L.push('END:VCALENDAR')
  return L.join('\r\n')
}

export function downloadFile(content: string, type: string, name: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const a = Object.assign(document.createElement('a'), { href: url, download: name })
  document.body.appendChild(a); a.click(); a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 2000)
}

/** Data leggibile in italiano, es. "mer 9 dic · 15:30–16:30". */
export function whenLabel(e: WEvent) {
  const { s, end } = span(e)
  const day = s.toLocaleDateString('it-IT', { weekday: 'short', day: 'numeric', month: 'short', year: s.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined })
  if (e.all_day) return `${day} · tutto il giorno`
  const t = (d: Date) => d.toLocaleTimeString('it-IT', { hour: '2-digit', minute: '2-digit' })
  return `${day} · ${t(s)}${e.ends_at ? `–${t(end)}` : ''}`
}
