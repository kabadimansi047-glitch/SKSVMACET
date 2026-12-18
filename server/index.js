// SKSVMACET backend – zero dependencies (Node 18+).
// Run:  npm run server      (API on http://localhost:5000)
// Production: npm run build && npm start   (serves the built site + API together)
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = process.env.PORT || 5000;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || 'admin123'; // change this!
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const DIST = path.join(__dirname, '..', 'dist');
const seed = JSON.parse(fs.readFileSync(path.join(DATA_DIR, 'seed.json'), 'utf8'));

const DEFAULT_SLIDES = [
  { title: 'Welcome to', highlight: 'SKSVMACET', text: 'Your gateway to a successful engineering career, set on a green 60-acre campus near Hubballi-Dharwad.', image: '', button: 'Admissions – Apply Now' },
  { title: 'Free education for the', highlight: 'children of fallen soldiers', text: 'A mark of respect for those who serve the nation.', image: '', button: 'Why choose us' },
  { title: 'Rated', highlight: 'AAA', text: 'Recognised for quality, with NAAC B++ accreditation and growing industry and academic partnerships.', image: '', button: 'See our numbers' },
  { title: '160 students', highlight: 'placed', text: 'Placement opportunities with recruiters including Powercon, Xoriant, TCS, Infosys, Wipro and Cognizant.', image: '', button: 'Placements' }
];
const DEFAULT_EVENTS = [
  { id: 1, title: 'Founder Chairman Anniversary', category: 'Anniversary', date: '', description: '93rd birth anniversary of our Founder Chairman.', image: '' },
  { id: 2, title: 'Higher Technical Institution Award', category: 'Achievement', date: '', description: 'Selected for the Excellence in Higher Technical Institution awards.', image: '' },
  { id: 3, title: 'WCCG 2026 Conference', category: 'Conference', date: '', description: 'World Conference on Cognitive Computing and Generative AI.', image: '' },
  { id: 4, title: 'NAIN 2.0 MoA', category: 'Partnership', date: '', description: 'MoA with KITS Bangalore and IIIT Dharwad.', image: '' }
];

// ---------- tiny JSON "database" ----------
const DEFAULT_RECRUITERS = ['TCS', 'Infosys', 'Wipro', 'Sonata', 'NTT DATA', 'Cognizant', 'Mphasis', 'Xoriant', 'Powercon', 'Primus'];
const UPLOAD_DIR = path.join(__dirname, 'uploads');
function ensure(d) {
  d.slides ??= DEFAULT_SLIDES; d.events ??= DEFAULT_EVENTS; d.enquiries ??= [];
  d.departments ??= structuredClone(seed.departments);
  d.alumni ??= structuredClone(seed.alumni);
  d.gallery ??= structuredClone(seed.gallery);
  d.recruiters ??= [...DEFAULT_RECRUITERS];
  d.settings ??= { heroImage: '', logo: '' };
  d.departments.forEach(dep => dep.faculty.forEach((f, i) => { f.id ??= `${dep.slug}-${i + 1}`; }));
  d.alumni.forEach((a, i) => { a.id ??= `al-${i + 1}`; });
  d.gallery.forEach((g, i) => { g.id ??= `ga-${i + 1}`; g.category ??= 'Departments'; });
  return d;
}
function loadDb() {
  try { return ensure(JSON.parse(fs.readFileSync(DB_FILE, 'utf8'))); }
  catch { return ensure({}); }
}
let db = loadDb();
const newId = (p) => p + Date.now().toString(36) + crypto.randomBytes(2).toString('hex');
function saveDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db, null, 1));
  fs.renameSync(tmp, DB_FILE);
}
if (!fs.existsSync(DB_FILE)) saveDb();
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

// ---------- auth (in-memory tokens) ----------
const tokens = new Map(); // token -> expiry
const newToken = () => { const t = crypto.randomBytes(24).toString('hex'); tokens.set(t, Date.now() + 8 * 3600e3); return t; };
const isAuthed = (req) => {
  const t = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const exp = tokens.get(t);
  if (!exp) return false;
  if (exp < Date.now()) { tokens.delete(t); return false; }
  return true;
};

// ---------- Ask AI ----------
const INFO = {
  name: 'Smt. Kamala and Sri Venkappa M. Agadi College of Engineering and Technology (SKSVMACET)',
  address: 'SH 6, Savanur Road, Gulaganjikoppa, Lakshmeshwar, Gadag district, Karnataka 582116',
  phone: '+91 9448120344 / 9141014393', email: 'info@agadiengcollege.com', principalEmail: 'principal@agadiengcollege.com',
  cet: 'E-134', comedk: 'E-128', naac: 'B++', website: 'https://agadiengcollege.com',
  youtube: 'https://www.youtube.com/@sksvmacetlakshmeshwar616',
  admissionForm: 'https://forms.gle/WnKTegisiq4B4KU46'
};
function knowledgeText() {
  const lines = [
    `College: ${INFO.name}. Established 2003, VTU affiliated, AICTE approved, 60-acre campus at Lakshmeshwar near Hubballi-Dharwad. NAAC ${INFO.naac}. CET code ${INFO.cet}, COMEDK code ${INFO.comedk}.`,
    `Address: ${INFO.address}. Phone: ${INFO.phone}. Email: ${INFO.email}. Website: ${INFO.website}. YouTube: ${INFO.youtube}. Admission form: ${INFO.admissionForm}.`,
    'Why us: no capitation fee since inception; free engineering education for children of fallen soldiers; 50% CET fee concession for meritorious students (KCET rank < 30,000 or 95% & above in II PUC); management scholarships; hostels for boys and girls, gym, ATM, indoor/outdoor sports; campus-wide Wi-Fi; MoUs with industries.',
    'Recruiters: TCS, Infosys, Wipro, Sonata, NTT DATA, Cognizant, Mphasis, Xoriant, Powercon, Primus.'
  ];
  for (const d of db.departments) {
    lines.push(`Department: ${d.name}. Faculty: ` + d.faculty.map(f => `${f.name} (${f.role}${f.email ? ', ' + f.email : ''}${f.phone ? ', ' + f.phone : ''})`).join('; ') + '.');
  }
  lines.push('Alumni association office bearers: ' + seed.officeBearers.map(o => `${o.name} – ${o.position}`).join('; ') + '.');
  lines.push('Latest news: ' + db.events.map(e => e.title).join(' | '));
  return lines.join('\n');
}

function ruleBasedAnswer(q) {
  const s = q.toLowerCase();
  const has = (...w) => w.some(x => s.includes(x));
  // department / faculty lookups
  const deptWords = { civil: 'civil', cse: 'cse', 'computer science': 'cse', 'ai': 'aiml', 'machine learning': 'aiml', eee: 'eee', electrical: 'eee', ece: 'ece', communication: 'ece', ise: 'ise', 'information science': 'ise', mech: 'mech', first: 'fye', fye: 'fye' };
  for (const d of db.departments) {
    for (const f of d.faculty) {
      const parts = f.name.toLowerCase().replace(/^(dr|mr|mrs|ms)\.?\s+/, '').split(/\s+/).filter(p => p.length > 3);
      if (parts.length && parts.every(p => s.includes(p)) || (parts.length > 1 && s.includes(parts.slice(0, 2).join(' ')))) {
        return `${f.name} – ${f.role}, ${d.name}.${f.email ? ' Email: ' + f.email + '.' : ''}${f.phone ? ' Phone: ' + f.phone + '.' : ''}`;
      }
    }
  }
  if (has('hod', 'head of', 'faculty', 'staff', 'professor', 'teacher')) {
    for (const [w, slug] of Object.entries(deptWords)) {
      if (s.includes(w)) {
        const d = db.departments.find(x => x.slug === slug);
        if (d) {
          const hod = d.faculty.find(f => /hod/i.test(f.role)) || d.faculty[0];
          return `${d.name} has ${d.faculty.length} faculty listed. HOD / lead: ${hod.name} (${hod.email}). Open the Faculty section and choose "${d.name}" to see everyone.`;
        }
      }
    }
    return 'Choose a department in the Faculty section of the website to see its faculty. Which department are you interested in?';
  }
  if (has('apply', 'admission', 'admit', 'join', 'seat')) return `Admissions are open. Apply here: ${INFO.admissionForm}. Admission cell: ${INFO.phone}, ${INFO.email}. CET code ${INFO.cet}, COMEDK code ${INFO.comedk}.`;
  if (has('where', 'location', 'address', 'map', 'reach', 'route')) return `We are at ${INFO.address}. See the map in the Our Location section of the website.`;
  if (has('phone', 'call', 'contact', 'email', 'mail', 'number')) return `Call ${INFO.phone} or write to ${INFO.email}. Principal: ${INFO.principalEmail}.`;
  if (has('youtube', 'video', 'channel')) return `Our YouTube channel: ${INFO.youtube}`;
  if (has('fee', 'scholar', 'concession', 'capitation')) return 'No capitation fee since inception; 50% CET fee concession for meritorious students (KCET rank < 30,000 or 95%+ in II PUC); management scholarships; free education for children of fallen soldiers. For exact fees please call the admission cell: ' + INFO.phone + '.';
  if (has('course', 'branch', 'department', 'program')) return 'UG courses: ' + db.departments.map(d => d.name).join(', ') + '.';
  if (has('placement', 'recruit', 'company', 'job')) return 'Recruiters include TCS, Infosys, Wipro, Sonata, NTT DATA, Cognizant, Mphasis, Xoriant, Powercon and Primus. Recent news: 164 students placed in AY 2025-26.';
  if (has('hostel', 'library', 'campus', 'facilit', 'wifi', 'sport')) return 'Facilities: 60-acre green campus, hostels for boys and girls, library, campus-wide Wi-Fi, gym, ATM, indoor and outdoor sports, and an incubation centre.';
  if (has('alumni')) return 'Alumni association office bearers: ' + seed.officeBearers.map(o => `${o.name} (${o.position})`).join(', ') + '. Alumni registration: https://forms.gle/Wxh6GaTg15ofQkUP9';
  if (has('hi', 'hello', 'hey')) return 'Hello! I can help with admissions, departments, faculty, placements, hostel and location. What would you like to know?';
  return `I can help with admissions, courses, faculty, placements, facilities and location. For anything else please contact ${INFO.phone} or ${INFO.email}.`;
}

async function askAI(question, history = []) {
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return { answer: ruleBasedAnswer(question), source: 'built-in' };
  try {
    const msgs = [...history.slice(-8).filter(m => m && ['user', 'assistant'].includes(m.role) && typeof m.content === 'string'), { role: 'user', content: question }];
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-4-6',
        max_tokens: 500,
        system: 'You are the helpful assistant on the SKSVMACET engineering college website. Answer briefly and politely using ONLY the facts below. If something is not in the facts, say you are not sure and suggest contacting the admission cell. Never invent fees, dates or names.\n\n' + knowledgeText(),
        messages: msgs
      })
    });
    if (!r.ok) throw new Error('AI HTTP ' + r.status);
    const j = await r.json();
    const text = (j.content || []).filter(b => b.type === 'text').map(b => b.text).join('\n').trim();
    return { answer: text || ruleBasedAnswer(question), source: 'ai' };
  } catch (e) {
    console.error('Ask AI fallback:', e.message);
    return { answer: ruleBasedAnswer(question), source: 'built-in' };
  }
}

// ---------- http helpers ----------
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2' };
const send = (res, code, body, headers = {}) => {
  const isObj = typeof body === 'object' && !Buffer.isBuffer(body);
  res.writeHead(code, { 'content-type': isObj ? 'application/json' : 'text/plain', 'access-control-allow-origin': '*', 'access-control-allow-headers': 'content-type, authorization', 'access-control-allow-methods': 'GET,POST,PUT,DELETE,OPTIONS', ...headers });
  res.end(isObj ? JSON.stringify(body) : body);
};
const readBody = (req, limit = 15 * 1024 * 1024) => new Promise((resolve, reject) => {
  let size = 0; const chunks = [];
  req.on('data', c => { size += c.length; if (size > limit) { reject(new Error('Payload too large')); req.destroy(); } else chunks.push(c); });
  req.on('end', () => { try { resolve(chunks.length ? JSON.parse(Buffer.concat(chunks).toString('utf8')) : {}); } catch { reject(new Error('Invalid JSON')); } });
  req.on('error', reject);
});
const clean = (v, n = 4000) => String(v ?? '').slice(0, n);
const cleanImage = (v) => { const s = String(v ?? ''); return s === '' || /^https?:\/\//.test(s) || /^\/uploads\/[\w.-]+$/.test(s) || /^data:image\//.test(s) ? s : ''; };

async function handleApi(req, res, url) {
  const { pathname } = url; const m = req.method;
  if (m === 'OPTIONS') return send(res, 204, '');
  if (pathname === '/api/health') return send(res, 200, { ok: true });
  if (pathname === '/api/site' && m === 'GET') return send(res, 200, { slides: db.slides, events: db.events, departments: db.departments, alumni: db.alumni, officeBearers: seed.officeBearers, gallery: db.gallery, recruiters: db.recruiters, settings: db.settings, info: INFO });
  if (pathname === '/api/login' && m === 'POST') {
    const b = await readBody(req);
    const a = Buffer.from(String(b.password || '')), z = Buffer.from(ADMIN_PASSWORD);
    const ok = a.length === z.length && crypto.timingSafeEqual(a, z);
    return ok ? send(res, 200, { token: newToken() }) : send(res, 401, { error: 'Wrong password' });
  }
  if (pathname === '/api/ask' && m === 'POST') {
    const b = await readBody(req, 100 * 1024);
    const q = clean(b.question, 500).trim();
    if (!q) return send(res, 400, { error: 'Please type a question.' });
    return send(res, 200, await askAI(q, Array.isArray(b.history) ? b.history : []));
  }
  if (pathname === '/api/enquiry' && m === 'POST') {
    const b = await readBody(req, 50 * 1024);
    if (!clean(b.name).trim() || !clean(b.phone).trim()) return send(res, 400, { error: 'Name and phone are required.' });
    db.enquiries.unshift({ id: Date.now(), name: clean(b.name, 120), phone: clean(b.phone, 30), message: clean(b.message, 1000), at: new Date().toISOString() });
    db.enquiries = db.enquiries.slice(0, 500); saveDb();
    return send(res, 201, { ok: true });
  }
  // ---- admin-only below ----
  if (!isAuthed(req)) return send(res, 401, { error: 'Admin login required' });
  if (pathname === '/api/enquiries' && m === 'GET') return send(res, 200, db.enquiries);
  if (pathname === '/api/slides' && m === 'PUT') {
    const b = await readBody(req);
    if (!Array.isArray(b) || !b.length || b.length > 12) return send(res, 400, { error: 'Invalid slides' });
    db.slides = b.map(s => ({ title: clean(s.title, 200), highlight: clean(s.highlight, 200), text: clean(s.text, 600), image: cleanImage(s.image), button: clean(s.button, 80) }));
    saveDb(); return send(res, 200, db.slides);
  }
  if (pathname === '/api/events' && m === 'POST') {
    const b = await readBody(req);
    if (!clean(b.title).trim()) return send(res, 400, { error: 'Title required' });
    const ev = { id: Date.now(), title: clean(b.title, 200), category: clean(b.category, 40) || 'Event', date: clean(b.date, 20), description: clean(b.description, 1000), image: cleanImage(b.image) };
    db.events.unshift(ev); saveDb(); return send(res, 201, ev);
  }
  const del = pathname.match(/^\/api\/events\/(\d+)$/);
  if (del && m === 'DELETE') { db.events = db.events.filter(e => String(e.id) !== del[1]); saveDb(); return send(res, 200, { ok: true }); }
  if (pathname === '/api/upload' && m === 'POST') {
    const b = await readBody(req, 12 * 1024 * 1024);
    const mt = /^data:image\/(png|jpeg|jpg|webp|gif);base64,([A-Za-z0-9+/=]+)$/.exec(String(b.dataUrl || ''));
    if (!mt) return send(res, 400, { error: 'Please upload a PNG, JPG, WEBP or GIF image.' });
    const buf = Buffer.from(mt[2], 'base64');
    if (buf.length > 8 * 1024 * 1024) return send(res, 413, { error: 'Image is too large (max 8 MB).' });
    const file = crypto.randomBytes(10).toString('hex') + '.' + (mt[1] === 'jpeg' ? 'jpg' : mt[1]);
    fs.writeFileSync(path.join(UPLOAD_DIR, file), buf);
    return send(res, 201, { url: '/uploads/' + file });
  }
  // ---- faculty ----
  if (pathname === '/api/faculty' && m === 'POST') {
    const b = await readBody(req); const dep = db.departments.find(d => d.slug === b.dept);
    if (!dep || !clean(b.name).trim()) return send(res, 400, { error: 'Department and name are required' });
    const f = { id: newId('f'), name: clean(b.name, 120), role: clean(b.role, 120) || 'Assistant Professor', email: clean(b.email, 120), phone: clean(b.phone, 30), photo: cleanImage(b.photo) };
    dep.faculty.push(f); saveDb(); return send(res, 201, f);
  }
  const fm = pathname.match(/^\/api\/faculty\/([\w-]+)$/);
  if (fm) {
    for (const dep of db.departments) {
      const i = dep.faculty.findIndex(f => f.id === fm[1]);
      if (i < 0) continue;
      if (m === 'DELETE') { dep.faculty.splice(i, 1); saveDb(); return send(res, 200, { ok: true }); }
      if (m === 'PUT') {
        const b = await readBody(req); const f = dep.faculty[i];
        Object.assign(f, { name: clean(b.name, 120) || f.name, role: clean(b.role, 120), email: clean(b.email, 120), phone: clean(b.phone, 30), photo: cleanImage(b.photo) });
        saveDb(); return send(res, 200, f);
      }
    }
    return send(res, 404, { error: 'Faculty member not found' });
  }
  // ---- alumni ----
  if (pathname === '/api/alumni' && m === 'POST') {
    const b = await readBody(req);
    if (!clean(b.name).trim()) return send(res, 400, { error: 'Name required' });
    const a = { id: newId('a'), name: clean(b.name, 120), role: clean(b.role, 200), quote: clean(b.quote, 600), photo: cleanImage(b.photo) };
    db.alumni.push(a); saveDb(); return send(res, 201, a);
  }
  const am = pathname.match(/^\/api\/alumni\/([\w-]+)$/);
  if (am) {
    const i = db.alumni.findIndex(a => a.id === am[1]);
    if (i < 0) return send(res, 404, { error: 'Not found' });
    if (m === 'DELETE') { db.alumni.splice(i, 1); saveDb(); return send(res, 200, { ok: true }); }
    if (m === 'PUT') { const b = await readBody(req); Object.assign(db.alumni[i], { name: clean(b.name, 120) || db.alumni[i].name, role: clean(b.role, 200), quote: clean(b.quote, 600), photo: cleanImage(b.photo) }); saveDb(); return send(res, 200, db.alumni[i]); }
  }
  // ---- gallery photos ----
  if (pathname === '/api/gallery' && m === 'POST') {
    const b = await readBody(req); const img = cleanImage(b.image);
    if (!img) return send(res, 400, { error: 'Please choose a photo' });
    const g = { id: newId('g'), title: clean(b.title, 150) || 'Photo', image: img, category: ['Campus', 'Departments', 'Events'].includes(b.category) ? b.category : 'Campus' };
    db.gallery.unshift(g); saveDb(); return send(res, 201, g);
  }
  const gm = pathname.match(/^\/api\/gallery\/([\w-]+)$/);
  if (gm && m === 'DELETE') { db.gallery = db.gallery.filter(g => g.id !== gm[1]); saveDb(); return send(res, 200, { ok: true }); }
  // ---- recruiters & site photos ----
  if (pathname === '/api/recruiters' && m === 'PUT') {
    const b = await readBody(req, 100 * 1024);
    if (!Array.isArray(b)) return send(res, 400, { error: 'Invalid list' });
    db.recruiters = b.map(x => clean(x, 60).trim()).filter(Boolean).slice(0, 60); saveDb(); return send(res, 200, db.recruiters);
  }
  if (pathname === '/api/settings' && m === 'PUT') {
    const b = await readBody(req, 100 * 1024);
    db.settings = { heroImage: cleanImage(b.heroImage), logo: cleanImage(b.logo) }; saveDb(); return send(res, 200, db.settings);
  }
  if (pathname === '/api/reset' && m === 'POST') { db.slides = structuredClone(DEFAULT_SLIDES); db.events = structuredClone(DEFAULT_EVENTS); saveDb(); return send(res, 200, { slides: db.slides, events: db.events }); }
  return send(res, 404, { error: 'Not found' });
}

function serveUpload(req, res, url) {
  const name = path.basename(decodeURIComponent(url.pathname));
  const file = path.join(UPLOAD_DIR, name);
  if (!/^[\w.-]+$/.test(name) || !fs.existsSync(file)) return send(res, 404, 'Not found');
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream', 'cache-control': 'public, max-age=604800' });
  fs.createReadStream(file).pipe(res);
}

function serveStatic(req, res, url) {
  if (!fs.existsSync(DIST)) return send(res, 200, 'API is running. Build the site with "npm run build", or use "npm run dev" for development.');
  let p = path.normalize(decodeURIComponent(url.pathname)).replace(/^(\.\.[/\\])+/, '');
  let file = path.join(DIST, p);
  if (!file.startsWith(DIST)) return send(res, 403, 'Forbidden');
  if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
  const type = MIME[path.extname(file)] || 'application/octet-stream';
  res.writeHead(200, { 'content-type': type, 'cache-control': file.endsWith('index.html') ? 'no-cache' : 'public, max-age=86400' });
  fs.createReadStream(file).pipe(res);
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) await handleApi(req, res, url);
    else if (url.pathname.startsWith('/uploads/')) serveUpload(req, res, url);
    else serveStatic(req, res, url);
  } catch (e) {
    send(res, e.message === 'Payload too large' ? 413 : 400, { error: e.message });
  }
}).listen(PORT, () => {
  console.log(`SKSVMACET server running on http://localhost:${PORT}`);
  console.log(process.env.ANTHROPIC_API_KEY ? 'Ask AI: using Claude (ANTHROPIC_API_KEY found)' : 'Ask AI: built-in answers (set ANTHROPIC_API_KEY for full AI)');
  if (ADMIN_PASSWORD === 'admin123') console.log('WARNING: default admin password in use – set ADMIN_PASSWORD.');
});
