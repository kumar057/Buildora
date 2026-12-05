insert into auth.users values ('00000000-0000-0000-0000-00000000000a'), ('00000000-0000-0000-0000-00000000000b');

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.workspaces (user_id, data) values (auth.uid(), '{"owner":"a"}');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
do $$
declare n int;
begin
  select count(*) into n from public.workspaces;
  assert n = 0, 'user B can read user A';
  update public.workspaces set data = '{}';
  get diagnostics n = row_count;
  assert n = 0, 'user B can update user A';
  delete from public.workspaces;
  get diagnostics n = row_count;
  assert n = 0, 'user B can delete user A';
  begin
    insert into public.workspaces (user_id) values ('00000000-0000-0000-0000-00000000000a');
    raise exception 'user B can write as user A';
  exception when insufficient_privilege then null;
  end;
end $$;

set role anon;
do $$
begin
  begin
    perform 1 from public.workspaces;
    raise exception 'anon can read workspaces';
  exception when insufficient_privilege then null;
  end;
end $$;
