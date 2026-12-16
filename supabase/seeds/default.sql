-- Run after 09. Safe to re-run.
insert into public.permissions (key, description) values
  ('history.read','View history'), ('approvals.read','View all requests'),
  ('files.upload','Upload files')
on conflict do nothing;

insert into public.roles (key, name, is_owner, is_default) values
  ('owner','Owner', true, false), ('user','User', false, true)
on conflict (key) do nothing;

-- Changing the rules needs every other owner. A sole owner is let through and logged.
insert into public.policies (table_name, action, mode, rule, threshold)
select t, '*', 'approval', 'all', 1 from unnest(array['policies','roles','role_permissions','user_roles','profiles']) t
on conflict do nothing;

-- Accounts that signed up before the seed get the default role.
insert into public.user_roles (user_id, role_id)
select p.id, r.id from public.profiles p cross join public.roles r where r.is_default
on conflict do nothing;
