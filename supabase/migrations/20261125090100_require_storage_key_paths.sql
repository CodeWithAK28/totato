-- =============================================================================
-- Finish the switch to <storage_key>/<random>.<ext> paths.
--
-- Run AFTER scripts/move-storage-files.mts has moved existing files.
-- From here on the database rejects any path outside the recording's own
-- random folder, so a row can never point at another recording's file.
-- =============================================================================

alter table public.recordings
  drop constraint recordings_audio_path_in_storage_folder,
  drop constraint recordings_cover_path_in_storage_folder,
  add constraint recordings_audio_path_in_storage_folder
    check (audio_path ~ ('^' || storage_key || '/[0-9a-f]{16}\.(mp3|wav|m4a)$')),
  add constraint recordings_cover_path_in_storage_folder
    check (cover_path is null or cover_path ~ ('^' || storage_key || '/[0-9a-f]{16}\.(jpg|png|webp)$'));
