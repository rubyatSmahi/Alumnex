'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';

const allowedTypes = new Set(['application/pdf', 'image/jpeg', 'image/png']);
const typeByExtension = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  png: 'image/png',
};

export default function AlumniVerificationPage() {
  const router = useRouter();
  const [supabase, setSupabase] = useState(null);
  const [userId, setUserId] = useState('');
  const [request, setRequest] = useState(null);
  const [ready, setReady] = useState(false);
  const [degree, setDegree] = useState('');
  const [universityId, setUniversityId] = useState('');
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  const [successMessage, setSuccessMessage] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const client = createSupabaseBrowserClient();
        setSupabase(client);
        const { data: { user }, error: userError } = await client.auth.getUser();
        if (userError) throw userError;
        if (!user) {
          router.replace('/login');
          return;
        }

        const { data: profile, error: profileError } = await client
          .from('profiles').select('role, status').eq('id', user.id).maybeSingle();
        if (profileError) throw profileError;
        if (!profile || profile.role !== 'alumni' || profile.status !== 'active') {
          router.replace('/login');
          return;
        }

        const { data: alumni, error: alumniError } = await client
          .from('alumni_profiles').select('verification_status').eq('profile_id', user.id).maybeSingle();
        if (alumniError) throw alumniError;
        if (!alumni) throw new Error('Your alumni profile is missing. Contact the administrator.');
        if (alumni.verification_status === 'verified') {
          router.replace('/alumni/dashboard');
          return;
        }

        const { data: requests, error: requestError } = await client
          .from('alumni_verification_requests')
          .select('id, degree_name, status, admin_notes, created_at')
          .eq('alumni_id', user.id)
          .order('created_at', { ascending: false })
          .limit(1);
        if (requestError) throw requestError;
        if (active) {
          setUserId(user.id);
          setRequest(requests[0] || null);
          setReady(true);
        }
      } catch (error) {
        if (active) setErrorMessage(error.message || 'Unable to load your verification status.');
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [router]);

  async function submit(event) {
    event.preventDefault();
    setErrorMessage('');
    setSuccessMessage('');
    if (!degree.trim() || !file) {
      setErrorMessage('Enter your degree and choose a graduation document.');
      return;
    }
    const extension = file.name.split('.').pop()?.toLowerCase();
    const allowedExtensions = new Set(['pdf', 'jpg', 'png']);
    if (!allowedExtensions.has(extension) || (file.type && !allowedTypes.has(file.type))) {
      setErrorMessage('Choose a PDF, JPG, or PNG document.');
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      setErrorMessage('The document must be 10 MB or smaller.');
      return;
    }

    setBusy(true);
    try {
      if (!supabase) throw new Error('Your verification session is still loading. Try again.');
      const path = `${userId}/${Date.now()}-${crypto.randomUUID().replace(/-/g, '')}.${extension}`;
      const contentType = file.type || typeByExtension[extension];
      const { error: uploadError } = await supabase.storage
        .from('verification_documents')
        .upload(path, file, { contentType, upsert: false });
      if (uploadError) throw uploadError;

      const { data, error } = await supabase.from('alumni_verification_requests')
        .insert({
          alumni_id: userId,
          university_id_number: universityId.trim() || null,
          degree_name: degree.trim(),
          certificate_path: path,
        })
        .select('id, degree_name, status, admin_notes, created_at')
        .single();
      if (error) throw error;
      setRequest(data);
      setSuccessMessage('Your document was submitted for administrator review.');
      setFile(null);
    } catch (error) {
      setErrorMessage(error.message || 'Unable to submit your verification document.');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <main className="auth-page" role="status">Loading alumni verification…</main>;
  if (!ready) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <p className={errorMessage ? 'auth-message auth-message--error' : 'auth-description'} role={errorMessage ? 'alert' : undefined}>
            {errorMessage || 'Redirecting to sign in…'}
          </p>
          <div className="auth-footer"><Link href="/login">Return to sign in</Link></div>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-page">
      <section className="auth-card">
        <p className="auth-eyebrow">Alumnex account verification</p>
        <h1>Verify your alumni account</h1>
        <p className="auth-description">Submit a graduation document. Your alumni workspace becomes available after an administrator verifies your record.</p>
        {request?.status === 'pending' ? (
          <div className="auth-message" role="status">
            Your {request.degree_name} document is awaiting review.
            {request.admin_notes && <p>{request.admin_notes}</p>}
          </div>
        ) : (
          <>
            {request?.status === 'rejected' && (
              <p className="auth-message auth-message--error" role="status">
                Your previous request was not approved. Update your document and submit it again.
                {request.admin_notes && <span> Note: {request.admin_notes}</span>}
              </p>
            )}
            <form className="auth-form" onSubmit={submit}>
              <label htmlFor="verification-degree">Degree or qualification</label>
              <input id="verification-degree" type="text" maxLength={150} required value={degree} onChange={(event) => setDegree(event.target.value)} />
              <label htmlFor="verification-id">University ID number (optional)</label>
              <input id="verification-id" type="text" maxLength={30} value={universityId} onChange={(event) => setUniversityId(event.target.value)} />
              <label htmlFor="verification-document">Graduation document (PDF, JPG or PNG; max 10 MB)</label>
              <input id="verification-document" type="file" accept=".pdf,.jpg,.png,application/pdf,image/jpeg,image/png" required onChange={(event) => setFile(event.target.files?.[0] || null)} />
              {errorMessage && <p className="auth-message auth-message--error" role="alert">{errorMessage}</p>}
              {successMessage && <p className="auth-message auth-message--success" role="status">{successMessage}</p>}
              <button className="auth-submit" type="submit" disabled={busy}>{busy ? 'Submitting…' : 'Submit for review'}</button>
            </form>
          </>
        )}
        {errorMessage && request?.status === 'pending' && <p className="auth-message auth-message--error" role="alert">{errorMessage}</p>}
        <div className="auth-footer"><Link href="/login">Return to sign in</Link></div>
      </section>
    </main>
  );
}
