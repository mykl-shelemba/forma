-- Execute as the database owner against a disposable migrated Supabase database.
-- The transaction rolls back its synthetic users and fixtures.
begin;
insert into auth.users(id) values ('eecbbd35-6f7e-4096-a112-305a4e938100'),('eecbbd35-6f7e-4096-a112-305a4e938101');
set local role authenticated;
select set_config('request.jwt.claim.sub','eecbbd35-6f7e-4096-a112-305a4e938100',true);
do $$
declare m uuid:='a9aa092b-1e4f-4de6-b32c-a1add7dc9f99';
 items jsonb:='[{"table":"profiles","key":"profile","pos":0,"parent":null,"data":{"name":"Fixture"}}]';
begin
 if public.apply_journal_mutation(m,0,items)<>1 or public.apply_journal_mutation(m,0,items)<>1 then raise exception 'receipt mismatch'; end if;
 if (public.read_journal_snapshot()->>'version')::int<>1 then raise exception 'bad head'; end if;
 begin
  perform public.apply_journal_mutation(gen_random_uuid(),0,items);
  raise exception 'stale version accepted';
 exception when raise_exception then if sqlerrm<>'journal_conflict' then raise; end if;
 end;
 if jsonb_array_length(public.read_journal_snapshot()->'rows')<>1 then raise exception 'snapshot mismatch'; end if;
end$$;
select set_config('request.jwt.claim.sub','eecbbd35-6f7e-4096-a112-305a4e938101',true);
do $$
begin
 if exists(select from public.profiles) or exists(select from public.journal_receipts) or jsonb_array_length(public.read_journal_snapshot()->'rows')<>0 then raise exception 'account isolation failed';end if;
 begin
  delete from public.profiles;
  raise exception 'direct write unexpectedly permitted';
 exception when insufficient_privilege then null;
 end;
 if public.apply_journal_mutation(gen_random_uuid(),0,'[{"table":"profiles","key":"profile","pos":0,"parent":null,"data":{"name":"Other"}}]')<>1 then raise exception 'independent user failed'; end if;
end$$;
select set_config('request.jwt.claim.sub','eecbbd35-6f7e-4096-a112-305a4e938100',true);
do $$
begin
 perform public.apply_journal_mutation(gen_random_uuid(),1,'[{"table":"profiles","key":"profile","pos":0,"parent":null,"data":null}]');
 if jsonb_array_length(public.read_journal_snapshot()->'rows')<>0 or not exists(select from public.profiles where deleted_at is not null) then raise exception 'tombstone missing'; end if;
end$$;
rollback;
