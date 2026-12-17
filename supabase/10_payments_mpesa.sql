-- OPTIONAL: run only when features.payments.mpesa is on. Run once, after 01-09.
create table public.payments (
  id uuid primary key default gen_random_uuid(),
  reference text not null unique default 'P' || upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 8)),
  amount numeric(14,2) not null check (amount > 0),
  phone text not null,
  status text not null default 'pending' check (status in ('pending','paid','failed')),
  created_at timestamptz not null default now()
);
create table public.mpesa_transactions (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid references public.payments(id),
  channel text not null check (channel in ('stk','c2b')),
  checkout_id text unique,
  receipt text unique,
  amount numeric(14,2),
  account_ref text,
  raw jsonb,
  created_at timestamptz not null default now()
);
select public.protect_table('payments');
select public.protect_table('mpesa_transactions');

-- manual matching of an unmatched payment (through submit_change)
create function app.on_match() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  update public.payments set status = 'paid' where id = new.payment_id and status <> 'paid' and amount = new.amount;
  if not found then raise exception 'That payment is already paid or the amount differs'; end if;
  return null;
end $$;
create trigger mpesa_match after update of payment_id on public.mpesa_transactions
for each row when (old.payment_id is null and new.payment_id is not null and new.receipt is not null)
execute function app.on_match();

create function public.mpesa_settle(p_channel text, p_checkout text, p_receipt text, p_amount numeric,
                                    p_account text, p_ok boolean, p_raw jsonb)
returns text language plpgsql security definer set search_path = '' as $$
declare t public.mpesa_transactions; v_id uuid; v_pay uuid;
begin
  if p_channel = 'stk' then
    select * into t from public.mpesa_transactions where checkout_id = p_checkout for update;
    if not found then raise exception 'Unknown checkout'; end if;
    if t.receipt is not null then return 'duplicate'; end if;
    if not p_ok then
      update public.payments set status = 'failed' where id = t.payment_id and status = 'pending';
      return 'failed';
    end if;
    -- the same money may already have arrived as a C2B confirmation
    if exists (select 1 from public.mpesa_transactions where receipt = p_receipt) then
      update public.mpesa_transactions set payment_id = t.payment_id where receipt = p_receipt and payment_id is null;
      return 'duplicate';
    end if;
    update public.mpesa_transactions set receipt = p_receipt, amount = p_amount, raw = p_raw where id = t.id;
    v_id := t.id;
    update public.payments set status = 'paid' where id = t.payment_id and amount = p_amount;
  else
    select id into v_pay from public.payments
     where reference = upper(trim(p_account)) and amount = p_amount and status <> 'paid' for update;
    insert into public.mpesa_transactions (payment_id, channel, receipt, amount, account_ref, raw)
    values (v_pay, 'c2b', p_receipt, p_amount, p_account, p_raw)
    on conflict (receipt) do nothing returning id into v_id;
    if v_id is null then return 'duplicate'; end if;
    update public.payments set status = 'paid' where id = v_pay;
  end if;
  insert into public.ledger (account, amount, description, ref_table, ref_id)
  values ('mpesa', p_amount, 'M-Pesa ' || p_receipt, 'mpesa_transactions', v_id);
  return 'recorded';
end $$;
revoke execute on function public.mpesa_settle(text,text,text,numeric,text,boolean,jsonb) from public, anon, authenticated;
grant execute on function public.mpesa_settle(text,text,text,numeric,text,boolean,jsonb) to service_role;
