-- whitecard · aggiornamento 3: ruoli (fondatore, staff, utente).
-- Esegui dopo i due aggiornamenti precedenti. Si può rieseguire senza danni.

alter table public.members add column if not exists role text not null default 'user'
  check (role in ('founder', 'staff', 'user'));

-- Inviti: email → ruolo. Chi si registra con un'email invitata riceve il ruolo in automatico.
create table if not exists public.role_invites (
  email      text primary key,
  role       text not null check (role in ('founder', 'staff')),
  created_at timestamptz not null default now()
);
alter table public.role_invites enable row level security;

-- Amministratori = soci fondatori (più chi era già in admins)
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.members where user_id = auth.uid() and role = 'founder')
          or exists (select 1 from public.admins where user_id = auth.uid()) $$;

drop policy if exists "founders manage invites" on public.role_invites;
create policy "founders manage invites" on public.role_invites for all using (public.is_admin()) with check (public.is_admin());

-- Registrazione: il ruolo viene dall'invito (match sull'email), altrimenti 'user'
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  insert into public.members (user_id, email, name, provider, role)
  values (new.id, new.email,
          coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
          coalesce(new.raw_app_meta_data->>'provider', 'email'),
          coalesce((select role from public.role_invites where email = lower(new.email)), 'user'))
  on conflict (user_id) do update set role = excluded.role where public.members.role = 'user';
  return new;
end $$;

-- Nessuno può cambiarsi il ruolo da solo: dall'app si aggiornano solo questi campi
revoke insert, update on public.members from anon, authenticated;
grant insert (user_id, email, name, provider, last_seen) on public.members to authenticated;
grant update (email, name, provider, last_seen, newsletter) on public.members to authenticated;

-- Invita (o promuove subito, se già registrato) un'email come staff o fondatore: solo i fondatori
create or replace function public.invite_role(target_email text, new_role text) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'not allowed'; end if;
  if new_role not in ('founder', 'staff', 'user') then raise exception 'bad role'; end if;
  if new_role = 'user' then delete from public.role_invites where email = lower(target_email);
  else insert into public.role_invites (email, role) values (lower(target_email), new_role)
       on conflict (email) do update set role = excluded.role; end if;
  update public.members set role = new_role where lower(email) = lower(target_email) and role <> 'founder';
end $$;

-- ▼ I TRE SOCI FONDATORI: metti le vostre email (quelle con cui accedete) ed esegui queste righe.
-- insert into public.role_invites (email, role) values ('socio1@gmail.com','founder'), ('socio2@gmail.com','founder'), ('socio3@gmail.com','founder') on conflict (email) do update set role = 'founder';
-- update public.members m set role = 'founder' from public.role_invites i where lower(m.email) = i.email and i.role = 'founder';
