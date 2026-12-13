INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  ('avatars', 'avatars', true, 2097152, ARRAY['image/jpeg', 'image/png', 'image/webp']),
  ('resumes', 'resumes', false, 5242880, ARRAY[
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ]),
  ('verification_documents', 'verification_documents', false, 10485760, ARRAY[
    'application/pdf', 'image/jpeg', 'image/png'
  ]),
  ('event_banners', 'event_banners', true, 5242880, ARRAY[
    'image/jpeg', 'image/png', 'image/webp'
  ]),
  ('public_media', 'public_media', true, 5242880, ARRAY[
    'image/jpeg', 'image/png', 'image/webp'
  ])
ON CONFLICT (id) DO UPDATE
SET name = EXCLUDED.name,
    public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

GRANT USAGE ON SCHEMA storage TO anon, authenticated;

CREATE POLICY avatars_public_read ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'avatars');
CREATE POLICY avatars_owner_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'avatars'
    AND public.is_active_user()
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND cardinality(storage.foldername(name)) = 1
    AND name ~* '^[0-9a-f-]{36}/avatar\.(jpg|jpeg|png|webp)$'
  );
CREATE POLICY avatars_owner_replace ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND public.is_active_user()
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND cardinality(storage.foldername(name)) = 1
  )
  WITH CHECK (
    bucket_id = 'avatars'
    AND public.is_active_user()
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND cardinality(storage.foldername(name)) = 1
    AND name ~* '^[0-9a-f-]{36}/avatar\.(jpg|jpeg|png|webp)$'
  );
CREATE POLICY avatars_owner_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'avatars'
    AND public.is_active_user()
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND cardinality(storage.foldername(name)) = 1
  );

CREATE POLICY resumes_authorized_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'resumes'
    AND (
      public.is_admin()
      OR (
        public.is_active_user()
        AND (
          (
            (storage.foldername(name))[1] = auth.uid()::text
            AND public.current_role_name() = 'student'
          )
          OR EXISTS (
            SELECT 1
            FROM public.job_applications AS ja
            JOIN public.jobs AS j ON j.id = ja.job_id
            WHERE ja.resume_path = name
              AND j.posted_by = auth.uid()
          )
        )
      )
    )
  );
CREATE POLICY resumes_student_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'resumes'
    AND public.is_active_user()
    AND public.current_role_name() = 'student'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND cardinality(storage.foldername(name)) = 1
    AND name ~* '^[0-9a-f-]{36}/[0-9]+-resume\.(pdf|docx)$'
  );
CREATE POLICY resumes_unsubmitted_replace ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'resumes'
    AND public.is_active_user()
    AND public.current_role_name() = 'student'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND NOT EXISTS (
      SELECT 1
      FROM public.job_applications AS ja
      WHERE ja.resume_path = name
    )
  )
  WITH CHECK (
    bucket_id = 'resumes'
    AND public.is_active_user()
    AND public.current_role_name() = 'student'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND cardinality(storage.foldername(name)) = 1
    AND name ~* '^[0-9a-f-]{36}/[0-9]+-resume\.(pdf|docx)$'
    AND NOT EXISTS (
      SELECT 1
      FROM public.job_applications AS ja
      WHERE ja.resume_path = name
    )
  );
CREATE POLICY resumes_owner_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'resumes'
    AND public.is_active_user()
    AND public.current_role_name() = 'student'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY verification_documents_authorized_read ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'verification_documents'
    AND (
      public.is_admin()
      OR (
        public.is_active_user()
        AND public.current_role_name() = 'alumni'
        AND (storage.foldername(name))[1] = auth.uid()::text
      )
    )
  );
CREATE POLICY verification_documents_alumni_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'verification_documents'
    AND public.is_active_user()
    AND public.current_role_name() = 'alumni'
    AND (storage.foldername(name))[1] = auth.uid()::text
    AND cardinality(storage.foldername(name)) = 1
    AND name ~* '^[0-9a-f-]{36}/[0-9]+-[a-z0-9_-]+\.(pdf|jpg|png)$'
  );
CREATE POLICY verification_documents_admin_replace ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'verification_documents' AND public.is_admin())
  WITH CHECK (bucket_id = 'verification_documents' AND public.is_admin());
CREATE POLICY verification_documents_admin_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'verification_documents' AND public.is_admin());

CREATE POLICY event_banners_public_read ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'event_banners');
CREATE POLICY event_banners_creator_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'event_banners'
    AND public.is_active_user()
    AND cardinality(storage.foldername(name)) = 1
    AND name ~* '^[0-9a-f-]{36}/banner\.(jpg|jpeg|png|webp)$'
    AND EXISTS (
      SELECT 1
      FROM public.events AS e
      WHERE e.id::text = (storage.foldername(name))[1]
        AND (e.created_by = auth.uid() OR public.is_admin())
    )
  );
CREATE POLICY event_banners_creator_replace ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'event_banners'
    AND public.is_active_user()
    AND EXISTS (
      SELECT 1
      FROM public.events AS e
      WHERE e.id::text = (storage.foldername(name))[1]
        AND (e.created_by = auth.uid() OR public.is_admin())
    )
  )
  WITH CHECK (
    bucket_id = 'event_banners'
    AND public.is_active_user()
    AND cardinality(storage.foldername(name)) = 1
    AND name ~* '^[0-9a-f-]{36}/banner\.(jpg|jpeg|png|webp)$'
    AND EXISTS (
      SELECT 1
      FROM public.events AS e
      WHERE e.id::text = (storage.foldername(name))[1]
        AND (e.created_by = auth.uid() OR public.is_admin())
    )
  );
CREATE POLICY event_banners_creator_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'event_banners'
    AND public.is_active_user()
    AND EXISTS (
      SELECT 1
      FROM public.events AS e
      WHERE e.id::text = (storage.foldername(name))[1]
        AND (e.created_by = auth.uid() OR public.is_admin())
    )
  );

CREATE POLICY public_media_public_read ON storage.objects
  FOR SELECT TO anon, authenticated
  USING (bucket_id = 'public_media');
CREATE POLICY public_media_authorized_upload ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'public_media'
    AND (
      public.is_admin()
      OR (
        public.is_verified_alumnus()
        AND cardinality(storage.foldername(name)) = 2
        AND (storage.foldername(name))[1] = 'stories'
        AND (storage.foldername(name))[2] = auth.uid()::text
      )
    )
  );
CREATE POLICY public_media_authorized_replace ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'public_media'
    AND (
      public.is_admin()
      OR (
        public.is_verified_alumnus()
        AND cardinality(storage.foldername(name)) = 2
        AND (storage.foldername(name))[1] = 'stories'
        AND (storage.foldername(name))[2] = auth.uid()::text
      )
    )
  )
  WITH CHECK (
    bucket_id = 'public_media'
    AND (
      public.is_admin()
      OR (
        public.is_verified_alumnus()
        AND cardinality(storage.foldername(name)) = 2
        AND (storage.foldername(name))[1] = 'stories'
        AND (storage.foldername(name))[2] = auth.uid()::text
      )
    )
  );
CREATE POLICY public_media_authorized_delete ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'public_media'
    AND (
      public.is_admin()
      OR (
        public.is_verified_alumnus()
        AND cardinality(storage.foldername(name)) = 2
        AND (storage.foldername(name))[1] = 'stories'
        AND (storage.foldername(name))[2] = auth.uid()::text
      )
    )
  );
