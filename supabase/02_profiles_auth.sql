-- 02: profiles, sign-up trigger, permission helpers
create table public.profiles (
  id         uuid primary key references auth.users(id) on delete cascade,
  email      text,
  full_name  text,
  avatar_url text,
  is_active  boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function app.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, full_name, avatar_url)
  values (new.id, new.email, new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'avatar_url');
  insert into public.user_roles (user_id, role_id)
  select new.id, r.id from public.roles r where r.is_default;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
for each row execute function app.handle_new_user();

create or replace function app.user_has_permission(p_user uuid, p_perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.profiles p
    join public.user_roles ur on ur.user_id = p.id
    join public.roles r on r.id = ur.role_id
    where p.id = p_user and p.is_active
      and (r.is_owner or exists (select 1 from public.role_permissions rp
                                 where rp.role_id = r.id and rp.permission_key = p_perm)))
$$;

create or replace function app.is_owner(p_user uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p
    join public.user_roles ur on ur.user_id = p.id
    join public.roles r on r.id = ur.role_id
    where p.id = p_user and p.is_active and r.is_owner)
$$;

-- Used by every RLS policy.
create or replace function public.has_permission(perm text) returns boolean
language sql stable security definer set search_path = '' as $$
  select app.user_has_permission(auth.uid(), perm)
$$;

-- The frontend loads this once after sign-in.
create or replace function public.my_permissions() returns setof text
language sql stable security definer set search_path = '' as $$
  select p.key from public.permissions p where app.user_has_permission(auth.uid(), p.key)
$$;

-- Run once from the SQL editor after your first sign-in. Never callable from the browser.
create or replace function public.bootstrap_owner(p_email text) returns void
language plpgsql security definer set search_path = '' as $$
declare v_user uuid; v_role uuid;
begin
  select id into v_user from public.profiles where email = p_email;
  select id into v_role from public.roles where is_owner limit 1;
  if v_user is null then raise exception 'No profile for %. Sign in once first.', p_email; end if;
  if v_role is null then raise exception 'No owner role. Run seeds/default.sql first.'; end if;
  insert into public.user_roles (user_id, role_id) values (v_user, v_role) on conflict do nothing;
end $$;
revoke execute on function public.bootstrap_owner(text) from public, anon, authenticated;
