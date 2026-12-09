-- whitecard: una card per account. Esegui in Supabase → SQL Editor → New query → Run.

create table if not exists public.cards (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  slug       text not null unique check (slug ~ '^[a-z0-9-]{2,24}$'),
  data       jsonb not null,
  published  boolean not null default false,
  updated_at timestamptz not null default now()
);

alter table public.cards enable row level security;

-- Ognuno legge e modifica solo la propria card
create policy "owner can read"   on public.cards for select using (auth.uid() = user_id);
create policy "owner can insert" on public.cards for insert with check (auth.uid() = user_id);
create policy "owner can update" on public.cards for update using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "owner can delete" on public.cards for delete using (auth.uid() = user_id);

-- Chiunque (anche senza account) può vedere le card pubblicate, tramite il link ?c=slug
create policy "public can read published" on public.cards for select using (published = true);
