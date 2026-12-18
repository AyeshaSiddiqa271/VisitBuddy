import { colorOf } from '@/lib/colors';
import { photoSrc, type AvatarPerson } from '@/lib/types';

const SIZES = {
  xs: 'h-7 w-7 text-xs',
  sm: 'h-9 w-9 text-sm',
  md: 'h-12 w-12 text-lg',
  lg: 'h-16 w-16 text-2xl',
  xl: 'h-24 w-24 text-4xl sm:h-28 sm:w-28',
} as const;

/** A family member's photo, or their first letter on their own colour. */
export function Avatar({
  member,
  size = 'md',
  className = '',
}: {
  member: AvatarPerson;
  size?: keyof typeof SIZES;
  className?: string;
}) {
  const color = colorOf(member);
  const src = photoSrc(member);
  const base = `relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-bold ring-2 ring-white ${SIZES[size]} ${className}`;
  if (src) {
    return (
      <span className={`${base} ${color.soft}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" className="h-full w-full object-cover" loading="lazy" />
      </span>
    );
  }
  return (
    <span className={`${base} bg-linear-to-br ${color.from} ${color.to} text-white`} aria-hidden="true">
      {member.name.trim().slice(0, 1).toUpperCase() || '?'}
    </span>
  );
}
