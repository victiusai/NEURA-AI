-- Create the private application bucket only when it does not already exist.
insert into storage.buckets (id, name, public, file_size_limit)
values ('neura-ai', 'neura-ai', false, 52428800)
on conflict (id) do nothing;

do $$
begin
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'NEURA users upload own files') then
    create policy "NEURA users upload own files"
      on storage.objects for insert to authenticated
      with check (bucket_id = 'neura-ai' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'NEURA users read own files') then
    create policy "NEURA users read own files"
      on storage.objects for select to authenticated
      using (bucket_id = 'neura-ai' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'NEURA users update own files') then
    create policy "NEURA users update own files"
      on storage.objects for update to authenticated
      using (bucket_id = 'neura-ai' and (storage.foldername(name))[1] = (select auth.uid())::text)
      with check (bucket_id = 'neura-ai' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
  if not exists (select 1 from pg_policies where schemaname = 'storage' and tablename = 'objects' and policyname = 'NEURA users delete own files') then
    create policy "NEURA users delete own files"
      on storage.objects for delete to authenticated
      using (bucket_id = 'neura-ai' and (storage.foldername(name))[1] = (select auth.uid())::text);
  end if;
end
$$;
