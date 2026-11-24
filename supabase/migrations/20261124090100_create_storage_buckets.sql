-- =============================================================================
-- Storage buckets for audio files and cover images
--
-- Both buckets are PRIVATE: no file has a permanent public URL.
--   * Listeners get short-lived signed URLs, created by our server only for
--     the one published recording they're viewing.
--   * QR codes never point at storage — they point at /listen/<public_id>.
--
-- File paths: <owner_id>/<recording_id>/<random>.<ext>
--
-- Who can do what on these buckets:
--   * Upload:  nobody directly. Our server creates a one-time signed upload
--              URL for one exact path after checking the user. No overwrites.
--   * Read:    a signed-in user, only inside their own folder.
--   * Delete:  a signed-in user, only inside their own folder.
--   * Update:  nobody (files are replaced by uploading a new one).
--   * Anonymous visitors: nothing.
--
-- Size limits here are a hard backstop enforced by Supabase itself.
-- Keep them in sync with NEXT_PUBLIC_MAX_AUDIO_MB / NEXT_PUBLIC_MAX_COVER_MB.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  (
    'audio', 'audio', false,
    52428800, -- 50 MB
    array['audio/mpeg', 'audio/wav', 'audio/x-wav', 'audio/mp4', 'audio/x-m4a']
  ),
  (
    'covers', 'covers', false,
    5242880, -- 5 MB
    array['image/jpeg', 'image/png', 'image/webp']
  )
on conflict (id) do update set
  public             = excluded.public,
  file_size_limit    = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

-- storage.foldername('a/b/c.mp3') = {a,b}, so [1] is the owner's folder.

create policy "Users can read files in their own folder"
  on storage.objects for select
  to authenticated
  using (
    bucket_id in ('audio', 'covers')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "Users can delete files in their own folder"
  on storage.objects for delete
  to authenticated
  using (
    bucket_id in ('audio', 'covers')
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

-- No INSERT or UPDATE policies on purpose (see header).
