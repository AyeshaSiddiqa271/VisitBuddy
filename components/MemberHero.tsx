'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Camera, Droplet, LoaderCircle, Pencil, ShieldCheck, TriangleAlert } from 'lucide-react';
import { colorOf } from '@/lib/colors';
import { uploadMemberPhoto } from '@/lib/client/api';
import { ageFrom, formatDate } from '@/lib/format';
import type { Member } from '@/lib/types';
import { Avatar } from './Avatar';
import { MemberForm } from './MemberForm';

/** Top of a person's profile: photo (tap to add or change), name, key health facts, Edit. */
export function MemberHero({ member }: { member: Member }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (editing) return <MemberForm member={member} onDone={() => setEditing(false)} />;

  const color = colorOf(member);
  const age = ageFrom(member.birthDate);
  const facts = [member.relation, age, member.birthDate ? `born ${formatDate(member.birthDate)}` : '']
    .filter(Boolean)
    .join(' · ');

  const choosePhoto = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    setError(null);
    try {
      await uploadMemberPhoto(member.id, file);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the photo.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card overflow-hidden p-0 sm:p-0">
      <div className={`relative h-24 bg-linear-to-r sm:h-28 ${color.from} ${color.to}`} aria-hidden="true">
        <span className="absolute -right-6 -top-10 h-32 w-32 rounded-full bg-white/15" />
        <span className="absolute bottom-[-30px] right-24 h-20 w-20 rounded-full bg-white/10" />
      </div>
      <div className="px-4 pb-5 sm:px-6">
        <div className="-mt-12 flex items-end gap-3 sm:-mt-14">
          <div className="relative">
            <Avatar member={member} size="xl" className="shadow-md ring-4" />
            <button
              type="button"
              onClick={() => input.current?.click()}
              disabled={busy}
              className="absolute bottom-0.5 right-0.5 flex h-9 w-9 items-center justify-center rounded-full bg-white text-slate-700 shadow-md ring-1 ring-stone-200 transition hover:text-teal-700"
              aria-label={member.photo ? 'Change photo' : 'Add photo'}
              title={member.photo ? 'Change photo' : 'Add photo'}
            >
              {busy ? (
                <LoaderCircle className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Camera className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
            <input
              ref={input}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
              className="hidden"
              data-testid="photo-input"
              onChange={(e) => {
                const file = e.currentTarget.files?.[0];
                e.currentTarget.value = '';
                void choosePhoto(file);
              }}
            />
          </div>
          <button type="button" className="btn btn-secondary mb-1 ml-auto px-3" onClick={() => setEditing(true)}>
            <Pencil className="h-4 w-4" aria-hidden="true" />
            Edit
          </button>
        </div>

        <h1 className="mt-3 break-words text-2xl font-bold tracking-tight sm:text-3xl">{member.name}</h1>
        {facts && <p className="text-slate-500">{facts}</p>}

        <div className="mt-3 flex flex-wrap gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-sm font-semibold text-red-700">
            <Droplet className="h-4 w-4" aria-hidden="true" />
            Blood group {member.bloodGroup || 'not known'}
          </span>
          {member.allergies ? (
            <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-sm font-semibold text-amber-800">
              <TriangleAlert className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">Allergic to {member.allergies}</span>
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              No known allergies
            </span>
          )}
        </div>
        {!member.photo && !error && (
          <p className="mt-3 text-xs text-slate-500">Tap the camera to add a photo, so everyone knows who is who.</p>
        )}
        {error && (
          <p role="alert" className="mt-3 text-sm text-red-700">
            {error}
          </p>
        )}
      </div>
    </section>
  );
}
