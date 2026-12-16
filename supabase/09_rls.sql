-- 09: row level security for engine tables. No table has a client write policy.
do $$
declare t text;
begin
  foreach t in array array['permissions','protected_tables','change_sets','change_requests','approvals',
                           'audit_log','notifications','notification_prefs'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke insert, update, delete, truncate on public.%I from anon, authenticated', t);
  end loop;
end $$;

create policy read_all on public.permissions for select to authenticated using (true);
create policy read_all on public.protected_tables for select to authenticated using (true);

create policy own_profile on public.profiles for select to authenticated using (id = auth.uid());
create policy own_roles on public.user_roles for select to authenticated using (user_id = auth.uid());

create or replace function public.can_read_items(p_items jsonb) returns boolean
language sql stable set search_path = '' as $$
  select coalesce(bool_and(public.has_permission((i->>'table') || '.read')), false) from jsonb_array_elements(p_items) i
$$;
create policy involved on public.change_requests for select to authenticated using (
  requested_by = auth.uid() or auth.uid() = any(eligible)
  or (public.has_permission('approvals.read') and public.can_read_items(items)));
create policy involved on public.change_sets for select to authenticated using (
  created_by = auth.uid() or public.has_permission('history.read')
  or exists (select 1 from public.change_requests r where r.change_set_id = change_sets.id));
create policy visible on public.approvals for select to authenticated using (
  exists (select 1 from public.change_requests r where r.id = approvals.request_id));
create policy history on public.audit_log for select to authenticated using (
  public.has_permission('history.read') and public.has_permission(table_name || '.read'));
create policy own on public.notifications for select to authenticated using (user_id = auth.uid());
create policy own on public.notification_prefs for select to authenticated using (user_id = auth.uid());

-- Internal functions are reachable only through the public RPCs above.
revoke execute on all functions in schema app from public, anon, authenticated;
revoke execute on function public.submit_changes(jsonb, text), public.submit_change(text, text, uuid, jsonb, text),
  public.cast_vote(uuid, boolean, text), public.cancel_request(uuid), public.preview_revert(bigint),
  public.request_revert(bigint), public.my_permissions(), public.mark_notifications_read(uuid[]),
  public.set_notification_prefs(boolean, boolean) from public, anon;

alter publication supabase_realtime add table public.notifications;
