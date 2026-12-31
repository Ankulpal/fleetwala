-- Migration 042: Server-side idempotency lock for concurrent employer registration
-- Safety: Strictly additive CREATE OR REPLACE preserving all checks, return type, and grants.
-- Prevents duplicate organizations when a recruiter double-clicks or submits from two browser tabs.

begin;

create or replace function public.register_employer(p_legal_name text, p_employer_type public.employer_type)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_emp_id uuid;
  v_trimmed text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  perform public.require_preproduction_access();

  -- Per-user transaction advisory lock ensures concurrent multi-click / multi-tab calls reuse one org.
  perform pg_advisory_xact_lock(hashtext('register_employer:' || auth.uid()::text));

  v_trimmed := trim(p_legal_name);
  if char_length(v_trimmed) not between 2 and 200 then
    raise exception 'Organization name must be between 2 and 200 characters';
  end if;

  insert into public.user_accounts (user_id, account_state)
  values (auth.uid(), 'active')
  on conflict (user_id) do update set account_state = 'active';

  -- Branch A: existing active membership (preserved cleanly even for legacy unverified org owners)
  select m.employer_id into v_emp_id
  from public.employer_memberships m
  where m.user_id = auth.uid() and m.state = 'active'
  order by m.created_at asc
  limit 1;

  if v_emp_id is not null then
    return v_emp_id;
  end if;

  -- Branch B: repair existing org ownership cleanly
  select e.id into v_emp_id
  from public.employers e
  where e.created_by = auth.uid()
  order by e.created_at desc
  limit 1;

  if v_emp_id is not null then
    insert into public.employer_memberships (employer_id, user_id, role, state)
    values (v_emp_id, auth.uid(), 'owner', 'active')
    on conflict (employer_id, user_id) do update set role = 'owner', state = 'active';
    return v_emp_id;
  end if;

  -- Branch C: creating a new employer organization requires a verified recruiter Indian mobile
  if not public.is_admin() and not public.has_verified_mobile(auth.uid()) then
    raise exception 'Verified Indian mobile number required before setting up an employer account.' using errcode = '42501';
  end if;

  insert into public.employers (legal_name, employer_type, verification_state, created_by)
  values (v_trimmed, p_employer_type, 'pending', auth.uid())
  returning id into v_emp_id;

  insert into public.employer_memberships (employer_id, user_id, role, state)
  values (v_emp_id, auth.uid(), 'owner', 'active')
  on conflict (employer_id, user_id) do update set role = 'owner', state = 'active';

  insert into public.audit_log (actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    'employer_register',
    'employer',
    v_emp_id::text,
    jsonb_build_object('legal_name', v_trimmed, 'type', p_employer_type)
  );

  return v_emp_id;
end;
$$;

revoke all on function public.register_employer(text, public.employer_type) from public, anon;
grant execute on function public.register_employer(text, public.employer_type) to authenticated;

commit;
