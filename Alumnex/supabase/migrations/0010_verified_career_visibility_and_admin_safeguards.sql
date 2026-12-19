-- Limit shared career history to records that have been individually verified.
DROP POLICY IF EXISTS alumni_employment_history_select ON public.alumni_employment_history;
CREATE POLICY alumni_employment_history_select ON public.alumni_employment_history
  FOR SELECT TO authenticated
  USING (
    alumni_id = auth.uid()
    OR public.is_admin()
    OR (
      public.is_active_user()
      AND verification_status = 'verified'
      AND EXISTS (
        SELECT 1 FROM public.alumni_profiles AS ap
        WHERE ap.profile_id = alumni_id AND ap.verification_status = 'verified'
      )
    )
  );

DROP POLICY IF EXISTS alumni_education_history_select ON public.alumni_education_history;
CREATE POLICY alumni_education_history_select ON public.alumni_education_history
  FOR SELECT TO authenticated
  USING (
    alumni_id = auth.uid()
    OR public.is_admin()
    OR (
      public.is_active_user()
      AND verification_status = 'verified'
      AND EXISTS (
        SELECT 1 FROM public.alumni_profiles AS ap
        WHERE ap.profile_id = alumni_id AND ap.verification_status = 'verified'
      )
    )
  );

DROP POLICY IF EXISTS alumni_achievements_select ON public.alumni_achievements;
CREATE POLICY alumni_achievements_select ON public.alumni_achievements
  FOR SELECT TO authenticated
  USING (
    alumni_id = auth.uid()
    OR public.is_admin()
    OR (
      public.is_active_user()
      AND verification_status = 'verified'
      AND EXISTS (
        SELECT 1 FROM public.alumni_profiles AS ap
        WHERE ap.profile_id = alumni_id AND ap.verification_status = 'verified'
      )
    )
  );

-- Serialize admin status changes and protect the acting and final active admins.
CREATE OR REPLACE FUNCTION public.admin_set_user_status(
  p_user_id uuid,
  p_status text,
  p_reason text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_status varchar(10);
  v_target_role varchar(10);
  v_target_status varchar(10);
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('active', 'suspended') THEN
    RAISE EXCEPTION 'Status must be active or suspended';
  END IF;

  PERFORM pg_advisory_xact_lock(748192031);

  SELECT role, status
  INTO v_target_role, v_target_status
  FROM public.profiles
  WHERE id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found';
  END IF;

  IF p_status = 'suspended' AND p_user_id = auth.uid() THEN
    RAISE EXCEPTION 'Administrators cannot suspend their own account'
      USING ERRCODE = '23514';
  END IF;

  IF p_status = 'suspended'
    AND v_target_role = 'admin'
    AND v_target_status = 'active'
    AND NOT EXISTS (
      SELECT 1 FROM public.profiles
      WHERE role = 'admin' AND status = 'active' AND id <> p_user_id
    )
  THEN
    RAISE EXCEPTION 'The last active administrator cannot be suspended'
      USING ERRCODE = '23514';
  END IF;

  UPDATE public.profiles
  SET status = p_status
  WHERE id = p_user_id
  RETURNING status INTO v_status;

  PERFORM public.log_activity(
    auth.uid(),
    'set_user_status',
    'profiles',
    p_user_id,
    jsonb_build_object('status', p_status, 'reason', p_reason)
  );

  PERFORM public.notify(
    p_user_id,
    'system',
    'Account status updated',
    format('Your account is now %s.', p_status),
    NULL
  );

  RETURN jsonb_build_object(
    'user_id', p_user_id,
    'status', v_status,
    'reason', p_reason
  );
END;
$$;
