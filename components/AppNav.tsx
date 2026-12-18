'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  FolderOpen,
  House,
  LogOut,
  Menu,
  MessageCircle,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  UserPlus,
  X,
} from 'lucide-react';
import type { AvatarPerson } from '@/lib/types';
import { Avatar } from './Avatar';
import { Logo } from './Logo';

export interface NavMember extends AvatarPerson {
  /** e.g. "Son · 7 yrs" */
  subtitle: string;
}

const LINKS = [
  { href: '/', label: 'Home', icon: House },
  { href: '/visits/new', label: 'New visit', icon: Plus },
  { href: '/smart', label: 'Smart notes', icon: Sparkles },
  { href: '/ask', label: 'Ask', icon: MessageCircle },
  { href: '/records/upload', label: 'Upload', icon: Upload },
  { href: '/records', label: 'Records', icon: FolderOpen },
] as const;

/** The five tabs on phones (Upload stays one tap away on Home and in the menu). */
const TABS = LINKS.filter((l) => l.href !== '/records/upload');

function isActive(pathname: string, href: string): boolean {
  if (href === '/') return pathname === '/';
  if (href === '/records') return pathname === '/records';
  return pathname.startsWith(href);
}

async function signOut() {
  try {
    await fetch('/api/auth/logout', { method: 'POST' });
  } finally {
    window.location.assign('/login');
  }
}

/** What the side panel holds: main links, the family with photos, sign out. */
function PanelContent({ members, pathname, isAdmin }: { members: NavMember[]; pathname: string; isAdmin: boolean }) {
  return (
    <div className="flex h-full flex-col">
      <nav className="space-y-1" aria-label="Main">
        {LINKS.map(({ href, label, icon: Icon }) => {
          const active = isActive(pathname, href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? 'page' : undefined}
              className={`flex min-h-11 items-center gap-3 rounded-2xl px-3 text-[15px] font-semibold transition ${
                active ? 'bg-teal-600 text-white shadow-sm shadow-teal-700/20' : 'text-slate-700 hover:bg-stone-100'
              }`}
            >
              <Icon className="h-5 w-5" aria-hidden="true" />
              {label}
            </Link>
          );
        })}
        {isAdmin && (
          <Link
            href="/admin"
            aria-current={pathname.startsWith('/admin') ? 'page' : undefined}
            className={`flex min-h-11 items-center gap-3 rounded-2xl px-3 text-[15px] font-semibold transition ${
              pathname.startsWith('/admin') ? 'bg-slate-800 text-white' : 'text-slate-700 hover:bg-stone-100'
            }`}
          >
            <ShieldCheck className="h-5 w-5" aria-hidden="true" />
            Admin
          </Link>
        )}
      </nav>

      <nav className="mt-8" aria-label="Family">
        <p className="px-3 text-xs font-bold uppercase tracking-wider text-slate-400">Family</p>
        <ul className="mt-2 space-y-1">
          {members.map((member) => {
            const active = pathname.startsWith(`/members/${member.id}`);
            return (
              <li key={member.id}>
                <Link
                  href={`/members/${member.id}`}
                  aria-current={active ? 'page' : undefined}
                  className={`flex items-center gap-3 rounded-2xl px-2.5 py-2 transition ${
                    active ? 'bg-teal-50 ring-1 ring-teal-200' : 'hover:bg-stone-100'
                  }`}
                >
                  <Avatar member={member} size="sm" />
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-800">{member.name}</span>
                    {member.subtitle && <span className="block truncate text-xs text-slate-500">{member.subtitle}</span>}
                  </span>
                </Link>
              </li>
            );
          })}
          <li>
            <Link
              href="/members/new"
              className="flex items-center gap-3 rounded-2xl px-2.5 py-2 text-sm font-semibold text-teal-700 hover:bg-teal-50"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-dashed border-teal-300">
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              </span>
              Add person
            </Link>
          </li>
        </ul>
      </nav>

      <button
        type="button"
        onClick={signOut}
        className="mt-auto flex min-h-11 items-center gap-3 rounded-2xl px-3 text-sm font-semibold text-slate-500 hover:bg-stone-100 hover:text-slate-800"
      >
        <LogOut className="h-5 w-5" aria-hidden="true" />
        Sign out
      </button>
    </div>
  );
}

/**
 * Computers: a fixed side panel. Phones: a top bar with a menu button that
 * slides the same panel in, plus bottom tabs for the main links.
 */
export function AppNav({ members, isAdmin }: { members: NavMember[]; isAdmin: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null);
  const closeButton = useRef<HTMLButtonElement>(null);

  // Close the menu after moving to another page.
  useEffect(() => setOpen(false), [pathname]);

  useEffect(() => {
    if (!open) return;
    closeButton.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    const button = menuButton.current;
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
      button?.focus();
    };
  }, [open]);

  return (
    <>
      {/* Side panel (computers and big tablets) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-72 flex-col border-r border-stone-200/80 bg-white/80 px-4 py-5 backdrop-blur print:hidden lg:flex">
        <Link href="/" aria-label="VisitBuddy home" className="mb-7 px-2">
          <Logo />
        </Link>
        <PanelContent members={members} pathname={pathname} isAdmin={isAdmin} />
      </aside>

      {/* Top bar (phones and small tablets) */}
      <header className="sticky top-0 z-30 border-b border-stone-200/70 bg-cream/90 backdrop-blur print:hidden lg:hidden">
        <div className="mx-auto flex h-14 max-w-4xl items-center gap-2 px-3">
          <button
            ref={menuButton}
            type="button"
            onClick={() => setOpen(true)}
            className="btn btn-ghost h-10 min-h-10 w-10 p-0"
            aria-label="Open menu"
            aria-expanded={open}
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>
          <Link href="/" aria-label="VisitBuddy home">
            <Logo />
          </Link>
          <Link href="/records" className="btn btn-ghost ml-auto h-10 min-h-10 w-10 p-0" aria-label="Search records">
            <Search className="h-5 w-5" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {open && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <div className="absolute inset-0 animate-fade bg-slate-900/40" aria-hidden="true" onClick={() => setOpen(false)} />
          <div className="relative flex h-full w-[82%] max-w-xs animate-drawer flex-col bg-cream px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4 shadow-2xl">
            <div className="mb-6 flex items-center justify-between px-1">
              <Logo />
              <button
                ref={closeButton}
                type="button"
                onClick={() => setOpen(false)}
                className="btn btn-ghost h-10 min-h-10 w-10 p-0"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto">
              <PanelContent members={members} pathname={pathname} isAdmin={isAdmin} />
            </div>
          </div>
        </div>
      )}

      {/* Bottom tabs (phones) */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur print:hidden lg:hidden"
        aria-label="Tabs"
      >
        <div className="mx-auto grid max-w-md grid-cols-5">
          {TABS.map(({ href, label, icon: Icon }) => {
            const active = isActive(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-16 flex-col items-center justify-center gap-1 text-xs font-semibold ${
                  active ? 'text-teal-700' : 'text-slate-500'
                }`}
              >
                <span
                  className={`flex h-8 w-12 items-center justify-center rounded-full transition ${
                    active ? 'bg-teal-100' : ''
                  }`}
                >
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </span>
                {label}
              </Link>
            );
          })}
        </div>
      </nav>
    </>
  );
}
