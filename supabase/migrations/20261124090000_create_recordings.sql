-- =============================================================================
-- Recordings table
--
-- One row per uploaded recording. Files themselves live in Supabase Storage;
-- this table holds the details and the storage paths.
--
-- Security model (enforced HERE, in the database — not just in app code):
--   * Signed-in users can READ, DELETE and EDIT TEXT of their OWN rows only.
--   * Users can NOT insert rows or change file/status columns directly.
--     Those changes go through our server code, which validates uploaded
--     files first and then writes with the admin (secret) key.
--   * Anonymous visitors get NO access to this table at all. The public
--     listening page reads one published row on the server, safe columns only.
-- =============================================================================

-- Random, URL-safe public ID: 16 random bytes = 128 bits → 22 characters.
-- This is what goes in /listen/<public_id> and inside the QR code.
create or replace function public.generate_public_id()
returns text
language sql
volatile
set search_path = ''
as $$
  select translate(
    rtrim(encode(extensions.gen_random_bytes(16), 'base64'), '='),
    '+/',
    '-_'
  );
$$;

create table public.recordings (
  id                uuid primary key default gen_random_uuid(),
  owner_id          uuid not null references auth.users (id) on delete cascade,
  public_id         text not null unique default public.generate_public_id(),

  title             text not null,
  description       text,
  personal_letter   text,

  audio_path        text not null,
  audio_mime_type   text,
  audio_size_bytes  bigint,
  duration_seconds  numeric(7, 2),
  cover_path        text,          -- null = use the default cover

  -- 'pending'   = row created, files still uploading / not yet validated
  -- 'published' = files validated; the public link works
  status            text not null default 'pending',

  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),

  constraint recordings_public_id_format
    check (public_id ~ '^[A-Za-z0-9_-]{22}$'),
  constraint recordings_title_length
    check (char_length(btrim(title)) between 1 and 120),
  constraint recordings_description_length
    check (description is null or char_length(description) <= 1000),
  constraint recordings_letter_length
    check (personal_letter is null or char_length(personal_letter) <= 5000),
  constraint recordings_status_valid
    check (status in ('pending', 'published')),
  constraint recordings_audio_mime_valid
    check (audio_mime_type is null or audio_mime_type in (
      'audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a'
    )),
  constraint recordings_audio_size_positive
    check (audio_size_bytes is null or audio_size_bytes > 0),
  constraint recordings_duration_positive
    check (duration_seconds is null or duration_seconds > 0),
  -- Files must live inside the owner's own folder: "<owner_id>/…"
  constraint recordings_audio_path_in_owner_folder
    check (split_part(audio_path, '/', 1) = owner_id::text),
  constraint recordings_cover_path_in_owner_folder
    check (cover_path is null or split_part(cover_path, '/', 1) = owner_id::text),
  -- A published recording must have its file details filled in.
  constraint recordings_published_has_audio_details
    check (status = 'pending' or (audio_mime_type is not null and audio_size_bytes is not null))
);

comment on table public.recordings is
  'User audio recordings. Public access only via server-side lookup by public_id.';

-- Dashboard query: "my recordings, newest first".
create index recordings_owner_created_idx
  on public.recordings (owner_id, created_at desc);

-- Cleanup job query: "pending rows older than N hours".
create index recordings_pending_created_idx
  on public.recordings (created_at)
  where status = 'pending';

-- Keep updated_at current on every change.
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger recordings_set_updated_at
  before update on public.recordings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Permissions
-- ---------------------------------------------------------------------------

alter table public.recordings enable row level security;

-- Start from zero, then grant exactly what's needed.
-- (The project has "auto-grant API access" turned off, so nothing is implied.)
revoke all on public.recordings from anon, authenticated;

-- Our server's admin client (secret key) does inserts, file/status updates
-- and the public listening-page lookup. It bypasses RLS but still needs grants.
grant select, insert, update, delete on public.recordings to service_role;

grant select, delete on public.recordings to authenticated;
-- Column-level: users may only edit text fields. Files, status, owner and
-- public_id can't be changed through the public API at all.
grant update (title, description, personal_letter) on public.recordings to authenticated;

create policy "Users can read their own recordings"
  on public.recordings for select
  to authenticated
  using ((select auth.uid()) = owner_id);

create policy "Users can edit their own recordings"
  on public.recordings for update
  to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "Users can delete their own recordings"
  on public.recordings for delete
  to authenticated
  using ((select auth.uid()) = owner_id);

-- No INSERT policy and no anon policies on purpose (see header).

-- The helper functions are internal; nobody should call them via the API.
revoke execute on function public.generate_public_id() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;
grant execute on function public.generate_public_id() to service_role;
