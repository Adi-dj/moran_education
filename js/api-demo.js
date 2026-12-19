// מצב הדגמה: אותו ממשק כמו api-supabase.js, אבל הנתונים נשמרים ב-localStorage של הדפדפן.
// מיועד רק לראות ולדייק את האתר לפני החיבור ל-Supabase.

const KEY = 'moran_demo_v3';
const SESSION = 'moran_demo_session';
const id = () => Math.random().toString(36).slice(2, 10);
const wait = () => new Promise(r => setTimeout(r, 120));

function seed() {
  const now = new Date();
  const day = (offset, h, m = 0) => {
    const d = new Date(now); d.setDate(d.getDate() + offset); d.setHours(h, m, 0, 0); return d.toISOString();
  };
  const today = now.toISOString().slice(0, 10);
  const daysAgo = n => { const d = new Date(now); d.setDate(d.getDate() - n); return d.toISOString().slice(0, 10); };

  const slots = [];
  for (let o = -7; o <= 14; o++) {
    const wd = new Date(now.getTime() + o * 864e5).getDay();
    if (wd === 5 || wd === 6) continue;
    [15, 16, 17].forEach(h => slots.push({ id: id(), starts_at: day(o, h), duration_min: 45, capacity: 1, title: null }));
    if (wd === 2) slots.push({ id: id(), starts_at: day(o, 18), duration_min: 60, capacity: 4, title: 'קבוצה קטנה – קריאה' });
  }
  const future = slots.filter(s => new Date(s.starts_at) > now);
  const past = slots.filter(s => new Date(s.starts_at) < now);

  return {
    users: [
      { id: 'admin', email: 'moran@demo.co.il', password: '123456', full_name: 'מורן אליהו', phone: '050-0000000', role: 'admin', status: 'approved', created_at: daysAgo(90) },
      { id: 'p1', email: 'dana@demo.co.il', password: '123456', full_name: 'דנה כהן', phone: '052-1111111', role: 'parent', status: 'approved', created_at: daysAgo(30) },
      { id: 'p2', email: 'yossi@demo.co.il', password: '123456', full_name: 'יוסי לוי', phone: '054-2222222', role: 'parent', status: 'pending', created_at: daysAgo(1) },
    ],
    children: [
      { id: 'c1', parent_id: 'p1', name: 'נועה', grade: 'גן חובה', city: 'מודיעין', school: 'גן רימון', notes: '', created_at: daysAgo(30) },
      { id: 'c2', parent_id: 'p1', name: 'איתי', grade: 'כיתה ב׳', city: 'מודיעין', school: 'בי"ס הדקל', notes: '', created_at: daysAgo(30) },
      { id: 'c3', parent_id: 'p2', name: 'מאיה', grade: 'גן חובה', city: 'שוהם', school: 'גן תאנה', notes: '', created_at: daysAgo(1) },
    ],
    slots,
    bookings: [
      { id: id(), slot_id: past[0].id, child_id: 'c2', parent_id: 'p1', status: 'booked', payment_status: 'confirmed', price: 150, created_at: daysAgo(10) },
      { id: id(), slot_id: past[4].id, child_id: 'c2', parent_id: 'p1', status: 'booked', payment_status: 'reported', price: 150, created_at: daysAgo(6) },
      { id: id(), slot_id: future[2].id, child_id: 'c2', parent_id: 'p1', status: 'booked', payment_status: 'unpaid', price: 150, created_at: daysAgo(1) },
    ],
    lesson_notes: [
      { id: id(), child_id: 'c2', lesson_date: daysAgo(7), title: 'צלילי תנועות', content: 'עבדנו על הבחנה בין קמץ לפתח בתוך מילים. איתי קרא 12 מילים חדשות בשטף, ונהנה מאוד ממשחק הקלפים.', homework: 'לקרוא יחד את כרטיסיות המילים, 5 דקות ביום.', created_at: daysAgo(7) },
      { id: id(), child_id: 'c2', lesson_date: daysAgo(3), title: 'הבנת הנקרא', content: 'קראנו סיפור קצר וענינו על שאלות "מי? מה? איפה?". רואים שיפור יפה בריכוז.', homework: 'לפני השינה: לשאול על הסיפור שקראתם שאלה אחת של "למה?".', created_at: daysAgo(3) },
    ],
    groups: [
      { id: 'g1', name: 'מוכנות לכיתה א׳ – קבוצת בוקר', description: 'קבוצה של עד 5 ילדים בגן חובה: מודעות פונולוגית, מוטוריקה עדינה וכישורי למידה.', schedule_text: 'ימי שלישי 16:00–17:00', start_date: daysAgo(40).slice(0, 10), end_date: daysAgo(-120).slice(0, 10), capacity: 5, is_open: true, created_at: daysAgo(40) },
      { id: 'g2', name: 'חיזוק קריאה – כיתות א׳–ב׳', description: 'קבוצה קטנה לחיזוק שטף קריאה והבנת הנקרא.', schedule_text: 'ימי חמישי 17:00–18:00', start_date: daysAgo(-14).slice(0, 10), end_date: daysAgo(-100).slice(0, 10), capacity: 4, is_open: true, created_at: daysAgo(20) },
    ],
    group_members: [
      { id: 'm1', group_id: 'g1', child_id: 'c1', status: 'approved', created_at: daysAgo(20) },
    ],
    group_posts: [
      { id: id(), group_id: 'g1', title: 'סיכום מפגש 3', content: 'היום שיחקנו במשחקי חריזה וגזרנו צורות. בבית אפשר להמשיך עם משחק "מה מתחרז עם...".', created_at: new Date(now - 2 * 864e5).toISOString() },
    ],
    settings: { lesson_price: 150, bit_link: 'https://example.com/bit', paybox_link: 'https://example.com/paybox', phone: '050-0000000', whatsapp: '972500000000', email: 'moran@example.com', facebook: 'https://facebook.com/', instagram: 'https://instagram.com/' },
    articles: [
      { id: 'a1', title: 'למה משחק הוא הדרך הכי טובה ללמוד לקרוא', emoji: 'puzzle', summary: 'על משחקי חריזה, קלפים וצחוק, ולמה הם עושים יותר ממחברת עבודה.', body: 'כשילד משחק, הוא לא מפחד לטעות.\n\nבשיעורים שלי כמעט כל תרגול מתחיל כמשחק: חריזה, זיכרון, קלפי הברות. כך הילד חוזר על אותה מיומנות עשרות פעמים, בלי להרגיש שהוא "מתרגל".\n\nבבית אפשר לעשות את אותו הדבר בדרך לגן: "מה מתחרז עם בית?"', published: true, created_at: daysAgo(12) },
      { id: 'a2', title: 'חינוך כדרך חיים: מה למדנו מהמטבח', emoji: 'carrot', summary: 'פרויקט האוכל שהובלתי, ומה הוא לימד אותי על למידה מחוץ לכיתה.', body: 'כאן יבוא הסיפור של מורן על הפרויקט.', published: true, created_at: daysAgo(30) },
    ],
    today,
  };
}

function load() {
  let db = JSON.parse(localStorage.getItem(KEY) || 'null');
  if (!db) { db = seed(); save(db); }
  return db;
}
function save(db) { localStorage.setItem(KEY, JSON.stringify(db)); }
function me(db) {
  const uid = localStorage.getItem(SESSION);
  return db.users.find(u => u.id === uid) || null;
}
function requireMe(db) { const u = me(db); if (!u) throw new Error('צריך להתחבר'); return u; }
function requireApproved(db) {
  const u = requireMe(db);
  if (u.role !== 'admin' && u.status !== 'approved') throw new Error('החשבון עדיין לא אושר');
  return u;
}
function requireAdmin(db) { const u = requireMe(db); if (u.role !== 'admin') throw new Error('אין הרשאה'); return u; }
const pub = u => { const { password, ...rest } = u; return rest; };
const byStart = (a, b) => new Date(a.slot.starts_at) - new Date(b.slot.starts_at);

export const api = {
  mode: 'demo',
  resetDemo() { localStorage.removeItem(KEY); localStorage.removeItem(SESSION); },

  async session() {
    const db = load(); const u = me(db);
    return u ? { user: { id: u.id, email: u.email }, profile: pub(u) } : null;
  },
  async signIn(email, password) {
    await wait(); const db = load();
    const u = db.users.find(x => x.email.toLowerCase() === email.trim().toLowerCase() && x.password === password);
    if (!u) throw new Error('מייל או סיסמה שגויים');
    localStorage.setItem(SESSION, u.id);
  },
  async signUp({ email, password, full_name, phone, children }) {
    await wait(); const db = load();
    if (db.users.some(x => x.email.toLowerCase() === email.toLowerCase())) throw new Error('כבר קיים חשבון עם המייל הזה');
    if (password.length < 6) throw new Error('הסיסמה צריכה להיות לפחות 6 תווים');
    const u = { id: id(), email, password, full_name, phone, role: 'parent', status: 'pending', created_at: new Date().toISOString() };
    db.users.push(u);
    (children || []).filter(c => c.name).forEach(c => db.children.push({ id: id(), parent_id: u.id, name: c.name, grade: c.grade, city: c.city, school: c.school, notes: '', created_at: u.created_at }));
    save(db); localStorage.setItem(SESSION, u.id);
    return { needsConfirm: false };
  },
  async signOut() { localStorage.removeItem(SESSION); },
  async resetPassword() { await wait(); },

  async getSettings() { return { ...load().settings }; },
  async updateSettings(s) { const db = load(); requireAdmin(db); db.settings = { ...db.settings, ...s }; save(db); },

  // ---- תכנים ----
  async articles() {
    const db = load(); const u = me(db);
    return (db.articles || []).filter(a => a.published || u?.role === 'admin').sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  async article(aid) { return (await this.articles()).find(a => a.id === aid) || null; },
  async saveArticle(a) {
    const db = load(); requireAdmin(db); db.articles ||= [];
    if (a.id) Object.assign(db.articles.find(x => x.id === a.id), a);
    else db.articles.push({ id: id(), created_at: new Date().toISOString(), ...a });
    save(db);
  },
  async deleteArticle(aid) { const db = load(); requireAdmin(db); db.articles = db.articles.filter(a => a.id !== aid); save(db); },

  // ---- הורה ----
  async myChildren() { const db = load(); const u = requireMe(db); return db.children.filter(c => c.parent_id === u.id); },
  async addChild(c) { const db = load(); const u = requireMe(db); db.children.push({ id: id(), parent_id: u.id, notes: '', created_at: new Date().toISOString(), ...c }); save(db); },
  async updateChild(cid, c) {
    const db = load(); const u = requireMe(db); const k = db.children.find(x => x.id === cid);
    if (!k || (u.role !== 'admin' && k.parent_id !== u.id)) throw new Error('אין הרשאה');
    Object.assign(k, c); save(db);
  },
  async updateProfile(p) { const db = load(); const u = requireMe(db); Object.assign(u, { full_name: p.full_name ?? u.full_name, phone: p.phone ?? u.phone }); save(db); },
  async availableSlots(from, to) {
    await wait(); const db = load(); requireApproved(db);
    const start = Math.max(from.getTime(), Date.now());
    return db.slots
      .filter(s => { const t = new Date(s.starts_at).getTime(); return t >= start && t < to.getTime(); })
      .map(s => ({ ...s, booked: db.bookings.filter(b => b.slot_id === s.id && b.status === 'booked').length }))
      .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at));
  },
  async bookSlot(slotId, childId) {
    await wait(); const db = load(); const u = requireApproved(db);
    if (!db.children.some(c => c.id === childId && c.parent_id === u.id)) throw new Error('הילד לא משויך לחשבון');
    const s = db.slots.find(x => x.id === slotId);
    if (!s) throw new Error('החלון לא קיים');
    if (new Date(s.starts_at) <= new Date()) throw new Error('החלון כבר עבר');
    const taken = db.bookings.filter(b => b.slot_id === slotId && b.status === 'booked');
    if (taken.length >= s.capacity) throw new Error('החלון כבר מלא');
    const existing = db.bookings.find(b => b.slot_id === slotId && b.child_id === childId);
    if (existing && existing.status === 'booked') throw new Error('הילד כבר רשום לשיעור הזה');
    if (existing) Object.assign(existing, { status: 'booked', payment_status: 'unpaid', price: db.settings.lesson_price });
    else db.bookings.push({ id: id(), slot_id: slotId, child_id: childId, parent_id: u.id, status: 'booked', payment_status: 'unpaid', price: db.settings.lesson_price, created_at: new Date().toISOString() });
    save(db);
  },
  async myBookings() {
    const db = load(); const u = requireMe(db);
    return db.bookings.filter(b => b.parent_id === u.id).map(b => ({
      ...b, slot: db.slots.find(s => s.id === b.slot_id), child: db.children.find(c => c.id === b.child_id),
    })).filter(b => b.slot).sort(byStart);
  },
  async cancelBooking(bid) {
    const db = load(); const u = requireMe(db);
    const b = db.bookings.find(x => x.id === bid && x.parent_id === u.id);
    const s = b && db.slots.find(x => x.id === b.slot_id);
    if (!b || !s || new Date(s.starts_at) <= new Date()) throw new Error('אי אפשר לבטל את השיעור הזה');
    b.status = 'cancelled'; save(db);
  },
  async reportPayment(bid) {
    const db = load(); const u = requireMe(db);
    const b = db.bookings.find(x => x.id === bid && x.parent_id === u.id);
    if (b && b.payment_status === 'unpaid') { b.payment_status = 'reported'; save(db); }
  },
  async notesForChild(childId) {
    const db = load(); const u = requireMe(db);
    const child = db.children.find(c => c.id === childId);
    if (!child || (u.role !== 'admin' && child.parent_id !== u.id)) return [];
    return db.lesson_notes.filter(n => n.child_id === childId)
      .sort((a, b) => b.lesson_date.localeCompare(a.lesson_date) || b.created_at.localeCompare(a.created_at));
  },
  async groups() {
    const db = load(); const u = requireMe(db);
    if (u.role === 'admin') return db.groups;
    const mine = db.children.filter(c => c.parent_id === u.id).map(c => c.id);
    return db.groups.filter(g => db.group_members.some(m => m.group_id === g.id && mine.includes(m.child_id)));
  },
  async myMemberships() {
    const db = load(); const u = requireMe(db);
    const mine = db.children.filter(c => c.parent_id === u.id).map(c => c.id);
    return db.group_members.filter(m => mine.includes(m.child_id))
      .map(m => ({ ...m, child: db.children.find(c => c.id === m.child_id) }));
  },
  async groupPosts(groupId) {
    const db = load(); const u = requireMe(db);
    if (u.role !== 'admin') {
      const mine = db.children.filter(c => c.parent_id === u.id).map(c => c.id);
      if (!db.group_members.some(m => m.group_id === groupId && m.status === 'approved' && mine.includes(m.child_id))) return [];
    }
    return db.group_posts.filter(p => p.group_id === groupId).sort((a, b) => b.created_at.localeCompare(a.created_at));
  },

  // ---- מנהלת ----
  async parents() {
    const db = load(); requireAdmin(db);
    return db.users.filter(u => u.role === 'parent').map(u => ({ ...pub(u), children: db.children.filter(c => c.parent_id === u.id) }))
      .sort((a, b) => b.created_at.localeCompare(a.created_at));
  },
  async setParentStatus(pid, status) { const db = load(); requireAdmin(db); db.users.find(u => u.id === pid).status = status; save(db); },
  async allChildren() {
    const db = load(); requireAdmin(db);
    return db.children.map(c => { const p = db.users.find(u => u.id === c.parent_id); return { ...c, parent: { full_name: p.full_name, phone: p.phone, status: p.status, role: p.role } }; })
      .sort((a, b) => a.name.localeCompare(b.name, 'he'));
  },
  async slotsRange(from, to) {
    const db = load(); requireAdmin(db);
    return db.slots.filter(s => { const t = new Date(s.starts_at); return t >= from && t < to; })
      .sort((a, b) => new Date(a.starts_at) - new Date(b.starts_at))
      .map(s => ({
        ...s,
        bookings: db.bookings.filter(b => b.slot_id === s.id).map(b => ({
          ...b, child: { name: db.children.find(c => c.id === b.child_id)?.name }, parent: pub(db.users.find(u => u.id === b.parent_id)),
        })),
      }));
  },
  async createSlots(list) { const db = load(); requireAdmin(db); list.forEach(s => db.slots.push({ id: id(), capacity: 1, title: null, ...s })); save(db); },
  async deleteSlot(sid) { const db = load(); requireAdmin(db); db.slots = db.slots.filter(s => s.id !== sid); db.bookings = db.bookings.filter(b => b.slot_id !== sid); save(db); },
  async allBookings() {
    const db = load(); requireAdmin(db);
    return db.bookings.filter(b => b.status === 'booked').map(b => ({
      ...b, slot: db.slots.find(s => s.id === b.slot_id), child: { name: db.children.find(c => c.id === b.child_id)?.name },
      parent: pub(db.users.find(u => u.id === b.parent_id)),
    })).filter(b => b.slot).sort(byStart).reverse();
  },
  async setPayment(bid, payment_status) { const db = load(); requireAdmin(db); db.bookings.find(b => b.id === bid).payment_status = payment_status; save(db); },
  async adminCancelBooking(bid) { const db = load(); requireAdmin(db); db.bookings.find(b => b.id === bid).status = 'cancelled'; save(db); },
  async addNote(n) { const db = load(); requireAdmin(db); db.lesson_notes.push({ id: id(), created_at: new Date().toISOString(), ...n }); save(db); },
  async deleteNote(nid) { const db = load(); requireAdmin(db); db.lesson_notes = db.lesson_notes.filter(n => n.id !== nid); save(db); },
  async saveGroup(g) {
    const db = load(); requireAdmin(db);
    if (g.id) Object.assign(db.groups.find(x => x.id === g.id), g);
    else db.groups.push({ id: id(), created_at: new Date().toISOString(), is_open: true, ...g });
    save(db);
  },
  async deleteGroup(gid) {
    const db = load(); requireAdmin(db);
    db.groups = db.groups.filter(g => g.id !== gid);
    db.group_members = db.group_members.filter(m => m.group_id !== gid);
    db.group_posts = db.group_posts.filter(p => p.group_id !== gid);
    save(db);
  },
  async allMemberships() {
    const db = load(); requireAdmin(db);
    return db.group_members.map(m => ({ ...m, group: db.groups.find(g => g.id === m.group_id) }));
  },
  async adminAddChild(c) {
    const db = load(); const u = requireAdmin(db);
    const k = { id: id(), parent_id: u.id, notes: '', created_at: new Date().toISOString(), ...c };
    db.children.push(k); save(db); return k;
  },
  async deleteChild(cid) {
    const db = load(); requireAdmin(db);
    db.children = db.children.filter(c => c.id !== cid);
    db.group_members = db.group_members.filter(m => m.child_id !== cid);
    save(db);
  },
  async groupMembers(gid) {
    const db = load(); requireAdmin(db);
    return db.group_members.filter(m => m.group_id === gid).map(m => {
      const c = db.children.find(x => x.id === m.child_id); const p = db.users.find(u => u.id === c.parent_id);
      return { ...m, child: { ...c, parent: { full_name: p.full_name, phone: p.phone, role: p.role } } };
    });
  },
  async addGroupMember(gid, cid) {
    const db = load(); requireAdmin(db);
    if (db.group_members.some(m => m.group_id === gid && m.child_id === cid)) throw new Error('הילד כבר בקבוצה');
    db.group_members.push({ id: id(), group_id: gid, child_id: cid, status: 'approved', created_at: new Date().toISOString() }); save(db);
  },
  async setMemberStatus(mid, status) { const db = load(); requireAdmin(db); db.group_members.find(m => m.id === mid).status = status; save(db); },
  async removeMember(mid) { const db = load(); requireAdmin(db); db.group_members = db.group_members.filter(m => m.id !== mid); save(db); },
  async addGroupPost(p) { const db = load(); requireAdmin(db); db.group_posts.push({ id: id(), created_at: new Date().toISOString(), ...p }); save(db); },
  async deleteGroupPost(pid) { const db = load(); requireAdmin(db); db.group_posts = db.group_posts.filter(p => p.id !== pid); save(db); },
};
