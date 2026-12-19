begin;

-- The pilot uses its own tables. Existing reports and Auth accounts are left in place.
create table public.hse_pilot_members (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role in ('operator', 'member')),
  active boolean not null default true
);

create table public.hse_pilot_reports (
  id uuid primary key,
  owner_id uuid not null default auth.uid() references auth.users(id),
  title text not null check (char_length(btrim(title)) between 1 and 120),
  area text not null check (char_length(btrim(area)) between 1 and 100),
  description text not null check (char_length(btrim(description)) between 1 and 2000),
  ticket text not null default '' check (char_length(ticket) <= 80),
  occurred_at timestamptz not null,
  created_at timestamptz not null default now()
);

create index hse_pilot_reports_owner_created
  on public.hse_pilot_reports (owner_id, created_at desc);

alter table public.hse_pilot_members enable row level security;
alter table public.hse_pilot_reports enable row level security;

revoke all on public.hse_pilot_members, public.hse_pilot_reports
  from public, anon, authenticated;
grant select on public.hse_pilot_members, public.hse_pilot_reports to authenticated;
grant insert (id, title, area, description, ticket, occurred_at)
  on public.hse_pilot_reports to authenticated;
grant delete on public.hse_pilot_reports to authenticated;

create policy hse_pilot_own_membership
  on public.hse_pilot_members for select to authenticated
  using (user_id = (select auth.uid()));

create policy hse_pilot_read_reports
  on public.hse_pilot_reports for select to authenticated
  using (exists (
    select 1 from public.hse_pilot_members member
    where member.user_id = (select auth.uid()) and member.active
      and (member.role = 'operator' or owner_id = member.user_id)
  ));

create policy hse_pilot_create_own_draft
  on public.hse_pilot_reports for insert to authenticated
  with check (
    owner_id = (select auth.uid()) and exists (
      select 1 from public.hse_pilot_members member
      where member.user_id = (select auth.uid()) and member.active and member.role = 'member'
    )
  );

create policy hse_pilot_delete_own_draft
  on public.hse_pilot_reports for delete to authenticated
  using (
    owner_id = (select auth.uid()) and exists (
      select 1 from public.hse_pilot_members member
      where member.user_id = (select auth.uid()) and member.active and member.role = 'member'
    )
  );

commit;
