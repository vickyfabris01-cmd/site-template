-- Club preset: run after default.sql
update public.roles set is_default = false where key = 'user';
insert into public.roles (key, name, is_default) values ('manager','Manager', false), ('member','Member', true)
on conflict (key) do update set is_default = excluded.is_default;

insert into public.role_permissions (role_id, permission_key)
select r.id, p from public.roles r, unnest(array['members.read','members.insert','members.update','members.delete',
  'members.revert','history.read','approvals.read','enquiries.read','files.upload']) p
where r.key = 'manager' on conflict do nothing;

insert into public.policies (table_name, action, mode, approver_role_id, rule, threshold, revert_grace_hours)
select 'members', '*', 'approval', id, 'percent', 60, 48 from public.roles where key = 'manager'
on conflict do nothing;
