alter table public.suits_collectible_decks
 drop constraint suits_collectible_decks_foil_positions_check,
 add constraint suits_collectible_decks_foil_positions_check check (
  foil_positions <@ array[1,11,12,13]::smallint[]
  and array_position(foil_positions,null) is null
  and (cardinality(foil_positions)=0)=(foil_awarded_at is null)
  and (cardinality(foil_positions)=0 or faction in ('Diamonds','Verd'))
 );
