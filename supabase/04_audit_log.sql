-- 04: append-only history, and protect_table()
create table public.audit_log (
  id            bigint generated always as identity primary key,
  table_name    text not null,
  row_id        uuid not null,
  action        text not null,
  old_data      jsonb,
  new_data      jsonb,
  change_set_id uuid not null,
  request_id    uuid,
  actor         uuid,
  reverts       bigint references public.audit_log(id),
  created_at    timestamptz not null default now()
);
create index on public.audit_log (table_name, row_id, id);
create index on public.audit_log (change_set_id);
create index on public.audit_log (reverts);

create or replace function app.deny_mutation() returns trigger language plpgsql as $$
begin raise exception '% is append-only', tg_table_name; end $$;
create trigger audit_log_immutable before update or delete or truncate on public.audit_log
for each statement execute function app.deny_mutation();

create or replace function app.log_change() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o jsonb; n jsonb;
begin
  if tg_op <> 'INSERT' then o := to_jsonb(old); end if;
  if tg_op <> 'DELETE' then n := to_jsonb(new); end if;
  if o is not distinct from n then return null; end if;
  insert into public.audit_log (table_name, row_id, action, old_data, new_data, change_set_id, request_id, actor, reverts)
  values (tg_table_name, (coalesce(n, o)->>'id')::uuid, lower(tg_op), o, n,
          coalesce(nullif(current_setting('app.change_set', true), '')::uuid, gen_random_uuid()),
          nullif(current_setting('app.request_id', true), '')::uuid,
          coalesce(nullif(current_setting('app.actor', true), '')::uuid, auth.uid()),
          nullif(current_setting('app.reverts', true), '')::bigint);
  return null;
end $$;

-- One line per new module: select protect_table('members');
create or replace function public.protect_table(p_table text, p_compensate boolean default false) returns void
language plpgsql security definer set search_path = '' as $$
declare a text;
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = p_table and column_name = 'id' and udt_name = 'uuid') then
    raise exception 'public.% needs a uuid "id" column', p_table;
  end if;
  insert into public.protected_tables values (p_table, p_compensate)
  on conflict (table_name) do update set compensate = excluded.compensate;
  foreach a in array array['read','insert','update','delete','revert'] loop
    insert into public.permissions (key, description) values (p_table || '.' || a, initcap(a) || ' ' || p_table)
    on conflict do nothing;
  end loop;
  execute format('alter table public.%I enable row level security', p_table);
  execute format('revoke insert, update, delete, truncate on public.%I from anon, authenticated', p_table);
  execute format('drop policy if exists protected_read on public.%I', p_table);
  execute format('create policy protected_read on public.%I for select to authenticated using (public.has_permission(%L))',
                 p_table, p_table || '.read');
  execute format('drop trigger if exists audit on public.%I', p_table);
  execute format('create trigger audit after insert or update or delete on public.%I for each row execute function app.log_change()', p_table);
end $$;
revoke execute on function public.protect_table(text, boolean) from public, anon, authenticated;
