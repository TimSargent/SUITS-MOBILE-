-- All first-edition human base decks share their owner's permanent signup serial.
-- The Diamond registry already assigns this serial atomically to verified accounts.
-- No foil finishes are awarded here; rarity policy will be a separate release.
lock table public.suits_collectible_decks in share row exclusive mode;
alter table public.suits_collectible_card_events
 drop constraint suits_collectible_card_events_faction_check,
 add constraint suits_collectible_card_events_faction_check
 check (faction in ('Diamonds','Verd','Afton Down'));

create or replace function suits_collectibles_private.award_afton_from_diamond()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
 if new.faction='Diamonds' and new.edition=1 and new.owner_user_id is not null and new.card_count=13 then
  insert into public.suits_collectible_decks
    (faction,edition,serial,owner_user_id,card_count,original_signup_at)
  values ('Afton Down',1,new.serial,new.owner_user_id,13,new.original_signup_at)
  on conflict (owner_user_id,faction,edition) do nothing;
 end if;
 return new;
end;
$$;
revoke all on function suits_collectibles_private.award_afton_from_diamond() from public, anon, authenticated;
create trigger suits_award_afton_on_diamond
after insert on public.suits_collectible_decks
for each row when (new.faction='Diamonds' and new.edition=1)
execute function suits_collectibles_private.award_afton_from_diamond();

-- Preserve each existing owner's Diamond number, original signup time and all other decks.
insert into public.suits_collectible_decks
 (faction,edition,serial,owner_user_id,card_count,original_signup_at)
select 'Afton Down',1,d.serial,d.owner_user_id,13,d.original_signup_at
from public.suits_collectible_decks d
join auth.users u on u.id=d.owner_user_id
where d.faction='Diamonds' and d.edition=1 and d.card_count=13
 and u.email_confirmed_at is not null and u.is_anonymous is not true
order by d.serial
on conflict (owner_user_id,faction,edition) do nothing;
