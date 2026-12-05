-- Durable AI rate limiting. Non-destructive and repeatable.
create table if not exists public.ai_usage (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
create index if not exists ai_usage_user_time on public.ai_usage (user_id, created_at desc);
create index if not exists ai_usage_time on public.ai_usage (created_at desc);

alter table public.ai_usage enable row level security;
revoke all on public.ai_usage from anon, authenticated;
grant select on public.ai_usage to authenticated;
drop policy if exists buildora_usage_select_own on public.ai_usage;
create policy buildora_usage_select_own on public.ai_usage for select to authenticated using ((select auth.uid()) = user_id);

-- Users cannot write the table directly; this function records one request if limits allow.
create or replace function public.consume_ai_quota() returns boolean
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return false; end if;
  perform pg_advisory_xact_lock(hashtext('buildora_ai_quota'));
  if (select count(*) from public.ai_usage where user_id = uid and created_at > now() - interval '1 minute') >= 6
     or (select count(*) from public.ai_usage where user_id = uid and created_at > now() - interval '1 day') >= 40
     or (select count(*) from public.ai_usage where created_at > now() - interval '1 day') >= 500 then
    return false;
  end if;
  insert into public.ai_usage (user_id) values (uid);
  return true;
end $$;

revoke all on function public.consume_ai_quota() from public, anon;
grant execute on function public.consume_ai_quota() to authenticated;
