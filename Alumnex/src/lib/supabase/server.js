import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getSupabaseConfig } from './config';

export function createSupabaseServerClient() {
  const { url, key } = getSupabaseConfig();
  const cookieStore = cookies();
  const rememberSession = cookieStore.get('alumnex-remember')?.value !== '0';

  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            const cookieOptions = { ...options };
            if (!rememberSession && cookieOptions.maxAge > 0) delete cookieOptions.maxAge;
            cookieStore.set(name, value, cookieOptions);
          });
        } catch (error) {
          console.error('Unable to persist refreshed Supabase cookies in this server context.', error);
        }
      },
    },
  });
}
