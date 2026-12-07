import { ReactNode } from 'react'
import { Avatar, Icon, Logo } from './ui'

const FEATURES = [
  { icon: 'bolt' as const, title: 'Live, conflict-free', text: 'CRDT sync merges every keystroke. No locks, no "someone else is editing".' },
  { icon: 'cloud' as const, title: 'Works offline', text: 'Keep writing on a plane. Changes sync the moment you reconnect.' },
  { icon: 'lock' as const, title: 'Granular sharing', text: 'Invite people as editors or read-only viewers.' },
]

function LivePreview() {
  return (
    <div className="relative rounded-2xl border border-white/10 bg-white/[.06] p-5 backdrop-blur">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-brand-100/80">
          <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-400" /> 3 people editing
        </div>
        <div className="flex -space-x-2">
          <Avatar name="Alice" color="#f472b6" size="sm" />
          <Avatar name="Bob" color="#38bdf8" size="sm" />
          <Avatar name="You" color="#facc15" size="sm" />
        </div>
      </div>
      <p className="font-serif text-xl font-semibold text-white">Q3 launch plan</p>
      <p className="mt-2 text-sm leading-relaxed text-brand-100/80">
        We ship the beta to design partners
        <span className="relative mx-0.5 inline-block h-4 w-0.5 translate-y-0.5 bg-pink-400">
          <span className="absolute -top-4 left-0 whitespace-nowrap rounded rounded-bl-none bg-pink-400 px-1 text-[9px] font-semibold text-slate-900">Alice</span>
        </span>
        {' '}on the 14th, then open the waitlist the
        <span className="relative mx-0.5 inline-block h-4 w-0.5 translate-y-0.5 animate-pulse bg-sky-400">
          <span className="absolute -top-4 left-0 whitespace-nowrap rounded rounded-bl-none bg-sky-400 px-1 text-[9px] font-semibold text-slate-900">Bob</span>
        </span>
      </p>
      <div className="mt-3 space-y-2">
        <div className="h-2 w-11/12 rounded bg-white/10" />
        <div className="h-2 w-3/4 rounded bg-white/10" />
      </div>
    </div>
  )
}

export default function AuthLayout({ title, subtitle, children, footer }: {
  title: string; subtitle: string; children: ReactNode; footer: ReactNode
}) {
  return (
    <div className="grid min-h-[100dvh] lg:grid-cols-[1fr_1.05fr]">
      {/* Form side */}
      <main className="flex flex-col px-5 py-6 sm:px-10">
        <Logo />
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-10 animate-fade-in">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-3xl">{title}</h1>
          <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-8 text-center text-sm text-slate-500 dark:text-slate-400">{footer}</p>
        </div>
        <p className="text-center text-xs text-slate-400">Real-time editing powered by Yjs + Django Channels</p>
      </main>

      {/* Brand side */}
      <aside className="relative hidden overflow-hidden bg-brand-700 lg:flex lg:flex-col lg:justify-center lg:px-14 xl:px-20">
        <div className="pointer-events-none absolute -right-24 -top-24 h-96 w-96 rounded-full bg-brand-500/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-32 left-10 h-96 w-96 rounded-full bg-fuchsia-500/20 blur-3xl" />
        <div className="relative max-w-lg">
          <h2 className="font-serif text-4xl font-semibold leading-tight text-white xl:text-5xl">Write together,<br />in real time.</h2>
          <p className="mt-4 text-brand-100/80">One document, many cursors. Converge keeps everyone on the same page, literally.</p>
          <div className="mt-10"><LivePreview /></div>
          <ul className="mt-10 space-y-5">
            {FEATURES.map((f) => (
              <li key={f.title} className="flex gap-4">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10 text-white"><Icon name={f.icon} /></span>
                <div>
                  <p className="font-semibold text-white">{f.title}</p>
                  <p className="text-sm text-brand-100/75">{f.text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </aside>
    </div>
  )
}
