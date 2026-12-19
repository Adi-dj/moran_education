-- עדכון למסד נתונים קיים (19.12.2026):
-- ישוב ובית ספר לכל ילד, תאריכי התחלה וסיום לקבוצות,
-- קבוצות שרק מורן פותחת ומצרפת אליהן תלמידים, ותלמידים שמורן מוסיפה בעצמה.
-- מריצים פעם אחת ב-SQL Editor.

alter table public.children add column if not exists city text;
alter table public.children add column if not exists school text;
alter table public.children add column if not exists contact_name text;
alter table public.children add column if not exists contact_phone text;

alter table public.groups add column if not exists start_date date;
alter table public.groups add column if not exists end_date date;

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

drop policy if exists "groups read" on public.groups;
create policy "groups read" on public.groups for select using (
  is_admin() or exists (select 1 from group_members m where m.group_id = groups.id and owns_child(m.child_id)));

drop policy if exists "members join" on public.group_members;
create policy "members join" on public.group_members for insert with check (is_admin());

drop policy if exists "members leave" on public.group_members;
create policy "members leave" on public.group_members for delete using (is_admin());
