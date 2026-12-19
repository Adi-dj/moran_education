import { api } from './api.js';

// כשפותחים את האתר כאפליקציה ממסך הבית (אייפון/אנדרואיד) תמיד מתחילים בדף הבית
const standalone = window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;
if (standalone && !sessionStorage.getItem('app_started')) {
  sessionStorage.setItem('app_started', '1');
  if (!/(\/|index\.html)$/.test(location.pathname)) location.replace('index.html');
}

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// אייקונים לתכנים (במקום אימוג׳י). המפתח נשמר בשדה emoji של התוכן.
const SVG = d => `<svg viewBox="0 0 32 32" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICONS = {
  sprout: { label: 'נבט', svg: SVG('<path d="M16 27V15"/><path d="M16 17c0-5-3.5-8-9-8 0 5 3.5 8 9 8z"/><path d="M16 14c0-4.5 3-7.5 8.5-7.5 0 4.5-3 7.5-8.5 7.5z"/><path d="M9 27h14"/>') },
  tree: { label: 'עץ', svg: SVG('<path d="M16 28V17"/><path d="M16 21l-4-3M16 19l4-3"/><path d="M10.5 22a6 6 0 0 1-1.8-11.3A7.5 7.5 0 0 1 23.3 10.7 6 6 0 0 1 21.5 22z"/>') },
  leaf: { label: 'עלה', svg: SVG('<path d="M7 25C7 14 14 7 26 6c0 12-7 19-17 19z"/><path d="M7 25L19 13"/>') },
  book: { label: 'ספר', svg: SVG('<path d="M16 9c-3-2-7-2.5-11-2v17c4-.5 8 0 11 2 3-2 7-2.5 11-2V7c-4-.5-8 0-11 2z"/><path d="M16 9v17"/>') },
  pencil: { label: 'עיפרון', svg: SVG('<path d="M20.5 6.5l5 5L12 25l-6 1 1-6z"/><path d="M18 9l5 5"/>') },
  puzzle: { label: 'משחק', svg: SVG('<path d="M7 7h6a2.5 2.5 0 1 1 5 0h7v7a2.5 2.5 0 1 0 0 5v6h-7a2.5 2.5 0 1 0-5 0H7v-6a2.5 2.5 0 1 1 0-5z"/>') },
  carrot: { label: 'מטבח', svg: SVG('<path d="M19 13L7 26l3-13a5 5 0 0 1 9 0z"/><path d="M19 13c1-3 3.5-5 7-5M19 13c0-3 1-6 3-8M19 13c3 0 5.5 1 7 3"/><path d="M10 17l2 1M9 21l2 1"/>') },
  sun: { label: 'שמש', svg: SVG('<circle cx="16" cy="16" r="5"/><path d="M16 4v3M16 25v3M4 16h3M25 16h3M7.5 7.5l2 2M22.5 22.5l2 2M24.5 7.5l-2 2M9.5 22.5l-2 2"/>') },
  chat: { label: 'שיחה', svg: SVG('<path d="M5 8h15v10H11l-4 3.5V18H5z"/><path d="M20 12h7v10h-2v3l-3.5-3H14v-4"/>') },
  heart: { label: 'לב', svg: SVG('<path d="M16 26s-10-6-10-13a5.5 5.5 0 0 1 10-3 5.5 5.5 0 0 1 10 3c0 7-10 13-10 13z"/>') },
};
// אייקונים לממשק (פוטר, כפתורים)
export const UI_ICONS = {
  whatsapp: SVG('<path d="M7 25.5l1.4-4.3A10 10 0 1 1 12 24.4z"/><path d="M12.5 12.5c0 4 3 7 7 7l1.5-2-2.5-1.5-1.2 1.2c-1.5-.6-2.6-1.7-3.2-3.2l1.2-1.2-1.5-2.5z"/>'),
  mail: SVG('<rect x="5" y="8" width="22" height="16" rx="3"/><path d="M6.5 10.5L16 17l9.5-6.5"/>'),
  instagram: SVG('<rect x="6" y="6" width="20" height="20" rx="6"/><circle cx="16" cy="16" r="4.5"/><path d="M21.8 10.2h.01"/>'),
  facebook: SVG('<path d="M18.5 27V17h3.5l.5-4h-4v-2.5c0-1.2.4-2 2-2h2.2V5.2A28 28 0 0 0 19.5 5c-3 0-5 1.8-5 5.2V13H11v4h3.5v10"/>'),
  bulb: SVG('<path d="M12.5 23h7M13.5 27h5"/><path d="M16 5a8 8 0 0 0-5 14.2c.8.7 1.3 1.6 1.5 2.8h7c.2-1.2.7-2.1 1.5-2.8A8 8 0 0 0 16 5z"/><path d="M16 1.5v1M5 6l1 1M27 6l-1 1M2.5 15h1M28.5 15h1"/>'),
  sprout: SVG('<path d="M16 27V15"/><path d="M16 17c0-5-3.5-8-9-8 0 5 3.5 8 9 8z"/><path d="M16 14c0-4.5 3-7.5 8.5-7.5 0 4.5-3 7.5-8.5 7.5z"/><path d="M9 27h14"/>'),
};
// תכנים ישנים עם אימוג׳י מקבלים אייקון מתאים, וכל השאר נבט.
const LEGACY = { '🎲': 'puzzle', '🧩': 'puzzle', '🥕': 'carrot', '📖': 'book', '📚': 'book', '✏️': 'pencil', '📝': 'pencil', '☀️': 'sun', '🌱': 'sprout', '🌳': 'tree', '🍃': 'leaf', '❤️': 'heart', '💬': 'chat' };
export const iconKey = k => ICONS[k] ? k : (LEGACY[k] || 'sprout');
export const articleIcon = k => ICONS[iconKey(k)].svg;

export const paragraphs = s => esc(s).split(/\n{2,}/).map(p => `<p>${p.replace(/\n/g, '<br>')}</p>`).join('');

export const fmtDay = d => new Date(d).toLocaleDateString('he-IL', { weekday: 'long', day: 'numeric', month: 'numeric' });
export const fmtDate = d => new Date(d).toLocaleDateString('he-IL', { day: 'numeric', month: 'long', year: 'numeric' });
export const fmtShort = d => new Date(d).toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric' });
export const fmtTime = d => new Date(d).toLocaleTimeString('he-IL', { hour: '2-digit', minute: '2-digit' });
export const endTime = s => fmtTime(new Date(new Date(s.starts_at).getTime() + s.duration_min * 60000));
// טווחים של מספרים בתוך טקסט עברי: עוטפים ב-ltr כדי שלא יתהפכו
export const ltr = t => `<span dir="ltr">${t}</span>`;

// תאריכי קבוצה: "1.1.2027 – 30.6.2027" ומצב הקבוצה לפי התאריכים
const dmy = d => new Date(d + 'T12:00:00').toLocaleDateString('he-IL', { day: 'numeric', month: 'numeric', year: 'numeric' });
export const groupDates = g => g.start_date && g.end_date ? ltr(`${dmy(g.start_date)} – ${dmy(g.end_date)}`)
  : g.start_date ? `מתחילה ב-${ltr(dmy(g.start_date))}` : g.end_date ? `עד ${ltr(dmy(g.end_date))}` : '';
export const groupState = g => {
  const today = new Date().toISOString().slice(0, 10);
  if (g.end_date && g.end_date < today) return { key: 'done', label: 'הסתיימה', cls: 'badge-grey' };
  if (g.start_date && g.start_date > today) return { key: 'soon', label: 'טרם התחילה', cls: 'badge-sun' };
  return { key: 'active', label: 'פעילה', cls: 'badge-sage' };
};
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

// יומן לבחירת טווח תאריכים: לחיצה ראשונה = התחלה, לחיצה שנייה = סיום.
// כותב את הערכים לשני שדות נסתרים בשמות startName / endName (בפורמט YYYY-MM-DD).
export function rangeCalendar(box, { start = '', end = '', startName = 'start_date', endName = 'end_date' } = {}) {
  const MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  const pretty = d => d ? `${+d.slice(8)}.${+d.slice(5, 7)}.${d.slice(0, 4)}` : '—';
  let view = new Date((start || isoDate(new Date())).slice(0, 7) + '-01T12:00:00');
  const today = isoDate(new Date());

  const month = (y, m) => {
    const first = new Date(y, m, 1, 12), days = new Date(y, m + 1, 0).getDate();
    const cells = Array(first.getDay()).fill('<span></span>');
    for (let d = 1; d <= days; d++) {
      const iso = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const cls = [iso === start && 'is-start', iso === end && 'is-end', start && end && iso > start && iso < end && 'in-range', iso === today && 'is-today'].filter(Boolean).join(' ');
      cells.push(`<button type="button" class="${cls}" data-d="${iso}" aria-label="${d} ב${MONTHS[m]} ${y}" aria-pressed="${iso === start || iso === end}">${d}</button>`);
    }
    return `<div class="rc-month"><div class="rc-title">${MONTHS[m]} ${y}</div>
      <div class="rc-grid">${['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'].map(x => `<b>${x}</b>`).join('')}${cells.join('')}</div></div>`;
  };

  const draw = () => {
    const y = view.getFullYear(), m = view.getMonth(), n = new Date(y, m + 1, 1, 12);
    box.innerHTML = `<div class="range-cal">
      <div class="rc-summary">
        <span class="${!start || end ? '' : 'rc-wait'}"><small>תאריך התחלה</small><b>${pretty(start)}</b></span>
        <span class="${start && !end ? 'rc-active' : ''}"><small>תאריך סיום</small><b>${pretty(end)}</b></span>
      </div>
      <p class="hint" style="margin:.2rem 0 .6rem">${!start || end ? 'לוחצים על יום ההתחלה, ואחר כך על יום הסיום.' : 'עכשיו לוחצים על יום הסיום.'}</p>
      <div class="rc-nav"><button type="button" class="btn btn-xs btn-ghost" data-nav="-1" aria-label="חודש קודם">→</button>
        <button type="button" class="btn btn-xs btn-ghost" data-nav="1" aria-label="חודש הבא">←</button></div>
      <div class="rc-months">${month(y, m)}${month(n.getFullYear(), n.getMonth())}</div>
      <input type="hidden" name="${startName}" value="${start}"><input type="hidden" name="${endName}" value="${end}">
    </div>`;
    box.querySelectorAll('[data-nav]').forEach(b => b.onclick = () => { view = new Date(view.getFullYear(), view.getMonth() + +b.dataset.nav, 1, 12); draw(); });
    box.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
      const d = b.dataset.d;
      if (!start || end) { start = d; end = ''; }
      else if (d < start) start = d;
      else end = d;
      draw();
    });
  };
  draw();
  return { get: () => ({ start, end }) };
}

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
        <span><b>מורן אליהו</b><small>הוראה בדרך מותאמת</small></span>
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
          ${s.whatsapp ? `<a href="https://wa.me/${waPhone(s.whatsapp)}" target="_blank" rel="noopener">${UI_ICONS.whatsapp}וואטסאפ</a>` : ''}
          ${s.email ? `<a href="mailto:${esc(s.email)}">${UI_ICONS.mail}${esc(s.email)}</a>` : ''}
          ${s.instagram ? `<a href="${esc(s.instagram)}" target="_blank" rel="noopener">${UI_ICONS.instagram}אינסטגרם</a>` : ''}
          ${s.facebook ? `<a href="${esc(s.facebook)}" target="_blank" rel="noopener">${UI_ICONS.facebook}פייסבוק</a>` : ''}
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
