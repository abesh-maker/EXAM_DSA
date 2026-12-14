import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { AppRoutes } from '@/App'
import { auditLedger, getBalance, isFullyBooked } from '@/lib/engine'
import { buildSeedState } from '@/lib/seed'
import { loadState, STORAGE_KEY } from '@/lib/storage'
import type { AppState } from '@/lib/types'
import { AppStoreProvider } from '@/store/AppStore'

function renderApp(path = '/', initialState?: AppState) {
  return render(
    <AppStoreProvider initialState={initialState} latencyMs={0}>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </AppStoreProvider>,
  )
}

const offerCards = () => screen.getAllByTestId('offer-card')
const titles = () => offerCards().map((c) => c.getAttribute('aria-label'))

beforeEach(() => {
  sessionStorage.setItem('mubahisa:intro-seen', '1')
})

describe('app shell and routes', () => {
  it.each([
    ['/', /knowledge is the only currency/i],
    ['/dashboard', /teach what you know/i],
    ['/marketplace', /find your next/i],
    ['/sessions', /every hour you/i],
    ['/wallet', /time is the/i],
    ['/mentor', /shape what you/i],
    ['/nope', /this page wandered off/i],
  ])('renders %s', async (path, heading) => {
    renderApp(path, buildSeedState())
    expect(await screen.findByRole('heading', { level: 1, name: heading }, { timeout: 4000 })).toBeInTheDocument()
    expect(screen.getAllByText('Mubahisa').length).toBeGreaterThan(0)
    expect(screen.getAllByText('مباحثہ').length).toBeGreaterThan(0)
  })

  it('shows the selected member data on the dashboard', async () => {
    const s = buildSeedState()
    renderApp('/dashboard', s)
    expect(await screen.findByTestId('welcome-message')).toHaveTextContent('Ayesha')
    expect(screen.getByTestId('nav-balance')).toHaveTextContent(`${getBalance(s, 'm1')} cr`)
  })

  it('seeds once and does not reset on reload', async () => {
    const first = renderApp('/wallet')
    await screen.findByTestId('wallet-balance-card')
    const saved = localStorage.getItem(STORAGE_KEY)
    expect(saved).toBeTruthy()
    first.unmount()
    renderApp('/wallet')
    await screen.findByTestId('wallet-balance-card')
    expect(localStorage.getItem(STORAGE_KEY)).toBe(saved)
  })
})

describe('marketplace', () => {
  it('searches by title and by mentor, filters by category, and clears', async () => {
    const user = userEvent.setup()
    renderApp('/marketplace', buildSeedState())
    await screen.findAllByTestId('offer-card')
    expect(offerCards()).toHaveLength(14)

    const search = screen.getByRole('searchbox')
    await user.type(search, 'guitar')
    await waitFor(() => expect(titles()).toEqual(['Acoustic Guitar: Your First Five Chords']))

    await user.clear(search)
    await user.type(search, 'krishnapal')
    await waitFor(() => expect(offerCards()).toHaveLength(3))
    offerCards().forEach((c) => expect(within(c).getByTestId('offer-mentor')).toHaveTextContent('Krishnapal Sir'))

    await user.click(screen.getByRole('button', { name: /^Data Science$/ }))
    await waitFor(() => expect(offerCards()).toHaveLength(2))
    expect(screen.getByTestId('result-count')).toHaveTextContent('Showing 2 of 14')
    await user.clear(search)
    await user.type(search, 'zzz-no-match')
    expect(await screen.findByText(/no skills match your search/i)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /clear search and filters/i }))
    await waitFor(() => expect(offerCards()).toHaveLength(14))
  })

  it('sorts by credit cost and rating', async () => {
    const s = buildSeedState()
    const { unmount } = renderApp('/marketplace?sort=cost-asc', s)
    await screen.findAllByTestId('offer-card')
    const cost = (t: string | null) => s.offers.find((o) => o.title === t)!.cost
    const asc = titles().map(cost)
    expect(asc).toEqual([...asc].sort((a, b) => a - b))
    unmount()

    renderApp('/marketplace?sort=cost-desc', s)
    await screen.findAllByTestId('offer-card')
    const desc = titles().map(cost)
    expect(desc).toEqual([...desc].sort((a, b) => b - a))
  })

  it('combines category, level and sort from the URL', async () => {
    renderApp('/marketplace?category=Data+Science&level=Beginner&sort=rating-desc', buildSeedState())
    await screen.findAllByTestId('offer-card')
    expect(titles()).toEqual(['SQL in 30 Minutes: Query Your First Database'])
  })

  it('marks fully booked offers and blocks booking them and your own offers', async () => {
    const s = { ...buildSeedState(), currentMemberId: 'm9' } // Nitin Sir teaches Figma
    const full = s.offers.find((o) => isFullyBooked(s, o, new Date()))!
    renderApp('/marketplace', s)
    await screen.findAllByTestId('offer-card')
    const card = screen.getByRole('article', { name: full.title })
    expect(within(card).getAllByText('Fully Booked').length).toBeGreaterThan(0)
    expect(within(card).getByRole('button', { name: 'Fully Booked' })).toBeDisabled()
    const own = screen.getByRole('article', { name: 'Figma Fundamentals: Design Your First App Screen' })
    expect(within(own).getByRole('button', { name: /your own offer/i })).toBeEnabled()
  })

  it('opens the slots of your own offer, blocks booking, and lets you book as another member', async () => {
    const user = userEvent.setup()
    const s = { ...buildSeedState(), currentMemberId: 'm9' } // Nitin Sir teaches Figma
    renderApp('/marketplace', s)
    await screen.findAllByTestId('offer-card')
    const own = screen.getByRole('article', { name: 'Figma Fundamentals: Design Your First App Screen' })
    await user.click(within(own).getByRole('button', { name: /your own offer/i }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByTestId('own-offer-note')).toBeInTheDocument()
    const slot = within(dialog).getAllByRole('radio').find((r) => !r.hasAttribute('disabled'))!
    await user.click(slot)
    // The engine still refuses a self-booking.
    await user.click(within(dialog).getByRole('button', { name: /confirm/i }))
    expect(await within(dialog).findByTestId('booking-error')).toHaveTextContent(/your own skill offer/i)
    // Switch to Bilal from inside the dialog and book the same slot.
    await user.click(within(dialog).getByRole('button', { name: /book as bilal/i }))
    await waitFor(() => expect(within(dialog).queryByTestId('own-offer-note')).not.toBeInTheDocument())
    await user.click(within(dialog).getByRole('button', { name: /confirm/i }))
    expect(await screen.findByTestId('booking-success')).toBeInTheDocument()
    const saved = loadState()!
    expect(saved.currentMemberId).toBe('m2')
    expect(saved.bookings.some((b) => b.learnerId === 'm2' && b.mentorId === 'm9' && b.status === 'Booked')).toBe(true)
    expect(auditLedger(saved)).toEqual([])
  })
})

describe('booking through the UI', () => {
  it('books a slot, deducts credits, updates availability and persists', async () => {
    const user = userEvent.setup()
    const s = { ...buildSeedState(), currentMemberId: 'm2' } // Bilal has 4 credits
    const before = getBalance(s, 'm2')
    renderApp('/marketplace', s)
    await screen.findAllByTestId('offer-card')
    const card = screen.getByRole('article', { name: 'Python Programming from Zero' })
    const slotsBefore = within(card).getByTestId('offer-slots').textContent
    await user.click(within(card).getByRole('button', { name: /book a session/i }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getAllByRole('radio')[0])
    await user.click(within(dialog).getByRole('button', { name: /confirm/i }))
    const success = await screen.findByTestId('booking-success')
    const id = within(success).getByTestId('booking-id').textContent!
    expect(id).toMatch(/^BK-/)
    expect(screen.getByTestId('nav-balance')).toHaveTextContent(`${before - 3} cr`)
    expect(within(card).getByTestId('offer-slots').textContent).not.toBe(slotsBefore)

    const saved = loadState()!
    expect(saved.bookings.find((b) => b.id === id)).toMatchObject({ status: 'Booked', learnerId: 'm2', cost: 3 })
    expect(saved.transactions.filter((t) => t.bookingId === id)).toHaveLength(1)
    expect(getBalance(saved, 'm7')).toBe(getBalance(s, 'm7')) // mentor not paid at booking
    expect(auditLedger(saved)).toEqual([])
  })

  it('explains why a booking is rejected (3-booking limit)', async () => {
    const user = userEvent.setup()
    const s = { ...buildSeedState(), currentMemberId: 'm4' } // Omar already has 3 active bookings
    renderApp('/marketplace', s)
    await screen.findAllByTestId('offer-card')
    const card = screen.getByRole('article', { name: 'Python Programming from Zero' })
    await user.click(within(card).getByRole('button', { name: /book a session/i }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByTestId('booking-error')).toHaveTextContent(/3 active bookings/i)
    await user.click(within(dialog).getAllByRole('radio')[0])
    await user.click(within(dialog).getByRole('button', { name: /confirm/i }))
    expect(await within(dialog).findByTestId('booking-error')).toHaveTextContent(/3 active bookings/i)
    expect(loadState()!.bookings.filter((b) => b.learnerId === 'm4' && b.status === 'Booked')).toHaveLength(3)
  })

  it('rejects insufficient credits', async () => {
    const user = userEvent.setup()
    const s = buildSeedState() // Ayesha has 1 credit
    expect(getBalance(s, 'm1')).toBeLessThan(4)
    renderApp('/marketplace', s)
    await screen.findAllByTestId('offer-card')
    const card = screen.getByRole('article', { name: 'Data Analysis with Pandas' })
    await user.click(within(card).getByRole('button', { name: /book a session/i }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByTestId('booking-error')).toHaveTextContent(/not enough credits/i)
  })
})

describe('member switching', () => {
  it('switches the whole app to another member without touching their data', async () => {
    const user = userEvent.setup()
    const s = buildSeedState()
    renderApp('/dashboard', s)
    await screen.findByTestId('welcome-message')
    await user.click(screen.getByTestId('member-switcher'))
    await user.click(await screen.findByRole('menuitem', { name: /Sara Malik/ }))
    await waitFor(() => expect(screen.getByTestId('welcome-message')).toHaveTextContent('Sara'))
    expect(screen.getByTestId('nav-balance')).toHaveTextContent(`${getBalance(s, 'm3')} cr`)
    const saved = loadState()!
    expect(saved.currentMemberId).toBe('m3')
    expect(saved.transactions).toEqual(s.transactions)
    expect(saved.bookings).toEqual(s.bookings)
  })
})

describe('sessions: cancel, complete, rate', () => {
  it('cancels within 2 hours with a 50% refund and frees the slot', async () => {
    const user = userEvent.setup()
    const s = buildSeedState()
    const bk = s.bookings.find((b) => b.learnerId === 'm1' && b.status === 'Booked')!
    renderApp('/sessions', s)
    const card = await screen.findByRole('listitem', { name: `${bk.skillTitle}, Booked` })
    await user.click(within(card).getByRole('button', { name: /cancel/i }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByTestId('refund-preview')).toHaveTextContent(/50% back: 1 credit/i)
    await user.click(within(dialog).getByRole('button', { name: /cancel session/i }))
    await waitFor(() => expect(loadState()!.bookings.find((b) => b.id === bk.id)!.status).toBe('Cancelled'))
    const saved = loadState()!
    expect(getBalance(saved, 'm1')).toBe(getBalance(s, 'm1') + 1)
    expect(saved.transactions.filter((t) => t.bookingId === bk.id && t.type === 'Refund')).toHaveLength(1)
    expect(auditLedger(saved)).toEqual([])
  })

  it('lets the mentor complete a started session, then the learner rate it once', async () => {
    const user = userEvent.setup()
    const s = { ...buildSeedState(), currentMemberId: 'm9' } // Nitin Sir's Figma session started ~40 min ago
    const bk = s.bookings.find((b) => b.mentorId === 'm9' && b.status === 'Booked')!
    expect(new Date(bk.start).getTime()).toBeLessThan(Date.now())
    const { unmount } = renderApp('/sessions', s)
    const card = await screen.findByRole('listitem', { name: `${bk.skillTitle}, Booked` })
    await user.click(within(card).getByRole('button', { name: /mark completed/i }))
    await waitFor(() => expect(loadState()!.bookings.find((b) => b.id === bk.id)!.status).toBe('Completed'))
    expect(getBalance(loadState()!, 'm9')).toBe(getBalance(s, 'm9') + bk.cost)
    unmount()

    // Switch to the learner (Ayesha) and rate it — reload from storage like a refresh.
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...loadState()!, currentMemberId: bk.learnerId }))
    renderApp('/sessions?status=completed')
    await screen.findAllByRole('listitem', { name: `${bk.skillTitle}, Completed` })
    const done = screen
      .getAllByRole('listitem', { name: `${bk.skillTitle}, Completed` })
      .find((el) => within(el).queryByText(bk.id))!
    await user.click(within(done).getByRole('button', { name: /rate session/i }))
    const dialog = await screen.findByRole('dialog')
    await user.click(within(dialog).getByRole('radio', { name: '4 stars' }))
    await user.type(within(dialog).getByLabelText(/comment/i), 'Very clear!')
    await user.click(within(dialog).getByRole('button', { name: /submit rating/i }))
    await waitFor(() => expect(loadState()!.reviews.filter((r) => r.bookingId === bk.id)).toHaveLength(1))
    await waitFor(() => expect(within(done).queryByRole('button', { name: /rate session/i })).not.toBeInTheDocument())
    expect(within(done).getByTestId('session-rating')).toHaveTextContent('4/5')
  })

  it('rejects completing a session that has not started', async () => {
    const user = userEvent.setup()
    const s = { ...buildSeedState(), currentMemberId: 'm8' } // Danis Sir teaches Hamza's React session in 3 days
    const bk = s.bookings.find((b) => b.mentorId === 'm8' && b.offerId && b.skillTitle.startsWith('React') && b.status === 'Booked')!
    renderApp('/sessions', s)
    const card = await screen.findByRole('listitem', { name: `${bk.skillTitle}, Booked` })
    await user.click(within(card).getByRole('button', { name: /mark completed/i }))
    expect(await screen.findByText(/has not started yet/i)).toBeInTheDocument()
    expect(loadState()!.bookings.find((b) => b.id === bk.id)!.status).toBe('Booked')
  })
})

describe('mentor desk: create offer', () => {
  it('shows validation errors, then publishes a valid offer to the marketplace', async () => {
    const user = userEvent.setup()
    renderApp('/mentor', buildSeedState())
    await user.click(await screen.findByRole('button', { name: /publish offer/i }))
    expect((await screen.findAllByText('Title is required.')).length).toBeGreaterThan(0)
    expect(screen.getByText('Description is required.')).toBeInTheDocument()
    expect(screen.getByText('Please choose a category.')).toBeInTheDocument()
    expect(screen.getByText('Add at least one available time slot.')).toBeInTheDocument()

    // Past slot is rejected when adding.
    await user.type(screen.getByLabelText('Date'), '2020-01-01')
    await user.type(screen.getByLabelText('Start time'), '10:00')
    await user.click(screen.getByRole('button', { name: /add slot/i }))
    expect(await screen.findByText(/is in the past/i)).toBeInTheDocument()
    expect(loadState()!.offers).toHaveLength(14)

    const d = new Date(Date.now() + 3 * 24 * 3600_000)
    const date = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    await user.clear(screen.getByLabelText('Date'))
    await user.type(screen.getByLabelText('Date'), date)
    await user.clear(screen.getByLabelText('Start time'))
    await user.type(screen.getByLabelText('Start time'), '07:05')
    await user.click(screen.getByRole('button', { name: /add slot/i }))
    expect(await screen.findByRole('list', { name: /added time slots/i })).toBeInTheDocument()

    await user.type(screen.getByLabelText('Title'), 'Watercolour Basics')
    await user.type(screen.getByLabelText('Description'), 'Wet-on-wet washes and simple landscapes for total beginners.')
    // Category uses a Radix select; set it through the keyboard.
    screen.getByRole('combobox', { name: /category/i }).focus()
    await user.keyboard('{Enter}')
    await user.click(await screen.findByRole('option', { name: /Graphic Design/ }))
    await user.click(screen.getByRole('button', { name: /publish offer/i }))

    await waitFor(() => expect(loadState()!.offers).toHaveLength(15))
    const created = loadState()!.offers.find((o) => o.title === 'Watercolour Basics')!
    expect(created).toMatchObject({ mentorId: 'm1', category: 'Graphic Design', duration: 60, cost: 2 })
    expect(created.slots).toHaveLength(1)
  })
})

describe('landing page', () => {
  it('refund calculator follows the 2-hour rule', async () => {
    const user = userEvent.setup()
    renderApp('/', buildSeedState())
    const calc = await screen.findByTestId('refund-calculator')
    await user.click(within(calc).getByRole('button', { name: '5 cr' }))
    const slider = within(calc).getByRole('slider')
    // 3h before → full refund
    expect(within(calc).getByTestId('refund-amount')).toHaveTextContent(/^5/)
    // 1h before → floor(5 / 2) = 2
    fireEvent.change(slider, { target: { value: '1' } })
    expect(within(calc).getByTestId('refund-amount')).toHaveTextContent(/^2/)
    expect(calc).toHaveTextContent(/half refund/i)
    // exactly 2h before → full refund
    fireEvent.change(slider, { target: { value: '2' } })
    expect(within(calc).getByTestId('refund-amount')).toHaveTextContent(/^5/)
  })

  it('choosing a member switches to them and opens their dashboard', async () => {
    const user = userEvent.setup()
    renderApp('/', buildSeedState())
    await user.click(await screen.findByRole('button', { name: 'Continue as Omar Farooq' }))
    expect(await screen.findByTestId('welcome-message', {}, { timeout: 4000 })).toHaveTextContent('Omar')
    expect(loadState()!.currentMemberId).toBe('m4')
  })
})

describe('running notes', () => {
  it('shows the live session and saves notes added with Enter, then deletes one', async () => {
    const user = userEvent.setup()
    const s = buildSeedState() // Ayesha's Figma session with Nitin Sir is live
    renderApp('/sessions', s)
    const live = await screen.findByTestId('live-now')
    const panel = within(live).getByTestId('session-notes')
    const before = within(panel).getAllByRole('listitem').length
    const box = within(panel).getByRole('textbox', { name: /new note/i })
    await user.type(box, 'Constraints keep elements pinned when frames resize.{Enter}')
    await waitFor(() => expect(within(panel).getAllByRole('listitem')).toHaveLength(before + 1))
    expect(box).toHaveValue('')
    const saved = loadState()!
    const bk = saved.bookings.find((b) => b.skillTitle.startsWith('Figma') && b.learnerId === 'm1' && b.status === 'Booked')!
    expect(saved.notes!.filter((n) => n.bookingId === bk.id && n.memberId === 'm1').map((n) => n.text)).toContain(
      'Constraints keep elements pinned when frames resize.',
    )
    expect(saved.transactions).toEqual(s.transactions)

    await user.click(within(panel).getByRole('button', { name: /delete note: constraints/i }))
    await waitFor(() => expect(within(panel).getAllByRole('listitem')).toHaveLength(before))
  })

  it('keeps notes private: the mentor does not see the learner\'s notes', async () => {
    const s = { ...buildSeedState(), currentMemberId: 'm9' } // Nitin Sir teaches the live Figma session
    renderApp('/sessions', s)
    const live = await screen.findByTestId('live-now')
    expect(within(live).queryByTestId('note-list')).not.toBeInTheDocument()
    expect(within(live).getByText(/no notes yet/i)).toBeInTheDocument()
  })

  it('opens notes from a completed session card', async () => {
    const user = userEvent.setup()
    renderApp('/sessions?status=completed', buildSeedState())
    const card = await screen.findByRole('listitem', { name: 'Python Programming from Zero, Completed' })
    await user.click(within(card).getByRole('button', { name: /notes/i }))
    expect(await within(card).findByText(/homework: automate my weekly report/i)).toBeInTheDocument()
  })
})
