import type { Metadata } from 'next';
import Link from 'next/link';
import { Caveat, Schibsted_Grotesk } from 'next/font/google';
import { ArrowDown, ArrowRight, Check, CreditCard, FileDown, Mic, Search, Smartphone, UserRound } from 'lucide-react';
import { HandoffScene } from '@/components/landing/HandoffScene';
import { Logo } from '@/components/Logo';

/*
  VOICE   everyday, warm and plain; written for a parent, not a buyer
  IDEA    the note on the fridge: Mum's list goes to the clinic and the answers come back home
  PICTURE the hand-off scene: paper note, Dad's phone ticking it off, Mum's phone with the notes
  COLOUR  note-yellow #FFD95A dominant, ink #16181B, product teal #0F766E supporting, magnet red #F43F5E accent
  TYPE    Schibsted Grotesk 800 for headings, Inter for text, Caveat for handwriting
  LAYOUT  title across the top (headline left, words and buttons right), the scene full width beneath
*/

const display = Schibsted_Grotesk({ subsets: ['latin'], weight: ['700', '800'], variable: '--font-schibsted', display: 'swap' });
const hand = Caveat({ subsets: ['latin'], weight: ['600'], variable: '--font-caveat', display: 'swap' });

export const metadata: Metadata = {
  title: 'VisitBuddy, for family doctor visits',
  description:
    'Mum’s list goes to the doctor and the answers come back home. A shared checklist, notes, recordings and papers for every family doctor visit.',
};

const YELLOW = 'bg-[#FFD95A]';
const H2 = 'font-display text-[clamp(30px,3.6vw,46px)] font-extrabold leading-[1.05] tracking-[-0.02em]';
const WRAP = 'mx-auto w-full max-w-[1240px] px-5 sm:px-8';

const COMPARE = [
  ['The night before', 'Questions on a note on the fridge', 'Questions on both phones, added by anyone'],
  ['In the room', 'Trying to remember every dose', 'Answers typed under each question, or recorded with the doctor’s OK'],
  ['The papers', 'Prescription in the car, lab results in a chat', 'Photographed into the visit, several pages as one PDF'],
  ['That evening', 'Telling the whole story again', 'Already on the other phone'],
  ['Months later', 'Which antibiotic was it?', 'Search “antibiotic” and the visit comes up'],
  ['An emergency', 'Allergies known by one parent', 'A card with a QR code in the school bag'],
];

const EXTRAS = [
  {
    icon: CreditCard,
    title: 'Emergency card',
    text: 'Blood group, allergies and who to call, with a QR code. Scanning it shows that card and nothing else.',
  },
  {
    icon: FileDown,
    title: 'Visit PDF',
    text: 'The checklist, answers, notes and medicines on paper, for a new doctor or the school nurse.',
  },
  {
    icon: UserRound,
    title: 'A photo and a colour for each person',
    text: 'You see at a glance whose visit it is, even with three kids and a grandparent.',
  },
  {
    icon: Smartphone,
    title: 'Works on any phone',
    text: 'Open it in the browser and add it to the home screen. Nothing to install.',
  },
];

const PRIVACY = [
  'Every family has its own access code and its own private space. Nobody can see another family’s records.',
  'Papers and recordings are stored privately and open through links that expire after 15 minutes.',
  'A shared visit or emergency card shows only that visit or card, and you can cancel it at any time.',
  'No ads. The AI helper only sees the text you paste or the question you ask, never your papers on its own.',
];

function Tick({ done = false }: { done?: boolean }) {
  return (
    <span
      className={`mt-[2px] flex h-5 w-5 shrink-0 items-center justify-center rounded-md border-2 ${
        done ? 'border-teal-600 bg-teal-600 text-white' : 'border-slate-300 bg-white'
      }`}
    >
      {done && <Check className="h-3.5 w-3.5" strokeWidth={3.5} />}
    </span>
  );
}

/** Step 1: the list being written at home. */
function WriteList() {
  const groups = [
    ['Ask the doctor', ['Can he go to school?', 'How long for the syrup?']],
    ['Tell the doctor', ['Fever since Monday, 38.5']],
    ['Bring along', ['Insurance card']],
  ] as const;
  return (
    <div className="rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6">
      <p className="font-bold">Ali with Dr. Sara Ahmed</p>
      <p className="text-sm text-slate-500">Thursday 10:00, City Kids Clinic</p>
      {groups.map(([label, items]) => (
        <div key={label} className="mt-4">
          <p className="text-sm font-bold text-slate-500">{label}</p>
          <ul className="mt-1 space-y-2">
            {items.map((t) => (
              <li key={t} className="flex items-start gap-2.5">
                <Tick />
                {t}
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div className="mt-4 flex gap-2">
        <span className="flex min-h-11 flex-1 items-center rounded-2xl border border-teal-600 px-3 ring-4 ring-teal-600/15">
          Last blood test<span className="ml-px h-5 w-px bg-slate-900" />
        </span>
        <span className="flex items-center rounded-2xl bg-teal-600 px-4 font-semibold text-white">Add</span>
      </div>
    </div>
  );
}

/** Step 2: ticking off, answering, recording and scanning in the room. */
function InTheRoom() {
  return (
    <div className="space-y-3">
      <div className="rounded-3xl bg-white p-5 ring-1 ring-stone-200 sm:p-6">
        <p className="flex items-start gap-2.5 font-medium">
          <Tick done />
          How long for the syrup?
        </p>
        <p className="ml-[30px] mt-2 rounded-2xl border border-stone-200 px-3 py-2">5 ml every 6 hours, for 3 days.</p>
        <p className="mt-4 flex items-start gap-2.5 font-medium">
          <Tick done />
          Can he go to school?
        </p>
        <p className="ml-[30px] mt-2 rounded-2xl border border-stone-200 px-3 py-2">Yes, from Saturday.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="flex items-center gap-3 rounded-3xl bg-white p-4 ring-1 ring-stone-200">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-50 text-red-600">
            <Mic className="h-5 w-5" aria-hidden="true" />
          </span>
          <span>
            <span className="block font-bold">Recording 04:12</span>
            <span className="block text-sm text-slate-500">The doctor agreed to be recorded</span>
          </span>
        </div>
        <div className="flex items-center gap-3 rounded-3xl bg-white p-4 ring-1 ring-stone-200">
          <span className="flex shrink-0 -space-x-3">
            {[0, 1].map((i) => (
              <span key={i} className="h-11 w-9 rounded-md border border-stone-300 bg-[repeating-linear-gradient(to_bottom,#fff_0_5px,#e7e5e4_5px_6px)] shadow-sm" />
            ))}
          </span>
          <span>
            <span className="block font-bold">Lab report</span>
            <span className="block text-sm text-slate-500">2 pages scanned, saved as one PDF</span>
          </span>
        </div>
      </div>
    </div>
  );
}

/** Step 3: what the family sees afterwards, and months later. */
function AtHome() {
  return (
    <div className="space-y-3">
      <div className="rounded-3xl rounded-bl-md bg-white p-5 ring-1 ring-stone-200 sm:p-6">
        <p className="text-sm text-slate-500">Sent to the family chat</p>
        <p className="mt-2 font-bold">Doctor visit: Ali</p>
        <p>Dr. Sara Ahmed, City Kids Clinic</p>
        <p className="mt-2">
          <span className="font-semibold">Diagnosis:</span> Viral throat infection
        </p>
        <p>
          <span className="font-semibold">Medicines:</span> Paracetamol syrup, 5 ml every 6 hours, 3 days
        </p>
        <p className="mt-2 break-all text-teal-700 underline">visitbuddy.vercel.app/s/…</p>
        <p className="text-sm text-slate-500">The link works for 7 days, or until you stop sharing.</p>
      </div>
      <div className="rounded-3xl bg-white p-4 ring-1 ring-stone-200">
        <p className="flex items-center gap-2 rounded-full border border-stone-200 px-3 py-2">
          <Search className="h-4 w-4 text-slate-400" aria-hidden="true" />
          antibiotic
        </p>
        <p className="mt-3 px-1 font-semibold">Amoxicillin prescription</p>
        <p className="px-1 text-sm text-slate-500">Prescription, 14 Mar 2026, Ali, Dr. Sara Ahmed</p>
      </div>
    </div>
  );
}

const STEPS = [
  {
    title: 'Write the list at home',
    text: 'Plan the visit with the doctor, clinic and time. Add what to ask, what to tell and what to bring. Anyone with the family code can add to it from their own phone.',
    picture: WriteList,
  },
  {
    title: 'Tick it off in the room',
    text: 'Tick each item as you go and type the doctor’s answer under the question. With the doctor’s OK, record the talk. Photograph the prescription and the lab papers before you leave.',
    picture: InTheRoom,
  },
  {
    title: 'The answers are home before you are',
    text: 'Notes, doses and papers are on every phone in the family. Send a summary to grandma with a link that stops working after 1, 7 or 30 days. Months later, search for the medicine and the visit comes up.',
    picture: AtHome,
  },
];

export default function WelcomePage() {
  return (
    <div className={`${display.variable} ${hand.variable} overflow-x-clip bg-white text-[#16181b]`}>
      <section className={YELLOW}>
        <header className={`${WRAP} flex h-18 items-center gap-6`}>
          <Logo />
          <nav className="ml-auto hidden items-center gap-7 text-[15px] font-semibold sm:flex" aria-label="Page">
            <a href="#how" className="hover:underline">
              How it works
            </a>
            <a href="#privacy" className="hover:underline">
              Privacy
            </a>
          </nav>
          <Link
            href="/login"
            className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-2xl bg-[#16181b] px-4 text-[15px] font-semibold text-white hover:bg-black sm:ml-0"
          >
            Open the app
          </Link>
        </header>

        <div className={`${WRAP} pb-4 pt-8 sm:pt-12`}>
          <h1 className="font-display text-[clamp(36px,4.9vw,66px)] font-extrabold leading-[1.02] tracking-[-0.025em]">
            <span className="lg:block">Mum’s list goes to the doctor.</span>{' '}
            <span className="lg:block">The answers come back home.</span>
          </h1>
          <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between lg:gap-14">
            <p className="max-w-[40rem] text-[17px] leading-relaxed">
              VisitBuddy is a shared notebook for your family’s doctor visits. Whoever takes the kids has every
              question on their phone, and whoever stays home sees the answers once they’re written.
            </p>
            <div className="flex shrink-0 flex-wrap items-center gap-x-6 gap-y-3">
              <Link
                href="/login"
                className="inline-flex min-h-12 items-center gap-2 rounded-2xl bg-[#16181b] px-6 text-base font-semibold text-white hover:bg-black"
              >
                Open VisitBuddy
                <ArrowRight className="h-5 w-5" aria-hidden="true" />
              </Link>
              <a href="#how" className="inline-flex items-center gap-1.5 font-semibold underline underline-offset-4">
                How a visit works
                <ArrowDown className="h-4 w-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </div>

        <div className="px-3 pt-6 sm:px-8">
          <HandoffScene />
        </div>
      </section>

      <section className="py-20 sm:py-24">
        <div className={`${WRAP} grid gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,2fr)] lg:gap-16`}>
          <div>
            <h2 className={H2}>Nothing depends on one person’s memory</h2>
            <p className="mt-4 max-w-sm text-[17px] text-slate-600">
              The same visit, the same list and the same papers, on every phone in the family.
            </p>
          </div>
          <div>
            <div className="hidden grid-cols-[minmax(0,150px)_minmax(0,1fr)_minmax(0,1fr)] gap-6 border-b-2 border-[#16181b] pb-3 text-sm font-bold md:grid">
              <span />
              <span className="text-slate-500">Without it</span>
              <span>With VisitBuddy</span>
            </div>
            {COMPARE.map(([moment, without, withIt]) => (
              <div
                key={moment}
                className="grid gap-1 border-b border-stone-200 py-4 md:grid-cols-[minmax(0,150px)_minmax(0,1fr)_minmax(0,1fr)] md:gap-6"
              >
                <span className="font-bold">{moment}</span>
                <span className="text-slate-500">
                  <span className="font-semibold md:hidden">Without it: </span>
                  {without}
                </span>
                <span className="flex items-start gap-2">
                  <Check className="mt-1 h-4 w-4 shrink-0 text-teal-700" strokeWidth={3} aria-hidden="true" />
                  {withIt}
                </span>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="how" className="scroll-mt-6 bg-[#FFF6D9] py-20 sm:py-24">
        <div className={WRAP}>
          <h2 className={H2}>How a visit works</h2>
          <div className="mt-12 space-y-16 sm:space-y-20">
            {STEPS.map(({ title, text, picture: Picture }) => (
              <div key={title} className="grid items-center gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:gap-16">
                <div>
                  <h3 className="font-display text-[clamp(24px,2.6vw,32px)] font-extrabold leading-[1.1] tracking-[-0.015em]">
                    {title}
                  </h3>
                  <p className="mt-3 max-w-[30rem] text-[17px] leading-relaxed text-slate-700">{text}</p>
                </div>
                <Picture />
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="py-20 sm:py-24">
        <div className={WRAP}>
          <h2 className={`${H2} max-w-2xl`}>Ready for school forms, new doctors and bad nights</h2>
          <div className="mt-10 grid gap-x-12 gap-y-8 sm:grid-cols-2">
            {EXTRAS.map(({ icon: Icon, title, text }) => (
              <div key={title} className="flex gap-4 border-t border-stone-200 pt-5">
                <Icon className="mt-1 h-6 w-6 shrink-0 text-teal-700" aria-hidden="true" />
                <div>
                  <h3 className="text-lg font-bold">{title}</h3>
                  <p className="mt-1 text-slate-600">{text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="privacy" className="scroll-mt-6 bg-[#0F4C47] py-20 text-white sm:py-24">
        <div className={`${WRAP} grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] lg:gap-16`}>
          <h2 className={H2}>Your family’s records stay private</h2>
          <ul>
            {PRIVACY.map((line) => (
              <li key={line} className="flex gap-3 border-b border-white/20 py-4 text-[17px] first:pt-0">
                <Check className="mt-1 h-5 w-5 shrink-0 text-[#FFD95A]" strokeWidth={3} aria-hidden="true" />
                {line}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className={`${YELLOW} py-16 sm:py-20`}>
        <div className={`${WRAP} flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between`}>
          <div>
            <h2 className={`${H2} max-w-3xl`}>Plan the next visit while you still remember what to ask.</h2>
            <p className="mt-3 text-[17px]">You’ll need your family code to open it.</p>
          </div>
          <Link
            href="/login"
            className="inline-flex min-h-13 shrink-0 items-center gap-2 self-start rounded-2xl bg-[#16181b] px-7 text-base font-semibold text-white hover:bg-black lg:self-auto"
          >
            Open VisitBuddy
            <ArrowRight className="h-5 w-5" aria-hidden="true" />
          </Link>
        </div>
      </section>

      <footer className="border-t border-stone-200">
        <div className={`${WRAP} flex flex-col gap-4 py-8 text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between`}>
          <Logo />
          <nav className="flex gap-6 font-semibold" aria-label="Footer">
            <a href="#how" className="hover:underline">
              How it works
            </a>
            <a href="#privacy" className="hover:underline">
              Privacy
            </a>
            <Link href="/login" className="hover:underline">
              Open the app
            </Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
