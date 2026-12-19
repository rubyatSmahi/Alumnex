'use client';

import { useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { escapeHtml, loadStudentDashboard, normalizeId, unescapeHtml, registerForEvent } from '@/lib/supabase/dashboard-data';
import './student-dashboard.css';

export default function StudentDashboard({ initialTab = 'dashboard' }) {
  const router = useRouter();
  const pathname = usePathname();
  const containerRef = useRef(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const $ = s => root.querySelector(s);
    const ini = n => (n || '').split(' ').map(x => x[0]).join('').slice(0, 2);

    const esc = escapeHtml;
    const tag = s => `<span class="tag t-${(s || '').split(' ')[0]}">${s}</span>`;
    const S = {
      me: { id: '', name: '', dept: '', departmentId: '', batch: '', email: '', phone: '', bio: '', skills: [], vis: false, resumePath: null },
      alumni: [],
      jobs: [],
      apps: [],
      reqs: [],
      events: [],
      notes: [],
      conv: [],
      cur: null,
      q: {},
      tab: {},
    };

    const A = id => S.alumni.find(a => normalizeId(a.id) === normalizeId(id)) || { name: 'Alumnex member', role: 'Alumni', co: '' };
    const J = id => [...S.jobs, ...(S.closedJobs || [])].find(j => normalizeId(j.id) === normalizeId(id)) || { t: 'Job', co: 'Company', loc: 'City' };
    const supabase = createSupabaseBrowserClient();

    async function reloadData() {
      Object.assign(S, await loadStudentDashboard(supabase));
    }

    async function commit(message, action) {
      try {
        await action();
        await reloadData();
        side();
        go();
        toast(message);
        return true;
      } catch (error) {
        toast(error.message || 'Unable to save your changes.');
        return false;
      }
    }

    const ic = {
      dashboard: 'M3 12 12 3l9 9M5 10v10h14V10',
      profile: 'M16 11a4 4 0 1 0-8 0M4 20c0-4 4-6 8-6s8 2 8 6',
      alumni: 'M12 3 2 8l10 5 10-5-10-5zM6 11v5c3 3 9 3 12 0v-5',
      mentorship: 'M12 3l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z',
      jobs: 'M3 8h18v12H3zM9 8V5h6v3',
      applications: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h4',
      messages: 'M4 5h16v11H9l-5 4z',
      events: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
      notifications: 'M6 9a6 6 0 1 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4',
    };

    const R = [
      ['dashboard', 'Dashboard'],
      ['profile', 'Profile'],
      ['alumni', 'Alumni'],
      ['mentorship', 'Mentorship'],
      ['jobs', 'Jobs'],
      ['applications', 'Applications'],
      ['messages', 'Messages'],
      ['events', 'Events'],
      ['notifications', 'Notifications'],
    ];

    const tabFromPath = {
      dashboard: 'dashboard',
      overview: 'dashboard',
      profile: 'profile',
      alumni: 'alumni',
      mentorship: 'mentorship',
      jobs: 'jobs',
      applications: 'applications',
      messages: 'messages',
      events: 'events',
      notifications: 'notifications',
    };

    const pathForTab = {
      dashboard: '/student/dashboard',
      profile: '/student/profile',
      alumni: '/student/alumni',
      mentorship: '/student/mentorship',
      jobs: '/student/jobs',
      applications: '/student/applications',
      messages: '/student/messages',
      events: '/student/events',
      notifications: '/student/notifications',
    };

    const unr = () => S.notes.filter(n => !n.read).length;
    const munr = () => S.conv.reduce((a, c) => a + c.unread, 0);
    const strength = () =>
      40 +
      (S.me.bio.length > 20 ? 20 : 0) +
      (S.me.skills.length >= 3 ? 20 : 0) +
      (S.me.phone ? 10 : 0) +
      (S.me.vis ? 10 : 0);

    function toast(m) {
      const t = $('#toast');
      if (!t) return;
      t.textContent = m;
      t.classList.add('show');
      clearTimeout(t._);
      t._ = setTimeout(() => t.classList.remove('show'), 2300);
    }

    function modal(t, b, save, l = 'Save') {
      const box = $('#box');
      const mod = $('#mod');
      if (!box || !mod) return;
      box.innerHTML = `<h3>${t}</h3>${b}<div class="ft"><button class="btn g" onclick="closeM()">Cancel</button><button class="btn" id="ms">${l}</button></div>`;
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

    const head = (h, p, a = '') => `<div class="ph"><div><span class="eb">Student portal</span><h1>${h}</h1><p>${p}</p></div>${a}</div>`;
    const stat = (l, v, s) => `<div class="card stat hov"><div class="l">${l}</div><div class="v">${v}</div><span class="mu">${s}</span></div>`;
    const fdate = d => {
      const x = new Date(d.length === 10 ? `${d}T00:00` : d);
      return `<div class="date"><b>${x.getDate()}</b><span>${x.toLocaleString('en', { month: 'short' })}</span></div>`;
    };

    const alCard = a => {
      const asked = S.reqs.some(r => normalizeId(r.a) === normalizeId(a.id) && ['Pending', 'Accepted'].includes(r.status));
      const canChat = S.conv.some(conversation => normalizeId(conversation.a) === normalizeId(a.id));
      return `<div class="card hov"><div class="who"><span class="av">${ini(a.name)}</span><div><b>${a.name}</b><small>${a.role} · ${a.co}</small></div></div><p class="sub" style="margin:12px 0 6px">${a.dept} · Class of ${a.batch} · ${a.city}</p>${a.tags.map(t => `<span class="chip">${esc(t)}</span>`).join('')}<div class="acts"><button class="btn s" ${asked || !a.mentor ? 'disabled' : ''} onclick="reqM('${a.id}')">${asked ? 'Requested' : a.mentor ? 'Request mentorship' : 'Not mentoring'}</button><button class="btn g s" ${canChat ? '' : 'disabled'} onclick="chat('${a.id}')">${canChat ? 'Message' : 'Message after acceptance'}</button></div></div>`;
    };

    const V = {};

    const go = () => {
      const hash = window.location.hash.slice(1);
      const seg = pathname.split('/')[2];
      const curTab = hash || tabFromPath[seg] || 'dashboard';
      customRoute(curTab, 1);
    };

    V.dashboard = () => {
      const rec = S.jobs.filter(j => j.dept == S.me.dept).slice(0, 3),
        act = S.apps.filter(application => !['Withdrawn', 'Rejected'].includes(application.status)).length;
      return (
        `<div class="hero">${[10, 28, 46, 63, 80].map((l, i) => `<i style="left:${l}%;animation-delay:${i * 1.6}s"></i>`).join('')}<h1>Welcome back, ${S.me.name.split(' ')[0]}. <em>Your next step starts here.</em></h1><p>Meet alumni, apply for roles and find the events that move your career forward.</p><div><a class="btn" href="#alumni" onclick="customRoute('alumni');return false">Find a mentor</a> <a class="btn g" href="#jobs" onclick="customRoute('jobs');return false">Browse jobs</a></div></div>
<div class="grid stats">${stat('Profile strength', strength() + '%', 'Complete it to stand out') + stat('Active applications', act, 'Based on your submitted applications') + stat('Mentorship requests', S.reqs.length, S.reqs.filter(r => r.status == 'Accepted').length + ' accepted') + stat('Events registered', S.events.filter(e => e.mine).length, 'Upcoming events')}</div>
<div class="grid two" style="margin-bottom:16px"><div class="card"><h3>Recommended jobs</h3><div class="sub">Matched to your department</div>${rec.map(j => `<div class="row"><div><b>${j.t}</b><small>${j.co} · ${j.type} · ${j.loc}</small></div><a class="btn g s" href="#jobs" onclick="customRoute('jobs');return false">View</a></div>`).join('') || '<div class="empty">No matches yet.</div>'}</div>
<div class="card"><h3>Upcoming events</h3><div class="sub">Reserve your seat</div>${S.events.slice(0, 3).map(e => `<div class="row"><div style="display:flex;gap:12px;align-items:center">${fdate(e.d)}<div><b>${e.t}</b><small>${e.v}</small></div></div><div style="display:flex;align-items:center;gap:8px">${e.mine ? tag('Registered') : `<button class="btn s" onclick="regE('${e.id}')">Register</button>`}</div></div>`).join('') || '<div class="empty">No upcoming events.</div>'}</div></div>
<div class="card"><h3>Alumni you may want to meet</h3><div class="sub">Open to mentoring this semester</div><div class="grid eq" style="gap:12px">${S.alumni.filter(a => a.mentor && a.dept == S.me.dept).concat(S.alumni.filter(a => a.mentor)).filter((a, i, s) => s.indexOf(a) == i).slice(0, 3).map(alCard).join('') || '<div class="empty">No mentors available yet.</div>'}</div></div>`
      );
    };

    V.profile = () => {
      const m = S.me;
      return (
        head('Your profile', 'Alumni and recruiters see this information.', `<button class="btn" onclick="saveP()">Save changes</button>`) +
        `<div class="grid two"><div class="card"><div class="f"><div class="c2"><label>Full name<input id="pn" value="${m.name}"></label><label>Expected graduation<input id="pb2" type="number" value="${m.batch}"></label></div><label>Department<select id="pd">${S.departments.map(department => `<option value="${department.id}" ${department.id === m.departmentId ? 'selected' : ''}>${esc(department.name)}</option>`).join('')}</select></label><div class="c2"><label>Email<input id="pe" value="${m.email}" readonly></label><label>Phone<input id="pp" value="${m.phone}" placeholder="Add a phone number"></label></div><label>About you<textarea id="pa" rows="4">${m.bio}</textarea></label>
<label>Skills<div>${m.skills.map((s, i) => `<span class="chip">${esc(s)}<button onclick="rmS(${i})" aria-label="Remove ${esc(s)}">×</button></span>`).join('')}</div><input id="ps2" placeholder="Type a skill and press Enter" onkeydown="if(event.key=='Enter'){addS(this.value);this.value=''}"></label><div class="resume-panel"><div class="resume-panel-copy"><b>Resume</b><small>${m.resumePath ? 'Saved and ready for job applications.' : 'Upload a PDF or DOCX resume under 5 MB.'}</small></div><div class="resume-panel-actions">${m.resumePath ? '<button class="btn g s" type="button" onclick="openStudentResume(false)">View</button><button class="btn g s" type="button" onclick="openStudentResume(true)">Download</button>' : ''}<label class="btn g s resume-choose">${m.resumePath ? 'Replace resume' : 'Upload resume'}<input type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" onchange="uploadResume(this)" aria-label="Upload resume"></label></div></div></div></div>
<div class="card"><h3>Profile strength</h3><div style="font:400 40px var(--serif);color:var(--gold-hi)">${strength()}%</div><div class="bar"><i style="width:${strength()}%"></i></div><p class="sub" style="margin-top:14px">Add a longer bio, three or more skills and a phone number to reach 100%.</p>
<div class="row"><div>Visible to alumni<small>Let alumni find and message you</small></div><label class="sw"><input type="checkbox" ${m.vis ? 'checked' : ''} onchange="setVisibility(this.checked)" aria-label="Visible"><i></i></label></div></div></div>`
      );
    };

    const addS = value => {
      const skill = (value || '').trim();
      if (!skill || S.me.skills.includes(skill)) return;
      return commit('Skill added.', async () => {
        const { error } = await supabase.from('student_profiles')
          .update({ skills: [...S.me.skills, skill] })
          .eq('profile_id', S.me.id);
        if (error) throw error;
      });
    };

    const rmS = index => {
      const skills = S.me.skills.filter((_, skillIndex) => skillIndex !== index);
      return commit('Skill removed.', async () => {
        const { error } = await supabase.from('student_profiles')
          .update({ skills })
          .eq('profile_id', S.me.id);
        if (error) throw error;
      });
    };

    const setVisibility = visible => commit(
      'Profile visibility updated.',
      async () => {
        const { error } = await supabase.from('student_profiles')
          .update({ is_visible_to_alumni: visible })
          .eq('profile_id', S.me.id);
        if (error) throw error;
      }
    );

    const uploadResume = async input => {
      const file = input.files?.[0];
      if (!file) return;
      const extension = file.name.toLowerCase().split('.').pop();
      if (!['pdf', 'docx'].includes(extension) || file.size > 5 * 1024 * 1024) {
        toast('Choose a PDF or DOCX resume under 5 MB.');
        input.value = '';
        return;
      }
      const path = `${S.me.id}/${Date.now()}-resume.${extension}`;
      const { error: uploadError } = await supabase.storage.from('resumes').upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (uploadError) return toast(uploadError.message);
      const saved = await commit('Resume uploaded.', async () => {
        const { error } = await supabase.from('student_profiles')
          .update({ resume_path: path })
          .eq('profile_id', S.me.id);
        if (error) throw error;
      });
      if (!saved) {
        const { error } = await supabase.storage.from('resumes').remove([path]);
        if (error) toast(`Resume cleanup failed: ${error.message}`);
      }
      input.value = '';
    };

    const openStudentResume = async download => {
      if (!S.me.resumePath) return toast('Upload a resume first.');
      const { data, error } = await supabase.storage.from('resumes')
        .createSignedUrl(S.me.resumePath, 60, { download: Boolean(download) });
      if (error) return toast(error.message || 'Unable to open your resume.');
      const link = document.createElement('a');
      link.href = data.signedUrl;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.click();
    };

    const saveP = async () => {
      const m = S.me;
      const pn = $('#pn');
      const batch = Number($('#pb2')?.value);
      if (!pn || !pn.value.trim()) return toast('Enter your name');
      if (!Number.isInteger(batch) || batch < 1950 || batch > 2100) return toast('Enter a valid graduation year.');
      const departmentId = $('#pd')?.value;
      return commit('Profile saved.', async () => {
        const { error: profileError } = await supabase.from('profiles')
          .update({ full_name: pn.value.trim(), phone: $('#pp').value.trim(), bio: $('#pa').value.trim() })
          .eq('id', m.id);
        if (profileError) throw profileError;
        const { error: studentError } = await supabase.from('student_profiles')
          .update({ department_id: departmentId, expected_graduation_year: batch })
          .eq('profile_id', m.id);
        if (studentError) throw studentError;
      });
    };

    V.alumni = () => {
      const q = S.q.al || '',
        d = S.q.ad || '';
      const list = () => {
        const search = (S.q.al || '').toLowerCase();
        const department = S.q.ad || '';
        return S.alumni.filter(a => (!department || a.dept == department) && (a.name + a.role + a.co + a.tags).toLowerCase().includes(search));
      };
      const drawAlumni = () => {
        const alg = $('#alg');
        if (!alg) return;
        alg.innerHTML = list().map(alCard).join('') || '<div class="empty">No alumni match. Try another filter.</div>';
      };
      window._al = drawAlumni;
      setTimeout(drawAlumni, 10);
      return (
        head('Alumni', 'Discover and search alumni by name, company, skill or department.') +
        `<div class="tools"><input placeholder="Search by name, company or skill" value="${q}" oninput="S.q.al=this.value;_al()" aria-label="Search"><select onchange="S.q.ad=this.value;_al()" aria-label="Department"><option value="">All departments</option>${[...new Set(S.alumni.map(a => a.dept))].map(x => `<option ${x == d ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="grid eq" id="alg"></div>`
      );
    };

    const reqM = id => {
      const a = A(id);
      modal(
        'Request mentorship from ' + a.name,
        `<div class="f"><label>Topic<select id="rt"><option>Career advice</option><option>Interview preparation</option><option>Industry insights</option><option>Research guidance</option></select></label><label>Message<textarea id="rm" rows="4" placeholder="Introduce yourself and what you hope to learn"></textarea></label></div>`,
        async () => {
          const rm = $('#rm');
          if (!rm || rm.value.trim().length < 10) {
            toast('Write a short message first (at least 10 characters)');
            return false;
          }
          return commit('Mentorship request sent.', async () => {
            const { error } = await supabase.from('mentorship_requests').insert({
              student_id: S.me.id,
              mentor_id: id,
              topic: $('#rt').value,
              message: rm.value.trim(),
            });
            if (error) throw error;
          });
        },
        'Send request'
      );
    };

    V.mentorship = () => {
      const t = S.tab.m || 'All',
        l = S.reqs.filter(r => t == 'All' || r.status == t);
      return (
        head('Mentorship', 'Track your requests and connect with your mentors.', `<a class="btn" href="#alumni" onclick="customRoute('alumni');return false">Find a mentor</a>`) +
        `<div class="tools"><div class="seg">${['All', 'Pending', 'Accepted'].map(x => `<button class="${x == t ? 'on' : ''}" onclick="S.tab.m='${x}';go()">${x}</button>`).join('')}</div></div><div class="card">${l.map(r => { const a = A(r.a); return `<div class="row"><div class="who"><span class="av">${ini(a.name)}</span><div><b>${a.name}</b><small>${r.topic} · ${r.date} · ${a.role}, ${a.co}</small></div></div><div class="acts" style="margin:0;align-items:center">${tag(r.status)}${r.status == 'Accepted' ? `<button class="btn s" onclick="chat('${a.id}')">Message</button>` : r.status == 'Pending' ? `<button class="btn g s" onclick="cancelReq('${r.id}')">Cancel</button>` : ''}</div></div>`; }).join('') || '<div class="empty">Nothing here yet. Find a mentor to get started.</div>'}</div>`
      );
    };

    const cancelReq = id => commit('Mentorship request cancelled.', async () => {
      const { error } = await supabase.from('mentorship_requests')
        .update({ status: 'cancelled' })
        .eq('id', id)
        .eq('student_id', S.me.id);
      if (error) throw error;
    });

    V.jobs = () => {
      const q = S.q.j || '',
        t = S.q.jt || '';
      const drawJobs = () => {
        const jl = $('#jl');
        if (!jl) return;
        const search = (S.q.j || '').toLowerCase();
        const type = S.q.jt || '';
        const l = S.jobs.filter(j => (!type || j.type == type) && (j.t + j.co + j.loc).toLowerCase().includes(search));
        jl.innerHTML =
          l.map(j => {
            const ap = S.apps.some(a => a.job == j.id);
            const canChat = S.conv.some(conversation => normalizeId(conversation.a) === normalizeId(j.by));
            return `<div class="card hov"><div style="display:flex;justify-content:space-between;gap:8px"><div><b>${j.t}</b><div class="sub" style="margin:2px 0 0">${j.co} · ${j.loc}</div></div>${tag('Open')}</div><p class="sub" style="margin:12px 0 0">${j.type} · ${j.dept}<br>Posted ${j.posted} by ${A(j.by).name}</p><div class="acts"><button class="btn g s" onclick="viewJob('${j.id}')">View details</button><button class="btn s" ${ap ? 'disabled' : ''} onclick="applyM('${j.id}')">${ap ? 'Applied' : 'Apply now'}</button><button class="btn g s" ${canChat ? '' : 'disabled'} onclick="chat('${j.by}')">${canChat ? 'Message poster' : 'Message after mentorship acceptance'}</button></div></div>`;
          }).join('') || '<div class="empty">No jobs match your search.</div>';
      };
      window._jb = drawJobs;
      setTimeout(drawJobs, 10);
      return (
        head('Jobs', 'Opportunities shared by the alumni community.') +
        `<div class="tools"><input placeholder="Search roles, companies or locations" value="${esc(q)}" oninput="S.q.j=this.value;_jb()" aria-label="Search jobs"><select onchange="S.q.jt=this.value;_jb()" aria-label="Type"><option value="">All types</option>${['Full-time', 'Internship', 'Part-time', 'Contract'].map(x => `<option ${x == t ? 'selected' : ''}>${x}</option>`).join('')}</select></div><div class="grid eq" id="jl"></div>`
      );
    };

    const uploadApplicationResume = async file => {
      if (!file) return S.me.resumePath;
      const extension = file.name.toLowerCase().split('.').pop();
      if (!['pdf', 'docx'].includes(extension) || file.size > 5 * 1024 * 1024) {
        throw new Error('Choose a PDF or DOCX resume under 5 MB.');
      }
      const path = `${S.me.id}/${Date.now()}-resume.${extension}`;
      const { error } = await supabase.storage.from('resumes').upload(path, file, {
        contentType: file.type,
        upsert: false,
      });
      if (error) throw error;
      return path;
    };

    const applyM = id => {
      const j = J(id);
      modal(
        'Apply: ' + j.t,
        `<p class="sub">${j.co} · ${j.loc}</p><div class="f"><label>Cover note<textarea id="cn" rows="5" placeholder="Why are you a great fit?"></textarea></label><label>Resume (.pdf or .docx)<input id="job-resume" type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"><small>${S.me.resumePath ? 'Leave empty to use your saved resume.' : 'Upload a resume to submit this application.'}</small></label></div>`,
        async () => {
          const cn = $('#cn');
          if (!cn || cn.value.trim().length < 10) {
            toast('Add a short cover note (at least 10 characters)');
            return false;
          }
          return commit('Application submitted.', async () => {
            let uploadedPath;
            try {
              const resumePath = await uploadApplicationResume($('#job-resume')?.files?.[0]);
              uploadedPath = resumePath === S.me.resumePath ? null : resumePath;
              if (!resumePath) throw new Error('Upload a resume from your profile or this form before applying.');
              const { error } = await supabase.from('job_applications').insert({
                job_id: id,
                applicant_id: S.me.id,
                resume_path: resumePath,
                cover_letter: cn.value.trim(),
              });
              if (error) throw error;
            } catch (error) {
              if (uploadedPath) {
                const { error: cleanupError } = await supabase.storage.from('resumes').remove([uploadedPath]);
                if (cleanupError) throw new Error(`${error.message}; resume cleanup failed: ${cleanupError.message}`);
              }
              throw error;
            }
          });
        },
        'Submit application'
      );
    };

    const viewJob = id => {
      const job = J(id);
      modal(
        job.t,
        `<p class="sub">${job.co} Â· ${job.loc} Â· ${job.type}</p><h4>Description</h4><p>${job.desc || 'No description provided.'}</p><h4>Requirements</h4><p>${job.requirements || 'No specific requirements provided.'}</p>`,
        () => true,
        'Close'
      );
    };

    const withdrawApp = id => commit('Application withdrawn.', async () => {
      const { error } = await supabase.from('job_applications')
        .update({ status: 'withdrawn' })
        .eq('id', id)
        .eq('applicant_id', S.me.id);
      if (error) throw error;
    });

    V.applications = () => {
      const st = ['Applied', 'Review', 'Interview', 'Offer'],
        c = s => S.apps.filter(a => a.status == s).length;
      return (
        head('Applications', 'Follow every application from submission to offer.', `<a class="btn" href="#jobs" onclick="customRoute('jobs');return false">Browse jobs</a>`) +
        `<div class="grid stats">${st.map(s => stat(s == 'Review' ? 'Under review' : s, c(s), 'applications')).join('')}</div><div class="card">${S.apps.map(a => { const j = J(a.job), p = (Math.max(1, st.indexOf(a.status) + 1) / 4) * 100; return `<div class="row"><div style="flex:1;min-width:0"><b>${j.t}</b><small>${j.co} · Applied ${a.date}</small><div class="bar"><i style="width:${p}%"></i></div></div><div class="acts" style="margin:0;align-items:center">${tag(a.status == 'Review' ? 'Review' : a.status)}${['Applied', 'Review', 'Interview'].includes(a.status) ? `<button class="btn g s" onclick="withdrawApp('${a.id}')">Withdraw</button>` : ''}${a.status === 'Offer' ? `<button class="btn s" onclick="chatApplication('${a.id}')">Message employer</button>` : ''}</div></div>`; }).join('') || '<div class="empty">No applications yet.</div>'}</div>`
      );
    };

    const markConversationRead = async conversation => {
      const { error } = await supabase.from('conversation_participants')
        .update({ last_read_at: new Date(Date.now() - 5000).toISOString() })
        .eq('conversation_id', conversation.id)
        .eq('user_id', S.me.id);
      if (error) throw error;
    };

    const chat = async alumniId => {
      const conversation = S.conv.find(item => normalizeId(item.a) === normalizeId(alumniId));
      if (!conversation) {
        toast('Messaging is available after the alumni accepts your mentorship request.');
        return;
      }
      try {
        await markConversationRead(conversation);
        S.cur = normalizeId(alumniId);
        await reloadData();
        customRoute('messages');
      } catch (error) {
        toast(error.message || 'Unable to open this conversation.');
      }
    };

    const chatApplication = async applicationId => {
      const application = S.apps.find(item => item.id === normalizeId(applicationId));
      if (!application || application.status !== 'Offer') {
        toast('Messaging is available after an alumni makes an offer.');
        return;
      }
      try {
        const { data, error } = await supabase.rpc('start_job_application_conversation', {
          p_application_id: application.id,
        });
        if (error) throw error;
        await reloadData();
        const conversation = S.conv.find(item => normalizeId(item.id) === normalizeId(data));
        if (!conversation) throw new Error('The offer conversation could not be loaded. Refresh and try again.');
        await markConversationRead(conversation);
        S.cur = normalizeId(conversation.a);
        await reloadData();
        customRoute('messages');
      } catch (error) {
        toast(error.message || 'Unable to open the offer conversation.');
      }
    };

    V.messages = () => {
      const cur = S.cur ? S.conv.find(c => normalizeId(c.a) === normalizeId(S.cur)) : null;
      return (
        head('Messages', 'Chat with alumni and mentors.') +
        `<div class="card chat ${cur ? 'open' : ''}"><div class="cl">${S.conv.map(c => { const a = A(c.a), l = c.m[c.m.length - 1]; return `<div class="ci ${normalizeId(c.a) === normalizeId(S.cur) ? 'on' : ''}" onclick="chat('${c.a}')"><span class="av">${ini(a.name)}</span><div style="flex:1;min-width:0"><b>${a.name}</b><small>${l ? l.t : 'Say hello'}</small></div>${c.unread ? `<span class="n" style="background:var(--wine-hi);border-radius:99px;padding:1px 8px;font-size:11px">${c.unread}</span>` : ''}</div>`; }).join('')}</div>
<div class="ct">${cur ? `<div class="hd"><button class="btn g s back" onclick="S.cur=null;go()">Back</button> <b>${A(cur.a).name}</b><div class="mu">${A(cur.a).role}, ${A(cur.a).co}</div></div><div class="msgs" id="ms2">${cur.m.map(x => `<div class="m ${x.me ? 'me' : ''}">${x.t}<small>${x.time}</small></div>`).join('') || '<div class="empty">Start the conversation.</div>'}</div><div class="send"><input id="mi" placeholder="Write a message" onkeydown="if(event.key=='Enter')sendM()" aria-label="Message"><button class="btn" onclick="sendM()">Send</button></div>` : '<div class="empty" style="margin:auto">Select a conversation</div>'}</div></div>`
      );
    };

    const sendM = async () => {
      const input = $('#mi');
      const v = input ? input.value.trim() : '';
      if (!v) return;
      const c = S.conv.find(x => normalizeId(x.a) === normalizeId(S.cur));
      if (!c) return;
      const sent = await commit('Message sent.', async () => {
        const { error } = await supabase.from('messages').insert({
          conversation_id: c.id,
          sender_id: S.me.id,
          content: v,
        });
        if (error) throw error;
        await markConversationRead(c);
      });
      if (sent) {
        const messages = $('#ms2');
        if (messages) messages.scrollTop = messages.scrollHeight;
        $('#mi')?.focus();
      }
    };

    V.events = () =>
      head('Events', 'Discover what’s happening and reserve your seat.') +
      `<div class="grid eq">${S.events.map(e => `<div class="card hov"><div style="display:flex;gap:14px">${fdate(e.d)}<div style="flex:1"><b>${e.t}</b><div class="sub" style="margin:0">${e.v}</div><div class="bar"><i style="width:${e.cap ? Math.min(100, (e.reg / e.cap) * 100) : 0}%"></i></div><small class="mu">${e.reg} of ${e.cap || 'unlimited'} registered</small></div></div><div class="acts">${e.mine ? `${tag('Registered')}<button class="btn g s" onclick="regE('${e.id}')">Cancel</button>` : `<button class="btn s" onclick="regE('${e.id}')">Register</button>`}</div></div>`).join('') || '<div class="empty">No upcoming events.</div>'}</div>`;

    const regE = id => {
      const e = S.events.find(x => x.id == id);
      if (!e) return;
      return commit(e.mine ? 'Event registration cancelled.' : 'You are registered for this event.', async () => {
        if (e.mine) {
          const { error } = await supabase.from('event_registrations')
            .update({ attendance_status: 'cancelled' })
            .eq('event_id', e.id)
            .eq('user_id', S.me.id)
            .eq('attendance_status', 'registered');
          if (error) throw error;
        } else {
          await registerForEvent(supabase, e.id, S.me.id);
        }
      });
    };

    const markNotificationRead = id => commit('Notification marked as read.', async () => {
      const { error } = await supabase.from('notifications')
        .update({ is_read: true })
        .eq('id', id)
        .eq('user_id', S.me.id);
      if (error) throw error;
    });

    const markNotificationsRead = () => commit('Notifications marked as read.', async () => {
      const { error } = await supabase.from('notifications')
        .update({ is_read: true })
        .eq('user_id', S.me.id)
        .eq('is_read', false);
      if (error) throw error;
    });

    const openNotification = async (id, tab) => {
      const notification = S.notes.find(item => item.id === id);
      if (notification && !notification.read) {
        const saved = await markNotificationRead(id);
        if (!saved) return;
      }
      customRoute(tab);
    };

    V.notifications = () => {
      const t = S.tab.n || 'All',
        l = S.notes.filter(n => t == 'All' || !n.read);
      return (
        head('Notifications', 'Updates and reminders from across Alumnex.', `<button class="btn g" onclick="markNotificationsRead()">Mark all as read</button>`) +
        `<div class="tools"><div class="seg">${['All', 'Unread'].map(x => `<button class="${x == t ? 'on' : ''}" onclick="S.tab.n='${x}';go()">${x}</button>`).join('')}</div></div><div class="card">${l.map(n => `<div class="nt ${n.read ? '' : 'un'}" onclick="openNotification('${n.id}','${n.to}')"><span class="pt"></span><div><b>${n.t}</b><div>${n.m}</div><small class="mu">${n.time}</small></div></div>`).join('') || '<div class="empty">You’re all caught up.</div>'}</div>`
      );
    };

    function side() {
      const bd = { messages: munr(), notifications: unr() };
      root.querySelectorAll('#nav [data-r]').forEach(a => {
        const n = bd[a.dataset.r];
        const b = a.querySelector('.n');
        if (b) {
          b.textContent = n || '';
          b.style.display = n ? '' : 'none';
        }
      });
      const bdTop = $('#bd');
      if (bdTop) bdTop.style.display = unr() ? 'block' : 'none';
      const mnm = $('#mnm');
      if (mnm) mnm.textContent = unescapeHtml(S.me.name);
      const hav = $('#hav');
      if (hav) hav.textContent = ini(unescapeHtml(S.me.name));
    }

    function anim() {
      root.querySelectorAll('.page .card,.page .hero').forEach((c, i) => c.style.setProperty('--d', i));
      root.querySelectorAll('.stat .v').forEach(v => {
        const t = v.textContent.trim();
        if (!/^\d+%?$/.test(t)) return;
        const pc = t.endsWith('%'),
          n = parseInt(t),
          t0 = performance.now();
        (function f(now) {
          const k = Math.min(1, (now - t0) / 1200);
          v.textContent = Math.round(n * (1 - Math.pow(1 - k, 3))) + (pc ? '%' : '');
          if (k < 1) requestAnimationFrame(f);
        })(t0);
      });
    }

    function customRoute(r, keep) {
      if (!V[r]) {
        r = tabFromPath[r] || 'dashboard';
      }
      const nav = $('#nav');
      if (nav) {
        nav.innerHTML = R.map(
          (x, i) =>
            `<a style="--i:${i}" href="#${x[0]}" data-r="${x[0]}" class="${x[0] == r ? 'on' : ''}"><svg fill="none" stroke="currentColor" stroke-width="1.8" viewBox="0 0 24 24"><path d="${ic[x[0]]}"/></svg>${x[1]}<span class="n"></span></a>`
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
      side();
      if (!keep) anim();
      if (r == 'messages') {
        const m = $('#ms2');
        if (m) m.scrollTop = 1e5;
      }

      const targetPath = pathForTab[r] || '/student/' + r;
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
      } else if (href.startsWith('/student/')) {
        const seg = href.split('/')[2];
        const tab = tabFromPath[seg] || seg;
        if (V[tab]) {
          e.preventDefault();
          customRoute(tab);
        }
      }
    }
    root.addEventListener('click', handleLinkClick);

    const closeSearch = () => {
      const b = $('#sres');
      if (b) b.style.display = 'none';
      const input = $('#gs');
      if (input) input.value = '';
    };

    const signOut = () => {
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
          ...S.alumni.filter(a => (a.name + a.co).toLowerCase().includes(q)).map(a => [a.name + ' · Alumni', 'alumni']),
          ...S.jobs.filter(j => (j.t + j.co).toLowerCase().includes(q)).map(j => [j.t + ' · Job', 'jobs']),
          ...S.events.filter(x => x.t.toLowerCase().includes(q)).map(x => [x.t + ' · Event', 'events']),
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
      if (e.key == 'Escape') closeM();
    };
    document.addEventListener('keydown', onKeyDown);

    const onDocClick = e => {
      if (!e.target.closest('.search')) closeSearch();
    };
    document.addEventListener('click', onDocClick);

    // Expose methods onto window for inline handlers
    window.S = S;
    window.V = V;
    window.toast = toast;
    window.modal = modal;
    window.closeM = closeM;
    window.go = go;
    window.side = side;
    window.addS = addS;
    window.rmS = rmS;
    window.setVisibility = setVisibility;
    window.uploadResume = uploadResume;
    window.openStudentResume = openStudentResume;
    window.saveP = saveP;
    window.reqM = reqM;
    window.cancelReq = cancelReq;
    window.applyM = applyM;
    window.viewJob = viewJob;
    window.withdrawApp = withdrawApp;
    window.regE = regE;
    window.markNotificationsRead = markNotificationsRead;
    window.openNotification = openNotification;
    window.chat = chat;
    window.chatApplication = chatApplication;
    window.sendM = sendM;
    window.closeSearch = closeSearch;
    window.signOut = signOut;
    window.customRoute = customRoute;
    window.$ = s => root.querySelector(s);

    const hashTab = window.location.hash ? window.location.hash.slice(1) : null;
    const pathSeg = pathname.split('/')[2];
    const resolvedTab = hashTab && V[hashTab] ? hashTab : tabFromPath[initialTab] || tabFromPath[pathSeg] || 'dashboard';
    let active = true;
    const page = $('#page');
    const initializeDashboard = async () => {
      if (!page) return;
      page.innerHTML = '<div class="card" role="status">Loading your Alumnex dashboard…</div>';
      try {
        await reloadData();
        if (active) customRoute(resolvedTab);
      } catch (error) {
        if (!active) return;
        page.innerHTML = `<div class="card" role="alert"><h3>Unable to load your dashboard</h3><p>${esc(error.message || 'Please try again.')}</p><button class="btn" onclick="retryDashboard()">Try again</button></div>`;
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
      window.removeEventListener('hashchange', onHashChange);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('click', onDocClick);
    };
  }, [initialTab, pathname, router]);

  return (
    <div className="student-portal" ref={containerRef}>
      <div className="shell">
        <header id="top" className="intro">
          <div className="r1">
            <a className="logo" href="/student/dashboard" aria-label="Alumnex">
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
              <input id="gs" placeholder="Search alumni, jobs and events" autoComplete="off" />
              <div className="sres" id="sres" />
            </div>
            <div className="hr">
              <a className="ib" href="#notifications" aria-label="Notifications" onClick={e => { e.preventDefault(); if (window.customRoute) window.customRoute('notifications'); }}>
                <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 9a6 6 0 1 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4"/></svg>
                <span className="dot" id="bd" />
              </a>
              <a className="chip2" href="#profile" aria-label="Profile" onClick={e => { e.preventDefault(); if (window.customRoute) window.customRoute('profile'); }}>
                <span className="av" id="hav">U</span>
                <span><b id="mnm">My profile</b><small>Student</small></span>
              </a>
              <button className="ib" id="so-btn" aria-label="Sign out" title="Sign out" onClick={() => window.signOut && window.signOut()}>
                <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M9 4H5v16h4M16 8l4 4-4 4M20 12H9"/></svg>
              </button>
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
