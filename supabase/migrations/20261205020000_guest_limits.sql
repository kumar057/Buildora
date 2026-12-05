-- Tighter AI limits for anonymous guests, and no cloud backup for them. Repeatable.
create or replace function public.consume_ai_quota() returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  guest boolean := coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'is_anonymous', 'false') = 'true';
begin
  if uid is null then return false; end if;
  perform pg_advisory_xact_lock(hashtext('buildora_ai_quota'));
  -- Guests stop at 350 site-wide requests a day, leaving room for registered users.
  if (select count(*) from public.ai_usage where user_id = uid and created_at > now() - interval '1 minute') >= 6
     or (select count(*) from public.ai_usage where user_id = uid and created_at > now() - interval '1 day') >= (case when guest then 20 else 40 end)
     or (select count(*) from public.ai_usage where created_at > now() - interval '1 day') >= (case when guest then 350 else 500 end) then
    return false;
  end if;
  insert into public.ai_usage (user_id) values (uid);
  return true;
end $$;

revoke all on function public.consume_ai_quota() from public, anon;
grant execute on function public.consume_ai_quota() to authenticated;

drop policy if exists buildora_no_guest_backup on public.workspaces;
create policy buildora_no_guest_backup on public.workspaces as restrictive for all to authenticated
  using (coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'is_anonymous', 'false') <> 'true')
  with check (coalesce(nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'is_anonymous', 'false') <> 'true');
