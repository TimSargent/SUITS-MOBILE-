-- Give each verified founder the two alien First Edition series with the
-- same signup serial as Diamonds. The individual-card issuance trigger assigns
-- all 13 permanent IDs and provenance; do not reassign or regrant traded cards.
lock table public.suits_collectible_decks in share row exclusive mode;
create function suits_collectibles_private.award_aliens_from_diamond()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.faction='Diamonds' and new.edition=1 and new.owner_user_id is not null and new.card_count=13 then
  insert into public.suits_collectible_decks
   (faction,edition,serial,owner_user_id,card_count,original_signup_at)
  select f.faction,1,new.serial,new.owner_user_id,13,new.original_signup_at
  from (values ('Alien Collective'),('Crystalline')) f(faction)
  on conflict (owner_user_id,faction,edition) do nothing;
 end if;
 return new;
end $$;
revoke all on function suits_collectibles_private.award_aliens_from_diamond() from public,anon,authenticated;
create trigger suits_award_aliens_on_diamond
after insert on public.suits_collectible_decks
for each row when (new.faction='Diamonds' and new.edition=1)
execute function suits_collectibles_private.award_aliens_from_diamond();

insert into public.suits_collectible_decks
 (faction,edition,serial,owner_user_id,card_count,original_signup_at)
select f.faction,1,d.serial,d.owner_user_id,13,d.original_signup_at
from public.suits_collectible_decks d join auth.users u on u.id=d.owner_user_id
cross join (values ('Alien Collective'),('Crystalline')) f(faction)
where d.faction='Diamonds' and d.edition=1 and d.card_count=13
 and u.email_confirmed_at is not null and u.is_anonymous is not true
order by d.serial,f.faction
on conflict (owner_user_id,faction,edition) do nothing;

-- Roll back the migration if a verified player is missing a series or a slot.
do $$
begin
 if exists(
  select 1 from public.suits_collectible_decks d join auth.users u on u.id=d.owner_user_id
  cross join (values ('Alien Collective'),('Crystalline')) f(faction)
  where d.faction='Diamonds' and d.edition=1 and d.card_count=13
   and u.email_confirmed_at is not null and u.is_anonymous is not true
   and (not exists(select 1 from public.suits_collectible_decks a where a.faction=f.faction and a.edition=1 and a.owner_user_id=d.owner_user_id and a.serial=d.serial and a.card_count=13)
    or (select count(*) from public.suits_collectible_cards c where c.faction=f.faction and c.edition=1 and c.serial=d.serial)<>13)
 ) then raise exception 'Alien First Edition issuance incomplete'; end if;
end $$;

