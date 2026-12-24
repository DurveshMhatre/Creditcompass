import { NextResponse, type NextRequest } from 'next/server';
import { getSafeInternalPath } from '@/lib/safe-route';
import { getSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get('code');
  const safeNext = getSafeInternalPath(searchParams.get('next'));
  const nextParam = safeNext ? `&next=${encodeURIComponent(safeNext)}` : '';
  const destination = safeNext ?? '/post-auth';

  const errorParam = searchParams.get('error_description') ?? searchParams.get('error');
  if (errorParam) {
    return NextResponse.redirect(`${origin}/sign-in?error=${encodeURIComponent(errorParam)}${nextParam}`);
  }

  if (!code) {
    return NextResponse.redirect(`${origin}/sign-in?error=missing_auth_code${nextParam}`);
  }

  const supabase = await getSupabaseServerClient();
  if (!supabase) {
    return NextResponse.redirect(`${origin}/sign-in?error=auth_not_configured${nextParam}`);
  }

  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) {
    return NextResponse.redirect(`${origin}/sign-in?error=oauth_exchange_failed${nextParam}`);
  }

  return NextResponse.redirect(`${origin}${destination}`);
}
