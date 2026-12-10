# CampusFind — Campus Lost & Found

A beginner-friendly first-year engineering IDT project made with plain HTML, CSS and JavaScript.

## Run it on your computer
1. Extract the ZIP file.
2. Open the `campus-lost-found` folder.
3. Double-click `index.html` (or right-click and open it with Chrome).

No installation or server is required.

## Files
- `index.html` — page structure and forms
- `style.css` — design and responsive layout
- `script.js` — search, filters, report form and browser storage

## What works
- Browse sample lost/found reports.
- Search by item name, location, description or category.
- Filter by Lost / Found and category.
- Submit new lost or found reports.
- Reports persist in the same browser using `localStorage`.
- Responsive layout for mobile and desktop.

## Important project limitation
This is a front-end demonstration. Browser `localStorage` is local to one browser profile and device. A report submitted on one student's laptop will NOT automatically appear on another student's phone. For a real campus-wide service, connect the form and item list to a shared backend/database such as Firebase or Supabase, and add authentication / moderation.

## Host free with GitHub Pages
1. Create or sign in to a GitHub account.
2. Click **New repository** and name it `campus-lost-found`.
3. Upload `index.html`, `style.css`, and `script.js` from this folder to the repository's top level (root).
4. Open the repository's **Settings → Pages**.
5. Under **Build and deployment**, choose **Deploy from a branch**.
6. Select branch `main` and folder `/ (root)`, then click **Save**.
7. Wait for publishing to finish. GitHub will show your website URL in the Pages section.

Keep `index.html` at the top level of the repository. The website will be public once published, so do not put private student data or passwords in the repository.

Official guide: https://docs.github.com/en/pages/quickstart
