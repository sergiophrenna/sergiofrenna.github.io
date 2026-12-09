-- Founder e staff diventano automaticamente amici tra loro (ora e per chi arriva dopo). Idempotente.
create or replace function public.team_friends() returns trigger
language plpgsql security definer set search_path = public
as $$
begin
  if new.role in ('founder', 'staff') then
    insert into public.friendships (a, b)
    select least(new.user_id, m.user_id), greatest(new.user_id, m.user_id)
    from public.members m
    where m.role in ('founder', 'staff') and m.user_id <> new.user_id
    on conflict do nothing;
  end if;
  return new;
end $$;

drop trigger if exists on_member_team on public.members;
create trigger on_member_team after insert or update of role on public.members
  for each row execute function public.team_friends();

-- Collega subito chi è già founder o staff
insert into public.friendships (a, b)
select least(x.user_id, y.user_id), greatest(x.user_id, y.user_id)
from public.members x join public.members y on x.user_id < y.user_id
where x.role in ('founder', 'staff') and y.role in ('founder', 'staff')
on conflict do nothing;
