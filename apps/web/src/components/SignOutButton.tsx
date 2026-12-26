'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';
import { Icon } from '@/components/StitchUI';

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
      className="w-full inline-flex items-center justify-center gap-xs px-md py-sm min-h-[44px] rounded border border-border glass-soft text-on-surface font-label text-label-lg hover:bg-background transition-colors duration-state-change disabled:opacity-60"
    >
      <Icon name="logout" className="text-[18px]" />
      <span>{loading ? 'Signing out…' : 'Sign out'}</span>
    </button>
  );
}
