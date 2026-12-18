import React, { useState } from 'react';
import { ImagePlus, CalendarDays, Plus, Trash2, Upload, X } from 'lucide-react';
import { api, getToken, setToken, uploadImage } from './api.js';

const TABS = [['banners', 'Banners'], ['events', 'Events'], ['faculty', 'Faculty'], ['alumni', 'Alumni'], ['gallery', 'Gallery photos'], ['recruiters', 'Recruiters'], ['site', 'Site photos']];

function Thumb({ src, label }) {
  return src ? <img src={src} alt="" /> : <span className="thumb-empty">{(label || '?').slice(0, 2).toUpperCase()}</span>;
}

// A photo picker: shows the current photo, uploads a new one to the server.
function PhotoField({ label = 'Photo', value, onChange, say }) {
  const [busy, setBusy] = useState(false);
  const pick = async (e) => {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    setBusy(true);
    try { onChange(await uploadImage(f)); } catch (err) { say(err.message); }
    setBusy(false);
  };
  return (
    <div className="photo-field">
      <div className="manage-thumb big"><Thumb src={value} label={label} /></div>
      <div>
        <label className="upload-btn"><Upload size={16} /> {busy ? 'Uploading…' : value ? 'Change ' + label.toLowerCase() : 'Choose ' + label.toLowerCase()}
          <input type="file" accept="image/*" hidden onChange={pick} /></label>
        {value && <button type="button" className="text-btn" onClick={() => onChange('')}>Remove</button>}
      </div>
    </div>
  );
}

export default function Admin({ data, reload, onExit, defaults }) {
  const [authed, setAuthed] = useState(!!getToken());
  const [pw, setPw] = useState('');
  const [tab, setTab] = useState('banners');
  const [note, setNote] = useState('');
  const say = (m) => { setNote(m); clearTimeout(say.t); say.t = setTimeout(() => setNote(''), 4500); };
  const run = async (fn, ok) => {
    try { await fn(); await reload(); if (ok) say(ok); }
    catch (err) {
      if (/login/i.test(err.message)) { setToken(''); setAuthed(false); }
      say(err.message === 'Failed to fetch' ? 'Backend not reachable. Start it with: npm run server' : err.message);
    }
  };
  const login = async (e) => {
    e.preventDefault();
    try { const r = await api('/api/login', { method: 'POST', body: { password: pw } }); setToken(r.token); setAuthed(true); setPw(''); setNote(''); }
    catch (err) { say(err.message === 'Failed to fetch' ? 'Backend not reachable. Start it with: npm run server' : err.message); }
  };

  // ---------- banners ----------
  const [slides, setSlides] = useState(null);
  const sl = slides || data.slides;
  const setSlide = (i, p) => setSlides(sl.map((s, j) => (j === i ? { ...s, ...p } : s)));

  // ---------- events ----------
  const blankEv = { title: '', category: 'Event', date: '', description: '', image: '' };
  const [ev, setEv] = useState(blankEv);

  // ---------- faculty ----------
  const [dept, setDept] = useState(data.departments[0]?.slug);
  const blankF = { name: '', role: '', email: '', phone: '', photo: '' };
  const [f, setF] = useState(blankF); const [fid, setFid] = useState(null);
  const curDept = data.departments.find((d) => d.slug === dept) || data.departments[0];

  // ---------- alumni ----------
  const blankA = { name: '', role: '', quote: '', photo: '' };
  const [al, setAl] = useState(blankA); const [aid, setAid] = useState(null);

  // ---------- gallery ----------
  const [gp, setGp] = useState({ title: '', category: 'Campus', image: '' });

  // ---------- recruiters / site ----------
  const [rec, setRec] = useState(null);
  const [site, setSite] = useState(null);
  const st = site || data.settings;

  return (
    <section className="admin-section" id="admin-panel"><div className="wrap">
      <div className="admin-title"><div><div className="eyebrow">WEBSITE CONTENT MANAGER</div><h2>Admin panel</h2>
        <p>Everything here is saved on the server and appears for every visitor.</p></div>
        <button className="icon-btn" onClick={onExit} aria-label="Close admin"><X /></button></div>
      {note && <div className="notice">{note}</div>}
      {!authed ? (
        <form className="admin-card login-box" onSubmit={login}><h3>Admin login</h3>
          <p className="muted">Enter the admin password to manage the website.</p>
          <input type="password" required placeholder="Admin password" value={pw} onChange={(e) => setPw(e.target.value)} />
          <button className="btn" type="submit">Log in</button></form>
      ) : (<>
        <div className="admin-tabs">{TABS.map(([k, l]) => <button key={k} className={tab === k ? 'dept-tab selected' : 'dept-tab'} onClick={() => setTab(k)}>{l}</button>)}
          <button className="text-btn" onClick={() => { setToken(''); setAuthed(false); }}>Log out</button></div>

        {tab === 'banners' && <div className="admin-card"><h3><ImagePlus /> Homepage banner slides</h3>
          <p className="muted">Edit the text and photo of each slide. The college photo is used when a slide has no photo.</p>
          <div className="admin-slides">{sl.map((s, i) => <div className="slide-editor" key={i}>
            <PhotoField label="Banner photo" value={s.image} onChange={(u) => setSlide(i, { image: u })} say={say} />
            <div className="form-grid">
              <label>Heading<input value={s.title} onChange={(e) => setSlide(i, { title: e.target.value })} /></label>
              <label>Highlighted words<input value={s.highlight} onChange={(e) => setSlide(i, { highlight: e.target.value })} /></label>
              <label className="wide">Text<textarea rows="2" value={s.text} onChange={(e) => setSlide(i, { text: e.target.value })} /></label>
              <label>Button text<input value={s.button} onChange={(e) => setSlide(i, { button: e.target.value })} /></label></div>
            {sl.length > 1 && <button className="text-btn danger" onClick={() => setSlides(sl.filter((_, j) => j !== i))}>Remove this slide</button>}</div>)}</div>
          <div className="row-actions">
            {sl.length < 12 && <button className="text-btn" onClick={() => setSlides([...sl, { title: 'New slide', highlight: '', text: '', image: '', button: 'Apply Now' }])}><Plus size={14} /> Add slide</button>}
            <button className="btn" onClick={() => run(() => api('/api/slides', { method: 'PUT', auth: true, body: sl }).then(() => setSlides(null)), 'Banner slides saved.')}>Save banner slides</button>
            <button className="text-btn danger" onClick={() => { if (confirm('Restore the original banners and events?')) run(() => api('/api/reset', { method: 'POST', auth: true }).then(() => setSlides(null)), 'Original banners and events restored.'); }}>Restore original banners &amp; events</button></div></div>}

        {tab === 'events' && <><div className="admin-card"><h3><CalendarDays /> Add event / achievement</h3>
          <form className="form-grid" onSubmit={(e) => { e.preventDefault(); run(() => api('/api/events', { method: 'POST', auth: true, body: ev }).then(() => setEv(blankEv)), 'Event added.'); }}>
            <label>Title *<input required value={ev.title} onChange={(e) => setEv({ ...ev, title: e.target.value })} /></label>
            <label>Category<select value={ev.category} onChange={(e) => setEv({ ...ev, category: e.target.value })}>{['Event', 'Achievement', 'Anniversary', 'Conference', 'Partnership', 'Placement', 'Sports', 'Cultural'].map((c) => <option key={c}>{c}</option>)}</select></label>
            <label>Date<input type="date" value={ev.date} onChange={(e) => setEv({ ...ev, date: e.target.value })} /></label>
            <label className="wide">Description<textarea rows="2" value={ev.description} onChange={(e) => setEv({ ...ev, description: e.target.value })} /></label>
            <div className="wide"><PhotoField label="Event photo" value={ev.image} onChange={(u) => setEv({ ...ev, image: u })} say={say} /></div>
            <button className="btn" type="submit"><Plus size={16} /> Add event</button></form></div>
          <div className="admin-card"><h3>Published events ({data.events.length})</h3>
            {data.events.map((e) => <div className="manage-row" key={e.id}><div className="manage-thumb"><Thumb src={e.image} label={e.title} /></div><div><b>{e.title}</b><small>{e.category}{e.date ? ' · ' + e.date : ''}</small></div>
              <button className="icon-btn" aria-label="Delete" onClick={() => run(() => api('/api/events/' + e.id, { method: 'DELETE', auth: true }), 'Event deleted.')}><Trash2 size={16} /></button></div>)}</div></>}

        {tab === 'faculty' && <><div className="admin-card"><h3>{fid ? 'Edit faculty member' : 'Add faculty member'}</h3>
          <div className="dept-tabs">{data.departments.map((d) => <button key={d.slug} className={d.slug === dept ? 'dept-tab selected' : 'dept-tab'} onClick={() => { setDept(d.slug); setF(blankF); setFid(null); }}>{d.name}</button>)}</div>
          <form className="form-grid" onSubmit={(e) => { e.preventDefault(); run(() => (fid ? api('/api/faculty/' + fid, { method: 'PUT', auth: true, body: f }) : api('/api/faculty', { method: 'POST', auth: true, body: { ...f, dept } })).then(() => { setF(blankF); setFid(null); }), fid ? 'Faculty details saved.' : 'Faculty member added.'); }}>
            <label>Name *<input required value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Dr. Full Name" /></label>
            <label>Designation<input value={f.role} onChange={(e) => setF({ ...f, role: e.target.value })} placeholder="Assistant Professor" /></label>
            <label>Email<input type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></label>
            <label>Phone<input value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></label>
            <div className="wide"><PhotoField label="Photo" value={f.photo} onChange={(u) => setF({ ...f, photo: u })} say={say} /></div>
            <div className="row-actions"><button className="btn" type="submit">{fid ? 'Save changes' : <><Plus size={16} /> Add to {curDept?.name}</>}</button>
              {fid && <button type="button" className="text-btn" onClick={() => { setF(blankF); setFid(null); }}>Cancel edit</button>}</div></form></div>
          <div className="admin-card"><h3>{curDept?.name} ({curDept?.faculty.length})</h3>
            {curDept?.faculty.map((m) => <div className="manage-row" key={m.id}><div className="manage-thumb"><Thumb src={m.photo} label={m.name} /></div><div><b>{m.name}</b><small>{m.role}</small></div>
              <button className="text-btn" onClick={() => { setF({ name: m.name, role: m.role || '', email: m.email || '', phone: m.phone || '', photo: m.photo || '' }); setFid(m.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
              <button className="icon-btn" aria-label="Delete" onClick={() => { if (confirm('Delete ' + m.name + '?')) run(() => api('/api/faculty/' + m.id, { method: 'DELETE', auth: true }), 'Faculty member deleted.'); }}><Trash2 size={16} /></button></div>)}</div></>}

        {tab === 'alumni' && <><div className="admin-card"><h3>{aid ? 'Edit alumnus' : 'Add alumnus'}</h3>
          <form className="form-grid" onSubmit={(e) => { e.preventDefault(); run(() => (aid ? api('/api/alumni/' + aid, { method: 'PUT', auth: true, body: al }) : api('/api/alumni', { method: 'POST', auth: true, body: al })).then(() => { setAl(blankA); setAid(null); }), aid ? 'Alumni details saved.' : 'Alumnus added.'); }}>
            <label>Name *<input required value={al.name} onChange={(e) => setAl({ ...al, name: e.target.value })} /></label>
            <label>Job / role<input value={al.role} onChange={(e) => setAl({ ...al, role: e.target.value })} placeholder="Software Engineer, Company" /></label>
            <label className="wide">Quote<textarea rows="2" value={al.quote} onChange={(e) => setAl({ ...al, quote: e.target.value })} /></label>
            <div className="wide"><PhotoField label="Photo" value={al.photo} onChange={(u) => setAl({ ...al, photo: u })} say={say} /></div>
            <div className="row-actions"><button className="btn" type="submit">{aid ? 'Save changes' : <><Plus size={16} /> Add alumnus</>}</button>
              {aid && <button type="button" className="text-btn" onClick={() => { setAl(blankA); setAid(null); }}>Cancel edit</button>}</div></form></div>
          <div className="admin-card"><h3>Alumni ({data.alumni.length})</h3>
            {data.alumni.map((a) => <div className="manage-row" key={a.id}><div className="manage-thumb"><Thumb src={a.photo} label={a.name} /></div><div><b>{a.name}</b><small>{a.role}</small></div>
              <button className="text-btn" onClick={() => { setAl({ name: a.name, role: a.role || '', quote: a.quote || '', photo: a.photo || '' }); setAid(a.id); window.scrollTo({ top: 0, behavior: 'smooth' }); }}>Edit</button>
              <button className="icon-btn" aria-label="Delete" onClick={() => { if (confirm('Delete ' + a.name + '?')) run(() => api('/api/alumni/' + a.id, { method: 'DELETE', auth: true }), 'Alumnus deleted.'); }}><Trash2 size={16} /></button></div>)}</div></>}

        {tab === 'gallery' && <><div className="admin-card"><h3>Add a gallery photo</h3>
          <form className="form-grid" onSubmit={(e) => { e.preventDefault(); run(() => api('/api/gallery', { method: 'POST', auth: true, body: gp }).then(() => setGp({ title: '', category: 'Campus', image: '' })), 'Photo added to the gallery.'); }}>
            <label>Caption<input value={gp.title} onChange={(e) => setGp({ ...gp, title: e.target.value })} /></label>
            <label>Group<select value={gp.category} onChange={(e) => setGp({ ...gp, category: e.target.value })}>{['Campus', 'Departments', 'Events'].map((c) => <option key={c}>{c}</option>)}</select></label>
            <div className="wide"><PhotoField label="Photo" value={gp.image} onChange={(u) => setGp({ ...gp, image: u })} say={say} /></div>
            <button className="btn" type="submit" disabled={!gp.image}><Plus size={16} /> Add photo</button></form></div>
          <div className="admin-card"><h3>Gallery photos ({data.gallery.length})</h3>
            {data.gallery.map((g) => <div className="manage-row" key={g.id}><div className="manage-thumb"><Thumb src={g.image} label={g.title} /></div><div><b>{g.title}</b><small>{g.category}</small></div>
              <button className="icon-btn" aria-label="Delete" onClick={() => run(() => api('/api/gallery/' + g.id, { method: 'DELETE', auth: true }), 'Photo deleted.')}><Trash2 size={16} /></button></div>)}
            <p className="muted">Faculty, alumni and event photos also appear in the gallery automatically.</p></div></>}

        {tab === 'recruiters' && <div className="admin-card"><h3>Recruiters (scrolling strip)</h3>
          <p className="muted">One company name per line.</p>
          <textarea rows="10" value={rec ?? data.recruiters.join('\n')} onChange={(e) => setRec(e.target.value)} />
          <div className="row-actions"><button className="btn" onClick={() => run(() => api('/api/recruiters', { method: 'PUT', auth: true, body: (rec ?? data.recruiters.join('\n')).split('\n') }).then(() => setRec(null)), 'Recruiters saved.')}>Save recruiters</button></div></div>}

        {tab === 'site' && <div className="admin-card"><h3>Site photos</h3>
          <p className="muted">The college photo is used for the homepage background, the opening notification and the ticker. The logo is shown in the header and footer.</p>
          <div className="form-grid">
            <div><b>College photo</b><PhotoField label="College photo" value={st.heroImage || defaults.heroImage} onChange={(u) => setSite({ ...st, heroImage: u })} say={say} /></div>
            <div><b>Logo</b><PhotoField label="Logo" value={st.logo || defaults.logo} onChange={(u) => setSite({ ...st, logo: u })} say={say} /></div></div>
          <div className="row-actions"><button className="btn" onClick={() => run(() => api('/api/settings', { method: 'PUT', auth: true, body: st }).then(() => setSite(null)), 'Site photos saved.')}>Save site photos</button>
            <button className="text-btn" onClick={() => run(() => api('/api/settings', { method: 'PUT', auth: true, body: { heroImage: '', logo: '' } }).then(() => setSite(null)), 'Original photos restored.')}>Use original photos</button></div></div>}
      </>)}
      <p className="admin-note">Set the ADMIN_PASSWORD environment variable before going live. Uploaded photos are stored in the server/uploads folder.</p>
    </div></section>
  );
}
