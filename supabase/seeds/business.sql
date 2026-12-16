-- Business preset: run after default.sql
insert into public.roles (key, name) values ('system_admin','System admin') on conflict (key) do nothing;

insert into public.role_permissions (role_id, permission_key)
select r.id, p.key from public.roles r, public.permissions p
where r.key = 'system_admin'
  and (p.key like 'members.%' or p.key like 'enquiries.%' or p.key like 'files.%'
       or p.key in ('history.read','approvals.read','ledger.read','ledger.insert'))
on conflict do nothing;
