'use client';

import { useEffect, useRef } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { createSupabaseBrowserClient } from '@/lib/supabase/browser';
import { loadAlumniDashboard, normalizeId, unescapeHtml, registerForEvent } from '@/lib/supabase/dashboard-data';
import './alumni-dashboard.css';

export default function AlumniDashboard({ initialTab = 'dashboard', createJob = false }) {
  const router = useRouter();
  const pathname = usePathname();
  const containerRef = useRef(null);

  useEffect(() => {
    const root = containerRef.current;
    if (!root) return;

    const $ = s => root.querySelector(s);
    const ini = n => (n || '').split(' ').map(x => x[0]).join('').slice(0, 2);

    const esc = s =>
      String(s || '').replace(/&(?!(?:amp|lt|gt|quot|#39);)|[<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const tag = s => `<span class="tag t-${esc(s)}">${esc(s)}</span>`;

    const S = {
      me: { id: '', name: '', dept: '', departmentId: '', batch: '', batchId: '', company: '', title: '', loc: '', bio: '', phone: '', skills: [], li: '', web: '', photo: null, cover: null, edu: [], achv: [], mil: [] },
      exp: [],
      P: {},
      reqs: [],
      jobs: [],
      other: [],
      camps: [],
      don: [],
      events: [],
      notes: [],
      conv: [],
      departments: [],
      batches: [],
      cur: null,
      q: {},
      tab: {},
    };
    const supabase = createSupabaseBrowserClient();
    let active = true;

    async function reloadData() {
      const data = await loadAlumniDashboard(supabase);
      Object.assign(S, data);
      S.P = data.profiles && typeof data.profiles === 'object' ? data.profiles : Object.create(null);
      S.conv = Array.isArray(data.conv)
        ? data.conv.map(conversation => ({ ...conversation, p: normalizeId(conversation.p), m: Array.isArray(conversation.m) ? conversation.m : [] }))
        : [];
      S.me.edu = data.education.map(item => ({ id: item.id, d: item.d, y: item.y }));
      S.me.achv = data.achievements.filter(item => item.category !== 'milestone');
      S.me.mil = data.achievements.filter(item => item.category === 'milestone');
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
      career: 'M3 8h18v12H3zM9 8V5h6v3M3 13h18',
      mentorship: 'M12 3l2.5 5 5.5.8-4 3.9.9 5.5-4.9-2.6-4.9 2.6.9-5.5-4-3.9 5.5-.8z',
      jobs: 'M5 3h14v18H5zM9 8h6M9 12h6M9 16h4',
      donations: 'M12 21s-8-5-8-11a4.5 4.5 0 0 1 8-2.5A4.5 4.5 0 0 1 20 10c0 6-8 11-8 11z',
      messages: 'M4 5h16v11H9l-5 4z',
      events: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
      notifications: 'M6 9a6 6 0 1 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4',
    };

    const R = [
      ['dashboard', 'Dashboard'],
      ['profile', 'My Profile'],
      ['career', 'Career & Experience'],
      ['mentorship', 'Mentorship'],
      ['jobs', 'Jobs'],
      ['events', 'Events'],
      ['donations', 'Donations'],
      ['messages', 'Messages'],
      ['notifications', 'Notifications'],
    ];

    const tabFromPath = {
      dashboard: 'dashboard',
      overview: 'dashboard',
      profile: 'profile',
      career: 'career',
      mentorship: 'mentorship',
      jobs: 'jobs',
      events: 'events',
      donations: 'donations',
      messages: 'messages',
      notifications: 'notifications',
    };

    const pathForTab = {
      dashboard: '/alumni/dashboard',
      profile: '/alumni/profile',
      career: '/alumni/career',
      mentorship: '/alumni/mentorship',
      jobs: '/alumni/jobs',
      events: '/alumni/events',
      donations: '/alumni/donations',
      messages: '/alumni/messages',
      notifications: '/alumni/notifications',
    };

    const unr = () => S.notes.filter(n => !n.read).length;
    const munr = () => S.conv.reduce((a, c) => a + c.unread, 0);
    const pend = () => S.reqs.filter(r => r.status === 'Pending').length;
    const pct = () => {
      const m = S.me;
      return Math.min(
        100,
        (m.photo ? 15 : 0) +
          (m.bio && m.bio.length > 40 ? 25 : 0) +
          (m.skills.length >= 3 ? 20 : 0) +
          (m.li ? 15 : 0) +
          (S.exp.length ? 10 : 0) +
          (m.edu.length ? 10 : 0) +
          (m.achv.length ? 5 : 0)
      );
    };

    const av = (n, ph, cls = 'av') => `<span class="${cls}" ${ph ? `style="background-image:url(${ph})"` : ''}>${ph ? '' : ini(n)}</span>`;
    const profileFor = id => {
      const profile = S.P[normalizeId(id)];
      return Array.isArray(profile) ? profile : ['Alumnex member', ''];
    };
    const pav = id => av(profileFor(id)[0]);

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

    const notify = (t, m, to) => S.notes.unshift({ t, m, time: 'Just now', read: false, to });
    const v = id => {
      const el = $('#' + id);
      return el ? el.value.trim() : '';
    };

    const head = (h, p, a = '') => `<div class="ph"><div><span class="eb">Alumni portal</span><h1>${h}</h1><p>${p}</p></div><div class="acts" style="margin:0">${a}</div></div>`;
    const stat = (l, n, s) => `<div class="card stat hov"><div class="l">${l}</div><div class="v">${n}</div><span class="mu">${s}</span></div>`;
    const fdate = d => {
      const x = new Date(d.length === 10 ? `${d}T00:00` : d);
      return `<div class="date"><b>${x.getDate()}</b><span>${x.toLocaleString('en', { month: 'short' })}</span></div>`;
    };
    const tabs = (k, l) =>
      `<div class="seg">${l
        .map(
          x =>
            `<button class="${x == (S.tab[k] || l[0]) ? 'on' : ''}" onclick="S.tab['${k}']='${x}';go()">${x}</button>`
        )
        .join('')}</div>`;
    const money = (n, currency = 'BDT') => `${currency} ${Number(n).toLocaleString('en')}`;
    const today = new Date().toISOString().slice(0, 10);

    const V = {};
    let activeTab = 'dashboard';

    const go = () => {
      customRoute(activeTab, 1);
    };

    V.dashboard = () => {
      const m = S.me,
        pr = S.reqs.filter(r => r.status == 'Pending'),
        up = S.events.filter(e => e.d >= today).slice(0, 3);
      return (
        `<div class="hero">${[10, 28, 46, 63, 80].map((l, i) => `<i style="left:${l}%;animation-delay:${i * 1.6}s"></i>`).join('')}<div class="ring" style="--p:${pct()}"><b>${pct()}%</b><small>Profile</small></div><div class="who">${av(m.name, m.photo)}<div><small style="color:var(--muted)">${esc(m.title)} · ${esc(m.company)}</small></div></div><h1>Welcome back, ${esc(m.name.split(' ')[0])}. <em>Your story shapes the next generation.</em></h1><p>Mentor students, share opportunities and keep your professional presence strong.</p><div class="acts" style="margin:0"><a class="btn" href="#jobs" onclick="S.tab.j='My posts';customRoute('jobs');setTimeout(()=>jobM(),60);return false">Post a job</a><a class="btn g" href="#mentorship" onclick="customRoute('mentorship');return false">Review requests</a><a class="btn g" href="#donations" onclick="customRoute('donations');return false">Donate</a><a class="btn g" href="#career" onclick="customRoute('career');return false">Update career</a></div></div>
<div class="grid stats">${stat('Pending requests', pr.length, 'From students') + stat('Active mentees', S.reqs.filter(r => r.status == 'Accepted').length, 'Ongoing mentorship') + stat('Open job posts', S.jobs.filter(j => j.status == 'Open').length, S.jobs.reduce((a, j) => a + j.ap.length, 0) + ' applicants in total') + stat('Events registered', S.events.filter(e => e.mine && e.d >= today).length, 'Upcoming')}</div>
<div class="grid two" style="margin-bottom:16px"><div style="display:grid;gap:16px"><div class="card"><h3>Mentorship requests</h3><div class="sub">Students waiting for your reply</div>${pr.map(r => `<div class="row"><div class="who">${pav(r.s)}<div><b>${profileFor(r.s)[0] || 'Student'}</b><small>${r.topic}</small></div></div><div class="acts" style="margin:0"><button class="btn s" onclick="decide('${r.id}','Accepted')">Accept</button><button class="btn no s" onclick="decide('${r.id}','Declined')">Decline</button></div></div>`).join('') || '<div class="empty">No pending requests.</div>'}</div>
<div class="card"><h3>Your job posts</h3><div class="sub">Status and applicants</div>${S.jobs.map(j => `<div class="row"><div><b>${esc(j.t)}</b><small>${j.ap.length} applicants · Posted ${j.posted}</small></div>${tag(j.status)}</div>`).join('')}</div>
<div class="card"><h3>Upcoming events</h3><div class="sub">Where the community meets next</div>${up.map(e => `<div class="row"><div class="who">${fdate(e.d)}<div><b>${e.t}</b><small>${e.v}</small></div></div>${e.mine ? tag('Registered') : `<button class="btn g s" onclick="regE('${e.id}')">Register</button>`}</div>`).join('')}</div></div>
<div style="display:grid;gap:16px;align-content:start"><div class="card"><h3>Profile completion</h3><div style="font:400 40px var(--serif);color:var(--iv)">${pct()}%</div><div class="bar"><i style="width:${pct()}%"></i></div><p class="sub" style="margin:12px 0 0">${pct() < 100 ? 'Add a profile photo, professional details or career history to improve your profile.' : 'Your profile is complete.'}</p><div class="acts"><a class="btn g s" href="#profile" onclick="customRoute('profile');return false">Improve profile</a></div></div>
<div class="card"><h3>Recent messages</h3><div class="sub">&nbsp;</div>${S.conv.slice(0, 3).map(c => { const l = c.m[c.m.length - 1]; return `<div class="row" style="cursor:pointer" onclick="chat('${c.p}')"><div class="who">${pav(c.p)}<div style="min-width:0"><b>${profileFor(c.p)[0]}</b><small>${l ? esc(l.t).slice(0, 42) : ''}</small></div></div>${c.unread ? '<span class="dot" style="position:static"></span>' : ''}</div>`; }).join('')}</div>
<div class="card"><h3>Notifications</h3><div class="sub">Latest updates</div>${S.notes.slice(0, 3).map(n => `<div class="row"><div><b>${n.t}</b><small>${n.m}</small></div></div>`).join('')}</div></div></div>`
      );
    };

    V.profile = () => {
      const m = S.me;
      return (
        head('My profile', 'How students and fellow alumni see you.', `<button class="btn" onclick="saveP()">Save changes</button>`) +
        `<div class="card"><div class="cover" id="cv"></div><div style="display:flex;align-items:flex-end;gap:14px;flex-wrap:wrap">${av(m.name, m.photo, 'av pav')}<label class="btn g s" style="cursor:pointer;margin-bottom:6px">Change photo<input type="file" accept=".jpg,.jpeg,.png,.webp" hidden onchange="up(this,'photo')"></label></div></div>
<div class="grid two" style="margin-top:16px"><div class="card"><div class="f"><div class="c2"><label>Full name<input id="pn" value="${esc(m.name)}"></label><label>Graduation batch<input id="pbt" type="number" value="${m.batch}" readonly></label></div><label>Department<input id="pd" value="${esc(m.dept)}" readonly></label><div class="c2"><label>Current company<input id="pc" value="${esc(m.company)}" readonly></label><label>Designation<input id="pt" value="${esc(m.title)}" readonly></label></div><label>Professional biography<textarea id="pa" rows="4">${esc(m.bio)}</textarea></label><div class="c2"><label>LinkedIn<input id="pl" value="${esc(m.li)}" placeholder="linkedin.com/in/…"></label><label>Website or other link<input id="pw" value="${esc(m.web)}" placeholder="yoursite.com"></label></div>
<label>Skills and expertise<div>${m.skills.map((s, i) => `<span class="chip">${esc(s)}<button onclick="rmS(${i})" aria-label="Remove ${esc(s)}">×</button></span>`).join('')}</div><input id="ps2" placeholder="Type a skill and press Enter" onkeydown="if(event.key=='Enter'){addS(this.value);this.value=''}"></label></div></div>
<div class="card"><h3>Academic history</h3><div class="sub">Degrees and institutions</div><div class="tl">${m.edu.map(e => `<div><b>${esc(e.d)}</b><small>${esc(e.y)} <a href="#profile" onclick="delEdu('${e.id}');return false" style="color:var(--err);margin-left:8px">Remove</a></small></div>`).join('') || '<small>No entries yet.</small>'}</div><button class="btn g s" onclick="eduM()">Add degree</button><h3 style="margin-top:22px">Career history</h3><div class="sub">${esc(m.title)} at ${esc(m.company)}, plus ${S.exp.length} earlier roles</div><a class="btn g s" href="#career" onclick="customRoute('career');return false">Manage career</a></div></div>`
      );
    };

    const up = async (el, k) => {
      const f = el.files[0];
      if (!f) return;
      if (k !== 'photo') return toast('Cover image uploads are not supported by the configured storage schema.');
      const extension = f.name.toLowerCase().split('.').pop();
      if (!['jpg', 'jpeg', 'png', 'webp'].includes(extension) || f.size > 4e6) {
        el.value = '';
        return toast('Choose a JPG, PNG or WebP image under 4 MB.');
      }
      const path = `${S.me.id}/avatar.${extension}`;
      const previousPath = S.me.photoPath;
      const { error: uploadError } = await supabase.storage.from('avatars').upload(path, f, {
        contentType: f.type,
        upsert: true,
      });
      if (uploadError) return toast(uploadError.message);
      const saved = await commit('Profile photo updated.', async () => {
        const { error } = await supabase.from('profiles').update({ avatar_path: path }).eq('id', S.me.id);
        if (error) throw error;
      });
      if (!saved && previousPath !== path) {
        const { error } = await supabase.storage.from('avatars').remove([path]);
        if (error) toast(`Photo cleanup failed: ${error.message}`);
      }
      if (saved && previousPath && previousPath !== path) {
        const { error } = await supabase.storage.from('avatars').remove([previousPath]);
        if (error) toast(`Old photo cleanup failed: ${error.message}`);
      }
      el.value = '';
    };

    const addS = x => {
      x = (x || '').trim();
      if (!x || S.me.skills.includes(x)) return;
      return commit('Skill added.', async () => {
        const { error } = await supabase.from('alumni_profiles')
          .update({ skills: [...S.me.skills, x] })
          .eq('profile_id', S.me.id);
        if (error) throw error;
      });
    };

    const rmS = i => {
      return commit('Skill removed.', async () => {
        const { error } = await supabase.from('alumni_profiles')
          .update({ skills: S.me.skills.filter((_, index) => index !== i) })
          .eq('profile_id', S.me.id);
        if (error) throw error;
      });
    };

    const saveP = () => {
      if (!v('pn')) return toast('Enter your name');
      return commit('Profile saved.', async () => {
        const { error: profileError } = await supabase.from('profiles').update({
          full_name: v('pn'),
          bio: v('pa'),
        }).eq('id', S.me.id);
        if (profileError) throw profileError;
        const { error: alumniError } = await supabase.from('alumni_profiles').update({
          linkedin_url: v('pl'),
          website_url: v('pw'),
        }).eq('profile_id', S.me.id);
        if (alumniError) throw alumniError;
      });
    };

    const eduM = () =>
      modal(
        'Add degree',
        `<div class="f"><label>Institution<input id="ei" required></label><label>Degree<input id="ed" required placeholder="e.g. B.Sc. in Computer Science"></label><label>Level<select id="el"><option value="bachelors">Bachelor’s</option><option value="postgrad_diploma">Postgraduate diploma</option><option value="masters">Master’s</option><option value="phd">PhD</option><option value="other">Other</option></select></label><div class="c2"><label>Start year<input id="es" type="number" min="1950" max="2100"></label><label>End year<input id="ee" type="number" min="1950" max="2100"></label></div></div>`,
        async () => {
          const startYear = Number(v('es')) || null;
          const endYear = Number(v('ee')) || null;
          if (!v('ei') || !v('ed')) {
            toast('Enter an institution and degree');
            return false;
          }
          if ((startYear && (startYear < 1950 || startYear > 2100)) || (endYear && (endYear < 1950 || endYear > 2100)) || (startYear && endYear && endYear < startYear)) {
            toast('Enter valid study years.');
            return false;
          }
          return commit('Degree added.', async () => {
            const { error } = await supabase.from('alumni_education_history').insert({
              alumni_id: S.me.id,
              institution: v('ei'),
              degree: v('ed'),
              level: v('el'),
              start_year: startYear,
              end_year: endYear,
            });
            if (error) throw error;
          });
        }
      );

    const delEdu = id => commit('Degree removed.', async () => {
      const { error } = await supabase.from('alumni_education_history')
        .delete().eq('id', id).eq('alumni_id', S.me.id);
      if (error) throw error;
    });

    V.career = () => {
      const m = S.me;
      return (
        head('Career & Experience', 'Keep your professional story up to date.', `<button class="btn" onclick="expM()">Add experience</button><button class="btn g" onclick="milM()">Share a milestone</button>`) +
        `<div class="grid two"><div style="display:grid;gap:16px"><div class="card"><h3>Current position</h3><div class="sub">Shown at the top of your profile</div><div class="f"><div class="c2"><label>Job title<input id="ct" value="${esc(m.title)}"></label><label>Company<input id="cc" value="${esc(m.company)}"></label></div><div><button class="btn s" onclick="updateCurrentPosition()">Update position</button></div></div></div>
<div class="card"><h3>Experience</h3><div class="sub">Previous roles</div><div class="tl">${S.exp.map(e => `<div><b>${esc(e.t)} · ${esc(e.co)}</b><small>${esc(e.y)}</small><span>${esc(e.d)}</span><div class="acts" style="margin-top:6px"><button class="btn g s" onclick="expM('${e.id}')">Edit</button><button class="btn no s" onclick="delExp('${e.id}')">Remove</button></div></div>`).join('') || '<small>No previous roles yet.</small>'}</div></div></div>
<div style="display:grid;gap:16px;align-content:start"><div class="card"><h3>Achievements</h3><div class="sub">Highlights of your work</div>${m.achv.map(a => `<div class="row"><span>${esc(a.title)}</span><button class="btn no s" onclick="rmAchv('${a.id}')">Remove</button></div>`).join('')}<div class="tools" style="margin:12px 0 0"><input id="an" placeholder="Add an achievement" onkeydown="if(event.key=='Enter')addA()"><button class="btn s" onclick="addA()">Add</button></div></div>
<div class="card"><h3>Career milestones</h3><div class="sub">Shared with the community</div><div class="tl">${m.mil.map(x => `<div><b>${esc(x.title)}</b><small>${x.date || ''}</small></div>`).join('') || '<small>No milestones yet.</small>'}</div></div></div></div>`
      );
    };

    const updateCurrentPosition = () => {
      if (!v('ct') || !v('cc')) return toast('Enter a job title and company.');
      return commit('Current position updated.', async () => {
        const values = {
          job_title: v('ct'),
          organization: v('cc'),
          is_current: true,
          end_date: null,
        };
        const current = S.currentEmployment;
        const changed = current && (
          unescapeHtml(current.t).toLowerCase() !== values.job_title.toLowerCase()
          || unescapeHtml(current.co).toLowerCase() !== values.organization.toLowerCase()
        );
        const setCurrent = fields => supabase.from('alumni_employment_history')
          .update(fields)
          .eq('id', current.id)
          .eq('alumni_id', S.me.id);
        // A different role: move the old one into history instead of overwriting it.
        const archive = changed && current.startDate < today;
        if (current && !archive) {
          const { error } = await setCurrent(values);
          if (error) throw error;
          return;
        }
        if (archive) {
          const { error } = await setCurrent({ is_current: false, end_date: today });
          if (error) throw error;
        }
        const { error } = await supabase.from('alumni_employment_history').insert({
          alumni_id: S.me.id,
          ...values,
          start_date: today,
        });
        if (error) {
          if (archive) await setCurrent({ is_current: true, end_date: null });
          throw error;
        }
      });
    };

    const addA = () => {
      const x = v('an');
      if (!x) return;
      return commit('Achievement added.', async () => {
        const { error } = await supabase.from('alumni_achievements').insert({
          alumni_id: S.me.id,
          title: x,
          category: 'other',
        });
        if (error) throw error;
      });
    };

    const rmAchv = id => commit('Achievement removed.', async () => {
      const { error } = await supabase.from('alumni_achievements')
        .delete().eq('id', id).eq('alumni_id', S.me.id);
      if (error) throw error;
    });

    const expM = id => {
      const e = S.exp.find(item => item.id === id) || { t: '', co: '', startDate: '', endDate: '', d: '' };
      modal(
        id == null ? 'Add experience' : 'Edit experience',
        `<div class="f"><div class="c2"><label>Title<input id="xt" value="${esc(e.t)}"></label><label>Company<input id="xc" value="${esc(e.co)}"></label></div><div class="c2"><label>Start year<input id="xs" type="number" min="1950" max="2100" value="${e.startDate ? new Date(e.startDate).getFullYear() : ''}"></label><label>End year<input id="xe" type="number" min="1950" max="2100" value="${e.endDate ? new Date(e.endDate).getFullYear() : ''}"></label></div><label>Description<textarea id="xd" rows="3">${esc(e.d)}</textarea></label></div>`,
        async () => {
          if (!v('xt') || !v('xc')) {
            toast('Add a title and company');
            return false;
          }
          const startYear = Number(v('xs'));
          const endYear = Number(v('xe')) || null;
          if (!Number.isInteger(startYear) || startYear < 1950 || startYear > 2100 || (endYear && (endYear < startYear || endYear > 2100))) {
            toast('Enter valid start and end years.');
            return false;
          }
          return commit('Experience saved.', async () => {
            const values = {
              job_title: v('xt'),
              organization: v('xc'),
              // keep the exact dates unless the year was changed
              start_date: e.startDate && new Date(e.startDate).getFullYear() === startYear ? e.startDate : `${startYear}-01-01`,
              end_date: !endYear ? null : e.endDate && new Date(e.endDate).getFullYear() === endYear ? e.endDate : `${endYear}-12-31`,
              description: v('xd') || null,
              is_current: false,
            };
            const result = id
              ? await supabase.from('alumni_employment_history').update(values).eq('id', id).eq('alumni_id', S.me.id)
              : await supabase.from('alumni_employment_history').insert({ alumni_id: S.me.id, ...values });
            if (result.error) throw result.error;
          });
        }
      );
    };

    const delExp = id => commit('Experience removed.', async () => {
      const { error } = await supabase.from('alumni_employment_history')
        .delete().eq('id', id).eq('alumni_id', S.me.id);
      if (error) throw error;
    });

    const milM = () =>
      modal(
        'Share a career milestone',
        `<div class="f"><label>Milestone<input id="mt" placeholder="e.g. Promoted to Engineering Lead"></label><label>When<input id="md" type="date"></label></div>`,
        async () => {
          if (!v('mt')) {
            toast('Describe your milestone');
            return false;
          }
          return commit('Milestone saved.', async () => {
            const { error } = await supabase.from('alumni_achievements').insert({
              alumni_id: S.me.id,
              title: v('mt'),
              category: 'milestone',
              achieved_on: v('md') || null,
            });
            if (error) throw error;
          });
        },
        'Share'
      );

    V.mentorship = () => {
      const t = S.tab.m || 'Requests',
        l = S.reqs.filter(r => (t == 'Requests' ? r.status == 'Pending' : t == 'Mentees' ? r.status == 'Accepted' : ['Completed', 'Declined', 'Cancelled'].includes(r.status)));
      return (
        head('Mentorship', 'Guide students and manage your mentoring relationships.') +
        `<div class="card mentor-availability"><div><h3>Mentorship availability</h3><p class="sub">${S.me.verificationStatus === 'verified' ? 'Let students know you are open to mentoring requests.' : `Available after alumni verification (${esc(S.me.verificationStatus)}).`}</p></div><label class="sw"><input type="checkbox" ${S.me.mentor ? 'checked' : ''} ${S.me.verificationStatus === 'verified' || S.me.mentor ? '' : 'disabled'} onchange="toggleMentorship(this.checked)" aria-label="Available for mentorship"><i></i></label></div>` +
        `<div class="tools">${tabs('m', ['Requests', 'Mentees', 'History'])}</div><div class="card">${l.map(r => `<div class="row"><div class="who">${pav(r.s)}<div><b>${profileFor(r.s)[0]} <span class="mu">${profileFor(r.s)[1]}</span></b><small>${r.topic} · ${r.date}</small><small style="color:var(--soft);margin-top:4px">${esc(r.msg)}</small></div></div><div class="acts" style="margin:0;align-items:center">${r.status == 'Pending' ? `<button class="btn s" onclick="decide('${r.id}','Accepted')">Accept</button><button class="btn no s" onclick="decide('${r.id}','Declined')">Decline</button>` : r.status == 'Accepted' ? `<button class="btn s" onclick="chat('${r.s}')">Message</button><button class="btn g s" onclick="endM('${r.id}')">Complete</button>` : tag(r.status)}</div></div>`).join('') || '<div class="empty">Nothing here yet.</div>'}</div>`
      );
    };

    const toggleMentorship = available => {
      if (available && S.me.verificationStatus !== 'verified') {
        toast('Mentorship availability requires verified alumni status.');
        return;
      }
      return commit(available ? 'Mentorship availability enabled.' : 'Mentorship availability disabled.', async () => {
        const { error } = await supabase.from('alumni_profiles')
          .update({ is_mentor_available: available })
          .eq('profile_id', S.me.id);
        if (error) throw error;
      });
    };

    const decide = (id, status) => commit(status === 'Accepted' ? 'Request accepted.' : 'Request declined.', async () => {
      const { error } = await supabase.from('mentorship_requests')
        .update({ status: status.toLowerCase() })
        .eq('id', id)
        .eq('mentor_id', S.me.id);
      if (error) throw error;
    });

    const endM = id => {
      return commit('Mentorship marked as completed.', async () => {
        const { error } = await supabase.from('mentorship_requests')
          .update({ status: 'completed' })
          .eq('id', id)
          .eq('mentor_id', S.me.id);
        if (error) throw error;
      });
    };

    V.jobs = () => {
      const t = S.tab.j || 'My posts';
      return (
        head('Jobs', 'Share opportunities with students and fellow alumni.', `<button class="btn" onclick="jobM()">Create job post</button>`) +
        `<div class="tools">${tabs('j', ['My posts', 'Browse jobs'])}</div>` +
        (t == 'My posts'
          ? `<div class="grid eq">${S.jobs.map(j => `<div class="card hov"><div style="display:flex;justify-content:space-between;gap:8px"><b>${esc(j.t)}</b>${tag(j.status)}</div><p class="sub" style="margin:8px 0 0">${esc(j.co)} · ${j.type} · ${esc(j.loc)}<br>Posted ${j.posted} · ${j.ap.length} applicants</p><div class="acts"><button class="btn s" onclick="apps('${j.id}')">Applicants</button><button class="btn g s" onclick="jobM('${j.id}')">Edit</button>${j.status === 'Open' ? `<button class="btn no s" onclick="delJ('${j.id}')">Close post</button>` : ''}</div></div>`).join('') || '<div class="empty">No job posts yet.</div>'}</div>`
          : `<div class="grid eq">${S.other.map(j => `<div class="card hov"><b>${esc(j.t)}</b><p class="sub" style="margin:6px 0 0">${esc(j.co)} · ${esc(j.type)} · ${esc(j.loc)}<br>Shared by ${profileFor(j.by)[0]}</p><div class="acts"><button class="btn g s" disabled title="Saved jobs are not stored in the current database schema">Save unavailable</button><button class="btn g s" onclick="chat('${j.by}')">Message</button></div></div>`).join('') || '<div class="empty">No other open job posts.</div>'}`)
      );
    };

    const toggleSaveJob = () => toast('Saved jobs are not supported by the current database schema.');

    const jobM = id => {
      const j = S.jobs.find(x => x.id == id) || { t: '', co: S.me.company, type: 'Full-time', loc: '', desc: '', status: 'Open' };
      const o = (a, x) => a.map(y => `<option ${y == x ? 'selected' : ''}>${y}</option>`).join('');
      modal(
        id ? 'Edit job post' : 'Create job post',
        `<div class="f"><label>Job title<input id="jt" value="${esc(j.t)}" required></label><div class="c2"><label>Company<input id="jc" value="${esc(j.co)}" required></label><label>Location<input id="jl" value="${esc(j.loc)}"></label></div><div class="c2"><label>Type<select id="jy">${o(['Full-time', 'Internship', 'Part-time', 'Contract'], j.type)}</select></label><label>Status<select id="js">${o(['Open', 'Closed'], j.status)}</select></label></div><label>Description<textarea id="jd" rows="4" required>${esc(j.desc)}</textarea></label></div>`,
        async () => {
          if (!v('jt') || !v('jc') || !v('jd')) {
            toast('Enter a title, company and description.');
            return false;
          }
          return commit(id ? 'Job post updated.' : 'Job post created.', async () => {
            const values = {
              title: v('jt'),
              company: v('jc'),
              location: v('jl') || null,
              job_type: v('jy'),
              description: v('jd'),
              is_active: v('js') === 'Open',
            };
            const result = id
              ? await supabase.from('jobs').update(values).eq('id', id).eq('posted_by', S.me.id)
              : await supabase.from('jobs').insert({ ...values, posted_by: S.me.id });
            if (result.error) throw result.error;
            S.tab.j = 'My posts';
          });
        },
        id ? 'Save changes' : 'Publish'
      );
    };

    const delJ = id => commit('Job post closed.', async () => {
      const { error } = await supabase.from('jobs')
        .update({ is_active: false })
        .eq('id', id)
        .eq('posted_by', S.me.id);
      if (error) throw error;
    });

    const setApplicationStatus = async (jobId, applicationId, status) => {
      const saved = await commit('Application status updated.', async () => {
        const { data, error } = await supabase.from('job_applications')
          .update({ status })
          .eq('id', applicationId)
          .eq('job_id', jobId)
          .select('id')
          .maybeSingle();
        if (error) throw error;
        if (!data) throw new Error('This application was not updated. Refresh and verify that you own the job post.');
      });
      if (saved) apps(jobId);
    };

    const openResume = async applicationId => {
      const application = S.jobs.flatMap(job => job.ap).find(item => item.id === applicationId);
      // opened before the await so the browser does not block it as a popup
      const tab = window.open('', '_blank');
      const { data, error } = await supabase.storage.from('resumes').createSignedUrl(application?.resumePath, 60);
      if (error) {
        tab?.close();
        return toast(error.message);
      }
      if (tab) {
        tab.opener = null;
        tab.location = data.signedUrl;
      }
    };

    const apps = id => {
      const j = S.jobs.find(x => x.id == id);
      if (!j) return;
      const box = $('#box');
      const mod = $('#mod');
      if (!box || !mod) return;
      const statusValues = { Shortlisted: 'reviewing', Interview: 'interview', Offer: 'offer', Rejected: 'rejected' };
      box.innerHTML = `<h3>Applicants · ${esc(j.t)}</h3>${j.ap.map(a => `<div class="row"><div class="who">${pav(a.s)}<div><b>${profileFor(a.s)[0]}</b><small>${profileFor(a.s)[1] || 'Student'}</small>${a.coverLetter ? `<small>${a.coverLetter}</small>` : ''}</div></div><div class="acts" style="margin:0;align-items:center">${tag(a.st)}<button class="btn g s" onclick="openResume('${a.id}')">Resume</button><select aria-label="Update application status" onchange="setApplicationStatus('${id}','${a.id}',this.value)"><option value="" selected disabled>Update status</option>${Object.entries(statusValues).map(([label, value]) => `<option value="${value}">${label}</option>`).join('')}</select><button class="btn g s" ${a.st === 'Offer' ? '' : 'disabled title="Available after making an offer"'} onclick="chat('${a.s}','${a.id}');closeM()">Message</button></div></div>`).join('') || '<div class="empty">No applicants yet.</div>'}<div class="ft"><button class="btn g" onclick="closeM();go()">Close</button></div>`;
      mod.classList.add('show');
    };

    V.events = () => {
      const t = S.tab.e || 'Upcoming',
        l = S.events.filter(e => (t == 'Upcoming' ? e.d >= today : t == 'Registered' ? e.mine || e.attended : e.d < today));
      return (
        head('Events', 'Discover university events and track your registrations.') +
        `<div class="tools">${tabs('e', ['Upcoming', 'Registered', 'Previous'])}</div><div class="grid eq">${l.map(e => `<div class="card hov"><div style="display:flex;gap:14px">${fdate(e.d)}<div style="flex:1"><b>${e.t}</b><div class="sub" style="margin:0">${e.v}</div><div class="bar"><i style="width:${Math.min(100, (e.reg / e.cap) * 100)}%"></i></div><small class="mu">${e.reg} of ${e.cap} registered</small></div></div><div class="acts">${e.d < today ? (e.attended ? tag('Attended') : e.mine ? tag('Registered') : '<span class="mu">Event ended</span>') : e.mine ? `${tag('Registered')}<button class="btn g s" onclick="regE('${e.id}')">Cancel</button>` : `<button class="btn s" onclick="regE('${e.id}')">Register</button>`}</div></div>`).join('') || '<div class="empty">No events in this view.</div>'}</div>`
      );
    };

    const regE = id => {
      const e = S.events.find(x => x.id == id);
      if (!e) return;
      return commit(e.mine ? 'Event registration cancelled.' : 'You are registered for this event.', async () => {
        if (e.mine) {
          const { error } = await supabase.from('event_registrations').update({ attendance_status: 'cancelled' })
            .eq('event_id', e.id).eq('user_id', S.me.id).eq('attendance_status', 'registered');
          if (error) throw error;
        } else {
          await registerForEvent(supabase, e.id, S.me.id);
        }
      });
    };

    V.donations = () => {
      const recognizedDonations = S.don.filter(donation =>
        ['recorded', 'acknowledged'].includes(donation.status)
      );
      const totals = recognizedDonations.reduce((result, donation) => {
        result[donation.currency] = (result[donation.currency] || 0) + donation.amt;
        return result;
      }, {});
      const totalText = Object.entries(totals).map(([currency, amount]) => money(amount, currency)).join(' · ');
      const count = recognizedDonations.length;
      return (
        head('Donations', 'Record a simulated contribution; this project does not process payments.', `<button class="btn" onclick="donM()">Record donation</button>`) +
        `<div class="note">Donation records are simulated only. No payment is taken and no campaign totals are available.</div><div class="grid stats">${stat('Recorded totals', totalText || '—', 'Across ' + count + ' records') + stat('Donation records', count, 'Visible only to you')}</div><div class="card"><h3>Donation history</h3><div class="sub">Your simulated contribution records</div>${S.don.map(d => `<div class="row"><div><b>${esc(d.purpose)}</b><small>${d.date}${d.anon ? ' · Anonymous' : ''} · Ref ${esc(d.reference)} · ${esc(d.status)}${d.adminNotes ? ` · ${esc(d.adminNotes)}` : ''}</small></div><b style="color:var(--iv)">${money(d.amt, d.currency)}</b></div>`).join('') || '<div class="empty">No donation records yet.</div>'}</div>`
      );
    };

    const donM = () =>
      modal(
        'Record a simulated donation',
        `<div class="note">This records a simulated donation only. It will not charge you or process a payment.</div><div class="f"><label>Purpose<input id="dp" maxlength="100" value="General fund" required></label><label>Amount (BDT)<input id="da" type="number" min="1" step="0.01" value="50" required></label><label>Message<textarea id="dm" rows="3"></textarea></label><label style="display:flex;gap:8px;align-items:center"><input id="dn" type="checkbox" style="width:auto"> Give anonymously</label></div>`,
        async () => {
          const a = +v('da');
          if (!(a > 0) || !v('dp')) {
            toast('Enter a purpose and a valid amount.');
            return false;
          }
          const isAnon = $('#dn') ? $('#dn').checked : false;
          return commit('Simulated donation record saved.', async () => {
            const { error } = await supabase.from('donations').insert({
              donor_id: S.me.id,
              amount: a,
              currency: 'BDT',
              purpose: v('dp'),
              message: v('dm') || null,
              is_anonymous: isAnon,
            });
            if (error) throw error;
          });
        },
        'Donate'
      );

    const markConversationRead = async conversation => {
      const { error } = await supabase.from('conversation_participants')
        .update({ last_read_at: new Date(Date.now() - 5000).toISOString() })
        .eq('conversation_id', conversation.id)
        .eq('user_id', S.me.id);
      if (error) throw error;
    };

    const chat = async (profileId, applicationId) => {
      try {
        const otherUserId = normalizeId(profileId);
        let conversation = S.conv.find(item => normalizeId(item.p) === otherUserId);
        if (!conversation) {
          const rpcName = applicationId ? 'start_job_application_conversation' : 'start_direct_conversation';
          const rpcArgs = applicationId
            ? { p_application_id: normalizeId(applicationId) }
            : { p_other_user_id: otherUserId };
          const { data, error } = await supabase.rpc(rpcName, rpcArgs);
          if (error) throw error;
          await reloadData();
          conversation = S.conv.find(item => normalizeId(item.id) === normalizeId(data))
            || S.conv.find(item => normalizeId(item.p) === otherUserId);
        }
        if (!conversation) throw new Error('You cannot start a conversation with this member under the current messaging rules.');
        await markConversationRead(conversation);
        S.cur = normalizeId(conversation.p);
        await reloadData();
        customRoute('messages');
      } catch (error) {
        toast(error.message || 'Unable to open this conversation.');
      }
    };

    V.messages = () => {
      const cur = S.cur ? S.conv.find(c => normalizeId(c.p) === normalizeId(S.cur)) : null;
      return (
        head('Messages', 'Chat with students and fellow alumni.') +
        `<div class="card chat ${cur ? 'open' : ''}"><div class="cl">${S.conv.map(c => { const l = c.m[c.m.length - 1]; return `<div class="ci ${normalizeId(c.p) === normalizeId(S.cur) ? 'on' : ''}" onclick="chat('${c.p}')">${pav(c.p)}<div style="flex:1;min-width:0"><b>${profileFor(c.p)[0]}</b><small>${l ? l.t : 'Say hello'}</small></div>${c.unread ? `<span class="n" style="background:var(--wine-hi);border-radius:99px;padding:1px 8px;font-size:11px">${c.unread}</span>` : ''}</div>`; }).join('')}</div><div class="ct">${cur ? `<div class="hd"><button class="btn g s back" onclick="S.cur=null;go()">Back</button> <b>${profileFor(cur.p)[0]}</b><div class="mu">${profileFor(cur.p)[1]}</div></div><div class="msgs" id="ms2">${cur.m.map(x => `<div class="m ${x.me ? 'me' : ''}">${x.t}<small>${x.time}</small></div>`).join('') || '<div class="empty">Start the conversation.</div>'}</div><div class="send"><input id="mi" placeholder="Write a message" maxlength="4000" onkeydown="if(event.key=='Enter')sendM()" aria-label="Message"><button class="btn" onclick="sendM()">Send</button></div>` : '<div class="empty" style="margin:auto">Select a conversation</div>'}</div></div>`
      );
    };

    const sendM = async () => {
      const x = v('mi');
      if (!x) return;
      const p = S.cur;
      const c = S.conv.find(y => normalizeId(y.p) === normalizeId(p));
      if (!c) return;
      if (x.length > 4000) return toast('Messages must be 4,000 characters or fewer.');
      const sent = await commit('Message sent.', async () => {
        const { error } = await supabase.from('messages').insert({
          conversation_id: c.id,
          sender_id: S.me.id,
          content: x,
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

    const markNotificationRead = id => commit('Notification marked as read.', async () => {
      const { error } = await supabase.from('notifications').update({ is_read: true })
        .eq('id', id).eq('user_id', S.me.id);
      if (error) throw error;
    });

    const markNotificationsRead = () => commit('Notifications marked as read.', async () => {
      const { error } = await supabase.from('notifications').update({ is_read: true })
        .eq('user_id', S.me.id).eq('is_read', false);
      if (error) throw error;
    });

    const openNotification = async (id, tab) => {
      const notification = S.notes.find(item => item.id === id);
      if (notification && !notification.read && !await markNotificationRead(id)) return;
      customRoute(tab);
    };

    V.notifications = () => {
      const t = S.tab.n || 'All',
        l = S.notes.filter(n => t == 'All' || !n.read);
      return (
        head('Notifications', 'Requests, updates and announcements.', `<button class="btn g" onclick="markNotificationsRead()">Mark all as read</button>`) +
        `<div class="tools">${tabs('n', ['All', 'Unread'])}</div><div class="card">${l.map(n => `<div class="nt ${n.read ? '' : 'un'}" onclick="openNotification('${n.id}','${n.to}')"><span class="pt"></span><div><b>${n.t}</b><div>${n.m}</div><small class="mu">${n.time}</small></div></div>`).join('') || '<div class="empty">You’re all caught up.</div>'}</div>`
      );
    };

    function side() {
      const bd = { messages: munr(), notifications: unr(), mentorship: pend() };
      root.querySelectorAll('#nav [data-r]').forEach(a => {
        const n = bd[a.dataset.r];
        const b = a.querySelector('.n');
        if (b) {
          b.textContent = n || '';
          b.style.display = n ? '' : 'none';
        }
      });
      const topBd = $('#bd');
      if (topBd) topBd.style.display = unr() ? 'block' : 'none';
      const mnm = $('#mnm');
      if (mnm) mnm.textContent = unescapeHtml(S.me.name);
      const mrl = $('#mrl');
      if (mrl) mrl.textContent = unescapeHtml(S.me.title);
      const hav = $('#hav');
      if (hav) {
        hav.textContent = S.me.photo ? '' : ini(unescapeHtml(S.me.name));
        hav.style.backgroundImage = S.me.photo ? `url(${S.me.photo})` : '';
      }
    }

    function anim() {
      root.querySelectorAll('.page .card,.page .hero').forEach((c, i) => c.style.setProperty('--d', i));
      root.querySelectorAll('.stat .v').forEach(el => {
        const t = el.textContent.trim(),
          d = t[0] == '$',
          n = parseInt(t.replace(/\D/g, ''));
        if (isNaN(n) || !/^\$?[\d,]+%?$/.test(t)) return;
        const pc = t.endsWith('%'),
          t0 = performance.now();
        (function f(now) {
          const k = Math.min(1, (now - t0) / 1200),
            x = Math.round(n * (1 - Math.pow(1 - k, 3)));
          el.textContent = (d ? '$' : '') + x.toLocaleString('en') + (pc ? '%' : '');
          if (k < 1) requestAnimationFrame(f);
        })(t0);
      });
    }

    function customRoute(r, keep) {
      if (!V[r]) {
        r = tabFromPath[r] || 'dashboard';
      }
      activeTab = r;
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

      const targetPath = pathForTab[r] || '/alumni/' + r;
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
      } else if (href.startsWith('/alumni/')) {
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
          ...Object.keys(S.P)
            .filter(k => profileFor(k)[0].toLowerCase().includes(q))
            .map(k => [profileFor(k)[0] + ' · Message', k]),
          ...S.jobs.filter(j => j.t.toLowerCase().includes(q)).map(j => [j.t + ' · Job', '#jobs']),
          ...S.events.filter(x => x.t.toLowerCase().includes(q)).map(x => [x.t + ' · Event', '#events']),
        ].slice(0, 6);
        b.innerHTML = r.length
          ? r
              .map(x => {
                if (x[1].startsWith('#')) {
                  const targetTab = x[1].slice(1);
                  return `<a href="${x[1]}" onclick="closeSearch();customRoute('${targetTab}');return false">${x[0]}</a>`;
                } else {
                  return `<a href="#messages" onclick="closeSearch();chat('${x[1]}');return false">${x[0]}</a>`;
                }
              })
              .join('')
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

    const onHeroMove = e => {
      const h = e.target.closest && e.target.closest('.hero');
      if (!h) return;
      const r = h.getBoundingClientRect();
      h.style.setProperty('--py', ((e.clientY - r.top) / r.height - 0.5).toFixed(2));
    };
    document.addEventListener('mousemove', onHeroMove);

    // Expose all methods onto window for inline handlers
    window.S = S;
    window.V = V;
    window.toast = toast;
    window.modal = modal;
    window.closeM = closeM;
    window.go = go;
    window.side = side;
    window.v = v;
    window.up = up;
    window.addS = addS;
    window.rmS = rmS;
    window.saveP = saveP;
    window.eduM = eduM;
    window.delEdu = delEdu;
    window.addA = addA;
    window.rmAchv = rmAchv;
    window.updateCurrentPosition = updateCurrentPosition;
    window.expM = expM;
    window.delExp = delExp;
    window.milM = milM;
    window.decide = decide;
    window.toggleMentorship = toggleMentorship;
    window.endM = endM;
    window.jobM = jobM;
    window.delJ = delJ;
    window.apps = apps;
    window.openResume = openResume;
    window.setApplicationStatus = setApplicationStatus;
    window.toggleSaveJob = toggleSaveJob;
    window.regE = regE;
    window.donM = donM;
    window.chat = chat;
    window.sendM = sendM;
    window.markNotificationsRead = markNotificationsRead;
    window.openNotification = openNotification;
    window.closeSearch = closeSearch;
    window.signOut = signOut;
    window.customRoute = customRoute;
    window.$ = s => root.querySelector(s);

    const hashTab = window.location.hash ? window.location.hash.slice(1) : null;
    const pathSeg = pathname.split('/')[2];
    const resolvedTab = hashTab && V[hashTab] ? hashTab : tabFromPath[initialTab] || tabFromPath[pathSeg] || 'dashboard';
    const page = $('#page');
    const initializeDashboard = async () => {
      if (!page) return;
      page.innerHTML = '<div class="card" role="status">Loading your Alumnex dashboard…</div>';
      try {
        await reloadData();
        if (!active) return;
        customRoute(resolvedTab);
        if (createJob) setTimeout(() => window.jobM && window.jobM(), 200);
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
      document.removeEventListener('mousemove', onHeroMove);
    };
  }, [initialTab, createJob, pathname, router]);

  return (
    <div className="alumni-portal" ref={containerRef}>
      <div className="shell">
        <header id="top" className="intro">
          <div className="r1">
            <a className="logo" href="/alumni/dashboard" aria-label="Alumnex">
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
              <input id="gs" placeholder="Search students, jobs and events" autoComplete="off" />
              <div className="sres" id="sres" />
            </div>
            <div className="hr">
              <a className="ib" href="#notifications" aria-label="Notifications" onClick={e => { e.preventDefault(); if (window.customRoute) window.customRoute('notifications'); }}>
                <svg fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24"><path d="M6 9a6 6 0 1 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20h4"/></svg>
                <span className="dot" id="bd" />
              </a>
              <a className="chip2" href="#profile" aria-label="My profile" onClick={e => { e.preventDefault(); if (window.customRoute) window.customRoute('profile'); }}>
                <span className="av" id="hav">U</span>
                <span><b id="mnm">My profile</b><small id="mrl">Alumni</small></span>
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
