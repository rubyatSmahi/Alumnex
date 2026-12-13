const { loadEnvConfig } = require('@next/env');
const { randomUUID } = require('crypto');
const { createClient } = require('@supabase/supabase-js');

loadEnvConfig(process.cwd());

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const passwords = {
  student: process.env.DEMO_STUDENT_PASSWORD,
  alumni: process.env.DEMO_ALUMNI_PASSWORD,
  admin: process.env.DEMO_ADMIN_PASSWORD,
};

if (!supabaseUrl || !serviceRoleKey || Object.values(passwords).some((password) => !password)) {
  throw new Error('Set NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, and all three DEMO_*_PASSWORD variables in .env.local before running this script.');
}
if (Object.values(passwords).some((password) => password.length < 8)) {
  throw new Error('Each demo password must be at least 8 characters.');
}

const supabase = createClient(supabaseUrl, serviceRoleKey, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const demoAccounts = [
  {
    key: 'student',
    email: process.env.DEMO_STUDENT_EMAIL || 'student@alumnex.demo',
    name: 'Alumnex Demo Student',
    role: 'student',
    password: passwords.student,
    department: 'Computer Science',
    year: 2027,
  },
  {
    key: 'alumni',
    email: process.env.DEMO_ALUMNI_EMAIL || 'alumni@alumnex.demo',
    name: 'Alumnex Demo Alumni',
    role: 'alumni',
    password: passwords.alumni,
    department: 'Computer Science',
    year: 2022,
  },
  {
    key: 'admin',
    email: process.env.DEMO_ADMIN_EMAIL || 'admin@alumnex.demo',
    name: 'Alumnex Demo Admin',
    role: 'student',
    password: passwords.admin,
    department: 'Computer Science',
    year: 2027,
  },
];

const configuredEmails = demoAccounts.map((account) => account.email.toLowerCase());
if (new Set(configuredEmails).size !== configuredEmails.length) {
  throw new Error('Each demo account must use a different email address.');
}

function assertNoError(error, operation) {
  if (error) throw new Error(`${operation}: ${error.message}`);
}

async function findAuthUser(email) {
  for (let page = 1; ; page += 1) {
    const { data, error } = await supabase.auth.admin.listUsers({ page, perPage: 1000 });
    assertNoError(error, 'Unable to list Auth users');
    const match = data.users.find((user) => user.email?.toLowerCase() === email.toLowerCase());
    if (match) return match;
    if (data.users.length < 1000) return null;
  }
}

async function getReferenceId(table, column, value) {
  const { data, error } = await supabase
    .from(table)
    .select('id')
    .eq(column, value)
    .maybeSingle();
  assertNoError(error, `Unable to read ${table} reference data`);
  if (!data) throw new Error(`Missing ${table} reference row: ${value}`);
  return data.id;
}

async function setupAccount(account, departmentId, batchId) {
  const currentUser = await findAuthUser(account.email);
  if (currentUser && currentUser.user_metadata?.alumnex_demo !== true) {
    throw new Error(`The configured ${account.key} email already belongs to a non-demo Auth user; refusing to modify it.`);
  }
  const studentId = currentUser?.user_metadata?.student_id || `STU-${randomUUID().replace(/-/g, '').slice(0, 20)}`;
  const userMetadata = {
    alumnex_demo: true,
    full_name: account.name,
    role: account.role,
    department_id: departmentId,
    batch_id: account.role === 'alumni' ? batchId : null,
    expected_graduation_year: account.role === 'student' ? account.year : null,
    student_id: account.role === 'student' ? studentId : null,
  };

  let user;
  if (currentUser) {
    const { data, error } = await supabase.auth.admin.updateUserById(currentUser.id, {
      password: account.password,
      email_confirm: true,
      user_metadata: userMetadata,
    });
    assertNoError(error, `Unable to update the ${account.key} demo account`);
    user = data.user;
  } else {
    const { data, error } = await supabase.auth.admin.createUser({
      email: account.email,
      password: account.password,
      email_confirm: true,
      user_metadata: userMetadata,
    });
    assertNoError(error, `Unable to create the ${account.key} demo account`);
    user = data.user;
  }

  const { error: profileError } = await supabase.from('profiles').upsert({
    id: user.id,
    full_name: account.name,
    phone: '+1-555-0100',
    bio: `Sample ${account.key} profile for Alumnex testing.`,
  });
  assertNoError(profileError, `Unable to set up the ${account.key} profile`);

  if (account.role === 'alumni') {
    const { error } = await supabase.from('alumni_profiles').upsert({
      profile_id: user.id,
      department_id: departmentId,
      batch_id: batchId,
      current_company: 'Alumnex Demo Labs',
      current_title: 'Community Mentor',
      industry: 'Technology',
      location: 'Dhaka',
      employment_status: 'employed',
      skills: ['mentoring', 'software'],
      verification_status: 'verified',
      verified_at: new Date().toISOString(),
      is_mentor_available: true,
      is_public: true,
    });
    assertNoError(error, 'Unable to set up the alumni demo profile');
  } else {
    const { error } = await supabase.from('student_profiles').upsert({
      profile_id: user.id,
      department_id: departmentId,
      student_id: studentId,
      current_semester: 7,
      expected_graduation_year: account.year,
      skills: ['JavaScript', 'React', 'PostgreSQL'],
      github_url: 'https://github.com/alumnex-demo',
      is_visible_to_alumni: true,
    });
    assertNoError(error, `Unable to set up the ${account.key} student profile`);
  }

  return user.id;
}

async function main() {
  const departmentId = await getReferenceId('departments', 'name', 'Computer Science');
  const studentBatchId = await getReferenceId('batches', 'graduation_year', 2027);
  const alumniBatchId = await getReferenceId('batches', 'graduation_year', 2022);

  for (const account of demoAccounts) {
    const batchId = account.role === 'alumni' ? alumniBatchId : studentBatchId;
    await setupAccount(account, departmentId, batchId);
    console.log(`Ready: ${account.key} account (${account.email})`);
  }

  console.log('The admin login remains a student until the project owner runs promote_to_admin in Supabase SQL Editor.');
  console.log('Demo account passwords are not printed.');
}

main().catch((error) => {
  console.error(error.message || 'Demo account setup failed.');
  process.exitCode = 1;
});
