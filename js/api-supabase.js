import { SUPABASE_URL, SUPABASE_ANON_KEY, CONTACT_DEFAULTS } from './config.js';
const { createClient } = await import('https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm');

const sb = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const MESSAGES = {
  'invalid login credentials': 'מייל או סיסמה שגויים',
  'user already registered': 'כבר קיים חשבון עם המייל הזה. אפשר להיכנס בלשונית "כניסה"',
  'email not confirmed': 'צריך לאשר את המייל לפני הכניסה (בדקו את תיבת הדואר, גם בספאם)',
  'password should be at least 6 characters': 'הסיסמה צריכה להיות לפחות 6 תווים',
  'email rate limit exceeded': 'נשלחו יותר מדי מיילים בזמן קצר. נסו שוב בעוד שעה, או פנו למורן',
  'over_email_send_rate_limit': 'נשלחו יותר מדי מיילים בזמן קצר. נסו שוב בעוד שעה, או פנו למורן',
  'unable to validate email address: invalid format': 'כתובת המייל לא תקינה',
  'failed to fetch': 'אין חיבור לשרת. בדקו את החיבור לאינטרנט ונסו שוב',
};
function ok({ data, error }) {
  if (error) {
    const key = String(error.message || '').toLowerCase();
    const hit = MESSAGES[key] || MESSAGES[String(error.code || '').toLowerCase()]
      || Object.entries(MESSAGES).find(([k]) => key.includes(k))?.[1];
    throw new Error(hit || error.message);
  }
  return data;
}
async function uid() {
  const { data } = await sb.auth.getSession();
  return data.session?.user.id;
}
const byStart = (a, b) => new Date(a.slot.starts_at) - new Date(b.slot.starts_at);

export const api = {
  mode: 'supabase',

  // ---- כניסה והרשמה ----
  async session() {
    const { data } = await sb.auth.getSession();
    if (!data.session) return null;
    const profile = ok(await sb.from('profiles').select('*').eq('id', data.session.user.id).single());
    return { user: data.session.user, profile };
  },
  async signIn(email, password) {
    ok(await sb.auth.signInWithPassword({ email, password }));
  },
  async signUp({ email, password, full_name, phone, children }) {
    const r = ok(await sb.auth.signUp({
      email, password,
      options: { data: { full_name, phone, children }, emailRedirectTo: location.origin + location.pathname.replace(/[^/]*$/, 'login.html') },
    }));
    return { needsConfirm: !r.session };
  },
  async signOut() { await sb.auth.signOut(); },
  async resetPassword(email) {
    ok(await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname.replace(/[^/]*$/, 'login.html') }));
  },

  // ---- הגדרות (פומבי) ----
  async getSettings() {
    const s = ok(await sb.from('settings').select('*').eq('id', 1).maybeSingle()) || {};
    for (const [k, v] of Object.entries(CONTACT_DEFAULTS)) if (!s[k] && v) s[k] = v;
    return s;
  },
  async updateSettings(s) { ok(await sb.from('settings').update(s).eq('id', 1)); },

  // ---- תכנים (פומבי) ----
  async articles() {
    return ok(await sb.from('articles').select('*').order('created_at', { ascending: false }));
  },
  async article(id) { return ok(await sb.from('articles').select('*').eq('id', id).maybeSingle()); },
  async saveArticle(a) {
    if (a.id) ok(await sb.from('articles').update(a).eq('id', a.id));
    else ok(await sb.from('articles').insert(a));
  },
  async deleteArticle(id) { ok(await sb.from('articles').delete().eq('id', id)); },

  // ---- הורה ----
  async myChildren() {
    return ok(await sb.from('children').select('*').eq('parent_id', await uid()).order('created_at'));
  },
  async addChild(c) { ok(await sb.from('children').insert({ ...c, parent_id: await uid() })); },
  async updateChild(id, c) { ok(await sb.from('children').update(c).eq('id', id)); },
  async updateProfile(p) { ok(await sb.from('profiles').update(p).eq('id', await uid())); },
  async availableSlots(from, to) {
    return ok(await sb.rpc('available_slots', { p_from: from.toISOString(), p_to: to.toISOString() }));
  },
  async bookSlot(slotId, childId) { return ok(await sb.rpc('book_slot', { p_slot: slotId, p_child: childId })); },
  async myBookings() {
    const rows = ok(await sb.from('bookings').select('*, slot:slots(*), child:children(*)').eq('parent_id', await uid()));
    return rows.sort(byStart);
  },
  async cancelBooking(id) { ok(await sb.rpc('cancel_booking', { p_booking: id })); },
  async reportPayment(id) { ok(await sb.rpc('report_payment', { p_booking: id })); },
  async notesForChild(childId) {
    return ok(await sb.from('lesson_notes').select('*').eq('child_id', childId)
      .order('lesson_date', { ascending: false }).order('created_at', { ascending: false }));
  },
  async groups() { return ok(await sb.from('groups').select('*').order('created_at')); },
  async myMemberships() {
    return ok(await sb.from('group_members').select('*, child:children(*)').order('created_at'));
  },
  async groupPosts(groupId) {
    return ok(await sb.from('group_posts').select('*').eq('group_id', groupId).order('created_at', { ascending: false }));
  },

  // ---- מנהלת ----
  async parents() {
    return ok(await sb.from('profiles').select('*, children(*)').eq('role', 'parent').order('created_at', { ascending: false }));
  },
  async setParentStatus(id, status) { ok(await sb.from('profiles').update({ status }).eq('id', id)); },
  async allChildren() {
    return ok(await sb.from('children').select('*, parent:profiles(full_name, phone, status, role)').order('name'));
  },
  async slotsRange(from, to) {
    return ok(await sb.from('slots')
      .select('*, bookings(*, child:children(name), parent:profiles(full_name, phone))')
      .gte('starts_at', from.toISOString()).lt('starts_at', to.toISOString()).order('starts_at'));
  },
  async createSlots(list) { ok(await sb.from('slots').insert(list)); },
  async deleteSlot(id) { ok(await sb.from('slots').delete().eq('id', id)); },
  async allBookings() {
    const rows = ok(await sb.from('bookings')
      .select('*, slot:slots(*), child:children(name), parent:profiles(full_name, phone)').eq('status', 'booked'));
    return rows.sort(byStart).reverse();
  },
  async setPayment(id, payment_status) { ok(await sb.from('bookings').update({ payment_status }).eq('id', id)); },
  async adminCancelBooking(id) { ok(await sb.from('bookings').update({ status: 'cancelled' }).eq('id', id)); },
  async addNote(n) { ok(await sb.from('lesson_notes').insert(n)); },
  async deleteNote(id) { ok(await sb.from('lesson_notes').delete().eq('id', id)); },
  async saveGroup(g) {
    if (g.id) ok(await sb.from('groups').update(g).eq('id', g.id));
    else ok(await sb.from('groups').insert(g));
  },
  async deleteGroup(id) { ok(await sb.from('groups').delete().eq('id', id)); },
  async allMemberships() { return ok(await sb.from('group_members').select('*, group:groups(id, name, start_date, end_date)')); },
  // תלמיד שמורן מוסיפה בעצמה: משויך לחשבון שלה, עם פרטי איש קשר
  async adminAddChild(c) {
    const r = ok(await sb.from('children').insert({ ...c, parent_id: await uid() }).select().single());
    return r;
  },
  async deleteChild(id) { ok(await sb.from('children').delete().eq('id', id)); },
  async groupMembers(groupId) {
    return ok(await sb.from('group_members')
      .select('*, child:children(*, parent:profiles(full_name, phone, role))').eq('group_id', groupId).order('created_at'));
  },
  async addGroupMember(groupId, childId) {
    ok(await sb.from('group_members').insert({ group_id: groupId, child_id: childId, status: 'approved' }));
  },
  async setMemberStatus(id, status) { ok(await sb.from('group_members').update({ status }).eq('id', id)); },
  async removeMember(id) { ok(await sb.from('group_members').delete().eq('id', id)); },
  async addGroupPost(p) { ok(await sb.from('group_posts').insert(p)); },
  async deleteGroupPost(id) { ok(await sb.from('group_posts').delete().eq('id', id)); },
};
