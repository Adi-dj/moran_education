-- =====================================================================
-- מורן אליהו – מבנה מסד הנתונים ב-Supabase
-- להריץ פעם אחת: Supabase → SQL Editor → New query → להדביק → Run
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- טבלאות ----------

create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  phone       text,
  email       text,
  role        text not null default 'parent' check (role in ('parent','admin')),
  status      text not null default 'pending' check (status in ('pending','approved','blocked')),
  created_at  timestamptz not null default now()
);

create table if not exists public.children (
  id          uuid primary key default gen_random_uuid(),
  parent_id   uuid not null references public.profiles(id) on delete cascade,
  name        text not null,
  grade       text,
  city        text,
  school      text,
  notes       text,
  -- תלמיד שמורן הוסיפה בעצמה (בלי חשבון הורה באתר): פרטי איש הקשר
  contact_name  text,
  contact_phone text,
  created_at  timestamptz not null default now()
);

-- זמינות של מורן: כל שורה היא חלון שיעור אחד
create table if not exists public.slots (
  id            uuid primary key default gen_random_uuid(),
  starts_at     timestamptz not null,
  duration_min  int not null default 45 check (duration_min > 0),
  capacity      int not null default 1 check (capacity > 0),
  title         text,
  created_at    timestamptz not null default now()
);
create index if not exists slots_starts_at_idx on public.slots(starts_at);

create table if not exists public.bookings (
  id              uuid primary key default gen_random_uuid(),
  slot_id         uuid not null references public.slots(id) on delete cascade,
  child_id        uuid not null references public.children(id) on delete cascade,
  parent_id       uuid not null references public.profiles(id) on delete cascade,
  status          text not null default 'booked' check (status in ('booked','cancelled')),
  payment_status  text not null default 'unpaid' check (payment_status in ('unpaid','reported','confirmed')),
  price           numeric,
  created_at      timestamptz not null default now(),
  unique (slot_id, child_id)
);

-- סיכום שיעור לכל ילד (ההיסטוריה נשמרת)
create table if not exists public.lesson_notes (
  id           uuid primary key default gen_random_uuid(),
  child_id     uuid not null references public.children(id) on delete cascade,
  lesson_date  date not null default current_date,
  title        text,
  content      text not null,
  homework     text,
  created_at   timestamptz not null default now()
);

-- תכנים באתר (בלוג): מורן כותבת, כולם קוראים
create table if not exists public.articles (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  summary     text,
  body        text not null,
  emoji       text,
  published   boolean not null default true,
  created_at  timestamptz not null default now()
);

create table if not exists public.groups (
  id             uuid primary key default gen_random_uuid(),
  name           text not null,
  description    text,
  schedule_text  text,
  start_date     date,
  end_date       date,
  capacity       int,
  is_open        boolean not null default true,
  created_at     timestamptz not null default now()
);

create table if not exists public.group_members (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups(id) on delete cascade,
  child_id    uuid not null references public.children(id) on delete cascade,
  status      text not null default 'pending' check (status in ('pending','approved')),
  created_at  timestamptz not null default now(),
  unique (group_id, child_id)
);

create table if not exists public.group_posts (
  id          uuid primary key default gen_random_uuid(),
  group_id    uuid not null references public.groups(id) on delete cascade,
  title       text,
  content     text not null,
  created_at  timestamptz not null default now()
);

create table if not exists public.settings (
  id            int primary key default 1 check (id = 1),
  lesson_price  numeric default 150,
  bit_link      text,
  paybox_link   text,
  phone         text,
  whatsapp      text,
  email         text,
  facebook      text,
  instagram     text
);
insert into public.settings (id) values (1) on conflict do nothing;

-- ---------- פונקציות עזר ----------

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and role = 'admin');
$$;

create or replace function public.is_approved() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from profiles where id = auth.uid() and (role = 'admin' or status = 'approved'));
$$;

create or replace function public.owns_child(p_child uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from children where id = p_child and parent_id = auth.uid());
$$;

-- יצירת פרופיל (וילדים) אוטומטית בהרשמה
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
declare c jsonb;
begin
  insert into profiles (id, full_name, phone, email)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', ''),
          new.raw_user_meta_data->>'phone',
          new.email);
  if jsonb_typeof(new.raw_user_meta_data->'children') = 'array' then
    for c in select * from jsonb_array_elements(new.raw_user_meta_data->'children') loop
      if coalesce(c->>'name', '') <> '' then
        insert into children (parent_id, name, grade, city, school)
        values (new.id, c->>'name', c->>'grade', c->>'city', c->>'school');
      end if;
    end loop;
  end if;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- הורה לא יכול לשנות לעצמו תפקיד או סטטוס.
-- בלי משתמש מחובר (SQL Editor של Supabase) השינוי מותר, כדי שאפשר יהיה למנות את מורן למנהלת.
create or replace function public.guard_profile() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is not null and not is_admin() then
    new.role := old.role;
    new.status := old.status;
  end if;
  return new;
end $$;

drop trigger if exists guard_profile on public.profiles;
create trigger guard_profile before update on public.profiles
  for each row execute function public.guard_profile();

-- ---------- הרשאות (RLS) ----------

alter table public.profiles      enable row level security;
alter table public.children      enable row level security;
alter table public.slots         enable row level security;
alter table public.bookings      enable row level security;
alter table public.lesson_notes  enable row level security;
alter table public.groups        enable row level security;
alter table public.group_members enable row level security;
alter table public.group_posts   enable row level security;
alter table public.settings      enable row level security;
alter table public.articles      enable row level security;

create policy "profiles read"   on public.profiles for select using (id = auth.uid() or is_admin());
create policy "profiles update" on public.profiles for update using (id = auth.uid() or is_admin());
create policy "profiles delete" on public.profiles for delete using (is_admin());

create policy "children read"   on public.children for select using (parent_id = auth.uid() or is_admin());
create policy "children insert" on public.children for insert with check (parent_id = auth.uid() or is_admin());
create policy "children update" on public.children for update using (parent_id = auth.uid() or is_admin());
create policy "children delete" on public.children for delete using (parent_id = auth.uid() or is_admin());

create policy "slots read"  on public.slots for select using (is_approved());
create policy "slots admin" on public.slots for all using (is_admin()) with check (is_admin());

create policy "bookings read"  on public.bookings for select using (parent_id = auth.uid() or is_admin());
create policy "bookings admin" on public.bookings for all using (is_admin()) with check (is_admin());

create policy "notes read"  on public.lesson_notes for select using (owns_child(child_id) or is_admin());
create policy "notes admin" on public.lesson_notes for all using (is_admin()) with check (is_admin());

-- הורה רואה רק קבוצות שהילד שלו נמצא בהן. רק מורן פותחת קבוצות ומצרפת תלמידים.
create policy "groups read"  on public.groups for select using (
  is_admin() or exists (select 1 from group_members m where m.group_id = groups.id and owns_child(m.child_id)));
create policy "groups admin" on public.groups for all using (is_admin()) with check (is_admin());

create policy "members read"   on public.group_members for select using (owns_child(child_id) or is_admin());
create policy "members join"   on public.group_members for insert with check (is_admin());
create policy "members leave"  on public.group_members for delete using (is_admin());
create policy "members admin"  on public.group_members for update using (is_admin()) with check (is_admin());

create policy "posts read" on public.group_posts for select using (
  is_admin() or exists (
    select 1 from group_members m
    where m.group_id = group_posts.group_id and m.status = 'approved' and owns_child(m.child_id)));
create policy "posts admin" on public.group_posts for all using (is_admin()) with check (is_admin());

create policy "articles read"  on public.articles for select using (published or is_admin());
create policy "articles admin" on public.articles for all using (is_admin()) with check (is_admin());

create policy "settings read"  on public.settings for select using (true);
create policy "settings admin" on public.settings for update using (is_admin()) with check (is_admin());

-- ---------- פעולות של הורים (RPC) ----------

-- הזמינות כפי שהורה רואה אותה: בלי פרטים על ילדים אחרים, רק כמה מקומות נתפסו
create or replace function public.available_slots(p_from timestamptz, p_to timestamptz)
returns table (id uuid, starts_at timestamptz, duration_min int, capacity int, title text, booked int)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_approved() then raise exception 'החשבון עדיין לא אושר'; end if;
  return query
    select s.id, s.starts_at, s.duration_min, s.capacity, s.title,
           (select count(*)::int from bookings b where b.slot_id = s.id and b.status = 'booked')
    from slots s
    where s.starts_at >= greatest(p_from, now()) and s.starts_at < p_to
    order by s.starts_at;
end $$;

create or replace function public.book_slot(p_slot uuid, p_child uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare s slots; taken int; bid uuid; pr numeric;
begin
  if not is_approved() then raise exception 'החשבון עדיין לא אושר'; end if;
  if not owns_child(p_child) then raise exception 'הילד לא משויך לחשבון'; end if;
  select * into s from slots where id = p_slot for update;
  if not found then raise exception 'החלון לא קיים'; end if;
  if s.starts_at <= now() then raise exception 'החלון כבר עבר'; end if;
  select count(*) into taken from bookings where slot_id = p_slot and status = 'booked';
  if taken >= s.capacity then raise exception 'החלון כבר מלא'; end if;
  select lesson_price into pr from settings where id = 1;
  insert into bookings (slot_id, child_id, parent_id, price)
    values (p_slot, p_child, auth.uid(), pr)
  on conflict (slot_id, child_id) do update
    set status = 'booked', payment_status = 'unpaid', price = excluded.price
    where bookings.status = 'cancelled'
  returning id into bid;
  if bid is null then raise exception 'הילד כבר רשום לשיעור הזה'; end if;
  return bid;
end $$;

create or replace function public.cancel_booking(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update bookings b set status = 'cancelled'
  from slots s
  where b.id = p_booking and b.slot_id = s.id
    and b.parent_id = auth.uid() and s.starts_at > now();
  if not found then raise exception 'אי אפשר לבטל את השיעור הזה'; end if;
end $$;

create or replace function public.report_payment(p_booking uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  update bookings set payment_status = 'reported'
  where id = p_booking and parent_id = auth.uid() and payment_status = 'unpaid';
end $$;

-- הרשאות גישה לטבלאות (ההגנה בפועל היא בכללי ה-RLS למעלה).
-- כתוב במפורש, כדי שיעבוד גם אם בפרויקט כובתה הגדרת "Grant API access to new tables automatically".
grant usage on schema public to anon, authenticated;
grant select on public.articles, public.settings to anon;
grant select, insert, update, delete on all tables in schema public to authenticated;

grant execute on function public.available_slots(timestamptz, timestamptz) to authenticated;
grant execute on function public.book_slot(uuid, uuid) to authenticated;
grant execute on function public.cancel_booking(uuid) to authenticated;
grant execute on function public.report_payment(uuid) to authenticated;

-- =====================================================================
-- אחרי שמורן נרשמת באתר, להריץ (עם המייל שלה) כדי להפוך אותה למנהלת:
--   update public.profiles set role = 'admin', status = 'approved'
--   where email = 'MORAN_EMAIL_HERE';
-- =====================================================================
