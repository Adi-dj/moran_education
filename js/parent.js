import { api } from './api.js';
import {
  $, esc, paragraphs, guard, tabs, toast, modal, confirmBox, run, formData,
  fmtDay, fmtDate, fmtShort, fmtTime, endTime, timeRange, ltr, nis, startOfWeek, addDays, isoDate, DAYS, PAYMENT,
} from './ui.js';

const session = await guard('parent');
const profile = session.profile;
const approved = profile.status === 'approved';
$('#hello').textContent = `שלום, ${profile.full_name.split(' ')[0] || ''}`;

let kids = [];
let settings = {};
let weekStart = startOfWeek(addDays(new Date(), new Date().getDay() >= 5 ? 2 : 0));
let updatesKid = null;

if (!approved) {
  $('#pending').hidden = false;
  ['book', 'lessons', 'updates', 'groups'].forEach(t => $(`[data-tab=${t}]`).hidden = true);
}

async function loadBase() {
  [kids, settings] = await Promise.all([api.myChildren(), api.getSettings()]);
}
await loadBase();

const loaders = { book: renderWeek, lessons: renderLessons, updates: renderUpdates, groups: renderGroups, kids: renderKids };
if (!approved) history.replaceState(null, '', '#kids');
const showTab = tabs(name => Promise.resolve().then(() => loaders[name]?.()).catch(e => toast(e.message, 'err')));

// ---------- קביעת שיעור ----------

$('#prev-week').onclick = () => { weekStart = addDays(weekStart, -7); renderWeek(); };
$('#next-week').onclick = () => { weekStart = addDays(weekStart, 7); renderWeek(); };

async function renderWeek() {
  const end = addDays(weekStart, 6);
  $('#week-label').innerHTML = ltr(`${fmtShort(weekStart)} – ${fmtShort(addDays(end, -1))}`);
  $('#prev-week').disabled = weekStart <= startOfWeek();
  const [slots, bookings] = await Promise.all([api.availableSlots(weekStart, end), api.myBookings()]);
  const mine = new Map(bookings.filter(b => b.status === 'booked').map(b => [b.slot_id, b]));
  const todayIso = isoDate(new Date());

  $('#week').innerHTML = [0, 1, 2, 3, 4, 5].map(i => {
    const d = addDays(weekStart, i);
    const daySlots = slots.filter(s => isoDate(s.starts_at) === isoDate(d));
    const items = daySlots.map(s => {
      const left = s.capacity - s.booked;
      const my = mine.get(s.id);
      if (my) return `<button class="slot mine" data-mine="${my.id}"><b>${fmtTime(s.starts_at)}</b>${esc(my.child?.name)} רשום/ה</button>`;
      if (left <= 0) return '';
      const cls = s.capacity > 1 ? 'partial' : '';
      const extra = s.capacity > 1 ? `${esc(s.title || 'קבוצה')} · ${left} מקומות` : `${s.duration_min} דק׳`;
      return `<button class="slot ${cls}" data-slot="${s.id}"><b>${fmtTime(s.starts_at)}</b>${extra}</button>`;
    }).join('');
    return `<div class="day ${isoDate(d) === todayIso ? 'today' : ''} ${items ? '' : 'empty-day'}">
      <h4>יום ${DAYS[i]}<span>${fmtShort(d)}</span></h4>
      ${items || '<p class="muted small">אין שעות פנויות</p>'}
    </div>`;
  }).join('');

  if (!$('#week .slot')) $('#week').insertAdjacentHTML('beforeend', '<div class="empty" style="grid-column:1/-1">אין שעות פנויות בשבוע הזה. אפשר לעבור לשבוע הבא.</div>');
  $('#week').querySelectorAll('[data-slot]').forEach(b => b.onclick = () => openBooking(slots.find(s => s.id === b.dataset.slot)));
  $('#week').querySelectorAll('[data-mine]').forEach(b => b.onclick = () => showTab('lessons'));
}

function openBooking(slot) {
  if (!kids.length) { toast('צריך קודם להוסיף ילד/ה בלשונית "הילדים שלי"', 'err'); return; }
  modal({
    title: 'קביעת שיעור',
    body: `
      <p><b>${fmtDay(slot.starts_at)}</b>, ${timeRange(slot)}${slot.title ? `<br>${esc(slot.title)}` : ''}</p>
      <label>עבור מי השיעור?
        <select id="book-kid">${kids.map(k => `<option value="${k.id}">${esc(k.name)}${k.grade ? ` (${esc(k.grade)})` : ''}</option>`).join('')}</select>
      </label>
      ${settings.lesson_price ? `<p class="muted" style="margin-top:1rem">מחיר לשיעור: ${nis(settings.lesson_price)}</p>` : ''}`,
    actions: [
      { label: 'לקבוע את השיעור', onClick: async el => {
        await api.bookSlot(slot.id, $('#book-kid', el).value);
        toast('השיעור נקבע!');
        renderWeek();
        setTimeout(() => payModal(), 200);
      } },
      { label: 'ביטול', cls: 'btn-ghost' },
    ],
  });
}

function payButtons() {
  const b = [];
  if (settings.bit_link) b.push(`<a class="btn btn-sm btn-bit" href="${esc(settings.bit_link)}" target="_blank" rel="noopener">תשלום בביט</a>`);
  if (settings.paybox_link) b.push(`<a class="btn btn-sm btn-paybox" href="${esc(settings.paybox_link)}" target="_blank" rel="noopener">תשלום בפייבוקס</a>`);
  return b.join('');
}

function payModal() {
  if (!settings.bit_link && !settings.paybox_link) return;
  modal({
    title: 'תשלום על השיעור',
    body: `<p>אפשר לשלם עכשיו או בהמשך מתוך "השיעורים שלי".${settings.lesson_price ? ` הסכום: <b>${nis(settings.lesson_price)}</b>.` : ''}</p>
      <div class="pay-btns">${payButtons()}</div>
      <p class="muted small" style="margin-top:1rem">אחרי התשלום לחצו "שילמתי" ליד השיעור, ומורן תאשר.</p>`,
    actions: [{ label: 'לשיעורים שלי', onClick: () => showTab('lessons') }, { label: 'סגירה', cls: 'btn-ghost' }],
  });
}

// ---------- השיעורים שלי ----------

async function renderLessons() {
  const all = (await api.myBookings()).filter(b => b.status === 'booked');
  const now = new Date();
  const upcoming = all.filter(b => new Date(b.slot.starts_at) >= now);
  const past = all.filter(b => new Date(b.slot.starts_at) < now).reverse();
  const toPay = all.filter(b => b.payment_status === 'unpaid');

  const row = (b, future) => {
    const p = PAYMENT[b.payment_status];
    return `<div class="row">
      <div class="row-main">
        <b>${fmtDay(b.slot.starts_at)} · ${fmtTime(b.slot.starts_at)}</b>
        <span class="muted">${esc(b.child?.name)}${b.slot.title ? ` · ${esc(b.slot.title)}` : ''}${b.price ? ` · ${nis(b.price)}` : ''}</span>
      </div>
      <div class="btn-row">
        <span class="badge ${p.cls}">${p.label}</span>
        ${b.payment_status === 'unpaid' ? `${payButtons()}<button class="btn btn-xs btn-ghost" data-paid="${b.id}">שילמתי</button>` : ''}
        ${future ? `<button class="btn btn-xs btn-ghost" data-cancel="${b.id}">ביטול שיעור</button>` : ''}
      </div>
    </div>`;
  };

  $('#lessons').innerHTML = `
    ${toPay.length ? `<div class="notice" style="margin-bottom:1.2rem">יש ${toPay.length} שיעורים שעדיין לא סומנו כשולמו.</div>` : ''}
    <h3>שיעורים קרובים</h3>
    <div class="list">${upcoming.map(b => row(b, true)).join('') || '<div class="empty">אין שיעורים קרובים. אפשר לקבוע בלשונית "קביעת שיעור".</div>'}</div>
    <h3 style="margin-top:2rem">שיעורים שהיו</h3>
    <div class="list">${past.map(b => row(b, false)).join('') || '<div class="empty">עוד אין שיעורים קודמים.</div>'}</div>`;

  $('#lessons').querySelectorAll('[data-paid]').forEach(b => b.onclick = async () => {
    await run(() => api.reportPayment(b.dataset.paid), 'תודה! מורן תאשר את התשלום');
    renderLessons();
  });
  $('#lessons').querySelectorAll('[data-cancel]').forEach(b => b.onclick = async () => {
    if (!await confirmBox('לבטל את השיעור? המקום יתפנה להורים אחרים.', 'כן, לבטל')) return;
    await run(() => api.cancelBooking(b.dataset.cancel), 'השיעור בוטל');
    renderLessons();
  });
}

// ---------- עדכונים ----------

async function renderUpdates() {
  if (!kids.length) { $('#updates').innerHTML = '<div class="empty">עוד לא הוספתם ילדים.</div>'; return; }
  if (!updatesKid || !kids.some(k => k.id === updatesKid)) updatesKid = kids[0].id;
  $('#update-kids').innerHTML = kids.length > 1
    ? kids.map(k => `<button class="pill ${k.id === updatesKid ? 'active' : ''}" data-kid="${k.id}">${esc(k.name)}</button>`).join('') : '';
  $('#update-kids').querySelectorAll('[data-kid]').forEach(b => b.onclick = () => { updatesKid = b.dataset.kid; renderUpdates(); });

  const notes = await api.notesForChild(updatesKid);
  $('#updates').innerHTML = notes.length
    ? `<div class="timeline">${notes.map(n => `
        <article class="note">
          <div class="note-head"><h4>${esc(n.title || 'סיכום שיעור')}</h4><span class="muted small">${fmtDate(n.lesson_date)}</span></div>
          <div class="note-body">${paragraphs(n.content)}</div>
          ${n.homework ? `<div class="homework"><b>משימה לבית</b>${esc(n.homework)}</div>` : ''}
        </article>`).join('')}</div>`
    : '<div class="empty">עדיין אין עדכונים. אחרי השיעור מורן תעלה לכאן סיכום.</div>';
}

// ---------- קבוצות ----------

async function renderGroups() {
  const [groups, members] = await Promise.all([api.groups(), api.myMemberships()]);
  const myGroups = groups.filter(g => members.some(m => m.group_id === g.id));
  const posts = Object.fromEntries(await Promise.all(myGroups.map(async g => [g.id, await api.groupPosts(g.id)])));

  const card = g => {
    const mem = members.filter(m => m.group_id === g.id);
    const notIn = kids.filter(k => !mem.some(m => m.child_id === k.id));
    const p = posts[g.id] || [];
    return `<article class="card">
      <div class="note-head"><h3 style="margin:0">${esc(g.name)}</h3>${g.is_open ? '' : '<span class="badge badge-grey">ההרשמה סגורה</span>'}</div>
      ${g.schedule_text ? `<p class="muted" style="margin:.3rem 0">🗓️ ${esc(g.schedule_text)}</p>` : ''}
      ${g.description ? `<p>${esc(g.description)}</p>` : ''}
      ${mem.map(m => `<div class="btn-row" style="margin-bottom:.4rem">
          <span class="badge ${m.status === 'approved' ? 'badge-sage' : 'badge-sun'}">${esc(m.child?.name)}: ${m.status === 'approved' ? 'בקבוצה' : 'ממתין לאישור'}</span>
          ${m.status === 'pending' ? `<button class="btn-link small" data-leave="${m.id}">ביטול בקשה</button>` : ''}
        </div>`).join('')}
      ${g.is_open && notIn.length ? `<div class="btn-row" style="margin-top:.6rem">
          <select data-kidsel="${g.id}" style="width:auto">${notIn.map(k => `<option value="${k.id}">${esc(k.name)}</option>`).join('')}</select>
          <button class="btn btn-sm btn-sage" data-join="${g.id}">בקשה להצטרף</button></div>` : ''}
      ${p.length ? `<h4 style="margin-top:1.4rem">עדכונים בקבוצה</h4><div class="timeline">${p.map(x => `
          <div class="note"><div class="note-head"><h4>${esc(x.title || 'עדכון')}</h4><span class="muted small">${fmtDate(x.created_at)}</span></div>
          <div class="note-body">${paragraphs(x.content)}</div></div>`).join('')}</div>` : ''}
    </article>`;
  };

  $('#groups').innerHTML = groups.length
    ? `<div class="cards">${groups.map(card).join('')}</div>`
    : '<div class="empty">כרגע אין קבוצות פתוחות.</div>';

  $('#groups').querySelectorAll('[data-join]').forEach(b => b.onclick = async () => {
    const kid = $(`[data-kidsel="${b.dataset.join}"]`).value;
    await run(() => api.joinGroup(b.dataset.join, kid), 'הבקשה נשלחה למורן');
    renderGroups();
  });
  $('#groups').querySelectorAll('[data-leave]').forEach(b => b.onclick = async () => {
    await run(() => api.leaveGroup(b.dataset.leave), 'הבקשה בוטלה');
    renderGroups();
  });
}

// ---------- הילדים שלי ----------

function renderKids() {
  $('#kids-list').innerHTML = kids.map(k => `
    <div class="row"><div class="row-main"><b>${esc(k.name)}</b><span class="muted">${esc(k.grade || '')}</span></div></div>`).join('')
    || '<div class="empty">עוד לא הוספתם ילדים.</div>';
}

$('#kid-form').onsubmit = async e => {
  e.preventDefault();
  const f = formData(e.target);
  await run(() => api.addChild({ name: f.name.trim(), grade: f.grade.trim(), notes: f.notes.trim() }), 'נוסף בהצלחה');
  e.target.reset();
  await loadBase();
  renderKids();
};
