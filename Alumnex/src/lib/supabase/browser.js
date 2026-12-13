'use client';

import { createBrowserClient } from '@supabase/ssr';
import { getSupabaseConfig } from './config';

export function createSupabaseBrowserClient() {
  const { url, key } = getSupabaseConfig();
  return createBrowserClient(url, key);
}

export function createSupabaseAuthClient(remember = true) {
  const { url, key } = getSupabaseConfig();

  const maxAge = remember ? 400 * 24 * 60 * 60 : null;
  document.cookie = `alumnex-remember=${remember ? '1' : '0'}; Path=/; SameSite=Lax${maxAge ? `; Max-Age=${maxAge}` : ''}`;

  // Supabase's SSR cookie adapter defaults to persistent cookies; omit max-age for session-only sign-in.
  return createBrowserClient(url, key, {
    isSingleton: false,
    cookies: {
      getAll() {
        return document.cookie.split(';').reduce((cookies, entry) => {
          const separator = entry.indexOf('=');
          if (separator < 0) return cookies;
          cookies.push({
            name: decodeURIComponent(entry.slice(0, separator).trim()),
            value: decodeURIComponent(entry.slice(separator + 1).trim()),
          });
          return cookies;
        }, []);
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options = {} }) => {
          const attributes = [`Path=${options.path || '/'}`];
          if (options.domain) attributes.push(`Domain=${options.domain}`);
          if (options.sameSite) attributes.push(`SameSite=${options.sameSite}`);
          if (options.secure) attributes.push('Secure');
          if (options.expires) attributes.push(`Expires=${new Date(options.expires).toUTCString()}`);
          if (options.maxAge === 0 || (remember && options.maxAge)) {
            attributes.push(`Max-Age=${options.maxAge}`);
          }
          document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; ${attributes.join('; ')}`;
        });
      },
    },
  });
}
