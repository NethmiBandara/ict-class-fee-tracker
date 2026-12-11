-- Student photos for the classroom check-in screen.
-- Run this once in the Supabase SQL editor for the production project.
--
-- It adds profiles.photo_path and a public student-photos bucket.
-- It does not drop, rename, or update public.attendance or public.payments.

alter table public.profiles
  add column if not exists photo_path text;

alter table public.profiles
  drop constraint if exists profiles_photo_path_shape;

alter table public.profiles
  add constraint profiles_photo_path_shape
  check (
    photo_path is null
    or photo_path ~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/photo\.(jpg|png|webp)$'
  );

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'student-photos',
  'student-photos',
  true,
  2097152,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set
  public = true,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists student_photos_public_read on storage.objects;

create policy student_photos_public_read
  on storage.objects
  for select
  to anon, authenticated
  using (bucket_id = 'student-photos');
