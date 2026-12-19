'use client';

import { useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { escapeHtml, loadAdminDashboard, unescapeHtml } from '@/lib/supabase/dashboard-data';
import './admin-dashboard.css';

export default function AdminDashboard({ initialTab = 'overview' }) {
  const router = useRouter();
  const pathname = usePathname();
  const containerRef = useRef(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const $ = s => root.querySelector(s);
    const ini = n => (n || '').split(' ').map(x => x[0]).join('').slice(0, 2);

    const D = {
      me: { id: '', n: '', email: '' },
      depts: [],
      departments: [],
      batches: [],
      people: [],
      events: [],
      posts: [],
      note: [],
      verification: [],
      recordVerifications: [],
      registrations: [],
      stats: {},
      donations: {},
      donationRecords: [],
    };
    const supabase = createSupabaseBrowserClient();
    let active = true;

    async function reloadData() {
      const data = await loadAdminDashboard(supabase);
      Object.assign(D, data, {
        depts: data.departments.map(department => department.name),
        posts: data.posts.map(post => ({
          id: post.id,
          t: post.t,
          k: post.source === 'story' ? 'Success story' : 'Announcement',
          s: post.status,
          a: post.author,
          d: post.date,
          source: post.source,
          row: post,
        })),
      });
    }

    // Re-draws the open tab after a save, without replaying its animations.
    const go = () => customRoute($('#nav a.on')?.dataset.r || 'overview', true);

    async function commit(message, action) {
      try {
        await action();
        await reloadData();
        badges();
        go();
        toast(message);
        return true;
      } catch (error) {
        toast(error.message || 'Unable to save your changes.');
        return false;
      }
    }

    const ic = {
      overview: 'M3 12 12 3l9 9M5 10v10h14V10',
      users: 'M16 11a4 4 0 1 0-8 0M4 20c0-4 4-6 8-6s8 2 8 6',
      alumni: 'M12 3 2 8l10 5 10-5-10-5zM6 11v5c3 3 9 3 12 0v-5',
      students: 'M4 5h16v12H4zM8 21h8M12 17v4',
      verify: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4',
      events: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
      content: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h4',
      analytics: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
      departments: 'M3 21h18M5 21V7l7-4 7 4v14M9 10h1M14 10h1M9 14h1M14 14h1',
      batches: 'M4 5h16M4 10h16M4 15h16M4 20h16',
      settings: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19 12l2-1-2-4-2 1-2-1V5h-4v2l-2 1-2-1-2 4 2 1v2l-2 1 2 4 2-1 2 1v2h4v-2l2-1 2 1 2-4-2-1z',
    };

    const R = [
      ['overview', 'Overview'],
      ['users', 'User management'],
      ['alumni', 'Alumni'],
      ['students', 'Students'],
      ['verification', 'Verification'],
      ['events', 'Events'],
      ['content', 'Content'],
      ['analytics', 'Analytics & reports'],
      ['departments', 'Departments'],
      ['batches', 'Graduation batches'],
      ['settings', 'Settings'],
    ];

    const tabFromPath = {
      dashboard: 'overview',
      overview: 'overview',
      users: 'users',
      registrations: 'users',
      batches: 'batches',
      departments: 'departments',
      alumni: 'alumni',
      students: 'students',
      verification: 'verification',
      events: 'events',
      content: 'content',
      analytics: 'analytics',
      reports: 'analytics',
      settings: 'settings',
    };

    const pathForTab = {
      overview: '/admin/dashboard',
      users: '/admin/registrations',
      alumni: '/admin/alumni',
      students: '/admin/students',
      verification: '/admin/verification',
      events: '/admin/events',
      content: '/admin/content',
      analytics: '/admin/reports',
      departments: '/admin/departments',
      batches: '/admin/batches',
      settings: '/admin/settings',
    };

    const pend = () => D.verification.length;

    function toast(m) {
      const t = $('#toast');
      if (!t) return;
      t.textContent = m;
      t.classList.add('show');
      clearTimeout(t._);
      t._ = setTimeout(() => t.classList.remove('show'), 2200);
    }

    function modal(title, body, save, label = 'Save changes') {
      const box = $('#box');
      const mod = $('#mod');
      if (!box || !mod) return;
      box.innerHTML = `<h3>${title}</h3>${body}<div class="ft"><button class="btn g" onclick="closeM()">Cancel</button><button class="btn" id="ms">${label}</button></div>`;
      mod.classList.add('show');
      const ms = $('#ms');
      if (ms) {
        ms.onclick = async () => {
          if (ms.disabled) return;
          ms.disabled = true;
          try {
            if (await save() !== false) closeM();
          } catch (error) {
            toast(error.message || 'Unable to complete this action.');
          } finally {
            ms.disabled = false;
          }
        };
      }
    }

    const closeM = () => {
      const m = $('#mod');
      if (m) m.classList.remove('show');
    };

    const tag = s => `<span class="tag t-${s}">${s}</span>`;

    const head = (h, p, a = '') => `<div class="ph"><div><h1>${h}</h1><p>${p}</p></div>${a}</div>`;
    const stat = (l, v, d, hl) => `<div class="card stat ${hl ? 'hl' : ''}"><div class="l">${l}</div><div class="v">${v}</div><span class="${d[0] == '-' ? 'dn' : 'up'}">${d}</span></div>`;

    const V = {};

    V.overview = () => {
      const upcomingEvents = D.events.filter(event => new Date(event.d) >= new Date()).slice(0, 3);
      return (
        `<div class="hero">${[8, 22, 38, 55, 70, 86].map((l, i) => `<i style="left:${l}%;animation-delay:${i * 1.4}s"></i>`).join('')}<h1>Your journey doesn’t end at graduation.</h1><p>The people, progress and opportunities shaping your alumni network, at a glance.</p><div><a class="btn sh" href="#verification" style="text-decoration:none;display:inline-block">Review verifications</a></div></div>` +
        `<div class="grid stats">${stat('Total alumni', D.stats.alumni || 0, 'Current database total', 1) + stat('Current students', D.stats.students || 0, 'Current database total') + stat('Registered accounts', D.people.length, 'All roles') + stat('Pending verifications', pend(), 'Needs attention')}</div>
<div class="grid two" style="margin-bottom:16px"><div class="card"><h3>Current platform activity</h3><div class="sub">Counts available from the current database</div><div class="row"><span>Active jobs</span><b>${D.stats.active_jobs || 0}</b></div><div class="row"><span>Upcoming published events</span><b>${D.stats.published_events || 0}</b></div><div class="row"><span>Applications awaiting review</span><b>${D.stats.pending_applications || 0}</b></div><div class="row"><span>Mentorship requests awaiting reply</span><b>${D.stats.pending_mentorship_requests || 0}</b></div></div>
<div class="card"><h3>Recent activity</h3><div class="sub">Latest recorded platform actions</div><div class="feed">${D.note.map(a => `<div><span class="av">${ini(a[0])}</span><span><b>${a[0]}</b> ${a[1]}<br><small>${a[2]}</small></span></div>`).join('') || '<div class="empty">No activity recorded yet.</div>'}</div></div></div>
<div class="card"><h3>Upcoming events</h3><div class="sub">Registrations so far</div><div class="grid eq">${upcomingEvents.map(e => `<div><b>${e.t}</b><br><small style="color:var(--muted)">${new Date(e.d).toLocaleString('en', { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' })} · ${e.v}</small><div class="bar"><i style="width:${Math.min(100, (e.reg / e.cap) * 100)}%"></i></div><small style="color:var(--muted)">${e.reg} of ${e.cap}</small></div>`).join('') || '<div class="empty">No upcoming events.</div>'}</div></div>`
      );
    };

    function people(type) {
      const st = { q: '', s: '', d: '', b: '' };
      const rows = () =>
        D.people.filter(
          p =>
            (!type || p.type == type) &&
            (!st.s || p.status == st.s) &&
            (!st.d || p.dept == st.d) &&
            (!st.b || p.batch == st.b) &&
            (p.name + p.email).toLowerCase().includes(st.q.toLowerCase())
        );

      const draw = () => {
        const tb = $('#tb');
        const cnt = $('#cnt');
        if (!tb) return;
        const r = rows();
        tb.innerHTML = r.length
          ? r
              .map(
                p =>
                  `<tr><td><div class="who"><span class="av">${ini(p.name)}</span><div>${p.name}<small>${p.email}</small></div></div></td>${type ? '' : `<td>${p.type}</td>`}<td>${p.dept}</td><td>${p.batch}</td><td>${tag(p.status)}</td><td><button class="btn g s" onclick="editP('${p.id}')">Edit</button> <button class="btn g s" onclick="susp('${p.id}')">${p.accountStatus === 'suspended' ? 'Restore' : 'Suspend'}</button></td></tr>`
              )
              .join('')
          : `<tr><td colspan="6" class="empty">No matches. Try clearing a filter.</td></tr>`;
        if (cnt) cnt.textContent = r.length + ' shown';
      };

      V._f = (k, v) => {
        st[k] = v;
        draw();
      };
      V._d = draw;

      const sts = type == 'Student' ? ['Active', 'Suspended'] : type == 'Alumni' ? ['Verified', 'Pending', 'Rejected', 'Suspended'] : ['Verified', 'Active', 'Pending', 'Rejected', 'Suspended'];
      const bs = [...new Set(D.people.filter(p => !type || p.type == type).map(p => p.batch))].sort();
      const T = {
        '': ['User management', 'Search, filter and manage every student and alumni account.'],
        Alumni: ['Alumni', 'Profiles, graduation batches, departments and verification status.'],
        Student: ['Students', 'Student accounts and profile information.'],
      }[type || ''];

      setTimeout(draw, 10);
      return (
        head(T[0], T[1], '') +
        `<div class="note">New accounts are created through student/alumni registration. Public registration cannot create Admins, and privileged role changes remain owner-restricted.</div>` +
        `<div class="card"><div class="tools"><input placeholder="Search by name or email" oninput="V._f('q',this.value)" aria-label="Search">
<select onchange="V._f('s',this.value)" aria-label="Status"><option value="">All statuses</option>${sts.map(s => `<option>${s}</option>`).join('')}</select><select onchange="V._f('d',this.value)" aria-label="Department"><option value="">All departments</option>${D.depts.map(s => `<option>${s}</option>`).join('')}</select><select onchange="V._f('b',this.value==''?'':+this.value)" aria-label="Batch"><option value="">All batches</option>${bs.map(s => `<option>${s}</option>`).join('')}</select><span id="cnt" style="align-self:center;color:var(--muted)"></span></div>
<div class="tw"><table><thead><tr><th>Name</th>${type ? '' : '<th>Role</th>'}<th>Department</th><th>${type == 'Student' ? 'Expected grad.' : 'Batch'}</th><th>Status</th><th>Actions</th></tr></thead><tbody id="tb"></tbody></table></div></div>`
      );
    }

    V.users = () => people();
    V.alumni = () => people('Alumni');
    V.students = () => people('Student');

    const pform = p =>
      `<div class="f"><label>Full name<input id="fn" value="${p.name || ''}"></label>${p.type === 'Student' ? `<label>Department<select id="fd">${D.departments.map(d => `<option value="${d.id}" ${d.id === p.departmentId ? 'selected' : ''}>${d.name}</option>`).join('')}</select></label><label>Expected graduation<input id="fb" type="number" min="1950" max="2100" value="${p.batch || ''}"></label>` : `<div class="sub">Department and graduation batch are not editable through the current alumni profile permissions.</div>`}</div>`;

    const editP = id => {
      const p = D.people.find(x => x.id === id);
      if (!p) return;
      modal('Edit ' + p.name, pform(p), async () => {
        const fn = $('#fn');
        if (!fn || !fn.value.trim()) {
          toast('Enter a name');
          return false;
        }
        const batch = Number($('#fb')?.value);
        if (p.type === 'Student' && (!Number.isInteger(batch) || batch < 1950 || batch > 2100)) {
          toast('Enter a valid graduation year.');
          return false;
        }
        return commit('User profile updated.', async () => {
          const { error: profileError } = await supabase.from('profiles')
            .update({ full_name: fn.value.trim() })
            .eq('id', p.id);
          if (profileError) throw profileError;
          if (p.type === 'Student') {
            const { error } = await supabase.from('student_profiles')
              .update({ department_id: $('#fd').value, expected_graduation_year: batch })
              .eq('profile_id', p.id);
            if (error) throw error;
          }
        });
      });
    };

    const susp = id => {
      const p = D.people.find(x => x.id === id);
      if (!p) return;
      const status = p.accountStatus === 'suspended' ? 'active' : 'suspended';
      return commit(status === 'suspended' ? 'Account suspended.' : 'Account restored.', async () => {
        const { error } = await supabase.rpc('admin_set_user_status', {
          p_user_id: p.id,
          p_status: status,
          p_reason: 'Updated by an administrator.',
        });
        if (error) throw error;
      });
    };

    V.verification = () => {
      return (
        head('Verification requests', 'Confirm that each alumnus graduated before granting full access.') +
        `<div class="card"><h3>Alumni verification requests</h3>${D.verification.length ? D.verification.map(request => `<div class="vr"><span class="av">${ini(request.name)}</span><div><b>${request.name}</b><br><small style="color:var(--muted)">${request.dept} · Class of ${request.batch} · ${request.degree}</small></div><div class="acts"><button class="btn g s" type="button" data-verification-document="${escapeHtml(request.documentPath)}">View document</button><button class="btn ok s" onclick="vr('${request.id}','approve')">Approve</button><button class="btn no s" onclick="vr('${request.id}','reject')">Reject</button></div></div>`).join('') : '<div class="empty">No requests are waiting.</div>'}</div><div class="card" style="margin-top:16px"><h3>Career record verification</h3>${D.recordVerifications.length ? D.recordVerifications.map(record => `<div class="vr"><span class="av">${ini(record.name)}</span><div><b>${record.name}</b><br><small style="color:var(--muted)">${record.kind} · ${record.detail}</small></div><div class="acts"><button class="btn ok s" onclick="vrRecord('${record.id}','${record.kind}','verify')">Verify</button><button class="btn no s" onclick="vrRecord('${record.id}','${record.kind}','reject')">Reject</button></div></div>`).join('') : '<div class="empty">No career records are waiting.</div>'}</div>`
      );
    };

    const openVerificationDocument = async path => {
      try {
        const { data, error } = await supabase.storage.from('verification_documents').createSignedUrl(path, 60);
        if (error) throw error;
        const link = document.createElement('a');
        link.href = data.signedUrl;
        link.target = '_blank';
        link.rel = 'noopener noreferrer';
        link.click();
      } catch (error) {
        toast(error.message || 'Unable to open the verification document.');
      }
    };

    const vr = (id, action) => modal(
      action === 'approve' ? 'Approve verification?' : 'Reject verification?',
      `<label class="f">Admin notes<textarea id="vr-notes" rows="3" maxlength="1000"></textarea></label>`,
      async () => commit('Verification decision saved.', async () => {
        const { error } = await supabase.rpc('review_alumni_verification', {
          p_request_id: id,
          p_action: action,
          p_notes: $('#vr-notes')?.value.trim() || null,
        });
        if (error) throw error;
      }),
      action === 'approve' ? 'Approve' : 'Reject'
    );

    const vrRecord = (id, kind, action) => commit('Career record decision saved.', async () => {
      const { error } = await supabase.rpc('review_alumni_record', {
        p_kind: kind,
        p_record_id: id,
        p_action: action,
        p_notes: null,
      });
      if (error) throw error;
    });

    V.departments = () =>
      head('Departments', 'Maintain department names and codes used by profiles.', `<button class="btn" onclick="departmentForm()">Add department</button>`) +
      `<div class="card"><div class="tw"><table><thead><tr><th>Name</th><th>Code</th><th>Description</th><th>Actions</th></tr></thead><tbody>${D.departments.map(department => `<tr><td>${department.name}</td><td>${department.code}</td><td>${department.description || ''}</td><td><button class="btn g s" onclick="departmentForm('${department.id}')">Edit</button> <button class="btn no s" onclick="deleteDepartment('${department.id}')">Delete</button></td></tr>`).join('') || '<tr><td colspan="4" class="empty">No departments.</td></tr>'}</tbody></table></div></div>`;

    const departmentForm = id => {
      const department = D.departments.find(item => item.id === id) || { name: '', code: '', description: '' };
      modal(id ? 'Edit department' : 'Add department',
        `<div class="f"><label>Name<input id="department-name" maxlength="120" value="${department.name}" required></label><label>Code<input id="department-code" maxlength="10" value="${department.code}" required></label><label>Description<textarea id="department-description" rows="3">${department.description || ''}</textarea></label></div>`,
        async () => {
          const name = $('#department-name')?.value.trim();
          const code = $('#department-code')?.value.trim().toUpperCase();
          if (!name || !code) return toast('Enter a department name and code.'), false;
          return commit(id ? 'Department updated.' : 'Department added.', async () => {
            const values = { name, code, description: $('#department-description')?.value.trim() || null };
            const result = id
              ? await supabase.from('departments').update(values).eq('id', id)
              : await supabase.from('departments').insert(values);
            if (result.error) throw result.error;
          });
        });
    };

    const deleteDepartment = id => commit('Department deleted.', async () => {
      const { error } = await supabase.from('departments').delete().eq('id', id);
      if (error) throw error;
    });

    V.batches = () =>
      head('Graduation batches', 'Maintain valid alumni graduation years.', `<button class="btn" onclick="batchForm()">Add batch</button>`) +
      `<div class="card"><div class="tw"><table><thead><tr><th>Graduation year</th><th>Batch name</th><th>Actions</th></tr></thead><tbody>${D.batches.map(batch => `<tr><td>${batch.year}</td><td>${batch.name}</td><td><button class="btn g s" onclick="batchForm('${batch.id}')">Edit</button> <button class="btn no s" onclick="deleteBatch('${batch.id}')">Delete</button></td></tr>`).join('') || '<tr><td colspan="3" class="empty">No graduation batches.</td></tr>'}</tbody></table></div></div>`;

    const batchForm = id => {
      const batch = D.batches.find(item => item.id === id) || { year: '', name: '' };
      modal(id ? 'Edit batch' : 'Add batch',
        `<div class="f"><label>Graduation year<input id="batch-year" type="number" min="1950" max="2100" value="${batch.year}" required></label><label>Batch name<input id="batch-name" maxlength="80" value="${batch.name}" required></label></div>`,
        async () => {
          const year = Number($('#batch-year')?.value);
          const name = $('#batch-name')?.value.trim();
          if (!Number.isInteger(year) || year < 1950 || year > 2100 || !name) return toast('Enter a valid graduation year and batch name.'), false;
          return commit(id ? 'Batch updated.' : 'Batch added.', async () => {
            const values = { graduation_year: year, batch_name: name };
            const result = id
              ? await supabase.from('batches').update(values).eq('id', id)
              : await supabase.from('batches').insert(values);
            if (result.error) throw result.error;
          });
        });
    };

    const deleteBatch = id => commit('Batch deleted.', async () => {
      const { error } = await supabase.from('batches').delete().eq('id', id);
      if (error) throw error;
    });

    V.events = () =>
      head('Events', 'Create and manage university and alumni events.', `<button class="btn" onclick="evForm()">Create event</button>`) +
      `<div class="grid eq">${D.events.map((e, i) => {
        const d = new Date(e.d);
        return `<div class="card ev"><div class="date"><b>${d.getDate()}</b><span>${d.toLocaleString('en', { month: 'short' })}</span></div><div style="flex:1"><h3>${e.t}</h3><div class="sub" style="margin:0">${e.v} · ${e.type} · ${e.visibility} · ${e.published ? 'Published' : 'Draft'}</div><div class="bar"><i style="width:${Math.min(100, (e.reg / e.cap) * 100)}%"></i></div><small style="color:var(--muted)">${e.reg} of ${e.cap} registered</small><div class="acts" style="margin-top:12px"><button class="btn g s" onclick="evForm(${i})">Edit</button>${e.published ? `<button class="btn no s" onclick="delEvent(${i})">Unpublish</button>` : ''}</div></div></div>`;
      }).join('') || '<div class="empty">No events.</div>'}</div><div class="card" style="margin-top:16px"><h3>Event registrations</h3><div class="sub">Recent registrations (up to 1,000)</div><div class="tw"><table><thead><tr><th>Attendee</th><th>Event</th><th>Ticket</th><th>Status</th><th>Update status</th></tr></thead><tbody>${D.registrations.map(registration => `<tr><td>${registration.name}</td><td>${D.events.find(event => event.id === registration.eventId)?.t || 'Event'}</td><td>${registration.ticket}</td><td>${tag(registration.status)}</td><td><select aria-label="Update registration status" onchange="setRegistrationStatus('${registration.id}',this.value)"><option value="" selected disabled>Choose</option>${['registered', 'attended', 'cancelled'].map(status => `<option value="${status}">${status}</option>`).join('')}</select></td></tr>`).join('') || '<tr><td colspan="5" class="empty">No registrations found.</td></tr>'}</tbody></table></div></div>`;

    const setRegistrationStatus = (id, status) => commit('Registration status updated.', async () => {
      const { error } = await supabase.from('event_registrations')
        .update({ attendance_status: status })
        .eq('id', id);
      if (error) throw error;
    });

    const evForm = i => {
      const e = D.events[i] || { t: '', d: '', v: '', cap: 100, reg: 0, type: 'Alumni Meetup', visibility: 'members', published: true };
      modal(
        i == null ? 'Create event' : 'Edit event',
        `<div class="f"><label>Title<input id="et" value="${e.t}" required></label><div class="c2"><label>Date and time<input id="ed" type="datetime-local" value="${e.d ? new Date(new Date(e.d).getTime() - new Date(e.d).getTimezoneOffset() * 60000).toISOString().slice(0, 16) : ''}" required></label><label>Capacity<input id="ec" type="number" min="${e.reg || 1}" value="${e.cap}" required></label></div><div class="c2"><label>Venue<input id="ev" value="${e.v}"></label><label>Type<select id="ey">${['Alumni Meetup', 'Webinar', 'Workshop', 'Career Fair'].map(type => `<option ${e.type === type ? 'selected' : ''}>${type}</option>`).join('')}</select></label></div><div class="c2"><label>Visibility<select id="visibility"><option value="members" ${e.visibility === 'members' ? 'selected' : ''}>Members</option><option value="public" ${e.visibility === 'public' ? 'selected' : ''}>Public</option></select></label><label><input id="published" type="checkbox" ${e.published ? 'checked' : ''}> Publish event</label></div><label>Event banner (JPG, PNG or WebP; max 5 MB)<input id="event-banner" type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp">${e.bannerPath ? '<small>Banner already uploaded. Choose a file to replace it.</small>' : ''}</label><label>Description<textarea id="description" rows="3">${e.description || ''}</textarea></label></div>`,
        async () => {
          const et = $('#et');
          const date = $('#ed')?.value;
          const capacity = Number($('#ec')?.value);
          const bannerFile = $('#event-banner')?.files?.[0] || null;
          if (!et || !et.value.trim() || !date || !Number.isInteger(capacity) || capacity < Math.max(1, e.reg || 0)) {
            toast('Enter a title, date and capacity that covers current registrations.');
            return false;
          }
          const bannerExtension = bannerFile?.name.split('.').pop()?.toLowerCase();
          if (bannerFile && (
            !['jpg', 'jpeg', 'png', 'webp'].includes(bannerExtension)
            || !['image/jpeg', 'image/png', 'image/webp'].includes(bannerFile.type)
            || bannerFile.size > 5 * 1024 * 1024
          )) {
            toast('Choose a JPG, PNG or WebP banner no larger than 5 MB.');
            return false;
          }
          return commit(i == null ? 'Event created.' : 'Event updated.', async () => {
            const values = {
              title: et.value.trim(),
              event_date: new Date(date).toISOString(),
              venue: $('#ev').value.trim() || null,
              capacity,
              event_type: $('#ey').value,
              visibility: $('#visibility').value,
              is_published: $('#published').checked,
              description: $('#description').value.trim() || null,
            };
            let eventId = e.id;
            const result = i == null
              ? await supabase.from('events').insert({ ...values, created_by: D.me.id }).select('id').single()
              : await supabase.from('events').update(values).eq('id', e.id);
            if (result.error) throw result.error;
            if (i == null) eventId = result.data.id;
            if (bannerFile) {
              const path = `${eventId}/banner.${bannerExtension}`;
              const { error: uploadError } = await supabase.storage
                .from('event_banners')
                .upload(path, bannerFile, { contentType: bannerFile.type, upsert: true });
              if (uploadError) throw uploadError;
              const { error: bannerError } = await supabase.from('events')
                .update({ banner_path: path })
                .eq('id', eventId);
              if (bannerError) throw bannerError;
            }
          });
        },
        i == null ? 'Create event' : 'Save changes'
      );
    };

    const delEvent = i => {
      const event = D.events[i];
      if (!event) return;
      return commit('Event unpublished.', async () => {
        const { error } = await supabase.from('events').update({ is_published: false }).eq('id', event.id);
        if (error) throw error;
      });
    };

    V.content = () =>
      head('Content', 'Announcements, posts and platform content.', `<button class="btn" onclick="poForm()">New post</button>`) +
      `<div class="card"><div class="tw"><table><thead><tr><th>Title</th><th>Type</th><th>Author</th><th>Date</th><th>Status</th><th>Actions</th></tr></thead><tbody>${D.posts.map((p, i) => `<tr><td><b>${p.t}</b></td><td>${p.k}</td><td>${p.a}</td><td>${p.d}</td><td>${tag(p.s)}</td><td><button class="btn g s" onclick="togglePostStatus(${i})">${p.s == 'Draft' ? 'Publish' : 'Unpublish'}</button> <button class="btn no s" onclick="delPost(${i})">Delete</button></td></tr>`).join('')}</tbody></table></div></div>`;

    const togglePostStatus = i => {
      const post = D.posts[i];
      if (!post) return;
      return commit(post.s === 'Published' ? 'Content unpublished.' : 'Content published.', async () => {
        const result = post.source === 'announcement'
          ? await supabase.from('announcements').update({ is_active: post.s !== 'Published' }).eq('id', post.id)
          : await supabase.from('success_stories').update({ status: post.s === 'Published' ? 'draft' : 'published' }).eq('id', post.id);
        if (result.error) throw result.error;
      });
    };

    const delPost = i => {
      const post = D.posts[i];
      if (!post) return;
      return commit('Content deleted.', async () => {
        const result = post.source === 'announcement'
          ? await supabase.from('announcements').delete().eq('id', post.id)
          : await supabase.from('success_stories').delete().eq('id', post.id);
        if (result.error) throw result.error;
      });
    };

    const poForm = () =>
      modal(
        'New post',
        `<div class="f"><label>Title<input id="pt" required></label><label>Audience<select id="audience"><option value="all">Everyone</option><option value="student">Students</option><option value="alumni">Alumni</option></select></label><label>Priority<select id="priority"><option value="normal">Normal</option><option value="important">Important</option><option value="urgent">Urgent</option></select></label><label>Body<textarea id="pb" rows="4" required></textarea></label></div>`,
        async () => {
          const pt = $('#pt');
          const body = $('#pb')?.value.trim();
          if (!pt || !pt.value.trim() || !body) {
            toast('Enter a title and announcement body.');
            return false;
          }
          return commit('Announcement saved as a draft.', async () => {
            const { error } = await supabase.from('announcements').insert({
              published_by: D.me.id,
              title: pt.value.trim(),
              content: body,
              priority: $('#priority').value,
              target_audience: $('#audience').value,
              is_active: false,
            });
            if (error) throw error;
          });
        },
        'Save draft'
      );

    V.analytics = () => {
      const donations = D.donations || {};
      const currencies = Object.entries(donations.by_currency || {})
        .map(([currency, total]) => `${currency}: ${Number(total).toLocaleString('en')}`)
        .join(' · ');
      return (
        head(
          'Analytics & reports',
          'Current aggregates available from the database.',
          `<button class="btn g" onclick="exp()">Export user CSV</button>`
        ) +
        `<div class="grid stats">${stat('Alumni', D.stats.alumni || 0, 'Current database total', 1) + stat('Verified alumni', D.stats.verified_alumni || 0, 'Current database total') + stat('Students', D.stats.students || 0, 'Current database total') + stat('Published events', D.stats.published_events || 0, 'Upcoming')}</div>` +
        `<div class="grid two"><div class="card"><h3>Work awaiting review</h3><div class="row"><span>Alumni verification requests</span><b>${D.stats.pending_verification_requests || 0}</b></div><div class="row"><span>Job applications</span><b>${D.stats.pending_applications || 0}</b></div><div class="row"><span>Mentorship requests</span><b>${D.stats.pending_mentorship_requests || 0}</b></div><div class="row"><span>Success stories</span><b>${D.stats.pending_stories || 0}</b></div></div><div class="card"><h3>Simulated donation records (${donations.year || new Date().getFullYear()})</h3><div class="row"><span>Record count</span><b>${donations.donation_count || 0}</b></div><div class="row"><span>Recorded amount by currency</span><b>${currencies || 'No records'}</b></div><small class="mu">These are simulated records, not processed payments.</small></div></div>
        <section class="card donation-review"><h3>Donation review</h3><p class="sub">Review simulated submissions. No payment is processed or transferred.</p><div class="grid eq donation-list">${D.donationRecords.map(d => `<article class="card donation-record"><div class="donation-record-head"><div><small>Reference</small><b>${d.reference}</b></div>${tag(d.status)}</div><div class="donation-meta"><div><small>Donor</small><b>${d.donor}</b></div><div><small>Amount</small><b>${d.currency} ${d.amount.toLocaleString('en')}</b></div><div><small>Purpose</small><b>${d.purpose}</b></div><div><small>Submitted</small><b>${d.date}</b></div></div>${d.status === 'submitted' ? `<div class="f donation-review-form"><label>Review decision<select id="ds-${d.id}"><option value="acknowledged">Acknowledge record</option><option value="declined">Decline record</option></select></label><label>Admin note<textarea id="dn-${d.id}" maxlength="1000" rows="2" placeholder="Optional note for the donor"></textarea></label><button class="btn ok s" onclick="reviewDonation('${d.id}')">Save review</button></div>` : `<div class="donation-review-result"><span>Review status</span><b>${d.status === 'recorded' ? 'Legacy record' : d.status === 'acknowledged' ? 'Acknowledged' : 'Declined'}</b>${d.notes ? `<p>${d.notes}</p>` : ''}</div>`}</article>`).join('') || '<div class="empty">No donation records yet.</div>'}</div></section>`
      );
    };

    const reviewDonation = id => {
      const status = $(`#ds-${id}`)?.value;
      const notes = $(`#dn-${id}`)?.value.trim() || null;
      if (!['acknowledged', 'declined'].includes(status)) return toast('Choose a valid donation status.');
      return commit('Donation status updated.', async () => {
        const { error } = await supabase.rpc('admin_review_donation', {
          p_donation_id: id,
          p_status: status,
          p_admin_notes: notes,
        });
        if (error) throw error;
      });
    };

    const exp = () => {
      const csvCell = value => {
        const text = String(unescapeHtml(value) ?? '');
        const safe = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
        return `"${safe.replace(/"/g, '""')}"`;
      };
      const c = [
        ['Name', 'Email', 'Role', 'Department', 'Batch', 'Status'].map(csvCell).join(','),
        ...D.people.map(p => [p.name, p.email, p.type, p.dept, p.batch, p.status].map(csvCell).join(',')),
      ].join('\r\n');
      const a = document.createElement('a');
      const url = URL.createObjectURL(new Blob([c], { type: 'text/csv;charset=utf-8' }));
      a.href = url;
      a.download = 'alumnex-report.csv';
      a.click();
      URL.revokeObjectURL(url);
      toast('User report exported.');
    };

    V.settings = () =>
      head('Settings', 'Your administrator profile.') +
      `<div class="card"><h3>Admin profile</h3><div class="sub">Account preferences are not stored in the current database schema.</div><div class="f"><label>Name<input id="sn" value="${D.me.n || ''}"></label><label>Email<input id="se" value="${D.me.email || ''}" readonly></label><label>Role<input value="Administrator" readonly></label><div><button class="btn" onclick="saveAdminSettings()">Save name</button></div></div></div><div class="card" style="margin-top:16px"><h3>Admin role management</h3><p class="sub">Privileged role changes are restricted to the project owner. Admin invitations and role promotion are not available through this dashboard.</p></div>`;

    const saveAdminSettings = () => {
      const sn = $('#sn');
      if (!sn || !sn.value.trim()) return toast('Enter your name.');
      return commit('Admin profile updated.', async () => {
        const { error } = await supabase.from('profiles')
          .update({ full_name: sn.value.trim() })
          .eq('id', D.me.id);
        if (error) throw error;
      });
    };

    function badges() {
      const n = pend();
      const navItem = $('#nav') ? $('#nav').querySelector('[data-r=verification] .n') : null;
      if (navItem) navItem.textContent = n;
      const bd = $('#bd');
      if (bd) bd.style.display = n ? 'block' : 'none';
    }

    function anim() {
      root.querySelectorAll('.page .card,.page .hero').forEach((c, i) => c.style.setProperty('--d', i));
      root.querySelectorAll('.stat .v').forEach(v => {
        const t = v.textContent.trim();
        if (!/^[\d,]+%?$/.test(t)) return;
        const pc = t.endsWith('%'),
          n = parseInt(t.replace(/\D/g, '')),
          T = 1300,
          t0 = performance.now();
        (function f(now) {
          const k = Math.min(1, (now - t0) / T),
            e = 1 - Math.pow(1 - k, 3);
          v.textContent = Math.round(n * e).toLocaleString('en') + (pc ? '%' : '');
          if (k < 1) requestAnimationFrame(f);
        })(t0);
      });
      root.querySelectorAll('tbody tr').forEach((r, i) => (r.style.animationDelay = Math.min(i, 12) * 35 + 'ms'));
    }

    const MO = ['Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
    function hov(e) {
      const c = e.target.closest && e.target.closest('.cw');
      root.querySelectorAll('.cw.on').forEach(x => {
        if (x !== c) x.classList.remove('on');
      });
      if (!c) return;
      const a = c.dataset.a.split(',').map(Number),
        b = c.dataset.b.split(',').map(Number),
        m = +c.dataset.m,
        w = +c.dataset.w,
        h = +c.dataset.h,
        r = c.getBoundingClientRect(),
        cx = e.touches ? e.touches[0].clientX : e.clientX,
        i = Math.max(0, Math.min(a.length - 1, Math.round((((cx - r.left) / r.width) * w - 30) / ((w - 50) / (a.length - 1))))),
        px = ((30 + (i * (w - 50)) / (a.length - 1)) / w) * 100,
        py = v => ((h - 26 - (v / m) * (h - 46)) / h) * 100;
      c.classList.add('on');
      const xh = c.querySelector('.xh');
      if (xh) xh.style.left = px + '%';
      const d = c.querySelectorAll('.pd');
      [a, b].forEach((s, k) => {
        if (d[k]) {
          d[k].style.left = px + '%';
          d[k].style.top = py(s[i]) + '%';
        }
      });
      const t = c.querySelector('.tp');
      if (t) {
        t.style.left = Math.min(Math.max(px, 17), 83) + '%';
        t.innerHTML = `<b>${MO[i]} 2026</b><span><i style="background:#c9a45c"></i>Active members: ${a[i]}k</span><span><i style="background:#6f8fd8"></i>New sign-ups: ${b[i]}k</span>`;
      }
    }

    function customRoute(r, keep) {
      if (!V[r]) {
        r = tabFromPath[r] || 'overview';
      }
      const nav = $('#nav');
      if (nav) {
        nav.innerHTML = R.map(
          x =>
            `<a style="--i:${R.indexOf(x) + 1}" href="#${x[0]}" data-r="${x[0]}" class="${x[0] == r ? 'on' : ''}"><svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path d="${ic[x[0] == 'verification' ? 'verify' : x[0]]}"/></svg>${x[1]}${x[0] == 'verification' ? `<span class="n">${pend()}</span>` : ''}</a>`
        ).join('');
      }

      const p = $('#page');
      if (p) {
        p.innerHTML = V[r]();
        if (!keep) {
          p.classList.remove('fresh');
          void p.offsetWidth;
          p.classList.add('fresh');
          window.scrollTo(0, 0);
        }
      }
      document.body.classList.remove('open');
      badges();
      if (!keep) anim();

      const targetPath = pathForTab[r] || '/admin/' + r;
      if (window.location.pathname !== targetPath && !window.location.hash) {
        window.history.pushState(null, '', targetPath);
      }
    }

    function handleLinkClick(e) {
      const a = e.target.closest('a');
      if (!a) return;
      const href = a.getAttribute('href');
      if (!href) return;

      if (href.startsWith('#')) {
        e.preventDefault();
        const tab = href.slice(1);
        if (V[tab]) {
          customRoute(tab);
        }
      } else if (href.startsWith('/admin/')) {
        const seg = href.split('/')[2];
        const tab = tabFromPath[seg] || seg;
        if (V[tab]) {
          e.preventDefault();
          customRoute(tab);
        }
      }
    }
    root.addEventListener('click', handleLinkClick);
    const handleVerificationClick = e => {
      const button = e.target.closest('[data-verification-document]');
      if (button) openVerificationDocument(button.dataset.verificationDocument);
    };
    root.addEventListener('click', handleVerificationClick);

    const closePop = () => {
      const pop = $('#pop');
      if (pop) pop.classList.remove('show');
    };

    const closeSearch = () => {
      const b = $('#sres');
      if (b) b.style.display = 'none';
      const gs = $('#gs');
      if (gs) gs.value = '';
    };

    const signOut = () => {
      closePop();
      modal(
        'Sign out of Alumnex?',
        '<p class="sub" style="margin:0">You’ll need to sign in again to open your dashboard.</p>',
        async () => {
          const { error } = await createSupabaseBrowserClient().auth.signOut();
          if (error) {
            toast(error.message);
            return;
          }
          router.replace('/login');
        },
        'Sign out'
      );
    };

    // Header buttons
    const bell = $('#bell');
    if (bell) {
      bell.onclick = () => {
        const pop = $('#pop');
        if (!pop) return;
        pop.innerHTML =
          '<h4>Notifications</h4>' +
          D.note.map(n => `<div class="i"><b>${n[0]}</b><br>${n[1]}<br><small>${n[2]}</small></div>`).join('');
        pop.classList.toggle('show');
      };
    }

    const pf = $('#pf');
    if (pf) {
      pf.onclick = () => {
        const pop = $('#pop');
        if (!pop) return;
        pop.innerHTML =
          `<h4>${D.me?.n || 'Administrator'}</h4><div class="i"><a href="#settings" style="color:var(--gold-hi);text-decoration:none" onclick="closePop();customRoute('settings');return false">Profile & settings</a></div><div class="i" style="cursor:pointer" onclick="closePop();signOut()">Sign out</div>`;
        pop.classList.toggle('show');
      };
    }

    const gs = $('#gs');
    if (gs) {
      gs.oninput = e => {
        const q = e.target.value.toLowerCase();
        const b = $('#sres');
        if (!b) return;
        if (!q) {
          b.style.display = 'none';
          return;
        }
        const r = [
          ...D.people.filter(p => p.name.toLowerCase().includes(q)).map(p => [p.name + ' · ' + p.type, p.type == 'Alumni' ? 'alumni' : 'students']),
          ...D.events.filter(x => x.t.toLowerCase().includes(q)).map(x => [x.t + ' · Event', 'events']),
          ...D.posts.filter(x => x.t.toLowerCase().includes(q)).map(x => [x.t + ' · Content', 'content']),
        ].slice(0, 6);
        b.innerHTML = r.length
          ? r.map(x => `<a href="#${x[1]}" onclick="closeSearch();customRoute('${x[1]}');return false">${x[0]}</a>`).join('')
          : '<a>No results</a>';
        b.style.display = 'block';
      };
    }

    const mod = $('#mod');
    if (mod) {
      mod.onclick = e => {
        if (e.target.id == 'mod') closeM();
      };
    }

    const onKeyDown = e => {
      if (e.key == 'Escape') {
        closeM();
        closePop();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    const onDocClick = e => {
      if (!e.target.closest('.hr')) closePop();
      if (!e.target.closest('.search')) closeSearch();
    };
    document.addEventListener('click', onDocClick);

    document.addEventListener('mousemove', hov);
    document.addEventListener('touchmove', hov, { passive: true });
    document.addEventListener('touchstart', hov, { passive: true });

    // Expose needed methods onto window so inline HTML onclick/onchange handlers work seamlessly
    window.D = D;
    window.V = V;
    window.toast = toast;
    window.modal = modal;
    window.closeM = closeM;
    window.route = customRoute;
    window.customRoute = customRoute;
    window.editP = editP;
    window.susp = susp;
    window.vr = vr;
    window.vrRecord = vrRecord;
    window.openVerificationDocument = openVerificationDocument;
    window.departmentForm = departmentForm;
    window.deleteDepartment = deleteDepartment;
    window.batchForm = batchForm;
    window.deleteBatch = deleteBatch;
    window.evForm = evForm;
    window.delEvent = delEvent;
    window.setRegistrationStatus = setRegistrationStatus;
    window.reviewDonation = reviewDonation;
    window.poForm = poForm;
    window.togglePostStatus = togglePostStatus;
    window.delPost = delPost;
    window.exp = exp;
    window.badges = badges;
    window.closeSearch = closeSearch;
    window.closePop = closePop;
    window.saveAdminSettings = saveAdminSettings;
    window.signOut = signOut;
    window.$ = s => root.querySelector(s);

    const hashTab = window.location.hash ? window.location.hash.slice(1) : null;
    const pathSeg = pathname.split('/')[2];
    const resolvedTab = hashTab && V[hashTab] ? hashTab : tabFromPath[initialTab] || tabFromPath[pathSeg] || 'overview';
    const page = $('#page');
    const initializeDashboard = async () => {
      if (!page) return;
      page.innerHTML = '<div class="card" role="status">Loading your Alumnex dashboard…</div>';
      try {
        await reloadData();
        if (active) customRoute(resolvedTab);
      } catch (error) {
        if (!active) return;
        page.innerHTML = `<div class="card" role="alert"><h3>Unable to load your dashboard</h3><p>${String(error.message || 'Please try again.').replace(/[&<>"]/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]))}</p><button class="btn" onclick="retryDashboard()">Try again</button></div>`;
      }
    };
    window.retryDashboard = initializeDashboard;
    initializeDashboard();

    setTimeout(() => {
      const top = $('#top');
      if (top) top.classList.remove('intro');
    }, 3000);

    const onHashChange = () => {
      const h = window.location.hash.slice(1);
      if (h && V[h]) customRoute(h);
    };
    window.addEventListener('hashchange', onHashChange);

    return () => {
      active = false;
      delete window.retryDashboard;
      root.removeEventListener('click', handleLinkClick);
      root.removeEventListener('click', handleVerificationClick);
      window.removeEventListener('hashchange', onHashChange);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onDocClick);
      document.removeEventListener('mousemove', hov);
      document.removeEventListener('touchmove', hov);
      document.removeEventListener('touchstart', hov);
    };
  }, [initialTab, pathname, router]);

  return (
    <div className="admin-portal" ref={containerRef}>
      <div className="shell">
        <header id="top" className="intro">
          <div className="r1">
            <a className="logo" href="/admin/dashboard" aria-label="Alumnex">
              <img src="/images/alumnex-icon.png" alt="Alumnex" style={{ width: 36, height: 36, objectFit: 'contain' }} />
              <span className="sep" />
              <span className="wm" style={{ display: 'inline-flex', alignItems: 'center', letterSpacing: '0.04em', fontFamily: "'Libre Caslon Text',Georgia,serif" }}>
                ALUMNE
                <svg viewBox="0 0 34 34" style={{ width: '1.2em', height: '1.2em', marginLeft: '-0.02em', overflow: 'visible' }} aria-hidden="true" focusable="false">
                  <path d="M5 28C11 19 21 9 29 5" fill="none" stroke="#c9a16b" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M7 6C14 9 20 21 27 28" fill="none" stroke="#c9a16b" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M3 27C4 31 9 31 13 25" fill="none" stroke="#c9a16b" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                  <path d="M24 7C27 5 29 3 31 2" fill="none" stroke="#c9a16b" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </a>
            <div className="search">
              <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/></svg>
              <input id="gs" placeholder="Search people, events, posts" autoComplete="off" />
              <div className="sres" id="sres" />
            </div>
            <div className="hr">
              <button className="ib" id="bell" aria-label="Notifications">
                <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 9a6 6 0 1 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4"/></svg>
                <span className="dot" id="bd" />
              </button>
              <button className="chip2" id="pf" aria-label="Profile">
                <span className="av">AD</span>
                <span><b>Administrator</b><small>Admin</small></span>
              </button>
              <button className="ib" id="so-btn" aria-label="Sign out" title="Sign out" onClick={() => window.signOut && window.signOut()}>
                <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/></svg>
              </button>
              <div className="pop" id="pop" />
            </div>
          </div>
          <nav id="nav" />
        </header>
        <div className="page" id="page" />
      </div>
      <div className="mod" id="mod"><div className="box" id="box" /></div>
      <div className="toast" id="toast" />
    </div>
  );
}
