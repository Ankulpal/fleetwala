-- SQL verification for Migration 042: register_employer advisory lock, idempotency, and permissions
begin;

do $$
declare
  v_def text;
  v_anon_exec boolean;
  v_auth_exec boolean;
begin
  select pg_get_functiondef(p.oid) into v_def
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname = 'register_employer'
    and pg_get_function_identity_arguments(p.oid) in ('p_legal_name text, p_employer_type employer_type', 'p_legal_name text, p_employer_type public.employer_type');

  if v_def is null then
    raise exception 'register_employer signature missing';
  end if;

  if position('pg_advisory_xact_lock' in v_def) = 0 then
    raise exception 'register_employer missing pg_advisory_xact_lock idempotency guard';
  end if;

  if position('has_verified_mobile' in v_def) = 0 then
    raise exception 'register_employer missing mandatory verified mobile check';
  end if;

  select has_function_privilege('anon', 'public.register_employer(text, public.employer_type)', 'EXECUTE') into v_anon_exec;
  select has_function_privilege('authenticated', 'public.register_employer(text, public.employer_type)', 'EXECUTE') into v_auth_exec;

  if v_anon_exec then
    raise exception 'anon must not execute register_employer';
  end if;
  if not v_auth_exec then
    raise exception 'authenticated must be allowed to execute register_employer';
  end if;

  raise notice 'PASS: Migration 042 idempotency lock, verified mobile guard, and privileges verified';
end $$;

rollback;
