import { requireRole } from '@/lib/supabase/require-role';

export default async function Layout({ children }) {
  await requireRole('admin');
  return children;
}
