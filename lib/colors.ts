/**
 * Each family member gets a colour, used on their avatar, visits and profile,
 * so you can tell at a glance whose visit or paper it is.
 * Class names are written out in full so Tailwind keeps them.
 */
export const MEMBER_COLORS = [
  { id: 'sky', label: 'Blue', solid: 'bg-sky-500', soft: 'bg-sky-50', text: 'text-sky-700', ring: 'ring-sky-200', bar: 'bg-sky-400', from: 'from-sky-400', to: 'to-sky-600' },
  { id: 'rose', label: 'Pink', solid: 'bg-rose-500', soft: 'bg-rose-50', text: 'text-rose-700', ring: 'ring-rose-200', bar: 'bg-rose-400', from: 'from-rose-400', to: 'to-rose-600' },
  { id: 'violet', label: 'Purple', solid: 'bg-violet-500', soft: 'bg-violet-50', text: 'text-violet-700', ring: 'ring-violet-200', bar: 'bg-violet-400', from: 'from-violet-400', to: 'to-violet-600' },
  { id: 'amber', label: 'Yellow', solid: 'bg-amber-500', soft: 'bg-amber-50', text: 'text-amber-800', ring: 'ring-amber-200', bar: 'bg-amber-400', from: 'from-amber-400', to: 'to-amber-600' },
  { id: 'emerald', label: 'Green', solid: 'bg-emerald-500', soft: 'bg-emerald-50', text: 'text-emerald-700', ring: 'ring-emerald-200', bar: 'bg-emerald-400', from: 'from-emerald-400', to: 'to-emerald-600' },
  { id: 'orange', label: 'Orange', solid: 'bg-orange-500', soft: 'bg-orange-50', text: 'text-orange-700', ring: 'ring-orange-200', bar: 'bg-orange-400', from: 'from-orange-400', to: 'to-orange-600' },
  { id: 'indigo', label: 'Indigo', solid: 'bg-indigo-500', soft: 'bg-indigo-50', text: 'text-indigo-700', ring: 'ring-indigo-200', bar: 'bg-indigo-400', from: 'from-indigo-400', to: 'to-indigo-600' },
  { id: 'teal', label: 'Teal', solid: 'bg-teal-500', soft: 'bg-teal-50', text: 'text-teal-700', ring: 'ring-teal-200', bar: 'bg-teal-400', from: 'from-teal-400', to: 'to-teal-600' },
] as const;

export type MemberColorId = (typeof MEMBER_COLORS)[number]['id'];
export type MemberColor = (typeof MEMBER_COLORS)[number];
export const MEMBER_COLOR_IDS = MEMBER_COLORS.map((c) => c.id) as readonly MemberColorId[];

/** The member's chosen colour; older members without one get a steady colour from their id. */
export function colorOf(member: { id: string; color?: string }): MemberColor {
  const chosen = MEMBER_COLORS.find((c) => c.id === member.color);
  if (chosen) return chosen;
  let hash = 0;
  for (const ch of member.id) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return MEMBER_COLORS[hash % MEMBER_COLORS.length];
}

/** The first colour nobody in the family has yet (then they repeat). */
export function nextFreeColor(taken: readonly (string | undefined)[]): MemberColorId {
  const free = MEMBER_COLORS.find((c) => !taken.includes(c.id));
  return (free ?? MEMBER_COLORS[taken.length % MEMBER_COLORS.length]).id;
}
