import { useState, type FormEvent, type KeyboardEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Download, Lock, NotebookPen, Plus, X } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { findMember, isLive, noteBlocker, notesFor } from '@/lib/engine'
import { downloadText, fmtDate, fmtTime } from '@/lib/format'
import { NOTE_MAX_LENGTH, type Booking } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/AppStore'

const minutesIn = (start: string, at: string) => Math.max(0, Math.floor((new Date(at).getTime() - new Date(start).getTime()) / 60_000))

/** Running notes for one session: short, timestamped, private to the person writing them. */
export function SessionNotes({ booking, className }: { booking: Booking; className?: string }) {
  const { state, me, now, addNote, deleteNote } = useStore()
  const [text, setText] = useState('')
  const [error, setError] = useState<string | null>(null)
  const notes = notesFor(state, booking.id, me.id)
  const live = isLive(booking, now)
  const blocker = noteBlocker(state, booking, me.id, now)
  const inputId = `note-${booking.id}`
  const left = NOTE_MAX_LENGTH - text.length

  async function submit(e?: FormEvent) {
    e?.preventDefault()
    const res = await addNote(booking.id, text)
    if (res.ok) {
      setText('')
      setError(null)
    } else setError(res.error)
  }

  function onKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter adds the note; Shift+Enter makes a new line.
    if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault()
      void submit()
    }
  }

  async function remove(id: string) {
    const res = await deleteNote(id)
    if (!res.ok) toast.error('Could not delete the note', { description: res.error })
  }

  function exportNotes() {
    const mentor = findMember(state, booking.mentorId)
    const lines = [
      `${booking.skillTitle}`,
      `${fmtDate(booking.start)}, ${fmtTime(booking.start)}–${fmtTime(booking.end)} · Mentor: ${mentor?.name ?? ''}`,
      '',
      ...notes.map((n) => `[${fmtTime(n.createdAt)} · ${minutesIn(booking.start, n.createdAt)} min in] ${n.text}`),
      '',
      'Written in Mubahisa (مباحثہ)',
    ]
    downloadText(`notes-${booking.id}.txt`, lines.join('\n'), 'text/plain;charset=utf-8')
  }

  return (
    <section
      className={cn('rounded-2xl border bg-background/60 p-4', className)}
      aria-label={`Running notes for ${booking.skillTitle}`}
      data-testid="session-notes"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="flex items-center gap-2 text-sm font-bold">
          <NotebookPen className="size-4 text-sanguigna dark:text-glow-soft" />
          Running notes
          <span className="rounded-full bg-muted px-1.5 text-[11px] font-bold tabular-nums">{notes.length}</span>
          {live && (
            <span className="inline-flex items-center gap-1 rounded-full bg-rosso/10 px-2 py-0.5 text-[11px] font-bold text-rosso">
              <span className="size-1.5 animate-pulse rounded-full bg-rosso" aria-hidden="true" /> Live
            </span>
          )}
        </h4>
        <div className="flex items-center gap-2">
          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
            <Lock className="size-3" /> Only you can see these
          </span>
          {notes.length > 0 && (
            <Button type="button" variant="ghost" size="sm" className="h-7 gap-1 rounded-lg px-2 text-xs" onClick={exportNotes}>
              <Download className="size-3.5" /> .txt
            </Button>
          )}
        </div>
      </div>

      {notes.length > 0 ? (
        <ol className="mt-3 max-h-56 space-y-1.5 overflow-y-auto pr-1" data-testid="note-list">
          <AnimatePresence initial={false}>
            {notes.map((n) => (
              <motion.li
                key={n.id}
                layout="position"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0 }}
                className="group flex items-start gap-3 rounded-xl bg-card px-3 py-2 text-sm"
              >
                <span className="mt-0.5 min-w-9 shrink-0 rounded-md bg-accent px-1.5 py-0.5 text-center font-mono text-[11px] font-semibold text-accent-foreground tabular-nums">
                  {minutesIn(booking.start, n.createdAt)}′
                </span>
                <p className="min-w-0 flex-1 break-words whitespace-pre-line">{n.text}</p>
                <span className="shrink-0 text-[11px] text-muted-foreground tabular-nums">{fmtTime(n.createdAt)}</span>
                <button
                  type="button"
                  onClick={() => remove(n.id)}
                  className="shrink-0 rounded-md p-0.5 text-muted-foreground opacity-60 transition hover:bg-muted hover:text-foreground group-hover:opacity-100 focus-visible:opacity-100"
                  aria-label={`Delete note: ${n.text}`}
                >
                  <X className="size-3.5" />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ol>
      ) : (
        !blocker && <p className="mt-3 text-sm text-muted-foreground">No notes yet. Jot down the key ideas as you learn them.</p>
      )}

      {blocker ? (
        blocker.code !== 'ALREADY_CANCELLED' && (
          <p className="mt-3 text-sm text-muted-foreground" data-testid="notes-locked">
            {blocker.code === 'NOT_STARTED' ? `Notes open when the session starts at ${fmtTime(booking.start)}.` : blocker.error}
          </p>
        )
      ) : (
        <form onSubmit={submit} className="mt-3">
          <label htmlFor={inputId} className="sr-only">
            New note
          </label>
          <div className="flex items-end gap-2">
            <Textarea
              id={inputId}
              value={text}
              onChange={(e) => {
                setText(e.target.value.slice(0, NOTE_MAX_LENGTH))
                if (error) setError(null)
              }}
              onKeyDown={onKeyDown}
              rows={1}
              maxLength={NOTE_MAX_LENGTH}
              placeholder={live ? 'What did you just learn?' : 'Add something you remember from this session'}
              className="max-h-32 min-h-10 resize-none rounded-xl bg-card"
              aria-invalid={!!error}
              aria-describedby={`${inputId}-hint`}
            />
            <Button type="submit" size="icon" className="size-10 shrink-0 rounded-xl" disabled={!text.trim()} aria-label="Add note">
              <Plus className="size-4" />
            </Button>
          </div>
          <p id={`${inputId}-hint`} className={cn('mt-1 flex justify-between text-[11px]', error ? 'text-destructive' : 'text-muted-foreground')}>
            <span role={error ? 'alert' : undefined}>{error ?? 'Enter to add · Shift+Enter for a new line'}</span>
            <span className={cn('tabular-nums', left < 30 && 'text-warning')}>{left}</span>
          </p>
        </form>
      )}
    </section>
  )
}
