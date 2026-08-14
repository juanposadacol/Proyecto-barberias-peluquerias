begin;

create extension if not exists btree_gist with schema extensions;

create type public.appointment_status as enum (
  'pending',
  'confirmed',
  'attended',
  'cancelled',
  'no_show'
);
create type public.booking_channel as enum ('web', 'admin', 'phone', 'whatsapp');
create type public.schedule_block_type as enum (
  'break',
  'day_off',
  'vacation',
  'holiday',
  'absence',
  'maintenance',
  'other'
);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  slug text not null check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text not null check (char_length(name) between 2 and 120),
  description text,
  price numeric(16,2) not null check (price >= 0),
  duration_minutes integer not null check (duration_minutes between 5 and 720),
  is_active boolean not null default true,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint services_identity_uq unique (barberia_id, id),
  constraint services_slug_uq unique (barberia_id, slug)
);

create index services_tenant_idx
  on public.services(barberia_id, is_active, sort_order, name);

create table public.barbers (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  profile_id uuid references public.profiles(id) on delete set null,
  name text not null check (char_length(name) between 2 and 140),
  photo_url text,
  bio text,
  specialty text,
  is_active boolean not null default true,
  sort_order integer not null default 0 check (sort_order >= 0),
  created_by uuid references public.profiles(id) on delete set null,
  updated_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint barbers_identity_uq unique (barberia_id, id)
);

create unique index barbers_profile_uq
  on public.barbers(barberia_id, profile_id)
  where profile_id is not null;
create index barbers_tenant_idx
  on public.barbers(barberia_id, is_active, sort_order, name);

create table public.barber_services (
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  barber_id uuid not null,
  service_id uuid not null,
  price_override numeric(16,2) check (price_override is null or price_override >= 0),
  duration_override_minutes integer check (
    duration_override_minutes is null or duration_override_minutes between 5 and 720
  ),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (barberia_id, barber_id, service_id),
  constraint barber_services_barber_fk foreign key (barberia_id, barber_id)
    references public.barbers(barberia_id, id) on delete restrict,
  constraint barber_services_service_fk foreign key (barberia_id, service_id)
    references public.services(barberia_id, id) on delete restrict
);

create index barber_services_service_idx
  on public.barber_services(barberia_id, service_id, barber_id)
  where is_active;

create table public.business_hours (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  weekday smallint not null check (weekday between 0 and 6),
  opens_at time not null,
  closes_at time not null,
  valid_from date not null default current_date,
  valid_until date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint business_hours_identity_uq unique (barberia_id, id),
  constraint business_hours_interval_check check (opens_at < closes_at),
  constraint business_hours_dates_check check (valid_until is null or valid_until >= valid_from),
  constraint business_hours_slot_uq unique (barberia_id, weekday, opens_at, valid_from)
);

create index business_hours_tenant_idx
  on public.business_hours(barberia_id, weekday, valid_from, valid_until)
  where is_active;

create table public.barber_hours (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  barber_id uuid not null,
  weekday smallint not null check (weekday between 0 and 6),
  starts_at time not null,
  ends_at time not null,
  valid_from date not null default current_date,
  valid_until date,
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint barber_hours_identity_uq unique (barberia_id, id),
  constraint barber_hours_barber_fk foreign key (barberia_id, barber_id)
    references public.barbers(barberia_id, id) on delete restrict,
  constraint barber_hours_interval_check check (starts_at < ends_at),
  constraint barber_hours_dates_check check (valid_until is null or valid_until >= valid_from),
  constraint barber_hours_slot_uq unique (barberia_id, barber_id, weekday, starts_at, valid_from)
);

create index barber_hours_tenant_idx
  on public.barber_hours(barberia_id, barber_id, weekday, valid_from, valid_until)
  where is_active;

create table public.schedule_blocks (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  barber_id uuid,
  block_type public.schedule_block_type not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  reason text,
  is_active boolean not null default true,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint schedule_blocks_identity_uq unique (barberia_id, id),
  constraint schedule_blocks_barber_fk foreign key (barberia_id, barber_id)
    references public.barbers(barberia_id, id) on delete restrict,
  constraint schedule_blocks_interval_check check (starts_at < ends_at)
);

create index schedule_blocks_tenant_idx
  on public.schedule_blocks(barberia_id, starts_at, ends_at, barber_id)
  where is_active;

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  full_name text not null check (char_length(full_name) between 2 and 140),
  phone text not null,
  phone_key text generated always as (public.phone_key(phone)) stored,
  first_visit_at timestamptz,
  last_visit_at timestamptz,
  total_visits integer not null default 0 check (total_visits >= 0),
  total_spent numeric(16,2) not null default 0 check (total_spent >= 0),
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint customers_identity_uq unique (barberia_id, id),
  constraint customers_phone_check check (public.phone_key(phone) ~ '^[1-9][0-9]{9}$'),
  constraint customers_phone_uq unique (barberia_id, phone_key)
);

create index customers_tenant_name_idx
  on public.customers(barberia_id, lower(full_name));
create index customers_tenant_visit_idx
  on public.customers(barberia_id, last_visit_at desc nulls last);

create table public.barberia_counters (
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  counter_key text not null check (counter_key ~ '^[a-z][a-z0-9_]{1,39}$'),
  current_value bigint not null default 0 check (current_value >= 0),
  updated_at timestamptz not null default now(),
  primary key (barberia_id, counter_key)
);

create table public.appointments (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  appointment_number text not null,
  idempotency_key uuid not null,
  customer_id uuid not null,
  service_id uuid not null,
  barber_id uuid not null,
  customer_name_snapshot text not null,
  customer_phone_snapshot text not null,
  service_name_snapshot text not null,
  barber_name_snapshot text not null,
  duration_minutes_snapshot integer not null check (duration_minutes_snapshot between 5 and 720),
  price_snapshot numeric(16,2) not null check (price_snapshot >= 0),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  status public.appointment_status not null default 'pending',
  channel public.booking_channel not null default 'web',
  customer_notes text,
  internal_notes text,
  public_token_hash text not null,
  created_by uuid references public.profiles(id) on delete set null,
  cancelled_by uuid references public.profiles(id) on delete set null,
  attended_by uuid references public.profiles(id) on delete set null,
  confirmed_at timestamptz,
  attended_at timestamptz,
  cancelled_at timestamptz,
  no_show_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint appointments_identity_uq unique (barberia_id, id),
  constraint appointments_number_uq unique (barberia_id, appointment_number),
  constraint appointments_idempotency_uq unique (barberia_id, idempotency_key),
  constraint appointments_customer_fk foreign key (barberia_id, customer_id)
    references public.customers(barberia_id, id) on delete restrict,
  constraint appointments_service_fk foreign key (barberia_id, service_id)
    references public.services(barberia_id, id) on delete restrict,
  constraint appointments_barber_fk foreign key (barberia_id, barber_id)
    references public.barbers(barberia_id, id) on delete restrict,
  constraint appointments_interval_check check (starts_at < ends_at),
  constraint appointments_duration_check check (
    ends_at = starts_at + make_interval(mins => duration_minutes_snapshot)
  ),
  constraint appointments_customer_phone_check check (
    public.phone_key(customer_phone_snapshot) ~ '^[1-9][0-9]{9}$'
  ),
  constraint appointments_no_overlap exclude using gist (
    barber_id with =,
    tstzrange(starts_at, ends_at, '[)') with &&
  ) where (status in ('pending', 'confirmed'))
);

create index appointments_tenant_agenda_idx
  on public.appointments(barberia_id, starts_at, status, barber_id);
create index appointments_customer_idx
  on public.appointments(barberia_id, customer_id, starts_at desc);

create table public.appointment_history (
  id uuid primary key default gen_random_uuid(),
  barberia_id uuid not null references public.barberias(id) on delete restrict,
  appointment_id uuid not null,
  previous_status public.appointment_status,
  new_status public.appointment_status not null,
  changed_by uuid references public.profiles(id) on delete set null,
  reason text,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata) = 'object'),
  created_at timestamptz not null default now(),
  constraint appointment_history_appointment_fk foreign key (barberia_id, appointment_id)
    references public.appointments(barberia_id, id) on delete restrict,
  constraint appointment_history_transition_check check (
    previous_status is null or previous_status <> new_status
  )
);

create index appointment_history_tenant_idx
  on public.appointment_history(barberia_id, appointment_id, created_at desc);

create or replace function public.current_barber_id(
  p_barberia_id uuid,
  p_user_id uuid default auth.uid()
)
returns uuid
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select b.id
  from public.barbers b
  where b.barberia_id = p_barberia_id
    and b.profile_id = p_user_id
    and b.is_active
  limit 1;
$$;

create or replace function public.next_barberia_counter(
  p_barberia_id uuid,
  p_counter_key text
)
returns bigint
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_value bigint;
begin
  insert into public.barberia_counters (barberia_id, counter_key, current_value)
  values (p_barberia_id, p_counter_key, 1)
  on conflict (barberia_id, counter_key)
  do update set
    current_value = public.barberia_counters.current_value + 1,
    updated_at = now()
  returning current_value into v_value;

  return v_value;
end;
$$;

create or replace function public.get_available_slots(
  p_hostname text,
  p_service_id uuid,
  p_date date,
  p_barber_id uuid default null
)
returns table (
  barber_id uuid,
  barber_name text,
  starts_at timestamptz,
  ends_at timestamptz
)
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  with tenant as (
    select
      b.id as barberia_id,
      b.timezone,
      bs.slot_interval_minutes,
      bs.booking_horizon_days,
      bs.minimum_notice_minutes
    from public.barberia_domains bd
    join public.barberias b on b.id = bd.barberia_id
    join public.barberia_settings bs on bs.barberia_id = b.id
    where bd.hostname = regexp_replace(lower(trim(p_hostname)), ':[0-9]+$', '')
      and bd.status = 'active'
      and b.status = 'active'
      and bs.is_published
    limit 1
  ), selected_service as (
    select s.*, t.timezone, t.slot_interval_minutes, t.booking_horizon_days,
      t.minimum_notice_minutes
    from tenant t
    join public.services s
      on s.barberia_id = t.barberia_id
     and s.id = p_service_id
     and s.is_active
    where p_date between (now() at time zone t.timezone)::date
      and (now() at time zone t.timezone)::date + t.booking_horizon_days
  ), candidates as (
    select
      b.id as barber_id,
      b.name as barber_name,
      s.barberia_id,
      s.timezone,
      s.slot_interval_minutes,
      s.minimum_notice_minutes,
      coalesce(bs.duration_override_minutes, s.duration_minutes) as duration_minutes
    from selected_service s
    join public.barber_services bs
      on bs.barberia_id = s.barberia_id
     and bs.service_id = s.id
     and bs.is_active
    join public.barbers b
      on b.barberia_id = bs.barberia_id
     and b.id = bs.barber_id
     and b.is_active
    where p_barber_id is null or b.id = p_barber_id
  ), availability_windows as (
    select
      c.*,
      greatest(bh.opens_at, wh.starts_at) as window_start,
      least(bh.closes_at, wh.ends_at) as window_end
    from candidates c
    join public.business_hours bh
      on bh.barberia_id = c.barberia_id
     and bh.weekday = extract(dow from p_date)::smallint
     and bh.is_active
     and bh.valid_from <= p_date
     and (bh.valid_until is null or bh.valid_until >= p_date)
    join public.barber_hours wh
      on wh.barberia_id = c.barberia_id
     and wh.barber_id = c.barber_id
     and wh.weekday = bh.weekday
     and wh.is_active
     and wh.valid_from <= p_date
     and (wh.valid_until is null or wh.valid_until >= p_date)
    where greatest(bh.opens_at, wh.starts_at) < least(bh.closes_at, wh.ends_at)
  ), generated_slots as (
    select
      w.barberia_id,
      w.barber_id,
      w.barber_name,
      slot.starts_at,
      slot.starts_at + make_interval(mins => w.duration_minutes) as ends_at,
      w.minimum_notice_minutes
    from availability_windows w
    cross join lateral generate_series(
      (p_date + w.window_start) at time zone w.timezone,
      ((p_date + w.window_end) at time zone w.timezone)
        - make_interval(mins => w.duration_minutes),
      make_interval(mins => w.slot_interval_minutes)
    ) as slot(starts_at)
  )
  select g.barber_id, g.barber_name, g.starts_at, g.ends_at
  from generated_slots g
  where g.starts_at >= now() + make_interval(mins => g.minimum_notice_minutes)
    and not exists (
      select 1
      from public.schedule_blocks sb
      where sb.barberia_id = g.barberia_id
        and sb.is_active
        and (sb.barber_id is null or sb.barber_id = g.barber_id)
        and tstzrange(sb.starts_at, sb.ends_at, '[)')
          && tstzrange(g.starts_at, g.ends_at, '[)')
    )
    and not exists (
      select 1
      from public.appointments a
      where a.barberia_id = g.barberia_id
        and a.barber_id = g.barber_id
        and a.status in ('pending', 'confirmed')
        and tstzrange(a.starts_at, a.ends_at, '[)')
          && tstzrange(g.starts_at, g.ends_at, '[)')
    )
  order by g.starts_at, g.barber_name;
$$;

create or replace function public.book_public_appointment(
  p_hostname text,
  p_service_id uuid,
  p_barber_id uuid,
  p_starts_at timestamptz,
  p_customer_name text,
  p_customer_phone text,
  p_customer_notes text,
  p_idempotency_key uuid
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_barberia_id uuid;
  v_timezone text;
  v_service public.services%rowtype;
  v_barber record;
  v_customer_id uuid;
  v_appointment_id uuid;
  v_appointment_number text;
  v_duration integer;
  v_price numeric(16,2);
  v_end timestamptz;
  v_public_token uuid;
  v_existing record;
begin
  if p_idempotency_key is null then
    raise exception using errcode = '22023', message = 'IDEMPOTENCY_KEY_REQUIRED';
  end if;

  if char_length(trim(p_customer_name)) not between 2 and 140
    or public.phone_key(p_customer_phone) !~ '^[1-9][0-9]{9}$' then
    raise exception using errcode = '22023', message = 'INVALID_CUSTOMER';
  end if;

  select b.id, b.timezone into v_barberia_id, v_timezone
  from public.barberia_domains bd
  join public.barberias b on b.id = bd.barberia_id
  join public.barberia_settings settings on settings.barberia_id = b.id
  where bd.hostname = regexp_replace(lower(trim(p_hostname)), ':[0-9]+$', '')
    and bd.status = 'active'
    and b.status = 'active'
    and settings.is_published
  limit 1;

  if v_barberia_id is null then
    raise exception using errcode = '22023', message = 'BARBERIA_NOT_AVAILABLE';
  end if;

  select a.id, a.appointment_number into v_existing
  from public.appointments a
  where a.barberia_id = v_barberia_id
    and a.idempotency_key = p_idempotency_key;

  if found then
    return jsonb_build_object(
      'appointment_id', v_existing.id,
      'appointment_number', v_existing.appointment_number,
      'idempotent_replay', true
    );
  end if;

  select * into v_service
  from public.services s
  where s.barberia_id = v_barberia_id
    and s.id = p_service_id
    and s.is_active;

  if v_service.id is null then
    raise exception using errcode = '22023', message = 'SERVICE_NOT_AVAILABLE';
  end if;

  for v_barber in
    select
      b.id,
      b.name,
      coalesce(bs.duration_override_minutes, v_service.duration_minutes) as duration_minutes,
      coalesce(bs.price_override, v_service.price) as price
    from public.barbers b
    join public.barber_services bs
      on bs.barberia_id = b.barberia_id
     and bs.barber_id = b.id
     and bs.service_id = v_service.id
     and bs.is_active
    where b.barberia_id = v_barberia_id
      and b.is_active
      and (p_barber_id is null or b.id = p_barber_id)
    order by b.sort_order, b.name, b.id
  loop
    perform pg_advisory_xact_lock(
      hashtextextended(v_barber.id::text || ':' || (p_starts_at at time zone v_timezone)::date::text, 0)
    );

    if exists (
      select 1
      from public.get_available_slots(
        p_hostname,
        p_service_id,
        (p_starts_at at time zone v_timezone)::date,
        v_barber.id
      ) available
      where available.starts_at = p_starts_at
    ) then
      v_duration := v_barber.duration_minutes;
      v_price := v_barber.price;
      v_end := p_starts_at + make_interval(mins => v_duration);

      insert into public.customers (barberia_id, full_name, phone)
      values (
        v_barberia_id,
        trim(p_customer_name),
        public.phone_key(p_customer_phone)
      )
      on conflict (barberia_id, phone_key)
      do update set
        full_name = excluded.full_name,
        updated_at = now()
      returning id into v_customer_id;

      v_appointment_number := 'CIT-' || lpad(
        public.next_barberia_counter(v_barberia_id, 'appointments')::text,
        8,
        '0'
      );
      v_public_token := gen_random_uuid();

      begin
        insert into public.appointments (
          barberia_id,
          appointment_number,
          idempotency_key,
          customer_id,
          service_id,
          barber_id,
          customer_name_snapshot,
          customer_phone_snapshot,
          service_name_snapshot,
          barber_name_snapshot,
          duration_minutes_snapshot,
          price_snapshot,
          starts_at,
          ends_at,
          status,
          channel,
          customer_notes,
          public_token_hash
        ) values (
          v_barberia_id,
          v_appointment_number,
          p_idempotency_key,
          v_customer_id,
          v_service.id,
          v_barber.id,
          trim(p_customer_name),
          public.phone_key(p_customer_phone),
          v_service.name,
          v_barber.name,
          v_duration,
          v_price,
          p_starts_at,
          v_end,
          'pending',
          'web',
          nullif(trim(p_customer_notes), ''),
          encode(extensions.digest(v_public_token::text, 'sha256'), 'hex')
        )
        returning id into v_appointment_id;
      exception
        when exclusion_violation then
          continue;
      end;

      insert into public.appointment_history (
        barberia_id,
        appointment_id,
        previous_status,
        new_status,
        metadata
      ) values (
        v_barberia_id,
        v_appointment_id,
        null,
        'pending',
        jsonb_build_object('channel', 'web')
      );

      return jsonb_build_object(
        'appointment_id', v_appointment_id,
        'appointment_number', v_appointment_number,
        'public_token', v_public_token,
        'barber_id', v_barber.id,
        'barber_name', v_barber.name,
        'service_name', v_service.name,
        'starts_at', p_starts_at,
        'ends_at', v_end,
        'price', v_price,
        'status', 'pending',
        'idempotent_replay', false
      );
    end if;
  end loop;

  raise exception using errcode = 'P0001', message = 'SLOT_UNAVAILABLE';
end;
$$;

create or replace function public.transition_appointment(
  p_appointment_id uuid,
  p_target_status public.appointment_status,
  p_reason text default null
)
returns public.appointments
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_appointment public.appointments%rowtype;
  v_previous_status public.appointment_status;
  v_is_admin boolean;
  v_is_assigned_barber boolean;
begin
  select * into v_appointment
  from public.appointments
  where id = p_appointment_id
  for update;

  if v_appointment.id is null then
    raise exception using errcode = 'P0002', message = 'APPOINTMENT_NOT_FOUND';
  end if;

  v_is_admin := coalesce(public.is_barberia_admin(v_appointment.barberia_id), false);
  v_is_assigned_barber := coalesce(
    public.current_barber_id(v_appointment.barberia_id) = v_appointment.barber_id,
    false
  );

  if not v_is_admin and not v_is_assigned_barber then
    raise exception using errcode = '42501', message = 'APPOINTMENT_ACCESS_DENIED';
  end if;

  if v_is_assigned_barber and not v_is_admin
    and p_target_status not in ('attended', 'no_show') then
    raise exception using errcode = '42501', message = 'BARBER_TRANSITION_DENIED';
  end if;

  if not (
    (v_appointment.status = 'pending' and p_target_status in ('confirmed', 'cancelled'))
    or (v_appointment.status = 'confirmed' and p_target_status in ('attended', 'cancelled', 'no_show'))
  ) then
    raise exception using errcode = '22023', message = 'INVALID_APPOINTMENT_TRANSITION';
  end if;

  v_previous_status := v_appointment.status;

  update public.appointments
  set
    status = p_target_status,
    confirmed_at = case when p_target_status = 'confirmed' then now() else confirmed_at end,
    attended_at = case when p_target_status = 'attended' then now() else attended_at end,
    attended_by = case when p_target_status = 'attended' then auth.uid() else attended_by end,
    cancelled_at = case when p_target_status = 'cancelled' then now() else cancelled_at end,
    cancelled_by = case when p_target_status = 'cancelled' then auth.uid() else cancelled_by end,
    no_show_at = case when p_target_status = 'no_show' then now() else no_show_at end,
    updated_at = now()
  where id = p_appointment_id
  returning * into v_appointment;

  insert into public.appointment_history (
    barberia_id,
    appointment_id,
    previous_status,
    new_status,
    changed_by,
    reason
  ) values (
    v_appointment.barberia_id,
    v_appointment.id,
    v_previous_status,
    p_target_status,
    auth.uid(),
    nullif(trim(p_reason), '')
  );

  if p_target_status = 'attended' then
    update public.customers
    set
      first_visit_at = coalesce(first_visit_at, v_appointment.attended_at),
      last_visit_at = v_appointment.attended_at,
      total_visits = total_visits + 1,
      updated_at = now()
    where id = v_appointment.customer_id;
  end if;

  return v_appointment;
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
      'tagline', settings.tagline,
      'description', settings.description,
      'logo_url', settings.logo_url,
      'hero_image_url', settings.hero_image_url,
      'primary_color', settings.primary_color,
      'accent_color', settings.accent_color
    ),
    'contact', jsonb_build_object(
      'phone', settings.contact_phone,
      'whatsapp', settings.whatsapp_phone,
      'email', settings.email,
      'address', settings.address,
      'city', settings.city,
      'department', settings.department,
      'latitude', settings.latitude,
      'longitude', settings.longitude,
      'google_maps_url', settings.google_maps_url,
      'instagram_url', settings.instagram_url,
      'facebook_url', settings.facebook_url
    ),
    'booking', jsonb_build_object(
      'slot_interval_minutes', settings.slot_interval_minutes,
      'booking_horizon_days', settings.booking_horizon_days,
      'minimum_notice_minutes', settings.minimum_notice_minutes
    ),
    'services', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', s.id,
        'slug', s.slug,
        'name', s.name,
        'description', s.description,
        'price', s.price,
        'duration_minutes', s.duration_minutes
      ) order by s.sort_order, s.name)
      from public.services s
      where s.barberia_id = b.id and s.is_active
    ), '[]'::jsonb),
    'barbers', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', br.id,
        'name', br.name,
        'photo_url', br.photo_url,
        'bio', br.bio,
        'specialty', br.specialty,
        'service_ids', coalesce((
          select jsonb_agg(bs.service_id order by bs.service_id)
          from public.barber_services bs
          where bs.barberia_id = br.barberia_id
            and bs.barber_id = br.id
            and bs.is_active
        ), '[]'::jsonb)
      ) order by br.sort_order, br.name)
      from public.barbers br
      where br.barberia_id = b.id and br.is_active
    ), '[]'::jsonb),
    'hours', coalesce((
      select jsonb_agg(jsonb_build_object(
        'weekday', bh.weekday,
        'opens_at', bh.opens_at,
        'closes_at', bh.closes_at
      ) order by bh.weekday, bh.opens_at)
      from public.business_hours bh
      where bh.barberia_id = b.id
        and bh.is_active
        and bh.valid_from <= current_date
        and (bh.valid_until is null or bh.valid_until >= current_date)
    ), '[]'::jsonb),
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
  join public.barberia_settings settings on settings.barberia_id = b.id
  join public.templates t on t.id = settings.template_id
  where bd.hostname = regexp_replace(lower(trim(p_hostname)), ':[0-9]+$', '')
    and bd.status = 'active'
    and b.status = 'active'
    and settings.is_published
    and t.is_active
  limit 1;
$$;

create trigger services_updated_at
before update on public.services
for each row execute function public.set_updated_at();
create trigger barbers_updated_at
before update on public.barbers
for each row execute function public.set_updated_at();
create trigger barber_services_updated_at
before update on public.barber_services
for each row execute function public.set_updated_at();
create trigger business_hours_updated_at
before update on public.business_hours
for each row execute function public.set_updated_at();
create trigger barber_hours_updated_at
before update on public.barber_hours
for each row execute function public.set_updated_at();
create trigger schedule_blocks_updated_at
before update on public.schedule_blocks
for each row execute function public.set_updated_at();
create trigger customers_updated_at
before update on public.customers
for each row execute function public.set_updated_at();
create trigger appointments_updated_at
before update on public.appointments
for each row execute function public.set_updated_at();

create trigger audit_services
after insert or update or delete on public.services
for each row execute function public.audit_row_change();
create trigger audit_barbers
after insert or update or delete on public.barbers
for each row execute function public.audit_row_change();
create trigger audit_business_hours
after insert or update or delete on public.business_hours
for each row execute function public.audit_row_change();
create trigger audit_barber_hours
after insert or update or delete on public.barber_hours
for each row execute function public.audit_row_change();
create trigger audit_schedule_blocks
after insert or update or delete on public.schedule_blocks
for each row execute function public.audit_row_change();
create trigger audit_customers
after insert or update or delete on public.customers
for each row execute function public.audit_row_change();
create trigger audit_appointments
after insert or update on public.appointments
for each row execute function public.audit_row_change();

alter table public.services enable row level security;
alter table public.barbers enable row level security;
alter table public.barber_services enable row level security;
alter table public.business_hours enable row level security;
alter table public.barber_hours enable row level security;
alter table public.schedule_blocks enable row level security;
alter table public.customers enable row level security;
alter table public.barberia_counters enable row level security;
alter table public.appointments enable row level security;
alter table public.appointment_history enable row level security;

create policy services_member_read
on public.services for select to authenticated
using (public.is_platform_superadmin() or public.is_barberia_member(barberia_id));
create policy services_admin_all
on public.services for all to authenticated
using (public.is_barberia_admin(barberia_id))
with check (public.is_barberia_admin(barberia_id));

create policy barbers_member_read
on public.barbers for select to authenticated
using (public.is_platform_superadmin() or public.is_barberia_member(barberia_id));
create policy barbers_admin_all
on public.barbers for all to authenticated
using (public.is_barberia_admin(barberia_id))
with check (public.is_barberia_admin(barberia_id));

create policy barber_services_member_read
on public.barber_services for select to authenticated
using (public.is_platform_superadmin() or public.is_barberia_member(barberia_id));
create policy barber_services_admin_all
on public.barber_services for all to authenticated
using (public.is_barberia_admin(barberia_id))
with check (public.is_barberia_admin(barberia_id));

create policy business_hours_member_read
on public.business_hours for select to authenticated
using (public.is_platform_superadmin() or public.is_barberia_member(barberia_id));
create policy business_hours_admin_all
on public.business_hours for all to authenticated
using (public.is_barberia_admin(barberia_id))
with check (public.is_barberia_admin(barberia_id));

create policy barber_hours_member_read
on public.barber_hours for select to authenticated
using (public.is_platform_superadmin() or public.is_barberia_member(barberia_id));
create policy barber_hours_admin_all
on public.barber_hours for all to authenticated
using (public.is_barberia_admin(barberia_id))
with check (public.is_barberia_admin(barberia_id));

create policy schedule_blocks_member_read
on public.schedule_blocks for select to authenticated
using (public.is_platform_superadmin() or public.is_barberia_member(barberia_id));
create policy schedule_blocks_admin_all
on public.schedule_blocks for all to authenticated
using (public.is_barberia_admin(barberia_id))
with check (public.is_barberia_admin(barberia_id));

create policy customers_member_read
on public.customers for select to authenticated
using (public.is_platform_superadmin() or public.is_barberia_member(barberia_id));
create policy customers_admin_insert
on public.customers for insert to authenticated
with check (public.is_barberia_admin(barberia_id));
create policy customers_admin_update
on public.customers for update to authenticated
using (public.is_barberia_admin(barberia_id))
with check (public.is_barberia_admin(barberia_id));

create policy counters_superadmin_read
on public.barberia_counters for select to authenticated
using (public.is_platform_superadmin());

create policy appointments_scoped_read
on public.appointments for select to authenticated
using (
  public.is_barberia_admin(barberia_id)
  or public.current_barber_id(barberia_id) = barber_id
);
create policy appointments_admin_insert
on public.appointments for insert to authenticated
with check (public.is_barberia_admin(barberia_id));
create policy appointments_admin_update
on public.appointments for update to authenticated
using (public.is_barberia_admin(barberia_id))
with check (public.is_barberia_admin(barberia_id));

create policy appointment_history_scoped_read
on public.appointment_history for select to authenticated
using (
  public.is_barberia_admin(barberia_id)
  or exists (
    select 1
    from public.appointments a
    where a.barberia_id = appointment_history.barberia_id
      and a.id = appointment_history.appointment_id
      and a.barber_id = public.current_barber_id(appointment_history.barberia_id)
  )
);

grant select, insert, update, delete on public.services, public.barbers,
  public.barber_services, public.business_hours, public.barber_hours,
  public.schedule_blocks to authenticated;
grant select, insert, update on public.customers, public.appointments to authenticated;
grant select on public.appointment_history to authenticated;
grant all privileges on public.services, public.barbers, public.barber_services,
  public.business_hours, public.barber_hours, public.schedule_blocks,
  public.customers, public.barberia_counters, public.appointments,
  public.appointment_history to service_role;

revoke all on function public.current_barber_id(uuid, uuid) from public;
revoke all on function public.next_barberia_counter(uuid, text) from public;
revoke all on function public.get_available_slots(text, uuid, date, uuid) from public;
revoke all on function public.book_public_appointment(text, uuid, uuid, timestamptz, text, text, text, uuid) from public;
revoke all on function public.transition_appointment(uuid, public.appointment_status, text) from public;

grant execute on function public.current_barber_id(uuid, uuid)
  to authenticated, service_role;
grant execute on function public.get_available_slots(text, uuid, date, uuid)
  to anon, authenticated, service_role;
grant execute on function public.book_public_appointment(text, uuid, uuid, timestamptz, text, text, text, uuid)
  to service_role;
grant execute on function public.transition_appointment(uuid, public.appointment_status, text)
  to authenticated, service_role;

commit;
