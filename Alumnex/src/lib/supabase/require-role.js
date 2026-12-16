import { redirect } from 'next/navigation';
import { createSupabaseServerClient } from './server';

export async function requireRole(requiredRole) {
  const supabase = createSupabaseServerClient();
  const { data: { user }, error: userError } = await supabase.auth.getUser();

  if (userError && userError.name !== 'AuthSessionMissingError') {
    console.warn(`Unable to verify the Supabase session: ${userError.message}`);
    redirect('/login');
  }
  if (!user) redirect('/login');

  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('role, status')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError) throw new Error(`Unable to load the account profile: ${profileError.message}`);
  if (!profile || profile.status !== 'active') redirect('/login');
  if (profile.role !== requiredRole) redirect(`/${profile.role}/dashboard`);

  if (requiredRole === 'alumni') {
    const { data: alumni, error: alumniError } = await supabase
      .from('alumni_profiles')
      .select('verification_status')
      .eq('profile_id', user.id)
      .maybeSingle();

    if (alumniError) throw new Error(`Unable to load alumni verification status: ${alumniError.message}`);
    if (!alumni) redirect('/login');
    if (alumni.verification_status !== 'verified') redirect('/alumni-verification');
  }
}
