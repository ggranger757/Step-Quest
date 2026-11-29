-- Step Quest territory (3.11.0): run this once in Supabase → SQL Editor → New query → Run.
-- Also turn on Authentication → Sign In / Providers → "Allow anonymous sign-ins".
--
-- The world is cut into map cells: Web Mercator tiles at zoom 19 (about 50–75 m across, smaller toward the poles).
-- Walking through a cell, or closing a loop around it, claims it in your color. Anyone can take a cell from anyone.
-- Players can read everything, but cells only change through claim_cells(), which checks each claim.

create table if not exists public.tq_players (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default 'Walker' check (char_length(name) between 1 and 24),
  color text not null default '#59e3ff' check (color ~ '^#[0-9a-f]{6}$'),
  claim_day date,
  claim_n int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.tq_cells (
  x int not null,
  y int not null,
  owner uuid not null references public.tq_players (id) on delete cascade,
  claimed_at timestamptz not null default now(),
  primary key (x, y)
);
create index if not exists tq_cells_owner on public.tq_cells (owner);

alter table public.tq_players enable row level security;
alter table public.tq_cells enable row level security;

drop policy if exists "players are public" on public.tq_players;
create policy "players are public" on public.tq_players for select to anon, authenticated using (true);
drop policy if exists "add yourself" on public.tq_players;
create policy "add yourself" on public.tq_players for insert to authenticated with check (id = auth.uid());
drop policy if exists "edit yourself" on public.tq_players;
create policy "edit yourself" on public.tq_players for update to authenticated using (id = auth.uid()) with check (id = auth.uid());
drop policy if exists "cells are public" on public.tq_cells;
create policy "cells are public" on public.tq_cells for select to anon, authenticated using (true);

-- players may set only their name and color; the daily claim counter is the server's
revoke insert, update, delete on public.tq_players from anon, authenticated;
grant insert (id, name, color), update (id, name, color) on public.tq_players to authenticated;
grant select on public.tq_players to anon, authenticated;
-- cells change only through claim_cells()
revoke insert, update, delete on public.tq_cells from anon, authenticated;
grant select on public.tq_cells to anon, authenticated;

-- Claim a batch of cells (one walk). Checks: signed in, at most 2,500 cells per call, all within about 25 km of each
-- other, and at most 8,000 cells a day. Returns how many were new, how many were taken from others, and your total.
create or replace function public.claim_cells(xs int[], ys int[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  me uuid := auth.uid();
  today date := (now() at time zone 'utc')::date;
  p public.tq_players;
  n int;
  fresh int;
  taken int;
begin
  if me is null then raise exception 'not signed in'; end if;
  select * into p from public.tq_players where id = me for update;
  if not found then raise exception 'no player profile'; end if;
  n := coalesce(array_length(xs, 1), 0);
  if n = 0 then return jsonb_build_object('claimed', 0, 'stolen', 0, 'held', (select count(*) from public.tq_cells where owner = me)); end if;
  if n <> coalesce(array_length(ys, 1), 0) or n > 2500 then raise exception 'bad claim'; end if;
  if (select max(v) - min(v) from unnest(xs) v) > 400 or (select max(v) - min(v) from unnest(ys) v) > 400 then raise exception 'claim too spread out'; end if;
  if p.claim_day is distinct from today then p.claim_n := 0; end if;
  if p.claim_n + n > 8000 then raise exception 'daily limit reached'; end if;

  with c as (select distinct x, y from unnest(xs, ys) as t (x, y))
  select count(*) filter (where t.owner is null), count(*) filter (where t.owner is not null and t.owner <> me)
    into fresh, taken
    from c left join public.tq_cells t on t.x = c.x and t.y = c.y;

  insert into public.tq_cells (x, y, owner, claimed_at)
    select distinct x, y, me, now() from unnest(xs, ys) as t (x, y)
  on conflict (x, y) do update set owner = excluded.owner, claimed_at = excluded.claimed_at;

  update public.tq_players set claim_day = today, claim_n = p.claim_n + n where id = me;
  return jsonb_build_object('claimed', fresh, 'stolen', taken, 'held', (select count(*) from public.tq_cells where owner = me));
end;
$$;
revoke execute on function public.claim_cells (int[], int[]) from public, anon;
grant execute on function public.claim_cells (int[], int[]) to authenticated;
