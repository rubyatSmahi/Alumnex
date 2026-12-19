-- Permit mentorship availability only for verified alumni. Owners may still
-- turn availability off if an older row is already flagged while unverified.
DROP POLICY IF EXISTS alumni_profiles_update ON public.alumni_profiles;
CREATE POLICY alumni_profiles_update ON public.alumni_profiles
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR (profile_id = auth.uid() AND public.is_active_user()))
  WITH CHECK (
    public.is_admin()
    OR (
      profile_id = auth.uid()
      AND public.is_active_user()
      AND (is_mentor_available IS NOT TRUE OR verification_status = 'verified')
    )
  );

UPDATE public.alumni_profiles
SET is_mentor_available = false
WHERE verification_status <> 'verified'
  AND is_mentor_available;

-- Keep donation decisions in the existing RPC and prevent admins from
-- reviewing their own simulated donation records.
CREATE OR REPLACE FUNCTION public.admin_review_donation(
  p_donation_id uuid,
  p_status text,
  p_admin_notes text DEFAULT NULL
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_donor_id uuid;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('acknowledged', 'declined') THEN
    RAISE EXCEPTION 'Donation status must be acknowledged or declined';
  END IF;

  SELECT donor_id INTO v_donor_id
  FROM public.donations
  WHERE id = p_donation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Donation record not found';
  END IF;

  IF v_donor_id = auth.uid() THEN
    RAISE EXCEPTION 'Administrators cannot review their own donation records'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.donations
  SET status = p_status,
      admin_notes = NULLIF(btrim(p_admin_notes), ''),
      reviewed_by = auth.uid(),
      reviewed_at = now()
  WHERE id = p_donation_id;
END;
$$;
