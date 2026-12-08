begin;
create table public.journal_heads (
  user_id uuid primary key references auth.users(id) on delete cascade,
  revision bigint not null default 0 check (revision>=0),
  schema_version integer not null default 1 check (schema_version=1)
);
create table public.journal_receipts (
  user_id uuid not null references auth.users(id) on delete cascade,
  mutation_id uuid not null,
  revision bigint not null check (revision>0),
  primary key(user_id,mutation_id)
);
create function public.journal_tables() returns text[]
language sql immutable set search_path='' as $$
 select array['profiles','exercises','workout_programs','workout_days','exercise_prescriptions','workout_sessions','exercise_sessions','set_logs','body_measurements','personal_records','app_settings']::text[]
$$;
create function public.journal_parent(t text) returns text
language sql immutable set search_path='' as $$
 select case t when 'workout_days' then 'workout_programs' when 'exercise_prescriptions' then 'workout_days'
 when 'exercise_sessions' then 'workout_sessions' when 'set_logs' then 'exercise_sessions' end
$$;
do $$
declare t text; p text;
begin
 foreach t in array public.journal_tables() loop
  execute format('create table public.%I (
    user_id uuid not null references auth.users(id) on delete cascade,
    id uuid not null,
    local_key text not null check(length(local_key) between 1 and 2048),
    parent_id uuid, parent_key text, position integer not null check(position>=0),
    payload jsonb, deleted_at timestamptz,
    revision bigint not null check(revision>0),
    primary key(user_id,id), unique(user_id,local_key),
    check((payload is null)=(deleted_at is not null)),
    check(payload is null or jsonb_typeof(payload)=''object'')
  )',t);
  p:=public.journal_parent(t);
  if p is not null then
   execute format('alter table public.%I add foreign key(user_id,parent_id) references public.%I(user_id,id) deferrable initially deferred, add check(parent_id is not null and parent_key is not null)',t,p);
   execute format('create index on public.%I(user_id,parent_id,position)',t);
  else
   execute format('alter table public.%I add check(parent_id is null and parent_key is null)',t);
  end if;
  execute format('create index on public.%I(user_id,revision)',t);
 end loop;
 foreach t in array public.journal_tables()||array['journal_heads','journal_receipts'] loop
  execute format('alter table public.%I enable row level security',t);
  execute format('create policy own_rows on public.%I for select to authenticated using (user_id=(select auth.uid()))',t);
  execute format('revoke all on public.%I from public,anon,authenticated',t);
  execute format('grant select on public.%I to authenticated',t);
 end loop;
end$$;

-- The caller supplies no user ID. All writes happen in one database transaction.
-- A receipt makes a retry after a lost response return the original result.
create function public.apply_journal_mutation(mutation_id uuid, base_version bigint, items jsonb, protocol integer default 1)
returns bigint language plpgsql security definer set search_path='' as $$
declare
 u uuid:=auth.uid(); head bigint; seen bigint; row jsonb;
 t text; k text; pk text; pt text; body jsonb; i uuid; pi uuid;
begin
 if u is null then raise insufficient_privilege; end if;
 if protocol<>1 or base_version<0 or mutation_id is null or jsonb_typeof(items) is distinct from 'array' or jsonb_array_length(items)=0 then
  raise exception 'invalid_mutation';
 end if;
 insert into public.journal_heads(user_id) values(u) on conflict do nothing;
 select revision into head from public.journal_heads where user_id=u for update;
 select revision into seen from public.journal_receipts r where r.user_id=u and r.mutation_id=apply_journal_mutation.mutation_id;
 if found then return seen; end if;
 if head<>base_version then raise exception using message='journal_conflict',errcode='P0001'; end if;
 for row in select * from jsonb_array_elements(items) loop
  t:=row->>'table'; k:=row->>'key'; pk:=row->>'parent'; pt:=public.journal_parent(t);
  if t is null or not(t=any(public.journal_tables())) or not(row?'data') then raise exception 'invalid_record'; end if;
  i:=md5(jsonb_build_array(u,t,k)::text)::uuid;
  pi:=case when pt is null then null else md5(jsonb_build_array(u,pt,pk)::text)::uuid end;
  body:=nullif(row->'data','null'::jsonb);
  execute format('insert into public.%I(user_id,id,local_key,parent_id,parent_key,position,payload,deleted_at,revision)
   values ($1,$2,$3,$4,$5,$6,$7,case when $7 is null then now() end,$8)
   on conflict(user_id,id) do update set parent_id=excluded.parent_id,parent_key=excluded.parent_key,
   position=excluded.position,payload=excluded.payload,deleted_at=excluded.deleted_at,revision=excluded.revision',t)
   using u,i,k,pi,pk,(row->>'pos')::integer,body,head+1;
 end loop;
 update public.journal_heads set revision=head+1 where user_id=u;
 insert into public.journal_receipts values(u,mutation_id,head+1);
 return head+1;
end$$;

-- STABLE gives every table read the same statement snapshot, including the head.
create function public.read_journal_snapshot() returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare t text; batch jsonb; rows jsonb:='[]'; head bigint; u uuid:=auth.uid();
begin
 if u is null then raise insufficient_privilege; end if;
 select revision into head from public.journal_heads where user_id=u;
 foreach t in array public.journal_tables() loop
  execute format('select coalesce(jsonb_agg(jsonb_build_object(''table'',$1,''key'',local_key,''parent'',parent_key,''pos'',position,''data'',payload)),''[]''::jsonb) from public.%I where user_id=$2 and deleted_at is null',t) into batch using t,u;
  rows:=rows||batch;
 end loop;
 return jsonb_build_object('schema_version',1,'version',coalesce(head,0),'rows',rows);
end$$;
revoke all on function public.apply_journal_mutation(uuid,bigint,jsonb,integer),public.read_journal_snapshot() from public,anon;
grant execute on function public.apply_journal_mutation(uuid,bigint,jsonb,integer),public.read_journal_snapshot() to authenticated;
commit;
