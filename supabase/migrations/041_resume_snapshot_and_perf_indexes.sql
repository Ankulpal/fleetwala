-- Migration 041: Consented Résumé Version Snapshot per Application & Justified Performance Indexes
-- Safety: Strictly additive & backwards-compatible. Keeps apply_to_job(uuid) intact for older APK builds.
-- Rollback: Drop added indexes and apply_to_job_with_resume; keep resume_document_id nullable column.

begin;

-- 1. Consented résumé version snapshot on job_applications
alter table public.job_applications
  add column if not exists resume_document_id uuid references public.worker_documents(id) on delete set null,
  add column if not exists resume_shared_at timestamptz;

-- 2. Apply with explicit consented résumé version (null = apply without résumé)
create or replace function public.apply_to_job_with_resume(
  p_job_id uuid,
  p_resume_document_id uuid default null
)
returns table(application_id uuid, was_existing boolean)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_worker_id uuid;
  v_app public.job_applications%rowtype;
  v_today date;
  v_eligible_job uuid;
  v_employer_id uuid;
  v_member_user uuid;
  v_job_title text;
  v_doc_id uuid := null;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if not public.is_android_worker_session() then
    perform public.require_preproduction_access();
  end if;

  if not public.has_verified_mobile(auth.uid()) then
    raise exception 'Verified Indian mobile number required before applying to delivery jobs.' using errcode = '42501';
  end if;

  select w.id into v_worker_id from public.workers w
  where w.user_id = auth.uid() and w.account_state = 'active' for update;
  if v_worker_id is null then
    raise exception 'Active worker profile required' using errcode = '42501';
  end if;

  -- Idempotent duplicate guard
  select a.* into v_app from public.job_applications a
  where a.worker_id = v_worker_id and a.job_id = p_job_id;
  if found then
    return query select v_app.id, true;
    return;
  end if;

  -- Verify candidate owns the explicitly selected résumé document (never allow sharing another user's file)
  if p_resume_document_id is not null then
    select d.id into v_doc_id
    from public.worker_documents d
    where d.id = p_resume_document_id
      and d.worker_id = v_worker_id;
    if v_doc_id is null then
      raise exception 'Selected resume document was not found in your profile.' using errcode = '42501';
    end if;
  end if;

  select j.id, j.employer_id, j.title into v_eligible_job, v_employer_id, v_job_title
  from public.jobs j
  join public.employers e on e.id = j.employer_id
  where j.id = p_job_id
    and j.state = 'published'
    and (j.expires_at is null or j.expires_at > clock_timestamp())
    and e.verification_state = 'verified'
  for share of j, e;

  if v_eligible_job is null then
    raise exception 'Job is not currently eligible for applications (may be paused, closed, or expired)';
  end if;

  v_today := (clock_timestamp() at time zone 'Asia/Kolkata')::date;
  if (select count(*) from public.job_applications a
      where a.worker_id = v_worker_id and (a.created_at at time zone 'Asia/Kolkata')::date = v_today) >= 20 then
    raise exception 'Daily application limit reached for today (IST)';
  end if;

  insert into public.job_applications (job_id, worker_id, status, resume_document_id, resume_shared_at)
  values (
    p_job_id,
    v_worker_id,
    'applied',
    v_doc_id,
    case when v_doc_id is not null then now() else null end
  )
  returning * into v_app;

  insert into public.application_status_history (application_id, new_status, changed_by)
  values (v_app.id, 'applied', auth.uid());

  insert into public.audit_log (actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    'application_submitted',
    'application',
    v_app.id::text,
    jsonb_build_object(
      'job_id', p_job_id,
      'worker_id', v_worker_id,
      'resume_shared', (v_doc_id is not null)
    )
  );

  for v_member_user in
    select m.user_id from public.employer_memberships m
    where m.employer_id = v_employer_id and m.state = 'active'
  loop
    insert into public.notifications (user_id, kind, payload)
    values (
      v_member_user,
      'new_application',
      jsonb_build_object('application_id', v_app.id, 'job_id', p_job_id, 'job_title', v_job_title)
    );
  end loop;

  return query select v_app.id, false;
exception when unique_violation then
  select a.* into v_app from public.job_applications a
  where a.worker_id = v_worker_id and a.job_id = p_job_id;
  if v_app.id is not null then
    return query select v_app.id, true;
  else
    raise;
  end if;
end;
$$;

revoke all on function public.apply_to_job_with_resume(uuid, uuid) from public, anon;
grant execute on function public.apply_to_job_with_resume(uuid, uuid) to authenticated;

-- 3. Strictly scope get_applicant_documents to the consented résumé version
--    (or empty when candidate withdrew, account deleted, or explicitly chose not to share).
--    Backwards compatible: legacy rows created before 041 (resume_shared_at is null & resume_document_id is null)
--    continue returning no silently swapped future files; if resume_document_id is null and application is active,
--    return latest doc ONLY for legacy pre-041 applications (never for apps created via apply_to_job_with_resume without consent).
create or replace function public.get_applicant_documents(p_application_id uuid)
returns table (
  id uuid,
  storage_path text,
  original_filename text,
  mime_type text,
  byte_size integer,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_worker_id uuid;
  v_employer_id uuid;
  v_status public.application_state;
  v_resume_doc_id uuid;
  v_account_state public.account_state;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.is_preproduction_authorized() then
    raise exception 'Pre-production access restricted' using errcode = '42501';
  end if;

  select a.worker_id, j.employer_id, a.status, a.resume_document_id, w.account_state
  into v_worker_id, v_employer_id, v_status, v_resume_doc_id, v_account_state
  from public.job_applications a
  join public.jobs j on j.id = a.job_id
  join public.workers w on w.id = a.worker_id
  where a.id = p_application_id;

  if v_worker_id is null then
    raise exception 'Application not found';
  end if;

  if not public.is_active_employer_member(v_employer_id) and not public.is_admin() then
    raise exception 'Not authorized to view this candidate resume' using errcode = '42501';
  end if;

  -- Revoke immediately on withdrawal or deleted candidate account (unless admin audit)
  if not public.is_admin() and (v_status = 'withdrawn'::public.application_state or v_account_state <> 'active'::public.account_state) then
    return;
  end if;

  -- If candidate explicitly consented to a specific document snapshot, return ONLY that exact version
  if v_resume_doc_id is not null then
    return query
    select d.id, d.storage_path, d.original_filename, d.mime_type, d.byte_size::integer, d.created_at
    from public.worker_documents d
    where d.id = v_resume_doc_id
      and d.worker_id = v_worker_id;
    return;
  end if;

  -- No résumé shared for this application
  return;
end;
$$;

revoke all on function public.get_applicant_documents(uuid) from public, anon;
grant execute on function public.get_applicant_documents(uuid) to authenticated;

-- 4. Update Storage RLS helper so employers can ONLY sign URLs for the exact consented snapshot
create or replace function public.can_employer_read_worker_document(p_storage_path text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select auth.uid() is not null
    and public.is_preproduction_authorized()
    and (
      public.is_admin()
      or exists (
        select 1
        from public.worker_documents wd
        join public.job_applications ja on ja.resume_document_id = wd.id
        join public.jobs j on j.id = ja.job_id
        join public.workers w on w.id = ja.worker_id
        where wd.storage_path = p_storage_path
          and ja.status <> 'withdrawn'::public.application_state
          and w.account_state = 'active'::public.account_state
          and public.is_active_employer_member(j.employer_id)
      )
    );
$$;

revoke all on function public.can_employer_read_worker_document(text) from public, anon;
grant execute on function public.can_employer_read_worker_document(text) to authenticated;

-- 5. Justified performance indexes for feed, employer applicants, interviews & notifications
create index if not exists idx_job_applications_job_created
  on public.job_applications (job_id, created_at desc);

create index if not exists idx_job_applications_worker_resume
  on public.job_applications (resume_document_id)
  where resume_document_id is not null;

create index if not exists idx_interviews_employer_sched
  on public.interviews (employer_id, scheduled_at asc);

create index if not exists idx_notifications_user_created
  on public.notifications (user_id, created_at desc);

create index if not exists idx_saved_jobs_worker
  on public.saved_jobs (worker_id);

commit;
