'use client';

import { useEffect, useState } from 'react';
import { greeting, relativeDay, todayLocal } from '@/lib/format';

/**
 * The server does not know the family's time zone, so words like "Tomorrow"
 * or "Good morning" are worked out on the phone after the page loads.
 */
function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  return now;
}

/** "Tomorrow" / "In 3 days"…, or `fallback` until the phone's date is known. */
export function RelativeDay({ dateTime, fallback = '' }: { dateTime: string; fallback?: string }) {
  const now = useNow();
  const label = now ? relativeDay(dateTime, todayLocal(now)) : '';
  return <>{label || fallback}</>;
}

export function Greeting() {
  const now = useNow();
  return <>{now ? greeting(now.getHours()) : 'Hello'}</>;
}
