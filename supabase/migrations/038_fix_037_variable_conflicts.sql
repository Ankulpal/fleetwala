-- Migration 038: Fix PL/pgSQL output column name conflicts in Migration 037 RPCs (FW-BUG-015)
-- Safety: Strictly idempotent CREATE OR REPLACE FUNCTION updates; zero schema/data changes.

begin;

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
#variable_conflict use_column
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
  on conflict on constraint employer_memberships_employer_id_user_id_key do update set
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

commit;
