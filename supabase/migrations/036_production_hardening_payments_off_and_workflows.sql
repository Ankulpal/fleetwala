-- Migration 036: Production Hardening — Payments Disabled Guard, Employer Workflows, Resume Access, Admin Moderation, Android Parity
-- Safety: Strictly incremental, additive, and non-destructive.
-- Do NOT execute automatically against hosted Supabase without explicit founder approval.

begin;

-- ============================================================================
-- 1. PAYMENTS STRICTLY DISABLED GUARD (PAYMENTS_ENABLED=false)
-- ============================================================================
update public.billing_settings
set enabled = false, updated_at = now()
where singleton = true and enabled is distinct from false;

create or replace function public.enforce_payments_disabled_guard()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_enabled boolean := false;
begin
  select coalesce(bs.enabled, false)
  into v_enabled
  from public.billing_settings bs
  where bs.singleton = true;

  if not coalesce(v_enabled, false) then
    raise exception 'PAYMENTS_DISABLED: Payments are disabled during launch. All core hiring features are free.'
      using errcode = '42501';
  end if;
  return new;
end;
$$;

drop trigger if exists trg_enforce_payments_disabled_on_orders on public.payment_orders;
create trigger trg_enforce_payments_disabled_on_orders
  before insert or update on public.payment_orders
  for each row execute function public.enforce_payments_disabled_guard();

-- ============================================================================
-- 2. SCHEMA EXTENSIONS (ADDITIVE NULLABLE COLUMNS ONLY)
-- ============================================================================
alter table public.workers
  add column if not exists education text,
  add column if not exists skills text[] not null default '{}',
  add column if not exists preferred_shift text;

alter table public.employers
  add column if not exists company_size text,
  add column if not exists description text,
  add column if not exists official_email text,
  add column if not exists address_line text;

alter table public.jobs
  add column if not exists responsibilities text,
  add column if not exists requirements text,
  add column if not exists qualification text,
  add column if not exists benefits text;

-- Employer team invitations (persistent even while email SMTP is pending)
create table if not exists public.employer_invitations (
  id uuid primary key default gen_random_uuid(),
  employer_id uuid not null references public.employers(id) on delete cascade,
  email text not null check (position('@' in email) > 1),
  role text not null check (role in ('manager','recruiter','viewer')),
  status text not null default 'pending' check (status in ('pending','accepted','revoked','expired')),
  invited_by uuid not null references auth.users(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists idx_employer_invitations_pending_email
  on public.employer_invitations (employer_id, lower(email))
  where status = 'pending';

alter table public.employer_invitations enable row level security;
revoke all on table public.employer_invitations from public, anon;
grant select on public.employer_invitations to authenticated;

drop policy if exists "employer_invitations_member_read" on public.employer_invitations;
create policy "employer_invitations_member_read" on public.employer_invitations
  for select to authenticated
  using (public.is_active_employer_member(employer_id) or public.is_admin());

-- Support ticket replies for Admin <-> User resolution threads
create table if not exists public.support_ticket_replies (
  id uuid primary key default gen_random_uuid(),
  ticket_id uuid not null references public.support_tickets(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete restrict,
  is_admin_reply boolean not null default false,
  body text not null check (char_length(trim(body)) between 2 and 4000),
  created_at timestamptz not null default now()
);

alter table public.support_ticket_replies enable row level security;
revoke all on table public.support_ticket_replies from public, anon;
grant select on public.support_ticket_replies to authenticated;

drop policy if exists "ticket_replies_read" on public.support_ticket_replies;
create policy "ticket_replies_read" on public.support_ticket_replies
  for select to authenticated
  using (
    public.is_admin()
    or exists (
      select 1 from public.support_tickets t
      where t.id = ticket_id and t.opened_by = auth.uid()
    )
  );

-- ============================================================================
-- 3. EMPLOYER PRIVATE APPLICATION NOTES & SAVED CANDIDATES RPCS
--    (Reuses migration 028 tables: public.application_notes, public.saved_candidates)
-- ============================================================================
create or replace function public.get_employer_application_notes(p_employer_id uuid default null)
returns table (
  application_id uuid,
  note text,
  rejection_reason text,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org uuid := p_employer_id;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.is_preproduction_authorized() then
    raise exception 'Pre-production access restricted' using errcode = '42501';
  end if;

  if v_org is null then
    select em.employer_id into v_org
    from public.employer_memberships em
    where em.user_id = auth.uid() and em.state = 'active'
    limit 1;
  end if;

  if v_org is null or (not public.is_active_employer_member(v_org) and not public.is_admin()) then
    raise exception 'Not authorized for this employer organization' using errcode = '42501';
  end if;

  return query
  select n.application_id, n.note, n.rejection_reason, n.updated_at
  from public.application_notes n
  where n.employer_id = v_org;
end;
$$;

revoke all on function public.get_employer_application_notes(uuid) from public, anon;
grant execute on function public.get_employer_application_notes(uuid) to authenticated;

create or replace function public.upsert_employer_application_note(
  p_application_id uuid,
  p_note text,
  p_rejection_reason text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_emp_id uuid;
  v_note_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.is_preproduction_authorized() then
    raise exception 'Pre-production access restricted' using errcode = '42501';
  end if;

  select j.employer_id into v_emp_id
  from public.job_applications a
  join public.jobs j on j.id = a.job_id
  where a.id = p_application_id;

  if v_emp_id is null then
    raise exception 'Application not found';
  end if;
  if not public.is_active_employer_member(v_emp_id) and not public.is_admin() then
    raise exception 'Not authorized for this application' using errcode = '42501';
  end if;

  insert into public.application_notes (application_id, employer_id, author_id, note, rejection_reason, updated_at)
  values (
    p_application_id,
    v_emp_id,
    auth.uid(),
    nullif(left(trim(coalesce(p_note, '')), 2000), ''),
    nullif(left(trim(coalesce(p_rejection_reason, '')), 500), ''),
    now()
  )
  on conflict (application_id) do update set
    note = excluded.note,
    rejection_reason = coalesce(excluded.rejection_reason, public.application_notes.rejection_reason),
    author_id = excluded.author_id,
    updated_at = now()
  returning id into v_note_id;

  return v_note_id;
end;
$$;

revoke all on function public.upsert_employer_application_note(uuid, text, text) from public, anon;
grant execute on function public.upsert_employer_application_note(uuid, text, text) to authenticated;

create or replace function public.get_employer_saved_candidates(p_employer_id uuid default null)
returns table (worker_id uuid, candidate_handle text, created_at timestamptz)
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_org uuid := p_employer_id;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.is_preproduction_authorized() then
    raise exception 'Pre-production access restricted' using errcode = '42501';
  end if;

  if v_org is null then
    select em.employer_id into v_org
    from public.employer_memberships em
    where em.user_id = auth.uid() and em.state = 'active'
    limit 1;
  end if;

  if v_org is null or (not public.is_active_employer_member(v_org) and not public.is_admin()) then
    raise exception 'Not authorized for this employer organization' using errcode = '42501';
  end if;

  return query
  select sc.worker_id, sc.candidate_handle, sc.created_at
  from public.saved_candidates sc
  where sc.employer_id = v_org
  order by sc.created_at desc;
end;
$$;

revoke all on function public.get_employer_saved_candidates(uuid) from public, anon;
grant execute on function public.get_employer_saved_candidates(uuid) to authenticated;

create or replace function public.toggle_employer_saved_candidate(
  p_employer_id uuid,
  p_worker_id uuid
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_exists boolean;
  v_handle text;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.is_preproduction_authorized() then
    raise exception 'Pre-production access restricted' using errcode = '42501';
  end if;
  if not public.is_active_employer_member(p_employer_id) and not public.is_admin() then
    raise exception 'Not authorized for this employer organization' using errcode = '42501';
  end if;

  select exists(
    select 1 from public.saved_candidates
    where employer_id = p_employer_id and worker_id = p_worker_id
  ) into v_exists;

  if v_exists then
    delete from public.saved_candidates
    where employer_id = p_employer_id and worker_id = p_worker_id;
    return false;
  end if;

  v_handle := encode(sha256(convert_to(p_employer_id::text || ':' || p_worker_id::text, 'UTF8')), 'hex');
  insert into public.saved_candidates (employer_id, worker_id, candidate_handle, saved_by)
  values (p_employer_id, p_worker_id, v_handle, auth.uid())
  on conflict (employer_id, worker_id) do nothing;
  return true;
end;
$$;

revoke all on function public.toggle_employer_saved_candidate(uuid, uuid) from public, anon;
grant execute on function public.toggle_employer_saved_candidate(uuid, uuid) to authenticated;

-- ============================================================================
-- 4. AUTHORIZED APPLICANT RESUME ACCESS (PRIVATE STORAGE + RPC)
-- ============================================================================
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
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.is_preproduction_authorized() then
    raise exception 'Pre-production access restricted' using errcode = '42501';
  end if;

  select a.worker_id, j.employer_id
  into v_worker_id, v_employer_id
  from public.job_applications a
  join public.jobs j on j.id = a.job_id
  where a.id = p_application_id;

  if v_worker_id is null then
    raise exception 'Application not found';
  end if;

  if not public.is_active_employer_member(v_employer_id) and not public.is_admin() then
    raise exception 'Not authorized to view this candidate resume' using errcode = '42501';
  end if;

  return query
  select d.id, d.storage_path, d.original_filename, d.mime_type, d.byte_size::integer, d.created_at
  from public.worker_documents d
  where d.worker_id = v_worker_id
  order by d.created_at desc
  limit 10;
end;
$$;

revoke all on function public.get_applicant_documents(uuid) from public, anon;
grant execute on function public.get_applicant_documents(uuid) to authenticated;

-- Helper function (SECURITY DEFINER) avoids RLS recursion/blank subquery on public.worker_documents
-- when Supabase Storage checks storage.objects SELECT permissions for an authorized employer.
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
        join public.job_applications ja on ja.worker_id = wd.worker_id
        join public.jobs j on j.id = ja.job_id
        where wd.storage_path = p_storage_path
          and public.is_active_employer_member(j.employer_id)
      )
    );
$$;

revoke all on function public.can_employer_read_worker_document(text) from public, anon;
grant execute on function public.can_employer_read_worker_document(text) to authenticated;

-- Storage policy: allow authorized employers to read private documents ONLY for workers
-- who have applied to one of their organization's jobs (never public URLs).
do $$
begin
  if exists (select 1 from pg_tables where schemaname = 'storage' and tablename = 'objects') then
    drop policy if exists "worker_docs_authorized_employer_read" on storage.objects;
    create policy "worker_docs_authorized_employer_read" on storage.objects
      for select to authenticated
      using (
        bucket_id = 'worker-private-documents'
        and public.can_employer_read_worker_document(storage.objects.name)
      );
  end if;
exception when insufficient_privilege then
  raise notice 'Skipping storage.objects policy creation (apply via Supabase Dashboard SQL editor with storage admin role)';
end $$;

-- ============================================================================
-- 5. EMPLOYER PROFILE UPDATE, TEAM INVITATIONS & INTERVIEW RESCHEDULE
-- ============================================================================
create or replace function public.update_employer_profile(
  p_employer_id uuid,
  p_legal_name text default null,
  p_display_name text default null,
  p_business_kind text default null,
  p_city text default null,
  p_address_line text default null,
  p_website text default null,
  p_company_size text default null,
  p_description text default null,
  p_official_email text default null,
  p_hiring_cities text[] default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.is_preproduction_authorized() then
    raise exception 'Pre-production access restricted' using errcode = '42501';
  end if;
  if not public.is_active_employer_member(p_employer_id) and not public.is_admin() then
    raise exception 'Not authorized to update this company profile' using errcode = '42501';
  end if;

  update public.employers
  set legal_name = coalesce(nullif(left(trim(p_legal_name), 160), ''), legal_name),
      display_name = coalesce(nullif(left(trim(p_display_name), 160), ''), display_name),
      business_kind = coalesce(nullif(trim(p_business_kind), ''), business_kind),
      city = coalesce(nullif(left(trim(p_city), 100), ''), city),
      address_line = coalesce(nullif(left(trim(p_address_line), 300), ''), address_line),
      website = coalesce(nullif(left(trim(p_website), 300), ''), website),
      company_size = coalesce(nullif(left(trim(p_company_size), 50), ''), company_size),
      description = coalesce(nullif(left(trim(p_description), 2000), ''), description),
      official_email = coalesce(nullif(left(trim(p_official_email), 200), ''), official_email),
      hiring_cities = coalesce(p_hiring_cities, hiring_cities),
      updated_at = now()
  where id = p_employer_id;

  insert into public.audit_log (actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'employer_profile_updated', 'employer', p_employer_id::text, '{}'::jsonb);
end;
$$;

revoke all on function public.update_employer_profile(uuid,text,text,text,text,text,text,text,text,text,text[]) from public, anon;
grant execute on function public.update_employer_profile(uuid,text,text,text,text,text,text,text,text,text,text[]) to authenticated;

create or replace function public.create_employer_team_invitation(
  p_employer_id uuid,
  p_email text,
  p_role text default 'recruiter'
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv_id uuid;
  v_email text := lower(trim(coalesce(p_email, '')));
  v_is_owner boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.is_admin() and not public.has_verified_mobile(auth.uid()) then
    raise exception 'Verified Indian mobile number required before inviting team members.' using errcode = '42501';
  end if;
  if not public.is_preproduction_authorized() then
    raise exception 'Pre-production access restricted' using errcode = '42501';
  end if;

  select exists(
    select 1 from public.employer_memberships em
    where em.employer_id = p_employer_id
      and em.user_id = auth.uid()
      and em.role = 'owner'
      and em.state = 'active'
  ) into v_is_owner;

  if not v_is_owner and not public.is_admin() then
    raise exception 'Only organization owners can invite team members' using errcode = '42501';
  end if;

  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address';
  end if;
  if p_role not in ('manager','recruiter','viewer') then
    raise exception 'Invalid team role';
  end if;

  insert into public.employer_invitations (employer_id, email, role, invited_by)
  values (p_employer_id, v_email, p_role, auth.uid())
  returning id into v_inv_id;

  insert into public.audit_log (actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    'employer_team_invited',
    'employer_invitation',
    v_inv_id::text,
    jsonb_build_object('employer_id', p_employer_id, 'role', p_role)
  );

  return v_inv_id;
end;
$$;

revoke all on function public.create_employer_team_invitation(uuid, text, text) from public, anon;
grant execute on function public.create_employer_team_invitation(uuid, text, text) to authenticated;

create or replace function public.reschedule_interview(
  p_interview_id uuid,
  p_scheduled_at timestamptz,
  p_mode text default null,
  p_location_or_details text default null,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_iv public.interviews%rowtype;
  v_worker_uid uuid;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not public.is_admin() and not public.has_verified_mobile(auth.uid()) then
    raise exception 'Verified Indian mobile number required before rescheduling interviews.' using errcode = '42501';
  end if;
  if not public.is_preproduction_authorized() then
    raise exception 'Pre-production access restricted' using errcode = '42501';
  end if;

  select * into v_iv from public.interviews where id = p_interview_id for update;
  if not found then
    raise exception 'Interview not found';
  end if;
  if not public.is_active_employer_member(v_iv.employer_id) and not public.is_admin() then
    raise exception 'Not authorized to reschedule this interview' using errcode = '42501';
  end if;
  if v_iv.status in ('completed', 'cancelled') then
    raise exception 'Completed or cancelled interviews cannot be rescheduled';
  end if;

  update public.interviews
  set scheduled_at = p_scheduled_at,
      interview_mode = coalesce(nullif(p_mode, ''), interview_mode),
      location_or_details = coalesce(nullif(left(trim(p_location_or_details), 500), ''), location_or_details),
      employer_note = coalesce(nullif(left(trim(p_note), 1000), ''), employer_note),
      status = 'rescheduled',
      updated_at = now()
  where id = p_interview_id;

  select w.user_id into v_worker_uid from public.workers w where w.id = v_iv.worker_id;
  if v_worker_uid is not null then
    insert into public.notifications (user_id, kind, payload)
    values (
      v_worker_uid,
      'interview_rescheduled',
      jsonb_build_object(
        'interview_id', p_interview_id,
        'scheduled_at', p_scheduled_at,
        'preview', 'Your interview has been rescheduled. Please review the new time.'
      )
    );
  end if;
end;
$$;

revoke all on function public.reschedule_interview(uuid, timestamptz, text, text, text) from public, anon;
grant execute on function public.reschedule_interview(uuid, timestamptz, text, text, text) to authenticated;

-- ============================================================================
-- 6. ADMIN SUPPORT TICKET REPLY & EMPLOYER RESTORE SUPPORT
-- ============================================================================
create or replace function public.admin_reply_support_ticket(
  p_ticket_id uuid,
  p_body text,
  p_new_status public.ticket_state default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reply_id uuid;
  v_owner uuid;
  v_subject text;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_body, ''))) < 2 then
    raise exception 'Reply text is required';
  end if;

  select opened_by, subject into v_owner, v_subject
  from public.support_tickets
  where id = p_ticket_id;
  if not found then
    raise exception 'Support ticket not found';
  end if;

  insert into public.support_ticket_replies (ticket_id, author_id, is_admin_reply, body)
  values (p_ticket_id, auth.uid(), true, left(trim(p_body), 4000))
  returning id into v_reply_id;

  if p_new_status is not null then
    update public.support_tickets set status = p_new_status, updated_at = now() where id = p_ticket_id;
  else
    update public.support_tickets set updated_at = now() where id = p_ticket_id;
  end if;

  insert into public.notifications (user_id, kind, payload)
  values (
    v_owner,
    'support_ticket_reply',
    jsonb_build_object('ticket_id', p_ticket_id, 'subject', v_subject, 'preview', left(trim(p_body), 120))
  );

  insert into public.audit_log (actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'support_ticket_reply', 'support_ticket', p_ticket_id::text, jsonb_build_object('status', p_new_status));

  return v_reply_id;
end;
$$;

revoke all on function public.admin_reply_support_ticket(uuid, text, public.ticket_state) from public, anon;
grant execute on function public.admin_reply_support_ticket(uuid, text, public.ticket_state) to authenticated;

-- Allow admin_review_employer to handle info_required as well as verified/rejected/suspended
create or replace function public.admin_review_employer(
  p_employer_id uuid,
  p_decision text,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_old_state text;
  v_member_user uuid;
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_decision not in ('verified', 'rejected', 'suspended', 'info_required', 'pending') then
    raise exception 'Invalid decision state.';
  end if;

  select verification_state into v_old_state
  from public.employers
  where id = p_employer_id
  for update;
  if not found then
    raise exception 'Employer organization not found';
  end if;

  update public.employers
  set verification_state = p_decision,
      verification_note = left(trim(coalesce(p_reason, '')), 1000),
      updated_at = now()
  where id = p_employer_id;

  insert into public.employer_verification_reviews (employer_id, reviewed_by, decision, reason)
  values (p_employer_id, auth.uid(), p_decision, left(trim(coalesce(p_reason, '')), 1000));

  insert into public.audit_log (actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    'employer_verification',
    'employer',
    p_employer_id::text,
    jsonb_build_object('old_state', v_old_state, 'new_state', p_decision, 'reason', left(trim(coalesce(p_reason, '')), 500))
  );

  for v_member_user in
    select user_id from public.employer_memberships
    where employer_id = p_employer_id and state = 'active'
  loop
    insert into public.notifications (user_id, kind, payload)
    values (
      v_member_user,
      'employer_verification_update',
      jsonb_build_object('employer_id', p_employer_id, 'decision', p_decision, 'reason', left(trim(coalesce(p_reason, '')), 500))
    );
  end loop;
end;
$$;

revoke all on function public.admin_review_employer(uuid, text, text) from public, anon;
grant execute on function public.admin_review_employer(uuid, text, text) to authenticated;

-- ============================================================================
-- 7. CONVERSATION BLOCKING & ANDROID WORKER SESSION PARITY
-- ============================================================================
create or replace function public.block_conversation_participant(
  p_conversation_id uuid,
  p_reason text default null
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if not (public.is_preproduction_authorized() or public.is_android_worker_session()) then
    raise exception 'Access restricted' using errcode = '42501';
  end if;
  if not public.can_access_conversation(p_conversation_id) then
    raise exception 'Conversation access denied' using errcode = '42501';
  end if;

  insert into public.conversation_blocks (conversation_id, blocked_by, reason)
  values (p_conversation_id, auth.uid(), nullif(left(trim(coalesce(p_reason, '')), 500), ''))
  on conflict (conversation_id, blocked_by) do update set reason = excluded.reason;

  insert into public.audit_log (actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'conversation_blocked', 'conversation', p_conversation_id::text, '{}'::jsonb);

  return true;
end;
$$;

revoke all on function public.block_conversation_participant(uuid, text) from public, anon;
grant execute on function public.block_conversation_participant(uuid, text) to authenticated;

-- Extend Android worker session parity cleanly on read/action RPCs used by the Flutter app
do $parity$
declare
  f regprocedure;
  body text;
  before_gate text := 'perform public.require_preproduction_access();';
  after_gate text := 'if not public.is_android_worker_session() then perform public.require_preproduction_access(); end if;';
begin
  foreach f in array array[
    'public.respond_to_interview(uuid,text,text)'::regprocedure,
    'public.mark_notification_read(uuid)'::regprocedure,
    'public.mark_all_notifications_read()'::regprocedure,
    'public.report_entity(text,uuid,uuid,uuid,text,text)'::regprocedure,
    'public.set_application_status(uuid,public.application_state)'::regprocedure
  ] loop
    if f is null then continue; end if;
    begin
      body := pg_get_functiondef(f);
      if position(after_gate in body) > 0 then continue; end if;
      if position(before_gate in body) > 0 then
        execute replace(body, before_gate, after_gate);
      end if;
    exception when undefined_function then
      continue;
    end;
  end loop;
end;
$parity$;

-- Allow Android worker sessions to read their own interviews & applications
do $$
begin
  if exists (select 1 from pg_policies where schemaname = 'public' and tablename = 'interviews' and policyname = 'interviews_preprod_restrict') then
    execute $pol$
      alter policy interviews_preprod_restrict on public.interviews
        using (public.is_preproduction_authorized() or (worker_id = public.current_worker_id() and public.is_android_worker_session()))
        with check (public.is_preproduction_authorized());
    $pol$;
  end if;
end $$;

commit;
