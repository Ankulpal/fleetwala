-- Migration 037: Pilot Access Model, Single-Use Org-Bound Team Invite Links & Account Deletion Flows
-- Safety: Strictly additive, idempotent, non-destructive. Preserves all existing users, employers, jobs, applications, and audit logs.
-- Reversibility: preproduction_access_settings and preproduction_allowlist rows are retained intact so restricted_mode can be flipped back to true at any time.

begin;

-- ============================================================================
-- 1. OPEN PILOT ACCESS MODEL (REVERSIBLE — RETAINS ALLOWLIST & ALL RLS GUARDS)
-- ============================================================================
-- Allows pilot hiring managers (email/Google + mandatory verified +91 mobile)
-- and Android job seekers to register and operate under full RLS, job moderation,
-- admin_principals isolation, and PAYMENTS_ENABLED=false.
update public.preproduction_access_settings
set restricted_mode = false,
    updated_at = now()
where singleton = true
  and restricted_mode is distinct from false;

-- Double-check payments stay strictly disabled
update public.billing_settings
set enabled = false,
    updated_at = now()
where singleton = true
  and enabled is distinct from false;

-- ============================================================================
-- 2. SECURE SINGLE-USE, EXPIRING, ORG-BOUND TEAM INVITATION LINKS (SMTP FALLBACK)
-- ============================================================================
alter table public.employer_invitations
  add column if not exists invite_token_hash text,
  add column if not exists expires_at timestamptz not null default (now() + interval '7 days'),
  add column if not exists accepted_by uuid references auth.users(id) on delete set null,
  add column if not exists accepted_at timestamptz;

create unique index if not exists idx_employer_invitations_token_hash
  on public.employer_invitations (invite_token_hash)
  where invite_token_hash is not null;

-- Revoke anon access defensively
revoke all on table public.employer_invitations from public, anon;

create or replace function public.create_employer_team_invitation_link(
  p_employer_id uuid,
  p_email text,
  p_role text default 'recruiter',
  p_expires_hours integer default 168
)
returns table (
  invitation_id uuid,
  invite_token text,
  expires_at timestamptz
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(trim(coalesce(p_email, '')));
  v_hours integer := least(greatest(coalesce(p_expires_hours, 168), 1), 720);
  v_expires timestamptz := now() + make_interval(hours => v_hours);
  v_token text;
  v_token_hash text;
  v_inv_id uuid;
  v_is_owner boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  if not public.is_admin() and not public.has_verified_mobile(auth.uid()) then
    raise exception 'Verified Indian mobile number required before creating team invite links.' using errcode = '42501';
  end if;

  select exists (
    select 1 from public.employer_memberships em
    where em.employer_id = p_employer_id
      and em.user_id = auth.uid()
      and em.role = 'owner'::public.membership_role
      and em.state = 'active'::public.membership_state
  ) into v_is_owner;

  if not v_is_owner and not public.is_admin() then
    raise exception 'Only organization owners can create team invite links.' using errcode = '42501';
  end if;

  if v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Enter a valid email address.';
  end if;

  if p_role not in ('manager', 'recruiter', 'viewer') then
    raise exception 'Invalid team role. Owner and admin roles cannot be assigned via invite link.' using errcode = '42501';
  end if;

  -- Mark any stale pending invite for the same org + email as revoked so only one active link exists
  update public.employer_invitations
  set status = 'revoked',
      updated_at = now()
  where employer_id = p_employer_id
    and lower(email) = v_email
    and status = 'pending';

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_token_hash := encode(extensions.digest(v_token, 'sha256'), 'hex');

  insert into public.employer_invitations (
    employer_id, email, role, status, invited_by, invite_token_hash, expires_at
  )
  values (
    p_employer_id, v_email, p_role, 'pending', auth.uid(), v_token_hash, v_expires
  )
  returning id into v_inv_id;

  insert into public.audit_log (actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    'employer_team_invite_link_created',
    'employer_invitation',
    v_inv_id::text,
    jsonb_build_object(
      'employer_id', p_employer_id,
      'role', p_role,
      'expires_at', v_expires
    )
  );

  return query select v_inv_id, v_token, v_expires;
end;
$$;

revoke all on function public.create_employer_team_invitation_link(uuid, text, text, integer) from public, anon;
grant execute on function public.create_employer_team_invitation_link(uuid, text, text, integer) to authenticated;

create or replace function public.accept_employer_team_invitation(p_token text)
returns table (
  employer_id uuid,
  employer_name text,
  role text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_clean text := trim(coalesce(p_token, ''));
  v_hash text;
  v_inv public.employer_invitations%rowtype;
  v_user_email text;
  v_email_confirmed timestamptz;
  v_emp_name text;
  v_existing_role public.membership_role;
  v_final_role public.membership_role;
begin
  if auth.uid() is null then
    raise exception 'Authentication required to accept a team invitation.' using errcode = '42501';
  end if;

  if public.is_admin() then
    raise exception 'Administrator accounts cannot accept employer team invitations.' using errcode = '42501';
  end if;

  if not public.has_verified_mobile(auth.uid()) then
    raise exception 'Please verify your +91 Indian mobile number before joining an employer team.' using errcode = '42501';
  end if;

  if char_length(v_clean) < 32 or v_clean !~ '^[a-fA-F0-9]+$' then
    raise exception 'Invalid invitation link.';
  end if;

  v_hash := encode(extensions.digest(lower(v_clean), 'sha256'), 'hex');

  select * into v_inv
  from public.employer_invitations
  where invite_token_hash = v_hash
  for update;

  if not found then
    raise exception 'Invitation link not found or no longer valid.';
  end if;

  if v_inv.status <> 'pending' then
    raise exception 'This invitation link has already been used or revoked.';
  end if;

  if v_inv.expires_at <= now() then
    update public.employer_invitations
    set status = 'expired', updated_at = now()
    where id = v_inv.id;
    raise exception 'This invitation link has expired. Ask your organization owner for a new link.';
  end if;

  select lower(trim(u.email)), u.email_confirmed_at
  into v_user_email, v_email_confirmed
  from auth.users u
  where u.id = auth.uid();

  if v_user_email is null or v_user_email <> lower(trim(v_inv.email)) then
    raise exception 'Sign in with the invited email address to accept this link.' using errcode = '42501';
  end if;

  if v_email_confirmed is null then
    raise exception 'Please verify your email address before accepting this team invitation.' using errcode = '42501';
  end if;

  -- Never downgrade an existing owner membership
  select em.role into v_existing_role
  from public.employer_memberships em
  where em.employer_id = v_inv.employer_id
    and em.user_id = auth.uid();

  if v_existing_role = 'owner'::public.membership_role then
    v_final_role := 'owner'::public.membership_role;
  else
    v_final_role := v_inv.role::public.membership_role;
  end if;

  insert into public.employer_memberships (employer_id, user_id, role, state)
  values (v_inv.employer_id, auth.uid(), v_final_role, 'active'::public.membership_state)
  on conflict (employer_id, user_id) do update set
    role = case
      when public.employer_memberships.role = 'owner'::public.membership_role then 'owner'::public.membership_role
      else excluded.role
    end,
    state = 'active'::public.membership_state;

  update public.employer_invitations
  set status = 'accepted',
      accepted_by = auth.uid(),
      accepted_at = now(),
      updated_at = now()
  where id = v_inv.id;

  select coalesce(nullif(e.display_name, ''), e.legal_name)
  into v_emp_name
  from public.employers e
  where e.id = v_inv.employer_id;

  insert into public.audit_log (actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    'employer_team_invite_accepted',
    'employer_invitation',
    v_inv.id::text,
    jsonb_build_object(
      'employer_id', v_inv.employer_id,
      'role', v_final_role::text
    )
  );

  return query select v_inv.employer_id, coalesce(v_emp_name, 'Employer Organization'), v_final_role::text;
end;
$$;

revoke all on function public.accept_employer_team_invitation(text) from public, anon;
grant execute on function public.accept_employer_team_invitation(text) to authenticated;

create or replace function public.revoke_employer_team_invitation(p_invitation_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_inv public.employer_invitations%rowtype;
  v_is_owner boolean;
begin
  if auth.uid() is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;

  select * into v_inv
  from public.employer_invitations
  where id = p_invitation_id
  for update;

  if not found then
    raise exception 'Invitation not found.';
  end if;

  select exists (
    select 1 from public.employer_memberships em
    where em.employer_id = v_inv.employer_id
      and em.user_id = auth.uid()
      and em.role = 'owner'::public.membership_role
      and em.state = 'active'::public.membership_state
  ) into v_is_owner;

  if not v_is_owner and not public.is_admin() then
    raise exception 'Only organization owners or admins can revoke invitations.' using errcode = '42501';
  end if;

  if v_inv.status <> 'pending' then
    raise exception 'Only pending invitations can be revoked.';
  end if;

  update public.employer_invitations
  set status = 'revoked',
      updated_at = now()
  where id = p_invitation_id;

  insert into public.audit_log (actor_id, action, entity_type, entity_id, details)
  values (
    auth.uid(),
    'employer_team_invite_revoked',
    'employer_invitation',
    p_invitation_id::text,
    jsonb_build_object('employer_id', v_inv.employer_id)
  );
end;
$$;

revoke all on function public.revoke_employer_team_invitation(uuid) from public, anon;
grant execute on function public.revoke_employer_team_invitation(uuid) to authenticated;

-- ============================================================================
-- 3. OUTSIDE-APP & IN-APP ACCOUNT DELETION REQUEST WORKFLOW
-- ============================================================================
create table if not exists public.public_deletion_requests (
  id uuid primary key default gen_random_uuid(),
  reference_code text unique not null,
  account_identifier_masked text not null,
  account_identifier_hash text not null,
  role_hint text not null default 'worker' check (role_hint in ('worker', 'employer', 'other')),
  reason text check (reason is null or char_length(reason) <= 1000),
  status text not null default 'received' check (status in ('received', 'verifying', 'completed', 'rejected')),
  user_id uuid references auth.users(id) on delete set null,
  verified_session boolean not null default false,
  admin_note text check (admin_note is null or char_length(admin_note) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.public_deletion_requests enable row level security;
revoke all on table public.public_deletion_requests from public, anon;
grant select on table public.public_deletion_requests to authenticated;

drop policy if exists "public_deletion_requests_select" on public.public_deletion_requests;
create policy "public_deletion_requests_select" on public.public_deletion_requests
  for select to authenticated
  using (public.is_admin() or user_id = auth.uid());

-- Helper to mask an email or Indian mobile number cleanly (never expose raw PII)
create or replace function public.mask_account_identifier(p_raw text)
returns text
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_clean text := trim(coalesce(p_raw, ''));
  v_at integer;
  v_digits text;
begin
  if position('@' in v_clean) > 1 then
    v_at := position('@' in v_clean);
    return left(v_clean, least(2, v_at - 1)) || '***' || substring(v_clean from v_at);
  end if;
  v_digits := regexp_replace(v_clean, '\D', '', 'g');
  if char_length(v_digits) >= 10 then
    return '+91XXXXXX' || right(v_digits, 4);
  end if;
  return '***';
end;
$$;

revoke all on function public.mask_account_identifier(text) from public;
grant execute on function public.mask_account_identifier(text) to anon, authenticated;

-- Outside-app (signed-out) OR signed-in deletion request intake
create or replace function public.submit_account_deletion_request(
  p_identifier text,
  p_role_hint text default 'worker',
  p_reason text default null
)
returns table (
  reference_code text,
  status text,
  verified_session boolean
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_raw text := lower(trim(coalesce(p_identifier, '')));
  v_digits text;
  v_is_email boolean;
  v_is_phone boolean;
  v_role text := case when p_role_hint in ('worker', 'employer', 'other') then p_role_hint else 'worker' end;
  v_reason text := nullif(left(trim(coalesce(p_reason, '')), 1000), '');
  v_masked text;
  v_hash text;
  v_ref text;
  v_uid uuid := auth.uid();
  v_verified boolean := (auth.uid() is not null);
  v_recent_count integer := 0;
begin
  v_is_email := (v_raw ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$');
  v_digits := regexp_replace(v_raw, '\D', '', 'g');
  v_is_phone := (char_length(v_digits) = 10 and v_digits ~ '^[6-9]\d{9}$')
             or (char_length(v_digits) = 12 and v_digits ~ '^91[6-9]\d{9}$');

  if not v_is_email and not v_is_phone then
    raise exception 'Enter a valid email address or 10-digit Indian mobile number.';
  end if;

  if v_is_phone and char_length(v_digits) = 10 then
    v_raw := '+91' || v_digits;
  elsif v_is_phone then
    v_raw := '+' || v_digits;
  end if;

  v_masked := public.mask_account_identifier(v_raw);
  v_hash := encode(extensions.digest(v_raw, 'sha256'), 'hex');

  -- Basic duplicate/spam protection (max 3 requests per identifier per 24h)
  select count(*) into v_recent_count
  from public.public_deletion_requests
  where account_identifier_hash = v_hash
    and created_at > now() - interval '24 hours';

  if v_recent_count >= 3 then
    raise exception 'A deletion request for this account was already received recently. Please check your reference code or wait 24 hours.';
  end if;

  v_ref := 'FW-DEL-' || upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 8));

  insert into public.public_deletion_requests (
    reference_code, account_identifier_masked, account_identifier_hash,
    role_hint, reason, status, user_id, verified_session
  )
  values (
    v_ref, v_masked, v_hash,
    v_role, v_reason,
    case when v_verified then 'verifying' else 'received' end,
    v_uid, v_verified
  );

  if v_uid is not null then
    insert into public.worker_account_requests (user_id, request_kind, status, reason)
    values (v_uid, 'account_deletion', 'requested', v_reason);
  end if;

  insert into public.audit_log (actor_id, action, entity_type, entity_id, details)
  values (
    v_uid,
    'account_deletion_requested',
    'deletion_request',
    v_ref,
    jsonb_build_object('role_hint', v_role, 'verified_session', v_verified, 'masked', v_masked)
  );

  return query select v_ref, case when v_verified then 'verifying' else 'received' end, v_verified;
end;
$$;

revoke all on function public.submit_account_deletion_request(text, text, text) from public;
grant execute on function public.submit_account_deletion_request(text, text, text) to anon, authenticated;

-- Authenticated self-service erasure for disposable / user-initiated deletion
create or replace function public.execute_self_account_deletion(p_reason text default null)
returns table (
  reference_code text,
  status text
)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_worker_id uuid;
  v_email text;
  v_phone text;
  v_ident text;
  v_masked text;
  v_hash text;
  v_ref text;
  v_reason text := nullif(left(trim(coalesce(p_reason, '')), 1000), '');
begin
  if v_uid is null then
    raise exception 'Authentication required to delete your account immediately.' using errcode = '42501';
  end if;

  if public.is_admin() then
    raise exception 'Administrator accounts cannot self-delete via this workflow.' using errcode = '42501';
  end if;

  select u.email, u.phone into v_email, v_phone from auth.users u where u.id = v_uid;
  v_ident := lower(trim(coalesce(nullif(v_email, ''), nullif(v_phone, ''), v_uid::text)));
  v_masked := public.mask_account_identifier(v_ident);
  v_hash := encode(extensions.digest(v_ident, 'sha256'), 'hex');
  v_ref := 'FW-DEL-' || upper(substr(encode(extensions.gen_random_bytes(4), 'hex'), 1, 8));

  select w.id into v_worker_id from public.workers w where w.user_id = v_uid;
  if v_worker_id is not null then
    delete from public.saved_jobs where worker_id = v_worker_id;
    delete from public.worker_documents where worker_id = v_worker_id;

    update public.job_applications
    set state = 'withdrawn'::public.application_state,
        updated_at = now()
    where worker_id = v_worker_id
      and state in ('applied'::public.application_state, 'reviewing'::public.application_state, 'shortlisted'::public.application_state, 'interview_scheduled'::public.application_state);

    update public.workers
    set full_name = 'Deleted User',
        phone_e164 = null,
        email = null,
        photo_path = null,
        address_line = null,
        locality = null,
        education = null,
        skills = '{}'::text[],
        discoverable = false,
        allow_direct_discovery_invites = false,
        public_profile_opt_in = false,
        whatsapp_consent = false,
        account_state = 'deleted'::public.account_state,
        updated_at = now()
    where id = v_worker_id;
  end if;

  insert into public.worker_account_requests (user_id, request_kind, status, reason, handled_at)
  values (v_uid, 'account_deletion', 'completed', v_reason, now());

  insert into public.public_deletion_requests (
    reference_code, account_identifier_masked, account_identifier_hash,
    role_hint, reason, status, user_id, verified_session, admin_note
  )
  values (
    v_ref, v_masked, v_hash,
    case when exists(select 1 from public.employer_memberships em where em.user_id = v_uid and em.state = 'active'::public.membership_state) then 'employer' else 'worker' end,
    v_reason, 'completed', v_uid, true, 'Self-service profile anonymization and document removal executed. Auth record deletion queued within 30 days.'
  );

  insert into public.audit_log (actor_id, action, entity_type, entity_id, details)
  values (v_uid, 'account_self_deletion_completed', 'deletion_request', v_ref, jsonb_build_object('masked', v_masked));

  return query select v_ref, 'completed'::text;
end;
$$;

revoke all on function public.execute_self_account_deletion(text) from public, anon;
grant execute on function public.execute_self_account_deletion(text) to authenticated;

create or replace function public.admin_list_deletion_requests()
returns table (
  id uuid,
  reference_code text,
  account_identifier_masked text,
  role_hint text,
  reason text,
  status text,
  verified_session boolean,
  admin_note text,
  created_at timestamptz,
  updated_at timestamptz
)
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;

  return query
  select r.id, r.reference_code, r.account_identifier_masked, r.role_hint, r.reason,
         r.status, r.verified_session, r.admin_note, r.created_at, r.updated_at
  from public.public_deletion_requests r
  order by r.created_at desc
  limit 200;
end;
$$;

revoke all on function public.admin_list_deletion_requests() from public, anon;
grant execute on function public.admin_list_deletion_requests() to authenticated;

create or replace function public.admin_update_deletion_request(
  p_id uuid,
  p_status text,
  p_note text default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception 'Administrator access required' using errcode = '42501';
  end if;
  if p_status not in ('received', 'verifying', 'completed', 'rejected') then
    raise exception 'Invalid deletion request status.';
  end if;

  update public.public_deletion_requests
  set status = p_status,
      admin_note = nullif(left(trim(coalesce(p_note, '')), 1000), ''),
      updated_at = now()
  where id = p_id;

  insert into public.audit_log (actor_id, action, entity_type, entity_id, details)
  values (auth.uid(), 'admin_deletion_request_updated', 'deletion_request', p_id::text, jsonb_build_object('status', p_status));
end;
$$;

revoke all on function public.admin_update_deletion_request(uuid, text, text) from public, anon;
grant execute on function public.admin_update_deletion_request(uuid, text, text) to authenticated;

commit;
