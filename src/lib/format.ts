import type { Transaction } from './types'

const dateFmt = new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short' })
const longDateFmt = new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
const timeFmt = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' })
const dateTimeFmt = new Intl.DateTimeFormat(undefined, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export const fmtDate = (iso: string | Date) => dateFmt.format(new Date(iso))
export const fmtLongDate = (iso: string | Date) => longDateFmt.format(new Date(iso))
export const fmtTime = (iso: string | Date) => timeFmt.format(new Date(iso))
export const fmtDateTime = (iso: string | Date) => dateTimeFmt.format(new Date(iso))

export const credits = (n: number) => `${n} ${Math.abs(n) === 1 ? 'credit' : 'credits'}`
export const signed = (n: number) => (n > 0 ? `+${n}` : `${n}`)

export function relativeTime(iso: string, now: Date): string {
  const diff = new Date(iso).getTime() - now.getTime()
  const abs = Math.abs(diff)
  const rtf = new Intl.RelativeTimeFormat(undefined, { numeric: 'auto' })
  const min = 60_000
  if (abs < 60 * min) return rtf.format(Math.round(diff / min), 'minute')
  if (abs < 24 * 60 * min) return rtf.format(Math.round(diff / (60 * min)), 'hour')
  return rtf.format(Math.round(diff / (24 * 60 * min)), 'day')
}

export const firstName = (name: string) => name.split(' ')[0]

export const initials = (name: string) =>
  name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()

export const toDateInput = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export function isSameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
}

const csvCell = (v: string | number) => {
  const s = String(v)
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s
}

/** Ledger CSV, oldest first, with a running balance column. */
export function ledgerToCsv(txs: Transaction[], startingBalance: number): string {
  const rows = [...txs].sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
  let running = startingBalance
  const lines = [
    ['Transaction ID', 'Member ID', 'Type', 'Amount', 'Running balance', 'Date and time (ISO)', 'Booking ID', 'Description'],
    ['OPENING', rows[0]?.memberId ?? '', 'Starting balance', startingBalance, startingBalance, '', '', 'Starting balance'],
  ]
  for (const t of rows) {
    running += t.amount
    lines.push([t.id, t.memberId, t.type, t.amount, running, t.createdAt, t.bookingId, t.description])
  }
  return lines.map((l) => l.map(csvCell).join(',')).join('\n')
}

export function downloadText(filename: string, text: string, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([text], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
