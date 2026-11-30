-- Wander trip planner: its own tables inside the apolaki project.
-- Nothing here touches the existing apolaki tables.

create table if not exists public.wander_trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id),
  owner_email text default (auth.jwt() ->> 'email'),
  title text not null,
  cities text,
  start_date date,
  end_date date,
  theme text not null default '#F6C3D0',
  art text not null default 'blossom',
  cur_code text not null default 'KRW',
  cur_symbol text not null default '₩',
  rate numeric not null default 1,          -- foreign currency per RM 1
  reminders text,
  share_enabled boolean not null default false,
  share_token uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.wander_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.wander_trips(id),
  email text not null,
  user_id uuid references auth.users(id),
  invited_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create unique index if not exists wander_members_one_invite on public.wander_members(trip_id, lower(email)) where deleted_at is null;

create table if not exists public.wander_flights (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.wander_trips(id),
  label text,
  from_code text, from_name text, dep_date date, dep_time text,
  to_code text, to_name text, arr_date date, arr_time text,
  flight_no text, who text,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.wander_stays (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.wander_trips(id),
  name text not null, city text,
  check_in date, check_out date,
  status text not null default 'booked' check (status in ('booked','pay','none')),
  note text, map_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.wander_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.wander_trips(id),
  day date not null,
  part text not null default 'morning' check (part in ('morning','evening')),
  time text, title text not null, note text,
  status text not null default 'none' check (status in ('booked','pay','none')),
  price numeric, price_cur text not null default 'FX' check (price_cur in ('RM','FX')),
  map_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.wander_budget (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.wander_trips(id),
  name text not null,
  amount numeric not null default 0,
  cur text not null default 'RM' check (cur in ('RM','FX')),
  note text,
  paid boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table if not exists public.wander_checks (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.wander_trips(id),
  grp text not null default 'Before you go',
  label text not null,
  done boolean not null default false,
  sort int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz
);

create index if not exists wander_members_user_idx on public.wander_members(user_id);
create index if not exists wander_members_trip_idx on public.wander_members(trip_id);
create index if not exists wander_trips_owner_idx on public.wander_trips(owner_id);
create index if not exists wander_flights_trip_idx on public.wander_flights(trip_id);
create index if not exists wander_stays_trip_idx on public.wander_stays(trip_id);
create index if not exists wander_items_trip_idx on public.wander_items(trip_id);
create index if not exists wander_budget_trip_idx on public.wander_budget(trip_id);
create index if not exists wander_checks_trip_idx on public.wander_checks(trip_id);

-- Who can open and edit a trip: its owner, or a buddy who joined.
create or replace function public.wander_can_edit(t uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from wander_trips where id = t and owner_id = auth.uid() and deleted_at is null)
      or exists (select 1 from wander_members m join wander_trips tr on tr.id = m.trip_id
                 where m.trip_id = t and m.user_id = auth.uid() and m.deleted_at is null and tr.deleted_at is null);
$$;

alter table public.wander_trips   enable row level security;
alter table public.wander_members enable row level security;
alter table public.wander_flights enable row level security;
alter table public.wander_stays   enable row level security;
alter table public.wander_items   enable row level security;
alter table public.wander_budget  enable row level security;
alter table public.wander_checks  enable row level security;

-- trips
drop policy if exists wander_trips_sel on public.wander_trips;
create policy wander_trips_sel on public.wander_trips for select to authenticated using (owner_id = auth.uid() or public.wander_can_edit(id));
drop policy if exists wander_trips_ins on public.wander_trips;
create policy wander_trips_ins on public.wander_trips for insert to authenticated with check (owner_id = auth.uid());
drop policy if exists wander_trips_upd on public.wander_trips;
create policy wander_trips_upd on public.wander_trips for update to authenticated using (public.wander_can_edit(id)) with check (public.wander_can_edit(id) or owner_id = auth.uid());

-- members: anyone on the trip can see and invite; only the trip owner can remove someone
drop policy if exists wander_members_sel on public.wander_members;
create policy wander_members_sel on public.wander_members for select to authenticated using (public.wander_can_edit(trip_id));
drop policy if exists wander_members_ins on public.wander_members;
create policy wander_members_ins on public.wander_members for insert to authenticated with check (public.wander_can_edit(trip_id) and user_id is null);
drop policy if exists wander_members_upd on public.wander_members;
create policy wander_members_upd on public.wander_members for update to authenticated
  using (exists (select 1 from public.wander_trips t where t.id = trip_id and t.owner_id = auth.uid()));

-- trip contents: same rule for all five
do $$
declare t text;
begin
  foreach t in array array['wander_flights','wander_stays','wander_items','wander_budget','wander_checks'] loop
    execute format('drop policy if exists %1$s_sel on public.%1$s', t);
    execute format('create policy %1$s_sel on public.%1$s for select to authenticated using (public.wander_can_edit(trip_id))', t);
    execute format('drop policy if exists %1$s_ins on public.%1$s', t);
    execute format('create policy %1$s_ins on public.%1$s for insert to authenticated with check (public.wander_can_edit(trip_id))', t);
    execute format('drop policy if exists %1$s_upd on public.%1$s', t);
    execute format('create policy %1$s_upd on public.%1$s for update to authenticated using (public.wander_can_edit(trip_id)) with check (public.wander_can_edit(trip_id))', t);
  end loop;
end $$;

-- Keep the owner and share link fixed, and stamp updated_at.
create or replace function public.wander_touch()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_table_name = 'wander_trips' then
    new.owner_id := old.owner_id; new.owner_email := old.owner_email; new.share_token := old.share_token;
  end if;
  new.updated_at := now();
  return new;
end $$;
do $$
declare t text;
begin
  foreach t in array array['wander_trips','wander_flights','wander_stays','wander_items','wander_budget','wander_checks'] loop
    execute format('drop trigger if exists %1$s_touch on public.%1$s', t);
    execute format('create trigger %1$s_touch before update on public.%1$s for each row execute function public.wander_touch()', t);
  end loop;
end $$;

-- No delete policies: Wander only ever soft-deletes (sets deleted_at).

-- When a buddy signs in, link any invites sent to their (confirmed) email.
create or replace function public.wander_claim_invites()
returns int language plpgsql security definer set search_path = public as $$
declare e text; n int;
begin
  select lower(email) into e from auth.users where id = auth.uid() and email_confirmed_at is not null;
  if e is null then return 0; end if;
  update wander_members set user_id = auth.uid()
   where lower(email) = e and user_id is null and deleted_at is null;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.wander_claim_invites() from public, anon;
grant execute on function public.wander_claim_invites() to authenticated;

-- View-only link: returns one trip and everything in it, only while sharing is switched on.
create or replace function public.wander_shared(token uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when t.id is null then null else jsonb_build_object(
    'trip', to_jsonb(t) - 'owner_id' - 'owner_email' - 'share_token',
    'flights', coalesce((select jsonb_agg(to_jsonb(x) order by x.sort, x.dep_date) from wander_flights x where x.trip_id = t.id and x.deleted_at is null), '[]'),
    'stays',   coalesce((select jsonb_agg(to_jsonb(x) order by x.check_in) from wander_stays x where x.trip_id = t.id and x.deleted_at is null), '[]'),
    'items',   coalesce((select jsonb_agg(to_jsonb(x) order by x.day, x.part, x.time) from wander_items x where x.trip_id = t.id and x.deleted_at is null), '[]'),
    'budget',  coalesce((select jsonb_agg(to_jsonb(x) order by x.sort, x.created_at) from wander_budget x where x.trip_id = t.id and x.deleted_at is null), '[]'),
    'checks',  coalesce((select jsonb_agg(to_jsonb(x) order by x.grp, x.sort, x.created_at) from wander_checks x where x.trip_id = t.id and x.deleted_at is null), '[]')
  ) end
  from (select 1) one
  left join wander_trips t on t.share_token = token and t.share_enabled and t.deleted_at is null;
$$;
revoke all on function public.wander_shared(uuid) from public;
grant execute on function public.wander_shared(uuid) to anon, authenticated;

revoke all on function public.wander_can_edit(uuid) from public, anon;
grant execute on function public.wander_can_edit(uuid) to authenticated;
revoke all on function public.wander_touch() from public, anon, authenticated;

-- tables: signed-in users only (RLS decides which rows); nothing for anonymous visitors
revoke all on public.wander_trips, public.wander_members, public.wander_flights, public.wander_stays,
  public.wander_items, public.wander_budget, public.wander_checks from anon, authenticated;
grant select, insert, update on public.wander_trips, public.wander_members, public.wander_flights, public.wander_stays,
  public.wander_items, public.wander_budget, public.wander_checks to authenticated;
