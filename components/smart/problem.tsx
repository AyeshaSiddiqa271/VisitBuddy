import {
  Activity,
  Bandage,
  Brain,
  Bug,
  Droplets,
  Ear,
  Flower2,
  HeartPulse,
  Moon,
  Soup,
  Stethoscope,
  Thermometer,
  Wind,
  type LucideIcon,
} from 'lucide-react';
import type { ProblemCategory, Severity } from '@/lib/types';

/** One picture and colour for each kind of problem the AI can name. */
export const CATEGORY: Record<ProblemCategory, { label: string; icon: LucideIcon; tone: string }> = {
  fever: { label: 'Fever', icon: Thermometer, tone: 'bg-red-50 text-red-600' },
  pain: { label: 'Pain', icon: Activity, tone: 'bg-orange-50 text-orange-600' },
  breathing: { label: 'Breathing', icon: Wind, tone: 'bg-sky-50 text-sky-600' },
  stomach: { label: 'Stomach', icon: Soup, tone: 'bg-amber-50 text-amber-700' },
  skin: { label: 'Skin', icon: Droplets, tone: 'bg-rose-50 text-rose-600' },
  heart: { label: 'Heart', icon: HeartPulse, tone: 'bg-red-50 text-red-600' },
  head: { label: 'Head / nerves', icon: Brain, tone: 'bg-violet-50 text-violet-600' },
  injury: { label: 'Injury', icon: Bandage, tone: 'bg-orange-50 text-orange-700' },
  allergy: { label: 'Allergy', icon: Flower2, tone: 'bg-pink-50 text-pink-600' },
  infection: { label: 'Infection', icon: Bug, tone: 'bg-lime-50 text-lime-700' },
  sleep: { label: 'Sleep', icon: Moon, tone: 'bg-indigo-50 text-indigo-600' },
  'eye-ear': { label: 'Eyes / ears', icon: Ear, tone: 'bg-teal-50 text-teal-700' },
  mental: { label: 'Mood / mind', icon: Brain, tone: 'bg-fuchsia-50 text-fuchsia-600' },
  other: { label: 'Health', icon: Stethoscope, tone: 'bg-slate-100 text-slate-600' },
};

export const SEVERITY: Record<Severity, { label: string; chip: string }> = {
  low: { label: 'Mild', chip: 'bg-emerald-50 text-emerald-700' },
  medium: { label: 'Moderate', chip: 'bg-amber-50 text-amber-800' },
  high: { label: 'Serious', chip: 'bg-red-50 text-red-700' },
};

export function ProblemIcon({ category, className = 'h-11 w-11' }: { category: ProblemCategory; className?: string }) {
  const { icon: Icon, tone } = CATEGORY[category];
  return (
    <span className={`flex shrink-0 items-center justify-center rounded-2xl ${tone} ${className}`} aria-hidden="true">
      <Icon className="h-5 w-5" />
    </span>
  );
}
