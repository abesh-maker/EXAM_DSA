import { useState } from 'react'
import { Check, ChevronDown, RotateCcw, Users } from 'lucide-react'
import { toast } from 'sonner'
import { MemberAvatar } from '@/components/common'
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { getBalance } from '@/lib/engine'
import { firstName } from '@/lib/format'
import { cn } from '@/lib/utils'
import { useStore } from '@/store/AppStore'

export function MemberSwitcher({ className }: { className?: string }) {
  const { state, me, switchMember } = useStore()
  const [resetOpen, setResetOpen] = useState(false)

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            className={cn('h-10 gap-2 rounded-full border border-border/70 bg-card/70 pr-2.5 pl-1 hover:bg-card', className)}
            aria-label={`Demo member: ${me.name}. Switch member`}
            data-testid="member-switcher"
          >
            <MemberAvatar member={me} className="size-8 ring-0" />
            <span className="hidden max-w-28 truncate text-sm font-semibold sm:inline">{firstName(me.name)}</span>
            <ChevronDown className="size-4 text-muted-foreground" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-72 rounded-xl p-1.5">
          <DropdownMenuLabel className="flex items-center gap-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
            <Users className="size-3.5" /> Demo members · no login needed
          </DropdownMenuLabel>
          {state.members.map((m) => {
            const active = m.id === me.id
            return (
              <DropdownMenuItem
                key={m.id}
                onSelect={() => {
                  if (!active) {
                    switchMember(m.id)
                    toast.success(`Now viewing as ${m.name}`)
                  }
                }}
                className={cn('gap-3 rounded-lg py-2', active && 'bg-accent/60')}
                aria-current={active ? 'true' : undefined}
              >
                <MemberAvatar member={m} className="size-9 ring-0" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-semibold">{m.name}</span>
                  <span className="block truncate text-xs text-muted-foreground">
                    {m.headline} · {getBalance(state, m.id)} credits
                  </span>
                </span>
                {active && <Check className="size-4 text-glow" />}
              </DropdownMenuItem>
            )
          })}
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => setResetOpen(true)} className="gap-2 rounded-lg text-sm">
            <RotateCcw className="size-4" /> Reset demo data…
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ResetDemoDialog open={resetOpen} onOpenChange={setResetOpen} />
    </>
  )
}

export function ResetDemoDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { resetDemo } = useStore()
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Reset the demo?</AlertDialogTitle>
          <AlertDialogDescription>
            This restores the original sample members, offers, bookings, reviews and wallets, with time slots over the
            next 7 days. Every change you made will be lost.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep my data</AlertDialogCancel>
          <AlertDialogAction
            className="bg-destructive text-white hover:bg-destructive/90"
            onClick={() => {
              resetDemo()
              toast.success('Demo data restored')
            }}
          >
            Reset demo
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
