create type public.app_role as enum ('admin','traffic_police','ambulance','engineer');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default '',
  created_at timestamptz not null default now()
);
grant select, insert, update on public.profiles to authenticated;
grant all on public.profiles to service_role;
alter table public.profiles enable row level security;
create policy "profiles readable by signed-in" on public.profiles for select to authenticated using (true);
create policy "own profile update" on public.profiles for update to authenticated using (auth.uid() = id);

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "read own roles" on public.user_roles for select to authenticated using (auth.uid() = user_id);

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public
as $$
declare requested text; r app_role;
begin
  insert into public.profiles (id, full_name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1)));
  if not exists (select 1 from public.user_roles where role = 'admin') then
    r := 'admin';
  else
    requested := new.raw_user_meta_data->>'requested_role';
    if requested in ('traffic_police','ambulance','engineer') then r := requested::app_role; else r := 'engineer'; end if;
  end if;
  insert into public.user_roles (user_id, role) values (new.id, r);
  return new;
end; $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();

create table public.intersections (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  zone text not null,
  latitude double precision,
  longitude double precision,
  status text not null default 'online' check (status in ('online','maintenance','offline')),
  mode text not null default 'adaptive' check (mode in ('adaptive','fixed')),
  min_green int not null default 10 check (min_green between 5 and 60),
  max_green int not null default 60 check (max_green between 15 and 180),
  fixed_green int not null default 30 check (fixed_green between 5 and 120),
  amber int not null default 3 check (amber between 2 and 6),
  all_red int not null default 2 check (all_red between 1 and 5),
  ped_crossing int not null default 7 check (ped_crossing between 4 and 30),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select, insert, update, delete on public.intersections to authenticated;
grant all on public.intersections to service_role;
alter table public.intersections enable row level security;
create policy "read intersections" on public.intersections for select to authenticated using (true);
create policy "admin/engineer insert" on public.intersections for insert to authenticated with check (has_role(auth.uid(),'admin') or has_role(auth.uid(),'engineer'));
create policy "admin/engineer update" on public.intersections for update to authenticated using (has_role(auth.uid(),'admin') or has_role(auth.uid(),'engineer'));
create policy "admin delete" on public.intersections for delete to authenticated using (has_role(auth.uid(),'admin'));

create table public.traffic_snapshots (
  id uuid primary key default gen_random_uuid(),
  intersection_id uuid not null references public.intersections(id) on delete cascade,
  recorded_at timestamptz not null default now(),
  mode text not null check (mode in ('adaptive','fixed')),
  source text not null default 'simulation' check (source in ('simulation','ai_detection','demo_detection','seed')),
  vehicles_total int not null default 0,
  queue_north int not null default 0,
  queue_south int not null default 0,
  queue_east int not null default 0,
  queue_west int not null default 0,
  avg_wait_s numeric not null default 0,
  throughput int not null default 0,
  efficiency numeric not null default 0,
  est_fuel_l numeric not null default 0,
  est_co2_kg numeric not null default 0,
  created_by uuid
);
create index on public.traffic_snapshots (intersection_id, recorded_at desc);
grant select, insert on public.traffic_snapshots to authenticated;
grant all on public.traffic_snapshots to service_role;
alter table public.traffic_snapshots enable row level security;
create policy "read snapshots" on public.traffic_snapshots for select to authenticated using (true);
create policy "insert own snapshots" on public.traffic_snapshots for insert to authenticated with check (created_by = auth.uid());

create table public.signal_events (
  id uuid primary key default gen_random_uuid(),
  intersection_id uuid not null references public.intersections(id) on delete cascade,
  event_type text not null,
  direction text,
  detail text not null default '',
  created_at timestamptz not null default now(),
  created_by uuid
);
create index on public.signal_events (intersection_id, created_at desc);
grant select, insert on public.signal_events to authenticated;
grant all on public.signal_events to service_role;
alter table public.signal_events enable row level security;
create policy "read events" on public.signal_events for select to authenticated using (true);
create policy "insert own events" on public.signal_events for insert to authenticated with check (created_by = auth.uid());

create table public.emergency_requests (
  id uuid primary key default gen_random_uuid(),
  intersection_id uuid not null references public.intersections(id) on delete cascade,
  direction text not null check (direction in ('north','south','east','west')),
  vehicle_type text not null check (vehicle_type in ('ambulance','fire','police')),
  priority text not null default 'high' check (priority in ('critical','high','medium')),
  notes text not null default '' check (char_length(notes) <= 300),
  status text not null default 'pending' check (status in ('pending','active','completed','rejected','cancelled')),
  requested_by uuid not null,
  processed_at timestamptz,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);
create index on public.emergency_requests (created_at desc);
grant select, insert, update on public.emergency_requests to authenticated;
grant all on public.emergency_requests to service_role;
alter table public.emergency_requests enable row level security;
create policy "read emergencies" on public.emergency_requests for select to authenticated using (true);
create policy "responders create" on public.emergency_requests for insert to authenticated with check (
  requested_by = auth.uid() and status = 'pending' and (has_role(auth.uid(),'ambulance') or has_role(auth.uid(),'traffic_police') or has_role(auth.uid(),'admin')));
create policy "update emergencies" on public.emergency_requests for update to authenticated using (
  requested_by = auth.uid() or has_role(auth.uid(),'admin') or has_role(auth.uid(),'traffic_police') or has_role(auth.uid(),'engineer'));

create or replace function public.validate_emergency()
returns trigger language plpgsql set search_path = public as $$
begin
  if exists (select 1 from intersections where id = new.intersection_id and status <> 'online') then
    raise exception 'Intersection is not online';
  end if;
  if exists (select 1 from emergency_requests where intersection_id = new.intersection_id and status in ('pending','active')) then
    raise exception 'Another emergency request is already in progress at this intersection';
  end if;
  return new;
end; $$;
create trigger emergency_validate before insert on public.emergency_requests for each row execute function public.validate_emergency();

alter publication supabase_realtime add table public.emergency_requests;
alter publication supabase_realtime add table public.signal_events;
alter publication supabase_realtime add table public.intersections;

insert into public.intersections (code,name,zone,latitude,longitude,status,mode,min_green,max_green,fixed_green) values
('SJ-101','MG Road × Brigade Road','Central',12.9757,77.6070,'online','adaptive',10,60,30),
('SJ-102','Silk Board Junction','South',12.9177,77.6238,'online','adaptive',12,75,35),
('SJ-103','Hebbal Flyover Junction','North',13.0358,77.5970,'online','fixed',10,60,30),
('SJ-104','KR Puram Signal','East',13.0050,77.6950,'online','adaptive',10,70,30),
('SJ-105','Mysore Road × Ring Road','West',12.9550,77.5300,'maintenance','fixed',10,60,30),
('SJ-106','Indiranagar 100ft Road','East',12.9719,77.6412,'online','adaptive',8,50,25);

insert into public.traffic_snapshots (intersection_id, recorded_at, mode, source, vehicles_total, queue_north, queue_south, queue_east, queue_west, avg_wait_s, throughput, efficiency, est_fuel_l, est_co2_kg)
select i.id,
  now() - (h || ' hours')::interval,
  m.mode, 'seed',
  v.vol,
  (v.vol * 0.03 * m.qf)::int, (v.vol * 0.025 * m.qf)::int, (v.vol * 0.02 * m.qf)::int, (v.vol * 0.015 * m.qf)::int,
  round((v.vol * 0.06 * m.qf)::numeric, 1),
  (v.vol * m.tf)::int,
  round((m.tf * 100)::numeric, 1),
  round((v.vol * 0.06 * m.qf * v.vol * 0.0002)::numeric, 2),
  round((v.vol * 0.06 * m.qf * v.vol * 0.0002 * 2.31)::numeric, 2)
from public.intersections i
cross join generate_series(0, 23) h
cross join (values ('adaptive', 0.7, 0.92), ('fixed', 1.0, 0.78)) as m(mode, qf, tf)
cross join lateral (select (400 + 500 * greatest(0, sin((24 - h - 6) * pi() / 12)) + (abs(hashtext(i.code || h)) % 120))::int as vol) v
where i.status = 'online';

insert into public.signal_events (intersection_id, event_type, direction, detail, created_at)
select id, 'mode_change', null, 'Seed: intersection configured in ' || mode || ' mode', now() - interval '1 day' from public.intersections;