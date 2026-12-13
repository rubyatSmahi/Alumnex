import { NextResponse } from 'next/server';
import { createSupabaseServerClient } from '@/lib/supabase/server';

export async function GET(request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get('code');
  const requestedNext = requestUrl.searchParams.get('next');
  const next = requestedNext === '/auth/reset-password' ? requestedNext : null;

  if (!code) {
    return NextResponse.redirect(new URL('/login', request.url));
  }

  const supabase = createSupabaseServerClient();
  const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code);
  if (exchangeError) {
    console.error('Supabase auth callback failed.', exchangeError);
    return NextResponse.redirect(new URL('/login', request.url));
  }

  if (next) return NextResponse.redirect(new URL(next, request.url));

  const { data: { user }, error: userError } = await supabase.auth.getUser();
  if (userError) {
    console.error('Unable to read the confirmed Supabase user.', userError);
    return NextResponse.redirect(new URL('/login', request.url));
  }
  if (!user) return NextResponse.redirect(new URL('/login', request.url));

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role, status')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) {
    console.error('Unable to load the confirmed user profile.', profileError);
    return NextResponse.redirect(new URL('/login', request.url));
  }
  if (!profile || profile.status !== 'active') {
    return NextResponse.redirect(new URL('/login', request.url));
  }
  if (profile.role === 'alumni') {
    const { data: alumni, error: alumniError } = await supabase
      .from('alumni_profiles')
      .select('verification_status')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (alumniError) {
      console.error('Unable to load alumni verification status.', alumniError);
      return NextResponse.redirect(new URL('/login', request.url));
    }
    if (!alumni) return NextResponse.redirect(new URL('/login', request.url));
    if (alumni.verification_status !== 'verified') {
      return NextResponse.redirect(new URL('/alumni-verification', request.url));
    }
  }

  return NextResponse.redirect(new URL(`/${profile.role}/dashboard`, request.url));
}
