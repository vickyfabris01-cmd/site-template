-- 08: enquiries, files, an example module, and protection of governance tables
create table public.enquiries (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (char_length(name) between 1 and 120),
  contact    text not null check (char_length(contact) between 3 and 160),
  message    text not null check (char_length(message) between 1 and 4000),
  status     text not null default 'new' check (status in ('new','read','closed')),
  created_at timestamptz not null default now()
);
create table public.files (        -- rows are written by the Worker (Part 10)
  id           uuid primary key default gen_random_uuid(),
  key          text not null unique,
  name         text not null,
  content_type text not null,
  size_bytes   bigint not null check (size_bytes >= 0),
  is_public    boolean not null default false,
  uploaded_by  uuid references auth.users(id) on delete set null,
  created_at   timestamptz not null default now()
);
create table public.members (      -- example module, see src/config/modules.config.js
  id         uuid primary key default gen_random_uuid(),
  full_name  text not null check (char_length(full_name) between 1 and 160),
  phone      text,
  joined_on  date,
  created_at timestamptz not null default now()
);

select public.protect_table(t) from unnest(array[
  'roles','role_permissions','user_roles','profiles','policies','enquiries','files','members']) t;

-- Public enquiry form. Visitors can send, never read.
create or replace function public.submit_enquiry(p_name text, p_contact text, p_message text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.enquiries where contact = trim(p_contact)
      and created_at > now() - interval '1 hour') >= 5 then
    raise exception 'Too many messages. Please try again later.';
  end if;
  -- the contact is chosen by the sender, so also cap the whole site
  if (select count(*) from public.enquiries where created_at > now() - interval '1 hour') >= 100 then
    raise exception 'The form is busy. Please try again later.';
  end if;
  insert into public.enquiries (name, contact, message) values (trim(p_name), trim(p_contact), trim(p_message));
  -- one notice per reader per 15 minutes, however many enquiries arrive
  perform app.notify(array(select p.id from public.profiles p where app.user_has_permission(p.id, 'enquiries.read')
      and not exists (select 1 from public.notifications n where n.user_id = p.id and n.type = 'enquiry'
                      and n.created_at > now() - interval '15 minutes')),
    'enquiry', 'New enquiry', '/admin');
end $$;
