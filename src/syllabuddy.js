// Syllabuddy: a bookmarklet for Canvas. Click it while you're on your school's Canvas site.
//
// Tabs: Due dates (this week and up to 4 weeks ahead, missing work, your own tasks, calendar + Excel export),
// Grades (current grades, GPA with a Standard or University of Utah scale, what you need on the final),
// Files (every class's files in a .zip, sorted into class and week folders, with quiz results to study from).
// ⚙ Settings: hide / rename / recolor classes, theme, GPA scale.
//
// Privacy: it only talks to the Canvas site you're on, only reads, and saves settings only in this browser.
(async () => {
  const NAME = 'Syllabuddy';
  const TIP_URL = '';
  const ID = 'syllabuddy-panel';
  const KEY = 'syllabuddy.'; // its own fresh storage, separate from any earlier versions

  // Clicking the bookmark again closes the window. Also close a window left open by an older version.
  const existing = document.getElementById(ID);
  if (existing) { existing.remove(); return; }
  document.getElementById('canvas-due-dates-panel')?.remove();

  // ---------- Dates (calendar-day math, so daylight-saving changes never shift or repeat a day) ----------
  const DAY = 864e5, MAX_WEEKS = 4;
  const now = new Date();
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const startOfDay = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
  const monday = d => { const x = startOfDay(d); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
  const today = startOfDay(now), tomorrow = addDays(today, 1);
  const weekStart = monday(today), weekEnd = addDays(weekStart, 7);        // school weeks run Monday–Sunday
  const rangeEnd = addDays(weekStart, MAX_WEEKS * 7);                      // through the Sunday 4 weeks out
  const weekEndFor = w => addDays(weekEnd, (w - 1) * 7);                   // "1 wk" ends this Sunday night
  const daysFromToday = d => Math.round((startOfDay(d) - today) / DAY);

  // ---------- Small helpers ----------
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = {
    get(k, d) { try { const v = localStorage.getItem(KEY + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
    set(k, v) { try { localStorage.setItem(KEY + k, JSON.stringify(v)); } catch {} },
  };
  const fmtDay = d => d.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
  const fmtShort = d => d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const fmtTime = d => d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const fmtOpens = d => {
    const n = daysFromToday(d);
    return `${n === 0 ? 'today' : n === 1 ? 'tomorrow' : d.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' }) + ','} ${fmtTime(d)}`;
  };
  const pool = async (list, n, fn) => { // run fn over list, n at a time
    const q = [...list];
    await Promise.all(Array.from({ length: n }, async () => { for (let x; (x = q.shift()) !== undefined;) { try { await fn(x); } catch {} } }));
  };

  // ---------- Window (Shadow DOM, so Canvas's styles can't affect it) ----------
  const host = document.createElement('div');
  host.id = ID;
  const root = host.attachShadow({ mode: 'open' });
  document.body.appendChild(host);
  const DARK = '--bg:#1e1e20;--fg:#f2f2f2;--muted:#a0a0a8;--line:#38383c;--accent:#ff6b5e;--chip:#2c2c30;--warn:#e3b341;--ok:#3fb950';
  root.innerHTML = `<style>
    .panel{--bg:#fff;--fg:#1d1d1f;--muted:#6b6b70;--line:#e5e5ea;--accent:#c8322a;--chip:#f2f2f5;--warn:#9a6700;--ok:#1a7f4b;
      position:fixed;top:16px;right:16px;z-index:2147483647;width:min(420px,calc(100vw - 32px));max-height:min(calc(100vh - 32px),max(360px,50vh));
      display:flex;flex-direction:column;background:var(--bg);color:var(--fg);border:1px solid var(--line);border-radius:14px;
      box-shadow:0 12px 40px rgba(0,0,0,.25);font:13px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif;overflow:hidden}
    .panel.dark{${DARK}} @media (prefers-color-scheme:dark){.panel.auto{${DARK}}} .panel.custom{--accent:var(--user-accent)}
    *{box-sizing:border-box}
    header{display:flex;align-items:center;gap:6px;padding:10px 12px;border-bottom:1px solid var(--line)} header h1{font-size:15px;margin:0;flex:1}
    button,input,select{font:inherit;color:inherit}
    button{background:var(--chip);border:1px solid transparent;border-radius:8px;padding:3px 9px;cursor:pointer}
    button:hover{border-color:var(--line)} button.on{background:var(--accent);color:#fff} button:disabled{opacity:.5;cursor:default}
    input[type=text],input[type=date],input[type=time],input[type=number],select{background:var(--bg);border:1px solid var(--line);border-radius:7px;padding:4px 6px}
    nav{display:flex;gap:4px;padding:8px 12px 0;border-bottom:1px solid var(--line)}
    nav button{background:none;border:0;border-bottom:3px solid transparent;border-radius:0;padding:4px 10px 7px;font-weight:600;color:var(--muted)}
    nav button.on{color:var(--fg);border-bottom-color:var(--accent);background:none}
    .body{overflow-y:auto;padding:4px 14px 12px}
    h2{font-size:12px;text-transform:uppercase;letter-spacing:.05em;color:var(--accent);margin:14px 0 6px}
    h3{font-size:13px;color:var(--fg);margin:12px 0 2px;font-weight:600;font-style:italic;text-decoration:underline;text-underline-offset:3px}
    h3.todayh{color:var(--accent)}
    .week{margin:20px 0 0;padding-top:8px;border-top:3px solid var(--accent);font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:.06em;color:var(--muted)}
    .row{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap} .filters,.btnrow{display:flex;gap:4px;flex-wrap:wrap}
    .chips{display:flex;gap:5px;flex-wrap:wrap;margin:10px 0 2px}
    .chips button{font-size:12px;padding:2px 8px;border-radius:20px;display:inline-flex;align-items:center;gap:5px;border:1px solid transparent}
    .dot{width:8px;height:8px;border-radius:50%;display:inline-block;flex:none}
    .item{display:flex;gap:9px;padding:7px 0;border-bottom:1px solid var(--line);align-items:flex-start}
    .chk{margin-top:2px;width:15px;height:15px;accent-color:var(--accent);cursor:pointer;flex:none}
    .time{width:62px;flex:none;font-weight:600;font-variant-numeric:tabular-nums} .time.na{font-weight:400;color:var(--muted);font-size:12px}
    .main{min-width:0;flex:1} .title{color:inherit;text-decoration:none;font-weight:600;word-break:break-word} a.title:hover{text-decoration:underline}
    .meta{color:var(--muted);font-size:12px;display:flex;align-items:center;gap:5px;flex-wrap:wrap}
    .tag{display:inline-block;font-size:11px;padding:0 6px;border-radius:6px;background:var(--chip)}
    .tag.lock{color:var(--muted);border:1px dashed var(--line)} .tag.syl{color:var(--warn)} .tag.mine{color:var(--ok)} .soon{color:var(--accent);font-weight:600}
    .del{background:none;padding:0 4px;color:var(--muted)}
    .done .title{text-decoration:line-through;opacity:.6} .muted{color:var(--muted)} .empty{color:var(--muted);padding:6px 0}
    .undo{display:flex;align-items:center;gap:6px;margin-top:10px;padding:6px 10px;border-radius:8px;background:var(--chip);font-size:12px}
    .undo b{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;flex:1} .undo button{margin-left:auto;font-size:12px;padding:1px 8px}
    details.missing{margin-top:14px;border:1px solid var(--line);border-radius:10px;padding:8px 10px}
    details.missing summary{cursor:pointer;font-weight:700;color:var(--accent)} details.missing[open] summary{margin-bottom:4px}
    details.missing .item{border-bottom-style:dashed} details.missing .item:last-child{border-bottom:0}
    .progress{display:flex;gap:14px;align-items:center;padding:12px 0 4px} .ring{flex:none} .ring text{font:700 13px system-ui,sans-serif;fill:var(--fg)}
    .plist{flex:1;display:grid;gap:4px;font-size:12px} .pbar{display:flex;align-items:center;gap:6px}
    .pbar .lbl{width:72px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .pbar .trk{flex:1;height:6px;border-radius:3px;background:var(--chip);overflow:hidden} .pbar .trk span{display:block;height:100%}
    .pbar .n{color:var(--muted);font-variant-numeric:tabular-nums;width:28px;text-align:right}
    details.add{margin-top:14px} details.add summary{cursor:pointer;font-weight:600;color:var(--accent)}
    form.addf{display:grid;gap:6px;margin-top:8px} form.addf .r{display:flex;gap:6px} form.addf .r>*{flex:1;min-width:0}
    .grade{border-bottom:1px solid var(--line)}
    .grade summary{list-style:none;cursor:pointer;padding:9px 0} .grade summary::-webkit-details-marker{display:none}
    .grade .top{display:flex;align-items:baseline;gap:8px} .grade .caret{color:var(--muted);transition:transform .15s;display:inline-block;width:12px}
    .grade[open] .caret{transform:rotate(90deg)} .grade .name{flex:1;min-width:0;font-weight:600;word-break:break-word}
    .grade .letter{font-size:17px;font-weight:700} .grade .pct{color:var(--muted);font-variant-numeric:tabular-nums;min-width:52px;text-align:right;white-space:nowrap}
    .bar{height:6px;border-radius:3px;background:var(--chip);margin-top:6px;overflow:hidden} .bar span{display:block;height:100%;border-radius:3px}
    .grade .list{padding:0 0 8px 20px} .grade .list .item{padding:5px 0;border-bottom:1px dashed var(--line)} .grade .list .item:last-child{border-bottom:0}
    .score{flex:none;font-weight:600;font-variant-numeric:tabular-nums;text-align:right}
    .gpa{display:flex;align-items:baseline;gap:10px;padding:12px 0 2px} .gpa b{font-size:26px}
    table.calc{width:100%;border-collapse:collapse;margin-top:6px;font-size:12px} table.calc td{padding:4px 2px;border-bottom:1px solid var(--line);vertical-align:top}
    table.calc input{width:56px} table.calc select{width:70px}
    .need{margin-top:6px;font-size:12px;display:flex;gap:6px;align-items:center;flex-wrap:wrap} .need input{width:52px}
    .trend.up{color:var(--ok)} .trend.down{color:var(--accent)}
    .cset{display:flex;gap:8px;align-items:center;padding:8px 0;border-bottom:1px solid var(--line)} .cset.off .main,.cset.off input[type=color]{opacity:.4}
    .cset input[type=color]{width:30px;height:30px;padding:0;border:0;background:none;cursor:pointer;flex:none} .cset input[type=text]{width:100%;font-weight:600}
    .themerow{display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12px}
    .sw{width:20px;height:20px;border-radius:50%;padding:0;border:2px solid var(--bg);box-shadow:0 0 0 1px var(--line)} .sw.on{box-shadow:0 0 0 2px var(--fg)}
    footer{border-top:1px solid var(--line);padding:8px 14px;font-size:12px;color:var(--muted);display:flex;gap:10px;flex-wrap:wrap;align-items:center}
    footer a{color:inherit} footer button{font-size:12px;padding:2px 8px} label{cursor:pointer}
  </style>
  <div class="panel auto" role="dialog" aria-label="${NAME}">
    <header><h1>📚 ${NAME}</h1><button id="gear" title="Settings">⚙</button><button id="refresh" title="Refresh">↻</button><button id="close" title="Close (Esc)">✕</button></header>
    <nav><button data-tab="due">Due dates</button><button data-tab="grades">Grades</button><button data-tab="files">Files</button></nav>
    <div class="body" id="body"><p class="muted">Checking your planner, gradebooks and syllabi…</p></div>
    <footer id="foot" hidden></footer>
  </div>`;
  const $ = s => root.querySelector(s);
  const $$ = s => root.querySelectorAll(s);
  const onKey = e => { if (e.key === 'Escape') close(); };
  const close = () => { host.remove(); document.removeEventListener('keydown', onKey); };
  document.addEventListener('keydown', onKey);
  host.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); }); // typing here won't trigger Canvas shortcuts
  $('#close').onclick = close;

  function footer(html) {
    const f = $('#foot');
    f.hidden = false;
    f.innerHTML = html + (TIP_URL ? `<a href="${esc(TIP_URL)}" target="_blank" rel="noopener" style="margin-left:auto">☕ Support</a>` : '');
  }
  function download(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 1e4);
  }

  // ---------- Theme ----------
  const ACCENTS = ['#c8322a', '#2f6fdf', '#1a9e5f', '#8e44ad', '#d35400', '#c2185b', '#0f766e', '#4b5563'];
  function applyTheme() {
    const panel = $('.panel'), accent = store.get('accent', null);
    panel.className = `panel ${store.get('mode', 'auto')}${accent ? ' custom' : ''}`;
    if (accent) panel.style.setProperty('--user-accent', accent); else panel.style.removeProperty('--user-accent');
  }
  applyTheme();

  // ---------- Canvas API (read-only, same site, your own login) ----------
  async function getAll(url) {
    const out = [];
    while (url) {
      const res = await fetch(url, { headers: { Accept: 'application/json' }, credentials: 'same-origin' });
      let data;
      try { data = JSON.parse((await res.text()).replace(/^while\(1\);/, '')); } catch { throw new Error('NOT_CANVAS'); }
      if (res.status === 401) throw new Error('NOT_LOGGED_IN');
      if (!res.ok) throw new Error(`Canvas error ${res.status}`);
      out.push(...[].concat(data));
      const next = (res.headers.get('Link') || '').split(',').find(p => p.includes('rel="next"'));
      url = next ? next.match(/<([^>]+)>/)[1] : null;
    }
    return out;
  }

  // ---------- Syllabus text helpers ----------
  function textLines(html) {
    const doc = new DOMParser().parseFromString(html || '', 'text/html');
    doc.querySelectorAll('script,style').forEach(n => n.remove());
    doc.querySelectorAll('br').forEach(n => n.replaceWith('\n'));
    doc.querySelectorAll('td,th').forEach(n => n.append(' | '));
    doc.querySelectorAll('tr,p,li,div,h1,h2,h3,h4,h5,h6').forEach(n => n.append('\n'));
    return doc.body.textContent.split('\n').map(l => l.replace(/\s+/g, ' ').trim()).filter(Boolean);
  }

  // Dated work in a syllabus schedule ("Oct 14 | Midterm exam", "Paper 2 due 10/30 by 5 pm"). Best guess → tagged "from syllabus".
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const MONTH_RE = /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.?\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(\d{4}))?\b/i;
  const NUM_RE = /(?:^|[\s(|,])(\d{1,2})\/(\d{1,2})(?:\/(\d{2}|\d{4}))?(?![\d/])/;
  const TIME_RE = /\b(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s?m\b\.?|\b(noon|midnight)\b/i;
  const WORK_RE = /\b(due|quiz(?:zes)?|exams?|tests?|midterms?|finals?|essays?|papers?|projects?|homework|hw\s*\d*|assignments?|labs?|presentations?|reports?|discussions?|drafts?|submit|problem sets?|worksheets?|journals?|reflections?|portfolios?|proposals?|case stud(?:y|ies))\b/i;
  const PTS_RE = /\(?\b(\d{1,4}(?:\.\d+)?)\s*(?:pts?|points?)\b\)?/i;
  const WEEKDAY_RE = /\b(mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?\b\.?,?/gi;
  function nearestYear(m, d, y) {
    if (y) { y = +y; if (y < 100) y += 2000; const dt = new Date(y, m, d); return dt.getMonth() === m ? dt : null; }
    let best = null;
    for (const yy of [now.getFullYear() - 1, now.getFullYear(), now.getFullYear() + 1]) {
      const dt = new Date(yy, m, d);
      if (dt.getMonth() === m && (!best || Math.abs(dt - now) < Math.abs(best - now))) best = dt;
    }
    return best;
  }
  function syllabusDates(course, from, to) {
    const found = [];
    for (const line of textLines(course.syllabus_body)) {
      if (line.length > 400 || !WORK_RE.test(line)) continue;
      let date = null, m;
      if ((m = line.match(MONTH_RE))) date = nearestYear(MONTHS.indexOf(m[1].slice(0, 3).toLowerCase()), +m[2], m[3]);
      else if ((m = line.match(NUM_RE)) && +m[1] >= 1 && +m[1] <= 12 && +m[2] >= 1 && +m[2] <= 31) date = nearestYear(+m[1] - 1, +m[2], m[3]);
      if (!date || date < from || date >= to) continue;
      let allDay = true;
      const t = line.match(TIME_RE);
      if (t) {
        allDay = false;
        if (t[4]) date.setHours(t[4].toLowerCase() === 'noon' ? 12 : 23, t[4].toLowerCase() === 'noon' ? 0 : 59);
        else date.setHours((+t[1] % 12) + (t[3].toLowerCase() === 'p' ? 12 : 0), +(t[2] || 0));
      } else date.setHours(23, 59, 59);
      let title = line.replace(m[0], ' ').replace(TIME_RE, ' ').replace(WEEKDAY_RE, ' ');
      const cells = title.split('|').map(c => c.trim()).filter(Boolean);
      if (cells.length > 1) title = cells.filter(c => WORK_RE.test(c)).join(' · ') || cells.join(' · ');
      title = title.replace(PTS_RE, ' ').replace(/\s+/g, ' ').replace(/\s*[–—:\-]\s*(?:[–—:\-]\s*)+/g, ' – ')
        .replace(/^[\s|:;,.\-–—]+|[\s|:;,\-–—]+$/g, '').replace(/\s+(?:due\s+)?(?:by|on|at|before)$/i, '').trim();
      if (title.length > 140) title = title.slice(0, 137) + '…';
      const pts = line.match(PTS_RE);
      found.push({ title: title || 'Syllabus item', due: date, allDay, points: pts ? +pts[1] : null, courseId: String(course.id),
        url: `/courses/${course.id}/assignments/syllabus`, done: false, source: 'syllabus' });
    }
    return found;
  }

  // Assignment type from its name (exams first, so "Final Exam" quizzes count as exams; labs before projects).
  const TYPES = [['Exam', /\b(exams?|midterms?|finals?|tests?)\b/i], ['Lab', /\blabs?\b/i],
    ['Project', /\b(projects?|papers?|essays?|presentations?|portfolios?|proposals?|reports?|thesis)\b/i], ['Quiz', /\bquiz/i],
    ['Discussion', /\b(discussions?|forum)\b/i], ['Reading', /\b(reading|read|chapters?)\b/i]];
  const classify = (title, subTypes = []) => (TYPES.find(([, re]) => re.test(title)) || [])[0]
    || (subTypes.includes('online_quiz') ? 'Quiz' : subTypes.includes('discussion_topic') ? 'Discussion' : 'Assignment');

  // ---------- Load everything ----------
  const PALETTE = ['#d62828', '#2563eb', '#16a34a', '#ea7a00', '#8b5cf6', '#0891b2', '#db2777', '#a16207', '#475569', '#65a30d'];
  const shortName = s => s.replace(/\s+(fall|spring|summer|winter|autumn)\s+\d{4}\b.*$/i, '').trim() || s;
  let DATA = null;

  async function load() {
    const courses = (await getAll('/api/v1/courses?enrollment_state=active&include[]=syllabus_body&include[]=total_scores&include[]=current_grading_period_scores&include[]=term&per_page=50'))
      .filter(c => c.id && !c.access_restricted_by_date);
    const warnings = [];
    const sorted = [...courses].sort((a, b) => (a.course_code || a.name || '').localeCompare(b.course_code || b.name || ''));
    const info = new Map(sorted.map((c, i) => {
      const defLabel = shortName(c.course_code || c.name || 'Course');
      return [String(c.id), { id: String(c.id), name: c.name, syllabus: c.syllabus_body || '', defLabel, defColor: PALETTE[i % PALETTE.length], label: defLabel, color: PALETTE[i % PALETTE.length] }];
    }));

    const isDone = (s = {}) => Boolean(s.submitted_at || s.excused || ['submitted', 'graded', 'pending_review'].includes(s.workflow_state));
    const inRange = d => d >= weekStart && d < rangeEnd;
    const items = [], graded = [], termRaw = [];

    // 1) Every class's assignments (gradebook): what's due, what's graded, and the whole term for the Excel map.
    const lists = await Promise.allSettled(courses.map(c =>
      getAll(`/api/v1/courses/${c.id}/assignments?include[]=submission&order_by=due_at&per_page=100`).then(list => ({ c, list }))));
    lists.forEach((r, i) => {
      if (r.status !== 'fulfilled') { warnings.push(`Couldn't read assignments for ${info.get(String(courses[i].id)).label}`); return; }
      const courseId = String(r.value.c.id);
      for (const a of r.value.list) {
        const sub = a.submission || {};
        if (sub.score != null || sub.excused) graded.push({ title: a.name, courseId, score: sub.score, points: a.points_possible, excused: sub.excused,
          gradedAt: sub.graded_at ? new Date(sub.graded_at) : null, url: a.html_url });
        if (!a.due_at) continue;
        const due = new Date(a.due_at), unlockAt = a.lock_info?.unlock_at || a.unlock_at || null;
        termRaw.push({ title: a.name, due, allDay: false, points: a.points_possible, courseId, url: a.html_url, done: isDone(sub), source: 'canvas',
          type: classify(a.name, a.submission_types || []) });
        if (a.points_possible > 0 && inRange(due)) items.push({ title: a.name, due, allDay: false, points: a.points_possible, courseId, url: a.html_url,
          done: isDone(sub), source: 'canvas', unlockAt });
      }
    });

    // 2) Planner: to-dos, ungraded discussions, pages with to-do dates.
    try {
      const qs = new URLSearchParams({ start_date: weekStart.toISOString(), end_date: rangeEnd.toISOString(), per_page: '100' });
      for (const p of await getAll('/api/v1/planner/items?' + qs)) {
        if (!['assignment', 'quiz', 'discussion_topic', 'sub_assignment', 'wiki_page'].includes(p.plannable_type)) continue;
        const pl = p.plannable || {}, s = p.submissions || {};
        const due = new Date(pl.due_at || pl.todo_date || p.plannable_date);
        if (!inRange(due)) continue;
        items.push({ title: pl.title || 'Untitled', due, allDay: false, points: pl.points_possible || null, courseId: String(p.course_id || ''),
          url: p.html_url, courseName: p.context_name, source: 'canvas', unlockAt: pl.unlock_at || null,
          done: Boolean(s.submitted || s.graded || s.excused || p.planner_override?.marked_complete) });
      }
    } catch { warnings.push("Couldn't read your planner"); }

    // 3) Missing work (past due, not turned in).
    let missing = [];
    try {
      missing = (await getAll('/api/v1/users/self/missing_submissions?filter[]=submittable&per_page=100')).filter(a => a.due_at)
        .map(a => ({ title: a.name, due: new Date(a.due_at), allDay: false, points: a.points_possible, courseId: String(a.course_id),
          url: a.html_url, done: false, source: 'canvas', missing: true }))
        .sort((a, b) => b.due - a.due);
    } catch { warnings.push("Couldn't read missing assignments"); }

    // Merge duplicates between gradebook and planner (same class + name + due minute).
    const seen = new Map();
    for (const it of items) {
      const key = `${it.courseId}|${it.title.trim().toLowerCase()}|${Math.floor(+it.due / 6e4)}`;
      const k = seen.get(key);
      if (!k) seen.set(key, it); else { k.done ||= it.done; k.points ??= it.points; k.unlockAt ||= it.unlockAt; }
    }
    const due = [...seen.values()];

    // 4) Syllabus dates Canvas doesn't already have.
    const words = s => new Set((s.toLowerCase().match(/[a-z]{3,}|\d+/g) || []).filter(w => !['due', 'the', 'and', 'for', 'submit'].includes(w)));
    const addSyllabus = (list, from, to) => {
      let added = 0;
      for (const c of courses) for (const s of syllabusDates(c, from, to)) {
        const sw = words(s.title);
        if (list.some(r => r.courseId === s.courseId && r.due.toDateString() === s.due.toDateString() && [...words(r.title)].some(w => sw.has(w)))) continue;
        list.push({ ...s, type: classify(s.title) }); added++;
      }
      list.sort((a, b) => a.due - b.due);
      return added;
    };
    const syllabusCount = addSyllabus(due, today, rangeEnd);

    // 5) The whole semester (for the Excel map).
    const yearMs = 365 * DAY, near = d => Math.abs(now - d) < yearMs;
    const starts = courses.map(c => c.term?.start_at || c.start_at).filter(Boolean).map(d => new Date(d)).filter(near);
    const ends = courses.map(c => c.term?.end_at || c.end_at).filter(Boolean).map(d => new Date(d)).filter(near);
    const dated = termRaw.map(t => t.due).filter(near);
    let termStart = starts.length ? new Date(Math.min(...starts)) : dated.length ? new Date(Math.min(...dated)) : addDays(today, -120);
    let termEnd = ends.length ? new Date(Math.max(...ends)) : dated.length ? new Date(Math.max(...dated)) : addDays(today, 120);
    if (termEnd - termStart > 30 * 7 * DAY) { termStart = addDays(today, -16 * 7); termEnd = addDays(today, 20 * 7); }
    termStart = monday(termStart); termEnd = addDays(monday(termEnd), 7);
    const term = termRaw.filter(t => t.due >= termStart && t.due < termEnd);
    addSyllabus(term, termStart, termEnd);

    // 6) Grades, with category weights for weighted classes.
    const weights = new Map();
    await Promise.allSettled(courses.filter(c => c.apply_assignment_group_weights).map(c =>
      getAll(`/api/v1/courses/${c.id}/assignment_groups?per_page=50`).then(gs =>
        weights.set(String(c.id), gs.filter(g => g.group_weight > 0).map(g => ({ name: g.name, weight: g.group_weight }))))));
    const grades = [];
    for (const c of courses) {
      const e = (c.enrollments || []).find(x => x.type === 'student' || x.type === 'StudentEnrollment');
      if (!e) continue;
      const usePeriod = e.has_grading_periods && e.current_period_computed_current_score != null;
      grades.push({ courseId: String(c.id), url: `/courses/${c.id}/grades`, hidden: Boolean(c.hide_final_grades),
        score: usePeriod ? e.current_period_computed_current_score : e.computed_current_score,
        letter: usePeriod ? e.current_period_computed_current_grade : e.computed_current_grade,
        period: usePeriod ? e.current_grading_period_title : null,
        graded: graded.filter(a => a.courseId === String(c.id)).sort((a, b) => (b.gradedAt || 0) - (a.gradedAt || 0)),
        weights: weights.get(String(c.id)) || [] });
    }
    return { items: due, missing, grades, info, warnings, syllabusCount, term, termStart, termEnd };
  }

  // ---------- Your settings per class (hidden / name / color) ----------
  function decorate() {
    const cs = store.get('classes', {});
    for (const c of DATA.info.values()) {
      const o = cs[c.id] || {};
      c.label = o.name || c.defLabel; c.color = o.color || c.defColor; c.hidden = Boolean(o.hidden);
    }
  }
  const shown = it => !DATA.info.get(it.courseId)?.hidden;
  const courseOf = it => DATA.info.get(it.courseId) || { label: it.courseName || (it.source === 'custom' ? 'My task' : ''), color: '#888' };

  // ---------- Your check-offs and own tasks (saved only in this browser) ----------
  const keyOf = it => it.source === 'custom' ? 'c:' + it.id : `${it.url || it.title}|${+it.due}`;
  const checked = new Set(store.get('checked', []));
  const saveChecked = () => store.set('checked', [...checked].slice(-500));
  const isDoneNow = it => it.done || checked.has(keyOf(it));
  const customTasks = () => store.get('custom', []).map(t => ({ ...t, due: new Date(t.due), source: 'custom' }));
  let lastDone = null; // what you just checked off, for Undo

  // ---------- Tabs ----------
  function render() {
    const saved = store.get('tab', 'due');
    const tab = ['grades', 'files', 'settings'].includes(saved) ? saved : 'due';
    $$('[data-tab]').forEach(b => {
      b.className = b.dataset.tab === tab ? 'on' : '';
      b.onclick = () => { store.set('tab', b.dataset.tab); render(); };
    });
    const gear = $('#gear'); // ⚙ opens Settings; clicking it again goes back
    gear.className = tab === 'settings' ? 'on' : '';
    gear.onclick = () => {
      store.set('welcomed', true);
      if (tab === 'settings') store.set('tab', store.get('lastTab', 'due'));
      else { store.set('lastTab', tab); store.set('tab', 'settings'); }
      render();
    };
    ({ grades: renderGrades, files: renderFiles, settings: renderSettings }[tab] || renderDue)();
  }

  // ---------- Due dates tab ----------
  function relLabel(it) {
    if (it.missing || (it.due < today && !isDoneNow(it))) return `was due ${fmtShort(it.due)}`;
    if (it.due < today) return 'done';
    if (it.due < tomorrow) {
      const ms = it.due - Date.now();
      if (it.allDay) return 'today';
      if (ms < 0) return 'past due';
      return ms < 36e5 ? `in ${Math.max(1, Math.round(ms / 6e4))} min` : `in ${Math.round(ms / 36e5)}h`;
    }
    const n = daysFromToday(it.due);
    return n === 1 ? 'tomorrow' : `in ${n} days`;
  }

  function itemHTML(it) {
    const done = isDoneNow(it), c = courseOf(it), rel = relLabel(it);
    const locked = it.unlockAt && new Date(it.unlockAt) > Date.now() && !it.done;
    const tags = [
      it.points ? `<span class="tag">${+it.points} pts</span>` : '',
      it.done ? '<span class="tag">✓ submitted</span>' : '',
      it.source === 'syllabus' ? '<span class="tag syl" title="Found in the syllabus text — double-check the date">from syllabus</span>' : '',
      it.source === 'custom' ? '<span class="tag mine">my task</span>' : '',
      locked ? `<span class="tag lock" title="Locked in Canvas until then">🔒 opens ${esc(fmtOpens(new Date(it.unlockAt)))}</span>` : '',
    ].join('');
    const title = it.url ? `<a class="title" target="_blank" rel="noopener" href="${esc(it.url)}">${esc(it.title)}</a>` : `<span class="title">${esc(it.title)}</span>`;
    return `<div class="item${done ? ' done' : ''}">
      <input type="checkbox" class="chk" data-k="${esc(keyOf(it))}" data-t="${esc(it.title)}" ${done ? 'checked' : ''} ${it.done ? 'disabled title="Submitted in Canvas"' : 'title="Mark done (only on this computer)"'}>
      <div class="time${it.allDay ? ' na' : ''}">${it.allDay ? 'no time listed' : esc(fmtTime(it.due))}</div>
      <div class="main">${title}
        <div class="meta"><span class="dot" style="background:${esc(c.color)}"></span>${esc(c.label)}
          <span class="${/min|h$|past|was due/.test(rel) ? 'soon' : ''}">· ${esc(rel)}</span>${tags}
          ${it.source === 'custom' ? `<button class="del" data-del="${esc(it.id)}" title="Delete task">✕</button>` : ''}</div></div></div>`;
  }

  function ring(done, total) {
    const c = 2 * Math.PI * 24, f = total ? done / total : 0;
    return `<svg class="ring" width="64" height="64" viewBox="0 0 64 64" role="img" aria-label="${done} of ${total} done">
      <circle cx="32" cy="32" r="24" fill="none" stroke="var(--chip)" stroke-width="7"/>
      <circle cx="32" cy="32" r="24" fill="none" stroke="var(--accent)" stroke-width="7" stroke-linecap="round" stroke-dasharray="${c * f} ${c}" transform="rotate(-90 32 32)"/>
      <text x="32" y="36" text-anchor="middle">${total ? Math.round(f * 100) : 0}%</text></svg>`;
  }

  function renderDue() {
    const weeks = store.get('weeks', 1), showDone = store.get('showDone', false);
    const only = DATA.info.get(store.get('course', null))?.hidden ? null : store.get('course', null);
    const until = weekEndFor(weeks), sundayOf = w => fmtShort(addDays(weekEndFor(w), -1));
    const all = [...DATA.items, ...customTasks().filter(t => t.due >= weekStart && t.due < rangeEnd)].filter(shown).sort((a, b) => a.due - b.due);
    const mine = all.filter(it => !only || it.courseId === only);
    // Everything from Monday on, unfinished or (with "Show done") finished, so the list always matches the progress bars.
    const visible = mine.filter(it => showDone || !isDoneNow(it));
    const earlier = visible.filter(it => it.due < today);
    const todays = visible.filter(it => it.due >= today && it.due < tomorrow);
    const later = visible.filter(it => it.due >= tomorrow && it.due < until);
    // Missing work not already listed under this week.
    const sameAs = (a, b) => a.courseId === b.courseId && a.title.trim().toLowerCase() === b.title.trim().toLowerCase() && Math.abs(a.due - b.due) < 6e4;
    const missing = DATA.missing.filter(shown).filter(it => (!only || it.courseId === only) && !checked.has(keyOf(it)) && !all.some(a => sameAs(a, it)));

    // Progress for the range you picked (Monday of this week through that Sunday).
    const range = all.filter(it => it.due >= weekStart && it.due < until);
    const rangeMine = range.filter(it => !only || it.courseId === only);
    const per = new Map();
    for (const it of range) {
      const p = per.get(it.courseId) || { c: courseOf(it), done: 0, total: 0 };
      p.total++; if (isDoneNow(it)) p.done++;
      per.set(it.courseId, p);
    }
    const doneCount = rangeMine.filter(isDoneNow).length;
    let html = `<div class="progress">${ring(doneCount, rangeMine.length)}<div class="plist">
      <div><b>${doneCount} of ${rangeMine.length}</b> done ${weeks === 1 ? 'this week' : `through Sun, ${esc(sundayOf(weeks))}`}</div>
      ${[...per.values()].map(p => `<div class="pbar"><span class="lbl" title="${esc(p.c.label)}">${esc(p.c.label)}</span>
        <span class="trk"><span style="width:${p.total ? p.done / p.total * 100 : 0}%;background:${esc(p.c.color)}"></span></span>
        <span class="n">${p.done}/${p.total}</span></div>`).join('')}</div></div>`;

    const ids = [...new Set([...all, ...DATA.missing.filter(shown)].map(it => it.courseId))].filter(id => DATA.info.has(id));
    if (ids.length > 1) html += `<div class="chips"><button data-c="" class="${only ? '' : 'on'}">All classes</button>${ids.map(id => {
      const c = DATA.info.get(id), style = only === id ? `background:${c.color};color:#fff` : `background:${c.color}1f;border-color:${c.color}66`;
      return `<button data-c="${esc(id)}" style="${esc(style)}"><span class="dot" style="background:${esc(only === id ? '#fff' : c.color)}"></span>${esc(c.label)}</button>`;
    }).join('')}</div>`;
    html += `<div class="row" style="margin-top:12px"><span class="muted">Show</span><div class="filters">${[1, 2, 3, 4].map(w =>
      `<button data-w="${w}" class="${w === weeks ? 'on' : ''}" title="Through Sunday, ${esc(sundayOf(w))}">${w} wk${w > 1 ? 's' : ''}</button>`).join('')}</div></div>`;
    if (!store.get('welcomed', false)) html += `<div class="undo" id="welcomeTip">👋 <span style="flex:1">New here? Pick your school's GPA scale and hide classes you don't need in <b>⚙ Settings</b>.</span> <button id="welcome">Got it</button></div>`;
    if (lastDone && checked.has(lastDone.k) && !showDone) html += `<div class="undo">✓ <b>${esc(lastDone.t)}</b> marked done <button id="undo">Undo</button></div>`;

    // One list, week by week: earlier days this week, Today, then the rest.
    html += '<div class="week">This week</div>';
    let lastDay = '';
    for (const it of earlier) {
      const day = fmtDay(it.due);
      if (day !== lastDay) html += `<h3>${esc((lastDay = day))}</h3>`;
      html += itemHTML(it);
    }
    html += `<h3 class="todayh">Today · ${esc(fmtDay(today))}</h3>`;
    html += todays.length ? todays.map(itemHTML).join('') : '<p class="empty">Nothing due today 🎉</p>';
    lastDay = fmtDay(today);
    let lastWeek = +weekStart;
    for (const it of later) {
      const w = +monday(it.due);
      if (w !== lastWeek) {
        lastWeek = w;
        const n = Math.round((w - +weekStart) / (7 * DAY));
        html += `<div class="week">${esc(n === 1 ? 'Next week' : 'Week of ' + fmtShort(new Date(w)))}</div>`;
      }
      const day = fmtDay(it.due);
      if (day !== lastDay) html += `<h3>${esc((lastDay = day))}</h3>`;
      html += itemHTML(it);
    }

    html += `<details class="add"><summary>+ Add your own task</summary><form class="addf">
      <input type="text" name="title" placeholder="e.g. Study for bio exam" required maxlength="120">
      <div class="r"><input type="date" name="date" value="${tomorrow.toLocaleDateString('en-CA')}" required><input type="time" name="time" title="Optional"></div>
      <div class="r"><select name="course"><option value="">No class</option>${[...DATA.info.values()].filter(c => !c.hidden).map(c =>
        `<option value="${esc(c.id)}">${esc(c.label)}</option>`).join('')}</select><button type="submit">Add</button></div>
      <span class="muted">Saved only in this browser.</span></form></details>`;
    if (missing.length) html += `<details class="missing" ${store.get('missingOpen', false) ? 'open' : ''}>
      <summary>⚠ Missing assignments (${missing.length})</summary>${missing.map(itemHTML).join('')}</details>`;
    $('#body').innerHTML = html;

    $$('[data-w]').forEach(b => b.onclick = () => { store.set('weeks', +b.dataset.w); renderDue(); });
    $$('[data-c]').forEach(b => b.onclick = () => { store.set('course', b.dataset.c || null); renderDue(); });
    $$('.chk').forEach(cb => cb.onchange = () => {
      if (cb.checked) { checked.add(cb.dataset.k); lastDone = { k: cb.dataset.k, t: cb.dataset.t }; } else { checked.delete(cb.dataset.k); lastDone = null; }
      saveChecked(); renderDue();
    });
    const welcome = $('#welcome');
    if (welcome) welcome.onclick = () => { store.set('welcomed', true); $('#welcomeTip').remove(); };
    const undo = $('#undo');
    if (undo) undo.onclick = () => { checked.delete(lastDone.k); lastDone = null; saveChecked(); renderDue(); };
    $$('[data-del]').forEach(b => b.onclick = () => { store.set('custom', store.get('custom', []).filter(t => t.id !== b.dataset.del)); renderDue(); });
    const md = $('details.missing');
    if (md) md.ontoggle = () => store.set('missingOpen', md.open);
    $('form.addf').onsubmit = e => {
      e.preventDefault();
      const f = e.target, [y, m, d] = f.date.value.split('-').map(Number);
      const when = new Date(y, m - 1, d, 23, 59, 59);
      if (f.time.value) { const [h, mi] = f.time.value.split(':').map(Number); when.setHours(h, mi, 0); }
      store.set('custom', [...store.get('custom', []), { id: Date.now().toString(36), title: f.title.value.trim(), due: when.toISOString(), allDay: !f.time.value, courseId: f.course.value }]);
      renderDue();
    };

    footer(`<label><input type="checkbox" id="done" ${showDone ? 'checked' : ''}> Show done</label>
      <button id="ics" title="Download a calendar file for Google, Apple or Outlook Calendar">📅 Add to calendar</button>
      <button id="xlsx" title="Excel file with every deadline this semester, from Canvas and your syllabi">📊 Semester map</button>
      ${DATA.syllabusCount ? `<span>${DATA.syllabusCount} from syllabi</span>` : ''}
      ${DATA.warnings.length ? `<span title="${esc(DATA.warnings.join('\n'))}">⚠ ${DATA.warnings.length} issue${DATA.warnings.length > 1 ? 's' : ''}</span>` : ''}`);
    $('#done').onchange = e => { store.set('showDone', e.target.checked); renderDue(); };
    $('#ics').onclick = () => exportICS(all.filter(it => !isDoneNow(it) && it.due >= today));
    $('#xlsx').onclick = () => download(buildXlsx(), 'semester-map.xlsx');
  }

  // ---------- Calendar file (.ics: Google, Apple, Outlook) ----------
  function exportICS(list) {
    const pad = n => String(n).padStart(2, '0');
    const utc = d => `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}00Z`;
    const ymd = d => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
    const tx = s => String(s).replace(/[\\;,]/g, m => '\\' + m).replace(/\r?\n/g, '\\n');
    const fold = l => l.length <= 74 ? l : l.match(/.{1,73}/g).join('\r\n ');
    const hash = s => { let h = 0; for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) | 0; return (h >>> 0).toString(36); };
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', `PRODID:-//${NAME}//EN`, 'CALSCALE:GREGORIAN', `X-WR-CALNAME:${NAME}`];
    for (const it of list) {
      const c = courseOf(it), url = it.url ? new URL(it.url, location.origin).href : '';
      L.push('BEGIN:VEVENT', `UID:${hash(keyOf(it))}-${hash(location.host)}@syllabuddy`, 'DTSTAMP:' + utc(new Date()));
      if (it.allDay) L.push('DTSTART;VALUE=DATE:' + ymd(it.due), 'DTEND;VALUE=DATE:' + ymd(addDays(it.due, 1)));
      else L.push('DTSTART:' + utc(new Date(+it.due - 30 * 6e4)), 'DTEND:' + utc(it.due));
      L.push('SUMMARY:' + tx(`${c.label ? `[${c.label}] ` : ''}${it.title}${it.allDay ? '' : ` (due ${fmtTime(it.due)})`}`));
      if (url) L.push('URL:' + url, 'DESCRIPTION:' + tx(url));
      L.push('BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + tx(`${it.title} is due tomorrow`), 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT');
    }
    L.push('END:VCALENDAR');
    download(new Blob([L.map(fold).join('\r\n')], { type: 'text/calendar' }), 'canvas-due-dates.ics');
  }

  // ---------- .zip writer (no compression); used for the Files tab and for the .xlsx ----------
  function zipStore(files, type = 'application/zip') {
    const T = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
    const crc = d => { let c = -1; for (let i = 0; i < d.length; i++) c = T[(c ^ d[i]) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
    const enc = new TextEncoder(), parts = [], central = [];
    const put = (view, fields) => fields.forEach(([o, v, n]) => n === 4 ? view.setUint32(o, v, true) : view.setUint16(o, v, true));
    let off = 0;
    for (const [fname, content] of files) {
      const name = enc.encode(fname), data = typeof content === 'string' ? enc.encode(content) : content, c = crc(data);
      const h = new DataView(new ArrayBuffer(30)), ch = new DataView(new ArrayBuffer(46));
      put(h, [[0, 0x04034b50, 4], [4, 20, 2], [6, 0x0800, 2], [12, 0x21, 2], [14, c, 4], [18, data.length, 4], [22, data.length, 4], [26, name.length, 2]]);
      put(ch, [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [14, 0x21, 2], [16, c, 4], [20, data.length, 4], [24, data.length, 4], [28, name.length, 2], [42, off, 4]]);
      parts.push(new Uint8Array(h.buffer), name, data);
      central.push(new Uint8Array(ch.buffer), name);
      off += 30 + name.length + data.length;
    }
    const size = central.reduce((s, p) => s + p.length, 0), e = new DataView(new ArrayBuffer(22));
    put(e, [[0, 0x06054b50, 4], [8, files.length, 2], [10, files.length, 2], [12, size, 4], [16, off, 4]]);
    return new Blob([...parts, ...central, new Uint8Array(e.buffer)], { type });
  }

  // ---------- Excel semester map ----------
  function buildXlsx() {
    const X = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '');
    const col = n => { let s = ''; for (n++; n; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
    const serial = d => (Date.UTC(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes()) - Date.UTC(1899, 11, 30)) / DAY;
    // Styles: 0 normal · 1 header · 2 title · 3 note · 4 date · 5 date+time · 6 wrap · 7 exam · 8 project · 9 quiz · 10 link · 11 number · 12 bold
    const FILL = { Exam: 7, Project: 8, Quiz: 9 };
    const cell = (r, c, v, st = 0) => {
      const ref = col(c) + r;
      if (v == null || v === '') return st ? `<c r="${ref}" s="${st}"/>` : '';
      if (typeof v === 'number') return `<c r="${ref}" s="${st}"><v>${v}</v></c>`;
      if (typeof v === 'object') return `<c r="${ref}" s="${st}"${v.t ? ` t="${v.t}"` : ''}><f>${X(v.f)}</f><v>${X(v.v)}</v></c>`;
      return `<c r="${ref}" s="${st}" t="inlineStr"><is><t xml:space="preserve">${X(v)}</t></is></c>`;
    };
    const sheet = (rows, { widths, freeze, filter, heights = {} }) => {
      const body = rows.map((cells, i) => {
        const r = i + 1, ht = heights[r];
        return `<row r="${r}"${ht ? ` ht="${ht}" customHeight="1"` : ''}>${cells.map((x, c) => x ? cell(r, c, ...x) : '').join('')}</row>`;
      }).join('');
      return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>'
        + (freeze ? `<sheetViews><sheetView workbookViewId="0"><pane xSplit="${freeze[1]}" ySplit="${freeze[0]}" topLeftCell="${col(freeze[1])}${freeze[0] + 1}" activePane="bottomRight" state="frozen"/></sheetView></sheetViews>` : '')
        + `<cols>${widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols>`
        + `<sheetData>${body}</sheetData>${filter ? `<autoFilter ref="${filter}"/>` : ''}`
        + '<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/></worksheet>';
    };

    const items = DATA.term.filter(shown), label = it => courseOf(it).label;
    const classes = [...new Set(items.map(label))].sort();
    const made = `Made with ${NAME} on ${now.toLocaleDateString()}`;

    const listRows = [[[`All deadlines`, 2]], [[`${made}. Types are guessed from titles. Syllabus items are best guesses, so double-check them.`, 3]], [],
      ['Date & time', 'Class', 'Type', 'Title', 'Points', 'Source', 'Status', 'Link'].map(h => [h, 1])];
    for (const it of items) {
      const url = it.url ? new URL(it.url, location.origin).href : '';
      listRows.push([[serial(it.due), it.allDay ? 4 : 5], [label(it), 6], [it.type, FILL[it.type] || 6], [it.title, 6], it.points ? [+it.points, 11] : [null, 11],
        [it.source === 'syllabus' ? 'Syllabus' : 'Canvas', 6], [isDoneNow(it) ? 'Done' : it.due < now ? 'Past due' : 'To do', 6],
        url ? [{ f: `HYPERLINK("${url.replace(/"/g, '""')}","Open")`, v: 'Open', t: 'str' }, 10] : [null, 6]]);
    }
    const lastList = listRows.length;

    const weeks = [];
    for (let a = DATA.termStart; a < DATA.termEnd; a = addDays(a, 7)) weeks.push(a);
    const short = d => d.toLocaleDateString(undefined, { weekday: 'short', month: 'numeric', day: 'numeric' });
    const mapRows = [[[`Semester map`, 2]], [[`${made}. Red = exams, orange = projects/papers, yellow = quizzes. * = from syllabus (double-check).`, 3]], [],
      [['Week', 1], ['Dates', 1], ...classes.map(c => [c, 1])]];
    const heights = {};
    weeks.forEach((a, i) => {
      const b = addDays(a, 7), row = [[`Week ${i + 1}`, 12], [`${fmtShort(a)} – ${fmtShort(addDays(a, 6))}`, 6]];
      let lines = 1;
      for (const c of classes) {
        const its = items.filter(t => label(t) === c && t.due >= a && t.due < b);
        const top = ['Exam', 'Project', 'Quiz'].find(k => its.some(t => t.type === k));
        const text = its.map(t => `${short(t.due)} · ${t.type === 'Assignment' ? '' : t.type + ': '}${t.title}${t.source === 'syllabus' ? ' *' : ''}`);
        lines = Math.max(lines, text.reduce((n, l) => n + Math.ceil(l.length / 36), 0)); // ~36 characters per line at this width
        row.push([text.join('\n'), FILL[top] || 6]);
      }
      heights[mapRows.length + 1] = Math.max(18, lines * 15);
      mapRows.push(row);
    });

    const rng = k => `'All deadlines'!$${k}$5:$${k}$${Math.max(5, lastList)}`;
    const sumRows = [[[`Summary`, 2]], [[`Counts come from the "All deadlines" sheet and update if you edit it.`, 3]], [],
      ['Class', 'Assignments', 'Quizzes', 'Exams', 'Projects', 'Total points'].map(h => [h, 1])];
    classes.forEach(c => {
      const r = sumRows.length + 1, its = items.filter(t => label(t) === c), cnt = k => its.filter(t => t.type === k).length;
      sumRows.push([[c, 12],
        [{ f: `COUNTIFS(${rng('B')},A${r})-SUM(C${r}:E${r})`, v: its.length - cnt('Quiz') - cnt('Exam') - cnt('Project') }, 11],
        ...['Quiz', 'Exam', 'Project'].map(k => [{ f: `COUNTIFS(${rng('B')},A${r},${rng('C')},"${k}")`, v: cnt(k) }, 11]),
        [{ f: `SUMIFS(${rng('E')},${rng('B')},A${r})`, v: its.reduce((s, t) => s + (+t.points || 0), 0) }, 11]]);
    });
    const first = 5, last = sumRows.length;
    if (classes.length) {
      sumRows.push([['Total', 12], ...['B', 'C', 'D', 'E', 'F'].map((k, i) => [{ f: `SUM(${k}${first}:${k}${last})`,
        v: sumRows.slice(first - 1, last).reduce((s, row) => s + row[i + 1][0].v, 0) }, 11])]);
    }

    const sheets = [
      ['Semester map', sheet(mapRows, { widths: [9, 15, ...classes.map(() => 34)], freeze: [4, 2], heights })],
      ['All deadlines', sheet(listRows, { widths: [22, 14, 11, 44, 8, 10, 10, 8], freeze: [4, 0], filter: `A4:H${Math.max(4, lastList)}` })],
      ['Summary', sheet(sumRows, { widths: [18, 13, 10, 9, 10, 13], freeze: [4, 0] })],
    ];
    const font = (extra = '', size = 10) => `<font>${extra}<sz val="${size}"/><name val="Arial"/></font>`;
    const xf = (o = {}) => `<xf numFmtId="${o.num || 0}" fontId="${o.font || 0}" fillId="${o.fill || 0}" borderId="${o.border || 0}"${o.num ? ' applyNumberFormat="1"' : ''}${o.fill ? ' applyFill="1"' : ''}${o.font ? ' applyFont="1"' : ''}${o.border ? ' applyBorder="1"' : ''}${o.al ? ` applyAlignment="1"><alignment ${o.al}/></xf>` : '/>'}`;
    const fill = rgb => `<fill><patternFill patternType="solid"><fgColor rgb="FF${rgb}"/><bgColor indexed="64"/></patternFill></fill>`;
    const top = 'vertical="top" wrapText="1"';
    const styles = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
      <numFmts count="2"><numFmt numFmtId="164" formatCode="ddd m/d/yyyy"/><numFmt numFmtId="165" formatCode="ddd m/d/yyyy h:mm AM/PM"/></numFmts>
      <fonts count="6">${font()}${font('<b/><color rgb="FFFFFFFF"/>')}${font('<b/>', 14)}${font('<i/><color rgb="FF666666"/>')}${font('<u/><color rgb="FF1155CC"/>')}${font('<b/>')}</fonts>
      <fills count="7"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill>${fill('333333')}${fill('F8D0CC')}${fill('FCE1C2')}${fill('FFF2AE')}${fill('F2F2F2')}</fills>
      <borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFD9D9D9"/></left><right style="thin"><color rgb="FFD9D9D9"/></right><top style="thin"><color rgb="FFD9D9D9"/></top><bottom style="thin"><color rgb="FFD9D9D9"/></bottom><diagonal/></border></borders>
      <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
      <cellXfs count="13">${[xf(), xf({ font: 1, fill: 2, border: 1, al: 'vertical="center" wrapText="1"' }), xf({ font: 2 }), xf({ font: 3 }),
        xf({ num: 164, border: 1, al: top }), xf({ num: 165, border: 1, al: top }), xf({ border: 1, al: top }),
        xf({ border: 1, fill: 3, al: top }), xf({ border: 1, fill: 4, al: top }), xf({ border: 1, fill: 5, al: top }),
        xf({ font: 4, border: 1, al: top }), xf({ border: 1, al: 'vertical="top"' }), xf({ font: 5, border: 1, fill: 6, al: top })].join('')}</cellXfs>
      <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
    const XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>', NS = 'http://schemas.openxmlformats.org';
    return zipStore([
      ['[Content_Types].xml', `${XML}<Types xmlns="${NS}/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`],
      ['_rels/.rels', `${XML}<Relationships xmlns="${NS}/package/2006/relationships"><Relationship Id="rId1" Type="${NS}/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
      ['xl/workbook.xml', `${XML}<workbook xmlns="${NS}/spreadsheetml/2006/main" xmlns:r="${NS}/officeDocument/2006/relationships"><sheets>${sheets.map(([n], i) => `<sheet name="${X(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="1" hidden="1">'All deadlines'!$A$4:$H$${Math.max(4, lastList)}</definedName></definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`],
      ['xl/_rels/workbook.xml.rels', `${XML}<Relationships xmlns="${NS}/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${NS}/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${NS}/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`],
      ['xl/styles.xml', styles],
      ...sheets.map(([, xml], i) => [`xl/worksheets/sheet${i + 1}.xml`, xml]),
    ], 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  }

  // ---------- Grades tab ----------
  const LETTER_ORDER = ['A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'D-', 'E', 'F'];
  // GPA scales. Students pick theirs in ⚙ Settings, or enter their own school's under "Custom (my school)".
  const STD = { 'A+': 4, A: 4, 'A-': 3.7, 'B+': 3.3, B: 3, 'B-': 2.7, 'C+': 2.3, C: 2, 'C-': 1.7, 'D+': 1.3, D: 1, 'D-': 0.7, F: 0 };
  const GPA_PRESETS = {
    standard: { name: 'Standard 4.0', note: 'A+ and A = 4.0, A- 3.7, B+ 3.3 … D- 0.7, F 0.0. Used by most US colleges.', points: STD },
    aplus43: { name: '4.0 with A+ = 4.3', note: 'Like Standard, but an A+ is worth 4.3.', points: { ...STD, 'A+': 4.3 } },
    simple: { name: 'No plus/minus', note: 'A 4, B 3, C 2, D 1, F 0. A- counts as A, B+ as B, and so on.', points: { A: 4, B: 3, C: 2, D: 1, F: 0 } },
    utah: { name: 'University of Utah', note: 'No A+, and the failing grade is E = 0.0 (U of U Policy 6-100).',
      points: { A: 4, 'A-': 3.7, 'B+': 3.3, B: 3, 'B-': 2.7, 'C+': 2.3, C: 2, 'C-': 1.7, 'D+': 1.3, D: 1, 'D-': 0.7, E: 0 } },
  };
  const scaleName = () => {
    const s = store.get('gpaScale', null);
    return s === 'custom' || GPA_PRESETS[s] ? s : /utah/i.test(location.host) ? 'utah' : 'standard';
  };
  const customScale = () => store.get('gpaCustom', null); // { name, points: {letter: number}, cutoffs: {letter: lowest %} }
  const isNum = v => v !== '' && v != null && !isNaN(+v);
  function scale() {
    if (scaleName() === 'custom') {
      const pts = {};
      for (const L of LETTER_ORDER) if (isNum(customScale()?.points?.[L])) pts[L] = +customScale().points[L];
      if (Object.keys(pts).length) return pts;
    }
    return (GPA_PRESETS[scaleName()] || GPA_PRESETS.standard).points;
  }
  const scaleLabel = () => scaleName() === 'custom' ? (customScale()?.name || 'my school') : GPA_PRESETS[scaleName()].name;
  // Fit any letter to the chosen scale: A+ → A where there's no A+, B+ → B on a no-plus/minus scale,
  // and F / E / EU → whichever failing letter the scale uses.
  function normLetter(L) {
    L = String(L || '').trim().toUpperCase().replace(/[−–]/g, '-');
    const pts = scale();
    if (L in pts) return L;
    if (['E', 'EU', 'F', 'WF', 'UW'].includes(L)) return 'E' in pts ? 'E' : 'F' in pts ? 'F' : L;
    const base = L.replace(/[+-]$/, '');
    return base in pts ? base : L;
  }
  const points = L => scale()[normLetter(L)];
  const DEFAULT_CUTOFFS = [[93, 'A'], [90, 'A-'], [87, 'B+'], [83, 'B'], [80, 'B-'], [77, 'C+'], [73, 'C'], [70, 'C-'], [67, 'D+'], [63, 'D'], [60, 'D-']];
  // Percentage cutoffs used when a class has no letter in Canvas and no scale in its syllabus (custom scales can set their own).
  function defaultCutoffs() {
    const c = scaleName() === 'custom' ? customScale()?.cutoffs || {} : {};
    const list = LETTER_ORDER.filter(L => isNum(c[L])).map(L => [+c[L], L]).sort((x, y) => y[0] - x[0]);
    return list.length ? list : DEFAULT_CUTOFFS;
  }

  // A class's own grading scale, read from its syllabus ("A 94–100", "A-: 90%", "93-100 = A", "90% and above A-").
  // Only trusted if it looks like a real scale: 4+ letters including A, cutoffs falling steadily, A's cutoff 80–100.
  const cutoffCache = new Map();
  function syllabusCutoffs(id) {
    if (cutoffCache.has(id)) return cutoffCache.get(id);
    let result = null;
    const NUM = '(\\d{1,3}(?:\\.\\d+)?)\\s*%?', RANGE = `${NUM}(?:\\s*(?:-|–|—|to)\\s*${NUM})?`, GRADE = '([A-F][+\\-−–]?)(?![A-Za-z0-9])';
    const letterFirst = new RegExp(`(?:^|[^A-Za-z0-9])${GRADE}\\s*[:=(|–—-]?\\s*${RANGE}`, 'g');
    const numberFirst = new RegExp(`${RANGE}\\s*(?:%|\\+|and (?:above|up|higher)|or (?:above|higher|more))?\\s*[:=|–—-]?\\s*${GRADE}`, 'g');
    const found = new Map();
    const add = (L, x, y) => {
      L = L.toUpperCase().replace(/[−–]/g, '-');
      if (!LETTER_ORDER.includes(L) || found.has(L)) return;
      const lo = y != null ? Math.min(+x, +y) : +x;
      if (lo >= 0 && lo <= 100) found.set(L, L === 'E' || L === 'F' ? 0 : lo);
    };
    for (const line of textLines(DATA.info.get(id)?.syllabus)) {
      for (const m of line.matchAll(letterFirst)) add(m[1], m[2], m[3]);
      for (const m of line.matchAll(numberFirst)) add(m[3], m[1], m[2]);
    }
    const list = LETTER_ORDER.filter(L => found.has(L) && L !== 'E' && L !== 'F').map(L => [found.get(L), L]);
    if (list.length >= 4 && list.some(([, L]) => L === 'A') && list[0][0] >= 80 && list.every((x, i) => !i || x[0] < list[i - 1][0])) result = list;
    cutoffCache.set(id, result);
    return result;
  }
  const canvasLetter = g => g.letter && points(g.letter) != null ? g.letter : null;
  const scaleSource = g => canvasLetter(g) ? 'Canvas' : syllabusCutoffs(g.courseId) ? 'syllabus scale' : 'default cutoffs';
  function letterFor(g) { // Canvas's letter (the instructor's scheme) → the syllabus scale → a standard scale
    if (g.hidden) return null;
    if (canvasLetter(g)) return normLetter(g.letter);
    if (g.score == null) return null;
    return normLetter((syllabusCutoffs(g.courseId) || defaultCutoffs()).find(([m]) => g.score >= m)?.[1] || 'F');
  }
  function trend(g) {
    const s = g.graded.filter(a => !a.excused && a.points > 0 && a.score != null);
    if (s.length < 4) return '';
    const avg = l => l.reduce((x, a) => x + a.score, 0) / l.reduce((x, a) => x + a.points, 0) * 100;
    const recent = avg(s.slice(0, 3)), diff = recent - avg(s);
    if (Math.abs(diff) < 3) return ' · steady';
    return ` · <span class="trend ${diff > 0 ? 'up' : 'down'}">${diff > 0 ? '↑ trending up' : '↓ trending down'} (last 3: ${Math.round(recent)}%)</span>`;
  }

  function renderGrades() {
    const G = DATA.grades.filter(shown);
    const open = new Set(store.get('openGrades', [])), need = store.get('need', {}), credits = store.get('credits', {}), whatIf = {};
    const gpa = () => {
      let pts = 0, cr = 0;
      for (const g of G) {
        const L = whatIf[g.courseId] || letterFor(g), n = credits[g.courseId] ?? 3;
        if (L && n > 0 && points(L) != null) { pts += points(L) * n; cr += n; }
      }
      return cr ? (pts / cr).toFixed(2) : '—';
    };
    let html = `<div class="gpa"><b id="gpa">${gpa()}</b><span class="muted">estimated term GPA (${esc(scaleLabel())} scale)</span></div>
      <details class="add"><summary>GPA calculator · credits &amp; what-if grades</summary>
      <table class="calc"><tr><td class="muted">Class</td><td class="muted">Grade</td><td class="muted">Credits</td></tr>
      ${G.map(g => `<tr><td>${esc(DATA.info.get(g.courseId).label)}</td>
        <td><select data-wi="${esc(g.courseId)}"><option value="">${esc(letterFor(g) || '—')}</option>${Object.keys(scale()).map(L => `<option>${L}</option>`).join('')}</select>
          <div class="meta" style="font-size:11px">${esc(scaleSource(g))}</div></td>
        <td><input type="number" min="0" max="12" step="0.5" data-cr="${esc(g.courseId)}" value="${credits[g.courseId] ?? 3}"></td></tr>`).join('')}
      </table><p class="muted">Pick a grade to see "what if". Set credits to 0 to leave a class out. Letters come from Canvas when your instructor set a
      grading scheme, otherwise from the scale in the class syllabus, otherwise your school's default cutoffs. Pick your school's GPA scale in ⚙ Settings.</p></details>
      <h2>Current grades</h2>`;
    if (!G.length) html += '<p class="empty">No classes with grades found.</p>';
    for (const g of G) {
      const c = DATA.info.get(g.courseId), has = !g.hidden && g.score != null, cut = syllabusCutoffs(g.courseId);
      const rows = g.graded.map(a => `<div class="item"><div class="main">
          <a class="title" target="_blank" rel="noopener" href="${esc(a.url || '#')}">${esc(a.title)}</a>
          ${a.gradedAt ? `<div class="meta">graded ${esc(fmtShort(a.gradedAt))}</div>` : ''}</div>
          <div class="score">${a.excused ? 'excused' : esc(`${+a.score}${a.points ? ' / ' + +a.points : ''}`)}</div></div>`).join('');
      const shownLetter = has ? (canvasLetter(g) ? normLetter(g.letter) : letterFor(g)) : null;
      html += `<details class="grade" data-id="${esc(g.courseId)}" ${open.has(g.courseId) ? 'open' : ''}><summary><div class="top">
          <span class="caret">▸</span><span class="dot" style="background:${esc(c.color)}"></span><span class="name" title="${esc(c.name)}">${esc(c.label)}</span>
          ${shownLetter ? `<span class="letter">${esc(shownLetter)}</span>` : ''}
          <span class="pct">${g.hidden ? 'hidden' : has ? esc(+g.score.toFixed(1) + '%') : 'no grades yet'}</span></div>
        ${has ? `<div class="bar"><span style="width:${Math.max(0, Math.min(100, g.score))}%;background:${esc(c.color)}"></span></div>` : ''}
        <div class="meta">${g.period ? esc(g.period) + ' · ' : ''}${g.graded.length} graded${trend(g)}</div></summary>
        <div class="list">
          ${cut && !canvasLetter(g) ? `<p class="meta" style="margin:0 0 4px">Grading scale (from syllabus): ${cut.map(([m, L]) => `${esc(L)} ${m}+`).join(' · ')}</p>` : ''}
          ${g.weights.length ? `<p class="meta" style="margin:0 0 4px">Weights: ${g.weights.map(w => `${esc(w.name)} ${+w.weight}%`).join(' · ')}</p>` : ''}
          ${has ? `<div class="need" data-need="${esc(g.courseId)}">🎯 Want <input type="number" data-goal value="${need[g.courseId]?.goal ?? 90}" min="0" max="110">%
            with a final worth <input type="number" data-fw value="${need[g.courseId]?.fw ?? 20}" min="1" max="100">% → <b class="needout"></b></div>` : ''}
          ${rows || '<p class="empty">Nothing graded yet.</p>'}
          <div class="meta" style="padding-top:6px"><a class="title" target="_blank" rel="noopener" href="${esc(g.url)}">Open full gradebook →</a></div></div></details>`;
    }
    $('#body').innerHTML = html;

    $$('details.grade').forEach(d => d.ontoggle = () => { d.open ? open.add(d.dataset.id) : open.delete(d.dataset.id); store.set('openGrades', [...open]); });
    // What you need on the final: (goal − current × (1 − w)) / w
    $$('[data-need]').forEach(box => {
      const g = G.find(x => x.courseId === box.dataset.need), goal = box.querySelector('[data-goal]'), fw = box.querySelector('[data-fw]');
      const calc = () => {
        const w = Math.min(100, Math.max(1, +fw.value || 20)) / 100, req = (+goal.value - g.score * (1 - w)) / w;
        box.querySelector('.needout').textContent = req <= 0 ? 'already locked in 👍' : req > 100 ? `not reachable (${Math.round(req)}% needed)` : `you need ${Math.ceil(req - 1e-9)}% on the final`;
        need[g.courseId] = { goal: +goal.value, fw: +fw.value }; store.set('need', need);
      };
      goal.oninput = fw.oninput = calc; calc();
    });
    $$('[data-wi]').forEach(s => s.onchange = () => { whatIf[s.dataset.wi] = s.value || undefined; $('#gpa').textContent = gpa(); });
    $$('[data-cr]').forEach(i => i.oninput = () => { credits[i.dataset.cr] = Math.max(0, +i.value || 0); store.set('credits', credits); $('#gpa').textContent = gpa(); });
    footer('<span>Click a class for graded work, its grading scale and what you need on the final.</span>');
  }

  // ---------- Files tab ----------
  // Folders: anything reachable from a module (the file itself, or a PDF linked inside a Page, assignment, discussion or quiz
  // there) goes in that module's folder ("03 Week 3"), with the Page/assignment text saved as .html and outside links in
  // Links.html. Pages outside modules → "Other pages", syllabus links → "Syllabus files", the rest of the Files page → "Other files".
  const FILES = new Map(); // courseId -> { state, files, note, busy, failed }
  const safe = s => String(s).replace(/[\\/:*?"<>|\u0000-\u001f]/g, '-').replace(/\s+/g, ' ').trim().slice(0, 100) || 'untitled';
  const fmtSize = b => b >= 1e9 ? (b / 1e9).toFixed(1) + ' GB' : b >= 1e6 ? Math.round(b / 1e6) + ' MB' : Math.max(1, Math.round(b / 1e3)) + ' KB';
  const htmlDoc = (title, body) => `<!doctype html><meta charset="utf-8"><base href="${location.origin}/"><title>${esc(title)}</title><h1>${esc(title)}</h1>${body}`;

  async function listFiles(id) {
    const out = new Map(), links = new Map(), cache = new Map(), seenPages = new Set(), locked = new Set();
    let note = '';
    const getFile = (fid, hint) => {
      if (!cache.has(fid)) cache.set(fid, (async () => { // the file may belong to this class or (when shared) another one
        for (const u of [...new Set([hint && `/api/v1/courses/${hint}/files/${fid}`, `/api/v1/courses/${id}/files/${fid}`, `/api/v1/files/${fid}`])].filter(Boolean)) {
          try { const f = (await getAll(u))[0]; if (f?.id) return f; } catch {}
        }
        return null;
      })());
      return cache.get(fid);
    };
    const addFile = async (fid, dir, hint) => {
      fid = +fid;
      if (out.has(fid)) return;
      out.set(fid, null); // reserve: the first place a file shows up decides its folder
      const f = await getFile(fid, hint);
      if (f?.locked_for_user) locked.add(fid);
      if (!f?.url || f.locked_for_user) { out.delete(fid); return; }
      out.set(fid, { id: f.id, name: safe(f.display_name || f.filename), dir, size: f.size || 0, url: f.url });
    };
    const addLink = (dir, title, url) => { const l = links.get(dir) || []; if (!l.some(x => x.url === url)) l.push({ title, url }); links.set(dir, l); };
    const addDoc = (dir, title, html) => { const name = safe(title || 'Untitled') + '.html'; out.set(`doc:${dir}/${name}`, { name, dir, text: htmlDoc(title, html), size: html.length }); };
    const scan = async (html, dir) => {
      if (!html) return;
      const doc = new DOMParser().parseFromString(html, 'text/html'), jobs = [];
      for (const el of doc.querySelectorAll('a[href], iframe[src], [data-api-endpoint]')) {
        const u = el.getAttribute('data-api-endpoint') || el.getAttribute('href') || el.getAttribute('src') || '';
        const m = u.match(/(?:\/courses\/(\d+))?\/files\/(\d+)/);
        if (m) jobs.push(addFile(m[2], dir, m[1]));
        else if (el.tagName === 'A' && /^https?:\/\//i.test(u) && !u.startsWith(location.origin)) addLink(dir, el.textContent.trim() || u, u);
      }
      await Promise.all(jobs);
    };

    // 1) Modules, in course order (big modules make us fetch their items separately).
    try {
      const mods = await getAll(`/api/v1/courses/${id}/modules?include[]=items&per_page=50`), tasks = [];
      for (const [i, m] of mods.entries()) {
        const dir = `${String(i + 1).padStart(2, '0')} ${safe(m.name)}`;
        let items = m.items;
        if (!items && m.items_url) { try { items = await getAll(m.items_url + (m.items_url.includes('?') ? '&' : '?') + 'per_page=100'); } catch { items = []; } }
        for (const it of items || []) tasks.push([it, dir]);
      }
      const direct = tasks.filter(([it]) => it.type === 'File' && it.content_id); // these claim their folder first
      direct.forEach(([it]) => out.set(+it.content_id, null));
      const directDone = pool(direct, 6, ([it, dir]) => { out.delete(+it.content_id); return addFile(it.content_id, dir); });
      await pool(tasks.filter(([it]) => it.type !== 'File'), 6, async ([it, dir]) => {
        if (it.type === 'ExternalUrl' && it.external_url) return addLink(dir, it.title || it.external_url, it.external_url);
        const api = { Page: it.page_url && `/api/v1/courses/${id}/pages/${encodeURIComponent(it.page_url)}`,
          Assignment: it.content_id && `/api/v1/courses/${id}/assignments/${it.content_id}`,
          Discussion: it.content_id && `/api/v1/courses/${id}/discussion_topics/${it.content_id}`,
          Quiz: it.content_id && `/api/v1/courses/${id}/quizzes/${it.content_id}` }[it.type];
        if (!api) return;
        const o = (await getAll(api))[0] || {};
        if (it.type === 'Page') seenPages.add(o.url || it.page_url);
        if (o.locked_for_user) return; // restricted right now: don't save or scan it
        const html = o.body ?? o.description ?? o.message ?? '';
        if (html.trim()) addDoc(dir, it.title || o.title || o.name, html);
        await scan(html, dir);
      });
      await directDone;
    } catch {}

    // 2) Pages not in any module, and files linked from the syllabus.
    try {
      const pages = await getAll(`/api/v1/courses/${id}/pages?per_page=100&include[]=body`);
      await pool(pages.filter(pg => !seenPages.has(pg.url) && !pg.locked_for_user), 4, async pg => {
        const body = pg.body ?? ((await getAll(`/api/v1/courses/${id}/pages/${encodeURIComponent(pg.url)}`))[0]?.body || '');
        if (body.trim()) addDoc('Other pages', pg.title, body);
        await scan(body, 'Other pages');
      });
    } catch {}
    await scan(DATA.info.get(id)?.syllabus, 'Syllabus files');

    // 3) Everything else on the Files page, keeping the professor's folders.
    try {
      const folders = new Map((await getAll(`/api/v1/courses/${id}/folders?per_page=100`)).map(f => [f.id, f.full_name || '']));
      for (const f of await getAll(`/api/v1/courses/${id}/files?per_page=100`)) {
        if (out.has(f.id)) continue;
        if (f.locked_for_user) { locked.add(f.id); continue; }
        if (!f.url || f.hidden_for_user) continue;
        const sub = (folders.get(f.folder_id) || '').replace(/^course files\/?/i, '').split('/').filter(Boolean).map(safe).join('/');
        out.set(f.id, { id: f.id, name: safe(f.display_name || f.filename), dir: 'Other files' + (sub ? '/' + sub : ''), size: f.size || 0, url: f.url });
      }
    } catch { note = 'The Files page is turned off for this class, so files come from Modules, Pages and the syllabus.'; }

    const qr = await quizResults(id);
    if (qr) out.set('quiz-results', { name: 'Quiz results.html', dir: '', text: qr, size: qr.length, quiz: true });
    for (const [dir, l] of links) out.set(`links:${dir}`, { name: 'Links.html', dir, size: 0,
      text: htmlDoc(`Links: ${dir}`, `<p>These open outside Canvas, so they can't be downloaded into the zip.</p><ul>${l.map(x => `<li><a href="${esc(x.url)}">${esc(x.title)}</a></li>`).join('')}</ul>`) });
    if (locked.size) note += `${note ? ' ' : ''}${locked.size} file${locked.size > 1 ? 's are' : ' is'} locked by your instructor and skipped.`;
    return { files: [...out.values()].filter(Boolean).sort((a, b) => (a.dir + '/' + a.name).localeCompare(b.dir + '/' + b.name)), note };
  }

  // Your quiz results, using only what Canvas already shows you on each quiz's results page.
  async function quizResults(id) {
    const clean = t => (t || '').replace(/\s+/g, ' ').trim();
    const rows = [];
    let quizzes = [];
    try { quizzes = (await getAll(`/api/v1/courses/${id}/quizzes?per_page=100`)).filter(q => q.assignment_id && q.published !== false); } catch {}
    await pool(quizzes, 4, async q => {
      const sub = (await getAll(`/api/v1/courses/${id}/assignments/${q.assignment_id}/submissions/self?include[]=submission_history`))[0];
      if (!sub || sub.score == null) return; // not taken yet, or the grade is hidden
      const data = (sub.submission_history || []).filter(h => h.submission_data).at(-1)?.submission_data || [];
      let questions = [];
      try {
        const r = await fetch(`/courses/${id}/quizzes/${q.id}/history?version=${sub.attempt || 1}`, { credentials: 'same-origin' });
        if (r.ok) {
          const doc = new DOMParser().parseFromString(await r.text(), 'text/html');
          questions = [...doc.querySelectorAll('.display_question.question')].map((el, i) => {
            const k = el.className, pick = sel => [...el.querySelectorAll(sel)].map(t => clean(t.textContent)).filter(Boolean).join('; ');
            return { name: clean(el.querySelector('.question_name, .name')?.textContent) || `Question ${i + 1}`, text: clean(el.querySelector('.question_text')?.textContent),
              status: /\bincorrect\b/.test(k) ? 'wrong' : /partial/.test(k) ? 'partial' : /\bcorrect\b/.test(k) ? 'right' : '',
              yours: pick('.selected_answer .answer_text, .selected_answer .answer_html'), right: pick('.correct_answer .answer_text, .correct_answer .answer_html') };
          });
        }
      } catch {}
      const graded = questions.filter(x => x.status), missed = graded.filter(x => x.status !== 'right');
      rows.push({ title: q.title, score: sub.score, possible: q.points_possible, attempt: sub.attempt, url: `/courses/${id}/quizzes/${q.id}`,
        total: graded.length || data.length, wrong: graded.length ? missed.length : data.filter(d => d.correct !== true).length, missed });
    });
    for (const g of DATA.grades.find(x => x.courseId === id)?.graded || []) { // New Quizzes / exams: score only
      if (g.excused || !(g.points > 0) || g.score == null || !/\b(quiz|exam|test|midterm|final)/i.test(g.title) || rows.some(r => r.title === g.title)) continue;
      rows.push({ title: g.title, score: g.score, possible: g.points, url: g.url, total: 0, wrong: 0, missed: [] });
    }
    if (!rows.length) return null;
    rows.forEach(r => { r.pct = r.possible ? r.score / r.possible * 100 : null; });
    const pct = r => r.pct == null ? '' : ` (${Math.round(r.pct)}%)`, c = DATA.info.get(id);
    const practice = rows.filter(r => r.pct != null && r.pct < 90).sort((a, b) => a.pct - b.pct).slice(0, 5);
    let body = `<style>body{font:15px/1.5 system-ui,sans-serif;max-width:820px;margin:24px auto;padding:0 16px}.q{border:1px solid #ddd;border-radius:10px;padding:10px 14px;margin:10px 0}
      .w{color:#b42318}.ok{color:#1a7f4b}.m{color:#666;font-size:13px}li{margin:6px 0}</style>
      <p class="m">From ${esc(c?.label || '')} on ${esc(now.toLocaleDateString())}. Only what Canvas already shows you on each quiz's results page.</p>
      <h2>Practice first</h2>${practice.length ? `<ol>${practice.map(r => `<li><b>${esc(r.title)}</b>${pct(r)}${r.wrong ? `: missed ${r.wrong} of ${r.total}` : ''}</li>`).join('')}</ol>` : '<p>Nothing under 90%. Nice work.</p>'}
      <h2>All quizzes</h2>`;
    for (const r of rows.sort((a, b) => a.title.localeCompare(b.title, undefined, { numeric: true }))) {
      body += `<div class="q"><h3 style="margin:0"><a href="${esc(r.url)}">${esc(r.title)}</a></h3>
        <div class="m">Score ${+r.score}${r.possible ? ' / ' + +r.possible : ''}${pct(r)}${r.attempt ? ` · attempt ${r.attempt}` : ''}${r.total ? ` · ${r.total - r.wrong} of ${r.total} right` : ''}</div>`;
      if (r.missed.length) body += `<ol>${r.missed.map(m => `<li><b class="w">${esc(m.name)}${m.status === 'partial' ? ' (partial credit)' : ''}</b>${m.text ? `<br>${esc(m.text)}` : ''}
          ${m.yours ? `<br><span class="m">Your answer:</span> ${esc(m.yours)}` : ''}${m.right ? `<br><span class="m">Correct answer:</span> <span class="ok">${esc(m.right)}</span>` : ''}</li>`).join('')}</ol>`;
      else if (r.wrong) body += `<p class="m">Missed ${r.wrong}. Your instructor hasn't made the questions visible, so only the count is shown.</p>`;
      else if (!r.total) body += '<p class="m">Canvas only shares the score for this one.</p>';
      body += '</div>';
    }
    return htmlDoc(`Quiz results: ${c?.label || ''}`, body);
  }

  function loadFileLists() {
    for (const c of [...DATA.info.values()].filter(c => !c.hidden)) {
      if (FILES.has(c.id)) continue;
      FILES.set(c.id, { state: 'loading' });
      listFiles(c.id).then(r => FILES.set(c.id, { state: 'ready', ...r }), () => FILES.set(c.id, { state: 'error' }))
        .then(() => { if (store.get('tab') === 'files' && document.getElementById(ID)) renderFiles(); });
    }
  }

  // Download (4 at a time) and pack; files the school's file server won't hand over come back as "failed".
  async function packFiles(classes, onProgress) {
    const entries = [], failed = [], used = new Set(), jobs = [];
    for (const c of classes) {
      const top = safe(c.label);
      if (c.syllabus) entries.push([`${top}/Syllabus.html`, htmlDoc(`${c.name || c.label} syllabus`, c.syllabus)]);
      for (const f of FILES.get(c.id).files) {
        const base = `${top}/${f.dir ? f.dir + '/' : ''}`;
        let path = base + f.name, n = 2;
        while (used.has(path.toLowerCase())) path = base + f.name.replace(/(\.[^.]*)?$/, ` (${n++})$1`);
        used.add(path.toLowerCase()); jobs.push({ ...f, path, courseId: c.id });
      }
    }
    for (const f of jobs.filter(f => f.text != null)) entries.push([f.path, f.text]);
    const downloads = jobs.filter(f => f.text == null);
    let done = 0;
    await pool(downloads, 4, async f => {
      try {
        const r = await fetch(f.url, { credentials: 'same-origin' });
        if (!r.ok) throw new Error();
        entries.push([f.path, new Uint8Array(await r.arrayBuffer())]);
      } catch { failed.push(f); }
      onProgress(++done, downloads.length);
    });
    return { zip: zipStore(entries), failed, total: downloads.length || 1 };
  }

  // Backup for blocked files: one at a time through hidden frames, so the Canvas page never navigates away.
  async function downloadOneByOne(list) {
    for (const f of list) {
      const fr = document.createElement('iframe');
      fr.style.display = 'none';
      fr.src = f.url;
      document.body.appendChild(fr);
      setTimeout(() => fr.remove(), 120000);
      await new Promise(r => setTimeout(r, 900));
    }
  }

  function renderFiles() {
    loadFileLists();
    const classes = [...DATA.info.values()].filter(c => !c.hidden).sort((a, b) => a.label.localeCompare(b.label));
    const ready = classes.filter(c => FILES.get(c.id)?.state === 'ready' && FILES.get(c.id).files.length);
    let html = `<p class="muted" style="margin:12px 0 4px">Get every file from a class as a .zip, with a folder for each class and module. Unzip it, then drag
      the folders into slides, study apps or an AI chat.</p>`;
    for (const c of classes) {
      const st = FILES.get(c.id) || { state: 'loading' };
      const files = st.files || [], size = files.reduce((s, f) => s + f.size, 0), dirs = [...new Set(files.map(f => f.dir))];
      const nFiles = files.filter(f => f.text == null).length, nPages = files.filter(f => f.text != null && f.name !== 'Links.html' && !f.quiz).length;
      const summary = st.state === 'loading' ? 'Finding files…' : st.state === 'error' ? "Couldn't read this class's files." : !files.length ? 'No files you can download.'
        : [nFiles && `${nFiles} file${nFiles > 1 ? 's' : ''}`, nPages && `${nPages} page${nPages > 1 ? 's' : ''}`, files.some(f => f.quiz) && 'quiz results',
          fmtSize(size), `${dirs.length} folder${dirs.length > 1 ? 's' : ''}`].filter(Boolean).join(' · ');
      html += `<div class="cset" style="align-items:flex-start"><span class="dot" style="background:${esc(c.color)};margin-top:6px"></span><div class="main">
        <div class="title">${esc(c.label)}</div><div class="meta">${summary}</div>
        ${st.note ? `<div class="meta">${esc(st.note)}</div>` : ''}
        ${dirs.length ? `<details><summary class="meta" style="cursor:pointer">See folders</summary>${dirs.map(d =>
          `<div class="meta">📁 ${esc(d || 'Class folder')} (${files.filter(f => f.dir === d).length})</div>`).join('')}</details>` : ''}
        ${st.failed?.length ? `<div class="meta" style="color:var(--warn)">${st.failed.length} file${st.failed.length > 1 ? 's' : ''} couldn't be packed (your school's file server blocked it).
          <button data-one="${esc(c.id)}">Download ${st.failed.length > 1 ? 'them' : 'it'} one by one</button></div>` : ''}
      </div>${st.state === 'ready' && !files.length ? '' : `<button data-zip="${esc(c.id)}" ${st.state === 'ready' && !st.busy ? '' : 'disabled'}>${esc(st.busy || '⬇ .zip')}</button>`}</div>`;
    }
    if (ready.length > 1) html += `<div class="btnrow" style="margin-top:12px"><button id="zipAll" ${ready.some(c => FILES.get(c.id).busy) ? 'disabled' : ''}>⬇ All classes in one .zip</button></div>`;
    $('#body').innerHTML = html;

    const go = async (list, name, sel) => {
      list.forEach(c => { FILES.get(c.id).busy = 'Starting…'; }); renderFiles();
      const { zip, failed, total } = await packFiles(list, (d, n) => {
        list.forEach(c => { FILES.get(c.id).busy = `Packing ${d}/${n}…`; });
        const b = root.querySelector(sel); if (b) b.textContent = `Packing ${d}/${n}…`;
      });
      list.forEach(c => { const st = FILES.get(c.id); st.busy = null; st.failed = failed.filter(f => f.courseId === c.id); });
      if (failed.length < total) download(zip, name);
      renderFiles();
    };
    $$('[data-zip]').forEach(b => b.onclick = () => { const c = DATA.info.get(b.dataset.zip); go([c], `${safe(c.label)}.zip`, `[data-zip="${c.id}"]`); });
    $$('[data-one]').forEach(b => b.onclick = () => downloadOneByOne(FILES.get(b.dataset.one).failed));
    const all = $('#zipAll');
    if (all) all.onclick = () => go(ready, 'All classes.zip', '#zipAll');
    footer("<span>Files come straight from Canvas to your computer. They're for your own studying, so follow your instructor's rules about sharing.</span>");
  }

  // ---------- ⚙ Settings ----------
  function renderSettings() {
    const cs = store.get('classes', {}), save = () => { store.set('classes', cs); decorate(); };
    const mode = store.get('mode', 'auto'), accent = store.get('accent', null);
    let html = `<h2>Classes</h2><p class="muted" style="margin:0 0 4px">Uncheck a class to hide it everywhere: due dates, missing work, progress, grades, GPA and
      exports. Click the color square to recolor it, or rename it.</p>`;
    for (const c of [...DATA.info.values()].sort((a, b) => a.defLabel.localeCompare(b.defLabel))) {
      html += `<div class="cset${c.hidden ? ' off' : ''}"><input type="checkbox" class="chk" data-show="${esc(c.id)}" ${c.hidden ? '' : 'checked'} title="Count this class">
        <input type="color" data-color="${esc(c.id)}" value="${esc(c.color)}" title="Class color">
        <div class="main"><input type="text" data-name="${esc(c.id)}" value="${esc(c.label)}" placeholder="${esc(c.defLabel)}" maxlength="40" aria-label="Class name">
          <div class="meta">${esc(c.name || '')}</div></div>
        <button class="del" data-reset="${esc(c.id)}" title="Reset name and color">↺</button></div>`;
    }
    html += `<h2>Appearance</h2><div class="themerow"><span class="muted">Accent</span>${ACCENTS.map(c =>
      `<button class="sw${accent === c ? ' on' : ''}" data-acc="${c}" style="background:${c}" title="${c}"></button>`).join('')}<button data-acc="" style="font-size:11px">Reset</button></div>
      <div class="themerow" style="margin-top:8px"><span class="muted">Mode</span>${['auto', 'light', 'dark'].map(m =>
      `<button data-mode="${m}" class="${m === mode ? 'on' : ''}">${m[0].toUpperCase() + m.slice(1)}</button>`).join('')}</div>
      <h2>Your school's GPA scale</h2>
      <select id="scale" style="width:100%">${[...Object.entries(GPA_PRESETS).map(([k, p]) => [k, p.name]), ['custom', 'Custom (my school)']].map(([k, t]) =>
        `<option value="${k}" ${scaleName() === k ? 'selected' : ''}>${esc(t)}</option>`).join('')}</select>
      <p class="muted" style="margin:6px 0 0;font-size:12px">${scaleName() === 'custom'
        ? "Enter what each letter is worth at your school (your registrar or catalog lists this). Leave a letter blank if your school doesn't use it. \"Lowest %\" is only used for classes whose instructor didn't set a scale in Canvas or the syllabus."
        : esc(GPA_PRESETS[scaleName()].note) + " Each class's letter comes from Canvas, or the scale in its syllabus."}</p>
      ${scaleName() === 'custom' ? `<div class="themerow" style="margin-top:8px"><span class="muted">School</span><input type="text" id="cname" maxlength="40" placeholder="e.g. State University" value="${esc(customScale()?.name || '')}" style="flex:1"></div>
        <table class="calc"><tr><td class="muted">Letter</td><td class="muted">GPA points</td><td class="muted">Lowest %</td></tr>
        ${LETTER_ORDER.map(L => `<tr><td><b>${L}</b></td>
          <td><input type="number" step="0.01" min="0" max="5" data-pts="${L}" value="${esc(customScale()?.points?.[L] ?? '')}"></td>
          <td><input type="number" step="0.1" min="0" max="100" data-cut="${L}" value="${esc(customScale()?.cutoffs?.[L] ?? '')}"></td></tr>`).join('')}</table>` : ''}
      <h2>Saved data</h2><p class="muted" style="margin:0 0 6px">Your check-offs, own tasks and settings live only in this browser.</p>
      <button id="wipe">Reset everything</button>`;
    $('#body').innerHTML = html;

    const entry = id => (cs[id] ||= {});
    $$('[data-show]').forEach(cb => cb.onchange = () => { entry(cb.dataset.show).hidden = !cb.checked; save(); cb.closest('.cset').classList.toggle('off', !cb.checked); });
    $$('[data-color]').forEach(i => i.oninput = () => { entry(i.dataset.color).color = i.value; save(); });
    $$('[data-name]').forEach(i => i.onchange = () => { const v = i.value.trim(); entry(i.dataset.name).name = v || undefined; save(); if (!v) i.value = DATA.info.get(i.dataset.name).defLabel; });
    $$('[data-reset]').forEach(b => b.onclick = () => { const o = entry(b.dataset.reset); delete o.name; delete o.color; save(); renderSettings(); });
    $$('[data-acc]').forEach(b => b.onclick = () => { store.set('accent', b.dataset.acc || null); applyTheme(); renderSettings(); });
    $$('[data-mode]').forEach(b => b.onclick = () => { store.set('mode', b.dataset.mode); applyTheme(); renderSettings(); });
    $('#scale').onchange = e => {
      if (e.target.value === 'custom' && !customScale()) { // start the custom table from the scale you had picked
        const pts = scale(), cut = Object.fromEntries(DEFAULT_CUTOFFS.map(([m, L]) => [L, m]).filter(([L]) => L in pts));
        store.set('gpaCustom', { name: '', points: { ...pts }, cutoffs: { ...cut, ...('F' in pts ? { F: 0 } : { E: 0 }) } });
      }
      store.set('gpaScale', e.target.value); renderSettings();
    };
    const editCustom = fn => { const c = customScale() || { name: '', points: {}, cutoffs: {} }; fn(c); store.set('gpaCustom', c); };
    const cname = $('#cname');
    if (cname) cname.oninput = () => editCustom(c => { c.name = cname.value.trim(); });
    $$('[data-pts]').forEach(i => i.oninput = () => editCustom(c => { c.points[i.dataset.pts] = i.value; }));
    $$('[data-cut]').forEach(i => i.oninput = () => editCustom(c => { c.cutoffs[i.dataset.cut] = i.value; }));
    $('#wipe').onclick = () => {
      if (!confirm(`Reset all ${NAME} settings, check-offs and your own tasks in this browser?`)) return;
      try { Object.keys(localStorage).filter(k => k.startsWith(KEY)).forEach(k => localStorage.removeItem(k)); } catch {}
      close();
    };
    footer('<span>Changes save automatically.</span>');
  }

  // ---------- Start ----------
  async function run() {
    $('#body').innerHTML = '<p class="muted">Checking your planner, gradebooks and syllabi…</p>';
    $('#foot').hidden = true;
    try {
      DATA = await load();
      decorate();
      render();
    } catch (err) {
      $('#body').innerHTML = `<p class="empty">${err.message === 'NOT_CANVAS' ? 'Open your Canvas site first (like <b>yourschool.instructure.com</b>), then click the bookmark again.'
        : err.message === 'NOT_LOGGED_IN' ? 'Log in to Canvas first, then click the bookmark again.' : esc(err.message)}</p>`;
    }
  }
  $('#refresh').onclick = () => { lastDone = null; FILES.clear(); cutoffCache.clear(); run(); };
  run();
})();
