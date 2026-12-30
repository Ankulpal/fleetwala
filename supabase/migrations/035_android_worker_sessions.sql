-- Android worker access is scoped to the Supabase session, never the entire user.
-- Apply in a single transaction. The website reviewer gate and SMS allowlist stay intact.
create schema if not exists fleet_mobile;
revoke all on schema fleet_mobile from public, anon, authenticated;
create table if not exists fleet_mobile.android_logins (
  session_id uuid primary key references auth.sessions(id) on delete cascade,
  user_id uuid not null,
  recorded_at timestamptz not null default now()
);
alter table fleet_mobile.android_logins enable row level security;
revoke all on fleet_mobile.android_logins from public, anon, authenticated;

-- GoTrue consumes the completed PKCE flow in the session creation transaction.
-- Ignore expired flows, other callbacks, account linking and website logins.
create or replace function fleet_mobile.capture_android_login()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if old.referrer = 'com.fleetwala.seeker://login-callback/'
     and old.authentication_method = 'oauth'
     and old.provider_type = 'google'
     and lower(old.code_challenge_method::text) = 's256'
     and old.auth_code_issued_at is not null
     and old.linking_target_id is null and old.user_id is not null then
    insert into fleet_mobile.android_logins(session_id,user_id)
      select s.id, s.user_id from auth.sessions s
      where s.user_id = old.user_id
        and s.xmin = pg_current_xact_id()::xid
        and s.user_agent like 'Dart/% (dart:io)'
      on conflict do nothing;
  end if;
  return old;
exception when others then
  -- Fail closed without interrupting unrelated GoTrue transactions.
  raise warning 'FleetWala session classification failed (%)',sqlstate;
  return old;
end;
$$;
revoke all on function fleet_mobile.capture_android_login() from public,anon,authenticated;
drop trigger if exists fleetwala_android_pkce on auth.flow_state;
create trigger fleetwala_android_pkce after delete on auth.flow_state
for each row execute function fleet_mobile.capture_android_login();

create or replace function public.is_android_worker_session()
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from fleet_mobile.android_logins m
    join auth.sessions s on s.id=m.session_id and s.user_id=m.user_id
    join auth.users u on u.id=m.user_id
    where m.user_id=auth.uid() and m.session_id::text=auth.jwt()->>'session_id'
      and u.email_confirmed_at is not null and u.deleted_at is null
      and (u.banned_until is null or u.banned_until <= now())
      and (s.not_after is null or s.not_after>now())
      and not exists (select 1 from public.employer_memberships em where em.user_id=m.user_id and em.state='active')
      and not exists (select 1 from public.admin_principals a where a.user_id=m.user_id)
  );
$$;
revoke all on function public.is_android_worker_session() from public;
grant execute on function public.is_android_worker_session() to authenticated,anon;

-- Keep ownership and business rules in the existing permissive policies.
-- The worker profile is written through save_worker_profile, not raw DML.
alter policy workers_preprod_restrict on public.workers
  using (public.is_preproduction_authorized() or (user_id=auth.uid() and public.is_android_worker_session()))
  with check (public.is_preproduction_authorized());
alter policy jobs_preprod_restrict on public.jobs
  using (public.is_preproduction_authorized() or (state='published' and public.is_android_worker_session()))
  with check (public.is_preproduction_authorized());
alter policy notifications_preprod_restrict on public.notifications
  using (public.is_preproduction_authorized() or (user_id=auth.uid() and public.is_android_worker_session()))
  with check (public.is_preproduction_authorized());
alter policy worker_prefs_preprod_restrict on public.worker_preferences
  using (public.is_preproduction_authorized() or (worker_id=public.current_worker_id() and public.is_android_worker_session()))
  with check (public.is_preproduction_authorized() or (worker_id=public.current_worker_id() and public.is_android_worker_session()));
alter policy worker_docs_preprod_restrict on public.worker_documents
  using (public.is_preproduction_authorized() or (worker_id=public.current_worker_id() and public.is_android_worker_session()))
  with check (public.is_preproduction_authorized() or (worker_id=public.current_worker_id() and public.is_android_worker_session()));
alter policy saved_jobs_preprod_restrict on public.saved_jobs
  using (public.is_preproduction_authorized() or (worker_id=public.current_worker_id() and public.is_android_worker_session()))
  with check (public.is_preproduction_authorized() or (worker_id=public.current_worker_id() and public.is_android_worker_session()));

-- Only change the reviewer test in the app's worker operations. Preserve all
-- original mobile verification, ownership, moderation and application checks.
do $migration$
declare
  f regprocedure;
  body text;
  before_gate text;
  after_gate text;
begin
  foreach f in array array[
    'public.save_worker_profile(text,text,text,text,text,boolean,boolean,text)'::regprocedure,
    'public.get_worker_applications()'::regprocedure,
    'public.get_user_conversations()'::regprocedure,
    'public.apply_to_job(uuid)'::regprocedure,
    'public.send_message(uuid,text)'::regprocedure,
    'public.get_public_published_jobs_v2()'::regprocedure
  ] loop
    body := pg_get_functiondef(f);
    if f='public.get_public_published_jobs_v2()'::regprocedure then
      before_gate := 'if not public.is_preproduction_authorized() then';
      after_gate := 'if not (public.is_preproduction_authorized() or public.is_android_worker_session()) then';
    else
      before_gate := 'perform public.require_preproduction_access();';
      after_gate := 'if not public.is_android_worker_session() then perform public.require_preproduction_access(); end if;';
    end if;
    if position(after_gate in body)>0 then continue; end if;
    if position(before_gate in body)=0 then raise exception 'Unexpected access check in %',f; end if;
    execute replace(body,before_gate,after_gate);
  end loop;
end;
$migration$;
