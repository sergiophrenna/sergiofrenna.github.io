-- whitecard · aggiornamento 6: rubrica dei soci fondatori, tag dello staff, ultimo accesso.
-- Esegui dopo gli aggiornamenti precedenti. Si può rieseguire senza danni.

alter table public.members add column if not exists last_seen timestamptz;
alter table public.members add column if not exists tags text[] not null default '{}';
alter table public.members drop constraint if exists members_tags_check;
alter table public.members add constraint members_tags_check
  check (tags <@ array['editor', 'localizzazione', 'comunicazione', 'marketing']::text[]);

-- Solo i soci fondatori cambiano i tag (l'utente non può modificarli da sé: la colonna non è tra quelle aggiornabili)
create or replace function public.set_tags(target uuid, new_tags text[]) returns void
language plpgsql security definer set search_path = public
as $$
begin
  if not public.is_admin() then raise exception 'Solo i soci fondatori possono assegnare i tag'; end if;
  update public.members set tags = coalesce(new_tags, '{}') where user_id = target;
end $$;
revoke all on function public.set_tags(uuid, text[]) from public, anon;
grant execute on function public.set_tags(uuid, text[]) to authenticated;
