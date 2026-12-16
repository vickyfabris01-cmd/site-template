-- 05: revert = a new, logged change that undoes an earlier one
create or replace function app.is_reverted(p_log bigint) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare r record;
begin
  for r in select id from public.audit_log where reverts = p_log loop
    if not app.is_reverted(r.id) then return true; end if;
  end loop;
  return false;
end $$;

-- Returns {items, conflicts, needs_approval}. Read-only.
create or replace function app.plan_revert(p_log bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  target public.audit_log; e public.audit_log; pol public.policies; v_comp boolean;
  ids bigint[]; extra bigint[]; items jsonb := '[]'; conflicts jsonb := '[]'; need boolean := false;
  cur jsonb; d jsonb; k text; later bigint[]; clash boolean; dep text; deleting uuid[] := '{}';
begin
  select * into target from public.audit_log where id = p_log;
  if target.id is null then raise exception 'No such history entry'; end if;
  if app.is_reverted(p_log) then raise exception 'This change was already reverted'; end if;

  -- the whole user action is undone together
  select array_agg(id) into ids from public.audit_log
  where change_set_id = target.change_set_id and not app.is_reverted(id);

  -- conflicts and cascade, per entry
  for e in select * from public.audit_log where id = any(ids) order by id desc loop
    pol := app.policy_for(e.table_name, e.action);
    select compensate into v_comp from public.protected_tables where table_name = e.table_name;
    if pol.mode = 'approval' or (pol.revert_grace_hours is not null
        and e.created_at < now() - make_interval(hours => pol.revert_grace_hours)) then
      need := true;
    end if;
    continue when v_comp;

    select array_agg(x.id) into later from public.audit_log x
    where x.table_name = e.table_name and x.row_id = e.row_id and x.id > e.id and not x.id = any(ids)
      and not app.is_reverted(x.id) and (x.reverts is null or x.reverts < e.id);
    cur := app.row_json(e.table_name, e.row_id);

    clash := case
      when coalesce(pol.revert_mode, 'selective') <> 'selective' then later is not null
      when e.action = 'insert' then later is not null
      when e.action = 'delete' then cur is not null
      else cur is null or exists (select 1 from jsonb_object_keys(e.new_data) c
             where e.new_data->c is distinct from e.old_data->c and cur->c is distinct from e.new_data->c
               -- a later step of the same action may have changed this column again
               and not exists (select 1 from public.audit_log y where y.id = any(ids) and y.id > e.id
                   and y.table_name = e.table_name and y.row_id = e.row_id
                   and y.new_data->c is distinct from y.old_data->c))
    end;
    if clash then
      if later is not null and (pol.revert_mode = 'cascade' or pol.on_conflict = 'cascade') then
        ids := ids || later;
      else
        conflicts := conflicts || jsonb_build_array(jsonb_build_object(
          'table', e.table_name, 'row_id', e.row_id, 'reason', 'This record was changed afterwards'));
      end if;
    end if;
  end loop;

  select coalesce(array_agg(row_id), '{}') into deleting
  from public.audit_log where id = any(ids) and action = 'insert';

  for e in select * from public.audit_log where id = any(ids) order by id desc loop
    select compensate into v_comp from public.protected_tables where table_name = e.table_name;
    if v_comp then
      d := (e.new_data - 'id' - 'created_at' - 'created_by')
           || jsonb_build_object('amount', -((e.new_data->>'amount')::numeric), 'reverses', e.row_id);
      items := items || jsonb_build_array(jsonb_build_object('table', e.table_name, 'action', 'insert',
                 'row_id', md5('reverse:' || e.row_id || ':' || (select count(*) from public.audit_log z where z.reverts = e.id))::uuid, 'data', d, 'reverts', e.id));
    elsif e.action = 'insert' then
      dep := app.dependents(e.table_name, e.row_id, deleting);
      if dep is not null then
        conflicts := conflicts || jsonb_build_array(jsonb_build_object('table', e.table_name, 'row_id', e.row_id, 'reason', dep));
      end if;
      items := items || jsonb_build_array(jsonb_build_object('table', e.table_name, 'action', 'delete',
                 'row_id', e.row_id, 'data', '{}'::jsonb, 'before', e.new_data, 'reverts', e.id));
    elsif e.action = 'delete' then
      items := items || jsonb_build_array(jsonb_build_object('table', e.table_name, 'action', 'insert',
                 'row_id', e.row_id, 'data', e.old_data, 'reverts', e.id));
    else
      d := '{}';
      for k in select jsonb_object_keys(e.new_data) loop
        if e.new_data->k is distinct from e.old_data->k then d := d || jsonb_build_object(k, e.old_data->k); end if;
      end loop;
      items := items || jsonb_build_array(jsonb_build_object('table', e.table_name, 'action', 'update',
                 'row_id', e.row_id, 'data', d, 'before', e.new_data, 'reverts', e.id));
    end if;
  end loop;

  return jsonb_build_object('items', items, 'conflicts', conflicts, 'needs_approval', need);
end $$;

create or replace function app.can_revert(p_items jsonb, p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(bool_and(app.user_has_permission(p_user, (i->>'table') || '.revert')
                       and app.user_has_permission(p_user, (i->>'table') || '.read')), false)
  from jsonb_array_elements(p_items) i
$$;

create or replace function public.preview_revert(p_log_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare plan jsonb := app.plan_revert(p_log_id);
begin
  if not app.can_revert(plan->'items', auth.uid()) then
    raise exception 'You are not allowed to revert this' using errcode = '42501';
  end if;
  return plan;
end $$;

create or replace function public.request_revert(p_log_id bigint) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare plan jsonb := public.preview_revert(p_log_id); i jsonb;
begin
  if jsonb_array_length(plan->'conflicts') > 0 then
    raise exception 'Cannot revert: %', plan->'conflicts'->0->>'reason';
  end if;
  for i in select value from jsonb_array_elements(plan->'items') loop
    perform app.guard(i - 'reverts' - 'before', auth.uid());
  end loop;
  return app.route(plan->'items', 'Revert #' || p_log_id, 'revert', p_log_id, (plan->>'needs_approval')::boolean);
end $$;
