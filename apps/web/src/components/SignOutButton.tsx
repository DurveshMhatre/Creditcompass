'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

export function SignOutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleSignOut() {
    setLoading(true);
    const supabase = getSupabaseBrowserClient();
    await supabase?.auth.signOut();
    router.push('/');
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={() => void handleSignOut()}
      disabled={loading}
      className="w-full inline-flex items-center justify-center gap-xs px-md py-sm rounded border border-border bg-surface text-on-surface font-label text-label-md hover:bg-background transition-colors disabled:opacity-60"
    >
      <span className="material-symbols-outlined text-[18px]" aria-hidden="true">logout</span>
      <span>{loading ? 'Signing out…' : 'Sign out'}</span>
    </button>
  );
}
