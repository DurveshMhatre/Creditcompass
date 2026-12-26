import { redirect } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { ProfileForm } from '@/components/ProfileForm';
import { PageSection, stitchChipPrimary, stitchChipSuccess } from '@/components/StitchUI';
import { getSupabaseServerClient } from '@/lib/supabase/server';

export default async function ProfilePage() {
  const supabase = await getSupabaseServerClient();
  let email: string | null = null;
  let fullName: string | undefined;

  if (supabase) {
    const { data, error } = await supabase.auth.getClaims();
    const claims = data?.claims;
    if (error || typeof claims?.sub !== 'string') {
      redirect('/sign-in?next=/profile');
    }
    email = typeof claims.email === 'string' ? claims.email : null;
    fullName =
      typeof claims.user_metadata?.full_name === 'string' ? claims.user_metadata.full_name : undefined;
  }

  return (
    <AppShell
      title="User Profile"
      subtitle={email ? `Signed in as ${email}` : 'Add Supabase public keys to apps/web/.env.local to edit your profile.'}
    >
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-lg">
        <PageSection className="lg:col-span-2" title="Personal details" subtitle="Keep your display name and optional Indian mobile number up to date.">
          <ProfileForm fallbackName={fullName} />
        </PageSection>

        <div className="flex flex-col gap-lg">
          <PageSection title="Account" subtitle="Your CreditCompass profile summary.">
            <div className="flex items-center gap-sm">
              <div className="w-11 h-11 rounded-full bg-primary-container text-primary flex items-center justify-center font-label text-label-lg">
                {(fullName ?? email ?? 'CC').slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0">
                <p className="font-label text-label-lg text-on-surface truncate">{fullName ?? 'CreditCompass member'}</p>
                <p className="font-body text-body-sm text-on-surface-variant truncate">{email ?? 'Email unavailable'}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-xs">
              <span className={stitchChipPrimary}>India</span>
              <span className={stitchChipPrimary}>INR ₹</span>
              <span className={stitchChipSuccess}>Asia/Kolkata</span>
            </div>
          </PageSection>

          <div className="bg-primary-container border border-primary/10 rounded-lg p-md">
            <p className="font-body text-body-sm text-on-primary-container">
              CreditCompass is educational and is not a credit bureau. Scores you log are self-reported or clearly labelled illustrative samples.
            </p>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
