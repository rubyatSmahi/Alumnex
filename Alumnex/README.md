# Alumnex

Alumnex is a university alumni network frontend built with Next.js, React, JavaScript, and CSS. It adapts the original Raft landing-page design into a burgundy-themed alumni community portal.

## Getting started

Install dependencies and run the development server:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to view the app.

## Scripts

- `npm run dev` — start the development server
- `npm run build` — create a production build
- `npm start` — serve the production build
- `npm run lint` — run Next.js lint checks
- `npm run setup:demo-accounts` — create or refresh the three Supabase demo accounts

The application source uses JavaScript and JSX. Public routes live in `src/app`, reusable landing-page components live in `src/components`, and shared helpers live in `src/lib`.

## Supabase Auth setup

1. Copy `.env.example` to `.env.local`. Set `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` from your Supabase project.
2. Also set `SUPABASE_SERVICE_ROLE_KEY` and separate `DEMO_STUDENT_PASSWORD`, `DEMO_ALUMNI_PASSWORD`, and `DEMO_ADMIN_PASSWORD` values (each at least 8 characters). The service-role key is only for the local setup script: never prefix it with `NEXT_PUBLIC_`, share it, or commit `.env.local`. Demo email variables are optional; defaults are in `.env.example`.
3. In Supabase SQL Editor, apply each migration file in this exact order, using the project owner account:
   - `supabase/migrations/0001_schema.sql`
   - `supabase/migrations/0002_functions_triggers.sql`
   - `supabase/migrations/0003_rls_grants.sql`
   - `supabase/migrations/0004_rpcs_admin_bootstrap.sql`
   - `supabase/migrations/0005_storage.sql`
   - `supabase/migrations/0006_seed.sql`
   - `supabase/migrations/0007_donation_review.sql`
   - `supabase/migrations/0008_job_application_conversations.sql`
   - `supabase/migrations/0009_bug_fixes.sql`
4. From the `Alumnex` project directory, run `npm run setup:demo-accounts`. It creates confirmed Student and Alumni accounts with sample profiles, plus an Admin candidate. It is safe to rerun for these marked demo accounts.
5. The Admin candidate is intentionally not promoted by the script. As the project owner, promote it in Supabase SQL Editor:

   ```sql
   select public.promote_to_admin('admin@alumnex.demo');
   ```

   If `DEMO_ADMIN_EMAIL` was customized, use that address instead.
6. Start the app with `npm run dev`, then test at `/login` with each configured email and its matching password:
   - Student → `/student/dashboard`
   - Alumni → `/alumni/dashboard`
   - Admin → `/admin/dashboard`

   Use `DEMO_STUDENT_PASSWORD`, `DEMO_ALUMNI_PASSWORD`, or `DEMO_ADMIN_PASSWORD` respectively, and sign out between tests. The setup script never prints passwords.

New-user email confirmation and password recovery require email delivery to be configured in Supabase Auth, and `/auth/callback` must be allowed as a redirect URL.
