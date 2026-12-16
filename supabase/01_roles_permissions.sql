-- 01: roles and permissions are data. Run files in numeric order.
create schema if not exists app;                 -- internal functions, not exposed by the API
revoke all on schema app from public;

create table public.roles (
  id          uuid primary key default gen_random_uuid(),
  key         text not null unique,
  name        text not null,
  description text not null default '',
  is_owner    boolean not null default false,    -- break-glass role: holds every permission
  is_default  boolean not null default false     -- given to new sign-ups
);
create unique index roles_one_default on public.roles (is_default) where is_default;

create table public.permissions (
  key         text primary key,                  -- e.g. members.update
  description text not null default ''
);

create table public.role_permissions (
  id             uuid primary key default gen_random_uuid(),
  role_id        uuid not null references public.roles(id) on delete cascade,
  permission_key text not null references public.permissions(key) on delete cascade,
  unique (role_id, permission_key)
);

create table public.user_roles (
  id      uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  role_id uuid not null references public.roles(id) on delete cascade,
  unique (user_id, role_id)
);
