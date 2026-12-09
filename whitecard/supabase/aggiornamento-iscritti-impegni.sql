-- whitecard · aggiornamento: elenco iscritti (mailing list) e impegni personali.
-- Esegui UNA volta in Supabase → SQL Editor → New query → Run. Si può rieseguire senza danni.

-- 1. Iscritti: una riga per ogni account, creata in automatico alla registrazione
create table if not exists public.members (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text not null,
  name       text not null default '',
  provider   text not null default 'email',
  newsletter boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen  timestamptz not null default now()
);

-- 2. Amministratori: chi è qui vede l'elenco iscritti e le card di tutti
create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade
);

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.admins where user_id = auth.uid()) $$;

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.members (user_id, email, name, provider)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
          coalesce(new.raw_app_meta_data->>'provider', 'email'))
  on conflict (user_id) do nothing;
  return new;
end $$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- account già esistenti
insert into public.members (user_id, email, name, provider, created_at)
select id, email,
       coalesce(raw_user_meta_data->>'full_name', raw_user_meta_data->>'name', ''),
       coalesce(raw_app_meta_data->>'provider', 'email'), created_at
from auth.users
on conflict (user_id) do nothing;

alter table public.members enable row level security;
alter table public.admins  enable row level security;

drop policy if exists "member reads self or admin" on public.members;
drop policy if exists "member inserts self"        on public.members;
drop policy if exists "member updates self"        on public.members;
create policy "member reads self or admin" on public.members for select using (auth.uid() = user_id or public.is_admin());
create policy "member inserts self"        on public.members for insert with check (auth.uid() = user_id);
create policy "member updates self"        on public.members for update using (auth.uid() = user_id) with check (auth.uid() = user_id);

drop policy if exists "admin reads all cards" on public.cards;
create policy "admin reads all cards" on public.cards for select using (public.is_admin());

-- 3. Impegni: ognuno vede e modifica solo i propri
create table if not exists public.events (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title      text not null check (char_length(title) between 1 and 200),
  starts_at  timestamptz not null,
  ends_at    timestamptz,
  all_day    boolean not null default false,
  location   text not null default '',
  notes      text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists events_user_start on public.events (user_id, starts_at);

alter table public.events enable row level security;
drop policy if exists "owner manages events" on public.events;
create policy "owner manages events" on public.events for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- 4. Rendi te stesso amministratore: sostituisci l'email con quella con cui accedi a whitecard,
--    poi esegui solo questa riga (dopo aver fatto almeno un accesso all'app).
-- insert into public.admins (user_id) select id from auth.users where email = 'LA-TUA-EMAIL@gmail.com' on conflict do nothing;
