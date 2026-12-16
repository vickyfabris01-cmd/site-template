\set ON_ERROR_STOP on
create schema t;
grant usage on schema t to anon, authenticated;
create function t.ok(cond boolean, label text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAIL: %', label; end if;
  raise notice 'ok: %', label;
end $$;
create function t.fails(q text, pattern text, label text) returns void language plpgsql as $$
begin
  begin execute q;
  exception when others then
    if sqlerrm ilike '%' || pattern || '%' then raise notice 'ok: %', label; return; end if;
    raise exception 'FAIL: % (got: %)', label, sqlerrm;
  end;
  raise exception 'FAIL: % (no error)', label;
end $$;
create function t.login(n int) returns void language sql as
  $$ select set_config('request.jwt.claim.sub', case when n = 0 then '' else '00000000-0000-0000-0000-00000000000' || n end, false) $$;
create function t.uid(n int) returns uuid language sql as $$ select ('00000000-0000-0000-0000-00000000000' || n)::uuid $$;
create function t.role_id(k text) returns uuid language sql security definer as $$ select id from public.roles where key = k $$;
create table t.v (k text primary key, v text);
grant all on t.v to anon, authenticated;
create function t.put(k text, v text) returns void language sql as $$ insert into t.v values (k,v) on conflict (k) do update set v = excluded.v $$;
create function t.get(k text) returns text language sql as $$ select v from t.v where v.k = $1 $$;

-- 1 owner, 2-4 managers, 5 member
insert into auth.users (id, email) select t.uid(n), 'u' || n || '@x.test' from generate_series(1,5) n;
select public.bootstrap_owner('u1@x.test');
insert into public.user_roles (user_id, role_id) select t.uid(n), t.role_id('manager') from generate_series(2,4) n;

set role authenticated;
-- permissions
select t.login(5);
select t.fails($$select public.submit_change('members','insert',null,'{"full_name":"X"}')$$, 'not allowed', 'member cannot insert');
select t.fails($$insert into public.members (full_name) values ('X')$$, 'permission denied', 'direct table write is blocked');
select t.fails($$select public.protect_table('members')$$, 'permission denied', 'protect_table not callable');
select t.fails($$select public.bootstrap_owner('u5@x.test')$$, 'permission denied', 'bootstrap not callable');
select t.fails($$select app.apply_items('[]', gen_random_uuid(), gen_random_uuid(), null)$$, 'permission denied', 'internals not callable');
select t.ok((select count(*) from public.audit_log) = 0, 'member sees no history');

-- approval: 60% of the other managers (2 of 2)
select t.login(2);
select t.put('r', public.submit_change('members','insert',null,'{"full_name":"Asha"}')::text);
select t.ok((t.get('r')::jsonb->>'status') = 'pending', 'insert needs approval');
select t.put('req', t.get('r')::jsonb->>'request_id');
select t.put('m', t.get('r')::jsonb->'row_ids'->>0);
select t.ok((select needed from public.change_requests where id = t.get('req')::uuid) = 2, 'percent rounds up');
select t.fails($$select public.cast_vote(t.get('req')::uuid, true)$$, 'cannot vote', 'requester cannot approve');
select t.login(3);
select t.ok(public.cast_vote(t.get('req')::uuid, true) = 'pending', 'one of two votes');
select t.fails($$select public.cast_vote(t.get('req')::uuid, true)$$, 'duplicate', 'no double vote');
select t.login(4);
select t.ok(public.cast_vote(t.get('req')::uuid, true) = 'applied', 'second vote applies');
select t.ok((select full_name from public.members where id = t.get('m')::uuid) = 'Asha', 'row exists');

-- stale request
select t.login(2);
select t.put('a', public.submit_change('members','update',t.get('m')::uuid,'{"phone":"111"}')->>'request_id');
select t.put('b', public.submit_change('members','update',t.get('m')::uuid,'{"phone":"222"}')->>'request_id');
select t.login(3); select public.cast_vote(t.get('a')::uuid, true); select public.cast_vote(t.get('b')::uuid, true);
select t.login(4);
select t.ok(public.cast_vote(t.get('a')::uuid, true) = 'applied', 'first update applies');
select t.ok(public.cast_vote(t.get('b')::uuid, true) = 'stale', 'second is stale');

-- rejection
select t.login(2);
select t.put('c', public.submit_change('members','delete',t.get('m')::uuid)->>'request_id');
select t.login(3);
select t.ok(public.cast_vote(t.get('c')::uuid, false) = 'rejected', 'one no blocks a 2-of-2');

-- expiry
select t.login(2);
select t.put('d', public.submit_change('members','delete',t.get('m')::uuid)->>'request_id');
reset role; update public.change_requests set expires_at = now() - interval '1 second' where id = t.get('d')::uuid;
set role authenticated; select t.login(3);
select t.ok(public.cast_vote(t.get('d')::uuid, true) = 'expired', 'expired request');

-- revert needs approval, then is itself logged and revertible
select t.login(2);
select t.put('log', (select id::text from public.audit_log where table_name='members' and action='update' order by id desc limit 1));
select t.ok(jsonb_array_length(public.preview_revert(t.get('log')::bigint)->'items') = 1, 'preview lists one change');
select t.put('rv', public.request_revert(t.get('log')::bigint)->>'request_id');
select t.login(3); select public.cast_vote(t.get('rv')::uuid, true);
select t.login(4); select t.ok(public.cast_vote(t.get('rv')::uuid, true) = 'applied', 'revert applied');
select t.ok((select phone from public.members where id = t.get('m')::uuid) is null, 'old value restored');
select t.fails($$select public.request_revert(t.get('log')::bigint)$$, 'already reverted', 'cannot revert twice');
select t.ok((select count(*) from public.audit_log where reverts = t.get('log')::bigint) = 1, 'revert is logged');

-- revert modes, on a direct policy (owner drives)
reset role;
delete from public.policies where table_name = 'members';
insert into public.policies (table_name, action, mode, revert_mode) values ('members','*','direct','selective');
set role authenticated; select t.login(1);
select t.put('n', public.submit_change('members','insert',null,'{"full_name":"Ben"}')->'row_ids'->>0);
select public.submit_change('members','update',t.get('n')::uuid,'{"phone":"1"}');
select t.put('l1', (select max(id)::text from public.audit_log where table_name='members'));
select public.submit_change('members','update',t.get('n')::uuid,'{"full_name":"Benjamin"}');
select t.ok(jsonb_array_length(public.preview_revert(t.get('l1')::bigint)->'conflicts') = 0, 'selective: other column is no conflict');
reset role; update public.policies set revert_mode='latest_only' where table_name='members'; set role authenticated;
select t.fails($$select public.request_revert(t.get('l1')::bigint)$$, 'changed afterwards', 'latest_only blocks');
reset role; update public.policies set revert_mode='cascade' where table_name='members'; set role authenticated;
select t.ok(jsonb_array_length(public.preview_revert(t.get('l1')::bigint)->'items') = 2, 'cascade includes later change');
select public.request_revert(t.get('l1')::bigint);
select t.ok((select full_name = 'Ben' and phone is null from public.members where id = t.get('n')::uuid), 'cascade restored both');

-- revert of delete, then of that revert
select public.submit_change('members','delete',t.get('n')::uuid);
select t.put('l2', (select max(id)::text from public.audit_log where table_name='members'));
select public.request_revert(t.get('l2')::bigint);
select t.ok(exists(select 1 from public.members where id = t.get('n')::uuid), 'deleted row restored');
select t.put('l3', (select max(id)::text from public.audit_log where table_name='members'));
select public.request_revert(t.get('l3')::bigint);
select t.ok(not exists(select 1 from public.members where id = t.get('n')::uuid), 'revert of a revert');

-- grace period
reset role; update public.policies set revert_grace_hours = 0, revert_mode='selective' where table_name='members'; set role authenticated;
select t.put('g', public.submit_change('members','insert',null,'{"full_name":"Late"}')->'row_ids'->>0);
select t.put('l4', (select max(id)::text from public.audit_log where table_name='members'));
reset role; update public.policies set approver_role_id = t.role_id('manager') where table_name='members'; set role authenticated;
select pg_sleep(0.05);
select t.ok(public.request_revert(t.get('l4')::bigint)->>'status' = 'pending', 'after grace, approval needed');

-- ledger compensation
select t.put('e', public.submit_change('ledger','insert',null,'{"account":"dues","amount":500}')->'row_ids'->>0);
select t.put('l5', (select max(id)::text from public.audit_log where table_name='ledger'));
select t.fails($$select public.submit_change('ledger','delete',t.get('e')::uuid)$$, 'append-only', 'ledger cannot be deleted');
select public.request_revert(t.get('l5')::bigint);
select t.ok((select sum(amount) = 0 and count(*) = 2 from public.ledger), 'reversal entry added');
reset role;
select t.fails($$delete from public.audit_log$$, 'append-only', 'audit log immutable even for admin');
set role authenticated;

-- governance guards
select t.login(2);
reset role; insert into public.role_permissions (role_id, permission_key) values (t.role_id('manager'), 'user_roles.insert'); set role authenticated;
select t.fails(format($$select public.submit_change('user_roles','insert',null,'{"user_id":"%s","role_id":"%s"}')$$, t.uid(2), t.role_id('owner')), 'only an owner', 'manager cannot self-promote');
select t.login(1);
select t.fails(format($$select public.submit_change('user_roles','delete','%s')$$, (select id from public.user_roles where user_id=t.uid(1) and role_id=t.role_id('owner'))), 'without an active owner', 'last owner cannot be removed');
select t.ok(public.submit_change('roles','insert',null,'{"key":"aux","name":"Aux"}')->>'break_glass' = 'true', 'sole owner break-glass');
select t.fails($$select public.submit_change('roles','update',t.role_id('owner'),'{"name":"x"}')$$, 'owner role cannot', 'owner role locked');

-- enquiries and visitors
reset role; set role anon; select t.login(0);
select public.submit_enquiry('Visitor','v@x.test','Hello');
select t.ok((select count(*) from public.enquiries) = 0, 'visitor cannot read enquiries');
select t.ok((select count(*) from public.members) = 0, 'visitor cannot read members');
select t.fails($$select public.submit_change('members','insert',null,'{}')$$, 'permission denied', 'visitor cannot submit changes');
reset role;
select t.ok((select count(*) from public.notifications where type='approval_requested') > 0, 'approvers were notified');
-- regressions from the security review
delete from public.policies where table_name in ('members','ledger');
create table public.bookings (id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.members(id) on delete cascade);
set client_min_messages = warning; select public.protect_table('bookings'); set client_min_messages = notice;
insert into public.policies (table_name, action, mode, approver_role_id) values ('members','*','direct', t.role_id('manager'));
set role authenticated; select t.login(1);
select t.put('p', public.submit_change('members','insert',null,'{"full_name":"Parent"}')->'row_ids'->>0);
reset role; insert into public.bookings (member_id) values (t.get('p')::uuid); set role authenticated; select t.login(2);
select t.fails($$select public.submit_change('members','delete',t.get('p')::uuid)$$, 'depend on this record', 'cascade cannot skip child rules');

-- approved revert must not overwrite a newer edit
select public.submit_change('members','update',t.get('p')::uuid,'{"phone":"1"}');
select t.put('l', (select max(id)::text from public.audit_log where table_name='members'));
reset role; update public.policies set mode='approval' where table_name='members'; set role authenticated;
select t.login(2);
select t.put('rv', public.request_revert(t.get('l')::bigint)->>'request_id');
select t.put('u', public.submit_change('members','update',t.get('p')::uuid,'{"phone":"999"}')->>'request_id');
select t.login(3); select public.cast_vote(t.get('u')::uuid,true); select public.cast_vote(t.get('rv')::uuid,true);
select t.login(4); select public.cast_vote(t.get('u')::uuid,true);
select t.ok(public.cast_vote(t.get('rv')::uuid,true) = 'stale', 'revert goes stale after a newer edit');

-- lost roles lose their say
select t.login(2); select t.put('a', public.submit_change('members','insert',null,'{"full_name":"Ex"}')->>'request_id');
reset role; delete from public.user_roles where user_id = t.uid(3) and role_id = t.role_id('manager');
set role authenticated; select t.login(3);
select t.fails($$select public.cast_vote(t.get('a')::uuid,true)$$, 'cannot vote', 'demoted approver cannot vote');
reset role; insert into public.user_roles (user_id, role_id) values (t.uid(3), t.role_id('manager'));
update public.profiles set is_active = false where id = t.uid(2);
set role authenticated; select t.login(3); select public.cast_vote(t.get('a')::uuid,true);
select t.login(4); select t.ok(public.cast_vote(t.get('a')::uuid,true) = 'failed', 'deactivated requester: not applied');
reset role; update public.profiles set is_active = true where id = t.uid(2);

-- approvals.read does not reveal unreadable tables
set role authenticated; select t.login(1);
reset role; insert into auth.users (id, email) values (t.uid(6), 'u6@x.test');
insert into public.user_roles (user_id, role_id) values (t.uid(6), t.role_id('owner')); set role authenticated;
select public.submit_change('profiles','update',t.uid(3),'{"full_name":"Three"}');
select t.login(2);
select t.ok(not exists(select 1 from public.change_requests where items->0->>'table' = 'profiles'), 'no profile leak via approvals.read');

-- ledger
reset role; delete from public.user_roles where user_id = t.uid(6) and role_id = t.role_id('owner'); set role authenticated;
select t.login(1);
select t.put('e', public.submit_change('ledger','insert',null,'{"account":"fees","amount":10}')->'row_ids'->>0);
select t.put('la', (select max(id)::text from public.audit_log where table_name='ledger'));
select t.fails(format($$select public.submit_change('ledger','insert',null,'{"account":"x","amount":1,"reverses":"%s"}')$$, t.get('e')), 'set by the database', 'client cannot set reverses');
select public.request_revert(t.get('la')::bigint);
select public.request_revert((select max(id) from public.audit_log where table_name='ledger'));
select public.request_revert(t.get('la')::bigint);
select t.ok((select sum(amount) = 0 and count(*) = 4 from public.ledger where account='fees'), 'revert, undo, revert again');

-- one action touching a column twice
reset role; update public.policies set mode='direct' where table_name='members'; set role authenticated;
select public.submit_changes(jsonb_build_array(
  jsonb_build_object('table','members','action','update','row_id',t.get('p'),'data','{"phone":"a"}'::jsonb),
  jsonb_build_object('table','members','action','update','row_id',t.get('p'),'data','{"phone":"b"}'::jsonb)));
select t.put('l2x', (select max(id)::text from public.audit_log where table_name='members'));
select public.request_revert(t.get('l2x')::bigint);
select t.ok((select phone = '999' from public.members where id = t.get('p')::uuid), 'two-step action reverts');

-- deleting a role with its permissions, then restoring it
select t.put('role', public.submit_change('roles','insert',null,'{"key":"temp","name":"Temp"}')->'row_ids'->>0);
select t.put('rp', public.submit_change('role_permissions','insert',null,jsonb_build_object('role_id',t.get('role'),'permission_key','members.read'))->'row_ids'->>0);
select public.submit_changes(jsonb_build_array(
  jsonb_build_object('table','role_permissions','action','delete','row_id',t.get('rp')),
  jsonb_build_object('table','roles','action','delete','row_id',t.get('role'))));
select public.request_revert((select max(id) from public.audit_log where table_name='roles'));
select t.ok(exists(select 1 from public.role_permissions where id = t.get('rp')::uuid), 'role restored with permissions');

-- enquiry flood
reset role; set role anon; select t.login(0);
select t.fails($$select public.submit_enquiry('x','spam'||g,'m') from generate_series(1,200) g$$, 'busy', 'site-wide enquiry cap');
reset role;
\echo ALL SCENARIOS PASSED
