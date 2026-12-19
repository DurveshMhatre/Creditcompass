import { redirect } from 'next/navigation';
import { colors, radius, spacing } from '@creditcompass/design-tokens';
import { AppShell } from '@/components/AppShell';
import { ProfileForm } from '@/components/ProfileForm';
import { getSupabaseServerClient } from '@/lib/supabase/server';

export default async function ProfilePage() {
  const supabase = await getSupabaseServerClient();
  let email: string | null = null;
  let fullName: string | undefined;

  if (supabase) {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      redirect('/sign-in?next=/profile');
    }
    email = user.email ?? null;
    fullName = typeof user.user_metadata?.full_name === 'string' ? user.user_metadata.full_name : undefined;
  }

  return (
    <AppShell
      title="Your Profile"
      subtitle={email ? `Account: ${email}` : 'Add Supabase public keys to apps/web/.env.local to edit your profile.'}
    >
      <div
        style={{
          maxWidth: 640,
          backgroundColor: colors.surface.card,
          border: `1px solid ${colors.surface.border}`,
          borderRadius: radius.lg,
          padding: spacing.lg,
        }}
      >
        <ProfileForm fallbackName={fullName} />
      </div>
    </AppShell>
  );
}
