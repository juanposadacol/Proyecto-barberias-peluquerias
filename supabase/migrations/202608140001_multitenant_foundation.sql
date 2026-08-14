begin;

create extension if not exists pgcrypto with schema extensions;

create type public.barberia_status as enum ('draft', 'active', 'suspended', 'archived');
create type public.membership_role as enum ('admin_barberia', 'barber');
create type public.domain_kind as enum ('subdomain', 'custom');
create type public.domain_status as enum ('pending', 'verified', 'active', 'failed');
create type public.media_kind as enum ('logo', 'hero', 'gallery', 'barber');
create type public.support_session_status as enum ('active', 'expired', 'revoked');

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = pg_catalog, public, pg_temp
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create or replace function public.normalize_phone(p_phone text)
returns text
language sql
immutable
strict
set search_path = pg_catalog, public, pg_temp
as $$
  select regexp_replace(p_phone, '[^0-9]', '', 'g');
$$;

create or replace function public.phone_key(p_phone text)
returns text
language sql
immutable
strict
set search_path = pg_catalog, public, pg_temp
as $$
  select case
    when public.normalize_phone(p_phone) ~ '^57[1-9][0-9]{9}$'
      then substring(public.normalize_phone(p_phone) from 3)
    else public.normalize_phone(p_phone)
  end;
$$;

create table public.templates (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code in ('urban', 'classic', 'modern')),
  name text not null check (char_length(name) between 2 and 80),
  description text,
  version integer not null default 1 check (version > 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.plans (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[a-z][a-z0-9_]{1,39}$'),
  name text not null check (char_length(name) between 2 and 80),
  description text,
  limits jsonb not null default '{}'::jsonb check (jsonb_typeof(limits) = 'object'),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null check (char_length(full_name) between 2 and 140),
  phone text,
  avatar_url text,
  timezone text not null default 'America/Bogota',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_phone_check check (
    phone is null or public.phone_key(phone) ~ '^[1-9][0-9]{9}$'
  )
);

create table public.platform_user_roles (
  profile_id uuid not null references public.profiles(id) on delete cascade,
  role text not null check (role = 'superadmin'),
  assigned_by uuid references public.profiles(id) on delete set null,
  assigned_at timestamptz not null default now(),
  primary key (profile_id, role)
);

create table public.barberias (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 140),
  legal_name text,
  status public.barberia_status not null default 'draft',
  plan_id uuid references public.plans(id) on delete restrict,
  timezone text not null default 'America/Bogota',
  currency char(3) not null default 'COP' check (currency ~ '^[A-Z]{3}$'),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  archived_at timestamptz,
  constraint barberias_identity_uq unique (id),
  constraint barberias_archived_check check (
    (status = 'archived' and archived_at is not null) or status <> 'archived'
  )
);

create table public.barberia_memberships (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  profile_id uuid not null references public.profiles(id) on delete restrict,
  role public.membership_role not null,
  is_active boolean not null default true,
  assigned_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint barberia_memberships_identity_uq unique (barberia_id, id),
  constraint barberia_memberships_role_uq unique (barberia_id, profile_id, role)
);

create index barberia_memberships_profile_idx
  on public.barberia_memberships(profile_id, barberia_id)
  where is_active;
create index barberia_memberships_tenant_idx
  on public.barberia_memberships(barberia_id, role, profile_id)
  where is_active;

create table public.barberia_settings (
  barberia_id uuid primary key references public.barberias(id) on delete restrict,
  template_id uuid not null references public.templates(id) on delete restrict,
  tagline text,
  description text,
  logo_url text,
  hero_image_url text,
  primary_color text not null default '#111827' check (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  accent_color text not null default '#F59E0B' check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  contact_phone text,
  whatsapp_phone text,
  email text,
  address text,
  city text,
  department text,
  latitude numeric(10,7) check (latitude is null or latitude between -90 and 90),
  longitude numeric(10,7) check (longitude is null or longitude between -180 and 180),
  google_maps_url text,
  instagram_url text,
  facebook_url text,
  slot_interval_minutes integer not null default 15 check (slot_interval_minutes in (5, 10, 15, 20, 30, 60)),
  booking_horizon_days integer not null default 60 check (booking_horizon_days between 1 and 365),
  minimum_notice_minutes integer not null default 60 check (minimum_notice_minutes between 0 and 43200),
  cancellation_notice_minutes integer not null default 120 check (cancellation_notice_minutes between 0 and 43200),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.barberia_domains (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  hostname text not null check (
    hostname = lower(hostname)
    and hostname ~ '^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$'
  ),
  kind public.domain_kind not null default 'subdomain',
  status public.domain_status not null default 'pending',
  is_primary boolean not null default false,
  verification_token_hash text,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint barberia_domains_identity_uq unique (barberia_id, id),
  constraint barberia_domains_hostname_uq unique (hostname),
  constraint barberia_domains_verified_check check (
    status not in ('verified', 'active') or verified_at is not null
  )
);

create unique index barberia_domains_primary_uq
  on public.barberia_domains(barberia_id)
  where is_primary and status = 'active';
create index barberia_domains_tenant_idx
  on public.barberia_domains(barberia_id, status, hostname);

create table public.barberia_media (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  kind public.media_kind not null,
  public_url text not null,
  storage_path text,
  alt_text text,
  sort_order integer not null default 0 check (sort_order >= 0),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint barberia_media_identity_uq unique (barberia_id, id)
);

create index barberia_media_tenant_idx
  on public.barberia_media(barberia_id, kind, sort_order)
  where is_active;

create table public.support_sessions (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  superadmin_id uuid not null references public.profiles(id) on delete restrict,
  reason text not null check (char_length(reason) between 5 and 500),
  status public.support_session_status not null default 'active',
  started_at timestamptz not null default now(),
  expires_at timestamptz not null,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  constraint support_sessions_expiry_check check (expires_at > started_at),
  constraint support_sessions_end_check check (ended_at is null or ended_at >= started_at)
);

create index support_sessions_tenant_idx
  on public.support_sessions(barberia_id, status, expires_at desc);
create index support_sessions_superadmin_idx
  on public.support_sessions(superadmin_id, status, expires_at desc);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid references public.barberias(id) on delete restrict,
  actor_user_id uuid references auth.users(id) on delete set null,
  action text not null check (action ~ '^[A-Z][A-Z0-9_]{1,79}$'),
  entity_name text not null check (entity_name ~ '^[a-z][a-z0-9_]{1,79}$'),
  record_id uuid,
  old_values jsonb,
  new_values jsonb,
  reason text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now()
);

create index audit_logs_tenant_idx
  on public.audit_logs(barberia_id, created_at desc);
create index audit_logs_entity_idx
  on public.audit_logs(entity_name, record_id, created_at desc);

create table public.request_rate_limits (
  bucket text not null,
  subject_hash text not null,
  window_started_at timestamptz not null,
  request_count integer not null default 1 check (request_count > 0),
  updated_at timestamptz not null default now(),
  primary key (bucket, subject_hash, window_started_at)
);

create index request_rate_limits_cleanup_idx
  on public.request_rate_limits(window_started_at);

create or replace function public.is_platform_superadmin(p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select p_user_id is not null and exists (
    select 1
    from public.platform_user_roles pur
    join public.profiles p on p.id = pur.profile_id
    where pur.profile_id = p_user_id
      and pur.role = 'superadmin'
      and p.is_active
  );
$$;

create or replace function public.is_barberia_member(
  p_barberia_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select p_user_id is not null and exists (
    select 1
    from public.barberia_memberships bm
    join public.profiles p on p.id = bm.profile_id
    where bm.barberia_id = p_barberia_id
      and bm.profile_id = p_user_id
      and bm.is_active
      and p.is_active
  );
$$;

create or replace function public.has_barberia_role(
  p_barberia_id uuid,
  p_roles public.membership_role[],
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select p_user_id is not null and exists (
    select 1
    from public.barberia_memberships bm
    join public.profiles p on p.id = bm.profile_id
    where bm.barberia_id = p_barberia_id
      and bm.profile_id = p_user_id
      and bm.role = any(p_roles)
      and bm.is_active
      and p.is_active
  );
$$;

create or replace function public.is_barberia_admin(
  p_barberia_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select public.is_platform_superadmin(p_user_id)
    or public.has_barberia_role(
      p_barberia_id,
      array['admin_barberia']::public.membership_role[],
      p_user_id
    );
$$;

create or replace function public.can_read_profile(
  p_target_user_id uuid,
  p_user_id uuid default auth.uid()
)
returns boolean
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select p_user_id = p_target_user_id
    or public.is_platform_superadmin(p_user_id)
    or exists (
      select 1
      from public.barberia_memberships mine
      join public.barberia_memberships target
        on target.barberia_id = mine.barberia_id
       and target.profile_id = p_target_user_id
       and target.is_active
      where mine.profile_id = p_user_id
        and mine.role = 'admin_barberia'
        and mine.is_active
    );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
begin
  insert into public.profiles (id, full_name, phone)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      nullif(split_part(coalesce(new.email, ''), '@', 1), ''),
      'Usuario'
    ),
    nullif(new.phone, '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.audit_row_change()
returns trigger
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_old jsonb := case when tg_op = 'INSERT' then null else to_jsonb(old) end;
  v_new jsonb := case when tg_op = 'DELETE' then null else to_jsonb(new) end;
  v_record_id uuid := coalesce((v_new ->> 'id')::uuid, (v_old ->> 'id')::uuid);
  v_barberia_id uuid;
begin
  if tg_table_name = 'barberias' then
    v_barberia_id := v_record_id;
  else
    v_barberia_id := coalesce(
      nullif(v_new ->> 'barberia_id', '')::uuid,
      nullif(v_old ->> 'barberia_id', '')::uuid
    );
  end if;

  insert into public.audit_logs (
    barberia_id,
    actor_user_id,
    action,
    entity_name,
    record_id,
    old_values,
    new_values
  ) values (
    v_barberia_id,
    auth.uid(),
    tg_op,
    tg_table_name,
    v_record_id,
    v_old,
    v_new
  );

  return coalesce(new, old);
end;
$$;

create or replace function public.check_request_rate_limit(
  p_bucket text,
  p_subject text,
  p_max_requests integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_window timestamptz;
  v_count integer;
begin
  if p_max_requests < 1 or p_window_seconds < 1 then
    raise exception using errcode = '22023', message = 'INVALID_RATE_LIMIT';
  end if;

  v_window := to_timestamp(
    floor(extract(epoch from clock_timestamp()) / p_window_seconds) * p_window_seconds
  );

  insert into public.request_rate_limits (
    bucket,
    subject_hash,
    window_started_at,
    request_count
  ) values (
    p_bucket,
    encode(extensions.digest(p_subject, 'sha256'), 'hex'),
    v_window,
    1
  )
  on conflict (bucket, subject_hash, window_started_at)
  do update set
    request_count = public.request_rate_limits.request_count + 1,
    updated_at = now()
  returning request_count into v_count;

  return v_count <= p_max_requests;
end;
$$;

create or replace function public.resolve_public_barberia(p_hostname text)
returns jsonb
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select jsonb_build_object(
    'id', b.id,
    'slug', b.slug,
    'name', b.name,
    'timezone', b.timezone,
    'currency', b.currency,
    'template', jsonb_build_object(
      'id', t.id,
      'code', t.code,
      'name', t.name,
      'version', t.version
    ),
    'branding', jsonb_build_object(
      'tagline', bs.tagline,
      'description', bs.description,
      'logo_url', bs.logo_url,
      'hero_image_url', bs.hero_image_url,
      'primary_color', bs.primary_color,
      'accent_color', bs.accent_color
    ),
    'contact', jsonb_build_object(
      'phone', bs.contact_phone,
      'whatsapp', bs.whatsapp_phone,
      'email', bs.email,
      'address', bs.address,
      'city', bs.city,
      'department', bs.department,
      'latitude', bs.latitude,
      'longitude', bs.longitude,
      'google_maps_url', bs.google_maps_url,
      'instagram_url', bs.instagram_url,
      'facebook_url', bs.facebook_url
    ),
    'booking', jsonb_build_object(
      'slot_interval_minutes', bs.slot_interval_minutes,
      'booking_horizon_days', bs.booking_horizon_days,
      'minimum_notice_minutes', bs.minimum_notice_minutes
    ),
    'media', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kind', bm.kind,
        'url', bm.public_url,
        'alt', bm.alt_text,
        'sort_order', bm.sort_order
      ) order by bm.sort_order, bm.created_at)
      from public.barberia_media bm
      where bm.barberia_id = b.id and bm.is_active
    ), '[]'::jsonb)
  )
  from public.barberia_domains bd
  join public.barberias b on b.id = bd.barberia_id
  join public.barberia_settings bs on bs.barberia_id = b.id
  join public.templates t on t.id = bs.template_id
  where bd.hostname = regexp_replace(lower(trim(p_hostname)), ':[0-9]+$', '')
    and bd.status = 'active'
    and b.status = 'active'
    and bs.is_published
    and t.is_active
  limit 1;
$$;

create or replace function public.create_barberia(
  p_name text,
  p_slug text,
  p_hostname text,
  p_template_code text default 'urban',
  p_admin_user_id uuid default auth.uid()
)
returns uuid
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_barberia_id uuid;
  v_template_id uuid;
  v_plan_id uuid;
begin
  if not public.is_platform_superadmin(auth.uid()) then
    raise exception using errcode = '42501', message = 'PLATFORM_ADMIN_REQUIRED';
  end if;

  if trim(p_name) = '' or lower(trim(p_slug)) !~ '^[a-z0-9]+(?:-[a-z0-9]+)*$' then
    raise exception using errcode = '22023', message = 'INVALID_BARBERIA';
  end if;

  select id into v_template_id
  from public.templates
  where code = lower(trim(p_template_code)) and is_active;

  if v_template_id is null then
    raise exception using errcode = '22023', message = 'INVALID_TEMPLATE';
  end if;

  select id into v_plan_id from public.plans where code = 'starter' and is_active;

  insert into public.barberias (name, slug, status, plan_id, created_by)
  values (trim(p_name), lower(trim(p_slug)), 'draft', v_plan_id, auth.uid())
  returning id into v_barberia_id;

  insert into public.barberia_settings (barberia_id, template_id)
  values (v_barberia_id, v_template_id);

  insert into public.barberia_domains (
    barberia_id,
    hostname,
    kind,
    status,
    is_primary,
    verified_at
  ) values (
    v_barberia_id,
    regexp_replace(lower(trim(p_hostname)), ':[0-9]+$', ''),
    'subdomain',
    'active',
    true,
    now()
  );

  insert into public.barberia_memberships (
    barberia_id,
    profile_id,
    role,
    assigned_by
  ) values (
    v_barberia_id,
    p_admin_user_id,
    'admin_barberia',
    auth.uid()
  );

  return v_barberia_id;
end;
$$;

insert into public.templates (code, name, description) values
  ('urban', 'Urban', 'Fotografía amplia, energía urbana y estética premium.'),
  ('classic', 'Classic', 'Presentación elegante y tradicional para barberías clásicas.'),
  ('modern', 'Modern', 'Diseño minimalista, limpio y optimizado para móvil.');

insert into public.plans (code, name, description, limits) values
  ('starter', 'Inicial', 'Plan inicial para una barbería.', '{"barbers": 10, "domains": 2}'::jsonb);

create trigger templates_updated_at
before update on public.templates
for each row execute function public.set_updated_at();
create trigger plans_updated_at
before update on public.plans
for each row execute function public.set_updated_at();
create trigger profiles_updated_at
before update on public.profiles
for each row execute function public.set_updated_at();
create trigger barberias_updated_at
before update on public.barberias
for each row execute function public.set_updated_at();
create trigger barberia_memberships_updated_at
before update on public.barberia_memberships
for each row execute function public.set_updated_at();
create trigger barberia_settings_updated_at
before update on public.barberia_settings
for each row execute function public.set_updated_at();
create trigger barberia_domains_updated_at
before update on public.barberia_domains
for each row execute function public.set_updated_at();
create trigger barberia_media_updated_at
before update on public.barberia_media
for each row execute function public.set_updated_at();

create trigger audit_barberias
after insert or update or delete on public.barberias
for each row execute function public.audit_row_change();
create trigger audit_barberia_memberships
after insert or update or delete on public.barberia_memberships
for each row execute function public.audit_row_change();
create trigger audit_barberia_settings
after insert or update or delete on public.barberia_settings
for each row execute function public.audit_row_change();
create trigger audit_barberia_domains
after insert or update or delete on public.barberia_domains
for each row execute function public.audit_row_change();

alter table public.templates enable row level security;
alter table public.plans enable row level security;
alter table public.profiles enable row level security;
alter table public.platform_user_roles enable row level security;
alter table public.barberias enable row level security;
alter table public.barberia_memberships enable row level security;
alter table public.barberia_settings enable row level security;
alter table public.barberia_domains enable row level security;
alter table public.barberia_media enable row level security;
alter table public.support_sessions enable row level security;
alter table public.audit_logs enable row level security;
alter table public.request_rate_limits enable row level security;

create policy templates_authenticated_read
on public.templates for select to authenticated
using (is_active);
create policy templates_superadmin_all
on public.templates for all to authenticated
using (public.is_platform_superadmin())
with check (public.is_platform_superadmin());

create policy plans_authenticated_read
on public.plans for select to authenticated
using (is_active);
create policy plans_superadmin_all
on public.plans for all to authenticated
using (public.is_platform_superadmin())
with check (public.is_platform_superadmin());

create policy profiles_scoped_read
on public.profiles for select to authenticated
using (public.can_read_profile(id));
create policy profiles_owner_update
on public.profiles for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy platform_roles_superadmin_read
on public.platform_user_roles for select to authenticated
using (public.is_platform_superadmin());
create policy platform_roles_superadmin_all
on public.platform_user_roles for all to authenticated
using (public.is_platform_superadmin())
with check (public.is_platform_superadmin());

create policy barberias_member_read
on public.barberias for select to authenticated
using (public.is_platform_superadmin() or public.is_barberia_member(id));
create policy barberias_superadmin_insert
on public.barberias for insert to authenticated
with check (public.is_platform_superadmin());
create policy barberias_admin_update
on public.barberias for update to authenticated
using (public.is_barberia_admin(id))
with check (public.is_barberia_admin(id));

create policy memberships_scoped_read
on public.barberia_memberships for select to authenticated
using (
  profile_id = auth.uid()
  or public.is_platform_superadmin()
  or public.is_barberia_admin(barberia_id)
);
create policy memberships_admin_insert
on public.barberia_memberships for insert to authenticated
with check (public.is_barberia_admin(barberia_id));
create policy memberships_admin_update
on public.barberia_memberships for update to authenticated
using (public.is_barberia_admin(barberia_id))
with check (public.is_barberia_admin(barberia_id));
create policy memberships_admin_delete
on public.barberia_memberships for delete to authenticated
using (public.is_barberia_admin(barberia_id));

create policy settings_member_read
on public.barberia_settings for select to authenticated
using (public.is_platform_superadmin() or public.is_barberia_member(barberia_id));
create policy settings_admin_insert
on public.barberia_settings for insert to authenticated
with check (public.is_barberia_admin(barberia_id));
create policy settings_admin_update
on public.barberia_settings for update to authenticated
using (public.is_barberia_admin(barberia_id))
with check (public.is_barberia_admin(barberia_id));

create policy domains_member_read
on public.barberia_domains for select to authenticated
using (public.is_platform_superadmin() or public.is_barberia_member(barberia_id));
create policy domains_admin_insert
on public.barberia_domains for insert to authenticated
with check (public.is_barberia_admin(barberia_id));
create policy domains_admin_update
on public.barberia_domains for update to authenticated
using (public.is_barberia_admin(barberia_id))
with check (public.is_barberia_admin(barberia_id));
create policy domains_admin_delete
on public.barberia_domains for delete to authenticated
using (public.is_barberia_admin(barberia_id));

create policy media_member_read
on public.barberia_media for select to authenticated
using (public.is_platform_superadmin() or public.is_barberia_member(barberia_id));
create policy media_admin_all
on public.barberia_media for all to authenticated
using (public.is_barberia_admin(barberia_id))
with check (public.is_barberia_admin(barberia_id));

create policy support_sessions_scoped_read
on public.support_sessions for select to authenticated
using (
  public.is_platform_superadmin()
  or public.has_barberia_role(
    barberia_id,
    array['admin_barberia']::public.membership_role[]
  )
);
create policy support_sessions_superadmin_all
on public.support_sessions for all to authenticated
using (public.is_platform_superadmin())
with check (public.is_platform_superadmin());

create policy audit_logs_scoped_read
on public.audit_logs for select to authenticated
using (
  public.is_platform_superadmin()
  or (
    barberia_id is not null
    and public.has_barberia_role(
      barberia_id,
      array['admin_barberia']::public.membership_role[]
    )
  )
);

create policy request_rate_limits_superadmin_read
on public.request_rate_limits for select to authenticated
using (public.is_platform_superadmin());

grant usage on schema public to anon, authenticated, service_role;

grant select on public.templates, public.plans, public.profiles,
  public.platform_user_roles, public.barberias, public.barberia_memberships,
  public.barberia_settings, public.barberia_domains, public.barberia_media,
  public.support_sessions, public.audit_logs to authenticated;
grant insert, update, delete on public.templates, public.plans,
  public.platform_user_roles, public.barberias, public.barberia_memberships,
  public.barberia_settings, public.barberia_domains, public.barberia_media,
  public.support_sessions to authenticated;
grant update on public.profiles to authenticated;

grant all privileges on all tables in schema public to service_role;

revoke all on function public.set_updated_at() from public;
revoke all on function public.handle_new_user() from public;
revoke all on function public.audit_row_change() from public;
revoke all on function public.is_platform_superadmin(uuid) from public;
revoke all on function public.is_barberia_member(uuid, uuid) from public;
revoke all on function public.has_barberia_role(uuid, public.membership_role[], uuid) from public;
revoke all on function public.is_barberia_admin(uuid, uuid) from public;
revoke all on function public.can_read_profile(uuid, uuid) from public;
revoke all on function public.check_request_rate_limit(text, text, integer, integer) from public;
revoke all on function public.resolve_public_barberia(text) from public;
revoke all on function public.create_barberia(text, text, text, text, uuid) from public;

grant execute on function public.is_platform_superadmin(uuid),
  public.is_barberia_member(uuid, uuid),
  public.has_barberia_role(uuid, public.membership_role[], uuid),
  public.is_barberia_admin(uuid, uuid),
  public.can_read_profile(uuid, uuid)
  to authenticated, service_role;
grant execute on function public.resolve_public_barberia(text) to anon, authenticated, service_role;
grant execute on function public.create_barberia(text, text, text, text, uuid)
  to authenticated, service_role;
grant execute on function public.check_request_rate_limit(text, text, integer, integer)
  to service_role;

commit;
