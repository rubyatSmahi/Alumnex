CREATE OR REPLACE FUNCTION public.review_alumni_verification(
  p_request_id uuid,
  p_action text,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_alumni_id uuid;
  v_current_status varchar(10);
  v_request_status varchar(10);
  v_verified_at timestamptz;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  IF p_action IS NULL OR p_action NOT IN ('approve', 'reject') THEN
    RAISE EXCEPTION 'Action must be approve or reject';
  END IF;

  SELECT r.alumni_id, r.status
  INTO v_alumni_id, v_current_status
  FROM public.alumni_verification_requests AS r
  WHERE r.id = p_request_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Verification request not found';
  END IF;

  IF v_current_status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending verification requests can be reviewed';
  END IF;

  v_request_status := CASE WHEN p_action = 'approve' THEN 'approved' ELSE 'rejected' END;
  v_verified_at := CASE WHEN p_action = 'approve' THEN now() ELSE NULL END;

  UPDATE public.alumni_verification_requests
  SET status = v_request_status,
      admin_notes = p_notes,
      reviewed_by = auth.uid(),
      reviewed_at = now()
  WHERE id = p_request_id;

  UPDATE public.alumni_profiles
  SET verification_status = CASE WHEN p_action = 'approve' THEN 'verified' ELSE 'rejected' END,
      verified_at = v_verified_at
  WHERE profile_id = v_alumni_id;

  PERFORM public.notify(
    v_alumni_id,
    'verification',
    'Alumni verification decision',
    format('Your verification request was %s.', v_request_status),
    NULL
  );

  PERFORM public.log_activity(
    auth.uid(),
    'review_alumni_verification',
    'alumni_verification_requests',
    p_request_id,
    jsonb_build_object('action', p_action, 'notes', p_notes)
  );

  RETURN jsonb_build_object(
    'request_id', p_request_id,
    'alumni_id', v_alumni_id,
    'status', v_request_status,
    'verification_status', CASE WHEN p_action = 'approve' THEN 'verified' ELSE 'rejected' END
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.review_alumni_record(
  p_kind text,
  p_record_id uuid,
  p_action text,
  p_notes text DEFAULT NULL
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_alumni_id uuid;
  v_status varchar(10);
  v_table_name text;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  IF p_action IS NULL OR p_action NOT IN ('verify', 'reject') THEN
    RAISE EXCEPTION 'Action must be verify or reject';
  END IF;

  v_status := CASE WHEN p_action = 'verify' THEN 'verified' ELSE 'rejected' END;

  IF p_kind = 'employment' THEN
    v_table_name := 'alumni_employment_history';
    UPDATE public.alumni_employment_history
    SET verification_status = v_status,
        admin_notes = p_notes,
        reviewed_by = auth.uid(),
        reviewed_at = now()
    WHERE id = p_record_id
    RETURNING alumni_id INTO v_alumni_id;
  ELSIF p_kind = 'education' THEN
    v_table_name := 'alumni_education_history';
    UPDATE public.alumni_education_history
    SET verification_status = v_status,
        admin_notes = p_notes,
        reviewed_by = auth.uid(),
        reviewed_at = now()
    WHERE id = p_record_id
    RETURNING alumni_id INTO v_alumni_id;
  ELSIF p_kind = 'achievement' THEN
    v_table_name := 'alumni_achievements';
    UPDATE public.alumni_achievements
    SET verification_status = v_status,
        admin_notes = p_notes,
        reviewed_by = auth.uid(),
        reviewed_at = now()
    WHERE id = p_record_id
    RETURNING alumni_id INTO v_alumni_id;
  ELSE
    RAISE EXCEPTION 'Record kind must be employment, education, or achievement';
  END IF;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Alumni record not found';
  END IF;

  PERFORM public.notify(
    v_alumni_id,
    'record',
    'Career record decision',
    format('Your %s record was %s.', p_kind, v_status),
    NULL
  );

  PERFORM public.log_activity(
    auth.uid(),
    'review_alumni_record',
    v_table_name,
    p_record_id,
    jsonb_build_object('action', p_action, 'notes', p_notes)
  );

  RETURN jsonb_build_object(
    'record_id', p_record_id,
    'kind', p_kind,
    'status', v_status
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_set_notable(
  p_achievement_id uuid,
  p_is_notable boolean
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_alumni_id uuid;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  UPDATE public.alumni_achievements
  SET is_notable = p_is_notable
  WHERE id = p_achievement_id
  RETURNING alumni_id INTO v_alumni_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Achievement not found';
  END IF;

  PERFORM public.log_activity(
    auth.uid(),
    'set_achievement_notable',
    'alumni_achievements',
    p_achievement_id,
    jsonb_build_object('is_notable', p_is_notable)
  );

  RETURN jsonb_build_object(
    'achievement_id', p_achievement_id,
    'alumni_id', v_alumni_id,
    'is_notable', p_is_notable
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_alumni_academic(
  p_profile_id uuid,
  p_department_id uuid,
  p_batch_id uuid
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_previous_department_id uuid;
  v_previous_batch_id uuid;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  SELECT ap.department_id, ap.batch_id
  INTO v_previous_department_id, v_previous_batch_id
  FROM public.alumni_profiles AS ap
  WHERE ap.profile_id = p_profile_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Alumni profile not found';
  END IF;

  UPDATE public.alumni_profiles
  SET department_id = p_department_id,
      batch_id = p_batch_id
  WHERE profile_id = p_profile_id;

  PERFORM public.log_activity(
    auth.uid(),
    'update_alumni_academic_profile',
    'alumni_profiles',
    p_profile_id,
    jsonb_build_object(
      'previous_department_id', v_previous_department_id,
      'previous_batch_id', v_previous_batch_id,
      'department_id', p_department_id,
      'batch_id', p_batch_id
    )
  );

  RETURN jsonb_build_object(
    'profile_id', p_profile_id,
    'department_id', p_department_id,
    'batch_id', p_batch_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_list_users()
RETURNS TABLE (
  user_id uuid,
  full_name varchar(150),
  email text,
  role varchar(10),
  status varchar(10),
  department_name varchar(120),
  batch_year integer,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    p.id,
    p.full_name,
    au.email::text,
    p.role,
    p.status,
    d.name,
    b.graduation_year,
    p.created_at
  FROM public.profiles AS p
  LEFT JOIN auth.users AS au ON au.id = p.id
  LEFT JOIN public.student_profiles AS sp ON sp.profile_id = p.id
  LEFT JOIN public.alumni_profiles AS ap ON ap.profile_id = p.id
  LEFT JOIN public.departments AS d
    ON d.id = COALESCE(sp.department_id, ap.department_id)
  LEFT JOIN public.batches AS b ON b.id = ap.batch_id
  ORDER BY p.created_at DESC, p.id;
END;
$$;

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
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  IF p_status IS NULL OR p_status NOT IN ('active', 'suspended') THEN
    RAISE EXCEPTION 'Status must be active or suspended';
  END IF;

  UPDATE public.profiles
  SET status = p_status
  WHERE id = p_user_id
  RETURNING status INTO v_status;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'User profile not found';
  END IF;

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

CREATE OR REPLACE FUNCTION public.start_direct_conversation(p_other_user_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid := auth.uid();
  v_conversation_id uuid;
BEGIN
  IF v_user_id IS NULL OR NOT public.is_verified_alumnus() THEN
    RAISE EXCEPTION 'Only active, verified alumni can start direct conversations'
      USING ERRCODE = '42501';
  END IF;

  IF p_other_user_id IS NULL OR p_other_user_id = v_user_id THEN
    RAISE EXCEPTION 'Choose another verified alumnus';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    JOIN public.alumni_profiles AS ap ON ap.profile_id = p.id
    WHERE p.id = p_other_user_id
      AND p.role = 'alumni'
      AND p.status = 'active'
      AND ap.verification_status = 'verified'
  ) THEN
    RAISE EXCEPTION 'The other participant must be an active, verified alumnus'
      USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtext(LEAST(v_user_id::text, p_other_user_id::text)),
    hashtext(GREATEST(v_user_id::text, p_other_user_id::text))
  );

  SELECT c.id
  INTO v_conversation_id
  FROM public.conversations AS c
  JOIN public.conversation_participants AS actor_cp
    ON actor_cp.conversation_id = c.id
   AND actor_cp.user_id = v_user_id
  JOIN public.conversation_participants AS other_cp
    ON other_cp.conversation_id = c.id
   AND other_cp.user_id = p_other_user_id
  WHERE c.conversation_type = 'direct'
    AND (
      SELECT count(*)
      FROM public.conversation_participants AS cp
      WHERE cp.conversation_id = c.id
    ) = 2
  LIMIT 1;

  IF v_conversation_id IS NULL THEN
    INSERT INTO public.conversations (conversation_type)
    VALUES ('direct')
    RETURNING id INTO v_conversation_id;

    INSERT INTO public.conversation_participants (conversation_id, user_id)
    VALUES (v_conversation_id, v_user_id),
           (v_conversation_id, p_other_user_id);
  END IF;

  RETURN v_conversation_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.unread_counts()
RETURNS TABLE (conversation_id uuid, unread_count bigint)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT
    cp.conversation_id,
    count(m.id)::bigint AS unread_count
  FROM public.conversation_participants AS cp
  LEFT JOIN public.messages AS m
    ON m.conversation_id = cp.conversation_id
   AND m.sender_id <> auth.uid()
   AND m.created_at > cp.last_read_at
  WHERE cp.user_id = auth.uid()
  GROUP BY cp.conversation_id;
$$;

CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_profile jsonb;
BEGIN
  IF auth.uid() IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'An active authenticated user is required'
      USING ERRCODE = '42501';
  END IF;

  SELECT to_jsonb(p)
      || jsonb_build_object(
        'student_profile', CASE WHEN sp.profile_id IS NULL THEN NULL ELSE to_jsonb(sp) END,
        'alumni_profile', CASE WHEN ap.profile_id IS NULL THEN NULL ELSE to_jsonb(ap) END
      )
  INTO v_profile
  FROM public.profiles AS p
  LEFT JOIN public.student_profiles AS sp ON sp.profile_id = p.id
  LEFT JOIN public.alumni_profiles AS ap ON ap.profile_id = p.id
  WHERE p.id = auth.uid();

  IF v_profile IS NULL THEN
    RAISE EXCEPTION 'Profile not found';
  END IF;

  RETURN v_profile;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_dashboard_counts()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  RETURN jsonb_build_object(
    'students', (SELECT count(*) FROM public.profiles WHERE role = 'student'),
    'alumni', (SELECT count(*) FROM public.profiles WHERE role = 'alumni'),
    'verified_alumni', (
      SELECT count(*) FROM public.alumni_profiles WHERE verification_status = 'verified'
    ),
    'pending_verification_requests', (
      SELECT count(*) FROM public.alumni_verification_requests WHERE status = 'pending'
    ),
    'active_jobs', (SELECT count(*) FROM public.jobs WHERE is_active),
    'published_events', (
      SELECT count(*)
      FROM public.events
      WHERE is_published AND event_date >= now()
    ),
    'pending_applications', (
      SELECT count(*) FROM public.job_applications WHERE status = 'applied'
    ),
    'pending_stories', (
      SELECT count(*) FROM public.success_stories WHERE status = 'pending'
    ),
    'pending_mentorship_requests', (
      SELECT count(*) FROM public.mentorship_requests WHERE status = 'pending'
    )
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_yearly_stats(
  p_year integer,
  p_department_id uuid DEFAULT NULL,
  p_industry text DEFAULT NULL,
  p_employment_status text DEFAULT NULL,
  p_higher_ed boolean DEFAULT NULL,
  p_verified_only boolean DEFAULT true
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  IF p_year IS NULL THEN
    RAISE EXCEPTION 'A reporting year is required';
  END IF;

  p_verified_only := COALESCE(p_verified_only, true);

  WITH filtered_alumni AS (
    SELECT
      ap.profile_id,
      ap.department_id,
      ap.employment_status
    FROM public.alumni_profiles AS ap
    JOIN public.batches AS b ON b.id = ap.batch_id
    WHERE b.graduation_year = p_year
      AND (p_department_id IS NULL OR ap.department_id = p_department_id)
      AND (p_employment_status IS NULL OR ap.employment_status = p_employment_status)
      AND (NOT p_verified_only OR ap.verification_status = 'verified')
      AND (
        p_industry IS NULL
        OR EXISTS (
          SELECT 1
          FROM public.alumni_employment_history AS eh
          WHERE eh.alumni_id = ap.profile_id
            AND eh.is_current
            AND eh.industry = p_industry
            AND (NOT p_verified_only OR eh.verification_status = 'verified')
        )
      )
      AND (
        p_higher_ed IS NULL
        OR (
          p_higher_ed
          AND EXISTS (
            SELECT 1
            FROM public.alumni_education_history AS ed
            WHERE ed.alumni_id = ap.profile_id
              AND ed.is_higher_study
              AND (NOT p_verified_only OR ed.verification_status = 'verified')
          )
        )
        OR (
          NOT p_higher_ed
          AND NOT EXISTS (
            SELECT 1
            FROM public.alumni_education_history AS ed
            WHERE ed.alumni_id = ap.profile_id
              AND ed.is_higher_study
              AND (NOT p_verified_only OR ed.verification_status = 'verified')
          )
        )
      )
  )
  SELECT jsonb_build_object(
    'year', p_year,
    'verified_only', p_verified_only,
    'alumni_count', (SELECT count(*) FROM filtered_alumni),
    'by_department', COALESCE((
      SELECT jsonb_agg(jsonb_build_object('department', d.name, 'count', counts.n))
      FROM (
        SELECT fa.department_id, count(*) AS n
        FROM filtered_alumni AS fa
        GROUP BY fa.department_id
      ) AS counts
      JOIN public.departments AS d ON d.id = counts.department_id
    ), '[]'::jsonb),
    'by_employment_status', COALESCE((
      SELECT jsonb_object_agg(status_counts.employment_status, status_counts.n)
      FROM (
        SELECT fa.employment_status, count(*) AS n
        FROM filtered_alumni AS fa
        GROUP BY fa.employment_status
      ) AS status_counts
    ), '{}'::jsonb),
    'by_industry', COALESCE((
      SELECT jsonb_object_agg(industry_counts.industry, industry_counts.n)
      FROM (
        SELECT eh.industry, count(DISTINCT fa.profile_id) AS n
        FROM filtered_alumni AS fa
        JOIN public.alumni_employment_history AS eh
          ON eh.alumni_id = fa.profile_id
         AND eh.is_current
        WHERE eh.industry IS NOT NULL
          AND (NOT p_verified_only OR eh.verification_status = 'verified')
        GROUP BY eh.industry
      ) AS industry_counts
    ), '{}'::jsonb),
    'higher_education_count', (
      SELECT count(*)
      FROM filtered_alumni AS fa
      WHERE EXISTS (
        SELECT 1
        FROM public.alumni_education_history AS ed
        WHERE ed.alumni_id = fa.profile_id
          AND ed.is_higher_study
          AND (NOT p_verified_only OR ed.verification_status = 'verified')
      )
    ),
    'notable_achievements', (
      SELECT count(*)
      FROM public.alumni_achievements AS aa
      JOIN filtered_alumni AS fa ON fa.profile_id = aa.alumni_id
      WHERE aa.is_notable
        AND (NOT p_verified_only OR aa.verification_status = 'verified')
    )
  )
  INTO v_result;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_donation_stats(p_year integer)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_result jsonb;
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Administrator access is required'
      USING ERRCODE = '42501';
  END IF;

  SELECT jsonb_build_object(
    'year', p_year,
    'donation_count', count(*),
    'total_amount', COALESCE(sum(d.amount), 0),
    'by_currency', COALESCE(
      (
        SELECT jsonb_object_agg(currency_totals.currency, currency_totals.total_amount)
        FROM (
          SELECT d2.currency::text AS currency, sum(d2.amount) AS total_amount
          FROM public.donations AS d2
          WHERE extract(year FROM d2.donated_at)::integer = p_year
          GROUP BY d2.currency
        ) AS currency_totals
      ),
      '{}'::jsonb
    )
  )
  INTO v_result
  FROM public.donations AS d
  WHERE extract(year FROM d.donated_at)::integer = p_year;

  RETURN v_result;
END;
$$;

CREATE OR REPLACE FUNCTION public.promote_to_admin(p_email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_user_id uuid;
BEGIN
  IF p_email IS NULL OR btrim(p_email) = '' THEN
    RAISE EXCEPTION 'An email address is required';
  END IF;

  SELECT u.id
  INTO v_user_id
  FROM auth.users AS u
  WHERE lower(u.email) = lower(btrim(p_email));

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'No authenticated user exists for that email';
  END IF;

  UPDATE public.profiles
  SET role = 'admin',
      status = 'active'
  WHERE id = v_user_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Profile not found for the authenticated user';
  END IF;
END;
$$;

REVOKE ALL ON FUNCTION public.review_alumni_verification(uuid, text, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.review_alumni_record(text, uuid, text, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_notable(uuid, boolean)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_update_alumni_academic(uuid, uuid, uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_list_users()
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_set_user_status(uuid, text, text)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.start_direct_conversation(uuid)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.unread_counts()
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.get_my_profile()
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_dashboard_counts()
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_yearly_stats(integer, uuid, text, text, boolean, boolean)
  FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.admin_donation_stats(integer)
  FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.review_alumni_verification(uuid, text, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.review_alumni_record(text, uuid, text, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_notable(uuid, boolean)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_update_alumni_academic(uuid, uuid, uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_list_users()
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_set_user_status(uuid, text, text)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.start_direct_conversation(uuid)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.unread_counts()
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_profile()
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_dashboard_counts()
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_yearly_stats(integer, uuid, text, text, boolean, boolean)
  TO authenticated;
GRANT EXECUTE ON FUNCTION public.admin_donation_stats(integer)
  TO authenticated;

REVOKE ALL ON FUNCTION public.promote_to_admin(text)
  FROM PUBLIC, anon, authenticated, service_role;
