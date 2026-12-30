-- Run as database owner after an Android Google sign-in. All writes roll back.
-- No session tokens or contact details are read or printed.
begin;
do $$
declare
  s record;
begin
  select m.session_id, m.user_id into strict s
  from fleet_mobile.android_logins m join auth.sessions ss on ss.id=m.session_id
  join public.workers w on w.user_id=m.user_id
  where not public.is_preproduction_authorized(m.user_id) and w.account_state='active'
  order by m.recorded_at desc limit 1;
  perform set_config('request.jwt.claims', json_build_object('role','authenticated','sub',s.user_id,'session_id',s.session_id)::text,true);
  perform set_config('fleet.web_claims', json_build_object('role','authenticated','sub',s.user_id,'session_id',gen_random_uuid())::text,true);
end;$$;
set local role authenticated;
do $$
begin
  if not public.is_android_worker_session() then raise exception 'Mobile session not classified'; end if;
  if public.is_preproduction_authorized() then raise exception 'Global access was granted'; end if;
  if not exists(select 1 from public.workers where user_id=auth.uid()) then raise exception 'Profile not available'; end if;
  if exists(select 1 from public.workers where user_id<>auth.uid()) then raise exception 'Unexpected profile access'; end if;
  perform public.save_worker_profile('FleetWala Check','Bhopal','Bhopal','fresher',null,false,false,'immediate');
  insert into public.worker_preferences(worker_id,preferred_categories,preferred_city) values (public.current_worker_id(),array['ecommerce_delivery'],'Bhopal') on conflict(worker_id) do update set preferred_categories=excluded.preferred_categories,preferred_city=excluded.preferred_city;
  if not exists(select 1 from public.worker_preferences where worker_id=public.current_worker_id()) then raise exception 'No preferences saved'; end if;
  perform 1 from public.get_worker_applications() limit 1;
  perform 1 from public.get_user_conversations() limit 1;
  perform 1 from public.get_public_published_jobs_v2() limit 1;
  perform set_config('request.jwt.claims',current_setting('fleet.web_claims'),true);
  if public.is_android_worker_session() or public.is_preproduction_authorized() or exists(select 1 from public.workers) or exists(select 1 from public.get_public_published_jobs_v2()) then raise exception 'Web isolation failed'; end if;
  begin
    perform public.save_worker_profile('FleetWala Check','Bhopal','Bhopal','fresher',null,false,false,'immediate');
    raise exception 'Web could write worker profile';
  exception when insufficient_privilege then
    if sqlerrm not like 'Pre-production access%' then raise; end if;
  end;
  begin
    perform 1 from public.get_worker_applications();
    raise exception 'Web RPC unexpectedly allowed';
  exception when insufficient_privilege then null;
  end;
end;$$;
reset role;
set local role anon;
do $$
begin
  perform set_config('request.jwt.claims','{"role":"anon"}',true);
  if public.is_android_worker_session() or exists(select 1 from public.get_public_published_jobs_v2())
    then raise exception 'Anonymous web isolation failed'; end if;
end;$$;
rollback;
