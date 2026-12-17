insert into public.payments (reference, amount, phone) values ('PTEST', 100, '254700000000');
do $$
begin
  assert public.mpesa_settle('c2b', null, 'R1', 100, 'ptest', true, '{}') = 'recorded';
  assert public.mpesa_settle('c2b', null, 'R1', 100, 'ptest', true, '{}') = 'duplicate';
  assert (select status from public.payments where reference = 'PTEST') = 'paid';
  assert public.mpesa_settle('c2b', null, 'R2', 50, 'nobody', true, '{}') = 'recorded';
  assert (select payment_id is null from public.mpesa_transactions where receipt = 'R2');
  assert (select count(*) from public.ledger where account = 'mpesa') = 2;
  raise notice 'ok: mpesa replay and unmatched';
end $$;
