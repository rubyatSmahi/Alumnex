export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[character]));
}

export function unescapeHtml(value) {
  const entities = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };
  return String(value ?? '').replace(/&(amp|lt|gt|quot|#39);/g, entity => entities[entity]);
}

// A cancelled registration keeps its row, so it is re-activated instead of inserted again.
export async function registerForEvent(supabase, eventId, userId) {
  const revived = assertResult(await supabase.from('event_registrations')
    .update({ attendance_status: 'registered' })
    .eq('event_id', eventId)
    .eq('user_id', userId)
    .eq('attendance_status', 'cancelled')
    .select('id'), 'Unable to register');
  if (revived.length) return;
  assertResult(await supabase.from('event_registrations')
    .insert({ event_id: eventId, user_id: userId }), 'Unable to register');
}

export function normalizeId(value) {
  return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

function assertResult(result, action) {
  if (result.error) throw new Error(`${action}: ${result.error.message}`);
  return result.data;
}

async function rows(query, action) {
  return assertResult(await query, action) || [];
}

async function currentProfile(supabase) {
  const profile = assertResult(
    await supabase.rpc('get_my_profile'),
    'Unable to load your profile',
  );
  if (!profile) throw new Error('Unable to load your profile: no profile was found.');
  return profile;
}

async function currentUser(supabase) {
  const { data, error } = await supabase.auth.getUser();
  if (error && error.name !== 'AuthSessionMissingError') {
    throw new Error(`Unable to verify the current user: ${error.message}`);
  }
  if (!data.user) throw new Error('Your session has expired. Sign in again.');
  return data.user;
}

function displayDate(value) {
  if (!value) return '';
  return new Date(value).toLocaleDateString('en', { month: 'short', day: 'numeric' });
}

function relativeDate(value) {
  if (!value) return '';
  const days = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 86400000));
  if (days === 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return `${days} days ago`;
  return displayDate(value);
}

function publicAvatar(supabase, path) {
  if (!path) return null;
  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  return data.publicUrl;
}

async function loadConversations(supabase, userId) {
  const currentUserId = normalizeId(userId);
  const ownParticipants = await rows(
    supabase.from('conversation_participants')
      .select('conversation_id, last_read_at')
      .eq('user_id', userId),
    'Unable to load your conversations'
  );
  const conversationIds = ownParticipants.map(row => normalizeId(row.conversation_id)).filter(Boolean);
  if (!conversationIds.length) return [];

  const [conversations, participants, messages] = await Promise.all([
    rows(
      supabase.from('conversations')
        .select('id, conversation_type, last_message_at')
        .in('id', conversationIds)
        .order('last_message_at', { ascending: false, nullsFirst: false }),
      'Unable to load conversations'
    ),
    rows(
      supabase.from('conversation_participants')
        .select('conversation_id, user_id')
        .in('conversation_id', conversationIds),
      'Unable to load conversation participants'
    ),
    rows(
      supabase.from('messages')
        .select('id, conversation_id, sender_id, content, created_at')
        .in('conversation_id', conversationIds)
        .order('created_at', { ascending: false })
        .limit(1000),
      'Unable to load messages'
    ).then(list => list.reverse()),
  ]);
  const otherIds = [...new Set(participants
    .map(row => normalizeId(row.user_id))
    .filter(id => id && id !== currentUserId))];
  const [profiles, alumniProfiles] = otherIds.length
    ? await Promise.all([
      rows(
        supabase.from('profiles')
          .select('id, full_name, role')
          .in('id', otherIds),
        'Unable to load conversation profiles'
      ),
      rows(
        supabase.from('alumni_profiles')
          .select('profile_id, current_company, current_title')
          .in('profile_id', otherIds),
        'Unable to load alumni conversation details'
      ),
    ])
    : [[], []];
  const profileById = new Map(profiles.map(profile => [normalizeId(profile.id), profile]));
  const alumniById = new Map(alumniProfiles.map(profile => [normalizeId(profile.profile_id), profile]));
  const readAtById = new Map(ownParticipants.map(row => [normalizeId(row.conversation_id), row.last_read_at]));
  const participantsByConversation = new Map();
  for (const participant of participants) {
    const conversationId = normalizeId(participant.conversation_id);
    const participantId = normalizeId(participant.user_id);
    if (!conversationId || !participantId) continue;
    const list = participantsByConversation.get(conversationId) || [];
    list.push(participantId);
    participantsByConversation.set(conversationId, list);
  }
  const messagesByConversation = new Map();
  for (const message of messages) {
    const conversationId = normalizeId(message.conversation_id);
    if (!conversationId) continue;
    const list = messagesByConversation.get(conversationId) || [];
    list.push({
      me: normalizeId(message.sender_id) === currentUserId ? 1 : 0,
      t: escapeHtml(message.content),
      time: displayDate(message.created_at),
    });
    messagesByConversation.set(conversationId, list);
  }

  return conversations.flatMap(conversation => {
    const conversationId = normalizeId(conversation.id);
    const otherId = (participantsByConversation.get(conversationId) || [])
      .find(id => id !== currentUserId);
    if (!conversationId || !otherId) return [];
    const profile = profileById.get(otherId);
    const alumni = alumniById.get(otherId);
    const lastReadAt = readAtById.get(conversationId);
    const conversationMessages = messagesByConversation.get(conversationId) || [];
    const unread = messages.filter(message =>
      normalizeId(message.conversation_id) === conversationId
      && normalizeId(message.sender_id) !== currentUserId
      && lastReadAt
      && new Date(message.created_at) > new Date(lastReadAt)
    ).length;
    return [{
      id: conversationId,
      p: otherId,
      a: otherId,
      unread,
      name: escapeHtml(profile?.full_name || 'Alumnex member'),
      role: profile?.role || '',
      company: escapeHtml(alumni?.current_company || ''),
      title: escapeHtml(alumni?.current_title || ''),
      m: conversationMessages,
    }];
  });
}

function notificationsForRole(rowsForUser, role) {
  const allowedTabs = new Set(role === 'student'
    ? ['dashboard', 'profile', 'alumni', 'mentorship', 'jobs', 'applications', 'messages', 'events', 'notifications']
    : ['dashboard', 'profile', 'career', 'mentorship', 'jobs', 'events', 'donations', 'messages', 'notifications']);
  return rowsForUser.map(notification => {
    const path = String(notification.link_url || '').split(/[?#]/)[0];
    const tab = path.startsWith(`/${role}/`) ? path.split('/')[2] : '';
    return {
      id: notification.id,
      t: escapeHtml(notification.title),
      m: escapeHtml(notification.message),
      time: relativeDate(notification.created_at),
      read: notification.is_read,
      to: allowedTabs.has(tab) ? tab : 'notifications',
    };
  });
}

export async function loadStudentDashboard(supabase) {
  const user = await currentUser(supabase);
  const [profile, student, departments, alumniRows, jobs, applications, requests, events, registrations, notifications] = await Promise.all([
    currentProfile(supabase),
    rows(supabase.from('student_profiles')
      .select('profile_id, department_id, student_id, current_semester, expected_graduation_year, skills, github_url, linkedin_url, resume_path, is_visible_to_alumni')
      .eq('profile_id', user.id)
      .single(), 'Unable to load your student profile'),
    rows(supabase.from('departments').select('id, name'), 'Unable to load departments'),
    rows(supabase.from('alumni_profiles')
      .select('profile_id, department_id, batch_id, current_company, current_title, location, skills, is_mentor_available, is_public')
      .eq('verification_status', 'verified')
      .order('current_company')
      .limit(500), 'Unable to load alumni'),
    rows(supabase.from('jobs')
      .select('id, posted_by, title, company, job_type, workplace_type, location, department_id, description, requirements, application_url, is_active, deadline, created_at')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(500), 'Unable to load jobs'),
    rows(supabase.from('job_applications')
      .select('id, job_id, status, created_at, cover_letter, resume_path')
      .eq('applicant_id', user.id)
      .order('created_at', { ascending: false }), 'Unable to load your applications'),
    rows(supabase.from('mentorship_requests')
      .select('id, mentor_id, topic, message, status, created_at')
      .eq('student_id', user.id)
      .order('created_at', { ascending: false }), 'Unable to load mentorship requests'),
    rows(supabase.from('events')
      .select('id, title, event_date, venue, capacity, registered_count, event_type, banner_path')
      .eq('is_published', true)
      .gte('event_date', new Date().toISOString())
      .order('event_date')
      .limit(500), 'Unable to load events'),
    rows(supabase.from('event_registrations')
      .select('event_id, attendance_status')
      .eq('user_id', user.id), 'Unable to load your event registrations'),
    rows(supabase.from('notifications')
      .select('id, title, message, link_url, is_read, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100), 'Unable to load notifications'),
  ]);
  const batchIds = [...new Set(alumniRows.map(row => normalizeId(row.batch_id)).filter(Boolean))];
  const userIds = [...new Set([
    ...alumniRows.map(row => row.profile_id),
    ...jobs.map(row => row.posted_by),
    ...requests.map(row => row.mentor_id),
  ].map(normalizeId).filter(Boolean))];
  const [batches, profiles, conversations] = await Promise.all([
    batchIds.length
      ? rows(supabase.from('batches').select('id, graduation_year').in('id', batchIds), 'Unable to load graduation batches')
      : [],
    userIds.length
      ? rows(supabase.from('profiles').select('id, full_name, avatar_path, role').in('id', userIds), 'Unable to load member profiles')
      : [],
    loadConversations(supabase, user.id),
  ]);
  const openJobIds = new Set(jobs.map(row => normalizeId(row.id)));
  const closedJobIds = applications.map(row => row.job_id).filter(id => !openJobIds.has(normalizeId(id)));
  const closedJobs = closedJobIds.length
    ? await rows(supabase.from('jobs')
      .select('id, posted_by, title, company, job_type, workplace_type, location, department_id, description, requirements, application_url, is_active, deadline, created_at')
      .in('id', closedJobIds), 'Unable to load applied jobs')
    : [];
  const departmentById = new Map(departments.map(row => [normalizeId(row.id), row.name]));
  const batchById = new Map(batches.map(row => [normalizeId(row.id), row.graduation_year]));
  const profileById = new Map(profiles.map(row => [normalizeId(row.id), row]));
  const alumniById = new Map(alumniRows.map(row => [normalizeId(row.profile_id), row]));
  const jobById = new Map(jobs.map(row => [normalizeId(row.id), row]));
  const registrationsById = new Map(registrations.map(row => [normalizeId(row.event_id), row.attendance_status]));
  const alumni = alumniRows.map(row => {
    const member = profileById.get(normalizeId(row.profile_id));
    return {
      id: normalizeId(row.profile_id),
      name: escapeHtml(member?.full_name || 'Alumnex member'),
      role: 'Alumni',
      co: escapeHtml(row.current_company || 'Alumni'),
      title: escapeHtml(row.current_title || ''),
      dept: escapeHtml(departmentById.get(normalizeId(row.department_id)) || ''),
      batch: batchById.get(normalizeId(row.batch_id)) || '',
      city: escapeHtml(row.location || ''),
      tags: (row.skills || []).map(escapeHtml),
      photo: publicAvatar(supabase, member?.avatar_path),
      mentor: row.is_mentor_available,
    };
  });
  const jobView = row => ({
    id: normalizeId(row.id),
    t: escapeHtml(row.title),
    co: escapeHtml(row.company),
    type: escapeHtml(row.job_type || ''),
    loc: escapeHtml(row.location || row.workplace_type || ''),
    dept: escapeHtml(departmentById.get(normalizeId(row.department_id)) || ''),
    posted: relativeDate(row.created_at),
    by: normalizeId(row.posted_by),
    desc: escapeHtml(row.description || ''),
    requirements: escapeHtml(row.requirements || ''),
    link: row.application_url,
    deadline: row.deadline,
  });
  const appStatus = {
    applied: 'Applied',
    reviewing: 'Review',
    interview: 'Interview',
    offer: 'Offer',
    rejected: 'Rejected',
    withdrawn: 'Withdrawn',
  };
  return {
    user,
    me: {
      id: user.id,
      name: escapeHtml(profile.full_name),
      dept: escapeHtml(departmentById.get(normalizeId(student.department_id)) || ''),
      departmentId: normalizeId(student.department_id),
      batch: student.expected_graduation_year || '',
      email: escapeHtml(user.email || ''),
      phone: escapeHtml(profile.phone || ''),
      bio: escapeHtml(profile.bio || ''),
      skills: student.skills || [],
      vis: student.is_visible_to_alumni,
      resumePath: student.resume_path,
    },
    departments,
    alumni,
    jobs: jobs.map(jobView),
    closedJobs: closedJobs.map(jobView),
    apps: applications.map(row => ({
      id: normalizeId(row.id),
      job: normalizeId(row.job_id),
      status: appStatus[row.status] || escapeHtml(row.status),
      date: displayDate(row.created_at),
      coverLetter: escapeHtml(row.cover_letter || ''),
      resumePath: row.resume_path,
    })),
    reqs: requests.map(row => ({
      id: normalizeId(row.id),
      a: normalizeId(row.mentor_id),
      topic: escapeHtml(row.topic),
      message: escapeHtml(row.message || ''),
      status: row.status.charAt(0).toUpperCase() + row.status.slice(1),
      date: displayDate(row.created_at),
    })),
    events: events.map(row => ({
      id: normalizeId(row.id),
      d: row.event_date,
      t: escapeHtml(row.title),
      v: escapeHtml(row.venue || ''),
      cap: row.capacity,
      reg: row.registered_count,
      mine: registrationsById.get(normalizeId(row.id)) === 'registered',
      attended: registrationsById.get(normalizeId(row.id)) === 'attended',
    })),
    notes: notificationsForRole(notifications, 'student'),
    conv: conversations,
    profiles: profileById,
    alumniById,
    jobsById: new Map(jobs.map(row => [normalizeId(row.id), row])),
  };
}

export async function loadAlumniDashboard(supabase) {
  const user = await currentUser(supabase);
  const [profile, alumniProfile, departments, batches, employment, education, achievements, requests, jobs, applications, events, registrations, donations, notifications] = await Promise.all([
    currentProfile(supabase),
    rows(supabase.from('alumni_profiles')
      .select('profile_id, department_id, batch_id, current_company, current_title, industry, location, employment_status, linkedin_url, website_url, skills, verification_status, verified_at, is_mentor_available, is_public')
      .eq('profile_id', user.id)
      .single(), 'Unable to load your alumni profile'),
    rows(supabase.from('departments').select('id, name'), 'Unable to load departments'),
    rows(supabase.from('batches').select('id, graduation_year'), 'Unable to load graduation batches'),
    rows(supabase.from('alumni_employment_history')
      .select('id, alumni_id, organization, job_title, industry, location, start_date, end_date, is_current, description, verification_status')
      .eq('alumni_id', user.id)
      .order('start_date', { ascending: false }), 'Unable to load career history'),
    rows(supabase.from('alumni_education_history')
      .select('id, institution, degree, level, field_of_study, start_year, end_year, verification_status')
      .eq('alumni_id', user.id)
      .order('end_year', { ascending: false }), 'Unable to load education history'),
    rows(supabase.from('alumni_achievements')
      .select('id, title, description, category, achieved_on, verification_status, is_notable')
      .eq('alumni_id', user.id)
      .order('achieved_on', { ascending: false, nullsFirst: false }), 'Unable to load achievements'),
    rows(supabase.from('mentorship_requests')
      .select('id, student_id, topic, message, status, created_at')
      .eq('mentor_id', user.id)
      .order('created_at', { ascending: false }), 'Unable to load mentorship requests'),
    rows(supabase.from('jobs')
      .select('id, posted_by, title, company, job_type, workplace_type, location, department_id, description, requirements, application_url, is_active, deadline, created_at')
      .order('created_at', { ascending: false })
      .limit(500), 'Unable to load jobs'),
    rows(supabase.from('job_applications')
      .select('id, job_id, applicant_id, status, created_at, cover_letter, resume_path'), 'Unable to load applications'),
    rows(supabase.from('events')
      .select('id, title, event_date, venue, capacity, registered_count, event_type, banner_path')
      .eq('is_published', true)
      .order('event_date')
      .limit(500), 'Unable to load events'),
    rows(supabase.from('event_registrations')
      .select('event_id, attendance_status')
      .eq('user_id', user.id), 'Unable to load your event registrations'),
    rows(supabase.from('donations')
      .select('id, amount, currency, purpose, message, is_anonymous, donated_at, reference_code, status, admin_notes')
      .eq('donor_id', user.id)
      .eq('is_anonymous', false)
      .order('donated_at', { ascending: false }), 'Unable to load your donation records'),
    rows(supabase.from('notifications')
      .select('id, title, message, link_url, is_read, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(100), 'Unable to load notifications'),
  ]);
  const profileIds = [...new Set([
    user.id,
    ...requests.map(row => row.student_id),
    ...jobs.map(row => row.posted_by),
    ...applications.map(row => row.applicant_id),
  ].map(normalizeId).filter(Boolean))];
  const [profiles, conversations] = await Promise.all([
    rows(supabase.from('profiles').select('id, full_name, role, avatar_path').in('id', profileIds), 'Unable to load member profiles'),
    loadConversations(supabase, user.id),
  ]);
  const profileById = new Map(profiles.map(row => [normalizeId(row.id), row]));
  const departmentById = new Map(departments.map(row => [normalizeId(row.id), row.name]));
  const batchById = new Map(batches.map(row => [normalizeId(row.id), row.graduation_year]));
  const jobById = new Map(jobs.map(row => [normalizeId(row.id), row]));
  const applicationsByJob = new Map();
  for (const application of applications) {
    const jobId = normalizeId(application.job_id);
    if (!jobId) continue;
    const list = applicationsByJob.get(jobId) || [];
    list.push(application);
    applicationsByJob.set(jobId, list);
  }
  const profileLabels = Object.create(null);
  for (const member of profiles) {
    const memberId = normalizeId(member.id);
    const alumniEntry = employment.find(row => normalizeId(row.alumni_id) === memberId);
    profileLabels[memberId] = [
      escapeHtml(member.full_name || 'Alumnex member'),
      escapeHtml(member.role === 'alumni'
        ? [alumniEntry?.job_title, alumniEntry?.organization].filter(Boolean).join(', ')
        : member.role || ''),
    ];
  }
  for (const application of applications) {
    const applicantId = normalizeId(application.applicant_id);
    if (applicantId && !profileLabels[applicantId]) {
      profileLabels[applicantId] = ['Student applicant', 'Student'];
    }
  }
  const statusLabel = {
    applied: 'New',
    reviewing: 'Shortlisted',
    interview: 'Interview',
    offer: 'Offer',
    rejected: 'Rejected',
    withdrawn: 'Withdrawn',
  };
  const jobView = row => ({
    id: row.id,
    t: escapeHtml(row.title),
    co: escapeHtml(row.company),
    type: escapeHtml(row.job_type || ''),
    loc: escapeHtml(row.location || row.workplace_type || ''),
    desc: escapeHtml(row.description || ''),
    requirements: escapeHtml(row.requirements || ''),
    status: row.is_active ? 'Open' : 'Closed',
    posted: relativeDate(row.created_at),
    deadline: row.deadline,
    applications: applicationsByJob.get(normalizeId(row.id)) || [],
    ap: (applicationsByJob.get(normalizeId(row.id)) || []).map(application => ({
      id: normalizeId(application.id),
      s: normalizeId(application.applicant_id),
      st: statusLabel[application.status] || escapeHtml(application.status),
      resumePath: application.resume_path,
      coverLetter: escapeHtml(application.cover_letter || ''),
    })),
  });
  const allJobViews = jobs.map(jobView);
  const convProfiles = new Map(conversations.map(conversation => [
    normalizeId(conversation.p),
    profileLabels[normalizeId(conversation.p)] || [conversation.name, conversation.role],
  ]));
  for (const conversation of conversations) {
    const participantId = normalizeId(conversation.p);
    if (participantId) profileLabels[participantId] = convProfiles.get(participantId);
  }
  const employmentView = employment.filter(row => !row.is_current).map(row => ({
    id: row.id,
    t: escapeHtml(row.job_title),
    co: escapeHtml(row.organization),
    y: `${new Date(row.start_date).getFullYear()}${row.end_date ? ` – ${new Date(row.end_date).getFullYear()}` : ''}`,
    d: escapeHtml(row.description || ''),
    startDate: row.start_date,
    endDate: row.end_date,
  }));
  const currentEmployment = employment.find(row => row.is_current);
  const educationView = education.map(row => ({
    id: row.id,
    d: escapeHtml([row.degree, row.field_of_study, row.institution].filter(Boolean).join(' · ')),
    y: [row.start_year, row.end_year].filter(Boolean).join(' – '),
    institution: escapeHtml(row.institution),
    degree: escapeHtml(row.degree),
    level: row.level,
    field: escapeHtml(row.field_of_study || ''),
    startYear: row.start_year,
    endYear: row.end_year,
  }));
  const achievementView = achievements.map(row => ({
    id: row.id,
    title: escapeHtml(row.title),
    description: escapeHtml(row.description || ''),
    category: row.category,
    date: row.achieved_on,
    notable: row.is_notable,
  }));
  const registrationsById = new Map(registrations.map(row => [normalizeId(row.event_id), row.attendance_status]));
  return {
    user,
    me: {
      id: user.id,
      name: escapeHtml(profile.full_name),
      dept: escapeHtml(departmentById.get(normalizeId(alumniProfile.department_id)) || ''),
      departmentId: normalizeId(alumniProfile.department_id),
      batch: batchById.get(normalizeId(alumniProfile.batch_id)) || '',
      batchId: normalizeId(alumniProfile.batch_id),
      company: escapeHtml(alumniProfile.current_company || ''),
      title: escapeHtml(alumniProfile.current_title || ''),
      loc: escapeHtml(alumniProfile.location || ''),
      bio: escapeHtml(profile.bio || ''),
      phone: escapeHtml(profile.phone || ''),
      skills: alumniProfile.skills || [],
      li: escapeHtml(alumniProfile.linkedin_url || ''),
      web: escapeHtml(alumniProfile.website_url || ''),
      photo: publicAvatar(supabase, profile.avatar_path),
      photoPath: profile.avatar_path,
      verificationStatus: alumniProfile.verification_status,
      mentor: alumniProfile.is_mentor_available,
      public: alumniProfile.is_public,
      employmentStatus: alumniProfile.employment_status,
      email: escapeHtml(user.email || ''),
    },
    exp: employmentView,
    currentEmployment: currentEmployment ? {
      id: currentEmployment.id,
      t: escapeHtml(currentEmployment.job_title),
      co: escapeHtml(currentEmployment.organization),
      industry: escapeHtml(currentEmployment.industry || ''),
      location: escapeHtml(currentEmployment.location || ''),
      startDate: currentEmployment.start_date,
      d: escapeHtml(currentEmployment.description || ''),
    } : null,
    education: educationView,
    achievements: achievementView,
    reqs: requests.map(row => ({
      id: row.id,
      s: normalizeId(row.student_id),
      topic: escapeHtml(row.topic),
      msg: escapeHtml(row.message || ''),
      status: row.status.charAt(0).toUpperCase() + row.status.slice(1),
      date: displayDate(row.created_at),
    })),
    jobs: allJobViews.filter(job => normalizeId(jobById.get(normalizeId(job.id))?.posted_by) === normalizeId(user.id)),
    other: allJobViews.filter(job => normalizeId(jobById.get(normalizeId(job.id))?.posted_by) !== normalizeId(user.id) && job.status === 'Open')
      .map(job => ({ ...job, by: normalizeId(jobById.get(normalizeId(job.id))?.posted_by), saved: false })),
    donations: donations.map(row => ({
      id: row.id,
      purpose: escapeHtml(row.purpose),
      amt: Number(row.amount),
      currency: row.currency.trim(),
      date: displayDate(row.donated_at),
      anon: row.is_anonymous,
      reference: row.reference_code,
      status: row.status,
      adminNotes: escapeHtml(row.admin_notes || ''),
    })),
    events: events.map(row => ({
      id: row.id,
      d: row.event_date,
      t: escapeHtml(row.title),
      v: escapeHtml(row.venue || ''),
      cap: row.capacity,
      reg: row.registered_count,
      mine: registrationsById.get(normalizeId(row.id)) === 'registered',
      attended: registrationsById.get(normalizeId(row.id)) === 'attended',
    })),
    notes: notificationsForRole(notifications, 'alumni'),
    conv: conversations,
    profiles: profileLabels,
    profileById,
    jobById,
  };
}

export async function loadAdminDashboard(supabase) {
  const user = await currentUser(supabase);
  const [profile, userRows, counts, departments, batches, verificationRequests, employment, education, achievements, events, registrations, announcements, stories, activity, donationStats, donationRecords] = await Promise.all([
    rows(supabase.from('profiles').select('id, full_name, role, status').eq('id', user.id).single(), 'Unable to load your administrator profile'),
    rows(supabase.rpc('admin_list_users'), 'Unable to load users'),
    rows(supabase.rpc('admin_dashboard_counts'), 'Unable to load dashboard statistics'),
    rows(supabase.from('departments').select('id, name, code, description').order('name'), 'Unable to load departments'),
    rows(supabase.from('batches').select('id, graduation_year, batch_name').order('graduation_year', { ascending: false }), 'Unable to load batches'),
    rows(supabase.from('alumni_verification_requests')
      .select('id, alumni_id, university_id_number, degree_name, certificate_path, created_at')
      .eq('status', 'pending')
      .order('created_at'), 'Unable to load verification requests'),
    rows(supabase.from('alumni_employment_history')
      .select('id, alumni_id, organization, job_title, verification_status, created_at')
      .eq('verification_status', 'pending')
      .order('created_at'), 'Unable to load employment verification records'),
    rows(supabase.from('alumni_education_history')
      .select('id, alumni_id, institution, degree, verification_status, created_at')
      .eq('verification_status', 'pending')
      .order('created_at'), 'Unable to load education verification records'),
    rows(supabase.from('alumni_achievements')
      .select('id, alumni_id, title, category, verification_status, created_at')
      .eq('verification_status', 'pending')
      .order('created_at'), 'Unable to load achievement verification records'),
    rows(supabase.from('events')
      .select('id, title, description, event_date, venue, capacity, registered_count, event_type, visibility, is_published, banner_path, created_by')
      .order('event_date', { ascending: false })
      .limit(500), 'Unable to load events'),
    rows(supabase.from('event_registrations')
      .select('id, event_id, user_id, ticket_code, attendance_status, registered_at')
      .order('registered_at', { ascending: false })
      .limit(1000), 'Unable to load event registrations'),
    rows(supabase.from('announcements')
      .select('id, published_by, title, content, priority, target_audience, is_active, created_at')
      .order('created_at', { ascending: false }), 'Unable to load announcements'),
    rows(supabase.from('success_stories')
      .select('id, author_id, title, status, created_at, published_at')
      .order('created_at', { ascending: false })
      .limit(500), 'Unable to load success stories'),
    rows(supabase.from('user_activity_logs')
      .select('id, user_id, action, entity_type, entity_id, created_at')
      .order('created_at', { ascending: false })
      .limit(10), 'Unable to load recent activity'),
    rows(supabase.rpc('admin_donation_stats', { p_year: new Date().getFullYear() }), 'Unable to load donation statistics'),
    rows(supabase.from('donations')
      .select('id, donor_id, amount, currency, purpose, is_anonymous, reference_code, status, admin_notes, donated_at, reviewed_at')
      .order('donated_at', { ascending: false })
      .limit(500), 'Unable to load donation records'),
  ]);
  const userIds = [...new Set([
    ...verificationRequests.map(row => row.alumni_id),
    ...employment.map(row => row.alumni_id),
    ...education.map(row => row.alumni_id),
    ...achievements.map(row => row.alumni_id),
    ...registrations.map(row => row.user_id),
    ...activity.map(row => row.user_id).filter(Boolean),
    ...announcements.map(row => row.published_by).filter(Boolean),
    ...stories.map(row => row.author_id),
    ...donationRecords.map(row => row.donor_id).filter(Boolean),
  ])];
  const [profiles, alumniProfiles, studentProfiles] = await Promise.all([
    userIds.length
      ? rows(supabase.from('profiles').select('id, full_name, role, status').in('id', userIds), 'Unable to load user details')
      : [],
    userIds.length
      ? rows(supabase.from('alumni_profiles').select('profile_id, department_id, batch_id, verification_status').in('profile_id', userIds), 'Unable to load alumni details')
      : [],
    userIds.length
      ? rows(supabase.from('student_profiles').select('profile_id, department_id, expected_graduation_year').in('profile_id', userIds), 'Unable to load student details')
      : [],
  ]);
  const profileById = new Map(profiles.map(row => [row.id, row]));
  const alumniById = new Map(alumniProfiles.map(row => [row.profile_id, row]));
  const studentById = new Map(studentProfiles.map(row => [row.profile_id, row]));
  const departmentById = new Map(departments.map(row => [row.id, row.name]));
  const batchById = new Map(batches.map(row => [row.id, row.graduation_year]));
  const people = userRows.map(row => {
    const alumni = alumniById.get(row.user_id);
    const student = studentById.get(row.user_id);
    const status = row.status === 'suspended'
      ? 'Suspended'
      : alumni?.verification_status
        ? alumni.verification_status.charAt(0).toUpperCase() + alumni.verification_status.slice(1)
        : 'Active';
    return {
      id: row.user_id,
      name: escapeHtml(row.full_name),
      email: escapeHtml(row.email),
      type: row.role.charAt(0).toUpperCase() + row.role.slice(1),
      role: row.role,
      dept: escapeHtml(row.department_name || departmentById.get(alumni?.department_id || student?.department_id) || ''),
      departmentId: alumni?.department_id || student?.department_id || null,
      batch: row.batch_year || student?.expected_graduation_year || '',
      batchId: alumni?.batch_id || null,
      status,
      accountStatus: row.status,
    };
  });
  const eventView = events.map(row => ({
    id: row.id,
    t: escapeHtml(row.title),
    description: escapeHtml(row.description || ''),
    d: row.event_date,
    v: escapeHtml(row.venue || ''),
    cap: row.capacity,
    reg: row.registered_count,
    type: escapeHtml(row.event_type || 'Workshop'),
    visibility: row.visibility,
    published: row.is_published,
    bannerPath: row.banner_path,
  }));
  const postView = announcements.map(row => ({
    id: row.id,
    t: escapeHtml(row.title),
    content: escapeHtml(row.content),
    k: 'Announcement',
    status: row.is_active ? 'Published' : 'Draft',
    priority: row.priority,
    audience: row.target_audience,
    date: displayDate(row.created_at),
    author: escapeHtml(profileById.get(row.published_by)?.full_name || 'Administrator'),
    source: 'announcement',
  }));
  const storyView = stories.map(row => ({
    id: row.id,
    t: escapeHtml(row.title),
    k: 'Success story',
    status: row.status.charAt(0).toUpperCase() + row.status.slice(1),
    date: displayDate(row.created_at),
    author: escapeHtml(profileById.get(row.author_id)?.full_name || 'Alumnex member'),
    source: 'story',
  }));
  const donationView = donationRecords.map(row => ({
    id: row.id,
    reference: escapeHtml(row.reference_code),
    donor: row.is_anonymous
      ? 'Anonymous donor'
      : escapeHtml(profileById.get(row.donor_id)?.full_name || 'Former member'),
    amount: Number(row.amount),
    currency: row.currency.trim(),
    purpose: escapeHtml(row.purpose),
    status: row.status,
    notes: escapeHtml(row.admin_notes || ''),
    date: displayDate(row.donated_at),
  }));
  const personById = new Map(people.map(person => [person.id, person]));
  const verification = verificationRequests.map(row => ({
    id: row.id,
    personId: row.alumni_id,
    name: personById.get(row.alumni_id)?.name || 'Alumnus',
    dept: personById.get(row.alumni_id)?.dept || '',
    batch: personById.get(row.alumni_id)?.batch || '',
    degree: escapeHtml(row.degree_name),
    documentPath: row.certificate_path,
    createdAt: row.created_at,
    kind: 'profile',
  }));
  const recordVerifications = [
    ...employment.map(row => ({
      id: row.id,
      personId: row.alumni_id,
      name: personById.get(row.alumni_id)?.name || 'Alumnus',
      detail: escapeHtml(`${row.job_title} · ${row.organization}`),
      kind: 'employment',
    })),
    ...education.map(row => ({
      id: row.id,
      personId: row.alumni_id,
      name: personById.get(row.alumni_id)?.name || 'Alumnus',
      detail: escapeHtml(`${row.degree} · ${row.institution}`),
      kind: 'education',
    })),
    ...achievements.map(row => ({
      id: row.id,
      personId: row.alumni_id,
      name: personById.get(row.alumni_id)?.name || 'Alumnus',
      detail: escapeHtml(row.title),
      kind: 'achievement',
    })),
  ];
  return {
    user,
    me: { id: user.id, n: escapeHtml(profile.full_name), email: escapeHtml(user.email || '') },
    people,
    departments: departments.map(row => ({
      id: row.id,
      name: escapeHtml(row.name),
      code: escapeHtml(row.code),
      description: escapeHtml(row.description || ''),
    })),
    batches: batches.map(row => ({ id: row.id, year: row.graduation_year, name: escapeHtml(row.batch_name) })),
    events: eventView,
    registrations: registrations.map(row => ({
      id: row.id,
      eventId: row.event_id,
      userId: row.user_id,
      name: personById.get(row.user_id)?.name || 'Member',
      ticket: row.ticket_code,
      status: row.attendance_status,
      date: displayDate(row.registered_at),
    })),
    posts: [...postView, ...storyView],
    verification,
    recordVerifications,
    note: activity.map(row => [
      escapeHtml(personById.get(row.user_id)?.name || 'System'),
      escapeHtml(row.action.replace(/_/g, ' ')),
      relativeDate(row.created_at),
    ]),
    stats: counts,
    donations: donationStats,
    donationRecords: donationView,
    profileById,
    alumniById,
    studentById,
    departmentById,
    batchById,
  };
}
