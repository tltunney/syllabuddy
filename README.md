# Syllabuddy

A free bookmark button for **any school that uses Canvas**. Click it on your Canvas page and a window
pops up with:

- **Due dates**: this week through 4 weeks ahead (weeks run Monday–Sunday), missing work, time-locked
  assignments, your own tasks, a weekly progress ring, and calendar (.ics) / Excel semester map exports.
  It also reads dates from your syllabi that your instructors never put in Canvas.
- **Grades**: current grades, an estimated GPA, grade trends, and what you need on the final.
- **Files**: every class's files as a .zip, sorted into class and week folders, including PDFs linked
  inside pages and a Quiz results page to practice from.
- **⚙ Settings**: hide, rename and recolor classes; light/dark theme; your school's GPA scale.

No account, no extension, nothing to install. It works in Chrome, Edge, Firefox, Safari, Brave and DuckDuckGo.

## Install

1. Download [`dist/install.html`](dist/install.html) and open it in your browser.
2. Drag the **📚 Syllabuddy** button onto your bookmarks bar.
3. Open your school's Canvas, log in, and click it.

## Your school's GPA scale

Pick yours in **⚙ Settings → Your school's GPA scale**:

| Scale | What it means |
|---|---|
| Standard 4.0 | A+ and A = 4.0, A- 3.7, B+ 3.3 … D- 0.7, F 0.0 (most US colleges) |
| 4.0 with A+ = 4.3 | Like Standard, but A+ is worth 4.3 |
| No plus/minus | A 4, B 3, C 2, D 1, F 0 (A- counts as A, B+ as B…) |
| University of Utah | No A+, failing grade is E = 0.0 |
| Custom (my school) | Enter what each letter is worth at your school, and optional percentage cutoffs |

For each class, the letter grade comes from Canvas when your instructor set up a grading scheme,
otherwise from the grading scale in that class's syllabus, otherwise your school's default cutoffs.
Letters are fitted to your scale automatically (A+ → A where there's no A+, F ↔ E, and so on).

## Privacy

Syllabuddy only talks to the Canvas site you're on, using your own login. It only reads; it never
submits or changes anything. Nothing is sent anywhere else, and your settings stay in your browser.

Not affiliated with Instructure. Canvas is a trademark of Instructure, Inc.

## Develop

- `src/syllabuddy.js`: the program
- `npm install && node build.mjs`: rebuilds `dist/bookmarklet.txt` and `dist/install.html`
- `node test/mock-canvas.mjs`: a fake Canvas on port 8123 (made-up classes); `test/run.mjs` and
  `test/smoke.mjs` are browser tests against it (Playwright)
