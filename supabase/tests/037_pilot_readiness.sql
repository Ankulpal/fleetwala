-- Isolated verification script for Migration 037 (run ONLY inside BEGIN...ROLLBACK on local/rehearsal DB)
begin;

-- 1. Verify restricted_mode is open for pilot & billing remains strictly disabled
do $$
declare
  v_restricted boolean;
  v_billing boolean;
begin
  select restricted_mode into v_restricted from public.preproduction_access_settings where singleton = true;
  select enabled into v_billing from public.billing_settings where singleton = true;
  if v_restricted is distinct from false then
    raise exception 'FAIL: restricted_mode should be false for pilot, got %', v_restricted;
  end if;
  if v_billing is distinct from false then
    raise exception 'FAIL: billing_settings.enabled must remain false';
  end if;
  raise notice 'PASS: pilot restricted_mode=false and billing_settings.enabled=false';
end $$;

-- 2. Verify privilege separation for all new RPCs
do $$
declare
  fn text;
  auth_only text[] := array[
    'public.create_employer_team_invitation_link(uuid,text,text,integer)',
    'public.accept_employer_team_invitation(text)',
    'public.revoke_employer_team_invitation(uuid)',
    'public.execute_self_account_deletion(text)',
    'public.admin_list_deletion_requests()',
    'public.admin_update_deletion_request(uuid,text,text)'
  ];
begin
  foreach fn in array auth_only loop
    if to_regprocedure(fn) is null then
      raise exception 'FAIL: Missing RPC %', fn;
    end if;
    if has_function_privilege('anon', fn, 'EXECUTE') then
      raise exception 'FAIL: anon must NOT execute %', fn;
    end if;
  end loop;
  if not has_function_privilege('anon', 'public.submit_account_deletion_request(text,text,text)', 'EXECUTE') then
    raise exception 'FAIL: anon must execute public.submit_account_deletion_request';
  end if;
  if has_table_privilege('anon', 'public.public_deletion_requests', 'SELECT') then
    raise exception 'FAIL: anon must NOT select from public_deletion_requests';
  end if;
  raise notice 'PASS: Migration 037 RPC & table privileges verified';
end $$;

-- 3. Verify outside-app deletion request masking & tracking code (rolled back)
do $$
declare
  v_res record;
begin
  select * into v_res from public.submit_account_deletion_request('pilot.delete.test@example.com', 'worker', 'Test cleanup');
  if v_res.reference_code not like 'FW-DEL-%' or v_res.status <> 'received' or v_res.verified_session <> false then
    raise exception 'FAIL: Unexpected outside-app deletion result %', v_res;
  end if;
  if not exists (
    select 1 from public.public_deletion_requests
    where reference_code = v_res.reference_code
      and account_identifier_masked = 'pi***@example.com'
  ) then
    raise exception 'FAIL: Expected masked email in public_deletion_requests';
  end if;
  raise notice 'PASS: Outside-app deletion request created & masked cleanly (%)', v_res.reference_code;
end $$;

-- 4. Verify invalid payment insert still raises PAYMENTS_DISABLED
do $$
begin
  begin
    insert into public.payment_orders (employer_id, purpose, amount_inr)
    select id, 'job_publish', 99 from public.employers limit 1;
    raise exception 'FAIL: payment_orders insert should have been blocked';
  exception when insufficient_privilege then
    if sqlerrm not like '%PAYMENTS_DISABLED%' then
      raise exception 'FAIL: Unexpected 42501 error: %', sqlerrm;
    end if;
    raise notice 'PASS: PAYMENTS_DISABLED DB trigger still enforced';
  end;
end $$;

rollback;
