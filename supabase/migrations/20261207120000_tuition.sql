-- ICT class attendance and payments.
-- One teacher. Students sign in with email and password.
-- A student can read only their own profile, attendance, and payments.
-- Holidays are class calendar days, not personal records.
-- Present marks are written by student check-in, the classroom screen, or the teacher.
-- Payments are teacher writes only.
--
-- This script does not drop, rename, or update the existing public.attendance
-- or public.payments tables. Those still hold the older fee-tracker rows.
-- New present marks go in public.tuition_attendance.
-- New fees go in public.tuition_payments.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  role text not null check (role in ('teacher', 'student')),
  display_name text not null check (char_length(display_name) between 2 and 80),
  student_code text,
  email text not null unique check (char_length(email) between 3 and 160),
  created_at timestamptz not null default pg_catalog.now(),
  constraint profiles_role_shape check (
    (role = 'teacher' and student_code is null)
    or (role = 'student' and student_code is not null)
  )
);

create unique index profiles_student_code_key on public.profiles (student_code);
create unique index profiles_one_teacher_idx on public.profiles (role) where role = 'teacher';

create table public.class_days (
  class_date date primary key,
  kind text not null check (kind in ('class', 'holiday')),
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default pg_catalog.now()
);

create table public.tuition_attendance (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.profiles (id) on delete cascade,
  class_date date not null,
  source text not null check (source in ('checkin', 'classroom', 'teacher')),
  created_at timestamptz not null default pg_catalog.now(),
  unique (student_id, class_date)
);

create index tuition_attendance_class_date_idx on public.tuition_attendance (class_date);
create index tuition_attendance_student_idx on public.tuition_attendance (student_id);

create table public.tuition_payments (
  id bigint generated always as identity primary key,
  student_id uuid not null references public.profiles (id) on delete cascade,
  period text not null check (period ~ '^[0-9]{4}-(0[1-9]|1[0-2])$'),
  amount_lkr integer not null check (amount_lkr > 0),
  status text not null check (status in ('due', 'paid')),
  paid_on date,
  note text check (note is null or char_length(note) <= 500),
  created_at timestamptz not null default pg_catalog.now(),
  unique (student_id, period),
  constraint tuition_payments_paid_on_matches_status check (
    (status = 'paid' and paid_on is not null)
    or (status = 'due' and paid_on is null)
  )
);

create index tuition_payments_student_idx on public.tuition_payments (student_id);
create index tuition_payments_status_idx on public.tuition_payments (status);

create or replace function public.is_teacher()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid() and role = 'teacher'
  );
$$;

create or replace function public.teacher_exists()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where role = 'teacher');
$$;

-- Opens today as a class day when the teacher has not, then records present.
-- Refuses holidays. Does not grant a table read to the caller.
create or replace function public.record_present(p_student_id uuid, p_source text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_today date;
  v_kind text;
begin
  if p_source not in ('checkin', 'classroom') then
    return pg_catalog.jsonb_build_object('ok', false, 'error', 'Attendance could not be saved.');
  end if;

  if not exists (
    select 1 from public.profiles
    where id = p_student_id and role = 'student'
  ) then
    return pg_catalog.jsonb_build_object('ok', false, 'error', 'That student ID is not registered.');
  end if;

  v_today := (pg_catalog.timezone('Asia/Colombo', pg_catalog.clock_timestamp()))::date;

  select kind into v_kind
  from public.class_days
  where class_date = v_today;

  if v_kind is null then
    insert into public.class_days (class_date, kind)
    values (v_today, 'class')
    on conflict (class_date) do nothing;

    select kind into v_kind
    from public.class_days
    where class_date = v_today;
  end if;

  if v_kind = 'holiday' then
    return pg_catalog.jsonb_build_object('ok', false, 'error', 'Today is a holiday.');
  end if;

  if v_kind is distinct from 'class' then
    return pg_catalog.jsonb_build_object('ok', false, 'error', 'Today is not open for attendance.');
  end if;

  insert into public.tuition_attendance (student_id, class_date, source)
  values (p_student_id, v_today, p_source)
  on conflict (student_id, class_date) do nothing;

  return pg_catalog.jsonb_build_object('ok', true, 'class_date', v_today);
end;
$$;

create or replace function public.student_check_in(p_student_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_role text;
  v_code text;
  v_name text;
  v_entered text;
  v_result jsonb;
begin
  v_entered := pg_catalog.upper(pg_catalog.btrim(coalesce(p_student_code, '')));
  if v_entered = '' then
    return pg_catalog.jsonb_build_object('ok', false, 'error', 'Enter your student ID.');
  end if;

  select id, role, student_code, display_name
    into v_id, v_role, v_code, v_name
  from public.profiles
  where id = auth.uid();

  if v_id is null or v_role is distinct from 'student' then
    return pg_catalog.jsonb_build_object(
      'ok', false, 'error', 'Sign in with your student account to check in.'
    );
  end if;

  if v_code is distinct from v_entered then
    return pg_catalog.jsonb_build_object(
      'ok', false, 'error', 'That student ID does not belong to this account.'
    );
  end if;

  v_result := public.record_present(v_id, 'checkin');
  if coalesce((v_result ->> 'ok')::boolean, false) then
    return v_result || pg_catalog.jsonb_build_object('display_name', v_name);
  end if;
  return v_result;
end;
$$;

create or replace function public.classroom_check_in(p_student_code text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
  v_name text;
  v_entered text;
  v_result jsonb;
begin
  v_entered := pg_catalog.upper(pg_catalog.btrim(coalesce(p_student_code, '')));
  if v_entered = '' then
    return pg_catalog.jsonb_build_object('ok', false, 'error', 'Enter a student ID.');
  end if;

  if v_entered !~ '^[A-Z0-9][A-Z0-9-]{1,31}$' then
    return pg_catalog.jsonb_build_object('ok', false, 'error', 'That student ID is not registered.');
  end if;

  select id, display_name into v_id, v_name
  from public.profiles
  where role = 'student' and student_code = v_entered;

  if v_id is null then
    return pg_catalog.jsonb_build_object('ok', false, 'error', 'That student ID is not registered.');
  end if;

  v_result := public.record_present(v_id, 'classroom');
  if coalesce((v_result ->> 'ok')::boolean, false) then
    return v_result || pg_catalog.jsonb_build_object('display_name', v_name);
  end if;
  return v_result;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_name text;
  v_code text;
  v_teachers integer;
begin
  if new.email is null or pg_catalog.btrim(new.email) = '' then
    raise exception 'An email address is required.';
  end if;

  v_name := pg_catalog.btrim(
    regexp_replace(coalesce(new.raw_user_meta_data ->> 'display_name', ''), '\s+', ' ', 'g')
  );
  v_code := nullif(
    pg_catalog.upper(pg_catalog.btrim(coalesce(new.raw_user_meta_data ->> 'student_code', ''))),
    ''
  );

  select count(*) into v_teachers from public.profiles where role = 'teacher';

  if v_teachers = 0 and new.raw_user_meta_data ->> 'role' = 'teacher' then
    if char_length(v_name) < 2 then
      v_name := 'Teacher';
    end if;
    if char_length(v_name) > 80 then
      v_name := pg_catalog.left(v_name, 80);
    end if;
    insert into public.profiles (id, role, display_name, student_code, email)
    values (new.id, 'teacher', v_name, null, pg_catalog.lower(new.email));
    return new;
  end if;

  if v_code is null or v_code !~ '^[A-Z0-9][A-Z0-9-]{1,31}$' then
    raise exception 'Enter a student ID using letters, numbers, or hyphens (2–32 characters).';
  end if;
  if char_length(v_name) < 2 or char_length(v_name) > 80 then
    raise exception 'Display name must be 2–80 characters.';
  end if;
  if exists (select 1 from public.profiles where student_code = v_code) then
    raise exception 'That student ID is already registered.';
  end if;

  insert into public.profiles (id, role, display_name, student_code, email)
  values (new.id, 'student', v_name, v_code, pg_catalog.lower(new.email));
  return new;
end;
$$;

create or replace function public.protect_profile()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.id is distinct from old.id or new.role is distinct from old.role then
    raise exception 'This account cannot be changed that way.';
  end if;

  new.email := old.email;
  new.created_at := old.created_at;
  new.display_name := pg_catalog.btrim(
    regexp_replace(coalesce(new.display_name, ''), '\s+', ' ', 'g')
  );
  if char_length(new.display_name) < 2 or char_length(new.display_name) > 80 then
    raise exception 'Display name must be 2–80 characters.';
  end if;

  if new.role = 'teacher' then
    new.student_code := null;
  else
    new.student_code := pg_catalog.upper(pg_catalog.btrim(coalesce(new.student_code, '')));
    if new.student_code !~ '^[A-Z0-9][A-Z0-9-]{1,31}$' then
      raise exception 'Enter a student ID using letters, numbers, or hyphens (2–32 characters).';
    end if;
  end if;

  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create trigger profiles_protect
  before update on public.profiles
  for each row execute function public.protect_profile();

alter table public.profiles enable row level security;
alter table public.class_days enable row level security;
alter table public.tuition_attendance enable row level security;
alter table public.tuition_payments enable row level security;

create policy profiles_select_self_or_teacher
  on public.profiles
  for select
  to authenticated
  using (id = auth.uid() or public.is_teacher());

create policy profiles_update_teacher
  on public.profiles
  for update
  to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

create policy class_days_select_signed_in
  on public.class_days
  for select
  to authenticated
  using (true);

create policy class_days_insert_teacher
  on public.class_days
  for insert
  to authenticated
  with check (public.is_teacher());

create policy class_days_update_teacher
  on public.class_days
  for update
  to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

create policy class_days_delete_teacher
  on public.class_days
  for delete
  to authenticated
  using (public.is_teacher());

create policy attendance_select_self_or_teacher
  on public.tuition_attendance
  for select
  to authenticated
  using (student_id = auth.uid() or public.is_teacher());

create policy attendance_insert_teacher
  on public.tuition_attendance
  for insert
  to authenticated
  with check (public.is_teacher());

create policy attendance_update_teacher
  on public.tuition_attendance
  for update
  to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

create policy attendance_delete_teacher
  on public.tuition_attendance
  for delete
  to authenticated
  using (public.is_teacher());

create policy payments_select_self_or_teacher
  on public.tuition_payments
  for select
  to authenticated
  using (student_id = auth.uid() or public.is_teacher());

create policy payments_insert_teacher
  on public.tuition_payments
  for insert
  to authenticated
  with check (public.is_teacher());

create policy payments_update_teacher
  on public.tuition_payments
  for update
  to authenticated
  using (public.is_teacher())
  with check (public.is_teacher());

create policy payments_delete_teacher
  on public.tuition_payments
  for delete
  to authenticated
  using (public.is_teacher());

revoke all on public.profiles from public, anon;
revoke all on public.class_days from public, anon;
revoke all on public.tuition_attendance from public, anon;
revoke all on public.tuition_payments from public, anon;

grant usage on schema public to anon, authenticated, service_role;
grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.class_days to authenticated;
grant select, insert, update, delete on public.tuition_attendance to authenticated;
grant select, insert, update, delete on public.tuition_payments to authenticated;
grant all on public.profiles, public.class_days, public.tuition_attendance, public.tuition_payments to service_role;
grant usage, select on sequence public.tuition_attendance_id_seq to authenticated, service_role;
grant usage, select on sequence public.tuition_payments_id_seq to authenticated, service_role;

revoke all on function public.is_teacher() from public, anon;
grant execute on function public.is_teacher() to authenticated;

revoke all on function public.teacher_exists() from public;
grant execute on function public.teacher_exists() to anon, authenticated;

revoke all on function public.record_present(uuid, text) from public, anon, authenticated;

-- student_check_in and classroom_check_in run as the function owner and call this.
-- Revoking it from public also removes the owner's public grant, so grant it back
-- only to the role that owns the functions.
do $$
begin
  execute format(
    'grant execute on function public.record_present(uuid, text) to %I',
    current_user
  );
end
$$;
revoke all on function public.handle_new_user() from public, anon, authenticated;
revoke all on function public.protect_profile() from public, anon, authenticated;

revoke all on function public.student_check_in(text) from public, anon;
grant execute on function public.student_check_in(text) to authenticated;

revoke all on function public.classroom_check_in(text) from public;
grant execute on function public.classroom_check_in(text) to anon, authenticated;
