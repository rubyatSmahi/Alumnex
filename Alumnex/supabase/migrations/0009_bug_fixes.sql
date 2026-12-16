-- Safe to run once on an existing database. No table or column is added, removed or changed.

-- 1. Missing graduation years
INSERT INTO public.batches (graduation_year, batch_name)
SELECT y, y::text FROM generate_series(2007, 2025) AS y
ON CONFLICT (graduation_year) DO NOTHING;

-- 2. Allow registering again after cancelling
DROP POLICY IF EXISTS event_registrations_update ON public.event_registrations;
CREATE POLICY event_registrations_update ON public.event_registrations
  FOR UPDATE TO authenticated
  USING (
    public.is_admin()
    OR (public.is_active_user() AND user_id = auth.uid()
        AND attendance_status IN ('registered', 'cancelled'))
    OR EXISTS (SELECT 1 FROM public.events AS e
               WHERE e.id = event_id AND e.created_by = auth.uid() AND public.is_active_user())
  )
  WITH CHECK (
    public.is_admin()
    OR (public.is_active_user() AND user_id = auth.uid()
        AND (attendance_status = 'cancelled'
             OR (attendance_status = 'registered' AND public.current_role_name() IN ('student', 'alumni'))))
    OR EXISTS (SELECT 1 FROM public.events AS e
               WHERE e.id = event_id AND e.created_by = auth.uid() AND public.is_active_user())
  );

-- 3. Registration dates were never filled in
ALTER TABLE public.event_registrations ALTER COLUMN registered_at SET DEFAULT now();

-- 4. Applicants keep seeing jobs they applied to after the job closes
CREATE OR REPLACE FUNCTION public.has_applied_to_job(p_job_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT public.is_active_user() AND EXISTS (
    SELECT 1 FROM public.job_applications
    WHERE job_id = p_job_id AND applicant_id = auth.uid()
  );
$$;
REVOKE ALL ON FUNCTION public.has_applied_to_job(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.has_applied_to_job(uuid) TO authenticated;
DROP POLICY IF EXISTS jobs_select_applied ON public.jobs;
CREATE POLICY jobs_select_applied ON public.jobs
  FOR SELECT TO authenticated USING (public.has_applied_to_job(id));

-- 5. Keep poster notes private from applicants while allowing posters and admins to read them.
REVOKE SELECT ON public.job_applications
  FROM PUBLIC, anon, authenticated;
REVOKE SELECT (notes_by_poster) ON public.job_applications
  FROM PUBLIC, anon, authenticated;

GRANT SELECT (
  id, job_id, applicant_id, resume_path, cover_letter, status, created_at, updated_at
) ON public.job_applications TO authenticated;

CREATE OR REPLACE FUNCTION public.get_job_application_poster_notes(
  p_application_id uuid
)
RETURNS text
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = pg_catalog, public, pg_temp
AS $function$
DECLARE
  v_actor_id uuid := auth.uid();
  v_notes text;
BEGIN
  IF v_actor_id IS NULL OR NOT public.is_active_user() THEN
    RAISE EXCEPTION 'An active authenticated user is required'
      USING ERRCODE = '42501';
  END IF;

  SELECT application.notes_by_poster
  INTO v_notes
  FROM public.job_applications AS application
  JOIN public.jobs AS job
    ON job.id = application.job_id
  WHERE application.id = p_application_id
    AND (
      public.is_admin()
      OR (
        public.is_verified_alumnus()
        AND job.posted_by = v_actor_id
        AND application.applicant_id <> v_actor_id
      )
    );

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Not authorized to read application notes'
      USING ERRCODE = '42501';
  END IF;

  RETURN v_notes;
END;
$function$;

REVOKE ALL ON FUNCTION public.get_job_application_poster_notes(uuid)
  FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.get_job_application_poster_notes(uuid)
  TO authenticated;