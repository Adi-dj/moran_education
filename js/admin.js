import { api } from './api.js';
import {
  $, $$, esc, paragraphs, ICONS, UI_ICONS, iconKey, articleIcon, guard, tabs, toast, modal, confirmBox, run, formData,
  fmtDay, fmtDate, fmtShort, fmtTime, endTime, timeRange, ltr, nis, waPhone, siteUrl, startOfWeek, addDays, isoDate, DAYS, PAYMENT,
  groupDates, groupState, rangeCalendar,
} from './ui.js';

await guard('admin');
const h = new Date().getHours();
$('#greeting').textContent = `${h < 12 ? 'בוקר טוב' : h < 17 ? 'צהריים טובים' : 'ערב טוב'}, מורן`;

let weekStart = startOfWeek();
let payFilter = 'open';
let noteKid = null;
let allKids = [];
let groupFilter = 'current';

const loaders = {
  calendar: renderWeek, parents: renderParents, payments: renderPayments,
  notes: renderNotesTab, students: renderStudents, groups: renderGroups, articles: renderArticles, settings: renderSettings,
};
tabs(name => Promise.resolve().then(() => loaders[name]?.()).catch(e => toast(e.message, 'err')));
refreshCounts();

async function refreshCounts() {
  const [parents, bookings] = await Promise.all([api.parents(), api.allBookings()]);
  const pend = parents.filter(p => p.status === 'pending').length;
  const rep = bookings.filter(b => b.payment_status === 'reported').length;
  $('#pending-count').hidden = !pend; $('#pending-count').textContent = pend;
  $('#pay-count').hidden = !rep; $('#pay-count').textContent = rep;
}

// ================= יומן =================

$('#prev-week').onclick = () => { weekStart = addDays(weekStart, -7); renderWeek(); };
$('#next-week').onclick = () => { weekStart = addDays(weekStart, 7); renderWeek(); };
$('#add-slots').onclick = () => addSlotsModal();

async function renderWeek() {
  const end = addDays(weekStart, 7);
  $('#week-label').innerHTML = ltr(`${fmtShort(weekStart)} – ${fmtShort(addDays(end, -2))}`);
  const slots = await api.slotsRange(weekStart, end);
  const now = new Date();
  const todayIso = isoDate(now);

  $('#week').innerHTML = [0, 1, 2, 3, 4, 5].map(i => {
    const d = addDays(weekStart, i);
    const daySlots = slots.filter(s => isoDate(s.starts_at) === isoDate(d));
    const items = daySlots.map(s => {
      const booked = s.bookings.filter(b => b.status === 'booked');
      const cls = booked.length >= s.capacity ? 'full' : booked.length ? 'partial' : '';
      const who = booked.length
        ? (s.capacity === 1 ? esc(booked[0].child?.name) : `${booked.length}/${s.capacity} רשומים`)
        : (s.capacity > 1 ? `קבוצה · ${s.capacity} מקומות` : 'פנוי');
      return `<button class="slot ${cls} ${new Date(s.starts_at) < now ? 'past' : ''}" data-slot="${s.id}">
        <b>${timeRange(s)}</b>${s.title ? esc(s.title) + '<br>' : ''}${who}</button>`;
    }).join('');
    return `<div class="day ${isoDate(d) === todayIso ? 'today' : ''}">
      <h4>יום ${DAYS[i]}<span>${fmtShort(d)}</span></h4>
      ${items || '<p class="muted small">אין שעות</p>'}
      <button class="btn-link small" data-add="${isoDate(d)}">+ הוספה</button>
    </div>`;
  }).join('');

  $$('#week [data-slot]').forEach(b => b.onclick = () => slotModal(slots.find(s => s.id === b.dataset.slot)));
  $$('#week [data-add]').forEach(b => b.onclick = () => addSlotsModal(b.dataset.add));
}

function addSlotsModal(date = isoDate(new Date())) {
  modal({
    title: 'הוספת שעות פנויות',
    body: `<form class="form" id="slot-form">
      <label>תאריך<input type="date" name="date" value="${date}" required></label>
      <div class="form-row">
        <label>משעה<input type="time" name="from" value="15:00" required></label>
        <label>עד שעה<input type="time" name="to" value="18:00" required></label>
      </div>
      <div class="form-row">
        <label>אורך שיעור (דק׳)<input type="number" name="len" value="45" min="10" required></label>
        <label>הפסקה בין שיעורים (דק׳)<input type="number" name="gap" value="15" min="0"></label>
      </div>
      <div class="form-row">
        <label>כמה ילדים בכל שיעור<input type="number" name="cap" value="1" min="1" required></label>
        <label>חזרה שבועית <span class="hint">מספר שבועות</span><input type="number" name="weeks" value="1" min="1" max="26"></label>
      </div>
      <label>כותרת <span class="hint">לא חובה, למשל "קבוצת קריאה"</span><input name="title"></label>
      <p class="muted small" id="slot-preview"></p>
    </form>`,
    actions: [
      { label: 'הוספה ליומן', onClick: async el => {
        const list = buildSlots(formData($('#slot-form', el)));
        if (!list.length) { toast('הטווח קצר מדי לשיעור אחד', 'err'); return false; }
        await api.createSlots(list);
        toast(`נוספו ${list.length} שעות פנויות`);
        renderWeek();
      } },
      { label: 'ביטול', cls: 'btn-ghost' },
    ],
  });
  const form = $('#slot-form');
  const preview = () => {
    const list = buildSlots(formData(form));
    const perDay = list.filter(s => isoDate(s.starts_at) === isoDate(list[0]?.starts_at));
    $('#slot-preview').textContent = list.length
      ? `ייווצרו ${list.length} שיעורים: ${perDay.map(s => fmtTime(s.starts_at)).join(', ')}${list.length > perDay.length ? ` (בכל שבוע)` : ''}`
      : 'הטווח קצר מדי לשיעור אחד';
  };
  form.oninput = preview; preview();
}

function buildSlots(f) {
  const len = +f.len, gap = +f.gap || 0, cap = +f.cap || 1, weeks = Math.min(+f.weeks || 1, 26);
  if (!f.date || !f.from || !f.to || len <= 0) return [];
  const out = [];
  for (let w = 0; w < weeks; w++) {
    const day = addDays(new Date(`${f.date}T00:00`), w * 7);
    const ds = isoDate(day);
    let t = new Date(`${ds}T${f.from}`);
    const stop = new Date(`${ds}T${f.to}`);
    while (t.getTime() + len * 60000 <= stop.getTime()) {
      out.push({ starts_at: t.toISOString(), duration_min: len, capacity: cap, title: f.title?.trim() || null });
      t = new Date(t.getTime() + (len + gap) * 60000);
    }
  }
  return out;
}

function slotModal(s) {
  const booked = s.bookings.filter(b => b.status === 'booked');
  const m = modal({
    title: `${fmtDay(s.starts_at)}, ${timeRange(s)}`,
    body: `
      ${s.title ? `<p><b>${esc(s.title)}</b></p>` : ''}
      <p class="muted">${booked.length}/${s.capacity} רשומים</p>
      <div class="list">${booked.map(b => `
        <div class="row"><div class="row-main"><b>${esc(b.child?.name)}</b>
          <span class="muted small">${esc(b.parent?.full_name)} · <a href="tel:${esc(b.parent?.phone)}">${esc(b.parent?.phone)}</a></span></div>
          <div class="btn-row"><span class="badge ${PAYMENT[b.payment_status].cls}">${PAYMENT[b.payment_status].label}</span>
          <button class="btn btn-xs btn-ghost" data-note="${b.child_id}" data-date="${isoDate(s.starts_at)}">סיכום</button>
          <button class="btn btn-xs btn-ghost" data-cancel="${b.id}">ביטול</button></div></div>`).join('') || '<p class="muted">אף אחד עוד לא נרשם.</p>'}
      </div>`,
    actions: [
      { label: 'מחיקת השעה מהיומן', cls: 'btn-danger', onClick: async () => {
        const msg = booked.length ? `יש ${booked.length} רשומים בשעה הזו. למחוק בכל זאת? ההורים לא יקבלו הודעה אוטומטית.` : 'למחוק את השעה מהיומן?';
        if (!await confirmBox(msg, 'מחיקה')) return false;
        await api.deleteSlot(s.id); toast('נמחק'); renderWeek();
      } },
      { label: 'סגירה', cls: 'btn-ghost' },
    ],
  });
  $$('[data-cancel]', m.el).forEach(b => b.onclick = async () => {
    if (!await confirmBox('לבטל את הרישום הזה?', 'ביטול רישום')) return;
    await run(() => api.adminCancelBooking(b.dataset.cancel), 'הרישום בוטל');
    m.close(); renderWeek();
  });
  $$('[data-note]', m.el).forEach(b => b.onclick = () => {
    m.close(); noteKid = b.dataset.note;
    location.hash = 'notes'; $('[data-tab=notes]').click();
    setTimeout(() => { $('#note-form [name=lesson_date]').value = b.dataset.date; $('#note-form [name=content]').focus(); }, 300);
  });
}

// ================= הורים =================

$('#parent-search').oninput = () => renderParents();

async function renderParents() {
  const all = await api.parents();
  const pending = all.filter(p => p.status === 'pending');
  const q = $('#parent-search').value.trim();
  const list = all.filter(p => p.status !== 'pending').filter(p => !q ||
    [p.full_name, p.phone, p.email, ...p.children.map(c => c.name)].some(x => (x || '').includes(q)));

  const row = (p, actions) => `<div class="row">
    <div class="row-main">
      <b>${esc(p.full_name)} ${p.status === 'blocked' ? '<span class="badge badge-grey">חסום</span>' : ''}</b>
      <span class="muted small"><a href="tel:${esc(p.phone)}">${esc(p.phone)}</a> · ${esc(p.email || '')} · נרשם ${fmtShort(p.created_at)}</span>
      <span>${p.children.map(c => `<span class="badge badge-blue">${esc(c.name)}${c.grade ? ` · ${esc(c.grade)}` : ''}</span>`).join(' ') || '<span class="muted small">אין ילדים</span>'}</span>
    </div>
    <div class="btn-row">${actions}</div>
  </div>`;

  $('#pending-parents').innerHTML = pending.length ? `
    <div class="notice" style="margin-bottom:1rem"><h3 style="margin-top:0">ממתינים לאישור (${pending.length})</h3>
      <div class="list">${pending.map(p => row(p, `
        <button class="btn btn-sm btn-sage" data-status="approved" data-id="${p.id}">אישור</button>
        <button class="btn btn-sm btn-ghost" data-status="blocked" data-id="${p.id}">דחייה</button>`)).join('')}</div></div>` : '';

  $('#parents').innerHTML = list.map(p => row(p, `
    ${p.children.map(c => `<button class="btn btn-xs btn-ghost" data-kid="${c.id}">סיכומים: ${esc(c.name)}</button>`).join('')}
    ${p.status === 'approved'
      ? `<button class="btn-link small" data-status="blocked" data-id="${p.id}">חסימה</button>`
      : `<button class="btn-link small" data-status="approved" data-id="${p.id}">אישור</button>`}`)).join('')
    || '<div class="empty">אין עדיין הורים רשומים.</div>';

  $$('[data-panel=parents] [data-status]').forEach(b => b.onclick = async () => {
    if (b.dataset.status === 'blocked' && !await confirmBox('לחסום את ההורה? הוא לא יוכל לקבוע שיעורים.', 'חסימה')) return;
    await run(() => api.setParentStatus(b.dataset.id, b.dataset.status), b.dataset.status === 'approved' ? 'ההורה אושר' : 'עודכן');
    renderParents(); refreshCounts();
  });
  $$('[data-panel=parents] [data-kid]').forEach(b => b.onclick = () => { noteKid = b.dataset.kid; $('[data-tab=notes]').click(); });
}

// ================= תשלומים =================

$$('#pay-filter [data-f]').forEach(b => b.onclick = () => {
  payFilter = b.dataset.f;
  $$('#pay-filter .pill').forEach(x => x.classList.toggle('active', x === b));
  renderPayments();
});

async function renderPayments() {
  const all = await api.allBookings();
  const now = new Date();
  const list = all.filter(b => {
    if (payFilter === 'all') return true;
    if (payFilter === 'open') return b.payment_status === 'reported' || (b.payment_status === 'unpaid' && new Date(b.slot.starts_at) < now);
    return b.payment_status === payFilter;
  });
  const total = list.reduce((s, b) => s + (+b.price || 0), 0);
  $('#payments').innerHTML = list.length ? `
    <div class="table-wrap"><table class="table">
      <thead><tr><th>מועד</th><th>ילד/ה</th><th>הורה</th><th>סכום</th><th>סטטוס</th><th></th></tr></thead>
      <tbody>${list.map(b => `<tr>
        <td data-label="מועד">${fmtShort(b.slot.starts_at)} ${fmtTime(b.slot.starts_at)}</td>
        <td data-label="ילד/ה">${esc(b.child?.name)}</td>
        <td data-label="הורה">${esc(b.parent?.full_name)}<br><a class="small" href="tel:${esc(b.parent?.phone)}">${esc(b.parent?.phone)}</a></td>
        <td data-label="סכום">${b.price ? nis(b.price) : ''}</td>
        <td data-label="סטטוס"><span class="badge ${PAYMENT[b.payment_status].cls}">${PAYMENT[b.payment_status].label}</span></td>
        <td class="td-actions">${b.payment_status !== 'confirmed'
          ? `<button class="btn btn-xs btn-sage" data-pay="${b.id}" data-to="confirmed">אישור תשלום</button>`
          : `<button class="btn-link small" data-pay="${b.id}" data-to="unpaid">ביטול אישור</button>`}</td>
      </tr>`).join('')}</tbody>
    </table></div>
    <p class="muted">סה״כ ברשימה: ${nis(total)}</p>`
    : `<div class="empty">${payFilter === 'open' ? 'אין תשלומים שמחכים לטיפול.' : 'אין שיעורים ברשימה הזו.'}</div>`;

  $$('#payments [data-pay]').forEach(b => b.onclick = async () => {
    await run(() => api.setPayment(b.dataset.pay, b.dataset.to), b.dataset.to === 'confirmed' ? 'התשלום אושר' : 'עודכן');
    renderPayments(); refreshCounts();
  });
}

// ================= סיכומי שיעורים =================

async function renderNotesTab() {
  const kids = allKids = await api.allChildren();
  if (!kids.length) {
    $('#note-kid').innerHTML = ''; $('#notes').innerHTML = '<div class="empty">אין עדיין ילדים רשומים.</div>';
    return;
  }
  if (!noteKid || !kids.some(k => k.id === noteKid)) noteKid = kids[0].id;
  $('#note-kid').innerHTML = kids.map(k => `<option value="${k.id}" ${k.id === noteKid ? 'selected' : ''}>${esc(k.name)} (${esc(k.parent?.full_name)})</option>`).join('');
  const dateInput = $('#note-form [name=lesson_date]');
  if (!dateInput.value) dateInput.value = isoDate(new Date());
  renderNotes();
}

$('#note-kid').onchange = e => { noteKid = e.target.value; renderNotes(); };

async function renderNotes() {
  const notes = await api.notesForChild(noteKid);
  $('#notes').innerHTML = notes.length ? `<div class="timeline">${notes.map(n => `
    <article class="note">
      <div class="note-head"><h4>${esc(n.title || 'סיכום שיעור')}</h4>
        <span class="muted small">${fmtDate(n.lesson_date)} <button class="btn-link small" data-del="${n.id}">מחיקה</button></span></div>
      <div class="note-body">${paragraphs(n.content)}</div>
      ${n.homework ? `<div class="homework"><b>משימה לבית</b>${esc(n.homework)}</div>` : ''}
      <button class="btn-link small" data-wa="${n.id}" style="margin-top:.5rem">${UI_ICONS.whatsapp}שליחה להורה בוואטסאפ</button>
    </article>`).join('')}</div>` : '<div class="empty">עוד אין סיכומים לילד/ה הזה/ו.</div>';
  $$('#notes [data-wa]').forEach(b => b.onclick = () => window.open(waLink(notes.find(n => n.id === b.dataset.wa)), '_blank', 'noopener'));
  $$('#notes [data-del]').forEach(b => b.onclick = async () => {
    if (!await confirmBox('למחוק את הסיכום? ההורים לא יראו אותו יותר.', 'מחיקה')) return;
    await run(() => api.deleteNote(b.dataset.del), 'נמחק'); renderNotes();
  });
}

$('#note-form').onsubmit = async e => {
  e.preventDefault();
  if (!noteKid) return;
  const f = formData(e.target);
  const note = { child_id: noteKid, lesson_date: f.lesson_date, title: f.title.trim() || null, content: f.content.trim(), homework: f.homework.trim() || null };
  await run(() => api.addNote(note), 'הסיכום פורסם באזור האישי של ההורים');
  e.target.content.value = ''; e.target.title.value = ''; e.target.homework.value = '';
  renderNotes();
  const kid = allKids.find(k => k.id === noteKid);
  if (kid?.parent?.phone) modal({
    title: 'לשלוח גם בוואטסאפ?',
    body: `<p>הסיכום כבר מופיע באזור האישי. אפשר לשלוח ל${esc(kid.parent.full_name)} גם הודעת וואטסאפ עם הסיכום וקישור לאזור האישי.</p>`,
    actions: [
      { label: 'פתיחת וואטסאפ', cls: 'btn-sage', onClick: () => { window.open(waLink(note), '_blank', 'noopener'); } },
      { label: 'לא עכשיו', cls: 'btn-ghost' },
    ],
  });
};

function waLink(n) {
  const kid = allKids.find(k => k.id === n.child_id);
  const first = (kid?.parent?.full_name || '').split(' ')[0];
  const text = [
    `היי ${first}, סיכום קצר מהשיעור של ${kid?.name} (${fmtShort(n.lesson_date)}):`,
    n.content,
    n.homework ? `משימה לבית: ${n.homework}` : '',
    `כל הסיכומים נשמרים באזור האישי: ${siteUrl('parent.html#updates')}`,
  ].filter(Boolean).join('\n\n');
  return `https://wa.me/${waPhone(kid?.parent?.phone)}?text=${encodeURIComponent(text)}`;
}

// ================= תלמידים =================

$('#new-student').onclick = () => studentModal();
['#student-search', '#student-group', '#student-city'].forEach(sel => $(sel).oninput = () => renderStudents(true));

let studentsCache = null;
const kidContact = k => k.parent?.role === 'admin'
  ? { name: k.contact_name, phone: k.contact_phone, own: true }
  : { name: k.parent?.full_name, phone: k.parent?.phone, own: false };

async function loadStudents() {
  const [kids, memberships, groups] = await Promise.all([api.allChildren(), api.allMemberships(), api.groups()]);
  const byKid = {};
  memberships.forEach(m => (byKid[m.child_id] ||= []).push(m));
  return { kids, groups, byKid };
}

async function renderStudents(keepData) {
  if (!keepData || !studentsCache) studentsCache = await loadStudents();
  const { kids, groups, byKid } = studentsCache;

  // מסננים (נבנים מחדש רק כשהנתונים נטענים)
  if (!keepData) {
    const gSel = $('#student-group'), cSel = $('#student-city');
    const gv = gSel.value, cv = cSel.value;
    gSel.innerHTML = `<option value="">כל הקבוצות</option><option value="none">בלי קבוצה</option>` +
      groups.map(g => `<option value="${g.id}">${esc(g.name)}</option>`).join('');
    const cities = [...new Set(kids.map(k => (k.city || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'he'));
    cSel.innerHTML = `<option value="">כל הישובים</option>` + cities.map(c => `<option>${esc(c)}</option>`).join('');
    gSel.value = gv; cSel.value = cv;
  }
  const q = $('#student-search').value.trim(), gf = $('#student-group').value, cf = $('#student-city').value;
  const list = kids.filter(k => {
    const mem = byKid[k.id] || [];
    if (gf === 'none' && mem.length) return false;
    if (gf && gf !== 'none' && !mem.some(m => m.group_id === gf)) return false;
    if (cf && (k.city || '').trim() !== cf) return false;
    const c = kidContact(k);
    return !q || [k.name, k.grade, k.city, k.school, c.name, c.phone].some(x => (x || '').includes(q));
  });
  $('#student-count').textContent = `${list.length} תלמידים`;

  $('#students').innerHTML = list.length ? `<div class="table-wrap"><table class="table">
    <thead><tr><th>שם</th><th>גן / כיתה</th><th>ישוב</th><th>בית ספר / גן</th><th>הורה / איש קשר</th><th>קבוצות</th><th></th></tr></thead>
    <tbody>${list.map(k => {
      const c = kidContact(k);
      const mem = byKid[k.id] || [];
      return `<tr>
        <td class="td-title"><b>${esc(k.name)}</b></td>
        <td data-label="גן / כיתה">${esc(k.grade || '')}</td>
        <td data-label="ישוב">${esc(k.city || '')}</td>
        <td data-label="בית ספר / גן">${esc(k.school || '')}</td>
        <td data-label="הורה / איש קשר">${esc(c.name || '')}${c.phone ? `<br><a class="small" href="tel:${esc(c.phone)}">${esc(c.phone)}</a>` : ''}${c.own ? '<br><span class="muted small">נוסף/ה על ידך</span>' : ''}</td>
        <td data-label="קבוצות">${mem.map(m => `<span class="badge ${groupState(m.group || {}).key === 'done' ? 'badge-grey' : 'badge-blue'}">${esc(m.group?.name || '')}</span>`).join('') || '<span class="muted small">—</span>'}</td>
        <td class="td-actions"><div class="btn-row" style="flex-wrap:nowrap"><button class="btn btn-xs" data-edit-kid="${k.id}">עריכה</button>
          ${c.own ? '' : `<button class="btn btn-xs btn-ghost" data-kid-notes="${k.id}">סיכומים</button>`}</div></td>
      </tr>`;
    }).join('')}</tbody></table></div>`
    : `<div class="empty">${kids.length ? 'אין תלמידים שמתאימים לחיפוש.' : 'עוד אין תלמידים. הורים שנרשמים באתר יופיעו כאן, ואפשר גם להוסיף תלמיד/ה בעצמך.'}</div>`;

  $$('#students [data-edit-kid]').forEach(b => b.onclick = () => studentModal(kids.find(k => k.id === b.dataset.editKid)));
  $$('#students [data-kid-notes]').forEach(b => b.onclick = () => { noteKid = b.dataset.kidNotes; $('[data-tab=notes]').click(); });
}

// עריכת תלמיד/ה או הוספת תלמיד/ה חדש/ה (בלי חשבון הורה). אפשר לבחור קבוצות ישירות.
async function studentModal(k = {}, presetGroup = null) {
  const { groups, byKid } = studentsCache || await loadStudents();
  const isNew = !k.id;
  const own = isNew || k.parent?.role === 'admin';
  const current = new Set((byKid[k.id] || []).map(m => m.group_id));
  if (presetGroup) current.add(presetGroup);
  const openGroups = groups.filter(g => groupState(g).key !== 'done' || current.has(g.id));

  return new Promise(resolve => modal({
    title: isNew ? 'תלמיד/ה חדש/ה' : `עריכה: ${k.name}`,
    body: `<form class="form" id="kid-edit">
      <div class="form-row">
        <label>שם<input name="name" value="${esc(k.name)}" required></label>
        <label>גן / כיתה<input name="grade" value="${esc(k.grade)}"></label>
      </div>
      <div class="form-row">
        <label>ישוב<input name="city" value="${esc(k.city)}" required></label>
        <label>בית ספר / גן<input name="school" value="${esc(k.school)}" required></label>
      </div>
      ${own ? `<div class="form-row">
        <label>שם ההורה / איש קשר<input name="contact_name" value="${esc(k.contact_name)}"></label>
        <label>טלפון<input name="contact_phone" type="tel" value="${esc(k.contact_phone)}"></label>
      </div>` : `<p class="muted small" style="margin:0">הורה: ${esc(k.parent?.full_name)} · ${esc(k.parent?.phone)}</p>`}
      <label>הערות <span class="hint">רק את רואה</span><textarea name="notes" style="min-height:70px">${esc(k.notes)}</textarea></label>
      ${openGroups.length ? `<div><span class="field-label">קבוצות</span>
        ${openGroups.map(g => `<label class="inline"><input type="checkbox" name="g_${g.id}" ${current.has(g.id) ? 'checked' : ''}> ${esc(g.name)} <span class="muted small">${groupDates(g)}</span></label>`).join('')}</div>` : ''}
    </form>`,
    actions: [
      { label: 'שמירה', onClick: async el => {
        const form = $('#kid-edit', el);
        if (!form.reportValidity()) return false;
        const f = formData(form);
        const data = { name: f.name.trim(), grade: f.grade.trim() || null, city: f.city.trim(), school: f.school.trim(), notes: f.notes.trim() || null };
        if (own) Object.assign(data, { contact_name: f.contact_name.trim() || null, contact_phone: f.contact_phone.trim() || null });
        let kid = k;
        if (isNew) kid = await api.adminAddChild(data); else await api.updateChild(k.id, data);
        const mem = byKid[k.id] || [];
        for (const g of openGroups) {
          const want = !!f[`g_${g.id}`], has = mem.find(m => m.group_id === g.id);
          if (want && !has) await api.addGroupMember(g.id, kid.id);
          if (!want && has) await api.removeMember(has.id);
        }
        toast(isNew ? 'התלמיד/ה נוסף/ה' : 'נשמר');
        studentsCache = null; renderStudents(); renderGroups(); resolve(true);
      } },
      ...(!isNew && own ? [{ label: 'מחיקה', cls: 'btn-danger', onClick: async () => {
        if (!await confirmBox(`למחוק את ${k.name}? גם השיוך לקבוצות יימחק.`, 'מחיקה')) return false;
        await api.deleteChild(k.id); toast('נמחק'); studentsCache = null; renderStudents(); renderGroups(); resolve(true);
      } }] : []),
      { label: 'ביטול', cls: 'btn-ghost', onClick: () => resolve(false) },
    ],
  }));
}

// ================= קבוצות =================
// רק מורן פותחת קבוצות, קובעת להן תאריך התחלה וסיום ומצרפת תלמידים.

$('#new-group').onclick = () => groupModal();
$$('#group-filter [data-gf]').forEach(b => b.onclick = () => {
  groupFilter = b.dataset.gf;
  $$('#group-filter [data-gf]').forEach(x => x.classList.toggle('active', x === b));
  renderGroups();
});

async function renderGroups() {
  const all = await api.groups();
  const order = { active: 0, soon: 1, done: 2 };
  const groups = all
    .filter(g => groupFilter === 'all' || (groupFilter === 'done') === (groupState(g).key === 'done'))
    .sort((a, b) => order[groupState(a).key] - order[groupState(b).key] || (a.start_date || '').localeCompare(b.start_date || ''));
  const data = await Promise.all(groups.map(async g => ({ g, members: await api.groupMembers(g.id), posts: await api.groupPosts(g.id) })));
  $('#groups').innerHTML = data.length ? `<div class="cards">${data.map(({ g, members, posts }) => {
    const st = groupState(g);
    return `<article class="card">
      <div class="note-head"><h3 style="margin:0">${esc(g.name)}</h3><span class="badge ${st.cls}">${st.label}</span></div>
      ${groupDates(g) ? `<p class="muted" style="margin:.3rem 0">${groupDates(g)}</p>` : '<p class="muted small" style="margin:.3rem 0">לא נקבעו תאריכים</p>'}
      ${g.schedule_text ? `<p class="muted" style="margin:.3rem 0">${esc(g.schedule_text)}</p>` : ''}
      <p style="margin:.6rem 0 .3rem"><b>${members.length}${g.capacity ? `/${g.capacity}` : ''} תלמידים</b> · ${posts.length} עדכונים</p>
      <div style="margin-bottom:.8rem">${members.map(m => `<span class="badge badge-blue">${esc(m.child?.name)}</span>`).join(' ') || '<span class="muted small">עוד אין תלמידים בקבוצה</span>'}</div>
      <div class="btn-row"><button class="btn btn-sm" data-open="${g.id}">תלמידים ועדכונים</button>
        <button class="btn btn-sm btn-ghost" data-edit="${g.id}">שינוי שם ותאריכים</button></div>
    </article>`;
  }).join('')}</div>` : `<div class="empty">${all.length ? 'אין קבוצות בתצוגה הזו.' : 'עוד אין קבוצות. אפשר ליצור את הראשונה.'}</div>`;

  $$('#groups [data-open]').forEach(b => b.onclick = () => groupManage(all.find(g => g.id === b.dataset.open)));
  $$('#groups [data-edit]').forEach(b => b.onclick = () => groupModal(all.find(g => g.id === b.dataset.edit)));
}

function groupModal(g = {}) {
  const m = modal({
    title: g.id ? 'עריכת קבוצה' : 'קבוצה חדשה', wide: true,
    body: `<form class="form" id="group-form">
      <label>שם הקבוצה<input name="name" value="${esc(g.name)}" required></label>
      <div><span class="field-label">תאריכי הקבוצה</span><div id="group-dates"></div></div>
      <label>מועד קבוע<input name="schedule_text" value="${esc(g.schedule_text)}" placeholder="למשל: ימי שלישי 16:00–17:00"></label>
      <label>תיאור <span class="hint">ההורים של התלמידים בקבוצה יראו אותו</span><textarea name="description" style="min-height:90px">${esc(g.description)}</textarea></label>
      <label>מספר מקומות <span class="hint">לא חובה</span><input type="number" name="capacity" min="1" value="${esc(g.capacity ?? '')}"></label>
    </form>`,
    actions: [
      { label: 'שמירה', onClick: async el => {
        const form = $('#group-form', el);
        if (!form.reportValidity()) return false;
        const f = formData(form);
        if (!f.start_date || !f.end_date) { toast('צריך לבחור ביומן תאריך התחלה ותאריך סיום', 'err'); return false; }
        if (f.end_date < f.start_date) { toast('תאריך הסיום לפני תאריך ההתחלה', 'err'); return false; }
        await api.saveGroup({ ...(g.id ? { id: g.id } : {}), name: f.name.trim(), start_date: f.start_date, end_date: f.end_date,
          schedule_text: f.schedule_text.trim() || null, description: f.description.trim() || null, capacity: +f.capacity || null, is_open: false });
        toast('נשמר'); studentsCache = null; renderGroups();
      } },
      ...(g.id ? [{ label: 'מחיקת הקבוצה', cls: 'btn-danger', onClick: async () => {
        if (!await confirmBox('למחוק את הקבוצה, כולל כל העדכונים שפורסמו בה? התלמידים עצמם לא יימחקו.', 'מחיקה')) return false;
        await api.deleteGroup(g.id); toast('הקבוצה נמחקה'); studentsCache = null; renderGroups();
      } }] : []),
      { label: 'ביטול', cls: 'btn-ghost' },
    ],
  });
  rangeCalendar($('#group-dates', m.el), { start: g.start_date || '', end: g.end_date || '' });
}

async function groupManage(g) {
  const [members, posts, kids] = await Promise.all([api.groupMembers(g.id), api.groupPosts(g.id), api.allChildren()]);
  const outside = kids.filter(k => !members.some(m => m.child_id === k.id));
  const full = g.capacity && members.length >= g.capacity;
  const m = modal({
    title: g.name, wide: true,
    body: `
      <div class="btn-row" style="justify-content:space-between;margin-top:-.4rem">
        <p class="muted" style="margin:0">${groupDates(g)}${g.schedule_text ? ` · ${esc(g.schedule_text)}` : ''}</p>
        <button class="btn btn-xs btn-ghost" id="edit-group-btn">שינוי שם ותאריכים</button></div>
      <h4>תלמידים בקבוצה (${members.length}${g.capacity ? `/${g.capacity}` : ''})</h4>
      <div class="list">${members.map(x => {
        const c = x.child || {};
        const contact = kidContact({ ...c, parent: c.parent });
        return `<div class="row">
        <div class="row-main"><b>${esc(c.name)}</b>
          <span class="muted small">${[c.grade, c.city, c.school].filter(Boolean).map(esc).join(' · ')}</span>
          <span class="muted small">${esc(contact.name || '')}${contact.phone ? ` · ${esc(contact.phone)}` : ''}</span></div>
        <div class="btn-row">${x.status === 'pending' ? `<button class="btn btn-xs btn-sage" data-approve="${x.id}">אישור</button>` : ''}
          <button class="btn-link small" data-remove="${x.id}">הסרה מהקבוצה</button></div></div>`;
      }).join('') || '<p class="muted">עוד אין תלמידים בקבוצה.</p>'}</div>
      ${full ? '<p class="muted small">הקבוצה מלאה לפי מספר המקומות שהגדרת. אפשר להוסיף בכל זאת.</p>' : ''}
      <div class="btn-row" style="margin-top:.8rem">
        ${outside.length ? `<select id="add-member" style="width:auto">${outside.map(k => `<option value="${k.id}">${esc(k.name)}${k.city ? ` · ${esc(k.city)}` : ''}${k.school ? ` · ${esc(k.school)}` : ''}</option>`).join('')}</select>
        <button class="btn btn-sm btn-ghost" id="add-member-btn">הוספה לקבוצה</button>` : ''}
        <button class="btn btn-sm btn-sage" id="new-member-btn">+ תלמיד/ה חדש/ה לקבוצה</button>
      </div>

      <h4 style="margin-top:1.6rem">פרסום עדכון לקבוצה</h4>
      <form class="form" id="post-form">
        <label>כותרת<input name="title" placeholder="למשל: סיכום מפגש 4"></label>
        <label>תוכן<textarea name="content" required></textarea></label>
        <button class="btn btn-sm">פרסום לכל הורי הקבוצה</button>
      </form>

      <h4 style="margin-top:1.6rem">עדכונים שפורסמו</h4>
      <div class="timeline">${posts.map(p => `<div class="note"><div class="note-head"><h4>${esc(p.title || 'עדכון')}</h4>
        <span class="muted small">${fmtDate(p.created_at)} <button class="btn-link small" data-delpost="${p.id}">מחיקה</button></span></div>
        <div class="note-body">${paragraphs(p.content)}</div></div>`).join('') || '<p class="muted">עוד לא פורסמו עדכונים.</p>'}</div>`,
  });
  const reopen = () => { m.close(); studentsCache = null; groupManage(g); renderGroups(); };
  $$('[data-approve]', m.el).forEach(b => b.onclick = async () => { await run(() => api.setMemberStatus(b.dataset.approve, 'approved'), 'אושר'); reopen(); });
  $$('[data-remove]', m.el).forEach(b => b.onclick = async () => {
    if (!await confirmBox('להסיר את התלמיד/ה מהקבוצה?', 'הסרה')) return;
    await run(() => api.removeMember(b.dataset.remove), 'הוסר/ה מהקבוצה'); reopen();
  });
  $('#add-member-btn', m.el)?.addEventListener('click', async () => { await run(() => api.addGroupMember(g.id, $('#add-member', m.el).value), 'נוסף/ה לקבוצה'); reopen(); });
  $('#edit-group-btn', m.el).onclick = () => { m.close(); groupModal(g); };
  $('#new-member-btn', m.el).onclick = async () => { m.close(); studentsCache = null; await studentModal({}, g.id); groupManage(g); };
  $$('[data-delpost]', m.el).forEach(b => b.onclick = async () => {
    if (!await confirmBox('למחוק את העדכון?', 'מחיקה')) return;
    await run(() => api.deleteGroupPost(b.dataset.delpost), 'נמחק'); reopen();
  });
  $('#post-form', m.el).onsubmit = async e => {
    e.preventDefault();
    const f = formData(e.target);
    await run(() => api.addGroupPost({ group_id: g.id, title: f.title.trim() || null, content: f.content.trim() }), 'העדכון פורסם');
    reopen();
  };
}

// ================= הגדרות =================

async function renderSettings() {
  const s = await api.getSettings();
  const form = $('#settings-form');
  ['lesson_price', 'bit_link', 'paybox_link', 'phone', 'whatsapp', 'email', 'instagram', 'facebook'].forEach(k => form[k].value = s[k] ?? '');
}

$('#settings-form').onsubmit = async e => {
  e.preventDefault();
  const f = formData(e.target);
  f.lesson_price = f.lesson_price === '' ? null : +f.lesson_price;
  await run(() => api.updateSettings(f), 'ההגדרות נשמרו');
};

// ================= תכנים באתר =================

$('#new-article').onclick = () => articleModal();

async function renderArticles() {
  const list = await api.articles();
  $('#articles').innerHTML = list.map(a => `<div class="row">
    <div class="row-main"><b class="with-icon"><span class="mini-icon">${articleIcon(a.emoji)}</span>${esc(a.title)}</b>
      <span class="muted small">${fmtDate(a.created_at)} · ${a.published ? 'מפורסם' : 'טיוטה'}</span></div>
    <div class="btn-row"><a class="btn btn-xs btn-ghost" href="blog.html?id=${encodeURIComponent(a.id)}" target="_blank">צפייה</a>
      <button class="btn btn-xs" data-edit-art="${a.id}">עריכה</button></div></div>`).join('')
    || '<div class="empty">עוד אין תכנים. זה המקום לכתוב על מה שקורה בכיתה, פרויקטים וטיפים להורים.</div>';
  $$('#articles [data-edit-art]').forEach(b => b.onclick = () => articleModal(list.find(a => a.id === b.dataset.editArt)));
}

function articleModal(a = {}) {
  modal({
    title: a.id ? 'עריכת תוכן' : 'תוכן חדש', wide: true,
    body: `<form class="form" id="art-form">
      <label>כותרת<input name="title" value="${esc(a.title)}" required></label>
      <div><span class="field-label">אייקון</span>
        <div class="icon-picker">${Object.entries(ICONS).map(([k, ic]) => `<label title="${ic.label}">
          <input type="radio" name="emoji" value="${k}" ${iconKey(a.emoji) === k ? 'checked' : ''}><span class="card-icon bg-sand">${ic.svg}</span></label>`).join('')}</div></div>
      <label>תקציר <span class="hint">משפט אחד שיופיע בכרטיס</span><input name="summary" value="${esc(a.summary)}"></label>
      <label>התוכן <span class="hint">שורה ריקה מתחילה פסקה חדשה</span><textarea name="body" style="min-height:260px" required>${esc(a.body)}</textarea></label>
      <label class="inline"><input type="checkbox" name="published" ${a.published !== false ? 'checked' : ''}> לפרסם באתר (בלי סימון, נשמר כטיוטה)</label>
    </form>`,
    actions: [
      { label: 'שמירה', onClick: async el => {
        const form = $('#art-form', el);
        if (!form.reportValidity()) return false;
        const f = formData(form);
        await api.saveArticle({ ...(a.id ? { id: a.id } : {}), emoji: f.emoji || 'sprout', title: f.title.trim(), summary: f.summary.trim() || null, body: f.body.trim(), published: !!f.published });
        toast('נשמר'); renderArticles();
      } },
      ...(a.id ? [{ label: 'מחיקה', cls: 'btn-danger', onClick: async () => {
        if (!await confirmBox('למחוק את התוכן מהאתר?', 'מחיקה')) return false;
        await api.deleteArticle(a.id); toast('נמחק'); renderArticles();
      } }] : []),
      { label: 'ביטול', cls: 'btn-ghost' },
    ],
  });
}
