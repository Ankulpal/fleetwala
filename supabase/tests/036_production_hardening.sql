-- Isolated verification script for Migration 036 (run ONLY on isolated local/rehearsal DB).
-- Verifies PAYMENTS_DISABLED guard, org-scoped notes/saved candidates, resume RPC, and ticket replies.
begin;

-- 1. billing_settings.enabled must be false
do $$
declare
  v_enabled boolean;
begin
  select enabled into v_enabled from public.billing_settings where singleton = true;
  if v_enabled is distinct from false then
    raise exception 'FAIL: billing_settings.enabled must be false';
  end if;
  raise notice 'PASS: billing_settings.enabled is false';
end $$;

-- 2. Verify all new RPCs exist and are revoked from anon
do $$
declare
  fn text;
  fns text[] := array[
    'public.get_employer_application_notes(uuid)',
    'public.upsert_employer_application_note(uuid,text,text)',
    'public.get_employer_saved_candidates(uuid)',
    'public.toggle_employer_saved_candidate(uuid,uuid)',
    'public.get_applicant_documents(uuid)',
    'public.update_employer_profile(uuid,text,text,text,text,text,text,text,text,text,text[])',
    'public.create_employer_team_invitation(uuid,text,text)',
    'public.reschedule_interview(uuid,timestamptz,text,text,text)',
    'public.admin_reply_support_ticket(uuid,text,public.ticket_state)',
    'public.block_conversation_participant(uuid,text)'
  ];
begin
  foreach fn in array fns loop
    if to_regprocedure(fn) is null then
      raise exception 'FAIL: Missing RPC %', fn;
    end if;
    if has_function_privilege('anon', fn, 'EXECUTE') then
      raise exception 'FAIL: anon must NOT execute %', fn;
    end if;
  end loop;
  raise notice 'PASS: All 10 migration 036 RPCs exist and revoke EXECUTE from anon';
end $$;

rollback;
