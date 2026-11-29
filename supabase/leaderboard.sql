-- Step Quest leaderboard (3.12.0). Needs territory.sql first (it shares the anonymous players).
-- Players choose to post their stats; they can only write or delete their own row. Territory is counted from the
-- real claimed cells, never posted. Steps can't jump by more than a day's worth of very hard walking per day since
-- the last post (a light check against made-up numbers).

create table if not exists public.sq_board (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 24),
  avatar text not null default 'scavenger' check (avatar ~ '^[a-z0-9_]{1,32}$'),
  skin text check (skin is null or skin ~ '^(#[0-9a-f]{6}|[a-z0-9_]{1,24})$'),
  color text not null default '#59e3ff' check (color ~ '^#[0-9a-f]{6}$'),
  level int not null default 1 check (level between 1 and 1000),
  steps bigint not null default 0 check (steps between 0 and 2000000000),
  best_day int not null default 0 check (best_day between 0 and 150000),
  streak int not null default 0 check (streak between 0 and 20000),
  battles int not null default 0 check (battles between 0 and 10000000),
  guardians int not null default 0 check (guardians between 0 and 1000),
  bosses int not null default 0 check (bosses between 0 and 1000000),
  artifacts int not null default 0 check (artifacts between 0 and 10000),
  worlds int not null default 0 check (worlds between 0 and 1000),
  eggs int not null default 0 check (eggs between 0 and 1000000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists sq_board_steps on public.sq_board (steps desc);
create index if not exists sq_board_level on public.sq_board (level desc);
create index if not exists sq_board_battles on public.sq_board (battles desc);
create index if not exists sq_board_artifacts on public.sq_board (artifacts desc);

alter table public.sq_board enable row level security;
drop policy if exists "board is public" on public.sq_board;
create policy "board is public" on public.sq_board for select to anon, authenticated using (true);
drop policy if exists "post yourself" on public.sq_board;
create policy "post yourself" on public.sq_board for insert to authenticated with check (id = (select auth.uid()));
drop policy if exists "update yourself" on public.sq_board;
create policy "update yourself" on public.sq_board for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
drop policy if exists "leave yourself" on public.sq_board;
create policy "leave yourself" on public.sq_board for delete to authenticated using (id = (select auth.uid()));

revoke all on public.sq_board from anon, authenticated;
grant select on public.sq_board to anon, authenticated;
grant insert (id, name, avatar, skin, color, level, steps, best_day, streak, battles, guardians, bosses, artifacts, worlds, eggs),
  update (id, name, avatar, skin, color, level, steps, best_day, streak, battles, guardians, bosses, artifacts, worlds, eggs),
  delete on public.sq_board to authenticated;

-- the server keeps updated_at, and steps can rise by at most 150,000 a day since the last post (plus 150,000)
create or replace function public.sq_board_check() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' then
    if new.steps > old.steps + 150000 + 150000 * greatest(0, extract(epoch from (now() - old.updated_at)) / 86400) then
      raise exception 'steps rose too fast';
    end if;
  end if;
  new.updated_at := now();
  if tg_op = 'INSERT' then new.created_at := now(); end if;
  return new;
end;
$$;
drop trigger if exists sq_board_check on public.sq_board;
create trigger sq_board_check before insert or update on public.sq_board for each row execute function public.sq_board_check();
revoke execute on function public.sq_board_check() from public, anon, authenticated;

-- what the app reads: every posted player with their territory counted from the cells they hold
create or replace view public.sq_leaders with (security_invoker = on) as
  select b.id, b.name, b.avatar, b.skin, b.color, b.level, b.steps, b.best_day, b.streak, b.battles, b.guardians, b.bosses,
    b.artifacts, b.worlds, b.eggs, b.updated_at, coalesce(c.n, 0)::int as territory
  from public.sq_board b
  left join (select owner, count(*) as n from public.tq_cells group by owner) c on c.owner = b.id;
grant select on public.sq_leaders to anon, authenticated;
