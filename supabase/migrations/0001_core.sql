-- Roofly core schema (step 2). Amounts are whole rupees. Dates are Bikram Sambat text "YYYY-MM-DD".
-- Months are absolute indexes: year * 12 + (month - 1).

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null default '',
  phone text not null default '',
  lang text not null default 'ne' check (lang in ('ne','en')),
  cal text not null default 'bs' check (cal in ('bs','ad')),
  onboarded boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  name text not null check (length(trim(name)) > 0),
  area text not null default '',
  def_rate integer not null default 13 check (def_rate >= 0),
  def_charges jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now()
);

create table public.units (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  property_id uuid not null references public.properties on delete cascade,
  name text not null check (length(trim(name)) > 0),
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

create table public.tenants (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  unit_id uuid not null references public.units on delete restrict,
  name text not null check (length(trim(name)) > 0),
  phone text not null default '',
  lang text not null default 'ne' check (lang in ('ne','en')),
  due text not null default '1' check (due = 'L' or (due ~ '^[0-9]{1,2}$' and due::int between 1 and 28)),
  start_on text not null check (start_on ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  notice_days integer not null default 35 check (notice_days >= 0),
  deposit integer not null default 0 check (deposit >= 0),
  rate integer not null default 0 check (rate >= 0),
  opening_reading integer,
  charges jsonb not null default '[]'::jsonb,
  rent_changes jsonb not null default '[]'::jsonb,
  ended_on text,
  charged_to integer,
  token text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  created_at timestamptz not null default now()
);
-- one current tenant per unit
create unique index tenants_one_active_per_unit on public.tenants (unit_id) where ended_on is null;

create table public.entries (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users on delete cascade,
  tenant_id uuid not null references public.tenants on delete cascade,
  kind text not null check (kind in ('pay','elec','adj','ded')),
  amount integer not null,
  period integer,
  on_date text not null check (on_date ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$'),
  method text check (method in ('cash','esewa','khalti','bank','adv','dep')),
  receipt_no text,
  note text,
  deleted_at timestamptz,
  deleted_reason text,
  created_by uuid default auth.uid(),
  created_by_name text,
  created_at timestamptz not null default now(),
  check (kind <> 'pay' or (amount > 0 and method is not null))
);

create table public.receipt_counters (
  owner_id uuid not null references auth.users on delete cascade,
  year integer not null,
  last integer not null default 0,
  primary key (owner_id, year)
);

create index on public.properties (owner_id);
create index on public.units (owner_id, property_id);
create index on public.tenants (owner_id);
create index on public.entries (owner_id, tenant_id);

-- Row level security: every row belongs to the signed-in owner.
alter table public.profiles enable row level security;
alter table public.properties enable row level security;
alter table public.units enable row level security;
alter table public.tenants enable row level security;
alter table public.entries enable row level security;
alter table public.receipt_counters enable row level security;

create policy "own profile" on public.profiles for all to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "own properties" on public.properties for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "own units" on public.units for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and exists (select 1 from public.properties p where p.id = property_id and p.owner_id = (select auth.uid())));
create policy "own tenants" on public.tenants for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and exists (select 1 from public.units u where u.id = unit_id and u.owner_id = (select auth.uid())));
create policy "own entries" on public.entries for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()) and exists (select 1 from public.tenants t where t.id = tenant_id and t.owner_id = (select auth.uid())));
create policy "own counters" on public.receipt_counters for select to authenticated
  using (owner_id = (select auth.uid()));

-- Create a profile row when someone signs up.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name) values (new.id, coalesce(new.raw_user_meta_data->>'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- Next receipt number for the signed-in owner, e.g. "2083-0007".
create or replace function public.next_receipt(p_year integer) returns text
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  if auth.uid() is null then raise exception 'not signed in'; end if;
  insert into public.receipt_counters (owner_id, year, last) values (auth.uid(), p_year, 1)
  on conflict (owner_id, year) do update set last = public.receipt_counters.last + 1
  returning last into n;
  return p_year::text || '-' || lpad(n::text, 4, '0');
end $$;
revoke all on function public.next_receipt(integer) from public, anon;
grant execute on function public.next_receipt(integer) to authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;
