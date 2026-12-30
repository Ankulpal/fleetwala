-- Migration 039: Fix job_applications column name (status, not state) in execute_self_account_deletion (FW-BUG-016)
-- Safety: Strictly idempotent CREATE OR REPLACE FUNCTION; zero data/schema changes.

begin;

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
    set status = 'withdrawn'::public.application_state,
        updated_at = now()
    where worker_id = v_worker_id
      and status in (
        'applied'::public.application_state,
        'reviewing'::public.application_state,
        'shortlisted'::public.application_state,
        'interview_scheduled'::public.application_state
      );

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

commit;
