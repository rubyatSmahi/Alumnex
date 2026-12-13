CREATE OR REPLACE FUNCTION public.start_job_application_conversation(p_application_id uuid)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_actor_id uuid := auth.uid();
  v_applicant_id uuid;
  v_poster_id uuid;
  v_status text;
  v_conversation_id uuid;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'An active authenticated user is required'
      USING ERRCODE = '42501';
  END IF;

  SELECT application.applicant_id, job.posted_by, application.status
  INTO v_applicant_id, v_poster_id, v_status
  FROM public.job_applications AS application
  JOIN public.jobs AS job ON job.id = application.job_id
  WHERE application.id = p_application_id;

  IF NOT FOUND OR v_status <> 'offer' THEN
    RAISE EXCEPTION 'A conversation is available only for an offered application'
      USING ERRCODE = '42501';
  END IF;

  IF v_actor_id NOT IN (v_applicant_id, v_poster_id) THEN
    RAISE EXCEPTION 'Only the applicant or job poster may start this conversation'
      USING ERRCODE = '42501';
  END IF;

  IF NOT EXISTS (
    SELECT 1
    FROM public.profiles AS applicant
    WHERE applicant.id = v_applicant_id
      AND applicant.role = 'student'
      AND applicant.status = 'active'
  ) OR NOT EXISTS (
    SELECT 1
    FROM public.profiles AS poster
    WHERE poster.id = v_poster_id
      AND poster.status = 'active'
      AND (
        poster.role = 'admin'
        OR (
          poster.role = 'alumni'
          AND EXISTS (
            SELECT 1
            FROM public.alumni_profiles AS alumni
            WHERE alumni.profile_id = poster.id
              AND alumni.verification_status = 'verified'
          )
        )
      )
  ) THEN
    RAISE EXCEPTION 'Both participants must have active, authorized accounts'
      USING ERRCODE = '42501';
  END IF;

  PERFORM pg_advisory_xact_lock(
    hashtext(LEAST(v_applicant_id::text, v_poster_id::text)),
    hashtext(GREATEST(v_applicant_id::text, v_poster_id::text))
  );

  SELECT conversation.id
  INTO v_conversation_id
  FROM public.conversations AS conversation
  JOIN public.conversation_participants AS applicant
    ON applicant.conversation_id = conversation.id
   AND applicant.user_id = v_applicant_id
  JOIN public.conversation_participants AS poster
    ON poster.conversation_id = conversation.id
   AND poster.user_id = v_poster_id
  WHERE conversation.conversation_type = 'direct'
    AND (
      SELECT count(*)
      FROM public.conversation_participants AS participant
      WHERE participant.conversation_id = conversation.id
    ) = 2
  LIMIT 1;

  IF v_conversation_id IS NULL THEN
    INSERT INTO public.conversations (conversation_type)
    VALUES ('direct')
    RETURNING id INTO v_conversation_id;

    INSERT INTO public.conversation_participants (conversation_id, user_id)
    VALUES (v_conversation_id, v_applicant_id),
           (v_conversation_id, v_poster_id);
  END IF;

  RETURN v_conversation_id;
END;
$$;

REVOKE ALL ON FUNCTION public.start_job_application_conversation(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.start_job_application_conversation(uuid)
  TO authenticated;
