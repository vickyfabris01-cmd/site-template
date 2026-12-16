-- 03: policies, change requests, approvals, and the single write path
create table public.protected_tables (
  table_name text primary key,
  compensate boolean not null default false      -- true: never edited; reverts add a reversal row
);

create table public.policies (
  id                  uuid primary key default gen_random_uuid(),
  table_name          text not null,
  action              text not null default '*' check (action in ('insert','update','delete','*')),
  mode                text not null default 'direct' check (mode in ('direct','approval')),
  approver_role_id    uuid references public.roles(id),            -- null = owners
  rule                text not null default 'count' check (rule in ('all','percent','count')),
  threshold           numeric not null default 1 check (threshold > 0),
  allow_self_approval boolean not null default false,
  expires_hours       integer not null default 72 check (expires_hours > 0),
  revert_mode         text not null default 'selective' check (revert_mode in ('latest_only','selective','cascade')),
  on_conflict         text not null default 'block' check (on_conflict in ('block','cascade')),
  revert_grace_hours  integer,                                     -- null = no time limit
  unique (table_name, action),
  check (rule <> 'percent' or threshold <= 100)
);

create table public.change_sets (
  id         uuid primary key default gen_random_uuid(),
  label      text not null default '',
  created_by uuid not null,
  created_at timestamptz not null default now()
);

create table public.change_requests (
  id            uuid primary key default gen_random_uuid(),
  change_set_id uuid not null references public.change_sets(id),
  kind          text not null default 'change' check (kind in ('change','revert')),
  items         jsonb not null,        -- [{table, action, row_id, data, before}]
  revert_log_id bigint,
  requested_by  uuid not null,
  eligible      uuid[] not null,       -- approvers, fixed at request time
  approver_role_id uuid not null,      -- approvers must still hold it when votes are counted
  needed        integer not null,
  status        text not null default 'pending'
                check (status in ('pending','applied','rejected','expired','stale','cancelled','failed')),
  error         text,
  expires_at    timestamptz not null,
  created_at    timestamptz not null default now(),
  decided_at    timestamptz
);
create index on public.change_requests (status, expires_at);

create table public.approvals (
  id          uuid primary key default gen_random_uuid(),
  request_id  uuid not null references public.change_requests(id) on delete cascade,
  approver_id uuid not null,
  approve     boolean not null,
  comment     text,
  created_at  timestamptz not null default now(),
  unique (request_id, approver_id)
);

create or replace function app.policy_for(p_table text, p_action text) returns public.policies
language sql stable security definer set search_path = '' as $$
  select * from public.policies
  where table_name = p_table and action in (p_action, '*')
  order by (action = '*') limit 1
$$;

-- Rules that no policy can switch off.
create or replace function app.guard(p_item jsonb, p_user uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  t text := p_item->>'table'; a text := p_item->>'action';
  d jsonb := coalesce(p_item->'data', '{}'); rid uuid := (p_item->>'row_id')::uuid;
  v_comp boolean; v_bad text; v_role uuid;
begin
  select compensate into v_comp from public.protected_tables where table_name = t;
  if not found then raise exception 'Table % is not open to changes', t; end if;
  if a not in ('insert','update','delete') then raise exception 'Unknown action %', a; end if;
  if v_comp and a <> 'insert' then raise exception '% is append-only: add a reversal entry instead', t; end if;

  select k into v_bad from jsonb_object_keys(d) k
  where not exists (select 1 from information_schema.columns c
                    where c.table_schema = 'public' and c.table_name = t and c.column_name = k
                      and c.is_generated = 'NEVER')
     or (a = 'update' and k in ('id','created_at'))
  limit 1;
  if v_bad is not null then raise exception 'Column % cannot be written on %', v_bad, t; end if;

  if t = 'roles' then
    if d ? 'is_owner' and (d->>'is_owner')::boolean then raise exception 'Owner roles are created in SQL only'; end if;
    if a <> 'insert' and exists (select 1 from public.roles where id = rid and is_owner) then
      raise exception 'The owner role cannot be changed';
    end if;
  elsif t in ('user_roles','role_permissions') then
    if a = 'insert' then v_role := (d->>'role_id')::uuid;
    elsif t = 'user_roles' then select role_id into v_role from public.user_roles where id = rid;
    else select role_id into v_role from public.role_permissions where id = rid;
    end if;
    if (exists (select 1 from public.roles where id in (v_role, (d->>'role_id')::uuid) and is_owner))
       and not app.is_owner(p_user) then
      raise exception 'Only an owner can change owner membership' using errcode = '42501';
    end if;
  elsif t = 'profiles' then
    if a <> 'update' then raise exception 'Profiles are only updated; deactivate instead'; end if;
    if app.is_owner(rid) and not app.is_owner(p_user) then
      raise exception 'Only an owner can change an owner' using errcode = '42501';
    end if;
  end if;
end $$;

-- Rows that still reference a row (so a cascade can never skip another table's rules).
create or replace function app.dependents(p_table text, p_id uuid, p_skip uuid[]) returns text
language plpgsql stable security definer set search_path = '' as $$
declare f record; n bigint;
begin
  for f in
    select c.conrelid::regclass as child, a.attname as col
    from pg_catalog.pg_constraint c
    join pg_catalog.pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = format('public.%I', p_table)::regclass
      and cardinality(c.conkey) = 1
  loop
    execute format('select count(*) from %s x where x.%I = $1 and not coalesce(to_jsonb(x)->>''id'' = any($2::text[]), false)',
                   f.child, f.col) into n using p_id, p_skip;
    if n > 0 then return format('%s row(s) in %s depend on this record', n, f.child); end if;
  end loop;
  return null;
end $$;

-- Writes items to the tables. The audit trigger (04) records each row.
create or replace function app.apply_items(p_items jsonb, p_set uuid, p_actor uuid, p_request uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare i jsonb; t text; a text; d jsonb; rid uuid; cols text; n integer; dep text;
begin
  perform set_config('app.change_set', p_set::text, true);
  perform set_config('app.actor', p_actor::text, true);
  perform set_config('app.request_id', coalesce(p_request::text, ''), true);
  for i in select value from jsonb_array_elements(p_items) loop
    t := i->>'table'; a := i->>'action'; d := coalesce(i->'data', '{}'); rid := (i->>'row_id')::uuid;
    perform set_config('app.reverts', coalesce(i->>'reverts', ''), true);
    if a = 'insert' then
      d := d || jsonb_build_object('id', rid);
      select string_agg(format('%I', k), ',') into cols from jsonb_object_keys(d) k;
      execute format('insert into public.%I (%s) select %s from jsonb_populate_record(null::public.%I, $1)',
                     t, cols, cols, t) using d;
    elsif a = 'update' then
      select string_agg(format('%I = r.%I', k, k), ',') into cols from jsonb_object_keys(d) k;
      if cols is null then raise exception 'Nothing to update'; end if;
      execute format('update public.%I x set %s from jsonb_populate_record(null::public.%I, $1) r where x.id = $2',
                     t, cols, t) using d, rid;
    else
      dep := app.dependents(t, rid, '{}');      -- children must be removed first, under their own rules
      if dep is not null then raise exception '%', dep; end if;
      execute format('delete from public.%I where id = $1', t) using rid;
    end if;
    get diagnostics n = row_count;
    if n <> 1 then raise exception 'No % row %', t, rid; end if;
  end loop;
  if not exists (select 1 from public.user_roles ur join public.roles r on r.id = ur.role_id
                 join public.profiles p on p.id = ur.user_id where r.is_owner and p.is_active)
     and exists (select 1 from jsonb_array_elements(p_items) e
                 where e->>'table' in ('user_roles','profiles')) then
    raise exception 'This would leave the site without an active owner';
  end if;
  perform set_config('app.reverts', '', true);
  perform set_config('app.request_id', '', true);
  perform set_config('app.change_set', '', true);
  perform set_config('app.actor', '', true);
end $$;

create or replace function app.row_json(p_table text, p_id uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare j jsonb;
begin
  execute format('select to_jsonb(x) from public.%I x where x.id = $1 for update', p_table) into j using p_id;
  return j;
end $$;

-- Applies now, or files a request. Items must already be checked by the caller.
create or replace function app.route(p_items jsonb, p_label text, p_kind text,
                                     p_log bigint, p_force_approval boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  v_user uuid := auth.uid(); i jsonb; pol public.policies; chosen public.policies;
  v_set uuid; v_req uuid; v_role uuid; v_eligible uuid[]; v_needed integer; n integer;
  need_approval boolean := false;
begin
  for i in select value from jsonb_array_elements(p_items) loop
    pol := app.policy_for(i->>'table', i->>'action');
    if pol.mode = 'approval' or p_force_approval then
      if pol.id is null then pol.rule := 'count'; pol.threshold := 1;
        pol.allow_self_approval := false; pol.expires_hours := 72;
      end if;
      -- One request has one rule. Mixed rules must be submitted separately.
      if need_approval and (chosen.approver_role_id, chosen.rule, chosen.threshold, chosen.allow_self_approval)
         is distinct from (pol.approver_role_id, pol.rule, pol.threshold, pol.allow_self_approval) then
        raise exception 'These changes follow different approval rules. Submit them separately.';
      end if;
      chosen := pol; need_approval := true;
    end if;
  end loop;

  insert into public.change_sets (label, created_by) values (p_label, v_user) returning id into v_set;

  if need_approval then
    v_role := coalesce(chosen.approver_role_id, (select id from public.roles where is_owner limit 1));
    select coalesce(array_agg(p.id), '{}') into v_eligible
    from public.user_roles ur join public.profiles p on p.id = ur.user_id
    where ur.role_id = v_role and p.is_active and (chosen.allow_self_approval or p.id <> v_user);
    n := cardinality(v_eligible);

    if n = 0 then                                   -- fall back to other owners
      select coalesce(array_agg(distinct p.id), '{}') into v_eligible
      from public.user_roles ur join public.roles r on r.id = ur.role_id join public.profiles p on p.id = ur.user_id
      where r.is_owner and p.is_active and p.id <> v_user;
      n := cardinality(v_eligible);
      if n > 0 then
        chosen.rule := 'count'; chosen.threshold := 1;
        v_role := (select id from public.roles where is_owner limit 1);
      end if;
    end if;

    if n = 0 and app.is_owner(v_user) then          -- break-glass: sole owner
      perform app.apply_items(p_items, v_set, v_user, null);
      update public.change_sets set label = trim(label || ' [break-glass: no other approver]') where id = v_set;
      return jsonb_build_object('status','applied','change_set_id',v_set,'break_glass',true);
    end if;

    v_needed := case chosen.rule when 'all' then n
                                 when 'percent' then ceil(n * chosen.threshold / 100.0)
                                 else ceil(chosen.threshold) end;
    if n = 0 or v_needed > n then
      raise exception 'Not enough approvers: % needed, % available', greatest(v_needed, 1), n;
    end if;
    v_needed := greatest(v_needed, 1);
    insert into public.change_requests (change_set_id, kind, items, revert_log_id, requested_by, eligible, approver_role_id, needed, expires_at)
    values (v_set, p_kind, p_items, p_log, v_user, v_eligible, v_role, v_needed,
            now() + make_interval(hours => chosen.expires_hours))
    returning id into v_req;
    return jsonb_build_object('status','pending','request_id',v_req,'change_set_id',v_set);
  end if;

  perform app.apply_items(p_items, v_set, v_user, null);
  return jsonb_build_object('status','applied','change_set_id',v_set);
end $$;

-- [{table, action, row_id?, data?}] as one atomic unit
create or replace function public.submit_changes(p_changes jsonb, p_label text default '') returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_user uuid := auth.uid(); i jsonb; items jsonb := '[]'; before jsonb; rid uuid; res jsonb;
begin
  if v_user is null then raise exception 'Sign in first' using errcode = '42501'; end if;
  if jsonb_typeof(p_changes) is distinct from 'array' or jsonb_array_length(p_changes) not between 1 and 100 then
    raise exception 'Send between 1 and 100 changes';
  end if;
  for i in select value from jsonb_array_elements(p_changes) loop
    if not exists (select 1 from public.protected_tables where table_name = i->>'table') then
      raise exception 'Table % is not open to changes', i->>'table';
    end if;
    if not app.user_has_permission(v_user, (i->>'table') || '.' || (i->>'action')) then
      raise exception 'You are not allowed to % %', i->>'action', i->>'table' using errcode = '42501';
    end if;
    if exists (select 1 from public.protected_tables where table_name = i->>'table' and compensate)
       and i->>'action' = 'insert' and (i->>'row_id' is not null or coalesce(i->'data', '{}') ?| array['id','reverses','created_at']) then
      raise exception 'id, reverses and created_at are set by the database on %', i->>'table';
    end if;
    rid := coalesce((i->>'row_id')::uuid, (i->'data'->>'id')::uuid,
                    case when i->>'action' = 'insert' then gen_random_uuid() end);
    if rid is null then raise exception 'row_id is required'; end if;
    i := jsonb_build_object('table', i->>'table', 'action', i->>'action', 'row_id', rid,
                            'data', coalesce(i->'data', '{}'));
    perform app.guard(i, v_user);
    before := null;
    if i->>'action' <> 'insert' then
      before := app.row_json(i->>'table', rid);
      if before is null then raise exception 'That record no longer exists'; end if;
    end if;
    items := items || jsonb_build_array(i || jsonb_build_object('before', before));
  end loop;
  res := app.route(items, p_label, 'change', null, false);
  return res || jsonb_build_object('row_ids', (select jsonb_agg(e->'row_id') from jsonb_array_elements(items) e));
end $$;

create or replace function public.submit_change(p_table text, p_action text, p_row_id uuid default null,
                                                p_data jsonb default '{}', p_label text default '') returns jsonb
language sql security definer set search_path = '' as $$
  select public.submit_changes(jsonb_build_array(jsonb_build_object(
    'table', p_table, 'action', p_action, 'row_id', p_row_id, 'data', p_data)), p_label)
$$;

create or replace function app.holds_role(p_user uuid, p_role uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p join public.user_roles ur on ur.user_id = p.id
                 where p.id = p_user and p.is_active and ur.role_id = p_role)
$$;

-- Runs once a request has enough votes.
create or replace function app.execute_request(p_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare r public.change_requests; i jsonb; cur jsonb; plan jsonb; v_status text := 'applied'; v_err text;
begin
  select * into r from public.change_requests where id = p_id for update;
  begin
    -- the requester must still be allowed to ask for this
    if (r.kind = 'revert' and not app.can_revert(r.items, r.requested_by))
       or (r.kind = 'change' and exists (select 1 from jsonb_array_elements(r.items) e
           where not app.user_has_permission(r.requested_by, (e->>'table') || '.' || (e->>'action')))) then
      raise exception 'The requester no longer has permission';
    end if;
    if r.kind = 'revert' then
      -- recompute: a different preview or any new conflict voids the approval
      plan := app.plan_revert(r.revert_log_id);
      if plan->'items' is distinct from r.items or jsonb_array_length(plan->'conflicts') > 0 then v_status := 'stale'; end if;
    else
      for i in select value from jsonb_array_elements(r.items) loop
        if i->>'action' <> 'insert' then
          cur := app.row_json(i->>'table', (i->>'row_id')::uuid);
          if cur is distinct from i->'before' then v_status := 'stale'; end if;
        end if;
      end loop;
    end if;
    if v_status = 'applied' then
      for i in select value from jsonb_array_elements(r.items) loop
        perform app.guard(i - 'reverts' - 'before', r.requested_by);
      end loop;
      perform app.apply_items(r.items, r.change_set_id, r.requested_by, r.id);
    end if;
  exception when others then
    v_status := 'failed'; v_err := sqlerrm;
  end;
  update public.change_requests set status = v_status, error = v_err, decided_at = now() where id = p_id;
  return v_status;
end $$;

create or replace function public.cast_vote(p_request_id uuid, p_approve boolean, p_comment text default null)
returns text language plpgsql security definer set search_path = '' as $$
declare r public.change_requests; v_user uuid := auth.uid(); yes integer; no integer;
begin
  select * into r from public.change_requests where id = p_request_id for update;
  if r.id is null or v_user is null or not (v_user = any(r.eligible))
     or not app.holds_role(v_user, r.approver_role_id) then
    raise exception 'You cannot vote on this request' using errcode = '42501';
  end if;
  if r.status <> 'pending' then return r.status; end if;
  if r.expires_at <= now() then
    update public.change_requests set status = 'expired', decided_at = now() where id = r.id;
    return 'expired';
  end if;
  insert into public.approvals (request_id, approver_id, approve, comment)
  values (r.id, v_user, p_approve, p_comment);          -- one vote each (unique)
  select count(*) filter (where approve), count(*) filter (where not approve) into yes, no
  from public.approvals where request_id = r.id and app.holds_role(approver_id, r.approver_role_id);
  if yes >= r.needed then return app.execute_request(r.id); end if;
  if no > cardinality(r.eligible) - r.needed then
    update public.change_requests set status = 'rejected', decided_at = now() where id = r.id;
    return 'rejected';
  end if;
  return 'pending';
end $$;

create or replace function public.cancel_request(p_request_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.change_requests set status = 'cancelled', decided_at = now()
  where id = p_request_id and requested_by = auth.uid() and status = 'pending';
  if not found then raise exception 'Nothing to cancel'; end if;
end $$;

-- Schedule with pg_cron if wanted: select cron.schedule('expire','*/15 * * * *','select app.expire_requests()');
create or replace function app.expire_requests() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  update public.change_requests set status = 'expired', decided_at = now()
  where status = 'pending' and expires_at <= now();
  get diagnostics n = row_count; return n;
end $$;
