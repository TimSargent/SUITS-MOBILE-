alter table public.suits_collectible_decks
  add column art_variant text not null default 'standard',
  add constraint suits_collectible_decks_art_variant_check check (
    art_variant='standard' or (art_variant='joshua-relic' and faction='Verd' and edition=1 and serial=1 and card_count=13)
  ),
  drop constraint suits_collectible_decks_foil_positions_check,
  add constraint suits_collectible_decks_foil_positions_check check (
    foil_positions <@ array[1,11,12,13]::smallint[]
    and array_position(foil_positions,null) is null
    and (cardinality(foil_positions)=0)=(foil_awarded_at is null)
    and (cardinality(foil_positions)=0 or faction='Diamonds' or
      (faction='Verd' and foil_positions <@ array[11,12,13]::smallint[]))
  );
comment on column public.suits_collectible_decks.art_variant is 'Server-assigned artwork variant; joshua-relic is reserved for Edition 01 Verd serial 00001.';
alter table public.suits_collectible_card_events
  drop constraint suits_collectible_card_events_faction_check,
  add constraint suits_collectible_card_events_faction_check check (faction in ('Diamonds','Verd'));
