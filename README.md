# Mubahisa (مباحثہ)

A skill-sharing marketplace where people teach and learn by exchanging **credits instead of money**.
Browse skills, book sessions, cancel with refunds, complete sessions as a mentor, rate what you learned,
and publish your own offers. It needs no login: switch between fourteen demo members (six original members and eight lecturers) from the navigation bar.

The visual language follows [meraia.it](https://meraia.it/en/): warm paper (`#f4efe6`), slate ink, an orange glow and Manrope type.
It opens with a counting intro curtain and a full-screen hero video that settles into a rounded frame as you scroll.
Sections are numbered (I / IV), the mentor leaderboard sits in a "night" section, and a pause-motion switch is included.

---

## 1. Setup

Requires Node.js 20 or newer.

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # 110 tests (Vitest + React Testing Library)
npm run build      # type-check + production build into dist/
npm run preview    # serve the production build locally
```

The entry page is `src/index.html`; `vite.config.ts` sets `src/` as Vite's root.

## 2. Tech stack

React 19, TypeScript, Vite, Tailwind CSS v4, shadcn/ui (Radix primitives), React Router, Lucide icons, Framer Motion,
Sonner toasts, and LocalStorage persistence. Tests use Vitest, React Testing Library and jsdom.

## 3. Project structure

```
src/
  index.html              entry page
  main.tsx, App.tsx       router, lazy-loaded pages, shell
  lib/
    types.ts              domain model + business constants
    engine.ts             ALL business rules (pure functions, explicit `now`)
    seed.ts               demo data, replayed through the engine
    storage.ts            LocalStorage load/save (+ theme/motion prefs)
    filters.ts            marketplace search / filter / sort
    format.ts             dates, CSV export
    media.ts              stock video + still URLs per category
  store/AppStore.tsx      React context: runs engine actions, persists, syncs tabs
  components/             layout, media (video), marketplace, sessions, mentor, shadcn ui/
  pages/                  Landing, Dashboard, Marketplace, Sessions, Wallet, Mentor Desk
  test/                   UI integration tests
```

## 4. Implemented features

**Required**

- **Landing page (`/`):** full-screen video hero with live community figures, the idea behind the name, a four-step how-it-works, the credit rules with an interactive refund calculator, the category reel, and a "step into the circle as…" picker that switches demo member and opens their dashboard.
- **Five app pages:** Dashboard (`/dashboard`), Marketplace, My Sessions, Credit Wallet and Mentor Desk, plus a 404 page.
- **Demo members:** a dropdown in the main nav switches between fourteen members (each starting with 10 credits). Every page follows the selected member, and switching never changes other members' data.
- **Marketplace:** 14 predefined offers covering all 12 categories, three levels, 30 and 60 minute sessions, and 1–5 credit costs. Each card shows the title, mentor, description, category, level, duration, cost, average rating, available slots and a Book button.
  - Search by skill title, by mentor name, or both.
  - Filter by category and by level.
  - Sort by cost (low/high) or rating (high/low).
  - Search, filters and sort all combine, live in the URL, and can be cleared together.
  - Quick category chips, a result count and an empty state.
  - Offers with no slots left show **Fully Booked** and can't be booked; your own offers are locked.
- **Booking:** pick a slot in the next 7 days, see your balance before and after, then confirm. A confirmation screen shows the booking ID. Every rule is re-checked against the latest saved data at the moment of confirming.
- **Credit Wallet:** current balance, total earned, spent and refunded, a "ledger verified" badge with the formula, and the full transaction history (ID, member, type, amount, date/time, booking ID, description, running balance). The history can be filtered by type.
- **Running notes:** while a session is in progress, a **Live now** panel at the top of My Sessions lets you jot short notes (up to 280 characters; Enter to add, Shift+Enter for a new line). Each note is stamped with how many minutes into the session it was written. Notes are private to whoever wrote them (learner or mentor), stay available after the session from the **Notes** button on its card, can be deleted, and can be downloaded as a `.txt` file. They open when the session starts and are not available on cancelled sessions.
- **My Sessions:** upcoming, completed, cancelled and all tabs, a role filter (learner/mentor), and list or **calendar** view. Each session shows its booking ID, skill, mentor, learner, date, start and end time, duration, cost, status and rating.
- **Cancellation:** a preview shows the exact refund before you confirm. You get a full refund 2 or more hours before the start, otherwise `floor(cost / 2)`. The slot reopens straight away.
- **Completion:** only the mentor can complete a session, only once it has started, and only once. The mentor is paid the full cost at that point.
- **Ratings:** 1–5 stars plus an optional comment. Only the learner can rate, only completed sessions can be rated, and only once. Offer and mentor averages update live.
- **Create offers:** title, description, category, level, duration, cost, tags, and date + start time slots added to a list. It uses the same engine validation as everything else, and new offers appear in the marketplace immediately.
- **Persistence:** everything is saved to LocalStorage and survives a refresh. Demo data is created only on the first visit. **Reset demo data** is in the member menu, the mobile menu and the footer, with a confirmation step.
- **Dashboard:** welcome message, balance, upcoming and completed sessions, credits earned and spent, offers created, mentor rating, recent transactions and recommended skills.
- **UI quality:** responsive with a mobile sheet menu. It has modals, confirmation dialogs, toasts, empty states, loading states (skeletons, spinners), hover and focus styles, and a skip link.

**Optional (all implemented)**

- Dark mode
- CSV export of the ledger
- Calendar view
- Mentor leaderboard
- Skill recommendations (one per category, based on interests, novelty and rating)
- Skill tags
- Member and community statistics
- Smooth animations, with a pause-motion switch that respects reduced-motion settings
- Booking confirmation modal
- Review modal
- Cross-tab sync: a booking made in one tab shows up in the others

## 5. Booking and credit logic

All rules live in `src/lib/engine.ts`. Its functions are pure: they take the state and an explicit `now`, and return a new state or an error code with a message. The UI, the seed data and the tests all call the same functions.

**The balance is never stored.** It is always derived from the ledger:

```
balance = startingBalance (10) + sum(transactions for that member)
```

So the wallet balance always equals the starting balance plus the ledger, by construction. Credits can only move through three transaction types:

| Event | Transaction | Member | Amount |
| --- | --- | --- | --- |
| Booking | `Booking` | learner | `−cost` |
| Cancellation | `Refund` (only if > 0) | learner | `+cost`, or `+floor(cost/2)` if less than 2 h before start |
| Completion | `Earning` | mentor | `+cost` |

The mentor receives nothing at booking time. Each booking can have at most one transaction of each type: the engine refuses a second refund or earning even if a booking's status were tampered with. `auditLedger()` checks every booking's transactions against its status, and the wallet's "Ledger verified" badge is driven by it.

**A booking is rejected** with a clear message when:

- the offer or slot does not exist
- it is the member's own offer
- the offer is fully booked
- the slot is already booked
- the slot is in the past or has already started
- the learner already has 3 active bookings
- it overlaps another session the member is learning or teaching (back-to-back sessions are allowed)
- the learner doesn't have enough credits

**Slot availability** is derived: a slot is taken while a non-cancelled booking holds it. Cancelling frees it, and completed sessions keep it.

**Status changes:** only `Booked → Completed` and `Booked → Cancelled` are possible. Cancelled sessions can't be completed or rated; completed sessions can't be cancelled.

**Offer validation rejects:**

- an empty or too-short title or description
- a missing or invalid category
- an invalid level or duration
- a cost outside 1–5 or not a whole number
- no slots
- a malformed or impossible date or time (e.g. 30 February)
- a past slot
- duplicate slots
- slots that overlap each other, the mentor's other slots, or sessions the mentor is attending

**Seed data is replayed through the engine.** The demo history (past bookings, completions, ratings, cancellations) is built by calling the real engine functions with simulated clocks, so every seeded credit is backed by a validated transaction.

## 6. Testing results

`npm test` runs **110 tests in 3 files, all passing**:

- **`src/lib/engine.test.ts` (77 tests)**
  - The seed is consistent at every hour of the day (24 runs) and covers all categories and every member's history.
  - Booking succeeds correctly. It is rejected for self-booking, insufficient credits, a taken slot, a past slot, a fully booked offer, unknown offers/slots/members, the 3-booking limit and overlapping sessions; back-to-back sessions are allowed.
  - Refund rounding (3→1, 5→2, 2→1, 1→0, 4→2), the exact 2-hour boundary, full refund with slot reopening, partial refund, and no transaction when the refund is 0.
  - Duplicate refund, cancellation by someone other than the learner, and cancelling a completed session are all refused.
  - Completion before and after the start, mentor earnings, duplicate completion and duplicate earnings.
  - Who can rate, what can be rated, star values and duplicate ratings.
  - 16 kinds of invalid offer, plus valid creation.
  - Running notes: they open only once the session starts, stay private to their author, are validated (empty, too long, cancelled session, stranger), can be deleted only by their author, never touch credits, and older saved data without notes still loads.
  - A **randomised fuzz test of 600 operations** checking the ledger invariants after every step.
- **`src/lib/filters.test.ts` (6 tests):** search scopes, combined filters, rating sorts with unrated offers last, URL round-tripping, and the CSV export ending at the current balance.
- **`src/test/app.test.tsx` (27 tests):** the full UI driven with Testing Library:
  - all routes render
  - the dashboard shows the selected member's data
  - the seed is not reset on reload
  - search, filters, sorting and clearing
  - Fully Booked and own offers are locked
  - booking through the dialog, with persistence checked
  - rejection messages for the 3-booking limit and insufficient credits
  - member switching leaves other members' data untouched
  - cancelling with a 50% refund
  - completing, then rating once
  - completing before the start is rejected
  - the landing page's refund calculator follows the 2-hour rule
  - choosing a member on the landing page switches to them and opens their dashboard
  - creating an offer, with validation errors shown
  - running notes: adding with Enter in the Live now panel, saving, deleting, privacy from the mentor, and opening notes on a completed session

Beyond the automated tests, a real-browser (headless Chrome) pass reloaded the page between steps: book → reload → cancel → reload → complete → switch member → rate → reload → reset. Balances matched the ledger at every step, and there were no console errors on any page. The pages were also checked at 1440 px and 390 px widths (no horizontal overflow) and in dark mode.

## 7. Demo walkthrough

The seeded members are set up so that every rule can be tested straight away.
"Now" means the moment the demo data was created; use **Reset demo data** to regenerate it relative to the current time.

| Member | Credits | What to try |
| --- | --- | --- |
| **Ayesha Khan** (default) | 1 | **Running notes:** her Figma class with Nitin Sir is live right now; open My Sessions and add notes in the Live now panel. Her completed Python class has notes too. **Partial refund:** cancel "Public Speaking" (starts in under 2 h) to get 50% of 2 = 1 back. **Insufficient credits:** try booking any 2+ credit offer. |
| **Bilal Ahmed** | 4 | **Book:** "Python Programming from Zero" (3) with Krishnapal Sir. |
| **Sara Malik** | 2 | Learner with a booked English class; check her Wallet and Calendar view. |
| **Omar Farooq** | 1 | **3-booking limit:** he already has 3 active bookings, so any new booking is rejected. Teaches Acoustic Guitar. |
| **Zainab Hussain** | 1 | Teaches Public Speaking; can't afford "ML Intuition" (5). |
| **Hamza Ali** | 2 | Teaches Deep Work; has a React class with Danis Sir in 3 days. |
| **Krishnapal Sir** | 17 | Lecturer: Python Programming from Zero, Data Analysis with Pandas, Machine Learning Intuition. |
| **Danis Sir** | 9 | Lecturer: React + TypeScript. **Completing too early:** Mark completed on Hamza's React session (days away) is rejected. |
| **Nitin Sir** | 13 | Lecturer: Figma Fundamentals, Logo Design. **Complete:** his Figma session with Ayesha started ~15 min ago, so Mark completed pays him 3; then switch to Ayesha and rate it (once only). He can keep his own private notes on it too. **Self-booking:** his own offers open their slots with "Book as…" buttons; confirming as himself is rejected. |
| **Zabi Sir** | 12 | Lecturer: SQL in 30 Minutes. |
| **Sapna Ma'am** | 13 | Lecturer: Instagram Content Strategy. |
| **Prakash Sir** | 15 | Lecturer: Pitch Deck Storytelling, which is **Fully Booked**: try it from any other member. |
| **Chandan Sir** | 11 | Lecturer: Smartphone Photography Composition. |
| **Anisha Ma'am** | 11 | Lecturer: Conversational English Practice. |

More things to check:

- **Full refund:** book any offer more than 2 h away, then cancel it from My Sessions.
- **Slot reopening:** after a cancellation, the marketplace slot count goes back up.
- **Completing too early:** as Danis Sir, try Mark completed on Hamza's React session, which is days away. It's rejected.
- **Offer validation:** in the Mentor Desk, submit an empty form, add a past slot, or add the same slot twice.
- **Persistence:** refresh at any point and everything stays.

## 8. Deployment

The repository is ready for either host: `vercel.json` and `netlify.toml` / `public/_redirects` include the
single-page-app fallback, so deep links like `/sessions` work after a refresh.

**Vercel**

```bash
npx vercel login
npx vercel --prod
```

Or import the Git repository at vercel.com. The framework is Vite, the build command is `npm run build`, and the output directory is `dist`.

**Netlify**

```bash
npx netlify-cli login
npx netlify-cli deploy --build --prod
```

Or drag the `dist/` folder onto app.netlify.com/drop after running `npm run build`.

## Credits

The videos and stills are from [Mixkit](https://mixkit.co) (free licence). Portraits come from randomuser.me. All demo members are fictional.
