-- Non-destructive and repeatable. Creates the backup table if missing and restricts rows to their owner.
create table if not exists public.workspaces (
  user_id uuid primary key references auth.users (id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.workspaces enable row level security;

revoke all on public.workspaces from anon;
grant select, insert, update, delete on public.workspaces to authenticated;

drop policy if exists buildora_select_own on public.workspaces;
drop policy if exists buildora_insert_own on public.workspaces;
drop policy if exists buildora_update_own on public.workspaces;
drop policy if exists buildora_delete_own on public.workspaces;

create policy buildora_select_own on public.workspaces for select to authenticated using ((select auth.uid()) = user_id);
create policy buildora_insert_own on public.workspaces for insert to authenticated with check ((select auth.uid()) = user_id);
create policy buildora_update_own on public.workspaces for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy buildora_delete_own on public.workspaces for delete to authenticated using ((select auth.uid()) = user_id);

-- Cap backup size (checked for new writes only, so existing rows are untouched).
alter table public.workspaces drop constraint if exists buildora_data_size;
alter table public.workspaces add constraint buildora_data_size check (octet_length(data::text) < 1000000) not valid;
