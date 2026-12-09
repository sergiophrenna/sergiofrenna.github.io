-- Permessi di base sulle tabelle (i nuovi progetti Supabase non li danno più in automatico).
-- La sicurezza resta affidata alle regole RLS già create. Idempotente.
grant usage on schema public to anon, authenticated;
grant select on public.cards to anon;
grant select, insert, update, delete on public.cards to authenticated;
grant select, insert, update, delete on public.events to authenticated;
grant select, delete on public.friendships to authenticated;
grant select, insert, update, delete on public.role_invites to authenticated;
grant select on public.members, public.admins to authenticated;
-- members: insert/update solo sulle colonne consentite (il ruolo resta protetto)
grant insert (user_id, email, name, provider, last_seen) on public.members to authenticated;
grant update (email, name, provider, last_seen, newsletter) on public.members to authenticated;
grant execute on all functions in schema public to anon, authenticated;
