import { createServerClient } from '@supabase/ssr';
import { NextResponse } from 'next/server';
import { getSupabaseConfig } from '@/lib/supabase/config';

export async function middleware(request) {
  const { url, key } = getSupabaseConfig();
  const rememberSession = request.cookies.get('alumnex-remember')?.value !== '0';
  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) => {
          const cookieOptions = { ...options };
          if (!rememberSession && cookieOptions.maxAge > 0) delete cookieOptions.maxAge;
          response.cookies.set(name, value, cookieOptions);
        });
      },
    },
  });

  const { error } = await supabase.auth.getUser();
  if (error && error.name !== 'AuthSessionMissingError') {
    // A stale or revoked token means signed out; protected layouts redirect to /login.
    console.warn(`Unable to refresh the Supabase session: ${error.message}`);
  }

  return response;
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
  ],
};
