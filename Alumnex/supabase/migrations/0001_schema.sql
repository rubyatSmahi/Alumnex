CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  full_name varchar(150) NOT NULL,
  role varchar(10) NOT NULL DEFAULT 'student'
    CHECK (role IN ('student', 'alumni', 'admin')),
  status varchar(10) NOT NULL DEFAULT 'active'
    CHECK (status IN ('active', 'suspended')),
  avatar_path text,
  phone varchar(30),
  bio text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX profiles_role_status_idx ON public.profiles (role, status);

CREATE TABLE public.departments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name varchar(120) NOT NULL UNIQUE,
  code varchar(10) NOT NULL UNIQUE,
  description text,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE public.batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  graduation_year integer NOT NULL UNIQUE
    CHECK (graduation_year BETWEEN 1950 AND 2100),
  batch_name varchar(80) NOT NULL,
  created_at timestamptz DEFAULT now()
);

CREATE TABLE public.student_profiles (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles (id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments (id) ON DELETE RESTRICT,
  student_id varchar(30) NOT NULL UNIQUE,
  current_semester smallint CHECK (current_semester BETWEEN 1 AND 12),
  expected_graduation_year integer,
  skills text[] DEFAULT '{}',
  github_url varchar(255),
  linkedin_url varchar(255),
  resume_path text,
  is_visible_to_alumni boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX student_profiles_department_id_idx
  ON public.student_profiles (department_id);
CREATE INDEX student_profiles_skills_idx
  ON public.student_profiles USING gin (skills);

CREATE TABLE public.alumni_profiles (
  profile_id uuid PRIMARY KEY REFERENCES public.profiles (id) ON DELETE CASCADE,
  department_id uuid NOT NULL REFERENCES public.departments (id) ON DELETE RESTRICT,
  batch_id uuid NOT NULL REFERENCES public.batches (id) ON DELETE RESTRICT,
  current_company varchar(150),
  current_title varchar(150),
  industry varchar(100),
  location varchar(120),
  employment_status varchar(15) NOT NULL DEFAULT 'other'
    CHECK (employment_status IN ('employed', 'self_employed', 'higher_study', 'seeking', 'other')),
  linkedin_url varchar(255),
  website_url varchar(255),
  skills text[] DEFAULT '{}',
  verification_status varchar(10) NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  verified_at timestamptz,
  is_mentor_available boolean NOT NULL DEFAULT false,
  is_public boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX alumni_profiles_batch_id_idx ON public.alumni_profiles (batch_id);
CREATE INDEX alumni_profiles_department_id_idx ON public.alumni_profiles (department_id);
CREATE INDEX alumni_profiles_verification_status_idx
  ON public.alumni_profiles (verification_status);
CREATE INDEX alumni_profiles_employment_status_idx
  ON public.alumni_profiles (employment_status);
CREATE INDEX alumni_profiles_skills_idx ON public.alumni_profiles USING gin (skills);
CREATE INDEX alumni_profiles_current_company_idx
  ON public.alumni_profiles (current_company);

CREATE TABLE public.alumni_verification_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alumni_id uuid NOT NULL
    REFERENCES public.alumni_profiles (profile_id) ON DELETE CASCADE,
  university_id_number varchar(30),
  degree_name varchar(150) NOT NULL,
  certificate_path text NOT NULL,
  status varchar(10) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'approved', 'rejected')),
  admin_notes text,
  reviewed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX alumni_verification_requests_alumni_id_idx
  ON public.alumni_verification_requests (alumni_id);
CREATE INDEX alumni_verification_requests_status_created_at_idx
  ON public.alumni_verification_requests (status, created_at);
CREATE UNIQUE INDEX alumni_verification_requests_one_pending_idx
  ON public.alumni_verification_requests (alumni_id)
  WHERE status = 'pending';

CREATE TABLE public.alumni_employment_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alumni_id uuid NOT NULL
    REFERENCES public.alumni_profiles (profile_id) ON DELETE CASCADE,
  organization varchar(150) NOT NULL,
  job_title varchar(150) NOT NULL,
  industry varchar(100),
  location varchar(120),
  start_date date NOT NULL,
  end_date date CHECK (end_date IS NULL OR end_date >= start_date),
  is_current boolean NOT NULL DEFAULT false
    CHECK (NOT is_current OR end_date IS NULL),
  description text,
  evidence_path text,
  verification_status varchar(10) NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  admin_notes text,
  reviewed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX alumni_employment_history_alumni_start_date_idx
  ON public.alumni_employment_history (alumni_id, start_date DESC);
CREATE UNIQUE INDEX alumni_employment_history_one_current_idx
  ON public.alumni_employment_history (alumni_id)
  WHERE is_current;
CREATE INDEX alumni_employment_history_industry_idx
  ON public.alumni_employment_history (industry);

CREATE TABLE public.alumni_education_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alumni_id uuid NOT NULL
    REFERENCES public.alumni_profiles (profile_id) ON DELETE CASCADE,
  institution varchar(150) NOT NULL,
  degree varchar(120) NOT NULL,
  level varchar(20) NOT NULL
    CHECK (level IN ('bachelors', 'postgrad_diploma', 'masters', 'phd', 'other')),
  field_of_study varchar(120),
  start_year smallint,
  end_year smallint CHECK (end_year IS NULL OR end_year >= start_year),
  is_higher_study boolean GENERATED ALWAYS AS
    (level IN ('postgrad_diploma', 'masters', 'phd')) STORED,
  evidence_path text,
  verification_status varchar(10) NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  admin_notes text,
  reviewed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX alumni_education_history_alumni_id_idx
  ON public.alumni_education_history (alumni_id);
CREATE INDEX alumni_education_history_is_higher_study_idx
  ON public.alumni_education_history (is_higher_study);
CREATE INDEX alumni_education_history_verification_status_idx
  ON public.alumni_education_history (verification_status);

CREATE TABLE public.alumni_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  alumni_id uuid NOT NULL
    REFERENCES public.alumni_profiles (profile_id) ON DELETE CASCADE,
  title varchar(200) NOT NULL,
  description text,
  category varchar(20) NOT NULL DEFAULT 'milestone'
    CHECK (category IN ('award', 'publication', 'certification', 'milestone', 'other')),
  achieved_on date,
  is_notable boolean NOT NULL DEFAULT false,
  verification_status varchar(10) NOT NULL DEFAULT 'pending'
    CHECK (verification_status IN ('pending', 'verified', 'rejected')),
  admin_notes text,
  reviewed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX alumni_achievements_alumni_id_idx ON public.alumni_achievements (alumni_id);
CREATE INDEX alumni_achievements_notable_idx
  ON public.alumni_achievements (is_notable)
  WHERE is_notable;

CREATE TABLE public.jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  posted_by uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  title varchar(200) NOT NULL,
  company varchar(150) NOT NULL,
  workplace_type varchar(10)
    CHECK (workplace_type IN ('On-site', 'Hybrid', 'Remote')),
  job_type varchar(12)
    CHECK (job_type IN ('Full-time', 'Part-time', 'Internship', 'Contract')),
  location varchar(100),
  department_id uuid REFERENCES public.departments (id) ON DELETE SET NULL,
  description text NOT NULL,
  requirements text,
  application_url varchar(255),
  is_active boolean NOT NULL DEFAULT true,
  deadline timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX jobs_active_created_at_idx ON public.jobs (is_active, created_at DESC);
CREATE INDEX jobs_posted_by_idx ON public.jobs (posted_by);
CREATE INDEX jobs_department_id_idx ON public.jobs (department_id);

CREATE TABLE public.job_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  job_id uuid NOT NULL REFERENCES public.jobs (id) ON DELETE RESTRICT,
  applicant_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  resume_path text NOT NULL,
  cover_letter text,
  status varchar(10) NOT NULL DEFAULT 'applied'
    CHECK (status IN ('applied', 'reviewing', 'interview', 'offer', 'rejected', 'withdrawn')),
  notes_by_poster text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE (job_id, applicant_id)
);

CREATE INDEX job_applications_applicant_id_idx
  ON public.job_applications (applicant_id);

CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  created_by uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  title varchar(200) NOT NULL,
  description text,
  event_type varchar(15)
    CHECK (event_type IN ('Alumni Meetup', 'Webinar', 'Workshop', 'Career Fair')),
  event_date timestamptz NOT NULL,
  venue varchar(255),
  banner_path text,
  capacity integer NOT NULL DEFAULT 100 CHECK (capacity > 0),
  registered_count integer NOT NULL DEFAULT 0 CHECK (registered_count >= 0),
  visibility varchar(10) NOT NULL DEFAULT 'members'
    CHECK (visibility IN ('public', 'members')),
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX events_published_event_date_idx ON public.events (is_published, event_date);
CREATE INDEX events_created_by_idx ON public.events (created_by);

CREATE TABLE public.event_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events (id) ON DELETE RESTRICT,
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  ticket_code varchar(20) NOT NULL UNIQUE
    DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 20)),
  attendance_status varchar(10) NOT NULL DEFAULT 'registered'
    CHECK (attendance_status IN ('registered', 'attended', 'cancelled')),
  registered_at timestamptz,
  UNIQUE (event_id, user_id)
);

CREATE INDEX event_registrations_user_id_idx
  ON public.event_registrations (user_id);

CREATE TABLE public.mentorship_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  student_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  mentor_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  topic varchar(150) NOT NULL,
  message text,
  status varchar(10) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending', 'accepted', 'declined', 'cancelled', 'completed')),
  rejection_reason text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  CHECK (student_id <> mentor_id)
);

CREATE UNIQUE INDEX mentorship_requests_one_pending_pair_idx
  ON public.mentorship_requests (student_id, mentor_id)
  WHERE status = 'pending';
CREATE INDEX mentorship_requests_mentor_status_idx
  ON public.mentorship_requests (mentor_id, status);

CREATE TABLE public.conversations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_type varchar(10) NOT NULL
    CHECK (conversation_type IN ('direct', 'mentorship')),
  mentorship_request_id uuid UNIQUE
    REFERENCES public.mentorship_requests (id) ON DELETE SET NULL,
  last_message_at timestamptz,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX conversations_last_message_at_idx
  ON public.conversations (last_message_at DESC);

CREATE TABLE public.conversation_participants (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL
    REFERENCES public.conversations (id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  joined_at timestamptz,
  last_read_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (conversation_id, user_id)
);

CREATE INDEX conversation_participants_user_id_idx
  ON public.conversation_participants (user_id);

CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  conversation_id uuid NOT NULL
    REFERENCES public.conversations (id) ON DELETE CASCADE,
  sender_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  content text NOT NULL
    CHECK (char_length(btrim(content)) BETWEEN 1 AND 4000),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX messages_conversation_created_at_idx
  ON public.messages (conversation_id, created_at);

CREATE TABLE public.notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  title varchar(150) NOT NULL,
  message text,
  type varchar(15) NOT NULL
    CHECK (type IN ('system', 'event', 'job', 'mentorship', 'verification', 'announcement', 'story', 'record')),
  link_url varchar(255),
  is_read boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX notifications_user_read_created_at_idx
  ON public.notifications (user_id, is_read, created_at DESC);

CREATE TABLE public.user_activity_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  action varchar(60) NOT NULL,
  entity_type varchar(40),
  entity_id uuid,
  metadata jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz DEFAULT now()
);

CREATE INDEX user_activity_logs_created_at_idx
  ON public.user_activity_logs (created_at DESC);
CREATE INDEX user_activity_logs_user_action_idx
  ON public.user_activity_logs (user_id, action);

CREATE TABLE public.announcements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  published_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  title varchar(200) NOT NULL,
  content text NOT NULL,
  priority varchar(10) NOT NULL DEFAULT 'normal'
    CHECK (priority IN ('normal', 'important', 'urgent')),
  target_audience varchar(8) NOT NULL DEFAULT 'all'
    CHECK (target_audience IN ('all', 'student', 'alumni')),
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX announcements_active_created_at_idx
  ON public.announcements (is_active, created_at DESC);

CREATE TABLE public.success_stories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id uuid NOT NULL REFERENCES public.profiles (id) ON DELETE CASCADE,
  title varchar(200) NOT NULL,
  slug varchar(220) NOT NULL UNIQUE,
  summary varchar(400),
  content text NOT NULL,
  cover_image_path text,
  status varchar(10) NOT NULL DEFAULT 'draft'
    CHECK (status IN ('draft', 'pending', 'approved', 'rejected', 'published')),
  admin_notes text,
  reviewed_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  published_at timestamptz,
  is_featured boolean NOT NULL DEFAULT false,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX success_stories_status_published_at_idx
  ON public.success_stories (status, published_at DESC);
CREATE INDEX success_stories_author_id_idx
  ON public.success_stories (author_id);

CREATE TABLE public.donations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_id uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  currency char(3) NOT NULL DEFAULT 'BDT',
  purpose varchar(100) NOT NULL DEFAULT 'General fund',
  message text,
  is_anonymous boolean NOT NULL DEFAULT false,
  is_simulated boolean NOT NULL DEFAULT true CHECK (is_simulated),
  reference_code varchar(20) NOT NULL UNIQUE
    DEFAULT upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 20)),
  donated_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

CREATE INDEX donations_donor_donated_at_idx
  ON public.donations (donor_id, donated_at DESC);
CREATE INDEX donations_donated_at_idx ON public.donations (donated_at);

CREATE TABLE public.university_achievements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title varchar(200) NOT NULL,
  description text,
  achievement_date date,
  image_path text,
  is_published boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES public.profiles (id) ON DELETE SET NULL,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

CREATE INDEX university_achievements_published_date_idx
  ON public.university_achievements (is_published, achievement_date DESC);

INSERT INTO public.departments (name, code)
VALUES
  ('Computer Science', 'CSE'),
  ('Electrical Engineering', 'EEE'),
  ('Business', 'BBA'),
  ('Data Science', 'DS'),
  ('Public Health', 'PH'),
  ('Law', 'LAW'),
  ('Architecture', 'ARCH'),
  ('Medicine', 'MED')
ON CONFLICT DO NOTHING;

INSERT INTO public.batches (graduation_year, batch_name)
VALUES
  (2014, '2014'),
  (2015, '2015'),
  (2016, '2016'),
  (2017, '2017'),
  (2018, '2018'),
  (2019, '2019'),
  (2020, '2020'),
  (2021, '2021'),
  (2022, '2022'),
  (2026, '2026'),
  (2027, '2027'),
  (2028, '2028')
ON CONFLICT (graduation_year) DO NOTHING;
