import Link from 'next/link';
import { CreditCard, FileText, Stethoscope, User } from 'lucide-react';

export type ProfileTab = 'overview' | 'visits' | 'papers' | 'card';

/** Overview · Visits · Papers · Emergency card, under a person's profile. */
export function ProfileTabs({
  memberId,
  active,
  visits,
  papers,
}: {
  memberId: string;
  active: ProfileTab;
  visits: number;
  papers: number;
}) {
  const base = `/members/${memberId}`;
  const tabs = [
    { id: 'overview', label: 'Overview', href: base, icon: User },
    { id: 'visits', label: 'Visits', count: visits, href: `${base}?tab=visits`, icon: Stethoscope },
    { id: 'papers', label: 'Papers', count: papers, href: `${base}?tab=papers`, icon: FileText },
    { id: 'card', label: 'Emergency', more: ' card', href: `${base}/card`, icon: CreditCard },
  ] as const;

  return (
    <nav
      aria-label="Profile sections"
      className="mt-4 grid grid-cols-4 gap-1 rounded-2xl border border-stone-200/80 bg-white p-1 shadow-sm print:hidden sm:flex"
    >
      {tabs.map((tab) => {
        const on = tab.id === active;
        const Icon = tab.icon;
        return (
          <Link
            key={tab.id}
            href={tab.href}
            aria-current={on ? 'page' : undefined}
            // On phones the card tab shows "Emergency" only; its name stays complete.
            aria-label={'more' in tab ? `${tab.label}${tab.more}` : undefined}
            className={`flex min-h-14 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-xs font-semibold transition sm:min-h-10 sm:shrink-0 sm:flex-row sm:gap-1.5 sm:px-3 sm:text-sm ${
              on
                ? tab.id === 'card'
                  ? 'bg-red-600 text-white'
                  : 'bg-teal-600 text-white'
                : tab.id === 'card'
                  ? 'text-red-700 hover:bg-red-50'
                  : 'text-slate-600 hover:bg-stone-100'
            }`}
          >
            <Icon className="h-4 w-4" aria-hidden="true" />
            <span className="inline-flex items-center gap-1">
              {tab.label}
              {'more' in tab && <span className="hidden sm:inline">{tab.more}</span>}
              {'count' in tab && (
                <span
                  className={`rounded-full px-1.5 text-[11px] sm:text-xs ${on ? 'bg-white/20' : 'bg-stone-100 text-slate-500'}`}
                >
                  {tab.count}
                </span>
              )}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
