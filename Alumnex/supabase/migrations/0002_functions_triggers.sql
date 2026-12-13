CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    WHERE p.id = auth.uid()
      AND p.role = 'admin'
      AND p.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_user()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    WHERE p.id = auth.uid()
      AND p.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.current_role_name()
RETURNS text
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT p.role::text
  FROM public.profiles AS p
  WHERE p.id = auth.uid()
    AND p.status = 'active';
$$;

CREATE OR REPLACE FUNCTION public.is_verified_alumnus()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles AS p
    JOIN public.alumni_profiles AS ap ON ap.profile_id = p.id
    WHERE p.id = auth.uid()
      AND p.role = 'alumni'
      AND p.status = 'active'
      AND ap.verification_status = 'verified'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_conversation_member(p_conversation_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT auth.uid() IS NOT NULL
    AND public.is_active_user()
    AND EXISTS (
      SELECT 1
      FROM public.conversation_participants AS cp
      WHERE cp.conversation_id = p_conversation_id
        AND cp.user_id = auth.uid()
    );
$$;

CREATE OR REPLACE FUNCTION public.can_view_profile(p_target_user_id uuid)
RETURNS boolean
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
BEGIN
  IF p_target_user_id IS NULL THEN
    RETURN false;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.profiles AS target
    JOIN public.alumni_profiles AS ap ON ap.profile_id = target.id
    WHERE target.id = p_target_user_id
      AND target.status = 'active'
      AND ap.verification_status = 'verified'
      AND ap.is_public
  ) THEN
    RETURN true;
  END IF;

  IF v_actor_id IS NULL THEN
    RETURN false;
  END IF;

  IF public.is_admin() THEN
    RETURN true;
  END IF;

  IF NOT public.is_active_user() THEN
    RETURN false;
  END IF;

  IF v_actor_id = p_target_user_id THEN
    RETURN true;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.profiles AS target
    JOIN public.alumni_profiles AS ap ON ap.profile_id = target.id
    WHERE target.id = p_target_user_id
      AND target.status = 'active'
      AND ap.verification_status = 'verified'
  ) THEN
    RETURN true;
  END IF;

  IF public.is_verified_alumnus()
     AND EXISTS (
       SELECT 1
       FROM public.profiles AS target
       JOIN public.student_profiles AS sp ON sp.profile_id = target.id
       WHERE target.id = p_target_user_id
         AND target.status = 'active'
         AND sp.is_visible_to_alumni
     ) THEN
    RETURN true;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.job_applications AS ja
    JOIN public.jobs AS j ON j.id = ja.job_id
    WHERE (ja.applicant_id = v_actor_id AND j.posted_by = p_target_user_id)
       OR (ja.applicant_id = p_target_user_id AND j.posted_by = v_actor_id)
  ) THEN
    RETURN true;
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.mentorship_requests AS mr
    WHERE (mr.student_id = v_actor_id AND mr.mentor_id = p_target_user_id)
       OR (mr.student_id = p_target_user_id AND mr.mentor_id = v_actor_id)
  ) THEN
    RETURN true;
  END IF;

  RETURN EXISTS (
    SELECT 1
    FROM public.conversation_participants AS actor_cp
    JOIN public.conversation_participants AS target_cp
      ON target_cp.conversation_id = actor_cp.conversation_id
    WHERE actor_cp.user_id = v_actor_id
      AND target_cp.user_id = p_target_user_id
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.notify(
  p_recipient_id uuid,
  p_type varchar(15),
  p_title varchar(150),
  p_message text,
  p_link_url varchar(255)
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_recipient_id IS NULL OR p_title IS NULL OR p_type IS NULL THEN
    RAISE EXCEPTION 'Notification recipient, type, and title are required';
  END IF;

  INSERT INTO public.notifications (user_id, type, title, message, link_url)
  VALUES (p_recipient_id, p_type, p_title, p_message, p_link_url);
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_admins(
  p_type varchar(15),
  p_title varchar(150),
  p_message text,
  p_link_url varchar(255)
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_admin_id uuid;
BEGIN
  FOR v_admin_id IN
    SELECT p.id
    FROM public.profiles AS p
    WHERE p.role = 'admin'
      AND p.status = 'active'
  LOOP
    PERFORM public.notify(v_admin_id, p_type, p_title, p_message, p_link_url);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.log_activity(
  p_user_id uuid,
  p_action varchar(60),
  p_entity_type varchar(40),
  p_entity_id uuid,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF p_action IS NULL THEN
    RAISE EXCEPTION 'Activity action is required';
  END IF;

  IF p_user_id IS NOT NULL
     AND p_user_id IS DISTINCT FROM auth.uid()
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Cannot log activity for another user'
      USING ERRCODE = '42501';
  END IF;

  INSERT INTO public.user_activity_logs (user_id, action, entity_type, entity_id, metadata)
  VALUES (p_user_id, p_action, p_entity_type, p_entity_id, COALESCE(p_metadata, '{}'::jsonb));
END;
$$;

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_requested_role text := lower(COALESCE(NEW.raw_user_meta_data ->> 'role', 'student'));
  v_role text := CASE
    WHEN lower(COALESCE(NEW.raw_user_meta_data ->> 'role', 'student')) = 'alumni'
      THEN 'alumni'
    ELSE 'student'
  END;
  v_department_id uuid := NULLIF(NEW.raw_user_meta_data ->> 'department_id', '')::uuid;
  v_batch_id uuid := NULLIF(NEW.raw_user_meta_data ->> 'batch_id', '')::uuid;
  v_student_id text := NULLIF(NEW.raw_user_meta_data ->> 'student_id', '');
  v_expected_graduation_year integer := NULLIF(NEW.raw_user_meta_data ->> 'expected_graduation_year', '')::integer;
BEGIN
  IF v_department_id IS NULL THEN
    RAISE EXCEPTION 'A department is required';
  END IF;

  INSERT INTO public.profiles (id, full_name, role)
  VALUES (
    NEW.id,
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', ''),
    v_role
  );

  IF v_requested_role = 'alumni' THEN
    IF v_batch_id IS NULL THEN
      RAISE EXCEPTION 'A graduation batch is required for alumni accounts';
    END IF;

    INSERT INTO public.alumni_profiles (profile_id, department_id, batch_id)
    VALUES (NEW.id, v_department_id, v_batch_id);
  ELSE
    IF v_student_id IS NULL THEN
      RAISE EXCEPTION 'A student ID is required for student accounts';
    END IF;

    INSERT INTO public.student_profiles (
      profile_id, department_id, student_id, expected_graduation_year
    )
    VALUES (NEW.id, v_department_id, v_student_id, v_expected_graduation_year);
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.sync_current_employment()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_alumni_id uuid;
  v_company varchar(150);
  v_title varchar(150);
  v_industry varchar(100);
BEGIN
  IF TG_OP <> 'INSERT' THEN
    v_alumni_id := OLD.alumni_id;

    SELECT eh.organization, eh.job_title, eh.industry
    INTO v_company, v_title, v_industry
    FROM public.alumni_employment_history AS eh
    WHERE eh.alumni_id = v_alumni_id
      AND eh.is_current
    ORDER BY eh.start_date DESC, eh.created_at DESC
    LIMIT 1;

    UPDATE public.alumni_profiles
    SET current_company = v_company,
        current_title = v_title,
        industry = v_industry
    WHERE profile_id = v_alumni_id;
  END IF;

  IF TG_OP <> 'DELETE'
     AND (TG_OP = 'INSERT' OR NEW.alumni_id IS DISTINCT FROM OLD.alumni_id) THEN
    v_alumni_id := NEW.alumni_id;

    SELECT eh.organization, eh.job_title, eh.industry
    INTO v_company, v_title, v_industry
    FROM public.alumni_employment_history AS eh
    WHERE eh.alumni_id = v_alumni_id
      AND eh.is_current
    ORDER BY eh.start_date DESC, eh.created_at DESC
    LIMIT 1;

    UPDATE public.alumni_profiles
    SET current_company = v_company,
        current_title = v_title,
        industry = v_industry
    WHERE profile_id = v_alumni_id;
  ELSIF TG_OP = 'UPDATE' THEN
    v_alumni_id := NEW.alumni_id;

    SELECT eh.organization, eh.job_title, eh.industry
    INTO v_company, v_title, v_industry
    FROM public.alumni_employment_history AS eh
    WHERE eh.alumni_id = v_alumni_id
      AND eh.is_current
    ORDER BY eh.start_date DESC, eh.created_at DESC
    LIMIT 1;

    UPDATE public.alumni_profiles
    SET current_company = v_company,
        current_title = v_title,
        industry = v_industry
    WHERE profile_id = v_alumni_id;
  END IF;

  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.reset_record_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_changed boolean := TG_OP = 'INSERT';
  v_record_title text;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF TG_TABLE_NAME = 'alumni_employment_history' THEN
      v_changed := ROW(
        NEW.organization, NEW.job_title, NEW.industry, NEW.location,
        NEW.start_date, NEW.end_date, NEW.is_current, NEW.description, NEW.evidence_path
      ) IS DISTINCT FROM ROW(
        OLD.organization, OLD.job_title, OLD.industry, OLD.location,
        OLD.start_date, OLD.end_date, OLD.is_current, OLD.description, OLD.evidence_path
      );
      v_record_title := NEW.job_title;
    ELSIF TG_TABLE_NAME = 'alumni_education_history' THEN
      v_changed := ROW(
        NEW.institution, NEW.degree, NEW.level, NEW.field_of_study,
        NEW.start_year, NEW.end_year, NEW.evidence_path
      ) IS DISTINCT FROM ROW(
        OLD.institution, OLD.degree, OLD.level, OLD.field_of_study,
        OLD.start_year, OLD.end_year, OLD.evidence_path
      );
      v_record_title := NEW.degree;
    ELSE
      v_changed := ROW(
        NEW.title, NEW.description, NEW.category, NEW.achieved_on
      ) IS DISTINCT FROM ROW(
        OLD.title, OLD.description, OLD.category, OLD.achieved_on
      );
      v_record_title := NEW.title;
    END IF;
  ELSIF TG_TABLE_NAME = 'alumni_employment_history' THEN
    v_record_title := NEW.job_title;
  ELSIF TG_TABLE_NAME = 'alumni_education_history' THEN
    v_record_title := NEW.degree;
  ELSE
    v_record_title := NEW.title;
  END IF;

  IF NOT v_changed THEN
    RETURN NEW;
  END IF;

  NEW.verification_status := 'pending';
  NEW.admin_notes := NULL;
  NEW.reviewed_by := NULL;
  NEW.reviewed_at := NULL;

  PERFORM public.notify_admins(
    'record',
    'Career record needs review',
    format('%s has a career record pending verification.', v_record_title),
    NULL
  );

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.on_verification_request_insert()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status <> 'pending' THEN
    RAISE EXCEPTION 'Verification requests must begin in pending status';
  END IF;

  UPDATE public.alumni_profiles
  SET verification_status = 'pending',
      verified_at = NULL
  WHERE profile_id = NEW.alumni_id;

  PERFORM public.notify_admins(
    'verification',
    'New alumni verification request',
    'An alumni verification request is awaiting review.',
    NULL
  );

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.validate_mentorship_request()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_student_role text;
  v_student_status text;
  v_mentor_role text;
  v_mentor_status text;
  v_mentor_verification text;
  v_mentor_available boolean;
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF v_actor_id IS NULL OR (v_actor_id <> NEW.student_id AND NOT public.is_admin()) THEN
      RAISE EXCEPTION 'Only the requesting student or an administrator can create this request'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.status <> 'pending' OR NEW.rejection_reason IS NOT NULL THEN
      RAISE EXCEPTION 'Mentorship requests must begin in pending status';
    END IF;
  ELSE
    IF NEW.student_id IS DISTINCT FROM OLD.student_id
       OR NEW.mentor_id IS DISTINCT FROM OLD.mentor_id
       OR NEW.topic IS DISTINCT FROM OLD.topic
       OR NEW.message IS DISTINCT FROM OLD.message
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Mentorship request details cannot be changed';
    END IF;

    IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
      IF NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason THEN
        RAISE EXCEPTION 'A rejection reason can only be set when declining a request';
      END IF;
      RETURN NEW;
    END IF;

    IF public.is_admin() THEN
      RETURN NEW;
    END IF;

    IF v_actor_id = NEW.mentor_id
       AND OLD.status = 'pending'
       AND NEW.status IN ('accepted', 'declined') THEN
      NULL;
    ELSIF v_actor_id = NEW.student_id
       AND OLD.status = 'pending'
       AND NEW.status = 'cancelled' THEN
      IF NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason THEN
        RAISE EXCEPTION 'Students cannot set a rejection reason';
      END IF;
    ELSIF v_actor_id IN (NEW.student_id, NEW.mentor_id)
       AND OLD.status = 'accepted'
       AND NEW.status = 'completed' THEN
      IF NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason THEN
        RAISE EXCEPTION 'A completion cannot set a rejection reason';
      END IF;
    ELSE
      RAISE EXCEPTION 'Invalid mentorship status transition'
        USING ERRCODE = '42501';
    END IF;

    IF NEW.status <> 'declined'
       AND NEW.rejection_reason IS DISTINCT FROM OLD.rejection_reason THEN
      RAISE EXCEPTION 'A rejection reason is only valid for a declined request';
    END IF;
  END IF;

  IF NEW.student_id = NEW.mentor_id THEN
    RAISE EXCEPTION 'A user cannot request mentorship from themselves';
  END IF;

  SELECT p.role, p.status
  INTO v_student_role, v_student_status
  FROM public.profiles AS p
  WHERE p.id = NEW.student_id;

  SELECT p.role, p.status, ap.verification_status, ap.is_mentor_available
  INTO v_mentor_role, v_mentor_status, v_mentor_verification, v_mentor_available
  FROM public.profiles AS p
  JOIN public.alumni_profiles AS ap ON ap.profile_id = p.id
  WHERE p.id = NEW.mentor_id;

  IF v_student_role IS DISTINCT FROM 'student'
     OR v_student_status IS DISTINCT FROM 'active' THEN
    RAISE EXCEPTION 'The requester must be an active student';
  END IF;

  IF v_mentor_role IS DISTINCT FROM 'alumni'
     OR v_mentor_status IS DISTINCT FROM 'active'
     OR v_mentor_verification IS DISTINCT FROM 'verified'
     OR v_mentor_available IS NOT TRUE THEN
    RAISE EXCEPTION 'The mentor must be an active, verified alumnus who is available';
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.on_mentorship_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_conversation_id uuid;
  v_student_name text;
  v_mentor_name text;
BEGIN
  SELECT p.full_name INTO v_student_name
  FROM public.profiles AS p
  WHERE p.id = NEW.student_id;

  SELECT p.full_name INTO v_mentor_name
  FROM public.profiles AS p
  WHERE p.id = NEW.mentor_id;

  IF TG_OP = 'INSERT' THEN
    PERFORM public.notify(
      NEW.mentor_id,
      'mentorship',
      'New mentorship request',
      format('%s sent you a mentorship request.', v_student_name),
      NULL
    );
    RETURN NEW;
  END IF;

  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  IF NEW.status = 'accepted' THEN
    INSERT INTO public.conversations (conversation_type, mentorship_request_id)
    VALUES ('mentorship', NEW.id)
    ON CONFLICT (mentorship_request_id) DO NOTHING
    RETURNING id INTO v_conversation_id;

    IF v_conversation_id IS NULL THEN
      SELECT c.id INTO v_conversation_id
      FROM public.conversations AS c
      WHERE c.mentorship_request_id = NEW.id;
    END IF;

    INSERT INTO public.conversation_participants (conversation_id, user_id)
    VALUES (v_conversation_id, NEW.student_id),
           (v_conversation_id, NEW.mentor_id)
    ON CONFLICT (conversation_id, user_id) DO NOTHING;

    PERFORM public.notify(
      NEW.student_id,
      'mentorship',
      'Mentorship request accepted',
      format('%s accepted your mentorship request.', v_mentor_name),
      NULL
    );
  ELSIF NEW.status = 'declined' THEN
    PERFORM public.notify(
      NEW.student_id,
      'mentorship',
      'Mentorship request declined',
      COALESCE(NEW.rejection_reason, format('%s declined your mentorship request.', v_mentor_name)),
      NULL
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_event_capacity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event public.events%ROWTYPE;
  v_existing_id uuid;
  v_registered_count bigint;
  v_needs_capacity boolean;
BEGIN
  IF TG_OP = 'UPDATE'
     AND (NEW.event_id IS DISTINCT FROM OLD.event_id
       OR NEW.user_id IS DISTINCT FROM OLD.user_id
       OR NEW.ticket_code IS DISTINCT FROM OLD.ticket_code) THEN
    RAISE EXCEPTION 'Event registration identity fields cannot be changed';
  END IF;

  IF TG_OP = 'UPDATE' THEN
    v_existing_id := OLD.id;
  END IF;

  SELECT e.*
  INTO v_event
  FROM public.events AS e
  WHERE e.id = NEW.event_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Event does not exist';
  END IF;

  IF TG_OP = 'INSERT' THEN
    v_needs_capacity := NEW.attendance_status = 'registered';
  ELSE
    v_needs_capacity := NEW.attendance_status = 'registered'
      AND OLD.attendance_status IS DISTINCT FROM 'registered';
  END IF;

  IF v_needs_capacity THEN
    IF NOT v_event.is_published OR v_event.event_date < now() THEN
      RAISE EXCEPTION 'Only published, upcoming events can accept registrations';
    END IF;

    SELECT count(*)
    INTO v_registered_count
    FROM public.event_registrations AS er
    WHERE er.event_id = NEW.event_id
      AND er.attendance_status <> 'cancelled'
      AND er.id IS DISTINCT FROM v_existing_id;

    IF v_registered_count >= v_event.capacity THEN
      RAISE EXCEPTION 'Event is full';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.maintain_event_count()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event_id uuid;
BEGIN
  IF TG_OP <> 'INSERT' THEN
    UPDATE public.events AS e
    SET registered_count = (
      SELECT count(*)::integer
      FROM public.event_registrations AS er
      WHERE er.event_id = OLD.event_id
        AND er.attendance_status <> 'cancelled'
    )
    WHERE e.id = OLD.event_id;
  END IF;

  IF TG_OP <> 'DELETE'
     AND (TG_OP = 'INSERT' OR NEW.event_id IS DISTINCT FROM OLD.event_id) THEN
    v_event_id := NEW.event_id;
    UPDATE public.events AS e
    SET registered_count = (
      SELECT count(*)::integer
      FROM public.event_registrations AS er
      WHERE er.event_id = v_event_id
        AND er.attendance_status <> 'cancelled'
    )
    WHERE e.id = v_event_id;
  ELSIF TG_OP = 'UPDATE' THEN
    UPDATE public.events AS e
    SET registered_count = (
      SELECT count(*)::integer
      FROM public.event_registrations AS er
      WHERE er.event_id = NEW.event_id
        AND er.attendance_status <> 'cancelled'
    )
    WHERE e.id = NEW.event_id;
  END IF;

  RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_event_registration()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_event_title text;
BEGIN
  IF NEW.attendance_status <> 'registered' THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.attendance_status = 'registered' THEN
    RETURN NEW;
  END IF;

  SELECT e.title INTO v_event_title
  FROM public.events AS e
  WHERE e.id = NEW.event_id;

  PERFORM public.notify(
    NEW.user_id,
    'event',
    'Event registration confirmed',
    format('Your registration for %s is confirmed.', v_event_title),
    NULL
  );

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.enforce_application_update()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_job_poster_id uuid;
BEGIN
  IF public.is_admin() THEN
    RETURN NEW;
  END IF;

  IF v_actor_id IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'An active authenticated user is required'
      USING ERRCODE = '42501';
  END IF;

  IF NEW.job_id IS DISTINCT FROM OLD.job_id
     OR NEW.applicant_id IS DISTINCT FROM OLD.applicant_id
     OR NEW.resume_path IS DISTINCT FROM OLD.resume_path
     OR NEW.cover_letter IS DISTINCT FROM OLD.cover_letter
     OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
    RAISE EXCEPTION 'Application identity and submitted content cannot be changed';
  END IF;

  IF OLD.applicant_id = v_actor_id THEN
    IF NEW.notes_by_poster IS DISTINCT FROM OLD.notes_by_poster
       OR (NEW.status IS DISTINCT FROM OLD.status
           AND (NEW.status <> 'withdrawn'
             OR OLD.status NOT IN ('applied', 'reviewing', 'interview'))) THEN
      RAISE EXCEPTION 'Applicants may only withdraw an active application'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  SELECT j.posted_by INTO v_job_poster_id
  FROM public.jobs AS j
  WHERE j.id = OLD.job_id;

  IF v_job_poster_id = v_actor_id THEN
    IF NEW.notes_by_poster IS DISTINCT FROM OLD.notes_by_poster
       OR (NEW.status IS DISTINCT FROM OLD.status
           AND NEW.status NOT IN ('reviewing', 'interview', 'offer', 'rejected')) THEN
      RAISE EXCEPTION 'Job posters may only update application status and notes'
        USING ERRCODE = '42501';
    END IF;
    RETURN NEW;
  END IF;

  RAISE EXCEPTION 'Only the applicant, job poster, or an administrator may update this application'
    USING ERRCODE = '42501';
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_new_application()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_poster_id uuid;
  v_job_title text;
BEGIN
  SELECT j.posted_by, j.title
  INTO v_poster_id, v_job_title
  FROM public.jobs AS j
  WHERE j.id = NEW.job_id;

  PERFORM public.notify(
    v_poster_id,
    'job',
    'New job application',
    format('A new application was submitted for %s.', v_job_title),
    NULL
  );

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_application_status()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF NEW.status IS DISTINCT FROM OLD.status THEN
    PERFORM public.notify(
      NEW.applicant_id,
      'job',
      'Application status updated',
      format('Your application status is now %s.', NEW.status),
      NULL
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.touch_conversation()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  UPDATE public.conversations
  SET last_message_at = GREATEST(COALESCE(last_message_at, NEW.created_at), NEW.created_at)
  WHERE id = NEW.conversation_id;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_announcement()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_recipient_id uuid;
BEGIN
  IF NOT NEW.is_active THEN
    RETURN NEW;
  END IF;

  IF TG_OP = 'UPDATE' AND OLD.is_active THEN
    RETURN NEW;
  END IF;

  FOR v_recipient_id IN
    SELECT p.id
    FROM public.profiles AS p
    WHERE p.status = 'active'
      AND (NEW.target_audience = 'all' OR p.role = NEW.target_audience)
  LOOP
    PERFORM public.notify(
      v_recipient_id,
      'announcement',
      NEW.title,
      NEW.content,
      NULL
    );
  END LOOP;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.story_status_guard()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_content_changed boolean := false;
BEGIN
  IF public.is_admin() THEN
    IF NEW.status = 'published' THEN
      NEW.published_at := COALESCE(NEW.published_at, now());
    ELSE
      NEW.published_at := NULL;
    END IF;
    RETURN NEW;
  END IF;

  IF auth.uid() IS NULL
     OR NOT public.is_verified_alumnus()
     OR NEW.author_id IS DISTINCT FROM auth.uid() THEN
    RAISE EXCEPTION 'Only the verified author or an administrator may change this story'
      USING ERRCODE = '42501';
  END IF;

  IF TG_OP = 'INSERT' THEN
    IF NEW.status NOT IN ('draft', 'pending') OR NEW.is_featured THEN
      RAISE EXCEPTION 'Authors may only create draft or pending stories';
    END IF;
    NEW.published_at := NULL;
    RETURN NEW;
  END IF;

  IF NEW.author_id IS DISTINCT FROM OLD.author_id
     OR NEW.reviewed_by IS DISTINCT FROM OLD.reviewed_by
     OR NEW.reviewed_at IS DISTINCT FROM OLD.reviewed_at
     OR NEW.admin_notes IS DISTINCT FROM OLD.admin_notes
     OR NEW.is_featured IS DISTINCT FROM OLD.is_featured THEN
    RAISE EXCEPTION 'Authors cannot change administrative story fields'
      USING ERRCODE = '42501';
  END IF;

  v_content_changed := ROW(NEW.title, NEW.slug, NEW.summary, NEW.content, NEW.cover_image_path)
    IS DISTINCT FROM ROW(OLD.title, OLD.slug, OLD.summary, OLD.content, OLD.cover_image_path);

  IF OLD.status IN ('approved', 'published') AND v_content_changed THEN
    NEW.status := 'pending';
    NEW.published_at := NULL;
  ELSIF NEW.status NOT IN ('draft', 'pending') THEN
    RAISE EXCEPTION 'Authors may only set draft or pending status'
      USING ERRCODE = '42501';
  ELSE
    NEW.published_at := NULL;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.notify_story_decision()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.status = 'pending' THEN
      PERFORM public.notify_admins(
        'story',
        'Success story submitted',
        'A success story is awaiting review.',
        NULL
      );
    END IF;
    RETURN NEW;
  END IF;

  IF NEW.status IS NOT DISTINCT FROM OLD.status THEN
    RETURN NEW;
  END IF;

  IF NEW.status = 'pending' THEN
    PERFORM public.notify_admins(
      'story',
      'Success story submitted',
      'A success story is awaiting review.',
      NULL
    );
  ELSIF NEW.status IN ('approved', 'rejected', 'published') THEN
    PERFORM public.notify(
      NEW.author_id,
      'story',
      'Success story decision',
      format('Your success story is now %s.', NEW.status),
      NULL
    );
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.log_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  PERFORM public.log_activity(
    NEW.donor_id,
    'donation_created',
    'donations',
    NEW.id,
    jsonb_build_object(
      'amount', NEW.amount,
      'currency', NEW.currency,
      'purpose', NEW.purpose,
      'is_simulated', NEW.is_simulated
    )
  );
  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

CREATE TRIGGER profiles_set_updated_at
BEFORE UPDATE ON public.profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER student_profiles_set_updated_at
BEFORE UPDATE ON public.student_profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER alumni_profiles_set_updated_at
BEFORE UPDATE ON public.alumni_profiles
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER alumni_employment_history_set_updated_at
BEFORE UPDATE ON public.alumni_employment_history
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER alumni_education_history_set_updated_at
BEFORE UPDATE ON public.alumni_education_history
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER alumni_achievements_set_updated_at
BEFORE UPDATE ON public.alumni_achievements
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER jobs_set_updated_at
BEFORE UPDATE ON public.jobs
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER job_applications_set_updated_at
BEFORE UPDATE ON public.job_applications
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER events_set_updated_at
BEFORE UPDATE ON public.events
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER mentorship_requests_set_updated_at
BEFORE UPDATE ON public.mentorship_requests
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER announcements_set_updated_at
BEFORE UPDATE ON public.announcements
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER success_stories_set_updated_at
BEFORE UPDATE ON public.success_stories
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER university_achievements_set_updated_at
BEFORE UPDATE ON public.university_achievements
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER alumni_employment_history_reset_verification
BEFORE INSERT OR UPDATE ON public.alumni_employment_history
FOR EACH ROW EXECUTE FUNCTION public.reset_record_verification();

CREATE TRIGGER alumni_education_history_reset_verification
BEFORE INSERT OR UPDATE ON public.alumni_education_history
FOR EACH ROW EXECUTE FUNCTION public.reset_record_verification();

CREATE TRIGGER alumni_achievements_reset_verification
BEFORE INSERT OR UPDATE ON public.alumni_achievements
FOR EACH ROW EXECUTE FUNCTION public.reset_record_verification();

CREATE TRIGGER alumni_employment_history_sync_current
AFTER INSERT OR UPDATE OR DELETE ON public.alumni_employment_history
FOR EACH ROW EXECUTE FUNCTION public.sync_current_employment();

CREATE TRIGGER alumni_verification_requests_notify_admins
AFTER INSERT ON public.alumni_verification_requests
FOR EACH ROW EXECUTE FUNCTION public.on_verification_request_insert();

CREATE TRIGGER mentorship_requests_validate
BEFORE INSERT OR UPDATE ON public.mentorship_requests
FOR EACH ROW EXECUTE FUNCTION public.validate_mentorship_request();

CREATE TRIGGER mentorship_requests_status
AFTER INSERT OR UPDATE ON public.mentorship_requests
FOR EACH ROW EXECUTE FUNCTION public.on_mentorship_status();

CREATE TRIGGER event_registrations_enforce_capacity
BEFORE INSERT OR UPDATE ON public.event_registrations
FOR EACH ROW EXECUTE FUNCTION public.enforce_event_capacity();

CREATE TRIGGER event_registrations_maintain_count
AFTER INSERT OR UPDATE OR DELETE ON public.event_registrations
FOR EACH ROW EXECUTE FUNCTION public.maintain_event_count();

CREATE TRIGGER event_registrations_notify
AFTER INSERT OR UPDATE ON public.event_registrations
FOR EACH ROW EXECUTE FUNCTION public.notify_event_registration();

CREATE TRIGGER job_applications_enforce_update
BEFORE UPDATE ON public.job_applications
FOR EACH ROW EXECUTE FUNCTION public.enforce_application_update();

CREATE TRIGGER job_applications_notify_new
AFTER INSERT ON public.job_applications
FOR EACH ROW EXECUTE FUNCTION public.notify_new_application();

CREATE TRIGGER job_applications_notify_status
AFTER UPDATE ON public.job_applications
FOR EACH ROW EXECUTE FUNCTION public.notify_application_status();

CREATE TRIGGER messages_touch_conversation
AFTER INSERT ON public.messages
FOR EACH ROW EXECUTE FUNCTION public.touch_conversation();

CREATE TRIGGER announcements_notify
AFTER INSERT OR UPDATE ON public.announcements
FOR EACH ROW EXECUTE FUNCTION public.notify_announcement();

CREATE TRIGGER success_stories_status_guard
BEFORE INSERT OR UPDATE ON public.success_stories
FOR EACH ROW EXECUTE FUNCTION public.story_status_guard();

CREATE TRIGGER success_stories_notify_decision
AFTER INSERT OR UPDATE ON public.success_stories
FOR EACH ROW EXECUTE FUNCTION public.notify_story_decision();

CREATE TRIGGER donations_log_activity
AFTER INSERT ON public.donations
FOR EACH ROW EXECUTE FUNCTION public.log_activity();

REVOKE ALL ON FUNCTION public.is_admin() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_active_user() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.current_role_name() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_verified_alumnus() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_view_profile(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_conversation_member(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_admin() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_active_user() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.current_role_name() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_verified_alumnus() TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.can_view_profile(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.is_conversation_member(uuid) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.notify(uuid, varchar, varchar, text, varchar)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_admins(varchar, varchar, text, varchar)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_activity(uuid, varchar, varchar, uuid, jsonb)
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.log_activity()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.set_updated_at()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_current_employment()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reset_record_verification()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.on_verification_request_insert()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.validate_mentorship_request()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.on_mentorship_status()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_event_capacity()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.maintain_event_count()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_event_registration()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enforce_application_update()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_new_application()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_application_status()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.touch_conversation()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_announcement()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.story_status_guard()
  FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.notify_story_decision()
  FROM PUBLIC, anon, authenticated;
