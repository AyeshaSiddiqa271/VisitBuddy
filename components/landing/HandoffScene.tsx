import { Check, ChevronLeft, FileText, Mic, TriangleAlert } from 'lucide-react';

/**
 * The landing page's picture: Mum's note on the fridge, the same list on
 * Dad's phone at the clinic (ticking itself, answers appearing), and the
 * same visit on Mum's phone back home with the notes filled in.
 * One sequence that plays once on load; with reduced motion it shows the end state.
 */

const at = (seconds: number) => ({ animationDelay: `${seconds}s` });

function Phone({ time, className = '', children }: { time: string; className?: string; children: React.ReactNode }) {
  return (
    <div className={`rounded-[2.6rem] bg-[#16181b] p-[9px] shadow-[0_30px_50px_-30px_rgba(22,24,27,0.6)] ${className}`}>
      <div className="relative h-full overflow-hidden rounded-[2.05rem] bg-[#fbf8f3] text-slate-900">
        <span className="absolute left-1/2 top-2.5 h-[22px] w-[84px] -translate-x-1/2 rounded-full bg-[#16181b]" />
        <div className="flex h-11 items-end justify-between px-6 pb-1 text-[12px] font-semibold">
          <span>{time}</span>
          <span className="flex items-center gap-1.5">
            <span className="flex items-end gap-[2px]">
              {[4, 6, 8, 10].map((h) => (
                <span key={h} className="w-[3px] rounded-sm bg-slate-900" style={{ height: h }} />
              ))}
            </span>
            <span className="relative h-[11px] w-[22px] rounded-[3px] border border-slate-900 p-[1.5px]">
              <span className="block h-full w-[70%] rounded-[1px] bg-slate-900" />
            </span>
          </span>
        </div>
        {children}
      </div>
    </div>
  );
}

function Box({ delay }: { delay: number }) {
  return (
    <span
      className="mt-[1px] flex h-[18px] w-[18px] shrink-0 animate-check-in items-center justify-center rounded-md border-2"
      style={at(delay)}
    >
      <Check className="h-3 w-3" strokeWidth={3.5} />
    </span>
  );
}

function Item({ text, delay, answer, answerDelay }: { text: string; delay: number; answer?: string; answerDelay?: number }) {
  return (
    <li className="py-1.5">
      <span className="flex items-start gap-2">
        <Box delay={delay} />
        <span className="leading-snug">{text}</span>
      </span>
      {answer && (
        <span
          className="ml-[26px] mt-1.5 block animate-rise rounded-lg border border-stone-200 bg-white px-2 py-1 leading-snug text-slate-800"
          style={at(answerDelay ?? delay)}
        >
          {answer}
        </span>
      )}
    </li>
  );
}

function AliAvatar() {
  return (
    <span className="flex h-6 w-6 items-center justify-center rounded-full bg-linear-to-br from-sky-400 to-sky-600 text-[11px] font-bold text-white">
      A
    </span>
  );
}

/** Dad's phone at the clinic: the list ticks off, the doctor's answers appear. */
function ClinicPhone() {
  return (
    <Phone time="10:05" className="h-[620px]">
      <div className="space-y-2.5 px-3.5 pt-2 text-[12.5px]">
        <p className="flex items-center gap-0.5 font-semibold text-teal-700">
          <ChevronLeft className="h-4 w-4" /> Ali
        </p>
        <div className="rounded-2xl bg-white p-3 ring-1 ring-stone-200">
          <p className="flex items-center gap-2 font-semibold text-teal-700">
            <AliAvatar /> Ali, 7 yrs
          </p>
          <p className="mt-1.5 text-[16px] font-bold leading-tight">Dr. Sara Ahmed</p>
          <p className="text-slate-500">Today 10:00, City Kids Clinic</p>
          <p className="mt-2 flex items-start gap-1.5 rounded-lg bg-amber-50 px-2 py-1.5 font-medium text-amber-900">
            <TriangleAlert className="mt-[1px] h-3.5 w-3.5 shrink-0" /> Tell the doctor: allergic to Penicillin
          </p>
        </div>
        <div className="rounded-2xl bg-white p-3 ring-1 ring-stone-200">
          <p className="font-bold">Checklist</p>
          <span className="mt-2 block h-1.5 overflow-hidden rounded-full bg-stone-100">
            <span className="block h-full animate-grow rounded-full bg-teal-500" style={{ ...at(0.9), animationDuration: '3.1s' }} />
          </span>
          <p className="mt-2.5 text-[11.5px] font-bold text-slate-500">Ask the doctor</p>
          <ul>
            <Item text="Can he go to school?" delay={2.3} answer="Yes, from Saturday." answerDelay={2.6} />
            <Item text="How long for the syrup?" delay={3.4} answer="5 ml every 6 hours, 3 days." answerDelay={3.7} />
          </ul>
          <p className="mt-1.5 text-[11.5px] font-bold text-slate-500">Tell the doctor</p>
          <ul>
            <Item text="Fever since Monday, 38.5" delay={1.6} />
          </ul>
          <p className="mt-1.5 text-[11.5px] font-bold text-slate-500">Bring along</p>
          <ul>
            <Item text="Insurance card" delay={0.9} />
          </ul>
        </div>
        <div className="flex items-center gap-2 rounded-2xl bg-white p-2.5 ring-1 ring-stone-200">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-red-50 text-red-600">
            <Mic className="h-3.5 w-3.5" />
          </span>
          <span className="flex-1">
            <span className="block font-bold">Recording 04:12</span>
            <span className="block text-[11.5px] text-slate-500">The doctor agreed</span>
          </span>
          <span className="rounded-lg bg-teal-600 px-2 py-1 text-[11.5px] font-semibold text-white">Stop and save</span>
        </div>
      </div>
    </Phone>
  );
}

/** Mum's phone at home: the same visit, with the notes and papers that came back. */
function HomePhone() {
  const notes = [
    ['Diagnosis', 'Viral throat infection'],
    ['Medicines', 'Paracetamol syrup, 5 ml every 6 hours, 3 days'],
    ['Follow-up', 'Come back if the fever lasts past Sunday'],
  ];
  return (
    <Phone time="10:20" className="h-[620px]">
      <div className="space-y-2.5 px-3.5 pt-2 text-[12.5px]">
        <p className="flex items-center gap-0.5 font-semibold text-teal-700">
          <ChevronLeft className="h-4 w-4" /> Ali
        </p>
        <div className="rounded-2xl bg-white p-3 ring-1 ring-stone-200">
          <p className="text-[16px] font-bold leading-tight">Dr. Sara Ahmed</p>
          <p className="text-slate-500">Today 10:00, City Kids Clinic</p>
          <p className="mt-2 flex items-center justify-between font-semibold">
            Checklist <span className="text-teal-700">4 of 4 done</span>
          </p>
          <span className="mt-1.5 block h-1.5 rounded-full bg-teal-500" />
        </div>
        <div className="rounded-2xl bg-white p-3 ring-1 ring-stone-200">
          <p className="font-bold">Visit notes</p>
          <dl className="mt-1">
            {notes.map(([label, value], i) => (
              <div key={label} className="animate-rise border-t border-stone-100 py-1.5 first:border-0" style={at(4.3 + i * 0.35)}>
                <dt className="text-[11.5px] font-bold text-slate-500">{label}</dt>
                <dd className="leading-snug">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="grid animate-rise grid-cols-2 gap-2" style={at(5.4)}>
          {[
            ['Prescription', 'Photo'],
            ['Recording', '6:40'],
          ].map(([title, sub], i) => (
            <div key={title} className="rounded-2xl bg-white p-2 ring-1 ring-stone-200">
              <span
                className={`flex h-11 items-center justify-center rounded-xl ${i ? 'bg-red-50 text-red-600' : 'bg-teal-50 text-teal-700'}`}
              >
                {i ? <Mic className="h-4 w-4" /> : <FileText className="h-4 w-4" />}
              </span>
              <p className="mt-1 font-semibold leading-tight">{title}</p>
              <p className="text-[11.5px] text-slate-500">{sub}</p>
            </div>
          ))}
        </div>
      </div>
    </Phone>
  );
}

/** Mum's list, written in pen on lined paper, held on the fridge by a magnet. */
function FridgeNote() {
  const lines = [
    'ask: can he go to school?',
    'ask: how long the syrup?',
    'tell: fever since Mon, 38.5',
    'bring: insurance card',
  ];
  return (
    <div className="relative rotate-[-3deg] bg-white bg-[repeating-linear-gradient(to_bottom,transparent_0_27px,#d7e3f1_27px_28px)] px-4 pb-10 pt-8 font-hand text-[18px] leading-7 text-[#1f3f99] shadow-[0_2px_0_rgba(22,24,27,0.06),0_18px_30px_-18px_rgba(22,24,27,0.45)] [background-position:0_32px] md:bg-[repeating-linear-gradient(to_bottom,transparent_0_31px,#d7e3f1_31px_32px)] md:px-6 md:pb-6 md:pt-9 md:text-[22px] md:leading-8 md:[background-position:0_36px]">
      <span className="absolute -top-4 left-1/2 h-8 w-8 -translate-x-1/2 rounded-full md:h-9 md:w-9 bg-[#f43f5e] shadow-[inset_-3px_-4px_0_rgba(0,0,0,0.18),0_4px_6px_rgba(0,0,0,0.2)]">
        <span className="absolute left-2 top-1.5 h-2.5 w-3 rounded-full bg-white/55" />
      </span>
      <p className="underline decoration-2 underline-offset-4">Dr Sara, Thu 10:00</p>
      {lines.map((line) => (
        <p key={line}>{line}</p>
      ))}
      <p className="text-[#d1293f]">allergic to penicillin!!</p>
    </div>
  );
}

function Caption({ children, className = '' }: { children: React.ReactNode; className?: string }) {
  return <p className={`mb-2 font-hand text-[26px] leading-none text-[#16181b] ${className}`}>{children}</p>;
}

/** A hand-drawn arrow with a label, between two objects of the scene. */
function Arrow({ label, className }: { label: string; className: string }) {
  return (
    <div className={`pointer-events-none absolute text-[#16181b] ${className}`}>
      <p className="font-hand text-[24px] leading-none">{label}</p>
      <svg viewBox="0 0 120 40" className="mt-1 h-10 w-[120px]" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
        <path d="M4 10 C 40 38, 80 36, 112 14" />
        <path d="M100 10 L113 13 L106 25" />
      </svg>
    </div>
  );
}

export function HandoffScene() {
  return (
    <div className="relative mx-auto h-[570px] max-w-[1240px] overflow-hidden md:h-[520px]" aria-hidden="true">
      {/* the note: at home, 7:40. Phones: top left, with the phone below it. */}
      <div className="absolute left-[2%] top-4 w-[64%] max-w-[260px] md:left-[6%] md:top-14 md:w-[290px] md:max-w-none lg:left-[1%] lg:top-16">
        <Caption className="hidden md:block">At home, 7:40</Caption>
        <FridgeNote />
      </div>

      {/* phones only: the label sits in the space beside the phone */}
      <Arrow label="in Dad’s pocket" className="left-[1%] top-[300px] w-[28%] md:hidden [&_svg]:w-full" />
      <Arrow label="in Dad’s pocket" className="left-[23%] top-[52px] hidden xl:block" />

      {/* Dad's phone at the clinic */}
      <div className="absolute right-[2%] top-[248px] w-[68%] max-w-[280px] md:right-[6%] md:top-6 md:w-[300px] md:max-w-none lg:left-[35.5%] lg:right-auto lg:top-2">
        <Caption className="hidden md:block">At the clinic, 10:05</Caption>
        <ClinicPhone />
      </div>

      <Arrow label="on Mum’s phone" className="left-[61%] top-[52px] hidden xl:block" />

      {/* Mum's phone back home */}
      <div className="absolute right-[1%] top-2 hidden w-[300px] lg:block">
        <Caption>Back home, 10:20</Caption>
        <HomePhone />
      </div>
    </div>
  );
}
