# Syllabuddy

A Canvas bookmarklet that pops up a window on any Canvas page with:

- **Due dates**: this week through 4 weeks ahead (weeks run Monday–Sunday), missing work, time-locked
  assignments, your own tasks, a weekly progress ring, and calendar (.ics) / Excel semester map exports.
- **Grades**: current grades, GPA (Standard or University of Utah scale), each class's grading scale from
  Canvas or its syllabus, grade trends, and what you need on the final.
- **Files**: every class's files as a .zip, sorted into class and week folders, including PDFs linked
  inside pages and a Quiz results page to practice from.
- **⚙ Settings**: hide, rename and recolor classes; theme; GPA scale.

It only reads from the Canvas site you're on, using your own login, and saves settings only in your browser.
Not affiliated with Instructure; Canvas is a trademark of Instructure, Inc.

## Install

Open `dist/install.html` in your browser and drag the **📚 Syllabuddy** button onto your bookmarks bar.
Then open Canvas and click it.

## Develop

- `src/syllabuddy.js`: the program
- `npm install && node build.mjs`: rebuilds `dist/bookmarklet.txt` and `dist/install.html`
- `node test/mock-canvas.mjs`: a fake Canvas on port 8123 for testing; `test/run.mjs` and `test/smoke.mjs`
  are browser tests against it (Playwright)
