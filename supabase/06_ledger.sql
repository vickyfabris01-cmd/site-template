-- 06: cumulative data is never overwritten; reversals are new rows
create table public.ledger (
  id          uuid primary key default gen_random_uuid(),
  account     text not null,
  amount      numeric(14,2) not null check (amount <> 0),
  description text not null default '',
  ref_table   text,
  ref_id      uuid,
  reverses    uuid references public.ledger(id),          -- at most one live reversal per entry
  created_at  timestamptz not null default now()
);
create or replace function app.ledger_reversed(p_id uuid) returns boolean
language plpgsql stable security definer set search_path = '' as $$
declare r record;
begin
  for r in select id from public.ledger where reverses = p_id loop
    if not app.ledger_reversed(r.id) then return true; end if;
  end loop;
  return false;
end $$;
create or replace function app.check_reversal() returns trigger
language plpgsql security definer set search_path = '' as $$
declare o public.ledger;
begin
  select * into o from public.ledger where id = new.reverses for update;
  if app.ledger_reversed(o.id) then raise exception 'This entry is already reversed'; end if;
  if new.account <> o.account or new.amount <> -o.amount then raise exception 'A reversal must mirror the original'; end if;
  return new;
end $$;
create trigger ledger_reversal before insert on public.ledger
for each row when (new.reverses is not null) execute function app.check_reversal();
create index on public.ledger (reverses);

create trigger ledger_immutable before update or delete or truncate on public.ledger
for each statement execute function app.deny_mutation();
select public.protect_table('ledger', true);
