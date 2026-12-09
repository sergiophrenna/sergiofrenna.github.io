-- whitecard · aggiornamento 2: amici, impegni assegnati dall'amministratore, statistiche delle card.
-- Prima esegui aggiornamento-iscritti-impegni.sql, poi questo, in Supabase → SQL Editor → New query → Run.
-- Si può rieseguire senza danni.

-- 1. Amici: una riga per coppia (a < b), creata solo dalla funzione add_friend
create table if not exists public.friendships (
  a uuid not null references auth.users (id) on delete cascade,
  b uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (a, b),
  check (a < b)
);
alter table public.friendships enable row level security;
drop policy if exists "friends read own" on public.friendships;
drop policy if exists "friends delete own" on public.friendships;
create policy "friends read own"   on public.friendships for select using (auth.uid() in (a, b));
create policy "friends delete own" on public.friendships for delete using (auth.uid() in (a, b));

-- Aggiunge come amico il proprietario della card pubblica con questo indirizzo
create or replace function public.add_friend(card_slug text) returns boolean
language plpgsql security definer set search_path = public
as $$
declare me uuid := auth.uid(); other uuid;
begin
  if me is null then raise exception 'not signed in'; end if;
  select user_id into other from public.cards where slug = card_slug and published;
  if other is null or other = me then return false; end if;
  insert into public.friendships (a, b) values (least(me, other), greatest(me, other)) on conflict do nothing;
  return true;
end $$;

create or replace function public.is_friend(card_slug text) returns boolean
language sql stable security definer set search_path = public
as $$
  select exists (select 1 from public.cards c join public.friendships f
    on (f.a = least(auth.uid(), c.user_id) and f.b = greatest(auth.uid(), c.user_id))
    where c.slug = card_slug)
$$;

-- Elenco amici con la loro card (anche se non più pubblica: vi siete scambiati i contatti)
create or replace function public.my_friends()
returns table (user_id uuid, since timestamptz, slug text, published boolean, data jsonb)
language sql stable security definer set search_path = public
as $$
  select o.id, f.created_at, c.slug, coalesce(c.published, false), c.data
  from public.friendships f
  cross join lateral (select case when f.a = auth.uid() then f.b else f.a end as id) o
  left join public.cards c on c.user_id = o.id
  where auth.uid() in (f.a, f.b)
  order by f.created_at desc
$$;

-- 2. Impegni assegnati dall'amministratore
alter table public.events add column if not exists assigned_by uuid references auth.users (id) on delete set null;
alter table public.events add column if not exists assigned_by_name text not null default '';
drop policy if exists "owner manages events" on public.events;
drop policy if exists "events read"   on public.events;
drop policy if exists "events insert" on public.events;
drop policy if exists "events update" on public.events;
drop policy if exists "events delete" on public.events;
create policy "events read"   on public.events for select using (auth.uid() = user_id or auth.uid() = assigned_by);
create policy "events insert" on public.events for insert with check (
  (auth.uid() = user_id and assigned_by is null) or (public.is_admin() and assigned_by = auth.uid()));
create policy "events update" on public.events for update using (auth.uid() = user_id or auth.uid() = assigned_by);
create policy "events delete" on public.events for delete using (auth.uid() = user_id or auth.uid() = assigned_by);

-- 3. Statistiche: visite e salvataggi in rubrica delle card pubbliche
create table if not exists public.card_hits (
  id      bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  kind    text not null check (kind in ('view', 'save')),
  at      timestamptz not null default now()
);
create index if not exists card_hits_user_at on public.card_hits (user_id, at);
alter table public.card_hits enable row level security;  -- nessuna policy: si scrive e legge solo con le funzioni

create or replace function public.track_card(card_slug text, hit text) returns void
language plpgsql security definer set search_path = public
as $$
declare owner uuid;
begin
  if hit not in ('view', 'save') then return; end if;
  select user_id into owner from public.cards where slug = card_slug and published;
  if owner is null or owner = auth.uid() then return; end if;  -- le proprie visite non contano
  insert into public.card_hits (user_id, kind) values (owner, hit);
end $$;
grant execute on function public.track_card(text, text) to anon, authenticated;

create or replace function public.my_stats()
returns table (views_total bigint, views_30 bigint, saves_total bigint, saves_30 bigint, friends bigint)
language sql stable security definer set search_path = public
as $$
  select
    count(*) filter (where kind = 'view'),
    count(*) filter (where kind = 'view' and at > now() - interval '30 days'),
    count(*) filter (where kind = 'save'),
    count(*) filter (where kind = 'save' and at > now() - interval '30 days'),
    (select count(*) from public.friendships where auth.uid() in (a, b))
  from public.card_hits where user_id = auth.uid()
$$;
