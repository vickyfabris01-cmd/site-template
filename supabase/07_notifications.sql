-- 07: internal inbox; an email Worker (Part 10) reads rows with email_status = 'queued'
create table public.notification_prefs (
  user_id uuid primary key references auth.users(id) on delete cascade,
  in_app  boolean not null default true,
  email   boolean not null default true
);
create table public.notifications (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references auth.users(id) on delete cascade,
  type           text not null,
  title          text not null,
  link           text,
  in_app         boolean not null default true,
  read_at        timestamptz,
  email_status   text not null default 'none' check (email_status in ('none','queued','sent','failed','skipped')),
  email_error    text,
  email_attempts integer not null default 0,
  created_at     timestamptz not null default now()
);
create index on public.notifications (user_id, created_at desc);

create or replace function app.notify(p_users uuid[], p_type text, p_title text, p_link text) returns void
language sql security definer set search_path = '' as $$
  insert into public.notifications (user_id, type, title, link, in_app, email_status)
  select u, p_type, p_title, p_link, coalesce(f.in_app, true),
         case when coalesce(f.email, true) then 'queued' else 'none' end
  from unnest(p_users) u left join public.notification_prefs f on f.user_id = u
$$;

create or replace function app.on_request_change() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform app.notify(new.eligible, 'approval_requested',
      case new.kind when 'revert' then 'A revert needs your approval' else 'A change needs your approval' end,
      '/admin/approvals');
  elsif new.status is distinct from old.status then
    perform app.notify(array[new.requested_by], 'request_' || new.status, 'Your request is ' || new.status, '/admin/approvals');
  end if;
  return null;
end $$;
create trigger notify_request after insert or update of status on public.change_requests
for each row execute function app.on_request_change();

create or replace function app.on_vote() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform app.notify(array[r.requested_by], 'vote_cast', 'A vote was cast on your request', '/admin/approvals')
  from public.change_requests r where r.id = new.request_id and r.requested_by <> new.approver_id;
  return null;
end $$;
create trigger notify_vote after insert on public.approvals for each row execute function app.on_vote();

-- Schedule hourly with pg_cron: warns approvers once, 12 hours before expiry.
create or replace function app.notify_expiring() returns void
language sql security definer set search_path = '' as $$
  select app.notify(r.eligible, 'expiring_soon', 'A request expires soon', '/admin/approvals?r=' || r.id)
  from public.change_requests r
  where r.status = 'pending' and r.expires_at between now() and now() + interval '12 hours'
    and not exists (select 1 from public.notifications n
                    where n.type = 'expiring_soon' and n.link = '/admin/approvals?r=' || r.id)
$$;

create or replace function public.mark_notifications_read(p_ids uuid[] default null) returns void
language sql security definer set search_path = '' as $$
  update public.notifications set read_at = now()
  where user_id = auth.uid() and read_at is null and (p_ids is null or id = any(p_ids))
$$;

create or replace function public.set_notification_prefs(p_in_app boolean, p_email boolean) returns void
language sql security definer set search_path = '' as $$
  insert into public.notification_prefs (user_id, in_app, email) values (auth.uid(), p_in_app, p_email)
  on conflict (user_id) do update set in_app = excluded.in_app, email = excluded.email
$$;
