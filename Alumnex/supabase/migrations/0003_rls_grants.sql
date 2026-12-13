REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM PUBLIC, anon, authenticated;

GRANT USAGE ON SCHEMA public TO anon, authenticated;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.batches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_verification_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_employment_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_education_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.alumni_achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jobs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.job_applications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mentorship_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.conversation_participants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_activity_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.announcements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.success_stories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.university_achievements ENABLE ROW LEVEL SECURITY;

CREATE POLICY profiles_select ON public.profiles
  FOR SELECT TO authenticated
  USING (id = auth.uid() OR public.is_admin() OR public.can_view_profile(id));
CREATE POLICY profiles_update ON public.profiles
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR (id = auth.uid() AND public.is_active_user()))
  WITH CHECK (
    public.is_admin()
    OR (
      id = auth.uid()
      AND role = public.current_role_name()
      AND status = 'active'
      AND (
        avatar_path IS NULL
        OR split_part(avatar_path, '/', 1) = auth.uid()::text
      )
    )
  );
GRANT SELECT (id, full_name, role, status, avatar_path, bio, created_at, updated_at)
  ON public.profiles TO anon, authenticated;
GRANT UPDATE (full_name, phone, bio, avatar_path)
  ON public.profiles TO authenticated;

CREATE POLICY departments_select ON public.departments
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY departments_admin_insert ON public.departments
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY departments_admin_update ON public.departments
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY departments_admin_delete ON public.departments
  FOR DELETE TO authenticated USING (public.is_admin());
GRANT SELECT ON public.departments TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.departments TO authenticated;

CREATE POLICY batches_select ON public.batches
  FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY batches_admin_insert ON public.batches
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY batches_admin_update ON public.batches
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY batches_admin_delete ON public.batches
  FOR DELETE TO authenticated USING (public.is_admin());
GRANT SELECT ON public.batches TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.batches TO authenticated;

CREATE POLICY student_profiles_select ON public.student_profiles
  FOR SELECT TO authenticated
  USING (profile_id = auth.uid() OR public.is_admin() OR public.can_view_profile(profile_id));
CREATE POLICY student_profiles_update ON public.student_profiles
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR (profile_id = auth.uid() AND public.is_active_user()))
  WITH CHECK (
    public.is_admin()
    OR (
      profile_id = auth.uid()
      AND public.is_active_user()
      AND (resume_path IS NULL OR split_part(resume_path, '/', 1) = auth.uid()::text)
    )
  );
GRANT SELECT ON public.student_profiles TO authenticated;
GRANT UPDATE (
  department_id, current_semester, expected_graduation_year, skills,
  github_url, linkedin_url, resume_path, is_visible_to_alumni
) ON public.student_profiles TO authenticated;

CREATE POLICY alumni_profiles_select ON public.alumni_profiles
  FOR SELECT TO authenticated
  USING (
    profile_id = auth.uid()
    OR public.is_admin()
    OR (public.is_active_user() AND verification_status = 'verified')
  );
CREATE POLICY alumni_profiles_update ON public.alumni_profiles
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR (profile_id = auth.uid() AND public.is_active_user()))
  WITH CHECK (public.is_admin() OR (profile_id = auth.uid() AND public.is_active_user()));
GRANT SELECT ON public.alumni_profiles TO authenticated;
GRANT UPDATE (
  location, employment_status, linkedin_url, website_url, skills,
  is_mentor_available, is_public
) ON public.alumni_profiles TO authenticated;

CREATE POLICY alumni_verification_requests_select ON public.alumni_verification_requests
  FOR SELECT TO authenticated
  USING (alumni_id = auth.uid() OR public.is_admin());
CREATE POLICY alumni_verification_requests_insert ON public.alumni_verification_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_active_user()
    AND public.current_role_name() = 'alumni'
    AND alumni_id = auth.uid()
    AND status = 'pending'
    AND split_part(certificate_path, '/', 1) = auth.uid()::text
  );
GRANT SELECT ON public.alumni_verification_requests TO authenticated;
GRANT INSERT (alumni_id, university_id_number, degree_name, certificate_path)
  ON public.alumni_verification_requests TO authenticated;

CREATE POLICY alumni_employment_history_select ON public.alumni_employment_history
  FOR SELECT TO authenticated
  USING (
    alumni_id = auth.uid()
    OR public.is_admin()
    OR (
      public.is_active_user()
      AND EXISTS (
        SELECT 1 FROM public.alumni_profiles AS ap
        WHERE ap.profile_id = alumni_id AND ap.verification_status = 'verified'
      )
    )
  );
CREATE POLICY alumni_employment_history_insert ON public.alumni_employment_history
  FOR INSERT TO authenticated
  WITH CHECK (
    alumni_id = auth.uid()
    AND public.is_active_user()
    AND public.current_role_name() = 'alumni'
    AND (evidence_path IS NULL OR split_part(evidence_path, '/', 1) = auth.uid()::text)
  );
CREATE POLICY alumni_employment_history_update ON public.alumni_employment_history
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR (alumni_id = auth.uid() AND public.is_active_user()))
  WITH CHECK (
    public.is_admin()
    OR (
      alumni_id = auth.uid()
      AND public.is_active_user()
      AND (evidence_path IS NULL OR split_part(evidence_path, '/', 1) = auth.uid()::text)
    )
  );
CREATE POLICY alumni_employment_history_delete ON public.alumni_employment_history
  FOR DELETE TO authenticated
  USING (public.is_admin() OR (alumni_id = auth.uid() AND public.is_active_user()));
GRANT SELECT ON public.alumni_employment_history TO authenticated;
GRANT INSERT (
  alumni_id, organization, job_title, industry, location, start_date, end_date,
  is_current, description, evidence_path
) ON public.alumni_employment_history TO authenticated;
GRANT UPDATE (
  organization, job_title, industry, location, start_date, end_date,
  is_current, description, evidence_path
) ON public.alumni_employment_history TO authenticated;
GRANT DELETE ON public.alumni_employment_history TO authenticated;

CREATE POLICY alumni_education_history_select ON public.alumni_education_history
  FOR SELECT TO authenticated
  USING (
    alumni_id = auth.uid()
    OR public.is_admin()
    OR (
      public.is_active_user()
      AND EXISTS (
        SELECT 1 FROM public.alumni_profiles AS ap
        WHERE ap.profile_id = alumni_id AND ap.verification_status = 'verified'
      )
    )
  );
CREATE POLICY alumni_education_history_insert ON public.alumni_education_history
  FOR INSERT TO authenticated
  WITH CHECK (
    alumni_id = auth.uid()
    AND public.is_active_user()
    AND public.current_role_name() = 'alumni'
    AND (evidence_path IS NULL OR split_part(evidence_path, '/', 1) = auth.uid()::text)
  );
CREATE POLICY alumni_education_history_update ON public.alumni_education_history
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR (alumni_id = auth.uid() AND public.is_active_user()))
  WITH CHECK (
    public.is_admin()
    OR (
      alumni_id = auth.uid()
      AND public.is_active_user()
      AND (evidence_path IS NULL OR split_part(evidence_path, '/', 1) = auth.uid()::text)
    )
  );
CREATE POLICY alumni_education_history_delete ON public.alumni_education_history
  FOR DELETE TO authenticated
  USING (public.is_admin() OR (alumni_id = auth.uid() AND public.is_active_user()));
GRANT SELECT ON public.alumni_education_history TO authenticated;
GRANT INSERT (
  alumni_id, institution, degree, level, field_of_study, start_year, end_year, evidence_path
) ON public.alumni_education_history TO authenticated;
GRANT UPDATE (
  institution, degree, level, field_of_study, start_year, end_year, evidence_path
) ON public.alumni_education_history TO authenticated;
GRANT DELETE ON public.alumni_education_history TO authenticated;

CREATE POLICY alumni_achievements_select ON public.alumni_achievements
  FOR SELECT TO authenticated
  USING (
    alumni_id = auth.uid()
    OR public.is_admin()
    OR (
      public.is_active_user()
      AND EXISTS (
        SELECT 1 FROM public.alumni_profiles AS ap
        WHERE ap.profile_id = alumni_id AND ap.verification_status = 'verified'
      )
    )
  );
CREATE POLICY alumni_achievements_insert ON public.alumni_achievements
  FOR INSERT TO authenticated
  WITH CHECK (
    alumni_id = auth.uid()
    AND public.is_active_user()
    AND public.current_role_name() = 'alumni'
  );
CREATE POLICY alumni_achievements_update ON public.alumni_achievements
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR (alumni_id = auth.uid() AND public.is_active_user()))
  WITH CHECK (public.is_admin() OR (alumni_id = auth.uid() AND public.is_active_user()));
CREATE POLICY alumni_achievements_delete ON public.alumni_achievements
  FOR DELETE TO authenticated
  USING (public.is_admin() OR (alumni_id = auth.uid() AND public.is_active_user()));
GRANT SELECT ON public.alumni_achievements TO authenticated;
GRANT INSERT (alumni_id, title, description, category, achieved_on)
  ON public.alumni_achievements TO authenticated;
GRANT UPDATE (title, description, category, achieved_on)
  ON public.alumni_achievements TO authenticated;
GRANT DELETE ON public.alumni_achievements TO authenticated;

CREATE POLICY jobs_select ON public.jobs
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR posted_by = auth.uid()
    OR (public.is_active_user() AND is_active)
  );
CREATE POLICY jobs_insert ON public.jobs
  FOR INSERT TO authenticated
  WITH CHECK (
    posted_by = auth.uid()
    AND (
      public.is_verified_alumnus()
      OR public.is_admin()
    )
  );
CREATE POLICY jobs_update ON public.jobs
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR (posted_by = auth.uid() AND public.is_active_user()))
  WITH CHECK (public.is_admin() OR (posted_by = auth.uid() AND public.is_active_user()));
CREATE POLICY jobs_delete ON public.jobs
  FOR DELETE TO authenticated
  USING (public.is_admin() OR (posted_by = auth.uid() AND public.is_active_user()));
GRANT SELECT ON public.jobs TO authenticated;
GRANT INSERT (
  posted_by, title, company, workplace_type, job_type, location, department_id,
  description, requirements, application_url, is_active, deadline
) ON public.jobs TO authenticated;
GRANT UPDATE (
  title, company, workplace_type, job_type, location, department_id,
  description, requirements, application_url, is_active, deadline
) ON public.jobs TO authenticated;
GRANT DELETE ON public.jobs TO authenticated;

CREATE POLICY job_applications_select ON public.job_applications
  FOR SELECT TO authenticated
  USING (
    applicant_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.jobs AS j
      WHERE j.id = job_id AND j.posted_by = auth.uid()
    )
  );
CREATE POLICY job_applications_insert ON public.job_applications
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_active_user()
    AND public.current_role_name() = 'student'
    AND applicant_id = auth.uid()
    AND status = 'applied'
    AND split_part(resume_path, '/', 1) = auth.uid()::text
    AND EXISTS (
      SELECT 1 FROM public.jobs AS j
      WHERE j.id = job_id
        AND j.is_active
        AND (j.deadline IS NULL OR j.deadline > now())
    )
  );
CREATE POLICY job_applications_update ON public.job_applications
  FOR UPDATE TO authenticated
  USING (
    public.is_admin()
    OR (
      public.is_active_user()
      AND (
        applicant_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.jobs AS j
          WHERE j.id = job_id AND j.posted_by = auth.uid()
        )
      )
    )
  )
  WITH CHECK (
    public.is_admin()
    OR (
      public.is_active_user()
      AND (
        applicant_id = auth.uid()
        OR EXISTS (
          SELECT 1 FROM public.jobs AS j
          WHERE j.id = job_id AND j.posted_by = auth.uid()
        )
      )
    )
  );
GRANT SELECT ON public.job_applications TO authenticated;
GRANT INSERT (job_id, applicant_id, resume_path, cover_letter)
  ON public.job_applications TO authenticated;
GRANT UPDATE (status, notes_by_poster)
  ON public.job_applications TO authenticated;

CREATE POLICY events_select_public ON public.events
  FOR SELECT TO anon, authenticated
  USING (is_published AND visibility = 'public');
CREATE POLICY events_select_members ON public.events
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR created_by = auth.uid()
    OR (public.is_active_user() AND is_published)
  );
CREATE POLICY events_insert ON public.events
  FOR INSERT TO authenticated
  WITH CHECK (
    created_by = auth.uid()
    AND (public.is_verified_alumnus() OR public.is_admin())
  );
CREATE POLICY events_update ON public.events
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR (created_by = auth.uid() AND public.is_active_user()))
  WITH CHECK (public.is_admin() OR (created_by = auth.uid() AND public.is_active_user()));
CREATE POLICY events_delete ON public.events
  FOR DELETE TO authenticated
  USING (public.is_admin() OR (created_by = auth.uid() AND public.is_active_user()));
GRANT SELECT ON public.events TO anon, authenticated;
GRANT INSERT (
  created_by, title, description, event_type, event_date, venue, banner_path,
  capacity, visibility, is_published
) ON public.events TO authenticated;
GRANT UPDATE (
  title, description, event_type, event_date, venue, banner_path, capacity,
  visibility, is_published
) ON public.events TO authenticated;
GRANT DELETE ON public.events TO authenticated;

CREATE POLICY event_registrations_select ON public.event_registrations
  FOR SELECT TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.events AS e
      WHERE e.id = event_id
        AND e.created_by = auth.uid()
    )
  );
CREATE POLICY event_registrations_insert ON public.event_registrations
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_active_user()
    AND public.current_role_name() IN ('student', 'alumni')
    AND user_id = auth.uid()
    AND attendance_status = 'registered'
    AND EXISTS (
      SELECT 1 FROM public.events AS e
      WHERE e.id = event_id
        AND e.is_published
        AND e.event_date > now()
        AND (e.visibility = 'public' OR public.is_active_user())
    )
  );
CREATE POLICY event_registrations_update ON public.event_registrations
  FOR UPDATE TO authenticated
  USING (
    public.is_admin()
    OR (
      public.is_active_user()
      AND user_id = auth.uid()
      AND attendance_status = 'registered'
    )
    OR EXISTS (
      SELECT 1 FROM public.events AS e
      WHERE e.id = event_id
        AND e.created_by = auth.uid()
        AND public.is_active_user()
    )
  )
  WITH CHECK (
    public.is_admin()
    OR (
      public.is_active_user()
      AND user_id = auth.uid()
      AND attendance_status = 'cancelled'
    )
    OR EXISTS (
      SELECT 1 FROM public.events AS e
      WHERE e.id = event_id
        AND e.created_by = auth.uid()
        AND public.is_active_user()
    )
  );
GRANT SELECT ON public.event_registrations TO authenticated;
GRANT INSERT (event_id, user_id) ON public.event_registrations TO authenticated;
GRANT UPDATE (attendance_status) ON public.event_registrations TO authenticated;

CREATE POLICY mentorship_requests_select ON public.mentorship_requests
  FOR SELECT TO authenticated
  USING (student_id = auth.uid() OR mentor_id = auth.uid() OR public.is_admin());
CREATE POLICY mentorship_requests_insert ON public.mentorship_requests
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_active_user()
    AND public.current_role_name() = 'student'
    AND student_id = auth.uid()
    AND status = 'pending'
  );
CREATE POLICY mentorship_requests_update ON public.mentorship_requests
  FOR UPDATE TO authenticated
  USING (
    public.is_admin()
    OR (
      public.is_active_user()
      AND (student_id = auth.uid() OR mentor_id = auth.uid())
    )
  )
  WITH CHECK (
    public.is_admin()
    OR (
      public.is_active_user()
      AND (student_id = auth.uid() OR mentor_id = auth.uid())
    )
  );
GRANT SELECT ON public.mentorship_requests TO authenticated;
GRANT INSERT (student_id, mentor_id, topic, message)
  ON public.mentorship_requests TO authenticated;
GRANT UPDATE (status, rejection_reason)
  ON public.mentorship_requests TO authenticated;

CREATE POLICY conversations_select ON public.conversations
  FOR SELECT TO authenticated
  USING (public.is_admin() OR public.is_conversation_member(id));
GRANT SELECT ON public.conversations TO authenticated;

CREATE POLICY conversation_participants_select ON public.conversation_participants
  FOR SELECT TO authenticated
  USING (public.is_admin() OR public.is_conversation_member(conversation_id));
CREATE POLICY conversation_participants_update ON public.conversation_participants
  FOR UPDATE TO authenticated
  USING (
    user_id = auth.uid()
    AND public.is_active_user()
    AND public.is_conversation_member(conversation_id)
  )
  WITH CHECK (
    user_id = auth.uid()
    AND public.is_active_user()
    AND public.is_conversation_member(conversation_id)
    AND last_read_at <= now()
  );
GRANT SELECT ON public.conversation_participants TO authenticated;
GRANT UPDATE (last_read_at) ON public.conversation_participants TO authenticated;

CREATE POLICY messages_select ON public.messages
  FOR SELECT TO authenticated
  USING (public.is_admin() OR public.is_conversation_member(conversation_id));
CREATE POLICY messages_insert ON public.messages
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_active_user()
    AND sender_id = auth.uid()
    AND public.is_conversation_member(conversation_id)
  );
CREATE POLICY messages_admin_delete ON public.messages
  FOR DELETE TO authenticated
  USING (public.is_admin());
GRANT SELECT, DELETE ON public.messages TO authenticated;
GRANT INSERT (conversation_id, sender_id, content) ON public.messages TO authenticated;

CREATE POLICY notifications_select ON public.notifications
  FOR SELECT TO authenticated
  USING (user_id = auth.uid());
CREATE POLICY notifications_update ON public.notifications
  FOR UPDATE TO authenticated
  USING (user_id = auth.uid() AND public.is_active_user())
  WITH CHECK (user_id = auth.uid() AND public.is_active_user());
CREATE POLICY notifications_delete ON public.notifications
  FOR DELETE TO authenticated
  USING (user_id = auth.uid() AND public.is_active_user());
GRANT SELECT, DELETE ON public.notifications TO authenticated;
GRANT UPDATE (is_read) ON public.notifications TO authenticated;

CREATE POLICY user_activity_logs_admin_select ON public.user_activity_logs
  FOR SELECT TO authenticated
  USING (public.is_admin());
GRANT SELECT ON public.user_activity_logs TO authenticated;

CREATE POLICY announcements_select ON public.announcements
  FOR SELECT TO authenticated
  USING (
    public.is_admin()
    OR (
      public.is_active_user()
      AND is_active
      AND target_audience IN ('all', public.current_role_name())
    )
  );
CREATE POLICY announcements_admin_insert ON public.announcements
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY announcements_admin_update ON public.announcements
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY announcements_admin_delete ON public.announcements
  FOR DELETE TO authenticated USING (public.is_admin());
GRANT SELECT ON public.announcements TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.announcements TO authenticated;

CREATE POLICY success_stories_select ON public.success_stories
  FOR SELECT TO anon, authenticated
  USING (
    status = 'published'
    OR author_id = auth.uid()
    OR public.is_admin()
  );
CREATE POLICY success_stories_insert ON public.success_stories
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_verified_alumnus()
    AND author_id = auth.uid()
    AND status IN ('draft', 'pending')
    AND (
      cover_image_path IS NULL
      OR (
        split_part(cover_image_path, '/', 1) = 'stories'
        AND split_part(cover_image_path, '/', 2) = auth.uid()::text
      )
    )
  );
CREATE POLICY success_stories_update ON public.success_stories
  FOR UPDATE TO authenticated
  USING (public.is_admin() OR (author_id = auth.uid() AND public.is_active_user()))
  WITH CHECK (
    public.is_admin()
    OR (
      author_id = auth.uid()
      AND public.is_active_user()
      AND status IN ('draft', 'pending')
      AND (
        cover_image_path IS NULL
        OR (
          split_part(cover_image_path, '/', 1) = 'stories'
          AND split_part(cover_image_path, '/', 2) = auth.uid()::text
        )
      )
    )
  );
CREATE POLICY success_stories_delete ON public.success_stories
  FOR DELETE TO authenticated
  USING (
    public.is_admin()
    OR (
      author_id = auth.uid()
      AND public.is_active_user()
      AND status IN ('draft', 'rejected')
    )
  );
GRANT SELECT (
  id, author_id, title, slug, summary, content, cover_image_path,
  status, published_at, is_featured, created_at, updated_at
) ON public.success_stories TO anon, authenticated;
GRANT INSERT (
  author_id, title, slug, summary, content, cover_image_path, status
) ON public.success_stories TO authenticated;
GRANT UPDATE (
  author_id, title, slug, summary, content, cover_image_path, status,
  admin_notes, reviewed_by, reviewed_at, published_at, is_featured
) ON public.success_stories TO authenticated;
GRANT DELETE ON public.success_stories TO authenticated;

CREATE POLICY donations_select ON public.donations
  FOR SELECT TO authenticated
  USING (donor_id = auth.uid() OR public.is_admin());
CREATE POLICY donations_insert ON public.donations
  FOR INSERT TO authenticated
  WITH CHECK (
    public.is_verified_alumnus()
    AND donor_id = auth.uid()
    AND is_simulated
  );
GRANT SELECT ON public.donations TO authenticated;
GRANT INSERT (donor_id, amount, currency, purpose, message, is_anonymous)
  ON public.donations TO authenticated;

CREATE POLICY university_achievements_select_public ON public.university_achievements
  FOR SELECT TO anon, authenticated
  USING (is_published);
CREATE POLICY university_achievements_select_admin ON public.university_achievements
  FOR SELECT TO authenticated
  USING (public.is_admin());
CREATE POLICY university_achievements_admin_insert ON public.university_achievements
  FOR INSERT TO authenticated WITH CHECK (public.is_admin());
CREATE POLICY university_achievements_admin_update ON public.university_achievements
  FOR UPDATE TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());
CREATE POLICY university_achievements_admin_delete ON public.university_achievements
  FOR DELETE TO authenticated USING (public.is_admin());
GRANT SELECT ON public.university_achievements TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.university_achievements TO authenticated;

CREATE VIEW public.public_alumni
WITH (security_barrier = true)
AS
SELECT
  ap.profile_id,
  p.full_name,
  p.avatar_path,
  p.bio,
  d.name AS department,
  b.graduation_year AS batch_year,
  ap.current_company,
  ap.current_title,
  ap.industry,
  ap.location,
  ap.employment_status,
  ap.linkedin_url,
  ap.website_url,
  ap.skills,
  ap.is_mentor_available
FROM public.alumni_profiles AS ap
JOIN public.profiles AS p ON p.id = ap.profile_id
JOIN public.departments AS d ON d.id = ap.department_id
JOIN public.batches AS b ON b.id = ap.batch_id
WHERE p.status = 'active'
  AND ap.verification_status = 'verified'
  AND ap.is_public;

GRANT SELECT ON public.public_alumni TO anon, authenticated;

CREATE VIEW public.admin_profiles
WITH (security_barrier = true)
AS
SELECT *
FROM public.profiles
WHERE public.is_admin();

GRANT SELECT ON public.admin_profiles TO authenticated;

CREATE VIEW public.admin_success_stories
WITH (security_barrier = true)
AS
SELECT *
FROM public.success_stories
WHERE public.is_admin();

GRANT SELECT ON public.admin_success_stories TO authenticated;
