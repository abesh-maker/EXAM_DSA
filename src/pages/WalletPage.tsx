import { useMemo, useState } from 'react'
import { ArrowDownLeft, ArrowUpRight, Download, HandCoins, Inbox, RotateCcw, ShieldCheck, ShieldAlert } from 'lucide-react'
import { toast } from 'sonner'
import { AnimatedNumber, EmptyState } from '@/components/common'
import { PageBanner } from '@/components/layout/PageBanner'
import { Button } from '@/components/ui/button'
import { auditLedger, getWallet } from '@/lib/engine'
import { downloadText, fmtDateTime, ledgerToCsv, signed } from '@/lib/format'
import { PAGE_CLIPS } from '@/lib/media'
import type { TransactionType } from '@/lib/types'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/AppStore'

const TYPE_STYLE: Record<TransactionType, { cls: string; icon: typeof ArrowUpRight }> = {
  Booking: { cls: 'bg-danger-soft text-destructive', icon: ArrowUpRight },
  Refund: { cls: 'bg-info-soft text-info', icon: RotateCcw },
  Earning: { cls: 'bg-success-soft text-success', icon: ArrowDownLeft },
}

const FILTERS = ['All', 'Booking', 'Refund', 'Earning'] as const

export default function WalletPage() {
  const { state, me } = useStore()
  const wallet = getWallet(state, me.id)
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>('All')
  // Balance must equal start + ledger, and the whole ledger must pass its audit.
  const verified = useMemo(() => wallet.verified && auditLedger(state).length === 0, [state, wallet.verified])

  // Running balance per transaction (computed oldest → newest).
  const running = useMemo(() => {
    const map = new Map<string, number>()
    let bal = wallet.startingBalance
    for (const t of [...wallet.transactions].reverse()) {
      bal += t.amount
      map.set(t.id, bal)
    }
    return map
  }, [wallet])

  const rows = filter === 'All' ? wallet.transactions : wallet.transactions.filter((t) => t.type === filter)

  function exportCsv() {
    const name = me.name.toLowerCase().replace(/\s+/g, '-')
    downloadText(`mubahisa-ledger-${name}.csv`, ledgerToCsv(wallet.transactions, wallet.startingBalance))
    toast.success('Ledger exported', { description: `${wallet.transactions.length} transactions saved as CSV.` })
  }

  return (
    <>
      <PageBanner
        clip={PAGE_CLIPS.wallet}
        eyebrow="Credit Wallet"
        title={
          <>
            Time is the <span className="glow-text">currency</span>
          </>
        }
      >
        Every credit you hold is backed by a line in your ledger.
      </PageBanner>

      <section className="mx-auto mt-8 max-w-7xl px-3 sm:px-5">
        <div className="grid gap-4 lg:grid-cols-[1.25fr_2fr]">
          <div className="relative overflow-hidden rounded-3xl bg-ink p-6 text-[#f4efe6] sm:p-8" data-testid="wallet-balance-card">
            <div className="absolute -top-20 -right-16 size-64 rounded-full bg-glow/30 blur-3xl" aria-hidden="true" />
            <div className="absolute -bottom-24 -left-10 size-56 rounded-full bg-sanguigna/30 blur-3xl" aria-hidden="true" />
            <p className="eyebrow relative text-glow-soft">Current balance · {me.name}</p>
            <p className="relative mt-4 text-7xl font-extrabold tracking-tighter" data-testid="wallet-balance">
              <AnimatedNumber value={wallet.balance} />
              <span className="ml-2 text-2xl font-bold text-white/60">credits</span>
            </p>
            <div
              className={cn(
                'relative mt-6 inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold',
                verified ? 'bg-success/20 text-[#9be3b9]' : 'bg-destructive/25 text-[#ffb3bd]',
              )}
            >
              {verified ? <ShieldCheck className="size-4" /> : <ShieldAlert className="size-4" />}
              {verified ? 'Ledger verified' : 'Ledger mismatch'}
            </div>
            <p className="relative mt-3 font-mono text-xs text-white/60" data-testid="wallet-formula">
              {wallet.startingBalance} start + {wallet.earned} earned − {wallet.spent} spent + {wallet.refunded} refunded ={' '}
              {wallet.balance}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { label: 'Total credits earned', value: wallet.earned, icon: ArrowDownLeft, tone: 'text-success bg-success-soft', hint: 'From completed sessions you taught' },
              { label: 'Total credits spent', value: wallet.spent, icon: ArrowUpRight, tone: 'text-destructive bg-danger-soft', hint: 'Paid when booking sessions' },
              { label: 'Total refunded', value: wallet.refunded, icon: RotateCcw, tone: 'text-info bg-info-soft', hint: 'Returned on cancellations' },
            ].map((s) => (
              <div key={s.label} className="flex flex-col rounded-3xl border bg-card p-5">
                <span className={cn('grid size-10 place-items-center rounded-xl', s.tone)}>
                  <s.icon className="size-5" />
                </span>
                <p className="mt-4 text-4xl font-extrabold tracking-tight">
                  <AnimatedNumber value={s.value} />
                </p>
                <p className="mt-1 text-sm font-semibold">{s.label}</p>
                <p className="text-xs text-muted-foreground">{s.hint}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Transaction history</h2>
            <p className="text-sm text-muted-foreground">
              {wallet.transactions.length} transactions · newest first · starting balance {wallet.startingBalance}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-xl border bg-card p-1" role="group" aria-label="Transaction type">
              {FILTERS.map((f) => (
                <button
                  key={f}
                  type="button"
                  aria-pressed={filter === f}
                  onClick={() => setFilter(f)}
                  className={cn(
                    'rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors',
                    filter === f ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground',
                  )}
                >
                  {f}
                </button>
              ))}
            </div>
            <Button variant="outline" className="gap-2 rounded-xl" onClick={exportCsv} disabled={wallet.transactions.length === 0}>
              <Download className="size-4" /> Export CSV
            </Button>
          </div>
        </div>

        <div className="mt-4">
          {rows.length === 0 ? (
            <EmptyState icon={filter === 'All' ? HandCoins : Inbox} title="No transactions yet">
              {filter === 'All'
                ? 'Book a session or teach one to see credits move here.'
                : `You have no ${filter.toLowerCase()} transactions.`}
            </EmptyState>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-hidden rounded-2xl border bg-card md:block">
                <table className="w-full text-sm" data-testid="ledger-table">
                  <thead className="bg-muted/60 text-left text-xs tracking-wide text-muted-foreground uppercase">
                    <tr>
                      <th className="px-4 py-3 font-semibold">Transaction</th>
                      <th className="px-4 py-3 font-semibold">Type</th>
                      <th className="px-4 py-3 font-semibold">Description</th>
                      <th className="px-4 py-3 font-semibold">Booking</th>
                      <th className="px-4 py-3 font-semibold">Date & time</th>
                      <th className="px-4 py-3 text-right font-semibold">Amount</th>
                      <th className="px-4 py-3 text-right font-semibold">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {rows.map((t) => {
                      const S = TYPE_STYLE[t.type]
                      return (
                        <tr key={t.id} className="transition-colors hover:bg-muted/30">
                          <td className="px-4 py-3">
                            <span className="font-mono text-xs font-semibold">{t.id}</span>
                            <span className="block text-[11px] text-muted-foreground">Member {t.memberId}</span>
                          </td>
                          <td className="px-4 py-3">
                            <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold', S.cls)}>
                              <S.icon className="size-3" /> {t.type}
                            </span>
                          </td>
                          <td className="max-w-xs px-4 py-3">
                            <span className="line-clamp-2">{t.description}</span>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs">{t.bookingId}</td>
                          <td className="px-4 py-3 whitespace-nowrap text-muted-foreground">{fmtDateTime(t.createdAt)}</td>
                          <td
                            className={cn(
                              'px-4 py-3 text-right font-bold tabular-nums',
                              t.amount < 0 ? 'text-destructive' : 'text-success',
                            )}
                          >
                            {signed(t.amount)}
                          </td>
                          <td className="px-4 py-3 text-right font-semibold tabular-nums text-muted-foreground">{running.get(t.id)}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              {/* Mobile cards */}
              <ul className="space-y-2 md:hidden">
                {rows.map((t) => {
                  const S = TYPE_STYLE[t.type]
                  return (
                    <li key={t.id} className="rounded-2xl border bg-card p-4">
                      <div className="flex items-start justify-between gap-3">
                        <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold', S.cls)}>
                          <S.icon className="size-3" /> {t.type}
                        </span>
                        <span className={cn('text-lg font-extrabold tabular-nums', t.amount < 0 ? 'text-destructive' : 'text-success')}>
                          {signed(t.amount)}
                        </span>
                      </div>
                      <p className="mt-2 text-sm font-medium">{t.description}</p>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {fmtDateTime(t.createdAt)} · balance {running.get(t.id)}
                      </p>
                      <p className="mt-1 font-mono text-[11px] text-muted-foreground">
                        {t.id} · {t.bookingId} · {t.memberId}
                      </p>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </div>
      </section>
    </>
  )
}
