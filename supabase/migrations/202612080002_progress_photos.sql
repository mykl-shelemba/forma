-- Optional cloud backup for progress photos.
-- Private bucket; each user can only read, write and delete files inside a folder named after their user id.
-- Files are re-encoded WebP/JPEG (location metadata removed), at most 10 MB each. The free plan includes 1 GB of storage.
begin;
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('progress-photos', 'progress-photos', false, 10485760, array['image/webp','image/jpeg'])
on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists progress_photos_select on storage.objects;
drop policy if exists progress_photos_insert on storage.objects;
drop policy if exists progress_photos_update on storage.objects;
drop policy if exists progress_photos_delete on storage.objects;

create policy progress_photos_select on storage.objects for select to authenticated
 using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy progress_photos_insert on storage.objects for insert to authenticated
 with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy progress_photos_update on storage.objects for update to authenticated
 using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text)
 with check (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy progress_photos_delete on storage.objects for delete to authenticated
 using (bucket_id = 'progress-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
commit;
