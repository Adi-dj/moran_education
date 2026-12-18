import { api } from './api.js';

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const paragraphs = s => esc(s).split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');

export const fmtDay = d => new Date(d).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' });
export const fmtDate = d => new Date(d).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });
export const fmtShort = d => new Date(d).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });
export const fmtTime = d => new Date(d).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
export const endTime = s => fmtTime(new Date(new Date(s.starts_at).getTime() + s.duration_min * 60000));
// טווחים של מספרים בתוך טקסט עברי: עוטפים ב-ltr כדי שלא יתהפכו
export const ltr = t => `<span dir="ltr">${t}</span>`;
export const timeRange = s => ltr(`${fmtTime(s.starts_at)}–${endTime(s)}`);
export const nis = n => `${esc(n)} ₪`;
// 050-1234567 → 972501234567
export const waPhone = p => { const d = String(p || '').replace(/\D/g, ''); return d.startsWith('0') ? '972' + d.slice(1) : d; };
export const siteUrl = path => new URL(path, location.href).href;
export const isoDate = d => {
  const x = new Date(d); return `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
};
export function startOfWeek(d = new Date()) {
  const x = new Date(d); x.setHours(0, 0, 0, 0); x.setDate(x.getDate() - x.getDay()); return x;
}
export const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];

export const PAYMENT = {
  unpaid: { label: 'טרם שולם', cls: 'badge-peach' },
  reported: { label: 'דווח תשלום', cls: 'badge-sun' },
  confirmed: { label: 'שולם', cls: 'badge-sage' },
};

// ---------- הודעות וחלונות ----------

export function toast(msg, type = 'ok') {
  let box = $('#toasts');
  if (!box) { box = document.createElement('div'); box.id = 'toasts'; document.body.append(box); }
  const t = document.createElement('div');
  t.className = `toast toast-${type}`; t.textContent = msg;
  box.append(t);
  setTimeout(() => t.classList.add('out'), 3200);
  setTimeout(() => t.remove(), 3700);
}

export function modal({ title, body, actions = [], wide = false }) {
  const wrap = document.createElement('div');
  wrap.className = 'modal-wrap';
  wrap.innerHTML = `
    <div class="modal ${wide ? 'modal-wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <button class="modal-x" aria-label="סגירה">×</button>
      <h3>${esc(title)}</h3>
      <div class="modal-body">${body}</div>
      <div class="modal-actions"></div>
    </div>`;
  const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); };
  const onKey = e => { if (e.key === 'Escape') close(); };
  document.addEventListener('keydown', onKey);
  wrap.addEventListener('click', e => { if (e.target === wrap) close(); });
  $('.modal-x', wrap).onclick = close;
  const bar = $('.modal-actions', wrap);
  actions.forEach(a => {
    const b = document.createElement('button');
    b.className = `btn ${a.cls || ''}`; b.textContent = a.label; b.type = 'button';
    b.onclick = async () => {
      if (!a.onClick) return close();
      b.disabled = true;
      try { if ((await a.onClick(wrap)) !== false) close(); }
      catch (e) { toast(e.message, 'err'); }
      finally { b.disabled = false; }
    };
    bar.append(b);
  });
  document.body.append(wrap);
  $('input, textarea, select', wrap)?.focus();
  return { el: wrap, close };
}

export function confirmBox(text, okLabel = 'אישור', cls = 'btn-danger') {
  return new Promise(res => {
    const m = modal({
      title: 'רגע לפני', body: `<p>${esc(text)}</p>`,
      actions: [{ label: okLabel, cls, onClick: () => res(true) }, { label: 'ביטול', cls: 'btn-ghost', onClick: () => res(false) }],
    });
    $('.modal-x', m.el).addEventListener('click', () => res(false));
  });
}

// מריץ פעולה עם הודעת שגיאה במקום קריסה
export async function run(fn, okMsg) {
  try { const r = await fn(); if (okMsg) toast(okMsg); return r; }
  catch (e) { toast(e.message, 'err'); throw e; }
}

export const formData = form => Object.fromEntries(new FormData(form).entries());

// ---------- כותרת ותחתית ----------

export async function renderChrome(active) {
  const session = await api.session().catch(() => null);
  const role = session?.profile.role;
  const links = [
    ['index.html', 'בית', 'home'],
    ['about.html', 'מי אני', 'about'],
    ['index.html#services', 'מה אני מציעה', 'services'],
    ['blog.html', 'תכנים', 'blog'],
    ['index.html#contact', 'צרו קשר', 'contact'],
  ];
  const right = !session
    ? `<a class="btn btn-sm btn-ghost" href="login.html">כניסה</a><a class="btn btn-sm" href="login.html#register">הרשמה</a>`
    : `${role === 'admin'
        ? `<a class="btn btn-sm ${active === 'admin' ? '' : 'btn-ghost'}" href="admin.html">ניהול</a>`
        : `<a class="btn btn-sm ${active === 'parent' ? '' : 'btn-ghost'}" href="parent.html">האזור האישי</a>`}
       <button class="btn btn-sm btn-link" id="logout">יציאה</button>`;

  const header = $('#site-header');
  header.className = 'site-header';
  header.innerHTML = `
    <div class="container header-row">
      <a class="logo" href="index.html" aria-label="דף הבית">
        <span class="logo-mark" aria-hidden="true">
          <svg viewBox="0 0 40 40"><circle cx="20" cy="17" r="11" fill="var(--sun)"/><rect x="15" y="27" width="10" height="7" rx="2" fill="var(--chalk)"/>
          <path d="M16 17l3 3 5-6" stroke="var(--chalk)" stroke-width="2.4" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>
        </span>
        <span><b>מורן אליהו</b><small>הוראה מתקנת ומוכנות לכיתה א׳</small></span>
      </a>
      <button class="menu-toggle" aria-label="תפריט" aria-expanded="false">☰</button>
      <nav class="main-nav">
        ${links.map(([href, label, key]) => `<a href="${href}" class="${active === key ? 'active' : ''}">${label}</a>`).join('')}
        <span class="nav-actions">${right}</span>
      </nav>
    </div>
    ${api.mode === 'demo' ? `<div class="demo-bar">מצב הדגמה: הנתונים נשמרים רק בדפדפן הזה. <button id="reset-demo" class="btn-link">איפוס נתוני הדגמה</button></div>` : ''}`;

  $('.menu-toggle', header).onclick = e => {
    const open = header.classList.toggle('nav-open');
    e.currentTarget.setAttribute('aria-expanded', open);
  };
  $('#logout', header)?.addEventListener('click', async () => { await api.signOut(); location.href = 'index.html'; });
  $('#reset-demo', header)?.addEventListener('click', () => { api.resetDemo(); location.href = 'index.html'; });

  const footer = $('#site-footer');
  if (footer) {
    const s = await api.getSettings().catch(() => ({}));
    footer.className = 'site-footer';
    footer.innerHTML = `
      <div class="container footer-row">
        <div><b>מורן אליהו</b><br><span class="muted">הוראה מתקנת · קבוצות קטנות · מוכנות לכיתה א׳</span></div>
        <div class="footer-contact">
          ${s.whatsapp ? `<a href="https://wa.me/${esc(s.whatsapp)}" target="_blank" rel="noopener">💬 וואטסאפ</a>` : ''}
          ${s.email ? `<a href="mailto:${esc(s.email)}">✉️ ${esc(s.email)}</a>` : ''}
          ${s.instagram ? `<a href="${esc(s.instagram)}" target="_blank" rel="noopener">📷 אינסטגרם</a>` : ''}
          ${s.facebook ? `<a href="${esc(s.facebook)}" target="_blank" rel="noopener">👍 פייסבוק</a>` : ''}
        </div>
        <div class="muted small">© ${new Date().getFullYear()} מורן אליהו</div>
      </div>`;
  }
  return session;
}

// מגן על עמוד: מחזיר את המשתמש או מעביר לכניסה
export async function guard(role) {
  const session = await renderChrome(role);
  const go = url => { location.href = url; return new Promise(() => {}); };
  if (!session) return go('login.html');
  if (role === 'admin' && session.profile.role !== 'admin') return go('parent.html');
  if (role === 'parent' && session.profile.role === 'admin') return go('admin.html');
  return session;
}

// לשוניות פשוטות: <nav class="tabs"><button data-tab="x"> + <section data-panel="x">
export function tabs(onChange) {
  const btns = $$('.tabs [data-tab]');
  const show = name => {
    btns.forEach(b => b.classList.toggle('active', b.dataset.tab === name));
    $$('[data-panel]').forEach(p => p.hidden = p.dataset.panel !== name);
    history.replaceState(null, '', '#' + name);
    onChange?.(name);
  };
  btns.forEach(b => b.onclick = () => show(b.dataset.tab));
  const first = location.hash.slice(1);
  show(btns.some(b => b.dataset.tab === first) ? first : btns[0].dataset.tab);
  return show;
}
