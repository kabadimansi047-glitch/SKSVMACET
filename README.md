# SKSVMACET Website (React + Node backend)

## Run it (development)
1. Install Node.js 18 or newer.
2. In this folder run: `npm install`
3. Terminal 1 – backend:  `npm run server`   (http://localhost:5000)
4. Terminal 2 – website:  `npm run dev`      (http://localhost:5173)

## Run it (one command, for hosting)
`npm run build` then `npm start` – the backend serves the website and the API together on port 5000.

## Pages
The menu opens separate pages (About Us, Departments, Faculty, Events, Gallery, Placements, Facilities, Contact). Addresses look like `yoursite/#about`. "Admission" opens the Google Form.

## Admin panel
- Open the site, scroll to the footer and choose **Admin / Edit website**, then log in.
- Default password: `admin123`. **Change it before going live:**
  - Windows (Command Prompt): `set ADMIN_PASSWORD=YourPassword` then `npm run server`
  - Mac/Linux: `ADMIN_PASSWORD=YourPassword npm run server`
- The admin can manage: banner slides, events, faculty (by department), alumni, gallery photos, recruiters, and the college photo and logo.
- Text and data are saved in `server/data/db.json`. Uploaded photos are saved in `server/uploads/`. Keep both folders when you host or back up the site.

## Ask AI
Works out of the box with built-in answers about admissions, faculty, courses, placements and location.
For full AI answers set `ANTHROPIC_API_KEY` (and optionally `ANTHROPIC_MODEL`) before starting the server.

## What is where
- `src/main.jsx` – the website; `src/style.css` – styles; `src/assets/` – college photo and logo
- `server/index.js` – backend (no extra packages needed); `server/data/seed.json` – departments, faculty, alumni and gallery data
- Faculty and alumni photos load from agadiengcollege.com; if one cannot load, initials are shown instead.
- Admissions buttons open: https://forms.gle/WnKTegisiq4B4KU46
