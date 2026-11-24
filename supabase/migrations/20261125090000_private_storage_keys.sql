-- =============================================================================
-- Storage paths without account ids (Phase 10 security review)
--
-- BEFORE: files lived at <owner_id>/<recording_id>/<random>.<ext>
--   The listening page hands listeners a signed link containing that path,
--   so anyone holding two gift links could tell they came from the same
--   account, and saw internal ids.
--
-- AFTER:  files live at <storage_key>/<random>.<ext>
--   storage_key is 128 random bits per recording, used for nothing else.
--   It reveals nothing about the account or about any other recording.
--
-- Ownership of files is now proved through the recordings table: a file
-- belongs to whoever owns the recording whose storage_key is its folder.
--
-- This migration is TRANSITIONAL: during the switch, paths may still use the
-- old owner folder. scripts/move-storage-files.mts moves existing files, and
-- the next migration then allows ONLY the new layout.
-- =============================================================================

create or replace function public.generate_storage_key()
returns text
language sql
volatile
set search_path = ''
as $$
  select encode(extensions.gen_random_bytes(16), 'hex');
$$;

revoke execute on function public.generate_storage_key() from public, anon, authenticated;
grant execute on function public.generate_storage_key() to service_role;

alter table public.recordings add column storage_key text;
update public.recordings set storage_key = public.generate_storage_key() where storage_key is null;
alter table public.recordings
  alter column storage_key set not null,
  alter column storage_key set default public.generate_storage_key(),
  add constraint recordings_storage_key_unique unique (storage_key),
  add constraint recordings_storage_key_format check (storage_key ~ '^[0-9a-f]{32}$');

-- Not editable through the public API (only service_role writes rows).
-- authenticated already has no column-level UPDATE on it.

alter table public.recordings
  drop constraint recordings_audio_path_in_owner_folder,
  drop constraint recordings_cover_path_in_owner_folder,
  -- Transitional: new layout, or the old owner folder until files are moved.
  add constraint recordings_audio_path_in_storage_folder
    check (split_part(audio_path, '/', 1) in (storage_key, owner_id::text)),
  add constraint recordings_cover_path_in_storage_folder
    check (cover_path is null or split_part(cover_path, '/', 1) in (storage_key, owner_id::text));

-- ---------------------------------------------------------------------------
-- Storage policies
-- ---------------------------------------------------------------------------
-- Users only ever READ their own files directly (to preview them in the
-- dashboard). Uploads, replacements and deletions all go through our server,
-- which checks ownership and uses the admin key, so users get no direct
-- delete permission at all any more.

drop policy if exists "Users can read files in their own folder" on storage.objects;
drop policy if exists "Users can delete files in their own folder" on storage.objects;

create policy "Users can read files of their own recordings"
  on storage.objects for select
  to authenticated
  using (
    bucket_id in ('audio', 'covers')
    and exists (
      select 1
      from public.recordings r
      where r.storage_key = (storage.foldername(name))[1]
        and r.owner_id = (select auth.uid())
    )
  );
