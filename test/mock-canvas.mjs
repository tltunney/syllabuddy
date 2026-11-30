// A small fake Canvas for testing Syllabuddy locally (dates are fixed around Thu Nov 12, 2026).
import http from 'node:http';
const d = (s) => new Date(s).toISOString();
const courses = [
  { id: 1, name: 'MGT 3900-011 Fall 2026 Debt and Dickens', course_code: 'MGT 3900-011 Fall 2026',
    enrollments: [{ type: 'student', computed_current_score: 93.5, computed_current_grade: null }],
    syllabus_body: `<h2>Grading scale</h2><table><tr><th>Grade</th><th>Percent</th></tr>
      <tr><td>A</td><td>94-100</td></tr><tr><td>A-</td><td>90-93.9</td></tr><tr><td>B+</td><td>87-89.9</td></tr>
      <tr><td>B</td><td>84-86.9</td></tr><tr><td>B-</td><td>80-83.9</td></tr><tr><td>C+</td><td>77-79.9</td></tr>
      <tr><td>C</td><td>74-76.9</td></tr><tr><td>C-</td><td>70-73.9</td></tr><tr><td>D</td><td>60-69.9</td></tr><tr><td>E</td><td>Below 60</td></tr></table>` },
  { id: 2, name: 'QAMO 2010-005 Fall 2026 Intro to Bus Econ', course_code: 'QAMO 2010-005 Fall 2026',
    enrollments: [{ type: 'student', computed_current_score: 92, computed_current_grade: 'A' }], syllabus_body: '<p>Grades follow the department scale.</p>' },
  { id: 3, name: 'MGT 1050-092 Fall 2026 Found. of Bus. Thought', course_code: 'MGT 1050-092 Fall 2026',
    enrollments: [{ type: 'student', computed_current_score: 58, computed_current_grade: null }],
    syllabus_body: '<p>Write a 2-page paper. Part A 2-3 pages, Part B 4 pages. Quiz C 5.</p>' },
];
const assignments = {
  1: [{ name: 'Session 19: Chapter 11 - preclass reading', due_at: d('2026-11-09T23:59:00-07:00'), points_possible: 5, html_url: '/courses/1/assignments/19', submission: {} },
      { name: 'Little Dorrit response', due_at: d('2026-11-10T12:25:00-07:00'), points_possible: 10, html_url: '/courses/1/assignments/20', submission: { submitted_at: d('2026-11-10T10:00:00-07:00') } }],
  2: [{ name: 'Homework 7', due_at: d('2026-11-10T23:59:00-07:00'), points_possible: 20, html_url: '/courses/2/assignments/7', submission: {} },
      { name: 'Homework 6', due_at: d('2026-11-09T23:59:00-07:00'), points_possible: 20, html_url: '/courses/2/assignments/6', submission: { submitted_at: d('2026-11-09T20:00:00-07:00') } }],
  3: [{ name: 'Discussion 20', due_at: d('2026-11-13T23:59:00-07:00'), points_possible: 10, html_url: '/courses/3/discussion_topics/20', submission: {} },
      { name: 'Special Exercise - Group Project - CRM Assignment', due_at: d('2026-11-13T23:59:00-07:00'), points_possible: 100, html_url: '/courses/3/assignments/9', submission: {} }],
};
const missing = [
  { name: 'Homework 7', due_at: d('2026-11-10T23:59:00-07:00'), points_possible: 20, course_id: 2, html_url: '/courses/2/assignments/7' },
  { name: 'Old HW 3', due_at: d('2026-10-20T23:59:00-06:00'), points_possible: 10, course_id: 3, html_url: '/courses/3/assignments/3' },
];
const json = (res, data, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end('while(1);' + JSON.stringify(data)); };
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x'), p = u.pathname;
  if (p === '/api/v1/courses') return json(res, courses);
  const m = p.match(/^\/api\/v1\/courses\/(\d+)\/assignments$/);
  if (m) return json(res, assignments[m[1]] || []);
  if (p === '/api/v1/planner/items') return json(res, [{ plannable_type: 'assignment', course_id: 2, context_name: 'QAMO', html_url: '/courses/2/assignments/8',
    plannable: { title: 'Locked quiz prep', due_at: d('2026-11-14T23:59:00-07:00'), unlock_at: d('2026-11-13T09:00:00-07:00') }, submissions: {} }]);
  if (p === '/api/v1/users/self/missing_submissions') return json(res, missing);
  // Files tab: a module with a file and a page linking a PDF, plus a quiz with visible results
  const F = id => ({ id, display_name: `File ${id}.pdf`, size: 1000, url: `http://localhost:8123/files/${id}/download?download_frd=1` });
  if (p === '/api/v1/courses/1/modules') return json(res, [{ name: 'Week 1', items: [{ type: 'File', content_id: 501 }, { type: 'Page', page_url: 'readings', title: 'Readings' }] }]);
  if (p === '/api/v1/courses/1/pages/readings') return json(res, { url: 'readings', title: 'Readings', body: '<a href="/courses/1/files/502">Chapter PDF</a> <a href="https://drive.google.com/x">Drive</a>' });
  const fm = p.match(/^\/api\/v1\/(?:courses\/\d+\/)?files\/(\d+)$/); if (fm) return json(res, F(+fm[1]));
  const dl = p.match(/^\/files\/(\d+)\/download$/); if (dl) { res.writeHead(200, { 'Content-Type': 'application/pdf' }); return res.end('PDF ' + dl[1]); }
  if (p === '/api/v1/courses/1/quizzes') return json(res, [{ id: 7, title: 'Quiz 2', assignment_id: 70, points_possible: 10 }]);
  if (p === '/api/v1/courses/1/assignments/70/submissions/self') return json(res, { score: 6, attempt: 1, submission_history: [{ submission_data: [{ correct: true }, { correct: false }] }] });
  if (p === '/courses/1/quizzes/7/history') { res.writeHead(200, { 'Content-Type': 'text/html' }); return res.end('<div class="display_question question incorrect"><span class="question_name">Question 2</span><div class="question_text">What is depreciation?</div><div class="answer selected_answer"><div class="answer_text">cash</div></div><div class="answer correct_answer"><div class="answer_text">non-cash</div></div></div>'); }
  if (p.startsWith('/api/v1/')) return json(res, []);
  res.writeHead(200, { 'Content-Type': 'text/html' }); res.end('<!doctype html><body style="font-family:sans-serif;background:#eee"><h1 style="padding:20px">Fake Canvas</h1></body>');
}).listen(8123, () => console.log('mock canvas on :8123'));
