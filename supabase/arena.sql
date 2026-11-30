-- Step Quest arena (3.13.0): online duels. Needs territory.sql (players sign in anonymously).
-- · sq_arena: who is online. A player who joined the Arena or the leaderboard pings every ~10 s while Step Quest is
--   open (sq_ping), which also returns any challenge waiting for them.
-- · sq_duels: one challenge: host (the challenger, whose phone resolves the moves) and guest, and its status.
-- · sq_duel_msgs: the live duel's messages, relayed between the two phones. Deleted with the duel.
-- Everything changes only through the functions below, which check who is asking.

create table if not exists public.sq_arena (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  avatar text not null default 'scavenger' check (avatar ~ '^[a-z0-9_]{1,32}$'),
  skin text check (skin is null or skin ~ '^(#[0-9a-f]{6}|[a-z0-9_]{1,24})$'),
  color text not null default '#59e3ff' check (color ~ '^#[0-9a-f]{6}$'),
  level int not null default 1 check (level between 1 and 1000),
  in_arena boolean not null default false,
  busy boolean not null default false,
  seen_at timestamptz not null default now()
);
create index if not exists sq_arena_seen on public.sq_arena (seen_at desc);

create table if not exists public.sq_duels (
  id uuid primary key default gen_random_uuid(),
  host uuid not null references auth.users (id) on delete cascade,
  guest uuid not null references auth.users (id) on delete cascade,
  status text not null default 'invited' check (status in ('invited', 'accepted', 'declined', 'cancelled', 'done')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (host <> guest)
);
create index if not exists sq_duels_guest on public.sq_duels (guest, status);
create index if not exists sq_duels_host on public.sq_duels (host, status);

create table if not exists public.sq_duel_msgs (
  id bigint generated always as identity primary key,
  duel uuid not null references public.sq_duels (id) on delete cascade,
  sender uuid not null references auth.users (id) on delete cascade,
  body jsonb not null check (octet_length(body::text) < 16000),
  created_at timestamptz not null default now()
);
create index if not exists sq_duel_msgs_duel on public.sq_duel_msgs (duel, id);

alter table public.sq_arena enable row level security;
alter table public.sq_duels enable row level security;
alter table public.sq_duel_msgs enable row level security;

-- anyone can see who's online; each player sees only their own duels and those duels' messages
drop policy if exists "arena is public" on public.sq_arena;
create policy "arena is public" on public.sq_arena for select to anon, authenticated using (true);
drop policy if exists "my duels" on public.sq_duels;
create policy "my duels" on public.sq_duels for select to authenticated using ((select auth.uid()) in (host, guest));
drop policy if exists "my duel messages" on public.sq_duel_msgs;
create policy "my duel messages" on public.sq_duel_msgs for select to authenticated
  using (exists (select 1 from public.sq_duels d where d.id = duel and (select auth.uid()) in (d.host, d.guest)));
drop policy if exists "send in my duel" on public.sq_duel_msgs;
create policy "send in my duel" on public.sq_duel_msgs for insert to authenticated
  with check (sender = (select auth.uid()) and exists (select 1 from public.sq_duels d where d.id = duel and d.status = 'accepted' and (select auth.uid()) in (d.host, d.guest)));

revoke all on public.sq_arena, public.sq_duels, public.sq_duel_msgs from anon, authenticated;
grant select on public.sq_arena to anon, authenticated;
grant select on public.sq_duels to authenticated;
grant select on public.sq_duel_msgs to authenticated;
grant insert (duel, sender, body) on public.sq_duel_msgs to authenticated;

-- I'm here (and in the Arena or not, busy or not). Returns the challenges waiting for me (newest first).
create or replace function public.sq_ping(p_name text, p_avatar text, p_skin text, p_color text, p_level int, p_in_arena boolean, p_busy boolean)
returns jsonb language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in'; end if;
  insert into public.sq_arena (id, name, avatar, skin, color, level, in_arena, busy, seen_at)
    values (me, left(coalesce(nullif(trim(p_name), ''), 'Walker'), 24), p_avatar, p_skin, p_color, greatest(1, least(1000, p_level)), p_in_arena, p_busy, now())
  on conflict (id) do update set name = excluded.name, avatar = excluded.avatar, skin = excluded.skin, color = excluded.color,
    level = excluded.level, in_arena = excluded.in_arena, busy = excluded.busy, seen_at = now();
  return coalesce((
    select jsonb_agg(jsonb_build_object('id', d.id, 'host', d.host, 'name', a.name, 'avatar', a.avatar, 'skin', a.skin, 'color', a.color, 'level', a.level) order by d.created_at desc)
    from public.sq_duels d join public.sq_arena a on a.id = d.host
    where d.guest = me and d.status = 'invited' and d.created_at > now() - interval '2 minutes'), '[]'::jsonb);
end; $$;

-- leaving the app or the Arena
create or replace function public.sq_leave(p_keep boolean) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return; end if;
  if p_keep then update public.sq_arena set seen_at = now() - interval '1 hour' where id = auth.uid();
  else delete from public.sq_arena where id = auth.uid(); end if;
end; $$;

-- challenge someone who's online. One open challenge at a time; old duels are cleared out here.
create or replace function public.sq_challenge(p_target uuid) returns uuid language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t public.sq_arena; did uuid;
begin
  if me is null then raise exception 'not signed in'; end if;
  if p_target = me then raise exception 'that''s you'; end if;
  delete from public.sq_duels where updated_at < now() - interval '3 hours';
  select * into t from public.sq_arena where id = p_target;
  if not found or t.seen_at < now() - interval '45 seconds' then raise exception 'offline'; end if;
  if t.busy then raise exception 'busy'; end if;
  if not exists (select 1 from public.sq_arena where id = me) then raise exception 'ping first'; end if;
  if (select count(*) from public.sq_duels where host = me and created_at > now() - interval '10 minutes') >= 10 then raise exception 'too many challenges'; end if;
  update public.sq_duels set status = 'cancelled', updated_at = now() where host = me and status = 'invited';
  insert into public.sq_duels (host, guest) values (me, p_target) returning id into did;
  return did;
end; $$;

-- the guest accepts or declines; the host cancels; either player ends it (which deletes it and its messages)
create or replace function public.sq_answer(p_duel uuid, p_accept boolean) returns text language plpgsql security definer set search_path = public as $$
declare d public.sq_duels;
begin
  select * into d from public.sq_duels where id = p_duel for update;
  if not found or d.guest <> auth.uid() then raise exception 'no such challenge'; end if;
  if d.status <> 'invited' or d.created_at < now() - interval '2 minutes' then return 'expired'; end if;
  update public.sq_duels set status = case when p_accept then 'accepted' else 'declined' end, updated_at = now() where id = p_duel;
  return case when p_accept then 'accepted' else 'declined' end;
end; $$;
create or replace function public.sq_end(p_duel uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  delete from public.sq_duels where id = p_duel and auth.uid() in (host, guest);
end; $$;

revoke execute on function public.sq_ping(text, text, text, text, int, boolean, boolean), public.sq_leave(boolean), public.sq_challenge(uuid),
  public.sq_answer(uuid, boolean), public.sq_end(uuid) from public, anon;
grant execute on function public.sq_ping(text, text, text, text, int, boolean, boolean), public.sq_leave(boolean), public.sq_challenge(uuid),
  public.sq_answer(uuid, boolean), public.sq_end(uuid) to authenticated;
