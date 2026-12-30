-- Run once in Supabase > SQL Editor. Safe to run again.
begin;

alter table public.enquiries
  add column if not exists status text not null default 'new';

alter table public.enquiries enable row level security;

grant select, update on public.enquiries to authenticated;

drop policy if exists luma_admin_select on public.enquiries;
create policy luma_admin_select on public.enquiries for select to authenticated
  using (lower(auth.jwt() ->> 'email') = 'sumamahadev1988@gmail.com');

drop policy if exists luma_admin_update on public.enquiries;
create policy luma_admin_update on public.enquiries for update to authenticated
  using (lower(auth.jwt() ->> 'email') = 'sumamahadev1988@gmail.com')
  with check (lower(auth.jwt() ->> 'email') = 'sumamahadev1988@gmail.com');

-- Guards: these override any older, looser read/update/delete policy.
-- Public form INSERTs are not affected.
drop policy if exists luma_guard_select on public.enquiries;
create policy luma_guard_select on public.enquiries as restrictive for select to anon, authenticated
  using (coalesce(lower(auth.jwt() ->> 'email') = 'sumamahadev1988@gmail.com', false));

drop policy if exists luma_guard_update on public.enquiries;
create policy luma_guard_update on public.enquiries as restrictive for update to anon, authenticated
  using (coalesce(lower(auth.jwt() ->> 'email') = 'sumamahadev1988@gmail.com', false));

drop policy if exists luma_guard_delete on public.enquiries;
create policy luma_guard_delete on public.enquiries as restrictive for delete to anon, authenticated
  using (coalesce(lower(auth.jwt() ->> 'email') = 'sumamahadev1988@gmail.com', false));

commit;

-- Review the result:
select policyname, permissive, roles, cmd, qual, with_check
from pg_policies where schemaname = 'public' and tablename = 'enquiries';
