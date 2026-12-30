-- Isolated verification for Migration 041 (run inside BEGIN...ROLLBACK)
begin;

do $$
begin
  if to_regprocedure('public.apply_to_job_with_resume(uuid,uuid)') is null then
    raise exception 'FAIL: missing apply_to_job_with_resume';
  end if;
  if to_regprocedure('public.apply_to_job(uuid)') is null then
    raise exception 'FAIL: apply_to_job(uuid) backwards compatibility broken';
  end if;
  if has_function_privilege('anon', 'public.apply_to_job_with_resume(uuid,uuid)', 'EXECUTE') then
    raise exception 'FAIL: anon must NOT execute apply_to_job_with_resume';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='job_applications' and column_name='resume_document_id'
  ) then
    raise exception 'FAIL: resume_document_id column missing';
  end if;
  if not exists (select 1 from pg_indexes where schemaname='public' and indexname='idx_job_applications_job_created') then
    raise exception 'FAIL: idx_job_applications_job_created missing';
  end if;
  raise notice 'PASS: Migration 041 schema, backwards compat, privileges & indexes verified';
end $$;

rollback;
